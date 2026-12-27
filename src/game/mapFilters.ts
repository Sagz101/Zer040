/**
 * Shared map filter, layer visibility, blip filtering, and legend rules engine.
 *
 * Single source of truth for minimap and pause command map so toggles,
 * situational force-on rules (pursuit, plate alert, airborne, Chapter 1),
 * drawn layers, and legend rows never drift out of sync.
 */

export type MapFilterKey =
  | 'roads'
  | 'landmarks'
  | 'threats'
  | 'evidence'
  | 'airfields'
  | 'routes';

export type MapFilterState = Record<MapFilterKey, boolean>;

export const MAP_FILTER_ORDER: readonly MapFilterKey[] = [
  'roads',
  'landmarks',
  'threats',
  'evidence',
  'airfields',
  'routes',
] as const;

export const MAP_FILTER_LABELS: Record<MapFilterKey, { en: string; ny: string }> = {
  roads: { en: 'Roads', ny: 'Misewu' },
  landmarks: { en: 'Landmarks', ny: 'Malo' },
  threats: { en: 'Threats', ny: 'Ziwopsezo' },
  evidence: { en: 'Evidence', ny: 'Umboni' },
  airfields: { en: 'Airfields', ny: 'Mabwalo' },
  routes: { en: 'Routes', ny: 'Njira' },
};

export interface MapFilterContext {
  filters: MapFilterState;
  inPursuit?: boolean;
  plateAlert?: boolean;
  airborne?: boolean;
  chapter1?: boolean;
}

export type MapLockReason = 'pursuit' | 'plateAlert' | 'airborne' | 'chapter1';

export type MapLayerKey =
  | MapFilterKey
  | 'anpr'
  | 'ambush'
  | 'police'
  | 'garages'
  | 'fuel'
  | 'courier'
  | 'collectibles'
  | 'player'
  | 'objective'
  | 'waypoint';

export type CanonicalMapBlipKind =
  | 'police'
  | 'directorate'
  | 'military'
  | 'roadblock'
  | 'spikeStrip'
  | 'policeCheck'
  | 'trafficCheck'
  | 'suspect'
  | 'officerFoot'
  | 'scanTarget'
  | 'garage'
  | 'fuel'
  | 'market'
  | 'busStop'
  | 'airstrip'
  | 'elz'
  | 'collectible'
  | 'ring'
  | 'obstacle'
  | 'job'
  | 'checkpoint'
  | 'partner'
  | 'ping'
  | 'car'
  | 'spareCar'
  | 'getawayCar'
  | 'unknown';

export interface MapLegendItem {
  id: string;
  category: MapFilterKey | 'always';
  labelEn: string;
  labelNy: string;
  color: string;
  shape: 'arrow' | 'square' | 'circle' | 'diamond' | 'line' | 'crosshair';
  border?: string;
  locked?: boolean;
}

export function createMapFilters(overrides?: Partial<MapFilterState>): MapFilterState {
  return {
    roads: true,
    landmarks: true,
    threats: true,
    evidence: true,
    airfields: true,
    routes: true,
    ...overrides,
  };
}

/**
 * Returns which filter keys are force-locked on by the current gameplay state,
 * along with the primary reason for each lock.
 */
export function getLockedMapFilters(
  ctx: Omit<MapFilterContext, 'filters'>,
): Partial<Record<MapFilterKey, MapLockReason>> {
  const locked: Partial<Record<MapFilterKey, MapLockReason>> = {};

  if (ctx.chapter1) {
    locked.evidence = 'chapter1';
    locked.landmarks = 'chapter1';
    locked.threats = 'chapter1';
  }
  if (ctx.airborne) {
    locked.airfields = 'airborne';
  }
  if (ctx.plateAlert) {
    locked.threats = 'plateAlert';
    locked.routes = 'plateAlert';
  }
  if (ctx.inPursuit) {
    locked.threats = 'pursuit';
    locked.routes = 'pursuit';
  }

  return locked;
}

/**
 * Applies situational force-on rules:
 * - Pursuit or plate alert: threats + routes forced on
 * - Airborne: airfields forced on
 * - Chapter 1: evidence + landmarks + threats forced on (Mercy, courier, ANPR)
 */
export function resolveEffectiveFilters(ctx: MapFilterContext): MapFilterState {
  const locked = getLockedMapFilters(ctx);
  return {
    roads: ctx.filters.roads || Boolean(locked.roads),
    landmarks: ctx.filters.landmarks || Boolean(locked.landmarks),
    threats: ctx.filters.threats || Boolean(locked.threats),
    evidence: ctx.filters.evidence || Boolean(locked.evidence),
    airfields: ctx.filters.airfields || Boolean(locked.airfields),
    routes: ctx.filters.routes || Boolean(locked.routes),
  };
}

/**
 * Toggles a single layer filter while refusing to disable a situationally locked layer.
 */
export function toggleMapFilter(
  state: MapFilterState,
  key: MapFilterKey,
  ctx: Omit<MapFilterContext, 'filters'> = {},
): MapFilterState {
  const locked = getLockedMapFilters(ctx);
  if (locked[key] && state[key]) {
    return state;
  }
  if (locked[key] && !state[key]) {
    return { ...state, [key]: true };
  }
  return { ...state, [key]: !state[key] };
}

/**
 * Normalizes telemetry blip kind aliases into canonical map kinds.
 */
export function mapTelemetryBlipKind(kind: string): CanonicalMapBlipKind {
  switch (kind) {
    case 'hoverPolice':
    case 'police':
      return 'police';
    case 'hoverDirectorate':
    case 'directorate':
      return 'directorate';
    case 'ring':
    case 'ringBlue':
    case 'ringGold':
    case 'ringPurple':
      return 'ring';
    case 'highlandStrip':
    case 'airstrip':
      return 'airstrip';
    case 'elz':
      return 'elz';
    case 'military':
    case 'roadblock':
    case 'spikeStrip':
    case 'policeCheck':
    case 'trafficCheck':
    case 'suspect':
    case 'officerFoot':
    case 'scanTarget':
    case 'garage':
    case 'fuel':
    case 'market':
    case 'busStop':
    case 'collectible':
    case 'obstacle':
    case 'job':
    case 'checkpoint':
    case 'partner':
    case 'ping':
    case 'car':
    case 'spareCar':
    case 'getawayCar':
      return kind;
    default:
      return 'unknown';
  }
}

export function getMapBlipFilterKey(kind: string): MapFilterKey | 'always' {
  switch (mapTelemetryBlipKind(kind)) {
    case 'police':
    case 'directorate':
    case 'military':
    case 'roadblock':
    case 'spikeStrip':
    case 'policeCheck':
    case 'trafficCheck':
    case 'suspect':
    case 'officerFoot':
    case 'scanTarget':
    case 'obstacle':
      return 'threats';
    case 'garage':
    case 'fuel':
    case 'market':
    case 'busStop':
      return 'landmarks';
    case 'airstrip':
    case 'elz':
      return 'airfields';
    case 'collectible':
      return 'evidence';
    case 'ring':
      return 'routes';
    case 'job':
    case 'checkpoint':
    case 'partner':
    case 'ping':
    case 'car':
    case 'spareCar':
    case 'getawayCar':
    case 'unknown':
      return 'always';
  }
}

const LAYER_TO_FILTER: Record<MapLayerKey, MapFilterKey | 'always'> = {
  roads: 'roads',
  landmarks: 'landmarks',
  garages: 'landmarks',
  fuel: 'landmarks',
  threats: 'threats',
  anpr: 'threats',
  ambush: 'threats',
  police: 'threats',
  evidence: 'evidence',
  courier: 'evidence',
  collectibles: 'evidence',
  airfields: 'airfields',
  routes: 'routes',
  player: 'always',
  objective: 'always',
  waypoint: 'always',
};

/**
 * Determines whether a static or dynamic map SVG layer should render.
 */
export function shouldDrawLayer(layer: MapLayerKey, ctx: MapFilterContext): boolean {
  const key = LAYER_TO_FILTER[layer];
  if (key === 'always') return true;
  const effective = resolveEffectiveFilters(ctx);
  return effective[key];
}

/**
 * Filters raw telemetry blips against effective layer rules.
 */
export function filterTelemetryBlips<T extends { kind: string }>(
  blips: readonly T[] | null | undefined,
  ctx: MapFilterContext,
): T[] {
  if (!blips || blips.length === 0) return [];
  const effective = resolveEffectiveFilters(ctx);
  return blips.filter((blip) => {
    const key = getMapBlipFilterKey(blip.kind);
    return key === 'always' ? true : effective[key];
  });
}

/**
 * Resolves legend rows matching the currently effective map layers and mode.
 * Player, Objective, and Waypoint are always included.
 */
export function resolveLegendItems(ctx: MapFilterContext): MapLegendItem[] {
  const effective = resolveEffectiveFilters(ctx);
  const locked = getLockedMapFilters(ctx);
  const items: MapLegendItem[] = [
    {
      id: 'player',
      category: 'always',
      labelEn: 'You',
      labelNy: 'Inu',
      color: '#fef08a',
      shape: 'arrow',
      border: '#090d11',
    },
    {
      id: 'objective',
      category: 'always',
      labelEn: 'Objective',
      labelNy: 'Cholinga',
      color: '#f97316',
      shape: 'diamond',
      border: '#090d11',
    },
    {
      id: 'waypoint',
      category: 'always',
      labelEn: 'Waypoint',
      labelNy: 'Pin ya GPS',
      color: '#38bdf8',
      shape: 'crosshair',
    },
  ];

  if (effective.landmarks) {
    items.push(
      {
        id: 'garage',
        category: 'landmarks',
        labelEn: ctx.chapter1 ? "Mercy's / Garage" : 'Garage',
        labelNy: 'Garaji',
        color: '#f5b51b',
        shape: 'square',
        locked: Boolean(locked.landmarks),
      },
      {
        id: 'fuel',
        category: 'landmarks',
        labelEn: 'Fuel Stop',
        labelNy: 'Mafuta',
        color: '#fb923c',
        shape: 'circle',
        locked: Boolean(locked.landmarks),
      },
    );
  }

  if (effective.evidence) {
    items.push(
      {
        id: 'courier',
        category: 'evidence',
        labelEn: 'Courier / Evidence',
        labelNy: 'Umboni',
        color: '#22d3ee',
        shape: 'square',
        locked: Boolean(locked.evidence),
      },
      {
        id: 'collectible',
        category: 'evidence',
        labelEn: 'Intel Pickup',
        labelNy: 'Zotsalira',
        color: '#a3e635',
        shape: 'circle',
        locked: Boolean(locked.evidence),
      },
    );
  }

  if (effective.airfields) {
    items.push({
      id: 'airfield',
      category: 'airfields',
      labelEn: 'Airfield',
      labelNy: 'Bwalo',
      color: '#10b981',
      shape: 'square',
      locked: Boolean(locked.airfields),
    });
  }

  if (effective.routes) {
    items.push({
      id: 'route',
      category: 'routes',
      labelEn: 'GPS Route',
      labelNy: 'Njira',
      color: '#38bdf8',
      shape: 'line',
      locked: Boolean(locked.routes),
    });
  }

  if (effective.threats) {
    items.push(
      {
        id: 'police',
        category: 'threats',
        labelEn: 'Police 990',
        labelNy: 'Apolisi 990',
        color: '#3b82f6',
        shape: 'circle',
        border: '#e0f2fe',
        locked: Boolean(locked.threats),
      },
      {
        id: 'anpr',
        category: 'threats',
        labelEn: 'ANPR / Bandit',
        labelNy: 'ANPR / Bandit',
        color: '#ef4444',
        shape: 'diamond',
        locked: Boolean(locked.threats),
      },
    );
  }

  return items;
}
