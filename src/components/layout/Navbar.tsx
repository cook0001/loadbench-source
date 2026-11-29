import React, { useState, useRef, useEffect } from 'react';
import {
  Gauge,
  FolderOpen,
  FileUp,
  FileDown,
  Tag,
  Database,
  RotateCcw,
  Sliders,
  Table,
  Activity,
  Crosshair,
  Search,
  Compass,
  Shield,
  Scale,
  Ruler,
  Calculator,
  Thermometer,
  GitCompare,
  Sparkles,
  BookOpen,
  Share2,
  ChevronDown,
  Check,
  Layers,
  Zap,
  Printer,
  Flame,
  Save,
  RefreshCw,
} from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { EcosystemTab } from '../tools/EcosystemModal';

interface NavbarProps {
  selectedCartridge: CartridgeSpec;
  isMetric: boolean;
  onToggleUnits: () => void;
  powderCount: number;
  projectileCount: number;
  primerCount: number;
  cartridgeCount: number;
  onOpenCartridgeSelector: () => void;
  onOpenChargeSolver: () => void;
  onOpenLadder: () => void;
  onOpenCompare: () => void;
  onOpenPowderDB: () => void;
  onOpenProjectileDB: () => void;
  onOpenPrimerDB: () => void;
  onOpenBurnChart: () => void;
  onOpenBulletJump: () => void;
  onOpenPowderMeasure: () => void;
  onOpenRangeCard: () => void;
  onSaveLoadProject: () => void;
  onOpenLoadProject: () => void;
  onOpenManufacturerMatch: () => void;
  onOpenOBT: () => void;
  onOpenTruing: () => void;
  onOpenTrajectory: () => void;
  onOpenRecoil: () => void;
  onOpenBarrelStepper: () => void;
  onOpenCaseWaterModal: () => void;
  onOpenWildcatModal: () => void;
  onOpenImport: () => void;
  onOpenExport: () => void;
  onOpenAmmoCanLabel: () => void;
  onOpenBatchCost: () => void;
  onOpenCartridgeCompare: () => void;
  onOpenThermalStability: () => void;
  onOpenBackupRestore: () => void;
  onOpenSettings: () => void;
  onOpenUserManual: () => void;
  onOpenLegalDisclaimer: () => void;
  onOpenEcosystem: (tab?: EcosystemTab) => void;
  onCheckUpdates: () => void;
  onResetToDefaults: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform);
const MOD_KEY = isMac ? 'Cmd' : 'Ctrl';

export const Navbar: React.FC<NavbarProps> = ({
  selectedCartridge,
  isMetric,
  onToggleUnits,
  powderCount,
  projectileCount,
  primerCount,
  cartridgeCount,
  onOpenCartridgeSelector,
  onOpenChargeSolver,
  onOpenLadder,
  onOpenCompare,
  onOpenPowderDB,
  onOpenProjectileDB,
  onOpenPrimerDB,
  onOpenBurnChart,
  onOpenBulletJump,
  onOpenPowderMeasure,
  onOpenRangeCard,
  onSaveLoadProject,
  onOpenLoadProject,
  onOpenManufacturerMatch,
  onOpenOBT,
  onOpenTruing,
  onOpenTrajectory,
  onOpenRecoil,
  onOpenBarrelStepper,
  onOpenCaseWaterModal,
  onOpenWildcatModal,
  onOpenImport,
  onOpenExport,
  onOpenAmmoCanLabel,
  onOpenBatchCost,
  onOpenCartridgeCompare,
  onOpenThermalStability,
  onOpenBackupRestore,
  onOpenSettings,
  onOpenUserManual,
  onOpenLegalDisclaimer,
  onOpenEcosystem,
  onCheckUpdates,
  onResetToDefaults,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const toggleMenu = (menuName: string) => {
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  };

  const handleAction = (callback: () => void) => {
    callback();
    setOpenMenu(null);
  };

  return (
    <header ref={navRef} className="app-navbar no-print">
      <div className="nav-left">
        <div className="nav-brand">
          <Gauge size={18} className="accent-icon" />
          <div className="nav-brand-text">
            <span className="nav-brand-name">LoadBench</span>
            <span className="nav-brand-sub">Interior Ballistics</span>
          </div>
        </div>

        <div className="nav-menu-group">
          <button
            type="button"
            onClick={() => toggleMenu('file')}
            className={`nav-menu-btn ${openMenu === 'file' ? 'active' : ''}`}
          >
            <span>File</span>
            <ChevronDown size={12} />
          </button>
          {openMenu === 'file' && (
            <div className="nav-dropdown-menu">
              <button
                type="button"
                onClick={() => handleAction(onOpenCartridgeSelector)}
                className="nav-dropdown-item nav-item-emphasis"
              >
                <FolderOpen size={14} className="accent-icon" />
                <span className="nav-item-label">Open Cartridge ({cartridgeCount})...</span>
                <span className="nav-shortcut">{MOD_KEY}+O</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onSaveLoadProject)} className="nav-dropdown-item">
                <Save size={14} className="accent-icon" />
                <span className="nav-item-label">Save Load Recipe (.loadbench)...</span>
                <span className="nav-shortcut">{MOD_KEY}+S</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenLoadProject)} className="nav-dropdown-item">
                <FolderOpen size={14} className="accent-icon" />
                <span className="nav-item-label">Open Load Recipe...</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onOpenRangeCard)} className="nav-dropdown-item">
                <Printer size={14} className="accent-icon" />
                <span className="nav-item-label">Print Benchrest Range Card...</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenAmmoCanLabel)} className="nav-dropdown-item">
                <Tag size={14} className="accent-icon" />
                <span className="nav-item-label">Print Ammo Can &amp; Box Label (QR)...</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenExport)} className="nav-dropdown-item">
                <FileDown size={14} className="accent-icon" />
                <span className="nav-item-label">Export Load Report...</span>
                <span className="nav-shortcut">{MOD_KEY}+P</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenImport)} className="nav-dropdown-item">
                <FileUp size={14} className="accent-icon" />
                <span className="nav-item-label">Import Data (.wildcat / .vol / .qdf)...</span>
                <span className="nav-shortcut">{MOD_KEY}+I</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenBackupRestore)} className="nav-dropdown-item">
                <Database size={14} className="accent-icon" />
                <span className="nav-item-label">Backup &amp; Restore Databases...</span>
              </button>

              <div className="nav-divider" />

              <button
                type="button"
                onClick={() => handleAction(onResetToDefaults)}
                className="nav-dropdown-item nav-item-caution"
              >
                <RotateCcw size={14} />
                <span className="nav-item-label">Reset Load Parameters</span>
              </button>
            </div>
          )}
        </div>

        <div className="nav-menu-group">
          <button
            type="button"
            onClick={() => toggleMenu('tools')}
            className={`nav-menu-btn ${openMenu === 'tools' ? 'active' : ''}`}
          >
            <span>Calculators</span>
            <ChevronDown size={12} />
          </button>
          {openMenu === 'tools' && (
            <div className="nav-dropdown-menu">
              <button
                type="button"
                onClick={() => handleAction(onOpenChargeSolver)}
                className="nav-dropdown-item nav-item-emphasis"
              >
                <Zap size={14} className="accent-icon" />
                <span className="nav-item-label">Safe Working Range &amp; Charge Solver</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onOpenLadder)} className="nav-dropdown-item">
                <Table size={14} className="accent-icon" />
                <span className="nav-item-label">Incremental Charge Ladder Table</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenBulletJump)} className="nav-dropdown-item">
                <Crosshair size={14} className="accent-icon" />
                <span className="nav-item-label">CBTO &amp; Bullet Jump Geometry</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenPowderMeasure)} className="nav-dropdown-item">
                <Layers size={14} className="accent-icon" />
                <span className="nav-item-label">Powder Dispenser &amp; VMD Measure</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenCartridgeCompare)} className="nav-dropdown-item">
                <GitCompare size={14} className="accent-icon" />
                <span className="nav-item-label">Dual Load Side-by-Side Comparison</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenOBT)} className="nav-dropdown-item">
                <Activity size={14} className="accent-icon" />
                <span className="nav-item-label">Optimal Barrel Time (OBT) Nodes</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenThermalStability)} className="nav-dropdown-item">
                <Thermometer size={14} className="accent-icon" />
                <span className="nav-item-label">Powder Thermal Stability Drift</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenTruing)} className="nav-dropdown-item">
                <Sparkles size={14} className="accent-icon" />
                <span className="nav-item-label">Chronograph Truing &amp; Ba Calibration</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenTrajectory)} className="nav-dropdown-item">
                <Compass size={14} className="accent-icon" />
                <span className="nav-item-label">Downrange Exterior Trajectory (G1 / G7)</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenRecoil)} className="nav-dropdown-item">
                <Shield size={14} className="accent-icon" />
                <span className="nav-item-label">Free Recoil Energy &amp; Impulse</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenBarrelStepper)} className="nav-dropdown-item">
                <Ruler size={14} className="accent-icon" />
                <span className="nav-item-label">Barrel Cut-Down Velocity Stepper</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenCaseWaterModal)} className="nav-dropdown-item">
                <Layers size={14} className="accent-icon" />
                <span className="nav-item-label">Case Water Volume (H2O) Calibration</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onOpenBatchCost)} className="nav-dropdown-item">
                <Calculator size={14} className="accent-icon" />
                <span className="nav-item-label">Batch Cost &amp; Handload Savings</span>
              </button>
            </div>
          )}
        </div>

        <div className="nav-menu-group">
          <button
            type="button"
            onClick={() => toggleMenu('databases')}
            className={`nav-menu-btn ${openMenu === 'databases' ? 'active' : ''}`}
          >
            <span>Databases</span>
            <ChevronDown size={12} />
          </button>
          {openMenu === 'databases' && (
            <div className="nav-dropdown-menu">
              <button type="button" onClick={() => handleAction(onOpenPowderDB)} className="nav-dropdown-item">
                <Database size={14} className="accent-icon" />
                <span className="nav-item-label">Propellant Database ({powderCount})</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenBurnChart)} className="nav-dropdown-item">
                <Flame size={14} className="accent-icon" />
                <span className="nav-item-label">Relative Powder Burn Rate Chart</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenProjectileDB)} className="nav-dropdown-item">
                <Crosshair size={14} className="accent-icon" />
                <span className="nav-item-label">Projectile Catalog ({projectileCount.toLocaleString()})</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenPrimerDB)} className="nav-dropdown-item">
                <Zap size={14} className="accent-icon" />
                <span className="nav-item-label">Primer Ignition Database ({primerCount})</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenCompare)} className="nav-dropdown-item">
                <Search size={14} className="accent-icon" />
                <span className="nav-item-label">Propellant Performance Ranking</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenManufacturerMatch)} className="nav-dropdown-item">
                <Sparkles size={14} className="accent-icon" />
                <span className="nav-item-label">Manufacturer Reference Load Matcher</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onOpenWildcatModal)} className="nav-dropdown-item">
                <Layers size={14} className="accent-icon" />
                <span className="nav-item-label">Custom Cartridge &amp; Wildcat Designer</span>
              </button>
            </div>
          )}
        </div>

        <div className="nav-menu-group">
          <button
            type="button"
            onClick={() => toggleMenu('interchange')}
            className={`nav-menu-btn ${openMenu === 'interchange' ? 'active' : ''}`}
          >
            <span>Interchange</span>
            <ChevronDown size={12} />
          </button>
          {openMenu === 'interchange' && (
            <div className="nav-dropdown-menu">
              <button
                type="button"
                onClick={() => handleAction(() => onOpenEcosystem('handload'))}
                className="nav-dropdown-item"
              >
                <Check size={14} className="accent-icon" />
                <span className="nav-item-label">Export Handload Card (JSON / CSV)</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction(() => onOpenEcosystem('wildcat'))}
                className="nav-dropdown-item"
              >
                <Layers size={14} className="accent-icon" />
                <span className="nav-item-label">Export Wildcat Studio (.wildcat / .vol)</span>
              </button>

              <div className="nav-divider" />

              <button
                type="button"
                onClick={() => handleAction(() => onOpenEcosystem('github'))}
                className="nav-dropdown-item"
              >
                <Share2 size={14} className="accent-icon" />
                <span className="nav-item-label">GitHub Repository &amp; Releases</span>
              </button>
            </div>
          )}
        </div>

        <div className="nav-menu-group">
          <button
            type="button"
            onClick={() => toggleMenu('settings')}
            className={`nav-menu-btn ${openMenu === 'settings' ? 'active' : ''}`}
          >
            <span>Help &amp; Settings</span>
            <ChevronDown size={12} />
          </button>
          {openMenu === 'settings' && (
            <div className="nav-dropdown-menu">
              <button type="button" onClick={() => handleAction(onOpenSettings)} className="nav-dropdown-item">
                <Sliders size={14} className="accent-icon" />
                <span className="nav-item-label">Settings &amp; Preferences...</span>
              </button>

              <button type="button" onClick={() => handleAction(onCheckUpdates)} className="nav-dropdown-item">
                <RefreshCw size={14} className="accent-icon" />
                <span className="nav-item-label">Check for Updates...</span>
              </button>

              <div className="nav-divider" />

              <button type="button" onClick={() => handleAction(onOpenUserManual)} className="nav-dropdown-item">
                <BookOpen size={14} className="accent-icon" />
                <span className="nav-item-label">User Manual</span>
              </button>

              <button type="button" onClick={() => handleAction(onOpenLegalDisclaimer)} className="nav-dropdown-item">
                <Scale size={14} className="accent-icon" />
                <span className="nav-item-label">License &amp; Safety Advisory...</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="nav-right">
        <button
          type="button"
          onClick={onOpenCartridgeSelector}
          title={`Search and select active cartridge (${cartridgeCount} available)`}
          className="nav-cartridge-btn"
        >
          <FolderOpen size={13} className="accent-icon" />
          <span>{selectedCartridge.name}</span>
          <span className="nav-std-tag">({selectedCartridge.standard})</span>
          <ChevronDown size={12} className="muted-icon" />
        </button>

        <button
          type="button"
          onClick={onOpenAmmoCanLabel}
          title="Print ammo can or cartridge box label with QR code"
          className="nav-tool-btn"
        >
          <Tag size={13} className="accent-icon" />
          <span>Label (QR)</span>
        </button>

        <button
          type="button"
          onClick={onToggleUnits}
          title="Toggle US Imperial / Metric units"
          className={`nav-tool-btn ${isMetric ? 'active' : ''}`}
        >
          {isMetric ? 'METRIC' : 'IMPERIAL'}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="LoadBench Settings"
          className="nav-tool-btn"
        >
          <Sliders size={13} />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
};
