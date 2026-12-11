import { useState } from 'react';
import { CareerLevelId, Language } from '../types/game';
import { ACHIEVEMENTS, AchievementDef, COLLECTIBLES } from '../game/progressionData';
import { CAMPAIGN_CAST, CAMPAIGN_CHAPTERS, CAMPAIGN_ENDINGS, STORY_REACTION_LINES } from '../game/storyData';
import { buildShareableStatsSummary, Zero40SaveV2 } from '../game/saveSystem';
import { Award, Check, Copy, Download, Medal, Sparkles, Trophy, Users, X } from 'lucide-react';

interface AchievementsStatsModalProps {
  save: Zero40SaveV2;
  language: Language;
  onClose: () => void;
}

export function AchievementsStatsModal({ save, language, onClose }: AchievementsStatsModalProps) {
  const [tab, setTab] = useState<'achievements' | 'collectibles' | 'stats' | 'story'>('achievements');
  const [catFilter, setCatFilter] = useState<'all' | AchievementDef['category']>('all');
  const [copied, setCopied] = useState(false);

  const unlockedCount = Object.values(save.achievements).filter((a) => a.unlocked).length;
  const filteredAchievements = ACHIEVEMENTS.filter((a) => catFilter === 'all' || a.category === catFilter);

  const handleCopySummary = () => {
    const text = buildShareableStatsSummary(save);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadStatsCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#091116';
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#CE1126';
    ctx.fillRect(0, 0, 960, 10);
    ctx.fillStyle = '#339E35';
    ctx.fillRect(0, 530, 960, 10);

    ctx.fillStyle = '#F59E0B';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('ZERO40: MALAWI PURSUIT · COURIER CARD', 44, 72);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '20px monospace';
    ctx.fillText(`Tadala Mwale (LL 402 MW) · MK ${save.progress.cash.toLocaleString()}`, 44, 118);

    const lines = [
      `Achievements: ${unlockedCount} / ${ACHIEVEMENTS.length}`,
      `Collectibles: ${save.collectibles.length} / ${COLLECTIBLES.length}`,
      `Air Escapes:  ${save.progress.airEscapeCount}`,
      `Distance:     ${save.stats.totalDistanceKm.toFixed(1)} km`,
      `Top Speed:    ${Math.round(save.stats.topSpeedKmh)} km/h`,
      `Clean Stops:  ${save.stats.cleanStopsCount} | Evaded: ${save.stats.pursuitsEvadedCount}`,
    ];
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '22px monospace';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 44, 185 + idx * 44);
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '16px sans-serif';
    ctx.fillText('Lilongwe · Blantyre Hills · Lake Malawi · Chisamba Airstrip', 44, 492);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zero40-courier-stats.png';
    a.click();
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0f171c] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {language === 'en' ? 'Achievements, Collectibles & Campaign Dossier' : 'Mphotho, Zinthunzi & Nkhani'}
              </h2>
              <p className="text-xs font-mono-tabular text-stone-400">
                {unlockedCount}/{ACHIEVEMENTS.length} Achievements · {save.collectibles.length}/18 Collectibles
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#162229] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ['achievements', `Achievements (${unlockedCount}/50)`],
              ['collectibles', `Collectibles (${save.collectibles.length}/18)`],
              ['stats', 'Medals & Stats'],
              ['story', 'Story Cast & Endings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-lg px-3.5 py-2 min-h-[44px] font-display text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-amber-500 text-[#0c1215]' : 'bg-[#162229] text-stone-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 50 Achievements */}
        {tab === 'achievements' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'campaign', 'clean', 'pursuit', 'rings', 'flight', 'roles', 'hidden'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-semibold uppercase cursor-pointer ${
                    catFilter === cat ? 'bg-sky-500 text-[#071117]' : 'bg-[#162229] text-stone-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredAchievements.map((ach) => {
                const state = save.achievements[ach.id] || { progress: 0, unlocked: false };
                const hiddenLocked = ach.hidden && !state.unlocked;
                const pct = Math.min(100, Math.round((state.progress / ach.target) * 100));
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-3 ${
                      state.unlocked ? 'border-emerald-400/50 bg-[#0d1f17]' : 'border-white/10 bg-[#0b1115]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-xs font-bold text-white flex items-center gap-1.5">
                          {state.unlocked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          <span>
                            {hiddenLocked ? 'Hidden Zero40 Objective' : language === 'en' ? ach.titleEn : ach.titleNy}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-stone-400">
                          {hiddenLocked
                            ? 'Keep exploring Photo Mode or Daily Dispatch challenges to reveal.'
                            : language === 'en'
                              ? ach.descEn
                              : ach.descNy}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-bold text-amber-300 shrink-0">
                        +MK {ach.rewardMk.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded bg-stone-800 overflow-hidden">
                        <div
                          className={`h-full ${state.unlocked ? 'bg-emerald-400' : 'bg-amber-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-[10px] text-stone-300">
                        {state.progress}/{ach.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 18 Collectibles */}
        {tab === 'collectibles' && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {COLLECTIBLES.map((item) => {
              const found = save.collectibles.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 ${
                    found ? 'border-amber-400/50 bg-[#1a170c]' : 'border-white/10 bg-[#0b1115]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-display text-xs font-bold text-white">
                      <Sparkles className={`w-3.5 h-3.5 ${found ? 'text-amber-400' : 'text-stone-600'}`} />
                      <span>{language === 'en' ? item.titleEn : item.titleNy}</span>
                    </div>
                    <span className="font-mono-tabular text-[10px] uppercase text-stone-400">{item.zone}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-300">
                    {language === 'en' ? item.descEn : item.descNy}
                  </p>
                  <div className="mt-1.5 text-[10px] font-mono-tabular">
                    {found ? (
                      <span className="text-emerald-300 font-bold">COLLECTED</span>
                    ) : (
                      <span className="text-stone-400">
                        Location hint: X={item.x}, Z={item.z}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Medals, Stats & Share */}
        {tab === 'stats' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as CareerLevelId[]).map((lvl) => {
                const rec = save.levelMedals[lvl];
                const ch = CAMPAIGN_CHAPTERS[lvl];
                return (
                  <div key={lvl} className="rounded-xl border border-white/15 bg-[#0b1115] p-3 text-center">
                    <Medal
                      className={`w-6 h-6 mx-auto mb-1 ${
                        rec.medal === 'gold'
                          ? 'text-amber-400'
                          : rec.medal === 'silver'
                            ? 'text-slate-300'
                            : rec.medal === 'bronze'
                              ? 'text-orange-400'
                              : 'text-stone-600'
                      }`}
                    />
                    <div className="font-display text-xs font-bold text-white">Ch. {lvl}</div>
                    <div className="font-mono-tabular text-[11px] uppercase text-amber-300">{rec.medal}</div>
                    <div className="mt-1 font-mono-tabular text-[10px] text-stone-400">
                      Best: {rec.bestTimeSec !== null ? `${rec.bestTimeSec}s` : '—'}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-stone-500">
                      Gold ≤ {ch.goldTimeSec}s
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono-tabular">
              {[
                ['Distance Covered', `${save.stats.totalDistanceKm.toFixed(1)} km`],
                ['Top Land Speed', `${Math.round(save.stats.topSpeedKmh)} km/h`],
                ['Total Rings', `${save.stats.totalRingsCollected}`],
                ['Best Ring Combo', `${save.stats.bestRingCombo}x`],
                ['Clean Stops', `${save.stats.cleanStopsCount}`],
                ['Pursuits Evaded', `${save.stats.pursuitsEvadedCount}`],
                ['Runway Landings', `${save.stats.landingsCompleted}`],
                ['PvP Wins (D / Law)', `${save.stats.pvpWinsDriver} / ${save.stats.pvpWinsLaw}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-[#0b1115] p-3">
                  <div className="text-[10px] text-stone-400">{k}</div>
                  <div className="mt-1 text-sm font-bold text-white">{v}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={handleCopySummary}
                className="flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2.5 min-h-[44px] font-display text-xs font-bold text-[#0c1215] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied Text Summary!' : 'Copy Shareable Stats Summary'}</span>
              </button>
              <button
                onClick={handleDownloadStatsCard}
                className="flex items-center gap-2 rounded-xl border border-sky-400/50 bg-[#0e202b] hover:bg-[#163040] px-4 py-2.5 min-h-[44px] font-display text-xs font-bold text-sky-200 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG Courier Card</span>
              </button>
            </div>
          </div>
        )}

        {/* Story Cast & Endings */}
        {tab === 'story' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {CAMPAIGN_CAST.map((c) => (
                <div key={c.id} className="rounded-xl border border-white/10 bg-[#0b1115] p-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-display text-xs font-bold text-white">{c.name}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-sky-300">
                    {language === 'en' ? c.roleEn : c.roleNy}
                  </div>
                  <p className="mt-1 text-xs text-stone-300 leading-snug">
                    {language === 'en' ? c.summaryEn : c.summaryNy}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                Campaign Endings Unlocked ({save.endingsEarned.length}/3)
              </div>
              {Object.values(CAMPAIGN_ENDINGS).map((end) => {
                const earned = save.endingsEarned.includes(end.id);
                return (
                  <div
                    key={end.id}
                    className={`rounded-xl border p-3 ${
                      earned ? 'border-emerald-400/50 bg-[#0d1f17]' : 'border-white/10 bg-[#0b1115] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-white flex items-center gap-1.5">
                        <Award className={`w-4 h-4 ${earned ? 'text-emerald-400' : 'text-stone-500'}`} />
                        <span>{language === 'en' ? end.titleEn : end.titleNy}</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-amber-300">
                        {earned ? 'UNLOCKED' : 'LOCKED'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                      {earned
                        ? language === 'en'
                          ? end.epilogueEn
                          : end.epilogueNy
                        : 'Finish Chapter 5 to discover this ending.'}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="rounded-xl border border-white/10 bg-[#0b1115] p-3 text-[11px] text-stone-400 leading-relaxed">
              {STORY_REACTION_LINES.culturalDisclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
