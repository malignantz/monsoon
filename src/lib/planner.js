// The budget and rain steps the filter registry (filters.svelte.js) builds on,
// shared by Cities and My year. Everything else about filters lives in the
// registry; the old saved My year shape moves over through filterMigration.js.

// Budget caps (USD a month) scale with party size (the displayed cost figure is
// one person or two). Raised with the month-long Airbnb rent (December 2026) so
// the steps still split the list: in February they keep 40 to 109 of 121
// cities for one person.
export const COST_OPTIONS = {
  solo: [2000, 2500, 3000, 3500, 4000],
  couple: [2500, 3000, 3500, 4000, 4500, 5000]
};

// maxRain caps the rainy days a kept month may have; listed loosest (heavy) to
// strictest (light), roughly the 75th / 50th / 25th percentile.
export const RAIN_OPTIONS = [
  { v: 12, label: 'Avoid heavy rain (≤12 d/mo)' },
  { v: 8, label: 'Avoid moderate rain (≤8 d/mo)' },
  { v: 4, label: 'Only light rain (≤4 d/mo)' }
];
