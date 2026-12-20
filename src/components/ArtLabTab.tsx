import { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CHARACTERS } from '../game/characters';
import {
  ART_LAB_STYLES,
  drawArtLabCharacter,
  getArtLabStyleDescriptor,
  type ArtLabStyleId,
  type ArtLabSubjectId,
} from '../game/artLabRenderer';
import {
  VECTOR_ANIMATIONS,
  VECTOR_REFERENCE_HEIGHT,
  evaluateVectorAnimation,
  mapPoseToVectorAnim,
  type VectorAnimId,
} from '../game/artLabVectorCharacter';
import { createInitialRig, triggerSquash, updatePreviewRig } from '../game/rig';
import type { ExpressionName, PoseName } from '../game/types';
import {
  STUDIO_BACKDROPS,
  computeStudioStageTransform,
  drawScaleCalibrationOverlay,
  drawStudioBackdrop,
  type StudioBackdropId,
} from '../game/vfx/vfxStudioCatalog';
import { PREVIEW_WORLD_FLOOR_Y, PREVIEW_WORLD_ORIGIN_X } from '../game/vfx/vfxPreviewDirector';
import { MangaSectionLabel } from './ui';

const ART_LAB_POSES: readonly { id: PoseName; label: string }[] = [
  { id: 'idle', label: 'Đứng' },
  { id: 'run', label: 'Chạy' },
  { id: 'jump', label: 'Nhảy' },
  { id: 'spike_windup', label: 'Lấy đà' },
  { id: 'spike_swing', label: 'Đập bóng' },
  { id: 'block', label: 'Chắn bóng' },
  { id: 'receive', label: 'Đỡ bóng' },
  { id: 'dive', label: 'Cứu bóng' },
  { id: 'serve_hit', label: 'Giao bóng' },
  { id: 'win', label: 'Ăn mừng' },
];

const ART_LAB_EXPRESSIONS: readonly { id: ExpressionName; label: string }[] = [
  { id: 'normal', label: 'Bình thường' },
  { id: 'determined', label: 'Quyết tâm' },
  { id: 'effort', label: 'Gắng sức' },
  { id: 'happy', label: 'Vui vẻ' },
  { id: 'shocked', label: 'Bất ngờ' },
];

const SUBJECT_META: readonly {
  id: ArtLabSubjectId;
  name: string;
  genderLabel: string;
  subtitle: string;
  fullSpan?: boolean;
}[] = [
  {
    id: 'nishikawa',
    name: 'Nishikawa',
    genderLabel: 'Nam · #13',
    subtitle: 'Tóc vàng nhọn · Áo ba lỗ V-neck',
  },
  {
    id: 'akira',
    name: 'Akira',
    genderLabel: 'Nữ · #1',
    subtitle: 'Wolf-cut tím · Áo tay dài sọc chéo',
  },
  {
    id: 'vector_sample',
    name: 'Mẫu Vector #01',
    genderLabel: 'Nishikawa #13 · Vector Rig · Đa Animation',
    subtitle: 'Áo ba lỗ đen-vàng #13 · Tóc vàng nhọn · Khớp bo mượt',
    fullSpan: true,
  },
];

export function ArtLabTab() {
  const [subjectId, setSubjectId] = useState<ArtLabSubjectId>('vector_sample');
  const [styleId, setStyleId] = useState<ArtLabStyleId>('baseline');
  const [pose, setPose] = useState<PoseName>('spike_swing');
  const [vectorAnimId, setVectorAnimId] = useState<VectorAnimId>('clip_spike');
  const [animPlaying, setAnimPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [expression, setExpression] = useState<ExpressionName>('determined');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [focusMode, setFocusMode] = useState<'full' | 'head'>('full');
  const [simulateMotion, setSimulateMotion] = useState<boolean>(true);
  const [backdrop, setBackdrop] = useState<StudioBackdropId>('gym_warm');
  const [matchScale1to1, setMatchScale1to1] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(2.15);
  const [showCalibration, setShowCalibration] = useState<boolean>(false);

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef(createInitialRig(0));
  const phaseLabelElRef = useRef<HTMLSpanElement | null>(null);
  const phaseBarElRef = useRef<HTMLDivElement | null>(null);

  const subjectChar = useMemo(() => {
    if (subjectId === 'vector_sample') {
      const base = ALL_CHARACTERS.find((c) => c.id === 'akira') ?? ALL_CHARACTERS[0];
      return { ...base, id: 'vector_sample', name: 'Mẫu Vector #01', heightScale: 1.0 };
    }
    return (
      ALL_CHARACTERS.find((c) => c.id === subjectId) ??
      ALL_CHARACTERS.find((c) => c.id === 'akira') ??
      ALL_CHARACTERS[0]
    );
  }, [subjectId]);

  const activeStyle = useMemo(() => getArtLabStyleDescriptor(styleId), [styleId]);

  const liveRef = useRef({
    subjectId,
    subjectChar,
    styleId,
    pose,
    vectorAnimId,
    animPlaying,
    animSpeed,
    expression,
    facing,
    focusMode,
    simulateMotion,
    backdrop,
    matchScale1to1,
    zoom,
    showCalibration,
  });
  liveRef.current = {
    subjectId,
    subjectChar,
    styleId,
    pose,
    vectorAnimId,
    animPlaying,
    animSpeed,
    expression,
    facing,
    focusMode,
    simulateMotion,
    backdrop,
    matchScale1to1,
    zoom,
    showCalibration,
  };

  useEffect(() => {
    rigRef.current = createInitialRig(0);
  }, [subjectId]);

  useEffect(() => {
    if (pose === 'jump' || pose === 'spike_windup' || pose === 'block') {
      triggerSquash(rigRef.current, 0.9, 1.12);
    } else if (pose === 'dive' || pose === 'receive') {
      triggerSquash(rigRef.current, 1.1, 0.9);
    }
  }, [pose]);

  // 60Hz Canvas 2D Art Lab stage loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let walkClock = 0;
    let vectorAnimClock = 0;
    let lastShownPhase = '';
    let lastShownPct = -1;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const s = liveRef.current;
      const isMoving = s.simulateMotion || s.pose === 'run';
      walkClock += dt * (s.pose === 'run' ? 9.2 : s.simulateMotion ? 5.2 : 1.4);
      if (s.animPlaying) {
        vectorAnimClock += dt * s.animSpeed;
      }
      const simVx = isMoving ? Math.sin(walkClock * 0.72) * 280 : 0;
      const simVy = s.pose === 'jump' || s.pose === 'block' ? Math.sin(walkClock * 1.4) * 220 : 0;

      updatePreviewRig(
        rigRef.current,
        s.pose,
        dt,
        walkClock,
        simVx,
        simVy,
        0,
        s.expression
      );

      const vectorFrame =
        s.subjectId === 'vector_sample'
          ? evaluateVectorAnimation(
              s.vectorAnimId,
              vectorAnimClock,
              s.pose === 'spike_windup' ? 'spike_windup' : undefined,
              s.simulateMotion
            )
          : undefined;

      if (vectorFrame) {
        if (phaseLabelElRef.current && vectorFrame.phaseLabel !== lastShownPhase) {
          lastShownPhase = vectorFrame.phaseLabel;
          phaseLabelElRef.current.textContent = lastShownPhase;
        }
        const pct = Math.round(vectorFrame.progress * 50) * 2;
        if (phaseBarElRef.current && pct !== lastShownPct) {
          lastShownPct = pct;
          phaseBarElRef.current.style.transform = `scaleX(${pct / 100})`;
        }
      }

      const wrap = stageWrapRef.current;
      const canvas = canvasRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.max(260, wrap.clientWidth);
        const cssH = Math.max(200, wrap.clientHeight);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const effectiveZoom = s.focusMode === 'head' && !s.matchScale1to1 ? Math.max(2.8, s.zoom * 1.45) : s.zoom;
          const baseTransform = computeStudioStageTransform(cssW, cssH, effectiveZoom, s.matchScale1to1);
          const transform =
            s.focusMode === 'head' && !s.matchScale1to1
              ? {
                  ...baseTransform,
                  floorScreenY: cssH * 0.54 + 106 * s.subjectChar.heightScale * baseTransform.scale,
                }
              : baseTransform;

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, cssW, cssH);

          // 1. Backdrop
          drawStudioBackdrop(ctx, s.backdrop, transform);

          // 2. World-space character rendering
          ctx.save();
          ctx.translate(
            transform.originScreenX - PREVIEW_WORLD_ORIGIN_X * transform.scale,
            transform.floorScreenY - PREVIEW_WORLD_FLOOR_Y * transform.scale
          );
          ctx.scale(transform.scale, transform.scale);

          const vectorLiftPx = vectorFrame
            ? vectorFrame.liftNorm * ((118 * s.subjectChar.heightScale) / VECTOR_REFERENCE_HEIGHT)
            : 0;
          const airborneLift =
            s.subjectId === 'vector_sample'
              ? vectorLiftPx
              : s.pose === 'jump' || s.pose === 'block' || s.pose === 'spike_swing'
                ? Math.max(0, Math.sin(walkClock * 0.9) * 18 + 18)
                : 0;
          const shadowScale = Math.max(0.55, 1 - airborneLift / 160);
          ctx.fillStyle =
            s.backdrop === 'dark_stage' || s.backdrop === 'checker_grid'
              ? 'rgba(0, 0, 0, 0.36)'
              : 'rgba(38, 51, 75, 0.2)';
          ctx.beginPath();
          ctx.ellipse(
            PREVIEW_WORLD_ORIGIN_X,
            PREVIEW_WORLD_FLOOR_Y + 2,
            24 * s.subjectChar.heightScale * shadowScale,
            5.5 * shadowScale,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();

          drawArtLabCharacter(
            ctx,
            s.styleId,
            s.subjectId,
            rigRef.current,
            rigRef.current.blendPose,
            s.subjectChar,
            {
              x: PREVIEW_WORLD_ORIGIN_X,
              y:
                s.subjectId === 'vector_sample'
                  ? PREVIEW_WORLD_FLOOR_Y
                  : PREVIEW_WORLD_FLOOR_Y - airborneLift,
              facing: s.facing,
              vectorFrame,
              showJointGuides: s.showCalibration && s.subjectId === 'vector_sample',
            }
          );

          ctx.restore();

          // 3. Optional scale calibration caliper overlay
          if (s.showCalibration) {
            drawScaleCalibrationOverlay(
              ctx,
              transform,
              s.subjectChar.heightScale,
              s.backdrop,
              PREVIEW_WORLD_ORIGIN_X,
              PREVIEW_WORLD_FLOOR_Y - airborneLift
            );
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
    <div
      className="grid min-h-0 flex-1 grid-cols-[192px_1fr_252px] overflow-hidden sm:grid-cols-[224px_1fr_274px] lg:grid-cols-[258px_1fr_304px]"
      data-testid="art-lab-tab"
    >
      {/* Left Column: Subject Toggle (Nishikawa / Akira) + 6 Art Styles */}
      <aside className="flex min-h-0 flex-col border-r-2 border-[var(--ui-ink)] bg-white">
        <div className="shrink-0 space-y-2 border-b-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2">
          <div className="text-[10px] font-black tracking-wide text-[var(--ui-ink)] uppercase">
            Nhân vật mẫu (3 chuẩn)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SUBJECT_META.map((sub) => {
              const active = sub.id === subjectId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  data-testid={`art-lab-subject-${sub.id}`}
                  onClick={() => setSubjectId(sub.id)}
                  className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2 py-1.5 text-left transition-colors ${
                    sub.fullSpan ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'bg-[var(--ui-primary)] text-white ui-shadow-xs'
                      : 'bg-white text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                  }`}
                >
                  <div className="truncate text-xs font-black">{sub.name}</div>
                  <div
                    className={`truncate font-mono-num text-[9px] font-bold ${
                      active ? 'text-white/85' : 'text-[var(--ui-muted)]'
                    }`}
                  >
                    {sub.genderLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sg-scroll ui-scroll-pad min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
          {ART_LAB_STYLES.map((st) => {
            const active = st.id === styleId;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`art-lab-style-${st.id}`}
                onClick={() => setStyleId(st.id)}
                className={`block w-full cursor-pointer border-2 p-2 text-left transition-all ${
                  active
                    ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] ui-shadow-xs'
                    : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/60 hover:border-[var(--ui-ink)] hover:bg-[var(--ui-surface-soft)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-black text-[var(--ui-ink)]">
                    {st.name}
                  </span>
                  {st.isBaseline && (
                    <span className="shrink-0 bg-[var(--ui-ink)] px-1 py-0.5 text-[8px] font-black text-white uppercase">
                      Gốc
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-mono-num text-[9.5px] font-bold text-[var(--ui-primary)]">
                  {st.headRatioLabel} · {st.lineStyleLabel}
                </div>
                <p className="mt-1 line-clamp-2 text-[10px] leading-snug font-medium text-[var(--ui-ink)]/80">
                  {st.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center Column: Large Single-Character Stage */}
      <section className="flex min-h-0 min-w-0 flex-col bg-[var(--ui-bg)]">
        <div ref={stageWrapRef} className="relative min-h-0 flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            data-testid="art-lab-canvas"
            className="block h-full w-full"
          />

          {/* Compact unboxed-style stage caption */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex max-w-[92%] flex-wrap items-center gap-1.5 border-2 border-[var(--ui-ink)] bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[var(--ui-ink)] ui-shadow-xs">
            <span className="font-anton text-xs tracking-wide uppercase">
              {activeStyle.name}
            </span>
            <span className="text-[var(--ui-primary)]">
              ·{' '}
              {subjectId === 'nishikawa'
                ? 'Nishikawa (#13 Nam)'
                : subjectId === 'akira'
                  ? 'Akira (#1 Nữ)'
                  : 'Mẫu Vector · Nishikawa (#13)'}
            </span>
            <span className="font-mono-num text-[var(--ui-muted)]">
              · {activeStyle.headRatioLabel} ·{' '}
              {subjectId === 'vector_sample' ? `Clip: ${vectorAnimId}` : `Pose: ${pose}`}
            </span>
          </div>
        </div>

        {/* Bottom Stage Control Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)] bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFocusMode((f) => (f === 'full' ? 'head' : 'full'))}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10px] font-black uppercase ${
                focusMode === 'head'
                  ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
              }`}
            >
              {focusMode === 'head' ? 'Cận mặt' : 'Toàn thân'}
            </button>
            <button
              type="button"
              onClick={() => setFacing((f) => (f === 1 ? -1 : 1))}
              className="cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2.5 py-1 text-[10px] font-black text-[var(--ui-ink)] uppercase hover:bg-[var(--ui-bg)]"
            >
              Hướng: {facing === 1 ? 'Phải' : 'Trái'}
            </button>
            <button
              type="button"
              onClick={() => setSimulateMotion((m) => !m)}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10px] font-black uppercase ${
                simulateMotion
                  ? 'bg-[var(--ui-primary)] text-white'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)]'
              }`}
            >
              Tóc động
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Chọn nền sân Art Lab"
              value={backdrop}
              onChange={(e) => setBackdrop(e.target.value as StudioBackdropId)}
              className="cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-1.5 py-1 text-[10px] font-extrabold text-[var(--ui-ink)]"
            >
              {STUDIO_BACKDROPS.map((b) => (
                <option key={b.id} value={b.id}>
                  Nền: {b.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowCalibration((c) => !c)}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2 py-1 text-[10px] font-extrabold uppercase ${
                showCalibration
                  ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-muted)]'
              }`}
            >
              Khung đo
            </button>

            <button
              type="button"
              onClick={() => setMatchScale1to1((m) => !m)}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2 py-1 text-[10px] font-extrabold uppercase ${
                matchScale1to1
                  ? 'bg-[var(--ui-primary)] text-white'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)]'
              }`}
            >
              1:1 Trận
            </button>

            {!matchScale1to1 && (
              <div className="flex items-center gap-1">
                <input
                  aria-label="Zoom Art Lab"
                  type="range"
                  min={0.9}
                  max={3.6}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-16 cursor-pointer accent-[var(--ui-primary)]"
                />
                <span className="font-mono-num w-9 text-right text-[10px] font-black text-[var(--ui-primary)]">
                  {zoom.toFixed(2)}x
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Right Column: Vector Animations (when active), Pose Switcher, Expressions & Specs */}
      <aside className="flex min-h-0 flex-col border-l-2 border-[var(--ui-ink)] bg-white">
        <div className="sg-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
          {subjectId === 'vector_sample' && (
            <div
              className="border-2 border-[var(--ui-ink)] bg-white"
              data-testid="art-lab-vector-anim-panel"
            >
              <MangaSectionLabel variant="dark-bar">
                Chuỗi Animation (Vector Rig)
              </MangaSectionLabel>
              <div className="space-y-2 p-2">
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    data-testid="art-lab-anim-toggle"
                    onClick={() => setAnimPlaying((p) => !p)}
                    className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10px] font-black uppercase ${
                      animPlaying
                        ? 'bg-[var(--ui-primary)] text-white'
                        : 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                    }`}
                  >
                    {animPlaying ? 'Tạm dừng' : 'Phát tiếp'}
                  </button>
                  <div className="flex items-center gap-1">
                    {([0.5, 1, 1.5] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        data-testid={`art-lab-speed-${spd}`}
                        onClick={() => setAnimSpeed(spd)}
                        className={`cursor-pointer border border-[var(--ui-ink)] px-1.5 py-0.5 font-mono-num text-[10px] font-black ${
                          animSpeed === spd
                            ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                            : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)]'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 border border-[var(--ui-ink)]/25 bg-[var(--ui-surface-soft)] p-1.5">
                  <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold">
                    <span className="text-[var(--ui-muted)] uppercase">Pha:</span>
                    <span
                      ref={phaseLabelElRef}
                      data-testid="art-lab-phase-label"
                      className="truncate font-black text-[var(--ui-primary)]"
                    >
                      Đang phát
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden border border-[var(--ui-ink)]/30 bg-white">
                    <div
                      ref={phaseBarElRef}
                      className="h-full w-full origin-left bg-[var(--ui-primary)]"
                      style={{ transform: 'scaleX(0)' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1">
                  {VECTOR_ANIMATIONS.map((clip) => {
                    const active = vectorAnimId === clip.id;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        data-testid={`art-lab-vector-anim-${clip.id}`}
                        onClick={() => {
                          setVectorAnimId(clip.id);
                          setPose(clip.poseFallback);
                          setAnimPlaying(true);
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-1.5 border-2 border-[var(--ui-ink)] px-2 py-1 text-left text-[10px] font-extrabold transition-colors ${
                          active
                            ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                            : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                        }`}
                      >
                        <span className="truncate">{clip.label}</span>
                        <span className="shrink-0 bg-[var(--ui-ink)] px-1 py-0.5 font-mono-num text-[8px] font-black text-white uppercase">
                          {clip.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Quick Pose Grid */}
          <div className="border-2 border-[var(--ui-ink)] bg-white">
            <MangaSectionLabel variant="dark-bar">Tư thế thi đấu (Pose)</MangaSectionLabel>
            <div className="grid grid-cols-2 gap-1.5 p-2">
              {ART_LAB_POSES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPose(p.id);
                    setVectorAnimId(mapPoseToVectorAnim(p.id));
                  }}
                  className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2 py-1 text-[10px] font-extrabold transition-colors ${
                    pose === p.id
                      ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                      : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Expression Selector */}
          <div className="border-2 border-[var(--ui-ink)] bg-white">
            <MangaSectionLabel variant="dark-bar">Biểu cảm khuôn mặt</MangaSectionLabel>
            <div className="grid grid-cols-2 gap-1 p-2">
              {ART_LAB_EXPRESSIONS.map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => setExpression(exp.id)}
                  className={`cursor-pointer whitespace-nowrap border border-[var(--ui-ink)] px-2 py-1 text-[10px] font-extrabold transition-colors ${
                    expression === exp.id
                      ? 'bg-[var(--ui-primary)] text-white'
                      : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                  }`}
                >
                  {exp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Style Evaluation Specs */}
          <div className="border-2 border-[var(--ui-ink)] bg-white">
            <MangaSectionLabel variant="dark-bar">Phân tích đồ họa</MangaSectionLabel>
            <div className="space-y-2 p-2.5 text-[10px] leading-relaxed">
              <div className="grid grid-cols-2 gap-1.5 font-mono-num">
                <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                  <div className="text-[9px] text-[var(--ui-muted)]">TỈ LỆ ĐẦU</div>
                  <div className="font-black text-[var(--ui-ink)]">{activeStyle.headRatioLabel}</div>
                </div>
                <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                  <div className="text-[9px] text-[var(--ui-muted)]">ĐỔ BÓNG</div>
                  <div className="truncate font-black text-[var(--ui-ink)]">{activeStyle.shadingLabel}</div>
                </div>
              </div>

              <div className="border-t border-[var(--ui-ink)]/15 pt-2">
                <div className="text-[9px] font-black tracking-wide text-[var(--ui-muted)] uppercase">
                  Đường viền & Chi tiết
                </div>
                <div className="font-bold text-[var(--ui-ink)]">{activeStyle.lineStyleLabel}</div>
              </div>

              <div className="border-t border-[var(--ui-ink)]/15 pt-2">
                <div className="text-[9px] font-black tracking-wide text-[var(--ui-muted)] uppercase">
                  Độ rõ khi vào trận (1:1)
                </div>
                <div className="font-semibold text-[var(--ui-ink)]/90">
                  {activeStyle.matchReadabilityNote}
                </div>
              </div>

              <div className="border-t border-[var(--ui-ink)]/15 pt-2">
                <div className="text-[9px] font-black tracking-wide text-[var(--ui-muted)] uppercase">
                  Hiệu năng Canvas 2D
                </div>
                <div className="font-semibold text-[var(--ui-muted)]">{activeStyle.perfNote}</div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
