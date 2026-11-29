import React, { useState, useMemo } from 'react';
import { Flame, Zap, Sparkles } from 'lucide-react';
import { PropellantSpec } from '../../types/propellant';
import { TemperatureUnit } from '../../types/settings';
import {
  formatWeight,
  grainsToGrams,
  gramsToGrains,
  formatTemperature,
} from '../../utils/formatters';

interface PropellantDeckProps {
  propellants: PropellantSpec[];
  propellant: PropellantSpec;
  onChangePropellant: (updated: PropellantSpec) => void;
  chargeGrains: number;
  onChangeChargeGrains: (val: number) => void;
  loadingDensityPct: number;
  powderTemperatureF: number;
  onChangePowderTemperature: (temp: number) => void;
  baOffsetPct: number;
  onChangeBaOffsetPct: (val: number) => void;
  caseOverflowGrH2O: number;
  isMetric: boolean;
  temperatureUnit: TemperatureUnit;
  onOpenChargeSolver?: () => void;
  onOpenBurnChart?: () => void;
}

export const PropellantDeck: React.FC<PropellantDeckProps> = ({
  propellants,
  propellant,
  onChangePropellant,
  chargeGrains,
  onChangeChargeGrains,
  loadingDensityPct,
  powderTemperatureF,
  onChangePowderTemperature,
  baOffsetPct,
  onChangeBaOffsetPct,
  caseOverflowGrH2O,
  isMetric,
  temperatureUnit,
  onOpenChargeSolver,
  onOpenBurnChart,
}) => {
  const [brandFilter, setBrandFilter] = useState<string>('all');

  const manufacturers = useMemo(() => {
    const set = new Set<string>();
    propellants.forEach((p) => set.add(p.manufacturer));
    return Array.from(set).sort();
  }, [propellants]);

  const filteredPropellants = useMemo(() => {
    if (brandFilter === 'all') return propellants;
    return propellants.filter((p) => p.manufacturer === brandFilter);
  }, [propellants, brandFilter]);

  const groupedPropellants = useMemo(() => {
    const groups: Record<string, PropellantSpec[]> = {};
    filteredPropellants.forEach((p) => {
      if (!groups[p.manufacturer]) groups[p.manufacturer] = [];
      groups[p.manufacturer].push(p);
    });
    return groups;
  }, [filteredPropellants]);

  // Dynamic charge slider range adapts from small handgun loads (0.5 gr) up to .50 BMG (300 gr)
  const sliderMinGr = 0.5;
  const sliderMaxGr = useMemo(() => {
    const capacityEst = caseOverflowGrH2O * (propellant.bulk_density_g_cm3 || 0.92) * 1.25;
    return Math.max(15, Math.ceil(Math.max(capacityEst, chargeGrains * 1.2) / 5) * 5);
  }, [caseOverflowGrH2O, propellant.bulk_density_g_cm3, chargeGrains]);

  const fillTone =
    loadingDensityPct > 105
      ? 'danger'
      : loadingDensityPct > 100
        ? 'caution'
        : loadingDensityPct >= 85
          ? 'safe'
          : 'accent';

  const displayCharge = isMetric
    ? Number(grainsToGrams(chargeGrains).toFixed(2))
    : Number(chargeGrains.toFixed(1));

  const stepDeltaGr = isMetric ? gramsToGrains(0.01) : 0.1;

  return (
    <section className="deck-card">
      <div className="deck-header">
        <div className="deck-title">
          <Flame size={14} className="shrink-0" />
          <span>3. Propellant &amp; Charge</span>
        </div>
        <span className="deck-meta truncate-meta">
          {propellant.chemical_base === 'double_base' ? 'Double-Base' : 'Single-Base'} •{' '}
          {propellant.grain_geometry} {propellant.vmd_cc_gr ? `(${propellant.vmd_cc_gr} cc/gr)` : ''}
        </span>
      </div>

      <div className="filter-action-row">
        <div className="input-field flex-1">
          <label className="input-label">Propellant Manufacturer</label>
          <select
            className="input-control select-sm"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="all">All Brands ({propellants.length})</option>
            {manufacturers.map((m) => (
              <option key={m} value={m}>
                {m} ({propellants.filter((p) => p.manufacturer === m).length})
              </option>
            ))}
          </select>
        </div>
        {onOpenBurnChart && (
          <button
            type="button"
            onClick={onOpenBurnChart}
            className="btn btn-secondary btn-sm shrink-0"
            title="Open Relative Powder Burn Rate Chart"
          >
            <Flame size={13} />
            <span>Burn Chart</span>
          </button>
        )}
      </div>

      <div className="input-field">
        <div className="label-row">
          <label className="input-label">Propellant ({filteredPropellants.length})</label>
          <span className="mono-accent">Ba: {propellant.burn_rate_ba.toFixed(4)} 1/bar·s</span>
        </div>
        <select
          className="input-control"
          value={propellant.id}
          onChange={(e) => {
            const found = propellants.find((p) => p.id === e.target.value);
            if (found) onChangePropellant(found);
          }}
        >
          {Object.entries(groupedPropellants).map(([mfg, list]) => (
            <optgroup key={mfg} label={`${mfg} (${list.length})`}>
              {list.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Ba: {p.burn_rate_ba} | {p.grain_geometry})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="input-field">
        <div className="label-row">
          <div className="flex-row-gap-6">
            <label className="input-label">Charge Weight</label>
            {onOpenChargeSolver && (
              <button
                type="button"
                onClick={onOpenChargeSolver}
                className="badge-btn"
                title="Open Safe Working Range & Charge Solver"
              >
                <Zap size={10} />
                <span>Charge Solver</span>
              </button>
            )}
          </div>
          <span className="mono-accent-bold">{formatWeight(chargeGrains, 1, isMetric)}</span>
        </div>
        <div className="slider-container">
          <button
            type="button"
            onClick={() => onChangeChargeGrains(Math.max(0.1, Number((chargeGrains - stepDeltaGr).toFixed(2))))}
            className="step-btn"
            title={`Decrease by ${isMetric ? '0.01 g' : '0.1 gr'}`}
          >
            {isMetric ? '-0.01' : '-0.1'}
          </button>
          <input
            type="range"
            min={sliderMinGr}
            max={sliderMaxGr}
            step="0.1"
            className="range-slider"
            value={Math.min(sliderMaxGr, Math.max(sliderMinGr, chargeGrains))}
            onChange={(e) => onChangeChargeGrains(parseFloat(e.target.value))}
          />
          <button
            type="button"
            onClick={() => onChangeChargeGrains(Number((chargeGrains + stepDeltaGr).toFixed(2)))}
            className="step-btn"
            title={`Increase by ${isMetric ? '0.01 g' : '0.1 gr'}`}
          >
            {isMetric ? '+0.01' : '+0.1'}
          </button>
          <input
            type="number"
            step={isMetric ? '0.01' : '0.1'}
            min="0.1"
            className="input-control input-compact"
            aria-label={`Charge weight in ${isMetric ? 'grams' : 'grains'}`}
            value={displayCharge}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeChargeGrains(isMetric ? Number(gramsToGrains(val).toFixed(2)) : val);
            }}
          />
          <span className="unit-tag">{isMetric ? 'g' : 'gr'}</span>
        </div>
      </div>

      <div className="fill-meter">
        <div className="label-row">
          <span className="muted-caption">Filling Ratio (Loading Density)</span>
          <span className={`mono-strong fill-text-${fillTone}`}>
            {loadingDensityPct.toFixed(1)}% {loadingDensityPct > 100 ? '(Compressed)' : ''}
          </span>
        </div>
        <div className="fill-bar-track">
          <div
            className={`fill-bar-value fill-bg-${fillTone}`}
            style={{ width: `${Math.min(100, loadingDensityPct)}%` }}
          />
        </div>
      </div>

      <div className="input-field deck-divider-top">
        <div className="label-row">
          <label className="input-label">Powder Temperature</label>
          <span
            className={`mono-muted ${
              powderTemperatureF > 100
                ? 'status-danger-text'
                : powderTemperatureF < 32
                  ? 'accent-text'
                  : ''
            }`}
          >
            {formatTemperature(powderTemperatureF, temperatureUnit)}
            {powderTemperatureF > 100 ? ' [HOT]' : ''}
            {powderTemperatureF < 32 ? ' [COLD]' : ''}
          </span>
        </div>
        <div className="slider-container">
          <input
            type="range"
            min="-20"
            max="140"
            step="5"
            className="range-slider"
            value={powderTemperatureF}
            onChange={(e) => onChangePowderTemperature(parseFloat(e.target.value))}
          />
          <button
            type="button"
            onClick={() => onChangePowderTemperature(70)}
            className="step-btn"
            title="Reset powder temperature to standard 70°F / 21°C"
          >
            {formatTemperature(70, temperatureUnit)}
          </button>
        </div>
      </div>

      <div className="input-field deck-divider-top">
        <div className="label-row">
          <div className="flex-row-gap-6">
            <Sparkles size={12} className="accent-icon shrink-0" />
            <label className="input-label">Ba Calibration Offset</label>
          </div>
          <span
            className={`mono-muted ${
              baOffsetPct > 0 ? 'status-caution-text' : baOffsetPct < 0 ? 'accent-text' : ''
            }`}
          >
            {baOffsetPct >= 0 ? `+${baOffsetPct.toFixed(1)}%` : `${baOffsetPct.toFixed(1)}%`} (Ba:{' '}
            {(propellant.burn_rate_ba * (1 + baOffsetPct / 100)).toFixed(4)})
          </span>
        </div>
        <div className="slider-container">
          <input
            type="range"
            min="-15"
            max="15"
            step="0.5"
            className="range-slider"
            value={baOffsetPct}
            onChange={(e) => onChangeBaOffsetPct(parseFloat(e.target.value))}
          />
          <button
            type="button"
            onClick={() => onChangeBaOffsetPct(0)}
            className="step-btn"
            title="Reset Ba calibration offset"
          >
            Reset
          </button>
        </div>
      </div>
    </section>
  );
};
