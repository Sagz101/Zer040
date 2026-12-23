/**
 * ZERO40 Design System Tokens — colors, typography, spacing (4px base),
 * radii, elevation, motion curves, colorblind-safe palettes, and WCAG AA helpers.
 * All names, accents, and assets are original to ZERO40: Malawi Pursuit.
 */

import type { ColorBlindPreset } from './uiConfig';

export const SPACING = Object.freeze({
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const);

export const RADII = Object.freeze({
  none: '0px',
  xs: '2px',
  sm: '6px',
  md: '10px',
  lg: '14px',
  xl: '20px',
  full: '9999px',
} as const);

export const ELEVATION = Object.freeze({
  flat: 'none',
  low: '0 4px 14px rgba(0, 0, 0, 0.42)',
  mid: '0 10px 28px rgba(0, 0, 0, 0.56)',
  high: '0 22px 64px rgba(0, 0, 0, 0.68)',
  focus: '0 0 0 2px #070d12, 0 0 0 4px #f5b51b',
} as const);

export const MOTION = Object.freeze({
  durationFastMs: 120,
  durationNormalMs: 200,
  durationSlowMs: 320,
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeSpring: 'cubic-bezier(0.2, 0.85, 0.3, 1.08)',
} as const);

export const TYPOGRAPHY = Object.freeze({
  fontDisplay: "'Chakra Petch', system-ui, -apple-system, sans-serif",
  fontBody: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  sizes: Object.freeze({
    micro: '11px',
    caption: '12px',
    body: '14px',
    titleSm: '16px',
    titleMd: '20px',
    titleLg: '28px',
    speedNum: '44px',
    hero: '52px',
  }),
} as const);

export interface SemanticPalette {
  surfaceBase: string;
  surfacePanel: string;
  surfacePanelSolid: string;
  surfaceElevated: string;
  surfaceScrim: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  accent: string;
  accentText: string;
  warning: string;
  warningText: string;
  danger: string;
  dangerText: string;
  success: string;
  successText: string;
}

export const BASE_PALETTE: SemanticPalette = Object.freeze({
  surfaceBase: '#070e13',
  surfacePanel: 'rgba(8, 16, 22, 0.86)',
  surfacePanelSolid: '#081016',
  surfaceElevated: '#101d26',
  surfaceScrim: 'rgba(4, 9, 13, 0.78)',
  borderSubtle: 'rgba(226, 236, 242, 0.14)',
  borderStrong: 'rgba(226, 236, 242, 0.28)',
  textPrimary: '#f3f5f7',
  textSecondary: '#cbd5dc',
  textMuted: '#99a8b2',
  textInverse: '#081016',
  accent: '#f5b51b',
  accentText: '#ffd25e',
  warning: '#f59e0b',
  warningText: '#fcd34d',
  danger: '#ef4444',
  dangerText: '#fca5a5',
  success: '#22c55e',
  successText: '#86efac',
});

export const COLORBLIND_PALETTES: Readonly<Record<ColorBlindPreset, SemanticPalette>> = Object.freeze({
  none: BASE_PALETTE,
  deuteranopia: Object.freeze({
    ...BASE_PALETTE,
    accent: '#fbbf24',
    accentText: '#fde68a',
    warning: '#f59e0b',
    warningText: '#fde68a',
    danger: '#f97316',
    dangerText: '#fdba74',
    success: '#38bdf8',
    successText: '#bae6fd',
  }),
  protanopia: Object.freeze({
    ...BASE_PALETTE,
    accent: '#facc15',
    accentText: '#fef08a',
    warning: '#fbbf24',
    warningText: '#fde68a',
    danger: '#e879f9',
    dangerText: '#f5d0fe',
    success: '#22d3ee',
    successText: '#a5f3fc',
  }),
  tritanopia: Object.freeze({
    ...BASE_PALETTE,
    accent: '#f87171',
    accentText: '#fecaca',
    warning: '#fb923c',
    warningText: '#fed7aa',
    danger: '#ef4444',
    dangerText: '#fca5a5',
    success: '#2dd4bf',
    successText: '#99f6e4',
  }),
});

export const DESIGN_TOKENS = Object.freeze({
  spacing: SPACING,
  radii: RADII,
  elevation: ELEVATION,
  motion: MOTION,
  typography: TYPOGRAPHY,
  palette: BASE_PALETTE,
  colorblindPalettes: COLORBLIND_PALETTES,
});

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(expanded, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function channelToLinear(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance for a hex color string. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG 2.1 contrast ratio between two hex colors (1..21). */
export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function meetsWcagAA(fgHex: string, bgHex: string, isLargeText = false): boolean {
  return contrastRatio(fgHex, bgHex) >= (isLargeText ? 3.0 : 4.5);
}
