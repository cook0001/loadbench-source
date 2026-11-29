import { describe, it, expect } from 'vitest';
import cartridgesRaw from '../../data/cartridges.json';
import projectilesRaw from '../../data/projectiles.json';
import propellantsRaw from '../../data/propellants.json';
import primersRaw from '../../data/primers.json';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec } from '../../types/primer';
import { simulateInteriorBallistics, isMonolithicProjectile } from '../ballisticsEngine';
import { computeSafeChargeEnvelope } from '../chargeSolverEngine';
import { generateBarrelLengthSteps } from '../barrelLengthStepper';
import { reverseSolveBaFromTarget } from '../reverseSolveEngine';

const cartridges = cartridgesRaw as CartridgeSpec[];
const projectiles = projectilesRaw as ProjectileSpec[];
const propellants = propellantsRaw as PropellantSpec[];
const primers = primersRaw as PrimerSpec[];

const c65 = cartridges.find((c) => c.id === '65_creedmoor')!;
const b65 = projectiles.find((p) => p.id === 'hornady_65_eldm_140')!;
const p65 = propellants.find((p) => p.id === 'hodgdon_h4350')!;
const pr65 = primers.find((p) => p.id === c65.default_primer_id) || primers[0];

describe('ballisticsEngine (RK4 interior ballistics)', () => {
  it('converges consistently across RK4 time steps (1.0us, 2.5us, 5.0us)', () => {
    const base = {
      cartridge: c65,
      projectile: b65,
      propellant: p65,
      chargeGrains: 41.5,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
    };

    const fine = simulateInteriorBallistics({ ...base, solverOptions: { odeTimeStepUs: 1.0 } });
    const std = simulateInteriorBallistics({ ...base, solverOptions: { odeTimeStepUs: 2.5 } });
    const fast = simulateInteriorBallistics({ ...base, solverOptions: { odeTimeStepUs: 5.0 } });

    expect(Math.abs(std.max_pressure_bar - fine.max_pressure_bar)).toBeLessThanOrEqual(5);
    expect(Math.abs(fast.max_pressure_bar - fine.max_pressure_bar)).toBeLessThanOrEqual(15);
    expect(Math.abs(std.muzzle_velocity_fps - fine.muzzle_velocity_fps)).toBeLessThanOrEqual(3);
    expect(Math.abs(std.barrel_time_ms - fine.barrel_time_ms)).toBeLessThan(0.005);
    expect(std.steps.length).toBeGreaterThan(20);
  });

  it('flags danger strictly above 100% MAP and honors custom caution threshold', () => {
    const lowMapCartridge: CartridgeSpec = { ...c65, max_pressure_bar: 3700, max_pressure_psi: 53664 };
    const over = simulateInteriorBallistics({
      cartridge: lowMapCartridge,
      projectile: b65,
      propellant: p65,
      chargeGrains: 44.0,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
    });
    expect(over.max_pressure_bar).toBeGreaterThan(lowMapCartridge.max_pressure_bar);
    expect(over.pressure_status).toBe('danger');

    // Configure MAP so load is at ~92% MAP: safe at 95% threshold, caution at 90% threshold
    const tunedMapBar = Math.round(over.max_pressure_bar / 0.92);
    const tunedCartridge: CartridgeSpec = {
      ...c65,
      max_pressure_bar: tunedMapBar,
      max_pressure_psi: Math.round(tunedMapBar * 14.503773773),
    };
    const at95 = simulateInteriorBallistics({
      cartridge: tunedCartridge,
      projectile: b65,
      propellant: p65,
      chargeGrains: 44.0,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
      solverOptions: { mapWarningThresholdPct: 95 },
    });
    const at90 = simulateInteriorBallistics({
      cartridge: tunedCartridge,
      projectile: b65,
      propellant: p65,
      chargeGrains: 44.0,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
      solverOptions: { mapWarningThresholdPct: 90 },
    });
    expect(at95.pressure_status).toBe('safe');
    expect(at90.pressure_status).toBe('caution');
  });

  it('wires lagrangeFactor, heatLossPct, and monolithicEngravingBar into solver results', () => {
    const base = {
      cartridge: c65,
      projectile: b65,
      propellant: p65,
      chargeGrains: 41.5,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
    };

    const lowLoss = simulateInteriorBallistics({ ...base, solverOptions: { heatLossPct: 5 } });
    const highLoss = simulateInteriorBallistics({ ...base, solverOptions: { heatLossPct: 28 } });
    expect(lowLoss.muzzle_velocity_fps).toBeGreaterThan(highLoss.muzzle_velocity_fps);

    const lightGas = simulateInteriorBallistics({ ...base, solverOptions: { lagrangeFactor: 0.25 } });
    const heavyGas = simulateInteriorBallistics({ ...base, solverOptions: { lagrangeFactor: 0.45 } });
    expect(lightGas.muzzle_velocity_fps).toBeGreaterThan(heavyGas.muzzle_velocity_fps);

    const monoBullet = projectiles.find((p) => isMonolithicProjectile(p) && Math.abs(p.caliber_in - 0.264) < 0.005)!;
    expect(monoBullet).toBeDefined();
    const monoLowP0 = simulateInteriorBallistics({
      ...base,
      projectile: monoBullet,
      shotStartPressureBar: monoBullet.shot_start_pressure_bar,
      solverOptions: { monolithicEngravingBar: 250 },
    });
    const monoHighP0 = simulateInteriorBallistics({
      ...base,
      projectile: monoBullet,
      shotStartPressureBar: monoBullet.shot_start_pressure_bar,
      solverOptions: { monolithicEngravingBar: 500 },
    });
    expect(monoHighP0.max_pressure_bar).toBeGreaterThan(monoLowP0.max_pressure_bar);
  });

  it('guards against degenerate or invalid inputs without producing NaN', () => {
    const res = simulateInteriorBallistics({
      cartridge: { ...c65, bore_area_sq_in: 0, overflow_capacity_gr_h2o: -5, max_pressure_bar: 0 },
      projectile: { ...b65, weight_grains: 0 },
      propellant: { ...p65, bulk_density_g_cm3: 0, solid_density_g_cm3: 0, ratio_specific_heats: 0.9 },
      chargeGrains: -10,
      barrelLengthInches: -4,
      seatingDepthInches: -1,
      shotStartPressureBar: -100,
    });
    expect(Number.isFinite(res.max_pressure_bar)).toBe(true);
    expect(Number.isFinite(res.muzzle_velocity_fps)).toBe(true);
    expect(Number.isFinite(res.propellant_burnt_pct)).toBe(true);
    expect(Number.isFinite(res.barrel_time_ms)).toBe(true);
  });

  it('preserves -10% starting charge reduction on low-MAP handgun cartridges (< 1700 bar)', () => {
    const c45 = cartridges.find((c) => c.name === '.45 ACP (Auto Colt Pistol)')!;
    const b45 = projectiles.find((p) => Math.abs(p.caliber_in - c45.bullet_diameter_in) <= 0.003)!;
    const bullseye = propellants.find((p) => p.name.toLowerCase().includes('bullseye'))!;

    const env = computeSafeChargeEnvelope({
      cartridge: c45,
      projectile: b45,
      propellant: bullseye,
      chargeGrains: 5.0,
      barrelLengthInches: c45.default_barrel_length_in,
      seatingDepthInches: b45.default_seating_depth_in,
      shotStartPressureBar: b45.shot_start_pressure_bar,
    });

    expect(env.mapPressureBar).toBeLessThan(1700);
    expect(env.startLoad.chargeGrains).toBeLessThanOrEqual(Number((env.maxSafeLoad.chargeGrains * 0.9).toFixed(1)));
  });

  it('steps barrel length monotonically and reverse-solves Ba to target velocity', () => {
    const steps = generateBarrelLengthSteps(c65, b65, p65, 41.5, 24, b65.default_seating_depth_in, pr65);
    expect(steps.length).toBeGreaterThan(5);
    expect(steps[steps.length - 1].muzzleVelocityFps).toBeGreaterThan(steps[0].muzzleVelocityFps);

    const cal = reverseSolveBaFromTarget(c65, b65, p65, {
      targetVelocityFps: 2800,
      chargeGrains: 41.5,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      primer: pr65,
    });
    expect(Math.abs(cal.velocityDeltaFps)).toBeLessThanOrEqual(5);
  });

  it('uses official SAAMI MAP values and maintains catalog integrity across primers, propellants, and cartridges', () => {
    const mapById = new Map(cartridges.map((c) => [c.id, c]));
    expect(mapById.get('223_rem')?.max_pressure_psi).toBe(55000);
    expect(mapById.get('308_win')?.max_pressure_psi).toBe(62000);
    expect(mapById.get('65_creedmoor')?.max_pressure_psi).toBe(62000);
    expect(mapById.get('38_special')?.max_pressure_psi).toBe(18500);
    expect(mapById.get('9mm_parabellum')?.max_pressure_psi).toBe(35000);
    expect(mapById.get('9mm_parabellum')?.name.toLowerCase()).toContain('luger');
    expect(mapById.get('75x55_swiss')?.bullet_diameter_in).toBe(0.308);

    // All standard large-rifle primers must use realistic LRP cup thickness (>= 0.025")
    const lrpPrimers = primers.filter((p) => p.pocket_size === 'large_rifle');
    expect(lrpPrimers.length).toBeGreaterThan(20);
    for (const pr of lrpPrimers) {
      expect(pr.cup_thickness_in).toBeGreaterThanOrEqual(0.025);
    }

    // Burn chart rankings must be contiguous 1..N and monotonic with descending burn_rate_ba
    const ranked = [...propellants].sort((a, b) => (a.burn_chart_ranking ?? 999) - (b.burn_chart_ranking ?? 999));
    ranked.forEach((p, idx) => {
      expect(p.burn_chart_ranking).toBe(idx + 1);
      if (idx > 0) {
        expect(p.burn_rate_ba).toBeLessThanOrEqual(ranked[idx - 1].burn_rate_ba);
      }
    });
  });

  it('tracks published reloading manual benchmarks across rifle, handgun, and .50 BMG loads', () => {
    const runBenchmark = (
      cartId: string,
      cal: number,
      wt: number,
      projHint: string,
      propHint: string,
      chargeGr: number,
      bblIn: number,
      coalIn: number
    ) => {
      const cart = cartridges.find((c) => c.id === cartId)!;
      const proj =
        projectiles.find(
          (b) =>
            Math.abs(b.caliber_in - cal) <= 0.002 &&
            Math.abs(b.weight_grains - wt) <= 2 &&
            b.name.toLowerCase().includes(projHint.toLowerCase())
        ) || projectiles.find((b) => Math.abs(b.caliber_in - cal) <= 0.002 && Math.abs(b.weight_grains - wt) <= 2)!;
      const prop =
        propellants.find((p) => p.name.toLowerCase() === propHint.toLowerCase()) ||
        propellants.find((p) => p.name.toLowerCase().includes(propHint.toLowerCase()))!;
      const primer = primers.find((p) => p.id === cart.default_primer_id) || primers[0];
      const seating = Math.max(0.08, cart.case_length_in + proj.length_in - coalIn);
      return simulateInteriorBallistics({
        cartridge: { ...cart, coal_in: coalIn },
        projectile: proj,
        propellant: prop,
        primer,
        chargeGrains: chargeGr,
        barrelLengthInches: bblIn,
        seatingDepthInches: seating,
        shotStartPressureBar: proj.shot_start_pressure_bar,
      });
    };

    const r308 = runBenchmark('308_win', 0.308, 168, 'MatchKing', 'Varget', 44.0, 24, 2.8);
    expect(r308.muzzle_velocity_fps).toBeGreaterThan(2550);
    expect(r308.muzzle_velocity_fps).toBeLessThan(2800);
    expect(r308.max_pressure_psi).toBeGreaterThan(50000);
    expect(r308.max_pressure_psi).toBeLessThan(63000);

    const r65 = runBenchmark('65_creedmoor', 0.264, 140, 'ELD', 'H4350', 41.5, 24, 2.82);
    expect(r65.muzzle_velocity_fps).toBeGreaterThan(2600);
    expect(r65.muzzle_velocity_fps).toBeLessThan(2820);
    expect(r65.max_pressure_psi).toBeGreaterThan(50000);
    expect(r65.max_pressure_psi).toBeLessThan(63000);

    const r9mm = runBenchmark('9mm_parabellum', 0.355, 115, 'XTP', 'Titegroup', 4.5, 4, 1.125);
    expect(r9mm.muzzle_velocity_fps).toBeGreaterThan(1020);
    expect(r9mm.muzzle_velocity_fps).toBeLessThan(1240);
    expect(r9mm.propellant_burnt_pct).toBeGreaterThan(95);

    const r50 = runBenchmark('50_bmg', 0.51, 750, 'A-MAX', 'H50BMG', 225.0, 36, 5.45);
    expect(r50.muzzle_velocity_fps).toBeGreaterThan(2550);
    expect(r50.muzzle_velocity_fps).toBeLessThan(2900);
    expect(r50.max_pressure_psi).toBeGreaterThan(44000);
    expect(r50.max_pressure_psi).toBeLessThan(58000);
  });
});
