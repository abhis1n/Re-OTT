# Re-OTT

**Re-OTT: Recolor and reskin your OTT plugin in the browser.**

> **Compatibility Note:** Re-OTT is **only for VST3** right now (`OTT.vst3`). Support for a VST2 version may be implemented later.

## Overview

Re-OTT reproduces the Xfer OTT (`OTT.vst3`) UI inside a React + Vite web application using the plugin's extracted sprite assets, embedded `Roboto Condensed Bold` font, layout coordinates, and vector drawing logic for knobs, band compression meters, and parameter readouts.

## Development

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Build the production bundle to `dist/`
- `npm run lint` — Run Oxlint checks
