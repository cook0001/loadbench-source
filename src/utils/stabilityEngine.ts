export interface StabilityInput {
  bulletWeightGrains: number;
  bulletLengthInches: number;
  bulletDiameterInches: number;
  barrelTwistInches: number;
  muzzleVelocityFps: number;
  temperatureF?: number;
  pressureInHg?: number;
  isMonolithic?: boolean;
}

export type StabilityClassification = 'unstable' | 'marginal' | 'optimal' | 'over_stabilized';

export interface StabilityResult {
  sg: number;
  classification: StabilityClassification;
  statusLabel: string;
  statusColor: string;
  minTwistInches: number;
  optimalTwistInches: number;
  bcRetentionPct: number;
}

/**
 * Don Miller (ARL) gyroscopic stability formula with velocity and atmospheric density
 * corrections. Monolithic copper bullets are inherently accounted for by their actual
 * physical length l in the l(1 + l^2) denominator, and use a stricter 1.5 optimal threshold.
 */
export function calculateGyroscopicStability(input: StabilityInput): StabilityResult {
  const {
    bulletWeightGrains,
    bulletLengthInches,
    bulletDiameterInches,
    barrelTwistInches,
    muzzleVelocityFps,
    temperatureF = 59,
    pressureInHg = 29.92,
    isMonolithic = false,
  } = input;

  const d = Math.max(0.1, Number.isFinite(bulletDiameterInches) ? bulletDiameterInches : 0.308);
  const m = Math.max(1, Number.isFinite(bulletWeightGrains) ? bulletWeightGrains : 140);
  const lInches = Math.max(d * 1.05, Number.isFinite(bulletLengthInches) ? bulletLengthInches : d * 3);
  const twist = Math.max(2.0, Number.isFinite(barrelTwistInches) ? barrelTwistInches : 8);
  const v = Math.max(400, Number.isFinite(muzzleVelocityFps) ? muzzleVelocityFps : 2700);

  const lCal = lInches / d;
  const tCal = twist / d;

  const denom = tCal * tCal * Math.pow(d, 3) * lCal * (1 + lCal * lCal);
  const sgBase = (30 * m) / denom;

  const velFactor = Math.pow(v / 2800, 1 / 3);
  const tempK = (temperatureF + 459.67) / (59 + 459.67);
  const pressK = 29.92 / Math.max(15, pressureInHg);
  const atmoFactor = tempK * pressK;

  const rawSg = sgBase * velFactor * atmoFactor;
  const sg = Number(Math.max(0.1, rawSg).toFixed(2));

  const optimalMinSg = isMonolithic ? 1.5 : 1.4;
  const minTwistInches = Number((twist * Math.sqrt(sg / optimalMinSg)).toFixed(1));
  const optimalTwistInches = Number((twist * Math.sqrt(sg / 1.75)).toFixed(1));

  let classification: StabilityClassification = 'optimal';
  let statusLabel = `Optimal Match Stability (${optimalMinSg.toFixed(1)} - 2.2)`;
  let statusColor = 'var(--status-safe)';
  let bcRetentionPct = 100;

  if (sg < 1.0) {
    classification = 'unstable';
    statusLabel = 'Unstable (Tumbling / Keyholing)';
    statusColor = 'var(--status-danger)';
    bcRetentionPct = Math.round(sg * 70);
  } else if (sg < optimalMinSg) {
    classification = 'marginal';
    statusLabel = 'Marginally Stable (Hunting Acceptable)';
    statusColor = 'var(--status-caution)';
    bcRetentionPct = Math.round(100 - (optimalMinSg - sg) * 25);
  } else if (sg <= 2.2) {
    classification = 'optimal';
    statusLabel = `Optimal Match Stability (${optimalMinSg.toFixed(1)} - 2.2)`;
    statusColor = 'var(--status-safe)';
    bcRetentionPct = 100;
  } else {
    classification = 'over_stabilized';
    statusLabel = 'Over-Stabilized (Elevated Spin Drift)';
    statusColor = 'var(--accent-primary)';
    bcRetentionPct = 100;
  }

  return {
    sg,
    classification,
    statusLabel,
    statusColor,
    minTwistInches,
    optimalTwistInches,
    bcRetentionPct,
  };
}
