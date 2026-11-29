import React, { useState, useEffect } from 'react';
import { X, Save, Download, Copy, Check } from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec, PrimerPocketSize } from '../../types/primer';
import { SimulationResult } from '../../types/ballistics';
import { PressureUnit } from '../../types/settings';
import { exportLoadRecipeJSON } from '../../utils/fileParsers';
import { formatPressure, formatVelocity, formatWeight } from '../../utils/formatters';

interface SaveLoadProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  primer: PrimerSpec;
  primerPocket: PrimerPocketSize;
  chargeGrains: number;
  barrelLengthInches: number;
  barrelTwistInches: number;
  seatingDepthInches: number;
  powderTemperatureF: number;
  isTouchingLands: boolean;
  baOffsetPct: number;
  simulationResult: SimulationResult;
  isMetric?: boolean;
  pressureUnit?: PressureUnit;
  defaultAuthor?: string;
  defaultLotPrefix?: string;
  defaultTargetRifle?: string;
}

export const SaveLoadProjectModal: React.FC<SaveLoadProjectModalProps> = ({
  isOpen,
  onClose,
  cartridge,
  projectile,
  propellant,
  primer,
  primerPocket,
  chargeGrains,
  barrelLengthInches,
  barrelTwistInches,
  seatingDepthInches,
  powderTemperatureF,
  isTouchingLands,
  baOffsetPct,
  simulationResult,
  isMetric = false,
  pressureUnit,
  defaultAuthor,
  defaultLotPrefix = 'LOT-',
  defaultTargetRifle,
}) => {
  const [recipeTitle, setRecipeTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [batchSize, setBatchSize] = useState(50);
  const [targetFirearm, setTargetFirearm] = useState('');
  const [cbtoInches, setCbtoInches] = useState('');
  const [jumpToLandsInches, setJumpToLandsInches] = useState('');
  const [notes, setNotes] = useState('');
  const [fileExt, setFileExt] = useState<'.loadbench' | '.ldb'>('.loadbench');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const prefix = defaultLotPrefix || 'LOT-';
      setRecipeTitle(`${cartridge.name} - ${projectile.weight_grains}gr ${projectile.name}`);
      const storedAuthor =
        defaultAuthor ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem('loadbench_author_name') || '' : '');
      const storedRifle =
        defaultTargetRifle ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem('loadbench_default_rifle') || '' : '');
      setAuthor(storedAuthor);
      setTargetFirearm(storedRifle);
      setLotNumber(`${prefix}${todayStr}-01`);
      setBatchSize(50);
      const estCbto = Number((cartridge.coal_in - projectile.length_in * 0.42).toFixed(3));
      setCbtoInches(String(estCbto));
      setJumpToLandsInches(isTouchingLands ? '0.000' : '0.020');
      setNotes('');
      setCopied(false);
    }
  }, [isOpen, cartridge, projectile, defaultAuthor, defaultLotPrefix, defaultTargetRifle, isTouchingLands]);

  if (!isOpen) return null;

  const buildJsonString = () => {
    const parsedCbto = cbtoInches ? parseFloat(cbtoInches) : null;
    const parsedJump = jumpToLandsInches ? parseFloat(jumpToLandsInches) : null;
    return exportLoadRecipeJSON({
      cartridge,
      projectile,
      propellant,
      primer,
      primerPocket,
      chargeGrains,
      barrelLengthInches,
      barrelTwistInches,
      seatingDepthInches,
      shotStartPressureBar: projectile.shot_start_pressure_bar,
      powderTemperatureF,
      isTouchingLands,
      baOffsetPct,
      cbtoInches: parsedCbto !== null && Number.isFinite(parsedCbto) ? parsedCbto : null,
      jumpToLandsInches: parsedJump !== null && Number.isFinite(parsedJump) ? parsedJump : null,
      metadata: {
        recipe_title: recipeTitle || `${cartridge.name} Load Recipe`,
        author: author || 'LoadBench User',
        lot_number: lotNumber || 'LOT-DEFAULT',
        batch_size: batchSize || 50,
        target_firearm: targetFirearm || null,
        notes: notes || '',
      },
      performance: {
        muzzle_velocity_fps: Math.round(simulationResult.muzzle_velocity_fps),
        muzzle_velocity_ms: Number((simulationResult.muzzle_velocity_fps * 0.3048).toFixed(1)),
        max_pressure_psi: Math.round(simulationResult.max_pressure_psi),
        max_pressure_bar: Number(simulationResult.max_pressure_bar.toFixed(1)),
        muzzle_energy_ft_lbs: Math.round(simulationResult.muzzle_energy_ft_lbs),
        propellant_burnt_pct: Number(simulationResult.propellant_burnt_pct.toFixed(1)),
        loading_density_pct: simulationResult.loading_density_pct,
        barrel_time_ms: Number(simulationResult.barrel_time_ms.toFixed(4)),
        pressure_status: simulationResult.pressure_status,
      },
    });
  };

  const handleDownload = () => {
    const jsonStr = buildJsonString();
    const blob = new Blob([jsonStr], { type: 'application/vnd.loadbench.recipe+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeCartridge = cartridge.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeLot = (lotNumber || 'RECIPE').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `${safeCartridge}_${projectile.weight_grains}gr_${safeLot}${fileExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    if (author && typeof localStorage !== 'undefined') {
      localStorage.setItem('loadbench_author_name', author);
    }
    onClose();
  };

  const handleCopy = () => {
    const jsonStr = buildJsonString();
    navigator.clipboard
      .writeText(jsonStr)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Save size={16} className="accent-icon" />
            <span>Save Load Recipe (.loadbench / .ldb)</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close save recipe dialog">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lead">
            Save the complete handload recipe with full cartridge, projectile, propellant, primer, and simulation telemetry for lossless reloading.
          </p>

          <div className="form-grid-2-1">
            <div className="input-field">
              <label className="input-label">Recipe Title</label>
              <input
                type="text"
                className="input-control"
                value={recipeTitle}
                onChange={(e) => setRecipeTitle(e.target.value)}
              />
            </div>
            <div className="input-field">
              <label className="input-label">File Format</label>
              <select
                className="input-control"
                value={fileExt}
                onChange={(e) => setFileExt(e.target.value as '.loadbench' | '.ldb')}
              >
                <option value=".loadbench">.loadbench (Standard)</option>
                <option value=".ldb">.ldb (Short Extension)</option>
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="input-field">
              <label className="input-label">Author / Reloader</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. A. Smith"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div className="input-field">
              <label className="input-label">Production Lot #</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. LOT-20261128-01"
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
              />
            </div>
            <div className="input-field">
              <label className="input-label">Batch Size</label>
              <input
                type="number"
                min="1"
                max="10000"
                className="input-control"
                value={batchSize}
                onChange={(e) => setBatchSize(parseInt(e.target.value, 10) || 1)}
              />
            </div>
          </div>

          <div className="form-grid-3">
            <div className="input-field">
              <label className="input-label">Target Firearm</label>
              <input
                type="text"
                className="input-control"
                placeholder="e.g. Bolt Rifle 24in"
                value={targetFirearm}
                onChange={(e) => setTargetFirearm(e.target.value)}
              />
            </div>
            <div className="input-field">
              <label className="input-label">CBTO (in)</label>
              <input
                type="number"
                step="0.001"
                className="input-control"
                placeholder="e.g. 2.185"
                value={cbtoInches}
                onChange={(e) => setCbtoInches(e.target.value)}
              />
            </div>
            <div className="input-field">
              <label className="input-label">Jump to Lands (in)</label>
              <input
                type="number"
                step="0.001"
                className="input-control"
                placeholder="e.g. 0.020"
                value={jumpToLandsInches}
                onChange={(e) => setJumpToLandsInches(e.target.value)}
              />
            </div>
          </div>

          <div className="summary-strip-4">
            <div>
              <span className="summary-label">Muzzle Velocity</span>
              <div className="summary-value accent-text">
                {formatVelocity(simulationResult.muzzle_velocity_fps, isMetric)}
              </div>
            </div>
            <div>
              <span className="summary-label">Peak Pressure</span>
              <div className="summary-value">
                {formatPressure(simulationResult.max_pressure_bar, isMetric, pressureUnit)}
              </div>
            </div>
            <div>
              <span className="summary-label">Charge / Powder</span>
              <div className="summary-value-text">
                {formatWeight(chargeGrains, 1, isMetric)} {propellant.name}
              </div>
            </div>
            <div>
              <span className="summary-label">Primer</span>
              <div className="summary-value-text">{primer.name}</div>
            </div>
          </div>

          <div className="input-field">
            <label className="input-label">Notes</label>
            <textarea
              className="input-control textarea-vertical"
              rows={3}
              placeholder="Brass lot, neck tension, range conditions, chronograph SD/ES..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer modal-footer-between">
          <button type="button" onClick={handleCopy} className="btn btn-secondary">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Copied JSON' : 'Copy JSON'}</span>
          </button>

          <div className="flex-row-gap-8">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleDownload} className="btn btn-primary">
              <Download size={13} />
              <span>Download {fileExt}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
