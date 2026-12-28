import { useState } from 'react';
import { Check, Shield, Trophy, User, X } from 'lucide-react';
import {
  PROFILE_ACCENT_OPTIONS,
  getProfileInitials,
  sanitizeDisplayName,
  sanitizeTagline,
  type FanTeamSupport,
  type GamerProfile,
} from '../game/playerProfile';
import { PLAYER_CARS } from '../game/progressionData';
import type { Language, PlayerCarId } from '../types/game';

interface PlayerProfileModalProps {
  open: boolean;
  language: Language;
  profile: GamerProfile;
  onSave: (next: GamerProfile) => void;
  onClose: () => void;
}

export function PlayerProfileModal({
  open,
  language,
  profile,
  onSave,
  onClose,
}: PlayerProfileModalProps) {
  const [name, setName] = useState(profile.displayName);
  const [tagline, setTagline] = useState(profile.tagline);
  const [accentHex, setAccentHex] = useState(profile.accentHex);
  const [teamSupport, setTeamSupport] = useState<FanTeamSupport>(profile.teamSupport);
  const [favoriteCarId, setFavoriteCarId] = useState<PlayerCarId>(profile.favoriteCarId);

  if (!open) return null;

  const isNy = language === 'ny';

  const handleSave = () => {
    onSave({
      ...profile,
      displayName: sanitizeDisplayName(name),
      tagline: sanitizeTagline(tagline),
      accentHex,
      teamSupport,
      favoriteCarId,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNy ? 'Mbiri ya Wosewera' : 'Gamer Profile'}
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f171c] p-5 text-white shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold tracking-wide">
              {isNy ? 'MBIRI YA WOSEWERA' : 'GAMER PROFILE'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#162229] text-stone-300 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Avatar Preview */}
        <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-white/10 bg-[#0b1216] p-3">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 font-display text-lg font-bold text-white"
            style={{ borderColor: accentHex, backgroundColor: `${accentHex}33` }}
          >
            {getProfileInitials(name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-base font-bold text-white">
              {sanitizeDisplayName(name)}
            </div>
            <div className="truncate text-xs text-stone-400">
              {sanitizeTagline(tagline) || (isNy ? 'Woyendetsa pa M1' : 'Street Driver · Lilongwe')}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-300">
              <span>{teamSupport === 'malawi' ? 'MW SCORCHERS FAN' : teamSupport === 'argentina' ? 'ARGENTINA FAN' : 'NEUTRAL FAN'}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-300">
              {isNy ? 'Dzina / Callsign' : 'Driver Callsign'}
            </label>
            <input
              type="text"
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Zero40 Driver"
              className="w-full min-h-[44px] rounded-lg border border-white/15 bg-[#090f13] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-300">
              {isNy ? 'Mawu Achidule' : 'Online Tagline'}
            </label>
            <input
              type="text"
              maxLength={36}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Catch me on the M1"
              className="w-full min-h-[44px] rounded-lg border border-white/15 bg-[#090f13] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-300">
              {isNy ? 'Mtundu wa Mbiri' : 'Badge Accent'}
            </label>
            <div className="flex flex-wrap gap-2">
              {PROFILE_ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAccentHex(opt.hex)}
                  aria-label={opt.label}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 cursor-pointer ${
                    accentHex === opt.hex ? 'border-white scale-105' : 'border-transparent opacity-80'
                  }`}
                  style={{ backgroundColor: opt.hex }}
                >
                  {accentHex === opt.hex && <Check className="h-4 w-4 text-slate-950" />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-300">
              {isNy ? 'Timu Yanji (Bingu Stadium)' : 'Match Support (Scorchers vs Argentina)'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'malawi', label: 'Scorchers', cls: 'border-red-400 bg-red-950/60 text-red-100' },
                  { id: 'argentina', label: 'Argentina', cls: 'border-sky-400 bg-sky-950/60 text-sky-100' },
                  { id: 'neutral', label: 'Neutral', cls: 'border-stone-400 bg-stone-800/70 text-stone-100' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTeamSupport(opt.id)}
                  className={`min-h-[44px] rounded-lg border px-2 text-xs font-bold cursor-pointer ${
                    teamSupport === opt.id ? opt.cls : 'border-white/10 bg-[#090f13] text-stone-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-300">
              {isNy ? 'Galimoto Yokonda' : 'Signature Vehicle'}
            </label>
            <select
              value={favoriteCarId}
              onChange={(e) => setFavoriteCarId(e.target.value as PlayerCarId)}
              className="w-full min-h-[44px] rounded-lg border border-white/15 bg-[#090f13] px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
            >
              {PLAYER_CARS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mini Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#090f13] p-2.5 text-center">
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-stone-400">
              <Trophy className="h-3 w-3 text-amber-400" />
              <span>Stadium</span>
            </div>
            <div className="font-mono text-sm font-bold text-white">{profile.stats.stadiumVisits}</div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-stone-400">
              <Shield className="h-3 w-3 text-emerald-400" />
              <span>Escapes</span>
            </div>
            <div className="font-mono text-sm font-bold text-white">{profile.stats.stadiumEscapes}</div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-stone-400">
              <User className="h-3 w-3 text-sky-400" />
              <span>Social</span>
            </div>
            <div className="font-mono text-sm font-bold text-white">{profile.stats.onlineInteractions}</div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-white/15 bg-[#162229] px-4 text-xs font-semibold text-stone-300 cursor-pointer"
          >
            {isNy ? 'Leka' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] rounded-lg bg-amber-500 px-5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            {isNy ? 'Sunga Mbiri' : 'Save Profile'}
          </button>
        </div>
      </div>
    </div>
  );
}
