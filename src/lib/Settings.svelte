<script>
  // The Settings panel. Every change applies at once and is saved at once
  // (saveSettings on each change), so there is no Save button. Five groups, in
  // the order of plan §7: who is traveling, display, scores, stay limits,
  // swimming. Only "Include women's safety" changes a Score.
  //
  // prefs.passport is stored but not shown: it drives nothing a visitor can see.
  import { prefs, saveSettings } from './data.svelte.js';
  import { syncStayLimitFilters } from './filters.svelte.js';
  import { CURRENCIES, ratesAsOfLabel } from './currency.js';
  import { THEMES, applyTheme } from './theme.js';
  import { focusTrap } from './focusTrap.js';

  let { onclose } = $props();

  const BRAND_BANDS = ['ok', 'ok', 'good', 'good', 'good', 'great', 'great', 'good', 'good', 'good', 'ok', 'ok'];

  const PARTY = [
    { key: 'solo', label: 'One person' },
    { key: 'couple', label: 'Two people' }
  ];
  const UNITS = [
    { key: 'C', label: '°C', name: 'Celsius' },
    { key: 'F', label: '°F', name: 'Fahrenheit' }
  ];

  // The four switches: [prefs field, title, note].
  const SWITCHES = {
    womensSafety: {
      title: "Include women's safety",
      note: "Blends a women's street-safety estimate into every safety score."
    },
    schengenWarn: {
      title: 'Schengen 90/180 warning',
      note: 'Warn me when a plan has more than 90 days in the Schengen area in any 180 days. Turn off if you have an EU passport or residence permit.'
    },
    residencyWarn: {
      title: '183 days in one country',
      note: 'Warn me when a plan puts 183 days or more in one country, the usual mark for tax residency.'
    },
    swim: {
      title: 'Show swimming and sea temperature',
      note: 'Adds swim marks and sea temperature to cities and plans.'
    }
  };

  function set(field, value) {
    prefs[field] = value;
    if (field === 'theme') applyTheme(value);
    saveSettings();
    if (field === 'schengenWarn') syncStayLimitFilters();
  }

  const toggle = (field) => set(field, !prefs[field]);
</script>

{#snippet seg(field, options, label, extraClass = '')}
  <div class="seg {extraClass}" role="group" aria-label={label}>
    {#each options as o (o.key)}
      <button
        type="button"
        class:on={prefs[field] === o.key}
        aria-pressed={prefs[field] === o.key}
        aria-label={o.name}
        title={o.name}
        onclick={() => set(field, o.key)}>{o.label}</button>
    {/each}
  </div>
{/snippet}

{#snippet sw(field)}
  {@const s = SWITCHES[field]}
  <button
    type="button"
    class="switchrow"
    role="switch"
    aria-checked={!!prefs[field]}
    aria-labelledby="set-{field}-t"
    aria-describedby="set-{field}-n"
    onclick={() => toggle(field)}
  >
    <span class="switchtext">
      <span class="swtitle" id="set-{field}-t">{s.title}</span>
      <span class="swnote" id="set-{field}-n">{s.note}</span>
    </span>
    <span class="switch" class:on={prefs[field]} aria-hidden="true"><span class="knob"></span></span>
  </button>
{/snippet}

<div class="scrim">
  <button type="button" class="scrim-back" aria-label="Close settings" tabindex="-1" onclick={onclose}></button>
  <div class="card" role="dialog" aria-modal="true" aria-labelledby="settings-h" tabindex="-1" use:focusTrap={{ onescape: onclose }}>
    <button type="button" class="x" onclick={onclose} aria-label="Close settings">×</button>

    <header class="head">
      <span class="mark" aria-hidden="true">
        {#each BRAND_BANDS as b}<span class="bcell band-{b}"></span>{/each}
      </span>
      <h1 id="settings-h">Settings</h1>
      <p class="lede">Changes apply at once and are saved on this device.</p>
    </header>

    <section class="group" aria-labelledby="g-party">
      <h2 id="g-party">Who is traveling</h2>
      <p class="gnote">Sets which prices you see.</p>
      {@render seg('party', PARTY.map((p) => ({ ...p, name: p.label })), 'Who is traveling', 'seg-wide')}
    </section>

    <section class="group" aria-labelledby="g-display">
      <h2 id="g-display">Display</h2>
      <p class="gnote">These change how things look. They never change scores.</p>

      <div class="field">
        <span class="flabel" id="f-units">Temperature</span>
        {@render seg('units', UNITS, 'Temperature')}
      </div>

      <div class="field">
        <span class="flabel">Currency</span>
        {@render seg('currency', CURRENCIES.map((c) => ({ key: c.code, label: c.code, name: c.label })), 'Currency', 'seg-cur')}
        <p class="fnote">Prices are researched in US dollars. Other currencies are estimates at ECB rates of {ratesAsOfLabel()}.</p>
      </div>

      <div class="field">
        <span class="flabel">Appearance</span>
        {@render seg('theme', THEMES.map((t) => ({ ...t, name: t.label })), 'Appearance', 'seg-wide')}
        <p class="fnote">System follows your device. Printing always uses the light page.</p>
      </div>
    </section>

    <section class="group" aria-labelledby="g-scores">
      <h2 id="g-scores">Scores</h2>
      <p class="gnote">The only setting that changes scores.</p>
      {@render sw('womensSafety')}
    </section>

    <section class="group" aria-labelledby="g-limits">
      <h2 id="g-limits">Stay limits</h2>
      <p class="gnote">Warnings in My year. They never hide a city or change a Score.</p>
      {@render sw('schengenWarn')}
      {@render sw('residencyWarn')}
    </section>

    <section class="group" aria-labelledby="g-swim">
      <h2 id="g-swim">Swimming</h2>
      <p class="gnote">For people who plan around the beach.</p>
      {@render sw('swim')}
    </section>

    <footer class="foot">
      <button type="button" class="cta" onclick={onclose}>Done</button>
    </footer>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: var(--scrim);
    z-index: 60;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 4vh 16px;
  }

  .scrim-back {
    position: fixed;
    inset: 0;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    cursor: default;
  }

  .card {
    position: relative;
    z-index: 1;
    max-width: 540px;
    margin: 0 auto;
    background: var(--paper);
    border-radius: 18px;
    border: 1px solid var(--line);
    padding: 26px 28px 20px;
    outline: none;
  }

  .x {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
  }

  .x:hover { color: var(--ink); background: var(--paper-2); }

  .head { margin-bottom: 14px; padding-right: 40px; }

  .mark {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 2px;
    width: 132px;
    margin-bottom: 12px;
  }

  .bcell { height: 6px; border-radius: 2px; }
  .bcell.band-great { background: var(--band-great); }
  .bcell.band-good { background: var(--band-good); }
  .bcell.band-ok { background: var(--band-ok); }
  .bcell.band-bad { background: var(--band-bad); }

  h1 {
    font-size: clamp(26px, 5vw, 34px);
    font-weight: 600;
    letter-spacing: -0.01em;
    margin: 2px 0 0;
  }

  .lede {
    font-family: var(--display);
    font-style: italic;
    font-size: 15px;
    color: var(--ink-2);
    margin: 8px 0 0;
    line-height: 1.5;
  }

  .group {
    padding: 16px 0;
    border-top: 1px solid var(--line-soft);
  }

  h2 {
    font-family: var(--sans);
    font-size: 15px;
    font-weight: 650;
    color: var(--ink);
    margin: 0;
  }

  .gnote {
    font-size: 12.5px;
    color: var(--ink-3);
    margin: 3px 0 0;
    line-height: 1.45;
  }

  .field { margin-top: 14px; }

  .flabel {
    display: block;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .fnote {
    font-size: 12px;
    color: var(--ink-3);
    margin: 7px 0 0;
    line-height: 1.45;
  }

  .seg {
    display: inline-flex;
    align-items: stretch;
    max-width: 100%;
    margin-top: 8px;
    border: 1px solid var(--line);
    border-radius: 999px;
    overflow: hidden;
    background: var(--card);
  }

  .seg button {
    border: none;
    background: none;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink-2);
    padding: 0 20px;
    height: 44px;
    min-width: 44px;
    cursor: pointer;
  }

  .seg-cur button { padding: 0 13px; }

  .seg button:hover { color: var(--ink); background: var(--paper-2); }

  .seg button.on {
    background: var(--ink);
    color: var(--paper);
  }

  .seg button:focus-visible {
    outline: 2px solid var(--terra);
    outline-offset: -3px;
  }

  .switchrow {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    width: 100%;
    min-height: 44px;
    margin-top: 10px;
    background: none;
    border: none;
    border-radius: 10px;
    padding: 6px 0;
    text-align: left;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .switchrow:focus-visible {
    outline: 2px solid var(--terra);
    outline-offset: 3px;
  }

  .switchtext { flex: 1; min-width: 0; }

  .swtitle {
    display: block;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }

  .swnote {
    display: block;
    font-size: 12.5px;
    color: var(--ink-3);
    margin-top: 3px;
    line-height: 1.45;
  }

  .switch {
    flex: none;
    position: relative;
    width: 46px;
    height: 26px;
    border-radius: 999px;
    background: var(--paper-3);
    border: 1px solid var(--line);
    transition: background 0.18s ease, border-color 0.18s ease;
    margin-top: 1px;
  }

  .switch.on {
    background: var(--terra);
    border-color: var(--terra);
  }

  .knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--knob);
    box-shadow: 0 1px 2px rgb(var(--shade-rgb) / 0.3);
    transition: transform 0.18s ease;
  }

  .switch.on .knob { transform: translateX(20px); background: var(--knob-on); }

  .foot {
    padding-top: 15px;
    border-top: 1px solid var(--line-soft);
  }

  .cta {
    width: 100%;
    height: 44px;
    border: none;
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font-family: var(--sans);
    font-size: 14.5px;
    font-weight: 600;
    transition: background 0.15s ease;
    cursor: pointer;
  }

  .cta:hover { background: var(--terra-deep); }

  @media (prefers-reduced-motion: reduce) {
    .switch, .knob { transition: none; }
  }

  /* Phones: the panel fills the screen and the long button rows share the
     width evenly, so nothing scrolls sideways at 320px. */
  @media (max-width: 560px) {
    .scrim { padding: 0; }
    .card {
      min-height: 100%;
      border-radius: 0;
      border-left: none;
      border-right: none;
      padding: 22px 16px 18px;
    }
    .seg-wide, .seg-cur { display: flex; width: 100%; }
    .seg-wide button, .seg-cur button { flex: 1 1 0; min-width: 0; padding: 0 4px; }
  }
</style>
