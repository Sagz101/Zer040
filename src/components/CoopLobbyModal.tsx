import { useState } from 'react';
import { CoopRole, CoopRoomState, DirectorateFleetId, Language, PublicRoomSummary } from '../types/game';
import { TRANSLATIONS } from '../i18n/translations';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Globe,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

interface CoopLobbyModalProps {
  room: CoopRoomState | null;
  mySlot: 1 | 2 | 3 | null;
  connected: boolean;
  errorMsg: string | null;
  language: Language;
  defaultPlayerName?: string;
  publicRooms?: PublicRoomSummary[];
  onRefreshPublicRooms?: () => void;
  onToggleLanguage: () => void;
  onCreateRoom: (mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit', name: string, isPublic?: boolean) => void;
  onJoinRoom: (code: string, name: string) => void;
  onSetMode: (mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit') => void;
  onSelectRole: (role: CoopRole, fleetId?: DirectorateFleetId) => void;
  onSwapRoles: () => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function CoopLobbyModal({
  room,
  mySlot,
  connected,
  errorMsg,
  language,
  defaultPlayerName,
  publicRooms = [],
  onRefreshPublicRooms,
  onToggleLanguage,
  onCreateRoom,
  onJoinRoom,
  onSetMode,
  onSelectRole,
  onSwapRoles,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onClose,
}: CoopLobbyModalProps) {
  const t = TRANSLATIONS[language];
  const [name, setName] = useState(defaultPlayerName || 'Player');
  const [hostMode, setHostMode] = useState<'coopEscape' | 'coopConvoy' | 'onlinePursuit'>('onlinePursuit');
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const roleLabel = (role: CoopRole, fleetId?: DirectorateFleetId): string => {
    switch (role) {
      case 'driverPilot':
        return t.roleDriverPilot;
      case 'navigatorCopilot':
        return t.roleNavCopilot;
      case 'cargoLeader':
        return t.roleCargoLeader;
      case 'scoutEscort':
        return t.roleScoutEscort;
      case 'driver':
        return `${t.roleDriverTitle} (LL 402 MW)`;
      case 'police':
        return t.rolePoliceTitle;
      case 'directorate':
        return `${t.roleDirectorateTitle} (${fleetId || '040 MG 001'})`;
    }
  };

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const me = room?.players.find((p) => p.slot === mySlot) || null;
  const maxSlots = room?.mode === 'onlinePursuit' ? [1, 2, 3] : [1, 2];
  const hasMinPlayers = Boolean(room && room.players.length >= 2 && room.players.every((p) => p.connected));
  const pursuitRolesValid =
    room?.mode !== 'onlinePursuit' ||
    (room.players.some((p) => p.role === 'driver') &&
      room.players.some((p) => p.role === 'police' || p.role === 'directorate'));
  const allReady = Boolean(room && room.players.every((p) => p.ready));
  const canLaunch = Boolean(room && mySlot === 1 && hasMinPlayers && allReady && pursuitRolesValid);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0f171c] p-5 md:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">
              {room?.mode === 'onlinePursuit' ? t.onlinePursuitName : t.coopLobbyTitle}
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-mono-tabular ${
                connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected ? 'WS LIVE' : 'CONNECTING'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleLanguage}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#162229] px-2.5 py-1.5 text-xs text-stone-200 hover:bg-[#1f3039] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              <span>{language === 'en' ? 'EN' : 'NY'}</span>
            </button>
            <button
              onClick={room ? onLeaveRoom : onClose}
              className="rounded-lg border border-white/15 bg-[#162229] p-1.5 text-stone-300 hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-red-500/50 bg-red-950/70 px-3.5 py-2 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {!room ? (
          <div className="mt-4 space-y-5">
            {/* Callsign */}
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1.5">{t.playerNameLabel}</label>
              <input
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Player"
                className="w-full rounded-lg border border-white/15 bg-[#090f13] px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Host Private Room */}
            <div className="rounded-xl border border-white/10 bg-[#0b1216] p-4 space-y-3">
              <div className="font-display text-sm font-bold text-amber-300">{t.hostRoomBtn}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  onClick={() => setHostMode('onlinePursuit')}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    hostMode === 'onlinePursuit'
                      ? 'border-red-400 bg-[#231418] text-white'
                      : 'border-white/10 bg-[#0e171c] text-stone-300 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-red-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>{t.onlinePursuitName}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400 leading-snug">{t.onlinePursuitDesc}</p>
                </button>

                <button
                  onClick={() => setHostMode('coopEscape')}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    hostMode === 'coopEscape'
                      ? 'border-amber-400 bg-[#1a2429] text-white'
                      : 'border-white/10 bg-[#0e171c] text-stone-300 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-amber-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t.coopEscapeName}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400 leading-snug">{t.coopEscapeDesc}</p>
                </button>

                <button
                  onClick={() => setHostMode('coopConvoy')}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    hostMode === 'coopConvoy'
                      ? 'border-sky-400 bg-[#16232b] text-white'
                      : 'border-white/10 bg-[#0e171c] text-stone-300 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-display text-xs font-bold text-sky-300">
                    <Truck className="w-4 h-4" />
                    <span>{t.coopConvoyName}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400 leading-snug">{t.coopConvoyDesc}</p>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex rounded-lg border border-white/15 bg-[#090f13] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPublicRoom(true)}
                    className={`rounded-md px-3 py-2 min-h-[44px] font-semibold cursor-pointer ${
                      isPublicRoom ? 'bg-emerald-500/25 text-emerald-200' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {language === 'en' ? 'Public Match' : 'Chipinda cha Aliyense'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublicRoom(false)}
                    className={`rounded-md px-3 py-2 min-h-[44px] font-semibold cursor-pointer ${
                      !isPublicRoom ? 'bg-amber-500/25 text-amber-200' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {language === 'en' ? 'Private Invite' : 'Nambala Yachinsinsi'}
                  </button>
                </div>
                <span className="text-[11px] text-stone-400">
                  {isPublicRoom
                    ? language === 'en'
                      ? 'Listed in Open Rooms'
                      : 'Chidzaoneka pa mndandanda'
                    : language === 'en'
                      ? 'Join by code only'
                      : 'Lowani ndi nambala yokha'}
                </span>
              </div>

              <button
                onClick={() => onCreateRoom(hostMode, name.trim() || 'Player 1', isPublicRoom)}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 min-h-[44px] font-display text-sm font-bold text-[#0c1215] cursor-pointer"
              >
                {t.hostRoomBtn}
              </button>
            </div>

            {/* Open Public Rooms Browser */}
            <div className="rounded-xl border border-white/10 bg-[#0b1216] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display text-sm font-bold text-emerald-300">
                  {language === 'en' ? 'Open Rooms (Quick Join)' : 'Zipinda Zotseguka'}
                </div>
                {onRefreshPublicRooms && (
                  <button
                    type="button"
                    onClick={onRefreshPublicRooms}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121e24] hover:bg-[#1a2b33] px-3 py-1.5 min-h-[44px] text-xs font-semibold text-stone-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{language === 'en' ? 'Refresh' : 'Sinthani'}</span>
                  </button>
                )}
              </div>

              {publicRooms.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/10 bg-[#080d10] px-3.5 py-3 text-xs text-stone-400">
                  {language === 'en'
                    ? 'No public rooms open right now. Host a Public Match above or join with a code below.'
                    : 'Palibe zipinda zotseguka panopa. Pangani chipinda chanu kapena lowani ndi nambala.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {publicRooms.map((pr) => {
                    const modeTitle =
                      pr.mode === 'onlinePursuit'
                        ? t.onlinePursuitName
                        : pr.mode === 'coopConvoy'
                          ? t.coopConvoyName
                          : t.coopEscapeName;
                    return (
                      <div
                        key={pr.code}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#10191f] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-display font-bold text-white truncate">
                            <span className="truncate">{pr.hostName}</span>
                            <span className="text-stone-500">·</span>
                            <span className="text-sky-300 truncate">{modeTitle}</span>
                          </div>
                          <div className="text-[11px] font-mono-tabular text-stone-400">
                            {pr.code} · {pr.playerCount}/{pr.maxPlayers}{' '}
                            {language === 'en' ? 'players' : 'osewera'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinRoom(pr.code, name.trim() || 'Player 2')}
                          className="shrink-0 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 min-h-[44px] font-display text-xs font-bold text-[#07140d] cursor-pointer"
                        >
                          {language === 'en' ? 'Join' : 'Lowani'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Join by Invite Code */}
            <div className="rounded-xl border border-white/10 bg-[#0b1216] p-4 space-y-3">
              <div className="font-display text-sm font-bold text-sky-300">{t.joinRoomBtn}</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={5}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABCDE"
                  className="flex-1 rounded-lg border border-white/15 bg-[#090f13] px-3.5 py-2 min-h-[44px] font-mono-tabular text-base tracking-widest uppercase text-white focus:border-sky-400 focus:outline-none"
                />
                <button
                  disabled={joinCode.trim().length < 4}
                  onClick={() => onJoinRoom(joinCode.trim(), name.trim() || 'Player 2')}
                  className="rounded-xl bg-sky-500 disabled:opacity-40 hover:bg-sky-400 px-5 py-2 min-h-[44px] font-display text-sm font-bold text-[#071117] cursor-pointer"
                >
                  {t.joinRoomBtn}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Room Invite Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-[#151d22] px-4 py-3">
              <div>
                <div className="text-[11px] text-stone-400">{t.inviteCodeLabel}</div>
                <div className="font-mono-tabular text-2xl font-bold tracking-[0.22em] text-amber-400">
                  {room.code}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mySlot === 1 && !room.rolesLocked && (
                  <div className="flex rounded-lg border border-white/15 bg-[#0c1317] p-0.5 text-[11px]">
                    <button
                      onClick={() => onSetMode('onlinePursuit')}
                      className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                        room.mode === 'onlinePursuit' ? 'bg-red-500 text-white' : 'text-stone-300'
                      }`}
                    >
                      Pursuit (3P)
                    </button>
                    <button
                      onClick={() => onSetMode('coopEscape')}
                      className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                        room.mode === 'coopEscape' ? 'bg-amber-500 text-[#0b1115]' : 'text-stone-300'
                      }`}
                    >
                      Escape (2P)
                    </button>
                    <button
                      onClick={() => onSetMode('coopConvoy')}
                      className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                        room.mode === 'coopConvoy' ? 'bg-sky-500 text-[#0b1115]' : 'text-stone-300'
                      }`}
                    >
                      Convoy (2P)
                    </button>
                  </div>
                )}

                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1d2b33] hover:bg-[#273943] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b1216] px-3.5 py-2 text-xs text-stone-300">
              <div>
                {room.sharedObjectiveLabel && (
                  <div className="font-display font-bold text-amber-300 mb-0.5">
                    {room.sharedObjectiveLabel}
                  </div>
                )}
                <span>
                  {room.mode === 'onlinePursuit'
                    ? `${t.onlinePursuitDesc} · Stock-Normalized PvP: Garage upgrades reset to stock specs.`
                    : room.mode === 'coopEscape'
                      ? t.coopEscapeDesc
                      : t.coopConvoyDesc}
                </span>
              </div>
              {room.rolesLocked && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold text-amber-300">
                  <Lock className="w-3 h-3" />
                  {t.rolesLockedNote}
                </span>
              )}
            </div>

            {room.outcome?.bestMomentSummary && (
              <div className="rounded-lg border border-sky-400/35 bg-[#0c1a22] px-3.5 py-2 text-xs text-sky-200">
                <span className="font-bold text-sky-300">Last Match Highlight: </span>
                <span>{room.outcome.bestMomentSummary}</span>
              </div>
            )}

            {/* Online Pursuit Role Picker for my slot */}
            {room.mode === 'onlinePursuit' && me && !room.rolesLocked && (
              <div className="rounded-xl border border-white/10 bg-[#0b1216] p-3 space-y-2">
                <div className="text-[11px] font-mono-tabular uppercase text-stone-400">
                  {t.selectRoleLabel}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['driver', 'police', 'directorate'] as CoopRole[]).map((r) => (
                    <button
                      key={r}
                      onClick={() => onSelectRole(r, me.directorateFleetId || '040 MG 001')}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                        me.role === r
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/15 bg-[#111a20] text-stone-300 hover:border-white/30'
                      }`}
                    >
                      {r === 'driver' ? 'Driver (LL 402 MW)' : r === 'police' ? 'Malawi Police 990' : 'Directorate 040 MG'}
                    </button>
                  ))}
                </div>
                {me.role === 'directorate' && (
                  <div className="flex items-center gap-2 pt-1 text-xs">
                    <span className="text-stone-400">{t.fleetUnitLabel}:</span>
                    {(['040 MG 001', '040 MG 002', '040 MG 003'] as DirectorateFleetId[]).map((fid) => (
                      <button
                        key={fid}
                        onClick={() => onSelectRole('directorate', fid)}
                        className={`rounded px-2 py-0.5 font-mono-tabular font-bold cursor-pointer ${
                          me.directorateFleetId === fid
                            ? 'bg-yellow-400 text-[#0c1215]'
                            : 'bg-white/10 text-stone-300'
                        }`}
                      >
                        {fid}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Player Slots */}
            <div className={`grid grid-cols-1 ${maxSlots.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
              {maxSlots.map((slotNum) => {
                const p = room.players.find((pl) => pl.slot === slotNum);
                const isMe = slotNum === mySlot;
                return (
                  <div
                    key={slotNum}
                    className={`rounded-xl border p-3.5 ${
                      p
                        ? isMe
                          ? 'border-amber-400/50 bg-[#141f25]'
                          : 'border-white/15 bg-[#0c1419]'
                        : 'border-dashed border-white/15 bg-[#0a1014]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono-tabular uppercase text-stone-400">
                        Player {slotNum} {isMe ? '(You)' : ''}
                      </span>
                      {p ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            !p.connected
                              ? 'bg-red-500/20 text-red-300'
                              : p.ready
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-stone-700/60 text-stone-300'
                          }`}
                        >
                          {!p.connected ? 'DISCONNECTED' : p.ready ? 'READY' : 'WAITING'}
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-500">OPEN SLOT</span>
                      )}
                    </div>

                    {p ? (
                      <>
                        <div className="mt-1.5 font-display text-sm font-bold text-white truncate">{p.name}</div>
                        <div className="mt-1 text-xs font-semibold text-sky-300">
                          {roleLabel(p.role, p.directorateFleetId)}
                        </div>
                      </>
                    ) : (
                      <div className="mt-3 text-xs text-stone-400">
                        Share code <span className="font-mono-tabular text-amber-300 font-bold">{room.code}</span> to join.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Room Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <div className="flex items-center gap-2">
                {!room.rolesLocked && (
                  <button
                    onClick={onSwapRoles}
                    className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#162229] hover:bg-[#1f3039] px-3.5 py-2.5 text-xs font-semibold text-stone-200 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                    <span>{t.swapRolesBtn}</span>
                  </button>
                )}

                <button
                  onClick={onLeaveRoom}
                  className="rounded-xl border border-red-500/35 bg-[#201113] hover:bg-[#2d1619] px-3.5 py-2.5 text-xs font-semibold text-red-200 cursor-pointer"
                >
                  {t.leaveRoomBtn}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleReady}
                  className={`rounded-xl px-4 py-2.5 font-display text-xs font-bold cursor-pointer ${
                    me?.ready
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-[#07140d]'
                      : 'border border-amber-400/60 bg-[#1d2515] hover:bg-[#27331c] text-amber-200'
                  }`}
                >
                  {me?.ready ? t.unreadyBtn : t.readyBtn}
                </button>

                {mySlot === 1 && (
                  <button
                    disabled={!canLaunch}
                    onClick={onStartMatch}
                    className="flex items-center gap-1.5 rounded-xl bg-amber-500 disabled:opacity-40 hover:bg-amber-400 px-5 py-2.5 font-display text-xs font-bold text-[#0b1115] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {room.mode === 'onlinePursuit' ? t.launchOnlinePursuitBtn : t.launchCoopBtn}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
