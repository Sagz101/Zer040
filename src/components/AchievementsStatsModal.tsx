import { useState } from 'react';
import { CareerLevelId, Language } from '../types/game';
import { ACHIEVEMENTS, AchievementDef, COLLECTIBLES } from '../game/progressionData';
import {
  ANTI_CLICHE_RULES,
  CAMPAIGN_CAST,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_ENDINGS,
  CAMPAIGN_PREMISE,
  CENTRAL_MYSTERY,
  LILONGWE_SET_PIECES,
  ROLE_SWITCH_PAYOFF,
  STORY_REACTION_LINES,
  STORY_TONE_AND_RULES,
} from '../game/storyData';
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

        {/* Story Cast, Arc, Mystery & Endings */}
        {tab === 'story' && (
          <div className="mt-4 space-y-5">
            {/* Core Premise */}
            <section className="border-l-2 border-amber-400 pl-4 py-1">
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-amber-300">
                {language === 'en' ? 'Core Premise · LL 402 MW' : 'Nkhani Yaikulu · LL 402 MW'}
              </div>
              <p className="mt-1.5 text-sm text-stone-100 leading-relaxed">
                {language === 'en' ? CAMPAIGN_PREMISE.en : CAMPAIGN_PREMISE.ny}
              </p>
              <p className="mt-2 text-xs italic text-stone-400">
                {language === 'en' ? STORY_TONE_AND_RULES.toneEn : STORY_TONE_AND_RULES.toneNy}
              </p>
            </section>

            {/* Cast */}
            <section className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                {language === 'en' ? 'Cast of Lilongwe 2063' : 'Anthu a mu Nkhani'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CAMPAIGN_CAST.map((c) => {
                  const accentClass =
                    c.faction === 'police990'
                      ? 'text-teal-300'
                      : c.faction === 'directorate040'
                        ? 'text-yellow-300'
                        : c.faction === 'antagonist'
                          ? 'text-rose-300'
                          : 'text-sky-300';
                  return (
                    <div key={c.id} className="rounded-lg border border-white/10 bg-[#0b1115] p-3">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-display text-xs font-bold text-white">{c.name}</span>
                      </div>
                      <div className={`mt-0.5 text-[11px] font-medium ${accentClass}`}>
                        {language === 'en' ? c.roleEn : c.roleNy}
                      </div>
                      <p className="mt-1.5 text-xs text-stone-300 leading-snug">
                        {language === 'en' ? c.summaryEn : c.summaryNy}
                      </p>
                      <div className="mt-2 border-t border-white/10 pt-1.5 text-[11px] text-stone-400">
                        <span className="font-mono-tabular uppercase text-[9px] text-amber-300/90 mr-1.5">
                          {language === 'en' ? 'Drive:' : 'Cholinga:'}
                        </span>
                        {language === 'en' ? c.wantEn : c.wantNy}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Central Mystery */}
            <section className="rounded-lg border border-white/10 bg-[#0b1115] p-3.5 space-y-1.5">
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-teal-300">
                {language === 'en' ? 'Central Mystery' : 'Chinsinsi Chachikulu'}
              </div>
              <div className="font-display text-sm font-bold text-white">
                {language === 'en' ? CENTRAL_MYSTERY.questionEn : CENTRAL_MYSTERY.questionNy}
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                {language === 'en' ? CENTRAL_MYSTERY.answerEn : CENTRAL_MYSTERY.answerNy}
              </p>
            </section>

            {/* Five-Chapter Arc */}
            <section className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                {language === 'en' ? 'Five-Chapter Campaign Arc' : 'Mitu Isanu ya Nkhani'}
              </div>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0b1115]">
                {([1, 2, 3, 4, 5] as CareerLevelId[]).map((lvl) => {
                  const ch = CAMPAIGN_CHAPTERS[lvl];
                  return (
                    <div key={lvl} className="p-3 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-display text-xs font-bold text-white">
                          {language === 'en' ? ch.chapterTitleEn : ch.chapterTitleNy}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-teal-300">
                          {language === 'en' ? ch.setPieceTitleEn : ch.setPieceTitleNy}
                        </span>
                      </div>
                      <p className="text-xs text-stone-300 leading-snug">
                        {language === 'en' ? ch.setupEn : ch.setupNy}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-stone-400">
                        <div>
                          <span className="block font-mono-tabular text-[9px] uppercase text-amber-300/90">
                            {language === 'en' ? 'Heart' : 'Mtima'}
                          </span>
                          {language === 'en' ? ch.emotionalBeatEn : ch.emotionalBeatNy}
                        </div>
                        <div>
                          <span className="block font-mono-tabular text-[9px] uppercase text-sky-300/90">
                            {language === 'en' ? 'Pursuit' : 'Kuthamangitsa'}
                          </span>
                          {language === 'en' ? ch.pursuitFantasyEn : ch.pursuitFantasyNy}
                        </div>
                        <div>
                          <span className="block font-mono-tabular text-[9px] uppercase text-emerald-300/90">
                            {language === 'en' ? 'Choice' : 'Chisankho'}
                          </span>
                          {language === 'en' ? ch.decisionEn : ch.decisionNy}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Flip-Sides Ideological Payoffs */}
            <section className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                {language === 'en' ? 'Flip-Sides Role Payoffs' : 'Magawo Atatu'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {ROLE_SWITCH_PAYOFF.map((r) => (
                  <div key={r.role} className="rounded-lg border border-white/10 bg-[#0b1115] p-3 space-y-1">
                    <div className="font-display text-xs font-bold text-white">
                      {language === 'en' ? r.titleEn : r.titleNy}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-amber-300">{r.leadCharacter}</div>
                    <p className="text-[11px] font-medium text-teal-200 leading-snug">
                      {language === 'en' ? r.creedEn : r.creedNy}
                    </p>
                    <p className="text-[11px] text-stone-400 leading-snug">
                      {language === 'en' ? r.shiftEn : r.shiftNy}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Lilongwe Set-Pieces */}
            <section className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                {language === 'en' ? 'Lilongwe Set-Pieces' : 'Malo Aakulu a ku Lilongwe'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LILONGWE_SET_PIECES.map((sp) => (
                  <div key={sp.id} className="rounded-lg border border-white/10 bg-[#0b1115] p-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-xs font-bold text-white">
                        {language === 'en' ? sp.titleEn : sp.titleNy}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-stone-400 shrink-0">Ch.{sp.chapter}</span>
                    </div>
                    <div className="text-[10px] text-sky-300/90">
                      {language === 'en' ? sp.districtEn : sp.districtNy}
                    </div>
                    <p className="mt-1 text-[11px] text-stone-300 leading-snug">
                      {language === 'en' ? sp.fantasyEn : sp.fantasyNy}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Voice & Guardrails */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-white/10 bg-[#0b1115] p-3 space-y-1.5">
                <div className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-amber-300">
                  {language === 'en' ? 'Radio & Dialogue Rules' : 'Malamulo a Wailesi'}
                </div>
                <ul className="space-y-1.5 text-[11px] text-stone-300 leading-snug list-disc list-inside">
                  {STORY_TONE_AND_RULES.dialogueRules.map((rule, idx) => (
                    <li key={idx}>{language === 'en' ? rule.en : rule.ny}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0b1115] p-3 space-y-1.5">
                <div className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-rose-300">
                  {language === 'en' ? 'What Zero40 Avoids' : 'Zomwe Zero40 Imapewa'}
                </div>
                <ul className="space-y-1.5 text-[11px] text-stone-300 leading-snug list-disc list-inside">
                  {ANTI_CLICHE_RULES.map((rule, idx) => (
                    <li key={idx}>{language === 'en' ? rule.en : rule.ny}</li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Campaign Endings */}
            <section className="space-y-2">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
                Campaign Endings Unlocked ({save.endingsEarned.length}/3)
              </div>
              {Object.values(CAMPAIGN_ENDINGS).map((end) => {
                const earned = save.endingsEarned.includes(end.id);
                return (
                  <div
                    key={end.id}
                    className={`rounded-lg border p-3 ${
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
            </section>

            <p className="rounded-lg border border-white/10 bg-[#0b1115] p-3 text-[11px] text-stone-400 leading-relaxed">
              {STORY_REACTION_LINES.culturalDisclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
