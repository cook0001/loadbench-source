import React, { useMemo } from 'react';
import { Target, Droplets, ShieldAlert, Zap } from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { PrimerSpec, PrimerPocketSize } from '../../types/primer';
import { PressureUnit } from '../../types/settings';
import {
  formatLength,
  inchesToMm,
  mmToInches,
  barToDisplayPressure,
  displayPressureToBar,
  pressureUnitLabel,
  formatPressure,
} from '../../utils/formatters';

interface CartridgeDeckProps {
  cartridge: CartridgeSpec;
  onChangeCartridge: (updated: CartridgeSpec) => void;
  barrelLength: number;
  onChangeBarrelLength: (val: number) => void;
  selectedPrimerPocket: PrimerPocketSize;
  onChangePrimerPocket: (pocket: PrimerPocketSize) => void;
  selectedPrimer: PrimerSpec;
  onChangePrimer: (primer: PrimerSpec) => void;
  primers: PrimerSpec[];
  onOpenCaseWaterModal?: () => void;
  isMetric: boolean;
  pressureUnit: PressureUnit;
}

const POCKET_LABELS: Record<PrimerPocketSize, string> = {
  small_rifle: 'Small Rifle (SRP)',
  large_rifle: 'Large Rifle (LRP)',
  small_pistol: 'Small Pistol (SPP)',
  large_pistol: 'Large Pistol (LPP)',
  bmg_50: '.50 BMG Heavy',
};

export const CartridgeDeck: React.FC<CartridgeDeckProps> = ({
  cartridge,
  onChangeCartridge,
  barrelLength,
  onChangeBarrelLength,
  selectedPrimerPocket,
  onChangePrimerPocket,
  selectedPrimer,
  onChangePrimer,
  primers,
  onOpenCaseWaterModal,
  isMetric,
  pressureUnit,
}) => {
  const supportedPockets = cartridge.supported_primer_pockets || [
    cartridge.default_primer_pocket || 'large_rifle',
  ];
  const hasDualPockets = supportedPockets.length > 1;

  const availablePrimers = useMemo(
    () => primers.filter((p) => p.pocket_size === selectedPrimerPocket),
    [primers, selectedPrimerPocket]
  );

  const primersByManufacturer = useMemo(() => {
    const groups: Record<string, PrimerSpec[]> = {};
    for (const p of availablePrimers) {
      if (!groups[p.manufacturer]) groups[p.manufacturer] = [];
      groups[p.manufacturer].push(p);
    }
    return groups;
  }, [availablePrimers]);

  const isHighPressure = cartridge.max_pressure_psi >= 60000;
  const isThinCup =
    selectedPrimer.cup_thickness_in <= 0.02 && selectedPrimer.pocket_size.includes('rifle');
  const showPiercingWarning = isHighPressure && isThinCup;
  const recommendedPrimerHint =
    selectedPrimerPocket === 'small_rifle'
      ? '0.025" thick-cup SRP (e.g. CCI 450, CCI BR-4, or Rem 7-1/2)'
      : '0.027" thick-cup LRP (e.g. CCI 250, CCI BR-2, or Fed 215M)';

  const displayMapValue = barToDisplayPressure(cartridge.max_pressure_bar, isMetric, pressureUnit);
  const displayBarrelValue = isMetric ? Number(inchesToMm(barrelLength).toFixed(1)) : Number(barrelLength.toFixed(2));

  return (
    <section className="deck-card">
      <div className="deck-header">
        <div className="deck-title">
          <Target size={14} className="shrink-0" />
          <span>1. Cartridge &amp; Primer Ignition</span>
        </div>
        <span className="deck-meta">
          Standard: <strong className="text-primary">{cartridge.standard}</strong>
        </span>
      </div>

      <div className="deck-grid">
        <div className="input-field">
          <label className="input-label">Case Length ({isMetric ? 'mm' : 'in'})</label>
          <input
            type="number"
            step={isMetric ? '0.05' : '0.001'}
            min="0.1"
            className="input-control"
            value={isMetric ? Number(inchesToMm(cartridge.case_length_in).toFixed(2)) : cartridge.case_length_in}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeCartridge({
                ...cartridge,
                case_length_in: isMetric ? mmToInches(val) : val,
              });
            }}
          />
        </div>

        <div className="input-field">
          <label className="input-label">Overall Length COAL ({isMetric ? 'mm' : 'in'})</label>
          <input
            type="number"
            step={isMetric ? '0.05' : '0.001'}
            min="0.1"
            className="input-control"
            value={isMetric ? Number(inchesToMm(cartridge.coal_in).toFixed(2)) : cartridge.coal_in}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeCartridge({
                ...cartridge,
                coal_in: isMetric ? mmToInches(val) : val,
              });
            }}
          />
        </div>

        <div className="input-field">
          <div className="label-row">
            <label className="input-label">Case Capacity (gr H2O)</label>
            {onOpenCaseWaterModal && (
              <button
                type="button"
                onClick={onOpenCaseWaterModal}
                title="Calibrate case water volume with dry/wet scale measurements"
                className="inline-link-btn"
              >
                <Droplets size={11} />
                <span>Calibrate</span>
              </button>
            )}
          </div>
          <div className="input-with-unit">
            <input
              type="number"
              step="0.1"
              min="1"
              className="input-control"
              value={cartridge.overflow_capacity_gr_h2o}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isFinite(val) || val <= 0) return;
                onChangeCartridge({ ...cartridge, overflow_capacity_gr_h2o: val });
              }}
            />
            <span className="unit-tag">{(cartridge.overflow_capacity_gr_h2o * 0.06479891).toFixed(2)} cm³</span>
          </div>
        </div>

        <div className="input-field">
          <label className="input-label">Max Pressure (MAP Limit)</label>
          <div className="input-with-unit">
            <input
              type="number"
              step={pressureUnit === 'mpa' ? '1' : '10'}
              min="1"
              className="input-control"
              value={displayMapValue}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isFinite(val) || val <= 0) return;
                const bar = displayPressureToBar(val, isMetric, pressureUnit);
                onChangeCartridge({
                  ...cartridge,
                  max_pressure_bar: Math.round(bar),
                  max_pressure_psi: Math.round(bar * 14.503773773),
                });
              }}
            />
            <span className="unit-tag">{pressureUnitLabel(isMetric, pressureUnit)}</span>
          </div>
        </div>

        <div className="input-field grid-span-2">
          <div className="label-row">
            <label className="input-label">Barrel Length</label>
            <span className="mono-accent">{formatLength(barrelLength, 1, isMetric)}</span>
          </div>
          <div className="slider-container">
            <input
              type="range"
              min="2"
              max="36"
              step="0.25"
              className="range-slider"
              value={barrelLength}
              onChange={(e) => onChangeBarrelLength(parseFloat(e.target.value))}
            />
            <input
              type="number"
              step={isMetric ? '5' : '0.1'}
              min={isMetric ? '25' : '1'}
              className="input-control input-compact"
              aria-label={`Barrel length in ${isMetric ? 'mm' : 'inches'}`}
              value={displayBarrelValue}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!Number.isFinite(val) || val <= 0) return;
                onChangeBarrelLength(isMetric ? mmToInches(val) : val);
              }}
            />
            <span className="unit-tag">{isMetric ? 'mm' : 'in'}</span>
          </div>
        </div>
      </div>

      <div className="deck-subpanel">
        <div className="label-row">
          <div className="subpanel-title">
            <Zap size={12} />
            <span>Primer &amp; Ignition</span>
          </div>
          <span className="mono-muted">
            Pre-impulse: +{formatPressure(selectedPrimer.initial_pressure_bar, isMetric, pressureUnit)}
          </span>
        </div>

        {hasDualPockets && (
          <div className="pocket-row">
            <span className="muted-caption shrink-0">Primer Pocket:</span>
            <div className="segmented-group">
              {supportedPockets.map((p) => {
                const isActive = p === selectedPrimerPocket;
                return (
                  <button
                    type="button"
                    key={p}
                    onClick={() => {
                      onChangePrimerPocket(p);
                      const match =
                        primers.find((pr) => pr.pocket_size === p && pr.is_magnum === selectedPrimer.is_magnum) ||
                        primers.find((pr) => pr.pocket_size === p);
                      if (match) onChangePrimer(match);
                    }}
                    className={`segment-btn ${isActive ? 'active' : ''}`}
                  >
                    {POCKET_LABELS[p] || p}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="input-field">
          <select
            className="input-control select-sm"
            value={selectedPrimer.id}
            onChange={(e) => {
              const found = primers.find((p) => p.id === e.target.value);
              if (found) onChangePrimer(found);
            }}
          >
            {Object.keys(primersByManufacturer).length > 0 ? (
              Object.entries(primersByManufacturer).map(([mfg, list]) => (
                <optgroup key={mfg} label={`${mfg} (${list.length})`}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.is_magnum ? '[MAGNUM]' : ''} (Cup: {p.cup_thickness_in}&quot;, Brisance: {p.brisance_rating})
                    </option>
                  ))}
                </optgroup>
              ))
            ) : (
              <optgroup label={`${selectedPrimerPocket.replace('_', ' ').toUpperCase()} PRIMERS`}>
                {availablePrimers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.is_magnum ? '[MAGNUM]' : ''}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {selectedPrimer.description && (
            <span className="muted-caption">{selectedPrimer.description}</span>
          )}
        </div>

        {showPiercingWarning && (
          <div className="alert-banner alert-danger">
            <ShieldAlert size={13} className="shrink-0" />
            <span>
              Thin cup ({selectedPrimer.cup_thickness_in}&quot;) risks cratering/piercing at{' '}
              {formatPressure(cartridge.max_pressure_bar, isMetric, pressureUnit)}. Consider {recommendedPrimerHint}.
            </span>
          </div>
        )}
      </div>
    </section>
  );
};
