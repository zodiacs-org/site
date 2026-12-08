import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accountSyncV2Enabled, type AccountSyncV2PublicEnv } from '../src/lib/account-v2/feature-flags';
import { PROFILE_ACCESS_HEAD_SCRIPT, pageProfileAccessLoader } from '../src/lib/account-v2/profile-access-page';

// Astro serves the standalone page from public/ in development. In a build,
// configure its dist copy before postbuild stamps the on-demand chunk URL.
const start = '  <!-- astrofolio-profile-access:start -->';
const end = '  <!-- astrofolio-profile-access:end -->';

export function configureAstrofolioProfileAccess(
  html: string,
  env: AccountSyncV2PublicEnv & { PUBLIC_SUPABASE_URL?: string },
  dev = false,
): string {
  const first = html.indexOf(start);
  const last = html.indexOf(end);
  if (first < 0 || last < first) throw new Error('Missing Astrofolio profile access markers');

  const enabled = accountSyncV2Enabled(env);
  const scripts = enabled ? [
    `  <script>${PROFILE_ACCESS_HEAD_SCRIPT}</script>`,
    `  <script data-profile-access-loader>${pageProfileAccessLoader(dev, env.PUBLIC_SUPABASE_URL)}</script>`,
  ] : [];
  return (html.slice(0, first) + [start, ...scripts, end].join('\n') + html.slice(last + end.length))
    .replace(/<html\b[^>]*>/u, (tag) => {
      const root = tag.replace(/ data-account-sync-v2(?=[\s>])/u, '');
      return enabled ? root.slice(0, -1) + ' data-account-sync-v2>' : root;
    });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = process.argv.includes('--dev') ? 'public' : 'dist';
  const file = new URL(`../${directory}/astrofolio/index.html`, import.meta.url);
  const html = await readFile(file, 'utf8');
  const output = configureAstrofolioProfileAccess(html, {
    PUBLIC_ACCOUNT_SYNC_V2_ENABLED: process.env.PUBLIC_ACCOUNT_SYNC_V2_ENABLED,
    PUBLIC_SUPABASE_URL: process.env.PUBLIC_SUPABASE_URL,
  }, process.argv.includes('--dev'));
  if (output !== html) await writeFile(file, output);
}
