import React, { useState } from 'react';
import {
  X,
  FileText,
  Scale,
  ShieldCheck,
  AlertTriangle,
  Code2,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import licenseTextRaw from '../../../LICENSE?raw';

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'license' | 'physics' | 'safety' | 'opensource';
}

type TabKey = 'license' | 'physics' | 'safety' | 'opensource';

const REPO_URL = 'https://github.com/cook0001/loadbench-source';

export const LicenseModal: React.FC<LicenseModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'license',
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard
      .writeText(licenseTextRaw)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  const handleOpenRepo = () => {
    openUrl(REPO_URL).catch(() => {
      window.open(REPO_URL, '_blank', 'noopener,noreferrer');
    });
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-content license-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Scale size={16} className="accent-icon" />
            <span>LoadBench v1.2.1 — License &amp; Safety Advisory</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close license modal">
            <X size={16} />
          </button>
        </div>

        <div className="license-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'license'}
            onClick={() => setActiveTab('license')}
            className={`license-tab-btn ${activeTab === 'license' ? 'active' : ''}`}
          >
            <FileText size={13} />
            <span>BSD-3-Clause License</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'physics'}
            onClick={() => setActiveTab('physics')}
            className={`license-tab-btn ${activeTab === 'physics' ? 'active' : ''}`}
          >
            <ShieldCheck size={13} />
            <span>Physics Models</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'safety'}
            onClick={() => setActiveTab('safety')}
            className={`license-tab-btn ${activeTab === 'safety' ? 'active' : ''}`}
          >
            <AlertTriangle size={13} />
            <span>Reloading Safety</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'opensource'}
            onClick={() => setActiveTab('opensource')}
            className={`license-tab-btn ${activeTab === 'opensource' ? 'active' : ''}`}
          >
            <Code2 size={13} />
            <span>Open Source Notices</span>
          </button>
        </div>

        <div className="license-body">
          {activeTab === 'license' && (
            <>
              <div className="license-callout accent">
                <FileText size={16} className="accent-icon shrink-0" />
                <div>
                  <strong>BSD 3-Clause License:</strong> LoadBench is open-source software licensed under the BSD-3-Clause license. Source code and releases are published at <code>github.com/cook0001/loadbench-source</code>.
                </div>
              </div>
              <pre className="license-raw-block">{licenseTextRaw}</pre>
            </>
          )}

          {activeTab === 'physics' && (
            <>
              <div>
                <div className="license-section-title">Interior Ballistics (4th-Order Runge-Kutta)</div>
                <p>
                  Chamber gas pressure behind the advancing projectile is integrated in double-precision IEEE-754 arithmetic using a 4th-order Runge-Kutta (RK4) solver with the Noble-Abel equation of state, Vieille combustion law with grain form functions, and Lagrange gas inertia partition.
                </p>
                <div className="license-code-block">
                  P · (V - η · m_g) = (γ - 1) · E_net &nbsp;|&nbsp; dz/dt = Ba · P^α · φ(z)
                </div>
              </div>

              <div>
                <div className="license-section-title">Exterior Ballistics (BRL G1 / G7)</div>
                <p>
                  Downrange trajectories integrate point-mass flight via RK4 against public-domain BRL Mach-vs-Cd drag tables for both G1 and G7 reference projectiles, with ICAO atmospheric density scaling and iterative bore zero-angle convergence.
                </p>
              </div>

              <div>
                <div className="license-section-title">Optimal Barrel Time (OBT) &amp; Stability</div>
                <p>
                  OBT harmonic exit windows use Chris Long&apos;s published odd/even barrel-length equations, and gyroscopic stability uses Don Miller&apos;s ARL formula with atmospheric and monolithic copper adjustments.
                </p>
              </div>
            </>
          )}

          {activeTab === 'safety' && (
            <>
              <div className="license-callout danger">
                <AlertTriangle size={16} className="status-danger-text shrink-0" />
                <div>
                  <strong>Reloading Safety Warning:</strong> LoadBench outputs are mathematical approximations, not certified laboratory pressure tests. Never assemble or fire ammunition based solely on simulated values.
                </div>
              </div>

              <div>
                <div className="license-section-title">1. Mandatory 10% Starting Reduction</div>
                <p>
                  Reduce starting charges by at least 10% below any maximum estimate and work up in small increments (0.2 to 0.5 gr for rifle, 0.1 to 0.2 gr for handgun) while checking fired cases and cross-referencing published powder manufacturer manuals.
                </p>
              </div>

              <div>
                <div className="license-section-title">2. Physical Sources of Pressure Variance</div>
                <ul className="license-list">
                  <li>Propellant lot-to-lot burn rate variance (±3–5%).</li>
                  <li>Case internal volume differences across brass manufacturers and lot wall thickness.</li>
                  <li>Primer brisance, bore friction, throat length, and ambient temperature shifts.</li>
                </ul>
              </div>

              <div>
                <div className="license-section-title">3. Overpressure Warning Signs</div>
                <ul className="license-list">
                  <li>Flattened, cratered, or pierced primers.</li>
                  <li>Heavy or sticky bolt lift during extraction.</li>
                  <li>Ejector marks, brass extrusion, or abnormal case-head expansion.</li>
                </ul>
              </div>
            </>
          )}

          {activeTab === 'opensource' && (
            <div>
              <div className="license-section-title">Third-Party Open Source Libraries</div>
              <ul className="license-list">
                <li><strong>Tauri v2</strong> (MIT / Apache-2.0) — Desktop runtime, windowing, ACL, and signed updater.</li>
                <li><strong>React &amp; React-DOM</strong> (MIT) — User interface library.</li>
                <li><strong>Lucide Icons</strong> (ISC) — Vector interface icons.</li>
                <li><strong>qrcode</strong> (MIT) — Local QR code rendering for labels and range cards.</li>
                <li><strong>Vite &amp; Vitest</strong> (MIT) — Bundler and unit test runner.</li>
              </ul>
            </div>
          )}
        </div>

        <div className="license-footer">
          <button type="button" onClick={handleCopy} className="btn btn-secondary">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Copied License' : 'Copy BSD-3-Clause Text'}</span>
          </button>

          <div className="flex-row-gap-8">
            <button type="button" onClick={handleOpenRepo} className="btn btn-secondary">
              <ExternalLink size={13} />
              <span>GitHub Repository</span>
            </button>
            <button type="button" onClick={onClose} className="btn btn-primary">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
