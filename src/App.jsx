import { useEffect, useMemo, useRef, useState } from 'react';
import MainKnob from './components/MainKnob';
import ScreenKnob from './components/ScreenKnob';
import BandMeter from './components/BandMeter';
import ParamDisplay from './components/ParamDisplay';
import SkinPanel from './components/SkinPanel';
import ColorPanel from './components/ColorPanel';
import Vst3Bar from './components/Vst3Bar';
import {
  BANDS,
  BASE_HEIGHT,
  BASE_WIDTH,
  COLOR_SECTIONS,
  COLORS,
  INITIAL_PARAMS,
  MAIN_KNOBS,
  MAX_SCALE,
  MIN_SCALE,
  RECTS,
  SCALE_PRESETS,
  formatParamValue,
  getBandThresholdsDb,
} from './utils/ottPlugin';
import { hex8ToCss, parseHex8 } from './utils/colorUtils';
import { compileVst3Binary, inspectVst3Binary } from './utils/vst3Patcher';
import './App.css';

const ORIGINAL_TITLE = 'MULTIBAND UP/DOWN COMPRESSOR';
const REOTT_TITLE = 'SKINNED WITH RE-OTT';

export default function App() {
  const [params, setParams] = useState(INITIAL_PARAMS);
  const [scale, setScale] = useState(0.8);
  const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
  const [aboutCycle, setAboutCycle] = useState(0); // 0: title, 1: VERSION 1.37, 2: WWW.XFERRECORDS.COM
  const [activeResize, setActiveResize] = useState(false);
  const [signalDemo, setSignalDemo] = useState(true);
  const [meterTick, setMeterTick] = useState(0);
  const [skins, setSkins] = useState({ background: null, knobRing: null, knob: null });
  const [colors, setColors] = useState(COLORS);
  const [activeColorSection, setActiveColorSection] = useState('mainKnob');
  const [skinPanelOpen, setSkinPanelOpen] = useState(true);
  const [reottCredit, setReottCredit] = useState(true);
  const [confirmNoCreditOpen, setConfirmNoCreditOpen] = useState(false);
  const [vst3Plugin, setVst3Plugin] = useState(null);
  const [vst3Error, setVst3Error] = useState('');
  const [vst3Status, setVst3Status] = useState('');
  const [compiling, setCompiling] = useState(false);

  const menuRef = useRef(null);
  const resizeRef = useRef({ active: false, startX: 0, startY: 0, startScale: 0.8 });
  const skinsRef = useRef({ background: null, knobRing: null, knob: null });
  const vst3SpritesRef = useRef({});

  useEffect(() => {
    const activeSkins = skinsRef.current;
    const activeVst3Sprites = vst3SpritesRef.current;
    return () => {
      Object.values(activeSkins).forEach((entry) => {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      });
      Object.values(activeVst3Sprites).forEach((entry) => {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      });
    };
  }, []);

  // Gentle live signal animation matching OTT compressor feedback when signal demo is enabled
  useEffect(() => {
    if (!signalDemo) return;
    let raf;
    let start = performance.now();
    const loop = (now) => {
      setMeterTick((now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [signalDemo]);

  // Close Scale menu on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setScaleMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, []);

  // Bottom-right ResizeView drag behavior (matches 0x1801a9f50 & AboutView::draw 0x1801a9340)
  useEffect(() => {
    const handleMove = (e) => {
      if (!resizeRef.current.active) return;
      const dx = e.clientX - resizeRef.current.startX;
      const dy = e.clientY - resizeRef.current.startY;
      const candScale = Math.max(
        MIN_SCALE,
        Math.min(
          MAX_SCALE,
          Math.max(
            resizeRef.current.startScale + dx / BASE_WIDTH,
            resizeRef.current.startScale + dy / BASE_HEIGHT
          )
        )
      );
      setScale(candScale);
    };

    const handleUp = () => {
      if (!resizeRef.current.active) return;
      resizeRef.current.active = false;
      setActiveResize(false);
      document.body.style.cursor = '';
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  useEffect(() => {
    if (!confirmNoCreditOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setConfirmNoCreditOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmNoCreditOpen]);

  useEffect(() => {
    if (aboutCycle === 0) return;
    const timer = setTimeout(() => setAboutCycle(0), 1000);
    return () => clearTimeout(timer);
  }, [aboutCycle]);

  const updateParam = (key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const handleSkinUpload = (slotKey, file) => {
    const nextUrl = URL.createObjectURL(file);
    const prevUrl = skinsRef.current[slotKey]?.url;
    if (prevUrl) URL.revokeObjectURL(prevUrl);

    const entry = { url: nextUrl, name: file.name, width: 0, height: 0, file };
    skinsRef.current[slotKey] = entry;
    setSkins((prev) => ({
      ...prev,
      [slotKey]: entry,
    }));

    const probe = new Image();
    probe.onload = () => {
      setSkins((prev) => {
        if (prev[slotKey]?.url !== nextUrl) return prev;
        const measured = { ...prev[slotKey], width: probe.naturalWidth, height: probe.naturalHeight };
        skinsRef.current[slotKey] = measured;
        return {
          ...prev,
          [slotKey]: measured,
        };
      });
    };
    probe.src = nextUrl;
  };

  const handleSkinReset = (slotKey) => {
    const prevUrl = skinsRef.current[slotKey]?.url;
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    skinsRef.current[slotKey] = null;
    setSkins((prev) => ({ ...prev, [slotKey]: null }));
  };

  const handleSkinResetAll = () => {
    Object.keys(skinsRef.current).forEach((key) => {
      const entry = skinsRef.current[key];
      if (entry?.url) URL.revokeObjectURL(entry.url);
      skinsRef.current[key] = null;
    });
    setSkins({ background: null, knobRing: null, knob: null });
  };

  const handleAboutLogoClick = () => {
    setAboutCycle((prev) => (prev + 1) % 3);
    setActiveColorSection('other');
  };

  const handleColorChange = (key, nextHex8) => {
    setColors((prev) => ({ ...prev, [key]: nextHex8 }));
  };

  const handleResetColorSection = (sectionId) => {
    const section = COLOR_SECTIONS.find((entry) => entry.id === sectionId);
    if (!section) return;
    setColors((prev) => {
      const next = { ...prev };
      section.items.forEach((item) => {
        next[item.key] = COLORS[item.key];
      });
      return next;
    });
  };

  const handleResetAllColors = () => {
    setColors(COLORS);
  };

  const revokeVst3Sprites = () => {
    Object.keys(vst3SpritesRef.current).forEach((key) => {
      const entry = vst3SpritesRef.current[key];
      if (entry?.url) URL.revokeObjectURL(entry.url);
      delete vst3SpritesRef.current[key];
    });
  };

  const handleVst3Upload = async (file) => {
    setVst3Error('');
    setVst3Status('');
    try {
      const buffer = await file.arrayBuffer();
      const parsed = inspectVst3Binary(buffer);
      revokeVst3Sprites();

      const sprites = {};
      for (const [slotKey, pngBytes] of Object.entries(parsed.pngBytesBySlot)) {
        const blob = new Blob([pngBytes], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        const sprite = { url, width: 0, height: 0 };
        sprites[slotKey] = sprite;
        vst3SpritesRef.current[slotKey] = sprite;

        const probe = new Image();
        probe.onload = () => {
          setVst3Plugin((prev) => {
            if (!prev || prev.sprites?.[slotKey]?.url !== url) return prev;
            const sized = { ...prev.sprites[slotKey], width: probe.naturalWidth, height: probe.naturalHeight };
            vst3SpritesRef.current[slotKey] = sized;
            return {
              ...prev,
              sprites: { ...prev.sprites, [slotKey]: sized },
            };
          });
        };
        probe.src = url;
      }

      setVst3Plugin({
        name: file.name,
        fileSize: parsed.fileSize,
        buffer,
        sprites,
      });

      // Preserve any edits user already made in browser; adopt .vst3 colors only for untouched slots
      setColors((prev) => {
        const next = { ...prev };
        Object.keys(COLORS).forEach((key) => {
          if (
            parsed.colors[key] &&
            parseHex8(prev[key]).hex8 === parseHex8(COLORS[key]).hex8
          ) {
            next[key] = parsed.colors[key];
          }
        });
        return next;
      });
      setVst3Status('Ready to compile edits');
    } catch (err) {
      setVst3Error(err instanceof Error ? err.message : 'Failed to parse .vst3 file.');
    }
  };

  const handleVst3Clear = () => {
    revokeVst3Sprites();
    setVst3Plugin(null);
    setVst3Error('');
    setVst3Status('');
  };

  const handleDownloadVst3 = async () => {
    if (!vst3Plugin) return;
    setCompiling(true);
    setVst3Error('');
    try {
      const pngReplacements = {};
      for (const [slotKey, entry] of Object.entries(skins)) {
        if (entry?.file) {
          pngReplacements[slotKey] = new Uint8Array(await entry.file.arrayBuffer());
        }
      }

      const compiled = compileVst3Binary(vst3Plugin.buffer, colors, pngReplacements, {
        useReottTitle: reottCredit,
      });
      const baseName = vst3Plugin.name.replace(/\.vst3$/i, '');
      const outName = `${baseName}_reskinned.vst3`;

      const blob = new Blob([compiled], { type: 'application/octet-stream' });
      const dlUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = dlUrl;
      anchor.download = outName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);

      setVst3Status(`Downloaded ${outName}`);
    } catch (err) {
      setVst3Error(err instanceof Error ? err.message : 'Failed to compile patched .vst3.');
    } finally {
      setCompiling(false);
    }
  };

  const titleText = useMemo(() => {
    if (aboutCycle === 1) return 'VERSION 1.37';
    if (aboutCycle === 2) return 'WWW.XFERRECORDS.COM';
    return reottCredit ? REOTT_TITLE : ORIGINAL_TITLE;
  }, [aboutCycle, reottCredit]);

  const computeBandSignal = (band, idx) => {
    if (!signalDemo) return { inDb: -90, grDb: 0 };
    const inGainOffset = (params.inGain - 0.5) * 20;
    const speed = 1.6 + (1 - params.time) * 2.2;
    const pulse = Math.sin(meterTick * speed + idx * 1.45) * 4.5 + Math.cos(meterTick * speed * 0.57 + idx) * 2.5;
    const baseIn = [-16, -21, -13][idx];
    const inDb = Math.max(-78, Math.min(-0.5, baseIn + pulse + inGainOffset));
    const { upDb, dnDb } = getBandThresholdsDb(band, params[band.threshKey]);
    let rawGr = 0;
    if (inDb > dnDb && !params[band.bypDnKey]) {
      rawGr = -(inDb - dnDb) * (0.45 * params.dnwdStrgth * 2);
    } else if (inDb < upDb && !params[band.bypUpKey]) {
      rawGr = (upDb - inDb) * (0.35 * params.upwdStrgth * 2);
    }
    return { inDb, grDb: rawGr * params.depth };
  };

  const scaledW = Math.round(BASE_WIDTH * scale);
  const scaledH = Math.round(BASE_HEIGHT * scale);

  return (
    <div className="ott-page">
      <header className="ott-site-header">
        <img
          src="/assets/Re-OTT.svg"
          alt="Re-OTT"
          className="ott-site-logo"
          width={220}
          height={56}
          draggable={false}
        />
      </header>

      <div className="ott-host-shell">
      <ColorPanel
        activeSection={activeColorSection}
        colors={colors}
        onSelectSection={setActiveColorSection}
        onColorChange={handleColorChange}
        onResetSection={handleResetColorSection}
        onResetAll={handleResetAllColors}
        onClose={() => setActiveColorSection(null)}
      />

      <div className="ott-plugin-column">
        <div className="ott-plugin-frame" style={{ width: scaledW, height: scaledH }}>
          <div
            className="ott-stage"
            style={{
              width: BASE_WIDTH,
              height: BASE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {/* Base skin bitmap resource 128 (620x880) */}
            <img
              src={skins.background?.url || vst3Plugin?.sprites?.background?.url || '/assets/background.png'}
              alt="Xfer OTT"
              className="ott-background"
              width={BASE_WIDTH}
              height={BASE_HEIGHT}
              draggable={false}
            />

          {/* Magnifier COptionMenu hitbox (tag 0x23: CRect 0,0,64,64) */}
          <div ref={menuRef} className="ott-scale-menu-anchor" style={{ left: RECTS.magnifier.left, top: RECTS.magnifier.top }}>
            <button
              type="button"
              className="ott-hitbox ott-magnifier-btn"
              style={{ width: RECTS.magnifier.width, height: RECTS.magnifier.height }}
              title="UI Scale Menu (50% - 200%)"
              aria-label="Open UI Scale menu"
              onClick={() => {
                setScaleMenuOpen((v) => !v);
                setActiveColorSection('other');
              }}
            />
            {scaleMenuOpen && (
              <div className="ott-scale-dropdown" role="menu">
                {SCALE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    role="menuitemradio"
                    aria-checked={Math.abs(scale - preset) < 0.01}
                    className={`ott-scale-item ${Math.abs(scale - preset) < 0.01 ? 'active' : ''}`}
                    onClick={() => {
                      setScale(preset);
                      setScaleMenuOpen(false);
                    }}
                  >
                    {Math.round(preset * 100)}%
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* OTT Logo CKickButton (tag 0x17: 50,0,428,119) + Title CParamDisplay (50,96,428,119) */}
          <button
            type="button"
            className="ott-hitbox"
            style={{
              left: RECTS.logoClick.left,
              top: RECTS.logoClick.top,
              width: RECTS.logoClick.width,
              height: RECTS.logoClick.height,
            }}
            title="Click to cycle title / version / website"
            aria-label="Cycle OTT title info"
            onClick={handleAboutLogoClick}
          />
          <ParamDisplay
            left={RECTS.titleBar.left}
            top={RECTS.titleBar.top}
            width={RECTS.titleBar.width}
            height={RECTS.titleBar.height}
            text={titleText}
            color={colors.titleText}
            align="left"
            fontSize={18.5}
            className="ott-title-readout"
          />

          {/* Xfer Records COnOffButton URL link (tag 0x18: 446,38,578,125) */}
          <a
            href="https://www.xferrecords.com/"
            target="_blank"
            rel="noreferrer"
            className="ott-hitbox ott-xfer-link"
            style={{
              left: RECTS.xferLink.left,
              top: RECTS.xferLink.top,
              width: RECTS.xferLink.width,
              height: RECTS.xferLink.height,
            }}
            title="https://www.xferrecords.com/"
            aria-label="Visit Xfer Records"
          />

          {/* 6 Main Knobs (CCustomOTTMainKnob) + 6 Value Pill Readouts (#C9D9E4FF) */}
          {MAIN_KNOBS.map((knob) => (
            <div key={knob.id}>
              <MainKnob
                x={knob.x}
                y={knob.y}
                label={knob.name}
                value={params[knob.id]}
                defaultValue={INITIAL_PARAMS[knob.id]}
                spriteSrc={skins.knob?.url || vst3Plugin?.sprites?.knob?.url || '/assets/knob.png'}
                colors={colors}
                onChange={(v) => updateParam(knob.id, v)}
                onInspect={() => setActiveColorSection('mainKnob')}
              />
              <ParamDisplay
                left={knob.dispX}
                top={knob.dispY}
                width={80}
                height={24}
                text={formatParamValue(knob.id, params[knob.id], true)}
                color={colors.mainValueText}
                fontSize={19}
                onClick={() => setActiveColorSection('mainKnob')}
              />
            </div>
          ))}

          {/* 3 Multiband Rows (L / M / H): Gain Readout + Horizontal MyVUMeter + ScreenKnob */}
          {BANDS.map((band, idx) => {
            const { inDb, grDb } = computeBandSignal(band, idx);
            return (
              <div key={band.key}>
                <ParamDisplay
                  left={16}
                  top={band.meterY}
                  width={60}
                  height={52}
                  text="36.0"
                  color={colors.bandGainText}
                  fontSize={19}
                  onClick={() => setActiveColorSection('bandMeter')}
                />
                <BandMeter
                  band={band}
                  thresh={params[band.threshKey]}
                  bypUpwd={params[band.bypUpKey]}
                  bypDnwd={params[band.bypDnKey]}
                  inputDb={inDb}
                  grDb={grDb}
                  colors={colors}
                  onThreshChange={(v) => updateParam(band.threshKey, v)}
                  onToggleUpwd={() => {
                    setParams((prev) => ({ ...prev, [band.bypUpKey]: !prev[band.bypUpKey] }));
                  }}
                  onToggleDnwd={() => {
                    setParams((prev) => ({ ...prev, [band.bypDnKey]: !prev[band.bypDnKey] }));
                  }}
                  onInspect={() => setActiveColorSection('bandMeter')}
                />
                <ScreenKnob
                  x={494}
                  y={band.knobY}
                  label={band.gainName}
                  value={params[band.gainKey]}
                  defaultValue={0.5}
                  ringSrc={skins.knobRing?.url || vst3Plugin?.sprites?.knobRing?.url || '/assets/knob-ring.png'}
                  colors={colors}
                  onChange={(v) => updateParam(band.gainKey, v)}
                  onInspect={() => setActiveColorSection('screenKnob')}
                />
              </div>
            );
          })}

          {/* Bottom-right ResizeView grip (tag 0x22: 552,812,616,876) */}
          <div
            className="ott-hitbox ott-resize-grip"
            style={{
              left: RECTS.resizeGrip.left,
              top: RECTS.resizeGrip.top,
              width: RECTS.resizeGrip.width,
              height: RECTS.resizeGrip.height,
            }}
            title="Drag to resize plugin UI (50% - 200%)"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              setActiveColorSection('other');
              resizeRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                startScale: scale,
              };
              setActiveResize(true);
              document.body.style.cursor = 'nwse-resize';
            }}
          />

          {/* AboutView::draw (0x1801a9340) scale indicator overlay while drag-resizing */}
          {activeResize && (
            <div
              className="ott-resize-badge"
              style={{
                background: hex8ToCss(colors.aboutOverlayBg),
                color: hex8ToCss(colors.aboutOverlayText),
                textShadow: `-2px -2px 0 ${hex8ToCss(colors.aboutOverlayShadow)}`,
              }}
            >
              <span>{`Scale to: ${(scale * 100).toFixed(1)}% (${scaledW}x${scaledH})`}</span>
            </div>
          )}
          </div>
        </div>

        {/* Subtle host toolbar outside the 620x880 plugin frame */}
        <div className="ott-host-bar">
          <button
            type="button"
            className={`ott-host-btn ${activeColorSection ? 'is-on' : ''}`}
            onClick={() => setActiveColorSection((prev) => (prev ? null : 'mainKnob'))}
          >
            Colors: {activeColorSection ? 'OPEN' : 'HIDDEN'}
          </button>
          <button
            type="button"
            className={`ott-host-btn ${signalDemo ? 'is-on' : ''}`}
            onClick={() => setSignalDemo((v) => !v)}
          >
            Signal Demo: {signalDemo ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="ott-host-btn"
            onClick={() => {
              setParams(INITIAL_PARAMS);
              setAboutCycle(0);
            }}
          >
            Reset Defaults
          </button>
          <button
            type="button"
            className={`ott-host-btn ${reottCredit ? 'is-on' : ''}`}
            onClick={() => {
              if (reottCredit) {
                setConfirmNoCreditOpen(true);
              } else {
                setReottCredit(true);
              }
            }}
          >
            Re-OTT Tag: {reottCredit ? 'YES' : 'NO'}
          </button>
          <button
            type="button"
            className={`ott-host-btn ${skinPanelOpen ? 'is-on' : ''}`}
            onClick={() => setSkinPanelOpen((v) => !v)}
          >
            Skin Assets: {skinPanelOpen ? 'OPEN' : 'HIDDEN'}
          </button>
        </div>

        <Vst3Bar
          vst3Plugin={vst3Plugin}
          vst3Error={vst3Error}
          vst3Status={vst3Status}
          compiling={compiling}
          onUpload={handleVst3Upload}
          onClear={handleVst3Clear}
          onDownload={handleDownloadVst3}
        />

        <footer className="ott-site-footer">
          <a
            className="ott-repo-link"
            href="https://github.com/abhis1n/Re-OTT"
            target="_blank"
            rel="noreferrer"
            aria-label="Re-OTT GitHub repository"
          >
            <svg
              viewBox="0 0 16 16"
              width={16}
              height={16}
              fill="currentColor"
              aria-hidden="true"
              className="ott-repo-icon"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            <span>/Re-OTT</span>
          </a>
        </footer>
      </div>

      <SkinPanel
        open={skinPanelOpen}
        skins={skins}
        vst3Sprites={vst3Plugin?.sprites}
        vst3Name={vst3Plugin?.name}
        onUpload={handleSkinUpload}
        onReset={handleSkinReset}
        onResetAll={handleSkinResetAll}
        onClose={() => setSkinPanelOpen(false)}
      />
      </div>

      {confirmNoCreditOpen && (
        <div
          className="ott-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reott-confirm-text"
          onClick={() => setConfirmNoCreditOpen(false)}
        >
          <div className="ott-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <p id="reott-confirm-text" className="ott-confirm-text">
              Are you sure? :(
            </p>
            <div className="ott-confirm-actions">
              <button
                type="button"
                className="ott-host-btn ott-confirm-yes-btn"
                onClick={() => {
                  setReottCredit(false);
                  setConfirmNoCreditOpen(false);
                }}
              >
                Yes
              </button>
              <button
                type="button"
                className="ott-host-btn ott-skin-upload-btn"
                onClick={() => setConfirmNoCreditOpen(false)}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
