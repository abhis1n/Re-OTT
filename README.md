# Re-OTT

**Re-OTT: Recolor and reskin your OTT plugin in the browser.**

**Live App:** https://re-ott.vercel.app/

> **Compatibility:** Works for **Xfer OTT v1.37 VST3 (Windows x64 `OTT.vst3`) only**. Other versions and VST2 are not supported right now (VST2 support may be added later).

## What It Does

- **Upload `OTT.vst3`** directly in your browser (all processing happens locally on your machine).
- **Customize Colors (RGBA)** with live preview for Main Knobs, Band Meters, Screen Knobs, and UI text, including alpha transparency.
- **Swap PNG Sprites** (`background.png`, `knob-ring.png`, `knob.png`) by uploading or dragging PNG files onto the Skin Assets slots.
- **Download `.vst3`** compiles your color edits, PNG replacements, and optional Re-OTT header tag back into a ready-to-use `.vst3` file.

## Ownership & Disclaimer

**OTT** (`OTT.vst3`), including its name, design, logos, and original artwork, is owned by **Xfer Records** and remains their property. Re-OTT is an independent, unofficial reskinning tool and is not affiliated with or endorsed by Xfer Records. You must supply your own copy of `OTT.vst3`.

## Credits

- **Xfer Records** — Creators and copyright owners of OTT ([xferrecords.com](https://www.xferrecords.com/))
- **REA (Reverse Engineer Anything)** — Used to analyze `OTT.vst3` rendering, color offsets, and PE resource layout

## Run Locally

```bash
npm install
npm run dev
```

- `npm run dev` — Start the Vite dev server
- `npm run build` — Build to `dist/`
- `npm run lint` — Run Oxlint checks
