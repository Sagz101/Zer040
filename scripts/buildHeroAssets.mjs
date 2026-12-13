import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const executable = process.env.BLENDER_BIN || 'blender';
const result = spawnSync(
  executable,
  ['--background', '--factory-startup', '--python', 'scripts/buildHeroAssets.py'],
  { stdio: 'inherit', env: process.env },
);

if (result.error?.code === 'ENOENT') {
  if (process.env.ZERO40_REQUIRE_BLENDER === '1' ||
      (process.env.CI === 'true' && process.env.ZERO40_ALLOW_BLENDER_FALLBACK !== '1')) {
    throw new Error(
      '[ZERO40] Blender is required for this production build but was not found. ' +
      'Install Blender 3.6+ or set BLENDER_BIN to its executable path.',
    );
  }
  console.warn(
    '[ZERO40] Blender was not found. Using the Three.js-generated fallback GLBs. ' +
    'Install Blender 3.6+ or set BLENDER_BIN to enable the higher-detail Blender hero-asset pipeline.',
  );
  // Do not silently accept a missing hero model: the runtime manifest requests all four.
  const fallbackDir = path.resolve('public/models');
  const requiredFallbacks = ['police_990.glb', 'directorate_040.glb', 'heli_light.glb', 'lilongwe_landmarks.glb'];
  for (const filename of requiredFallbacks) {
    const fallbackPath = path.join(fallbackDir, filename);
    if (!fs.existsSync(fallbackPath)) {
      throw new Error(
        '[ZERO40] Required fallback asset is missing: ' + fallbackPath +
        '. Run scripts/buildGlbModels.mjs before the hero-asset step.',
      );
    }
    const bytes = fs.readFileSync(fallbackPath);
    if (bytes.length < 1024 || bytes.toString('ascii', 0, 4) !== 'glTF') {
      throw new Error('[ZERO40] Invalid fallback GLB: ' + fallbackPath);
    }
    console.log('[ZERO40] Verified fallback hero asset: ' + filename + ' (' + Math.round(bytes.length / 1024) + ' KB)');
  }
  process.exit(0);
}
if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(`Blender hero asset build failed with exit code ${result.status}`);
}

const generatedDir = path.resolve('public/models/blender-authored');
const outputDir = path.resolve('public/models');
const expected = ['police_990.glb', 'directorate_040.glb', 'heli_light.glb', 'lilongwe_landmarks.glb', 'car_sedan.glb', 'car_suv.glb', 'car_bus.glb', 'car_truck.glb'];
for (const filename of expected) {
  const source = path.join(generatedDir, filename);
  if (!fs.existsSync(source)) throw new Error('Blender did not export required hero asset: ' + filename);
  const bytes = fs.readFileSync(source);
  if (bytes.length < 1024 || bytes.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error('Blender exported an invalid or incomplete GLB: ' + filename);
  }
  fs.copyFileSync(source, path.join(outputDir, filename));
  console.log('[ZERO40] Installed Blender hero asset: ' + filename + ' (' + Math.round(bytes.length / 1024) + ' KB)');
}
