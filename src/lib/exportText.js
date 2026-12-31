// "Copy as text" for My year: a plain-text plan that pastes cleanly into
// an email, a note or a chat. Pure (callers pass already-formatted pieces), so
// it can be run from Node.
//
//   rows:  [{ range: 'Jan to Mar', len, city, country, schengen, score, cost: '$1,840' }]
//   open:  ['Nov', 'Dec'] (months with no stay)
//   lines: summary lines (totals, Schengen, longest in one country), in order;
//          empty ones are left out
export function itineraryText({ title, subtitle, rows, open = [], lines = [], url }) {
  const width = Math.max(4, ...rows.map((r) => r.range.length));
  const out = [title, subtitle, ''];
  for (const r of rows) {
    const where = `${r.city}, ${r.country}${r.schengen ? ' ◆' : ''}`;
    out.push(`${r.range.padEnd(width)}  ${where} · ${r.len} mo · Score ${r.score} · ${r.cost}/mo`);
  }
  if (open.length) out.push(`${'Open'.padEnd(width)}  ${open.join(', ')}`);
  out.push('', ...lines.filter(Boolean));
  if (url) out.push('', url);
  return out.join('\n');
}

// Words for the plan's Schengen verdict (see schengen.js), or '' when the plan
// has no Schengen stay or the Schengen warning is off (`on` = stayLimits().schengen).
export function schengenLine(sch, on = true) {
  if (!on || !sch?.anySchengen) return '';
  const window = String(sch.window ?? '').replace(/\s*–\s*/g, ' to ');
  sch = { ...sch, window };
  const lead = 'Schengen 90/180 (◆ stays):';
  if (sch.breach) return `${lead} over the limit by ${sch.over} days in ${sch.window}`;
  if (sch.caution) {
    return `${lead} tight, ${sch.worst} of 90 days in ${sch.window}. Leave ${sch.over} ${sch.over === 1 ? 'day' : 'days'} early`;
  }
  if (sch.atLimit) return `${lead} at the limit, 90 of 90 days in ${sch.window}`;
  return `${lead} within the limit, ${sch.remaining} of 90 days left in the tightest window (${sch.window})`;
}

// Longest time in one country, or '' when the 183-day warning is off
// (`on` = stayLimits().residency) or the plan is empty. cty: countryCheck().
export function countryLine(cty, on = true) {
  if (!on || !cty?.top) return '';
  const over = cty.state === 'over' ? ' (183 or more, a common mark for tax residency)' : '';
  return `Longest in one country: ${cty.top.country}, ${cty.top.days} days${over}`;
}
