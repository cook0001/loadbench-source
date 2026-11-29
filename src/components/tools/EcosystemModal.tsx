import React, { useState, useEffect } from 'react';
import { X, Layers, Compass, ExternalLink, Download, Check, FileText, Copy } from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { formatBrandName } from '../../utils/formatters';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec } from '../../types/primer';
import { SimulationResult } from '../../types/ballistics';

export type EcosystemTab = 'handload' | 'wildcat' | 'github';

const SUITE_URL = 'https://2a.patchcraft.dev/#loadbench';
const GITHUB_REPO_URL = 'https://github.com/cook0001/loadbench-source';
const WILDCAT_URL = 'https://2a.patchcraft.dev/#wildcat-studio';
const ARMORYVAULT_URL = 'https://2a.patchcraft.dev/#armoryvault';

interface EcosystemModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: EcosystemTab;
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  chargeGrains: number;
  seatingDepthInches: number;
  primer: PrimerSpec;
  barrelLengthInches: number;
  result: SimulationResult;
  defaultTargetRifle?: string;
}

export const EcosystemModal: React.FC<EcosystemModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'handload',
  cartridge,
  projectile,
  propellant,
  chargeGrains,
  seatingDepthInches,
  primer,
  barrelLengthInches,
  result,
  defaultTargetRifle = '',
}) => {
  const [activeTab, setActiveTab] = useState<EcosystemTab>(initialTab);
  const [roundCount, setRoundCount] = useState<number>(50);
  const [firearmName, setFirearmName] = useState<string>(defaultTargetRifle || 'Bolt Rifle');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (defaultTargetRifle) setFirearmName(defaultTargetRifle);
      setCopied(false);
    }
  }, [isOpen, initialTab, defaultTargetRifle]);

  if (!isOpen) return null;

  const openExternal = (url: string) => {
    openUrl(url).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  };

  const handloadCardRecord = {
    caliber: cartridge.name,
    category: cartridge.category || 'Rifle',
    type: 'handload' as const,
    count: roundCount,
    target_firearm: firearmName || null,
    manufacturer: 'LoadBench Handload',
    bullet_manufacturer: projectile.manufacturer,
    grain: projectile.weight_grains,
    projectile: projectile.name,
    powder: formatBrandName(propellant.manufacturer, propellant.name),
    powderCharge: chargeGrains,
    primer_type: primer.pocket_size,
    primer: formatBrandName(primer.manufacturer, primer.name),
    brass: 'Prepped Brass',
    oal: cartridge.coal_in || Number((cartridge.case_length_in + projectile.length_in - seatingDepthInches).toFixed(3)),
    notes: `LoadBench | Firearm: ${firearmName || 'Unspecified'} | MV: ${Math.round(result.muzzle_velocity_fps)} fps | Pmax: ${Math.round(result.max_pressure_psi)} psi (${result.max_pressure_bar} bar) | Barrel: ${barrelLengthInches}" | Seat: ${seatingDepthInches}"`,
    isOverpressure: result.max_pressure_bar > cartridge.max_pressure_bar,
  };

  const csvHeaders =
    'caliber,manufacturer,name,bullet_type,grain_weight,quantity,rounds_per_box,target_firearm,lot_number,notes';
  const csvRow = `"${cartridge.name.replace(/"/g, '""')}","LoadBench Handload","${projectile.name.replace(/"/g, '""')}","Handload",${projectile.weight_grains},${roundCount},${roundCount},"${firearmName.replace(/"/g, '""')}","LB-${Date.now().toString().slice(-6)}","${handloadCardRecord.notes.replace(/"/g, '""')}"`;
  const handloadCsv = `${csvHeaders}\n${csvRow}`;

  const wildcatStudioRecord = {
    format: 'wildcat_cartridge_specification',
    id: cartridge.id,
    name: cartridge.name,
    category: cartridge.category || 'Custom Wildcats',
    standard: cartridge.standard || 'Wildcat',
    units: 'imperial',
    rim_type: 'rimless',
    rim_diameter: cartridge.rim_diameter_in || cartridge.base_diameter_in || 0.473,
    rim_thickness: 0.054,
    base_diameter: cartridge.base_diameter_in || 0.47,
    shoulder_start_diameter: cartridge.base_diameter_in ? Number((cartridge.base_diameter_in * 0.96).toFixed(3)) : 0.45,
    body_length: Number((cartridge.case_length_in * 0.7).toFixed(3)),
    shoulder_length: Number((cartridge.case_length_in * 0.12).toFixed(3)),
    shoulder_angle: 30.0,
    neck_diameter_base: Number((cartridge.bullet_diameter_in + 0.024).toFixed(3)),
    neck_diameter_mouth: Number((cartridge.bullet_diameter_in + 0.024).toFixed(3)),
    case_length: cartridge.case_length_in,
    case_length_in: cartridge.case_length_in,
    bullet_diameter: cartridge.bullet_diameter_in,
    bullet_diameter_in: cartridge.bullet_diameter_in,
    bullet_length: projectile.length_in,
    bullet_weight_grains: projectile.weight_grains,
    coal: cartridge.coal_in || 2.8,
    seating_depth: seatingDepthInches,
    max_pressure_bar: cartridge.max_pressure_bar,
    overflow_capacity_grains_h2o: cartridge.overflow_capacity_gr_h2o,
  };

  // Export bore_area_sq_in directly in square inches so round-trip import matches parseLegacyVolRecord
  const volLine = `"${cartridge.name.replace(/"/g, '""')}",${cartridge.overflow_capacity_gr_h2o.toFixed(1)},${cartridge.case_length_in.toFixed(3)},${cartridge.bullet_diameter_in.toFixed(3)},${cartridge.bore_area_sq_in.toFixed(4)},${(cartridge.groove_diameter_in || cartridge.bullet_diameter_in).toFixed(3)},${cartridge.max_pressure_bar},"${cartridge.standard}",${(cartridge.coal_in || cartridge.case_length_in + 0.7).toFixed(3)}`;

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };

  const slug = cartridge.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Layers size={16} className="accent-icon" />
            <span>Interchange &amp; Repository Hub</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close interchange modal">
            <X size={16} />
          </button>
        </div>

        <div className="license-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'handload'}
            onClick={() => setActiveTab('handload')}
            className={`license-tab-btn ${activeTab === 'handload' ? 'active' : ''}`}
          >
            <Layers size={13} />
            <span>Handload Card Export</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'wildcat'}
            onClick={() => setActiveTab('wildcat')}
            className={`license-tab-btn ${activeTab === 'wildcat' ? 'active' : ''}`}
          >
            <Compass size={13} />
            <span>Wildcat Studio &amp; .vol</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'github'}
            onClick={() => setActiveTab('github')}
            className={`license-tab-btn ${activeTab === 'github' ? 'active' : ''}`}
          >
            <ExternalLink size={13} />
            <span>GitHub Project</span>
          </button>
        </div>

        <div className="modal-body">
          {activeTab === 'handload' && (
            <>
              <p className="modal-lead">
                Export a structured JSON or CSV handload card for inventory tools and external reloading logs.
              </p>

              <div className="form-grid-2">
                <div className="input-field">
                  <label className="input-label">Batch Round Count</label>
                  <input
                    type="number"
                    min="1"
                    className="input-control"
                    value={roundCount}
                    onChange={(e) => setRoundCount(parseInt(e.target.value, 10) || 1)}
                  />
                </div>
                <div className="input-field">
                  <label className="input-label">Target Firearm</label>
                  <input
                    type="text"
                    className="input-control"
                    value={firearmName}
                    onChange={(e) => setFirearmName(e.target.value)}
                    placeholder="e.g. Match Rifle 24in"
                  />
                </div>
              </div>

              <div className="surface-panel">
                <div className="panel-header-row">
                  <span className="micro-label">PAYLOAD PREVIEW</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(JSON.stringify(handloadCardRecord, null, 2))}
                    className="btn btn-secondary btn-xs"
                  >
                    {copied ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copied ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                </div>
                <pre className="code-preview">{JSON.stringify(handloadCardRecord, null, 2)}</pre>
              </div>

              <div className="form-grid-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(JSON.stringify(handloadCardRecord, null, 2), `${slug}_handload.json`, 'application/json')
                  }
                  className="btn btn-primary"
                >
                  <Download size={13} />
                  <span>Download Handload JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(handloadCsv, `${slug}_handload.csv`, 'text/csv')}
                  className="btn btn-secondary"
                >
                  <FileText size={13} />
                  <span>Download Handload CSV</span>
                </button>
              </div>
            </>
          )}

          {activeTab === 'wildcat' && (
            <>
              <p className="modal-lead">
                Export the active cartridge geometry to Wildcat Studio JSON (<code>.wildcat</code>) or standard volumetric CSV (<code>.vol</code>).
              </p>

              <div className="surface-panel">
                <div className="micro-label">.VOL RECORD (BORE AREA IN SQ IN)</div>
                <div className="code-preview">{volLine}</div>
              </div>

              <div className="form-grid-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(JSON.stringify(wildcatStudioRecord, null, 2), `${slug}.wildcat`, 'application/json')
                  }
                  className="btn btn-primary"
                >
                  <Download size={13} />
                  <span>Export .wildcat JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(volLine, `${slug}.vol`, 'text/plain')}
                  className="btn btn-secondary"
                >
                  <Download size={13} />
                  <span>Export .vol Record</span>
                </button>
              </div>
            </>
          )}

          {activeTab === 'github' && (
            <div className="empty-center-panel">
              <ExternalLink size={28} className="accent-icon" />
              <h4 className="report-heading">LoadBench &amp; Companion Tools</h4>
              <p className="modal-lead">
                Documentation, signed installers, and companion tools (ArmoryVault and Wildcat Studio) are published at 2a.patchcraft.dev and on GitHub under the BSD-3-Clause license.
              </p>
              <div className="flex-row-gap-8">
                <button type="button" onClick={() => openExternal(SUITE_URL)} className="btn btn-primary">
                  <span>2a.patchcraft.dev</span>
                  <ExternalLink size={12} />
                </button>
                <button type="button" onClick={() => openExternal(GITHUB_REPO_URL)} className="btn btn-secondary">
                  <span>LoadBench GitHub</span>
                  <ExternalLink size={12} />
                </button>
                <button type="button" onClick={() => openExternal(WILDCAT_URL)} className="btn btn-secondary">
                  <span>Wildcat Studio</span>
                  <ExternalLink size={12} />
                </button>
                <button type="button" onClick={() => openExternal(ARMORYVAULT_URL)} className="btn btn-secondary">
                  <span>ArmoryVault</span>
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>
          )}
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
