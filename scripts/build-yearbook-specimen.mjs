/**
 * Writes src/data/yearbook-specimen.json, the example January on the 2027
 * almanac's first screen (src/lib/yearbook/specimen.ts), or with --check
 * fails when the committed file no longer matches what the composer gives.
 *
 *   node scripts/build-yearbook-specimen.mjs [--check]
 *
 * Plain node. The composer is TypeScript, so this loads it through Vite's
 * server-side module loader, as the tests load it, with no config file: the
 * chart engine stays on astronomy-engine, the ephemeris the island computes
 * on in the browser (nothing here imports src/lib/engine/server-de440.mjs),
 * and the clock is the compute API's bundled local-time resolver
 * (api/_compute/local-time.mjs), as in the almanac's tests. The file carries
 * no timestamp, so the same engine and tables write the same bytes;
 * src/lib/yearbook/specimen.test.ts makes the same comparison in CI.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createLocalTimeModule } from '../api/_compute/local-time.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../src/data/yearbook-specimen.json', import.meta.url);
const check = process.argv.includes('--check');

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const clock = createLocalTimeModule();
try {
  const { composeSpecimen, specimenFile } = await server.ssrLoadModule('/src/lib/yearbook/specimen.ts');
  const file = specimenFile(await composeSpecimen(clock));
  if (check) {
    const committed = await readFile(output, 'utf8').catch(() => '');
    if (committed !== file) {
      console.error('src/data/yearbook-specimen.json is stale: run node scripts/build-yearbook-specimen.mjs and commit the result.');
      process.exitCode = 1;
    } else {
      console.log('Verified src/data/yearbook-specimen.json.');
    }
  } else {
    await writeFile(output, file);
    console.log(`Wrote src/data/yearbook-specimen.json (${Buffer.byteLength(file)} bytes).`);
  }
} finally {
  clock.dispose();
  await server.close();
}
