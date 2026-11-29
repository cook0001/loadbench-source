import React, { useState, useRef } from 'react';
import { X, Database, Download, Upload, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { LoadBenchSettings, normalizeSettings } from '../../types/settings';

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  customCartridges: CartridgeSpec[];
  customPropellants: PropellantSpec[];
  customProjectiles: ProjectileSpec[];
  onRestoreAll: (
    cartridges: CartridgeSpec[],
    propellants: PropellantSpec[],
    projectiles: ProjectileSpec[],
    settings?: LoadBenchSettings
  ) => void;
  onResetFactory: () => void;
}

function isValidCartridge(item: unknown): item is CartridgeSpec {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.overflow_capacity_gr_h2o === 'number' &&
    c.overflow_capacity_gr_h2o > 0 &&
    typeof c.max_pressure_bar === 'number' &&
    c.max_pressure_bar > 0
  );
}

function isValidPropellant(item: unknown): item is PropellantSpec {
  if (!item || typeof item !== 'object') return false;
  const p = item as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.burn_rate_ba === 'number' &&
    p.burn_rate_ba > 0 &&
    typeof p.bulk_density_g_cm3 === 'number' &&
    p.bulk_density_g_cm3 > 0
  );
}

function isValidProjectile(item: unknown): item is ProjectileSpec {
  if (!item || typeof item !== 'object') return false;
  const b = item as Record<string, unknown>;
  return (
    typeof b.id === 'string' &&
    typeof b.name === 'string' &&
    typeof b.weight_grains === 'number' &&
    b.weight_grains > 0 &&
    typeof b.caliber_in === 'number' &&
    b.caliber_in > 0
  );
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  customCartridges,
  customPropellants,
  customProjectiles,
  onRestoreAll,
  onResetFactory,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<{
    cartridges: CartridgeSpec[];
    propellants: PropellantSpec[];
    projectiles: ProjectileSpec[];
    settings?: LoadBenchSettings;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleExportBackup = () => {
    let settings: LoadBenchSettings | undefined;
    try {
      const savedSettings = localStorage.getItem('loadbench_settings');
      if (savedSettings) settings = normalizeSettings(JSON.parse(savedSettings));
    } catch {
      settings = undefined;
    }

    const backupPayload = {
      app: 'LoadBench',
      version: '1.2.1',
      exportedAt: new Date().toISOString(),
      customCartridges,
      customPropellants,
      customProjectiles,
      settings,
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LoadBench-Backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setRestoreStatus('Backup exported.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setErrorMessage('Backup file exceeds the 5 MB size limit.');
      e.target.value = '';
      return;
    }

    setErrorMessage(null);
    setRestoreStatus(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }

        const cList = Array.isArray(parsed.customCartridges)
          ? parsed.customCartridges.filter(isValidCartridge)
          : [];
        const pList = Array.isArray(parsed.customPropellants)
          ? parsed.customPropellants.filter(isValidPropellant)
          : [];
        const bList = Array.isArray(parsed.customProjectiles)
          ? parsed.customProjectiles.filter(isValidProjectile)
          : [];
        const normalizedSettings =
          parsed.settings && typeof parsed.settings === 'object' ? normalizeSettings(parsed.settings) : undefined;

        setPreviewData({
          cartridges: cList,
          propellants: pList,
          projectiles: bList,
          settings: normalizedSettings,
        });
      } catch {
        setErrorMessage('Failed to parse backup JSON file.');
        setPreviewData(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyRestore = () => {
    if (!previewData) return;
    onRestoreAll(
      previewData.cartridges,
      previewData.propellants,
      previewData.projectiles,
      previewData.settings
    );
    setRestoreStatus(
      `Restored ${previewData.cartridges.length} cartridges, ${previewData.propellants.length} powders, and ${previewData.projectiles.length} projectiles.`
    );
    setPreviewData(null);
  };

  const handleConfirmFactoryReset = () => {
    if (
      window.confirm(
        'Reset all custom cartridges, wildcats, custom powders, and custom projectiles? Built-in databases are unaffected.'
      )
    ) {
      onResetFactory();
      setRestoreStatus('Custom entries cleared.');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Database size={16} className="accent-icon" />
            <span>Database Backup &amp; Restore</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close backup modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="surface-panel">
            <div className="micro-label">CUSTOM ENTRIES IN LOCAL STORAGE</div>
            <div className="form-grid-3">
              <div className="metric-box">
                <div className="metric-num accent-text">{customCartridges.length}</div>
                <div className="muted-caption">Custom Cartridges</div>
              </div>
              <div className="metric-box">
                <div className="metric-num">{customPropellants.length}</div>
                <div className="muted-caption">Custom Powders</div>
              </div>
              <div className="metric-box">
                <div className="metric-num">{customProjectiles.length}</div>
                <div className="muted-caption">Custom Projectiles</div>
              </div>
            </div>
          </div>

          <div className="surface-panel panel-action-row">
            <div>
              <div className="spec-strong">Export Backup</div>
              <div className="muted-caption">
                Save custom cartridges, powders, projectiles, and preferences to one JSON file.
              </div>
            </div>
            <button type="button" onClick={handleExportBackup} className="btn btn-primary">
              <Download size={14} />
              <span>Export JSON</span>
            </button>
          </div>

          <div className="surface-panel">
            <div className="panel-action-row">
              <div>
                <div className="spec-strong">Restore From Backup</div>
                <div className="muted-caption">Load a previously exported LoadBench JSON archive.</div>
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary">
                <Upload size={14} />
                <span>Select File...</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="sr-hidden"
                onChange={handleFileChange}
              />
            </div>

            {previewData && (
              <div className="alert-banner alert-accent panel-action-row">
                <span>
                  Found {previewData.cartridges.length} cartridges, {previewData.propellants.length} powders,{' '}
                  {previewData.projectiles.length} projectiles
                </span>
                <button type="button" onClick={handleApplyRestore} className="btn btn-primary btn-xs">
                  Apply Restore
                </button>
              </div>
            )}

            {restoreStatus && (
              <div className="alert-banner alert-safe">
                <CheckCircle2 size={14} />
                <span>{restoreStatus}</span>
              </div>
            )}

            {errorMessage && (
              <div className="alert-banner alert-danger">
                <AlertTriangle size={14} />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          <div className="surface-panel surface-danger panel-action-row">
            <div>
              <div className="spec-strong status-danger-text">Clear Custom User Data</div>
              <div className="muted-caption">Removes custom entries and reverts to built-in catalogs.</div>
            </div>
            <button type="button" onClick={handleConfirmFactoryReset} className="btn btn-danger">
              <Trash2 size={13} />
              <span>Clear Data</span>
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
