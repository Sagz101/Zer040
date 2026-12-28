import type {
  AirEscapeSummary,
  CoopHazardCallout,
  CoopRole,
  CoopRoomState,
  DirectorateFleetId,
  EscapeStage,
  GameOverReason,
  MapPing,
  PublicRoomSummary,
  QuickChatKey,
} from '../types/game';

export interface CoopClientEvents {
  onConnectionChange: (connected: boolean) => void;
  onRoomUpdate: (room: CoopRoomState | null, slot: 1 | 2 | 3 | null) => void;
  onSyncTick: (room: CoopRoomState) => void;
  onPublicRooms?: (rooms: PublicRoomSummary[]) => void;
  onRewardResult: (res: {
    ok: boolean;
    alreadyClaimed: boolean;
    choice: 'cash' | 'extraMission';
    totalCashReward: number;
  }) => void;
  onError: (msg: string) => void;
}

const SESSION_PID_KEY = 'malawi_pursuit_session_pid_v1';
const SESSION_TOKEN_KEY = 'zero40_multiplayer_session_token_v1';
const SESSION_ROOM_KEY = 'malawi_pursuit_session_room_v1';

function getOrCreatePlayerId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_PID_KEY);
    if (existing) return existing;
    const created = `mw-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    sessionStorage.setItem(SESSION_PID_KEY, created);
    return created;
  } catch {
    return `mw-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export class CoopClient {
  public playerId: string;
  private sessionToken: string | null = null;
  private ws: WebSocket | null = null;
  private events: CoopClientEvents;
  private currentRoomCode: string | null = null;
  private currentSlot: 1 | 2 | 3 | null = null;
  private reconnectTimer: number | null = null;
  private manuallyClosed = false;
  private lastRoom: CoopRoomState | null = null;

  constructor(events: CoopClientEvents) {
    this.events = events;
    this.playerId = getOrCreatePlayerId();
    try {
      this.sessionToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
      this.currentRoomCode = sessionStorage.getItem(SESSION_ROOM_KEY);
    } catch {
      this.currentRoomCode = null;
    }
  }

  public getRoomCode(): string | null {
    return this.currentRoomCode;
  }

  public getSlot(): 1 | 2 | 3 | null {
    return this.currentSlot;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manuallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.events.onConnectionChange(true);
      if (this.currentRoomCode) {
        this.send({
          type: 'rejoinRoom',
          code: this.currentRoomCode,
          playerId: this.playerId,
        });
      }
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'joined') {
        const room = msg.room as CoopRoomState;
        const slot = (msg.slot as 1 | 2 | 3) || null;
        this.currentRoomCode = room.code;
        this.currentSlot = slot;
        if (typeof msg.playerId === 'string' && msg.playerId.length > 0) this.playerId = msg.playerId;
        if (typeof msg.sessionToken === 'string' && /^[a-f0-9]{64}$/.test(msg.sessionToken)) {
          this.sessionToken = msg.sessionToken;
        }
        this.lastRoom = room;
        try {
          sessionStorage.setItem(SESSION_ROOM_KEY, room.code);
          sessionStorage.setItem(SESSION_PID_KEY, this.playerId);
          if (this.sessionToken) sessionStorage.setItem(SESSION_TOKEN_KEY, this.sessionToken);
        } catch {
          // ignore
        }
        this.events.onRoomUpdate(room, slot);
      } else if (type === 'roomState') {
        const room = msg.room as CoopRoomState;
        this.lastRoom = room;
        const me = room.players.find((p) => p.playerId === this.playerId);
        if (me) this.currentSlot = me.slot;
        this.events.onRoomUpdate(room, this.currentSlot);
      } else if (type === 'syncTick') {
        const room = msg.room as CoopRoomState;
        this.lastRoom = room;
        this.events.onSyncTick(room);
      } else if (type === 'publicRooms') {
        const list = Array.isArray(msg.rooms) ? (msg.rooms as PublicRoomSummary[]) : [];
        this.events.onPublicRooms?.(list);
      } else if (type === 'rewardResult') {
        this.events.onRewardResult({
          ok: Boolean(msg.ok),
          alreadyClaimed: Boolean(msg.alreadyClaimed),
          choice: msg.choice === 'extraMission' ? 'extraMission' : 'cash',
          totalCashReward: Number(msg.totalCashReward ?? 0),
        });
      } else if (type === 'error') {
        const message = String(msg.message || 'Connection error');
        if (message.includes('session has expired')) {
          this.currentRoomCode = null;
          this.currentSlot = null;
          this.sessionToken = null;
          try {
            sessionStorage.removeItem(SESSION_ROOM_KEY);
            sessionStorage.removeItem(SESSION_TOKEN_KEY);
            sessionStorage.removeItem(SESSION_PID_KEY);
          } catch {
            // ignore
          }
        }
        this.events.onError(message);
      }
    };

    ws.onclose = () => {
      this.events.onConnectionChange(false);
      this.ws = null;
      if (!this.manuallyClosed && this.currentRoomCode) {
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => this.connect(), 1500);
      }
    };
  }

  public disconnect(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public disconnectAndClear(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.currentRoomCode) {
      this.send({ type: 'leaveRoom', code: this.currentRoomCode, playerId: this.playerId });
    }
    this.currentRoomCode = null;
    this.currentSlot = null;
    this.lastRoom = null;
    try {
      sessionStorage.removeItem(SESSION_ROOM_KEY);
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
      sessionStorage.removeItem(SESSION_PID_KEY);
      this.sessionToken = null;
    } catch {
      // ignore
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.events.onRoomUpdate(null, null);
  }

  public createRoom(
    mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit',
    name: string,
    isPublic = true,
  ): void {
    this.connect();
    const doSend = () =>
      this.send({ type: 'createRoom', mode, name, isPublic, playerId: this.playerId });
    if (this.ws?.readyState === WebSocket.OPEN) doSend();
    else window.setTimeout(doSend, 320);
  }

  public joinRoom(code: string, name: string): void {
    this.connect();
    const cleaned = code.toUpperCase().trim();
    const doSend = () =>
      this.send({ type: 'joinRoom', code: cleaned, name, playerId: this.playerId });
    if (this.ws?.readyState === WebSocket.OPEN) doSend();
    else window.setTimeout(doSend, 320);
  }

  public async listPublicRooms(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send({ type: 'listRooms', playerId: this.playerId });
    }
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
        if (Array.isArray(data.rooms)) {
          this.events.onPublicRooms?.(data.rooms);
        }
      }
    } catch {
      // ignore transient network errors
    }
  }

  public setMode(mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit'): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'setMode', code: this.currentRoomCode, playerId: this.playerId, mode });
  }

  public selectRole(role: CoopRole, directorateFleetId?: DirectorateFleetId): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'selectRole',
      code: this.currentRoomCode,
      playerId: this.playerId,
      role,
      directorateFleetId,
    });
  }

  public swapRoles(): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'swapRoles', code: this.currentRoomCode, playerId: this.playerId });
  }

  public toggleReady(): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'toggleReady', code: this.currentRoomCode, playerId: this.playerId });
  }

  public startMatch(): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'startMatch', code: this.currentRoomCode, playerId: this.playerId });
  }

  public rematchLobby(): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'rematchLobby', code: this.currentRoomCode, playerId: this.playerId });
  }

  public claimPilotSeat(): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'claimPilotSeat', code: this.currentRoomCode, playerId: this.playerId });
  }

  public sendVehicleSync(payload: {
    sharedCar?: CoopRoomState['sharedCar'];
    sharedAircraft?: CoopRoomState['sharedAircraft'];
    getawayCar?: CoopRoomState['getawayCar'];
    selectedLandingSite?: CoopRoomState['selectedLandingSite'];
    playerState?: Partial<CoopRoomState['players'][0]>;
  }): void {
    if (!this.currentRoomCode || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'vehicleSync',
      code: this.currentRoomCode,
      playerId: this.playerId,
      ...payload,
    });
  }

  public sendQuickChat(key: QuickChatKey): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'quickChat', code: this.currentRoomCode, playerId: this.playerId, key });
  }

  public sendDriverInteraction(
    kind: 'honk' | 'wave' | 'race' | 'stadium' | 'cheerScorchers' | 'cheerArgentina' | 'gg' | 'chat',
    message?: string,
    accentHex?: string,
    teamSupport?: 'malawi' | 'argentina' | 'neutral',
  ): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'driverInteract',
      code: this.currentRoomCode,
      playerId: this.playerId,
      kind,
      message,
      accentHex,
      teamSupport,
    });
  }

  public updateProfile(
    name: string,
    accentHex: string,
    tagline: string,
    teamSupport: 'malawi' | 'argentina' | 'neutral',
  ): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'updateProfile',
      code: this.currentRoomCode,
      playerId: this.playerId,
      name,
      accentHex,
      tagline,
      teamSupport,
    });
  }

  public sendMapPing(x: number, z: number, kind: MapPing['kind']): void {
    if (!this.currentRoomCode) return;
    this.send({ type: 'mapPing', code: this.currentRoomCode, playerId: this.playerId, x, z, kind });
  }

  public sendHazardCallout(kind: CoopHazardCallout['kind']): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'hazardCallout',
      code: this.currentRoomCode,
      playerId: this.playerId,
      kind,
    });
  }

  public sendWorldEvent(
    kind: 'siren' | 'gunfire' | 'explosion' | 'crash' | 'pedestrianHit',
    x: number,
    z: number,
    radius: number,
    intensity: number,
  ): void {
    if (!this.currentRoomCode || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'worldEvent',
      code: this.currentRoomCode,
      playerId: this.playerId,
      kind,
      x,
      z,
      radius,
      intensity,
    });
  }

  public reportOutcome(payload: {
    status: 'victory' | 'failed';
    winnerFaction?: 'driver' | 'law';
    reason?: GameOverReason;
    stageReached: EscapeStage;
    distanceM: number;
    enemyHits: number;
    landingSpeedKmh?: number;
    driverRingScore?: number;
    driverUniqueRings?: number;
    captureMethod?: string;
    summary?: AirEscapeSummary;
  }): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'reportOutcome',
      code: this.currentRoomCode,
      playerId: this.playerId,
      ...payload,
    });
  }

  public claimReward(choice: 'cash' | 'extraMission'): void {
    if (!this.currentRoomCode) return;
    this.send({
      type: 'claimReward',
      code: this.currentRoomCode,
      playerId: this.playerId,
      choice,
    });
  }

  public getLatestRoom(): CoopRoomState | null {
    return this.lastRoom;
  }

  private send(data: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(this.sessionToken ? { ...data, sessionToken: this.sessionToken } : data));
    } catch (error) {
      // A transient socket failure must not escape through a gameplay callback
      // and interrupt the local simulation frame.
      this.events.onError('Multiplayer update could not be sent. Reconnecting…');
      console.warn('[ZERO40] Multiplayer send failed.', error);
    }
  }
}
