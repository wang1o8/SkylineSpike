import { useEffect, useRef, useState } from 'react';
import { getPrimarySoundEngine, playGlobalKiai, playGlobalUiSfx } from '../game/audio';
import { AUDIO_CONFIG } from '../game/audioConfig';
import { getCharacterById } from '../game/characters';
import { drawCharacter } from '../game/characterRenderer';
import { CONFIG } from '../game/config';
import {
  getArtQualityPreset,
  setArtQualityPreset,
  subscribeArtQuality,
  type ArtQualityPreset,
} from '../game/realisticRenderer';
import {
  TOUCH_MODE_LABELS,
  applyMobilePreset,
  getActiveTouchControlMode,
  getModeProfiles,
  resetMobileLayoutToDefault,
  switchTouchControlMode,
  syncTopLevelFromActiveMode,
} from '../game/mobileControls';
import {
  MultiplayerClient,
  fetchMultiplayerServerStatus,
  type MultiplayerClientState,
  type MultiplayerServerStatusResponse,
} from '../game/multiplayer/client';
import {
  PC_CONTROL_PRESET_LIST,
  getPcActionLabel,
  getPcActionMeta,
  resolveBeginnerMode,
  sanitizePcControlPreset,
} from '../game/pcControls';
import { createInitialRig, updatePreviewRig } from '../game/rig';
import type {
  AutoControlSlotId,
  BasicControlSlotId,
  DetailedControlSlotId,
  Difficulty,
  GameSettings,
  MobileModeLayoutProfile,
  PcControlPresetId,
  TouchControlMode,
  TouchMovementStyle,
} from '../game/types';
import { PwaInstallHint } from './PwaInstallHint';
import {
  MangaButton,
  MangaCard,
  MangaScreenShell,
  MangaSectionLabel,
  MangaTag,
  MangaTopHeader,
  ResourceBar,
} from './ui';

interface SettingsOverlayProps {
  settings: GameSettings;
  saveVersion: number;
  coins: number;
  gems: number;
  recruitTickets?: number;
  specialTickets?: number;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  canInstallPwa: boolean;
  isTouchActive?: boolean;
  zIndexClass?: string;
  hasDebugFeature?: boolean;
  f3DebugEnabled?: boolean;
  onToggleF3Debug?: () => void;
  onOpenF4Preview?: () => void;
  onToggleFullscreen: () => void;
  onInstallPwa: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onOpenMobileLayoutEditor: () => void;
  onOpenTouchOnboarding?: () => void;
  onUploadSave: () => void;
  uploadingSave: boolean;
  uploadNotice: string;
  onResetSave: () => void;
  onBack: () => void;
}

export function SettingsOverlay({
  settings,
  saveVersion,
  coins,
  gems,
  recruitTickets,
  specialTickets,
  isFullscreen,
  fullscreenSupported,
  canInstallPwa,
  isTouchActive = false,
  zIndexClass = 'z-30',
  hasDebugFeature = false,
  f3DebugEnabled = false,
  onToggleF3Debug,
  onOpenF4Preview,
  onToggleFullscreen,
  onInstallPwa,
  onUpdateSettings,
  onOpenMobileLayoutEditor,
  onOpenTouchOnboarding,
  onUploadSave,
  uploadingSave,
  uploadNotice,
  onResetSave,
  onBack,
}: SettingsOverlayProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [showAdvancedRemap, setShowAdvancedRemap] = useState(false);
  const [artQuality, setArtQualityState] = useState<ArtQualityPreset>(() => getArtQualityPreset());
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRigRef = useRef(createInitialRig(0.4));
  const [serverStatus, setServerStatus] = useState<MultiplayerServerStatusResponse | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const [wsState, setWsState] = useState<MultiplayerClientState | null>(null);
  const wsClientRef = useRef<MultiplayerClient | null>(null);

  useEffect(() => {
    const unsubQuality = subscribeArtQuality((next) => setArtQualityState(next));
    return () => {
      unsubQuality();
    };
  }, []);

  // Live lightweight rig preview for Settings -> Art Style switcher (Hana)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewChar = getCharacterById('hana');
    const rig = previewRigRef.current;
    const cssW = 104;
    const cssH = 128;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      updatePreviewRig(rig, 'idle', dt, 0, 0, 0, 0, 'determined');

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Clean manga court studio backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, cssH);
      bg.addColorStop(0, '#EAF4FF');
      bg.addColorStop(0.76, '#D6E9FF');
      bg.addColorStop(1, '#BDD9FF');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle floor horizon line
      ctx.fillStyle = 'rgba(20, 16, 26, 0.12)';
      ctx.fillRect(0, cssH - 22, cssW, 22);

      ctx.save();
      ctx.translate(cssW * 0.5, cssH - 12);
      ctx.scale(0.84, 0.84);
      drawCharacter(ctx, rig, rig.blendPose, previewChar, {
        x: 0,
        y: 0,
        facing: 1,
        drawGroundShadow: true,
      });
      ctx.restore();
      ctx.restore();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [artQuality]);

  useEffect(() => {
    let active = true;
    setCheckingServer(true);
    fetchMultiplayerServerStatus().then((status) => {
      if (!active) return;
      setServerStatus(status);
      setCheckingServer(false);
    });
    return () => {
      active = false;
      if (wsClientRef.current) {
        wsClientRef.current.disconnect();
        wsClientRef.current = null;
      }
    };
  }, []);

  const handleTestWebSocket = () => {
    setCheckingServer(true);
    fetchMultiplayerServerStatus().then((status) => {
      setServerStatus(status);
      setCheckingServer(false);
    });

    if (wsClientRef.current) {
      const cur = wsClientRef.current.getState();
      if (cur.connectionState === 'connected' || cur.connectionState === 'connecting') {
        wsClientRef.current.sendPing();
        return;
      }
      wsClientRef.current.connect();
      return;
    }

    const client = new MultiplayerClient();
    wsClientRef.current = client;
    client.onStateChange((next) => {
      setWsState(next);
    });
    client.connect();
  };

  const handleDisconnectWebSocket = () => {
    if (wsClientRef.current) {
      wsClientRef.current.disconnect();
    }
  };

  const mc = settings.mobileControls;
  const activeMode: TouchControlMode = getActiveTouchControlMode(mc);
  const profiles = getModeProfiles(mc);
  const activeProfile =
    activeMode === 'detailed'
      ? profiles.detailed
      : activeMode === 'auto'
        ? profiles.auto
        : profiles.basic;
  const isLeftHanded = activeProfile.handedness === 'left';
  const movementStyle: TouchMovementStyle =
    mc.movementStyle === 'joystick'
      ? 'joystick'
      : mc.movementStyle === 'slider'
        ? 'slider'
        : 'buttons';
  const beginnerModeActive = resolveBeginnerMode(settings.beginnerMode, isTouchActive);
  const activePcPreset: PcControlPresetId = sanitizePcControlPreset(settings.pcControlPreset);

  const patchActiveModeProfile = (
    partial: Partial<Pick<MobileModeLayoutProfile, 'opacity' | 'buttonScale' | 'joystickSize'>>
  ) => {
    const nextProfiles =
      activeMode === 'detailed'
        ? {
            ...profiles,
            detailed: {
              ...profiles.detailed,
              ...partial,
            } as MobileModeLayoutProfile<DetailedControlSlotId>,
          }
        : activeMode === 'auto'
          ? {
              ...profiles,
              auto: {
                ...profiles.auto,
                ...partial,
              } as MobileModeLayoutProfile<AutoControlSlotId>,
            }
          : {
              ...profiles,
              basic: {
                ...profiles.basic,
                ...partial,
              } as MobileModeLayoutProfile<BasicControlSlotId>,
            };
    onUpdateSettings({
      mobileControls: syncTopLevelFromActiveMode({
        ...mc,
        modeProfiles: nextProfiles,
      }),
    });
  };

  return (
    <MangaScreenShell ariaLabel="Cài đặt trò chơi" zIndexClass={zIndexClass}>
      <MangaTopHeader
        title="Cài đặt"
        onBack={onBack}
        right={
          <ResourceBar
            gems={gems}
            recruitTickets={recruitTickets ?? 0}
            specialTickets={specialTickets ?? 0}
            coins={coins}
            compact
          />
        }
      />

      {/* 2-Column Responsive Layout matching 16-settings.png with uniform dark section header bars */}
      <div className="sg-scroll ui-scroll-pad grid min-h-0 flex-1 grid-cols-1 content-start gap-3 overflow-y-auto px-3 py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] land:grid-cols-2 short:gap-2 short:px-2 short:py-1.5">
        {/* LEFT COLUMN: Audio, Gameplay & Display, Visual Style, Online & Save */}
        <div className="flex flex-col gap-3 short:gap-2">
          {/* Card 1: Multi-Bus Audio Mixer (Tone.js + ZzFX + Formant Kiai) */}
          <MangaCard
            variant="white"
            shadow="sm"
            data-testid="settings-audio-mixer-card"
            className="overflow-hidden"
          >
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <span className="font-mono-num text-[10px] font-bold tracking-wide text-white/80">
                  {settings.muted ? 'TẮT TIẾNG' : `${Math.round(settings.volume * 100)}%`}
                </span>
              }
            >
              Âm thanh &amp; Giọng Kiai
            </MangaSectionLabel>
            <div className="flex flex-col gap-2.5 p-3">
              {/* Master Volume */}
              <div>
                <div className="sg-sub flex items-center justify-between font-bold text-[var(--ui-ink)]">
                  <label htmlFor="volume-slider">Âm lượng tổng (Master)</label>
                  <span className="font-mono-num font-black text-[var(--ui-primary)]">
                    {Math.round(settings.volume * 100)}%
                  </span>
                </div>
                <input
                  id="volume-slider"
                  data-testid="slider-master-volume"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.volume * 100)}
                  onChange={(e) => {
                    onUpdateSettings({ volume: Number(e.target.value) / 100 });
                    playGlobalUiSfx('slider_tick');
                  }}
                  className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                />
              </div>

              {/* 4 Independent Channel Buses: SFX, UI, Voice Kiai, Music & Ambience */}
              <div className="grid grid-cols-1 gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2 sm:grid-cols-2">
                <div>
                  <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                    <label htmlFor="sfx-volume-slider">SFX Sân đấu</label>
                    <span className="font-mono-num font-black text-[var(--ui-ink)]">
                      {Math.round((settings.sfxVolume ?? AUDIO_CONFIG.defaults.sfxVolume) * 100)}%
                    </span>
                  </div>
                  <input
                    id="sfx-volume-slider"
                    data-testid="slider-sfx-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((settings.sfxVolume ?? AUDIO_CONFIG.defaults.sfxVolume) * 100)}
                    onChange={(e) => {
                      onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 });
                      playGlobalUiSfx('slider_tick');
                    }}
                    className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                  />
                </div>

                <div>
                  <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                    <label htmlFor="ui-volume-slider">Giao diện (UI)</label>
                    <span className="font-mono-num font-black text-[var(--ui-ink)]">
                      {Math.round((settings.uiVolume ?? AUDIO_CONFIG.defaults.uiVolume) * 100)}%
                    </span>
                  </div>
                  <input
                    id="ui-volume-slider"
                    data-testid="slider-ui-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((settings.uiVolume ?? AUDIO_CONFIG.defaults.uiVolume) * 100)}
                    onChange={(e) => {
                      onUpdateSettings({ uiVolume: Number(e.target.value) / 100 });
                      playGlobalUiSfx('slider_tick');
                    }}
                    className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                  />
                </div>

                <div>
                  <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                    <label htmlFor="bgm-volume-slider">Nhạc nền &amp; Sân</label>
                    <span className="font-mono-num font-black text-[var(--ui-ink)]">
                      {Math.round((settings.bgmVolume ?? AUDIO_CONFIG.defaults.bgmVolume) * 100)}%
                    </span>
                  </div>
                  <input
                    id="bgm-volume-slider"
                    data-testid="slider-bgm-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((settings.bgmVolume ?? AUDIO_CONFIG.defaults.bgmVolume) * 100)}
                    onChange={(e) => {
                      onUpdateSettings({ bgmVolume: Number(e.target.value) / 100 });
                      playGlobalUiSfx('slider_tick');
                    }}
                    className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                  />
                </div>

                <div>
                  <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                    <label htmlFor="voice-volume-slider">Giọng hô Kiai</label>
                    <span className="font-mono-num font-black text-[var(--ui-ink)]">
                      {Math.round((settings.voiceVolume ?? AUDIO_CONFIG.defaults.voiceVolume) * 100)}%
                    </span>
                  </div>
                  <input
                    id="voice-volume-slider"
                    data-testid="slider-voice-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(
                      (settings.voiceVolume ?? AUDIO_CONFIG.defaults.voiceVolume) * 100
                    )}
                    onChange={(e) => {
                      onUpdateSettings({ voiceVolume: Number(e.target.value) / 100 });
                      playGlobalUiSfx('slider_tick');
                    }}
                    className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                  />
                </div>
              </div>

              {/* Mute + Stereo Pan toggles */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2">
                <div className="flex items-center gap-2">
                  <span className="sg-sub font-bold text-[var(--ui-ink)]">Âm thanh</span>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-mute"
                    size="sm"
                    shadow="xs"
                    variant={settings.muted ? 'soft' : 'equipped'}
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                  >
                    {settings.muted ? 'Đang tắt' : 'Đang bật'}
                  </MangaButton>
                </div>

                <div className="flex items-center gap-2">
                  <span className="sg-micro font-bold text-[var(--ui-muted)]">Âm thanh nổi</span>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-stereo-pan"
                    size="sm"
                    shadow="xs"
                    variant={(settings.stereoPanEnabled ?? true) ? 'primary' : 'soft'}
                    onClick={() =>
                      onUpdateSettings({
                        stereoPanEnabled: !(settings.stereoPanEnabled ?? true),
                      })
                    }
                  >
                    {(settings.stereoPanEnabled ?? true) ? 'Bật' : 'Tắt'}
                  </MangaButton>
                </div>
              </div>

              {/* Bilingual Stadium PA / NPC Voice Language selector (EN / JA) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2">
                <div className="flex flex-col">
                  <span className="sg-sub font-bold text-[var(--ui-ink)]">
                    Giọng loa sân &amp; NPC (PA)
                  </span>
                  <span className="sg-micro text-[var(--ui-muted)]">
                    Skyline Spike · Chuyển giọng phát thanh viên &amp; hô sân
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MangaButton
                    type="button"
                    data-testid="btn-pa-lang-en"
                    size="sm"
                    shadow="xs"
                    variant={(settings.courtPaLanguage ?? 'en') === 'en' ? 'primary' : 'white'}
                    onClick={() => {
                      onUpdateSettings({ courtPaLanguage: 'en' });
                      const eng = getPrimarySoundEngine();
                      if (eng) {
                        eng.unlock();
                        eng.playCourtPaPreview('en');
                      }
                    }}
                  >
                    Tiếng Anh
                  </MangaButton>
                  <MangaButton
                    type="button"
                    data-testid="btn-pa-lang-ja"
                    size="sm"
                    shadow="xs"
                    variant={settings.courtPaLanguage === 'ja' ? 'primary' : 'white'}
                    onClick={() => {
                      onUpdateSettings({ courtPaLanguage: 'ja' });
                      const eng = getPrimarySoundEngine();
                      if (eng) {
                        eng.unlock();
                        eng.playCourtPaPreview('ja');
                      }
                    }}
                  >
                    Tiếng Nhật
                  </MangaButton>
                </div>
              </div>

              {/* Quick Audio Preview Triggers */}
              <div className="grid grid-cols-2 gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2">
                <MangaButton
                  type="button"
                  data-testid="btn-test-sfx"
                  size="sm"
                  shadow="xs"
                  variant="white"
                  sfx="none"
                  fullWidth
                  onClick={() => {
                    const eng = getPrimarySoundEngine();
                    if (eng) {
                      eng.unlock();
                      eng.playThunderSpike(AUDIO_CONFIG.panning.worldWidth * 0.62, 0.92);
                    } else {
                      playGlobalUiSfx('upgrade');
                    }
                  }}
                >
                  Thử SFX Đập Sét
                </MangaButton>
                <MangaButton
                  type="button"
                  data-testid="btn-test-kiai"
                  size="sm"
                  shadow="xs"
                  variant="white"
                  sfx="none"
                  fullWidth
                  onClick={() => {
                    playGlobalKiai('hana', 'spike_extreme', {
                      force: true,
                      intensity: 1.05,
                    });
                  }}
                >
                  Thử Giọng Kiai
                </MangaButton>
              </div>
            </div>
          </MangaCard>

          {/* Card 2: Gameplay & Display */}
          <MangaCard variant="white" shadow="sm" className="overflow-hidden">
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <MangaTag variant="cyan" size="xs" mono>
                  16:9 · DPR ≤ 2
                </MangaTag>
              }
            >
              Chơi &amp; Hiển thị
            </MangaSectionLabel>
            <div className="flex flex-col gap-3 p-3">
              {/* Default Difficulty */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="sg-sub font-bold text-[var(--ui-ink)]">Độ khó mặc định</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => {
                    const active = settings.defaultDifficulty === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateSettings({ defaultDifficulty: d })}
                        className={`sg-tap sg-sub cursor-pointer border-2 border-[var(--ui-ink)] px-3 font-extrabold transition-colors ${
                          active
                            ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                            : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                        }`}
                      >
                        {CONFIG.ai.difficulties[d].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fullscreen + PWA */}
              <div className="flex flex-col gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="sg-sub font-bold text-[var(--ui-ink)]">
                      Hiển thị &amp; Toàn màn hình
                    </div>
                    <div className="sg-micro font-medium text-[var(--ui-muted)]">
                      Mở toàn màn hình ngang để ẩn thanh địa chỉ và tối ưu sân đấu.
                    </div>
                  </div>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-fullscreen"
                    size="sm"
                    shadow="xs"
                    variant={isFullscreen ? 'dark' : 'cobalt'}
                    onClick={onToggleFullscreen}
                  >
                    {isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
                  </MangaButton>
                </div>

                {!fullscreenSupported && (
                  <div className="sg-micro border-2 border-[var(--ui-ink)] bg-[var(--ui-claim-bg)] px-2.5 py-1.5 font-bold text-[var(--ui-ink)]">
                    Thêm vào Màn hình chính để chơi toàn màn hình trên iPhone / iOS.
                  </div>
                )}

                <PwaInstallHint canInstallPwa={canInstallPwa} onInstallPwa={onInstallPwa} />
              </div>

              {/* Gameplay Control Toggles */}
              <div className="flex flex-col gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="sg-sub font-bold text-[var(--ui-ink)]">
                      Beginner Mode (Hỗ trợ căn đà)
                    </div>
                    <div className="sg-micro text-[var(--ui-muted)]">
                      {beginnerModeActive
                        ? 'Đang BẬT (Beginner): Hỗ trợ điểm nhảy đà, nới tầm chạm & giữ bóng ổn định qua lưới'
                        : 'Đang TẮT (Pro Mode): Chạy đà tự do & mở khóa 100% góc đập cắm theo điểm chạm bóng'}
                    </div>
                  </div>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-beginner-mode"
                    size="sm"
                    shadow="xs"
                    variant={beginnerModeActive ? 'primary' : 'dark'}
                    onClick={() => onUpdateSettings({ beginnerMode: !beginnerModeActive })}
                  >
                    {beginnerModeActive ? 'Beginner' : 'Pro Mode'}
                  </MangaButton>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="sg-sub font-bold text-[var(--ui-ink)]">
                      Chế độ Chạy Đà (Approach)
                    </div>
                    <div className="sg-micro text-[var(--ui-muted)]">
                      Tự căn bước tới điểm rơi bóng chuyền 2 &amp; hiện vòng BẬT NHẢY
                    </div>
                  </div>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-approach-mode"
                    size="sm"
                    shadow="xs"
                    variant={settings.approachMode ? 'primary' : 'soft'}
                    onClick={() => onUpdateSettings({ approachMode: !settings.approachMode })}
                  >
                    {settings.approachMode ? 'Đang bật' : 'Đang tắt'}
                  </MangaButton>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="sg-sub font-bold text-[var(--ui-ink)]">
                      Quay lưng khi chạy lùi
                    </div>
                    <div className="sg-micro text-[var(--ui-muted)]">
                      {settings.backTurnOnRetreat
                        ? 'Đang BẬT: Quay lưng khoe số áo (run_back_turn) khi chạy lùi cứu bóng'
                        : 'Đang TẮT (Mặc định): Lật hướng cả người chạy & trượt Slide tự nhiên chuẩn The Spike'}
                    </div>
                  </div>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-back-turn-retreat"
                    size="sm"
                    shadow="xs"
                    variant={settings.backTurnOnRetreat ? 'primary' : 'soft'}
                    onClick={() => onUpdateSettings({ backTurnOnRetreat: !settings.backTurnOnRetreat })}
                  >
                    {settings.backTurnOnRetreat ? 'Đang bật' : 'Đang tắt'}
                  </MangaButton>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="sg-sub font-bold text-[var(--ui-ink)]">
                      Tách nút nhảy riêng
                    </div>
                    <div className="sg-micro text-[var(--ui-muted)]">
                      PC dùng phím Space · Mobile thêm nút NHẢY (nhấn Đập sẽ không nhảy nữa)
                    </div>
                  </div>
                  <MangaButton
                    type="button"
                    data-testid="btn-toggle-separate-jump"
                    size="sm"
                    shadow="xs"
                    variant={settings.separateJumpButton ? 'primary' : 'soft'}
                    onClick={() =>
                      onUpdateSettings({ separateJumpButton: !settings.separateJumpButton })
                    }
                  >
                    {settings.separateJumpButton ? 'Đang bật' : 'Đang tắt'}
                  </MangaButton>
                </div>
              </div>
            </div>
          </MangaCard>

          {/* Gated Debug Tools Card (F3 & F4 for mobile / touch accounts granted 'debug' permission) */}
          {hasDebugFeature && (
            <MangaCard
              variant="white"
              shadow="sm"
              data-testid="settings-debug-tools-card"
              className="overflow-hidden"
            >
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <MangaTag variant="yellow" size="xs" mono>
                    ĐÃ CẤP QUYỀN
                  </MangaTag>
                }
              >
                Công cụ Debug (F3 / F4)
              </MangaSectionLabel>
              <div className="flex flex-col gap-2.5 p-3">
                <p className="sg-micro font-semibold text-[var(--ui-muted)]">
                  Tài khoản đã được cấp quyền Debug. Bật F3 hoặc mở F4 Studio trực tiếp tại đây
                  thay cho phím cứng trên mobile.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <MangaButton
                    type="button"
                    data-testid="btn-settings-toggle-f3"
                    size="md"
                    shadow="xs"
                    fullWidth
                    aria-pressed={f3DebugEnabled}
                    variant={f3DebugEnabled ? 'equipped' : 'soft'}
                    onClick={onToggleF3Debug}
                  >
                    {f3DebugEnabled ? 'F3 Debug: Đang bật' : 'Bật F3 Debug'}
                  </MangaButton>
                  <MangaButton
                    type="button"
                    data-testid="btn-settings-open-f4"
                    size="md"
                    shadow="xs"
                    fullWidth
                    variant="primary"
                    onClick={onOpenF4Preview}
                  >
                    Mở F4 Studio ▸
                  </MangaButton>
                </div>
                <div className="sg-micro font-medium text-[var(--ui-muted)]">
                  F3: Hitbox, FPS &amp; thông số trong trận · F4: Preview Studio (Character, VFX &amp;
                  Arena 2.5D).
                </div>
              </div>
            </MangaCard>
          )}

          {/* Card 3: Visual Style & Graphics Quality with Live 60fps Hana Rig Preview */}
          <MangaCard variant="white" shadow="sm" className="overflow-hidden">
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <MangaTag variant="yellow" size="xs">
                  Anime ·{' '}
                  {artQuality === 'high' ? 'Cao' : 'Thấp'}
                </MangaTag>
              }
            >
              Phong cách hình ảnh &amp; Đồ họa
            </MangaSectionLabel>
            <div className="flex items-start justify-between gap-3 p-3">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="sg-micro font-semibold text-[var(--ui-muted)]">
                    Anime thể thao · Tóc nhiều lớp và trang phục chuyển động theo tư thế.
                  </p>
                </div>

                {/* Graphics Quality */}
                <div className="border-t-2 border-[var(--ui-ink)]/12 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="sg-sub font-extrabold text-[var(--ui-ink)]">
                      Chất lượng đồ họa
                    </span>
                    <MangaTag variant="dark" size="xs">
                      {artQuality === 'high' ? 'Cao' : 'Thấp'}
                    </MangaTag>
                  </div>
                  <div
                    className="mt-1.5 grid grid-cols-2 gap-1.5"
                    role="group"
                    aria-label="Chất lượng đồ họa"
                  >
                    {(
                      [
                        { id: 'high', label: 'Cao' },
                        { id: 'low', label: 'Thấp' },
                      ] as const
                    ).map((q) => {
                      const active = artQuality === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          data-testid={`settings-art-quality-${q.id}`}
                          aria-pressed={active}
                          onClick={() => setArtQualityPreset(q.id)}
                          className={`sg-tap sg-sub cursor-pointer border-2 border-[var(--ui-ink)] font-extrabold transition-colors ${
                            active
                              ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                              : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="sg-micro mt-1 font-semibold text-[var(--ui-muted)]">
                    {artQuality === 'high'
                      ? 'Cao: Bật bóng phản chiếu sàn gỗ, vệt tay smear nhẹ, rim light & tóc 3 lớp'
                      : 'Thấp: Tắt bóng phản chiếu sàn, smear, rim light & dư ảnh cho máy yếu'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-center">
                <canvas
                  ref={previewCanvasRef}
                  aria-label="Xem trước nhân vật Hana"
                  className="h-[128px] w-[104px] border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] ui-shadow-xs"
                />
                <span className="sg-micro mt-1.5 font-extrabold text-[var(--ui-ink)] uppercase">
                  Hana · Live
                </span>
              </div>
            </div>
          </MangaCard>

          {/* Card 4 & 5: Online Server & Save Data side-by-side on sm+ */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Online Server Check */}
            <MangaCard variant="white" shadow="sm" className="flex flex-col overflow-hidden">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <MangaTag
                    variant={
                      wsState?.connectionState === 'connected'
                        ? 'equipped'
                        : serverStatus?.ok
                          ? 'primary'
                          : 'danger'
                    }
                    size="xs"
                    mono
                  >
                    {wsState?.connectionState === 'connected'
                      ? `WS · ${wsState.pingMs} ms`
                      : serverStatus?.ok
                        ? 'Sẵn sàng'
                        : checkingServer
                          ? 'Đang kiểm tra...'
                          : 'Ngoại tuyến'}
                  </MangaTag>
                }
              >
                Máy chủ Online
              </MangaSectionLabel>
              <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                <div>
                  <p className="sg-micro font-medium text-[var(--ui-muted)]">
                    WebSocket 60Hz cho Đấu Online 1v1 / 2v2 / 3v3 sẵn sàng từ menu chính.
                  </p>
                  {serverStatus && (
                    <div className="sg-micro mt-2 grid grid-cols-3 gap-1 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] px-2 py-1.5 text-center font-bold text-[var(--ui-ink)]">
                      <div>
                        <div className="text-[var(--ui-muted)]">Tần số</div>
                        <div className="font-mono-num">
                          {serverStatus.tickRateHz}/{serverStatus.snapshotRateHz}Hz
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--ui-muted)]">Phòng</div>
                        <div className="font-mono-num">{serverStatus.activeRooms}</div>
                      </div>
                      <div>
                        <div className="text-[var(--ui-muted)]">Online</div>
                        <div className="font-mono-num">{serverStatus.onlineClients}</div>
                      </div>
                    </div>
                  )}
                  {wsState?.lastError && (
                    <div className="sg-micro mt-1.5 border-2 border-[var(--ui-danger)] bg-red-50 px-2 py-1 font-bold text-[var(--ui-danger)]">
                      {wsState.lastError.message}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {wsState?.connectionState === 'connected' && (
                    <MangaButton
                      type="button"
                      size="sm"
                      shadow="xs"
                      variant="soft"
                      onClick={handleDisconnectWebSocket}
                    >
                      Ngắt WS
                    </MangaButton>
                  )}
                  <MangaButton
                    type="button"
                    data-testid="btn-check-multiplayer-ws"
                    size="sm"
                    shadow="xs"
                    variant="cobalt"
                    onClick={handleTestWebSocket}
                  >
                    {wsState?.connectionState === 'connected' ? 'Đo lại Ping' : 'Kiểm tra WS'}
                  </MangaButton>
                </div>
              </div>
            </MangaCard>

            {/* Save Management */}
            <MangaCard variant="white" shadow="sm" className="flex flex-col overflow-hidden">
              <MangaSectionLabel
                variant="dark-bar"
                right={
                  <MangaTag variant="soft" size="xs" mono>
                    v{saveVersion}
                  </MangaTag>
                }
              >
                Dữ liệu lưu
              </MangaSectionLabel>
              <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                <p className="sg-micro font-medium text-[var(--ui-muted)]">
                  Tự động lưu EXP, cấp độ, xu, ngọc, vé chiêu mộ, nhân vật, nâng cấp, cốt truyện,
                  giải đấu &amp; tùy chọn cảm ứng trên thiết bị.
                </p>
                <div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {!confirmReset ? (
                      <>
                        <MangaButton
                          type="button"
                          size="sm"
                          shadow="xs"
                          variant="primary"
                          disabled={uploadingSave}
                          onClick={onUploadSave}
                        >
                          {uploadingSave ? 'Đang tải lên…' : 'Tải dữ liệu lên'}
                        </MangaButton>
                        <MangaButton
                          type="button"
                          size="sm"
                          shadow="xs"
                          variant="danger"
                          disabled={uploadingSave}
                          onClick={() => setConfirmReset(true)}
                        >
                          Đặt lại dữ liệu lưu
                        </MangaButton>
                      </>
                    ) : (
                      <>
                        <MangaButton
                          type="button"
                          size="sm"
                          shadow="xs"
                          variant="danger"
                          onClick={() => {
                            onResetSave();
                            setConfirmReset(false);
                          }}
                        >
                          Xác nhận xóa
                        </MangaButton>
                        <MangaButton
                          type="button"
                          size="sm"
                          shadow="xs"
                          variant="white"
                          onClick={() => setConfirmReset(false)}
                        >
                          Hủy
                        </MangaButton>
                      </>
                    )}
                  </div>
                  <p role="status" className="sg-micro mt-2 text-[var(--ui-muted)]">
                    {uploadingSave ? 'Đang đồng bộ với tài khoản…' : uploadNotice}
                  </p>
                </div>
              </div>
            </MangaCard>
          </div>
        </div>

        {/* RIGHT COLUMN: Mobile Touch Controls + PC Keyboard Presets */}
        <div className="flex flex-col gap-3">
          {/* Card 6: Mobile Touch Controls */}
          <MangaCard variant="white" shadow="sm" className="overflow-hidden">
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <MangaTag variant="yellow" size="xs">
                  {TOUCH_MODE_LABELS[activeMode]}
                </MangaTag>
              }
            >
              Điều khiển cảm ứng (Mobile)
            </MangaSectionLabel>

            <div className="flex flex-col gap-3 p-3">
              {/* 3 Mode Selector Cards */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="sg-sub font-extrabold text-[var(--ui-ink)]">
                    Chế độ điều khiển (Control Mode)
                  </span>
                  <span className="sg-micro font-semibold text-[var(--ui-muted)]">
                    Chọn 1 trong 3 bố cục cảm ứng
                  </span>
                </div>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="group"
                  aria-label="Chế độ điều khiển"
                >
                  {(
                    [
                      {
                        id: 'basic' as const,
                        desc: '◀ ▶ + Vòng cung 4 nút ngón cái (SPIKE/JUMP · RCV/FEINT · SLIDE · BLOCK)',
                      },
                      {
                        id: 'detailed' as const,
                        desc: 'Tùy biến vị trí độc lập 4 nút phải + nút Chắn & Nhảy riêng',
                      },
                      {
                        id: 'auto' as const,
                        desc: 'Tự đón bóng · Trái SLIDE/SHORT · Phải RCV/DEEP',
                      },
                    ] as const
                  ).map((item) => {
                    const active = activeMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`settings-control-mode-${item.id}`}
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateSettings({
                            mobileControls: switchTouchControlMode(mc, item.id),
                          })
                        }
                        className={`sg-tap flex cursor-pointer flex-col items-start justify-start border-2 border-[var(--ui-ink)] p-2 text-left transition-all ${
                          active
                            ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                            : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                        }`}
                      >
                        <span className="font-anton text-xs tracking-wide uppercase">
                          {TOUCH_MODE_LABELS[item.id]}
                        </span>
                        <span className="sg-micro mt-0.5 leading-snug font-semibold opacity-80">
                          {item.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Touch Layout Preview Strip */}
              <div
                data-testid="settings-touch-layout-preview"
                className="relative flex h-16 items-end justify-between overflow-hidden border-2 border-[var(--ui-ink)] bg-[#14101A] px-2.5 py-2"
              >
                <span className="pointer-events-none absolute top-1 left-2 font-mono text-[9px] font-bold tracking-wider text-white/50 uppercase">
                  PREVIEW · {isLeftHanded ? 'LEFT-HANDED' : 'RIGHT-HANDED'} · {TOUCH_MODE_LABELS[activeMode]}
                </span>

                {/* Left Preview Cluster */}
                <div
                  className={`flex items-center gap-1 ${isLeftHanded ? 'order-2' : 'order-1'}`}
                  style={{ opacity: activeProfile.opacity }}
                >
                  {activeMode === 'auto' ? (
                    <>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#1AA680] text-[8px] text-white">
                        SLIDE
                      </span>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#93C5FD] bg-[#2563EB] text-[8px] text-white">
                        SHORT
                      </span>
                    </>
                  ) : movementStyle === 'joystick' ? (
                    <span className="font-anton flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-[#1B1526] text-[9px] text-[#38BDF8]">
                      ◀ ↔ ▶
                    </span>
                  ) : movementStyle === 'slider' ? (
                    <span className="font-anton flex h-7 w-20 items-center justify-between rounded border border-white/50 bg-[#1B1526] px-1.5 text-[8px] text-white">
                      <span>◀</span>
                      <span className="rounded bg-[#38BDF8] px-1 text-[#14101A]">↔</span>
                      <span>▶</span>
                    </span>
                  ) : (
                    <>
                      <span className="font-anton flex h-8 w-8 flex-col items-center justify-center rounded border border-white/50 bg-[#1B1526] text-[8px] leading-none text-white">
                        <span>◀</span>
                        <span className="mt-0.5 text-[7px]">LEFT</span>
                      </span>
                      <span className="font-anton flex h-8 w-8 flex-col items-center justify-center rounded border border-white/50 bg-[#1B1526] text-[8px] leading-none text-white">
                        <span>▶</span>
                        <span className="mt-0.5 text-[7px]">RIGHT</span>
                      </span>
                      {settings.separateJumpButton && (mc.jumpPlacement ?? 'right') === 'left' && (
                        <span className="font-anton flex h-8 w-8 flex-col items-center justify-center rounded border border-[#FED7AA] bg-[#EA580C] text-[8px] leading-none text-white">
                          <span>▲</span>
                          <span className="mt-0.5 text-[7px]">JUMP</span>
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Right Preview Cluster (3 horizontal circular buttons in Basic mode) */}
                <div
                  className={`flex items-center gap-1.5 ${isLeftHanded ? 'order-1 flex-row-reverse' : 'order-2'}`}
                  style={{ opacity: activeProfile.opacity }}
                >
                  {activeMode === 'auto' ? (
                    <>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#38BDF8] bg-[#14101A] text-[8px] text-white">
                        RCV
                      </span>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#93C5FD] bg-[#1E6BFF] text-[8px] text-white">
                        DEEP
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#1AA680] text-[8px] text-white">
                        SLIDE
                      </span>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#38BDF8] bg-[#14101A] text-[8px] text-white">
                        RCV
                      </span>
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#FDE047] bg-[#D97706] text-[8px] text-white">
                        BLOCK
                      </span>
                      <span className="font-anton flex h-9 w-9 items-center justify-center rounded-full border border-[#93C5FD] bg-[#1E6BFF] text-[8px] text-white">
                        SPIKE
                      </span>
                    </>
                  )}
                  {settings.separateJumpButton &&
                    ((mc.jumpPlacement ?? 'right') === 'right' || activeMode === 'auto') && (
                      <span className="font-anton flex h-8 w-8 items-center justify-center rounded-full border border-[#FED7AA] bg-[#EA580C] text-[8px] text-white">
                        JUMP
                      </span>
                    )}
                </div>
              </div>

              {/* Control Options Panel */}
              <div className="space-y-2.5 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-2.5">
                {/* Movement Style: 2-Button / Joystick / Slider */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="sg-sub font-extrabold text-[var(--ui-ink)]">
                    Kiểu di chuyển (Movement Type)
                  </span>
                  <div
                    className="grid w-full grid-cols-3 gap-1.5 sm:w-auto sm:min-w-[270px]"
                    role="group"
                    aria-label="Kiểu di chuyển"
                  >
                    {(['buttons', 'joystick', 'slider'] as TouchMovementStyle[]).map((style) => {
                      const active = movementStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          data-testid={`settings-movement-style-${style}`}
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateSettings({
                              mobileControls: {
                                ...mc,
                                movementStyle: style,
                              },
                            })
                          }
                          className={`sg-tap sg-micro cursor-pointer border-2 border-[var(--ui-ink)] px-2 font-extrabold transition-colors ${
                            active
                              ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                              : 'bg-white text-[var(--ui-muted)] hover:text-[var(--ui-ink)]'
                          }`}
                        >
                          {style === 'buttons'
                            ? '2-Button (◀ ▶)'
                            : style === 'joystick'
                              ? 'Joystick'
                              : 'Slider'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Separate Jump Placement (when separateJumpButton is ON) */}
                {settings.separateJumpButton && activeMode !== 'auto' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="sg-sub font-extrabold text-[var(--ui-ink)]">
                      Vị trí nút ▲ JUMP tách riêng
                    </span>
                    <div
                      className="grid w-full grid-cols-2 gap-1.5 sm:w-auto sm:min-w-[230px]"
                      role="group"
                      aria-label="Vị trí nút Jump"
                    >
                      {(
                        [
                          { id: 'right' as const, label: 'Cụm phải (Right)' },
                          { id: 'left' as const, label: 'Ô thứ 3 cụm trái (Left)' },
                        ] as const
                      ).map((opt) => {
                        const active = (mc.jumpPlacement ?? 'right') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`settings-jump-placement-${opt.id}`}
                            aria-pressed={active}
                            onClick={() =>
                              onUpdateSettings({
                                mobileControls: {
                                  ...mc,
                                  jumpPlacement: opt.id,
                                },
                              })
                            }
                            className={`sg-tap sg-micro cursor-pointer border-2 border-[var(--ui-ink)] px-2 font-extrabold transition-colors ${
                              active
                                ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                                : 'bg-white text-[var(--ui-muted)] hover:text-[var(--ui-ink)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Contact-Point Direct Control note (replaces legacy 250ms sub_buttons / 4-way swipe) */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--ui-ink)]/10 pt-2">
                  <span className="sg-micro font-bold text-[var(--ui-muted)]">
                    Đập trên không theo điểm chạm bóng (chạm SPIKE đập · chạm RCV bỏ nhỏ · không cần vuốt/giữ 250ms)
                  </span>
                </div>

                {/* Touch Visibility: Auto / On / Off */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="sg-sub font-extrabold text-[var(--ui-ink)]">
                    Hiển thị nút cảm ứng
                  </span>
                  <div className="grid w-full grid-cols-3 gap-1 sm:w-auto sm:min-w-[230px]">
                    {(
                      [
                        { id: 'auto', label: 'Tự động' },
                        { id: 'on', label: 'Luôn bật' },
                        { id: 'off', label: 'Tắt' },
                      ] as const
                    ).map((opt) => {
                      const active = settings.touchControlsMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ touchControlsMode: opt.id })}
                          className={`sg-tap sg-micro cursor-pointer border-2 border-[var(--ui-ink)] px-2 font-extrabold transition-colors ${
                            active
                              ? 'bg-[var(--ui-ink)] text-[var(--ui-accent)]'
                              : 'bg-white text-[var(--ui-muted)] hover:text-[var(--ui-ink)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Left-handed & Haptic Toggles */}
                <div className="grid grid-cols-1 gap-2 border-t-2 border-[var(--ui-ink)]/12 pt-2 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 border-2 border-[var(--ui-ink)]/20">
                    <div className="min-w-0">
                      <div className="sg-micro font-extrabold text-[var(--ui-ink)]">
                        Thuận tay trái (Left-Handed)
                      </div>
                      <div className="text-[10px] font-medium text-[var(--ui-muted)]">
                        Đảo đối xứng cụm trái-phải
                      </div>
                    </div>
                    <MangaButton
                      type="button"
                      data-testid="btn-toggle-lefthanded"
                      size="xs"
                      shadow="none"
                      variant={isLeftHanded ? 'primary' : 'soft'}
                      onClick={() =>
                        onUpdateSettings({
                          mobileControls: applyMobilePreset(
                            mc,
                            isLeftHanded ? 'standard_right' : 'left_handed'
                          ),
                        })
                      }
                    >
                      {isLeftHanded ? 'Đang bật' : 'Đang tắt'}
                    </MangaButton>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 border-2 border-[var(--ui-ink)]/20">
                    <div className="min-w-0">
                      <div className="sg-micro font-extrabold text-[var(--ui-ink)]">
                        Rung phản hồi
                      </div>
                      <div className="text-[10px] font-medium text-[var(--ui-muted)]">
                        Vibrate khi chạm/vuốt
                      </div>
                    </div>
                    <MangaButton
                      type="button"
                      data-testid="btn-toggle-haptic"
                      size="xs"
                      shadow="none"
                      variant={mc.hapticFeedback ? 'primary' : 'soft'}
                      onClick={() =>
                        onUpdateSettings({
                          mobileControls: {
                            ...mc,
                            hapticFeedback: !mc.hapticFeedback,
                          },
                        })
                      }
                    >
                      {mc.hapticFeedback ? 'Đang bật' : 'Đang tắt'}
                    </MangaButton>
                  </div>
                </div>

                {/* Size & Opacity Sliders */}
                <div className="grid grid-cols-1 gap-2.5 border-t-2 border-[var(--ui-ink)]/12 pt-2 sm:grid-cols-2">
                  <div>
                    <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                      <label htmlFor="btn-size-slider">
                        Cỡ nút ({TOUCH_MODE_LABELS[activeMode]})
                      </label>
                      <span className="font-mono-num font-black text-[var(--ui-ink)]">
                        {activeProfile.buttonScale.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      id="btn-size-slider"
                      data-testid="slider-touch-size"
                      type="range"
                      min={0.8}
                      max={1.3}
                      step={0.05}
                      value={Math.max(0.8, Math.min(1.3, activeProfile.buttonScale))}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        patchActiveModeProfile({ buttonScale: val, joystickSize: val });
                      }}
                      className="mt-1 w-full cursor-pointer accent-[var(--ui-primary)]"
                    />
                  </div>

                  <div>
                    <div className="sg-micro flex items-center justify-between font-bold text-[var(--ui-muted)]">
                      <label htmlFor="btn-opacity-slider">Độ mờ nút</label>
                      <span className="font-mono-num font-black text-[var(--ui-ink)]">
                        {Math.round(activeProfile.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      id="btn-opacity-slider"
                      data-testid="slider-touch-opacity"
                      type="range"
                      min={35}
                      max={100}
                      step={5}
                      value={Math.round(activeProfile.opacity * 100)}
                      onChange={(e) =>
                        patchActiveModeProfile({ opacity: Number(e.target.value) / 100 })
                      }
                      className="mt-1 w-full cursor-pointer accent-[var(--ui-ink)]"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons Row matching 16-settings.png */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <MangaButton
                  type="button"
                  data-testid="btn-open-mobile-layout"
                  variant="cobalt"
                  font="anton"
                  size="md"
                  shadow="sm"
                  fullWidth
                  onClick={onOpenMobileLayoutEditor}
                >
                  CHỈNH BỐ CỤC (KÉO THẢ) ▸
                </MangaButton>
                <MangaButton
                  type="button"
                  data-testid="btn-reset-default-layout"
                  variant="soft"
                  font="anton"
                  size="md"
                  shadow="sm"
                  fullWidth
                  onClick={() =>
                    onUpdateSettings({
                      mobileControls: resetMobileLayoutToDefault(mc),
                    })
                  }
                >
                  ĐẶT LẠI MẶC ĐỊNH
                </MangaButton>
              </div>
              {onOpenTouchOnboarding && (
                <div className="flex justify-end">
                  <MangaButton
                    type="button"
                    data-testid="btn-reopen-touch-onboarding"
                    size="xs"
                    shadow="none"
                    variant="white"
                    onClick={onOpenTouchOnboarding}
                  >
                    Xem lại hướng dẫn cảm ứng
                  </MangaButton>
                </div>
              )}
            </div>
          </MangaCard>

          {/* Card 7: PC Keyboard Presets & Controls Summary */}
          <MangaCard
            variant="white"
            shadow="sm"
            data-testid="controls-guide-card"
            className="overflow-hidden"
          >
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <MangaTag variant="yellow" size="xs" mono>
                  Input Buffer 0.14s
                </MangaTag>
              }
            >
              Điều khiển Bàn phím PC (1 phím / hành động)
            </MangaSectionLabel>

            <div className="flex flex-col gap-2.5 p-3">
              <p className="sg-micro font-semibold text-[var(--ui-muted)]">
                Chọn 1 trong 3 bộ phím chuẩn; toàn bộ HUD, Hướng dẫn và Luyện tập tự đồng bộ theo
                Preset này.
              </p>

              {/* 3 Square Preset Buttons */}
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Chọn bộ phím PC">
                {PC_CONTROL_PRESET_LIST.map((preset) => {
                  const selected = activePcPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`settings-pc-preset-${preset.id}`}
                      aria-pressed={selected}
                      onClick={() => onUpdateSettings({ pcControlPreset: preset.id })}
                      className={`sg-tap sg-sub cursor-pointer border-2 border-[var(--ui-ink)] px-2 font-extrabold transition-colors ${
                        selected
                          ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                          : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                      }`}
                    >
                      {preset.shortName}
                    </button>
                  );
                })}
              </div>

              {/* Strictly 1 Key per Action Table */}
              <div className="grid grid-cols-2 gap-1.5">
                {getPcActionMeta(Boolean(settings.separateJumpButton)).map((item) => (
                  <div
                    key={item.action}
                    className="flex items-center justify-between gap-1.5 border-2 border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2.5 py-1.5"
                    title={item.detail}
                  >
                    <span className="sg-micro truncate font-bold text-[var(--ui-ink)]">
                      {item.label}
                    </span>
                    <span
                      data-testid={`pc-binding-${item.action}`}
                      className="font-mono-num sg-micro shrink-0 border border-[var(--ui-ink)] bg-[var(--ui-ink)] px-1.5 py-0.5 font-black text-[var(--ui-accent)]"
                    >
                      {getPcActionLabel(
                        activePcPreset,
                        item.action,
                        false,
                        undefined,
                        Boolean(settings.separateJumpButton)
                      )}
                    </span>
                  </div>
                ))}
              </div>

              {/* Collapsed Placeholder for Future Custom Keymap */}
              <div className="border-2 border-[var(--ui-ink)]/25 bg-white">
                <button
                  type="button"
                  data-testid="btn-toggle-advanced-pc-remap"
                  aria-expanded={showAdvancedRemap}
                  onClick={() => setShowAdvancedRemap((v) => !v)}
                  className="sg-micro flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 font-bold text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
                >
                  <span>Tùy chỉnh nâng cao — Sắp ra mắt</span>
                  <span>{showAdvancedRemap ? '▴' : '▾'}</span>
                </button>
                {showAdvancedRemap && (
                  <div className="sg-micro border-t-2 border-[var(--ui-ink)]/15 bg-[var(--ui-surface-soft)] px-2.5 py-1.5 font-medium text-[var(--ui-muted)]">
                    Cấu trúc keymap đã tách rời khỏi engine để hỗ trợ gán từng phím riêng và phím
                    phụ trong bản cập nhật tiếp theo.
                  </div>
                )}
              </div>

              {/* 2x2 Quick Technique Summary */}
              <div className="sg-micro grid grid-cols-2 gap-1.5 font-semibold text-[var(--ui-ink)]">
                <div className="border-2 border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2 py-1.5">
                  <div className="font-extrabold text-[var(--ui-danger)]">3 Kiểu Phát bóng</div>
                  <div className="text-[var(--ui-muted)]">
                    Chạm {getPcActionLabel(activePcPreset, 'rcv', false, undefined, Boolean(settings.separateJumpButton))}: Thấp · Giữ{' '}
                    {getPcActionLabel(activePcPreset, 'rcv', false, undefined, Boolean(settings.separateJumpButton))}: Nhảy mạnh ·{' '}
                    {getPcActionLabel(activePcPreset, 'spike', false, undefined, Boolean(settings.separateJumpButton))}: Float lắc
                  </div>
                </div>
                <div className="border-2 border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2 py-1.5">
                  <div className="font-extrabold text-[var(--ui-primary)]">
                    3 Dải Đập &amp; Bỏ nhỏ
                  </div>
                  <div className="text-[var(--ui-muted)]">
                    Giữ tiến = Gần · Trung = Vừa · Giữ lùi = Sâu ·{' '}
                    {getPcActionLabel(activePcPreset, 'rcv', false, undefined, Boolean(settings.separateJumpButton))} trên không = Bỏ nhỏ
                  </div>
                </div>
                <div className="border-2 border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2 py-1.5">
                  <div className="font-extrabold text-[var(--ui-ink)]">
                    Mobile: Cơ bản &amp; Chi tiết
                  </div>
                  <div className="text-[var(--ui-muted)]">
                    Cơ bản (3 nút phải + RCV tự Chắn) · Chi tiết (4 nút tách BLOCK)
                  </div>
                </div>
                <div className="border-2 border-[var(--ui-ink)]/20 bg-[var(--ui-surface-soft)] px-2 py-1.5">
                  <div className="font-extrabold text-[var(--ui-equipped)]">Mobile: Tự động</div>
                  <div className="text-[var(--ui-muted)]">
                    Tự di chuyển đón bóng · Trái Cứu/Ngắn · Phải Đỡ(Chắn)/Dài
                  </div>
                </div>
              </div>
            </div>
          </MangaCard>
        </div>
      </div>
    </MangaScreenShell>
  );
}
