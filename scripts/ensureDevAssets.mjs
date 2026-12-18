import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MODELS_DIR = path.resolve(process.cwd(), 'public/models');
const REQUIRED_GLBS = [
  'player_car.glb',
  'police_990.glb',
  'directorate_040.glb',
  'dornier_228.glb',
  'heli_light.glb',
  'market_buildings.glb',
  'lilongwe_landmarks.glb',
];

function hasValidGlb(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 1024) return false;
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(4);
      fs.readSync(fd, header, 0, 4, 0);
      return header.toString('ascii') === 'glTF';
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

const missing = REQUIRED_GLBS.filter((name) => !hasValidGlb(path.join(MODELS_DIR, name)));
if (missing.length > 0) {
  console.log(`[ZERO40] Missing or invalid dev GLB assets (${missing.join(', ')}); generating...`);
  execFileSync(process.execPath, ['scripts/buildGlbModels.mjs'], { stdio: 'inherit' });
  execFileSync(process.execPath, ['scripts/buildHeroAssets.mjs'], { stdio: 'inherit' });
}
