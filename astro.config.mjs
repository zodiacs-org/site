// Pages computed at build time, and by astro dev, read JPL DE440 as the
// server does (src/lib/engine/server-de440.mjs). Astro renders them in this
// process, where the engine, which Vite leaves external to the server bundle,
// is this same module; the browser bundles refuse the pack (browserEngineVite).
import './src/lib/engine/server-de440.mjs';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import mdx from '@astrojs/mdx';
import { natalAspectRoutes } from './scripts/natal-aspects-policy.mjs';
import { localeExpansionRoutes } from './src/lib/locale-expansion/policy.mjs';
import { webAnalyticsEnabled } from './src/lib/web-analytics.mjs';
import { registryResearchWithheld } from './scripts/registry-research-withheld.mjs';
import { tarotRoute } from './scripts/tarot-route.mjs';
import { browserEngineVite } from './scripts/lib/browser-engine.mjs';

function interactionDirective() {
  return {
    name: 'zodiacs-interaction-directive',
    hooks: {
      'astro:config:setup': ({ addClientDirective }) => {
        addClientDirective({
          name: 'interaction',
          entrypoint: './src/client-directives/interaction.ts',
        });
        addClientDirective({
          name: 'home-returning',
          entrypoint: './src/client-directives/home-returning.ts',
        });
      },
    },
  };
}

function paintedDirective() {
  return {
    name: 'zodiacs-painted-directive',
    hooks: {
      'astro:config:setup': ({ addClientDirective }) => {
        addClientDirective({
          name: 'painted',
          entrypoint: './src/client-directives/painted.ts',
        });
      },
    },
  };
}


// Production enables the window implementation only in its worker build.
// Vite uses the top-level serve plugins for development workers; development
// enables the same full.ts boundary without changing production page builds.
function birthWindowWorkerBoundary({development=false}={}) {
  let enabled=development;
  const marker='import.meta.env.ZODIACS_BIRTH_WINDOW_WORKER';
  return {
    name:'zodiacs-birth-window-worker-boundary',
    enforce:'pre',
    ...(development?{apply:'serve'}:{}),
    buildStart(options) {
      if(development)return;
      const input=options.input;
      const entries=typeof input==='string'?[input]:Array.isArray(input)?input:Object.values(input??{});
      enabled=entries.some(value=>/(?:^|\/)src\/islands\/birth-window\.worker\.ts$/.test(String(value).split('?')[0].replaceAll('\\','/')));
    },
    transform(source,id) {
      if(!enabled||!/(?:^|\/)src\/lib\/engine\/full\.ts$/.test(id.split('?')[0].replaceAll('\\','/')))return;
      if(source.split(marker).length!==2)throw new Error('The worker window boundary must have one build marker');
      return {code:source.replace(marker,'true'),map:null};
    },
  };
}

function buildFlagsReceipt() {
  let vercelWebAnalytics = false;
  return {
    name: 'zodiacs-build-flags-receipt',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [{
              name: 'zodiacs-capture-build-flags',
              configResolved(resolved) {
                vercelWebAnalytics = webAnalyticsEnabled(resolved.env ?? {});
              },
            }],
          },
        });
      },
      'astro:build:done': async ({ dir }) => {
        await writeFile(
          resolve(fileURLToPath(dir), '.build-flags.json'),
          `${JSON.stringify({ schema: 'zodiacs.build-flags.v1', vercelWebAnalytics }, null, 2)}\n`,
        );
      },
    },
  };
}

// Static output on Vercel. No @astrojs/sitemap: the sitemap must also cover
// the legacy wing served verbatim from public/, so it is composed by the
// custom endpoint at src/pages/sitemap.xml.ts instead.
export default defineConfig({
  site: 'https://zodiacs.org',
  trailingSlash: 'ignore',
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [interactionDirective(), paintedDirective(), buildFlagsReceipt(), natalAspectRoutes(), localeExpansionRoutes(), registryResearchWithheld(), tarotRoute(), preact(), mdx()],
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  vite: {
    define: { 'import.meta.env.ZODIACS_BIRTH_WINDOW_WORKER': 'false' },
    plugins: [birthWindowWorkerBoundary({development:true}), browserEngineVite()],
    optimizeDeps: { exclude: ['@zodiacs/engine'], include: ['astronomy-engine'] },
    worker: {
      plugins: () => [birthWindowWorkerBoundary(), browserEngineVite()],
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
    build: {
      // The default CSS minifier collapses standard + -webkit- property
      // pairs down to the -webkit- spelling, which current Chromium no
      // longer aliases — that silently kills every backdrop-filter
      // (nav blur, glass chrome). esbuild minifies without merging.
      cssMinify: 'esbuild',
    },
  },
});
