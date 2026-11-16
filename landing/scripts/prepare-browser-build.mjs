import { spawnSync } from 'node:child_process';
import './prepare-runtime.mjs';

// Keep browser regression fixtures local even when the developer has a live account configured.
const result = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'e2e-dist'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
});
process.exit(result.status ?? 1);
