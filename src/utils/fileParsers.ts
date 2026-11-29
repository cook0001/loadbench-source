import { CartridgeSpec } from '../types/cartridge';
import { PropellantSpec } from '../types/propellant';
import { ProjectileSpec } from '../types/projectile';
import { PrimerSpec, PrimerPocketSize } from '../types/primer';

export const RECIPE_SCHEMA_URL =
  'https://github.com/cook0001/loadbench-source#loadbench-recipe-schema-v1';

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * RFC-4180 quote-aware single-line CSV parser supporting both quoted and unquoted fields.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parsePositiveNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseUniversalQDF(content: string): CartridgeSpec | null {
  try {
    const lines = content.split(/\r?\n/);
    const data: Record<string, string> = {};

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith(';') || line.startsWith('#') || line.startsWith('[') || !line.includes('=')) {
        continue;
      }
      const eqIdx = line.indexOf('=');
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (key && val !== '') {
        data[key] = val;
      }
    }

    if (!data.Name && !data.ID) {
      return null;
    }

    const name = data.Name || data.ID;
    const id = data.ID || `imported_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const standard: CartridgeSpec['standard'] =
      data.Standard === 'CIP' || data.Standard === 'SAAMI' ? data.Standard : 'Wildcat';
    const caseLength = parsePositiveNumber(data.CaseLength_in);
    const bulletDia = parsePositiveNumber(data.BulletDia_in);
    const overflowH2O = parsePositiveNumber(data.OverflowCapacity_grH2O);
    if (caseLength === null || bulletDia === null || overflowH2O === null) {
      return null;
    }

    const coal = parsePositiveNumber(data.COAL_in) ?? Number((caseLength + 0.75).toFixed(3));
    const maxBar = parsePositiveNumber(data.MaxPressure_bar) ?? 4150;
    const maxPsi = parsePositiveNumber(data.MaxPressure_psi) ?? Math.round(maxBar * 14.503773773);
    const boreArea = Math.PI * Math.pow(bulletDia / 2, 2) * 0.988;

    return {
      id,
      name,
      standard,
      category: 'Imported Wildcat',
      case_length_in: caseLength,
      coal_in: coal,
      bullet_diameter_in: bulletDia,
      bore_diameter_in: Number(Math.max(0.05, bulletDia - 0.008).toFixed(4)),
      groove_diameter_in: bulletDia,
      bore_area_sq_in: Number(boreArea.toFixed(4)),
      overflow_capacity_gr_h2o: overflowH2O,
      max_pressure_bar: maxBar,
      max_pressure_psi: maxPsi,
      default_barrel_length_in: 24.0,
      rim_diameter_in: parsePositiveNumber(data.RimDia_in) ?? undefined,
      base_diameter_in: parsePositiveNumber(data.BaseDia_in) ?? undefined,
      is_custom: true,
    };
  } catch {
    return null;
  }
}

export function parseWildcatSpecJSON(content: string): CartridgeSpec | null {
  try {
    const data = JSON.parse(content);
    if (!data || typeof data !== 'object') return null;

    const looksLikeWildcat =
      data.format === 'wildcat_cartridge_specification' ||
      Boolean(data.volumetrics) ||
      Boolean(data.bulletDiameter) ||
      Boolean(data.bullet_diameter) ||
      (Boolean(data.dimensions) && !data.propellant && data.format !== 'loadbench_recipe');
    if (!looksLikeWildcat) return null;

    const meta = data.metadata || {};
    const dims = data.dimensions || {};
    const vol = data.volumetrics || {};
    const safety = data.safety_limits || {};

    const name = meta.name || data.name;
    if (!name || typeof name !== 'string') return null;

    const bulletDia = Number(
      dims.bullet_diameter_in ?? dims.bullet_diameter ?? data.bullet_diameter_in ?? data.bulletDiameter ?? data.bullet_diameter
    );
    const caseLength = Number(
      dims.case_length_in ?? dims.case_length ?? data.case_length_in ?? data.caseLength ?? data.case_length
    );
    const overflowH2O = Number(
      vol.gross_water_capacity_gr_h2o ??
        vol.overflow_capacity_grains_h2o ??
        vol.effective_capacity_gr_h2o ??
        data.overflow_capacity_grains_h2o ??
        data.overflow_capacity_gr_h2o ??
        data.waterCapacityGrains
    );
    if (
      !Number.isFinite(bulletDia) ||
      bulletDia <= 0 ||
      !Number.isFinite(caseLength) ||
      caseLength <= 0 ||
      !Number.isFinite(overflowH2O) ||
      overflowH2O <= 0
    ) {
      return null;
    }

    const rawCoal = Number(
      dims.overall_length_in ?? dims.overallLength ?? data.overallLength ?? dims.coal_in ?? dims.coal ?? data.coal
    );
    const coal = Number.isFinite(rawCoal) && rawCoal > caseLength ? rawCoal : Number((caseLength + 0.75).toFixed(3));

    const rawMaxBar = Number(safety.max_pressure_bar ?? data.max_pressure_bar);
    const rawMaxPsi = Number(
      safety.max_pressure_psi ?? vol.est_peak_pressure_psi ?? data.estPeakPressurePsi ?? data.max_pressure_psi
    );
    const maxBar =
      Number.isFinite(rawMaxBar) && rawMaxBar > 0
        ? rawMaxBar
        : Number.isFinite(rawMaxPsi) && rawMaxPsi > 0
          ? Math.round(rawMaxPsi / 14.503773773)
          : 4150;
    const maxPsi =
      Number.isFinite(rawMaxPsi) && rawMaxPsi > 0 ? Math.round(rawMaxPsi) : Math.round(maxBar * 14.503773773);

    const id = meta.id || data.id || `wildcat_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const boreArea = Math.PI * Math.pow(bulletDia / 2, 2) * 0.988;

    return {
      id,
      name,
      standard: meta.standard === 'CIP' || meta.standard === 'SAAMI' ? meta.standard : 'Wildcat',
      category: meta.category || (meta.designer ? `Wildcat (${meta.designer})` : 'Wildcat Studio'),
      case_length_in: caseLength,
      coal_in: coal,
      bullet_diameter_in: bulletDia,
      bore_diameter_in: Number(Math.max(0.05, bulletDia - 0.008).toFixed(4)),
      groove_diameter_in: bulletDia,
      bore_area_sq_in: Number(boreArea.toFixed(4)),
      overflow_capacity_gr_h2o: overflowH2O,
      max_pressure_bar: maxBar,
      max_pressure_psi: maxPsi,
      default_barrel_length_in: 24.0,
      rim_diameter_in: dims.rim_diameter_in ?? dims.rim_diameter ?? data.rimDiameter ?? data.rim_diameter,
      base_diameter_in: dims.base_diameter_in ?? dims.base_diameter ?? data.baseDiameter ?? data.base_diameter,
      is_custom: true,
    };
  } catch {
    return null;
  }
}

/**
 * Parses volumetric cartridge CSV (.vol) using quote-aware CSV parsing.
 * Rejects header lines or malformed numeric fields instead of substituting bogus defaults.
 */
export function parseLegacyVolRecord(content: string): CartridgeSpec | null {
  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const clean = rawLine.trim();
    if (!clean || clean.startsWith('#') || clean.startsWith(';')) continue;

    const fields = parseCsvLine(clean);
    if (fields.length < 8) continue;

    const name = fields[0];
    const overflowH2O = parsePositiveNumber(fields[1]);
    const caseLength = parsePositiveNumber(fields[2]);
    const bulletDia = parsePositiveNumber(fields[3]);
    const boreArea = parsePositiveNumber(fields[4]);
    const grooveDia = parsePositiveNumber(fields[5]);
    const maxPressureBar = parsePositiveNumber(fields[6]);
    const standardStr = fields[7];

    if (
      !name ||
      overflowH2O === null ||
      caseLength === null ||
      bulletDia === null ||
      boreArea === null ||
      grooveDia === null ||
      maxPressureBar === null
    ) {
      continue;
    }

    const coal = parsePositiveNumber(fields[8]) ?? Number((caseLength + 0.7).toFixed(3));
    const standard: CartridgeSpec['standard'] = standardStr.includes('CIP')
      ? 'CIP'
      : standardStr.includes('SAAMI')
        ? 'SAAMI'
        : 'Wildcat';

    return {
      id: `vol_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name,
      standard,
      category: 'Imported Cartridge',
      overflow_capacity_gr_h2o: overflowH2O,
      case_length_in: caseLength,
      bullet_diameter_in: bulletDia,
      bore_diameter_in: Number(Math.max(0.05, bulletDia - 0.008).toFixed(4)),
      groove_diameter_in: grooveDia,
      bore_area_sq_in: Number(boreArea.toFixed(4)),
      max_pressure_bar: maxPressureBar,
      max_pressure_psi: Math.round(maxPressureBar * 14.503773773),
      coal_in: coal,
      default_barrel_length_in: 24.0,
      default_primer_pocket: 'large_rifle',
      supported_primer_pockets: ['large_rifle', 'small_rifle'],
      default_primer_id: 'fed_210m',
      is_custom: true,
    };
  }
  return null;
}

export function parseLegacyProRecord(content: string): PropellantSpec[] {
  const results: PropellantSpec[] = [];
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;

    const fields = parseCsvLine(line);
    if (fields.length < 7) continue;

    const name = fields[0];
    const rawHeat = parsePositiveNumber(fields[1]);
    const ratioSpecificHeats = parsePositiveNumber(fields[2]);
    const burnRateBa = parsePositiveNumber(fields[3]);
    const forceConstant = parsePositiveNumber(fields[4]);
    const coVolume = parsePositiveNumber(fields[5]);
    const solidDensity = parsePositiveNumber(fields[6]);
    const bulkDensity = parsePositiveNumber(fields[7]) ?? 0.92;

    if (
      !name ||
      rawHeat === null ||
      ratioSpecificHeats === null ||
      ratioSpecificHeats <= 1.05 ||
      burnRateBa === null ||
      forceConstant === null ||
      coVolume === null ||
      solidDensity === null
    ) {
      continue;
    }

    const heatJG = rawHeat > 2000 ? rawHeat : Math.round(rawHeat * 4.184);

    let manufacturer = 'Imported Custom';
    if (name.includes('Hodgdon') || name.startsWith('H') || name.startsWith('CFE') || name.startsWith('Varget')) manufacturer = 'Hodgdon';
    else if (name.includes('Alliant') || name.startsWith('Reloder') || name.startsWith('RL')) manufacturer = 'Alliant';
    else if (name.includes('Vihtavuori') || name.startsWith('N1') || name.startsWith('N5')) manufacturer = 'Vihtavuori';
    else if (name.includes('IMR')) manufacturer = 'IMR';
    else if (name.includes('Winchester') || name.startsWith('W')) manufacturer = 'Winchester';
    else if (name.includes('Norma')) manufacturer = 'Norma';
    else if (name.includes('Ramshot')) manufacturer = 'Ramshot';
    else if (name.includes('Accurate') || name.startsWith('AA')) manufacturer = 'Accurate';
    else if (name.includes('Reload Swiss') || name.startsWith('RS')) manufacturer = 'Reload Swiss';

    const vmd = Number((1 / (bulkDensity * 15.4323584)).toFixed(4));

    results.push({
      id: `pro_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name,
      manufacturer,
      burn_rate_ba: burnRateBa,
      heat_of_explosion_j_g: heatJG,
      force_constant_j_g: forceConstant,
      ratio_specific_heats: ratioSpecificHeats,
      co_volume_cm3_g: coVolume,
      solid_density_g_cm3: solidDensity,
      bulk_density_g_cm3: bulkDensity,
      grain_geometry: 'tubular',
      progressivity_z0: 1.0,
      progressivity_z1: 0.8,
      pressure_exponent_alpha: 1.0,
      vmd_cc_gr: vmd,
      chemical_base: heatJG > 3900 ? 'double_base' : 'single_base',
      is_custom: true,
    });
  }

  return results;
}

export function parseLegacyBulRecord(content: string): ProjectileSpec[] {
  const results: ProjectileSpec[] = [];
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;

    const fields = parseCsvLine(line);
    if (fields.length < 4) continue;

    const name = fields[0];
    const weightGrains = parsePositiveNumber(fields[1]);
    const caliberIn = parsePositiveNumber(fields[2]);
    const lengthIn = parsePositiveNumber(fields[3]);
    const g1Bc = parsePositiveNumber(fields[4]) ?? 0.4;

    if (!name || weightGrains === null || caliberIn === null || lengthIn === null) continue;

    let manufacturer = 'Imported Bullet';
    if (name.includes('Hornady')) manufacturer = 'Hornady';
    else if (name.includes('Sierra')) manufacturer = 'Sierra';
    else if (name.includes('Berger')) manufacturer = 'Berger';
    else if (name.includes('Lapua')) manufacturer = 'Lapua';
    else if (name.includes('Nosler')) manufacturer = 'Nosler';
    else if (name.includes('Barnes')) manufacturer = 'Barnes';
    else if (name.includes('Speer')) manufacturer = 'Speer';

    const lower = name.toLowerCase();
    const isMono = lower.includes('copper') || lower.includes('tsx') || lower.includes('solid');

    results.push({
      id: `bul_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name,
      manufacturer,
      caliber_in: caliberIn,
      weight_grains: weightGrains,
      length_in: lengthIn,
      base_type: lower.includes('bt') || lower.includes('bthp') ? 'boat_tail' : 'flat_base',
      boat_tail_length_in: Number((lengthIn * 0.15).toFixed(3)),
      shank_length_in: Number((lengthIn * 0.45).toFixed(3)),
      default_seating_depth_in: Number((lengthIn * 0.28).toFixed(3)),
      shot_start_pressure_bar: isMono ? 380 : 250,
      bc_g1: g1Bc,
      bc_g7: Number((g1Bc * 0.505).toFixed(3)),
      is_custom: true,
    });
  }

  return results;
}

export interface ExportRecipeInput {
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  chargeGrains: number;
  barrelLengthInches: number;
  seatingDepthInches: number;
  shotStartPressureBar: number;
  barrelTwistInches?: number;
  powderTemperatureF?: number;
  isTouchingLands?: boolean;
  baOffsetPct?: number;
  primer?: PrimerSpec;
  primerPocket?: PrimerPocketSize;
  cbtoInches?: number | null;
  jumpToLandsInches?: number | null;
  metadata?: {
    recipe_title?: string;
    author?: string;
    lot_number?: string;
    batch_size?: number;
    target_firearm?: string | null;
    notes?: string;
  };
  performance?: {
    muzzle_velocity_fps?: number;
    muzzle_velocity_ms?: number;
    muzzle_energy_ft_lbs?: number;
    max_pressure_bar?: number;
    max_pressure_psi?: number;
    barrel_time_ms?: number;
    propellant_burnt_pct?: number;
    loading_density_pct?: number;
    pressure_status?: string;
  };
}

/**
 * Canonical `.loadbench` / `.ldb` serializer preserving complete thermodynamic and
 * geometric component specifications for lossless round-trip reloads.
 */
export function exportLoadRecipeJSON(load: ExportRecipeInput): string {
  const now = new Date().toISOString();
  const coal = Number((load.cartridge.case_length_in + load.projectile.length_in - load.seatingDepthInches).toFixed(3));
  const chargeGrams = Number((load.chargeGrains * 0.06479891).toFixed(4));
  const author =
    load.metadata?.author ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('loadbench_author_name') || '' : '') ||
    'LoadBench User';

  return JSON.stringify(
    {
      $schema: RECIPE_SCHEMA_URL,
      format: 'loadbench_recipe',
      version: '1.2.1',
      timestamp: now,
      metadata: {
        recipe_title: load.metadata?.recipe_title || `${load.cartridge.name} - ${load.projectile.weight_grains}gr ${load.projectile.name}`,
        author,
        created_at: now,
        updated_at: now,
        lot_number: load.metadata?.lot_number || 'LOT-001',
        batch_size: load.metadata?.batch_size || 50,
        target_firearm: load.metadata?.target_firearm || null,
        notes: load.metadata?.notes || '',
      },
      cartridge: {
        ...load.cartridge,
        bullet_diameter_in: load.cartridge.bullet_diameter_in || load.projectile.caliber_in,
      },
      projectile: {
        ...load.projectile,
        caliber_in: load.projectile.caliber_in || load.cartridge.bullet_diameter_in,
      },
      propellant: { ...load.propellant },
      primer: load.primer
        ? { ...load.primer, pocket_size: load.primerPocket || load.primer.pocket_size }
        : undefined,
      charge: {
        charge_grains: load.chargeGrains,
        charge_grams: chargeGrams,
        filling_ratio_pct: load.performance?.loading_density_pct,
        temperature_f: load.powderTemperatureF ?? 70,
        ba_offset_pct: load.baOffsetPct ?? 0,
      },
      dimensions: {
        barrel_length_in: load.barrelLengthInches,
        barrel_twist_in: load.barrelTwistInches ?? 8.0,
        seating_depth_in: load.seatingDepthInches,
        coal_in: coal,
        cbto_in: load.cbtoInches ?? null,
        jump_to_lands_in: load.jumpToLandsInches ?? null,
        shot_start_pressure_bar: load.shotStartPressureBar,
        is_touching_lands: load.isTouchingLands ?? false,
      },
      performance: load.performance || {},
    },
    null,
    2
  );
}

export interface ParsedLoadBenchRecipe {
  metadata?: {
    recipe_title?: string;
    author?: string;
    created_at?: string;
    updated_at?: string;
    lot_number?: string;
    batch_size?: number;
    target_firearm?: string | null;
    notes?: string;
  };
  cartridge?: Partial<CartridgeSpec>;
  projectile?: Partial<ProjectileSpec>;
  propellant?: Partial<PropellantSpec>;
  primer?: Partial<PrimerSpec>;
  primerPocket?: PrimerPocketSize;
  chargeGrains?: number;
  barrelLengthInches?: number;
  barrelTwistInches?: number;
  seatingDepthInches?: number;
  powderTemperatureF?: number;
  isTouchingLands?: boolean;
  baOffsetPct?: number;
}

export interface CatalogsForHydration {
  cartridges: CartridgeSpec[];
  projectiles: ProjectileSpec[];
  propellants: PropellantSpec[];
  primers: PrimerSpec[];
}

export interface HydratedLoadBenchRecipe {
  cartridge?: CartridgeSpec;
  projectile?: ProjectileSpec;
  propellant?: PropellantSpec;
  primer?: PrimerSpec;
  primerPocket?: PrimerPocketSize;
  chargeGrains?: number;
  barrelLengthInches?: number;
  barrelTwistInches?: number;
  seatingDepthInches?: number;
  powderTemperatureF?: number;
  isTouchingLands?: boolean;
  baOffsetPct?: number;
}

export function parseLoadBenchRecipeJSON(content: string): ParsedLoadBenchRecipe | null {
  try {
    const data = JSON.parse(content);
    if (!data || typeof data !== 'object') return null;

    if (data.format === 'loadbench_recipe' || (data.cartridge && data.projectile && data.propellant)) {
      const meta = data.metadata || {};
      const charge = data.charge || {};
      const dims = data.dimensions || {};

      const chargeGrains =
        typeof charge.charge_grains === 'number'
          ? charge.charge_grains
          : typeof data.chargeGrains === 'number'
            ? data.chargeGrains
            : undefined;
      const barrelLengthInches =
        typeof dims.barrel_length_in === 'number'
          ? dims.barrel_length_in
          : typeof data.barrelLengthInches === 'number'
            ? data.barrelLengthInches
            : undefined;
      const barrelTwistInches =
        typeof dims.barrel_twist_in === 'number'
          ? dims.barrel_twist_in
          : typeof data.barrelTwistInches === 'number'
            ? data.barrelTwistInches
            : undefined;
      const seatingDepthInches =
        typeof dims.seating_depth_in === 'number'
          ? dims.seating_depth_in
          : typeof data.seatingDepthInches === 'number'
            ? data.seatingDepthInches
            : undefined;
      const powderTemperatureF =
        typeof charge.temperature_f === 'number'
          ? charge.temperature_f
          : typeof data.powderTemperatureF === 'number'
            ? data.powderTemperatureF
            : undefined;
      const isTouchingLands =
        typeof dims.is_touching_lands === 'boolean'
          ? dims.is_touching_lands
          : typeof data.isTouchingLands === 'boolean'
            ? data.isTouchingLands
            : undefined;
      const baOffsetPct =
        typeof charge.ba_offset_pct === 'number'
          ? charge.ba_offset_pct
          : typeof data.baOffsetPct === 'number'
            ? data.baOffsetPct
            : undefined;

      const rawPocket = data.primer?.pocket_size || data.primerPocket;
      const validPockets: PrimerPocketSize[] = ['small_rifle', 'large_rifle', 'small_pistol', 'large_pistol', 'bmg_50'];
      const primerPocket = validPockets.includes(rawPocket) ? (rawPocket as PrimerPocketSize) : undefined;

      return {
        metadata: {
          recipe_title: meta.recipe_title || (data.cartridge?.name ? `${data.cartridge.name} Load Recipe` : 'Imported Recipe'),
          author: meta.author || 'LoadBench User',
          created_at: meta.created_at,
          updated_at: meta.updated_at,
          lot_number: meta.lot_number || 'LOT-DEFAULT',
          batch_size: meta.batch_size || 50,
          target_firearm: meta.target_firearm || null,
          notes: meta.notes || '',
        },
        cartridge: data.cartridge && typeof data.cartridge === 'object' ? data.cartridge : undefined,
        projectile: data.projectile && typeof data.projectile === 'object' ? data.projectile : undefined,
        propellant: data.propellant && typeof data.propellant === 'object' ? data.propellant : undefined,
        primer: data.primer && typeof data.primer === 'object' ? data.primer : undefined,
        primerPocket,
        chargeGrains,
        barrelLengthInches,
        barrelTwistInches,
        seatingDepthInches,
        powderTemperatureF,
        isTouchingLands,
        baOffsetPct,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Hydrates a parsed (potentially older compact v1.0) recipe against built-in catalogs
 * so missing thermodynamic or geometric fields never produce NaN simulations.
 */
export function hydrateLoadBenchRecipe(
  parsed: ParsedLoadBenchRecipe,
  catalogs: CatalogsForHydration
): HydratedLoadBenchRecipe {
  let cartridge: CartridgeSpec | undefined;
  if (parsed.cartridge) {
    const baseC =
      catalogs.cartridges.find((c) => c.id === parsed.cartridge?.id) ||
      catalogs.cartridges.find((c) => c.name.toLowerCase() === parsed.cartridge?.name?.toLowerCase());
    const bulletDia = parsed.cartridge.bullet_diameter_in ?? baseC?.bullet_diameter_in ?? 0.308;
    const caseLen = parsed.cartridge.case_length_in ?? baseC?.case_length_in ?? 2.0;
    const maxBar = parsed.cartridge.max_pressure_bar ?? baseC?.max_pressure_bar ?? 4150;
    const boreArea =
      parsed.cartridge.bore_area_sq_in ??
      baseC?.bore_area_sq_in ??
      Number((Math.PI * Math.pow(bulletDia / 2, 2) * 0.988).toFixed(4));

    if (parsed.cartridge.name || baseC) {
      cartridge = {
        id: parsed.cartridge.id || baseC?.id || `imported_${Date.now()}`,
        name: parsed.cartridge.name || baseC?.name || 'Imported Cartridge',
        standard: parsed.cartridge.standard || baseC?.standard || 'Wildcat',
        category: parsed.cartridge.category || baseC?.category || 'Imported',
        max_pressure_bar: maxBar,
        max_pressure_psi: parsed.cartridge.max_pressure_psi ?? baseC?.max_pressure_psi ?? Math.round(maxBar * 14.503773773),
        case_length_in: caseLen,
        coal_in: parsed.cartridge.coal_in ?? baseC?.coal_in ?? Number((caseLen + 0.75).toFixed(3)),
        bullet_diameter_in: bulletDia,
        bore_diameter_in: parsed.cartridge.bore_diameter_in ?? baseC?.bore_diameter_in ?? Number(Math.max(0.05, bulletDia - 0.008).toFixed(4)),
        groove_diameter_in: parsed.cartridge.groove_diameter_in ?? baseC?.groove_diameter_in ?? bulletDia,
        bore_area_sq_in: boreArea,
        overflow_capacity_gr_h2o: parsed.cartridge.overflow_capacity_gr_h2o ?? baseC?.overflow_capacity_gr_h2o ?? 50,
        default_barrel_length_in: parsed.cartridge.default_barrel_length_in ?? baseC?.default_barrel_length_in ?? 24,
        rim_diameter_in: parsed.cartridge.rim_diameter_in ?? baseC?.rim_diameter_in,
        base_diameter_in: parsed.cartridge.base_diameter_in ?? baseC?.base_diameter_in,
        default_primer_pocket: parsed.cartridge.default_primer_pocket ?? baseC?.default_primer_pocket,
        supported_primer_pockets: parsed.cartridge.supported_primer_pockets ?? baseC?.supported_primer_pockets,
        default_primer_id: parsed.cartridge.default_primer_id ?? baseC?.default_primer_id,
        is_custom: baseC ? parsed.cartridge.is_custom : true,
      };
    }
  }

  let projectile: ProjectileSpec | undefined;
  if (parsed.projectile) {
    const baseB =
      catalogs.projectiles.find((p) => p.id === parsed.projectile?.id) ||
      catalogs.projectiles.find((p) => p.name.toLowerCase() === parsed.projectile?.name?.toLowerCase());
    const lengthIn = parsed.projectile.length_in ?? baseB?.length_in ?? 1.2;
    if (parsed.projectile.name || baseB) {
      projectile = {
        id: parsed.projectile.id || baseB?.id || `imported_proj_${Date.now()}`,
        name: parsed.projectile.name || baseB?.name || 'Imported Projectile',
        manufacturer: parsed.projectile.manufacturer || baseB?.manufacturer || 'Custom',
        caliber_in: parsed.projectile.caliber_in ?? baseB?.caliber_in ?? cartridge?.bullet_diameter_in ?? 0.308,
        weight_grains: parsed.projectile.weight_grains ?? baseB?.weight_grains ?? 140,
        length_in: lengthIn,
        base_type: parsed.projectile.base_type || baseB?.base_type || 'boat_tail',
        boat_tail_length_in: parsed.projectile.boat_tail_length_in ?? baseB?.boat_tail_length_in,
        shank_length_in: parsed.projectile.shank_length_in ?? baseB?.shank_length_in,
        default_seating_depth_in:
          parsed.projectile.default_seating_depth_in ??
          baseB?.default_seating_depth_in ??
          Number((lengthIn * 0.28).toFixed(3)),
        shot_start_pressure_bar: parsed.projectile.shot_start_pressure_bar ?? baseB?.shot_start_pressure_bar ?? 250,
        bc_g1: parsed.projectile.bc_g1 ?? baseB?.bc_g1,
        bc_g7: parsed.projectile.bc_g7 ?? baseB?.bc_g7,
        category: parsed.projectile.category ?? baseB?.category,
        caliber_designation: parsed.projectile.caliber_designation ?? baseB?.caliber_designation,
        notes: parsed.projectile.notes ?? baseB?.notes,
        is_custom: baseB ? parsed.projectile.is_custom : true,
      };
    }
  }

  let propellant: PropellantSpec | undefined;
  if (parsed.propellant) {
    const baseP =
      catalogs.propellants.find((p) => p.id === parsed.propellant?.id) ||
      catalogs.propellants.find((p) => p.name.toLowerCase() === parsed.propellant?.name?.toLowerCase());
    if (parsed.propellant.name || baseP) {
      propellant = {
        id: parsed.propellant.id || baseP?.id || `imported_prop_${Date.now()}`,
        name: parsed.propellant.name || baseP?.name || 'Imported Propellant',
        manufacturer: parsed.propellant.manufacturer || baseP?.manufacturer || 'Custom',
        burn_rate_ba: parsed.propellant.burn_rate_ba ?? baseP?.burn_rate_ba ?? 0.5,
        heat_of_explosion_j_g: parsed.propellant.heat_of_explosion_j_g ?? baseP?.heat_of_explosion_j_g ?? 3750,
        force_constant_j_g: parsed.propellant.force_constant_j_g ?? baseP?.force_constant_j_g ?? 1020,
        ratio_specific_heats: parsed.propellant.ratio_specific_heats ?? baseP?.ratio_specific_heats ?? 1.235,
        co_volume_cm3_g: parsed.propellant.co_volume_cm3_g ?? baseP?.co_volume_cm3_g ?? 0.95,
        solid_density_g_cm3: parsed.propellant.solid_density_g_cm3 ?? baseP?.solid_density_g_cm3 ?? 1.6,
        bulk_density_g_cm3: parsed.propellant.bulk_density_g_cm3 ?? baseP?.bulk_density_g_cm3 ?? 0.92,
        grain_geometry: parsed.propellant.grain_geometry || baseP?.grain_geometry || 'tubular',
        progressivity_z0: parsed.propellant.progressivity_z0 ?? baseP?.progressivity_z0 ?? 1.0,
        progressivity_z1: parsed.propellant.progressivity_z1 ?? baseP?.progressivity_z1 ?? 0.8,
        pressure_exponent_alpha: parsed.propellant.pressure_exponent_alpha ?? baseP?.pressure_exponent_alpha ?? 1.0,
        burn_chart_ranking: parsed.propellant.burn_chart_ranking ?? baseP?.burn_chart_ranking,
        vmd_cc_gr: parsed.propellant.vmd_cc_gr ?? baseP?.vmd_cc_gr,
        chemical_base: parsed.propellant.chemical_base ?? baseP?.chemical_base ?? 'single_base',
        ng_content_pct: parsed.propellant.ng_content_pct ?? baseP?.ng_content_pct,
        reference_loads: parsed.propellant.reference_loads ?? baseP?.reference_loads,
        is_custom: baseP ? parsed.propellant.is_custom : true,
      };
    }
  }

  let primer: PrimerSpec | undefined;
  if (parsed.primer) {
    const basePr =
      catalogs.primers.find((pr) => pr.id === parsed.primer?.id) ||
      catalogs.primers.find((pr) => pr.name.toLowerCase() === parsed.primer?.name?.toLowerCase()) ||
      catalogs.primers.find((pr) => pr.pocket_size === (parsed.primerPocket || parsed.primer?.pocket_size));
    if (basePr) {
      primer = {
        ...basePr,
        ...parsed.primer,
        brisance_rating: parsed.primer.brisance_rating ?? basePr.brisance_rating,
        initial_pressure_bar: parsed.primer.initial_pressure_bar ?? basePr.initial_pressure_bar,
        cup_thickness_in: parsed.primer.cup_thickness_in ?? basePr.cup_thickness_in,
        gas_volume_cm3: parsed.primer.gas_volume_cm3 ?? basePr.gas_volume_cm3,
        flash_temp_k: parsed.primer.flash_temp_k ?? basePr.flash_temp_k,
      };
    }
  }

  return {
    cartridge,
    projectile,
    propellant,
    primer,
    primerPocket: parsed.primerPocket || primer?.pocket_size,
    chargeGrains: parsed.chargeGrains,
    barrelLengthInches: parsed.barrelLengthInches,
    barrelTwistInches: parsed.barrelTwistInches,
    seatingDepthInches: parsed.seatingDepthInches,
    powderTemperatureF: parsed.powderTemperatureF,
    isTouchingLands: parsed.isTouchingLands,
    baOffsetPct: parsed.baOffsetPct,
  };
}
