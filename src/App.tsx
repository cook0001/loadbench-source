import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import './App.css';

import { CartridgeSpec } from './types/cartridge';
import { ProjectileSpec } from './types/projectile';
import { PropellantSpec } from './types/propellant';
import { PrimerSpec, PrimerPocketSize } from './types/primer';
import {
  LoadBenchSettings,
  normalizeSettings,
  toSolverOptions,
} from './types/settings';
import type { EcosystemTab } from './components/tools/EcosystemModal';

import initialCartridges from './data/cartridges.json';
import initialPropellants from './data/propellants.json';
import initialProjectiles from './data/projectiles.json';
import initialPrimers from './data/primers.json';

import {
  simulateInteriorBallistics,
  generateChargeLadder,
  rankPropellantsForLoad,
  calibrateBaForChronograph,
  isMonolithicProjectile,
} from './utils/ballisticsEngine';
import { solveChargeForPressure, solveChargeForFillRatio } from './utils/chargeSolverEngine';
import { calculateOBTNodes } from './utils/obtEngine';
import { calculateRecoilDynamics } from './utils/recoilEngine';
import { calculateGyroscopicStability } from './utils/stabilityEngine';
import { playOverpressureAlertTone } from './utils/soundAlerts';
import { checkForAppUpdate } from './utils/updater';
import {
  parseLoadBenchRecipeJSON,
  hydrateLoadBenchRecipe,
  parseWildcatSpecJSON,
  parseUniversalQDF,
  parseLegacyVolRecord,
  parseLegacyProRecord,
  parseLegacyBulRecord,
  ParsedLoadBenchRecipe,
} from './utils/fileParsers';

import { Navbar } from './components/layout/Navbar';
import { StatusBar } from './components/layout/StatusBar';
import { CartridgeDeck } from './components/decks/CartridgeDeck';
import { ProjectileDeck } from './components/decks/ProjectileDeck';
import { PropellantDeck } from './components/decks/PropellantDeck';
import { DiagnosticsDeck } from './components/decks/DiagnosticsDeck';
import { BallisticsChart } from './components/charts/BallisticsChart';

// Lazy-loaded modals: never mounted or executed while closed
const SafeChargeSolverModal = lazy(() =>
  import('./components/tools/SafeChargeSolverModal').then((m) => ({ default: m.SafeChargeSolverModal }))
);
const ChargeLadderModal = lazy(() =>
  import('./components/tools/ChargeLadderModal').then((m) => ({ default: m.ChargeLadderModal }))
);
const PowderCompareModal = lazy(() =>
  import('./components/tools/PowderCompareModal').then((m) => ({ default: m.PowderCompareModal }))
);
const OBTModal = lazy(() => import('./components/tools/OBTModal').then((m) => ({ default: m.OBTModal })));
const ChronoTruingModal = lazy(() =>
  import('./components/tools/ChronoTruingModal').then((m) => ({ default: m.ChronoTruingModal }))
);
const PowderDatabaseModal = lazy(() =>
  import('./components/tools/PowderDatabaseModal').then((m) => ({ default: m.PowderDatabaseModal }))
);
const ProjectileDatabaseModal = lazy(() =>
  import('./components/tools/ProjectileDatabaseModal').then((m) => ({ default: m.ProjectileDatabaseModal }))
);
const ManufacturerMatchModal = lazy(() =>
  import('./components/tools/ManufacturerMatchModal').then((m) => ({ default: m.ManufacturerMatchModal }))
);
const RecoilModal = lazy(() => import('./components/tools/RecoilModal').then((m) => ({ default: m.RecoilModal })));
const TrajectoryModal = lazy(() =>
  import('./components/tools/TrajectoryModal').then((m) => ({ default: m.TrajectoryModal }))
);
const BarrelLengthModal = lazy(() =>
  import('./components/tools/BarrelLengthModal').then((m) => ({ default: m.BarrelLengthModal }))
);
const CaseWaterWeightModal = lazy(() =>
  import('./components/tools/CaseWaterWeightModal').then((m) => ({ default: m.CaseWaterWeightModal }))
);
const CustomWildcatModal = lazy(() =>
  import('./components/tools/CustomWildcatModal').then((m) => ({ default: m.CustomWildcatModal }))
);
const ImportModal = lazy(() => import('./components/modals/ImportModal').then((m) => ({ default: m.ImportModal })));
const ExportReportModal = lazy(() =>
  import('./components/modals/ExportReportModal').then((m) => ({ default: m.ExportReportModal }))
);
const CartridgeSelectorModal = lazy(() =>
  import('./components/modals/CartridgeSelectorModal').then((m) => ({ default: m.CartridgeSelectorModal }))
);
const SaveLoadProjectModal = lazy(() =>
  import('./components/modals/SaveLoadProjectModal').then((m) => ({ default: m.SaveLoadProjectModal }))
);
const AmmoCanLabelModal = lazy(() =>
  import('./components/tools/AmmoCanLabelModal').then((m) => ({ default: m.AmmoCanLabelModal }))
);
const BatchCostModal = lazy(() =>
  import('./components/tools/BatchCostModal').then((m) => ({ default: m.BatchCostModal }))
);
const CartridgeCompareModal = lazy(() =>
  import('./components/tools/CartridgeCompareModal').then((m) => ({ default: m.CartridgeCompareModal }))
);
const ThermalStabilityModal = lazy(() =>
  import('./components/tools/ThermalStabilityModal').then((m) => ({ default: m.ThermalStabilityModal }))
);
const BackupRestoreModal = lazy(() =>
  import('./components/tools/BackupRestoreModal').then((m) => ({ default: m.BackupRestoreModal }))
);
const SettingsModal = lazy(() =>
  import('./components/tools/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const UserManualModal = lazy(() =>
  import('./components/tools/UserManualModal').then((m) => ({ default: m.UserManualModal }))
);
const LicenseModal = lazy(() =>
  import('./components/modals/LicenseModal').then((m) => ({ default: m.LicenseModal }))
);
const EcosystemModal = lazy(() =>
  import('./components/tools/EcosystemModal').then((m) => ({ default: m.EcosystemModal }))
);
const PrimerDatabaseModal = lazy(() =>
  import('./components/tools/PrimerDatabaseModal').then((m) => ({ default: m.PrimerDatabaseModal }))
);
const PowderBurnChartModal = lazy(() =>
  import('./components/tools/PowderBurnChartModal').then((m) => ({ default: m.PowderBurnChartModal }))
);
const BulletJumpModal = lazy(() =>
  import('./components/tools/BulletJumpModal').then((m) => ({ default: m.BulletJumpModal }))
);
const RangeCardModal = lazy(() =>
  import('./components/tools/RangeCardModal').then((m) => ({ default: m.RangeCardModal }))
);
const PowderMeasureModal = lazy(() =>
  import('./components/tools/PowderMeasureModal').then((m) => ({ default: m.PowderMeasureModal }))
);

type ModalId =
  | 'chargeSolver'
  | 'ladder'
  | 'compare'
  | 'powderDB'
  | 'projectileDB'
  | 'match'
  | 'obt'
  | 'truing'
  | 'recoil'
  | 'trajectory'
  | 'barrelStepper'
  | 'caseWater'
  | 'wildcat'
  | 'import'
  | 'export'
  | 'cartridgeSelector'
  | 'ammoCanLabel'
  | 'batchCost'
  | 'cartridgeCompare'
  | 'thermalStability'
  | 'backupRestore'
  | 'settings'
  | 'userManual'
  | 'license'
  | 'ecosystem'
  | 'primerDB'
  | 'burnChart'
  | 'bulletJump'
  | 'rangeCard'
  | 'powderMeasure'
  | 'saveProject';

const APP_VERSION = '1.2.1';
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

function isHandgunCartridge(c: CartridgeSpec): boolean {
  const cat = (c.category || '').toLowerCase();
  return cat.includes('handgun') || cat.includes('pistol') || cat.includes('revolver') || c.case_length_in < 1.35;
}

export const App: React.FC = () => {
  const leftPanelRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [settings, setSettings] = useState<LoadBenchSettings>(() => {
    try {
      const saved = localStorage.getItem('loadbench_settings');
      const normalized = saved ? normalizeSettings(JSON.parse(saved)) : normalizeSettings({});
      if (!normalized.authorName) {
        normalized.authorName = localStorage.getItem('loadbench_author_name') || '';
      }
      if (!normalized.defaultTargetRifle) {
        normalized.defaultTargetRifle = localStorage.getItem('loadbench_default_rifle') || '';
      }
      return normalized;
    } catch {
      return normalizeSettings({});
    }
  });

  const [customCartridges, setCustomCartridges] = useState<CartridgeSpec[]>(() => {
    try {
      const saved = localStorage.getItem('loadbench_custom_cartridges');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [customPropellants, setCustomPropellants] = useState<PropellantSpec[]>(() => {
    try {
      const saved = localStorage.getItem('loadbench_custom_propellants');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [customProjectiles, setCustomProjectiles] = useState<ProjectileSpec[]>(() => {
    try {
      const saved = localStorage.getItem('loadbench_custom_projectiles');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const cartridges = useMemo<CartridgeSpec[]>(
    () => [...customCartridges, ...(initialCartridges as CartridgeSpec[])],
    [customCartridges]
  );

  const propellants = useMemo<PropellantSpec[]>(
    () => [...customPropellants, ...(initialPropellants as PropellantSpec[])],
    [customPropellants]
  );

  const projectiles = useMemo<ProjectileSpec[]>(
    () => [...customProjectiles, ...(initialProjectiles as ProjectileSpec[])],
    [customProjectiles]
  );

  const primers = initialPrimers as PrimerSpec[];

  const initialDefaultCartridge = useMemo(
    () =>
      (initialCartridges as CartridgeSpec[]).find((c) => c.id === '65_creedmoor') ||
      (initialCartridges as CartridgeSpec[])[0],
    []
  );

  const initialDefaultProjectile = useMemo(
    () =>
      (initialProjectiles as ProjectileSpec[]).find((p) => p.id === 'hornady_65_eldm_140') ||
      (initialProjectiles as ProjectileSpec[])[0],
    []
  );

  const initialDefaultPropellant = useMemo(
    () =>
      (initialPropellants as PropellantSpec[]).find((p) => p.id === 'hodgdon_h4350') ||
      (initialPropellants[0] as PropellantSpec),
    []
  );

  const [cartridge, setCartridge] = useState<CartridgeSpec>(initialDefaultCartridge);
  const [projectile, setProjectile] = useState<ProjectileSpec>(initialDefaultProjectile);
  const [propellant, setPropellant] = useState<PropellantSpec>(initialDefaultPropellant);

  const [selectedPrimerPocket, setSelectedPrimerPocket] = useState<PrimerPocketSize>(
    initialDefaultCartridge.default_primer_pocket || 'large_rifle'
  );

  const [selectedPrimer, setSelectedPrimer] = useState<PrimerSpec>(() => {
    const def = primers.find((p) => p.id === initialDefaultCartridge.default_primer_id);
    return (
      def ||
      primers.find((p) => p.pocket_size === (initialDefaultCartridge.default_primer_pocket || 'large_rifle')) ||
      primers[0]
    );
  });

  const [chargeGrains, setChargeGrains] = useState<number>(41.5);
  const [barrelLength, setBarrelLength] = useState<number>(initialDefaultCartridge.default_barrel_length_in);
  const [seatingDepth, setSeatingDepth] = useState<number>(initialDefaultProjectile.default_seating_depth_in);
  const [barrelTwistInches, setBarrelTwistInches] = useState<number>(8.0);
  const [powderTemperatureF, setPowderTemperatureF] = useState<number>(70);
  const [isTouchingLands, setIsTouchingLands] = useState<boolean>(false);
  const [baOffsetPct, setBaOffsetPct] = useState<number>(0);

  const [activeModal, setActiveModal] = useState<ModalId | null>(null);
  const [ecosystemTab, setEcosystemTab] = useState<EcosystemTab>('handload');
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<{
    version: string;
    installing: boolean;
    install: () => Promise<void>;
  } | null>(null);

  const solverOptions = useMemo(() => toSolverOptions(settings), [settings]);
  const isMetric = settings.isMetric;

  const showNotice = (text: string, tone: 'info' | 'error' = 'info') => {
    setNotice({ text, tone });
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (leftPanelRef.current) {
      leftPanelRef.current.scrollLeft = 0;
    }
  }, []);

  const persistSettings = (next: LoadBenchSettings) => {
    setSettings(next);
    try {
      localStorage.setItem('loadbench_settings', JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleUnits = () => {
    const nextMetric = !settings.isMetric;
    persistSettings({
      ...settings,
      isMetric: nextMetric,
      pressureUnit: nextMetric ? (settings.pressureUnit === 'mpa' ? 'mpa' : 'bar') : 'psi',
      temperatureUnit: nextMetric ? 'c' : 'f',
    });
  };

  // Optional, non-forced GitHub Releases update check on desktop launch
  useEffect(() => {
    let active = true;
    checkForAppUpdate().then((res) => {
      if (!active) return;
      if (res.status === 'available' && res.version && res.install) {
        setAvailableUpdate({ version: res.version, installing: false, install: res.install });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCheckUpdates = async () => {
    showNotice('Checking GitHub Releases for updates...');
    const res = await checkForAppUpdate();
    if (res.status === 'available' && res.version && res.install) {
      setAvailableUpdate({ version: res.version, installing: false, install: res.install });
      showNotice(`LoadBench v${res.version} is available (optional install in status bar).`);
    } else if (res.status === 'up-to-date') {
      showNotice(`LoadBench v${APP_VERSION} is up to date.`);
    } else {
      showNotice(res.message || 'Could not check for updates.', res.status === 'error' ? 'error' : 'info');
    }
  };

  const handleInstallUpdate = async () => {
    if (!availableUpdate) return;
    setAvailableUpdate((prev) => (prev ? { ...prev, installing: true } : null));
    try {
      await availableUpdate.install();
    } catch {
      setAvailableUpdate((prev) => (prev ? { ...prev, installing: false } : null));
      showNotice('Update download failed. You can also download installers from GitHub Releases.', 'error');
    }
  };

  // Global keyboard shortcuts (ignored while editing text fields)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'o') {
          e.preventDefault();
          setActiveModal('cartridgeSelector');
        } else if (key === 's') {
          e.preventDefault();
          setActiveModal('saveProject');
        } else if (key === 'p') {
          e.preventDefault();
          setActiveModal('export');
        } else if (key === 'i') {
          e.preventDefault();
          setActiveModal('import');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const computeSafeStartingCharge = (
    c: CartridgeSpec,
    b: ProjectileSpec,
    p: PropellantSpec,
    bblLen: number,
    seatIn: number,
    pr: PrimerSpec
  ): number => {
    const baseInput = {
      cartridge: c,
      projectile: b,
      propellant: p,
      chargeGrains: Math.max(1, c.overflow_capacity_gr_h2o * 0.5),
      barrelLengthInches: bblLen,
      seatingDepthInches: seatIn,
      shotStartPressureBar: b.shot_start_pressure_bar,
      primer: pr,
      powderTemperatureF: 70,
      isTouchingLands: false,
      baOffsetPct: 0,
      solverOptions,
    };
    const byPressure = solveChargeForPressure(baseInput, c.max_pressure_bar * 0.85);
    const byFill = solveChargeForFillRatio(baseInput, 95);
    return Number(Math.max(0.5, Math.min(byPressure.chargeGrains, byFill.chargeGrains)).toFixed(1));
  };

  const getDefaultTwistForCartridge = (c: CartridgeSpec): number => {
    const d = c.bullet_diameter_in || 0.308;
    if (isHandgunCartridge(c)) {
      if (d >= 0.4) return 16.0;
      return 10.0;
    }
    if (d <= 0.21) return 9.0;
    if (d <= 0.27) return 8.0;
    if (d <= 0.29) return 9.0;
    if (d <= 0.34) return 10.0;
    if (d < 0.49) return 14.0;
    return 15.0;
  };

  const pickRepresentativeProjectile = (matches: ProjectileSpec[]): ProjectileSpec | undefined => {
    if (matches.length === 0) return undefined;
    const standard = matches.filter((p) => !isMonolithicProjectile(p));
    const pool = standard.length > 0 ? standard : matches;
    const sorted = [...pool].sort((a, b) => a.weight_grains - b.weight_grains);
    return sorted[Math.floor(sorted.length / 2)];
  };

  const pickSuitablePropellant = (c: CartridgeSpec, current: PropellantSpec): PropellantSpec => {
    const handgun = isHandgunCartridge(c);
    if (handgun) {
      const isMagnumRevolver = c.overflow_capacity_gr_h2o >= 22 && c.case_length_in >= 1.1;
      if (isMagnumRevolver && (current.burn_rate_ba < 0.7 || current.burn_rate_ba > 1.3)) {
        return (
          propellants.find((p) => p.id === 'winchester_296') ||
          propellants.find((p) => p.burn_rate_ba >= 0.8 && p.burn_rate_ba <= 1.0) ||
          current
        );
      }
      if (!isMagnumRevolver && current.burn_rate_ba < 1.2) {
        return (
          propellants.find((p) => p.id === 'hodgdon_titegroup') ||
          propellants.find((p) => p.burn_rate_ba >= 2.0) ||
          current
        );
      }
      return current;
    }

    if (c.overflow_capacity_gr_h2o >= 140 && current.burn_rate_ba > 0.32) {
      return (
        propellants.find((p) => p.id === 'hodgdon_h50bmg') ||
        propellants.find((p) => p.burn_rate_ba <= 0.3) ||
        current
      );
    }
    if (c.overflow_capacity_gr_h2o >= 75 && c.overflow_capacity_gr_h2o < 140 && (current.burn_rate_ba > 0.48 || current.burn_rate_ba < 0.3)) {
      return (
        propellants.find((p) => p.id === 'hodgdon_h1000') ||
        propellants.find((p) => p.id === 'hodgdon_h4350') ||
        current
      );
    }
    if (current.burn_rate_ba > 1.0 || current.burn_rate_ba < 0.32) {
      return (
        propellants.find((p) => p.id === 'hodgdon_varget') ||
        propellants.find((p) => p.id === 'hodgdon_h4350') ||
        propellants.find((p) => p.burn_rate_ba <= 0.7) ||
        current
      );
    }
    return current;
  };

  const handleSelectCartridge = (newCartridge: CartridgeSpec, preserveCharge = false) => {
    setCartridge(newCartridge);
    const nextBarrel = newCartridge.default_barrel_length_in || 24;
    setBarrelLength(nextBarrel);
    if (!preserveCharge) {
      setBarrelTwistInches(getDefaultTwistForCartridge(newCartridge));
    }

    const pocket = newCartridge.default_primer_pocket || 'large_rifle';
    setSelectedPrimerPocket(pocket);
    const matchingPrimer =
      primers.find((p) => p.id === newCartridge.default_primer_id) ||
      primers.find((p) => p.pocket_size === pocket) ||
      primers[0];
    setSelectedPrimer(matchingPrimer);

    // Prefer exact caliber matches (<= 0.002") and pick a representative median-weight projectile
    const exactMatches = projectiles.filter(
      (p) => Math.abs(p.caliber_in - newCartridge.bullet_diameter_in) <= 0.002
    );
    const looseMatches =
      exactMatches.length > 0
        ? exactMatches
        : projectiles.filter((p) => Math.abs(p.caliber_in - newCartridge.bullet_diameter_in) <= 0.005);
    const closeProj = pickRepresentativeProjectile(looseMatches);
    const nextProj = closeProj || projectile;
    const nextSeat = closeProj ? closeProj.default_seating_depth_in : seatingDepth;
    if (closeProj) {
      setProjectile(closeProj);
      setSeatingDepth(closeProj.default_seating_depth_in);
    }

    if (!preserveCharge) {
      const nextProp = pickSuitablePropellant(newCartridge, propellant);
      setPropellant(nextProp);
      setBaOffsetPct(0);
      setIsTouchingLands(false);
      setChargeGrains(
        computeSafeStartingCharge(newCartridge, nextProj, nextProp, nextBarrel, nextSeat, matchingPrimer)
      );
    }
  };

  const handleChangePrimerPocket = (pocket: PrimerPocketSize) => {
    setSelectedPrimerPocket(pocket);
    const available = primers.filter((p) => p.pocket_size === pocket);
    if (available.length > 0) {
      setSelectedPrimer(available[0]);
    }
  };

  const usableChamberVolCm3 = useMemo(() => {
    const grossCaseCm3 = cartridge.overflow_capacity_gr_h2o * 0.06479891;
    const seatingDepthCm = seatingDepth * 2.54;
    const bulletRadiusCm = (cartridge.bullet_diameter_in * 2.54) / 2;
    const baseFactor = projectile.base_type === 'boat_tail' ? 0.86 : 0.95;
    const seatedBulletVolCm3 = Math.PI * bulletRadiusCm * bulletRadiusCm * seatingDepthCm * baseFactor;
    return Math.max(0.1, grossCaseCm3 - seatedBulletVolCm3);
  }, [cartridge, seatingDepth, projectile.base_type]);

  const { simulationResult, solveTimeMs } = useMemo(() => {
    const start = performance.now();
    const result = simulateInteriorBallistics({
      cartridge,
      projectile,
      propellant,
      chargeGrains,
      barrelLengthInches: barrelLength,
      seatingDepthInches: seatingDepth,
      shotStartPressureBar: projectile.shot_start_pressure_bar,
      baOffsetPct,
      primer: selectedPrimer,
      powderTemperatureF,
      isTouchingLands,
      solverOptions,
    });
    return { simulationResult: result, solveTimeMs: performance.now() - start };
  }, [
    cartridge,
    projectile,
    propellant,
    chargeGrains,
    barrelLength,
    seatingDepth,
    baOffsetPct,
    selectedPrimer,
    powderTemperatureF,
    isTouchingLands,
    solverOptions,
  ]);

  // Trigger optional audio warning only when transitioning into overpressure
  const prevStatusRef = useRef(simulationResult.pressure_status);
  useEffect(() => {
    if (
      settings.enableSoundAlerts &&
      prevStatusRef.current !== 'danger' &&
      simulationResult.pressure_status === 'danger'
    ) {
      playOverpressureAlertTone();
    }
    prevStatusRef.current = simulationResult.pressure_status;
  }, [simulationResult.pressure_status, settings.enableSoundAlerts]);

  const recoilResult = useMemo(
    () =>
      calculateRecoilDynamics({
        bulletWeightGrains: projectile.weight_grains,
        powderChargeGrains: chargeGrains,
        muzzleVelocityFps: simulationResult.muzzle_velocity_fps,
        rifleWeightLbs: 9.5,
      }),
    [projectile.weight_grains, chargeGrains, simulationResult.muzzle_velocity_fps]
  );

  // Single authoritative gyroscopic stability calculation shared by ProjectileDeck and DiagnosticsDeck
  const stabilityResult = useMemo(
    () =>
      calculateGyroscopicStability({
        bulletDiameterInches: projectile.caliber_in,
        bulletWeightGrains: projectile.weight_grains,
        bulletLengthInches: projectile.length_in,
        barrelTwistInches,
        muzzleVelocityFps: simulationResult.muzzle_velocity_fps,
        temperatureF: settings.defaultAmbientTempF,
        pressureInHg: settings.defaultAmbientPressureInHg,
        isMonolithic: isMonolithicProjectile(projectile),
      }),
    [
      projectile,
      barrelTwistInches,
      simulationResult.muzzle_velocity_fps,
      settings.defaultAmbientTempF,
      settings.defaultAmbientPressureInHg,
    ]
  );

  const obtNodes = useMemo(
    () => calculateOBTNodes(barrelLength, simulationResult.barrel_time_ms),
    [barrelLength, simulationResult.barrel_time_ms]
  );

  const chargeLadderSteps = useMemo(() => {
    if (activeModal !== 'ladder') return [];
    return generateChargeLadder({
      cartridge,
      projectile,
      propellant,
      chargeGrains,
      barrelLengthInches: barrelLength,
      seatingDepthInches: seatingDepth,
      shotStartPressureBar: projectile.shot_start_pressure_bar,
      baOffsetPct,
      primer: selectedPrimer,
      powderTemperatureF,
      isTouchingLands,
      solverOptions,
    });
  }, [
    activeModal,
    cartridge,
    projectile,
    propellant,
    chargeGrains,
    barrelLength,
    seatingDepth,
    baOffsetPct,
    selectedPrimer,
    powderTemperatureF,
    isTouchingLands,
    solverOptions,
  ]);

  const propellantRanking = useMemo(() => {
    if (activeModal !== 'compare') return [];
    return rankPropellantsForLoad(
      {
        cartridge,
        projectile,
        barrelLengthInches: barrelLength,
        seatingDepthInches: seatingDepth,
        shotStartPressureBar: projectile.shot_start_pressure_bar,
        baOffsetPct: 0,
        primer: selectedPrimer,
        powderTemperatureF,
        isTouchingLands,
        solverOptions,
      },
      propellants
    );
  }, [
    activeModal,
    cartridge,
    projectile,
    barrelLength,
    seatingDepth,
    propellants,
    selectedPrimer,
    powderTemperatureF,
    isTouchingLands,
    solverOptions,
  ]);

  const handleCalibrateBa = (measuredFps: number) =>
    calibrateBaForChronograph(
      {
        cartridge,
        projectile,
        propellant,
        chargeGrains,
        barrelLengthInches: barrelLength,
        seatingDepthInches: seatingDepth,
        shotStartPressureBar: projectile.shot_start_pressure_bar,
        baOffsetPct,
        primer: selectedPrimer,
        powderTemperatureF,
        isTouchingLands,
        solverOptions,
      },
      measuredFps
    );

  const handleResetToDefaults = () => {
    const safeCharge = computeSafeStartingCharge(
      cartridge,
      projectile,
      propellant,
      cartridge.default_barrel_length_in,
      projectile.default_seating_depth_in,
      selectedPrimer
    );
    setChargeGrains(safeCharge);
    setBarrelLength(cartridge.default_barrel_length_in);
    setSeatingDepth(projectile.default_seating_depth_in);
    setBarrelTwistInches(getDefaultTwistForCartridge(cartridge));
    setPowderTemperatureF(70);
    setIsTouchingLands(false);
    setBaOffsetPct(0);
    showNotice(`Reset ${cartridge.name} to safe baseline (${safeCharge} gr).`);
  };

  const saveCustomCartridge = (newWildcat: CartridgeSpec, preserveCharge = false) => {
    setCustomCartridges((prev) => {
      const updated = [newWildcat, ...prev.filter((c) => c.id !== newWildcat.id)];
      try {
        localStorage.setItem('loadbench_custom_cartridges', JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    handleSelectCartridge(newWildcat, preserveCharge);
  };

  const handleImportPropellants = (imported: PropellantSpec[]) => {
    setCustomPropellants((prev) => {
      const map = new Map<string, PropellantSpec>();
      prev.forEach((p) => map.set(p.id, p));
      imported.forEach((p) => map.set(p.id, p));
      const updated = Array.from(map.values());
      try {
        localStorage.setItem('loadbench_custom_propellants', JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    if (imported.length > 0) {
      setPropellant(imported[0]);
      showNotice(`Imported ${imported.length} propellant(s).`);
    }
  };

  const handleImportProjectiles = (imported: ProjectileSpec[]) => {
    setCustomProjectiles((prev) => {
      const map = new Map<string, ProjectileSpec>();
      prev.forEach((p) => map.set(p.id, p));
      imported.forEach((p) => map.set(p.id, p));
      const updated = Array.from(map.values());
      try {
        localStorage.setItem('loadbench_custom_projectiles', JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    if (imported.length > 0) {
      setProjectile(imported[0]);
      setSeatingDepth(imported[0].default_seating_depth_in);
      showNotice(`Imported ${imported.length} projectile(s).`);
    }
  };

  const handleRestoreAll = (
    c: CartridgeSpec[],
    p: PropellantSpec[],
    b: ProjectileSpec[],
    restoredSettings?: LoadBenchSettings
  ) => {
    setCustomCartridges(c);
    setCustomPropellants(p);
    setCustomProjectiles(b);
    try {
      localStorage.setItem('loadbench_custom_cartridges', JSON.stringify(c));
      localStorage.setItem('loadbench_custom_propellants', JSON.stringify(p));
      localStorage.setItem('loadbench_custom_projectiles', JSON.stringify(b));
    } catch {
      // Ignore storage errors
    }
    if (restoredSettings) {
      persistSettings(restoredSettings);
    }
  };

  const handleResetFactory = () => {
    setCustomCartridges([]);
    setCustomPropellants([]);
    setCustomProjectiles([]);
    try {
      localStorage.removeItem('loadbench_custom_cartridges');
      localStorage.removeItem('loadbench_custom_propellants');
      localStorage.removeItem('loadbench_custom_projectiles');
    } catch {
      // Ignore storage errors
    }
  };

  const handleLoadLoadBIntoWorkbench = (
    c: CartridgeSpec,
    b: ProjectileSpec,
    p: PropellantSpec,
    charge: number,
    barrel: number
  ) => {
    handleSelectCartridge(c, true);
    setProjectile(b);
    setPropellant(p);
    setChargeGrains(charge);
    setBarrelLength(barrel);
    setSeatingDepth(b.default_seating_depth_in);
  };

  const handleImportLoadRecipe = (parsed: ParsedLoadBenchRecipe) => {
    const hydrated = hydrateLoadBenchRecipe(parsed, {
      cartridges,
      projectiles,
      propellants,
      primers,
    });

    if (hydrated.cartridge) {
      if (hydrated.cartridge.is_custom) {
        saveCustomCartridge(hydrated.cartridge, true);
      } else {
        setCartridge(hydrated.cartridge);
      }
    }
    if (hydrated.projectile) {
      if (hydrated.projectile.is_custom) {
        handleImportProjectiles([hydrated.projectile]);
      } else {
        setProjectile(hydrated.projectile);
      }
    }
    if (hydrated.propellant) {
      if (hydrated.propellant.is_custom) {
        handleImportPropellants([hydrated.propellant]);
      } else {
        setPropellant(hydrated.propellant);
      }
    }
    if (typeof hydrated.chargeGrains === 'number' && hydrated.chargeGrains > 0) {
      setChargeGrains(hydrated.chargeGrains);
    }
    if (typeof hydrated.barrelLengthInches === 'number' && hydrated.barrelLengthInches > 0) {
      setBarrelLength(hydrated.barrelLengthInches);
    }
    if (typeof hydrated.barrelTwistInches === 'number' && hydrated.barrelTwistInches > 0) {
      setBarrelTwistInches(hydrated.barrelTwistInches);
    }
    if (typeof hydrated.seatingDepthInches === 'number' && hydrated.seatingDepthInches >= 0) {
      setSeatingDepth(hydrated.seatingDepthInches);
    }
    if (hydrated.primer) setSelectedPrimer(hydrated.primer);
    if (hydrated.primerPocket) setSelectedPrimerPocket(hydrated.primerPocket);
    if (typeof hydrated.powderTemperatureF === 'number') setPowderTemperatureF(hydrated.powderTemperatureF);
    if (typeof hydrated.isTouchingLands === 'boolean') setIsTouchingLands(hydrated.isTouchingLands);
    if (typeof hydrated.baOffsetPct === 'number') setBaOffsetPct(hydrated.baOffsetPct);
    showNotice(`Loaded recipe: ${parsed.metadata?.recipe_title || hydrated.cartridge?.name || 'Recipe'}`);
  };

  const processImportedFileText = (text: string, filename = '') => {
    const trimmed = text.trim();
    if (!trimmed) {
      showNotice('File was empty.', 'error');
      return false;
    }

    const parsedRecipe = parseLoadBenchRecipeJSON(trimmed);
    if (parsedRecipe) {
      handleImportLoadRecipe(parsedRecipe);
      return true;
    }

    const parsedWildcat = parseWildcatSpecJSON(trimmed);
    if (parsedWildcat) {
      saveCustomCartridge(parsedWildcat);
      showNotice(`Imported cartridge: ${parsedWildcat.name}`);
      return true;
    }

    const parsedQdf = parseUniversalQDF(trimmed);
    if (parsedQdf) {
      saveCustomCartridge(parsedQdf);
      showNotice(`Imported QDF cartridge: ${parsedQdf.name}`);
      return true;
    }

    const lowerName = filename.toLowerCase();
    if (lowerName.endsWith('.pro')) {
      const pro = parseLegacyProRecord(trimmed);
      if (pro.length > 0) {
        handleImportPropellants(pro);
        return true;
      }
    }
    if (lowerName.endsWith('.bul')) {
      const bul = parseLegacyBulRecord(trimmed);
      if (bul.length > 0) {
        handleImportProjectiles(bul);
        return true;
      }
    }

    const parsedVol = parseLegacyVolRecord(trimmed);
    if (parsedVol) {
      saveCustomCartridge(parsedVol);
      showNotice(`Imported .vol cartridge: ${parsedVol.name}`);
      return true;
    }

    const proFallback = parseLegacyProRecord(trimmed);
    if (proFallback.length > 0) {
      handleImportPropellants(proFallback);
      return true;
    }

    const bulFallback = parseLegacyBulRecord(trimmed);
    if (bulFallback.length > 0) {
      handleImportProjectiles(bulFallback);
      return true;
    }

    showNotice(`Unsupported or invalid file format${filename ? `: ${filename}` : ''}.`, 'error');
    return false;
  };

  // Ref keeps Tauri and drag-and-drop listeners free of stale closures
  const importTextRef = useRef(processImportedFileText);
  importTextRef.current = processImportedFileText;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showNotice('Selected file exceeds 2 MB limit.', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        importTextRef.current(text, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  useEffect(() => {
    let disposed = false;
    let unlistenFn: (() => void) | null = null;

    invoke<{ name: string; path: string; content: string } | null>('get_pending_open_file')
      .then((pending) => {
        if (!disposed && pending?.content) {
          importTextRef.current(pending.content, pending.name);
        }
      })
      .catch(() => {});

    listen<{ name: string; path: string; content: string }>('loadbench://open-file', (event) => {
      if (!disposed && event.payload?.content) {
        importTextRef.current(event.payload.content, event.payload.name);
      }
    })
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          unlistenFn = unlisten;
        }
      })
      .catch(() => {});

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (file.size > MAX_IMPORT_BYTES) {
        showNotice('Dropped file exceeds 2 MB limit.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result;
        if (typeof text === 'string') {
          importTextRef.current(text, file.name);
        }
      };
      reader.readAsText(file);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);

    return () => {
      disposed = true;
      if (unlistenFn) unlistenFn();
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  const closeModal = () => setActiveModal(null);

  return (
    <div className="app-container">
      <Navbar
        selectedCartridge={cartridge}
        isMetric={isMetric}
        onToggleUnits={handleToggleUnits}
        powderCount={propellants.length}
        projectileCount={projectiles.length}
        primerCount={primers.length}
        cartridgeCount={cartridges.length}
        onOpenCartridgeSelector={() => setActiveModal('cartridgeSelector')}
        onOpenChargeSolver={() => setActiveModal('chargeSolver')}
        onOpenLadder={() => setActiveModal('ladder')}
        onOpenCompare={() => setActiveModal('compare')}
        onOpenPowderDB={() => setActiveModal('powderDB')}
        onOpenProjectileDB={() => setActiveModal('projectileDB')}
        onOpenManufacturerMatch={() => setActiveModal('match')}
        onOpenOBT={() => setActiveModal('obt')}
        onOpenTruing={() => setActiveModal('truing')}
        onOpenTrajectory={() => setActiveModal('trajectory')}
        onOpenRecoil={() => setActiveModal('recoil')}
        onOpenBarrelStepper={() => setActiveModal('barrelStepper')}
        onOpenCaseWaterModal={() => setActiveModal('caseWater')}
        onOpenWildcatModal={() => setActiveModal('wildcat')}
        onOpenImport={() => setActiveModal('import')}
        onOpenExport={() => setActiveModal('export')}
        onOpenAmmoCanLabel={() => setActiveModal('ammoCanLabel')}
        onOpenBatchCost={() => setActiveModal('batchCost')}
        onOpenCartridgeCompare={() => setActiveModal('cartridgeCompare')}
        onOpenThermalStability={() => setActiveModal('thermalStability')}
        onOpenBackupRestore={() => setActiveModal('backupRestore')}
        onOpenSettings={() => setActiveModal('settings')}
        onOpenUserManual={() => setActiveModal('userManual')}
        onOpenLegalDisclaimer={() => setActiveModal('license')}
        onOpenEcosystem={(tab = 'handload') => {
          setEcosystemTab(tab);
          setActiveModal('ecosystem');
        }}
        onOpenPrimerDB={() => setActiveModal('primerDB')}
        onOpenBurnChart={() => setActiveModal('burnChart')}
        onOpenBulletJump={() => setActiveModal('bulletJump')}
        onOpenPowderMeasure={() => setActiveModal('powderMeasure')}
        onOpenRangeCard={() => setActiveModal('rangeCard')}
        onSaveLoadProject={() => setActiveModal('saveProject')}
        onOpenLoadProject={() => fileInputRef.current?.click()}
        onCheckUpdates={handleCheckUpdates}
        onResetToDefaults={handleResetToDefaults}
      />

      <main className="app-main no-print">
        <section ref={leftPanelRef} className="left-panel">
          <CartridgeDeck
            cartridge={cartridge}
            onChangeCartridge={setCartridge}
            barrelLength={barrelLength}
            onChangeBarrelLength={setBarrelLength}
            selectedPrimerPocket={selectedPrimerPocket}
            onChangePrimerPocket={handleChangePrimerPocket}
            selectedPrimer={selectedPrimer}
            onChangePrimer={setSelectedPrimer}
            primers={primers}
            onOpenCaseWaterModal={() => setActiveModal('caseWater')}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
          />

          <ProjectileDeck
            projectiles={projectiles}
            projectile={projectile}
            onChangeProjectile={setProjectile}
            seatingDepth={seatingDepth}
            onChangeSeatingDepth={setSeatingDepth}
            barrelTwistInches={barrelTwistInches}
            onChangeBarrelTwist={setBarrelTwistInches}
            isTouchingLands={isTouchingLands}
            onChangeTouchingLands={setIsTouchingLands}
            cartridgeBulletDiaIn={cartridge.bullet_diameter_in}
            usableChamberVolCm3={usableChamberVolCm3}
            stability={stabilityResult}
            isMetric={isMetric}
          />

          <PropellantDeck
            propellants={propellants}
            propellant={propellant}
            onChangePropellant={setPropellant}
            chargeGrains={chargeGrains}
            onChangeChargeGrains={setChargeGrains}
            loadingDensityPct={simulationResult.loading_density_pct}
            powderTemperatureF={powderTemperatureF}
            onChangePowderTemperature={setPowderTemperatureF}
            baOffsetPct={baOffsetPct}
            onChangeBaOffsetPct={setBaOffsetPct}
            caseOverflowGrH2O={cartridge.overflow_capacity_gr_h2o}
            isMetric={isMetric}
            temperatureUnit={settings.temperatureUnit}
            onOpenChargeSolver={() => setActiveModal('chargeSolver')}
            onOpenBurnChart={() => setActiveModal('burnChart')}
          />
        </section>

        <section className="right-panel">
          <DiagnosticsDeck
            result={simulationResult}
            mapPressureBar={cartridge.max_pressure_bar}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
            recoilEnergyFtLbs={recoilResult.recoilEnergyFtLbs}
            recoilVelocityFps={recoilResult.recoilVelocityFps}
            stability={stabilityResult}
            onOpenRecoil={() => setActiveModal('recoil')}
            onOpenTrajectory={() => setActiveModal('trajectory')}
          />

          <BallisticsChart
            result={simulationResult}
            barrelLengthInches={barrelLength}
            caseLengthInches={cartridge.case_length_in}
            mapPressureBar={cartridge.max_pressure_bar}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
            obtNodes={obtNodes}
          />
        </section>
      </main>

      <StatusBar
        status={simulationResult.pressure_status}
        maxPressureBar={simulationResult.max_pressure_bar}
        mapPressureBar={cartridge.max_pressure_bar}
        calcTimeMs={solveTimeMs}
        cartridgeName={cartridge.name}
        odeTimeStepUs={settings.odeTimeStepUs}
        appVersion={APP_VERSION}
        notice={notice}
        availableUpdate={availableUpdate ? { version: availableUpdate.version, installing: availableUpdate.installing } : null}
        onInstallUpdate={handleInstallUpdate}
        onDismissUpdate={() => setAvailableUpdate(null)}
      />

      <Suspense fallback={null}>
        {activeModal === 'chargeSolver' && (
          <SafeChargeSolverModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            currentChargeGrains={chargeGrains}
            barrelLengthInches={barrelLength}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            powderTemperatureF={powderTemperatureF}
            isTouchingLands={isTouchingLands}
            baOffsetPct={baOffsetPct}
            solverOptions={solverOptions}
            onApplyCharge={setChargeGrains}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
          />
        )}

        {activeModal === 'ladder' && (
          <ChargeLadderModal
            isOpen
            onClose={closeModal}
            steps={chargeLadderSteps}
            currentCharge={chargeGrains}
            mapPressureBar={cartridge.max_pressure_bar}
            onSelectCharge={(charge) => {
              setChargeGrains(charge);
              closeModal();
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'compare' && (
          <PowderCompareModal
            isOpen
            onClose={closeModal}
            ranking={propellantRanking}
            propellants={propellants}
            onSelectPropellantAndCharge={(newProp, newCharge) => {
              setPropellant(newProp);
              setChargeGrains(newCharge);
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'powderDB' && (
          <PowderDatabaseModal
            isOpen
            onClose={closeModal}
            propellants={propellants}
            activePropellant={propellant}
            onSelectPropellant={setPropellant}
          />
        )}

        {activeModal === 'projectileDB' && (
          <ProjectileDatabaseModal
            isOpen
            onClose={closeModal}
            projectiles={projectiles}
            activeProjectile={projectile}
            onSelectProjectile={(p) => {
              setProjectile(p);
              setSeatingDepth(p.default_seating_depth_in);
            }}
            cartridgeBulletDiaIn={cartridge.bullet_diameter_in}
            barrelTwistInches={barrelTwistInches}
            muzzleVelocityFps={simulationResult.muzzle_velocity_fps}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'match' && (
          <ManufacturerMatchModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            currentChargeGrains={chargeGrains}
            currentBarrelLengthIn={barrelLength}
            currentSeatingDepthIn={seatingDepth}
            currentResult={simulationResult}
            onApplyBaOffset={setBaOffsetPct}
            onApplyChargeWeight={setChargeGrains}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'obt' && (
          <OBTModal
            isOpen
            onClose={closeModal}
            nodes={obtNodes}
            barrelLengthInches={barrelLength}
            currentBarrelTimeMs={simulationResult.barrel_time_ms}
          />
        )}

        {activeModal === 'truing' && (
          <ChronoTruingModal
            isOpen
            onClose={closeModal}
            propellant={propellant}
            currentVelocityFps={simulationResult.muzzle_velocity_fps}
            onApplyBaOffset={setBaOffsetPct}
            onCalibrateBa={handleCalibrateBa}
          />
        )}

        {activeModal === 'recoil' && (
          <RecoilModal
            isOpen
            onClose={closeModal}
            bulletWeightGrains={projectile.weight_grains}
            chargeGrains={chargeGrains}
            muzzleVelocityFps={simulationResult.muzzle_velocity_fps}
            cartridgeName={cartridge.name}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'trajectory' && (
          <TrajectoryModal
            isOpen
            onClose={closeModal}
            muzzleVelocityFps={simulationResult.muzzle_velocity_fps}
            bulletWeightGrains={projectile.weight_grains}
            bcG1={projectile.bc_g1}
            bcG7={projectile.bc_g7}
            projectileName={projectile.name}
            cartridgeName={cartridge.name}
            ambientTempF={settings.defaultAmbientTempF}
            ambientPressureInHg={settings.defaultAmbientPressureInHg}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'barrelStepper' && (
          <BarrelLengthModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            currentBarrelLengthInches={barrelLength}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            powderTemperatureF={powderTemperatureF}
            isTouchingLands={isTouchingLands}
            baOffsetPct={baOffsetPct}
            solverOptions={solverOptions}
            onApplyBarrelLength={(len) => {
              setBarrelLength(len);
              closeModal();
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'caseWater' && (
          <CaseWaterWeightModal
            isOpen
            onClose={closeModal}
            nominalCapacityGrH2O={cartridge.overflow_capacity_gr_h2o}
            cartridgeName={cartridge.name}
            onApplyCapacity={(cap) => {
              setCartridge((prev) => ({ ...prev, overflow_capacity_gr_h2o: cap }));
              closeModal();
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'wildcat' && (
          <CustomWildcatModal
            isOpen
            onClose={closeModal}
            onSaveWildcat={(w) => {
              saveCustomCartridge(w);
              closeModal();
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'import' && (
          <ImportModal
            isOpen
            onClose={closeModal}
            onImportCartridge={(c) => {
              saveCustomCartridge(c);
              showNotice(`Imported cartridge: ${c.name}`);
            }}
            onImportPropellants={handleImportPropellants}
            onImportProjectiles={handleImportProjectiles}
            onImportLoadRecipe={handleImportLoadRecipe}
          />
        )}

        {activeModal === 'saveProject' && (
          <SaveLoadProjectModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            primer={selectedPrimer}
            primerPocket={selectedPrimerPocket}
            chargeGrains={chargeGrains}
            barrelLengthInches={barrelLength}
            barrelTwistInches={barrelTwistInches}
            seatingDepthInches={seatingDepth}
            powderTemperatureF={powderTemperatureF}
            isTouchingLands={isTouchingLands}
            baOffsetPct={baOffsetPct}
            simulationResult={simulationResult}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
            defaultAuthor={settings.authorName}
            defaultLotPrefix={settings.defaultLotPrefix}
            defaultTargetRifle={settings.defaultTargetRifle}
          />
        )}

        {activeModal === 'export' && (
          <ExportReportModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            primer={selectedPrimer}
            primerPocket={selectedPrimerPocket}
            chargeGrains={chargeGrains}
            barrelLength={barrelLength}
            barrelTwistInches={barrelTwistInches}
            seatingDepth={seatingDepth}
            powderTemperatureF={powderTemperatureF}
            isTouchingLands={isTouchingLands}
            baOffsetPct={baOffsetPct}
            result={simulationResult}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
          />
        )}

        {activeModal === 'cartridgeSelector' && (
          <CartridgeSelectorModal
            isOpen
            onClose={closeModal}
            cartridges={cartridges}
            activeCartridge={cartridge}
            onSelectCartridge={(c) => {
              handleSelectCartridge(c);
              closeModal();
            }}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'ammoCanLabel' && (
          <AmmoCanLabelModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            barrelLengthInches={barrelLength}
            result={simulationResult}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
            defaultLotPrefix={settings.defaultLotPrefix}
          />
        )}

        {activeModal === 'batchCost' && (
          <BatchCostModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            primer={selectedPrimer}
          />
        )}

        {activeModal === 'cartridgeCompare' && (
          <CartridgeCompareModal
            isOpen
            onClose={closeModal}
            cartridgeA={cartridge}
            projectileA={projectile}
            propellantA={propellant}
            chargeGrainsA={chargeGrains}
            barrelLengthA={barrelLength}
            primerA={selectedPrimer}
            allCartridges={cartridges}
            allProjectiles={projectiles}
            allPropellants={propellants}
            allPrimers={primers}
            onLoadLoadBIntoWorkbench={handleLoadLoadBIntoWorkbench}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'thermalStability' && (
          <ThermalStabilityModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            barrelLengthInches={barrelLength}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            currentTempF={powderTemperatureF}
            onApplyTemp={setPowderTemperatureF}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'backupRestore' && (
          <BackupRestoreModal
            isOpen
            onClose={closeModal}
            customCartridges={customCartridges}
            customPropellants={customPropellants}
            customProjectiles={customProjectiles}
            onRestoreAll={handleRestoreAll}
            onResetFactory={handleResetFactory}
          />
        )}

        {activeModal === 'settings' && (
          <SettingsModal
            isOpen
            onClose={closeModal}
            settings={settings}
            onSaveSettings={persistSettings}
          />
        )}

        {activeModal === 'userManual' && (
          <UserManualModal
            isOpen
            onClose={closeModal}
            onOpenLicense={() => setActiveModal('license')}
          />
        )}

        {activeModal === 'license' && <LicenseModal isOpen onClose={closeModal} />}

        {activeModal === 'ecosystem' && (
          <EcosystemModal
            isOpen
            onClose={closeModal}
            initialTab={ecosystemTab}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            barrelLengthInches={barrelLength}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            result={simulationResult}
            defaultTargetRifle={settings.defaultTargetRifle}
          />
        )}

        {activeModal === 'primerDB' && (
          <PrimerDatabaseModal
            isOpen
            onClose={closeModal}
            primers={primers}
            activePrimer={selectedPrimer}
            onSelectPrimer={setSelectedPrimer}
            activePocketSize={selectedPrimerPocket}
            onChangePocketSize={handleChangePrimerPocket}
          />
        )}

        {activeModal === 'burnChart' && (
          <PowderBurnChartModal
            isOpen
            onClose={closeModal}
            propellants={propellants}
            activePropellant={propellant}
            onSelectPropellant={setPropellant}
          />
        )}

        {activeModal === 'bulletJump' && (
          <BulletJumpModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            seatingDepthInches={seatingDepth}
            onChangeSeatingDepth={setSeatingDepth}
            isTouchingLands={isTouchingLands}
            onChangeTouchingLands={setIsTouchingLands}
            peakPressurePsi={simulationResult.max_pressure_psi}
            isMetric={isMetric}
          />
        )}

        {activeModal === 'rangeCard' && (
          <RangeCardModal
            isOpen
            onClose={closeModal}
            cartridge={cartridge}
            projectile={projectile}
            propellant={propellant}
            chargeGrains={chargeGrains}
            seatingDepthInches={seatingDepth}
            primer={selectedPrimer}
            barrelLengthInches={barrelLength}
            result={simulationResult}
            isMetric={isMetric}
            pressureUnit={settings.pressureUnit}
            ambientTempF={settings.defaultAmbientTempF}
            ambientPressureInHg={settings.defaultAmbientPressureInHg}
            defaultTargetRifle={settings.defaultTargetRifle}
            defaultLotPrefix={settings.defaultLotPrefix}
          />
        )}

        {activeModal === 'powderMeasure' && (
          <PowderMeasureModal
            isOpen
            onClose={closeModal}
            propellant={propellant}
            chargeGrains={chargeGrains}
            onChangeChargeGrains={setChargeGrains}
          />
        )}
      </Suspense>

      <input
        ref={fileInputRef}
        type="file"
        accept=".loadbench,.ldb,.wildcat,.wcs,.qdf,.vol,.pro,.bul,.load,.json"
        className="sr-hidden"
        onChange={handleFileSelected}
      />
    </div>
  );
};

export default App;
