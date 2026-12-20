import { useEffect, useRef, useState } from 'react';
import { ALL_PLAYABLE_CHARACTERS, getCharacterById } from '../game/characters';
import type { MultiplayerClientState } from '../game/multiplayer/client';
import {
  getMaxHumansPerTeam,
  getQuickEmoteDef,
  QUICK_EMOTES,
  type MultiplayerMode,
  type QuickEmoteId,
  type RoomSeatState,
} from '../game/multiplayer/protocol';
import {
  getClaimableRankTiers,
  getNextRankTier,
  getRankProgressPct,
  getRankTierForMmr,
  type OnlineRankProgress,
  type RankTierId,
} from '../game/ranked';
import type { PlayerRole } from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { RankCrest } from './RankCrest';
import {
  MangaButton,
  MangaCard,
  MangaHazardStrip,
  MangaModal,
  MangaPillGroup,
  MangaProgressBar,
  MangaScreenShell,
  MangaSectionLabel,
  MangaTabBar,
  MangaTag,
  MangaTopHeader,
} from './ui';

interface MultiplayerOverlayProps {
  mpState: MultiplayerClientState;
  onlineRank: OnlineRankProgress;
  unlockedCharacterIds: string[];
  defaultCharacterId: string;
  playerLevel: number;
  onReconnect: () => void;
  onQuickMatch: (mode: MultiplayerMode, targetScore: number, playerName: string, characterId: string) => void;
  onCreateRoom: (mode: MultiplayerMode, targetScore: number, playerName: string, characterId: string) => void;
  onJoinRoom: (roomCode: string, playerName: string, characterId: string) => void;
  onSpectateRoom: (roomCode: string, playerName: string) => void;
  onRefreshRooms: () => void;
  onRefreshLeaderboard: () => void;
  onClaimRankMilestone: (tierId: RankTierId) => { claimed: boolean; message: string };
  onSendEmote: (emoteId: QuickEmoteId) => void;
  onLeaveRoom: () => void;
  onSwitchSetting: (enabled: boolean) => void;
  onToggleReady: (ready: boolean) => void;
  onSelectSlot: (seatIndex: number) => void;
  onSelectCharacter: (characterId: string) => void;
  onStartMatch: (allowSoloBot?: boolean) => void;
  onBack: () => void;
}

const MODES: Array<{ id: MultiplayerMode; label: string; desc: string }> = [
  { id: '1v1', label: '1v1', desc: '1 người + 2 AI mỗi đội' },
  { id: '2v2', label: '2v2', desc: '2 người + 1 AI mỗi đội' },
  { id: '3v3', label: '3v3', desc: 'Đủ 6 người chơi thật' },
];

const TARGET_SCORES = [5, 7, 11] as const;

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công',
  S: 'Chuyền hai',
  MB: 'Phụ công',
};

function formatQualityLabel(quality: MultiplayerClientState['quality']): string {
  switch (quality) {
    case 'excellent':
      return 'Rất ổn định';
    case 'good':
      return 'Ổn định';
    case 'fair':
      return 'Trung bình';
    case 'poor':
      return 'Mạng yếu';
    default:
      return 'Ngoại tuyến';
  }
}

export function MultiplayerOverlay({
  mpState,
  onlineRank,
  unlockedCharacterIds,
  defaultCharacterId,
  playerLevel,
  onReconnect,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onSpectateRoom,
  onRefreshRooms,
  onRefreshLeaderboard,
  onClaimRankMilestone,
  onSendEmote,
  onLeaveRoom,
  onSwitchSetting,
  onToggleReady,
  onSelectSlot,
  onSelectCharacter,
  onStartMatch,
  onBack,
}: MultiplayerOverlayProps) {
  const [playerName, setPlayerName] = useState<string>(`Đội trưởng Lv.${playerLevel}`);
  const [selectedCharId, setSelectedCharId] = useState<string>(defaultCharacterId);
  const [selectedMode, setSelectedMode] = useState<MultiplayerMode>('1v1');
  const [targetScore, setTargetScore] = useState<number>(5);
  const [joinCode, setJoinCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [hubRightTab, setHubRightTab] = useState<'rooms' | 'leaderboard'>('rooms');
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const playableChars = ALL_PLAYABLE_CHARACTERS.filter((c) =>
    unlockedCharacterIds.includes(c.id)
  );
  const availableChars =
    playableChars.length > 0 ? playableChars : ALL_PLAYABLE_CHARACTERS.slice(0, 3);

  const isConnected = mpState.connectionState === 'connected';
  const room = mpState.room;
  const currentRankTier = getRankTierForMmr(onlineRank.mmr);
  const nextRankTier = getNextRankTier(currentRankTier.id);
  const rankPct = getRankProgressPct(onlineRank.mmr);
  const claimableTiers = getClaimableRankTiers(onlineRank);

  // Refresh public room list & leaderboard automatically while browsing the hub
  // Auto-refresh public rooms & leaderboard while browsing the hub (strictly once per mount + every 5s)
  const onRefreshRoomsRef = useRef(onRefreshRooms);
  const onRefreshLeaderboardRef = useRef(onRefreshLeaderboard);
  onRefreshRoomsRef.current = onRefreshRooms;
  onRefreshLeaderboardRef.current = onRefreshLeaderboard;

  useEffect(() => {
    if (!isConnected || room) return;
    onRefreshRoomsRef.current();
    onRefreshLeaderboardRef.current();
    const timer = window.setInterval(() => {
      onRefreshRoomsRef.current();
      onRefreshLeaderboardRef.current();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isConnected, room]);

  // Periodically prune lobby emote callout bubbles after 4.5s
  useEffect(() => {
    if (!room || mpState.recentEmotes.length === 0) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 700);
    return () => window.clearInterval(timer);
  }, [room, mpState.recentEmotes.length]);

  const handleCopyRoomCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  // === VIEW B: ACTIVE ROOM LOBBY OR COUNTDOWN ===
  if (room && (room.status === 'lobby' || room.status === 'countdown')) {
    const isHost = room.hostClientId !== null && room.hostClientId === mpState.clientId;
    const mySeat = room.seats.find((s) => s.clientId === mpState.clientId) ?? null;
    const humanSeats = room.seats.filter((s) => !s.isAi && s.clientId !== null);
    const maxPerTeam = getMaxHumansPerTeam(room.mode);
    const leftHumans = room.seats.filter((s) => s.team === 'left' && !s.isAi).length;
    const rightHumans = room.seats.filter((s) => s.team === 'right' && !s.isAi).length;
    const allGuestsReady = humanSeats.every((s) => s.ready || s.clientId === room.hostClientId);
    const canStartPvp = isHost && humanSeats.length >= 2 && allGuestsReady;

    const renderSeatRow = (seat: RoomSeatState) => {
      const char = getCharacterById(seat.characterId);
      const isMe = seat.clientId !== null && seat.clientId === mpState.clientId;
      const isSeatHost = seat.clientId !== null && seat.clientId === room.hostClientId;
      const teamHumanCount = seat.team === 'left' ? leftHumans : rightHumans;
      const sameTeamSwitch = mySeat?.team === seat.team;
      const canClaimSlot =
        !mpState.isSpectator &&
        room.status === 'lobby' &&
        seat.isAi &&
        (sameTeamSwitch || teamHumanCount < maxPerTeam);

      const latestSeatEmote = [...mpState.recentEmotes]
        .reverse()
        .find((em) => em.seatIndex === seat.seatIndex && nowTick - em.sentAt < 4500);
      const emoteDef = latestSeatEmote ? getQuickEmoteDef(latestSeatEmote.emoteId) : null;

      return (
        <div
          key={seat.seatIndex}
          className={`flex items-center justify-between gap-2 border-2 px-2.5 py-2 transition-all ${
            isMe
              ? 'border-[var(--ui-accent)] bg-[var(--ui-claimable-bg)] ring-1 ring-[var(--ui-ink)] ui-shadow-xs'
              : seat.isAi
                ? 'border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)]'
                : 'border-[var(--ui-ink)] bg-[var(--ui-surface)]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <CharacterPortrait characterId={seat.characterId} className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-anton truncate text-[16px] leading-tight tracking-wide text-[var(--ui-ink)]">
                  {seat.isAi ? `${char.name} (AI)` : seat.playerName}
                </span>
                {isMe && (
                  <MangaTag variant="yellow" size="xs">
                    Bạn
                  </MangaTag>
                )}
                {isSeatHost && (
                  <MangaTag variant="dark" size="xs">
                    Chủ phòng
                  </MangaTag>
                )}
                {emoteDef && (
                  <MangaTag variant="cyan" size="xs">
                    “{emoteDef.label}”
                  </MangaTag>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                <span>{ROLE_LABELS[seat.role]}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--ui-ink)]">{char.name}</span>
                {!seat.isAi && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[var(--ui-primary)]">
                      {seat.connected ? `${seat.pingMs} ms` : 'Đang kết nối lại'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {!seat.isAi ? (
              <MangaTag
                variant={
                  !seat.connected
                    ? 'danger'
                    : isSeatHost || seat.ready
                      ? 'equipped'
                      : 'soft'
                }
                size="xs"
              >
                {!seat.connected
                  ? 'Mất kết nối'
                  : isSeatHost
                    ? 'Chủ phòng'
                    : seat.ready
                      ? 'Sẵn sàng'
                      : 'Đang chờ'}
              </MangaTag>
            ) : canClaimSlot ? (
              <MangaButton
                variant="white"
                size="xs"
                shadow="xs"
                onClick={() => onSelectSlot(seat.seatIndex)}
              >
                Chọn vị trí
              </MangaButton>
            ) : (
              <MangaTag variant="soft" size="xs">
                AI hỗ trợ
              </MangaTag>
            )}
          </div>
        </div>
      );
    };

    return (
      <MangaScreenShell
        ariaLabel="Phòng chờ trực tuyến"
        header={
          <MangaTopHeader
            title={`Phòng ${room.roomCode}`}
            onBack={onLeaveRoom}
            backLabel="← Rời phòng"
            badge={
              <button
                type="button"
                onClick={() => void handleCopyRoomCode(room.roomCode)}
                className="sg-tap cursor-pointer border-2 border-[var(--ui-accent)] bg-[var(--ui-accent)] px-2 py-0.5 text-[11px] font-black text-[var(--ui-ink)] hover:bg-[var(--ui-accent-hover)]"
              >
                {copiedCode ? '✓ Đã sao chép!' : 'Sao chép mã'}
              </button>
            }
            right={
              <div className="flex flex-wrap items-center gap-1.5">
                <MangaTag variant="primary" mono size="sm">
                  {room.mode}
                </MangaTag>
                <MangaTag variant="white" mono size="sm">
                  Chạm {room.targetScore} điểm
                </MangaTag>
                {room.spectatorCount > 0 && (
                  <MangaTag variant="cyan" mono size="sm">
                    {room.spectatorCount} khán giả
                  </MangaTag>
                )}
                <MangaTag variant="equipped" mono size="sm">
                  {mpState.pingMs} ms
                </MangaTag>
              </div>
            }
          />
        }
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
          {mpState.isSpectator && (
            <div className="shrink-0 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] px-3 py-1.5 text-[12px] font-black text-[var(--ui-primary)] ui-shadow-xs">
              Đang ở chế độ Khán giả · Trận đấu sẽ tự động phát trực tiếp ngay khi chủ phòng bắt đầu!
            </div>
          )}

          {mpState.lastError && (
            <div className="shrink-0 border-2 border-[var(--ui-danger)] bg-[#FFF0EC] px-3 py-1.5 text-[12px] font-black text-[var(--ui-danger)]">
              {mpState.lastError.message}
            </div>
          )}

          {/* Symmetric 2-Column VS Team Rosters */}
          <div className="sg-scroll ui-scroll-pad grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-2 land:grid-cols-2 land:overflow-hidden short:gap-2">
            <MangaCard variant="white" shadow="md" className="flex flex-col overflow-hidden land:h-full land:min-h-0">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <MangaTag variant="yellow" mono size="xs">
                    {leftHumans}/{maxPerTeam} người chơi
                  </MangaTag>
                }
              >
                Đội Trái · Hinatazaka
              </MangaSectionLabel>
              <div className="sg-scroll flex flex-col gap-2 p-3 land:min-h-0 land:flex-1 land:overflow-y-auto short:gap-1.5 short:p-2">
                {room.seats.filter((s) => s.team === 'left').map(renderSeatRow)}
              </div>
            </MangaCard>

            <MangaCard variant="white" shadow="md" className="flex flex-col overflow-hidden land:h-full land:min-h-0">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <MangaTag variant="cyan" mono size="xs">
                    {rightHumans}/{maxPerTeam} người chơi
                  </MangaTag>
                }
              >
                Đội Phải · Kurogane
              </MangaSectionLabel>
              <div className="sg-scroll flex flex-col gap-2 p-3 land:min-h-0 land:flex-1 land:overflow-y-auto short:gap-1.5 short:p-2">
                {room.seats.filter((s) => s.team === 'right').map(renderSeatRow)}
              </div>
            </MangaCard>
          </div>

          {/* Quick Emote Bar */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
            <MangaTag variant="dark" size="xs" className="shrink-0">
              Gửi nhanh
            </MangaTag>
            {QUICK_EMOTES.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => onSendEmote(em.id)}
                className="sg-tap flex shrink-0 cursor-pointer items-center gap-1.5 border-[1.5px] border-[var(--ui-ink)] bg-[var(--ui-surface)] px-2.5 py-1 text-[11px] font-black whitespace-nowrap text-[var(--ui-ink)] ui-shadow-xs ui-pressable hover:bg-[var(--ui-accent)]"
              >
                <span
                  className="h-2.5 w-2.5 border border-[var(--ui-ink)]"
                  style={{ backgroundColor: em.accentColor }}
                />
                <span>{em.label}</span>
              </button>
            ))}
          </div>

          {/* Bottom Character Picker & Ready / Start Dock */}
          <MangaCard variant="white" shadow="sm" className="shrink-0 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!mpState.isSpectator ? (
                <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                  <span className="shrink-0 text-[11px] font-black text-[var(--ui-ink-muted)] uppercase">
                    Nhân vật:
                  </span>
                  {availableChars.map((ch) => {
                    const active = (mySeat?.characterId ?? selectedCharId) === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setSelectedCharId(ch.id);
                          onSelectCharacter(ch.id);
                        }}
                        className={`sg-tap flex shrink-0 cursor-pointer items-center gap-1.5 border-[1.5px] px-2 py-1 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                            : 'border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] text-[var(--ui-ink-muted)] hover:border-[var(--ui-ink)] hover:text-[var(--ui-ink)]'
                        }`}
                      >
                        <CharacterPortrait characterId={ch.id} className="h-6 w-6 shrink-0" />
                        <span className="text-[11px] font-black whitespace-nowrap">{ch.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] font-bold text-[var(--ui-ink-muted)]">
                  Khán đài trực tuyến · Bạn có thể gửi lời cổ vũ trong lúc chờ trận đấu
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" data-testid="online-switch-setting"
                  checked={room.allowCharacterSwitch === true}
                  disabled={!isHost || room.status !== 'lobby' || room.allowCharacterSwitch === undefined}
                  onChange={e => onSwitchSetting(e.currentTarget.checked)} />
                Cho phép đổi nhân vật
              </label>
              <div className="flex shrink-0 items-center gap-2">
                {!isHost && mySeat && (
                  <MangaButton
                    variant={mySeat.ready ? 'equipped' : 'primary'}
                    font="anton"
                    size="md"
                    shadow="sm"
                    data-testid="btn-online-ready"
                    onClick={() => onToggleReady(!mySeat.ready)}
                  >
                    {mySeat.ready ? 'ĐÃ SẴN SÀNG ✓' : 'SẴN SÀNG'}
                  </MangaButton>
                )}

                {isHost && humanSeats.length < 2 && (
                  <MangaButton
                    variant="white"
                    size="sm"
                    shadow="xs"
                    data-testid="btn-online-solo-bot"
                    onClick={() => onStartMatch(true)}
                  >
                    Đấu thử vs AI máy chủ
                  </MangaButton>
                )}

                {isHost && (
                  <MangaButton
                    variant="primary"
                    font="anton"
                    size="md"
                    shadow="sm"
                    data-testid="btn-online-start"
                    disabled={!canStartPvp}
                    onClick={() => onStartMatch(false)}
                  >
                    {humanSeats.length < 2
                      ? 'CHỜ THÊM NGƯỜI CHƠI...'
                      : !allGuestsReady
                        ? 'CHỜ MỌI NGƯỜI SẴN SÀNG'
                        : 'BẮT ĐẦU TRẬN ĐẤU →'}
                  </MangaButton>
                )}
              </div>
            </div>
          </MangaCard>
        </div>

        {/* Live Match Countdown Modal */}
        <MangaModal
          isOpen={room.status === 'countdown'}
          title={`TRẬN ĐẤU ${room.mode} SẮP BẮT ĐẦU`}
          kicker="ĐỒNG BỘ MÁY CHỦ 60HZ"
          showHazard
          maxWidthClass="max-w-sm"
          backdropClose={false}
          ariaLabel="Đếm ngược bắt đầu trận đấu trực tuyến"
        >
          <div className="flex flex-col items-center py-4 text-center">
            <div className="font-anton font-mono-num border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] px-8 py-3 text-[72px] leading-none text-[var(--ui-accent)] ui-shadow-md">
              {Math.max(1, Math.ceil(room.countdownSec))}
            </div>
            <p className="mt-3 text-[12px] font-extrabold text-[var(--ui-ink-muted)]">
              Đang đồng bộ vị trí đội hình với máy chủ 60Hz...
            </p>
          </div>
        </MangaModal>
      </MangaScreenShell>
    );
  }

  // === VIEW A: ONLINE MULTIPLAYER HUB ===
  const activeChar = getCharacterById(selectedCharId);

  return (
    <MangaScreenShell
      ariaLabel="Đấu Online trực tuyến"
      header={
        <MangaTopHeader
          title="Đấu Online"
          onBack={onBack}
          right={
            <div className="flex flex-wrap items-center gap-2">
              <MangaTag
                variant={
                  isConnected
                    ? 'equipped'
                    : mpState.connectionState === 'connecting' ||
                        mpState.connectionState === 'reconnecting'
                      ? 'yellow'
                      : 'danger'
                }
                mono
                size="sm"
              >
                {isConnected
                  ? `ĐÃ KẾT NỐI · ${mpState.pingMs} ms · ${formatQualityLabel(mpState.quality)}`
                  : mpState.connectionState === 'connecting'
                    ? 'ĐANG KẾT NỐI...'
                    : mpState.connectionState === 'reconnecting'
                      ? 'ĐANG KẾT NỐI LẠI...'
                      : 'CHƯA KẾT NỐI'}
              </MangaTag>
              {!isConnected && (
                <MangaButton variant="primary" size="xs" shadow="xs" onClick={onReconnect}>
                  Kết nối lại
                </MangaButton>
              )}
            </div>
          }
        />
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
        {mpState.lastError && (
          <div className="shrink-0 border-2 border-[var(--ui-danger)] bg-[#FFF0EC] px-3 py-1.5 text-[12px] font-black text-[var(--ui-danger)]">
            {mpState.lastError.message}
          </div>
        )}

        {/* Main 2-Column Hub Grid */}
        <div className="sg-scroll ui-scroll-pad grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-12 land:grid-cols-12 land:overflow-hidden short:gap-2">
          {/* Left Column (7 cols): Ranked Card + Profile + Mode/Score + Primary CTAs */}
          <MangaCard
            variant="white"
            shadow="md"
            className="sg-scroll flex flex-col justify-between gap-3 p-3.5 md:col-span-7 land:col-span-7 land:h-full land:min-h-0 land:overflow-y-auto short:gap-2 short:p-2"
          >
            <div className="flex flex-col gap-3">
              {/* Ranked Season Card */}
              <div
                data-testid="online-rank-card"
                className="overflow-hidden border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] text-white ui-shadow-sm"
              >
                <MangaHazardStrip height="sm" />
                <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <RankCrest tier={currentRankTier} className="h-11 w-11 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-anton text-[20px] leading-none tracking-wide text-white uppercase">
                          {currentRankTier.name}
                        </span>
                        <MangaTag variant="yellow" mono size="xs">
                          {onlineRank.mmr} RP
                        </MangaTag>
                        {onlineRank.winStreak >= 2 && (
                          <MangaTag variant="danger" mono size="xs">
                            Chuỗi x{onlineRank.winStreak}
                          </MangaTag>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <div className="w-32 sm:w-40">
                          <MangaProgressBar
                            value={rankPct}
                            max={100}
                            tone="accent"
                            trackDark
                            heightClass="h-2"
                          />
                        </div>
                        <span className="font-mono-num text-[11px] font-bold text-[#A9D8F0]">
                          {nextRankTier
                            ? `Tiếp: ${nextRankTier.shortName} (${nextRankTier.minMmr})`
                            : 'Đỉnh Mùa Giải'}
                          {' · '}
                          {onlineRank.wins}T–{onlineRank.losses}B
                        </span>
                      </div>
                    </div>
                  </div>

                  {claimableTiers.length > 0 && (
                    <MangaButton
                      variant="primary"
                      size="xs"
                      shadow="xs"
                      data-testid="btn-claim-rank-milestone"
                      onClick={() => {
                        const res = onClaimRankMilestone(claimableTiers[0].id);
                        setMilestoneNotice(res.message);
                        window.setTimeout(() => setMilestoneNotice(null), 3200);
                      }}
                    >
                      Nhận mốc {claimableTiers[0].shortName}
                    </MangaButton>
                  )}
                </div>
              </div>

              {milestoneNotice && (
                <div className="border-2 border-[var(--ui-equipped)] bg-[#EBF9F2] px-3 py-1.5 text-[11px] font-black text-[var(--ui-equipped)]">
                  {milestoneNotice}
                </div>
              )}

              {/* Player Name & Quick Character Selector */}
              <div className="flex flex-wrap items-center gap-3 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2.5">
                <CharacterPortrait characterId={activeChar.id} className="h-12 w-12 shrink-0" />
                <div className="min-w-[160px] flex-1">
                  <label
                    htmlFor="online-player-name"
                    className="block text-[10px] font-black tracking-wider text-[var(--ui-ink-muted)] uppercase"
                  >
                    Tên hiển thị trong phòng
                  </label>
                  <input
                    id="online-player-name"
                    type="text"
                    maxLength={20}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="mt-1 w-full border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] px-2.5 py-1.5 text-[13px] font-black text-[var(--ui-ink)] outline-none focus:border-[var(--ui-primary)]"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {availableChars.slice(0, 5).map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      title={ch.name}
                      onClick={() => setSelectedCharId(ch.id)}
                      className={`cursor-pointer border-2 p-0.5 transition-all ${
                        selectedCharId === ch.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)] ring-1 ring-[var(--ui-ink)]'
                          : 'border-[var(--ui-ink)]/40 bg-[var(--ui-surface)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <CharacterPortrait characterId={ch.id} className="h-8 w-8" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode & Target Score Square Pickers */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 land:grid-cols-2 short:gap-2">
                <div>
                  <div className="mb-1 text-[11px] font-black tracking-wider text-[var(--ui-ink)] uppercase">
                    Chế độ thi đấu
                  </div>
                  <MangaPillGroup
                    ariaLabel="Chế độ thi đấu"
                    shape="square"
                    activeStyle="dark"
                    size="sm"
                    fullWidth
                    value={selectedMode}
                    onChange={(v) => setSelectedMode(v as MultiplayerMode)}
                    options={MODES.map((m) => ({ id: m.id, label: m.label }))}
                  />
                  <div className="mt-1 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                    {MODES.find((m) => m.id === selectedMode)?.desc}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-black tracking-wider text-[var(--ui-ink)] uppercase">
                    Điểm thắng set
                  </div>
                  <MangaPillGroup
                    ariaLabel="Điểm thắng set"
                    shape="square"
                    activeStyle="dark"
                    size="sm"
                    fullWidth
                    value={String(targetScore)}
                    onChange={(v) => setTargetScore(Number(v))}
                    options={TARGET_SCORES.map((sc) => ({
                      id: String(sc),
                      label: `${sc} điểm`,
                    }))}
                  />
                  <div className="mt-1 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                    Luật bóng chuyền chuẩn · Deuce khi hòa sát nút
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Actions: Quick Match, Create Room, Join by Code */}
            <div className="flex flex-col gap-2.5 border-t-2 border-[var(--ui-ink)] pt-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 land:grid-cols-2">
                <MangaButton
                  variant="primary"
                  font="anton"
                  size="lg"
                  shadow="sm"
                  data-testid="btn-online-quick-match"
                  disabled={!isConnected}
                  onClick={() =>
                    onQuickMatch(selectedMode, targetScore, playerName, selectedCharId)
                  }
                >
                  GHÉP NHANH {selectedMode} →
                </MangaButton>

                <MangaButton
                  variant="cobalt"
                  font="anton"
                  size="lg"
                  shadow="sm"
                  data-testid="btn-online-create-room"
                  disabled={!isConnected}
                  onClick={() =>
                    onCreateRoom(selectedMode, targetScore, playerName, selectedCharId)
                  }
                >
                  TẠO PHÒNG RIÊNG
                </MangaButton>
              </div>

              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = joinCode.trim().toUpperCase();
                  if (isConnected && cleaned.length >= 4) {
                    onJoinRoom(cleaned, playerName, selectedCharId);
                  }
                }}
              >
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Nhập mã phòng (VD: H7K2M)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="font-mono-num sg-tap min-w-0 flex-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-3 py-2 text-[13px] font-black tracking-wider text-[var(--ui-ink)] uppercase outline-none focus:border-[var(--ui-primary)]"
                />
                <MangaButton
                  type="submit"
                  variant="dark"
                  size="md"
                  shadow="xs"
                  disabled={!isConnected || joinCode.trim().length < 4}
                >
                  Vào phòng
                </MangaButton>
              </form>
            </div>
          </MangaCard>

          {/* Right Column (5 cols): Public Rooms & Seasonal Leaderboard */}
          <MangaCard
            variant="white"
            shadow="md"
            className="flex min-h-[280px] flex-col gap-2.5 p-3.5 md:col-span-5 land:col-span-5 land:h-full land:min-h-0 land:overflow-hidden short:gap-2 short:p-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] pb-2">
              <MangaTabBar
                size="sm"
                ariaLabel="Phòng và Bảng xếp hạng"
                activeId={hubRightTab}
                onChange={(id) => {
                  const next = id as 'rooms' | 'leaderboard';
                  setHubRightTab(next);
                  if (next === 'leaderboard') onRefreshLeaderboard();
                }}
                items={[
                  { id: 'rooms', label: `Phòng (${mpState.publicRooms.length})` },
                  {
                    id: 'leaderboard',
                    label: 'Bảng xếp hạng',
                    testId: 'tab-online-leaderboard',
                  },
                ]}
              />

              <MangaButton
                variant="white"
                size="xs"
                shadow="xs"
                disabled={!isConnected}
                onClick={() => {
                  onRefreshRooms();
                  onRefreshLeaderboard();
                }}
              >
                Làm mới
              </MangaButton>
            </div>

            {hubRightTab === 'rooms' ? (
              <div className="sg-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                {mpState.publicRooms.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center border-2 border-dashed border-[var(--ui-ink)]/30 bg-[var(--ui-surface-soft)] px-4 py-6 text-center">
                    <div className="font-anton text-[18px] tracking-wide text-[var(--ui-ink)] uppercase">
                      Chưa có phòng nào đang mở
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                      Bấm Ghép nhanh hoặc Tạo phòng riêng rồi gửi mã cho bạn bè (hoặc mở thêm tab
                      trình duyệt để đấu thử ngay!).
                    </p>
                  </div>
                ) : (
                  mpState.publicRooms.map((r) => {
                    const canJoin =
                      isConnected && r.status === 'lobby' && r.humanCount < r.maxHumans;
                    const canSpectate =
                      isConnected &&
                      (r.status === 'playing' || r.status === 'countdown' || !canJoin);
                    return (
                      <div
                        key={r.roomCode}
                        className="flex items-center justify-between gap-2 border-[1.5px] border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-num text-[14px] font-black text-[var(--ui-ink)]">
                              {r.roomCode}
                            </span>
                            <MangaTag variant="primary" size="xs">
                              {r.mode}
                            </MangaTag>
                            <span className="font-mono-num text-[11px] font-black text-[var(--ui-ink-muted)]">
                              {r.humanCount}/{r.maxHumans}
                            </span>
                            {r.spectatorCount > 0 && (
                              <MangaTag variant="cyan" mono size="xs">
                                {r.spectatorCount} xem
                              </MangaTag>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-bold text-[var(--ui-ink-muted)]">
                            Chủ phòng: {r.hostName} · Chạm {r.targetScore} điểm
                          </div>
                        </div>

                        {canJoin ? (
                          <MangaButton
                            variant="primary"
                            size="xs"
                            shadow="xs"
                            onClick={() => onJoinRoom(r.roomCode, playerName, selectedCharId)}
                          >
                            Tham gia
                          </MangaButton>
                        ) : canSpectate ? (
                          <MangaButton
                            variant="cobalt"
                            size="xs"
                            shadow="xs"
                            data-testid={`btn-spectate-${r.roomCode}`}
                            onClick={() => onSpectateRoom(r.roomCode, playerName)}
                          >
                            Xem trực tiếp
                          </MangaButton>
                        ) : (
                          <MangaTag variant="soft" size="xs">
                            Đang đấu
                          </MangaTag>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="sg-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                <div className="flex items-center justify-between px-1 text-[11px] font-black text-[var(--ui-ink-muted)] uppercase">
                  <span>{mpState.seasonName}</span>
                  <span className="font-mono-num text-[var(--ui-primary)]">
                    Top {mpState.leaderboard.length}
                  </span>
                </div>
                {mpState.leaderboard.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center border-2 border-dashed border-[var(--ui-ink)]/30 bg-[var(--ui-surface-soft)] px-4 py-6 text-center">
                    <div className="font-anton text-[18px] tracking-wide text-[var(--ui-ink)] uppercase">
                      Bảng xếp hạng đang mở mùa
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-[var(--ui-ink-muted)]">
                      Hoàn thành một trận Đấu Online để ghi danh lên bảng xếp hạng trực tuyến máy chủ!
                    </p>
                  </div>
                ) : (
                  mpState.leaderboard.map((entry, idx) => {
                    const tier = getRankTierForMmr(entry.mmr);
                    return (
                      <div
                        key={entry.playerKey}
                        className={`flex items-center justify-between gap-2 border-[1.5px] border-[var(--ui-ink)] px-2.5 py-2 ${
                          idx === 0 ? 'bg-[var(--ui-claimable-bg)]' : 'bg-[var(--ui-surface-soft)]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`font-mono-num flex h-6 w-7 shrink-0 items-center justify-center border border-[var(--ui-ink)] text-[11px] font-black ${
                              idx === 0
                                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                                : idx === 1
                                  ? 'bg-[var(--ui-surface)] text-[var(--ui-ink)]'
                                  : idx === 2
                                    ? 'bg-[#D97706] text-white'
                                    : 'bg-[var(--ui-ink)] text-white'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <CharacterPortrait
                            characterId={entry.characterId}
                            className="h-8 w-8 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-black text-[var(--ui-ink)]">
                              {entry.playerName}
                            </div>
                            <div className="font-mono-num text-[10px] font-bold text-[var(--ui-ink-muted)]">
                              {tier.shortName} · {entry.wins}T–{entry.losses}B
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <RankCrest tier={tier} className="h-6 w-6 shrink-0" />
                          <span className="font-mono-num text-[13px] font-black text-[var(--ui-primary)]">
                            {entry.mmr}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </MangaCard>
        </div>
      </div>
    </MangaScreenShell>
  );
}
