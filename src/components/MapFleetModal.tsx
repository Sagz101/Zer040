import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createMalawiEnvTexture } from '../game/renderPipeline';
import { createProceduralTextures, disposeProceduralTextures } from '../game/textures';
import { createDirectorateCar, createPoliceCar, SHARED_VEHICLE_MATERIALS } from '../game/models';
import {
  loadGlbAssetBundle,
  upgradeDirectorate040WithGlb,
  upgradePolice990WithGlb,
  type GlbAssetBundle,
} from '../game/gltfAssets';
import { AIRCRAFT_KIND_ORDER, AIRCRAFT_PROFILES, isFixedWingKind } from '../game/flightPhysics';
import { AIRCRAFT_PARKING_SPOTS, bonusBranchX, hillsLoopX, lakeshoreLoopX, LANDMARKS, roadCenterX } from '../game/worldData';
import { getActiveProceduralRoads } from '../game/proceduralCity';
import {
  MOUNTAIN_PEAKS,
  MOUNTAIN_POLYLINES,
  lakeMalawiEastShoreX,
} from '../game/mountainRoads';
import {
  CITY_DISTRICTS,
  CROSS_CONNECTORS,
  DISTRICT_ORDER,
  MAP_CREDIT,
  RAILWAY_CROSSINGS,
  RIVER_BRIDGES,
  SHUTTLE_STOPS,
  eastbankRouteX,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  westernFreightX,
} from '../game/cityNetwork';
import { Language, TelemetrySnapshot } from '../types/game';
import { COLLECTIBLES, LAUNCH_AIRCRAFT_IDS } from '../game/progressionData';
import { ESCAPE_ANCHORS, STATIC_ESCAPE_CORRIDORS } from '../game/escapeGuidance';
import { CAMPAIGN_CHAPTERS, STORY_REACTION_LINES } from '../game/storyData';
import { CH1_LOCATIONS } from '../game/ch1Mission';
import { X } from 'lucide-react';

interface MapFleetModalProps {
  collectiblesFound?: string[];
  language?: Language;
  telemetry?: TelemetrySnapshot | null;
  initialTab?: 'fleets' | 'map';
  onClose: () => void;
}

export function MapFleetModal({
  collectiblesFound = [],
  language = 'en',
  telemetry = null,
  initialTab,
  onClose,
}: MapFleetModalProps) {
  const [tab, setTab] = useState<'fleets' | 'map'>(
    initialTab ?? (telemetry?.escapeGuidance?.active ? 'map' : 'fleets'),
  );
  const [lighting, setLighting] = useState<'day' | 'night' | 'rain'>('day');
  const [showAllAirframes, setShowAllAirframes] = useState(false);
  const [mapZoom, setMapZoom] = useState(1);
  const policeMountRef = useRef<HTMLDivElement | null>(null);
  const directorateMountRef = useRef<HTMLDivElement | null>(null);

  // Side-by-side live 3D turntables of the two patrol fleets
  useEffect(() => {
    if (tab !== 'fleets') return;
    const el1 = policeMountRef.current;
    const el2 = directorateMountRef.current;
    if (!el1 || !el2) return;

    const detectSoftwareGl = () => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    };
    const isSoftwareGl = detectSoftwareGl();

    const makeShowcase = (mount: HTMLDivElement, kind: 'police' | 'directorate') => {
      const w = Math.max(240, mount.clientWidth);
      const h = 220;
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const bgHex = lighting === 'day' ? 0xcfd8dc : lighting === 'rain' ? 0x455a64 : 0x0f172a;
      scene.background = new THREE.Color(bgHex);
      const { envTex, skyTex } = createMalawiEnvTexture(
        renderer,
        lighting === 'night' ? 'night' : 'day',
        lighting === 'rain' ? 'rain' : 'clear',
        false,
      );
      scene.environment = envTex;

      const cam = new THREE.PerspectiveCamera(42, w / h, 0.2, 50);
      cam.position.set(4.5, 2.5, 4.8);
      cam.lookAt(0, 0.9, 0);

      const hemi = new THREE.HemisphereLight(
        lighting === 'night' ? 0x3b82f6 : 0xffffff,
        0x334155,
        lighting === 'night' ? 0.35 : 0.85,
      );
      const sun = new THREE.DirectionalLight(
        0xfff2d6,
        lighting === 'day' ? 1.8 : lighting === 'rain' ? 0.95 : 0.4,
      );
      sun.position.set(5, 8, 5);
      scene.add(hemi, sun);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 0.14, 28),
        new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7 }),
      );
      pad.position.y = -0.07;
      scene.add(pad);

      const textures = createProceduralTextures(renderer);
      const rig =
        kind === 'police'
          ? createPoliceCar(textures)
          : createDirectorateCar(textures, '040 MG 001');
      const model = rig.root;
      scene.add(model);

      let frameId = 0;
      let timerId = 0;
      let disposed = false;
      let angle = 0.6;
      let loadedBundle: GlbAssetBundle | null = null;

      void loadGlbAssetBundle([kind === 'police' ? 'car_police' : 'car_scout_4x4'])
        .then((bundle) => {
          if (!bundle) return;
          if (disposed) {
            bundle.dispose();
            return;
          }
          loadedBundle = bundle;
          if (kind === 'police') {
            upgradePolice990WithGlb(rig as ReturnType<typeof createPoliceCar>, bundle, textures);
          } else {
            upgradeDirectorate040WithGlb(
              rig as ReturnType<typeof createDirectorateCar>,
              bundle,
              textures,
              '040 MG 001',
            );
          }
        })
        .catch(() => {
          // Keep procedural fallback if offline in test environments
        });

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          timerId = window.setTimeout(cb, 90);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 90);
          }
        };
        timerId = window.setTimeout(poll, 8);
      };

      const renderLoop = () => {
        if (disposed) return;
        angle += isSoftwareGl ? 0.04 : 0.008;
        model.rotation.y = angle;
        renderer.render(scene, cam);
        if (isSoftwareGl) {
          afterDraw(renderLoop);
        } else {
          frameId = requestAnimationFrame(renderLoop);
        }
      };
      renderLoop();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(timerId);
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              if (!SHARED_VEHICLE_MATERIALS.has(m)) m.dispose();
            });
          } else if (mat && !SHARED_VEHICLE_MATERIALS.has(mat)) {
            mat.dispose();
          }
        });
        disposeProceduralTextures(textures);
        loadedBundle?.dispose();
        loadedBundle = null;
        envTex.dispose();
        skyTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    };

    const cleanup1 = makeShowcase(el1, 'police');
    const cleanup2 = makeShowcase(el2, 'directorate');
    return () => {
      cleanup1();
      cleanup2();
    };
  }, [tab, lighting]);

  // SVG coordinate helper for Extended North-Up Map Overview (world x: -1150..1150, z: -1350..1150)
  const mapX = (wx: number) => 250 + wx * 0.21;
  const mapY = (wz: number) => 22 + ((wz + 1320) / 2450) * 494;

  const lakePolygonPoints = (() => {
    const pts: string[] = [];
    pts.push(`${mapX(218).toFixed(1)},${mapY(-910).toFixed(1)}`);
    for (let z = -910; z <= 215; z += 45) {
      pts.push(`${mapX(lakeMalawiEastShoreX(z)).toFixed(1)},${mapY(z).toFixed(1)}`);
    }
    pts.push(`${mapX(lakeMalawiEastShoreX(215)).toFixed(1)},${mapY(215).toFixed(1)}`);
    pts.push(`${mapX(218).toFixed(1)},${mapY(215).toFixed(1)}`);
    return pts.join(' ');
  })();

  const buildPath = (fn: (z: number) => number, zStart: number, zEnd: number) => {
    const pts: string[] = [];
    for (let z = zStart; z <= zEnd; z += 18) {
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${mapX(fn(z)).toFixed(1)} ${mapY(z).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const buildHorizPath = (fn: (x: number) => number, xStart: number, xEnd: number) => {
    const pts: string[] = [];
    for (let x = xStart; x <= xEnd; x += 12) {
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${mapX(x).toFixed(1)} ${mapY(fn(x)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-6xl rounded-2xl border border-white/15 bg-[#0B1215] overflow-hidden shadow-[0_32px_100px_rgba(0,0,0,.7)] max-h-[96vh] flex flex-col">
        <div className="chitenje-strip shrink-0" />
        <div className="p-5 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('fleets')}
              className={`rounded-lg px-4 py-2 font-display text-xs font-bold cursor-pointer ${
                tab === 'fleets'
                  ? 'bg-amber-500 text-[#0c1215]'
                  : 'bg-[#172229] text-stone-300 hover:text-white'
              }`}
            >
              Side-by-Side Patrol Fleets
            </button>
            <button
              onClick={() => setTab('map')}
              className={`rounded-lg px-4 py-2 font-display text-xs font-bold cursor-pointer ${
                tab === 'map'
                  ? 'bg-amber-500 text-[#0c1215]'
                  : 'bg-[#172229] text-stone-300 hover:text-white'
              }`}
            >
              Labelled Malawi Map Overview
            </button>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {tab === 'fleets' ? (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-stone-300">
                Inspect both 3D patrol fleets from front, side, and rear under Day, Night, and Rain lighting.
              </p>
              <div className="flex items-center gap-1.5">
                {(['day', 'night', 'rain'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setLighting(mode)}
                    className={`rounded px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                      lighting === mode
                        ? 'bg-sky-500 text-[#081217]'
                        : 'bg-[#172229] text-stone-300'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/15 bg-[#0b1115] p-3">
                <div ref={policeMountRef} className="w-full h-[220px] rounded-lg overflow-hidden" />
                <div className="mt-3">
                  <div className="font-display text-sm font-bold text-sky-300">
                    Malawi Police · 990 Rapid Response 4×4 &amp; Hover Bike
                  </div>
                  <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                    White boxy 4×4 pickup plus high-speed <strong className="text-cyan-300">MPS 990 Hover Bike</strong> with repulsor thrusters, dark-blue side stripe, dual blue lights, and canopy marked <strong className="text-white">990 RAPID RESPONSE</strong>. Selectable in Patrol Setup!
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-[#0b1115] p-3">
                <div ref={directorateMountRef} className="w-full h-[220px] rounded-lg overflow-hidden" />
                <div className="mt-3">
                  <div className="font-display text-sm font-bold text-amber-300">
                    Road Traffic Directorate · 040 MG 001 / 002 / 003 Land Rover 4×4 SUV &amp; Hover Bike
                  </div>
                  <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                    Heavy-duty white Land Rover Defender 4×4 plus futuristic <strong className="text-amber-200">040 Hover Bike</strong> interceptor with dual-tone blue/amber sirens and prominent <strong className="text-white">040</strong> crests. Executes high-speed intersection cutoffs and pursues suspects on foot.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/15 bg-[#0d171c] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <div className="font-display text-sm font-bold text-amber-300">
                    Chisamba Launch Air Fleet (3 Featured · {AIRCRAFT_KIND_ORDER.length} Reserve)
                  </div>
                  <p className="text-[11px] text-stone-400">
                    Dornier 228, SA 341 Gazelle, and Chisamba Glider lead the launch roster. Walk to any apron pad and press [E].
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllAirframes((v) => !v)}
                  className="rounded-lg border border-teal-500/40 bg-[#0d2226] hover:bg-[#143339] px-3 py-1.5 min-h-[44px] font-mono-tabular text-[11px] font-bold text-teal-200 cursor-pointer"
                >
                  {showAllAirframes ? 'Hide Reserve (11)' : `Show All ${AIRCRAFT_KIND_ORDER.length} Airframes`}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {LAUNCH_AIRCRAFT_IDS.map((kind) => {
                  const prof = AIRCRAFT_PROFILES[kind];
                  const spot = AIRCRAFT_PARKING_SPOTS[kind];
                  const isPlane = isFixedWingKind(kind);
                  return (
                    <div
                      key={kind}
                      className="rounded-lg border border-amber-400/40 bg-[#141d23] px-3 py-2.5 flex flex-col justify-between gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-white truncate">
                          {prof.label}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            isPlane
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-teal-500/20 text-teal-300'
                          }`}
                        >
                          {kind === 'glider' ? 'Glider' : isPlane ? 'Plane' : 'Heli'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-stone-300">
                        <span>Max {Math.round(prof.maxAirspeedMs * 3.6)} km/h</span>
                        <span>
                          Pad ({spot.x}, {spot.z})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {showAllAirframes && (
                <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {AIRCRAFT_KIND_ORDER.filter((k) => !LAUNCH_AIRCRAFT_IDS.includes(k)).map((kind) => {
                    const prof = AIRCRAFT_PROFILES[kind];
                    const spot = AIRCRAFT_PARKING_SPOTS[kind];
                    const isPlane = isFixedWingKind(kind);
                    return (
                      <div
                        key={kind}
                        className="rounded-lg border border-white/10 bg-[#10181f] px-3 py-2 flex flex-col justify-between gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-stone-200 truncate">
                            {prof.label}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              isPlane
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {isPlane ? 'Plane' : 'Heli'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-stone-400">
                          <span>Max {Math.round(prof.maxAirspeedMs * 3.6)} km/h</span>
                          <span>
                            Pad ({spot.x}, {spot.z})
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="mt-3 text-[10px] text-stone-400 leading-relaxed border-t border-white/10 pt-2">
                3D ground vehicles &amp; flyable aircraft use open-source CC0 / Sketchfab-style GLTF models bundled locally in <code className="text-stone-300">/public/models/</code>.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-4 items-start">
            <div className="md:col-span-3 rounded-xl border border-white/15 bg-[#0b1115] p-3">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[11px] font-display font-bold text-amber-300">
                  {language === 'en'
                    ? 'Lilongwe 2063 Open-World Map (North Up)'
                    : 'Mapu a Lilongwe 2063 (Kumpoto Pamwamba)'}
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5">
                    <button type="button" aria-label="Zoom out" onClick={() => setMapZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))))} className="h-7 w-7 rounded text-sm font-bold text-stone-200 hover:bg-white/10">−</button>
                    <button type="button" aria-label="Reset map zoom" onClick={() => setMapZoom(1)} className="h-7 min-w-10 rounded px-1 font-mono-tabular text-[9px] text-cyan-200 hover:bg-white/10">{Math.round(mapZoom * 100)}%</button>
                    <button type="button" aria-label="Zoom in" onClick={() => setMapZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(1))))} className="h-7 w-7 rounded text-sm font-bold text-stone-200 hover:bg-white/10">+</button>
                  </div>
                  <span className="rounded bg-white/10 px-2 py-1 font-mono-tabular text-[10px] font-bold text-cyan-300">N ↑</span>
                </div>
              </div>
              <svg viewBox={`${250 - 250 / mapZoom} ${270 - 270 / mapZoom} ${500 / mapZoom} ${540 / mapZoom}`} className="w-full h-auto rounded-lg bg-[#091015] border border-white/10" role="img" aria-label="Lilongwe 2063 world map with districts, roads, landmarks and player start">
                <defs>
                  <marker
                    id="escapeArrowHead"
                    viewBox="0 0 10 10"
                    refX="7.5"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 L 2.5 5 z" fill="#4ade80" stroke="#052e16" strokeWidth="0.8" />
                  </marker>
                  <marker
                    id="escapeArrowSoft"
                    viewBox="0 0 10 10"
                    refX="7.5"
                    refY="5"
                    markerWidth="5.2"
                    markerHeight="5.2"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 L 2.5 5 z" fill="#22c55e" />
                  </marker>
                </defs>
                {/* Tactical Coordinate Grid Lines */}
                {[-900, -600, -300, 0, 300, 600, 900].map((gx) => (
                  <line
                    key={`gx-${gx}`}
                    x1={mapX(gx)}
                    y1="0"
                    x2={mapX(gx)}
                    y2="540"
                    stroke="rgba(148, 163, 184, 0.08)"
                    strokeWidth="0.8"
                  />
                ))}
                {[-1200, -900, -600, -300, 0, 300, 600, 900].map((gz) => (
                  <line
                    key={`gz-${gz}`}
                    x1="0"
                    y1={mapY(gz)}
                    x2="500"
                    y2={mapY(gz)}
                    stroke="rgba(148, 163, 184, 0.08)"
                    strokeWidth="0.8"
                  />
                ))}

                {/* District Zones (MapAction Anchors + Fictional Chisamba North Sector) */}
                {DISTRICT_ORDER.map((id) => {
                  const d = CITY_DISTRICTS[id];
                  const x1 = mapX(d.bounds.minX);
                  const x2 = mapX(d.bounds.maxX);
                  const y1 = mapY(d.bounds.minZ);
                  const y2 = mapY(d.bounds.maxZ);
                  const isFictional = d.anchorType === 'fictional2063';
                  const fill =
                    id === 'oldTown'
                      ? 'rgba(245, 158, 11, 0.08)'
                      : id === 'capitalCentre'
                        ? 'rgba(56, 189, 248, 0.08)'
                        : id === 'westRail'
                          ? 'rgba(148, 163, 184, 0.08)'
                          : id === 'eastbank'
                            ? 'rgba(45, 212, 191, 0.08)'
                            : id === 'northernGateway'
                              ? 'rgba(99, 102, 241, 0.07)'
                              : id === 'chisamba'
                                ? 'rgba(250, 204, 21, 0.07)'
                                : 'rgba(16, 185, 129, 0.07)';
                  return (
                    <g key={id}>
                      <rect
                        x={x1}
                        y={y1}
                        width={Math.max(8, x2 - x1)}
                        height={Math.max(8, y2 - y1)}
                        fill={fill}
                        stroke={isFictional ? 'rgba(250, 204, 21, 0.35)' : 'rgba(148, 163, 184, 0.22)'}
                        strokeWidth="1"
                        strokeDasharray={isFictional ? '4 3' : undefined}
                        rx="4"
                      />
                    </g>
                  );
                })}

                {/* Lake Malawi East Bay & Cape Maclear Shoreline */}
                <polygon
                  points={lakePolygonPoints}
                  fill="#134e6f"
                  opacity="0.74"
                  stroke="#38bdf8"
                  strokeWidth="1.1"
                />
                <text x={mapX(460)} y={mapY(-280)} fill="#93c5fd" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                  LAKE MALAWI
                </text>

                {/* Mountain Peaks & Topographic Massif Contours */}
                {MOUNTAIN_PEAKS.map((pk) => (
                  <g key={pk.id} opacity="0.85">
                    <circle
                      cx={mapX(pk.x)}
                      cy={mapY(pk.z)}
                      r={Math.max(8, pk.radius * 0.14)}
                      fill="rgba(120, 113, 108, 0.14)"
                      stroke="rgba(168, 162, 158, 0.3)"
                      strokeWidth="0.8"
                      strokeDasharray="3 2"
                    />
                    <polygon
                      points={`${mapX(pk.x)},${mapY(pk.z) - 4.5} ${mapX(pk.x) + 4.2},${mapY(pk.z) + 3.2} ${mapX(pk.x) - 4.2},${mapY(pk.z) + 3.2}`}
                      fill="#a8a29e"
                      stroke="#1c1917"
                      strokeWidth="0.7"
                    />
                  </g>
                ))}

                {/* Extended Mountain Passes (Tarmac & Earthy Mulanje Laterite Gravel) */}
                {MOUNTAIN_POLYLINES.map((route) => {
                  const ptsStr = route.points
                    .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.z).toFixed(1)}`)
                    .join(' ');
                  const isGravel = route.surface === 'mountainGravel';
                  return (
                    <g key={route.id}>
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke="#05080b"
                        strokeWidth={isGravel ? 4.8 : 5.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke={isGravel ? '#d97706' : '#64748b'}
                        strokeWidth={isGravel ? 2.9 : 3.3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={isGravel ? '5 2.5' : undefined}
                      />
                    </g>
                  );
                })}

                {/* Expanded Procedural Outer Ring Roads & District Street Grid */}
                {getActiveProceduralRoads().map((r) => (
                  <line
                    key={r.id}
                    x1={mapX(r.x1)}
                    y1={mapY(r.z1)}
                    x2={mapX(r.x2)}
                    y2={mapY(r.z2)}
                    stroke={r.kind === 'ring' ? '#64748b' : r.kind === 'avenue' ? '#475569' : '#334155'}
                    strokeWidth={r.kind === 'ring' ? 3.2 : r.kind === 'avenue' ? 2.4 : 1.4}
                    opacity={r.kind === 'randomStreet' ? 0.72 : 0.9}
                  />
                ))}

                {/* Lilongwe River & Lingadzi Tributary */}
                <path
                  d={buildHorizPath(lilongweRiverZ, -175, 148)}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="6.5"
                  opacity="0.72"
                />
                <path
                  d={buildHorizPath(lingadziStreamZ, 42, 148)}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="4.5"
                  opacity="0.65"
                />

                {/* Railway Corridor + Level Crossing & Overpass */}
                <path
                  d={buildPath(railwayTrackX, -190, 430)}
                  fill="none"
                  stroke="#a8a29e"
                  strokeWidth="3"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={mapX(RAILWAY_CROSSINGS.levelCrossingX)}
                  cy={mapY(RAILWAY_CROSSINGS.levelCrossingZ)}
                  r="4.5"
                  fill="#ef4444"
                  stroke="#fef08a"
                  strokeWidth="1.2"
                />
                <rect
                  x={mapX(RAILWAY_CROSSINGS.overpassX) - 5}
                  y={mapY(RAILWAY_CROSSINGS.overpassZ) - 3}
                  width="10"
                  height="6"
                  fill="#eab308"
                  rx="1"
                />

                {/* Southgate Outer Loop (Local 1 lane/dir), Market Street & East-West Cross-Connectors with Casings */}
                {[-104, -62, 62, 104].map((armX) => (
                  <g key={`sg_arm_${armX}`}>
                    <line x1={mapX(armX)} y1={mapY(420)} x2={mapX(armX)} y2={mapY(260)} stroke="#05080b" strokeWidth="5.2" />
                    <line x1={mapX(armX)} y1={mapY(420)} x2={mapX(armX)} y2={mapY(260)} stroke="#475569" strokeWidth="3.5" />
                  </g>
                ))}
                {[
                  [30.3, 256, 30.3, 356, 2.8],
                  [0, 349.5, 36, 349.5, 3.0],
                  [-6, 330, 106, 330, 3.4],
                  [-108, 330, -58, 330, 3.4],
                  [70, -142, 70, -8, 4.0],
                  [112, -185, 70, -135, 3.8],
                  [-135, -140, -135, -8, 4.0],
                  [-148, -140, -135, -118, 3.8],
                  [-142, -18, -104, -18, 4.4],
                ].map(([x1, z1, x2, z2, sw], idx) => (
                  <g key={`minor_tarmac_${idx}`}>
                    <line x1={mapX(x1)} y1={mapY(z1)} x2={mapX(x2)} y2={mapY(z2)} stroke="#05080b" strokeWidth={sw + 2} />
                    <line x1={mapX(x1)} y1={mapY(z1)} x2={mapX(x2)} y2={mapY(z2)} stroke="#64748b" strokeWidth={sw} />
                  </g>
                ))}
                {CROSS_CONNECTORS.map((conn) => (
                  <g key={conn.id}>
                    <line
                      x1={mapX(conn.minX)}
                      y1={mapY(conn.z)}
                      x2={mapX(conn.maxX)}
                      y2={mapY(conn.z)}
                      stroke="#05080b"
                      strokeWidth={conn.tier === 'local' ? 5.5 : conn.tier === 'motorway' ? 7.5 : 6.5}
                    />
                    <line
                      x1={mapX(conn.minX)}
                      y1={mapY(conn.z)}
                      x2={mapX(conn.maxX)}
                      y2={mapY(conn.z)}
                      stroke={conn.tier === 'local' ? '#475569' : conn.tier === 'motorway' ? '#94a3b8' : '#64748b'}
                      strokeWidth={conn.tier === 'local' ? 3.5 : conn.tier === 'motorway' ? 5.2 : 4.5}
                    />
                  </g>
                ))}

                {/* Blantyre Hills West Arterial & Lake Malawi Eastern Tarmac Loop */}
                <path d={buildPath(hillsLoopX, -240, 160)} fill="none" stroke="#05080b" strokeWidth="6.4" />
                <path d={buildPath(hillsLoopX, -240, 160)} fill="none" stroke="#64748b" strokeWidth="4.5" />
                <path d={buildPath(lakeshoreLoopX, -240, 140)} fill="none" stroke="#05080b" strokeWidth="6.0" />
                <path d={buildPath(lakeshoreLoopX, -240, 140)} fill="none" stroke="#64748b" strokeWidth="4.2" />

                {/* Western Freight Connector & Eastbank Bridge Route */}
                <path d={buildPath(westernFreightX, -20, 260)} fill="none" stroke="#05080b" strokeWidth="7" />
                <path d={buildPath(westernFreightX, -20, 260)} fill="none" stroke="#64748b" strokeWidth="5" />
                <path d={buildPath(eastbankRouteX, -20, 250)} fill="none" stroke="#05080b" strokeWidth="7" />
                <path d={buildPath(eastbankRouteX, -20, 250)} fill="none" stroke="#64748b" strokeWidth="5" />

                {/* Main M1 Spine with dark road casings: Old Town Local -> Capital Triple Boulevard -> Northern Motorway */}
                <path d={buildPath(roadCenterX, 248, 425)} fill="none" stroke="#05080b" strokeWidth="7.5" />
                <path d={buildPath(roadCenterX, 248, 425)} fill="none" stroke="#94a3b8" strokeWidth="5" />
                <path d={buildPath(roadCenterX, 105, 248)} fill="none" stroke="#05080b" strokeWidth="11.5" />
                <path d={buildPath(roadCenterX, 105, 248)} fill="none" stroke="#cbd5e1" strokeWidth="9" />
                <path d={buildPath(roadCenterX, 108, 244)} fill="none" stroke="#16a34a" strokeWidth="2" />
                <path d={buildPath(roadCenterX, -360, 105)} fill="none" stroke="#05080b" strokeWidth="10" />
                <path d={buildPath(roadCenterX, -360, 105)} fill="none" stroke="#e2e8f0" strokeWidth="7.5" />
                <path
                  d={buildPath(roadCenterX, -360, 105)}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                />

                {/* Major Cross-Connector Junction Rings */}
                {CROSS_CONNECTORS.map((conn) => {
                  const mx = roadCenterX(conn.z);
                  if (mx < conn.minX || mx > conn.maxX) return null;
                  return (
                    <circle
                      key={`j-${conn.id}`}
                      cx={mapX(mx)}
                      cy={mapY(conn.z)}
                      r="3.2"
                      fill="#0b1115"
                      stroke="#cbd5e1"
                      strokeWidth="1.2"
                    />
                  );
                })}

                {/* Southern Highlands Bonus Branch */}
                <path
                  d={buildPath(bonusBranchX, -335, -170)}
                  fill="none"
                  stroke="#c084fc"
                  strokeWidth="3.5"
                  strokeDasharray="4 3"
                />

                {/* Chapter 1 player start: on foot at Mercy's Capital Garage, beside the starter vehicle. */}
                <g data-map-marker="chapter-one-start">
                  <circle cx={mapX(CH1_LOCATIONS.garageSpawn.x)} cy={mapY(CH1_LOCATIONS.garageSpawn.z)} r="10" fill="rgba(245,158,11,.18)" stroke="#fbbf24" strokeWidth="1.6" />
                  <path d={`M ${mapX(CH1_LOCATIONS.garageSpawn.x)} ${mapY(CH1_LOCATIONS.garageSpawn.z)-6} L ${mapX(CH1_LOCATIONS.garageSpawn.x)+5} ${mapY(CH1_LOCATIONS.garageSpawn.z)+4} L ${mapX(CH1_LOCATIONS.garageSpawn.x)-5} ${mapY(CH1_LOCATIONS.garageSpawn.z)+4} Z`} fill="#fbbf24" stroke="#451a03" strokeWidth="0.8" />
                  <text x={mapX(CH1_LOCATIONS.garageSpawn.x)+13} y={mapY(CH1_LOCATIONS.garageSpawn.z)-7} fill="#fde68a" fontSize="7.5" fontWeight="bold">CH.1 START · MERCY'S GARAGE</text>
                </g>

                {/* Capital Roundabout */}
                <circle cx={mapX(0)} cy={mapY(260)} r="10" fill="#166534" stroke="#cbd5e1" strokeWidth="3.5" />

                {/* River Bridges */}
                {RIVER_BRIDGES.map((b) => (
                  <g key={b.id}>
                    <line
                      x1={mapX(b.x)}
                      y1={mapY(b.z + b.halfSpanZ)}
                      x2={mapX(b.x)}
                      y2={mapY(b.z - b.halfSpanZ)}
                      stroke={b.isSignatureEastbank ? '#38bdf8' : '#e2e8f0'}
                      strokeWidth={b.tier === 'boulevard' ? 9 : 6.5}
                    />
                  </g>
                ))}

                {/* Runways */}
                <line x1={mapX(0)} y1={mapY(-605)} x2={mapX(0)} y2={mapY(-375)} stroke="#f8fafc" strokeWidth="10" />
                <line
                  x1={mapX(LANDMARKS.lakeshoreStrip.x)}
                  y1={mapY(LANDMARKS.lakeshoreStrip.z - 80)}
                  x2={mapX(LANDMARKS.lakeshoreStrip.x)}
                  y2={mapY(LANDMARKS.lakeshoreStrip.z + 80)}
                  stroke="#22c55e"
                  strokeWidth="7"
                />
                <line
                  x1={mapX(LANDMARKS.highlandStrip.x)}
                  y1={mapY(LANDMARKS.highlandStrip.z - 52)}
                  x2={mapX(LANDMARKS.highlandStrip.x)}
                  y2={mapY(LANDMARKS.highlandStrip.z + 52)}
                  stroke="#f59e0b"
                  strokeWidth="7"
                />

                {/* District & Landmark Labels with MapAction Area Tags */}
                <text x={mapX(0)} y={mapY(-580)} fill="#facc15" fontSize="9.5" fontWeight="bold" textAnchor="middle">
                  CHISAMBA AIRSTRIP (Fictional North Sector)
                </text>
                <text x={mapX(-52)} y={mapY(-165)} fill="#c7d2fe" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                  NORTHERN GATEWAY · M1 (Areas 25–29→52–54)
                </text>
                <text x={mapX(0)} y={mapY(20)} fill="#67e8f9" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  ANPR WEIGHBRIDGE &amp; EV HUB
                </text>
                <text x={mapX(LANDMARKS.highlandStrip.x + 8)} y={mapY(LANDMARKS.highlandStrip.z - 58)} fill="#fbbf24" fontSize="7.5" fontWeight="bold" textAnchor="start">
                  HIGHLAND (HARD)
                </text>
                <text x={mapX(104)} y={mapY(-85)} fill="#86efac" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  LAKESIDE (EASY)
                </text>
                <text x={mapX(-106)} y={mapY(108)} fill="#cbd5e1" fontSize="8" fontWeight="bold" textAnchor="middle">
                  WEST RAIL (Areas 47–50)
                </text>
                <text x={mapX(-106)} y={mapY(122)} fill="#fde68a" fontSize="7" textAnchor="middle">
                  Gantry &amp; Overpass
                </text>
                <text x={mapX(0)} y={mapY(176)} fill="#bae6fd" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                  CAPITAL CENTRE (Areas 14,15,18,20)
                </text>
                <text x={mapX(95)} y={mapY(135)} fill="#99f6e4" fontSize="8" fontWeight="bold" textAnchor="middle">
                  EASTBANK (41,43,44)
                </text>
                <text x={mapX(78)} y={mapY(222)} fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="middle">
                  Eastbank Bridge
                </text>
                <text x={mapX(0)} y={mapY(336)} fill="#fcd34d" fontSize="8" fontWeight="bold" textAnchor="middle">
                  OLD TOWN MARKET (Areas 1–3, 5)
                </text>
                <text x={mapX(0)} y={mapY(428)} fill="#86efac" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  SOUTHGATE (Areas 22–24, 36, 38)
                </text>
                <text x={mapX(-880)} y={mapY(-255)} fill="#e2e8f0" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  DEDZA PASS (60m)
                </text>
                <text x={mapX(-490)} y={mapY(1070)} fill="#fbbf24" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  MULANJE GRAVEL PASS (66m)
                </text>
                <text x={mapX(-520)} y={mapY(-1205)} fill="#cbd5e1" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  CHIKANGAWA CREST (48m)
                </text>
                <text x={mapX(900)} y={mapY(-430)} fill="#99f6e4" fontSize="7" fontWeight="bold" textAnchor="middle">
                  CAPE MACLEAR
                </text>

                {/* Remote regional settlements connected by the mountain highway network */}
                <g>
                  <circle cx={mapX(0)} cy={mapY(-830)} r="5" fill="#a3e635" stroke="#365314" strokeWidth="1.4" />
                  <text x={mapX(22)} y={mapY(-852)} fill="#d9f99d" fontSize="7" fontWeight="bold">CHIKANGAWA GATEWAY</text>
                  <circle cx={mapX(25)} cy={mapY(985)} r="5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
                  <text x={mapX(75)} y={mapY(1010)} fill="#fde68a" fontSize="7" fontWeight="bold">MULANJE GATEWAY</text>
                  <circle cx={mapX(895)} cy={mapY(-395)} r="5" fill="#2dd4bf" stroke="#134e4a" strokeWidth="1.4" />
                  <text x={mapX(895)} y={mapY(-365)} fill="#99f6e4" fontSize="7" fontWeight="bold" textAnchor="middle">CAPE MACLEAR SETTLEMENT</text>
                  <circle cx={mapX(-1020)} cy={mapY(-205)} r="5" fill="#c4b5fd" stroke="#4c1d95" strokeWidth="1.4" />
                  <text x={mapX(-1010)} y={mapY(-175)} fill="#ddd6fe" fontSize="7" fontWeight="bold" textAnchor="middle">DEDZA ESCARPMENT GATEWAY</text>
                </g>

                {/* Shuttle Bay Markers */}
                {SHUTTLE_STOPS.map((s) => (
                  <circle
                    key={s.id}
                    cx={mapX(s.x)}
                    cy={mapY(s.z)}
                    r="3.2"
                    fill="#22d3ee"
                    stroke="#083344"
                    strokeWidth="1"
                  />
                ))}

                {LANDMARKS.garages.map((g) => (
                  <g key={g.id}>
                    <rect x={mapX(g.x) - 6} y={mapY(g.z) - 6} width="12" height="12" fill="#0284c7" rx="2" />
                    <text x={mapX(g.x)} y={mapY(g.z) + 3} fill="#fff" fontSize="8" fontWeight="bold" textAnchor="middle">G</text>
                  </g>
                ))}
                {LANDMARKS.fuelStops.map((f) => (
                  <g key={f.id}>
                    <rect x={mapX(f.x) - 6} y={mapY(f.z) - 6} width="12" height="12" fill="#d97706" rx="2" />
                    <text x={mapX(f.x)} y={mapY(f.z) + 3} fill="#fff" fontSize="8" fontWeight="bold" textAnchor="middle">F</text>
                  </g>
                ))}
                {LANDMARKS.markets.map((m) => (
                  <g key={m.id}>
                    <rect x={mapX(m.x) - 6} y={mapY(m.z) - 6} width="12" height="12" fill="#16a34a" rx="2" />
                    <text x={mapX(m.x)} y={mapY(m.z) + 3} fill="#fff" fontSize="8" fontWeight="bold" textAnchor="middle">M</text>
                  </g>
                ))}
                {LANDMARKS.busStops.map((b) => (
                  <g key={b.id}>
                    <rect x={mapX(b.x) - 6} y={mapY(b.z) - 6} width="12" height="12" fill="#4f46e5" rx="2" />
                    <text x={mapX(b.x)} y={mapY(b.z) + 3} fill="#fff" fontSize="8" fontWeight="bold" textAnchor="middle">B</text>
                  </g>
                ))}

                {/* Tree Canopy Spotter-Cover Refuges */}
                {ESCAPE_ANCHORS.filter((a) => a.coverKind === 'canopy').map((c) => (
                  <g key={c.id}>
                    <circle
                      cx={mapX(c.x)}
                      cy={mapY(c.z)}
                      r="5.5"
                      fill="rgba(22, 163, 74, 0.35)"
                      stroke="#4ade80"
                      strokeWidth="1.1"
                    />
                    <circle cx={mapX(c.x)} cy={mapY(c.z)} r="2" fill="#bbf7d0" />
                  </g>
                ))}

                {/* Recommended Breakaway Escape Corridors with Directional Arrows */}
                {STATIC_ESCAPE_CORRIDORS.map((corridor) => {
                  const hasLiveEscape = Boolean(telemetry?.escapeGuidance?.active);
                  return (
                    <g key={corridor.id} opacity={hasLiveEscape ? 0.38 : 0.85}>
                      {corridor.waypoints.slice(0, -1).map((pt, idx) => {
                        const nxt = corridor.waypoints[idx + 1];
                        return (
                          <line
                            key={`${corridor.id}-${idx}`}
                            x1={mapX(pt[0])}
                            y1={mapY(pt[1])}
                            x2={mapX(nxt[0])}
                            y2={mapY(nxt[1])}
                            stroke="#22c55e"
                            strokeWidth="2.1"
                            strokeDasharray="4 3"
                            markerEnd="url(#escapeArrowSoft)"
                          />
                        );
                      })}
                    </g>
                  );
                })}

                {/* Live Driver Escape Guidance Route, Arrows, Threats (990/040) & Player Position */}
                {telemetry?.escapeGuidance?.active && (
                  <g data-testid="map-live-escape-overlay">
                    {telemetry.escapeGuidance.altWaypoints &&
                      telemetry.escapeGuidance.altWaypoints.length >= 2 &&
                      telemetry.escapeGuidance.altWaypoints.slice(0, -1).map((pt, idx) => {
                        const nxt = telemetry.escapeGuidance!.altWaypoints![idx + 1];
                        return (
                          <line
                            key={`alt-esc-${idx}`}
                            x1={mapX(pt[0])}
                            y1={mapY(pt[1])}
                            x2={mapX(nxt[0])}
                            y2={mapY(nxt[1])}
                            stroke="#22c55e"
                            strokeOpacity="0.48"
                            strokeWidth="2"
                            strokeDasharray="4 4"
                            markerEnd="url(#escapeArrowSoft)"
                          />
                        );
                      })}
                    {telemetry.escapeGuidance.waypoints.length >= 2 && (
                      <>
                        <polyline
                          points={telemetry.escapeGuidance.waypoints
                            .map(([wx, wz]) => `${mapX(wx).toFixed(1)},${mapY(wz).toFixed(1)}`)
                            .join(' ')}
                          fill="none"
                          stroke="#052e16"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {telemetry.escapeGuidance.waypoints.slice(0, -1).map((pt, idx) => {
                          const nxt = telemetry.escapeGuidance!.waypoints[idx + 1];
                          return (
                            <line
                              key={`live-esc-${idx}`}
                              x1={mapX(pt[0])}
                              y1={mapY(pt[1])}
                              x2={mapX(nxt[0])}
                              y2={mapY(nxt[1])}
                              stroke="#4ade80"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              markerEnd="url(#escapeArrowHead)"
                            />
                          );
                        })}
                      </>
                    )}
                    <circle
                      cx={mapX(telemetry.escapeGuidance.targetX)}
                      cy={mapY(telemetry.escapeGuidance.targetZ)}
                      r="9.5"
                      fill="rgba(34, 197, 94, 0.25)"
                      stroke="#4ade80"
                      strokeWidth="2"
                    />
                    <text
                      x={mapX(telemetry.escapeGuidance.targetX)}
                      y={mapY(telemetry.escapeGuidance.targetZ) - 12}
                      fill="#86efac"
                      fontSize="7.5"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {telemetry.escapeGuidance.coverKind === 'spareCar' ? 'SPARE CAR' : 'SAFE COVER'}
                    </text>
                  </g>
                )}

                {telemetry && (
                  <g>
                    {telemetry.blips
                      .filter(
                        (b) =>
                          b.kind === 'police' ||
                          b.kind === 'directorate' ||
                          b.kind === 'hoverPolice' ||
                          b.kind === 'hoverDirectorate' ||
                          b.kind === 'roadblock' ||
                          b.kind === 'officerFoot',
                      )
                      .map((b, idx) => {
                        const isDir = b.kind === 'directorate' || b.kind === 'hoverDirectorate' || b.label === '040';
                        const isRoadblock = b.kind === 'roadblock';
                        return (
                          <g key={`threat-${idx}`}>
                            {isRoadblock ? (
                              <rect
                                x={mapX(b.x) - 8}
                                y={mapY(b.z) - 2.5}
                                width="16"
                                height="5"
                                fill="#f97316"
                                stroke="#fef08a"
                                strokeWidth="0.9"
                              />
                            ) : (
                              <>
                                <rect
                                  x={mapX(b.x) - 6.5}
                                  y={mapY(b.z) - 4.5}
                                  width="13"
                                  height="9"
                                  rx="1.5"
                                  fill={isDir ? '#facc15' : '#1d4ed8'}
                                  stroke={isDir ? '#144291' : '#ffffff'}
                                  strokeWidth="1"
                                />
                                <text
                                  x={mapX(b.x)}
                                  y={mapY(b.z) + 2.5}
                                  fill={isDir ? '#0f172a' : '#ffffff'}
                                  fontSize="6"
                                  fontWeight="bold"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                >
                                  {isDir ? '040' : '990'}
                                </text>
                              </>
                            )}
                          </g>
                        );
                      })}
                    {/* Live Player Position Pin */}
                    <circle
                      cx={mapX(telemetry.playerX)}
                      cy={mapY(telemetry.playerZ)}
                      r="5.5"
                      fill="#f97316"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </g>
                )}

                {/* Cartographic 400m Scale Bar (0.21px/m -> 84px = 400m) */}
                <g transform="translate(18, 514)">
                  <rect x="-4" y="-8" width="94" height="22" rx="3" fill="rgba(9, 16, 21, 0.85)" stroke="rgba(148,163,184,0.25)" strokeWidth="0.8" />
                  <line x1="0" y1="6" x2="84" y2="6" stroke="#e2e8f0" strokeWidth="2" />
                  <line x1="0" y1="2" x2="0" y2="8" stroke="#e2e8f0" strokeWidth="1.5" />
                  <line x1="42" y1="3" x2="42" y2="7" stroke="#94a3b8" strokeWidth="1.2" />
                  <line x1="84" y1="2" x2="84" y2="8" stroke="#e2e8f0" strokeWidth="1.5" />
                  <text x="0" y="-1" fill="#cbd5e1" fontSize="7" fontFamily="monospace">0</text>
                  <text x="42" y="-1" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle">200m</text>
                  <text x="84" y="-1" fill="#facc15" fontSize="7" fontWeight="bold" fontFamily="monospace" textAnchor="end">400m</text>
                </g>
              </svg>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-stone-400">
                <span>Source Reference: <strong className="text-stone-200">{MAP_CREDIT}</strong></span>
                <span className="font-mono-tabular text-cyan-300">Collectibles: {collectiblesFound.length}/{COLLECTIBLES.length}</span>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs text-stone-300">
              {telemetry?.escapeGuidance?.active && (
                <div className="rounded-lg border border-emerald-400/45 bg-emerald-950/45 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-emerald-300">
                      {telemetry.escapeGuidance.inCoverNow && telemetry.escapeGuidance.distM <= 16
                        ? language === 'en'
                          ? 'In Tactical Cover (Hold Position)'
                          : 'Pobisalira Bwino (Imani)'
                        : language === 'en'
                          ? 'Recommended Escape Direction'
                          : 'Njira Yothawira 990 & 040'}
                    </span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-200">
                      {telemetry.escapeGuidance.distM}m · {telemetry.escapeGuidance.bearingDeg}°
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white">
                    ▶{' '}
                    {language === 'en'
                      ? telemetry.escapeGuidance.targetLabelEn
                      : telemetry.escapeGuidance.targetLabelNy}
                  </div>
                  <p className="text-[11px] text-emerald-100/85">
                    {language === 'en'
                      ? 'Green map arrows route away from active Police 990 patrols and Directorate 040 cars toward canopy & low-sightline cover.'
                      : 'Mivi yobiriwira ikukulozerani kutali ndi apolisi a 990 ndi galimoto za 040.'}
                  </p>
                </div>
              )}

              <div className="rounded-lg border border-white/10 bg-[#0b1115] p-3 space-y-1.5">
                <div className="font-display font-bold text-amber-300">MapAction Geographic Anchors</div>
                <p className="text-[11px] leading-relaxed">
                  North-up Lilongwe layout anchored to <strong className="text-white">{MAP_CREDIT}</strong>:
                  <strong> Southgate</strong> (Areas 22–24, 36, 38), <strong>Old Town</strong> (Areas 1–3, 5),
                  <strong> Capital Centre</strong> (Areas 14, 15, 18, 20), <strong>West Rail</strong> (Areas 47–50),
                  <strong> Eastbank</strong> (Areas 41, 43, 44), and <strong>Northern Gateway</strong> (Areas 25–29 → 52–54),
                  shaped by the <strong>Lilongwe River</strong>, <strong>Lingadzi stream</strong>, and railway corridor.
                </p>
                <div className="pt-1.5 border-t border-white/10 font-display font-bold text-cyan-300">
                  Fictional 2063 &amp; Extended Mountain Passes
                </div>
                <p className="text-[11px] leading-relaxed text-stone-300">
                  Vaulted Old Town Solar Canopy, 58m Civic Tower, Autonomous Shuttle bays, EV Solar Hub,
                  <strong> Eastbank Cable-Arch Bridge</strong>, <strong>Dedza Escarpment</strong> switchbacks,
                  <strong> Mulanje Laterite Gravel Pass</strong>, <strong>Chikangawa Highland Crest</strong>,
                  <strong> Cape Maclear Coastal Highway</strong>, and the fictional <strong>Chisamba Departure Airstrip</strong>.
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0b1115] p-3 font-mono-tabular space-y-1 text-[11px]">
                <div className="font-display font-bold text-stone-200 mb-1">4-Tier Roads &amp; Transit Legend</div>
                <div><span className="inline-block w-4 h-1 bg-slate-500 align-middle mr-1.5" /> Local Street (40 km/h) · Southgate / Old Town</div>
                <div><span className="inline-block w-4 h-1.5 bg-slate-400 align-middle mr-1.5" /> Dual Arterial (50–60 km/h) · West Rail / Eastbank</div>
                <div><span className="inline-block w-4 h-2 bg-emerald-500 border-y-2 border-slate-300 align-middle mr-1.5" /> Triple Boulevard (60–70 km/h) · Capital Centre</div>
                <div><span className="inline-block w-4 h-1.5 bg-amber-300 border-y border-slate-200 align-middle mr-1.5" /> Northern Motorway (90 km/h) · Zero Pedestrians</div>
                <div><span className="inline-block w-4 h-1.5 bg-amber-600 align-middle mr-1.5" /> Mountain Passes · Dedza / Mulanje Gravel / Cape Maclear</div>
                <div><span className="text-sky-400">━━</span> Lilongwe / Lingadzi River &amp; Eastbank Bridge</div>
                <div><span className="text-stone-400">┄┄</span> Railway · <span className="text-red-400">●</span> Crossing · <span className="text-yellow-400">▬</span> Overpass</div>
                <div className="text-emerald-300 font-bold">▶▶ Escape Route Arrows · 990/040 Breakaway Cover</div>
                <div className="pt-1 border-t border-white/10 grid grid-cols-2 gap-1">
                  <span><span className="text-sky-400">■ G</span> Garage</span>
                  <span><span className="text-amber-400">■ F</span> Fuel / EV</span>
                  <span><span className="text-emerald-400">■ M</span> Market</span>
                  <span><span className="text-indigo-400">■ B</span>/<span className="text-cyan-300">●</span> Bus &amp; Shuttle</span>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0b1115] p-3 space-y-1.5">
                <div className="font-display font-bold text-sky-300">
                  {language === 'en' ? '5-Chapter Campaign Route' : 'Nkhani ya Masitepe 5'}
                </div>
                {([1, 2, 3, 4, 5] as const).map((lvl) => {
                  const ch = CAMPAIGN_CHAPTERS[lvl];
                  return (
                    <div key={lvl} className="text-[11px] text-stone-300">
                      <span className="font-bold text-white">
                        {language === 'en' ? ch.chapterTitleEn : ch.chapterTitleNy}:
                      </span>{' '}
                      <span className="text-stone-400">
                        {language === 'en' ? ch.setPieceTitleEn : ch.setPieceTitleNy}
                      </span>
                    </div>
                  );
                })}
                <p className="pt-1 border-t border-white/10 text-[10px] text-stone-400 leading-snug">
                  {STORY_REACTION_LINES.culturalDisclaimer}
                </p>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
