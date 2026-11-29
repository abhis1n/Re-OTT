import { useState } from 'react';
import { COLOR_SECTIONS, COLORS } from '../utils/ottPlugin';
import { buildHex8, hex8ToCss, normalizeHex8, parseHex8 } from '../utils/colorUtils';

function ColorControlRow({ item, value, defaultValue, onChange }) {
  const parsed = parseHex8(value);
  const [draft, setDraft] = useState(null);
  const alphaPct = Math.round((parsed.a / 255) * 100);
  const cssColor = hex8ToCss(value);
  const solidCss = `rgb(${parsed.r}, ${parsed.g}, ${parsed.b})`;
  const isModified = parsed.hex8 !== parseHex8(defaultValue).hex8;

  const commitDraft = (raw) => {
    const normalized = normalizeHex8(raw);
    if (normalized) {
      onChange(item.key, normalized);
    }
    setDraft(null);
  };

  return (
    <div className="ott-color-row">
      <div className="ott-color-row-head">
        <div>
          <div className="ott-color-label">{item.label}</div>
          {item.hint && <div className="ott-color-hint">{item.hint}</div>}
        </div>
        <div className="ott-color-head-right">
          {isModified && (
            <button
              type="button"
              className="ott-color-mini-reset"
              title={`Reset ${item.label} to ${defaultValue}`}
              onClick={() => {
                setDraft(null);
                onChange(item.key, defaultValue);
              }}
            >
              Reset
            </button>
          )}
          <input
            type="text"
            className="ott-color-hex-input"
            aria-label={`${item.label} Hex RGBA`}
            spellCheck={false}
            value={draft ?? parsed.hex8}
            onFocus={() => setDraft(parsed.hex8)}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              const normalized = normalizeHex8(next);
              if (normalized) {
                onChange(item.key, normalized);
              }
            }}
            onBlur={() => commitDraft(draft ?? parsed.hex8)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setDraft(null);
                e.currentTarget.blur();
              }
            }}
          />
        </div>
      </div>

      <div className="ott-color-controls">
        <label
          className="ott-color-swatch-wrap"
          title={`Pick ${item.label} RGB color`}
        >
          <span className="ott-color-swatch-fill" style={{ background: cssColor }} />
          <input
            type="color"
            className="ott-color-native-picker"
            aria-label={`${item.label} Color Picker`}
            value={parsed.hex6}
            onChange={(e) => {
              setDraft(null);
              onChange(item.key, buildHex8(e.target.value, parsed.a));
            }}
          />
        </label>

        <div className="ott-alpha-control">
          <div
            className="ott-alpha-track-bg"
            style={{ '--alpha-solid': solidCss }}
          >
            <input
              type="range"
              min={0}
              max={255}
              step={1}
              className="ott-alpha-slider"
              aria-label={`${item.label} Alpha`}
              value={parsed.a}
              onChange={(e) => {
                setDraft(null);
                onChange(item.key, buildHex8(parsed.hex6, Number(e.target.value)));
              }}
            />
          </div>
          <span className="ott-alpha-pct">{`${alphaPct}%`}</span>
        </div>
      </div>
    </div>
  );
}

export default function ColorPanel({
  activeSection,
  colors,
  onSelectSection,
  onColorChange,
  onResetSection,
  onResetAll,
  onClose,
}) {
  if (!activeSection) return null;

  const currentSection =
    COLOR_SECTIONS.find((section) => section.id === activeSection) ?? COLOR_SECTIONS[0];

  const sectionModified = currentSection.items.some(
    (item) => parseHex8(colors[item.key]).hex8 !== parseHex8(COLORS[item.key]).hex8
  );
  const anyModified = Object.keys(COLORS).some(
    (key) => parseHex8(colors[key]).hex8 !== parseHex8(COLORS[key]).hex8
  );

  return (
    <aside className="ott-color-panel" aria-label="Element color editor">
      <div className="ott-skin-panel-header ott-color-panel-header">
        <div>
          <h2 className="ott-skin-panel-title">ELEMENT COLORS</h2>
          <p className="ott-skin-panel-sub">{currentSection.description}</p>
        </div>
        <button
          type="button"
          className="ott-host-btn ott-panel-close-btn"
          aria-label="Close color panel"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className="ott-color-tabs" role="tablist" aria-label="Control categories">
        {COLOR_SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            role="tab"
            aria-selected={section.id === currentSection.id}
            className={`ott-color-tab ${section.id === currentSection.id ? 'is-active' : ''}`}
            onClick={() => onSelectSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>

      <div className="ott-color-list">
        {currentSection.items.map((item) => (
          <ColorControlRow
            key={item.key}
            item={item}
            value={colors[item.key]}
            defaultValue={COLORS[item.key]}
            onChange={onColorChange}
          />
        ))}
      </div>

      {(sectionModified || anyModified) && (
        <div className="ott-color-footer">
          {sectionModified && (
            <button
              type="button"
              className="ott-host-btn"
              onClick={() => onResetSection(currentSection.id)}
            >
              Reset {currentSection.label}
            </button>
          )}
          {anyModified && (
            <button
              type="button"
              className="ott-host-btn"
              onClick={onResetAll}
            >
              Reset All Colors
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
