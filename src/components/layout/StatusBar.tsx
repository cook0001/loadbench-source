import React from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle, Cpu, Link2, Download, X } from 'lucide-react';
import { SafetyStatus } from '../../types/ballistics';

interface StatusBarProps {
  status: SafetyStatus;
  maxPressureBar: number;
  mapPressureBar: number;
  calcTimeMs: number;
  cartridgeName: string;
  odeTimeStepUs: number;
  appVersion: string;
  notice?: { text: string; tone: 'info' | 'error' } | null;
  availableUpdate?: { version: string; installing: boolean } | null;
  onInstallUpdate?: () => void;
  onDismissUpdate?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  status,
  maxPressureBar,
  mapPressureBar,
  calcTimeMs,
  cartridgeName,
  odeTimeStepUs,
  appVersion,
  notice,
  availableUpdate,
  onInstallUpdate,
  onDismissUpdate,
}) => {
  const marginPct = mapPressureBar > 0 ? ((maxPressureBar / mapPressureBar) * 100).toFixed(1) : '--';

  return (
    <footer className="app-statusbar no-print">
      <div className="status-group">
        <div className="status-item">
          <Cpu size={12} className="accent-icon" />
          <span>
            Solver: <strong>Noble-Abel RK4 (dt={odeTimeStepUs.toFixed(1)}µs)</strong>
          </span>
        </div>
        <div className="status-item">
          <Link2 size={12} className="muted-icon" />
          <span>
            Cartridge: <strong>{cartridgeName}</strong>
          </span>
        </div>
        <div className="status-item status-version">v{appVersion}</div>
        {notice && (
          <div className={`status-notice ${notice.tone === 'error' ? 'status-danger-text' : 'accent-text'}`}>
            {notice.text}
          </div>
        )}
      </div>

      <div className="status-group">
        {availableUpdate && (
          <div className="status-update-pill">
            <span>v{availableUpdate.version} available</span>
            {onInstallUpdate && (
              <button
                type="button"
                disabled={availableUpdate.installing}
                onClick={onInstallUpdate}
                className="status-update-action"
              >
                <Download size={11} />
                <span>{availableUpdate.installing ? 'Installing...' : 'Install'}</span>
              </button>
            )}
            {onDismissUpdate && !availableUpdate.installing && (
              <button
                type="button"
                onClick={onDismissUpdate}
                className="status-update-dismiss"
                aria-label="Dismiss update notification"
              >
                <X size={11} />
              </button>
            )}
          </div>
        )}

        <div className="status-item">
          {status === 'safe' && (
            <>
              <ShieldCheck size={14} className="status-safe-text" />
              <span className="status-safe-text status-strong">SAFE LOAD ({marginPct}% MAP)</span>
            </>
          )}
          {status === 'caution' && (
            <>
              <AlertTriangle size={14} className="status-caution-text" />
              <span className="status-caution-text status-strong">NEAR MAX ({marginPct}% MAP)</span>
            </>
          )}
          {status === 'danger' && (
            <>
              <ShieldAlert size={14} className="status-danger-text" />
              <span className="status-danger-text status-strong">OVERPRESSURE ({marginPct}% MAP)</span>
            </>
          )}
        </div>

        <div className="status-muted">{calcTimeMs.toFixed(2)} ms</div>
      </div>
    </footer>
  );
};
