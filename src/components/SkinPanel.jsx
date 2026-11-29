import { useRef, useState } from 'react';

const SKIN_SLOTS = [
  {
    key: 'background',
    label: 'Background',
    fileName: 'background.png',
    defaultSrc: '/assets/background.png',
    expectedW: 620,
    expectedH: 880,
  },
  {
    key: 'knobRing',
    label: 'Knob Ring',
    fileName: 'knob-ring.png',
    defaultSrc: '/assets/knob-ring.png',
    expectedW: 80,
    expectedH: 80,
  },
  {
    key: 'knob',
    label: 'Knob',
    fileName: 'knob.png',
    defaultSrc: '/assets/knob.png',
    expectedW: 80,
    expectedH: 102,
  },
];

function isPngFile(file) {
  return file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
}

function SkinSlotCard({ slot, customSkin, onUpload, onReset }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (file) => {
    if (!file) return;
    if (!isPngFile(file)) {
      setError('Please choose a .png file.');
      return;
    }
    setError('');
    onUpload(slot.key, file);
  };

  const activeSrc = customSkin?.url || slot.defaultSrc;
  const sizeMismatch =
    customSkin?.width &&
    customSkin?.height &&
    (customSkin.width !== slot.expectedW || customSkin.height !== slot.expectedH);

  return (
    <div
      className={`ott-skin-card ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFile(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="ott-skin-card-head">
        <div>
          <div className="ott-skin-label">{slot.label}</div>
          <div className="ott-skin-meta">{slot.fileName}</div>
        </div>
        <span className="ott-skin-dims">{`${slot.expectedW}×${slot.expectedH}`}</span>
      </div>

      <div className="ott-skin-card-body">
        <div className="ott-skin-thumb">
          <img src={activeSrc} alt={`${slot.label} preview`} draggable={false} />
        </div>

        <div className="ott-skin-info">
          <div className="ott-skin-status" title={customSkin?.name || 'Built-in default'}>
            {customSkin ? customSkin.name : 'Default sprite'}
          </div>
          {customSkin?.width > 0 && (
            <div className={`ott-skin-actual ${sizeMismatch ? 'is-warn' : ''}`}>
              {sizeMismatch
                ? `${customSkin.width}×${customSkin.height} (scaled to fit)`
                : `${customSkin.width}×${customSkin.height}`}
            </div>
          )}
          {error && <div className="ott-skin-error">{error}</div>}

          <div className="ott-skin-actions">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,.png"
              className="ott-skin-file-input"
              aria-label={`Upload ${slot.label} PNG`}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                handleFile(file);
              }}
            />
            <button
              type="button"
              className="ott-host-btn ott-skin-upload-btn"
              onClick={() => inputRef.current?.click()}
            >
              Upload PNG
            </button>
            {customSkin && (
              <button
                type="button"
                className="ott-host-btn ott-skin-reset-btn"
                onClick={() => {
                  setError('');
                  onReset(slot.key);
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SkinPanel({ open, skins, onUpload, onReset, onResetAll, onClose }) {
  if (!open) return null;

  const hasCustom = SKIN_SLOTS.some((slot) => Boolean(skins[slot.key]));

  return (
    <aside className="ott-skin-panel" aria-label="Skin sprite replacement">
      <div className="ott-skin-panel-header">
        <div>
          <h2 className="ott-skin-panel-title">SKIN ASSETS</h2>
          <p className="ott-skin-panel-sub">Upload PNGs or drop onto a slot</p>
        </div>
        <button
          type="button"
          className="ott-host-btn ott-panel-close-btn"
          aria-label="Close skin assets panel"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className="ott-skin-list">
        {SKIN_SLOTS.map((slot) => (
          <SkinSlotCard
            key={slot.key}
            slot={slot}
            customSkin={skins[slot.key]}
            onUpload={onUpload}
            onReset={onReset}
          />
        ))}
      </div>

      {hasCustom && (
        <div className="ott-color-footer">
          <button type="button" className="ott-host-btn" onClick={onResetAll}>
            Reset All Skins
          </button>
        </div>
      )}
    </aside>
  );
}
