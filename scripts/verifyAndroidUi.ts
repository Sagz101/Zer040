import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

// 1. Web App Manifest completeness for Android installability
{
  const manifestRaw = read('public/manifest.webmanifest');
  const manifest = JSON.parse(manifestRaw) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    orientation: string;
    theme_color: string;
    background_color: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
  };
  assert.equal(manifest.id, '/Zer040/');
  assert.equal(manifest.start_url, '/Zer040/');
  assert.equal(manifest.scope, '/Zer040/');
  assert.ok(manifest.short_name.length <= 12, 'short_name must be <= 12 chars for Android launchers');
  assert.ok(['standalone', 'fullscreen'].includes(manifest.display));
  assert.equal(manifest.orientation, 'landscape');
  assert.ok(manifest.theme_color && manifest.background_color);

  const has192Any = manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any');
  const has512Any = manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any');
  const has512Maskable = manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable');
  assert.ok(has192Any && has512Any && has512Maskable, 'Manifest must separate any (192, 512) and maskable (512) icons');
}

// 2. Icon assets exist and are non-empty
{
  for (const rel of [
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
  ]) {
    const stat = fs.statSync(path.join(root, rel));
    assert.ok(stat.size > 200, `${rel} must be a valid non-empty asset`);
  }
}

// 3. index.html viewport-fit=cover, theme-color, manifest, apple-touch-icon
{
  const html = read('index.html');
  assert.ok(html.includes('viewport-fit=cover'), 'Missing viewport-fit=cover for Android punch-hole/gesture safe areas');
  assert.ok(html.includes('name="theme-color"'), 'Missing theme-color meta');
  assert.ok(html.includes('name="mobile-web-app-capable"'), 'Missing mobile-web-app-capable meta');
  assert.ok(html.includes('href="./manifest.webmanifest"'), 'Missing manifest link');
  assert.ok(html.includes('href="./apple-touch-icon.png"'), 'Missing PNG apple-touch-icon link');
}

// 4. CSS Android shell ergonomics (100dvh, overscroll-behavior, touch-action, short-landscape)
{
  const css = read('src/index.css');
  assert.ok(css.includes('100dvh'), 'Missing dynamic viewport height (100dvh)');
  assert.ok(css.includes('overscroll-behavior: none'), 'Missing overscroll-behavior: none');
  assert.ok(css.includes('touch-action: manipulation'), 'Missing touch-action: manipulation');
  assert.ok(css.includes('max-height: 500px') && css.includes('orientation: landscape'), 'Missing short-landscape Android media query');
  assert.ok(css.includes('.z40-offline-banner'), 'Missing offline banner styles');
}

// 5. Install prompt & offline banner wired into UI
{
  const title = read('src/components/TitleScreen.tsx');
  const app = read('src/App.tsx');
  const hint = read('src/ui/a11y/PortraitOrientationHint.tsx');
  assert.ok(title.includes('<AndroidInstallButton'), 'TitleScreen must mount AndroidInstallButton');
  assert.ok(app.includes('<OfflineBanner'), 'App must mount OfflineBanner');
  assert.ok(hint.includes('safe-area-inset-bottom'), 'PortraitOrientationHint must respect Android gesture bar safe area');
}

console.log('verifyAndroidUi: all checks passed');
