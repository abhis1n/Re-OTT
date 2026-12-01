// Coordinates, formatting, colors, and defaults recovered from OTT.vst3 disassembly.

export const BASE_WIDTH = 620;
export const BASE_HEIGHT = 880;
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2.0;

export const SCALE_PRESETS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

export const COLORS = {
  titleText: '#22272BFF',
  mainValueText: '#C9D9E4FF',
  bandGainText: '#C9E4E3FF',
  meterInactive: '#0000004C',
  meterUpward: '#A9927B99',
  meterDownward: '#53A05C99',
  meterBypassed: '#FFFFFF10',
  meterOutBar: '#FFDE00FF',
  meterInBar: '#FFFFFFFF',
  knobShadowFar: '#0F10102C',
  knobShadowNear: '#0F1010BC',
  knobPointer: '#E6E7E9FF',
  screenKnob: '#D0FFEB8A',
  resizeOverlayBg: '#7F7F7FFF',
  resizeOverlayShadow: '#000000FF',
  resizeOverlayText: '#30BDFFFF',
};

export const COLOR_SECTIONS = [
  {
    id: 'mainKnob',
    label: 'Main Knob',
    description: '3 pointer/shadow stroke layers and readout text',
    items: [
      { key: 'knobPointer', label: 'Pointer Highlight', hint: 'Top 4px indicator stroke' },
      { key: 'knobShadowNear', label: 'Inner Shadow', hint: 'Mid 5px drop shadow' },
      { key: 'knobShadowFar', label: 'Outer Shadow', hint: 'Bottom 5px soft shadow' },
      { key: 'mainValueText', label: 'Value Text', hint: '6 main knob readouts' },
    ],
  },
  {
    id: 'bandMeter',
    label: 'Band Meter',
    description: 'Upward/downward bands, level bars, and band text',
    items: [
      { key: 'meterUpward', label: 'Upward Band', hint: 'Left threshold region' },
      { key: 'meterDownward', label: 'Downward Band', hint: 'Right threshold region' },
      { key: 'meterInactive', label: 'Center Inactive', hint: 'Deadzone gap block' },
      { key: 'meterBypassed', label: 'Bypassed Band', hint: 'Muted upward/downward zone' },
      { key: 'meterOutBar', label: 'Output Bar', hint: 'Yellow gain/output bar' },
      { key: 'meterInBar', label: 'Input Marker', hint: 'White peak indicator' },
      { key: 'bandGainText', label: 'Band Text', hint: 'H / M / L numeric readout' },
    ],
  },
  {
    id: 'screenKnob',
    label: 'Screen Knob',
    description: 'H / M / L notched inner circle fill',
    items: [
      { key: 'screenKnob', label: 'Circle Fill', hint: 'Translucent notched body' },
    ],
  },
  {
    id: 'other',
    label: 'Other UI',
    description: 'Header text and resize overlay badge',
    items: [
      { key: 'titleText', label: 'Header / Title Text', hint: 'Top banner readout' },
      { key: 'resizeOverlayText', label: 'Resize Badge Text', hint: 'Drag-resize text' },
      { key: 'resizeOverlayBg', label: 'Resize Badge Fill', hint: 'Drag-resize background' },
      { key: 'resizeOverlayShadow', label: 'Resize Badge Shadow', hint: 'Drag-resize drop shadow' },
    ],
  },
];

export const INITIAL_PARAMS = {
  depth: 1.0,       // tag 0 (0x1802774d0)
  time: 0.5,        // tag 1 (0x1802774d4)
  inGain: 0.5,      // tag 2 (0x1802774d8)
  outGain: 0.5,     // tag 3 (0x1802774dc)
  upwdStrgth: 0.5,  // tag 17 (0x180277514)
  dnwdStrgth: 0.5,  // tag 18 (0x180277518)
  threshL: 0.5,     // tag 5
  threshM: 0.5,     // tag 6
  threshH: 0.5,     // tag 7
  gainL: 0.5,       // tag 8
  gainM: 0.5,       // tag 9
  gainH: 0.5,       // tag 10
  bypUpwdL: false,  // tag 11
  bypUpwdM: false,  // tag 12
  bypUpwdH: false,  // tag 13
  bypDnwdL: false,  // tag 14
  bypDnwdM: false,  // tag 15
  bypDnwdH: false,  // tag 16
};

export const MAIN_KNOBS = [
  { id: 'depth',      name: 'Depth',       x: 60,  y: 180, dispX: 60,  dispY: 304 },
  { id: 'time',       name: 'Time',        x: 200, y: 180, dispX: 200, dispY: 304 },
  { id: 'inGain',     name: 'In Gain',     x: 340, y: 180, dispX: 340, dispY: 304 },
  { id: 'outGain',    name: 'Out Gain',    x: 480, y: 180, dispX: 480, dispY: 304 },
  { id: 'upwdStrgth', name: 'Upwd Strgth', x: 180, y: 700, dispX: 186, dispY: 824 },
  { id: 'dnwdStrgth', name: 'Dnwd Strgth', x: 340, y: 700, dispX: 347, dispY: 824 },
];

// Top-to-bottom visual order: H (y=396/382), M (y=492/478), L (y=588/574)
export const BANDS = [
  {
    key: 'H',
    gainKey: 'gainH',
    gainName: 'Gain H',
    threshKey: 'threshH',
    threshName: 'Thresh H',
    bypUpKey: 'bypUpwdH',
    bypUpName: 'Byp Upwd H',
    bypDnKey: 'bypDnwdH',
    bypDnName: 'Byp Dnwd H',
    meterY: 396,
    knobY: 382,
    baseUpDb: -40.8,
    baseDnDb: -35.5,
  },
  {
    key: 'M',
    gainKey: 'gainM',
    gainName: 'Gain M',
    threshKey: 'threshM',
    threshName: 'Thresh M',
    bypUpKey: 'bypUpwdM',
    bypUpName: 'Byp Upwd M',
    bypDnKey: 'bypDnwdM',
    bypDnName: 'Byp Dnwd M',
    meterY: 492,
    knobY: 478,
    baseUpDb: -41.8,
    baseDnDb: -30.2,
  },
  {
    key: 'L',
    gainKey: 'gainL',
    gainName: 'Gain L',
    threshKey: 'threshL',
    threshName: 'Thresh L',
    bypUpKey: 'bypUpwdL',
    bypUpName: 'Byp Upwd L',
    bypDnKey: 'bypDnwdL',
    bypDnName: 'Byp Dnwd L',
    meterY: 588,
    knobY: 574,
    baseUpDb: -40.8,
    baseDnDb: -33.8,
  },
];

export const RECTS = {
  magnifier: { left: 0, top: 0, width: 64, height: 64 },
  logoClick: { left: 50, top: 0, width: 378, height: 119 },
  titleBar: { left: 50, top: 96, width: 378, height: 23 },
  xferLink: { left: 446, top: 38, width: 132, height: 87 },
  resizeGrip: { left: 552, top: 812, width: 64, height: 64 },
};

const LN_TO_20LOG10 = 8.685889638065037; // 20 / ln(10), 0x1802249d8

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function dbToMeterNorm(db) {
  if (db < -80) return 0;
  if (db > 0) return 1;
  return 1 - db * -0.0125;
}

/**
 * Shifts both upward and downward band thresholds equally in dB so the
 * center inactive gap maintains a fixed span and pixel width.
 */
export function getBandThresholdsDb(band, thresh) {
  const offsetDb = (clamp01(thresh) - 0.5) * 48;
  return {
    upDb: band.baseUpDb + offsetDb,
    dnDb: band.baseDnDb + offsetDb,
  };
}

/**
 * Matches OTTProcessor::getParameterDisplay (0x1801a5360) and getParameterUnit (0x1801a58b0).
 */
export function formatParamValue(id, val, includeUnit = true) {
  if (id === 'depth') {
    const pct = Math.trunc(val * 100 + 0.5);
    return includeUnit ? `${pct}%` : `${pct}`;
  }
  if (id === 'time') {
    const scaled = val <= 0.5 ? 2 * val : (val - 0.5) * 18.0 + 1.0;
    const pct = Math.trunc(scaled * 100 + 0.5);
    return includeUnit ? `${pct}%` : `${pct}`;
  }
  if (id === 'inGain' || id === 'outGain') {
    if (val < 0.001) return includeUnit ? '-48dB' : '-48';
    const lin = val <= 0.5 ? 2 * val : (val - 0.5) * 16.0 + 1.0;
    const db = LN_TO_20LOG10 * Math.log(lin);
    const str = (Math.abs(db) < 0.05 ? 0 : db).toFixed(1);
    return includeUnit ? `${str}dB` : str;
  }
  if (id.startsWith('gain')) {
    const lin = 2 * val;
    if (lin < 0.0005) return includeUnit ? '-infdB' : '-inf';
    const db = LN_TO_20LOG10 * Math.log(lin);
    const str = (Math.abs(db) < 0.05 ? 0 : db).toFixed(1);
    return includeUnit ? `${str}dB` : str;
  }
  if (id.startsWith('thresh') || id === 'upwdStrgth' || id === 'dnwdStrgth') {
    const pct = Math.trunc(val * 200 + 0.5);
    return includeUnit ? `${pct}%` : `${pct}`;
  }
  if (id.startsWith('byp')) {
    return val ? 'BYPASS' : '--';
  }
  return '';
}

export function formatStatusText(name, id, val) {
  return `${name} ${formatParamValue(id, val, true)}`.toUpperCase();
}
