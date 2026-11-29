export type PressureUnit = 'psi' | 'bar' | 'mpa';
export type TemperatureUnit = 'f' | 'c';

export interface LoadBenchSettings {
  isMetric: boolean;
  pressureUnit: PressureUnit;
  temperatureUnit: TemperatureUnit;
  odeTimeStepUs: number;
  lagrangeFactor: number;
  heatLossPct: number;
  mapWarningThresholdPct: number;
  defaultAmbientTempF: number;
  defaultAmbientPressureInHg: number;
  monolithicEngravingBar: number;
  enableSoundAlerts: boolean;
  authorName: string;
  defaultLotPrefix: string;
  defaultTargetRifle: string;
}

export interface SolverOptions {
  odeTimeStepUs?: number;
  lagrangeFactor?: number;
  heatLossPct?: number;
  mapWarningThresholdPct?: number;
  monolithicEngravingBar?: number;
}

export const DEFAULT_SETTINGS: LoadBenchSettings = {
  isMetric: false,
  pressureUnit: 'psi',
  temperatureUnit: 'f',
  odeTimeStepUs: 2.5,
  lagrangeFactor: 0.333,
  heatLossPct: 18,
  mapWarningThresholdPct: 95,
  defaultAmbientTempF: 59,
  defaultAmbientPressureInHg: 29.92,
  monolithicEngravingBar: 380,
  enableSoundAlerts: false,
  authorName: '',
  defaultLotPrefix: 'LOT-',
  defaultTargetRifle: '',
};

export function normalizeSettings(raw: unknown): LoadBenchSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;

  let isMetric = DEFAULT_SETTINGS.isMetric;
  if (typeof obj.isMetric === 'boolean') {
    isMetric = obj.isMetric;
  } else if (obj.unitSystem === 'metric') {
    isMetric = true;
  } else if (obj.unitSystem === 'imperial') {
    isMetric = false;
  }

  const pressureUnit: PressureUnit =
    obj.pressureUnit === 'psi' || obj.pressureUnit === 'bar' || obj.pressureUnit === 'mpa'
      ? obj.pressureUnit
      : isMetric
        ? 'bar'
        : 'psi';

  const temperatureUnit: TemperatureUnit =
    obj.temperatureUnit === 'f' || obj.temperatureUnit === 'c'
      ? obj.temperatureUnit
      : isMetric
        ? 'c'
        : 'f';

  let odeTimeStepUs = DEFAULT_SETTINGS.odeTimeStepUs;
  if (typeof obj.odeTimeStepUs === 'number' && Number.isFinite(obj.odeTimeStepUs)) {
    odeTimeStepUs = Math.min(10, Math.max(0.5, obj.odeTimeStepUs));
  } else if (typeof obj.odeStepSizeInches === 'number') {
    if (obj.odeStepSizeInches <= 0.01) odeTimeStepUs = 1.0;
    else if (obj.odeStepSizeInches <= 0.02) odeTimeStepUs = 2.5;
    else odeTimeStepUs = 5.0;
  }

  const lagrangeFactor =
    typeof obj.lagrangeFactor === 'number' && Number.isFinite(obj.lagrangeFactor)
      ? Math.min(0.5, Math.max(0.1, obj.lagrangeFactor))
      : DEFAULT_SETTINGS.lagrangeFactor;

  const heatLossPct =
    typeof obj.heatLossPct === 'number' && Number.isFinite(obj.heatLossPct)
      ? Math.min(35, Math.max(0, obj.heatLossPct))
      : DEFAULT_SETTINGS.heatLossPct;

  const mapWarningThresholdPct =
    typeof obj.mapWarningThresholdPct === 'number' && Number.isFinite(obj.mapWarningThresholdPct)
      ? Math.min(100, Math.max(70, obj.mapWarningThresholdPct))
      : DEFAULT_SETTINGS.mapWarningThresholdPct;

  const defaultAmbientTempF =
    typeof obj.defaultAmbientTempF === 'number' && Number.isFinite(obj.defaultAmbientTempF)
      ? Math.min(140, Math.max(-40, obj.defaultAmbientTempF))
      : DEFAULT_SETTINGS.defaultAmbientTempF;

  const defaultAmbientPressureInHg =
    typeof obj.defaultAmbientPressureInHg === 'number' && Number.isFinite(obj.defaultAmbientPressureInHg)
      ? Math.min(32, Math.max(18, obj.defaultAmbientPressureInHg))
      : DEFAULT_SETTINGS.defaultAmbientPressureInHg;

  const monolithicEngravingBar =
    typeof obj.monolithicEngravingBar === 'number' && Number.isFinite(obj.monolithicEngravingBar)
      ? Math.min(700, Math.max(150, obj.monolithicEngravingBar))
      : DEFAULT_SETTINGS.monolithicEngravingBar;

  return {
    isMetric,
    pressureUnit,
    temperatureUnit,
    odeTimeStepUs,
    lagrangeFactor,
    heatLossPct,
    mapWarningThresholdPct,
    defaultAmbientTempF,
    defaultAmbientPressureInHg,
    monolithicEngravingBar,
    enableSoundAlerts: Boolean(obj.enableSoundAlerts),
    authorName: typeof obj.authorName === 'string' ? obj.authorName : '',
    defaultLotPrefix: typeof obj.defaultLotPrefix === 'string' && obj.defaultLotPrefix ? obj.defaultLotPrefix : 'LOT-',
    defaultTargetRifle: typeof obj.defaultTargetRifle === 'string' ? obj.defaultTargetRifle : '',
  };
}

export function toSolverOptions(settings: LoadBenchSettings): SolverOptions {
  return {
    odeTimeStepUs: settings.odeTimeStepUs,
    lagrangeFactor: settings.lagrangeFactor,
    heatLossPct: settings.heatLossPct,
    mapWarningThresholdPct: settings.mapWarningThresholdPct,
    monolithicEngravingBar: settings.monolithicEngravingBar,
  };
}
