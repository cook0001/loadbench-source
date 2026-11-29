export interface TrajectoryInput {
  muzzleVelocityFps: number;
  bc: number;
  dragModel?: 'G1' | 'G7';
  bulletWeightGrains: number;
  sightHeightInches?: number;
  zeroRangeYards?: number;
  maxRangeYards?: number;
  stepYards?: number;
  vitalZoneDiameterInches?: number;
  windSpeedMph?: number;
  ambientTempF?: number;
  ambientPressureInHg?: number;
}

export interface TrajectoryStep {
  rangeYards: number;
  dropInches: number;
  elevationMoa: number;
  elevationMils: number;
  velocityFps: number;
  energyFtLbs: number;
  timeOfFlightSec: number;
  windDriftInches: number;
  windDriftMoa: number;
}

export interface TrajectoryResult {
  steps: TrajectoryStep[];
  mpbrYards: number;
  zeroRangeYards: number;
  maxOrdinateInches: number;
  maxOrdinateRangeYards: number;
}

// BRL / McCoy standard Mach vs Cd tables
const G1_DRAG_TABLE: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.2629], [0.05, 0.2558], [0.1, 0.2487], [0.15, 0.2413], [0.2, 0.2344],
  [0.25, 0.2278], [0.3, 0.2214], [0.35, 0.2155], [0.4, 0.2104], [0.45, 0.2061],
  [0.5, 0.2032], [0.55, 0.202], [0.6, 0.2034], [0.7, 0.2165], [0.725, 0.223],
  [0.75, 0.2313], [0.775, 0.2417], [0.8, 0.2546], [0.825, 0.2706], [0.85, 0.2901],
  [0.875, 0.3136], [0.9, 0.3415], [0.925, 0.3734], [0.95, 0.4084], [0.975, 0.4448],
  [1.0, 0.4805], [1.025, 0.5136], [1.05, 0.5427], [1.075, 0.5677], [1.1, 0.5883],
  [1.125, 0.6053], [1.15, 0.6191], [1.2, 0.6393], [1.25, 0.6518], [1.3, 0.6589],
  [1.35, 0.6621], [1.4, 0.6625], [1.45, 0.6607], [1.5, 0.6573], [1.55, 0.6528],
  [1.6, 0.6474], [1.65, 0.6413], [1.7, 0.6347], [1.75, 0.628], [1.8, 0.621],
  [1.85, 0.6141], [1.9, 0.6072], [1.95, 0.6003], [2.0, 0.5934], [2.05, 0.5867],
  [2.1, 0.5804], [2.15, 0.5743], [2.2, 0.5685], [2.25, 0.563], [2.3, 0.5577],
  [2.35, 0.5527], [2.4, 0.5481], [2.45, 0.5438], [2.5, 0.5397], [2.6, 0.5325],
  [2.7, 0.5264], [2.8, 0.5211], [2.9, 0.5168], [3.0, 0.5133], [3.1, 0.5105],
  [3.2, 0.5084], [3.3, 0.5067], [3.4, 0.5054], [3.5, 0.504], [3.6, 0.503],
  [3.7, 0.5022], [3.8, 0.5016], [3.9, 0.501], [4.0, 0.5006], [4.2, 0.4998],
  [4.4, 0.4995], [4.6, 0.4992], [4.8, 0.499], [5.0, 0.4988],
];

const G7_DRAG_TABLE: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.1198], [0.05, 0.1197], [0.1, 0.1196], [0.15, 0.1194], [0.2, 0.1193],
  [0.25, 0.1194], [0.3, 0.1194], [0.35, 0.1194], [0.4, 0.1193], [0.45, 0.1193],
  [0.5, 0.1194], [0.55, 0.1193], [0.6, 0.1194], [0.65, 0.1197], [0.7, 0.1202],
  [0.725, 0.1207], [0.75, 0.1215], [0.775, 0.1226], [0.8, 0.1242], [0.825, 0.1266],
  [0.85, 0.1306], [0.875, 0.1368], [0.9, 0.1464], [0.925, 0.166], [0.95, 0.2054],
  [0.975, 0.2993], [1.0, 0.3803], [1.025, 0.4015], [1.05, 0.4043], [1.075, 0.4034],
  [1.1, 0.4014], [1.125, 0.3987], [1.15, 0.3955], [1.2, 0.3884], [1.25, 0.381],
  [1.3, 0.3732], [1.35, 0.3657], [1.4, 0.358], [1.45, 0.3504], [1.5, 0.344],
  [1.55, 0.3376], [1.6, 0.3315], [1.65, 0.326], [1.7, 0.3209], [1.75, 0.316],
  [1.8, 0.3117], [1.85, 0.3078], [1.9, 0.3042], [1.95, 0.301], [2.0, 0.298],
  [2.05, 0.2951], [2.1, 0.2922], [2.15, 0.2892], [2.2, 0.2864], [2.25, 0.2835],
  [2.3, 0.2807], [2.35, 0.2779], [2.4, 0.2752], [2.45, 0.2725], [2.5, 0.2697],
  [2.55, 0.267], [2.6, 0.2643], [2.65, 0.2615], [2.7, 0.2588], [2.75, 0.2561],
  [2.8, 0.2533], [2.85, 0.2506], [2.9, 0.2479], [2.95, 0.2451], [3.0, 0.2424],
  [3.1, 0.2368], [3.2, 0.2313], [3.3, 0.2258], [3.4, 0.2205], [3.5, 0.2154],
  [3.6, 0.2106], [3.7, 0.206], [3.8, 0.2017], [3.9, 0.1975], [4.0, 0.1935],
  [4.2, 0.1861], [4.4, 0.1793], [4.6, 0.173], [4.8, 0.1672], [5.0, 0.1618],
];

// pi * rho_ICAO_lb_ft3 / (8 * 144), where rho_ICAO = 0.076474 lb/ft^3 at 59F, 29.92 inHg
const ICAO_DRAG_CONSTANT = (Math.PI * 0.076474) / (8 * 144);
const GRAVITY_FT_S2 = 32.17405;

export function lookupDragCoefficient(mach: number, dragModel: 'G1' | 'G7'): number {
  const table = dragModel === 'G7' ? G7_DRAG_TABLE : G1_DRAG_TABLE;
  if (mach <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (mach >= last[0]) return last[1];

  let lo = 0;
  let hi = table.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid][0] <= mach) lo = mid;
    else hi = mid;
  }
  const [m0, cd0] = table[lo];
  const [m1, cd1] = table[hi];
  const frac = (mach - m0) / (m1 - m0);
  return cd0 + frac * (cd1 - cd0);
}

interface FlightState {
  xFt: number;
  yFt: number;
  vx: number;
  vy: number;
  t: number;
}

function rk4Step(
  state: FlightState,
  dt: number,
  dragCoeffFactor: number,
  speedOfSoundFps: number,
  dragModel: 'G1' | 'G7'
): FlightState {
  const accel = (vx: number, vy: number) => {
    const speed = Math.hypot(vx, vy);
    if (speed < 1e-6) return { ax: 0, ay: -GRAVITY_FT_S2 };
    const cd = lookupDragCoefficient(speed / speedOfSoundFps, dragModel);
    const dragMag = dragCoeffFactor * cd * speed;
    return {
      ax: -dragMag * vx,
      ay: -GRAVITY_FT_S2 - dragMag * vy,
    };
  };

  const a1 = accel(state.vx, state.vy);
  const k1x = state.vx;
  const k1y = state.vy;

  const vx2 = state.vx + 0.5 * dt * a1.ax;
  const vy2 = state.vy + 0.5 * dt * a1.ay;
  const a2 = accel(vx2, vy2);

  const vx3 = state.vx + 0.5 * dt * a2.ax;
  const vy3 = state.vy + 0.5 * dt * a2.ay;
  const a3 = accel(vx3, vy3);

  const vx4 = state.vx + dt * a3.ax;
  const vy4 = state.vy + dt * a3.ay;
  const a4 = accel(vx4, vy4);

  return {
    xFt: state.xFt + (dt / 6) * (k1x + 2 * vx2 + 2 * vx3 + vx4),
    yFt: state.yFt + (dt / 6) * (k1y + 2 * vy2 + 2 * vy3 + vy4),
    vx: state.vx + (dt / 6) * (a1.ax + 2 * a2.ax + 2 * a3.ax + a4.ax),
    vy: state.vy + (dt / 6) * (a1.ay + 2 * a2.ay + 2 * a3.ay + a4.ay),
    t: state.t + dt,
  };
}

function simulateYAtRangeFt(
  thetaRad: number,
  v0: number,
  sightHeightFt: number,
  targetRangeFt: number,
  dragCoeffFactor: number,
  speedOfSoundFps: number,
  dragModel: 'G1' | 'G7'
): number {
  let state: FlightState = {
    xFt: 0,
    yFt: -sightHeightFt,
    vx: v0 * Math.cos(thetaRad),
    vy: v0 * Math.sin(thetaRad),
    t: 0,
  };
  const dt = 0.002;
  for (let i = 0; i < 15000 && state.xFt < targetRangeFt && state.vx > 50; i++) {
    const next = rk4Step(state, dt, dragCoeffFactor, speedOfSoundFps, dragModel);
    if (next.xFt >= targetRangeFt && next.xFt > state.xFt) {
      const frac = (targetRangeFt - state.xFt) / (next.xFt - state.xFt);
      return state.yFt + frac * (next.yFt - state.yFt);
    }
    state = next;
  }
  return state.yFt;
}

/**
 * RK4 point-mass exterior ballistics solver using standard BRL G1 and G7 drag tables,
 * ICAO atmospheric density scaling, and iterative bore zero-angle convergence.
 */
export function calculateDownrangeTrajectory(input: TrajectoryInput): TrajectoryResult {
  const {
    muzzleVelocityFps,
    bc,
    dragModel = 'G1',
    bulletWeightGrains,
    sightHeightInches = 1.5,
    zeroRangeYards = 100,
    maxRangeYards = 1000,
    stepYards = 100,
    vitalZoneDiameterInches = 6.0,
    windSpeedMph = 10,
    ambientTempF = 59,
    ambientPressureInHg = 29.92,
  } = input;

  const v0 = Math.max(400, Number.isFinite(muzzleVelocityFps) ? muzzleVelocityFps : 2600);
  const effectiveBc = Math.max(0.05, Number.isFinite(bc) ? bc : 0.4);
  const massGrains = Math.max(10, Number.isFinite(bulletWeightGrains) ? bulletWeightGrains : 140);
  const sightHeightFt = (Number.isFinite(sightHeightInches) ? sightHeightInches : 1.5) / 12;
  const zeroDistance = Math.max(10, Number.isFinite(zeroRangeYards) ? zeroRangeYards : 100);
  const maxRange = Math.max(zeroDistance, Number.isFinite(maxRangeYards) ? maxRangeYards : 1000);
  const safeStepYards = Math.max(10, Number.isFinite(stepYards) ? stepYards : 100);
  const windFps = ((Number.isFinite(windSpeedMph) ? windSpeedMph : 10) * 5280) / 3600;

  const tempR = Math.max(380, (Number.isFinite(ambientTempF) ? ambientTempF : 59) + 459.67);
  const pressInHg = Math.max(15, Number.isFinite(ambientPressureInHg) ? ambientPressureInHg : 29.92);
  const airDensityRatio = (pressInHg / 29.92) * (518.67 / tempR);
  const speedOfSoundFps = 49.0223 * Math.sqrt(tempR);
  const dragCoeffFactor = (airDensityRatio * ICAO_DRAG_CONSTANT) / effectiveBc;

  // Solve exact bore elevation angle so bullet crosses y = 0 at zeroDistance
  const zeroRangeFt = zeroDistance * 3;
  const tApprox = zeroRangeFt / v0;
  let thetaRad = Math.atan((0.5 * GRAVITY_FT_S2 * tApprox * tApprox + sightHeightFt) / zeroRangeFt);
  for (let iter = 0; iter < 5; iter++) {
    const yErrFt = simulateYAtRangeFt(
      thetaRad,
      v0,
      sightHeightFt,
      zeroRangeFt,
      dragCoeffFactor,
      speedOfSoundFps,
      dragModel
    );
    if (Math.abs(yErrFt) < 1e-5) break;
    thetaRad -= Math.atan2(yErrFt, zeroRangeFt);
  }

  const targetRanges: number[] = [];
  for (let r = 0; r <= maxRange; r += safeStepYards) {
    targetRanges.push(r);
  }
  if (!targetRanges.includes(zeroDistance)) {
    targetRanges.push(zeroDistance);
    targetRanges.sort((a, b) => a - b);
  }

  const sampledSteps = new Map<number, TrajectoryStep>();
  const initialEnergy = (massGrains * v0 * v0) / 450240;
  sampledSteps.set(0, {
    rangeYards: 0,
    dropInches: -Number((sightHeightFt * 12).toFixed(1)),
    elevationMoa: 0,
    elevationMils: 0,
    velocityFps: Math.round(v0),
    energyFtLbs: Math.round(initialEnergy),
    timeOfFlightSec: 0,
    windDriftInches: 0,
    windDriftMoa: 0,
  });

  let state: FlightState = {
    xFt: 0,
    yFt: -sightHeightFt,
    vx: v0 * Math.cos(thetaRad),
    vy: v0 * Math.sin(thetaRad),
    t: 0,
  };

  const dt = 0.002;
  const maxRangeFt = maxRange * 3;
  const vitalRadiusInches = (Number.isFinite(vitalZoneDiameterInches) ? vitalZoneDiameterInches : 6.0) / 2;
  let maxOrdinateInches = -sightHeightFt * 12;
  let maxOrdinateRangeYards = 0;
  let mpbrYards = 0;
  let nextTargetIdx = 1;

  for (let simCount = 0; simCount < 25000 && state.xFt <= maxRangeFt + 6 && state.vx > 50; simCount++) {
    const next = rk4Step(state, dt, dragCoeffFactor, speedOfSoundFps, dragModel);
    const yNextInches = next.yFt * 12;

    if (yNextInches > maxOrdinateInches) {
      maxOrdinateInches = yNextInches;
      maxOrdinateRangeYards = Math.round(next.xFt / 3);
    }

    if (mpbrYards === 0 && next.xFt > zeroRangeFt && yNextInches < -vitalRadiusInches) {
      const yPrevInches = state.yFt * 12;
      const frac =
        yPrevInches !== yNextInches ? (-vitalRadiusInches - yPrevInches) / (yNextInches - yPrevInches) : 1;
      mpbrYards = Math.round((state.xFt + frac * (next.xFt - state.xFt)) / 3);
    }

    while (nextTargetIdx < targetRanges.length) {
      const targetYd = targetRanges[nextTargetIdx];
      const targetFt = targetYd * 3;
      if (next.xFt < targetFt) break;

      const frac = next.xFt > state.xFt ? (targetFt - state.xFt) / (next.xFt - state.xFt) : 0;
      const interpYInches = (state.yFt + frac * (next.yFt - state.yFt)) * 12;
      const interpVx = state.vx + frac * (next.vx - state.vx);
      const interpVy = state.vy + frac * (next.vy - state.vy);
      const interpV = Math.hypot(interpVx, interpVy);
      const interpT = state.t + frac * dt;

      const dropRounded = Math.abs(interpYInches) < 0.05 ? 0 : Number(interpYInches.toFixed(1));
      const elevMoa = targetYd > 0 ? -Number((interpYInches / (targetYd * 0.01047198)).toFixed(1)) : 0;
      const elevMils = targetYd > 0 ? -Number((interpYInches / (targetYd * 0.036)).toFixed(1)) : 0;

      // Didion lag-time crosswind drift
      const lagTime = Math.max(0, interpT - targetFt / v0);
      const driftInches = Number((windFps * lagTime * 12).toFixed(1));
      const driftMoa = targetYd > 0 ? Number((driftInches / (targetYd * 0.01047198)).toFixed(1)) : 0;

      sampledSteps.set(targetYd, {
        rangeYards: targetYd,
        dropInches: dropRounded,
        elevationMoa: Object.is(elevMoa, -0) ? 0 : elevMoa,
        elevationMils: Object.is(elevMils, -0) ? 0 : elevMils,
        velocityFps: Math.round(interpV),
        energyFtLbs: Math.round((massGrains * interpV * interpV) / 450240),
        timeOfFlightSec: Number(interpT.toFixed(3)),
        windDriftInches: driftInches,
        windDriftMoa: driftMoa,
      });

      nextTargetIdx++;
    }

    state = next;
  }

  const steps = Array.from(sampledSteps.values()).sort((a, b) => a.rangeYards - b.rangeYards);

  return {
    steps,
    mpbrYards: mpbrYards > 0 ? mpbrYards : Math.round(zeroDistance * 1.45),
    zeroRangeYards: zeroDistance,
    maxOrdinateInches: Number(Math.max(0, maxOrdinateInches).toFixed(1)),
    maxOrdinateRangeYards,
  };
}
