import { MouseEvent, useEffect, useRef, useState } from 'react';
import { ColorBlindMode, TelemetrySnapshot } from '../types/game';
import { GAME_CONFIG } from '../game/gameConfig';
import { bonusBranchX, hillsLoopX, lakeshoreLoopX, LANDMARKS, roadCenterX } from '../game/worldData';
import { getActiveProceduralRoads } from '../game/proceduralCity';
import { isAirVehicleMode } from '../game/flightPhysics';
import { UI_CONFIG } from '../ui/design/uiConfig';
import {
  MOUNTAIN_PEAKS,
  MOUNTAIN_POLYLINES,
  lakeMalawiEastShoreX,
} from '../game/mountainRoads';
import { getMountainTunnels } from '../game/mountainTunnels';
import {
  CROSS_CONNECTORS,
  RIVER_BRIDGES,
  ROAD_TIER_SPECS,
  eastbankRouteX,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  westernFreightX,
} from '../game/cityNetwork';

interface MinimapProps {
  telemetry: TelemetrySnapshot;
  colorBlindMode?: ColorBlindMode;
  onPingMap?: (wx: number, wz: number) => void;
  compact?: boolean;
  showTouchControls?: boolean;
  hideEscapeFooter?: boolean;
  onToggleExpanded?: () => void;
}

function getPalette(mode: ColorBlindMode) {
  if (mode === 'deuteranopia' || mode === 'protanopia') {
    return {
      police: '#2563eb',
      military: '#ec4899',
      roadblock: '#f59e0b',
      spike: '#fbbf24',
      safe: '#06b6d4',
      obstacle: '#f472b6',
      sam: '#ec4899',
      samFill: 'rgba(236, 72, 153, 0.28)',
      suspect: '#ec4899',
      collectible: '#fde047',
    };
  }
  if (mode === 'tritanopia') {
    return {
      police: '#0ea5e9',
      military: '#f43f5e',
      roadblock: '#fb923c',
      spike: '#fb7185',
      safe: '#2dd4bf',
      obstacle: '#fb7185',
      sam: '#f43f5e',
      samFill: 'rgba(244, 63, 94, 0.28)',
      suspect: '#f43f5e',
      collectible: '#fef08a',
    };
  }
  return {
    police: '#1d4ed8',
    military: '#ef4444',
    roadblock: '#f97316',
    spike: '#ef4444',
    safe: '#22c55e',
    obstacle: '#f97316',
    sam: '#ef4444',
    samFill: 'rgba(239, 68, 68, 0.28)',
    suspect: '#ef4444',
    collectible: '#facc15',
  };
}

export function Minimap({
  telemetry,
  colorBlindMode = 'off',
  onPingMap,
  compact = false,
  showTouchControls = false,
  hideEscapeFooter = false,
  onToggleExpanded,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rippleTimerRef = useRef<number | null>(null);
  const [tapRipple, setTapRipple] = useState<{ xPct: number; yPct: number; id: number } | null>(null);

  const isAir = isAirVehicleMode(telemetry.vehicleMode);
  const speedRatio = Math.max(0, Math.min(1, telemetry.speedKmh / 180));
  const zoomFactor = isAir
    ? 1
    : UI_CONFIG.hud.minimapZoomMax - speedRatio * (UI_CONFIG.hud.minimapZoomMax - UI_CONFIG.hud.minimapZoomMin);
  const scale = isAir ? 1 / 5.2 : (1 / 3.2) * (zoomFactor / UI_CONFIG.hud.minimapZoomMax);

  useEffect(() => {
    return () => {
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = getPalette(colorBlindMode);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0e1519';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const toScreen = (wx: number, wz: number): [number, number] => [
      cx + (wx - telemetry.playerX) * scale,
      cy + (wz - telemetry.playerZ) * scale,
    ];

    // Subtle tactical cartographic coordinate grid (100m world spacing)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 100;
    const minGX = Math.floor((telemetry.playerX - w / (2 * scale)) / gridStep) * gridStep;
    const maxGX = Math.ceil((telemetry.playerX + w / (2 * scale)) / gridStep) * gridStep;
    for (let gx = minGX; gx <= maxGX; gx += gridStep) {
      const [sx] = toScreen(gx, telemetry.playerZ);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    const minGZ = Math.floor((telemetry.playerZ - h / (2 * scale)) / gridStep) * gridStep;
    const maxGZ = Math.ceil((telemetry.playerZ + h / (2 * scale)) / gridStep) * gridStep;
    for (let gz = minGZ; gz <= maxGZ; gz += gridStep) {
      const [, sy] = toScreen(telemetry.playerX, gz);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }

    // Lake Malawi east bay (x = 218..lakeMalawiEastShoreX(z), z = -910..215)
    const [lakeWestX, lakeEndY] = toScreen(218, 215);
    const [lakeEastMaxX, lakeNorthY] = toScreen(760, -910);
    if (lakeWestX < w && lakeEastMaxX > 0 && lakeEndY > 0 && lakeNorthY < h) {
      ctx.fillStyle = '#104563';
      ctx.beginPath();
      const [wx0, wy0] = toScreen(218, -910);
      ctx.moveTo(wx0, wy0);
      for (let z = -910; z <= 215; z += 45) {
        const [ex, ey] = toScreen(lakeMalawiEastShoreX(z), z);
        ctx.lineTo(ex, ey);
      }
      const [exEnd, eyEnd] = toScreen(lakeMalawiEastShoreX(215), 215);
      ctx.lineTo(exEnd, eyEnd);
      ctx.lineTo(lakeWestX, lakeEndY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Mountain peaks subtle topographic triangles
    for (let i = 0; i < MOUNTAIN_PEAKS.length; i++) {
      const pk = MOUNTAIN_PEAKS[i];
      const [px, py] = toScreen(pk.x, pk.z);
      if (px < -18 || px > w + 18 || py < -18 || py > h + 18) continue;
      ctx.fillStyle = 'rgba(168, 162, 158, 0.22)';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(6, pk.radius * scale * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.moveTo(px, py - 4);
      ctx.lineTo(px + 3.8, py + 3);
      ctx.lineTo(px - 3.8, py + 3);
      ctx.closePath();
      ctx.fill();
    }

    // Lilongwe River & Lingadzi tributary stream
    ctx.strokeStyle = '#134e6f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let x = -170; x <= 148; x += 12) {
      const [sx, sy] = toScreen(x, lilongweRiverZ(x));
      if (x === -170) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 42; x <= 148; x += 12) {
      const [sx, sy] = toScreen(x, lingadziStreamZ(x));
      if (x === 42) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Railway corridor (West Rail & Logistics -> North West)
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let z = 420; z >= -180; z -= 18) {
      const [sx, sy] = toScreen(railwayTrackX(z), z);
      if (z === 420) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Extended Mountain Passes (Tarmac & Earthy Mulanje Laterite Gravel)
    for (let i = 0; i < MOUNTAIN_POLYLINES.length; i++) {
      const route = MOUNTAIN_POLYLINES[i];
      const isGravel = route.surface === 'mountainGravel';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090e12';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      for (let p = 0; p < route.points.length; p++) {
        const [sx, sy] = toScreen(route.points[p].x, route.points[p].z);
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = isGravel ? '#d97706' : '#64748b';
      ctx.lineWidth = 4.2;
      if (isGravel) ctx.setLineDash([4, 2]);
      ctx.beginPath();
      for (let p = 0; p < route.points.length; p++) {
        const [sx, sy] = toScreen(route.points[p].x, route.points[p].z);
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mountain Road Tunnels rendered as crisp dashed passages through ridges (never a gap!)
    const mountainTunnels = getMountainTunnels();
    for (let i = 0; i < mountainTunnels.length; i++) {
      const tun = mountainTunnels[i];
      if (
        tun.bounds.maxX < telemetry.playerX - w / (2 * scale) - 20 ||
        tun.bounds.minX > telemetry.playerX + w / (2 * scale) + 20 ||
        tun.bounds.maxZ < telemetry.playerZ - h / (2 * scale) - 20 ||
        tun.bounds.minZ > telemetry.playerZ + h / (2 * scale) + 20
      ) {
        continue;
      }
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090e12';
      ctx.lineWidth = 6.8;
      ctx.beginPath();
      for (let p = 0; p < tun.centerline.length; p++) {
        const [sx, sy] = toScreen(tun.centerline[p].x, tun.centerline[p].z);
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = tun.wet ? '#7dd3fc' : '#f8fafc';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let p = 0; p < tun.centerline.length; p++) {
        const [sx, sy] = toScreen(tun.centerline[p].x, tun.centerline[p].z);
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Portal bracket ticks at both ends
      for (const portal of [tun.portalA, tun.portalB]) {
        const [px, py] = toScreen(portal.x, portal.z);
        const rx = -portal.nz * 4.2;
        const ry = portal.nx * 4.2;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px - rx, py - ry);
        ctx.lineTo(px + rx, py + ry);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Expanded Procedural City Avenues, Ring Roads & Street Grid
    const halfViewM = w / (2 * scale) + 30;
    const procRoads = getActiveProceduralRoads();
    for (let i = 0; i < procRoads.length; i++) {
      const r = procRoads[i];
      if (
        r.maxX < telemetry.playerX - halfViewM ||
        r.minX > telemetry.playerX + halfViewM ||
        r.maxZ < telemetry.playerZ - halfViewM ||
        r.minZ > telemetry.playerZ + halfViewM
      ) {
        continue;
      }
      const [rx1, ry1] = toScreen(r.x1, r.z1);
      const [rx2, ry2] = toScreen(r.x2, r.z2);
      const sw = r.kind === 'ring' ? 5.0 : r.kind === 'avenue' ? 4.2 : 2.6;
      ctx.strokeStyle = '#090e12';
      ctx.lineWidth = sw + 1.4;
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();

      ctx.strokeStyle = r.kind === 'ring' ? '#64748b' : r.kind === 'avenue' ? '#52606d' : '#3b4754';
      ctx.lineWidth = sw;
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();
    }

    // Southgate neighbourhood outer loop (z = 260..420, x = +-62, +-104), Market Street & East-West cross-connectors
    ctx.strokeStyle = '#090e12';
    ctx.lineWidth = 4.8;
    for (const sideX of [-104, -62, 62, 104]) {
      const [sx1, sy1] = toScreen(sideX, 420);
      const [sx2, sy2] = toScreen(sideX, 260);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.2;
    for (const sideX of [-104, -62, 62, 104]) {
      const [sx1, sy1] = toScreen(sideX, 420);
      const [sx2, sy2] = toScreen(sideX, 260);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
    }

    // Old Town Market Street alley (x=30.3), Capital Garage bay spur, Crossroads East/West & Runway escape links
    const minorTarmacSegments: Array<[number, number, number, number, number]> = [
      [30.3, 256, 30.3, 356, 2.4],
      [0, 349.5, 36, 349.5, 2.6],
      [-6, 330, 106, 330, 3.0],
      [-108, 330, -58, 330, 3.0],
      [70, -142, 70, -8, 3.4],
      [112, -185, 70, -135, 3.2],
      [-135, -140, -135, -8, 3.4],
      [-148, -140, -135, -118, 3.2],
      [-142, -18, -104, -18, 3.6],
    ];
    for (const [x1, z1, x2, z2, lw] of minorTarmacSegments) {
      const [mx1, my1] = toScreen(x1, z1);
      const [mx2, my2] = toScreen(x2, z2);
      ctx.strokeStyle = '#090e12';
      ctx.lineWidth = lw + 1.6;
      ctx.beginPath();
      ctx.moveTo(mx1, my1);
      ctx.lineTo(mx2, my2);
      ctx.stroke();

      ctx.strokeStyle = '#52606d';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(mx1, my1);
      ctx.lineTo(mx2, my2);
      ctx.stroke();
    }

    for (const conn of CROSS_CONNECTORS) {
      const [cx1, cy1] = toScreen(conn.minX, conn.z);
      const [cx2, cy2] = toScreen(conn.maxX, conn.z);
      const innerW = conn.tier === 'local' ? 3.2 : conn.tier === 'motorway' ? 5.2 : 4.2;
      ctx.strokeStyle = '#090e12';
      ctx.lineWidth = innerW + 2;
      ctx.beginPath();
      ctx.moveTo(cx1, cy1);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();

      ctx.strokeStyle = conn.tier === 'local' ? '#475569' : conn.tier === 'motorway' ? '#6b7785' : '#5b6773';
      ctx.lineWidth = innerW;
      ctx.beginPath();
      ctx.moveTo(cx1, cy1);
      ctx.lineTo(cx2, cy2);
      ctx.stroke();
    }

    // Blantyre Hills alternate tarmac loop (west) & Lake Malawi eastern tarmac loop (east)
    for (const width of [5.4, 3.6]) {
      ctx.strokeStyle = width > 4.5 ? '#090e12' : '#4b5563';
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let z = 160; z >= -240; z -= 16) {
        const [sx, sy] = toScreen(hillsLoopX(z), z);
        if (z === 160) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let z = 140; z >= -240; z -= 16) {
        const [sx, sy] = toScreen(lakeshoreLoopX(z), z);
        if (z === 140) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Western Freight Connector & Eastbank Bridge Route (cased)
    for (const width of [6.6, 4.6]) {
      ctx.strokeStyle = width > 5 ? '#090e12' : '#52606d';
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let z = 260; z >= -20; z -= 16) {
        const [sx, sy] = toScreen(westernFreightX(z), z);
        if (z === 260) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let z = 250; z >= -20; z -= 16) {
        const [sx, sy] = toScreen(eastbankRouteX(z), z);
        if (z === 250) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Main M1 Corridor casings + tarmac fills
    ctx.strokeStyle = '#090e12';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let z = 425; z >= 248; z -= 16) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 425) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#64707a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let z = 425; z >= 248; z -= 16) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 425) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Capital Triple Boulevard (outer casing + wider stroke + planted green median)
    ctx.strokeStyle = '#090e12';
    ctx.lineWidth = 10.2;
    ctx.beginPath();
    for (let z = 248; z >= 105; z -= 16) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 248) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#73818e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let z = 248; z >= 105; z -= 16) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 248) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let z = 244; z >= 108; z -= 16) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 244) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Northern Gateway Controlled Motorway (cased)
    ctx.strokeStyle = '#090e12';
    ctx.lineWidth = 8.6;
    ctx.beginPath();
    for (let z = 105; z >= -360; z -= 18) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 105) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#83919e';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    for (let z = 105; z >= -360; z -= 18) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 105) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let z = 105; z >= -360; z -= 18) {
      const [sx, sy] = toScreen(roadCenterX(z), z);
      if (z === 105) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Intersection junction nodes along major M1 & cross-connectors
    for (const conn of CROSS_CONNECTORS) {
      const mx = roadCenterX(conn.z);
      if (mx >= conn.minX && mx <= conn.maxX) {
        const [jx, jy] = toScreen(mx, conn.z);
        if (jx >= -6 && jx <= w + 6 && jy >= -6 && jy <= h + 6) {
          ctx.fillStyle = '#090e12';
          ctx.beginPath();
          ctx.arc(jx, jy, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(jx, jy, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // River Bridges (Signature Eastbank Bridge highlighted in cyan)
    for (const b of RIVER_BRIDGES) {
      const [bx1, by1] = toScreen(b.x, b.z + b.halfSpanZ);
      const [bx2, by2] = toScreen(b.x, b.z - b.halfSpanZ);
      ctx.strokeStyle = b.isSignatureEastbank ? '#38bdf8' : '#94a3b8';
      ctx.lineWidth = b.tier === 'boulevard' ? 7 : 5.5;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    }

    // Purple Bonus Branch connector (west/east of M1 approaching Chisamba)
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let z = -170; z >= -335; z -= 15) {
      const [sx, sy] = toScreen(bonusBranchX(z), z);
      if (z === -170) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Capital roundabout
    const [rbX, rbY] = toScreen(0, 260);
    ctx.strokeStyle = '#64707a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rbX, rbY, 22 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Chisamba Runway
    const [rwX, rwTop] = toScreen(0, -610);
    const [, rwBot] = toScreen(0, -370);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(rwX, rwTop);
    ctx.lineTo(rwX, rwBot);
    ctx.stroke();

    // Lakeshore Destination Runway strip (Easy)
    const [destX, destTop] = toScreen(LANDMARKS.lakeshoreStrip.x, LANDMARKS.lakeshoreStrip.z - 80);
    const [, destBot] = toScreen(LANDMARKS.lakeshoreStrip.x, LANDMARKS.lakeshoreStrip.z + 80);
    ctx.strokeStyle = telemetry.selectedLandingSite === 'lakeside' ? pal.safe : '#166534';
    ctx.lineWidth = telemetry.selectedLandingSite === 'lakeside' ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(destX, destTop);
    ctx.lineTo(destX, destBot);
    ctx.stroke();
    if (destX >= 8 && destX <= w - 8 && (destTop + destBot) / 2 >= 8 && (destTop + destBot) / 2 <= h - 8) {
      ctx.fillStyle = '#dcfce7';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LKS', destX, (destTop + destBot) / 2);
    }

    // Highland Destination Runway strip (Hard)
    const [hlX, hlTop] = toScreen(LANDMARKS.highlandStrip.x, LANDMARKS.highlandStrip.z - 52);
    const [, hlBot] = toScreen(LANDMARKS.highlandStrip.x, LANDMARKS.highlandStrip.z + 52);
    ctx.strokeStyle = telemetry.selectedLandingSite === 'highland' ? '#f59e0b' : '#78350f';
    ctx.lineWidth = telemetry.selectedLandingSite === 'highland' ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(hlX, hlTop);
    ctx.lineTo(hlX, hlBot);
    ctx.stroke();
    if (hlX >= 8 && hlX <= w - 8 && (hlTop + hlBot) / 2 >= 8 && (hlTop + hlBot) / 2 <= h - 8) {
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HLD', hlX, (hlTop + hlBot) / 2);
    }

    // Active route guidance polyline (below blips, above road base)
    const poly = telemetry.nextTurnCue?.routePolyline;
    if (poly && poly.length >= 2) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < poly.length; i++) {
        const [px, py] = toScreen(poly[i][0], poly[i][1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Driver tactical escape guidance route + directional arrowheads (avoids 990 & 040)
    const esc = telemetry.escapeGuidance;
    if (esc?.active) {
      const drawEscapeChevrons = (
        pts: Array<[number, number]>,
        color: string,
        outline: string,
        arrowSize: number,
        stepPx: number,
      ) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = toScreen(pts[i][0], pts[i][1]);
          const [bx, by] = toScreen(pts[i + 1][0], pts[i + 1][1]);
          const dx = bx - ax;
          const dy = by - ay;
          const segLen = Math.hypot(dx, dy);
          if (segLen < 8) continue;
          const ang = Math.atan2(dy, dx);
          const count = Math.max(1, Math.floor(segLen / stepPx));
          for (let k = 1; k <= count; k++) {
            const t = k / (count + 1);
            const mx = ax + dx * t;
            const my = ay + dy * t;
            if (mx < -10 || mx > w + 10 || my < -10 || my > h + 10) continue;
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.fillStyle = color;
            ctx.strokeStyle = outline;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(arrowSize, 0);
            ctx.lineTo(-arrowSize * 0.72, -arrowSize * 0.68);
            ctx.lineTo(-arrowSize * 0.35, 0);
            ctx.lineTo(-arrowSize * 0.72, arrowSize * 0.68);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      };

      // Secondary backup escape corridor (dashed translucent green + small chevrons)
      if (esc.altWaypoints && esc.altWaypoints.length >= 2) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = pal.safe;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < esc.altWaypoints.length; i++) {
          const [ax, ay] = toScreen(esc.altWaypoints[i][0], esc.altWaypoints[i][1]);
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        drawEscapeChevrons(esc.altWaypoints, pal.safe, '#052e16', 3.4, 30);
        ctx.restore();
      }

      // Primary escape route with crisp dark casing + emerald glow + directional chevrons
      if (esc.waypoints && esc.waypoints.length >= 2) {
        ctx.strokeStyle = 'rgba(5, 8, 11, 0.85)';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < esc.waypoints.length; i++) {
          const [ax, ay] = toScreen(esc.waypoints[i][0], esc.waypoints[i][1]);
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();

        ctx.strokeStyle = pal.safe;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < esc.waypoints.length; i++) {
          const [ax, ay] = toScreen(esc.waypoints[i][0], esc.waypoints[i][1]);
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();

        drawEscapeChevrons(esc.waypoints, '#bbf7d0', '#052e16', 4.6, 22);
      }

      // Destination cover / escape target beacon or edge-clamped directional escape arrow
      const [tx, ty] = toScreen(esc.targetX, esc.targetZ);
      const insideCanvas = tx >= 12 && tx <= w - 12 && ty >= 12 && ty <= h - 12;
      if (insideCanvas) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
        ctx.beginPath();
        ctx.arc(tx, ty, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.safe;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#dcfce7';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(esc.coverKind === 'spareCar' ? 'CAR' : 'SAFE', tx, ty + 0.5);
      } else {
        // Point along next waypoint ahead if available so edge arrow aligns with the street turn
        const guidePt =
          esc.waypoints && esc.waypoints.length >= 2
            ? toScreen(esc.waypoints[1][0], esc.waypoints[1][1])
            : [tx, ty];
        const ang = Math.atan2(guidePt[1] - cy, guidePt[0] - cx);
        const edgeR = Math.min(w, h) / 2 - 11;
        const ex = cx + Math.cos(ang) * edgeR;
        const ey = cy + Math.sin(ang) * edgeR;

        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = pal.safe;
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(7.5, 0);
        ctx.lineTo(-5.5, -5.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5.5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // SAM Danger Zone overlay circle
    if (
      telemetry.samWarningActive &&
      telemetry.samDangerX !== null &&
      telemetry.samDangerZ !== null
    ) {
      const [sx, sy] = toScreen(telemetry.samDangerX, telemetry.samDangerZ);
      const rPx = Math.max(8, telemetry.samDangerRadius * scale);
      ctx.fillStyle = pal.samFill;
      ctx.beginPath();
      ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.sam;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Police belief-grid search probability hotspots
    if (
      telemetry.beliefHotspots &&
      telemetry.beliefHotspots.length > 0 &&
      (telemetry.policeAwareness === 'searching' || telemetry.policeAwareness === 'alerted')
    ) {
      for (const spot of telemetry.beliefHotspots) {
        const [hx, hy] = toScreen(spot.x, spot.z);
        if (hx < -16 || hx > w + 16 || hy < -16 || hy > h + 16) continue;
        const alpha = Math.min(0.42, Math.max(0.1, spot.prob * 0.45));
        const rPx = Math.max(8, 16 * scale);
        ctx.fillStyle =
          telemetry.policeAwareness === 'searching'
            ? `rgba(245, 158, 11, ${alpha.toFixed(2)})`
            : `rgba(239, 68, 68, ${alpha.toFixed(2)})`;
        ctx.fillRect(hx - rPx * 0.5, hy - rPx * 0.5, rPx, rPx);
        ctx.strokeStyle =
          telemetry.policeAwareness === 'searching'
            ? 'rgba(251, 191, 36, 0.55)'
            : 'rgba(248, 113, 113, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(hx - rPx * 0.5, hy - rPx * 0.5, rPx, rPx);
      }
    }

    // Tactical intersection containment marker when units set up a box-in
    if (telemetry.containmentActive && telemetry.containmentIntersectionZ != null) {
      const intZ = telemetry.containmentIntersectionZ;
      const intX = roadCenterX(intZ);
      const [ix, iy] = toScreen(intX, intZ);
      if (ix >= 4 && ix <= w - 4 && iy >= 4 && iy <= h - 4) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.arc(ix, iy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ix, iy - 8);
        ctx.lineTo(ix + 8, iy);
        ctx.lineTo(ix, iy + 8);
        ctx.lineTo(ix - 8, iy);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Active Rural Bandit Ambush diamond markers
    if (telemetry.ambush && telemetry.ambush.banditPositions.length > 0) {
      for (const bpos of telemetry.ambush.banditPositions) {
        const [bx, by] = toScreen(bpos.x, bpos.z);
        if (bx < 6 || bx > w - 6 || by < 6 || by > h - 6) continue;
        ctx.fillStyle = pal.roadblock;
        ctx.beginPath();
        ctx.moveTo(bx, by - 7);
        ctx.lineTo(bx + 7, by);
        ctx.lineTo(bx, by + 7);
        ctx.lineTo(bx - 7, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('B', bx, by + 0.5);
      }
    }

    // Draw labelled blips
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const b of telemetry.blips) {
      const [bx, by] = toScreen(b.x, b.z);
      if (bx < 6 || bx > w - 6 || by < 6 || by > h - 6) continue;

      if (b.kind === 'garage' || b.kind === 'fuel' || b.kind === 'market' || b.kind === 'busStop') {
        const bg =
          b.kind === 'garage'
            ? '#0284c7'
            : b.kind === 'fuel'
              ? '#d97706'
              : b.kind === 'market'
                ? '#16a34a'
                : '#4f46e5';
        ctx.fillStyle = bg;
        ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(b.label || '', bx, by + 0.5);
      } else if (b.kind === 'police') {
        ctx.fillStyle = pal.police;
        ctx.fillRect(bx - 8, by - 5.5, 16, 11);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 8, by - 5.5, 16, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7px monospace';
        ctx.fillText('990', bx, by + 0.5);
      } else if (b.kind === 'directorate') {
        if (telemetry.pursuitLevel > 0 || telemetry.plateAlertActive) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.beginPath();
          ctx.arc(bx, by, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        // Distinct 040 Land Rover SUV badge
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 9, by - 5.5, 18, 11);
        ctx.strokeStyle = '#144291';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(bx - 9, by - 5.5, 18, 11);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 7px monospace';
        ctx.fillText(b.label ? b.label.slice(-3) : '040', bx, by + 0.5);
      } else if (b.kind === 'hoverPolice' || b.kind === 'hoverDirectorate') {
        const isDir = b.kind === 'hoverDirectorate';
        ctx.fillStyle = isDir ? '#facc15' : '#06b6d4';
        ctx.beginPath();
        ctx.moveTo(bx, by - 6.5);
        ctx.lineTo(bx + 6, by + 1);
        ctx.lineTo(bx, by + 6);
        ctx.lineTo(bx - 6, by + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isDir ? '#ef4444' : '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#082f49';
        ctx.font = 'bold 6px monospace';
        ctx.fillText(isDir ? '04H' : '99H', bx, by + 1);
      } else if (b.kind === 'military') {
        ctx.fillStyle = pal.military;
        ctx.beginPath();
        ctx.moveTo(bx, by - 6);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx, by + 6);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'roadblock') {
        ctx.fillStyle = pal.roadblock;
        ctx.fillRect(bx - 8, by - 2.5, 16, 5);
      } else if (b.kind === 'policeCheck' || b.kind === 'trafficCheck') {
        const isPol = b.kind === 'policeCheck';
        ctx.fillStyle = isPol ? 'rgba(37, 99, 235, 0.25)' : 'rgba(245, 158, 11, 0.25)';
        ctx.beginPath();
        ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isPol ? '#60a5fa' : '#facc15';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 6px monospace';
        ctx.fillText(isPol ? '990' : '040', bx, by + 0.5);
      } else if (b.kind === 'spikeStrip') {
        ctx.fillStyle = pal.spike;
        ctx.fillRect(bx - 7, by - 2, 14, 4);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 7, by - 2, 14, 4);
      } else if (b.kind === 'collectible') {
        ctx.fillStyle = pal.collectible;
        ctx.beginPath();
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx + 4.5, by);
        ctx.lineTo(bx, by + 5);
        ctx.lineTo(bx - 4.5, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0c1317';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (b.kind === 'job') {
        ctx.fillStyle = pal.safe;
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText('★', bx, by + 0.5);
      } else if (b.kind === 'airstrip') {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('✈', bx, by);
      } else if (b.kind === 'elz' || b.kind === 'highlandStrip') {
        ctx.strokeStyle = b.kind === 'highlandStrip' ? '#f59e0b' : '#4ade80';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'getawayCar') {
        ctx.fillStyle = pal.safe;
        ctx.fillRect(bx - 6.5, by - 6.5, 13, 13);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx - 6.5, by - 6.5, 13, 13);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 6px monospace';
        ctx.fillText('CAR', bx, by + 0.5);
      } else if (b.kind === 'checkpoint') {
        ctx.strokeStyle = pal.safe;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 5.5px monospace';
        ctx.fillText('EXIT', bx, by + 0.5);
      } else if (
        b.kind === 'ring' ||
        b.kind === 'ringBlue' ||
        b.kind === 'ringGold' ||
        b.kind === 'ringPurple'
      ) {
        ctx.strokeStyle =
          b.kind === 'ringGold' ? '#facc15' : b.kind === 'ringPurple' ? '#c084fc' : '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'obstacle') {
        ctx.fillStyle = pal.obstacle;
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      } else if (b.kind === 'car') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 5.5, by - 5.5, 11, 11);
        ctx.strokeStyle = '#0c1317';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
        ctx.fillStyle = '#0c1317';
        ctx.font = 'bold 7px monospace';
        ctx.fillText('C', bx, by + 0.5);
      } else if (b.kind === 'spareCar') {
        ctx.fillStyle = pal.safe;
        ctx.fillRect(bx - 5, by - 5, 10, 10);
        ctx.strokeStyle = '#dcfce7';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5, by - 5, 10, 10);
        ctx.fillStyle = '#052e16';
        ctx.font = 'bold 6px monospace';
        ctx.fillText('+', bx, by + 0.5);
      } else if (b.kind === 'suspect') {
        ctx.fillStyle = pal.suspect;
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 6px monospace';
        ctx.fillText('LL', bx, by + 0.5);
      } else if (b.kind === 'officerFoot') {
        const isDir = b.label === '040';
        ctx.fillStyle = isDir ? '#f59e0b' : pal.police;
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isDir ? '#fef08a' : '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (b.kind === 'scanTarget') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx, by + 5);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'partner') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(bx, by - 7);
        ctx.lineTo(bx + 7, by);
        ctx.lineTo(bx, by + 7);
        ctx.lineTo(bx - 7, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#082f49';
        ctx.font = 'bold 6px monospace';
        ctx.fillText('P2', bx, by + 0.5);
      } else if (b.kind === 'ping') {
        const isHazard = b.label === '!';
        const isRingPing = b.label === 'R';
        ctx.fillStyle = isHazard ? pal.military : isRingPing ? '#c084fc' : '#22d3ee';
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#0c1317';
        ctx.font = 'bold 8px sans-serif';
        ctx.fillText(b.label || '★', bx, by + 0.5);
      }
    }

    // 3.0s Roadblock Telegraph warning indicator before physical contact
    if (
      telemetry.roadblockTelegraphSec != null &&
      telemetry.roadblockTelegraphSec > 0 &&
      telemetry.roadblockTelegraphX != null &&
      telemetry.roadblockTelegraphZ != null
    ) {
      const [rx, ry] = toScreen(telemetry.roadblockTelegraphX, telemetry.roadblockTelegraphZ);
      const clampX = Math.max(12, Math.min(w - 12, rx));
      const clampY = Math.max(12, Math.min(h - 12, ry));
      ctx.save();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.beginPath();
      ctx.arc(clampX, clampY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`RB ${telemetry.roadblockTelegraphSec.toFixed(1)}s`, clampX, clampY - 14);
      ctx.restore();
    }

    // North-up compass indicator
    ctx.fillStyle = 'rgba(12, 19, 23, 0.72)';
    ctx.fillRect(cx - 7, 3, 14, 11);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('N', cx, 9);

    // Player heading arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-telemetry.headingRad);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [telemetry, scale, colorBlindMode]);

  const handleCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!onPingMap || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
    const sx = relX * canvasRef.current.width;
    const sy = relY * canvasRef.current.height;
    const wx = telemetry.playerX + (sx - canvasRef.current.width / 2) / scale;
    const wz = telemetry.playerZ + (sy - canvasRef.current.height / 2) / scale;
    setTapRipple({
      xPct: Math.max(6, Math.min(94, relX * 100)),
      yPct: Math.max(6, Math.min(94, relY * 100)),
      id: Date.now(),
    });
    if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
    rippleTimerRef.current = window.setTimeout(() => {
      rippleTimerRef.current = null;
      setTapRipple(null);
    }, 650);
    onPingMap(Math.round(wx), Math.round(wz));
  };

  const turnCue = telemetry.nextTurnCue;
  const turnGlyph =
    turnCue?.direction === 'left'
      ? '←'
      : turnCue?.direction === 'right'
        ? '→'
        : turnCue?.direction === 'merge'
          ? '↱'
          : '↑';
  const tierLimit = telemetry.roadTier ? ROAD_TIER_SPECS[telemetry.roadTier].defaultSpeedLimitKmh : null;

  const suspicionPct = Math.max(0, Math.min(100, Math.round(telemetry.evidenceOverallPct ?? 0)));
  const thresholdPct = GAME_CONFIG.pursuit.recognitionThresholdPct;
  const showSuspicionRing =
    telemetry.playerRole === 'driver' && (suspicionPct > 0 || telemetry.pursuitLevel > 0);
  const ringPerimeter = 400;
  const ringDashOffset = ringPerimeter - (ringPerimeter * suspicionPct) / 100;
  const suspicionColor =
    suspicionPct >= thresholdPct ? '#ef4444' : suspicionPct >= 25 ? '#f59e0b' : '#0d9488';

  return (
    <div
      data-testid="tactical-map-panel"
      className={`relative rounded-xl border border-white/15 bg-[#0c1317]/88 shadow-xl ${
        compact ? 'p-1.5' : 'p-1.5'
      }`}
    >
      {compact && (
        <div className="mb-1 flex items-center justify-between gap-3 px-1">
          <span className="font-mono-tabular text-[8px] font-black tracking-[.16em] text-slate-200">TACTICAL MAP</span>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 font-mono-tabular text-[8px] font-bold tracking-wider text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_7px_rgba(52,211,153,.8)]" />
              LIVE
            </span>
            {onToggleExpanded && <button type="button" onClick={onToggleExpanded} className="rounded border border-white/20 px-1.5 py-0.5 text-[8px] font-mono-tabular text-slate-200 hover:bg-white/10" aria-label="Expand navigation map">EXPAND</button>}
          </div>
        </div>
      )}
      <div className="z40-map-compass" aria-label="Map orientation"><span>N</span><span>↑</span></div>
      <div className="relative overflow-hidden rounded-lg">
        <canvas
          ref={canvasRef}
          width={176}
          height={176}
          onClick={handleCanvasClick}
          className={`block rounded-lg ${compact ? 'w-20 h-20 sm:w-28 sm:h-28' : 'w-44 h-44'} ${
            onPingMap ? (showTouchControls ? 'cursor-pointer touch-btn' : 'cursor-crosshair') : ''
          }`}
        />
        {compact && (
          <div className="z40-map-legend" aria-label="Map legend">
            <span><i className="z40-legend-motorway" />Motorway</span>
            <span><i className="z40-legend-arterial" />Arterial</span>
            <span><i className="z40-legend-local" />Local</span>
            <span><i className="z40-legend-route" />Route</span>
          </div>
        )}
        {showSuspicionRing && (
          <svg
            viewBox="0 0 100 100"
            aria-label={`Suspicion ${suspicionPct}%`}
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <rect
              x="2"
              y="2"
              width="96"
              height="96"
              rx="8"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="3.2"
            />
            <rect
              x="2"
              y="2"
              width="96"
              height="96"
              rx="8"
              fill="none"
              stroke={suspicionColor}
              strokeWidth="3.5"
              pathLength={ringPerimeter}
              strokeDasharray={ringPerimeter}
              strokeDashoffset={ringDashOffset}
            />
            {/* 55% ID Lock Threshold Notch */}
            <line
              x1="92"
              y1="96"
              x2="92"
              y2="100"
              stroke="#fef3c7"
              strokeWidth="2.5"
            />
          </svg>
        )}
        {tapRipple && (
          <span
            key={tapRipple.id}
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-cyan-300 bg-cyan-400/25 animate-ping"
            style={{ left: `${tapRipple.xPct}%`, top: `${tapRipple.yPct}%` }}
          />
        )}
        {onPingMap && showTouchControls && (
          <span className="pointer-events-none absolute bottom-1 inset-x-1 text-center rounded bg-[#071117]/82 px-1 py-0.5 font-mono-tabular text-[8px] font-bold text-cyan-200 tracking-tight">
            Tap Minimap
          </span>
        )}
      </div>
      {compact && (
        <div className="mt-1 flex items-center justify-between gap-2 px-1 font-mono-tabular text-[8px] tracking-wide text-slate-400">
          <span>100 m GRID</span>
          <span>{isAir ? 'AIR VIEW' : 'ROAD VIEW'}</span>
        </div>
      )}
      {showSuspicionRing && !compact && (
        <div
          data-testid="minimap-suspicion-readout"
          className="mt-1 flex items-center justify-between gap-1 rounded-md border border-white/10 bg-[#0b1215]/90 px-1.5 py-0.5 font-mono-tabular text-[9px] max-w-[176px]"
        >
          <span className={suspicionPct >= thresholdPct ? 'font-bold text-red-400' : 'font-bold text-amber-300'}>
            SUSPICION {suspicionPct}%
          </span>
          <span className="text-stone-400">
            V{Math.round(telemetry.evidenceVehiclePct ?? 0)}·O{Math.round(telemetry.evidenceOutfitPct ?? 0)}·F{Math.round(telemetry.evidenceFacePct ?? 0)}
          </span>
        </div>
      )}
      {compact && !hideEscapeFooter && telemetry.escapeGuidance?.active && (
        <div
          data-testid="minimap-escape-compact"
          className="mt-0.5 max-w-[80px] sm:max-w-[112px] truncate rounded bg-emerald-950/85 border border-emerald-400/35 px-1 py-0.5 text-center font-mono-tabular text-[8px] font-bold text-emerald-200 leading-none"
        >
          {telemetry.escapeGuidance.inCoverNow && telemetry.escapeGuidance.distM <= 16
            ? 'HOLD COVER'
            : `RUN ▶ ${telemetry.escapeGuidance.distM}m`}
        </div>
      )}
      {!compact && (
        <>
          {(telemetry.timeClockLabel ||
            telemetry.trafficPeriod === 'morningRush' ||
            telemetry.trafficPeriod === 'eveningRush') && (
            <div className="mt-1 flex items-center justify-between gap-1 px-1 text-[9px] font-mono-tabular text-stone-300">
              <span className="truncate">{telemetry.timeClockLabel || ''}</span>
              {(telemetry.trafficPeriod === 'morningRush' || telemetry.trafficPeriod === 'eveningRush') && (
                <span className="font-bold text-amber-300">RUSH HOUR</span>
              )}
            </div>
          )}
          <div className="mt-1 grid grid-cols-4 gap-1 px-1 text-[9px] font-mono-tabular text-stone-300 text-center">
            <span className="text-sky-400">■ 990</span>
            <span className="text-amber-300">● 040</span>
            <span className="text-emerald-400">RWY</span>
            <span className="text-cyan-300">
              {telemetry.isCoopMode ? (showTouchControls ? '◆ TAP PING' : '◆ P2/PING') : '★/G/F/M'}
            </span>
          </div>
          {telemetry.escapeGuidance?.active && (
            <div
              data-testid="minimap-escape-readout"
              className="mt-1 flex items-center justify-between gap-1 rounded-md bg-emerald-950/75 border border-emerald-400/35 px-1.5 py-0.5 text-[9px] font-mono-tabular text-emerald-200 max-w-[176px]"
            >
              <span className="flex items-center gap-1 truncate">
                <span className="font-bold text-emerald-300">
                  {telemetry.escapeGuidance.inCoverNow && telemetry.escapeGuidance.distM <= 16 ? '■' : '▶'}
                </span>
                <span className="font-bold">
                  {telemetry.escapeGuidance.inCoverNow && telemetry.escapeGuidance.distM <= 16 ? 'COVER' : 'RUN'}
                </span>
                <span className="truncate text-stone-100">{telemetry.escapeGuidance.targetLabelEn}</span>
              </span>
              <span className="shrink-0 font-bold text-emerald-300">
                {telemetry.escapeGuidance.distM}m
              </span>
            </div>
          )}
          {turnCue && !isAir && telemetry.vehicleMode !== 'onFoot' && (
            <div className="mt-1 flex items-center justify-between gap-1 rounded-md bg-cyan-950/60 border border-cyan-400/25 px-1.5 py-0.5 text-[9px] font-mono-tabular text-cyan-200 max-w-[176px]">
              <span className="flex items-center gap-1 truncate">
                <span className="font-bold text-cyan-300">{turnGlyph}</span>
                <span className="font-bold">{turnCue.distM}m</span>
                <span className="truncate text-stone-200">{turnCue.labelEn}</span>
              </span>
              {tierLimit && (
                <span className="shrink-0 rounded bg-white/10 px-1 text-[8px] text-amber-300">
                  {tierLimit}
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
