import { describe, it, expect } from 'vitest';
import cartridgesRaw from '../../data/cartridges.json';
import projectilesRaw from '../../data/projectiles.json';
import propellantsRaw from '../../data/propellants.json';
import primersRaw from '../../data/primers.json';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec } from '../../types/primer';
import { normalizeSettings } from '../../types/settings';
import { simulateInteriorBallistics } from '../ballisticsEngine';
import {
  escapeHtml,
  parseCsvLine,
  exportLoadRecipeJSON,
  parseLoadBenchRecipeJSON,
  hydrateLoadBenchRecipe,
  parseLegacyVolRecord,
  parseLegacyProRecord,
  parseLegacyBulRecord,
} from '../fileParsers';
import { formatBrandName, formatPressure, formatTemperature } from '../formatters';

const cartridges = cartridgesRaw as CartridgeSpec[];
const projectiles = projectilesRaw as ProjectileSpec[];
const propellants = propellantsRaw as PropellantSpec[];
const primers = primersRaw as PrimerSpec[];

const c65 = cartridges.find((c) => c.id === '65_creedmoor')!;
const b65 = projectiles.find((p) => p.id === 'hornady_65_eldm_140')!;
const p65 = propellants.find((p) => p.id === 'hodgdon_h4350')!;
const pr65 = primers.find((p) => p.id === c65.default_primer_id) || primers[0];

describe('fileParsers and recipe round-trips', () => {
  it('round-trips canonical .loadbench recipes losslessly with identical solver output', () => {
    const before = simulateInteriorBallistics({
      cartridge: c65,
      projectile: b65,
      propellant: p65,
      chargeGrains: 41.5,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
      primer: pr65,
    });

    const json = exportLoadRecipeJSON({
      cartridge: c65,
      projectile: b65,
      propellant: p65,
      primer: pr65,
      primerPocket: pr65.pocket_size,
      chargeGrains: 41.5,
      barrelLengthInches: 24,
      seatingDepthInches: b65.default_seating_depth_in,
      shotStartPressureBar: b65.shot_start_pressure_bar,
    });

    const parsed = parseLoadBenchRecipeJSON(json);
    expect(parsed).not.toBeNull();
    const hydrated = hydrateLoadBenchRecipe(parsed!, { cartridges, projectiles, propellants, primers });

    const after = simulateInteriorBallistics({
      cartridge: hydrated.cartridge!,
      projectile: hydrated.projectile!,
      propellant: hydrated.propellant!,
      chargeGrains: hydrated.chargeGrains!,
      barrelLengthInches: hydrated.barrelLengthInches!,
      seatingDepthInches: hydrated.seatingDepthInches!,
      shotStartPressureBar: hydrated.projectile!.shot_start_pressure_bar,
      primer: hydrated.primer,
    });

    expect(after.max_pressure_bar).toBe(before.max_pressure_bar);
    expect(after.muzzle_velocity_fps).toBe(before.muzzle_velocity_fps);
    expect(after.barrel_time_ms).toBe(before.barrel_time_ms);
  });

  it('hydrates older compact .loadbench files that omitted solver fields without producing NaN', () => {
    const legacyStripped = JSON.stringify({
      format: 'loadbench_recipe',
      cartridge: { id: c65.id, name: c65.name, overflow_capacity_gr_h2o: c65.overflow_capacity_gr_h2o },
      projectile: { id: b65.id, name: b65.name, weight_grains: b65.weight_grains },
      propellant: { id: p65.id, name: p65.name, burn_rate_ba: p65.burn_rate_ba },
      primer: { id: pr65.id, name: pr65.name, pocket_size: pr65.pocket_size },
      charge: { charge_grains: 41.5 },
      dimensions: { barrel_length_in: 24, seating_depth_in: 0.35 },
    });

    const parsed = parseLoadBenchRecipeJSON(legacyStripped)!;
    const hydrated = hydrateLoadBenchRecipe(parsed, { cartridges, projectiles, propellants, primers });
    const sim = simulateInteriorBallistics({
      cartridge: hydrated.cartridge!,
      projectile: hydrated.projectile!,
      propellant: hydrated.propellant!,
      chargeGrains: hydrated.chargeGrains!,
      barrelLengthInches: hydrated.barrelLengthInches!,
      seatingDepthInches: hydrated.seatingDepthInches!,
      shotStartPressureBar: hydrated.projectile!.shot_start_pressure_bar,
      primer: hydrated.primer,
    });

    expect(sim.max_pressure_bar).toBeGreaterThan(2000);
    expect(sim.muzzle_velocity_fps).toBeGreaterThan(2000);
    expect(Number.isFinite(sim.propellant_burnt_pct)).toBe(true);
  });

  it('parses quote-aware .vol records and rejects headers or corrupt numeric rows', () => {
    expect(parseCsvLine('"6.5, Creedmoor",52.5,1.920,"SAAMI"')).toEqual([
      '6.5, Creedmoor',
      '52.5',
      '1.920',
      'SAAMI',
    ]);

    const volSample = '"6.5 Creedmoor",52.7,1.920,0.264,0.0543,0.264,4275,"SAAMI",2.800';
    const parsed = parseLegacyVolRecord(volSample);
    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe('6.5 Creedmoor');
    expect(parsed?.bore_area_sq_in).toBeCloseTo(0.0543, 4);

    // Header rows and invalid numeric rows must return null instead of bogus .308 defaults
    expect(parseLegacyVolRecord('Name,Capacity,CaseLen,Dia,Area,Groove,MAP,Std,COAL')).toBeNull();
    expect(parseLegacyVolRecord('"Bad",notnum,1.9,0.264,0.05,0.264,4000,"SAAMI"')).toBeNull();
  });

  it('converts cal/g to J/g before classifying double-base .pro powders and parses .bul records', () => {
    const proLine = '"Alliant Reloder 17",980,1.23,0.48,1080,0.95,1.60,0.94';
    const pro = parseLegacyProRecord(proLine);
    expect(pro).toHaveLength(1);
    expect(pro[0].heat_of_explosion_j_g).toBeGreaterThan(4000);
    expect(pro[0].chemical_base).toBe('double_base');

    const bulLine = '"Hornady 140gr ELD-M",140,0.264,1.380,0.646';
    const bul = parseLegacyBulRecord(bulLine);
    expect(bul).toHaveLength(1);
    expect(bul[0].manufacturer).toBe('Hornady');
    expect(bul[0].weight_grains).toBe(140);
  });

  it('escapes HTML safely and formats MPa/bar/psi, temperatures, and legacy settings', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(formatPressure(4000, false, 'mpa')).toBe('400.0 MPa');
    expect(formatPressure(4000, false, 'bar')).toBe('4,000 bar');
    expect(formatTemperature(68, 'c')).toBe('20°C');
    expect(formatTemperature(68, 'f')).toBe('68°F');
    expect(formatBrandName('Federal', 'Federal 210M Gold Medal Match')).toBe('Federal 210M Gold Medal Match');
    expect(formatBrandName('Hodgdon', 'Varget')).toBe('Hodgdon Varget');

    const migrated = normalizeSettings({ unitSystem: 'metric', odeStepSizeInches: 0.01 });
    expect(migrated.isMetric).toBe(true);
    expect(migrated.odeTimeStepUs).toBe(1.0);
  });
});
