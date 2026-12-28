// Text of the private inputs, for the leak checks: leak-check.mjs (static pages)
// and scripts/check-agent.mjs (agent API answers). leak-check.mjs lists the sources.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const MIN = 16; // shorter strings ("estimated", "home cooking") are too generic to be evidence of a leak

// Map of private text -> where it came from.
export function privateMarkers() {
  const markers = new Map();
  const add = (s, from) => {
    if (typeof s !== 'string') return;
    const t = s.trim();
    if (t.length >= MIN && !/^https?:\/\//.test(t)) markers.set(t, from);
  };
  const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

  const evDir = join(root, 'data/cost-evidence');
  if (existsSync(evDir)) {
    for (const f of readdirSync(evDir)) {
      if (!f.endsWith('.json')) continue;
      const j = readJson(join(evDir, f));
      for (const c of Object.values(j.components ?? {})) add(c?.note, `cost-evidence/${f} note`);
      for (const e of j.evidence ?? []) {
        add(e?.quote, `cost-evidence/${f} evidence quote`);
        add(e?.claim, `cost-evidence/${f} evidence claim`);
        add(e?.note, `cost-evidence/${f} evidence note`);
      }
      add(j.accomSeasonality?._doc, `cost-evidence/${f} _doc`);
    }
  }

  const safetyPath = join(root, 'data/safety-inputs.json');
  if (existsSync(safetyPath)) {
    for (const [city, v] of Object.entries(readJson(safetyPath))) {
      if (!v || typeof v !== 'object') continue;
      for (const k of ['propertyNote', 'womensSafetyNote', 'touristRationale']) add(v[k], `safety-inputs ${city}.${k}`);
      add(v._audit?.note, `safety-inputs ${city}._audit.note`);
    }
  }

  // Per-city inputs for cities added through scripts/add_city.py: the editorial
  // rationale, research notes and source quotes are private like safety-inputs.
  const citiesDir = join(root, 'data/cities');
  if (existsSync(citiesDir)) {
    for (const f of readdirSync(citiesDir)) {
      if (!f.endsWith('.json') || f.startsWith('_')) continue;
      const j = readJson(join(citiesDir, f));
      const sf = j.safety ?? {};
      for (const k of ['propertyNote', 'womensSafetyNote', 'touristRationale']) add(sf[k], `cities/${f} safety.${k}`);
      for (const [k, v] of Object.entries(sf.rationale ?? {})) add(v, `cities/${f} safety.rationale.${k}`);
      add(j.researchNotes, `cities/${f} researchNotes`);
      add(j.season?.rationale, `cities/${f} season.rationale`);
      add(j.english?.rationale, `cities/${f} english.rationale`);
      add(j.climateAir?.notes, `cities/${f} climateAir.notes`);
      const sources = [
        ...(sf.consulted ?? []), ...(j.visaSources ?? []), ...(j.english?.sources ?? []), ...(j.season?.sources ?? []),
        ...(j.hazards ?? []).map((h) => h.source), ...(j.events ?? []).map((e) => e.source), j.swim?.source
      ];
      for (const s of sources) {
        add(s?.quote, `cities/${f} source quote`);
        add(s?.note, `cities/${f} source note`);
      }
    }
  }

  const tdPath = join(root, 'data/travel-data.json');
  if (existsSync(tdPath)) {
    for (const c of readJson(tdPath).cities ?? []) {
      add(c.safety?.note, `travel-data ${c.name} safety.note`);
      add(c.safety?.crime?.note, `travel-data ${c.name} safety.crime.note`);
      add(c.safety?.visitor?.rationale, `travel-data ${c.name} safety.visitor.rationale`);
    }
  }
  return markers;
}
