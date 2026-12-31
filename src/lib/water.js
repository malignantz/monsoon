// Sea temperature helpers for the UI. Pure functions, no Svelte, no imports.
//
// Data (scripts/sea_temp.py -> scripts/split-data.mjs): sea swim cities carry
// city.swim.water = { c: [12 monthly means in °C, Jan..Dec] } in the core
// bundle, or null when no sea cell is close enough to the beach. Lakes, rivers,
// cenotes and cities without a swim tag have no water numbers at all. Where the
// numbers come from is in the detail layer as city.prov.water.
// Display only: sea temperature never enters a score.

const C_TO_F = (c) => (c * 9) / 5 + 32;

// Below this the UI says "under 5°C" rather than a number.
export const WATER_FLOOR_C = 5;

// Bands, lower bound inclusive, in °C.
export const WATER_BANDS = [
  { id: 'cold', label: 'Cold', min: -Infinity },
  { id: 'bracing', label: 'Bracing', min: 16 },
  { id: 'cool', label: 'Cool', min: 18 },
  { id: 'comfortable', label: 'Comfortable', min: 20 },
  { id: 'warm', label: 'Warm', min: 25 },
  { id: 'bath', label: 'Bath-warm', min: 29 }
];

// The 12 monthly values (Jan..Dec, °C) or null.
export function waterYear(city) {
  const c = city?.swim?.water?.c;
  return Array.isArray(c) && c.length === 12 && c.every((x) => typeof x === 'number' && Number.isFinite(x)) ? c : null;
}

// One month's value in °C (monthIndex0: 0 = January), or null.
export function waterC(city, monthIndex0) {
  const y = waterYear(city);
  if (!y || !Number.isInteger(monthIndex0) || monthIndex0 < 0 || monthIndex0 > 11) return null;
  return y[monthIndex0];
}

// {id, label} for a temperature in °C: under 16 Cold, 16–17 Bracing, 18–19
// Cool, 20–24 Comfortable, 25–28 Warm, 29+ Bath-warm. Decided from the whole
// degrees people see, so 17.9 (shown as 18°C) is Cool. null for no value.
export function waterBand(c) {
  if (typeof c !== 'number' || !Number.isFinite(c)) return null;
  const shown = Math.round(c);
  let band = WATER_BANDS[0];
  for (const b of WATER_BANDS) if (shown >= b.min) band = b;
  return { id: band.id, label: band.label };
}

// "24°C" or "75°F" in whole degrees; "under 5°C" / "under 41°F" below 5 °C.
// units: 'C' or 'F' (anything else is treated as 'C'). '' for no value.
export function formatWater(c, units = 'C') {
  if (typeof c !== 'number' || !Number.isFinite(c)) return '';
  const f = units === 'F';
  if (c < WATER_FLOOR_C) return f ? `under ${Math.round(C_TO_F(WATER_FLOOR_C))}°F` : `under ${WATER_FLOOR_C}°C`;
  return f ? `${Math.round(C_TO_F(c))}°F` : `${Math.round(c)}°C`;
}
