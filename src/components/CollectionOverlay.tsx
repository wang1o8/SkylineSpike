import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_PLAYABLE_CHARACTERS,
  ARCHETYPE_META,
  RARITY_META,
  getCharacterById,
} from '../game/characters';
import {
  CHARACTER_CUTOUT_MAP,
  CLUB_BACKGROUND_MAP,
  RARITY_BADGE_CLASS,
  RARITY_TINT_CLASS,
} from '../game/characterAssets';
import { drawCharacter } from '../game/characterRenderer';
import { EXPANDED_ATTRIBUTE_META, getExpandedAttributes } from '../game/characterSystem';
import { getCharacterKitById } from '../game/config/characters/registry';
import { RARITY_ORDER } from '../game/gacha';
import { processCharacterCutout } from '../game/imageProcessor';
import {
  MAX_AWAKENING_LEVEL,
  MAX_CHAR_TRAINING_LEVEL,
  applyUpgradesToCharacter,
  getAwakeningFragmentCost,
  getAwakeningLevel,
  getCharacterFragments,
  getCharacterTrainingLevel,
  type SaveData,
} from '../game/progression';
import { createInitialRig, triggerSquash, updatePreviewRig } from '../game/rig';
import type {
  CharacterData,
  CharacterRarity,
  PlayerRole,
  PoseName,
  RelationshipKind,
} from '../game/types';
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

interface CollectionOverlayProps {
  save: SaveData;
  initialFocusId?: string | null;
  onSelectCaptain: (charId: string) => void;
  onAwakenCharacter: (charId: string) => { awakened: boolean; reason?: string };
  onOpenRecruit: () => void;
  onBack: () => void;
}

const ROLE_LABELS: Record<PlayerRole, string> = {
  WS: 'Chủ công',
  S: 'Chuyền hai',
  MB: 'Phụ công',
};

const RELATIONSHIP_LABELS: Record<RelationshipKind, string> = {
  partner: 'Đồng đội ăn ý',
  rival: 'Đối thủ truyền kiếp',
  mentor: 'Cố vấn',
  childhood_friend: 'Bạn thuở nhỏ',
  senpai_kouhai: 'Tiền bối – Hậu bối',
};

const AWAKENING_ROLE_HINT: Record<PlayerRole, string> = {
  WS: '+1 PWR · JMP · SPD · SRV · STA & +2 AP mỗi bậc Đột Phá',
  S: '+1 TEC · SET · SPD · RCV · STA & +2 AP mỗi bậc Đột Phá',
  MB: '+1 BLK · JMP · RCV · PWR · STA & +2 AP mỗi bậc Đột Phá',
};

interface CollectionStageCanvasProps {
  character: CharacterData;
  pose: PoseName;
  awakeningStars: number;
}

function CollectionStageCanvas({ character, pose, awakeningStars }: CollectionStageCanvasProps) {
  const cutoutSrc = CHARACTER_CUTOUT_MAP[character.id];
  const bgSrc =
    (character.schoolId ? CLUB_BACKGROUND_MAP[character.schoolId] : null) ??
    CLUB_BACKGROUND_MAP.hinatazaka;

  const [processedCutoutSrc, setProcessedCutoutSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!cutoutSrc) {
      setProcessedCutoutSrc(null);
      return;
    }
    const img = new Image();
    if (cutoutSrc.startsWith('http')) {
      img.crossOrigin = 'anonymous';
    }
    img.src = cutoutSrc;
    img.onload = () => {
      const transparentDataUrl = processCharacterCutout(img);
      setProcessedCutoutSrc(transparentDataUrl);
    };
    img.onerror = () => {
      setProcessedCutoutSrc(cutoutSrc);
    };
  }, [cutoutSrc]);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef(createInitialRig(0));
  const stateRef = useRef({ character, pose, awakeningStars });
  stateRef.current = { character, pose, awakeningStars };

  useEffect(() => {
    if (cutoutSrc) return;
    rigRef.current = createInitialRig(0);
    triggerSquash(rigRef.current, 0.9, 1.11);
  }, [character.id, cutoutSrc]);

  useEffect(() => {
    if (cutoutSrc) return;
    if (pose !== 'idle') {
      triggerSquash(rigRef.current, 0.88, 1.14);
    }
  }, [pose, cutoutSrc]);

  useEffect(() => {
    if (cutoutSrc) return;
    let rafId = 0;
    let last = performance.now();
    let clock = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      clock += dt;

      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.max(180, wrap.clientWidth);
        const cssH = Math.max(150, wrap.clientHeight);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const s = stateRef.current;
          const aura =
            s.pose === 'skill_impact' || s.pose === 'skill_tempo' || s.pose === 'skill_wall'
              ? 0.95
              : s.awakeningStars > 0
                ? 0.25 + s.awakeningStars * 0.1
                : 0;
          updatePreviewRig(
            rigRef.current,
            s.pose,
            dt,
            clock * 1.5,
            0,
            0,
            aura,
            s.pose === 'idle' ? 'happy' : 'determined'
          );

          ctx.save();
          ctx.scale(dpr, dpr);

          const grad = ctx.createLinearGradient(0, 0, 0, cssH);
          grad.addColorStop(0, '#EBF5FC');
          grad.addColorStop(0.7, '#FFF7E9');
          grad.addColorStop(1, '#F6E2C4');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, cssW, cssH);

          const cx = cssW * 0.5;
          const groundY = cssH * 0.88;
          const rm = RARITY_META[s.character.rarity ?? 'A'];

          const halo = ctx.createRadialGradient(cx, cssH * 0.5, 8, cx, cssH * 0.5, cssH * 0.48);
          halo.addColorStop(0, `${rm.cardAccent}33`);
          halo.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = halo;
          ctx.fillRect(0, 0, cssW, cssH);

          ctx.strokeStyle = 'rgba(20,16,26,0.18)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(16, groundY);
          ctx.lineTo(cssW - 16, groundY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(20,16,26,0.16)';
          ctx.beginPath();
          ctx.ellipse(cx, groundY + 2, cssH * 0.17, cssH * 0.035, 0, 0, Math.PI * 2);
          ctx.fill();

          const scale = (cssH / 225) * 1.15;
          ctx.save();
          ctx.translate(cx, groundY);
          ctx.scale(scale, scale);
          drawCharacter(ctx, rigRef.current, rigRef.current.blendPose, s.character, {
            detailLevel: 'portrait',
            x: 0,
            y: 0,
            facing: 1,
          });
          ctx.restore();

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [cutoutSrc]);

  return (
    <div
      ref={wrapRef}
      className="relative h-full min-h-[220px] w-full overflow-hidden border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)]"
    >
      {cutoutSrc ? (
        <div className="absolute inset-0 flex items-end justify-center overflow-hidden">
          <img
            src={bgSrc}
            alt=""
            className="absolute inset-0 h-full w-full object-cover brightness-90 contrast-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
          <img
            src={processedCutoutSrc ?? cutoutSrc}
            alt={character.name}
            className="relative z-10 h-[94%] w-auto object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)] transition-transform duration-300 hover:scale-105"
          />
        </div>
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" />
      )}
    </div>
  );
}

export function CollectionOverlay({
  save,
  initialFocusId,
  onSelectCaptain,
  onAwakenCharacter,
  onOpenRecruit,
  onBack,
}: CollectionOverlayProps) {
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayerRole>('ALL');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | CharacterRarity>('ALL');
  const [ownedFilter, setOwnedFilter] = useState<'all' | 'owned' | 'locked'>('all');
  const [selectedId, setSelectedId] = useState<string>(
    () => initialFocusId ?? save.controlledCharacterId ?? 'mei'
  );
  const [previewPose, setPreviewPose] = useState<PoseName>('idle');
  const [detailTab, setDetailTab] = useState<'stats' | 'profile'>('stats');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (initialFocusId) {
      setSelectedId(initialFocusId);
    }
  }, [initialFocusId]);

  useEffect(() => {
    setFeedback(null);
    setPreviewPose('idle');
  }, [selectedId]);

  const playableIds = useMemo(
    () => new Set(ALL_PLAYABLE_CHARACTERS.map((c) => c.id)),
    []
  );
  const unlockedSet = useMemo(() => new Set(save.unlockedCharacterIds), [save.unlockedCharacterIds]);

  const filteredRoster = useMemo(() => {
    return ALL_PLAYABLE_CHARACTERS
      .filter((ch) => {
        if (roleFilter !== 'ALL' && ch.role !== roleFilter) return false;
        const r: CharacterRarity = ch.rarity ?? 'A';
        if (rarityFilter !== 'ALL' && r !== rarityFilter) return false;
        const isOwned = unlockedSet.has(ch.id);
        if (ownedFilter === 'owned' && !isOwned) return false;
        if (ownedFilter === 'locked' && isOwned) return false;
        return true;
      })
      .sort((a, b) => {
        const ownDiff = Number(unlockedSet.has(b.id)) - Number(unlockedSet.has(a.id));
        if (ownDiff !== 0) return ownDiff;
        const rarDiff = RARITY_ORDER[b.rarity ?? 'A'] - RARITY_ORDER[a.rarity ?? 'A'];
        if (rarDiff !== 0) return rarDiff;
        return a.name.localeCompare(b.name);
      });
  }, [roleFilter, rarityFilter, ownedFilter, unlockedSet]);

  const baseChar = useMemo(() => getCharacterById(selectedId), [selectedId]);
  const isPlayable = playableIds.has(baseChar.id);
  const isOwned = isPlayable && unlockedSet.has(baseChar.id);
  const effectiveChar = useMemo(
    () => (isOwned ? applyUpgradesToCharacter(baseChar, save) : baseChar),
    [baseChar, isOwned, save]
  );
  const expandedAttrs = useMemo(
    () => getExpandedAttributes(effectiveChar.attributes),
    [effectiveChar.attributes]
  );
  const baseExpandedAttrs = useMemo(
    () => getExpandedAttributes(baseChar.attributes),
    [baseChar.attributes]
  );

  const charRarity: CharacterRarity = baseChar.rarity ?? 'A';
  const rarityInfo = RARITY_META[charRarity];
  const archetypeInfo = baseChar.archetype ? ARCHETYPE_META[baseChar.archetype] : null;
  const awakeningStars = getAwakeningLevel(save, baseChar.id);
  const trainingLevel = getCharacterTrainingLevel(save, baseChar.id);
  const fragmentsHave = getCharacterFragments(save, baseChar.id);
  const nextAwakenCost = getAwakeningFragmentCost(awakeningStars, charRarity);
  const canAwaken = isOwned && nextAwakenCost !== null && fragmentsHave >= nextAwakenCost;

  const charKit = useMemo(() => getCharacterKitById(baseChar.id), [baseChar.id]);
  const currentBtStep = useMemo(
    () => charKit?.breakthroughs.find((b) => b.level === awakeningStars) ?? null,
    [charKit, awakeningStars]
  );
  const nextBtStep = useMemo(
    () => charKit?.breakthroughs.find((b) => b.level === awakeningStars + 1) ?? null,
    [charKit, awakeningStars]
  );

  const ownedCount = save.unlockedCharacterIds.length;
  const totalPlayable = ALL_PLAYABLE_CHARACTERS.length;
  const completionPct = Math.round((ownedCount / Math.max(1, totalPlayable)) * 100);

  const handleAwakenClick = () => {
    const res = onAwakenCharacter(baseChar.id);
    if (res.awakened) {
      setFeedback(`Đột phá thành công! ${baseChar.name} đạt ★${awakeningStars + 1} (+2 AP Chuyên hóa)`);
      setPreviewPose(baseChar.skill.poseName);
    } else if (res.reason) {
      setFeedback(res.reason);
    }
  };

  return (
    <MangaScreenShell
      ariaLabel="Sưu tập nhân vật Skyline Spike"
      header={
        <MangaTopHeader
          title="Sưu tập"
          badge={
            <MangaTag variant="primary" mono size="sm">
              {ownedCount}/{totalPlayable} · {completionPct}%
            </MangaTag>
          }
          onBack={onBack}
          right={
            <div className="flex items-center gap-2">
              <ResourceBar
                gems={save.gems}
                recruitTickets={save.recruitTickets}
                specialTickets={save.specialTickets ?? 0}
                coins={save.coins}
              />
              <MangaButton
                variant="primary"
                font="anton"
                size="sm"
                shadow="xs"
                onClick={onOpenRecruit}
              >
                CHIÊU MỘ
              </MangaButton>
            </div>
          }
        />
      }
      subBar={
        <div className="ui-subbar-scroll flex flex-wrap items-center justify-between gap-2 short:gap-1.5">
          <div className="flex shrink-0 flex-wrap items-center gap-2 short:flex-nowrap short:gap-1.5">
            {/* Role Filter */}
            <MangaPillGroup
              ariaLabel="Lọc vị trí"
              shape="square"
              activeStyle="yellow"
              size="xs"
              value={roleFilter}
              onChange={(v) => setRoleFilter(v as 'ALL' | PlayerRole)}
              options={[
                { id: 'ALL', label: 'Mọi vị trí' },
                { id: 'WS', label: 'WS' },
                { id: 'S', label: 'S' },
                { id: 'MB', label: 'MB' },
              ]}
            />

            {/* Rarity Filter with Rarity Badge Colors matching 03-collection.png */}
            <div
              className="inline-flex shrink-0 items-center gap-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-1 ui-shadow-xs short:gap-0.5 short:p-0.5"
              role="group"
              aria-label="Lọc bậc hiếm"
            >
              {(['ALL', 'SS', 'S+', 'S', 'A', 'B', 'C'] as const).map((rar) => {
                const active = rarityFilter === rar;
                const rarCls = rar !== 'ALL' ? RARITY_BADGE_CLASS[rar] : '';
                return (
                  <button
                    key={rar}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRarityFilter(rar)}
                    className={`sg-tap cursor-pointer border px-2 py-0.5 text-[11px] font-black whitespace-nowrap transition-all short:min-h-[26px] short:px-1.5 short:text-[10px] ${
                      rar === 'ALL'
                        ? active
                          ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                          : 'border-transparent bg-transparent text-[var(--ui-ink-muted)] hover:bg-[var(--ui-surface-soft)]'
                        : `${rarCls} ${
                            active
                              ? 'border-[var(--ui-ink)] ring-2 ring-[var(--ui-accent)] scale-105'
                              : 'border-[var(--ui-ink)]/70 opacity-85 hover:opacity-100'
                          }`
                    }`}
                  >
                    {rar === 'ALL' ? 'Mọi bậc' : rar}
                  </button>
                );
              })}
            </div>

            {/* Ownership Filter */}
            <MangaPillGroup
              ariaLabel="Lọc sở hữu"
              shape="square"
              activeStyle="dark"
              size="xs"
              value={ownedFilter}
              onChange={(v) => setOwnedFilter(v as 'all' | 'owned' | 'locked')}
              options={[
                { id: 'all', label: 'Tất cả' },
                { id: 'owned', label: 'Đã có' },
                { id: 'locked', label: 'Chưa mở' },
              ]}
            />
          </div>

          {/* Right Shard Counter matching 03-collection.png */}
          <div className="shrink-0">
            <MangaTag variant="rarity" rarity={charRarity} mono size="sm">
              Mảnh {charRarity === 'S' || charRarity === 'S+' || charRarity === 'SS' ? `${baseChar.name} (${charRarity})` : charRarity}: {fragmentsHave}
            </MangaTag>
          </div>
        </div>
      }
    >
      {/* Main 2-Pane Split: Left Vertical Card Grid (52% mobile / 49% PC) | Right Stage + Inspector (>=48%) */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden px-2.5 pt-2 pb-2 short:gap-1.5 short:pt-1.5 short:pb-1.5 land:grid-cols-[minmax(0,52%)_minmax(0,48%)] sm:px-4 lg:grid-cols-[minmax(320px,49%)_minmax(0,1fr)]"
        style={{
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Left Roster Card Grid */}
        <div className="sg-scroll ui-scroll-pad h-full min-h-0 overflow-y-auto">
          {filteredRoster.length === 0 ? (
            <div className="flex h-40 items-center justify-center border-2 border-dashed border-[var(--ui-ink)]/35 bg-[var(--ui-surface)] text-[13px] font-bold text-[var(--ui-ink-muted)]">
              Không có cầu thủ phù hợp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 land:grid-cols-4 short:grid-cols-5 short:gap-1 lg:grid-cols-2 xl:grid-cols-3">
              {filteredRoster.map((ch) => {
                const owned = unlockedSet.has(ch.id);
                const playable = playableIds.has(ch.id);
                const active = ch.id === selectedId;
                const rarity: CharacterRarity = ch.rarity ?? 'A';
                const stars = getAwakeningLevel(save, ch.id);
                const frags = getCharacterFragments(save, ch.id);

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedId(ch.id)}
                    aria-pressed={active}
                    className={`group flex cursor-pointer flex-col overflow-hidden border-2 bg-[var(--ui-surface)] p-2 text-left transition-all short:p-0.5 ${
                      active
                        ? 'border-[var(--ui-accent)] ring-2 ring-[var(--ui-ink)] ui-shadow-md'
                        : 'border-[var(--ui-ink)] ui-shadow-xs hover:-translate-y-0.5 hover:ui-shadow-sm'
                    } ${!owned && playable ? 'opacity-80' : ''}`}
                  >
                    {/* Visual Figure Box: aspect-[3/4] vertical portrait card on mobile landscape, PC untouched */}
                    <div
                      className={`relative h-32 w-full overflow-hidden border-[1.5px] border-[var(--ui-ink)] short:aspect-[3/4] short:h-auto short:border-0 sm:h-36 ${RARITY_TINT_CLASS[rarity]}`}
                    >
                      <LobbyCharacterFigure
                        characterId={ch.id}
                        variant="stage"
                        className={`h-full w-full pt-2 short:pt-1 ${!owned && playable ? 'grayscale-[65%] opacity-80' : ''}`}
                      />

                      {/* Top-left Rarity Badge */}
                      <div className="pointer-events-none absolute top-1.5 left-1.5 short:top-0.5 short:left-0.5">
                        <MangaTag variant="rarity" rarity={rarity} size="xs">
                          {rarity}
                        </MangaTag>
                      </div>

                      {/* Top-right Dark Role Badge */}
                      <div className="pointer-events-none absolute top-1.5 right-1.5 short:top-0.5 short:right-0.5">
                        <MangaTag variant="dark" mono size="xs">
                          {ch.role}
                        </MangaTag>
                      </div>

                      {/* Bottom-right Lock indicator */}
                      {!owned && playable && (
                        <div className="pointer-events-none absolute right-1.5 bottom-1.5 short:right-0.5 short:bottom-5">
                          <MangaTag variant="dark" size="xs">
                            KHÓA
                          </MangaTag>
                        </div>
                      )}

                      {/* Compact bottom name overlay for vertical mobile cards */}
                      <div className="pointer-events-none hidden bg-gradient-to-t from-[#14101a]/95 via-[#14101a]/75 to-transparent px-1 pt-3 pb-0.5 short:absolute short:inset-x-0 short:bottom-0 short:block">
                        <div className="font-anton truncate text-[11px] leading-tight tracking-wide text-white">
                          {ch.name}
                        </div>
                      </div>
                    </div>

                    {/* Footer Metadata (full on PC, replaced by bottom overlay on short mobile cards) */}
                    <div className="mt-1.5 short:hidden">
                      <div className="font-anton truncate text-[16px] leading-tight tracking-wide text-[var(--ui-ink)]">
                        {ch.name}
                      </div>
                      <div className="truncate text-[10px] font-bold text-[var(--ui-ink-muted)]">
                        {ch.schoolName ?? 'CLB Hinatazaka'}
                      </div>
                      <div className="font-mono-num mt-1 flex items-center justify-between gap-1 text-[10px]">
                        {stars > 0 ? (
                          <span className="font-black text-[#D99B00]">{'★'.repeat(stars)}</span>
                        ) : (
                          <span className="font-bold text-[var(--ui-ink-muted)]">
                            {playable
                              ? owned
                                ? 'Đã sở hữu'
                                : 'Chỉ qua Chiêu mộ'
                              : 'Đối thủ'}
                          </span>
                        )}
                        <span className="font-black text-[var(--ui-ink)]">
                          {frags > 0 ? `${frags} mảnh` : ''}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Card matching 03-collection.png: Internal 2-column split (Stage 38-41% | Inspector) */}
        <MangaCard
          variant="white"
          shadow="md"
          className="flex h-full min-h-0 flex-col overflow-hidden p-3 short:p-1.5"
        >
          <div className="grid h-full min-h-0 flex-1 grid-cols-1 gap-3 short:gap-1.5 land:grid-cols-[38%_minmax(0,1fr)] md:grid-cols-[41%_minmax(0,1fr)]">
            {/* Internal Left: Full-Height Character Stage + Floating Pose Switcher */}
            <div className="relative flex h-full min-h-[220px] flex-col land:min-h-0 md:min-h-0">
              <CollectionStageCanvas
                character={effectiveChar}
                pose={previewPose}
                awakeningStars={awakeningStars}
              />

              {/* Top-left White Floating Pose Bar matching 03-collection.png */}
              <div
                className="absolute top-2 left-2 z-20 flex items-center gap-0.5 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-0.5 ui-shadow-xs short:top-1 short:left-1"
                role="group"
                aria-label="Chọn tư thế nhân vật"
              >
                {(
                  [
                    { id: 'idle', label: 'Đứng' },
                    { id: 'spike_power', label: 'Đập' },
                    { id: baseChar.skill.poseName, label: 'Kỹ năng' },
                  ] as Array<{ id: PoseName; label: string }>
                ).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setPreviewPose(p.id)}
                    className={`sg-tap cursor-pointer border px-2 py-0.5 text-[11px] font-black transition-colors short:min-h-[24px] short:px-1.5 short:text-[9.5px] ${
                      previewPose === p.id
                        ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                        : 'border-transparent text-[var(--ui-ink-muted)] hover:bg-[var(--ui-surface-soft)] hover:text-[var(--ui-ink)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Internal Right: Identity + Sub-tabs + Scrollable Inspector Body */}
            <div className="sg-scroll ui-scroll-pad flex h-full min-h-0 flex-col overflow-y-auto">
              {/* Top Tag Strip: Rarity + Dark Stars Count */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <MangaTag variant="rarity" rarity={charRarity} size="sm">
                  {charRarity} · {rarityInfo.label}
                </MangaTag>
                <MangaTag variant="dark" mono size="sm">
                  {awakeningStars} / {MAX_AWAKENING_LEVEL} sao
                </MangaTag>
              </div>

              {/* Giant Nameplate */}
              <h3 className="font-anton mt-1.5 text-[30px] leading-none tracking-wide text-[var(--ui-ink)] uppercase short:mt-1 short:text-[20px]">
                {baseChar.name}
              </h3>
              <p className="mt-1 text-[11px] font-bold text-[var(--ui-ink-muted)] short:mt-0.5 short:text-[10px]">
                #{baseChar.jerseyNumber} · {ROLE_LABELS[baseChar.role]} ·{' '}
                {baseChar.schoolName ?? 'CLB Hinatazaka'}
                {archetypeInfo ? ` · ${archetypeInfo.label}` : ''}
              </p>

              {/* Awakening Stars line */}
              <div className="font-mono-num mt-1 flex flex-wrap items-center justify-between gap-1">
                <div className="text-[13px] font-black tracking-tight text-[#D99B00]">
                  {'★'.repeat(awakeningStars)}
                  <span className="text-[var(--ui-ink)]/20">
                    {'★'.repeat(MAX_AWAKENING_LEVEL - awakeningStars)}
                  </span>
                </div>
                <span className="text-[10px] font-extrabold text-[var(--ui-primary)]">
                  Đột Phá +{awakeningStars} · +{awakeningStars * 2} AP Chuyên hóa
                </span>
              </div>

              {/* Sub-tabs (Specialization moved to Upgrade screen) */}
              <div className="mt-2.5 shrink-0">
                <MangaTabBar
                  size="sm"
                  activeId={detailTab}
                  onChange={(id) => setDetailTab(id as 'stats' | 'profile')}
                  items={[
                    { id: 'stats', label: 'Chỉ số & Đột Phá' },
                    { id: 'profile', label: 'Hồ sơ & Quan hệ' },
                  ]}
                />
              </div>

              {/* Tab 1: Expanded Stats & Breakthrough */}
              {detailTab === 'stats' ? (
                <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                  {/* 9 Expanded Attributes List */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {EXPANDED_ATTRIBUTE_META.map((meta) => {
                      const val = expandedAttrs[meta.key];
                      const baseVal = baseExpandedAttrs[meta.key];
                      const bonus = val - baseVal;
                      const exceedsBaseCap = val > 95;
                      const isWeakened = bonus < 0;
                      const barTone = exceedsBaseCap
                        ? 'accent'
                        : isWeakened
                          ? 'danger'
                          : val >= 88
                            ? 'primary'
                            : val >= 78
                              ? 'cyan'
                              : 'dark';

                      return (
                        <div key={meta.key}>
                          <div className="mb-0.5 flex items-baseline justify-between text-[11px]">
                            <span className="font-black text-[var(--ui-ink)]" title={meta.label}>
                              {meta.shortLabel}
                            </span>
                            <span
                              className={`font-mono-num font-black ${
                                exceedsBaseCap
                                  ? 'text-[#D97706]'
                                  : isWeakened
                                    ? 'text-[var(--ui-danger)]'
                                    : 'text-[var(--ui-primary)]'
                              }`}
                            >
                              {val}
                              {bonus > 0 && (
                                <span className="ml-0.5 text-[10px] text-[var(--ui-equipped)]">
                                  +{bonus}
                                </span>
                              )}
                              {bonus < 0 && (
                                <span className="ml-0.5 text-[10px] text-[var(--ui-danger)]">
                                  {bonus}
                                </span>
                              )}
                            </span>
                          </div>
                          <MangaProgressBar
                            value={Math.min(115, val)}
                            max={115}
                            tone={barTone}
                            heightClass="h-2"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Breakthrough Box matching 03-collection.png */}
                  {isPlayable && (
                    <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-anton text-[14px] tracking-wide text-[var(--ui-ink)] uppercase">
                            ĐỘT PHÁ · HIỆN TẠI {awakeningStars} / {MAX_AWAKENING_LEVEL} SAO
                          </span>
                          <MangaTag variant="dark" mono size="xs">
                            +{awakeningStars * 2} AP
                          </MangaTag>
                          {isOwned && trainingLevel > 1 && (
                            <MangaTag variant="equipped" mono size="xs">
                              Tập Lv.{trainingLevel}/{MAX_CHAR_TRAINING_LEVEL}
                            </MangaTag>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] font-black text-[var(--ui-primary)]">
                          {nextAwakenCost !== null
                            ? `${fragmentsHave} / ${nextAwakenCost} Mảnh ${charRarity}`
                            : `${fragmentsHave} Mảnh · Tối đa`}
                        </span>
                      </div>

                      <p className="mt-1 text-[10px] font-bold text-[var(--ui-ink-muted)]">
                        {AWAKENING_ROLE_HINT[baseChar.role]} (trần đột phá ≤ 115)
                      </p>

                      {currentBtStep && (
                        <div className="mt-1.5 border border-[var(--ui-equipped)] bg-[var(--ui-surface)] px-2 py-1 text-[10px] font-bold text-[var(--ui-equipped)]">
                          <strong>Hiện tại (★{currentBtStep.level}):</strong>{' '}
                          {currentBtStep.characteristicBonusSummary}
                        </div>
                      )}
                      {nextBtStep && (
                        <div className="mt-1 border border-[var(--ui-ink)]/30 bg-[var(--ui-surface)] px-2 py-1 text-[10px] font-bold text-[var(--ui-ink)]">
                          <strong>Bậc kế (★{nextBtStep.level}):</strong>{' '}
                          {nextBtStep.characteristicBonusSummary} (+2 AP)
                        </div>
                      )}

                      {nextAwakenCost !== null && (
                        <MangaProgressBar
                          className="mt-2"
                          value={fragmentsHave}
                          max={nextAwakenCost}
                          tone="primary"
                          heightClass="h-2"
                        />
                      )}

                      {feedback && (
                        <p className="mt-1.5 text-[11px] font-extrabold text-[var(--ui-primary)]">
                          {feedback}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {isOwned ? (
                          <>
                            <MangaButton
                              variant="primary"
                              font="anton"
                              size="sm"
                              shadow="xs"
                              className="flex-1"
                              disabled={!canAwaken}
                              onClick={handleAwakenClick}
                            >
                              {nextAwakenCost === null
                                ? 'ĐÃ ĐẠT TỐI ĐA ★5'
                                : `ĐỘT PHÁ LÊN ★${awakeningStars + 1}`}
                            </MangaButton>
                            <MangaButton
                              variant={save.controlledCharacterId === baseChar.id ? 'equipped' : 'cobalt'}
                              size="sm"
                              shadow="xs"
                              disabled={save.controlledCharacterId === baseChar.id}
                              onClick={() => onSelectCaptain(baseChar.id)}
                            >
                              {save.controlledCharacterId === baseChar.id
                                ? 'Đang điều khiển'
                                : 'Chọn đội trưởng'}
                            </MangaButton>
                          </>
                        ) : (
                          <div className="flex w-full flex-col gap-1.5">
                            <MangaButton
                              variant="primary"
                              font="anton"
                              size="sm"
                              shadow="xs"
                              className="w-full"
                              onClick={onOpenRecruit}
                            >
                              ĐI CHIÊU MỘ (GACHA)
                            </MangaButton>
                            <p className="text-center text-[10px] font-bold text-[var(--ui-ink-muted)]">
                              Nhân vật chỉ nhận thông qua Chiêu mộ (không mở khóa bằng Xu).
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {!isPlayable && (
                    <div className="border-2 border-dashed border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] p-2.5 text-center text-[11px] font-bold text-[var(--ui-ink-muted)]">
                      Cầu thủ thuộc Học viện đối thủ Kurogane — chỉ xem hồ sơ bách khoa.
                    </div>
                  )}
                </div>
              ) : (
                /* Tab 2: RPG Profile & Relationships */
                <div className="mt-3 flex-1 space-y-2.5 text-[12px]">
                  <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-anton text-[14px] tracking-wide text-[var(--ui-primary)] uppercase">
                        Kỹ năng đặc trưng · {baseChar.skill.name}
                      </span>
                      {baseChar.skill.isPassive && (
                        <MangaTag variant="dark" size="xs">
                          Đặc tính · {baseChar.skill.categoryBadge ?? 'Nội tại'}
                        </MangaTag>
                      )}
                    </div>
                    {baseChar.skill.passiveEntries &&
                    baseChar.skill.passiveEntries.length > 0 ? (
                      <div className="mt-1.5 space-y-1">
                        <div className="text-[11px] font-black text-[var(--ui-ink)]">
                          {baseChar.skill.passiveTitle ?? 'Energize'}
                        </div>
                        <ul className="space-y-1 text-[11px] leading-snug text-[var(--ui-ink)]">
                          {baseChar.skill.passiveEntries.map((entry, idx) => (
                            <li
                              key={entry.title}
                              className="border border-[var(--ui-ink)]/20 bg-[var(--ui-surface)] px-2 py-1"
                            >
                              <span className="font-black text-[var(--ui-ink)]">
                                {idx + 1}. {entry.title}
                              </span>
                              {entry.tag && (
                                <span className="ml-1 border border-[var(--ui-ink)] bg-[var(--ui-accent)] px-1 py-0.5 text-[9px] font-black">
                                  {entry.tag}
                                </span>
                              )}
                              <span className="text-[var(--ui-ink-muted)]">
                                : {entry.description}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="mt-1 leading-relaxed font-medium text-[var(--ui-ink)]">
                        {baseChar.skill.summary}
                      </p>
                    )}
                  </div>

                  {baseChar.voiceProfile?.catchphrase && (
                    <blockquote className="border-l-4 border-[var(--ui-accent)] bg-[var(--ui-surface-soft)] px-3 py-1.5 font-bold italic text-[var(--ui-ink)]">
                      “{baseChar.voiceProfile.catchphrase}”
                    </blockquote>
                  )}

                  {baseChar.personality && (
                    <div>
                      <span className="font-black text-[var(--ui-ink)]">Tính cách: </span>
                      <span className="font-medium text-[var(--ui-ink-muted)]">
                        {baseChar.personality}
                      </span>
                    </div>
                  )}

                  {baseChar.biography && (
                    <p className="leading-relaxed font-medium text-[var(--ui-ink-muted)]">
                      {baseChar.biography}
                    </p>
                  )}

                  {baseChar.relationships && baseChar.relationships.length > 0 && (
                    <div>
                      <div className="font-anton mb-1.5 text-[13px] tracking-wide text-[var(--ui-ink)] uppercase">
                        Mối quan hệ & Cộng hưởng
                      </div>
                      <div className="space-y-1.5">
                        {baseChar.relationships.map((rel) => {
                          const target = getCharacterById(rel.targetId);
                          return (
                            <button
                              key={`${rel.targetId}_${rel.kind}`}
                              type="button"
                              onClick={() => setSelectedId(rel.targetId)}
                              className="sg-tap flex w-full cursor-pointer items-center gap-2 border-[1.5px] border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-1.5 text-left transition-colors hover:bg-[var(--ui-accent)]/25"
                            >
                              <CharacterPortrait
                                characterId={rel.targetId}
                                className="h-9 w-9 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[12px] font-black text-[var(--ui-ink)]">
                                    {target.name}
                                  </span>
                                  <MangaTag variant="primary" size="xs">
                                    {RELATIONSHIP_LABELS[rel.kind]}
                                  </MangaTag>
                                </div>
                                <div className="truncate text-[10px] font-semibold text-[var(--ui-ink-muted)]">
                                  {rel.label} · {rel.synergyHint}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </MangaCard>
      </div>
    </MangaScreenShell>
  );
}
