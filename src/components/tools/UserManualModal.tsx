import React, { useState, useMemo } from 'react';
import {
  X,
  BookOpen,
  Search,
  Crosshair,
  Flame,
  Sparkles,
  Activity,
  Layers,
  FileUp,
  Scale,
} from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';

interface UserManualModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLicense?: () => void;
}

interface ManualSection {
  id: string;
  title: string;
  searchText: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

const SITE_URL = 'https://2a.patchcraft.dev/#loadbench';
const REPO_URL = 'https://github.com/cook0001/loadbench-source';
const WILDCAT_URL = 'https://2a.patchcraft.dev/#wildcat-studio';
const ARMORYVAULT_URL = 'https://2a.patchcraft.dev/#armoryvault';

export const UserManualModal: React.FC<UserManualModalProps> = ({
  isOpen,
  onClose,
  onOpenLicense,
}) => {
  const [activeSectionId, setActiveSectionId] = useState<string>('quickstart');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const openExternal = (url: string) => {
    openUrl(url).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  };

  const sections: ManualSection[] = useMemo(
    () => [
      {
        id: 'quickstart',
        title: '1. Quick Start',
        searchText:
          'quick start workflow select cartridge projectile bullet seating propellant charge weight telemetry curves saami cip',
        icon: <Crosshair size={14} />,
        content: (
          <div>
            <h4>Quick Start Workflow</h4>
            <p>Follow these four steps to configure and simulate a load:</p>
            <ol className="license-list">
              <li>
                <strong>Select Cartridge:</strong> Click the active cartridge selector in the toolbar or press{' '}
                <code>Cmd/Ctrl+O</code> to search the 385-cartridge catalog, or import a custom <code>.wildcat</code> /{' '}
                <code>.vol</code> file.
              </li>
              <li>
                <strong>Configure Projectile:</strong> In Deck 2, select a bullet from the 1,120-entry catalog and adjust weight, seating depth, rifling twist, and leade engagement.
              </li>
              <li>
                <strong>Select Propellant &amp; Charge:</strong> In Deck 3, choose a powder from the 181-propellant database and set the charge weight or open the Safe Charge Solver.
              </li>
              <li>
                <strong>Review Pressure &amp; Velocity:</strong> Inspect peak chamber pressure, muzzle velocity, burn completion, recoil, stability (Sg), and the dual-axis pressure/velocity plot.
              </li>
            </ol>
          </div>
        ),
      },
      {
        id: 'ballistics',
        title: '2. Interior Ballistics',
        searchText:
          'noble-abel equation of state covolume vieille burning law form factor rk4 runge-kutta lagrange gas inertia heat loss',
        icon: <Sparkles size={14} />,
        content: (
          <div>
            <h4>Noble-Abel &amp; RK4 Interior Ballistics</h4>
            <p>
              LoadBench integrates projectile motion and propellant combustion using a 4th-order Runge-Kutta (RK4) solver with configurable time step (<code>dt</code>), Lagrange gas inertia factor, and barrel heat-loss percentage in Settings.
            </p>
            <div className="license-code-block">
              P · (V - η · m_g) = (γ - 1) · E_net &nbsp;|&nbsp; dz/dt = Ba · P^α · φ(z)
            </div>
            <ul className="license-list">
              <li><strong>P:</strong> Chamber gas pressure (psi, bar, or MPa).</li>
              <li><strong>V:</strong> Instantaneous free volume behind the projectile base.</li>
              <li><strong>η (Covolume):</strong> Incompressible molecular volume of combustion gas (0.85–1.05 cm³/g).</li>
              <li><strong>φ(z):</strong> Propellant grain geometry form function (tubular, 7-perf progressive, spherical, flake).</li>
              <li><strong>Lagrange factor:</strong> Fraction of burnt powder mass accelerated alongside the projectile (default 1/3).</li>
            </ul>
          </div>
        ),
      },
      {
        id: 'curves',
        title: '3. Telemetry & Safety',
        searchText:
          'pressure curve velocity curve burn ratio safe caution overpressure danger map saami cip threshold',
        icon: <Activity size={14} />,
        content: (
          <div>
            <h4>Pressure, Velocity &amp; Safety Thresholds</h4>
            <p>
              The chart plots chamber pressure P(x), projectile velocity V(x), propellant burn Z(x), and optional OBT harmonic nodes against bore travel. Hover anywhere along the chart to inspect exact values.
            </p>
            <div className="manual-callout-box">
              <strong>MAP Safety Thresholds:</strong>
              <span>• Safe: Peak pressure below the configured caution threshold (default 95% MAP).</span>
              <span>• Near Max (Caution): Peak pressure between the caution threshold and 100.0% MAP.</span>
              <span>• Overpressure (Danger): Peak pressure strictly above 100.0% MAP. Reduce charge.</span>
            </div>
          </div>
        ),
      },
      {
        id: 'primers',
        title: '4. Primer Dynamics',
        searchText:
          'primer brisance initial pressure pre-impulse cup thickness small pistol large rifle magnum touching lands shot start p0',
        icon: <Flame size={14} />,
        content: (
          <div>
            <h4>Primer Brisance &amp; Shot-Start Pressure (P0)</h4>
            <p>
              The built-in catalog includes 109 centerfire metallic primers across 15 manufacturers (Small Pistol, Large Pistol, Small Rifle, Large Rifle, and .50 BMG).
            </p>
            <ul className="license-list">
              <li><strong>Pre-impulse pressure:</strong> Modeled from 18 to 80 bar scaled by usable chamber volume, plus primer brisance flash factor.</li>
              <li><strong>Cup thickness advisory:</strong> Warns when thin-cup rifle primers (≤0.020&quot;) are paired with cartridges rated at ≥60,000 psi.</li>
              <li><strong>Touching lands (+150 bar):</strong> Adds mechanical engraving resistance when the bullet ogive contacts the rifling leade.</li>
              <li><strong>Monolithic engraving P0:</strong> Configurable in Settings (default 380 bar) for solid-copper bullets.</li>
            </ul>
          </div>
        ),
      },
      {
        id: 'obt',
        title: '5. OBT & Exterior Trajectory',
        searchText:
          'chris long optimal barrel time obt acoustic nodes harmonic exterior trajectory g1 g7 brl drag table zero wind drift',
        icon: <Activity size={14} />,
        content: (
          <div>
            <h4>Optimal Barrel Time (OBT) &amp; G1/G7 Trajectories</h4>
            <p>
              OBT nodes follow Chris Long&apos;s odd/even barrel-length equations (for a 24&quot; barrel: Node 1 at 0.8160 ms through Node 7 at 1.4343 ms). Aligning simulated barrel transit time with an acoustic node minimizes muzzle crown deflection at bullet exit.
            </p>
            <p>
              The exterior trajectory calculator integrates point-mass flight with RK4 against standard BRL G1 and G7 Mach-vs-Cd drag tables, using the ambient temperature and barometric pressure configured in Settings.
            </p>
          </div>
        ),
      },
      {
        id: 'interchange',
        title: '6. File Interchange',
        searchText:
          'file interchange loadbench ldb wildcat wcs vol qdf pro bul csv json drag and drop import export',
        icon: <FileUp size={14} />,
        content: (
          <div>
            <h4>File Interchange &amp; Drag-and-Drop</h4>
            <ul className="license-list">
              <li><strong>LoadBench Recipes (<code>.loadbench</code>, <code>.ldb</code>):</strong> Full JSON snapshots preserving complete cartridge, projectile, propellant, primer, and simulation parameters.</li>
              <li><strong>Wildcat Studio (<code>.wildcat</code>, <code>.wcs</code>, <code>.qdf</code>):</strong> Direct import and export of custom cartridge geometry and water capacity.</li>
              <li><strong>CSV Tables (<code>.vol</code>, <code>.pro</code>, <code>.bul</code>):</strong> Quote-aware CSV import for cartridges, propellants, and projectiles.</li>
              <li><strong>Window Drag-and-Drop:</strong> Drop any supported file (up to 2 MB) directly onto the LoadBench window to load it.</li>
            </ul>
          </div>
        ),
      },
      {
        id: 'project',
        title: '7. Updates & Repository',
        searchText:
          'github releases updates auto updater offline privacy wildcat studio source code bsd license',
        icon: <Layers size={14} />,
        content: (
          <div>
            <h4>Local-First Privacy, Updates &amp; Source</h4>
            <p>
              All ballistics calculations, custom catalogs, and saved recipes stay strictly on your machine. LoadBench checks GitHub Releases optionally for signed desktop updates and never forces installation or restarts.
            </p>
            <ul className="license-list">
              <li>
                <a
                  href={SITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal(SITE_URL);
                  }}
                >
                  LoadBench Documentation &amp; Downloads (2a.patchcraft.dev)
                </a>
              </li>
              <li>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal(REPO_URL);
                  }}
                >
                  LoadBench Source &amp; Releases (GitHub)
                </a>
              </li>
              <li>
                <a
                  href={WILDCAT_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal(WILDCAT_URL);
                  }}
                >
                  Wildcat Studio (2a.patchcraft.dev)
                </a>
              </li>
              <li>
                <a
                  href={ARMORYVAULT_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal(ARMORYVAULT_URL);
                  }}
                >
                  ArmoryVault (2a.patchcraft.dev)
                </a>
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: 'legal',
        title: '8. License & Safety',
        searchText: 'bsd-3-clause open source license safety disclaimer 10 percent reduction liability',
        icon: <Scale size={14} />,
        content: (
          <div>
            <h4>License &amp; Reloading Safety</h4>
            <p>
              LoadBench is licensed under the BSD 3-Clause License. Always reduce starting loads by at least 10% below maximum estimates and cross-check published reloading manuals before loading live ammunition.
            </p>
            {onOpenLicense && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLicense();
                }}
                className="btn btn-secondary"
              >
                <Scale size={13} />
                <span>Open License &amp; Safety Advisory</span>
              </button>
            )}
          </div>
        ),
      },
    ],
    [onClose, onOpenLicense]
  );

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.searchText.includes(q)
    );
  }, [sections, searchQuery]);

  const activeSection = useMemo(() => {
    const found = filteredSections.find((s) => s.id === activeSectionId);
    return found || filteredSections[0] || sections[0];
  }, [filteredSections, sections, activeSectionId]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-content manual-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <BookOpen size={16} className="accent-icon" />
            <span>LoadBench User Manual</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close user manual">
            <X size={16} />
          </button>
        </div>

        <div className="manual-layout">
          <div className="manual-sidebar">
            <div className="manual-search-box">
              <Search size={12} className="manual-search-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search manual..."
                className="manual-search-input"
              />
            </div>

            <div className="manual-nav-list">
              {filteredSections.length > 0 ? (
                filteredSections.map((s) => {
                  const isActive = s.id === activeSection.id;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setActiveSectionId(s.id)}
                      className={`manual-nav-item ${isActive ? 'active' : ''}`}
                    >
                      {s.icon}
                      <span>{s.title}</span>
                    </button>
                  );
                })
              ) : (
                <div className="muted-caption empty-pad">No matching topics.</div>
              )}
            </div>
          </div>

          <div className="manual-content-view">{activeSection.content}</div>
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-primary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
