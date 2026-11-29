import React from 'react';
import { Gauge, Zap, Wind, Timer, Flame, Shield, Compass } from 'lucide-react';
import { SimulationResult } from '../../types/ballistics';
import { PressureUnit } from '../../types/settings';
import { StabilityResult } from '../../utils/stabilityEngine';
import {
  formatPressure,
  formatVelocity,
  formatEnergy,
  formatLength,
} from '../../utils/formatters';

interface DiagnosticsDeckProps {
  result: SimulationResult;
  mapPressureBar: number;
  isMetric: boolean;
  pressureUnit: PressureUnit;
  recoilEnergyFtLbs?: number;
  recoilVelocityFps?: number;
  stability?: StabilityResult;
  onOpenRecoil?: () => void;
  onOpenTrajectory?: () => void;
}

export const DiagnosticsDeck: React.FC<DiagnosticsDeckProps> = ({
  result,
  mapPressureBar,
  isMetric,
  pressureUnit,
  recoilEnergyFtLbs,
  recoilVelocityFps,
  stability,
  onOpenRecoil,
  onOpenTrajectory,
}) => {
  const statusClass =
    result.pressure_status === 'danger'
      ? 'status-danger'
      : result.pressure_status === 'caution'
        ? 'status-caution'
        : 'status-safe';

  const stabilityTone = !stability
    ? ''
    : stability.classification === 'optimal'
      ? 'status-safe-text'
      : stability.classification === 'over_stabilized'
        ? 'accent-text'
        : stability.classification === 'marginal'
          ? 'status-caution-text'
          : 'status-danger-text';

  const stabilityLabel = !stability
    ? 'Twist solver ready'
    : stability.classification === 'optimal'
      ? 'Optimal stability'
      : stability.classification === 'over_stabilized'
        ? 'Over-stabilized'
        : stability.classification === 'marginal'
          ? 'Marginal stability'
          : 'Unstable (Tumbling)';

  return (
    <div className="diagnostics-grid">
      <div className={`diag-card ${statusClass}`}>
        <div className="diag-header">
          <span className="diag-title">Peak Pressure (Pmax)</span>
          <Gauge size={14} />
        </div>
        <div className="diag-value diag-value-inherit">
          {formatPressure(result.max_pressure_bar, isMetric, pressureUnit)}
        </div>
        <div className="diag-sub">
          {result.pressure_margin_pct}% of MAP ({formatPressure(mapPressureBar, isMetric, pressureUnit)})
        </div>
      </div>

      <div className="diag-card">
        <div className="diag-header">
          <span className="diag-title">Muzzle Velocity (V0)</span>
          <Zap size={14} className="accent-icon" />
        </div>
        <div className="diag-value accent-text">
          {formatVelocity(result.muzzle_velocity_fps, isMetric)}
        </div>
        <div className="diag-sub">
          {isMetric ? `${result.muzzle_velocity_fps} fps` : `${result.muzzle_velocity_mps} m/s`}
        </div>
      </div>

      <div className="diag-card">
        <div className="diag-header">
          <span className="diag-title">Muzzle Energy (E0)</span>
          <Zap size={14} className="muted-icon" />
        </div>
        <div className="diag-value">{formatEnergy(result.muzzle_energy_ft_lbs, isMetric)}</div>
        <div className="diag-sub">
          Efficiency: <strong>{result.ballistic_efficiency_pct}%</strong>
        </div>
      </div>

      <div className="diag-card">
        <div className="diag-header">
          <span className="diag-title">Barrel Time</span>
          <Timer size={14} className="muted-icon" />
        </div>
        <div className="diag-value">{result.barrel_time_ms.toFixed(4)} ms</div>
        <div className="diag-sub">
          Peak: {result.max_pressure_time_ms.toFixed(3)} ms ({formatLength(result.max_pressure_travel_in, 2, isMetric)})
        </div>
      </div>

      <div className="diag-card">
        <div className="diag-header">
          <span className="diag-title">Powder Burned</span>
          <Flame size={14} className="muted-icon" />
        </div>
        <div className={`diag-value ${result.propellant_burnt_pct < 95 ? 'status-caution-text' : ''}`}>
          {result.propellant_burnt_pct}%
        </div>
        <div className="diag-sub">
          {result.propellant_burnt_pct < 95 ? 'Unburned powder flash' : 'Complete combustion'}
        </div>
      </div>

      <div className="diag-card">
        <div className="diag-header">
          <span className="diag-title">Muzzle Pressure</span>
          <Wind size={14} className="muted-icon" />
        </div>
        <div className="diag-value">
          {formatPressure(result.muzzle_pressure_bar, isMetric, pressureUnit)}
        </div>
        <div className="diag-sub">Exit port pressure</div>
      </div>

      <button
        type="button"
        className="diag-card diag-card-btn"
        onClick={onOpenRecoil}
        title="Open Free Recoil Calculator"
      >
        <div className="diag-header">
          <span className="diag-title">Free Recoil</span>
          <Shield size={14} className="muted-icon" />
        </div>
        <div className="diag-value">
          {recoilEnergyFtLbs !== undefined ? formatEnergy(recoilEnergyFtLbs, isMetric) : '--'}
        </div>
        <div className="diag-sub">
          {recoilVelocityFps !== undefined
            ? `Vel: ${formatVelocity(recoilVelocityFps, isMetric)}`
            : 'Recoil engine'}
        </div>
      </button>

      <button
        type="button"
        className="diag-card diag-card-btn"
        onClick={onOpenTrajectory}
        title="Open Downrange Trajectory Table"
      >
        <div className="diag-header">
          <span className="diag-title">Stability (Sg)</span>
          <Compass size={14} className={stabilityTone || 'muted-icon'} />
        </div>
        <div className={`diag-value ${stabilityTone}`}>
          {stability !== undefined ? `Sg ${stability.sg.toFixed(2)}` : '--'}
        </div>
        <div className={`diag-sub ${stabilityTone}`}>{stabilityLabel}</div>
      </button>
    </div>
  );
};
