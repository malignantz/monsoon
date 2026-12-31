// Named places for the Where menu. Pure (no runes), so node tests import it
// directly; filters.svelte.js re-exports it.
//
// A place is a set of the region names the data already uses, and the Regions
// filter still stores region names and writes their slugs to `region=` in the
// URL, so links made before places existed open unchanged. Ported from the
// 2026-12-25 home design (design-lab/final/app.js).

// `sub` marks a place that sits inside the one above it (indented in a menu).
export const PLACES = [
  { id: 'anywhere', label: 'Anywhere', regions: [] },
  { id: 'europe', label: 'Europe', regions: ['S Europe', 'E Europe', 'W Europe', 'N Europe'] },
  { id: 's-europe', label: 'Southern Europe', regions: ['S Europe'], sub: true },
  { id: 'e-europe', label: 'Central and Eastern Europe', regions: ['E Europe'], sub: true },
  { id: 'nw-europe', label: 'Western and Northern Europe', regions: ['W Europe', 'N Europe'], sub: true },
  { id: 'se-asia', label: 'Southeast Asia', regions: ['SE Asia'] },
  { id: 'e-asia', label: 'East Asia', regions: ['E Asia'] },
  { id: 'turkey-central-asia', label: 'Turkey and Central Asia', regions: ['W Asia', 'Central Asia'] },
  { id: 'latin-america', label: 'Latin America', regions: ['LATAM', 'S America'] },
  { id: 'africa', label: 'Africa', regions: ['Africa'] },
  { id: 'oceania', label: 'Australia and New Zealand', regions: ['Oceania'] },
  { id: 'canada', label: 'Canada', regions: ['N America'] }
];

// Plain names for single regions that are not a place of their own (a link
// can still pick one, e.g. region=w-europe).
export const REGION_NAMES = {
  'SE Asia': 'Southeast Asia',
  'E Asia': 'East Asia',
  'W Asia': 'Turkey',
  'Central Asia': 'Central Asia',
  'E Europe': 'Central and Eastern Europe',
  'S Europe': 'Southern Europe',
  'W Europe': 'Western Europe',
  'N Europe': 'Northern Europe',
  LATAM: 'Mexico and Central America',
  'S America': 'South America',
  Africa: 'Africa',
  Oceania: 'Australia and New Zealand',
  'N America': 'Canada'
};

export const regionName = (r) => REGION_NAMES[r] ?? r;

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// The place whose regions are exactly `regions` (order-free), else null. An
// empty list (or every region in `all`) is Anywhere. Regions the data does not
// have are ignored on both sides, so a place keeps matching if one empties.
export function placeOf(regions, all = null) {
  const have = (list) => (all ? list.filter((r) => all.includes(r)) : list);
  const v = have(Array.isArray(regions) ? regions : []);
  if (!v.length || (all && v.length === all.length)) return PLACES[0];
  return PLACES.find((p) => p.regions.length && sameSet(have(p.regions), v)) ?? null;
}

// "Anywhere", the place's name, a single region's plain name, or "Several places".
export function placeLabel(regions, all = null) {
  const p = placeOf(regions, all);
  if (p) return p.label;
  const v = Array.isArray(regions) ? regions : [];
  return v.length === 1 ? regionName(v[0]) : 'Several places';
}

// The Regions filter value for a place id (unknown ids mean Anywhere). Keeps
// only regions in `all` when given, in that list's order.
export function regionsForPlace(id, all = null) {
  const p = PLACES.find((x) => x.id === id) ?? PLACES[0];
  return all ? all.filter((r) => p.regions.includes(r)) : [...p.regions];
}
