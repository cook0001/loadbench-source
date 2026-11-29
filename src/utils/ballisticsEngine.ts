import { CartridgeSpec } from '../types/cartridge';
import { ProjectileSpec } from '../types/projectile';
import { PropellantSpec } from '../types/propellant';
import { PrimerSpec } from '../types/primer';
import { SolverOptions } from '../types/settings';
import {
  SimulationResult,
  SimulationStep,
  SafetyStatus,
  ChargeLadderStep,
  PropellantRankingItem,
} from '../types/ballistics';
import { barToPsi, mpsToFps, joulesToFtLbs } from './formatters';

export type { SimulationResult, SimulationStep, SafetyStatus, ChargeLadderStep, PropellantRankingItem };

export interface BallisticsInput {
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  chargeGrains: number;
  barrelLengthInches: number;
  seatingDepthInches: number;
  shotStartPressureBar: number;
  baOffsetPct?: number;
  primer?: PrimerSpec;
  powderTemperatureF?: number;
  isTouchingLands?: boolean;
  solverOptions?: SolverOptions;
}

export function isMonolithicProjectile(projectile: ProjectileSpec): boolean {
  const cat = (projectile.category || '').toLowerCase();
  const name = (projectile.name || '').toLowerCase();
  return (
    cat.includes('monolithic') ||
    cat.includes('copper') ||
    name.includes('tsx') ||
    name.includes('ttsx') ||
    name.includes('lrx') ||
    name.includes('gmx') ||
    name.includes('cx') ||
    name.includes('e-tip') ||
    name.includes('hammer') ||
    name.includes('solid') ||
    projectile.shot_start_pressure_bar >= 350
  );
}

/**
 * 4th-Order Runge-Kutta (RK4) interior ballistics integrator using the Noble-Abel
 * real-gas energy balance, Vieille's combustion law with grain form factor, and
 * Lagrange gas inertia partition.
 */
export function simulateInteriorBallistics(input: BallisticsInput): SimulationResult {
  const {
    cartridge,
    projectile,
    propellant,
    chargeGrains,
    barrelLengthInches,
    seatingDepthInches,
    shotStartPressureBar,
    baOffsetPct = 0,
    primer,
    powderTemperatureF = 70,
    isTouchingLands = false,
    solverOptions,
  } = input;

  const safeBarrelIn = Number.isFinite(barrelLengthInches) ? Math.max(0.5, barrelLengthInches) : 24;
  const safeBulletGr = Number.isFinite(projectile.weight_grains) ? Math.max(1, projectile.weight_grains) : 140;
  const safeChargeGr = Number.isFinite(chargeGrains) ? Math.max(0.1, chargeGrains) : 1;
  const safeBulletDiaIn = Number.isFinite(cartridge.bullet_diameter_in)
    ? Math.max(0.1, cartridge.bullet_diameter_in)
    : 0.308;
  const fallbackBoreArea = Math.PI * Math.pow(safeBulletDiaIn / 2, 2) * 0.988;
  const safeBoreAreaSqIn =
    Number.isFinite(cartridge.bore_area_sq_in) && cartridge.bore_area_sq_in > 0
      ? cartridge.bore_area_sq_in
      : fallbackBoreArea;
  const safeOverflowGrH2O =
    Number.isFinite(cartridge.overflow_capacity_gr_h2o) && cartridge.overflow_capacity_gr_h2o > 0
      ? cartridge.overflow_capacity_gr_h2o
      : 50;
  const safeSeatingIn = Number.isFinite(seatingDepthInches) ? Math.max(0, seatingDepthInches) : 0.25;
  const safeMapBar =
    Number.isFinite(cartridge.max_pressure_bar) && cartridge.max_pressure_bar > 0
      ? cartridge.max_pressure_bar
      : 4000;

  const safeBulkDensity =
    Number.isFinite(propellant.bulk_density_g_cm3) && propellant.bulk_density_g_cm3 > 0.05
      ? propellant.bulk_density_g_cm3
      : 0.92;
  const safeSolidDensity =
    Number.isFinite(propellant.solid_density_g_cm3) && propellant.solid_density_g_cm3 > 0.5
      ? propellant.solid_density_g_cm3
      : 1.6;
  const safeForceJG =
    Number.isFinite(propellant.force_constant_j_g) && propellant.force_constant_j_g > 100
      ? propellant.force_constant_j_g
      : 1020;
  const safeQexJG =
    Number.isFinite(propellant.heat_of_explosion_j_g) && propellant.heat_of_explosion_j_g > 500
      ? propellant.heat_of_explosion_j_g
      : 3750;
  const covolumeM3Kg =
    (Number.isFinite(propellant.co_volume_cm3_g) && propellant.co_volume_cm3_g > 0
      ? propellant.co_volume_cm3_g
      : 0.95) * 1e-3;
  const alpha =
    Number.isFinite(propellant.pressure_exponent_alpha) && propellant.pressure_exponent_alpha > 0.2
      ? propellant.pressure_exponent_alpha
      : 1.0;
  const baseBa =
    Number.isFinite(propellant.burn_rate_ba) && propellant.burn_rate_ba > 0.01
      ? propellant.burn_rate_ba
      : 0.5;

  const lagrangeFactor = Math.min(0.5, Math.max(0.1, solverOptions?.lagrangeFactor ?? 1 / 3));
  const heatLossFraction = Math.min(0.35, Math.max(0, (solverOptions?.heatLossPct ?? 18) / 100));
  const mapWarnThresholdPct = Math.min(100, Math.max(70, solverOptions?.mapWarningThresholdPct ?? 95));
  const dtUs = Math.min(10, Math.max(0.5, solverOptions?.odeTimeStepUs ?? 2.5));
  const dt = dtUs * 1e-6;

  const barrelLengthM = (safeBarrelIn * 25.4) / 1000;
  const boreAreaM2 = safeBoreAreaSqIn * 0.00064516;
  const bulletMassKg = safeBulletGr / 15.4323584 / 1000;
  const chargeMassG = safeChargeGr / 15.4323584;
  const chargeMassKg = chargeMassG / 1000;

  // 1 gr H2O at standard reference ~0.06479891 cm^3; boat-tail bases displace less volume than flat bases
  const grossCaseVolCm3 = safeOverflowGrH2O * 0.06479891;
  const seatingDepthCm = safeSeatingIn * 2.54;
  const bulletRadiusCm = (safeBulletDiaIn * 2.54) / 2;
  const baseDisplacementFactor = projectile.base_type === 'boat_tail' ? 0.86 : 0.95;
  const seatedBulletVolCm3 =
    Math.PI * bulletRadiusCm * bulletRadiusCm * seatingDepthCm * baseDisplacementFactor;
  const usableChamberVolCm3 = Math.max(0.1, grossCaseVolCm3 - seatedBulletVolCm3);
  const usableChamberVolM3 = usableChamberVolCm3 * 1e-6;

  const powderBulkVolCm3 = chargeMassG / safeBulkDensity;
  const loadingDensityPct = (powderBulkVolCm3 / usableChamberVolCm3) * 100;

  const primerBrisance =
    primer && Number.isFinite(primer.brisance_rating) && primer.brisance_rating > 0
      ? primer.brisance_rating
      : 1.0;
  const primerBaseBar =
    primer && Number.isFinite(primer.initial_pressure_bar) && primer.initial_pressure_bar > 0
      ? primer.initial_pressure_bar
      : 45.0;
  const primerChamberPressBar = primerBaseBar * Math.pow(3.0 / usableChamberVolCm3, 0.3);

  const isSingleBase = propellant.chemical_base === 'single_base';
  const betaTemp = isSingleBase ? 0.0003 : 0.0007;
  const tempShiftFactor = Math.max(0.5, 1.0 + betaTemp * (powderTemperatureF - 70));
  const effectiveBa = baseBa * Math.max(0.2, 1 + baOffsetPct / 100) * tempShiftFactor;

  const forceConstantJKg = safeForceJG * 1000;
  const qexJKg = safeQexJG * 1000;
  // Exact Resal/Noble-Abel ratio (gamma_th - 1 = f / Q_ex) preserves both closed-bomb impetus f and total energy Q_ex
  const gammaThMinus1 = Math.min(0.4, Math.max(0.15, forceConstantJKg / qexJKg));
  const solidDensityKgM3 = safeSolidDensity * 1000;
  const adiabaticFlameTempK = Math.min(3600, Math.max(2100, safeQexJG * 0.72));

  let baseShotStartBar =
    Number.isFinite(shotStartPressureBar) && shotStartPressureBar > 0 ? shotStartPressureBar : 250;
  if (solverOptions?.monolithicEngravingBar && isMonolithicProjectile(projectile)) {
    baseShotStartBar = solverOptions.monolithicEngravingBar;
  }
  const mechanicalP0Bar = baseShotStartBar + (isTouchingLands ? 150 : 0);
  const effectiveP0Bar = mechanicalP0Bar + primerChamberPressBar * 0.25;
  const p0Pa = effectiveP0Bar * 1e5;

  const progressivityZ1 =
    Number.isFinite(propellant.progressivity_z1) && propellant.progressivity_z1 > 0
      ? propellant.progressivity_z1
      : 0.85;

  const getFormFunction = (fracBurnt: number): number => {
    switch (propellant.grain_geometry) {
      case 'tubular':
        return 1.0;
      case 'progressive_7perf':
        return fracBurnt < progressivityZ1 ? 1.0 + 0.45 * fracBurnt : 0.75;
      case 'spherical':
        return 1.15 * (1.0 - 0.2 * fracBurnt);
      case 'flake':
        return 0.95 * (1.0 - 0.35 * fracBurnt);
      default:
        return 1.0;
    }
  };

  const evaluateState = (
    posM: number,
    velMs: number,
    burntFrac: number,
    frictionWorkJ: number,
    started: boolean
  ) => {
    const zClamped = Math.min(1.0, Math.max(0.0, burntFrac));
    const massBurntKg = chargeMassKg * zClamped;
    const unburntSolidVolM3 = (chargeMassKg - massBurntKg) / solidDensityKgM3;
    const gasCovolumeM3 = massBurntKg * covolumeM3Kg;
    const freeGasVolM3 = Math.max(
      1e-7,
      usableChamberVolM3 - unburntSolidVolM3 - gasCovolumeM3 + boreAreaM2 * posM
    );

    const effectiveMassKg = bulletMassKg + lagrangeFactor * massBurntKg;
    const totalChemEnergyJ = massBurntKg * qexJKg;
    const kineticEnergyJ = 0.5 * effectiveMassKg * velMs * velMs;
    // Barrel thermal heat transfer grows with physical bore wall exposure (characteristic length ~0.15 m)
    const wallExposure = 1 - Math.exp(-posM / 0.15);
    const heatLossJ = heatLossFraction * totalChemEnergyJ * wallExposure;
    const netGasEnergyJ = Math.max(10, totalChemEnergyJ - kineticEnergyJ - frictionWorkJ - heatLossJ);

    const meanPressurePa = Math.max(1e5, (gammaThMinus1 * netGasEnergyJ) / freeGasVolM3);
    // Pidduck-Kent / Lagrange breech-to-mean chamber pressure gradient
    const chargeToBulletRatio = massBurntKg / bulletMassKg;
    const breechPressurePa =
      meanPressurePa *
      ((1 + 0.5 * chargeToBulletRatio) / (1 + lagrangeFactor * chargeToBulletRatio));
    const pBarMean = meanPressurePa / 1e5;

    const dzDt =
      zClamped < 1.0
        ? effectiveBa * Math.pow(Math.max(1, pBarMean), alpha) * getFormFunction(zClamped)
        : 0;

    let netForceN = 0;
    let dvDt = 0;
    let dFrictionWorkDt = 0;
    const moving = started || meanPressurePa >= p0Pa || posM > 0;
    if (moving) {
      // Initial rifling engraving resistance over ~12 mm, then ~30 bar steady bore sliding friction
      const frictionPa = posM < 0.012 ? p0Pa * 0.45 : 30e5;
      netForceN = Math.max(0, (meanPressurePa - frictionPa) * boreAreaM2);
      dvDt = netForceN / effectiveMassKg;
      dFrictionWorkDt = frictionPa * boreAreaM2 * velMs;
    }

    const energyRatio =
      totalChemEnergyJ > 10 ? Math.min(1.0, Math.max(0.25, netGasEnergyJ / totalChemEnergyJ)) : 0.3;
    const gasTempK = adiabaticFlameTempK * energyRatio;

    return {
      pressurePa: breechPressurePa,
      pBar: breechPressurePa / 1e5,
      dxDt: moving ? velMs : 0,
      dvDt,
      dzDt,
      dFrictionWorkDt,
      accelMs2: dvDt,
      gasTempK,
      moving,
    };
  };

  let t = 0;
  let x = 0;
  let v = 0;
  let z = Math.min(0.1, 0.008 * primerBrisance);
  let wFric = 0;
  let hasStarted = false;

  let maxPressurePa = 0;
  let maxPressureTravelM = 0;
  let maxPressureTimeS = 0;

  const maxTimeS = 0.015;
  const maxSteps = Math.ceil(maxTimeS / dt);
  const sampleInterval = Math.max(1, Math.round(15 / dtUs));
  let stepCount = 0;
  const steps: SimulationStep[] = [];
  let lastPressurePa = 1e5;

  while (x < barrelLengthM && stepCount < maxSteps) {
    stepCount++;

    const s1 = evaluateState(x, v, z, wFric, hasStarted);
    if (s1.moving) hasStarted = true;
    lastPressurePa = s1.pressurePa;

    if (s1.pressurePa > maxPressurePa) {
      maxPressurePa = s1.pressurePa;
      maxPressureTravelM = x;
      maxPressureTimeS = t;
    }

    const s2 = evaluateState(
      x + 0.5 * dt * s1.dxDt,
      v + 0.5 * dt * s1.dvDt,
      Math.min(1, z + 0.5 * dt * s1.dzDt),
      wFric + 0.5 * dt * s1.dFrictionWorkDt,
      hasStarted
    );
    const s3 = evaluateState(
      x + 0.5 * dt * s2.dxDt,
      v + 0.5 * dt * s2.dvDt,
      Math.min(1, z + 0.5 * dt * s2.dzDt),
      wFric + 0.5 * dt * s2.dFrictionWorkDt,
      hasStarted
    );
    const s4 = evaluateState(
      x + dt * s3.dxDt,
      v + dt * s3.dvDt,
      Math.min(1, z + dt * s3.dzDt),
      wFric + dt * s3.dFrictionWorkDt,
      hasStarted
    );

    const prevX = x;
    const prevV = v;
    const prevZ = z;
    const prevWFric = wFric;
    const prevT = t;

    const nextX = x + (dt / 6) * (s1.dxDt + 2 * s2.dxDt + 2 * s3.dxDt + s4.dxDt);
    const nextV = v + (dt / 6) * (s1.dvDt + 2 * s2.dvDt + 2 * s3.dvDt + s4.dvDt);
    const nextZ = Math.min(1.0, z + (dt / 6) * (s1.dzDt + 2 * s2.dzDt + 2 * s3.dzDt + s4.dzDt));
    const nextWFric =
      wFric + (dt / 6) * (s1.dFrictionWorkDt + 2 * s2.dFrictionWorkDt + 2 * s3.dFrictionWorkDt + s4.dFrictionWorkDt);
    const nextT = t + dt;

    if (nextX >= barrelLengthM && nextX > prevX) {
      // Interpolate exact muzzle exit across the final step
      const frac = (barrelLengthM - prevX) / (nextX - prevX);
      x = barrelLengthM;
      v = prevV + frac * (nextV - prevV);
      z = Math.min(1.0, prevZ + frac * (nextZ - prevZ));
      wFric = prevWFric + frac * (nextWFric - prevWFric);
      t = prevT + frac * dt;
      const exitState = evaluateState(x, v, z, wFric, hasStarted);
      lastPressurePa = exitState.pressurePa;
      if (exitState.pressurePa > maxPressurePa) {
        maxPressurePa = exitState.pressurePa;
        maxPressureTravelM = x;
        maxPressureTimeS = t;
      }
      steps.push({
        time_ms: Number((t * 1000).toFixed(4)),
        bullet_travel_in: Number((x / 0.0254).toFixed(3)),
        bullet_travel_mm: Number((x * 1000).toFixed(2)),
        bullet_velocity_fps: Math.round(mpsToFps(v)),
        bullet_velocity_mps: Math.round(v),
        chamber_pressure_psi: Math.round(barToPsi(exitState.pBar)),
        chamber_pressure_bar: Math.round(exitState.pBar),
        propellant_burnt_pct: Number((z * 100).toFixed(1)),
        gas_temp_k: Math.round(exitState.gasTempK),
        acceleration_g: Math.round(exitState.accelMs2 / 9.80665),
      });
      break;
    }

    x = nextX;
    v = nextV;
    z = nextZ;
    wFric = nextWFric;
    t = nextT;

    if (stepCount % sampleInterval === 0) {
      steps.push({
        time_ms: Number((t * 1000).toFixed(4)),
        bullet_travel_in: Number((x / 0.0254).toFixed(3)),
        bullet_travel_mm: Number((x * 1000).toFixed(2)),
        bullet_velocity_fps: Math.round(mpsToFps(v)),
        bullet_velocity_mps: Math.round(v),
        chamber_pressure_psi: Math.round(barToPsi(s1.pBar)),
        chamber_pressure_bar: Math.round(s1.pBar),
        propellant_burnt_pct: Number((z * 100).toFixed(1)),
        gas_temp_k: Math.round(s1.gasTempK),
        acceleration_g: Math.round(s1.accelMs2 / 9.80665),
      });
    }
  }

  const maxPressureBar = maxPressurePa / 1e5;
  const maxPressurePsi = barToPsi(maxPressureBar);
  const muzzleVelocityFps = mpsToFps(v);
  const muzzleEnergyJoules = 0.5 * bulletMassKg * v * v;
  const muzzleEnergyFtLbs = joulesToFtLbs(muzzleEnergyJoules);
  const muzzlePressureBar = lastPressurePa / 1e5;
  const muzzlePressurePsi = barToPsi(muzzlePressureBar);
  const barrelTimeMs = t * 1000;
  const totalChemicalEnergyJ = chargeMassKg * safeQexJG * 1000;
  const ballisticEfficiencyPct =
    totalChemicalEnergyJ > 0 ? (muzzleEnergyJoules / totalChemicalEnergyJ) * 100 : 0;

  const margin = (maxPressureBar / safeMapBar) * 100;
  let pressure_status: SafetyStatus = 'safe';
  if (maxPressureBar > safeMapBar) {
    pressure_status = 'danger';
  } else if (margin >= mapWarnThresholdPct) {
    pressure_status = 'caution';
  }

  return {
    max_pressure_bar: Math.round(maxPressureBar),
    max_pressure_psi: Math.round(maxPressurePsi),
    max_pressure_travel_in: Number((maxPressureTravelM / 0.0254).toFixed(3)),
    max_pressure_travel_mm: Number((maxPressureTravelM * 1000).toFixed(2)),
    max_pressure_time_ms: Number((maxPressureTimeS * 1000).toFixed(4)),
    muzzle_velocity_fps: Math.round(muzzleVelocityFps),
    muzzle_velocity_mps: Math.round(v),
    muzzle_energy_ft_lbs: Math.round(muzzleEnergyFtLbs),
    muzzle_energy_joules: Math.round(muzzleEnergyJoules),
    muzzle_pressure_bar: Math.round(muzzlePressureBar),
    muzzle_pressure_psi: Math.round(muzzlePressurePsi),
    barrel_time_ms: Number(barrelTimeMs.toFixed(4)),
    propellant_burnt_pct: Number((z * 100).toFixed(1)),
    ballistic_efficiency_pct: Number(ballisticEfficiencyPct.toFixed(1)),
    loading_density_pct: Number(loadingDensityPct.toFixed(1)),
    pressure_status,
    pressure_margin_pct: Number(margin.toFixed(1)),
    steps,
  };
}

export function generateChargeLadder(baseInput: BallisticsInput): ChargeLadderStep[] {
  const steps: ChargeLadderStep[] = [];
  const baseCharge = baseInput.chargeGrains;
  const stepSize = baseCharge > 50 ? 0.5 : baseCharge < 12 ? 0.1 : 0.3;

  for (let delta = -8; delta <= 4; delta++) {
    const charge = Number((baseCharge + delta * stepSize).toFixed(1));
    if (charge <= 0) continue;

    const res = simulateInteriorBallistics({
      ...baseInput,
      chargeGrains: charge,
    });

    steps.push({
      charge_grains: charge,
      max_pressure_bar: res.max_pressure_bar,
      max_pressure_psi: res.max_pressure_psi,
      muzzle_velocity_fps: res.muzzle_velocity_fps,
      muzzle_velocity_mps: res.muzzle_velocity_mps,
      fill_ratio_pct: res.loading_density_pct,
      burn_pct: res.propellant_burnt_pct,
      barrel_time_ms: res.barrel_time_ms,
      status: res.pressure_status,
    });
  }

  return steps;
}

export function rankPropellantsForLoad(
  baseInput: Omit<BallisticsInput, 'propellant' | 'chargeGrains'>,
  propellants: PropellantSpec[]
): PropellantRankingItem[] {
  const results: PropellantRankingItem[] = [];
  const caseWaterGr = baseInput.cartridge.overflow_capacity_gr_h2o;
  const targetPressureBar = baseInput.cartridge.max_pressure_bar * 0.98;
  // Use coarser 5us RK4 step during multi-powder binary search for responsiveness, then final solve at full precision
  const searchOptions: SolverOptions = {
    ...baseInput.solverOptions,
    odeTimeStepUs: Math.max(5.0, baseInput.solverOptions?.odeTimeStepUs ?? 2.5),
  };

  for (const prop of propellants) {
    const maxEstimatedCharge = Math.max(caseWaterGr * (prop.bulk_density_g_cm3 || 0.92) * 1.05, 5.0);
    let lowCharge = Math.max(caseWaterGr * 0.05, 0.5);
    let highCharge = maxEstimatedCharge;
    let bestCharge = lowCharge;

    for (let iter = 0; iter < 8; iter++) {
      const testCharge = (lowCharge + highCharge) / 2;
      const sim = simulateInteriorBallistics({
        ...baseInput,
        propellant: prop,
        chargeGrains: testCharge,
        solverOptions: searchOptions,
      });

      bestCharge = testCharge;
      if (sim.max_pressure_bar < targetPressureBar) {
        lowCharge = testCharge;
      } else {
        highCharge = testCharge;
      }
    }

    const bestResult = simulateInteriorBallistics({
      ...baseInput,
      propellant: prop,
      chargeGrains: Number(bestCharge.toFixed(1)),
    });

    let status: SafetyStatus = bestResult.pressure_status;
    if (
      bestResult.loading_density_pct > 105 ||
      bestResult.loading_density_pct < 65 ||
      bestResult.propellant_burnt_pct < 85
    ) {
      if (status === 'safe') status = 'caution';
    }

    results.push({
      propellant_id: prop.id,
      propellant_name: prop.name,
      manufacturer: prop.manufacturer,
      max_velocity_fps: bestResult.muzzle_velocity_fps,
      charge_at_pmax_grains: Number(bestCharge.toFixed(1)),
      pressure_bar: bestResult.max_pressure_bar,
      fill_ratio_pct: bestResult.loading_density_pct,
      burn_pct: bestResult.propellant_burnt_pct,
      barrel_time_ms: bestResult.barrel_time_ms,
      status,
    });
  }

  return results.sort((a, b) => b.max_velocity_fps - a.max_velocity_fps);
}

export function calibrateBaForChronograph(
  baseInput: BallisticsInput,
  measuredVelocityFps: number
): { calibratedBa: number; offsetPct: number } {
  let lowBa = baseInput.propellant.burn_rate_ba * 0.7;
  let highBa = baseInput.propellant.burn_rate_ba * 1.3;
  let bestBa = baseInput.propellant.burn_rate_ba;

  for (let iter = 0; iter < 12; iter++) {
    const midBa = (lowBa + highBa) / 2;
    const testOffset = (midBa / baseInput.propellant.burn_rate_ba - 1) * 100;

    const sim = simulateInteriorBallistics({
      ...baseInput,
      baOffsetPct: testOffset,
    });

    bestBa = midBa;
    if (sim.muzzle_velocity_fps < measuredVelocityFps) {
      lowBa = midBa;
    } else {
      highBa = midBa;
    }
  }

  const offsetPct = Number(((bestBa / baseInput.propellant.burn_rate_ba - 1) * 100).toFixed(2));
  return {
    calibratedBa: Number(bestBa.toFixed(4)),
    offsetPct,
  };
}
