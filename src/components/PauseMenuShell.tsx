/**
 * GTA-style pause menu shell for ZERO40.
 *
 * Structure only — wire real map, stats, and settings content from existing
 * Minimap / save / accessibility systems. Does not copy proprietary Rockstar art.
 */
import { useEffect, useState, type ReactNode } from 'react';

export type PauseTabId = 'map' | 'case' | 'stats' | 'settings' | 'game';

export interface PauseMenuShellProps {
  open: boolean;
  language?: 'en' | 'ny';
  cashMk?: number;
  locationLabel?: string;
  objectiveLabel?: string;
  onClose: () => void;
  onQuitToTitle?: () => void;
  mapSlot?: ReactNode;
  caseSlot?: ReactNode;
  statsSlot?: ReactNode;
  settingsSlot?: ReactNode;
}

const TAB_LABELS: Record<PauseTabId, { en: string; ny: string }> = {
  map: { en: 'MAP', ny: 'MAPU' },
  case: { en: 'CASE', ny: 'MILANDU' },
  stats: { en: 'STATS', ny: 'ZIWERENGERO' },
  settings: { en: 'SETTINGS', ny: 'ZOKONZA' },
  game: { en: 'GAME', ny: 'MSEWU' },
};

export function PauseMenuShell({
  open,
  language = 'en',
  cashMk = 0,
  locationLabel = 'Lilongwe',
  objectiveLabel = '',
  onClose,
  onQuitToTitle,
  mapSlot,
  caseSlot,
  statsSlot,
  settingsSlot,
}: PauseMenuShellProps) {
  const [tab, setTab] = useState<PauseTabId>('map');
  const lang = language === 'ny' ? 'ny' : 'en';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.code === 'KeyQ') setTab((t) => cycleTab(t, -1));
      if (e.code === 'KeyE') setTab((t) => cycleTab(t, 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-ui-screen="pause"
      className="z40-pause-shell"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'en' ? 'Pause menu' : 'Menu ya kaimitsa'}
    >
      <div className="z40-pause-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="z40-pause-panel">
        <header className="z40-pause-header">
          <div className="z40-pause-location">
            <span className="z40-pause-kicker">{lang === 'en' ? 'LOCATION' : 'MALO'}</span>
            <strong>{locationLabel}</strong>
          </div>
          <div className="z40-pause-cash" aria-label="Cash">
            <span>MK</span>
            <strong>{Math.max(0, Math.floor(cashMk)).toLocaleString()}</strong>
          </div>
        </header>

        <nav className="z40-pause-tabs" aria-label="Pause sections">
          {(Object.keys(TAB_LABELS) as PauseTabId[]).map((id) => (
            <button
              key={id}
              type="button"
              data-active={tab === id}
              className="z40-pause-tab"
              onClick={() => setTab(id)}
            >
              {TAB_LABELS[id][lang]}
            </button>
          ))}
        </nav>

        <section className="z40-pause-body">
          {tab === 'map' && (
            <div className="z40-pause-map">
              {mapSlot ?? (
                <p className="z40-pause-placeholder">
                  {lang === 'en'
                    ? 'Full map slot — mount expanded Minimap / world map here.'
                    : 'Mapu lonse — ikani Minimap yayikulu pano.'}
                </p>
              )}
            </div>
          )}
          {tab === 'case' && (
            <div className="z40-pause-case">
              {caseSlot ?? (
                <>
                  <span className="z40-pause-kicker">{lang === 'en' ? 'ACTIVE OBJECTIVE' : 'CHOLINGA'}</span>
                  <p>{objectiveLabel || (lang === 'en' ? 'No active objective' : 'Palibe cholinga')}</p>
                </>
              )}
            </div>
          )}
          {tab === 'stats' && (
            <div className="z40-pause-stats">
              {statsSlot ?? (
                <p className="z40-pause-placeholder">
                  {lang === 'en' ? 'Wire heat, offences, style score, completion.' : 'Lumikizani heat, milandu, style.'}
                </p>
              )}
            </div>
          )}
          {tab === 'settings' && (
            <div className="z40-pause-settings">
              {settingsSlot ?? (
                <p className="z40-pause-placeholder">
                  {lang === 'en'
                    ? 'Mount existing settings / accessibility panel here.'
                    : 'Ikani zokonza zomwe zilipo pano.'}
                </p>
              )}
            </div>
          )}
          {tab === 'game' && (
            <div className="z40-pause-game">
              <button type="button" className="z40-pause-action primary" onClick={onClose}>
                {lang === 'en' ? 'RESUME' : 'PITIRIZANI'}
              </button>
              {onQuitToTitle && (
                <button type="button" className="z40-pause-action danger" onClick={onQuitToTitle}>
                  {lang === 'en' ? 'QUIT TO TITLE' : 'BWERERA KU TITLE'}
                </button>
              )}
            </div>
          )}
        </section>

        <footer className="z40-pause-hints">
          <span>Q / E · {lang === 'en' ? 'Tabs' : 'Mndandanda'}</span>
          <span>Esc · {lang === 'en' ? 'Back' : 'Bwerera'}</span>
        </footer>
      </div>
    </div>
  );
}

function cycleTab(current: PauseTabId, dir: number): PauseTabId {
  const order: PauseTabId[] = ['map', 'case', 'stats', 'settings', 'game'];
  const i = order.indexOf(current);
  return order[(i + dir + order.length) % order.length];
}

/** Paste this into src/index.css */
export const PAUSE_MENU_SHELL_CSS = `
[data-ui-screen="pause"].z40-pause-shell {
  position: fixed; inset: 0; z-index: 80;
  display: grid; place-items: center;
  pointer-events: auto;
}
.z40-pause-backdrop {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.55);
  backdrop-filter: blur(6px);
}
.z40-pause-panel {
  position: relative; z-index: 1;
  width: min(920px, 94vw);
  max-height: min(86vh, 720px);
  display: flex; flex-direction: column;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 3px;
  background: linear-gradient(165deg, rgba(10,14,18,.96), rgba(5,8,12,.94));
  box-shadow: 0 28px 80px rgba(0,0,0,.55);
  color: #eef2f4;
  overflow: hidden;
}
.z40-pause-header {
  display: flex; justify-content: space-between; align-items: flex-end;
  padding: 14px 18px 10px;
  border-bottom: 1px solid rgba(255,255,255,.08);
}
.z40-pause-kicker {
  display: block; font: 700 9px/1 monospace; letter-spacing: .18em;
  color: rgba(180,190,200,.8); margin-bottom: 4px;
}
.z40-pause-location strong { font: 700 15px/1.2 system-ui, sans-serif; }
.z40-pause-cash { text-align: right; text-shadow: 0 2px 0 rgba(0,0,0,.85); }
.z40-pause-cash span { color: #6fdf6a; font: 800 11px monospace; margin-right: 6px; }
.z40-pause-cash strong { font: 800 22px/1 monospace; }
.z40-pause-tabs {
  display: flex; gap: 2px; padding: 8px 10px;
  border-bottom: 1px solid rgba(255,255,255,.08);
  overflow-x: auto;
}
.z40-pause-tab {
  flex: 1; min-width: 72px; padding: 10px 8px;
  border: 0; border-radius: 2px; cursor: pointer;
  background: transparent; color: rgba(220,228,232,.75);
  font: 800 11px/1 system-ui, sans-serif; letter-spacing: .12em;
}
.z40-pause-tab[data-active="true"] {
  background: rgba(240,193,74,.16); color: #f0c14a;
}
.z40-pause-body { flex: 1; padding: 16px 18px; overflow: auto; min-height: 220px; }
.z40-pause-placeholder { color: rgba(180,190,200,.85); font-size: 13px; }
.z40-pause-game { display: flex; flex-direction: column; gap: 10px; max-width: 320px; }
.z40-pause-action {
  padding: 12px 14px; border-radius: 2px; border: 1px solid rgba(255,255,255,.14);
  background: rgba(255,255,255,.06); color: #f3f6f8; font: 800 12px/1 system-ui; letter-spacing: .08em;
  cursor: pointer; text-align: left;
}
.z40-pause-action.primary { background: rgba(240,193,74,.2); border-color: rgba(240,193,74,.45); color: #f0c14a; }
.z40-pause-action.danger { border-color: rgba(239,98,98,.45); color: #ef9a9a; }
.z40-pause-hints {
  display: flex; gap: 16px; padding: 10px 18px;
  border-top: 1px solid rgba(255,255,255,.08);
  font: 700 10px/1 monospace; color: rgba(160,170,180,.85); letter-spacing: .06em;
}
`;
