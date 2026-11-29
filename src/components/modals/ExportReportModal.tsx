import React from 'react';
import { X, FileDown, Printer, FileText, Download, Target } from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec, PrimerPocketSize } from '../../types/primer';
import { SimulationResult } from '../../types/ballistics';
import { PressureUnit } from '../../types/settings';
import {
  formatPressure,
  formatVelocity,
  formatEnergy,
  formatWeight,
  formatLength,
} from '../../utils/formatters';
import { escapeHtml, exportLoadRecipeJSON } from '../../utils/fileParsers';

interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  primer?: PrimerSpec;
  primerPocket?: PrimerPocketSize;
  chargeGrains: number;
  barrelLength: number;
  barrelTwistInches?: number;
  seatingDepth: number;
  powderTemperatureF?: number;
  isTouchingLands?: boolean;
  baOffsetPct?: number;
  result: SimulationResult;
  isMetric: boolean;
  pressureUnit?: PressureUnit;
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  onClose,
  cartridge,
  projectile,
  propellant,
  primer,
  primerPocket,
  chargeGrains,
  barrelLength,
  barrelTwistInches,
  seatingDepth,
  powderTemperatureF,
  isTouchingLands,
  baOffsetPct,
  result,
  isMetric,
  pressureUnit,
}) => {
  if (!isOpen) return null;

  const buildRecipeJson = () =>
    exportLoadRecipeJSON({
      cartridge,
      projectile,
      propellant,
      primer,
      primerPocket,
      chargeGrains,
      barrelLengthInches: barrelLength,
      barrelTwistInches,
      seatingDepthInches: seatingDepth,
      shotStartPressureBar: projectile.shot_start_pressure_bar,
      powderTemperatureF,
      isTouchingLands,
      baOffsetPct,
      performance: {
        muzzle_velocity_fps: Math.round(result.muzzle_velocity_fps),
        muzzle_energy_ft_lbs: Math.round(result.muzzle_energy_ft_lbs),
        max_pressure_bar: Math.round(result.max_pressure_bar * 10) / 10,
        max_pressure_psi: Math.round(result.max_pressure_psi),
        barrel_time_ms: Math.round(result.barrel_time_ms * 1000) / 1000,
        propellant_burnt_pct: Math.round(result.propellant_burnt_pct * 10) / 10,
        loading_density_pct: result.loading_density_pct,
        pressure_status: result.pressure_status,
      },
    });

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const safeSlug = cartridge.name.toLowerCase().replace(/[^a-z0-9]/g, '_');

  const handleDownloadJSON = () => {
    triggerDownload(buildRecipeJson(), `${safeSlug}_load_recipe.json`, 'application/json');
  };

  const handleExportLoadBench = () => {
    triggerDownload(buildRecipeJson(), `${safeSlug}_load.loadbench`, 'application/vnd.loadbench.recipe+json');
  };

  const handleDownloadCSV = () => {
    const headers = [
      'Time_ms',
      'Travel_in',
      'Travel_mm',
      'Pressure_psi',
      'Pressure_bar',
      'Velocity_fps',
      'Velocity_mps',
      'Burnt_pct',
    ];
    const rows = result.steps.map((s) => [
      s.time_ms,
      s.bullet_travel_in,
      s.bullet_travel_mm,
      s.chamber_pressure_psi,
      s.chamber_pressure_bar,
      s.bullet_velocity_fps,
      s.bullet_velocity_mps,
      s.propellant_burnt_pct,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    triggerDownload(csvContent, `${safeSlug}_telemetry.csv`, 'text/csv');
  };

  const handlePrint = () => {
    try {
      const printWin = window.open('', '_blank', 'width=900,height=800');
      if (printWin) {
        const cartName = escapeHtml(cartridge.name);
        const cartStd = escapeHtml(cartridge.standard);
        const projMfg = escapeHtml(projectile.manufacturer);
        const projName = escapeHtml(projectile.name);
        const propMfg = escapeHtml(propellant.manufacturer);
        const propName = escapeHtml(propellant.name);
        const mapStr = escapeHtml(formatPressure(cartridge.max_pressure_bar, isMetric, pressureUnit));
        const velStr = escapeHtml(formatVelocity(result.muzzle_velocity_fps, isMetric));
        const pressStr = escapeHtml(formatPressure(result.max_pressure_bar, isMetric, pressureUnit));
        const energyStr = escapeHtml(formatEnergy(result.muzzle_energy_ft_lbs, isMetric));
        const wtStr = escapeHtml(formatWeight(projectile.weight_grains, 1, isMetric));
        const seatStr = escapeHtml(formatLength(seatingDepth, 3, isMetric));
        const chgStr = escapeHtml(formatWeight(chargeGrains, 1, isMetric));
        const bblStr = escapeHtml(formatLength(barrelLength, 1, isMetric));
        const dateStr = escapeHtml(new Date().toLocaleDateString());

        printWin.document.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>${cartName} Load Sheet - LoadBench</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #111; }
      h2 { margin: 0 0 8px 0; border-bottom: 2px solid #222; padding-bottom: 4px; }
      .sub { font-size: 13px; color: #444; margin-bottom: 16px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0; }
      .box { border: 1px solid #ccc; padding: 12px; border-radius: 4px; font-size: 12px; line-height: 1.6; }
      .box-title { font-weight: 700; margin-bottom: 6px; font-size: 11px; letter-spacing: 0.4px; }
      .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; text-align: center; }
      .stat-box { border: 1px solid #ddd; padding: 8px; border-radius: 4px; background: #f8f8f8; }
      .stat-val { font-size: 16px; font-weight: 700; }
      .stat-label { font-size: 10px; color: #555; }
      .footer { margin-top: 24px; border-top: 1px solid #ccc; padding-top: 8px; font-size: 10px; color: #666; display: flex; justify-content: space-between; }
    </style>
  </head>
  <body>
    <h2>LoadBench Load Sheet</h2>
    <div class="sub">
      Cartridge: <strong>${cartName}</strong> | Standard: ${cartStd} | MAP: ${mapStr} | Barrel: ${bblStr}
    </div>
    <div class="stats">
      <div class="stat-box"><div class="stat-label">MUZZLE VELOCITY</div><div class="stat-val">${velStr}</div></div>
      <div class="stat-box"><div class="stat-label">PEAK PRESSURE</div><div class="stat-val">${pressStr}</div></div>
      <div class="stat-box"><div class="stat-label">MUZZLE ENERGY</div><div class="stat-val">${energyStr}</div></div>
      <div class="stat-box"><div class="stat-label">BARREL TIME</div><div class="stat-val">${result.barrel_time_ms.toFixed(4)} ms</div></div>
    </div>
    <div class="grid">
      <div class="box">
        <div class="box-title">PROJECTILE</div>
        <div><strong>${projMfg} ${projName}</strong></div>
        <div>Weight: ${wtStr}</div>
        <div>Seating Depth: ${seatStr}</div>
        <div>G1 BC: ${projectile.bc_g1 ?? 'N/A'}${projectile.bc_g7 ? ` | G7 BC: ${projectile.bc_g7}` : ''}</div>
      </div>
      <div class="box">
        <div class="box-title">PROPELLANT</div>
        <div><strong>${propMfg} ${propName}</strong></div>
        <div>Charge Weight: <strong>${chgStr}</strong></div>
        <div>Loading Density: ${result.loading_density_pct}%</div>
        <div>Propellant Burnt: ${result.propellant_burnt_pct.toFixed(1)}%</div>
      </div>
    </div>
    <div class="footer">
      <span>Generated by LoadBench (Noble-Abel RK4 Interior Ballistics Solver)</span>
      <span>${dateStr}</span>
    </div>
  </body>
</html>`);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => printWin.print(), 200);
      } else {
        window.print();
      }
    } catch {
      window.print();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <FileDown size={16} className="accent-icon" />
            <span>Export Load Recipe &amp; Report</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close export modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="surface-panel">
            <div className="report-header-row">
              <div>
                <h4 className="report-heading">{cartridge.name}</h4>
                <span className="muted-caption">
                  Standard: {cartridge.standard} | MAP: {formatPressure(cartridge.max_pressure_bar, isMetric, pressureUnit)}
                </span>
              </div>
              <span className={`status-pill status-${result.pressure_status}`}>
                {result.pressure_status.toUpperCase()} ({result.pressure_margin_pct}% MAP)
              </span>
            </div>

            <div className="form-grid-2">
              <div className="report-spec-col">
                <div className="micro-label">PROJECTILE</div>
                <div className="spec-strong">
                  {projectile.manufacturer} {projectile.name}
                </div>
                <div>Weight: {formatWeight(projectile.weight_grains, 1, isMetric)}</div>
                <div>Seating Depth: {formatLength(seatingDepth, 3, isMetric)}</div>
              </div>
              <div className="report-spec-col">
                <div className="micro-label">PROPELLANT</div>
                <div className="spec-strong">
                  {propellant.manufacturer} {propellant.name}
                </div>
                <div>
                  Charge: <strong>{formatWeight(chargeGrains, 1, isMetric)}</strong>
                </div>
                <div>Loading Density: {result.loading_density_pct}%</div>
              </div>
            </div>

            <div className="summary-strip-4">
              <div>
                <div className="summary-label">PEAK PRESSURE</div>
                <div className="summary-value status-danger-text">
                  {formatPressure(result.max_pressure_bar, isMetric, pressureUnit)}
                </div>
              </div>
              <div>
                <div className="summary-label">MUZZLE VELOCITY</div>
                <div className="summary-value accent-text">
                  {formatVelocity(result.muzzle_velocity_fps, isMetric)}
                </div>
              </div>
              <div>
                <div className="summary-label">MUZZLE ENERGY</div>
                <div className="summary-value">{formatEnergy(result.muzzle_energy_ft_lbs, isMetric)}</div>
              </div>
              <div>
                <div className="summary-label">BARREL TIME</div>
                <div className="summary-value">{result.barrel_time_ms.toFixed(4)} ms</div>
              </div>
            </div>

            <div className="report-meta-footer">
              <span>LoadBench — Noble-Abel RK4 Interior Ballistics Solver</span>
              <span>{new Date().toLocaleDateString()}</span>
            </div>
          </div>

          <div className="form-grid-4">
            <button type="button" onClick={handleDownloadJSON} className="btn btn-secondary">
              <FileText size={14} />
              <span>JSON Recipe</span>
            </button>
            <button type="button" onClick={handleExportLoadBench} className="btn btn-secondary">
              <Target size={14} />
              <span>.loadbench File</span>
            </button>
            <button type="button" onClick={handleDownloadCSV} className="btn btn-secondary">
              <Download size={14} />
              <span>Telemetry CSV</span>
            </button>
            <button type="button" onClick={handlePrint} className="btn btn-primary">
              <Printer size={14} />
              <span>Print Sheet</span>
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
