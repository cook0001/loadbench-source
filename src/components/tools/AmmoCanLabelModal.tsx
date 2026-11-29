import React, { useState, useEffect } from 'react';
import { X, Printer, Tag } from 'lucide-react';
import QRCode from 'qrcode';
import { CartridgeSpec } from '../../types/cartridge';
import { ProjectileSpec } from '../../types/projectile';
import { PropellantSpec } from '../../types/propellant';
import { PrimerSpec } from '../../types/primer';
import { SimulationResult } from '../../types/ballistics';
import { PressureUnit } from '../../types/settings';
import {
  formatPressure,
  formatVelocity,
  formatWeight,
  formatLength,
} from '../../utils/formatters';

interface AmmoCanLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartridge: CartridgeSpec;
  projectile: ProjectileSpec;
  propellant: PropellantSpec;
  chargeGrains: number;
  seatingDepthInches: number;
  primer: PrimerSpec;
  barrelLengthInches: number;
  result: SimulationResult;
  isMetric: boolean;
  pressureUnit?: PressureUnit;
  defaultLotPrefix?: string;
}

export const AmmoCanLabelModal: React.FC<AmmoCanLabelModalProps> = ({
  isOpen,
  onClose,
  cartridge,
  projectile,
  propellant,
  chargeGrains,
  seatingDepthInches,
  primer,
  barrelLengthInches,
  result,
  isMetric,
  pressureUnit,
  defaultLotPrefix = 'LB-',
}) => {
  const [labelSize, setLabelSize] = useState<'box' | 'can'>('box');
  const [lotNumber, setLotNumber] = useState<string>(
    `${defaultLotPrefix}${Date.now().toString().slice(-6)}`
  );
  const [dateLoaded, setDateLoaded] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('Match Load');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const qrPayload = JSON.stringify({
      source: 'LoadBench',
      type: 'handload',
      cal: cartridge.name,
      bullet: `${projectile.weight_grains}gr ${projectile.name}`,
      powder: `${propellant.name} ${chargeGrains}gr`,
      primer: primer.name,
      fps: Math.round(result.muzzle_velocity_fps),
      psi: Math.round(result.max_pressure_psi),
      lot: lotNumber,
    });

    QRCode.toDataURL(qrPayload, { width: 140, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [isOpen, cartridge, projectile, propellant, chargeGrains, primer, result, lotNumber]);

  if (!isOpen) return null;

  const coal = cartridge.coal_in || cartridge.case_length_in + projectile.length_in - seatingDepthInches;

  return (
    <div className="modal-overlay print-overlay" onClick={onClose}>
      <div className="modal-content modal-md print-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <div className="modal-title">
            <Tag size={16} className="accent-icon" />
            <span>Ammo Can &amp; Cartridge Box Label</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close label generator">
            <X size={16} />
          </button>
        </div>

        <div className="modal-toolbar no-print">
          <div className="segmented-group">
            <button
              type="button"
              onClick={() => setLabelSize('box')}
              className={`segment-btn ${labelSize === 'box' ? 'active' : ''}`}
            >
              2&quot; × 4&quot; Box
            </button>
            <button
              type="button"
              onClick={() => setLabelSize('can')}
              className={`segment-btn ${labelSize === 'can' ? 'active' : ''}`}
            >
              3&quot; × 5&quot; Ammo Can
            </button>
          </div>

          <div className="flex-row-gap-8">
            <input
              type="text"
              className="input-control input-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note"
            />
            <input
              type="text"
              className="input-control input-xs"
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              placeholder="Lot #"
            />
            <input
              type="date"
              className="input-control input-date"
              value={dateLoaded}
              onChange={(e) => setDateLoaded(e.target.value)}
            />
          </div>
        </div>

        <div className="print-stage">
          <div className={`printable-label ${labelSize === 'can' ? 'printable-label-can' : ''}`}>
            <div className="print-sheet-header">
              <div>
                <div className="print-eyebrow">LOADBENCH HANDLOAD LABEL</div>
                <div className="print-title">{cartridge.name}</div>
              </div>
              <div className="print-meta-right">
                <div>
                  <strong>LOT:</strong> {lotNumber}
                </div>
                <div>
                  <strong>DATE:</strong> {dateLoaded}
                </div>
              </div>
            </div>

            <div className="print-label-body">
              <div className="print-spec-list">
                <div>
                  <span className="print-key">PROJECTILE:</span>{' '}
                  <strong>
                    {formatWeight(projectile.weight_grains, 1, isMetric)} {projectile.name}
                  </strong>
                </div>
                <div>
                  <span className="print-key">POWDER:</span>{' '}
                  <strong>
                    {propellant.name} — {formatWeight(chargeGrains, 1, isMetric)}
                  </strong>
                </div>
                <div>
                  <span className="print-key">PRIMER:</span>{' '}
                  <strong>
                    {primer.name} ({primer.pocket_size.replace('_', ' ')})
                  </strong>
                </div>
                <div>
                  <span className="print-key">COAL / SEAT:</span>{' '}
                  <strong>
                    {formatLength(coal, 3, isMetric)} (Seat: {formatLength(seatingDepthInches, 3, isMetric)})
                  </strong>
                </div>
                {notes && (
                  <div>
                    <span className="print-key">NOTE:</span> <em>{notes}</em>
                  </div>
                )}
                <div className="print-metrics-row">
                  <div>
                    <span className="print-key">MV:</span>{' '}
                    <strong>{formatVelocity(result.muzzle_velocity_fps, isMetric)}</strong> (
                    {formatLength(barrelLengthInches, 1, isMetric)} bbl)
                  </div>
                  <div>
                    <span className="print-key">PMAX:</span>{' '}
                    <strong>{formatPressure(result.max_pressure_bar, isMetric, pressureUnit)}</strong>
                  </div>
                </div>
              </div>

              <div className="print-qr-col">
                {qrDataUrl && <img src={qrDataUrl} alt="Handload QR Code" className="print-qr-img" />}
                <span className="print-qr-caption">LOADBENCH QR</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer no-print">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-primary">
            <Printer size={13} />
            <span>Print Label</span>
          </button>
        </div>
      </div>
    </div>
  );
};
