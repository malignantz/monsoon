<script>
  // The quiet "Good value" tag (goodValue.js): outlined, no fill, so it never
  // competes with the Score badge. The title and the screen-reader text give
  // the rule in one sentence. A mark, never a number.
  import { GOOD_VALUE, GOOD_VALUE_RULE } from './goodValue.js';

  let { label = GOOD_VALUE } = $props();
</script>

<span class="gv" title={GOOD_VALUE_RULE}>{label}<span class="sr-only">. {GOOD_VALUE_RULE.replace(/^Good value: /, 'That is ')}</span></span>

<style>
  /* relative: holds the screen-reader text inside any scrolling table. */
  .gv {
    position: relative;
    display: inline-block;
    padding: 1px 7px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    font: 600 11.5px/1.45 var(--sans);
    letter-spacing: 0.01em;
    white-space: nowrap;
    vertical-align: 1px;
  }
</style>
