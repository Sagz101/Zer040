import type { PlayerCarId } from '../types/game';

export type FanTeamSupport = 'malawi' | 'argentina' | 'neutral';

export interface GamerProfile {
  displayName: string;
  tagline: string;
  accentHex: string;
  teamSupport: FanTeamSupport;
  favoriteCarId: PlayerCarId;
  stats: {
    stadiumVisits: number;
    stadiumEscapes: number;
    onlineInteractions: number;
  };
}

export const PROFILE_ACCENT_OPTIONS = [
  { id: 'amber', label: 'Sunset Amber', hex: '#f59e0b' },
  { id: 'teal', label: 'Lake Teal', hex: '#0d9488' },
  { id: 'crimson', label: 'Scorchers Red', hex: '#ef4444' },
  { id: 'sky', label: 'Albiceleste Sky', hex: '#38bdf8' },
  { id: 'emerald', label: 'Malawi Green', hex: '#22c55e' },
  { id: 'violet', label: 'Night Neon', hex: '#8b5cf6' },
] as const;

const PROFILE_STORAGE_KEY = 'zero40_gamer_profile_v1';

export function createDefaultGamerProfile(): GamerProfile {
  return {
    displayName: 'Zero40 Driver',
    tagline: 'Catch me on the M1',
    accentHex: '#f59e0b',
    teamSupport: 'malawi',
    favoriteCarId: 'car_gt3',
    stats: {
      stadiumVisits: 0,
      stadiumEscapes: 0,
      onlineInteractions: 0,
    },
  };
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.replace(/[^\w\s-]/g, '').trim().slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'Zero40 Driver';
}

export function sanitizeTagline(raw: string): string {
  return raw.replace(/[<>]/g, '').trim().slice(0, 36);
}

export function getProfileInitials(name: string): string {
  const parts = sanitizeDisplayName(name).split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

export function loadGamerProfile(): GamerProfile {
  if (typeof window === 'undefined') return createDefaultGamerProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultGamerProfile();
    const parsed = JSON.parse(raw) as Partial<GamerProfile>;
    const base = createDefaultGamerProfile();
    const validAccent = PROFILE_ACCENT_OPTIONS.some((a) => a.hex === parsed.accentHex)
      ? parsed.accentHex!
      : base.accentHex;
    const validTeam: FanTeamSupport =
      parsed.teamSupport === 'malawi' || parsed.teamSupport === 'argentina' || parsed.teamSupport === 'neutral'
        ? parsed.teamSupport
        : base.teamSupport;
    return {
      displayName: typeof parsed.displayName === 'string' ? sanitizeDisplayName(parsed.displayName) : base.displayName,
      tagline: typeof parsed.tagline === 'string' ? sanitizeTagline(parsed.tagline) : base.tagline,
      accentHex: validAccent,
      teamSupport: validTeam,
      favoriteCarId: typeof parsed.favoriteCarId === 'string' ? (parsed.favoriteCarId as PlayerCarId) : base.favoriteCarId,
      stats: {
        stadiumVisits: Math.max(0, Number(parsed.stats?.stadiumVisits ?? 0) || 0),
        stadiumEscapes: Math.max(0, Number(parsed.stats?.stadiumEscapes ?? 0) || 0),
        onlineInteractions: Math.max(0, Number(parsed.stats?.onlineInteractions ?? 0) || 0),
      },
    };
  } catch {
    return createDefaultGamerProfile();
  }
}

export function saveGamerProfile(profile: GamerProfile): GamerProfile {
  const safe: GamerProfile = {
    displayName: sanitizeDisplayName(profile.displayName),
    tagline: sanitizeTagline(profile.tagline),
    accentHex: PROFILE_ACCENT_OPTIONS.some((a) => a.hex === profile.accentHex) ? profile.accentHex : '#f59e0b',
    teamSupport: profile.teamSupport,
    favoriteCarId: profile.favoriteCarId,
    stats: {
      stadiumVisits: Math.max(0, Math.floor(profile.stats.stadiumVisits)),
      stadiumEscapes: Math.max(0, Math.floor(profile.stats.stadiumEscapes)),
      onlineInteractions: Math.max(0, Math.floor(profile.stats.onlineInteractions)),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // ignore storage quota errors
    }
  }
  return safe;
}
