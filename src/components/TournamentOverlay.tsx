import { useEffect, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { resolveClubBackgroundSrc } from '../game/characterAssets';
import {
  PLAYER_TEAM_ID,
  getPlayerCurrentTournamentMatch,
  getRivalClubById,
  getTournamentScoutDialogue,
  getTournamentTeamDisplay,
  type TournamentMatchSlot,
  type TournamentState,
} from '../game/modes';
import type { SaveData, TournamentHistoryRecord } from '../game/progression';
import {
  TOURNAMENT_FORMATS,
  evaluateGameEvents,
  getRivalEncounterNote,
  getTournamentFormatById,
  type GameEventId,
  type TournamentFormatId,
} from '../game/progressionEvents';
import { LobbyCharacterFigure } from './LobbyCharacterFigure';
import {
  MangaButton,
  MangaCard,
  MangaHazardStrip,
  MangaPillGroup,
  MangaProgressBar,
  MangaScreenShell,
  MangaTabBar,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

interface TournamentOverlayProps {
  save: SaveData;
  tournament: TournamentState | null;
  history: TournamentHistoryRecord[];
  coins?: number;
  gems?: number;
  initialTab?: 'tournament' | 'events';
  onStartNewTournament: (formatId: TournamentFormatId) => void;
  onPlayNextMatch: () => void;
  onClaimEventReward: (eventId: GameEventId) => { claimed: boolean; reason?: string };
  onLaunchEventAction: (eventId: GameEventId) => void;
  onViewEventStory?: (eventId: GameEventId) => void;
  onBack: () => void;
}

type EventFilterType = 'all' | 'match' | 'recruit' | 'tournament' | 'training';

const EVENT_FILTERS: readonly { id: EventFilterType; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'match', label: 'Đối đấu' },
  { id: 'recruit', label: 'Chiêu mộ' },
  { id: 'tournament', label: 'Giải đấu' },
  { id: 'training', label: 'Thử thách' },
];

function BracketMatchCard({
  slot,
  playerTeamName,
  isCurrentPlayerMatch,
}: {
  slot: TournamentMatchSlot;
  playerTeamName: string;
  isCurrentPlayerMatch: boolean;
}) {
  const teamA = getTournamentTeamDisplay(slot.teamAId, playerTeamName);
  const teamB = getTournamentTeamDisplay(slot.teamBId, playerTeamName);
  const finished = slot.winnerId !== null;

  const renderRow = (
    teamId: string | null,
    display: ReturnType<typeof getTournamentTeamDisplay>,
    score: number
  ) => {
    const isWin = finished && slot.winnerId === teamId;
    const isPlayer = teamId === PLAYER_TEAM_ID;
    return (
      <div
        className={`flex items-center justify-between gap-1.5 px-2 py-1 text-xs ${
          isWin
            ? 'bg-[var(--ui-claimable)] font-black text-[var(--ui-ink)]'
            : isPlayer
              ? 'bg-[var(--ui-soft)] font-extrabold text-[var(--ui-primary)]'
              : 'font-semibold text-[var(--ui-muted)]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 shrink-0 border border-[var(--ui-ink)]"
            style={{ backgroundColor: display.bannerColor }}
          />
          <span className="truncate">{display.shortName}</span>
        </div>
        <span className="font-mono-num shrink-0 font-black">{finished ? score : '–'}</span>
      </div>
    );
  };

  return (
    <div
      className={`bg-white transition-all ${
        isCurrentPlayerMatch
          ? 'border-[2.5px] border-[var(--ui-accent)] ring-2 ring-[var(--ui-ink)] ui-shadow-sm'
          : 'ui-ink-border ui-shadow-xs'
      }`}
    >
      {renderRow(slot.teamAId, teamA, slot.scoreA)}
      <div className="border-t-2 border-[var(--ui-ink)]/15" />
      {renderRow(slot.teamBId, teamB, slot.scoreB)}
    </div>
  );
}

const ROUND_LABELS: Record<TournamentState['currentRound'], string> = {
  quarter: 'Tứ kết',
  semi: 'Bán kết',
  final: 'Chung kết',
  complete: 'Giải đấu kết thúc',
};

export function TournamentOverlay({
  save,
  tournament,
  history,
  coins = 0,
  gems = 0,
  initialTab = 'tournament',
  onStartNewTournament,
  onPlayNextMatch,
  onClaimEventReward,
  onLaunchEventAction,
  onViewEventStory,
  onBack,
}: TournamentOverlayProps) {
  const [activeTab, setActiveTab] = useState<'tournament' | 'events'>(initialTab);
  const [eventFilter, setEventFilter] = useState<EventFilterType>('all');
  const [selectedFormatId, setSelectedFormatId] = useState<TournamentFormatId>(
    tournament?.formatId ?? 'cup_summer_8'
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const selectedFormat = getTournamentFormatById(selectedFormatId);
  const activeFormat = tournament ? getTournamentFormatById(tournament.formatId) : selectedFormat;
  const nextMatch = tournament ? getPlayerCurrentTournamentMatch(tournament) : null;
  const championDisplay =
    tournament && tournament.championId
      ? getTournamentTeamDisplay(tournament.championId, tournament.playerTeamName)
      : null;

  const events = useMemo(() => evaluateGameEvents(save), [save]);
  const claimableEventsCount = events.filter((e) => e.canClaim).length;

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return events;
    return events.filter((ev) => {
      if (eventFilter === 'match') return ev.def.type === 'rivalry';
      if (eventFilter === 'recruit') return ev.def.type === 'recruitment';
      if (eventFilter === 'tournament') return ev.def.type === 'tournament';
      return ev.def.type === 'training';
    });
  }, [events, eventFilter]);

  const featuredEvent = events[0] ?? null;

  const rivalClub = useMemo(() => {
    if (!nextMatch) return null;
    const rivalId = nextMatch.teamAId === PLAYER_TEAM_ID ? nextMatch.teamBId : nextMatch.teamAId;
    return rivalId ? getRivalClubById(rivalId) : null;
  }, [nextMatch]);

  const rivalScoutLine = useMemo(() => {
    if (!rivalClub) return undefined;
    return getTournamentScoutDialogue(activeFormat.id, rivalClub.id);
  }, [activeFormat.id, rivalClub]);

  const championshipsWon = history.filter((h) => h.playerWon).length;
  const isFourTeamBracket = tournament ? tournament.matches.length === 3 : false;
  const quarterMatches = tournament
    ? tournament.matches.filter((m) => m.round === 'quarter')
    : [];
  const semiMatches = tournament
    ? tournament.matches.filter((m) => m.round === 'semi')
    : [];
  const finalMatch = tournament
    ? tournament.matches.find((m) => m.round === 'final') ?? null
    : null;

  const handleClaimEvent = (eventId: GameEventId, title: string) => {
    const res = onClaimEventReward(eventId);
    if (res.claimed) {
      setNotice(`Đã nhận thưởng sự kiện “${title}”!`);
    } else if (res.reason) {
      setNotice(res.reason);
    }
  };

  const featuredBackdrop = resolveClubBackgroundSrc('Học Viện Kurogane');

  return (
    <MangaScreenShell zIndexClass="z-30" ariaLabel="Chế độ Giải đấu và Sự kiện">
      {/* Top Header */}
      <MangaTopHeader
        title={activeTab === 'tournament' ? 'Giải đấu' : 'Sự kiện'}
        onBack={onBack}
        right={
          <div className="flex items-center gap-2 short:gap-1">
            <ResourceBar
              gems={gems}
              recruitTickets={save.recruitTickets}
              specialTickets={save.specialTickets ?? 0}
              coins={coins}
            />
            {activeTab === 'tournament' && (
              <MangaButton
                variant="primary"
                size="sm"
                className="short:h-7 short:min-h-[28px] short:px-2 short:text-[10.5px]"
                onClick={() => onStartNewTournament(selectedFormatId)}
              >
                {tournament ? 'Giải mới' : 'Đăng ký'}
              </MangaButton>
            )}
          </div>
        }
      />

      {/* Sub-Bar: Main Tabs + Event Category Filter / Hot Timer */}
      <div
        className="ui-subbar-scroll flex shrink-0 flex-wrap items-center justify-between gap-2 px-2.5 pt-2 short:gap-1.5 short:pt-1 sm:px-4"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2 short:flex-nowrap short:gap-1.5">
          <MangaTabBar
            size="sm"
            activeId={activeTab}
            onChange={(next) => {
              setActiveTab(next);
              setNotice(null);
            }}
            items={[
              { id: 'tournament', label: 'Giải đấu' },
              {
                id: 'events',
                label: 'Sự kiện',
                badge: claimableEventsCount || undefined,
                badgeTone: 'danger',
                testId: 'tab-events-btn',
              },
            ]}
          />

          {activeTab === 'events' && (
            <MangaPillGroup
              shape="square"
              size="xs"
              value={eventFilter}
              onChange={setEventFilter}
              ariaLabel="Lọc loại sự kiện"
              options={EVENT_FILTERS}
            />
          )}
        </div>

        {activeTab === 'events' && (
          <div className="ui-ink-border ui-shadow-xs flex shrink-0 items-center gap-2 bg-[var(--ui-ink)] px-2.5 py-1.5 text-xs font-extrabold text-white short:px-2 short:py-0.5 short:text-[10px]">
            <MangaTag variant="danger">HOT</MangaTag>
            <span className="font-mono-num whitespace-nowrap">Còn lại: 06 ngày 14 giờ</span>
          </div>
        )}
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="mx-2.5 mt-1.5 shrink-0 sm:mx-4">
          <div className="ui-ink-border ui-shadow-xs flex items-center justify-between gap-2 bg-[var(--ui-claimable)] px-3 py-1.5 text-xs font-extrabold text-[var(--ui-ink)]">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="cursor-pointer px-1 text-[11px] font-black"
              aria-label="Đóng"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {activeTab === 'tournament' ? (
        /* ================================================================ */
        /* TOURNAMENT TAB                                                   */
        /* ================================================================ */
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-1.5 short:py-1.5 land:grid-cols-[minmax(0,1fr)_minmax(170px,25%)] sm:px-4 lg:grid-cols-12"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left: Format Picker (1 compact row) + Scrollable Bracket */}
          <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden short:gap-1.5 lg:col-span-9">
            {/* Format Picker Strip: always 3 compact cards in 1 horizontal row */}
            <div className="grid shrink-0 grid-cols-3 gap-2 short:gap-1">
              {TOURNAMENT_FORMATS.map((fmt) => {
                const isSelected = selectedFormatId === fmt.id;
                const isRunning =
                  tournament &&
                  tournament.currentRound !== 'complete' &&
                  (tournament.formatId ?? 'cup_summer_8') === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setSelectedFormatId(fmt.id)}
                    className={`ui-pressable flex cursor-pointer flex-col p-2.5 text-left transition-all short:p-1.5 ${
                      isSelected
                        ? 'border-[2.5px] border-[var(--ui-accent)] bg-white ring-2 ring-[var(--ui-ink)] ui-shadow-sm'
                        : 'ui-ink-border bg-white ui-shadow-xs hover:bg-[var(--ui-claimable)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-anton truncate text-sm tracking-wide text-[var(--ui-ink)] uppercase short:text-xs">
                        {fmt.name}
                      </span>
                      {isRunning && <MangaTag variant="danger">Đang đấu</MangaTag>}
                    </div>
                    <div className="font-mono-num mt-0.5 truncate text-[11px] font-bold text-[var(--ui-primary)] short:text-[9.5px]">
                      {fmt.shortTag} · +{fmt.championBonus.gems} Ngọc · +{fmt.championBonus.tickets} Vé
                    </div>
                  </button>
                );
              })}
            </div>

            {!tournament ? (
              <MangaCard
                variant="white"
                shadow="md"
                tapeColor="yellow"
                className="sg-scroll flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-6 text-center short:p-2.5"
              >
                <MangaTag variant="dark" size="sm">
                  {selectedFormat.name} · {selectedFormat.shortTag}
                </MangaTag>
                <div className="font-anton mt-2 text-2xl tracking-wide text-[var(--ui-ink)] uppercase short:mt-1 short:text-lg">
                  {selectedFormat.subtitle}
                </div>
                <p className="mt-1.5 line-clamp-2 max-w-md text-xs font-medium text-[var(--ui-muted)] short:mt-0.5 short:text-[11px]">
                  {selectedFormat.description}
                </p>
                <div className="ui-ink-border font-mono-num mt-3 flex flex-wrap justify-center gap-3 bg-[var(--ui-soft)] px-4 py-2 text-xs font-black short:mt-1.5 short:px-3 short:py-1 short:text-[11px]">
                  <span className="text-[var(--ui-primary)]">+{selectedFormat.championBonus.gems} Ngọc</span>
                  <span className="text-[var(--ui-danger)]">+{selectedFormat.championBonus.tickets} Vé</span>
                  <span className="text-[var(--ui-ink)]">+{selectedFormat.championBonus.coins} Xu</span>
                </div>
                <MangaButton
                  variant="primary"
                  size="lg"
                  font="anton"
                  className="mt-4 short:mt-2 short:min-h-[34px] short:py-1.5 short:text-xs"
                  data-tournament-start="true"
                  onClick={() => onStartNewTournament(selectedFormatId)}
                >
                  BẮT ĐẦU {selectedFormat.name}
                </MangaButton>
              </MangaCard>
            ) : (
              <MangaCard
                variant="white"
                shadow="md"
                className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3.5 short:gap-1.5 short:p-2"
              >
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] pb-2.5 short:pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <MangaTag variant="dark" size="sm">
                      {activeFormat.name} · {ROUND_LABELS[tournament.currentRound]}
                    </MangaTag>
                    {championDisplay && (
                      <span className="font-anton text-base tracking-wide text-[var(--ui-primary)] uppercase short:text-xs">
                        ★ Vô địch: {championDisplay.name}
                      </span>
                    )}
                  </div>
                  {nextMatch ? (
                    <MangaButton
                      variant="primary"
                      size="md"
                      font="anton"
                      className="short:min-h-[30px] short:px-2.5 short:py-1 short:text-xs"
                      data-tournament-play="true"
                      onClick={onPlayNextMatch}
                    >
                      ĐẤU TRẬN TIẾP THEO ({ROUND_LABELS[tournament.currentRound]}) ▸
                    </MangaButton>
                  ) : (
                    <MangaButton
                      variant="primary"
                      size="md"
                      font="anton"
                      className="short:min-h-[30px] short:px-2.5 short:py-1 short:text-xs"
                      onClick={() => onStartNewTournament(selectedFormatId)}
                    >
                      ĐẤU {selectedFormat.name} MỚI
                    </MangaButton>
                  )}
                </div>

                {/* Rival Scouting Strip */}
                {rivalClub && nextMatch && (
                  <div className="ui-ink-border shrink-0 bg-[var(--ui-soft)] px-3 py-2 short:px-2 short:py-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 border border-[var(--ui-ink)]"
                        style={{ backgroundColor: rivalClub.bannerColor }}
                      />
                      <span className="font-anton text-sm tracking-wide text-[var(--ui-ink)] uppercase short:text-xs">
                        Đối thủ kế tiếp: {rivalClub.name}
                      </span>
                      <MangaTag variant="dark" mono>
                        {rivalClub.playStyleLabel} · OVR {rivalClub.rating}
                      </MangaTag>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[var(--ui-muted)] ui-compact-hide">
                      {getRivalEncounterNote(rivalClub.id, nextMatch.round)}
                    </p>
                    {rivalScoutLine && (
                      <p className="mt-0.5 text-xs font-bold italic text-[var(--ui-ink)] ui-compact-hide">
                        {rivalScoutLine.speakerName}: “{rivalScoutLine.text}”
                      </p>
                    )}
                  </div>
                )}

                {/* Visual Bracket (internally scrollable horizontally & vertically) */}
                <div className="sg-scroll sg-scroll-x min-h-0 flex-1 overflow-auto pr-1 pb-1">
                  <div
                    className={`grid min-h-full items-center gap-2.5 short:gap-1.5 ${
                      isFourTeamBracket ? 'min-w-[300px] grid-cols-2' : 'min-w-[430px] grid-cols-3'
                    }`}
                  >
                  {!isFourTeamBracket && (
                    <div className="flex flex-col gap-2">
                      <div className="text-center text-[11px] font-black tracking-wider text-[var(--ui-muted)] uppercase">
                        Tứ kết ({quarterMatches.length} trận)
                      </div>
                      {quarterMatches.map((slot) => (
                        <BracketMatchCard
                          key={slot.id}
                          slot={slot}
                          playerTeamName={tournament.playerTeamName}
                          isCurrentPlayerMatch={nextMatch?.id === slot.id}
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col justify-around gap-3">
                    <div className="text-center text-[11px] font-black tracking-wider text-[var(--ui-muted)] uppercase">
                      Bán kết ({semiMatches.length} trận)
                    </div>
                    {semiMatches.map((slot) => (
                      <BracketMatchCard
                        key={slot.id}
                        slot={slot}
                        playerTeamName={tournament.playerTeamName}
                        isCurrentPlayerMatch={nextMatch?.id === slot.id}
                      />
                    ))}
                  </div>

                  {finalMatch && (
                    <div className="flex flex-col justify-center gap-2">
                      <div className="text-center font-anton text-sm tracking-wider text-[var(--ui-danger)] uppercase">
                        CHUNG KẾT
                      </div>
                      <BracketMatchCard
                        slot={finalMatch}
                        playerTeamName={tournament.playerTeamName}
                        isCurrentPlayerMatch={nextMatch?.id === finalMatch.id}
                      />
                      {tournament.currentRound === 'complete' && (
                        <div className="ui-ink-border bg-[var(--ui-ink)] p-2.5 text-center text-white">
                          <div className="text-[10px] font-bold text-[var(--ui-cyan)] uppercase">
                            Kết quả chung cuộc
                          </div>
                          <div className="font-anton mt-0.5 text-base tracking-wide text-[var(--ui-accent)] uppercase">
                            {tournament.championId === PLAYER_TEAM_ID
                              ? 'VÔ ĐỊCH TOÀN GIẢI!'
                              : `QUÁN QUÂN: ${championDisplay?.shortName ?? ''}`}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </div>
              </MangaCard>
            )}
          </div>

          {/* Right: Tournament Records (always side-by-side in landscape) */}
          <MangaCard variant="white" shadow="sm" className="flex h-full min-h-0 flex-col overflow-hidden p-3 short:p-2 lg:col-span-3">
            <div className="flex shrink-0 items-center gap-1.5 border-b-2 border-[var(--ui-ink)] pb-2 short:pb-1">
              <Trophy className="h-4 w-4 text-[var(--ui-primary)] short:h-3.5 short:w-3.5" aria-hidden="true" />
              <span className="font-anton text-base tracking-wide text-[var(--ui-ink)] uppercase short:text-xs">
                Thành tích Cúp
              </span>
            </div>

            <div className="mt-2.5 grid shrink-0 grid-cols-2 gap-2 text-center short:mt-1.5 short:gap-1">
              <div className="ui-ink-border bg-[var(--ui-claimable)] p-2">
                <div className="text-[10px] font-bold text-[var(--ui-muted)]">Vô địch</div>
                <div className="font-mono-num text-lg font-black text-[var(--ui-ink)]">
                  {championshipsWon}
                </div>
              </div>
              <div className="ui-ink-border bg-[var(--ui-soft)] p-2">
                <div className="text-[10px] font-bold text-[var(--ui-muted)]">Tổng mùa</div>
                <div className="font-mono-num text-lg font-black text-[var(--ui-primary)]">
                  {history.length}
                </div>
              </div>
            </div>

            <div className="sg-scroll mt-2.5 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
              {history.length === 0 ? (
                <p className="border-2 border-dashed border-[var(--ui-ink)]/25 bg-[var(--ui-soft)] p-3 text-xs font-semibold text-[var(--ui-muted)]">
                  Chưa có kết quả giải đấu nào được lưu. Hoàn thành giải đầu tiên để ghi danh bảng vàng.
                </p>
              ) : (
                history.map((rec) => (
                  <div
                    key={rec.id}
                    className="ui-ink-border bg-[var(--ui-soft)] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-1 font-extrabold">
                      <span className={rec.playerWon ? 'text-[var(--ui-equipped)]' : 'text-[var(--ui-ink)]'}>
                        {rec.playerWon ? '★ Vô địch' : `Dừng ở ${rec.roundReached}`}
                      </span>
                      <span className="font-mono-num text-[10px] text-[var(--ui-muted)]">
                        {rec.dateIso.slice(0, 10)}
                      </span>
                    </div>
                    {rec.formatName && (
                      <div className="mt-0.5 text-[11px] font-extrabold text-[var(--ui-primary)]">
                        {rec.formatName}
                      </div>
                    )}
                    <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--ui-muted)]">
                      Quán quân: {rec.championName}
                    </div>
                  </div>
                ))
              )}
            </div>
          </MangaCard>
        </div>
      ) : (
        /* ================================================================ */
        /* EVENTS TAB (matching 10-events.png)                              */
        /* ================================================================ */
        <div
          className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 py-2 short:gap-2 short:py-1.5 land:grid-cols-[minmax(195px,34%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(280px,34%)_minmax(0,1fr)]"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
          }}
        >
          {/* Left Featured Event Poster Card */}
          {featuredEvent && (
            <MangaCard
              variant="dark"
              border="thick"
              shadow="md"
              className="relative flex h-full min-h-[260px] flex-col justify-between overflow-hidden land:min-h-0"
            >
              {/* Real Club Backdrop + Rival Character Cutout */}
              {featuredBackdrop && (
                <img
                  src={featuredBackdrop}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[var(--ui-primary)]/85 via-[var(--ui-primary)]/35 to-[var(--ui-ink)]/95" />

              {/* Top Hazard Strip + Title */}
              <div className="relative z-20 p-3 short:p-2">
                <MangaHazardStrip heightClass="h-2 short:h-1" />
                <div className="mt-2.5 short:mt-1">
                  <MangaTag variant="danger" size="sm">
                    SỰ KIỆN NỔI BẬT
                  </MangaTag>
                  <h2 className="font-anton mt-1.5 text-2xl leading-tight tracking-wide text-white uppercase drop-shadow-[2px_2px_0_var(--ui-ink)] short:mt-1 short:text-base">
                    {featuredEvent.def.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-extrabold text-[var(--ui-accent)] short:text-[10px]">
                    {featuredEvent.def.subtitle}
                  </p>
                </div>
              </div>

              {/* Center Character Cutout Artwork */}
              <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 items-end justify-center overflow-hidden px-4 short:px-2">
                <LobbyCharacterFigure
                  characterId="akira"
                  className="h-[220px] w-full max-w-[260px] drop-shadow-[0_8px_18px_rgba(20,16,26,0.65)] short:h-full short:max-h-[120px]"
                />
              </div>

              {/* Bottom White Reward Footer */}
              <div className="relative z-20 m-2.5 flex items-center justify-between gap-2 border-2 border-[var(--ui-ink)] bg-white px-3 py-2 text-[var(--ui-ink)] shadow-[3px_3px_0_var(--ui-ink)] short:m-1.5 short:px-2 short:py-1">
                <span className="font-mono-num truncate text-xs font-black short:text-[9.5px]">
                  +{featuredEvent.def.rewardGems} Ngọc · +{featuredEvent.def.rewardTickets} Vé · +
                  {featuredEvent.def.rewardCoins} Xu
                </span>
                {featuredEvent.canClaim ? (
                  <MangaButton
                    variant="primary"
                    size="sm"
                    font="anton"
                    className="short:min-h-[28px] short:px-2 short:text-[10px]"
                    onClick={() => handleClaimEvent(featuredEvent.def.id, featuredEvent.def.title)}
                  >
                    NHẬN QUÀ
                  </MangaButton>
                ) : (
                  <MangaButton
                    variant="primary"
                    size="sm"
                    font="anton"
                    className="short:min-h-[28px] short:px-2 short:text-[10px]"
                    onClick={() => onLaunchEventAction(featuredEvent.def.id)}
                  >
                    THAM GIA
                  </MangaButton>
                )}
              </div>
            </MangaCard>
          )}

          {/* Right Pane: 2x2 Event Cards + Coming Soon Dashed Box */}
          <div className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col gap-3 overflow-y-auto short:gap-1.5">
            <div className="grid grid-cols-1 gap-3 short:gap-1.5 land:grid-cols-2 md:grid-cols-2">
              {filteredEvents.map((ev) => {
                const tagVariant =
                  ev.def.type === 'rivalry'
                    ? 'danger'
                    : ev.def.type === 'recruitment'
                      ? 'rarity'
                      : ev.def.type === 'tournament'
                        ? 'yellow'
                        : 'cyan';
                const barTone =
                  ev.def.type === 'recruitment'
                    ? 'rarity-s'
                    : ev.def.type === 'tournament'
                      ? 'accent'
                      : ev.def.type === 'training'
                        ? 'cyan'
                        : 'primary';

                return (
                  <MangaCard
                    key={ev.def.id}
                    variant={ev.canClaim ? 'claimable' : 'white'}
                    shadow="sm"
                    className="flex flex-col justify-between gap-3 p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <MangaTag
                          variant={tagVariant}
                          rarity={ev.def.type === 'recruitment' ? 'S' : undefined}
                        >
                          {ev.def.badgeText}
                        </MangaTag>
                        <span className="font-mono-num text-xs font-black text-[var(--ui-primary)]">
                          {ev.progress}/{ev.def.target} {ev.def.unitLabel}
                        </span>
                      </div>

                      <h3 className="font-anton mt-2 text-lg leading-tight tracking-wide text-[var(--ui-ink)] uppercase">
                        {ev.def.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--ui-muted)]">
                        {ev.def.description}
                      </p>

                      <div className="mt-2.5">
                        <MangaProgressBar
                          value={ev.progress}
                          max={ev.def.target}
                          tone={barTone}
                          heightClass="h-2.5"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)]/10 pt-2.5">
                      <span className="font-mono-num text-[11px] font-black text-[var(--ui-ink)]">
                        +{ev.def.rewardGems} Ngọc · +{ev.def.rewardTickets} Vé · +{ev.def.rewardCoins} Xu
                      </span>

                      <div className="flex items-center gap-1.5">
                        {onViewEventStory && (
                          <MangaButton
                            variant="soft"
                            size="xs"
                            data-event-story={ev.def.id}
                            onClick={() => onViewEventStory(ev.def.id)}
                          >
                            Hội thoại
                          </MangaButton>
                        )}
                        {!ev.completed && (
                          <MangaButton
                            variant={ev.def.type === 'tournament' ? 'cobalt' : 'primary'}
                            size="xs"
                            data-event-launch={ev.def.id}
                            onClick={() => {
                              if (ev.def.type === 'tournament') {
                                setActiveTab('tournament');
                              } else {
                                onLaunchEventAction(ev.def.id);
                              }
                            }}
                          >
                            {ev.def.ctaLabel}
                          </MangaButton>
                        )}
                        {ev.canClaim && (
                          <MangaButton
                            variant="primary"
                            size="xs"
                            font="anton"
                            onClick={() => handleClaimEvent(ev.def.id, ev.def.title)}
                          >
                            NHẬN THƯỞNG
                          </MangaButton>
                        )}
                        {ev.claimed && (
                          <MangaTag variant="dark" size="sm">
                            Đã nhận
                          </MangaTag>
                        )}
                      </div>
                    </div>
                  </MangaCard>
                );
              })}
            </div>

            {/* Bottom Dashed Placeholder Box (matching 10-events.png) */}
            <div className="flex items-center justify-center gap-2 border-2 border-dashed border-[var(--ui-ink)]/40 bg-[var(--ui-soft)]/80 px-4 py-4 text-center">
              <MangaTag variant="dark">Sắp có</MangaTag>
              <span className="text-xs font-bold text-[var(--ui-muted)]">
                Các chế độ sự kiện mới sẽ tiếp tục được mở khóa tại đây
              </span>
            </div>
          </div>
        </div>
      )}
    </MangaScreenShell>
  );
}
