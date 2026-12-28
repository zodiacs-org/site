import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Each page checks its own launch switch and shares the browser budget with the next drive.
for (const [file, ...options] of [['./vedic-signs-drive.mjs'], ['./retrogrades-for-you-drive.mjs'], ['./astrocartography-drive.mjs'], ['./your-day-drive.mjs'], ['./early-entries-drive.mjs', '--switched']]) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  const run = spawnSync(process.execPath, [path, ...options], { stdio: 'inherit' });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exitCode = 1;
}
