import { useRef, useState } from 'react';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Vst3Bar({
  vst3Plugin,
  vst3Error,
  vst3Status,
  compiling,
  onUpload,
  onClear,
  onDownload,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    onUpload(file);
  };

  return (
    <div
      className={`ott-vst3-bar ${dragOver ? 'is-drag-over' : ''}`}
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
      <input
        ref={inputRef}
        type="file"
        accept=".vst3"
        className="ott-skin-file-input"
        aria-label="Upload OTT .vst3 file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          handleFile(file);
        }}
      />

      <div className="ott-vst3-left">
        <button
          type="button"
          className="ott-host-btn ott-skin-upload-btn"
          onClick={() => inputRef.current?.click()}
        >
          {vst3Plugin ? 'Replace .vst3' : 'Upload .vst3'}
        </button>

        <div className="ott-vst3-info">
          {vst3Plugin ? (
            <div className="ott-vst3-file-row">
              <span className="ott-vst3-filename" title={vst3Plugin.name}>
                {vst3Plugin.name}
              </span>
              <span className="ott-vst3-size">{formatBytes(vst3Plugin.fileSize)}</span>
              <button
                type="button"
                className="ott-color-mini-reset"
                title="Unload .vst3 file"
                aria-label="Unload .vst3 file"
                onClick={onClear}
              >
                ×
              </button>
            </div>
          ) : (
            <div className="ott-vst3-placeholder">Upload or drop Windows x64 OTT.vst3</div>
          )}

          {vst3Error && <div className="ott-skin-error">{vst3Error}</div>}
          {!vst3Error && vst3Status && <div className="ott-vst3-status">{vst3Status}</div>}
        </div>
      </div>

      <button
        type="button"
        className="ott-host-btn ott-vst3-download-btn"
        disabled={!vst3Plugin || compiling}
        title={
          vst3Plugin
            ? 'Compile current colors and PNG sprites into the uploaded .vst3'
            : 'Upload an OTT.vst3 file first'
        }
        aria-label="Download patched .vst3"
        onClick={onDownload}
      >
        {compiling ? 'Compiling...' : 'Download .vst3'}
      </button>
    </div>
  );
}
