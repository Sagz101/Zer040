import { spawnSync } from 'node:child_process';

const executable = process.env.BLENDER_BIN || 'blender';
const result = spawnSync(
  executable,
  ['--background', '--factory-startup', '--python', 'scripts/buildHeroAssets.py'],
  { stdio: 'inherit', env: process.env },
);

if (result.error?.code === 'ENOENT') {
  console.warn(
    '[ZERO40] Blender was not found. Keeping the Three.js-generated fallback GLBs. ' +
    'Install Blender 3.6+ or set BLENDER_BIN to enable the authored hero-asset pipeline.',
  );
  process.exit(0);
}
if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(`Blender hero asset build failed with exit code ${result.status}`);
}
