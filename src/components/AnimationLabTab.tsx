import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ANIMATION_ACTIONS,
  ANIMATION_BOARDS,
  getAnimationAction,
  type AnimationActionId,
  type AnimationBoardId,
  type AnimationInterpMode,
} from '../game/animationKeyframes';
import {
  hitTestAnimationBoardSheet,
  renderAnimationBoardSheet,
  renderAnimationStage,
} from '../game/animationLabDemo';
import { getArtStyle } from '../game/artStyle';
import { ALL_CHARACTERS } from '../game/characters';
import { createInitialRig } from '../game/rig';
import type { CharacterData } from '../game/types';

type LabViewMode = 'sheet' | 'stage';

interface AnimationLabTabProps {
  character?: CharacterData;
  initialBoardId?: AnimationBoardId;
  initialViewMode?: LabViewMode;
  initialActionId?: AnimationActionId;
}

const SPEED_OPTIONS = [0.25, 0.5, 1.0] as const;

const INTERP_OPTIONS: readonly { id: AnimationInterpMode; label: string }[] = [
  { id: 'smooth_snap', label: 'Mượt + Nhịp giữ' },
  { id: 'smooth', label: 'Mượt liên tục' },
  { id: 'stepped', label: 'Từng khung' },
];

export function AnimationLabTab({
  character,
  initialBoardId = 'sheet01',
  initialViewMode = 'sheet',
  initialActionId = 'idle',
}: AnimationLabTabProps) {
  const [selectedCharId, setSelectedCharId] = useState<string>(
    character?.id ?? ALL_CHARACTERS[0]?.id ?? 'mina'
  );
  const [boardId, setBoardId] = useState<AnimationBoardId>(initialBoardId);
  const [viewMode, setViewMode] = useState<LabViewMode>(initialViewMode);
  const [actionId, setActionId] = useState<AnimationActionId>(initialActionId);
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1.0);
  const [interpMode, setInterpMode] = useState<AnimationInterpMode>('smooth_snap');
  const [manualFrameIndex0, setManualFrameIndex0] = useState<number | null>(null);
  const [activeFrameDisplay, setActiveFrameDisplay] = useState<number>(0);
  const [showBallGuide, setShowBallGuide] = useState<boolean>(true);
  const [showFloorGuide, setShowFloorGuide] = useState<boolean>(true);
  const [facing, setFacing] = useState<1 | -1>(1);
  const rigStyle = getArtStyle();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef(createInitialRig(0));
  const timeRef = useRef<number>(0);

  // Sync character prop if parent switches character inside F4
  useEffect(() => {
    if (character?.id) {
      setSelectedCharId(character.id);
    }
  }, [character?.id]);

  const activeChar = useMemo(() => {
    if (character && character.id === selectedCharId) return character;
    return ALL_CHARACTERS.find((c) => c.id === selectedCharId) ?? ALL_CHARACTERS[0];
  }, [character, selectedCharId]);

  const activeActionSpec = useMemo(() => getAnimationAction(actionId), [actionId]);

  const stateRef = useRef({
    activeChar,
    boardId,
    viewMode,
    actionId,
    playing,
    speed,
    interpMode,
    manualFrameIndex0,
    showBallGuide,
    showFloorGuide,
    facing,
    rigStyle,
  });

  stateRef.current = {
    activeChar,
    boardId,
    viewMode,
    actionId,
    playing,
    speed,
    interpMode,
    manualFrameIndex0,
    showBallGuide,
    showFloorGuide,
    facing,
    rigStyle,
  };

  // Reset stage clock when switching action
  useEffect(() => {
    timeRef.current = 0;
  }, [actionId]);

  const handleSelectAction = (nextActionId: AnimationActionId) => {
    const spec = getAnimationAction(nextActionId);
    setActionId(nextActionId);
    setBoardId(spec.boardId);
    setManualFrameIndex0(null);
    timeRef.current = 0;
  };

  const handleStepFrame = (frameIndex0: number) => {
    setPlaying(false);
    setManualFrameIndex0(frameIndex0);
    setActiveFrameDisplay(frameIndex0);
  };

  const handlePlayToggle = () => {
    setPlaying((prev) => {
      const next = !prev;
      if (next) {
        setManualFrameIndex0(null);
      }
      return next;
    });
  };

  const handleReplay = () => {
    timeRef.current = 0;
    setManualFrameIndex0(null);
    setPlaying(true);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.viewMode !== 'sheet') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const hit = hitTestAnimationBoardSheet(s.boardId, normX, normY, rect.width, rect.height);
    if (hit) {
      setActionId(hit.actionId);
      setManualFrameIndex0(hit.frameIndex0);
      setActiveFrameDisplay(hit.frameIndex0);
      setPlaying(false);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.viewMode !== 'sheet') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const hit = hitTestAnimationBoardSheet(s.boardId, normX, normY, rect.width, rect.height);
    if (hit) {
      setActionId(hit.actionId);
      setManualFrameIndex0(null);
      setPlaying(true);
      timeRef.current = 0;
      setViewMode('stage');
    }
  };

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastFrameShown = -1;

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      const canvas = canvasRef.current;

      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const cssW = Math.max(320, Math.floor(rect.width));
        const cssH = Math.max(220, Math.floor(rect.height));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          if (s.viewMode === 'sheet') {
            renderAnimationBoardSheet(ctx, s.boardId, s.activeChar, cssW, cssH, {
              showBallGuide: s.showBallGuide,
              showFloorGuide: s.showFloorGuide,
              selectedActionId: s.actionId,
              selectedFrameIndex0: s.manualFrameIndex0,
            });
          } else {
            if (s.playing && s.manualFrameIndex0 === null) {
              const spec = getAnimationAction(s.actionId);
              const totalSec = Math.max(0.1, spec.suggestedTotalMs / 1000);
              const pauseBufferSec = spec.loop ? 0 : 0.42;
              timeRef.current += rawDt * s.speed;
              if (!spec.loop && timeRef.current > totalSec + pauseBufferSec) {
                timeRef.current = 0;
              }
            }

            const meta = renderAnimationStage(
              ctx,
              s.activeChar,
              rigRef.current,
              cssW,
              cssH,
              {
                actionId: s.actionId,
                interpMode: s.interpMode,
                playing: s.playing,
                speed: s.speed,
                timeSec: timeRef.current,
                manualFrameIndex0: s.manualFrameIndex0,
                showBallGuide: s.showBallGuide,
                showFloorGuide: s.showFloorGuide,
                facing: s.facing,
              },
              rawDt
            );

            if (meta.activeFrameIndex0 !== lastFrameShown) {
              lastFrameShown = meta.activeFrameIndex0;
              setActiveFrameDisplay(meta.activeFrameIndex0);
            }
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F4F0EA] text-[var(--ui-ink)]">
      {/* Top Studio Control Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] bg-white px-3 py-1.5">
        {/* Board 01–06 Tabs */}
        <div className="flex items-center gap-1">
          {ANIMATION_BOARDS.map((b) => (
            <button
              key={b.id}
              type="button"
              data-testid={`anim-board-${b.id}`}
              onClick={() => {
                setBoardId(b.id);
                if (!b.actionIds.includes(actionId)) {
                  setActionId(b.actionIds[0]);
                }
              }}
              className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-0.5 text-[11px] font-black uppercase transition-colors ${
                boardId === b.id
                  ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                  : 'bg-[#F4F0EA] text-[var(--ui-ink)] hover:bg-[#E7E0D7]'
              }`}
              title={`${b.indexLabel} / ${b.titleVi}`}
            >
              {b.indexLabel}
            </button>
          ))}

          <div className="mx-1 h-5 w-[2px] bg-[var(--ui-ink)]/20" />

          {/* Sheet vs Stage toggle */}
          <button
            type="button"
            data-testid="anim-mode-sheet"
            onClick={() => setViewMode('sheet')}
            className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-0.5 text-[11px] font-black uppercase ${
              viewMode === 'sheet'
                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                : 'bg-white text-[var(--ui-ink)] hover:bg-[#F4F0EA]'
            }`}
          >
            Bảng 6×3
          </button>
          <button
            type="button"
            data-testid="anim-mode-stage"
            onClick={() => {
              setViewMode('stage');
              setManualFrameIndex0(null);
              setPlaying(true);
            }}
            className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-0.5 text-[11px] font-black uppercase ${
              viewMode === 'stage'
                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                : 'bg-white text-[var(--ui-ink)] hover:bg-[#F4F0EA]'
            }`}
          >
            Sân Khấu 60Hz
          </button>
        </div>

        {/* Right Quick Visual Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowBallGuide((v) => !v)}
            className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-0.5 text-[10px] font-black uppercase ${
              showBallGuide ? 'bg-[#3A2A2A] text-white' : 'bg-white text-[var(--ui-ink)]'
            }`}
          >
            Bóng căn vị trí
          </button>
          <button
            type="button"
            onClick={() => setShowFloorGuide((v) => !v)}
            className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-0.5 text-[10px] font-black uppercase ${
              showFloorGuide ? 'bg-[#3A2A2A] text-white' : 'bg-white text-[var(--ui-ink)]'
            }`}
          >
            Vạch sàn 85%
          </button>
          <span className="text-xs font-bold">Anime</span>
        </div>
      </div>

      {/* Body: Left Compact Action/Character Rail + Main Canvas Viewport */}
      <div className="grid min-h-0 flex-1 grid-cols-[198px_1fr] overflow-hidden sm:grid-cols-[224px_1fr]">
        {/* Left Sidebar */}
        <aside className="flex min-h-0 flex-col border-r-2 border-[var(--ui-ink)] bg-white">
          {/* Character Selector */}
          <div className="shrink-0 border-b-2 border-[var(--ui-ink)] bg-[#F7F3EE] p-2">
            <div className="mb-1 flex items-center justify-between text-[10px] font-black uppercase text-[#5C4B42]">
              <span>Nhân vật thử (27)</span>
              <span className="font-mono-num text-[var(--ui-primary)]">{activeChar.role}</span>
            </div>
            <select
              aria-label="Chọn nhân vật kiểm tra animation"
              value={activeChar.id}
              onChange={(e) => setSelectedCharId(e.target.value)}
              className="w-full cursor-pointer border-2 border-[var(--ui-ink)] bg-white px-2 py-1 text-xs font-extrabold text-[var(--ui-ink)]"
            >
              {ALL_CHARACTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.rarity ?? 'C'}] {c.name} ({c.role})
                </option>
              ))}
            </select>
          </div>

          {/* 18 Actions List grouped by Board */}
          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {ANIMATION_BOARDS.map((b) => (
              <div key={b.id} className="mb-2">
                <div className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#7A695E]">
                  {b.titleVi}
                </div>
                <div className="space-y-0.5">
                  {b.actionIds.map((aid) => {
                    const spec = ANIMATION_ACTIONS.find((a) => a.id === aid)!;
                    const active = actionId === aid;
                    return (
                      <button
                        key={aid}
                        type="button"
                        onClick={() => handleSelectAction(aid)}
                        className={`flex w-full cursor-pointer items-center justify-between border px-2 py-1 text-left text-[11px] font-extrabold transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-ink)] text-white'
                            : 'border-transparent bg-transparent text-[var(--ui-ink)] hover:border-[var(--ui-ink)]/30 hover:bg-[#F4F0EA]'
                        }`}
                      >
                        <span className="truncate">{spec.nameVi}</span>
                        <span
                          className={`font-mono-num ml-1 shrink-0 text-[9px] ${
                            active ? 'text-[var(--ui-accent)]' : 'text-[#7A695E]'
                          }`}
                        >
                          {spec.suggestedTotalMs}ms
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Viewport Column */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="relative min-h-0 flex-1 overflow-hidden p-2">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              onDoubleClick={handleCanvasDoubleClick}
              className="h-full w-full cursor-pointer border-2 border-[var(--ui-ink)] bg-[#E5E0DA]"
            />
          </div>

          {/* Bottom Playback / Frame Scrubber Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)] bg-white px-3 py-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {viewMode === 'stage' ? (
                <>
                  <button
                    type="button"
                    onClick={handlePlayToggle}
                    className="cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] px-2.5 py-0.5 text-[11px] font-black uppercase text-white"
                  >
                    {playing && manualFrameIndex0 === null ? 'Tạm dừng' : 'Phát 60Hz'}
                  </button>
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="cursor-pointer border-2 border-[var(--ui-ink)] bg-[#F4F0EA] px-2 py-0.5 text-[11px] font-black uppercase text-[var(--ui-ink)]"
                  >
                    Phát lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacing((f) => (f === 1 ? -1 : 1))}
                    className="cursor-pointer border-2 border-[var(--ui-ink)] bg-white px-2 py-0.5 text-[11px] font-black uppercase text-[var(--ui-ink)]"
                  >
                    Hướng: {facing === 1 ? 'Phải' : 'Trái'}
                  </button>
                </>
              ) : (
                <span className="text-[11px] font-bold text-[#6B5A52]">
                  Nhấn 1 ô để chọn khung · Nhấn đúp để mở trên Sân Khấu 60Hz
                </span>
              )}

              {/* Direct F1–F6 Step Buttons */}
              <div className="flex items-center gap-0.5">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const isCurrent =
                    manualFrameIndex0 !== null
                      ? manualFrameIndex0 === idx
                      : viewMode === 'stage' && activeFrameDisplay === idx;
                  const isContact = activeActionSpec.contactPoseFrame === idx + 1;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleStepFrame(idx)}
                      className={`font-mono-num cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-0.5 text-[11px] font-black ${
                        isCurrent
                          ? isContact
                            ? 'bg-[#D97706] text-white'
                            : 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                          : isContact
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-white text-[var(--ui-ink)] hover:bg-[#F4F0EA]'
                      }`}
                    >
                      F{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speed & Interp controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex border-2 border-[var(--ui-ink)]">
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`font-mono-num cursor-pointer border-r-2 border-[var(--ui-ink)] px-1.5 py-0.5 text-[10px] font-black last:border-r-0 ${
                      speed === sp
                        ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                        : 'bg-white text-[var(--ui-ink)]'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <select
                aria-label="Chế độ nội suy 60Hz"
                value={interpMode}
                onChange={(e) => setInterpMode(e.target.value as AnimationInterpMode)}
                className="cursor-pointer border-2 border-[var(--ui-ink)] bg-white px-2 py-0.5 text-[10px] font-black uppercase text-[var(--ui-ink)]"
              >
                {INTERP_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
