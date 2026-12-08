// The one definition of safety levels. Everything that names or colours a
// safety level reads it from here; the bands themselves live in the baked
// settings (settings.safety_bands, highest floor first).
import { settings } from './data.svelte.js';

export const SAFETY_BANDS = [...(settings.safety_bands ?? [])].sort((a, b) => b.min - a.min);

// The band a score falls in.
export function safetyBand(score) {
  const s = Number(score);
  if (!Number.isFinite(s)) return null;
  return SAFETY_BANDS.find((b) => s >= b.min) ?? SAFETY_BANDS[SAFETY_BANDS.length - 1] ?? null;
}

export const safetyLabel = (score) => safetyBand(score)?.label ?? '';

// Thresholds for "this level or better" filters, loosest first, without the
// bottom band (everything passes it).
export const SAFETY_THRESHOLDS = SAFETY_BANDS.filter((b) => b.min > 0)
  .sort((a, b) => a.min - b.min)
  .map((b) => ({ v: b.min, label: b.label }));

// Menu text: "Fairly safe or better (68+)"; the top band reads "Very safe (88+)".
export function safetyOptionLabel(o) {
  return o.v === SAFETY_BANDS[0]?.min ? `${o.label} (${o.v}+)` : `${o.label} or better (${o.v}+)`;
}

export const SAFETY_FILTER_OPTIONS = SAFETY_THRESHOLDS.map((o) => ({ v: o.v, label: safetyOptionLabel(o) }));

// Saved or URL values from the old 58 / 70 menus, and any free number, snap
// down to the nearest offered band so a saved filter never gets stricter.
const LEGACY = { 58: 55, 70: 68 };
export function snapSafetyFloor(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return null;
  const v = LEGACY[x] ?? x;
  const all = SAFETY_THRESHOLDS.map((o) => o.v);
  return all.reduce((r, t) => (t <= v ? t : r), null);
}
