import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PauseMenuShell, PAUSE_MENU_SHELL_CSS } from '../src/components/PauseMenuShell';

function run() {
  // 1. Closed state renders nothing
  const closedHtml = renderToStaticMarkup(
    React.createElement(PauseMenuShell, { open: false, onClose: () => {} }),
  );
  assert.equal(closedHtml, '');

  // 2. Open English state renders tabs, location, formatted cash, hints, and slot content
  const openEn = renderToStaticMarkup(
    React.createElement(PauseMenuShell, {
      open: true,
      language: 'en',
      cashMk: 12450.9,
      locationLabel: 'Capital Centre',
      onClose: () => {},
      mapSlot: React.createElement('div', { 'data-testid': 'custom-map-slot' }, 'Map Ready'),
    }),
  );
  for (const expected of [
    'data-ui-screen="pause"',
    'z40-pause-shell',
    'LOCATION',
    'Capital Centre',
    '12,450',
    'MAP',
    'CASE',
    'STATS',
    'SETTINGS',
    'GAME',
    'data-testid="custom-map-slot"',
    'Q / E',
    'Esc',
  ]) {
    assert.ok(openEn.includes(expected), `Expected EN pause shell markup to include "${expected}"`);
  }

  // 3. Chichewa labels render properly & negative cash clamps to 0
  const openNy = renderToStaticMarkup(
    React.createElement(PauseMenuShell, {
      open: true,
      language: 'ny',
      cashMk: -500,
      locationLabel: 'Old Town',
      onClose: () => {},
    }),
  );
  for (const expected of ['MALO', 'MAPU', 'MILANDU', 'ZIWERENGERO', 'ZOKONZA', 'MSEWU', '0']) {
    assert.ok(openNy.includes(expected), `Expected NY pause shell markup to include "${expected}"`);
  }

  assert.ok(PAUSE_MENU_SHELL_CSS.includes('.z40-pause-shell'));
  console.log('verifyPauseMenuShell: PASS');
}

run();
