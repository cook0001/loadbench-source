import { CartridgeSpec } from '../types/cartridge';
import { ProjectileSpec } from '../types/projectile';
import { PropellantSpec } from '../types/propellant';
import { SimulationResult, SafetyStatus } from '../types/ballistics';
import { BallisticsInput, simulateInteriorBallistics } from './ballisticsEngine';
import { calculateOBTNodes } from './obtEngine';

export interface SolvedLoadPoint {
  chargeGrains: number;
  result: SimulationResult;
}

export interface SolvedOBTNode {
  nodeNumber: number;
  targetTimeMs: number;
  chargeGrains: number;
  muzzleVelocityFps: number;
  maxPressureBar: number;
  pressureMarginPct: number;
  fillRatioPct: number;
  burnPct: number;
  status: SafetyStatus;
  inSafeRange: boolean;
  isRecommendedSweetSpot: boolean;
}

export interface ChargeWorkupStep {
  chargeGrains: number;
  maxPressureBar: number;
  maxPressurePsi: number;
  pressureMarginPct: number;
  muzzleVelocityFps: number;
  muzzleVelocityMps: number;
  fillRatioPct: number;
  burnPct: number;
  barrelTimeMs: number;
  nearestNodeNumber?: number;
  nearestNodeDeltaMs?: number;
  isSweetSpot?: boolean;
  isStartingLoad?: boolean;
  isMaxSafeLoad?: boolean;
  status: SafetyStatus;
}

export interface PropellantSuitability {
  verdict: 'optimal' | 'acceptable' | 'suboptimal_compression' | 'suboptimal_underfill';
  verdictLabel: string;
  burnEfficiencyPct: number;
  fillRatioAtMaxPct: number;
  velocityPotentialFps: number;
  diagnostics: string[];
}

export interface SafeChargeEnvelope {
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  barrelLengthInches: number;
  mapPressureBar: number;
  mapPressurePsi: number;

  startLoad: SolvedLoadPoint;
  maxSafeLoad: SolvedLoadPoint;
  proofLimitLoad: SolvedLoadPoint;
  bulkFill100Load: SolvedLoadPoint;
  sweetSpotLoad: SolvedLoadPoint | null;

  solvedNodes: SolvedOBTNode[];
  ladderSteps: ChargeWorkupStep[];
  suitability: PropellantSuitability;
}

function getChargeBounds(input: BallisticsInput): { minBound: number; maxBound: number } {
  const waterGr = Math.max(2, input.cartridge.overflow_capacity_gr_h2o);
  const bulkDensity = input.propellant.bulk_density_g_cm3 || 0.9;
  const minBound = Math.max(0.5, Number((waterGr * 0.05).toFixed(1)));
  const maxBound = Math.max(10.0, Number((waterGr * bulkDensity * 1.35).toFixed(1)));
  return { minBound, maxBound };
}

export function solveChargeForPressure(
  baseInput: BallisticsInput,
  targetPressureBar: number
): SolvedLoadPoint {
  const { minBound, maxBound } = getChargeBounds(baseInput);
  let low = minBound;
  let high = maxBound;
  let bestCharge = low;

  for (let iter = 0; iter < 16; iter++) {
    const mid = (low + high) / 2;
    const sim = simulateInteriorBallistics({ ...baseInput, chargeGrains: mid });
    bestCharge = mid;

    if (sim.max_pressure_bar < targetPressureBar) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const roundedCharge = Number(bestCharge.toFixed(1));
  const finalSim = simulateInteriorBallistics({ ...baseInput, chargeGrains: roundedCharge });
  return { chargeGrains: roundedCharge, result: finalSim };
}

export function solveChargeForVelocity(
  baseInput: BallisticsInput,
  targetVelocityFps: number
): SolvedLoadPoint {
  const { minBound, maxBound } = getChargeBounds(baseInput);
  let low = minBound;
  let high = maxBound;
  let bestCharge = low;

  for (let iter = 0; iter < 16; iter++) {
    const mid = (low + high) / 2;
    const sim = simulateInteriorBallistics({ ...baseInput, chargeGrains: mid });
    bestCharge = mid;

    if (sim.muzzle_velocity_fps < targetVelocityFps) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const roundedCharge = Number(bestCharge.toFixed(1));
  const finalSim = simulateInteriorBallistics({ ...baseInput, chargeGrains: roundedCharge });
  return { chargeGrains: roundedCharge, result: finalSim };
}

export function solveChargeForFillRatio(
  baseInput: BallisticsInput,
  targetFillPct: number
): SolvedLoadPoint {
  const grossCaseVolCm3 = baseInput.cartridge.overflow_capacity_gr_h2o * 0.06479891;
  const seatingDepthCm = baseInput.seatingDepthInches * 2.54;
  const bulletRadiusCm = (baseInput.cartridge.bullet_diameter_in * 2.54) / 2;
  const seatedBulletVolCm3 = Math.PI * bulletRadiusCm * bulletRadiusCm * seatingDepthCm * 0.95;
  const usableChamberVolCm3 = Math.max(0.1, grossCaseVolCm3 - seatedBulletVolCm3);

  const chargeMassG =
    (targetFillPct / 100) * usableChamberVolCm3 * (baseInput.propellant.bulk_density_g_cm3 || 0.92);
  const rawGrains = chargeMassG * 15.4323584;
  const roundedCharge = Number(Math.max(0.5, rawGrains).toFixed(1));
  const result = simulateInteriorBallistics({ ...baseInput, chargeGrains: roundedCharge });

  return { chargeGrains: roundedCharge, result };
}

export function solveChargeForOBTNode(
  baseInput: BallisticsInput,
  targetTimeMs: number
): SolvedLoadPoint | null {
  const { minBound, maxBound } = getChargeBounds(baseInput);
  let low = minBound;
  let high = maxBound;
  let bestCharge = low;

  for (let iter = 0; iter < 16; iter++) {
    const mid = (low + high) / 2;
    const sim = simulateInteriorBallistics({ ...baseInput, chargeGrains: mid });
    bestCharge = mid;

    if (sim.barrel_time_ms > targetTimeMs) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const finalCheck = simulateInteriorBallistics({ ...baseInput, chargeGrains: bestCharge });
  if (Math.abs(finalCheck.barrel_time_ms - targetTimeMs) > 0.05) {
    return null;
  }

  const roundedCharge = Number(bestCharge.toFixed(1));
  const finalSim = simulateInteriorBallistics({ ...baseInput, chargeGrains: roundedCharge });
  return { chargeGrains: roundedCharge, result: finalSim };
}

export function computeSafeChargeEnvelope(baseInput: BallisticsInput): SafeChargeEnvelope {
  const mapBar = baseInput.cartridge.max_pressure_bar;
  const mapPsi = Math.round(mapBar * 14.503773773);

  const maxSafeLoad = solveChargeForPressure(baseInput, mapBar);
  const proofLimitLoad = solveChargeForPressure(baseInput, mapBar * 1.05);

  // Enforce the mandatory -10% starting reduction rule relative to max safe charge.
  // Only raise if pressure drops below a relative 45% MAP ignition floor, and never above 90% of max charge.
  const tenPctReducedCharge = Math.max(0.5, Number((maxSafeLoad.chargeGrains * 0.9).toFixed(1)));
  let rawStartCharge = tenPctReducedCharge;
  let startSim = simulateInteriorBallistics({ ...baseInput, chargeGrains: rawStartCharge });

  if (startSim.max_pressure_bar < mapBar * 0.45) {
    const floorLoad = solveChargeForPressure(baseInput, mapBar * 0.55);
    rawStartCharge = Math.min(tenPctReducedCharge, floorLoad.chargeGrains);
    startSim = simulateInteriorBallistics({ ...baseInput, chargeGrains: rawStartCharge });
  }

  const startLoad: SolvedLoadPoint = {
    chargeGrains: rawStartCharge,
    result: startSim,
  };

  const bulkFill100Load = solveChargeForFillRatio(baseInput, 100.0);

  const theoreticalNodes = calculateOBTNodes(baseInput.barrelLengthInches, maxSafeLoad.result.barrel_time_ms);
  const solvedNodes: SolvedOBTNode[] = [];

  for (const node of theoreticalNodes) {
    const solved = solveChargeForOBTNode(baseInput, node.target_time_ms);
    if (!solved) continue;

    const inSafeRange =
      solved.chargeGrains >= startLoad.chargeGrains && solved.chargeGrains <= maxSafeLoad.chargeGrains;
    solvedNodes.push({
      nodeNumber: node.node_number,
      targetTimeMs: node.target_time_ms,
      chargeGrains: solved.chargeGrains,
      muzzleVelocityFps: solved.result.muzzle_velocity_fps,
      maxPressureBar: solved.result.max_pressure_bar,
      pressureMarginPct: solved.result.pressure_margin_pct,
      fillRatioPct: solved.result.loading_density_pct,
      burnPct: solved.result.propellant_burnt_pct,
      status: solved.result.pressure_status,
      inSafeRange,
      isRecommendedSweetSpot: false,
    });
  }

  const safeNodes = solvedNodes.filter((n) => n.inSafeRange);
  let sweetSpotLoad: SolvedLoadPoint | null = null;

  if (safeNodes.length > 0) {
    const midRangeCharge = (startLoad.chargeGrains + maxSafeLoad.chargeGrains) / 2;
    safeNodes.sort((a, b) => Math.abs(a.chargeGrains - midRangeCharge) - Math.abs(b.chargeGrains - midRangeCharge));
    const bestNode = safeNodes[0];
    bestNode.isRecommendedSweetSpot = true;

    sweetSpotLoad = {
      chargeGrains: bestNode.chargeGrains,
      result: simulateInteriorBallistics({ ...baseInput, chargeGrains: bestNode.chargeGrains }),
    };
  }

  let stepIncrement = 0.3;
  const chargeSpan = Math.max(0.1, maxSafeLoad.chargeGrains - startLoad.chargeGrains);
  if (maxSafeLoad.chargeGrains < 15) {
    stepIncrement = 0.1;
  } else if (maxSafeLoad.chargeGrains < 35) {
    stepIncrement = 0.2;
  } else if (maxSafeLoad.chargeGrains >= 65) {
    stepIncrement = 0.5;
  }

  const ladderSteps: ChargeWorkupStep[] = [];
  const targetStepsCount = Math.max(6, Math.min(14, Math.round(chargeSpan / stepIncrement) + 1));
  const calculatedIncrement = chargeSpan / (targetStepsCount - 1);

  for (let i = 0; i < targetStepsCount; i++) {
    const charge = Number((startLoad.chargeGrains + i * calculatedIncrement).toFixed(1));
    const sim = simulateInteriorBallistics({ ...baseInput, chargeGrains: charge });

    let nearestNodeNum: number | undefined;
    let nearestDelta: number | undefined;
    let isSweet = false;

    if (theoreticalNodes.length > 0) {
      let minDelta = Infinity;
      for (const n of theoreticalNodes) {
        const delta = Math.abs(sim.barrel_time_ms - n.target_time_ms);
        if (delta < minDelta) {
          minDelta = delta;
          nearestNodeNum = n.node_number;
          nearestDelta = Number((sim.barrel_time_ms - n.target_time_ms).toFixed(4));
        }
      }
      if (minDelta <= 0.015) {
        isSweet = true;
      }
    }

    ladderSteps.push({
      chargeGrains: charge,
      maxPressureBar: sim.max_pressure_bar,
      maxPressurePsi: sim.max_pressure_psi,
      pressureMarginPct: sim.pressure_margin_pct,
      muzzleVelocityFps: sim.muzzle_velocity_fps,
      muzzleVelocityMps: sim.muzzle_velocity_mps,
      fillRatioPct: sim.loading_density_pct,
      burnPct: sim.propellant_burnt_pct,
      barrelTimeMs: sim.barrel_time_ms,
      nearestNodeNumber: nearestNodeNum,
      nearestNodeDeltaMs: nearestDelta,
      isSweetSpot: isSweet,
      isStartingLoad: i === 0,
      isMaxSafeLoad: i === targetStepsCount - 1,
      status: sim.pressure_status,
    });
  }

  const burnAtMax = maxSafeLoad.result.propellant_burnt_pct;
  const fillAtMax = maxSafeLoad.result.loading_density_pct;
  const diagnostics: string[] = [];
  let verdict: PropellantSuitability['verdict'] = 'optimal';
  let verdictLabel = 'Balanced Propellant Match';

  if (burnAtMax >= 98.0) {
    diagnostics.push(`High combustion efficiency (${burnAtMax}% burnt at muzzle).`);
  } else if (burnAtMax >= 94.0) {
    diagnostics.push(`Good combustion efficiency (${burnAtMax}% burnt at muzzle).`);
  } else {
    diagnostics.push(
      `Incomplete combustion (${(100 - burnAtMax).toFixed(1)}% unburnt at muzzle; consider a faster propellant).`
    );
  }

  if (fillAtMax >= 85.0 && fillAtMax <= 100.0) {
    diagnostics.push(`Good case fill (${fillAtMax.toFixed(1)}% loading density without compression).`);
  } else if (fillAtMax > 100.0 && fillAtMax <= 105.0) {
    diagnostics.push(`Light compression at maximum load (${fillAtMax.toFixed(1)}% fill).`);
    verdict = 'acceptable';
    verdictLabel = 'Acceptable (Mild Compression)';
  } else if (fillAtMax > 105.0) {
    diagnostics.push(`Heavy compression (${fillAtMax.toFixed(1)}% fill; powder may be too bulky or slow).`);
    verdict = 'suboptimal_compression';
    verdictLabel = 'Sub-Optimal (Heavy Compression)';
  } else if (fillAtMax < 75.0) {
    diagnostics.push(`Low loading density (${fillAtMax.toFixed(1)}% fill; risk of position-sensitive ignition).`);
    verdict = 'suboptimal_underfill';
    verdictLabel = 'Sub-Optimal (Low Case Fill)';
  }

  if (sweetSpotLoad) {
    diagnostics.push(
      `OBT harmonic node in working range at ${sweetSpotLoad.chargeGrains} gr (${sweetSpotLoad.result.muzzle_velocity_fps} fps).`
    );
  }

  const suitability: PropellantSuitability = {
    verdict,
    verdictLabel,
    burnEfficiencyPct: burnAtMax,
    fillRatioAtMaxPct: fillAtMax,
    velocityPotentialFps: maxSafeLoad.result.muzzle_velocity_fps,
    diagnostics,
  };

  return {
    cartridge: baseInput.cartridge,
    projectile: baseInput.projectile,
    propellant: baseInput.propellant,
    barrelLengthInches: baseInput.barrelLengthInches,
    mapPressureBar: mapBar,
    mapPressurePsi: mapPsi,
    startLoad,
    maxSafeLoad,
    proofLimitLoad,
    bulkFill100Load,
    sweetSpotLoad,
    solvedNodes,
    ladderSteps,
    suitability,
  };
}
