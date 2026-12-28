import { useMemo, useRef, useState, type MouseEvent, type WheelEvent } from 'react';
import {
  AIRCRAFT_PARKING_SPOTS,
  LANDMARKS,
  bonusBranchX,
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
} from '../game/worldData';
import { getActiveProceduralRoads } from '../game/proceduralCity';
import { MOUNTAIN_PEAKS, MOUNTAIN_POLYLINES, lakeMalawiEastShoreX } from '../game/mountainRoads';
import {
  CITY_DISTRICTS,
  CROSS_CONNECTORS,
  DISTRICT_ORDER,
  RAILWAY_CROSSINGS,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
} from '../game/cityNetwork';
import { CH1_LOCATIONS } from '../game/ch1Mission';
import { COLLECTIBLES } from '../game/progressionData';
import {
  DRIVER_HOME,
  RESIDENTIAL_DISTRICTS,
  RESIDENTIAL_HOMES,
} from '../game/residentialEstates';
import {
  createMapFilters,
  filterTelemetryBlips,
  mapTelemetryBlipKind,
  shouldDrawLayer,
  type MapFilterState,
} from '../game/mapFilters';
import { MapFilterToolbar } from './MapFilterToolbar';
import { MapLegendPanel } from './MapLegendPanel';
import { Language, TelemetrySnapshot } from '../types/game';
import { Crosshair, Minus, Plus, RotateCcw } from 'lucide-react';

export interface WaypointCoords {
  x: number;
  z: number;
  label?: string;
}

interface PauseCommandMapProps {
  language: Language;
  telemetry: TelemetrySnapshot | null;
  waypoint: WaypointCoords | null;
  collectiblesFound?: string[];
  onSetWaypoint: (wp: WaypointCoords | null) => void;
}

const mapX = (wx: number) => 250 + wx * 0.165;
const mapY = (wz: number) => 20 + ((wz + 1650) / 3100) * 500;
const unmapX = (sx: number) => (sx - 250) / 0.165;
const unmapZ = (sy: number) => ((sy - 20) / 500) * 3100 - 1650;

function buildVerticalPath(fn: (z: number) => number, zStart: number, zEnd: number, steps = 34): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const z = zStart + (zEnd - zStart) * (i / steps);
    pts.push(`${i === 0 ? 'M' : 'L'} ${mapX(fn(z)).toFixed(1)} ${mapY(z).toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildHorizPath(fn: (x: number) => number, xStart: number, xEnd: number, steps = 26): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = xStart + (xEnd - xStart) * (i / steps);
    pts.push(`${i === 0 ? 'M' : 'L'} ${mapX(x).toFixed(1)} ${mapY(fn(x)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function PauseCommandMap({
  language,
  telemetry,
  waypoint,
  collectiblesFound = [],
  onSetWaypoint,
}: PauseCommandMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1.25);
  const [filters, setFilters] = useState<MapFilterState>(() => createMapFilters());

  const inPursuit = (telemetry?.pursuitLevel ?? 0) > 0;
  const plateAlert = Boolean(telemetry?.plateAlertActive);
  const airborne = (telemetry?.altitudeM ?? 0) > 2;
  const chapter1 = (telemetry?.careerLevel ?? 1) === 1;
  const filterCtx = { filters, inPursuit, plateAlert, airborne, chapter1 };

  const playerX = telemetry?.playerX ?? -3.5;
  const playerZ = telemetry?.playerZ ?? 378;
  const playerHeading = telemetry?.headingRad ?? 0;

  const viewW = 500 / zoom;
  const viewH = 540 / zoom;
  const centerSX = Math.max(viewW * 0.5, Math.min(500 - viewW * 0.5, mapX(playerX * 0.55)));
  const centerSY = Math.max(viewH * 0.5, Math.min(540 - viewH * 0.5, mapY(playerZ * 0.65)));
  const viewBox = `${(centerSX - viewW * 0.5).toFixed(1)} ${(centerSY - viewH * 0.5).toFixed(1)} ${viewW.toFixed(1)} ${viewH.toFixed(1)}`;

  const lakePolygonPoints = useMemo(() => {
    const pts: string[] = [];
    const zMin = -890;
    const zMax = 215;
    for (let i = 0; i <= 26; i++) {
      const z = zMin + ((zMax - zMin) * i) / 26;
      pts.push(`${mapX(218).toFixed(1)},${mapY(z).toFixed(1)}`);
    }
    for (let i = 26; i >= 0; i--) {
      const z = zMin + ((zMax - zMin) * i) / 26;
      pts.push(`${mapX(lakeMalawiEastShoreX(z)).toFixed(1)},${mapY(z).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const proceduralRoads = useMemo(() => getActiveProceduralRoads(), []);
  const visibleBlips = useMemo(
    () => filterTelemetryBlips(telemetry?.blips, { filters, inPursuit, plateAlert, airborne, chapter1 }),
    [telemetry?.blips, filters, inPursuit, plateAlert, airborne, chapter1],
  );

  const quickDestinations = useMemo(
    () => [
      {
        id: 'driver_home',
        label: language === 'en' ? "Driver's Home (Area 43)" : 'Nyumba Yanu (Area 43)',
        sub: language === 'en' ? 'Two-storey villa & driveway' : 'Nyumba & msewu wagalimoto',
        x: DRIVER_HOME.carBay.x,
        z: DRIVER_HOME.carBay.z,
        color: '#fbbf24',
      },
      {
        id: 'mercy_garage',
        label: language === 'en' ? "Mercy's Garage" : 'Garaji ya Mercy',
        sub: language === 'en' ? 'Safe house & repairs' : 'Malo obisala',
        x: CH1_LOCATIONS.northGarageReturn.x,
        z: CH1_LOCATIONS.northGarageReturn.z,
        color: '#f5b51b',
      },
      {
        id: 'anpr_gantry',
        label: language === 'en' ? 'Capital M1 ANPR' : 'Kamera ya M1',
        sub: language === 'en' ? 'Plate scanner gantry' : 'Chipata cha LL 402 MW',
        x: 0,
        z: 195,
        color: '#ef4444',
      },
      {
        id: 'courier_yard',
        label: language === 'en' ? 'Courier Evidence Yard' : 'Bwalo la Umboni',
        sub: language === 'en' ? 'Ch.1 evidence pickup' : 'Umboni wa Ch.1',
        x: CH1_LOCATIONS.courierTerminal.x,
        z: CH1_LOCATIONS.courierTerminal.z,
        color: '#22d3ee',
      },
      {
        id: 'market',
        label: language === 'en' ? 'Old Town Market' : 'Msika wa Old Town',
        sub: language === 'en' ? 'Tight escape alleys' : 'Timisewu tating’ono',
        x: 28,
        z: 342,
        color: '#fb923c',
      },
      {
        id: 'lakeshore_strip',
        label: language === 'en' ? 'Lakeshore Airstrip' : 'Bwalo la ku Nyanja',
        sub: language === 'en' ? 'Runway & boat jetty' : 'Ndege & mabwato',
        x: 122,
        z: -195,
        color: '#34d399',
      },
      {
        id: 'chisamba_strip',
        label: language === 'en' ? 'Chisamba Airfield' : 'Bwalo la Chisamba',
        sub: language === 'en' ? 'Runway 18 departure' : 'Ndege za ku Chisamba',
        x: 0,
        z: -560,
        color: '#38bdf8',
      },
      {
        id: 'scorchers_stadium',
        label: language === 'en' ? 'Bingu Stadium (Match)' : 'Bingu Stadium (Mpira)',
        sub: language === 'en' ? 'Scorchers vs Argentina · Hideout' : 'Scorchers vs Argentina',
        x: LANDMARKS.scorchersStadium.x,
        z: LANDMARKS.scorchersStadium.z,
        color: '#22c55e',
      },
    ],
    [language],
  );

  const handleMapClick = (e: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const vbParts = viewBox.split(' ').map(Number);
    const [vx, vy, vw, vh] = vbParts;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(unmapX(vx + nx * vw));
    const wz = Math.round(unmapZ(vy + ny * vh));
    onSetWaypoint({
      x: wx,
      z: wz,
      label: language === 'en' ? 'Custom GPS Pin' : 'Pin ya GPS',
    });
  };

  const handleWheel = (e: WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setZoom((z) => {
      const next = e.deltaY < 0 ? z + 0.2 : z - 0.2;
      return Math.max(1, Math.min(2.8, Number(next.toFixed(1))));
    });
  };

  const waypointDistM = waypoint ? Math.round(Math.hypot(waypoint.x - playerX, waypoint.z - playerZ)) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] h-full min-h-0 bg-[#05090c]" data-testid="pause-map-view">
      {/* FULL-BLEED INTERACTIVE WORLD MAP */}
      <div className="relative flex flex-col min-h-0 overflow-hidden bg-[#060c11]">
        {/* Map toolbar overlay (sharp utilitarian bar) */}
        <div className="z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#070d12]/95 border-b border-white/12">
          <MapFilterToolbar
            filters={filters}
            onChange={setFilters}
            language={language}
            inPursuit={inPursuit}
            plateAlert={plateAlert}
            airborne={airborne}
            chapter1={chapter1}
          />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out"
              className="h-7 w-7 flex items-center justify-center border border-white/15 bg-[#0b1217] hover:bg-[#142029] text-stone-200 rounded-[2px] cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.25)}
              className="h-7 px-2 font-mono-tabular text-[10px] font-bold border border-white/15 bg-[#0b1217] hover:bg-[#142029] text-amber-300 rounded-[2px] cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="h-7 w-7 flex items-center justify-center border border-white/15 bg-[#0b1217] hover:bg-[#142029] text-stone-200 rounded-[2px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {waypoint && (
              <button
                type="button"
                onClick={() => onSetWaypoint(null)}
                className="h-7 px-2.5 flex items-center gap-1 border border-red-400/50 bg-red-950/50 hover:bg-red-900/60 text-red-200 font-mono-tabular text-[10px] font-bold uppercase rounded-[2px] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                {language === 'en' ? 'Clear Pin' : 'Chotsa'}
              </button>
            )}
          </div>
        </div>

        {/* SVG Tactical Map Surface */}
        <div className="relative flex-1 min-h-[260px] flex items-center justify-center bg-[#060c11] overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={viewBox}
            onClick={handleMapClick}
            onWheel={handleWheel}
            className="w-full h-full cursor-crosshair select-none"
            role="img"
            aria-label={language === 'en' ? 'Interactive Lilongwe 2063 map' : 'Mapu a Lilongwe 2063'}
          >
            <rect x="0" y="0" width="500" height="540" fill="#071016" />

            {/* Tactical grid */}
            {[-1200, -900, -600, -300, 0, 300, 600, 900, 1200].map((gx) => (
              <line key={`gx-${gx}`} x1={mapX(gx)} y1="0" x2={mapX(gx)} y2="540" stroke="rgba(148,163,184,0.09)" strokeWidth="0.6" />
            ))}
            {[-1500, -1200, -900, -600, -300, 0, 300, 600, 900, 1200].map((gz) => (
              <line key={`gz-${gz}`} x1="0" y1={mapY(gz)} x2="500" y2={mapY(gz)} stroke="rgba(148,163,184,0.09)" strokeWidth="0.6" />
            ))}

            {/* Districts */}
            {DISTRICT_ORDER.map((id) => {
              const d = CITY_DISTRICTS[id];
              const x1 = mapX(d.bounds.minX);
              const x2 = mapX(d.bounds.maxX);
              const y1 = mapY(d.bounds.minZ);
              const y2 = mapY(d.bounds.maxZ);
              return (
                <g key={id}>
                  <rect
                    x={x1}
                    y={y1}
                    width={Math.max(8, x2 - x1)}
                    height={Math.max(8, y2 - y1)}
                    fill={id === 'oldTown' ? 'rgba(245,158,11,0.09)' : id === 'eastbank' ? 'rgba(45,212,191,0.09)' : 'rgba(56,189,248,0.055)'}
                    stroke="rgba(226,232,240,0.16)"
                    strokeWidth="0.7"
                  />
                  <text
                    x={(x1 + x2) * 0.5}
                    y={y1 + 9}
                    fill="rgba(226,232,240,0.45)"
                    fontSize="5.5"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {d.nameEn.toUpperCase()}
                  </text>
                </g>
              );
            })}

            {/* Modern Two-Storey Residential Estates (Area 43, Area 47, Stadium View) */}
            {RESIDENTIAL_DISTRICTS.map((zone) => {
              const x1 = mapX(zone.bounds.minX);
              const x2 = mapX(zone.bounds.maxX);
              const y1 = mapY(zone.bounds.minZ);
              const y2 = mapY(zone.bounds.maxZ);
              return (
                <g key={zone.id}>
                  <rect
                    x={x1}
                    y={y1}
                    width={Math.max(8, x2 - x1)}
                    height={Math.max(8, y2 - y1)}
                    fill="rgba(251,191,36,0.085)"
                    stroke="rgba(251,191,36,0.38)"
                    strokeWidth="0.65"
                    strokeDasharray="2.5 1.8"
                  />
                  <text
                    x={(x1 + x2) * 0.5}
                    y={y2 - 2.2}
                    fill="rgba(253,230,138,0.72)"
                    fontSize="4.1"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {(language === 'en' ? zone.nameEn : zone.nameNy).toUpperCase()}
                  </text>
                </g>
              );
            })}
            {RESIDENTIAL_HOMES.map((home) => (
              <rect
                key={home.id}
                x={mapX(home.x) - (home.isDriverHome ? 2.8 : 1.7)}
                y={mapY(home.z) - (home.isDriverHome ? 2.8 : 1.7)}
                width={home.isDriverHome ? 5.6 : 3.4}
                height={home.isDriverHome ? 5.6 : 3.4}
                rx="0.5"
                fill={home.isDriverHome ? '#fbbf24' : '#d6d3d1'}
                stroke={home.isDriverHome ? '#090d11' : '#57534e'}
                strokeWidth={home.isDriverHome ? '0.9' : '0.45'}
              />
            ))}
            <text
              x={mapX(DRIVER_HOME.lotX)}
              y={mapY(DRIVER_HOME.lotZ) - 4.4}
              fill="#fde68a"
              fontSize="4.9"
              fontWeight="800"
              textAnchor="middle"
            >
              HOME
            </text>

            {/* Lake Malawi */}
            <polygon points={lakePolygonPoints} fill="#0e4a69" opacity="0.86" stroke="#38bdf8" strokeWidth="1" />
            <text x={mapX(465)} y={mapY(-250)} fill="#bae6fd" fontSize="8" fontWeight="800" textAnchor="middle" letterSpacing="1">
              LAKE MALAWI
            </text>

            {/* Mountains */}
            {MOUNTAIN_PEAKS.map((pk) => (
              <polygon
                key={pk.id}
                points={`${mapX(pk.x)},${mapY(pk.z) - 4} ${mapX(pk.x) + 3.6},${mapY(pk.z) + 2.8} ${mapX(pk.x) - 3.6},${mapY(pk.z) + 2.8}`}
                fill="#78716c"
                stroke="#0c0a09"
                strokeWidth="0.6"
              />
            ))}

            {/* Rivers */}
            <path d={buildHorizPath(lilongweRiverZ, -175, 148)} fill="none" stroke="#0284c7" strokeWidth="4.2" opacity="0.8" />
            <path d={buildHorizPath(lingadziStreamZ, 42, 148)} fill="none" stroke="#0284c7" strokeWidth="2.8" opacity="0.7" />

            {/* Roads */}
            {shouldDrawLayer('roads', filterCtx) && (
              <g>
                {MOUNTAIN_POLYLINES.map((route) => {
                  const pts = route.points.map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.z).toFixed(1)}`).join(' ');
                  return (
                    <polyline
                      key={route.id}
                      points={pts}
                      fill="none"
                      stroke={route.surface === 'mountainGravel' ? '#d97706' : '#64748b'}
                      strokeWidth={route.surface === 'mountainGravel' ? 2.1 : 2.5}
                      strokeDasharray={route.surface === 'mountainGravel' ? '3.5 2' : undefined}
                    />
                  );
                })}
                {proceduralRoads.map((r) => (
                  <line
                    key={r.id}
                    x1={mapX(r.x1)}
                    y1={mapY(r.z1)}
                    x2={mapX(r.x2)}
                    y2={mapY(r.z2)}
                    stroke={r.kind === 'ring' ? '#94a3b8' : '#475569'}
                    strokeWidth={r.kind === 'ring' ? 2.3 : 1.1}
                    opacity={r.kind === 'randomStreet' ? 0.55 : 0.9}
                  />
                ))}
                {CROSS_CONNECTORS.map((c) => (
                  <line
                    key={c.id}
                    x1={mapX(c.minX)}
                    y1={mapY(c.z)}
                    x2={mapX(c.maxX)}
                    y2={mapY(c.z)}
                    stroke="#64748b"
                    strokeWidth="2.2"
                  />
                ))}
                {/* Named highway spine: M1 + Lakeshore + Hills + Bonus */}
                <path d={buildVerticalPath(roadCenterX, -360, 420)} fill="none" stroke="#e2e8f0" strokeWidth="3.2" />
                <path d={buildVerticalPath(lakeshoreLoopX, -220, 320)} fill="none" stroke="#94a3b8" strokeWidth="2" />
                <path d={buildVerticalPath(hillsLoopX, -150, 320)} fill="none" stroke="#94a3b8" strokeWidth="2" />
                <path d={buildVerticalPath(bonusBranchX, -220, 120)} fill="none" stroke="#64748b" strokeWidth="1.6" />
                {/* Railway */}
                <path d={buildVerticalPath(railwayTrackX, -190, 430)} fill="none" stroke="#a8a29e" strokeWidth="1.4" strokeDasharray="3 3" />
                <circle cx={mapX(RAILWAY_CROSSINGS.levelCrossingX)} cy={mapY(RAILWAY_CROSSINGS.levelCrossingZ)} r="2.6" fill="#ef4444" />
              </g>
            )}

            {/* Airfields */}
            {shouldDrawLayer('airfields', filterCtx) &&
              Object.values(AIRCRAFT_PARKING_SPOTS).map((spot) => (
                <g key={spot.kind}>
                  <rect
                    x={mapX(spot.x) - 5}
                    y={mapY(spot.z) - 2.6}
                    width="10"
                    height="5.2"
                    fill="#10b981"
                    stroke="#052e16"
                    strokeWidth="0.7"
                  />
                </g>
              ))}

            {/* Landmarks: Garages & Fuel Stops */}
            {shouldDrawLayer('landmarks', filterCtx) && (
              <g>
                {LANDMARKS.garages.map((g) => (
                  <rect
                    key={g.id}
                    x={mapX(g.x) - 3.6}
                    y={mapY(g.z) - 3.6}
                    width="7.2"
                    height="7.2"
                    fill="#f5b51b"
                    stroke="#0b0f12"
                    strokeWidth="0.8"
                  />
                ))}
                {LANDMARKS.fuelStops.map((f) => (
                  <circle key={f.id} cx={mapX(f.x)} cy={mapY(f.z)} r="2.8" fill="#fb923c" stroke="#0b0f12" strokeWidth="0.6" />
                ))}
                {/* Bingu National Stadium — Scorchers vs Argentina */}
                <g>
                  <rect
                    x={mapX(LANDMARKS.scorchersStadium.x) - 11}
                    y={mapY(LANDMARKS.scorchersStadium.z) - 8.5}
                    width="22"
                    height="17"
                    rx="2"
                    fill="#14532d"
                    stroke="#facc15"
                    strokeWidth="1"
                  />
                  <line
                    x1={mapX(LANDMARKS.scorchersStadium.x)}
                    y1={mapY(LANDMARKS.scorchersStadium.z) - 7.5}
                    x2={mapX(LANDMARKS.scorchersStadium.x)}
                    y2={mapY(LANDMARKS.scorchersStadium.z) + 7.5}
                    stroke="#bbf7d0"
                    strokeWidth="0.6"
                  />
                  <circle
                    cx={mapX(LANDMARKS.scorchersStadium.x)}
                    cy={mapY(LANDMARKS.scorchersStadium.z)}
                    r="2.4"
                    fill="none"
                    stroke="#bbf7d0"
                    strokeWidth="0.6"
                  />
                  <text
                    x={mapX(LANDMARKS.scorchersStadium.x)}
                    y={mapY(LANDMARKS.scorchersStadium.z) - 11}
                    fill="#86efac"
                    fontSize="5.2"
                    fontWeight="800"
                    textAnchor="middle"
                  >
                    SCORCHERS STADIUM
                  </text>
                </g>
              </g>
            )}

            {/* Evidence: Courier Yard & Collectibles */}
            {shouldDrawLayer('courier', filterCtx) && (
              <rect
                x={mapX(CH1_LOCATIONS.courierTerminal.x) - 4.2}
                y={mapY(CH1_LOCATIONS.courierTerminal.z) - 4.2}
                width="8.4"
                height="8.4"
                fill="#22d3ee"
                stroke="#083344"
                strokeWidth="0.9"
              />
            )}
            {shouldDrawLayer('collectibles', filterCtx) &&
              COLLECTIBLES.map((c) => {
                const found = collectiblesFound.includes(c.id);
                return (
                  <circle
                    key={c.id}
                    cx={mapX(c.x)}
                    cy={mapY(c.z)}
                    r={found ? 1.9 : 2.6}
                    fill={found ? '#475569' : '#a3e635'}
                    stroke="#0c1215"
                    strokeWidth="0.6"
                  />
                );
              })}

            {/* Threats: ANPR gantry + active ambush + active police units */}
            {shouldDrawLayer('anpr', filterCtx) && (
              <line
                x1={mapX(-18)}
                y1={mapY(195)}
                x2={mapX(18)}
                y2={mapY(195)}
                stroke="#ef4444"
                strokeWidth="2.4"
              />
            )}
            {shouldDrawLayer('ambush', filterCtx) &&
              telemetry?.ambush?.phase &&
              telemetry.ambush.phase !== 'IDLE' &&
              telemetry.ambush.banditPositions.map((b, i) => (
                <polygon
                  key={`amb-${i}`}
                  points={`${mapX(b.x)},${mapY(b.z) - 4} ${mapX(b.x) + 4},${mapY(b.z)} ${mapX(b.x)},${mapY(b.z) + 4} ${mapX(b.x) - 4},${mapY(b.z)}`}
                  fill="#ef4444"
                  stroke="#fff"
                  strokeWidth="0.7"
                />
              ))}
            {shouldDrawLayer('police', filterCtx) &&
              visibleBlips
                .filter((b) => {
                  const k = mapTelemetryBlipKind(b.kind);
                  return k === 'police' || k === 'directorate' || k === 'roadblock' || k === 'military';
                })
                .map((p, i) => {
                  const k = mapTelemetryBlipKind(p.kind);
                  return (
                    <circle
                      key={`pol-${i}`}
                      cx={mapX(p.x)}
                      cy={mapY(p.z)}
                      r="2.9"
                      fill={k === 'roadblock' ? '#f59e0b' : k === 'directorate' ? '#eab308' : '#3b82f6'}
                      stroke="#e0f2fe"
                      strokeWidth="0.7"
                    />
                  );
                })}

            {/* Route line from player to active waypoint */}
            {waypoint && shouldDrawLayer('routes', filterCtx) && (
              <line
                x1={mapX(playerX)}
                y1={mapY(playerZ)}
                x2={mapX(waypoint.x)}
                y2={mapY(waypoint.z)}
                stroke="#38bdf8"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
            )}

            {/* Active Waypoint crosshair */}
            {waypoint && (
              <g data-testid="pause-map-waypoint">
                <circle cx={mapX(waypoint.x)} cy={mapY(waypoint.z)} r="6" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="1.3" />
                <line x1={mapX(waypoint.x) - 9} y1={mapY(waypoint.z)} x2={mapX(waypoint.x) + 9} y2={mapY(waypoint.z)} stroke="#38bdf8" strokeWidth="1" />
                <line x1={mapX(waypoint.x)} y1={mapY(waypoint.z) - 9} x2={mapX(waypoint.x)} y2={mapY(waypoint.z) + 9} stroke="#38bdf8" strokeWidth="1" />
              </g>
            )}

            {/* Player directional marker */}
            <g transform={`translate(${mapX(playerX).toFixed(1)}, ${mapY(playerZ).toFixed(1)}) rotate(${((-playerHeading * 180) / Math.PI).toFixed(1)})`}>
              <polygon points="0,-6.5 4.8,5 0,2.4 -4.8,5" fill="#fef08a" stroke="#090d11" strokeWidth="1.1" />
            </g>
          </svg>

          {/* Compass badge */}
          <div className="pointer-events-none absolute top-3 right-3 px-2 py-1 bg-[#070d12]/90 border border-white/15 rounded-[2px] font-mono-tabular text-[10px] font-bold text-amber-300">
            N ↑
          </div>

          {/* Click hint */}
          <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 bg-[#070d12]/88 border border-white/12 rounded-[2px] font-mono-tabular text-[10px] text-stone-300">
            {language === 'en' ? 'Click anywhere on map to set GPS waypoint' : 'Dinani pa mapu kuti muyike Pin ya GPS'}
          </div>
        </div>
      </div>

      {/* RIGHT SIDEBAR: Waypoint readout + Quick GPS destinations + Legend */}
      <aside className="flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-white/12 bg-[#080f14] overflow-y-auto">
        <div className="p-3 border-b border-white/12">
          <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400">
            {language === 'en' ? 'GPS Target' : 'Cholinga cha GPS'}
          </div>
          {waypoint ? (
            <div className="mt-1.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-display font-bold text-sky-300 truncate">
                  {waypoint.label || (language === 'en' ? 'Custom Pin' : 'Pin')}
                </div>
                <div className="font-mono-tabular text-[11px] text-stone-300">
                  {waypointDistM?.toLocaleString()} m · ({waypoint.x}, {waypoint.z})
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSetWaypoint(null)}
                className="px-2 py-1 text-[10px] font-mono-tabular uppercase border border-white/15 bg-[#0e171e] hover:bg-[#192833] text-stone-200 rounded-[2px] cursor-pointer shrink-0"
              >
                {language === 'en' ? 'Clear' : 'Chotsa'}
              </button>
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-stone-400 leading-snug">
              {language === 'en'
                ? 'Select a destination below or click directly on the map.'
                : 'Sankhani malo pansipa kapena dinani pa mapu.'}
            </p>
          )}
        </div>

        <div className="p-3 border-b border-white/12">
          <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400 mb-2">
            {language === 'en' ? 'Quick Waypoints' : 'Malo Ofulumira'}
          </div>
          <div className="space-y-1">
            {quickDestinations.map((dest) => {
              const dist = Math.round(Math.hypot(dest.x - playerX, dest.z - playerZ));
              const active = waypoint && Math.abs(waypoint.x - dest.x) < 4 && Math.abs(waypoint.z - dest.z) < 4;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onSetWaypoint({ x: dest.x, z: dest.z, label: dest.label })}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left border rounded-[2px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/70 text-white'
                      : 'bg-[#0b1319] border-white/8 hover:bg-[#121e27] hover:border-white/25 text-stone-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Crosshair className="w-3.5 h-3.5 shrink-0" style={{ color: dest.color }} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate leading-tight">{dest.label}</div>
                      <div className="text-[10px] text-stone-400 truncate leading-tight">{dest.sub}</div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[10px] text-stone-300 shrink-0">{dist}m</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-3 mt-auto">
          <MapLegendPanel
            filters={filters}
            language={language}
            inPursuit={inPursuit}
            plateAlert={plateAlert}
            airborne={airborne}
            chapter1={chapter1}
          />
        </div>
      </aside>
    </div>
  );
}
