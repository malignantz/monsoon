// The standard words about the Score, shared by every screen so they never drift.
// Pure strings; no Svelte.

// The three lines behind every "What is this?" next to a score.
export const SCORE_HELP_TITLE = 'What the Score means';
export const SCORE_HELP = [
  'A Score out of 100 for living in this city in this month: weather, safety, air, crowds and festivals.',
  'It is the same for everyone. Filters only hide cities. They never change a Score.',
  "One setting changes it: Include women's safety."
];

// The colours, in the order they are drawn.
export const SCORE_COLOURS = [
  { band: 'great', word: 'great', range: '85 and up' },
  { band: 'good', word: 'good', range: '75 to 84' },
  { band: 'ok', word: 'okay', range: '65 to 74' },
  { band: 'bad', word: 'poor', range: 'under 65' }
];

// The removable tag shown on Cities and My year while the setting is on.
export const WOMENS_SAFETY_TAG = "Scores include women's safety";

// The first-visit intro (Cities). Dismissed with "Got it".
export const INTRO_LINES = [
  'Pick a month.',
  'Green cities are good that month. The number is a Score out of 100.',
  'Add cities to My year to plan twelve months.'
];
export const INTRO_SEEN_KEY = 'atlas.intro.v1';
