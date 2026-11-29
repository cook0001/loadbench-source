import React, { useState, useEffect } from 'react';
import { X, FileUp, AlertCircle, Check } from 'lucide-react';
import { CartridgeSpec } from '../../types/cartridge';
import { PropellantSpec } from '../../types/propellant';
import { ProjectileSpec } from '../../types/projectile';
import {
  parseUniversalQDF,
  parseWildcatSpecJSON,
  parseLoadBenchRecipeJSON,
  ParsedLoadBenchRecipe,
  parseLegacyVolRecord,
  parseLegacyProRecord,
  parseLegacyBulRecord,
} from '../../utils/fileParsers';

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportCartridge: (cartridge: CartridgeSpec) => void;
  onImportPropellants?: (propellants: PropellantSpec[]) => void;
  onImportProjectiles?: (projectiles: ProjectileSpec[]) => void;
  onImportLoadRecipe?: (recipe: ParsedLoadBenchRecipe) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImportCartridge,
  onImportPropellants,
  onImportProjectiles,
  onImportLoadRecipe,
}) => {
  const [inputText, setInputText] = useState('');
  const [fileName, setFileName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setInputText('');
      setFileName('');
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleProcessImport = () => {
    setErrorMsg(null);
    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMsg('Paste or select a .loadbench, .ldb, .wildcat, .wcs, .qdf, .vol, .pro, or .bul file.');
      return;
    }

    // 1. JSON formats (.loadbench / .wildcat)
    if (trimmed.startsWith('{')) {
      const recipeParsed = parseLoadBenchRecipeJSON(trimmed);
      if (recipeParsed) {
        if (onImportLoadRecipe) {
          onImportLoadRecipe(recipeParsed);
          onClose();
          return;
        }
      }
      const wildcatParsed = parseWildcatSpecJSON(trimmed);
      if (wildcatParsed) {
        onImportCartridge(wildcatParsed);
        onClose();
        return;
      }
    }

    // 2. QDF INI format
    if (trimmed.includes('[Cartridge]') || trimmed.includes('OverflowCapacity_grH2O=')) {
      const parsed = parseUniversalQDF(trimmed);
      if (parsed) {
        onImportCartridge(parsed);
        onClose();
        return;
      }
    }

    // 3. Extension-guided CSV formats
    if (fileName.endsWith('.pro')) {
      const proParsed = parseLegacyProRecord(trimmed);
      if (proParsed.length > 0 && onImportPropellants) {
        onImportPropellants(proParsed);
        onClose();
        return;
      }
    }

    if (fileName.endsWith('.bul')) {
      const bulParsed = parseLegacyBulRecord(trimmed);
      if (bulParsed.length > 0 && onImportProjectiles) {
        onImportProjectiles(bulParsed);
        onClose();
        return;
      }
    }

    if (fileName.endsWith('.vol')) {
      const volParsed = parseLegacyVolRecord(trimmed);
      if (volParsed) {
        onImportCartridge(volParsed);
        onClose();
        return;
      }
    }

    // 4. Structural fallback when pasted without filename
    const volParsed = parseLegacyVolRecord(trimmed);
    if (volParsed) {
      onImportCartridge(volParsed);
      onClose();
      return;
    }

    const proParsed = parseLegacyProRecord(trimmed);
    if (proParsed.length > 0 && onImportPropellants) {
      onImportPropellants(proParsed);
      onClose();
      return;
    }

    const bulParsed = parseLegacyBulRecord(trimmed);
    if (bulParsed.length > 0 && onImportProjectiles) {
      onImportProjectiles(bulParsed);
      onClose();
      return;
    }

    setErrorMsg(
      'Unable to parse input. Verify that it is a valid .loadbench, .wildcat, .qdf, .vol, .pro, or .bul file with complete numeric fields.'
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setErrorMsg('File exceeds the 2 MB import size limit.');
      e.target.value = '';
      return;
    }
    setErrorMsg(null);
    setFileName(file.name.toLowerCase());

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setInputText(content);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <FileUp size={16} className="accent-icon" />
            <span>Import Data</span>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close import dialog">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lead">
            Import cartridge specifications (<code>.wildcat</code>, <code>.wcs</code>, <code>.qdf</code>, <code>.vol</code>), handload recipes (<code>.loadbench</code>, <code>.ldb</code>), or powder/bullet CSV tables (<code>.pro</code>, <code>.bul</code>).
          </p>

          <div className="input-field">
            <label className="input-label">Choose File from Disk (max 2 MB)</label>
            <input
              type="file"
              accept=".wildcat,.wcs,.loadbench,.ldb,.qdf,.vol,.pro,.bul,.dat,.txt,.json"
              onChange={handleFileUpload}
              className="file-input"
            />
          </div>

          <div className="input-field">
            <label className="input-label">Or Paste Contents</label>
            <textarea
              className="input-control textarea-vertical mono-sm"
              rows={8}
              placeholder="Paste .loadbench, .wildcat, .qdf, .vol, .pro, or .bul contents..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
          </div>

          {errorMsg && (
            <div className="alert-banner alert-danger">
              <AlertCircle size={14} />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="button" onClick={handleProcessImport} className="btn btn-primary">
            <Check size={14} />
            <span>Import Data</span>
          </button>
        </div>
      </div>
    </div>
  );
};
