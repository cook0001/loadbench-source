export interface RecoilInput {
  bulletWeightGrains: number;
  powderChargeGrains: number;
  muzzleVelocityFps: number;
  rifleWeightLbs: number;
  muzzleBrakeEfficiencyPct?: number;
}

export interface RecoilResult {
  recoilEnergyFtLbs: number;
  recoilEnergyJoules: number;
  recoilVelocityFps: number;
  recoilVelocityMps: number;
  recoilImpulseLbSec: number;
  recoilImpulseNs: number;
  perceivedCategory: 'Mild / Varmint' | 'Moderate / Standard' | 'Heavy / Magnum' | 'Severe / Dangerous Game';
  effectiveReductionFtLbs: number;
}

/**
 * Momentum-conserving free recoil calculator.
 * A muzzle brake redirects only propellant gas ejecta momentum (not bullet momentum),
 * keeping recoil velocity, impulse, and kinetic energy physically consistent.
 */
export function calculateRecoilDynamics(input: RecoilInput): RecoilResult {
  const {
    bulletWeightGrains,
    powderChargeGrains,
    muzzleVelocityFps,
    rifleWeightLbs,
    muzzleBrakeEfficiencyPct = 0,
  } = input;

  const rifleMass = Math.max(1.0, Number.isFinite(rifleWeightLbs) ? rifleWeightLbs : 9.0);
  const bulletGr = Math.max(1, Number.isFinite(bulletWeightGrains) ? bulletWeightGrains : 140);
  const chargeGr = Math.max(0, Number.isFinite(powderChargeGrains) ? powderChargeGrains : 0);
  const mv = Math.max(0, Number.isFinite(muzzleVelocityFps) ? muzzleVelocityFps : 0);
  const brakeEff = Math.max(0, Math.min(0.85, (muzzleBrakeEfficiencyPct || 0) / 100));

  let vGas = 4700;
  if (mv < 1800) {
    vGas = Math.max(1200, mv * 1.5);
  } else if (mv < 2500) {
    vGas = 4000;
  }

  const bulletMomentumGrFps = bulletGr * mv;
  const gasMomentumGrFps = chargeGr * vGas;

  const bareMomentumGrFps = bulletMomentumGrFps + gasMomentumGrFps;
  const netMomentumGrFps = bulletMomentumGrFps + gasMomentumGrFps * (1 - brakeEff);

  const bareVelocityFps = bareMomentumGrFps / (rifleMass * 7000);
  const netVelocityFps = netMomentumGrFps / (rifleMass * 7000);

  const rawRecoilEnergyFtLbs = (rifleMass * bareVelocityFps * bareVelocityFps) / (2 * 32.17405);
  const netRecoilEnergyFtLbs = (rifleMass * netVelocityFps * netVelocityFps) / (2 * 32.17405);
  const reductionFtLbs = Math.max(0, rawRecoilEnergyFtLbs - netRecoilEnergyFtLbs);

  const netImpulseLbSec = netMomentumGrFps / (7000 * 32.17405);
  const recoilEnergyJoules = netRecoilEnergyFtLbs * 1.3558179483;
  const recoilVelocityMps = netVelocityFps * 0.3048;
  const recoilImpulseNs = netImpulseLbSec * 4.4482216;

  let perceivedCategory: RecoilResult['perceivedCategory'] = 'Moderate / Standard';
  if (netRecoilEnergyFtLbs < 10) {
    perceivedCategory = 'Mild / Varmint';
  } else if (netRecoilEnergyFtLbs < 25) {
    perceivedCategory = 'Moderate / Standard';
  } else if (netRecoilEnergyFtLbs < 45) {
    perceivedCategory = 'Heavy / Magnum';
  } else {
    perceivedCategory = 'Severe / Dangerous Game';
  }

  return {
    recoilEnergyFtLbs: Number(netRecoilEnergyFtLbs.toFixed(1)),
    recoilEnergyJoules: Number(recoilEnergyJoules.toFixed(1)),
    recoilVelocityFps: Number(netVelocityFps.toFixed(1)),
    recoilVelocityMps: Number(recoilVelocityMps.toFixed(2)),
    recoilImpulseLbSec: Number(netImpulseLbSec.toFixed(2)),
    recoilImpulseNs: Number(recoilImpulseNs.toFixed(2)),
    perceivedCategory,
    effectiveReductionFtLbs: Number(reductionFtLbs.toFixed(1)),
  };
}
