// Bundles the agent Worker with the site's own engine. data.svelte.js uses runes
// and Vite-only imports, so wrangler alone can't build it.
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { splitTravelData } from '../../scripts/split-data.mjs';

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  publicDir: false,
  plugins: [{ name: 'split-travel-data', buildStart: () => void splitTravelData() }, svelte()],
  ssr: { noExternal: true, target: 'webworker' },
  build: {
    ssr: 'workers/agent/worker.js',
    outDir: 'workers/agent/dist',
    emptyOutDir: true,
    rollupOptions: { external: [/^node:/], output: { entryFileNames: 'worker.mjs', inlineDynamicImports: true } }
  }
});
