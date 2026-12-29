import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { validatePlayerMotion, validateOutcomeAuthority, computeServerReward, validateSharedEntityMotion, canUpdateOnlineObjective, isConvoyArrival, isWithinExitCheckpoint, resolveOnlinePursuitOutcome } from './src/net/authoritativeRules';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type {
  AirEscapeSummary,
  CoopPlayerState,
  CoopRole,
  CoopRoomOutcome,
  CoopRoomState,
  CoopWorldChaosEvent,
  DirectorateFleetId,
  EscapeStage,
  GameOverReason,
  MapPing,
  OnFootGait,
  PublicRoomSummary,
  QuickChatKey,
} from './src/types/game';

function readCliFlag(flag: string): string | undefined {
  const prefix = `${flag}=`;
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === flag && i + 1 < process.argv.length) return process.argv[i + 1];
    if (arg.startsWith(prefix)) return arg.slice(prefix.length);
  }
  return undefined;
}

function resolveListenPort(): number {
  const cliPort = Number(readCliFlag('--port'));
  if (Number.isInteger(cliPort) && cliPort > 0 && cliPort <= 65535) return cliPort;
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  if (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535) {
    if (Number.isInteger(nginxPort) && envPort === nginxPort) {
      return defaultAppPort;
    }
    return envPort;
  }
  return defaultAppPort;
}

const PORT = resolveListenPort();
const HOST = readCliFlag('--host') || process.env.HOST || '0.0.0.0';
const GRACE_PERIOD_MS = 30_000;

interface SocketMeta {
  playerId: string;
  roomCode: string | null;
  messageWindowStartedAt: number;
  messageCount: number;
}

interface InternalRoom extends CoopRoomState {
  sockets: Map<string, WebSocket>;
  authTokens: Map<string, string>;
  captureUpdatedAt?: number;
}

const MAX_WS_MESSAGE_BYTES = 32 * 1024;
const MAX_MESSAGES_PER_SECOND = 45;

function boundedNumber(raw: unknown, fallback: number, min: number, max: number): number {
  const value = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function boundedInteger(raw: unknown, fallback: number, min: number, max: number): number {
  return Math.round(boundedNumber(raw, fallback, min, max));
}

function strictBoolean(raw: unknown, fallback: boolean): boolean {
  return typeof raw === 'boolean' ? raw : fallback;
}

function isValidSessionToken(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-f0-9]{64}$/.test(raw);
}

function createPlayerCredentials(): { playerId: string; sessionToken: string } {
  return { playerId: crypto.randomUUID(), sessionToken: crypto.randomBytes(32).toString('hex') };
}

function sessionTokenMatches(expected: string | undefined, received: unknown): boolean {
  if (!expected || !isValidSessionToken(received)) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const rooms = new Map<string, InternalRoom>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();

function sanitizeCallsign(raw: unknown, fallback: string): string {
  const cleaned = String(raw ?? '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

function sanitizeRoomCode(raw: unknown): string | null {
  const cleaned = String(raw ?? '').toUpperCase().trim();
  return /^[A-Z0-9]{4,8}$/.test(cleaned) ? cleaned : null;
}

function generateCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  do {
    out = '';
    for (let i = 0; i < 5; i++) out += alphabet[crypto.randomInt(alphabet.length)];
  } while (rooms.has(out));
  return out;
}

function defaultRoleForSlot(
  slot: 1 | 2 | 3,
  mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit',
): CoopRole {
  if (mode === 'onlinePursuit') {
    return slot === 1 ? 'driver' : slot === 2 ? 'police' : 'directorate';
  }
  if (mode === 'coopEscape') {
    return slot === 1 ? 'driverPilot' : 'navigatorCopilot';
  }
  return slot === 1 ? 'cargoLeader' : 'scoutEscort';
}

function makeDefaultPlayer(
  slot: 1 | 2 | 3,
  playerId: string,
  name: string,
  mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit',
  forcedRole?: CoopRole,
): CoopPlayerState {
  const role = forcedRole || defaultRoleForSlot(slot, mode);
  const startPos =
    mode === 'onlinePursuit'
      ? role === 'police'
        ? { x: -3.5, z: 245 }
        : role === 'directorate'
          ? { x: 3.5, z: 195 }
          : { x: -3.5, z: 378 }
      : { x: slot === 1 ? -3.5 : -7.0, z: 378 };
  return {
    slot,
    playerId,
    name: sanitizeCallsign(name, `Player ${slot}`),
    role,
    ready: false,
    connected: true,
    graceExpiresAt: null,
    vehicleMode: 'car',
    boardedDornier: false,
    x: startPos.x,
    y: 0,
    z: startPos.z,
    heading: 0,
    speed: 0,
    steer: 0,
    sprinting: false,
    doorOpen: false,
    health: 100,
    cargoIntegrity: 100,
    arrivedConvoy: false,
    ringsEarned: 0,
    stamina: 100,
    onFootGait: 'run',
    vehicleDisabled: false,
    plateConfirmed: false,
    handoffSent: false,
    attemptingCapture: false,
    captureProgress: 0,
    directorateFleetId: role === 'directorate' ? '040 MG 001' : undefined,
  };
}

function resetRunEntities(room: InternalRoom): void {
  room.runId = crypto.randomUUID();
  room.worldSeed = crypto.randomInt(1, 2_147_483_647);
  room.simStartEpochMs = Date.now();
  room.worldEvents = [];
  room.outcome = null;
  room.pings = [];
  room.chat = [];
  room.lastHazardCallout = null;
  room.soloAssistActive = false;
  room.graceRemainingSec = 0;
  room.wantedPlate = 'LL 402 MW';

  const driver =
    room.players.find((p) => p.role === 'driverPilot' || p.role === 'driver') || room.players[0];
  room.driverPilotSlot = driver ? driver.slot : 1;

  room.sharedCar = {
    x: -3.5,
    y: 0,
    z: 378,
    heading: 0,
    speed: 0,
    steer: 0,
    boostCharge: 100,
    boosting: false,
    health: 100,
  };

  room.sharedAircraft = {
    x: 0,
    y: 0,
    z: -575,
    heading: Math.PI,
    speed: 0,
    pitch: 0,
    roll: 0,
    health: 100,
    airborne: false,
    tookAirFireHit: false,
    enemyAirHitCount: 0,
  };

  room.selectedLandingSite = 'lakeside';
  room.getawayCar = {
    x: 74,
    y: 0.1,
    z: -120,
    heading: Math.PI + 0.08,
    speed: 0,
    steer: 0,
    health: 100,
    active: false,
  };

  for (const p of room.players) {
    const isOnlinePursuit = room.mode === 'onlinePursuit';
    p.vehicleMode =
      isOnlinePursuit && p.role === 'driver' ? 'onFoot' : room.mode === 'coopEscape' ? 'onFoot' : 'car';
    p.boardedDornier = false;
    if (isOnlinePursuit) {
      p.x = p.role === 'police' ? -3.5 : p.role === 'directorate' ? 3.5 : -1.25;
      p.z = p.role === 'police' ? 245 : p.role === 'directorate' ? 195 : 378;
    } else {
      p.x = p.slot === 1 ? -3.5 : -7.0;
      p.z = 378;
    }
    p.y = 0;
    p.heading = 0;
    p.speed = 0;
    p.steer = 0;
    p.sprinting = false;
    p.doorOpen = false;
    p.health = 100;
    p.cargoIntegrity = 100;
    p.arrivedConvoy = false;
    p.ringsEarned = 0;
    p.stamina = 100;
    p.onFootGait = 'run';
    p.vehicleDisabled = false;
    p.plateConfirmed = false;
    p.handoffSent = false;
    p.attemptingCapture = false;
    p.captureProgress = 0;
    p.inGetawayCar = false;
  }
}

function serializeRoom(room: InternalRoom): CoopRoomState {
  const now = Date.now();
  let maxGraceMs = 0;
  for (const p of room.players) {
    if (!p.connected && p.graceExpiresAt) {
      maxGraceMs = Math.max(maxGraceMs, p.graceExpiresAt - now);
    }
  }
  let sharedObjectiveLabel =
    room.mode === 'coopConvoy'
      ? 'Escort Cargo Leader safely to Chisamba'
      : 'Driver LL 402 MW vs 990 & 040 MG Law Units';
  if (room.mode === 'coopEscape') {
    const stripName = room.selectedLandingSite === 'highland' ? 'Highland Strip' : 'Lakeside Strip';
    const allBoarded = room.players.every((p) => !p.connected || p.boardedDornier);
    const anyBoarded = room.players.some((p) => p.boardedDornier);
    if (room.getawayCar?.active) {
      sharedObjectiveLabel = `Drive Getaway Car from ${stripName} to Exit Checkpoint together`;
    } else if (room.sharedAircraft.airborne) {
      sharedObjectiveLabel = `Land Dornier 228 on ${stripName}, shut down & exit together`;
    } else if (allBoarded) {
      sharedObjectiveLabel = `Dornier 228 boarded — start engines & fly to ${stripName}`;
    } else if (anyBoarded) {
      sharedObjectiveLabel = 'Partner aboard Dornier 228 — meet at Chisamba Apron';
    } else {
      sharedObjectiveLabel = 'Reach Chisamba, board Dornier 228 together & escape';
    }
  }
  return {
    code: room.code,
    mode: room.mode,
    phase: room.phase,
    isPublic: Boolean(room.isPublic),
    runId: room.runId,
    worldSeed: room.worldSeed,
    simStartEpochMs: room.simStartEpochMs,
    rolesLocked: room.rolesLocked,
    wantedPlate: room.wantedPlate,
    driverPilotSlot: room.driverPilotSlot,
    soloAssistActive: room.players.some((p) => !p.connected),
    graceRemainingSec: Math.max(0, Math.ceil(maxGraceMs / 1000)),
    sharedObjectiveLabel,
    players: room.players,
    sharedCar: room.sharedCar,
    sharedAircraft: room.sharedAircraft,
    selectedLandingSite: room.selectedLandingSite,
    getawayCar: room.getawayCar,
    pings: room.pings.filter((pg) => now - pg.createdAt < 20_000),
    chat: room.chat.slice(-14),
    driverInteractions: (room.driverInteractions || []).filter((ev) => now - ev.createdAt < 45_000).slice(-8),
    worldEvents: (room.worldEvents || []).filter((ev) => now - ev.createdAt < 12_000).slice(-12),
    lastHazardCallout:
      room.lastHazardCallout && now - room.lastHazardCallout.createdAt < 6500
        ? room.lastHazardCallout
        : null,
    outcome: room.outcome,
    updatedAt: now,
  };
}

function getPublicRoomSummaries(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.phase !== 'lobby') continue;
    const maxPlayers = room.mode === 'onlinePursuit' ? 3 : 2;
    if (room.players.length >= maxPlayers) continue;
    const host = room.players.find((p) => p.slot === 1) || room.players[0];
    list.push({
      code: room.code,
      mode: room.mode,
      hostName: host?.name || 'Host',
      playerCount: room.players.length,
      maxPlayers,
      updatedAt: room.updatedAt,
    });
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 24);
}

function broadcastRoom(room: InternalRoom, type: 'roomState' | 'syncTick' = 'roomState'): void {
  const payload = JSON.stringify({ type, room: serializeRoom(room) });
  for (const ws of room.sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function sendTo(ws: WebSocket, msg: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function finalizeOutcome(
  room: InternalRoom,
  payload: {
    status: 'victory' | 'failed';
    winnerFaction?: 'driver' | 'law';
    reason?: GameOverReason;
    stageReached: EscapeStage;
    distanceM: number;
    enemyHits: number;
    landingSpeedKmh?: number;
    bothArrived?: boolean;
    cargoSurvivedPct?: number;
    cleanDriveScore?: number;
    driverRingScore?: number;
    driverUniqueRings?: number;
    captureMethod?: string;
    summary?: AirEscapeSummary;
  },
): void {
  // Server-authoritative single-decision guard: never overwrite or re-award within the same runId
  if (room.outcome && room.outcome.runId === room.runId) return;

  const bestMomentSummary =
    payload.winnerFaction === 'law'
      ? `Law Enforcement stopped LL 402 MW (${payload.captureMethod || payload.reason || 'apprehended'}) after ${payload.distanceM} m`
      : payload.status === 'victory'
        ? `${room.mode === 'coopConvoy' ? 'Convoy' : 'Dornier Escape'} cleared in ${payload.distanceM} m · ${payload.enemyHits === 0 ? 'Zero enemy hits' : `${payload.enemyHits} hits`}${payload.driverRingScore ? ` · ${payload.driverRingScore} ring pts` : ''}`
        : `Ended at ${payload.stageReached} after ${payload.distanceM} m`;

  const outcome: CoopRoomOutcome = {
    runId: room.runId,
    status: payload.status,
    winnerFaction: payload.winnerFaction,
    reason: payload.reason,
    stageReached: payload.stageReached,
    distanceM: payload.distanceM,
    enemyHits: payload.enemyHits,
    landingSpeedKmh: payload.landingSpeedKmh,
    bothArrived: payload.bothArrived,
    cargoSurvivedPct: payload.cargoSurvivedPct,
    cleanDriveScore: payload.cleanDriveScore,
    driverRingScore: payload.driverRingScore,
    driverUniqueRings: payload.driverUniqueRings,
    captureMethod: payload.captureMethod,
    bestMomentSummary,
    summary: payload.summary
      ? { ...payload.summary, runId: room.runId, rewardAlreadyClaimed: false }
      : undefined,
    rewardClaimedBy: {},
    decidedAt: Date.now(),
  };

  room.outcome = outcome;
  room.phase = 'ended';
  broadcastRoom(room, 'roomState');
}

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRoomSummaries() });
  });

  app.get('/api/room/:code', (req, res) => {
    const code = sanitizeRoomCode(req.params.code);
    if (!code) {
      res.status(400).json({ error: 'Invalid room code' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    // This HTTP endpoint is intentionally a lobby-only discovery view.
    // Live positions, pings, aircraft state, and mission telemetry are sent only
    // over an authenticated room WebSocket.
    if (!room.isPublic || room.phase !== 'lobby') {
      res.status(404).json({ error: 'Room not available for public discovery' });
      return;
    }
    res.json({
      code: room.code,
      mode: room.mode,
      phase: room.phase,
      isPublic: true,
      players: room.players.map((p) => ({
        slot: p.slot,
        name: p.name,
        role: p.role,
        ready: p.ready,
        connected: p.connected,
      })),
      updatedAt: room.updatedAt,
    });
  });

  const server = http.createServer(app);
  const allowedWsOrigins = new Set(
    (process.env.ALLOWED_WS_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: MAX_WS_MESSAGE_BYTES,
    verifyClient: ({ origin, req }: { origin: string; req: http.IncomingMessage }) => {
      if (process.env.NODE_ENV !== 'production') return true;
      if (!origin) return true;
      if (allowedWsOrigins.has(origin)) return true;
      try {
        return new URL(origin).host === req.headers.host;
      } catch {
        return false;
      }
    },
  });

  const broadcastPublicRooms = () => {
    const payload = JSON.stringify({ type: 'publicRooms', rooms: getPublicRoomSummaries() });
    for (const client of wss.clients) {
      const m = socketMeta.get(client);
      if (client.readyState === WebSocket.OPEN && (!m || !m.roomCode)) {
        client.send(payload);
      }
    }
  };

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { playerId: '', roomCode: null, messageWindowStartedAt: Date.now(), messageCount: 0 });

    ws.on('message', (raw) => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const now = Date.now();
      if (now - meta.messageWindowStartedAt >= 1000) {
        meta.messageWindowStartedAt = now;
        meta.messageCount = 0;
      }
      meta.messageCount += 1;
      if (meta.messageCount > MAX_MESSAGES_PER_SECOND) {
        ws.close(1008, 'Message rate limit exceeded');
        return;
      }

      let msg: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(String(raw));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'listRooms') {
        sendTo(ws, { type: 'publicRooms', rooms: getPublicRoomSummaries() });
        return;
      }

      if (type === 'createRoom') {
        if (meta.playerId) return;
        if (rooms.size >= 250) {
          sendTo(ws, { type: 'error', message: 'Room capacity reached. Please try again shortly.' });
          return;
        }
        const credentials = createPlayerCredentials();
        const playerId = credentials.playerId;
        const rawMode = String(msg.mode || 'coopEscape');
        const mode: CoopRoomState['mode'] =
          rawMode === 'coopConvoy'
            ? 'coopConvoy'
            : rawMode === 'onlinePursuit'
              ? 'onlinePursuit'
              : 'coopEscape';
        const name = sanitizeCallsign(msg.name, 'Player 1');
        const isPublic = msg.isPublic !== false;
        const code = generateCode();
        const p1 = makeDefaultPlayer(1, playerId, name, mode);
        const room: InternalRoom = {
          code,
          mode,
          phase: 'lobby',
          isPublic,
          runId: crypto.randomUUID(),
          worldSeed: crypto.randomInt(1, 2_147_483_647),
          simStartEpochMs: Date.now(),
          rolesLocked: false,
          wantedPlate: 'LL 402 MW',
          driverPilotSlot: 1,
          soloAssistActive: false,
          graceRemainingSec: 0,
          players: [p1],
          sharedCar: {
            x: -3.5,
            y: 0,
            z: 378,
            heading: 0,
            speed: 0,
            steer: 0,
            boostCharge: 100,
            boosting: false,
            health: 100,
          },
          sharedAircraft: {
            x: 0,
            y: 0,
            z: -575,
            heading: Math.PI,
            speed: 0,
            pitch: 0,
            roll: 0,
            health: 100,
            airborne: false,
            tookAirFireHit: false,
            enemyAirHitCount: 0,
          },
          selectedLandingSite: 'lakeside',
          getawayCar: {
            x: 74,
            y: 0.1,
            z: -120,
            heading: Math.PI + 0.08,
            speed: 0,
            steer: 0,
            health: 100,
            active: false,
          },
          pings: [],
          chat: [],
          driverInteractions: [],
          worldEvents: [],
          lastHazardCallout: null,
          outcome: null,
          updatedAt: Date.now(),
          sockets: new Map([[playerId, ws]]),
          authTokens: new Map([[playerId, credentials.sessionToken]]),
        };
        rooms.set(code, room);
        meta.playerId = playerId;
        meta.roomCode = code;
        sendTo(ws, { type: 'joined', playerId, sessionToken: credentials.sessionToken, slot: 1, room: serializeRoom(room) });
        if (isPublic) broadcastPublicRooms();
        return;
      }

      if (type === 'joinRoom' || type === 'rejoinRoom') {
        if (meta.playerId) return;
        const code = sanitizeRoomCode(msg.code);
        const name = sanitizeCallsign(msg.name, 'Player');
        if (!code) {
          sendTo(ws, { type: 'error', message: 'Invalid invite code format.' });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          sendTo(ws, { type: 'error', message: 'Invite code not found.' });
          return;
        }

        if (type === 'rejoinRoom') {
          const requestedId = typeof msg.playerId === 'string' ? msg.playerId : '';
          const existing = room.players.find((p) => p.playerId === requestedId);
          const storedToken = room.authTokens.get(requestedId);
          if (!existing || !sessionTokenMatches(storedToken, msg.sessionToken)) {
            sendTo(ws, { type: 'error', message: 'This multiplayer session has expired. Rejoin using a new room invitation.' });
            return;
          }
          const credentials = createPlayerCredentials();
          room.authTokens.set(requestedId, credentials.sessionToken);
          existing.connected = true;
          existing.graceExpiresAt = null;
          room.sockets.set(requestedId, ws);
          meta.playerId = requestedId;
          meta.roomCode = code;
          sendTo(ws, { type: 'joined', playerId: requestedId, sessionToken: credentials.sessionToken, slot: existing.slot, room: serializeRoom(room) });
          broadcastRoom(room, 'roomState');
          return;
        }

        const credentials = createPlayerCredentials();
        const playerId = credentials.playerId;

        const maxPlayers = room.mode === 'onlinePursuit' ? 3 : 2;
        if (room.players.length >= maxPlayers) {
          // Allow replacing an expired disconnected slot after grace period
          const expired = room.players.find(
            (p) => !p.connected && p.graceExpiresAt && Date.now() > p.graceExpiresAt,
          );
          if (!expired) {
            sendTo(ws, {
              type: 'error',
              message: `Room is full (${maxPlayers}/${maxPlayers} players active).`,
            });
            return;
          }
          room.authTokens.delete(expired.playerId);
          expired.playerId = playerId;
          expired.name = sanitizeCallsign(name, `Player ${expired.slot}`);
          expired.connected = true;
          expired.graceExpiresAt = null;
          room.sockets.set(playerId, ws);
          room.authTokens.set(playerId, credentials.sessionToken);
          meta.playerId = playerId;
          meta.roomCode = code;
          sendTo(ws, { type: 'joined', playerId, sessionToken: credentials.sessionToken, slot: expired.slot, room: serializeRoom(room) });
          broadcastRoom(room, 'roomState');
          return;
        }

        const nextSlot = (room.players.length + 1) as 1 | 2 | 3;
        let forcedRole: CoopRole | undefined;
        if (room.mode === 'onlinePursuit') {
          const taken = new Set(room.players.map((p) => p.role));
          const order: CoopRole[] = ['driver', 'police', 'directorate'];
          forcedRole = order.find((r) => !taken.has(r)) || 'directorate';
        } else {
          const p1Role = room.players[0]?.role;
          if (room.mode === 'coopEscape') {
            forcedRole = p1Role === 'driverPilot' ? 'navigatorCopilot' : 'driverPilot';
          } else {
            forcedRole = p1Role === 'cargoLeader' ? 'scoutEscort' : 'cargoLeader';
          }
        }
        const joinedPlayer = makeDefaultPlayer(nextSlot, playerId, name, room.mode, forcedRole);
        room.players.push(joinedPlayer);
        room.sockets.set(playerId, ws);
        room.authTokens.set(playerId, credentials.sessionToken);
        meta.playerId = playerId;
        meta.roomCode = code;
        sendTo(ws, { type: 'joined', playerId, sessionToken: credentials.sessionToken, slot: nextSlot, room: serializeRoom(room) });
        broadcastRoom(room, 'roomState');
        if (room.isPublic) broadcastPublicRooms();
        return;
      }

      // A WebSocket is bound to one server-issued player identity. Ignore client-supplied
      // playerId/code fields after admission and reject superseded reconnect sockets.
      const playerId = meta.playerId;
      if (!playerId || !meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room || room.sockets.get(playerId) !== ws) return;
      const player = room.players.find((p) => p.playerId === playerId);
      if (!player) return;

      if (type === 'swapRoles') {
        if (room.phase === 'playing' || room.rolesLocked) return;
        const other = room.players.find((p) => p.slot !== player.slot);
        if (room.mode === 'onlinePursuit') {
          const cycle: CoopRole[] = ['driver', 'police', 'directorate'];
          const nextRole = cycle[(cycle.indexOf(player.role) + 1) % cycle.length];
          const prevRole = player.role;
          const holder = room.players.find((p) => p.slot !== player.slot && p.role === nextRole);
          player.role = nextRole;
          if (holder) holder.role = prevRole;
          for (const p of room.players) {
            if (p.role === 'directorate' && !p.directorateFleetId) p.directorateFleetId = '040 MG 001';
          }
        } else if (room.mode === 'coopEscape') {
          const nextSelf: CoopRole = player.role === 'driverPilot' ? 'navigatorCopilot' : 'driverPilot';
          player.role = nextSelf;
          if (other) other.role = nextSelf === 'driverPilot' ? 'navigatorCopilot' : 'driverPilot';
          room.driverPilotSlot = nextSelf === 'driverPilot' ? player.slot : other ? other.slot : 1;
        } else {
          const nextSelf: CoopRole = player.role === 'cargoLeader' ? 'scoutEscort' : 'cargoLeader';
          player.role = nextSelf;
          if (other) other.role = nextSelf === 'cargoLeader' ? 'scoutEscort' : 'cargoLeader';
        }
        for (const p of room.players) p.ready = false;
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'selectRole') {
        if (room.phase === 'playing' || room.rolesLocked) {
          sendTo(ws, { type: 'error', message: 'Roles are locked during an active round.' });
          return;
        }
        const wanted = String(msg.role || '') as CoopRole;
        if (
          room.mode === 'onlinePursuit' &&
          (wanted === 'driver' || wanted === 'police' || wanted === 'directorate')
        ) {
          const prev = player.role;
          if (prev !== wanted) {
            const holder = room.players.find((p) => p.slot !== player.slot && p.role === wanted);
            player.role = wanted;
            if (holder) holder.role = prev;
          }
          if (wanted === 'directorate') {
            const fid = String(msg.directorateFleetId || '040 MG 001') as DirectorateFleetId;
            player.directorateFleetId =
              fid === '040 MG 002' || fid === '040 MG 003' ? fid : '040 MG 001';
          }
          const drv = room.players.find((p) => p.role === 'driver');
          if (drv) room.driverPilotSlot = drv.slot;
          for (const p of room.players) p.ready = false;
          broadcastRoom(room, 'roomState');
        }
        return;
      }

      if (type === 'setMode') {
        if (room.phase === 'playing' || room.rolesLocked || player.slot !== 1) return;
        const rawMode = String(msg.mode || 'coopEscape');
        const nextMode: CoopRoomState['mode'] =
          rawMode === 'coopConvoy'
            ? 'coopConvoy'
            : rawMode === 'onlinePursuit'
              ? 'onlinePursuit'
              : 'coopEscape';
        room.mode = nextMode;
        if (nextMode !== 'onlinePursuit' && room.players.length > 2) {
          for (const removed of room.players.slice(2)) {
            room.sockets.delete(removed.playerId);
            room.authTokens.delete(removed.playerId);
          }
          room.players = room.players.slice(0, 2);
        }
        for (const p of room.players) {
          p.role = defaultRoleForSlot(p.slot, nextMode);
          p.directorateFleetId = p.role === 'directorate' ? '040 MG 001' : undefined;
          p.ready = false;
        }
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'toggleReady') {
        if (room.phase !== 'lobby') return;
        player.ready = !player.ready;
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'startMatch') {
        if (room.players.length < 2) {
          sendTo(ws, { type: 'error', message: 'Waiting for another player to join with the invite code.' });
          return;
        }
        if (room.mode === 'onlinePursuit') {
          const hasDriver = room.players.some((p) => p.role === 'driver');
          const hasLaw = room.players.some((p) => p.role === 'police' || p.role === 'directorate');
          if (!hasDriver || !hasLaw) {
            sendTo(ws, {
              type: 'error',
              message: 'Online Pursuit requires 1 Driver and at least 1 Law unit (Police or Directorate).',
            });
            return;
          }
        }
        if (!room.players.every((p) => p.ready)) {
          sendTo(ws, { type: 'error', message: 'All joined players must mark Ready before launch.' });
          return;
        }
        resetRunEntities(room);
        room.phase = 'playing';
        room.rolesLocked = true;
        broadcastRoom(room, 'roomState');
        if (room.isPublic) broadcastPublicRooms();
        return;
      }

      if (type === 'rematchLobby') {
        resetRunEntities(room);
        room.phase = 'lobby';
        room.rolesLocked = false;
        for (const p of room.players) p.ready = false;
        broadcastRoom(room, 'roomState');
        if (room.isPublic) broadcastPublicRooms();
        return;
      }

      if (type === 'leaveRoom') {
        room.sockets.delete(playerId);
        room.authTokens.delete(playerId);
        meta.playerId = '';
        meta.roomCode = null;
        if (room.phase === 'lobby') {
          room.players = room.players.filter((p) => p.playerId !== playerId);
          if (room.players.length === 0) rooms.delete(room.code);
          else {
            room.players.forEach((p, idx) => {
              p.slot = (idx + 1) as 1 | 2 | 3;
            });
            broadcastRoom(room, 'roomState');
          }
          if (room.isPublic) broadcastPublicRooms();
        } else {
          player.connected = false;
          player.graceExpiresAt = Date.now() + GRACE_PERIOD_MS;
          broadcastRoom(room, 'roomState');
        }
        return;
      }

      if (type === 'claimPilotSeat') {
        if (room.mode !== 'coopEscape' || room.phase !== 'playing') return;
        // Allow either player to take pilot seat once at airstrip / before takeoff!
        if (!room.sharedAircraft.airborne) {
          room.driverPilotSlot = player.slot;
          const other = room.players.find((p) => p.slot !== player.slot);
          player.role = 'driverPilot';
          if (other) other.role = 'navigatorCopilot';
          broadcastRoom(room, 'roomState');
        }
        return;
      }

      if (type === 'vehicleSync') {
        if (room.phase !== 'playing') return;
        if (room.mode === 'coopEscape' && player.slot === room.driverPilotSlot) {
          if (msg.sharedCar && typeof msg.sharedCar === 'object') {
            const c = msg.sharedCar as Record<string, unknown>;
            const motion = validateSharedEntityMotion(c, room.sharedCar, 250);
            if (!motion.accepted || !motion.value) return;
            const boosting = strictBoolean(c.boosting, room.sharedCar.boosting);
            room.sharedCar = {
              ...room.sharedCar,
              ...motion.value,
              health: Math.min(room.sharedCar.health, motion.value.health),
              boostCharge: Math.min(room.sharedCar.boostCharge, boundedNumber(c.boostCharge, room.sharedCar.boostCharge, 0, 100)),
              boosting: boosting && room.sharedCar.boostCharge > 0,
            };
          }
          if (msg.sharedAircraft && typeof msg.sharedAircraft === 'object') {
            const a = msg.sharedAircraft as Record<string, unknown>;
            const motion = validateSharedEntityMotion(a, { ...room.sharedAircraft, steer: 0 }, 500);
            if (!motion.accepted || !motion.value) return;
            const requestedAirborne = strictBoolean(a.airborne, room.sharedAircraft.airborne);
            const airborne = requestedAirborne
              ? motion.value.y > 2 && motion.value.speed > 20
              : motion.value.y < 4;
            room.sharedAircraft = {
              ...room.sharedAircraft,
              ...motion.value,
              health: Math.min(room.sharedAircraft.health, motion.value.health),
              pitch: boundedNumber(a.pitch, room.sharedAircraft.pitch, -Math.PI, Math.PI),
              roll: boundedNumber(a.roll, room.sharedAircraft.roll, -Math.PI, Math.PI),
              airborne,
              tookAirFireHit: strictBoolean(a.tookAirFireHit, false) || room.sharedAircraft.tookAirFireHit,
              enemyAirHitCount: Math.max(room.sharedAircraft.enemyAirHitCount, boundedInteger(a.enemyAirHitCount, room.sharedAircraft.enemyAirHitCount, 0, 1000)),
            };
          }
          if (msg.selectedLandingSite === 'lakeside' || msg.selectedLandingSite === 'highland') {
            room.selectedLandingSite = msg.selectedLandingSite;
          }
          if (msg.getawayCar && typeof msg.getawayCar === 'object') {
            const g = msg.getawayCar as Record<string, unknown>;
            const previous = room.getawayCar ?? { x: 74, y: 0.1, z: -120, heading: Math.PI, speed: 0, steer: 0, health: 100, active: false };
            const motion = validateSharedEntityMotion(g, previous, 250);
            if (!motion.accepted || !motion.value) return;
            room.getawayCar = {
              ...previous,
              ...motion.value,
              health: Math.min(previous.health, motion.value.health),
              active: previous.active || (strictBoolean(g.active, false) && !room.sharedAircraft.airborne),
            };
          }
        }

        if (msg.playerState && typeof msg.playerState === 'object') {
          const ps = msg.playerState as Record<string, unknown>;
          const motion = validatePlayerMotion(ps, player);
          // Reject teleports and malformed coordinates rather than accepting
          // merely bounded client positions. Other fields are handled below.
          if (!motion.accepted || !motion.value) return;
          const requestedVehicleMode = String(ps.vehicleMode);
          const allowedModes = room.mode === 'onlinePursuit'
            ? ['onFoot', 'car']
            : room.mode === 'coopConvoy'
              ? ['onFoot', 'car', 'truck']
              : ['onFoot', 'car', 'truck', 'dornier228', 'cessna', 'twinProp', 'businessJet', 'fighterJet', 'warbird', 'cargoPlane', 'airliner', 'glider', 'gazelle', 'puma', 'medevacHeli', 'evtol', 'heavyDrone'];
          if (allowedModes.includes(requestedVehicleMode)) player.vehicleMode = requestedVehicleMode as CoopPlayerState['vehicleMode'];
          const requestedBoarded = strictBoolean(ps.boardedDornier, player.boardedDornier);
          if (room.mode === 'coopEscape' && requestedBoarded) {
            const aircraftDistance = Math.hypot(player.x - room.sharedAircraft.x, player.z - room.sharedAircraft.z);
            if (aircraftDistance <= 20 && Math.abs(player.speed) < 4) player.boardedDornier = true;
          } else if (room.mode === 'coopEscape' && ps.boardedDornier === false) {
            player.boardedDornier = false;
          }
          const requestedGetaway = strictBoolean(ps.inGetawayCar, player.inGetawayCar ?? false);
          if (room.mode === 'coopEscape' && requestedGetaway && room.getawayCar?.active) {
            const getawayDistance = Math.hypot(player.x - room.getawayCar.x, player.z - room.getawayCar.z);
            if (getawayDistance <= 9 && Math.abs(player.speed) < 4) player.inGetawayCar = true;
          } else if (room.mode === 'coopEscape' && ps.inGetawayCar === false) {
            player.inGetawayCar = false;
          }
          player.x = motion.value.x;
          player.y = motion.value.y;
          player.z = motion.value.z;
          player.heading = motion.value.heading;
          player.speed = Math.max(0, motion.value.speed);
          player.steer = motion.value.steer;
          player.sprinting = strictBoolean(ps.sprinting, player.sprinting);
          player.doorOpen = strictBoolean(ps.doorOpen, player.doorOpen);
          // Client telemetry may reduce condition, but cannot repair a vehicle
          // or restore health/cargo integrity by sending larger values.
          player.health = Math.min(player.health, motion.value.health);
          player.cargoIntegrity = Math.min(player.cargoIntegrity, boundedNumber(ps.cargoIntegrity, player.cargoIntegrity, 0, 100));
          if (room.mode === 'coopConvoy' && isConvoyArrival({ x: player.x, z: player.z, speed: player.speed })) {
            player.arrivedConvoy = true;
          }
          if (room.mode !== 'onlinePursuit') {
            player.ringsEarned = Math.max(player.ringsEarned ?? 0, boundedInteger(ps.ringsEarned, player.ringsEarned ?? 0, 0, 10000));
          }
          if (ps.stamina !== undefined) player.stamina = boundedNumber(ps.stamina, player.stamina, 0, 100);
          if (ps.onFootGait === 'walk' || ps.onFootGait === 'run' || ps.onFootGait === 'sprint') player.onFootGait = ps.onFootGait as OnFootGait;
          player.vehicleDisabled = room.mode === 'onlinePursuit'
            ? player.vehicleDisabled || strictBoolean(ps.vehicleDisabled, false)
            : strictBoolean(ps.vehicleDisabled, player.vehicleDisabled);
          if (room.mode === 'onlinePursuit') {
            if (canUpdateOnlineObjective(player.role, 'plateConfirmed') && strictBoolean(ps.plateConfirmed, false)) {
              const driver = room.players.find((p) => p.role === 'driver');
              if (driver && Math.hypot(player.x - driver.x, player.z - driver.z) <= 24) player.plateConfirmed = true;
            }
            if (canUpdateOnlineObjective(player.role, 'handoffSent') && player.plateConfirmed && strictBoolean(ps.handoffSent, false)) {
              player.handoffSent = true;
            }
            if (canUpdateOnlineObjective(player.role, 'attemptingCapture')) {
              const requestedCapture = strictBoolean(ps.attemptingCapture, false);
              const suspect = room.players.find((p) => p.role === 'driver');
              const now = Date.now();
              const elapsedSec = Math.min(0.2, Math.max(0, (now - (room.captureUpdatedAt ?? now)) / 1000));
              const withinCaptureRange = Boolean(
                suspect &&
                Math.hypot(player.x - suspect.x, player.z - suspect.z) <= 5.2 &&
                player.vehicleMode === 'onFoot' &&
                suspect.vehicleMode === 'onFoot'
              );
              player.attemptingCapture = requestedCapture && withinCaptureRange;
              player.captureProgress = player.attemptingCapture
                ? Math.min(100, player.captureProgress + elapsedSec * (100 / 0.95))
                : Math.max(0, player.captureProgress - elapsedSec * 90);
              room.captureUpdatedAt = now;
            } else {
              player.attemptingCapture = false;
              player.captureProgress = 0;
            }
          }
          if (ps.directorateFleetId !== undefined && player.role === 'directorate') {
            if (ps.directorateFleetId === '040 MG 001' || ps.directorateFleetId === '040 MG 002' || ps.directorateFleetId === '040 MG 003') player.directorateFleetId = ps.directorateFleetId as DirectorateFleetId;
          }

          if (room.mode === 'onlinePursuit' && !room.outcome) {
            const driver = room.players.find((p) => p.role === 'driver');
            const police = room.players.find((p) => p.role === 'police');
            if (driver && police) {
              const decision = resolveOnlinePursuitOutcome({
                driverZ: driver.z,
                policeCaptureProgress: police.captureProgress,
              });
              if (decision) {
                finalizeOutcome(room, {
                  status: decision.status,
                  winnerFaction: decision.winnerFaction,
                  reason: decision.reason,
                  stageReached: 'completed',
                  distanceM: Math.max(0, Math.round(378 - driver.z)),
                  enemyHits: 0,
                  captureMethod: decision.reason === 'captured' ? 'serverVerifiedOnFootCapture' : undefined,
                });
              }
            }
          }

          // In Convoy Contracts, check if all active players arrived cleanly at Chisamba Airstrip
          if (room.mode === 'coopConvoy') {
            const connectedPlayers = room.players.filter((p) => p.connected);
            const allDone =
              connectedPlayers.length > 0 &&
              connectedPlayers.every((p) => p.arrivedConvoy);
            if (allDone && !room.outcome) {
              const bothArrived = room.players.every((p) => p.arrivedConvoy);
              const leader = room.players.find((p) => p.role === 'cargoLeader') || room.players[0];
              const cargoSurvivedPct = Math.round(leader.cargoIntegrity);
              const avgHealth = Math.round(
                room.players.reduce((s, p) => s + p.health, 0) / room.players.length,
              );
              const cleanDriveScore = Math.max(40, Math.round((cargoSurvivedPct + avgHealth) / 2));
              const baseReward = 35000;
              const cleanBonus = Math.round(cleanDriveScore * 200);
              const lowDmg = bothArrived ? 15000 : 0;
              const totalCashReward = baseReward + cleanBonus + lowDmg;
              finalizeOutcome(room, {
                status: 'victory',
                stageReached: 'completed',
                distanceM: 940,
                enemyHits: 0,
                bothArrived,
                cargoSurvivedPct,
                cleanDriveScore,
                summary: {
                  baseReward,
                  cleanLandingBonus: cleanBonus,
                  lowDamageBonus: lowDmg,
                  repeatCapFactor: 1,
                  totalCashReward,
                  damageTaken: 100 - avgHealth,
                  convoySummary: {
                    bothArrived,
                    cargoSurvivedPct,
                    cleanDriveScore,
                  },
                },
              });
              return;
            }
          }
        }

        broadcastRoom(room, 'syncTick');
        return;
      }

      if (type === 'quickChat') {
        const validKeys: QuickChatKey[] = [
          'takeRoute', 'waitForMe', 'readyToBoard', 'runwayInSight', 'incomingFire',
          'useBoost', 'takeBonusBranch', 'obstacleAhead', 'plateVerified',
          'suspectSpotted', 'pullOverNow', 'handoffReady',
          'meetStadium', 'cheerScorchers', 'cheerArgentina', 'raceMe',
        ];
        if (!validKeys.includes(msg.key as QuickChatKey)) return;
        const key = msg.key as QuickChatKey;
        room.chat.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderSlot: player.slot,
          senderName: player.name,
          key,
          timestamp: new Date().toTimeString().slice(0, 5),
        });
        if (room.chat.length > 20) room.chat.shift();
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'updateProfile') {
        const nextName = sanitizeCallsign(msg.name, player.name);
        const rawColor = typeof msg.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.accentHex) ? msg.accentHex : player.profileColor;
        const rawTagline = typeof msg.tagline === 'string' ? msg.tagline.replace(/[<>]/g, '').trim().slice(0, 36) : player.profileTagline;
        const rawTeam = msg.teamSupport === 'malawi' || msg.teamSupport === 'argentina' || msg.teamSupport === 'neutral' ? msg.teamSupport : player.profileTeam;
        player.name = nextName;
        player.profileColor = rawColor;
        player.profileTagline = rawTagline;
        player.profileTeam = rawTeam;
        room.updatedAt = Date.now();
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'driverInteract') {
        const validKinds = ['honk', 'wave', 'race', 'stadium', 'cheerScorchers', 'cheerArgentina', 'gg', 'chat'] as const;
        if (!validKinds.includes(msg.kind as typeof validKinds[number])) return;
        const kind = msg.kind as typeof validKinds[number];
        const cleanMsg =
          typeof msg.message === 'string'
            ? msg.message.replace(/[<>]/g, '').trim().slice(0, 64)
            : undefined;
        const accentHex =
          typeof msg.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.accentHex)
            ? msg.accentHex
            : player.profileColor;
        const teamSupport =
          msg.teamSupport === 'malawi' || msg.teamSupport === 'argentina' || msg.teamSupport === 'neutral'
            ? msg.teamSupport
            : player.profileTeam;
        if (!room.driverInteractions) room.driverInteractions = [];
        room.driverInteractions.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderSlot: player.slot,
          senderName: player.name,
          accentHex,
          teamSupport,
          kind,
          message: cleanMsg || undefined,
          createdAt: Date.now(),
        });
        if (room.driverInteractions.length > 10) room.driverInteractions.shift();
        room.updatedAt = Date.now();
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'mapPing') {
        const validKinds: MapPing['kind'][] = [
          'route', 'ringRoute', 'hazard', 'aircraft', 'runway', 'dispatch',
          'plateConfirm', 'lastKnown',
        ];
        if (!validKinds.includes(msg.kind as MapPing['kind'])) return;
        const kind = msg.kind as MapPing['kind'];
        const visibility: MapPing['visibility'] =
          room.mode === 'onlinePursuit'
            ? kind === 'dispatch' || kind === 'plateConfirm' || kind === 'lastKnown' || player.role !== 'driver'
              ? 'law'
              : 'driver'
            : 'all';
        room.pings = room.pings.filter((pg) => Date.now() - pg.createdAt < 20_000);
        room.pings.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: boundedNumber(msg.x, 0, -10000, 10000),
          z: boundedNumber(msg.z, 0, -10000, 10000),
          senderSlot: player.slot,
          senderName: player.name,
          kind,
          visibility,
          createdAt: Date.now(),
        });
        if (room.pings.length > 10) room.pings.shift();
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'hazardCallout') {
        const validHazards = [
          'roadblock', 'patrol990', 'directorate040', 'airFire', 'runwayAligned',
          'potholeGravel', 'barrierParked', 'plateConfirmed', 'pullOverOrder',
        ] as const;
        if (!validHazards.includes(msg.kind as typeof validHazards[number])) return;
        const kind = msg.kind as typeof validHazards[number];
        room.lastHazardCallout = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          senderSlot: player.slot,
          kind,
          createdAt: Date.now(),
        };
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'worldEvent') {
        if (room.phase !== 'playing') return;
        const validEventKinds: CoopWorldChaosEvent['kind'][] = [
          'siren', 'gunfire', 'explosion', 'crash', 'pedestrianHit',
        ];
        if (!validEventKinds.includes(msg.kind as CoopWorldChaosEvent['kind'])) return;
        const now = Date.now();
        const kind = msg.kind as CoopWorldChaosEvent['kind'];
        const list = (room.worldEvents || []).filter((ev) => now - ev.createdAt < 12_000);
        list.push({
          id: `${now}-${crypto.randomBytes(3).toString('hex')}`,
          kind,
          x: boundedNumber(msg.x, 0, -2500, 2500),
          z: boundedNumber(msg.z, 0, -2500, 2500),
          radius: boundedNumber(msg.radius, 24, 5, 80),
          intensity: boundedNumber(msg.intensity, 0.75, 0, 1),
          createdAt: now,
        });
        room.worldEvents = list.slice(-12);
        broadcastRoom(room, 'roomState');
        return;
      }

      if (type === 'reportOutcome') {
        if (room.phase !== 'playing') return;
        if (msg.status !== 'victory' && msg.status !== 'failed') return;
        const status = msg.status;
        const validStages: EscapeStage[] = [
          'market', 'highway', 'airstripCar', 'onFoot', 'takeoff', 'airborne',
          'landedOnFoot', 'getawayDrive', 'completed',
        ];
        if (!validStages.includes(msg.stageReached as EscapeStage)) return;
        const stageReached = msg.stageReached as EscapeStage;
        const validReasons: GameOverReason[] = [
          'captured', 'enemyHit', 'runwayOvershoot', 'crash', 'pedestrian', 'wrecked',
          'majorCrash', 'aircraftDown', 'convoyFailed', 'suspectEscaped',
          'directorateMisidentified', 'stoppedClean', 'silenced',
        ];
        const reason = validReasons.includes(msg.reason as GameOverReason)
          ? (msg.reason as GameOverReason)
          : undefined;

        // Only the active pilot may close a co-op escape. In PvP, the reporting
        // role must agree with the claimed winner; the first valid result is final.
        if (room.mode === 'coopEscape' && player.slot !== room.driverPilotSlot) return;
        // Online-pursuit results are emitted only by the server state machine.
        // Client reports are ignored to prevent either faction self-awarding a win.
        if (room.mode === 'onlinePursuit') return;
        if (room.mode === 'coopConvoy' && (player.role !== 'cargoLeader' || status === 'victory')) return;

        const winnerFaction =
          msg.winnerFaction === 'law' || msg.winnerFaction === 'driver'
            ? (msg.winnerFaction as 'driver' | 'law')
            : status === 'victory'
              ? 'driver'
              : 'law';
        if (!validateOutcomeAuthority(player.role, status, winnerFaction)) return;
        if (room.mode === 'coopEscape' && status === 'victory') {
          if (stageReached !== 'completed' || !room.getawayCar?.active || room.sharedAircraft.airborne) return;
          const checkpoint = room.selectedLandingSite === 'highland'
            ? { x: -135, z: -16, radius: 10 }
            : { x: 68, z: -15, radius: 10 };
          if (!isWithinExitCheckpoint(room.getawayCar, { ...checkpoint, radius: checkpoint.radius + 8 }, 80)) return;
          const activePlayers = room.players.filter((p) => p.connected);
          const partnerReady = activePlayers.every((p) =>
            p.inGetawayCar ||
            Math.hypot(p.x - checkpoint.x, p.z - checkpoint.z) <= checkpoint.radius + 6
          );
          if (!partnerReady) return;
        }
        const distanceM = boundedNumber(msg.distanceM, 0, 0, 1_000_000);
        const enemyHits = boundedInteger(msg.enemyHits, room.sharedAircraft.enemyAirHitCount, 0, 10_000);
        const landingSpeedKmh = msg.landingSpeedKmh !== undefined
          ? boundedNumber(msg.landingSpeedKmh, 0, 0, 500)
          : undefined;
        const driverRingScore = msg.driverRingScore !== undefined
          ? boundedInteger(msg.driverRingScore, 0, 0, 1_000_000)
          : undefined;
        const driverUniqueRings = msg.driverUniqueRings !== undefined
          ? boundedInteger(msg.driverUniqueRings, 0, 0, 10_000)
          : undefined;
        const captureMethod = msg.captureMethod ? String(msg.captureMethod).replace(/[\\x00-\\x1f\\x7f]/g, '').slice(0, 64) : undefined;
        let summary: AirEscapeSummary | undefined;
        if (msg.summary && typeof msg.summary === 'object' && !Array.isArray(msg.summary)) {
          const rawSummary = msg.summary as Record<string, unknown>;
          summary = {
            ...(rawSummary as unknown as AirEscapeSummary),
            baseReward: boundedInteger(rawSummary.baseReward, 0, 0, 150_000),
            cleanLandingBonus: boundedInteger(rawSummary.cleanLandingBonus, 0, 0, 150_000),
            lowDamageBonus: boundedInteger(rawSummary.lowDamageBonus, 0, 0, 150_000),
            zeroHitFlightBonus: rawSummary.zeroHitFlightBonus === undefined ? undefined : boundedInteger(rawSummary.zeroHitFlightBonus, 0, 0, 150_000),
            controlledTouchdownBonus: rawSummary.controlledTouchdownBonus === undefined ? undefined : boundedInteger(rawSummary.controlledTouchdownBonus, 0, 0, 150_000),
            collisionFreeGetawayBonus: rawSummary.collisionFreeGetawayBonus === undefined ? undefined : boundedInteger(rawSummary.collisionFreeGetawayBonus, 0, 0, 150_000),
            repeatCapFactor: boundedNumber(rawSummary.repeatCapFactor, 0, 0, 1),
            totalCashReward: boundedInteger(rawSummary.totalCashReward, 0, 0, 150_000),
            damageTaken: boundedNumber(rawSummary.damageTaken, 0, 0, 100),
            touchdownSpeedKmh: rawSummary.touchdownSpeedKmh === undefined ? undefined : boundedNumber(rawSummary.touchdownSpeedKmh, 0, 0, 500),
            getawayCollisions: rawSummary.getawayCollisions === undefined ? undefined : boundedInteger(rawSummary.getawayCollisions, 0, 0, 10_000),
            runTimeSec: rawSummary.runTimeSec === undefined ? undefined : boundedNumber(rawSummary.runTimeSec, 0, 0, 86_400),
            styleScore: rawSummary.styleScore === undefined ? undefined : boundedInteger(rawSummary.styleScore, 0, 0, 1_000_000),
            styleCashBonus: rawSummary.styleCashBonus === undefined ? undefined : boundedInteger(rawSummary.styleCashBonus, 0, 0, 150_000),
            nearMissCount: rawSummary.nearMissCount === undefined ? undefined : boundedInteger(rawSummary.nearMissCount, 0, 0, 10_000),
            pursuitsTriggeredCount: rawSummary.pursuitsTriggeredCount === undefined ? undefined : boundedInteger(rawSummary.pursuitsTriggeredCount, 0, 0, 10_000),
            notoriety: rawSummary.notoriety === undefined ? undefined : boundedNumber(rawSummary.notoriety, 0, 0, 100),
            kachingweTrust: rawSummary.kachingweTrust === undefined ? undefined : boundedNumber(rawSummary.kachingweTrust, 0, -100, 100),
            joeTrust: rawSummary.joeTrust === undefined ? undefined : boundedNumber(rawSummary.joeTrust, 0, -100, 100),
            runId: room.runId,
            rewardAlreadyClaimed: false,
          };
        }
        finalizeOutcome(room, {
          status,
          winnerFaction,
          reason,
          stageReached,
          distanceM,
          enemyHits,
          landingSpeedKmh,
          driverRingScore,
          driverUniqueRings,
          captureMethod,
          summary,
        });
        return;
      }

      if (type === 'claimReward') {
        if (!room.outcome || room.outcome.status !== 'victory') return;
        const choice = msg.choice === 'extraMission' ? 'extraMission' : 'cash';
        const alreadyClaimed = Boolean(room.outcome.rewardClaimedBy[playerId]);
        if (alreadyClaimed) {
          sendTo(ws, {
            type: 'rewardResult',
            ok: false,
            alreadyClaimed: true,
            choice: room.outcome.rewardClaimedBy[playerId],
            totalCashReward: 0,
          });
          return;
        }
        room.outcome.rewardClaimedBy[playerId] = choice;
        const amount = choice === 'cash' ? computeServerReward(room.outcome.status, room.mode) : 0;
        sendTo(ws, {
          type: 'rewardResult',
          ok: true,
          alreadyClaimed: false,
          choice,
          totalCashReward: amount,
        });
        broadcastRoom(room, 'roomState');
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta || !meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const currentSock = room.sockets.get(meta.playerId);
      if (currentSock !== ws) return;
      room.sockets.delete(meta.playerId);

      const player = room.players.find((p) => p.playerId === meta.playerId);
      if (!player) return;

      if (room.phase === 'lobby') {
        room.authTokens.delete(meta.playerId);
        room.players = room.players.filter((p) => p.playerId !== meta.playerId);
        if (room.players.length === 0) {
          rooms.delete(room.code);
          if (room.isPublic) broadcastPublicRooms();
          return;
        }
        room.players[0].slot = 1;
        broadcastRoom(room, 'roomState');
        if (room.isPublic) broadcastPublicRooms();
      } else {
        player.connected = false;
        player.graceExpiresAt = Date.now() + GRACE_PERIOD_MS;
        broadcastRoom(room, 'roomState');
      }
    });
  });

  // Periodic grace countdown update every 2s while a player is disconnected
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.phase === 'playing' && room.players.some((p) => !p.connected)) {
        broadcastRoom(room, 'roomState');
      }
      // Clean up abandoned empty rooms older than 20 minutes
      if (room.sockets.size === 0 && now - room.updatedAt > 20 * 60_000) {
        rooms.delete(room.code);
      }
    }
  }, 2000);

  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : true,
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });

    // Attach Vite middlewares as soon as ready; wait cleanly if a non-API request arrives during boot
    let viteMiddleware: Awaited<ReturnType<typeof createViteServer>>['middlewares'] | null = null;
    vitePromise
      .then((vite) => {
        viteMiddleware = vite.middlewares;
      })
      .catch((err) => {
        console.error('Vite dev server initialization failed:', err);
        process.exit(1);
      });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      vitePromise
        .then((vite) => {
          viteMiddleware = vite.middlewares;
          vite.middlewares(req, res, next);
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use('/Zer040', express.static(distDir));
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`Zero40 server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
