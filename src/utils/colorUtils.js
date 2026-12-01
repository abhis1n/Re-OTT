/**
 * Utilities for #RRGGBBAA color parsing, formatting, and CSS conversion.
 */

export function parseHex8(value) {
  const match = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(value ?? '').trim());
  if (!match) {
    return {
      r: 0,
      g: 0,
      b: 0,
      a: 255,
      hex6: '#000000',
      alphaHex: 'FF',
      hex8: '#000000FF',
    };
  }
  const rgb = match[1].toUpperCase();
  const alphaHex = (match[2] ?? 'FF').toUpperCase();
  const r = Number.parseInt(rgb.slice(0, 2), 16);
  const g = Number.parseInt(rgb.slice(2, 4), 16);
  const b = Number.parseInt(rgb.slice(4, 6), 16);
  const a = Number.parseInt(alphaHex, 16);
  return {
    r,
    g,
    b,
    a,
    hex6: `#${rgb.toLowerCase()}`,
    alphaHex,
    hex8: `#${rgb}${alphaHex}`,
  };
}

export function buildHex8(hex6, alphaByte) {
  const cleanRgb = String(hex6 ?? '#000000')
    .replace('#', '')
    .slice(0, 6)
    .padEnd(6, '0')
    .toUpperCase();
  const clamped = Math.max(0, Math.min(255, Math.round(Number(alphaByte) || 0)));
  const alphaHex = clamped.toString(16).padStart(2, '0').toUpperCase();
  return `#${cleanRgb}${alphaHex}`;
}

export function normalizeHex8(input) {
  const match = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(input ?? '').trim());
  if (!match) return null;
  return `#${match[1].toUpperCase()}${(match[2] ?? 'FF').toUpperCase()}`;
}

export function hex8ToCss(value) {
  const { r, g, b, a } = parseHex8(value);
  const alpha = Number((a / 255).toFixed(4));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function serializeColorsJson(colors, keys) {
  const ordered = {};
  for (const key of keys) {
    if (colors[key] !== undefined) {
      ordered[key] = parseHex8(colors[key]).hex8;
    }
  }
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

export function parseColorsJson(jsonText, validKeys) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON syntax in color preset file.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Color JSON must be an object mapping color keys to hex values.');
  }

  const source =
    parsed.colors && typeof parsed.colors === 'object' && !Array.isArray(parsed.colors)
      ? parsed.colors
      : parsed;

  const updates = {};
  for (const key of validKeys) {
    if (!(key in source)) continue;
    const normalized = normalizeHex8(source[key]);
    if (!normalized) {
      throw new Error(`Invalid hex color for "${key}": expected #RRGGBB or #RRGGBBAA.`);
    }
    updates[key] = normalized;
  }

  if (Object.keys(updates).length === 0) {
    throw new Error('No recognized Element Colors keys found in JSON.');
  }

  return updates;
}
