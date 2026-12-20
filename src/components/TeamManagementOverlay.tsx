import { useMemo, useState } from 'react';
import {
  ALL_PLAYABLE_CHARACTERS,
  RARITY_META,
  getCharacterById,
} from '../game/characters';
import { RARITY_TINT_CLASS } from '../game/characterAssets';
import { CONFIG } from '../game/config';
import { RARITY_ORDER } from '../game/gacha';
import {
  applyUpgradesToCharacter,
  buildPlayerTeamRoster,
  getAwakeningLevel,
  type SaveData,
} from '../game/progression';
import {
  BOND_TRAINING_COST_COINS,
  MAX_RELATIONSHIP_LEVEL,
  computeAutoOptimizedLineup,
  evaluateTeamSynergies,
  formatStatBonusCompact,
  getRelationshipNextLevelExp,
  getRelationshipProgress,
} from '../game/synergy';
import type { CharacterRarity, PlayerRole, SynergyCategory } from '../game/types';
import { CharacterPortrait } from './CharacterPortrait';
import { LobbyCharacterFigure } from './LobbyCharacterFigure';
import {
  MangaButton,
  MangaCard,
  MangaPillGroup,
  MangaProgressBar,
  MangaScreenShell,
  MangaTabBar,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

interface TeamManagementOverlayProps {
  save: SaveData;
  onUpdateLineup: (nextLineup: [string, string, string], nextControlledId: string) => void;
  onSelectPreset: (presetId: string) => void;
  onRenamePreset: (presetId: string, newName: string) => void;
  onTrainPairBond: (
    idA: string,
    idB: string
  ) => { trained: boolean; leveledUp: boolean; newLevel: number; reason?: string };
  onSwitchCharacterSpecPreset?: (charId: string, presetIndex: 0 | 1 | 2) => void;
  onOpenCharacters: () => void;
  onOpenRecruit: () => void;
  onBack: () => void;
}

const SLOT_META: Array<{ label: string; shortRole: PlayerRole; hint: string }> = [
  { label: 'Vị trí 1 · Chủ công', shortRole: 'WS', hint: 'Mũi tấn công chính' },
  { label: 'Vị trí 2 · Chuyền hai', shortRole: 'S', hint: 'Điều phối nhịp chuyền' },
  { label: 'Vị trí 3 · Phụ công', shortRole: 'MB', hint: 'Chắn bóng & đánh nhanh' },
];

const SYNERGY_CATEGORY_LABELS: Record<SynergyCategory, string> = {
  duo: 'Cặp đôi ăn ý',
  school: 'Cùng trường',
  role_balance: 'Đội hình chuẩn',
  archetype: 'Chiến thuật',
};

export function TeamManagementOverlay({
  save,
  onUpdateLineup,
  onSelectPreset,
  onRenamePreset,
  onTrainPairBond,
  onSwitchCharacterSpecPreset,
  onOpenCharacters,
  onOpenRecruit,
  onBack,
}: TeamManagementOverlayProps) {
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [panelTab, setPanelTab] = useState<'synergy' | 'bonds'>('synergy');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetNameDraft, setPresetNameDraft] = useState<string>('');
  const [bondFeedback, setBondFeedback] = useState<string | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [synergyExpandedMobile, setSynergyExpandedMobile] = useState<boolean>(false);

  const activeRoster = useMemo(() => buildPlayerTeamRoster(save), [save]);
  const synergyEval = useMemo(
    () => evaluateTeamSynergies(save.lineupIds, save.relationships),
    [save.lineupIds, save.relationships]
  );

  const unlockedSet = useMemo(() => new Set(save.unlockedCharacterIds), [save.unlockedCharacterIds]);

  const benchList = useMemo(() => {
    return ALL_PLAYABLE_CHARACTERS.filter((c) => {
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      return true;
    }).sort((a, b) => {
      const ownDiff = Number(unlockedSet.has(b.id)) - Number(unlockedSet.has(a.id));
      if (ownDiff !== 0) return ownDiff;
      const inLineupDiff =
        Number(save.lineupIds.includes(b.id)) - Number(save.lineupIds.includes(a.id));
      if (inLineupDiff !== 0) return inLineupDiff;
      return RARITY_ORDER[b.rarity ?? 'A'] - RARITY_ORDER[a.rarity ?? 'A'];
    });
  }, [roleFilter, unlockedSet, save.lineupIds]);

  // Compute the 3 pairs on court for Relationship Bond panel
  const activePairs = useMemo(() => {
    const [a, b, c] = save.lineupIds;
    return [
      [a, b],
      [a, c],
      [b, c],
    ].map(([idA, idB]) => ({
      charA: getCharacterById(idA),
      charB: getCharacterById(idB),
      progress: getRelationshipProgress(save.relationships, idA, idB),
    }));
  }, [save.lineupIds, save.relationships]);

  const handleAssignToSlot = (slotIdx: number, charId: string) => {
    if (!unlockedSet.has(charId)) return;
    const next: [string, string, string] = [...save.lineupIds] as [string, string, string];
    const existingIdx = next.indexOf(charId);
    if (existingIdx !== -1) {
      const prev = next[slotIdx];
      next[slotIdx] = charId;
      next[existingIdx] = prev;
    } else {
      next[slotIdx] = charId;
    }
    const controlled = next.includes(save.controlledCharacterId)
      ? save.controlledCharacterId
      : next[0];
    onUpdateLineup(next, controlled);
    setBondFeedback(null);
  };

  const handleSelectControlled = (charId: string) => {
    if (!save.lineupIds.includes(charId)) return;
    onUpdateLineup(save.lineupIds, charId);
  };

  const handleAutoOptimize = () => {
    const best = computeAutoOptimizedLineup(save.unlockedCharacterIds, save.relationships);
    const controlled = best.includes(save.controlledCharacterId)
      ? save.controlledCharacterId
      : best[0];
    onUpdateLineup(best, controlled);
    setBondFeedback('Đã tự động sắp xếp đội hình 3 vị trí tối ưu Cộng hưởng!');
  };

  const handleTrainBond = (idA: string, idB: string) => {
    const res = onTrainPairBond(idA, idB);
    if (res.trained) {
      const nameA = getCharacterById(idA).name;
      const nameB = getCharacterById(idB).name;
      setBondFeedback(
        res.leveledUp
          ? `${nameA} × ${nameB} tăng độ ăn ý lên Lv.${res.newLevel}!`
          : `Tập phối hợp thành công (+25 EXP ăn ý cho ${nameA} × ${nameB})`
      );
    } else if (res.reason) {
      setBondFeedback(res.reason);
    }
  };

  // Preview whether assigning candidateId into selectedSlotIdx improves or creates synergies
  const getCandidateSynergyDelta = (candidateId: string): number => {
    if (!unlockedSet.has(candidateId) || save.lineupIds.includes(candidateId)) return 0;
    const testLineup: [string, string, string] = [...save.lineupIds] as [string, string, string];
    testLineup[selectedSlotIdx] = candidateId;
    const testEval = evaluateTeamSynergies(testLineup, save.relationships);
    return testEval.teamPower - synergyEval.teamPower;
  };

  const totalBonusLabel = formatStatBonusCompact(synergyEval.totalStatBonus);

  const openRenameActivePreset = () => {
    const cur = save.teamPresets.find((p) => p.id === save.activePresetId);
    if (cur) {
      setEditingPresetId(cur.id);
      setPresetNameDraft(cur.name);
    }
  };

  return (
    <MangaScreenShell
      ariaLabel="Xây dựng đội hình và Cộng hưởng"
      header={
        <MangaTopHeader
          title="Đội hình"
          badge={
            <MangaTag variant="yellow" mono size="sm">
              Lực {synergyEval.teamPower}
            </MangaTag>
          }
          onBack={onBack}
          right={
            <ResourceBar
              gems={save.gems}
              recruitTickets={save.recruitTickets}
              specialTickets={save.specialTickets ?? 0}
              coins={save.coins}
            />
          }
        />
      }
      subBar={
        <div className="relative z-20 flex items-center justify-between gap-2 short:gap-1.5">
          {/* Preset Tabs inside ink-bordered white strip */}
          <div
            className="sg-scroll-x flex min-w-0 items-center gap-1 overflow-x-auto border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-1 ui-shadow-xs short:gap-0.5 short:p-0.5"
            role="tablist"
            aria-label="Bộ đội hình lưu sẵn"
          >
            {save.teamPresets.map((preset) => {
              const active = preset.id === save.activePresetId;
              const isEditing = editingPresetId === preset.id;
              return (
                <div key={preset.id} className="flex shrink-0 items-center">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRenamePreset(preset.id, presetNameDraft);
                        setEditingPresetId(null);
                      }}
                      className="flex items-center"
                    >
                      <input
                        type="text"
                        value={presetNameDraft}
                        maxLength={24}
                        autoFocus
                        onChange={(e) => setPresetNameDraft(e.target.value)}
                        onBlur={() => {
                          onRenamePreset(preset.id, presetNameDraft);
                          setEditingPresetId(null);
                        }}
                        className="w-36 border-2 border-[var(--ui-primary)] bg-[var(--ui-surface)] px-2 py-1 text-[12px] font-extrabold text-[var(--ui-ink)] outline-none short:w-28 short:py-0.5 short:text-[11px]"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectPreset(preset.id)}
                      onDoubleClick={() => {
                        setEditingPresetId(preset.id);
                        setPresetNameDraft(preset.name);
                      }}
                      title="Nhấn đúp để đổi tên đội hình"
                      className={`sg-tap cursor-pointer border px-2.5 py-1 text-[12px] font-black whitespace-nowrap transition-colors short:min-h-[28px] short:px-2 short:py-0.5 short:text-[10.5px] ${
                        active
                          ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                          : 'border-transparent bg-transparent text-[var(--ui-ink-muted)] hover:bg-[var(--ui-surface-soft)] hover:text-[var(--ui-ink)]'
                      }`}
                    >
                      {preset.name}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Action Buttons matching 04-lineup.png */}
          <div className="flex shrink-0 items-center gap-1.5 short:gap-1">
            <MangaButton
              variant="white"
              size="sm"
              shadow="xs"
              className="short:hidden"
              onClick={openRenameActivePreset}
            >
              Đổi tên
            </MangaButton>
            <MangaButton
              variant="primary"
              size="sm"
              shadow="xs"
              className="short:min-h-[30px] short:px-2 short:py-0.5 short:text-[10.5px]"
              data-team-auto="true"
              onClick={handleAutoOptimize}
            >
              Tối ưu cộng hưởng
            </MangaButton>
            <MangaButton
              variant="cobalt"
              size="sm"
              shadow="xs"
              className="short:min-h-[30px] short:px-2 short:py-0.5 short:text-[10.5px]"
              onClick={onOpenCharacters}
            >
              Nâng cấp
            </MangaButton>
            <div className="relative">
              <MangaButton
                variant="white"
                size="sm"
                shadow="xs"
                className="short:min-h-[30px] short:px-2 short:py-0.5"
                onClick={() => setShowMoreMenu((v) => !v)}
                aria-label="Thêm tùy chọn đội hình"
              >
                ⋯
              </MangaButton>
              {showMoreMenu && (
                <div className="absolute top-10 right-0 z-40 flex w-44 flex-col gap-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-1.5 ui-shadow-md">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenRecruit();
                    }}
                    className="sg-tap cursor-pointer border border-transparent px-2.5 py-1.5 text-left text-[12px] font-extrabold text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                  >
                    Chiêu mộ cầu thủ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onOpenCharacters();
                    }}
                    className="sg-tap cursor-pointer border border-transparent px-2.5 py-1.5 text-left text-[12px] font-extrabold text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                  >
                    Nâng cấp chỉ số
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      openRenameActivePreset();
                    }}
                    className="sg-tap cursor-pointer border border-transparent px-2.5 py-1.5 text-left text-[12px] font-extrabold text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                  >
                    Đổi tên đội hình
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      }
    >
      {/* Main 2-Pane Split: Left Bench (24-26%) | Right 3-Slot Formation + Synergies */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-hidden px-2.5 pt-2 pb-2 short:gap-1.5 short:pt-1.5 short:pb-1.5 land:grid-cols-[minmax(175px,26%)_minmax(0,1fr)] sm:px-4 lg:grid-cols-[minmax(225px,24%)_minmax(0,1fr)]"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Left Bench Pane */}
        <MangaCard variant="white" shadow="md" className="flex h-full min-h-0 flex-col overflow-hidden">
          <div className="shrink-0 border-b-2 border-[var(--ui-ink)] p-2.5 short:p-1.5">
            <MangaPillGroup
              ariaLabel="Lọc vị trí dự bị"
              shape="square"
              activeStyle="yellow"
              size="xs"
              fullWidth
              value={roleFilter}
              onChange={(v) => setRoleFilter(v as 'ALL' | PlayerRole)}
              options={[
                { id: 'ALL', label: 'Tất cả' },
                { id: 'WS', label: 'WS' },
                { id: 'S', label: 'S' },
                { id: 'MB', label: 'MB' },
              ]}
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-extrabold text-[var(--ui-ink-muted)] short:mt-1 short:text-[10px]">
              <span>
                Đổi vào <strong className="text-[var(--ui-primary)]">Ô {selectedSlotIdx + 1} ({SLOT_META[selectedSlotIdx].shortRole})</strong>
              </span>
              <span className="font-mono-num">{benchList.length}</span>
            </div>
          </div>

          <div className="sg-scroll ui-scroll-pad h-full min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5 short:space-y-1 short:p-1.5">
            {benchList.map((raw) => {
              const unlocked = unlockedSet.has(raw.id);
              const slotIndex = save.lineupIds.indexOf(raw.id);
              const inLineup = slotIndex !== -1;
              const upgraded = unlocked ? applyUpgradesToCharacter(raw, save) : raw;
              const rarity: CharacterRarity = raw.rarity ?? 'A';
              const stars = getAwakeningLevel(save, raw.id);
              const powerDelta = getCandidateSynergyDelta(raw.id);

              return (
                <div
                  key={raw.id}
                  className={`flex items-center justify-between gap-2 border-[1.5px] p-2 transition-all ${
                    !unlocked
                      ? 'border-[var(--ui-ink)]/30 bg-[var(--ui-surface-soft)] opacity-60'
                      : inLineup
                        ? 'border-[var(--ui-primary)] bg-[var(--ui-surface-soft)]'
                        : 'border-[var(--ui-ink)] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-soft)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <CharacterPortrait
                      characterId={raw.id}
                      className={`h-10 w-10 shrink-0 ${!unlocked ? 'grayscale-[60%]' : ''}`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="truncate text-[13px] leading-tight font-black text-[var(--ui-ink)]">
                          {upgraded.name}
                        </span>
                        <MangaTag variant="rarity" rarity={rarity} size="xs">
                          {rarity}
                        </MangaTag>
                      </div>
                      <div className="truncate text-[10px] font-bold text-[var(--ui-ink-muted)]">
                        {upgraded.role} · {CONFIG.roles[upgraded.role].label}
                        {stars > 0 && <span className="ml-1 text-[#C89328]">★{stars}</span>}
                      </div>
                      <div className="font-mono-num truncate text-[9px] font-semibold text-[var(--ui-ink-muted)]">
                        PWR {upgraded.attributes.attack} · TEC {upgraded.attributes.technique}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => handleAssignToSlot(selectedSlotIdx, raw.id)}
                    className={`sg-tap shrink-0 cursor-pointer border-[1.5px] px-2 py-1 text-[10px] font-black whitespace-nowrap transition-all ${
                      !unlocked
                        ? 'cursor-not-allowed border-[var(--ui-ink)]/30 bg-[var(--ui-surface-soft)] text-[var(--ui-ink-muted)]'
                        : inLineup
                          ? 'border-[var(--ui-ink)] bg-[var(--ui-primary)] text-white hover:bg-[var(--ui-primary-dark)]'
                          : powerDelta > 0
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-equipped)] text-white ui-pressable'
                            : 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-pressable hover:bg-[var(--ui-accent-hover)]'
                    }`}
                  >
                    {!unlocked
                      ? 'Khóa'
                      : inLineup
                        ? `Ô ${slotIndex + 1}`
                        : powerDelta > 0
                          ? `+${powerDelta} Lực`
                          : 'Đổi vào'}
                  </button>
                </div>
              );
            })}
          </div>
        </MangaCard>

        {/* Right Column: 3 Formation Cards + Collapsible Synergies/Bonds */}
        <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden short:gap-1.5 md:overflow-y-auto md:sg-scroll short:overflow-hidden">
          {/* 3-Slot Starting Formation */}
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-2.5 short:gap-1.5 lg:flex-none">
            {activeRoster.map((char, idx) => {
              const isSelectedSlot = idx === selectedSlotIdx;
              const isControlled = char.id === save.controlledCharacterId;
              const rarity: CharacterRarity = char.rarity ?? 'A';
              const rm = RARITY_META[rarity];
              const stars = getAwakeningLevel(save, char.id);
              const slotInfo = SLOT_META[idx];

              return (
                <MangaCard
                  key={`${idx}-${char.id}`}
                  variant="white"
                  border={isSelectedSlot ? 'accent' : 'normal'}
                  shadow={isSelectedSlot ? 'md' : 'sm'}
                  onClick={() => setSelectedSlotIdx(idx)}
                  className={`flex h-full min-h-0 cursor-pointer flex-col p-2.5 transition-all short:p-1.5 ${
                    isSelectedSlot ? 'ring-2 ring-[var(--ui-primary)]' : ''
                  }`}
                >
                  {/* Top Header Row: Dark Slot Tag + Rarity Badge */}
                  <div className="mb-1.5 flex shrink-0 items-center justify-between gap-1 short:mb-1">
                    <MangaTag variant="dark" mono size="xs">
                      {slotInfo.shortRole} · Ô {idx + 1}
                    </MangaTag>
                    <MangaTag variant="rarity" rarity={rarity} size="xs">
                      {rm.tier}
                    </MangaTag>
                  </div>

                  {/* Real Character Cutout Stage: flex-1 min-h-0 on mobile so bottom CTA is NEVER pushed offscreen */}
                  <div
                    className={`relative min-h-0 w-full flex-1 overflow-hidden border-2 border-[var(--ui-ink)] lg:h-44 lg:flex-none ${RARITY_TINT_CLASS[rarity]}`}
                  >
                    <div className="ui-manga-speedlines pointer-events-none absolute inset-0 opacity-20 short:hidden" />
                    <LobbyCharacterFigure
                      characterId={char.id}
                      variant="stage"
                      className="h-full w-full pt-1 lg:pt-2"
                    />
                  </div>

                  {/* Identity & Stars */}
                  <div className="mt-2 flex shrink-0 items-start justify-between gap-1 short:mt-1">
                    <div className="min-w-0">
                      <div className="font-anton truncate text-[18px] leading-none tracking-wide text-[var(--ui-ink)] short:text-[13px]">
                        {char.name}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-bold text-[var(--ui-ink-muted)] short:text-[9.5px]">
                        {CONFIG.roles[char.role].label}
                      </div>
                    </div>
                    {stars > 0 && (
                      <div className="shrink-0 text-[11px] font-black tracking-tighter text-[#D99B00] short:text-[9px]">
                        {'★'.repeat(stars)}
                      </div>
                    )}
                  </div>

                  {/* 4 Sharp Stat Chips — strictly 1 single horizontal row */}
                  <div className="font-mono-num mt-2 grid shrink-0 grid-cols-4 gap-1 text-center text-[10px] font-black short:mt-1 short:gap-0.5 short:text-[8px]">
                    <div className="truncate border border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-0.5 py-0.5 text-[var(--ui-ink)]">
                      PWR {char.attributes.attack}
                    </div>
                    <div className="truncate border border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-0.5 py-0.5 text-[var(--ui-ink)]">
                      JMP {char.attributes.jump}
                    </div>
                    <div className="truncate border border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-0.5 py-0.5 text-[var(--ui-ink)]">
                      BLK {char.attributes.block}
                    </div>
                    <div className="truncate border border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-0.5 py-0.5 text-[var(--ui-ink)]">
                      TEC {char.attributes.technique}
                    </div>
                  </div>

                  {/* Compact Spec Preset P1 / P2 / P3 */}
                  <div className="mt-1.5 flex shrink-0 items-center justify-between gap-1 border border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-1.5 py-1 short:mt-1 short:px-1 short:py-0.5">
                    <span className="truncate text-[10px] font-extrabold text-[var(--ui-ink-muted)] short:text-[9px]">
                      Chuyên hóa
                    </span>
                    <div className="flex shrink-0 items-center gap-1 short:gap-0.5">
                      {([0, 1, 2] as const).map((pIdx) => {
                        const activeSpecIdx =
                          save.characterSpecialization?.[char.id]?.activePresetIndex ??
                          char.activeSpecPresetIndex ??
                          0;
                        const isActiveSpec = activeSpecIdx === pIdx;
                        return (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSwitchCharacterSpecPreset?.(char.id, pIdx);
                            }}
                            className={`font-mono-num cursor-pointer border px-1.5 py-0.5 text-[10px] font-black transition-colors short:px-1 short:py-0 short:text-[9px] ${
                              isActiveSpec
                                ? 'border-[var(--ui-ink)] bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                                : 'border-[var(--ui-ink)]/25 bg-[var(--ui-surface)] text-[var(--ui-ink-muted)] hover:text-[var(--ui-ink)]'
                            }`}
                          >
                            P{pIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Equipped Green (--ui-equipped #1aa680) vs Soft Controlled Button */}
                  <MangaButton
                    variant={isControlled ? 'equipped' : 'soft'}
                    size="sm"
                    shadow="none"
                    fullWidth
                    className="mt-2 shrink-0 short:mt-1 short:min-h-[28px] short:px-1.5 short:py-0.5 short:text-[10px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectControlled(char.id);
                    }}
                  >
                    {isControlled ? 'Đang điều khiển' : 'Chọn điều khiển'}
                  </MangaButton>
                </MangaCard>
              );
            })}
          </div>

          {/* Bottom Synergies & Pair Bonds Card (collapsible strip on short screens so slot cards never clip) */}
          <MangaCard
            variant="white"
            shadow="sm"
            className={`flex shrink-0 flex-col p-3 short:p-1.5 lg:flex-1 ${
              synergyExpandedMobile ? 'short:max-h-[52%]' : ''
            }`}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-ink)]/15 pb-2 short:flex-nowrap short:border-b-0 short:pb-0">
              <div className="flex min-w-0 items-center gap-1.5">
                <MangaTabBar
                  size="sm"
                  activeId={panelTab}
                  onChange={(id) => {
                    setPanelTab(id as 'synergy' | 'bonds');
                    setSynergyExpandedMobile(true);
                  }}
                  items={[
                    { id: 'synergy', label: `Cộng hưởng (${synergyEval.synergies.length})` },
                    { id: 'bonds', label: 'Ăn ý cặp đôi (3)' },
                  ]}
                />
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {totalBonusLabel && (
                  <span className="font-mono-num truncate text-[11px] font-black text-[var(--ui-primary)] short:max-w-[160px] short:text-[10px]">
                    {totalBonusLabel}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSynergyExpandedMobile((v) => !v)}
                  className="hidden cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-accent)] px-2 py-0.5 text-[10px] font-black text-[var(--ui-ink)] short:inline-flex"
                >
                  {synergyExpandedMobile ? 'Thu gọn ▼' : 'Xem ▲'}
                </button>
              </div>
            </div>

            {bondFeedback && (
              <div className="mt-2 shrink-0 border-2 border-[var(--ui-ink)] bg-[var(--ui-claimable-bg)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ui-ink)] short:mt-1 short:py-0.5 short:text-[10px]">
                {bondFeedback}
              </div>
            )}

            <div
              className={`mt-2.5 short:mt-1.5 short:min-h-0 short:flex-1 short:overflow-y-auto short:sg-scroll ${
                synergyExpandedMobile ? '' : 'short:hidden'
              }`}
            >
              {panelTab === 'synergy' ? (
                synergyEval.synergies.length === 0 ? (
                  <p className="py-5 text-center text-[12px] font-bold text-[var(--ui-ink-muted)]">
                    Chưa có cộng hưởng nào. Hãy ghép cầu thủ cùng trường hoặc đủ 3 vị trí WS · S · MB!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {synergyEval.synergies.map((syn) => (
                      <div
                        key={syn.id}
                        className="flex items-start justify-between gap-2 border-[1.5px] border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <span className="font-anton text-[15px] leading-tight tracking-wide text-[var(--ui-ink)]">
                              {syn.name}
                            </span>
                            <span className="text-[10px] font-extrabold text-[var(--ui-primary)]">
                              · {SYNERGY_CATEGORY_LABELS[syn.category]}
                              {syn.relationshipLevel ? ` · Ăn ý Lv.${syn.relationshipLevel}` : ''}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-[var(--ui-ink-muted)]">
                            {syn.description}
                          </p>
                          {syn.comboSkillName && (
                            <div className="mt-0.5 text-[10px] font-black text-[var(--ui-ink)]">
                              Combo: <span className="text-[var(--ui-primary)]">{syn.comboSkillName}</span>
                            </div>
                          )}
                        </div>

                        <div className="font-mono-num shrink-0 text-right text-[11px] font-black text-[var(--ui-equipped)]">
                          {formatStatBonusCompact(syn.statBonus)}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-2">
                  {activePairs.map(({ charA, charB, progress }) => {
                    const nextExp = getRelationshipNextLevelExp(progress.level);
                    const canTrain =
                      progress.level < MAX_RELATIONSHIP_LEVEL &&
                      save.coins >= BOND_TRAINING_COST_COINS;

                    return (
                      <div
                        key={progress.pairKey}
                        className="flex flex-wrap items-center justify-between gap-2 border-[1.5px] border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-3 py-2"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <div className="flex shrink-0 -space-x-1.5">
                            <CharacterPortrait characterId={charA.id} className="h-9 w-9" />
                            <CharacterPortrait characterId={charB.id} className="h-9 w-9" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-anton truncate text-[15px] tracking-wide text-[var(--ui-ink)]">
                                {charA.name} × {charB.name}
                              </span>
                              <span className="font-mono-num shrink-0 text-[11px] font-black text-[var(--ui-primary)]">
                                Lv.{progress.level}/{MAX_RELATIONSHIP_LEVEL}
                              </span>
                            </div>
                            <MangaProgressBar
                              className="mt-1"
                              value={nextExp !== null ? progress.exp : 100}
                              max={nextExp !== null ? nextExp : 100}
                              tone="primary"
                              heightClass="h-2"
                            />
                            <div className="font-mono-num mt-0.5 flex justify-between text-[10px] font-bold text-[var(--ui-ink-muted)]">
                              <span>{progress.matchesTogether} trận đánh chung</span>
                              <span>
                                {nextExp !== null ? `${progress.exp}/${nextExp} EXP` : 'Tối đa'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <MangaButton
                          variant="primary"
                          size="xs"
                          shadow="xs"
                          disabled={!canTrain}
                          onClick={() => handleTrainBond(charA.id, charB.id)}
                        >
                          {progress.level >= MAX_RELATIONSHIP_LEVEL
                            ? 'Tối đa'
                            : `Tập (${BOND_TRAINING_COST_COINS} Xu)`}
                        </MangaButton>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </MangaCard>
        </div>
      </div>
    </MangaScreenShell>
  );
}
