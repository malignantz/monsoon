// The one place that turns a Score into its colour (pure, no runes, so Node
// tests and the static SEO build can import it).
//
// People see the Score rounded to a whole number, so the colour, its word and
// the Score filter are all decided from that rounded number: a city shown as
// "85" is always "great" and always passes "Score at least: great 85+".
// Colour keys match the band-* CSS classes: great | good | ok | bad.

export const roundScore = (q) => Math.round(Number(q) || 0);

export function bandOf(q) {
  const s = roundScore(q);
  if (s >= 85) return 'great';
  if (s >= 75) return 'good';
  if (s >= 65) return 'ok';
  return 'bad';
}

// Great or good.
export const isGood = (q) => roundScore(q) >= 75;

// The Score filter's test: the shown (rounded) Score is at least `min`.
export const scoreAtLeast = (q, min) => roundScore(q) >= min;
