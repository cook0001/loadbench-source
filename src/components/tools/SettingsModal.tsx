import React, { useState, useEffect } from 'react';
import { X, Settings, Sliders, Thermometer, ShieldAlert, Check, RotateCcw, User } from 'lucide-react';
import {
  LoadBenchSettings,
  DEFAULT_SETTINGS,
  PressureUnit,
  TemperatureUnit,
} from '../../types/settings';
import { fahrenheitToCelsius, celsiusToFahrenheit } from '../../utils/formatters';

export type { LoadBenchSettings };
export { DEFAULT_SETTINGS };

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: LoadBenchSettings;
  onSaveSettings: (newSettings: LoadBenchSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<LoadBenchSettings>(settings);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setForm(settings);
      setSavedSuccess(false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleUnitSystemChange = (nextMetric: boolean) => {
    setForm((prev) => ({
      ...prev,
      isMetric: nextMetric,
      pressureUnit: nextMetric ? (prev.pressureUnit === 'mpa' ? 'mpa' : 'bar') : 'psi',
      temperatureUnit: nextMetric ? 'c' : 'f',
    }));
  };

  const handleSave = () => {
    onSaveSettings(form);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('loadbench_author_name', form.authorName || '');
        localStorage.setItem('loadbench_default_lot_prefix', form.defaultLotPrefix || 'LOT-');
        localStorage.setItem('loadbench_default_rifle', form.defaultTargetRifle || '');
      } catch {
        // Ignore storage quota errors
      }
    }
    setSavedSuccess(true);
    setTimeout(() => onClose(), 250);
  };

  const handleResetDefaults = () => {
    setForm({ ...DEFAULT_SETTINGS });
  };

  const displayAmbientTemp =
    form.temperatureUnit === 'c'
      ? Number(fahrenheitToCelsius(form.defaultAmbientTempF).toFixed(1))
      : Number(form.defaultAmbientTempF.toFixed(1));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Settings size={16} className="accent-icon" />
            <span>Settings &amp; Solver Preferences</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close settings">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="surface-panel">
            <div className="section-heading">
              <Sliders size={14} className="accent-icon" />
              <span>Units &amp; Safety Alerts</span>
            </div>
            <div className="form-grid-2">
              <div className="input-field">
                <label className="input-label">Unit System</label>
                <select
                  className="input-control"
                  value={form.isMetric ? 'metric' : 'imperial'}
                  onChange={(e) => handleUnitSystemChange(e.target.value === 'metric')}
                >
                  <option value="imperial">US Imperial (gr, in, fps)</option>
                  <option value="metric">Metric (g, mm, m/s)</option>
                </select>
              </div>

              <div className="input-field">
                <label className="input-label">Pressure Unit</label>
                <select
                  className="input-control"
                  value={form.pressureUnit}
                  onChange={(e) => setForm({ ...form, pressureUnit: e.target.value as PressureUnit })}
                >
                  <option value="psi">PSI (SAAMI)</option>
                  <option value="bar">Bar (CIP)</option>
                  <option value="mpa">MPa (SI)</option>
                </select>
              </div>

              <div className="input-field">
                <label className="input-label">Temperature Scale</label>
                <select
                  className="input-control"
                  value={form.temperatureUnit}
                  onChange={(e) => setForm({ ...form, temperatureUnit: e.target.value as TemperatureUnit })}
                >
                  <option value="f">Fahrenheit (°F)</option>
                  <option value="c">Celsius (°C)</option>
                </select>
              </div>

              <div className="input-field">
                <label className="input-label">Caution Threshold (% MAP)</label>
                <select
                  className="input-control"
                  value={form.mapWarningThresholdPct}
                  onChange={(e) => setForm({ ...form, mapWarningThresholdPct: parseInt(e.target.value, 10) })}
                >
                  <option value="90">90% of MAP (Conservative)</option>
                  <option value="95">95% of MAP (Standard)</option>
                  <option value="100">100% of MAP (Danger strictly &gt;100%)</option>
                </select>
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.enableSoundAlerts}
                onChange={(e) => setForm({ ...form, enableSoundAlerts: e.target.checked })}
              />
              <span>Play subtle audio alert when peak pressure exceeds 100% MAP</span>
            </label>
          </div>

          <div className="surface-panel">
            <div className="section-heading">
              <ShieldAlert size={14} className="accent-icon" />
              <span>RK4 Interior Ballistics Solver</span>
            </div>
            <div className="form-grid-2">
              <div className="input-field">
                <div className="label-row">
                  <label className="input-label">RK4 Time Step (dt)</label>
                  <span className="mono-accent">{form.odeTimeStepUs.toFixed(1)} µs</span>
                </div>
                <select
                  className="input-control"
                  value={form.odeTimeStepUs}
                  onChange={(e) => setForm({ ...form, odeTimeStepUs: parseFloat(e.target.value) })}
                >
                  <option value="5">5.0 µs (Fast)</option>
                  <option value="2.5">2.5 µs (Standard RK4)</option>
                  <option value="1">1.0 µs (High Resolution)</option>
                </select>
              </div>

              <div className="input-field">
                <div className="label-row">
                  <label className="input-label">Lagrange Inertia Factor</label>
                  <span className="mono-accent">{form.lagrangeFactor.toFixed(3)}</span>
                </div>
                <select
                  className="input-control"
                  value={form.lagrangeFactor}
                  onChange={(e) => setForm({ ...form, lagrangeFactor: parseFloat(e.target.value) })}
                >
                  <option value="0.333">0.333 (Standard 1/3 Gradient)</option>
                  <option value="0.35">0.350 (Heavy Gas Column)</option>
                  <option value="0.315">0.315 (Light Gas Column)</option>
                </select>
              </div>

              <div className="input-field">
                <div className="label-row">
                  <label className="input-label">Barrel Thermal &amp; Friction Loss</label>
                  <span className="mono-accent">{form.heatLossPct}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  step="1"
                  className="range-slider"
                  value={form.heatLossPct}
                  onChange={(e) => setForm({ ...form, heatLossPct: parseFloat(e.target.value) })}
                />
              </div>

              <div className="input-field">
                <label className="input-label">Monolithic Engraving P0 (bar)</label>
                <input
                  type="number"
                  min="150"
                  max="700"
                  step="10"
                  className="input-control"
                  value={form.monolithicEngravingBar}
                  onChange={(e) =>
                    setForm({ ...form, monolithicEngravingBar: parseInt(e.target.value, 10) || 380 })
                  }
                />
              </div>
            </div>
          </div>

          <div className="surface-panel">
            <div className="section-heading">
              <Thermometer size={14} className="accent-icon" />
              <span>Ambient Atmospheric Standards (Stability &amp; Trajectory)</span>
            </div>
            <div className="form-grid-2">
              <div className="input-field">
                <label className="input-label">
                  Ambient Temperature ({form.temperatureUnit === 'c' ? '°C' : '°F'})
                </label>
                <input
                  type="number"
                  step="1"
                  className="input-control"
                  value={displayAmbientTemp}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    if (!Number.isFinite(parsed)) return;
                    const tempF = form.temperatureUnit === 'c' ? celsiusToFahrenheit(parsed) : parsed;
                    setForm({ ...form, defaultAmbientTempF: tempF });
                  }}
                />
              </div>

              <div className="input-field">
                <label className="input-label">Barometric Pressure (inHg)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input-control"
                  value={form.defaultAmbientPressureInHg}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultAmbientPressureInHg: parseFloat(e.target.value) || 29.92,
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="surface-panel">
            <div className="section-heading">
              <User size={14} className="accent-icon" />
              <span>Reloader Profile</span>
            </div>
            <div className="form-grid-3">
              <div className="input-field">
                <label className="input-label">Author / Reloader</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="e.g. A. Smith"
                  value={form.authorName}
                  onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                />
              </div>

              <div className="input-field">
                <label className="input-label">Default Lot Prefix</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="e.g. LOT-"
                  value={form.defaultLotPrefix}
                  onChange={(e) => setForm({ ...form, defaultLotPrefix: e.target.value })}
                />
              </div>

              <div className="input-field">
                <label className="input-label">Primary Target Rifle</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="e.g. Match Rifle 24in"
                  value={form.defaultTargetRifle}
                  onChange={(e) => setForm({ ...form, defaultTargetRifle: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer modal-footer-between">
          <button type="button" onClick={handleResetDefaults} className="btn btn-secondary">
            <RotateCcw size={12} />
            <span>Reset Defaults</span>
          </button>

          <div className="flex-row-gap-8">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleSave} className="btn btn-primary">
              <Check size={13} />
              <span>{savedSuccess ? 'Saved' : 'Save Preferences'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
