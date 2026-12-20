import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARENA_25D_ACES,
  ARENA_25D_PRESETS,
  ARENA_25D_THEMES,
  Arena25dDirector,
  DEFAULT_ARENA_25D_LAYERS,
  DEFAULT_LOD_INSPECTOR_CONFIG,
  MANHWA_CHARACTER_ROSTER,
  MANHWA_POSE_META,
  getArena25dAce,
  type Arena25dAceId,
  type Arena25dLayers,
  type Arena25dPresetId,
  type Arena25dStageMode,
  type Arena25dTelemetry,
  type Arena25dThemeId,
  type LodInspectorConfig,
  type ManhwaCharacterId,
  type ManhwaLodMode,
  type ManhwaPoseId,
} from '../game/vfx/arena25dShowcase';
import { getPrimarySoundEngine, playGlobalKiai, playGlobalUiSfx } from '../game/audio';
import { computeVelocityDeformation, getManhwaCharacterSpec } from '../game/vfx/manhwaCharacterRenderer';
import { MangaSectionLabel } from './ui';

const PLAYBACK_SPEEDS = [0.1, 0.25, 0.5, 1] as const;

const LAYER_TOGGLE_META: readonly {
  key: keyof Arena25dLayers;
  label: string;
  desc: string;
}[] = [
  { key: 'dutchTilt', label: 'Nghiêng Camera', desc: 'Dutch Tilt, Zoom & rung theo lực đập' },
  { key: 'hitStop', label: 'Hit-stop', desc: 'Khựng khung hình khoảnh khắc tay chạm bóng' },
  { key: 'impactFrame', label: 'Impact Frame', desc: 'Chớp đen trắng tương phản + tia chớp cắt' },
  { key: 'chromaticAberration', label: 'Tán sắc viền', desc: 'Tách kênh Xanh–Đỏ (RGB) ở rìa & tia sét' },
  { key: 'airRefraction', label: 'Khúc xạ khí', desc: 'Vòng bẻ cong không khí quanh điểm nổ' },
  { key: 'webtoonCutIn', label: 'Cut-in Webtoon', desc: 'Cận cảnh Manhwa mắt sáng kéo vệt khi tung chiêu' },
  { key: 'floorReflection', label: 'Phản chiếu sàn', desc: 'Bóng phản chiếu cầu thủ & cột lưới trên sân' },
  { key: 'matchHud', label: 'HUD Tỉ số', desc: 'Thanh VS, tốc độ km/h, độ cao m & Point Scored' },
];

const VELOCITY_PRESETS: readonly { label: string; vx: number; vy: number; pose?: ManhwaPoseId }[] = [
  { label: 'Đứng yên (0 / 0)', vx: 0, vy: 0 },
  { label: 'Bật nhảy (0 / -1200)', vx: 0, vy: -1200, pose: 'jump' },
  { label: 'Lao đập (900 / -850)', vx: 900, vy: -850, pose: 'spike_swing' },
  { label: 'Bay cứu (1150 / 450)', vx: 1150, vy: 450, pose: 'dive' },
];

export function Arena25dTab() {
  const [stageMode, setStageMode] = useState<Arena25dStageMode>('arena');
  const [themeId, setThemeId] = useState<Arena25dThemeId>('pro_blue_green');
  const [aceId, setAceId] = useState<Arena25dAceId>('nishikawa');
  const [presetId, setPresetId] = useState<Arena25dPresetId>('thunder_spike');
  const [layers, setLayers] = useState<Arena25dLayers>(() => ({ ...DEFAULT_ARENA_25D_LAYERS }));
  const [inspector, setInspector] = useState<LodInspectorConfig>(() => ({
    ...DEFAULT_LOD_INSPECTOR_CONFIG,
  }));

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [telemetry, setTelemetry] = useState<Arena25dTelemetry>({
    frameIndex: 0,
    timeSec: 0,
    durationSec: 3.15,
    phaseLabel: 'LẤY ĐÀ & CHUYỀN BÓNG',
    speedKmh: 119.12,
    jumpHeightM: 3.69,
    dutchAngleDeg: 0,
    isHitStop: false,
    isImpactFrame: false,
    isCutInActive: false,
  });

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const directorRef = useRef<Arena25dDirector | null>(null);
  if (!directorRef.current) {
    directorRef.current = new Arena25dDirector();
  }

  const activeAce = useMemo(() => getArena25dAce(aceId), [aceId]);
  const activeTheme = useMemo(
    () => ARENA_25D_THEMES.find((t) => t.id === themeId) ?? ARENA_25D_THEMES[0],
    [themeId]
  );
  const activeSpec = useMemo(() => getManhwaCharacterSpec(inspector.charId), [inspector.charId]);
  const activeDeform = useMemo(
    () => computeVelocityDeformation(inspector.vx, inspector.vy, 1),
    [inspector.vx, inspector.vy]
  );

  // Sync configuration to director cleanly
  useEffect(() => {
    const dir = directorRef.current;
    if (!dir) return;
    dir.setStageMode(stageMode);
    dir.configure(themeId, aceId, presetId, layers);
    dir.configureInspector(inspector);
    setTelemetry(dir.getTelemetry());
  }, [stageMode, themeId, aceId, presetId, layers, inspector]);

  const liveRef = useRef({ isPlaying, loopEnabled, speed });
  liveRef.current = { isPlaying, loopEnabled, speed };
  const needsRenderRef = useRef(true);

  useEffect(() => {
    needsRenderRef.current = true;
  }, [stageMode, themeId, aceId, presetId, layers, inspector]);

  const stepSingleFrame = () => {
    setIsPlaying(false);
    const dir = directorRef.current;
    if (!dir) return;
    const tel = dir.step(1 / 60, liveRef.current.loopEnabled);
    needsRenderRef.current = true;
    setTelemetry(tel);
  };

  const handleReplay = () => {
    const dir = directorRef.current;
    if (!dir) return;
    dir.reset();
    needsRenderRef.current = true;
    setIsPlaying(true);
    setTelemetry(dir.getTelemetry());
    playGlobalUiSfx('confirm');
  };

  const handleTriggerCutIn = () => {
    const dir = directorRef.current;
    if (!dir) return;
    setStageMode('arena');
    setLayers((prev) => (prev.webtoonCutIn ? prev : { ...prev, webtoonCutIn: true }));
    dir.triggerCutInNow();
    needsRenderRef.current = true;
    setIsPlaying(true);
    // Audible preview of Thunder Spike + Ace Formant Kiai (respects global Mute & Mixer)
    const sound = getPrimarySoundEngine();
    if (sound) {
      sound.unlock();
      sound.playThunderSpike(640, 1.0);
    }
    playGlobalKiai(aceId, 'spike_extreme', { force: true, rarity: 'S+', intensity: 1.08 });
  };

  // Studio keyboard shortcuts: Space (Play/Pause), . / ArrowRight (+1F), R (Replay)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === '.' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepSingleFrame();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReplay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Fixed 60Hz timestep simulation + crisp DPR Canvas 2D render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    let hudSyncCounter = 0;
    const FIXED_DT = 1 / 60;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const dir = directorRef.current;
      if (dir) {
        const { isPlaying: playing, loopEnabled: loop, speed: spd } = liveRef.current;
        if (playing) {
          acc += rawDt * spd;
          let safety = 0;
          while (acc >= FIXED_DT && safety < 5) {
            dir.step(FIXED_DT, loop);
            acc -= FIXED_DT;
            safety++;
            needsRenderRef.current = true;
          }
          hudSyncCounter++;
          if (hudSyncCounter >= 3) {
            hudSyncCounter = 0;
            setTelemetry(dir.getTelemetry());
          }
        }

        const wrap = stageWrapRef.current;
        const canvas = canvasRef.current;
        if (wrap && canvas) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const cssW = Math.max(280, wrap.clientWidth);
          const cssH = Math.max(180, wrap.clientHeight);
          const targetW = Math.round(cssW * dpr);
          const targetH = Math.round(cssH * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
            needsRenderRef.current = true;
          }
          if (needsRenderRef.current) {
            needsRenderRef.current = false;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.scale(dpr, dpr);
              dir.render(ctx, cssW, cssH);
              ctx.restore();
            }
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toggleLayer = (key: keyof Arena25dLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateInspector = (patch: Partial<LodInspectorConfig>) => {
    setInspector((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div
      className="grid min-h-0 flex-1 grid-cols-[192px_1fr_244px] overflow-hidden sm:grid-cols-[224px_1fr_268px] lg:grid-cols-[256px_1fr_296px]"
      data-testid="arena-25d-tab"
    >
      {/* Left Column: Contextual controls for Arena 2.5D OR 6-Player JSON & 7 Pose selector for LOD Lab */}
      <aside className="flex min-h-0 flex-col border-r-2 border-[var(--ui-ink)] bg-white">
        <div className="sg-scroll ui-scroll-pad min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2">
          {stageMode === 'arena' ? (
            <>
              {/* 3 Switchable 2.5D Arenas */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Bối cảnh sân 2.5D (3)</MangaSectionLabel>
                <div className="space-y-1 p-1.5">
                  {ARENA_25D_THEMES.map((t) => {
                    const active = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`arena-theme-${t.id}`}
                        onClick={() => setThemeId(t.id)}
                        className={`block w-full cursor-pointer border-2 px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] ui-shadow-xs'
                            : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/70 hover:border-[var(--ui-ink)]'
                        }`}
                      >
                        <div className="truncate text-[11px] font-black text-[var(--ui-ink)]">{t.label}</div>
                        <div className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug font-medium text-[var(--ui-ink)]/75">
                          {t.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Featured Aces */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Chủ công mẫu (S+)</MangaSectionLabel>
                <div className="grid grid-cols-1 gap-1 p-1.5">
                  {ARENA_25D_ACES.map((ace) => {
                    const active = ace.id === aceId;
                    return (
                      <button
                        key={ace.id}
                        type="button"
                        data-testid={`arena-ace-${ace.id}`}
                        onClick={() => setAceId(ace.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-1.5 border-2 px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-primary)] text-white ui-shadow-xs'
                            : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/70 text-[var(--ui-ink)] hover:border-[var(--ui-ink)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-black">
                            #{ace.number} {ace.name}
                          </div>
                          <div
                            className={`truncate text-[9px] font-bold ${
                              active ? 'text-white/85' : 'text-[var(--ui-muted)]'
                            }`}
                          >
                            {ace.skillSubtitle}
                          </div>
                        </div>
                        <span
                          className="h-4 w-4 shrink-0 border-2 border-[var(--ui-ink)]"
                          style={{ backgroundColor: ace.palette.energyMain }}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Action Presets */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Kịch bản trình diễn</MangaSectionLabel>
                <div className="space-y-1 p-1.5">
                  {ARENA_25D_PRESETS.map((p) => {
                    const active = p.id === presetId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`arena-preset-${p.id}`}
                        onClick={() => setPresetId(p.id)}
                        className={`block w-full cursor-pointer border-2 px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] ui-shadow-xs'
                            : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/70 hover:border-[var(--ui-ink)]'
                        }`}
                      >
                        <div className="truncate text-[11px] font-black text-[var(--ui-ink)]">{p.label}</div>
                        <div className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug font-medium text-[var(--ui-ink)]/75">
                          {p.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* 6 Standard JSON Roster Characters */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">6 Cầu thủ JSON chuẩn</MangaSectionLabel>
                <div className="grid grid-cols-1 gap-1 p-1.5">
                  {MANHWA_CHARACTER_ROSTER.map((charSpec) => {
                    const active = charSpec.id === inspector.charId;
                    return (
                      <button
                        key={charSpec.id}
                        type="button"
                        data-testid={`lod-char-${charSpec.id}`}
                        onClick={() => updateInspector({ charId: charSpec.id as ManhwaCharacterId })}
                        className={`flex w-full cursor-pointer items-center justify-between gap-1.5 border-2 px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-primary)] text-white ui-shadow-xs'
                            : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/70 text-[var(--ui-ink)] hover:border-[var(--ui-ink)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-black">
                            #{charSpec.number} {charSpec.name}
                          </div>
                          <div
                            className={`truncate text-[9px] font-bold ${
                              active ? 'text-white/85' : 'text-[var(--ui-muted)]'
                            }`}
                          >
                            {charSpec.team} · {charSpec.proportions.totalHeightH.toFixed(2)}H
                          </div>
                        </div>
                        <span
                          className="h-4 w-4 shrink-0 border-2 border-[var(--ui-ink)]"
                          style={{ backgroundColor: charSpec.palette.auraGlow }}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 7 Athletic Poses */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Tư thế giải phẫu (7 Pose)</MangaSectionLabel>
                <div className="space-y-1 p-1.5">
                  {MANHWA_POSE_META.map((pose) => {
                    const active = pose.id === inspector.pose;
                    return (
                      <button
                        key={pose.id}
                        type="button"
                        data-testid={`lod-pose-${pose.id}`}
                        onClick={() => updateInspector({ pose: pose.id })}
                        className={`block w-full cursor-pointer border-2 px-2 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-accent)] ui-shadow-xs'
                            : 'border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)]/70 hover:border-[var(--ui-ink)]'
                        }`}
                      >
                        <div className="truncate text-[11px] font-black text-[var(--ui-ink)]">{pose.label}</div>
                        <div className="mt-0.5 truncate text-[9px] font-medium text-[var(--ui-ink)]/75">
                          {pose.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Center Column: Top Stage Mode Switcher + 16:9 Canvas Stage + Playback Bar */}
      <section className="flex min-h-0 min-w-0 flex-col bg-[#0B0F1A]">
        {/* Stage View Switcher Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] bg-white px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="arena-stage-mode-arena"
              onClick={() => setStageMode('arena')}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10.5px] font-black uppercase transition-colors ${
                stageMode === 'arena'
                  ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)] ui-shadow-xs'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
              }`}
            >
              Sân đấu 2.5D
            </button>
            <button
              type="button"
              data-testid="arena-stage-mode-lod"
              onClick={() => setStageMode('lod_lab')}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10.5px] font-black uppercase transition-colors ${
                stageMode === 'lod_lab'
                  ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)] ui-shadow-xs'
                  : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
              }`}
            >
              Soi Nhân vật LOD
            </button>
          </div>

          <div className="hidden truncate text-[10px] font-bold text-[var(--ui-muted)] sm:block">
            {stageMode === 'arena'
              ? '6 cầu thủ JSON · Flat-shaded mượt, viền mảnh nhẹ, mặt trống, đầy đủ đồng phục & phụ kiện'
              : `Style Lab · ${activeSpec.name} (${inspector.lodMode}) · ${activeSpec.proportions.totalHeightH.toFixed(2)}H`}
          </div>
        </div>

        <div ref={stageWrapRef} className="relative min-h-0 flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            data-testid="arena-25d-canvas"
            className="block h-full w-full"
          />

          {/* Compact non-blocking phase indicator in bottom-left */}
          <div className="pointer-events-none absolute bottom-2 left-2.5 flex items-center gap-2 border-2 border-[var(--ui-ink)] bg-white/95 px-2.5 py-1 text-[10px] font-black text-[var(--ui-ink)] ui-shadow-xs">
            <span className="font-anton tracking-wide uppercase">
              {stageMode === 'arena' ? activeTheme.label : `#${activeSpec.number} ${activeSpec.name}`}
            </span>
            <span className="text-[var(--ui-primary)]">· {telemetry.phaseLabel}</span>
            <span className="font-mono-num text-[var(--ui-muted)]">
              F{telemetry.frameIndex} ({telemetry.timeSec.toFixed(2)}s)
            </span>
          </div>
        </div>

        {/* Bottom Playback & Slow-mo Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)] bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10px] font-black uppercase ${
                isPlaying
                  ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                  : 'bg-[var(--ui-primary)] text-white'
              }`}
            >
              {isPlaying ? 'Tạm dừng' : 'Phát'}
            </button>
            <button
              type="button"
              onClick={stepSingleFrame}
              className="cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2 py-1 text-[10px] font-black text-[var(--ui-ink)] uppercase hover:bg-[var(--ui-bg)]"
            >
              +1F
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2 py-1 text-[10px] font-black text-[var(--ui-ink)] uppercase hover:bg-[var(--ui-bg)]"
            >
              Phát lại
            </button>
            {stageMode === 'arena' ? (
              <>
                <button
                  type="button"
                  onClick={() => setLoopEnabled((l) => !l)}
                  className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2 py-1 text-[10px] font-black uppercase ${
                    loopEnabled
                      ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                      : 'bg-[var(--ui-surface-soft)] text-[var(--ui-muted)]'
                  }`}
                >
                  Lặp
                </button>
                <button
                  type="button"
                  onClick={handleTriggerCutIn}
                  className="cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] bg-[var(--ui-primary)] px-2.5 py-1 text-[10px] font-black text-white uppercase hover:opacity-90"
                >
                  Kích Cut-in
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="lod-auto-wave-btn"
                onClick={() => updateInspector({ autoOscillateVelocity: !inspector.autoOscillateVelocity })}
                className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[10px] font-black uppercase ${
                  inspector.autoOscillateVelocity
                    ? 'bg-[var(--ui-primary)] text-white'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                {inspector.autoOscillateVelocity ? 'Đang rung Lò xo' : 'Thử Lò xo tự động'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[9.5px] font-black text-[var(--ui-muted)] uppercase">Tốc độ</span>
            {PLAYBACK_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`font-mono-num cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-1.5 py-1 text-[10px] font-black ${
                  speed === s
                    ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                    : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right Column: Contextual VFX Layer Toggles (Arena) OR LOD & Vx/Vy Controls (LOD Lab) */}
      <aside className="flex min-h-0 flex-col border-l-2 border-[var(--ui-ink)] bg-white">
        <div className="sg-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
          {stageMode === 'arena' ? (
            <>
              {/* 8 Independent Camera & VFX Layer Toggles */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel
                  variant="dark-bar"
                  right={
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setLayers({ ...DEFAULT_ARENA_25D_LAYERS })}
                        className="cursor-pointer bg-[var(--ui-accent)] px-1.5 py-0.5 text-[9px] font-black text-[var(--ui-ink)] uppercase"
                      >
                        Bật hết
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLayers({
                            dutchTilt: false,
                            hitStop: false,
                            impactFrame: false,
                            chromaticAberration: false,
                            airRefraction: false,
                            webtoonCutIn: false,
                            floorReflection: true,
                            matchHud: false,
                          })
                        }
                        className="cursor-pointer bg-white/15 px-1.5 py-0.5 text-[9px] font-black text-white uppercase hover:bg-white/25"
                      >
                        Sân gốc
                      </button>
                    </div>
                  }
                >
                  Lớp Camera & VFX
                </MangaSectionLabel>

                <div className="space-y-1 p-2">
                  {LAYER_TOGGLE_META.map((item) => {
                    const enabled = layers[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`arena-layer-${item.key}`}
                        onClick={() => toggleLayer(item.key)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 border-2 px-2 py-1.5 text-left transition-colors ${
                          enabled
                            ? 'border-[var(--ui-ink)] bg-[var(--ui-surface-soft)]'
                            : 'border-[var(--ui-ink)]/20 bg-white opacity-65 hover:opacity-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[10.5px] font-black text-[var(--ui-ink)]">
                            {item.label}
                          </div>
                          <div className="truncate text-[9px] font-medium text-[var(--ui-muted)]">
                            {item.desc}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 border border-[var(--ui-ink)] px-1.5 py-0.5 font-mono-num text-[9px] font-black uppercase ${
                            enabled
                              ? 'bg-[var(--ui-primary)] text-white'
                              : 'bg-[var(--ui-bg)] text-[var(--ui-muted)]'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Readout & Visual Breakdown */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Thông số & Định hướng</MangaSectionLabel>
                <div className="space-y-2 p-2.5 text-[10px] leading-relaxed">
                  <div className="grid grid-cols-2 gap-1.5 font-mono-num">
                    <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                      <div className="text-[8.5px] font-bold text-[var(--ui-muted)]">TỐC ĐỘ BÓNG</div>
                      <div className="font-black text-[var(--ui-ink)]">{telemetry.speedKmh.toFixed(2)} km/h</div>
                    </div>
                    <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                      <div className="text-[8.5px] font-bold text-[var(--ui-muted)]">ĐỘ CAO / NGHIÊNG</div>
                      <div className="font-black text-[var(--ui-ink)]">
                        {telemetry.jumpHeightM.toFixed(2)}m · {telemetry.dutchAngleDeg}°
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--ui-ink)]/15 pt-2">
                    <div className="text-[9px] font-black text-[var(--ui-muted)] uppercase">
                      Tạo hình cầu thủ trên sân (GAMEPLAY)
                    </div>
                    <div className="font-semibold text-[var(--ui-ink)]/90">
                      Mặt trống hoàn toàn, viền đen mảnh nhẹ, khớp tay/chân nối mượt, áo có tay + sọc hông + số áo + băng gối + giày thể thao chi tiết.
                    </div>
                  </div>

                  <div className="border-t border-[var(--ui-ink)]/15 pt-2">
                    <div className="text-[9px] font-black text-[var(--ui-muted)] uppercase">
                      Cut-in Webtoon ({activeAce.name})
                    </div>
                    <div className="font-semibold text-[var(--ui-ink)]/90">
                      Viền màu vùng sáng kết hợp Cel + Soft gradient, mắt sáng kéo vệt dài, 100% vẽ vector Canvas 2D 60fps.
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* LOD Switcher: GAMEPLAY vs PORTRAIT */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Chế độ Render (LOD)</MangaSectionLabel>
                <div className="space-y-2 p-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['GAMEPLAY', 'PORTRAIT'] as readonly ManhwaLodMode[]).map((mode) => {
                      const active = inspector.lodMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`lod-mode-${mode}`}
                          onClick={() => updateInspector({ lodMode: mode })}
                          className={`cursor-pointer whitespace-nowrap border-2 border-[var(--ui-ink)] px-2 py-1.5 text-[10.5px] font-black uppercase transition-colors ${
                            active
                              ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                              : 'bg-[var(--ui-surface-soft)] text-[var(--ui-muted)] hover:text-[var(--ui-ink)]'
                          }`}
                        >
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                  <div className="border border-[var(--ui-ink)]/15 bg-[var(--ui-surface-soft)] p-2 text-[9.5px] leading-snug font-medium text-[var(--ui-ink)]/85">
                    {inspector.lodMode === 'GAMEPLAY'
                      ? 'GAMEPLAY: Chuẩn ảnh mẫu — mặt trống hoàn toàn, viền đen mảnh nhẹ, áo tay ngắn + sọc hông + số áo + băng gối + giày chi tiết.'
                      : 'PORTRAIT: Giữ nguyên tạo hình mượt kèm mắt xếch gradient dọc, mày chau, mũi & miệng để soi cận cảnh.'}
                  </div>
                </div>
              </div>

              {/* Velocity Sliders Vx / Vy */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel
                  variant="dark-bar"
                  right={
                    <button
                      type="button"
                      onClick={() => updateInspector({ vx: 0, vy: 0, autoOscillateVelocity: false })}
                      className="cursor-pointer bg-white/15 px-1.5 py-0.5 text-[9px] font-black text-white uppercase hover:bg-white/25"
                    >
                      Về 0
                    </button>
                  }
                >
                  Vector Vận Tốc (Vx / Vy)
                </MangaSectionLabel>
                <div className="space-y-2.5 p-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] font-black">
                      <label htmlFor="lod-vx-slider" className="text-[var(--ui-ink)]">
                        Vận tốc ngang Vx
                      </label>
                      <span className="font-mono-num text-[var(--ui-primary)]">{inspector.vx}</span>
                    </div>
                    <input
                      id="lod-vx-slider"
                      data-testid="lod-vx-slider"
                      type="range"
                      min={-1200}
                      max={1200}
                      step={20}
                      value={inspector.vx}
                      onChange={(e) =>
                        updateInspector({
                          vx: Number(e.target.value),
                          autoOscillateVelocity: false,
                        })
                      }
                      className="w-full cursor-pointer accent-[var(--ui-primary)]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] font-black">
                      <label htmlFor="lod-vy-slider" className="text-[var(--ui-ink)]">
                        Vận tốc dọc Vy
                      </label>
                      <span className="font-mono-num text-[var(--ui-primary)]">{inspector.vy}</span>
                    </div>
                    <input
                      id="lod-vy-slider"
                      data-testid="lod-vy-slider"
                      type="range"
                      min={-1400}
                      max={1400}
                      step={20}
                      value={inspector.vy}
                      onChange={(e) =>
                        updateInspector({
                          vy: Number(e.target.value),
                          autoOscillateVelocity: false,
                        })
                      }
                      className="w-full cursor-pointer accent-[var(--ui-primary)]"
                    />
                  </div>

                  {/* Quick Velocity Presets */}
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    {VELOCITY_PRESETS.map((vp) => (
                      <button
                        key={vp.label}
                        type="button"
                        onClick={() =>
                          updateInspector({
                            vx: vp.vx,
                            vy: vp.vy,
                            autoOscillateVelocity: false,
                            ...(vp.pose ? { pose: vp.pose } : {}),
                          })
                        }
                        className="cursor-pointer truncate border border-[var(--ui-ink)]/35 bg-[var(--ui-surface-soft)] px-1.5 py-1 text-[9px] font-bold text-[var(--ui-ink)] hover:border-[var(--ui-ink)] hover:bg-[var(--ui-accent)]"
                      >
                        {vp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Technical Inspection Toggles */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Kiểm tra Giải phẫu & Hiệu ứng</MangaSectionLabel>
                <div className="space-y-1 p-2">
                  {[
                    {
                      id: 'eyeTrailEnabled' as const,
                      label: 'Vệt sáng mắt (eyeTrail)',
                      desc: 'Kéo vệt năng lượng khi bật nhảy / đập',
                      value: inspector.eyeTrailEnabled,
                    },
                    {
                      id: 'showProportionOverlay' as const,
                      label: 'Thước tỷ lệ 7.4H',
                      desc: 'Vạch 0H..7.4H · Chân 52% · Vai 2.1H / Eo 1.1H',
                      value: inspector.showProportionOverlay,
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`lod-toggle-${item.id}`}
                      onClick={() => updateInspector({ [item.id]: !item.value })}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 border-2 px-2 py-1.5 text-left transition-colors ${
                        item.value
                          ? 'border-[var(--ui-ink)] bg-[var(--ui-surface-soft)]'
                          : 'border-[var(--ui-ink)]/20 bg-white opacity-65 hover:opacity-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-black text-[var(--ui-ink)]">{item.label}</div>
                        <div className="truncate text-[9px] font-medium text-[var(--ui-muted)]">{item.desc}</div>
                      </div>
                      <span
                        className={`shrink-0 border border-[var(--ui-ink)] px-1.5 py-0.5 font-mono-num text-[9px] font-black uppercase ${
                          item.value
                            ? 'bg-[var(--ui-primary)] text-white'
                            : 'bg-[var(--ui-bg)] text-[var(--ui-muted)]'
                        }`}
                      >
                        {item.value ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ))}

                  <button
                    type="button"
                    data-testid="lod-toggle-chromatic"
                    onClick={() => toggleLayer('chromaticAberration')}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 border-2 px-2 py-1.5 text-left transition-colors ${
                      layers.chromaticAberration
                        ? 'border-[var(--ui-ink)] bg-[var(--ui-surface-soft)]'
                        : 'border-[var(--ui-ink)]/20 bg-white opacity-65 hover:opacity-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[10.5px] font-black text-[var(--ui-ink)]">Tán sắc vệt mắt</div>
                      <div className="truncate text-[9px] font-medium text-[var(--ui-muted)]">
                        Tách kênh Xanh–Đỏ trên vệt sáng mắt
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border border-[var(--ui-ink)] px-1.5 py-0.5 font-mono-num text-[9px] font-black uppercase ${
                        layers.chromaticAberration
                          ? 'bg-[var(--ui-primary)] text-white'
                          : 'bg-[var(--ui-bg)] text-[var(--ui-muted)]'
                      }`}
                    >
                      {layers.chromaticAberration ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Anatomy & Transform Telemetry */}
              <div className="border-2 border-[var(--ui-ink)] bg-white">
                <MangaSectionLabel variant="dark-bar">Chỉ số JSON & Biến dạng</MangaSectionLabel>
                <div className="grid grid-cols-2 gap-1.5 p-2 font-mono-num text-[9.5px]">
                  <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                    <div className="text-[8px] font-bold text-[var(--ui-muted)]">TỔNG CAO / CHÂN</div>
                    <div className="font-black text-[var(--ui-ink)]">
                      {activeSpec.proportions.totalHeightH.toFixed(2)}H ·{' '}
                      {(activeSpec.proportions.legRatio * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                    <div className="text-[8px] font-bold text-[var(--ui-muted)]">VAI / EO</div>
                    <div className="font-black text-[var(--ui-ink)]">
                      {activeSpec.proportions.shoulderWidthH.toFixed(2)}H /{' '}
                      {activeSpec.proportions.waistWidthH.toFixed(2)}H
                    </div>
                  </div>
                  <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                    <div className="text-[8px] font-bold text-[var(--ui-muted)]">STRETCH</div>
                    <div className="font-black text-[var(--ui-ink)]">
                      {(activeDeform.stretch * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-[var(--ui-surface-soft)] px-1.5 py-1">
                    <div className="text-[8px] font-bold text-[var(--ui-muted)]">MOTION SKEW X</div>
                    <div className="font-black text-[var(--ui-ink)]">{activeDeform.skewX.toFixed(3)}</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
