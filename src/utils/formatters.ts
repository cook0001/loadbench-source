import { PressureUnit, TemperatureUnit } from '../types/settings';

export const PSI_PER_BAR = 14.503773773;
export const MPA_PER_BAR = 0.1;
export const GRAINS_PER_GRAM = 15.4323584;
export const MM_PER_INCH = 25.4;
export const FPS_PER_MPS = 3.2808399;
export const JOULES_PER_FT_LB = 1.3558179483;

export function barToPsi(bar: number): number {
  return bar * PSI_PER_BAR;
}

export function psiToBar(psi: number): number {
  return psi / PSI_PER_BAR;
}

export function barToMpa(bar: number): number {
  return bar * MPA_PER_BAR;
}

export function mpaToBar(mpa: number): number {
  return mpa / MPA_PER_BAR;
}

export function grainsToGrams(grains: number): number {
  return grains / GRAINS_PER_GRAM;
}

export function gramsToGrains(grams: number): number {
  return grams * GRAINS_PER_GRAM;
}

export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function mmToInches(mm: number): number {
  return mm / MM_PER_INCH;
}

export function mpsToFps(mps: number): number {
  return mps * FPS_PER_MPS;
}

export function fpsToMps(fps: number): number {
  return fps / FPS_PER_MPS;
}

export function ftLbsToJoules(ftLbs: number): number {
  return ftLbs * JOULES_PER_FT_LB;
}

export function joulesToFtLbs(joules: number): number {
  return joules / JOULES_PER_FT_LB;
}

export function fahrenheitToCelsius(tempF: number): number {
  return (tempF - 32) * (5 / 9);
}

export function celsiusToFahrenheit(tempC: number): number {
  return tempC * (9 / 5) + 32;
}

export function resolvePressureUnit(isMetric = false, pressureUnit?: PressureUnit): PressureUnit {
  if (pressureUnit) return pressureUnit;
  return isMetric ? 'bar' : 'psi';
}

export function barToDisplayPressure(bar: number, isMetric = false, pressureUnit?: PressureUnit): number {
  const unit = resolvePressureUnit(isMetric, pressureUnit);
  if (unit === 'mpa') return Number(barToMpa(bar).toFixed(1));
  if (unit === 'bar') return Math.round(bar);
  return Math.round(barToPsi(bar));
}

export function displayPressureToBar(val: number, isMetric = false, pressureUnit?: PressureUnit): number {
  const unit = resolvePressureUnit(isMetric, pressureUnit);
  if (unit === 'mpa') return mpaToBar(val);
  if (unit === 'bar') return val;
  return psiToBar(val);
}

export function pressureUnitLabel(isMetric = false, pressureUnit?: PressureUnit): string {
  const unit = resolvePressureUnit(isMetric, pressureUnit);
  if (unit === 'mpa') return 'MPa';
  if (unit === 'bar') return 'bar';
  return 'psi';
}

export function formatPressure(bar: number, isMetric = false, pressureUnit?: PressureUnit): string {
  if (!Number.isFinite(bar)) return '--';
  const unit = resolvePressureUnit(isMetric, pressureUnit);
  if (unit === 'mpa') {
    return `${barToMpa(bar).toFixed(1)} MPa`;
  }
  if (unit === 'bar') {
    return `${Math.round(bar).toLocaleString()} bar`;
  }
  return `${Math.round(barToPsi(bar)).toLocaleString()} psi`;
}

export function formatVelocity(fps: number, isMetric = false): string {
  if (!Number.isFinite(fps)) return '--';
  if (isMetric) {
    return `${Math.round(fpsToMps(fps)).toLocaleString()} m/s`;
  }
  return `${Math.round(fps).toLocaleString()} fps`;
}

export function formatEnergy(ftLbs: number, isMetric = false): string {
  if (!Number.isFinite(ftLbs)) return '--';
  if (isMetric) {
    return `${Math.round(ftLbsToJoules(ftLbs)).toLocaleString()} J`;
  }
  return `${Math.round(ftLbs).toLocaleString()} ft-lbs`;
}

export function formatLength(inches: number, decimals = 3, isMetric = false): string {
  if (!Number.isFinite(inches)) return '--';
  if (isMetric) {
    return `${inchesToMm(inches).toFixed(Math.max(1, decimals - 1))} mm`;
  }
  return `${inches.toFixed(decimals)}"`;
}

export function formatWeight(grains: number, decimals = 1, isMetric = false): string {
  if (!Number.isFinite(grains)) return '--';
  if (isMetric) {
    return `${grainsToGrams(grains).toFixed(decimals + 1)} g`;
  }
  return `${grains.toFixed(decimals)} gr`;
}

export function formatTemperature(tempF: number, temperatureUnit: TemperatureUnit = 'f'): string {
  if (!Number.isFinite(tempF)) return '--';
  if (temperatureUnit === 'c') {
    return `${Math.round(fahrenheitToCelsius(tempF))}°C`;
  }
  return `${Math.round(tempF)}°F`;
}

export function formatBrandName(manufacturer: string | undefined, name: string): string {
  const cleanName = (name || '').trim();
  const cleanBrand = (manufacturer || '').trim();
  if (!cleanBrand) return cleanName;
  if (!cleanName) return cleanBrand;
  if (cleanName.toLowerCase().startsWith(cleanBrand.toLowerCase())) {
    return cleanName;
  }
  return `${cleanBrand} ${cleanName}`;
}
