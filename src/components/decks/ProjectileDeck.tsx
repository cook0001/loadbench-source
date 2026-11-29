import React, { useState, useMemo, useEffect } from 'react';
import { Crosshair, Compass, ShieldCheck, AlertTriangle } from 'lucide-react';
import { ProjectileSpec } from '../../types/projectile';
import { StabilityResult } from '../../utils/stabilityEngine';
import {
  grainsToGrams,
  gramsToGrains,
  inchesToMm,
  mmToInches,
  formatLength,
} from '../../utils/formatters';

interface ProjectileDeckProps {
  projectiles: ProjectileSpec[];
  projectile: ProjectileSpec;
  onChangeProjectile: (updated: ProjectileSpec) => void;
  seatingDepth: number;
  onChangeSeatingDepth: (val: number) => void;
  barrelTwistInches: number;
  onChangeBarrelTwist: (twist: number) => void;
  isTouchingLands: boolean;
  onChangeTouchingLands: (touching: boolean) => void;
  cartridgeBulletDiaIn: number;
  usableChamberVolCm3: number;
  stability: StabilityResult;
  isMetric: boolean;
}

export const ProjectileDeck: React.FC<ProjectileDeckProps> = ({
  projectiles,
  projectile,
  onChangeProjectile,
  seatingDepth,
  onChangeSeatingDepth,
  barrelTwistInches,
  onChangeBarrelTwist,
  isTouchingLands,
  onChangeTouchingLands,
  cartridgeBulletDiaIn,
  usableChamberVolCm3,
  stability,
  isMetric,
}) => {
  const [showAllCalibers, setShowAllCalibers] = useState<boolean>(false);
  const [brandFilter, setBrandFilter] = useState<string>('all');

  // Reset brand filter when cartridge caliber changes so dropdown never goes blank
  useEffect(() => {
    setBrandFilter('all');
  }, [cartridgeBulletDiaIn]);

  const caliberProjectiles = useMemo(() => {
    if (showAllCalibers) return projectiles;
    const tight = projectiles.filter((p) => Math.abs(p.caliber_in - cartridgeBulletDiaIn) <= 0.002);
    if (tight.length > 0) return tight;
    return projectiles.filter((p) => Math.abs(p.caliber_in - cartridgeBulletDiaIn) <= 0.006);
  }, [projectiles, cartridgeBulletDiaIn, showAllCalibers]);

  const manufacturers = useMemo(() => {
    const set = new Set<string>();
    caliberProjectiles.forEach((p) => set.add(p.manufacturer));
    return Array.from(set).sort();
  }, [caliberProjectiles]);

  const filteredProjectiles = useMemo(() => {
    if (brandFilter === 'all') return caliberProjectiles;
    return caliberProjectiles.filter((p) => p.manufacturer === brandFilter);
  }, [caliberProjectiles, brandFilter]);

  const groupedProjectiles = useMemo(() => {
    const map: Record<string, ProjectileSpec[]> = {};
    filteredProjectiles.forEach((p) => {
      if (!map[p.manufacturer]) map[p.manufacturer] = [];
      map[p.manufacturer].push(p);
    });
    return map;
  }, [filteredProjectiles]);

  const displayWeight = isMetric
    ? Number(grainsToGrams(projectile.weight_grains).toFixed(2))
    : projectile.weight_grains;
  const displayBulletLen = isMetric
    ? Number(inchesToMm(projectile.length_in).toFixed(2))
    : projectile.length_in;
  const displaySeating = isMetric
    ? Number(inchesToMm(seatingDepth).toFixed(2))
    : seatingDepth;
  const displayTwist = isMetric
    ? Number(inchesToMm(barrelTwistInches).toFixed(0))
    : barrelTwistInches;

  return (
    <section className="deck-card">
      <div className="deck-header">
        <div className="deck-title">
          <Crosshair size={14} className="shrink-0" />
          <span>2. Projectile &amp; Seating</span>
        </div>
        <div className="flex-row-gap-8">
          <button
            type="button"
            onClick={() => setShowAllCalibers(!showAllCalibers)}
            className={`inline-link-btn ${showAllCalibers ? 'active' : ''}`}
          >
            {showAllCalibers ? 'Match Caliber' : `All (${projectiles.length})`}
          </button>
          <span className="deck-meta">
            Net Vol: <strong className="text-primary">{usableChamberVolCm3.toFixed(2)} cm³</strong>
          </span>
        </div>
      </div>

      <div className="input-field">
        <label className="input-label">Manufacturer Filter</label>
        <select
          className="input-control select-sm"
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
        >
          <option value="all">All Brands ({caliberProjectiles.length} in cal)</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m} ({caliberProjectiles.filter((p) => p.manufacturer === m).length})
            </option>
          ))}
        </select>
      </div>

      <div className="input-field">
        <div className="label-row">
          <label className="input-label">
            Projectile ({filteredProjectiles.length} in {formatLength(cartridgeBulletDiaIn, 3, isMetric)})
          </label>
          {projectile.bc_g1 && (
            <span className="mono-accent">
              G1: {projectile.bc_g1} {projectile.bc_g7 ? `| G7: ${projectile.bc_g7}` : ''}
            </span>
          )}
        </div>
        <select
          className="input-control"
          value={projectile.id}
          onChange={(e) => {
            const found = projectiles.find((p) => p.id === e.target.value);
            if (found) {
              onChangeProjectile(found);
              onChangeSeatingDepth(found.default_seating_depth_in);
            }
          }}
        >
          {Object.entries(groupedProjectiles).map(([mfg, items]) => (
            <optgroup key={mfg} label={`${mfg} (${items.length})`}>
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.weight_grains} gr, L: {p.length_in}&quot;)
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="deck-grid">
        <div className="input-field">
          <label className="input-label">Weight ({isMetric ? 'g' : 'gr'})</label>
          <input
            type="number"
            step={isMetric ? '0.05' : '0.5'}
            min="0.5"
            className="input-control"
            value={displayWeight}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeProjectile({
                ...projectile,
                weight_grains: isMetric ? Number(gramsToGrains(val).toFixed(2)) : val,
              });
            }}
          />
        </div>

        <div className="input-field">
          <label className="input-label">Bullet Length ({isMetric ? 'mm' : 'in'})</label>
          <input
            type="number"
            step={isMetric ? '0.05' : '0.001'}
            min="0.1"
            className="input-control"
            value={displayBulletLen}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeProjectile({
                ...projectile,
                length_in: isMetric ? mmToInches(val) : val,
              });
            }}
          />
        </div>

        <div className="input-field">
          <label className="input-label">Seating Depth ({isMetric ? 'mm' : 'in'})</label>
          <input
            type="number"
            step={isMetric ? '0.1' : '0.005'}
            min="0"
            className="input-control"
            value={displaySeating}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val < 0) return;
              onChangeSeatingDepth(isMetric ? Number(mmToInches(val).toFixed(4)) : val);
            }}
          />
        </div>

        <div className="input-field">
          <div className="label-row">
            <label className="input-label">Rifling Twist ({isMetric ? 'mm' : 'in'})</label>
            <span className="mono-accent">1:{displayTwist}{isMetric ? 'mm' : '"'}</span>
          </div>
          <input
            type="number"
            step={isMetric ? '5' : '0.25'}
            min={isMetric ? '50' : '2'}
            className="input-control"
            value={displayTwist}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!Number.isFinite(val) || val <= 0) return;
              onChangeBarrelTwist(isMetric ? mmToInches(val) : val);
            }}
          />
        </div>
      </div>

      <div className={`deck-subpanel ${isTouchingLands ? 'subpanel-caution' : ''}`}>
        <div className="label-row">
          <span className={`subpanel-title ${isTouchingLands ? 'status-caution-text' : ''}`}>
            Rifling Leade Engagement
          </span>
          <span className={`mono-muted ${isTouchingLands ? 'status-caution-text' : ''}`}>
            {isTouchingLands ? 'P0 Engraving: +150 bar' : 'Standard Freebore Jump'}
          </span>
        </div>
        <div className="segmented-group">
          <button
            type="button"
            onClick={() => onChangeTouchingLands(false)}
            className={`segment-btn ${!isTouchingLands ? 'active' : ''}`}
          >
            Freebore Jump
          </button>
          <button
            type="button"
            onClick={() => onChangeTouchingLands(true)}
            className={`segment-btn ${isTouchingLands ? 'active-caution' : ''}`}
          >
            {isTouchingLands && <AlertTriangle size={12} />}
            <span>Touching Lands (+150 bar)</span>
          </button>
        </div>
      </div>

      <div className={`stability-strip stability-${stability.classification}`}>
        <div className="flex-row-gap-8">
          <Compass size={14} className="shrink-0" />
          <div>
            <div className="stability-title">
              Sg: {stability.sg} — {stability.statusLabel}
            </div>
            <div className="muted-caption">
              Optimal: 1:{isMetric ? `${Math.round(inchesToMm(stability.optimalTwistInches))}mm` : `${stability.optimalTwistInches}"`} (Min: 1:{isMetric ? `${Math.round(inchesToMm(stability.minTwistInches))}mm` : `${stability.minTwistInches}"`}) • BC Retention: {stability.bcRetentionPct}%
            </div>
          </div>
        </div>
        {stability.classification === 'optimal' && <ShieldCheck size={15} className="status-safe-text shrink-0" />}
      </div>
    </section>
  );
};
