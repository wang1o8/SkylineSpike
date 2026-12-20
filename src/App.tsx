import { useCallback, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AuthAccountModal } from './components/AuthAccountModal';
import {
  CharacterPreviewOverlay,
  type AppearanceOverridesMap,
} from './components/CharacterPreviewOverlay';
import { CharacterSelectOverlay } from './components/CharacterSelectOverlay';
import { CollectionOverlay } from './components/CollectionOverlay';
import { MailboxGiftcodeModal } from './components/MailboxGiftcodeModal';
import { MatchHud, type DebugSafeInsets } from './components/MatchHud';
import { MobileLayoutEditor } from './components/MobileLayoutEditor';
import { ModalOverlay } from './components/ModalOverlay';
import { MultiplayerOverlay } from './components/MultiplayerOverlay';
import { RecruitOverlay } from './components/RecruitOverlay';
import {
  SaveMigrationModal,
  type CloudOverwriteSummary,
} from './components/SaveMigrationModal';
import { SettingsOverlay } from './components/SettingsOverlay';
import {
  StoryDialogueOverlay,
  StoryOverlay,
  type StoryDialoguePhase,
} from './components/StoryOverlay';
import { TeamManagementOverlay } from './components/TeamManagementOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls, TouchOnboardingModal } from './components/TouchControls';
import { TournamentOverlay } from './components/TournamentOverlay';
import { TrainingOverlay } from './components/TrainingOverlay';
import {
  TutorialCompleteModal,
  TutorialPromptModal,
  TutorialSetupModal,
} from './components/TutorialModals';
import {
  cloudProfileToSaveData,
  hasMeaningfulLocalProgress,
  type CloudMailItem,
  type CloudPlayerProfile,
} from './firebase/cloudAdapter';
import { syntheticEmailToUsername } from './firebase/cloudCore';
import {
  claimAllMailCallable,
  claimMailCallable,
  loginCloudAccount,
  logoutCloudAccount,
  markMailAsRead,
  migrateLocalSaveCallable,
  redeemGiftCodeCallable,
  registerCloudAccount,
  subscribeAuthUser,
  subscribePlayerMail,
  subscribePlayerProfile,
  syncPlayerSaveCallable,
} from './firebase/cloudService';
import {
  MultiplayerClient,
  type MultiplayerClientState,
} from './game/multiplayer/client';
import {
  ONLINE_SEASON_NAME,
  QUICK_EMOTES,
  type MultiplayerMode,
  type QuickEmoteId,
} from './game/multiplayer/protocol';
import type { RankedMatchDelta, RankTierId } from './game/ranked';
import { RIGHT_TEAM_CHARACTERS, type CharacterAppearancePatch } from './game/characters';
import {
  claimClubMissionInSave,
  equipBallSkinInSave,
  equipCharStyleInSave,
  equipCourtSkinInSave,
  equipShoeInSave,
  equipVfxPackInSave,
  exchangeTieredFragmentsInSave,
  purchaseClubShopItemInSave,
  purchaseCourtSkinInSave,
  setOverrideStoryCourtWithSkinInSave,
  type ClubShopItemId,
  type PurchaseShopOptions,
} from './game/clubHub';
import { CONFIG, HITBOX } from './game/config';
import { VolleyballEngine } from './game/engine';
import { playGlobalUiSfx } from './game/audio';
import { AUDIO_CONFIG } from './game/audioConfig';
import { AudioDebugPanel } from './components/AudioDebugPanel';
import { executeGachaPull, setBannerFeaturedCharacter } from './game/gacha';
import {
  DEFAULT_REVEAL_DEBUG_LAYERS,
  buildPreviewBatchForRarity,
  type RevealDebugLayers,
} from './game/gachaRevealConfig';
import {
  TOUCH_MODE_LABELS,
  TOUCH_ONBOARDING_STORAGE_KEY,
  getActiveTouchControlMode,
  resolveMobileVfxPreset,
  switchTouchControlMode,
} from './game/mobileControls';
import {
  PC_CONTROL_PRESET_LIST,
  getPcActionLabel,
  getPcMoveLabel,
  resolveBeginnerMode,
  sanitizePcControlPreset,
} from './game/pcControls';
import {
  PLAYER_TEAM_ID,
  advanceTournamentAfterMatch,
  createTournamentBracket,
  getEventDialogueLines,
  getEventNarrative,
  getPlayerCurrentTournamentMatch,
  getRivalClubById,
  getTournamentDialogueLines,
  getTournamentNarrative,
  getTournamentTeamDisplay,
  getTrainingDrillById,
  type CharacterSideStoryDef,
  type DialogueChoice,
  type DialogueLine,
  type EventNarrativePhase,
  STORY_CHAPTERS,
  type StoryMatchDef,
  type StorySceneBg,
} from './game/modes';
import {
  resolveEffectiveCourtTheme,
  resolveEventCourtTheme,
  resolveStoryCourtTheme,
  resolveTournamentCourtTheme,
  type CourtSkinId,
  type CourtThemeId,
} from './game/courtThemes';
import {
  SAVE_VERSION,
  allocateSpecializationNodeAPInSave,
  awakenCharacterInSave,
  buildPlayerTeamRoster,
  buildStoryMatchRoster,
  calculateMatchRewards,
  claimAchievementInSave,
  claimAllLocalMailsInSave,
  claimEventRewardInSave,
  claimLocalMailInSave,
  claimOnlineRankMilestoneInSave,
  claimTutorialRewardInSave,
  completeSideStoryInSave,
  consumeEnergyDrinkInSave,
  countUnclaimedLocalMails,
  createDefaultSaveData,
  deallocateSpecializationNodeAPInSave,
  equipTitleInSave,
  grantExpAndCoins,
  grantMatchRelationshipExp,
  grantMatchSpecializationPointsInSave,
  loadSaveData,
  markLocalMailReadInSave,
  persistSaveData,
  recordEventMatchWinInSave,
  recordMatchCareerInSave,
  recordOnlineRankedMatchInSave,
  recordStoryChoiceInSave,
  renameTeamPresetInSave,
  resetCharacterSpecPresetAPInSave,
  selectTeamPresetInSave,
  switchCharacterSpecPresetInSave,
  trainPairBondInSave,
  unlockSpecializationNodeInSave,
  updateActiveLineupAndPresetInSave,
  upgradeCharacterSkillInSave,
  upgradeCharacterStatInSave,
  type MatchRewardSummary,
  type SaveData,
} from './game/progression';
import {
  evaluateGameEvents,
  getGameEventById,
  getTournamentFormatById,
  type GameEventId,
  type TournamentFormatId,
} from './game/progressionEvents';
import {
  getHigherTrainingGrade,
  getTrainingUnlockStatus,
} from './game/training';
import type {
  BallSkinId,
  CharacterAttributes,
  CharacterVisualStyleId,
  Difficulty,
  GachaBannerId,
  GachaPullBatchResult,
  GameSettings,
  HudSnapshot,
  LocalMailRewards,
  MatchConfig,
  PcControlPresetId,
  ShoeCosmeticId,
  TouchControlMode,
  TrainingDrillId,
  VfxPackId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  mode: 'quick',
  difficulty: 'normal',
  selectedCharacterId: 'mei',
  leftTeamName: 'CLB Hinatazaka',
  leftTeamShortName: 'HINA',
  rightTeamName: 'Học Viện Kurogane',
  rightTeamShortName: 'KURO',
  opponentAttacking: false,
  ballHighNearHead: false,
  ballInSpikeZone: false,
  humanName: 'Mei',
  humanRole: 'WS',
  humanStamina: 95,
  humanMaxStamina: 95,
  humanSkillName: 'Sunlit Cross',
  humanSkillReady: true,
  humanSkillActive: false,
  humanSkillCooldownRatio: 0,
  humanSkillCooldownSec: 0,
  humanSkillColor: '#FF5C47',
  leftScore: 0,
  rightScore: 0,
  targetScore: CONFIG.rules.baseTargetScore,
  isMatchPoint: false,
  matchPointTeam: null,
  servingTeam: 'left',
  touchTeam: null,
  touchCount: 0,
  rallyPhase: 'serve_ready',
  bannerText: null,
  bannerSubtext: null,
  contextualHint: '',
  isHumanServing: true,
  serveMeter: null,
  timingQuality: null,
  lastTimingGrade: null,
  lastTimingLabel: null,
  lastAttackLabel: null,
  isReplayActive: false,
  replayLabel: null,
  specialCallout: null,
  winner: null,
  muted: false,
  debugEnabled: false,
  debugCollapsed: false,
  aiDebugEnabled: false,
  hitboxScale: 1,
  hitLeniency: HITBOX.HIT_LENIENCY_HUMAN,
  lastDebugHit: null,
  rightCaptainId: 'sora',
  courtTheme: 'gym_morning',
  training: null,
  stats: {
    perfectHits: 0,
    goodHits: 0,
    spikesLanded: 0,
    blocksMade: 0,
    aces: 0,
    receivesSucceeded: 0,
    divesMade: 0,
    skillsUsed: 0,
    ralliesPlayed: 0,
    longestRally: 0,
    currentRallyTouches: 0,
    mvpId: 'hana',
    mvpName: 'Hana',
    mvpRole: 'WS',
    mvpScore: 0,
  },
};

const INITIAL_MP_STATE: MultiplayerClientState = {
  connectionState: 'disconnected',
  clientId: null,
  pingMs: 0,
  quality: 'offline',
  tickRateHz: 60,
  snapshotRateHz: 20,
  room: null,
  isSpectator: false,
  publicRooms: [],
  leaderboard: [],
  seasonName: ONLINE_SEASON_NAME,
  recentEmotes: [],
  latestSnapshot: null,
  lastError: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VolleyballEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const startedOnlineRoomKeyRef = useRef<string | null>(null);
  const lastMatchConfigRef = useRef<MatchConfig | null>(null);
  const processedGameOverRef = useRef<boolean>(false);

  const safeProbeRef = useRef<HTMLDivElement | null>(null);
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mpState, setMpState] = useState<MultiplayerClientState>(INITIAL_MP_STATE);
  const [inputMode, setInputMode] = useState<'mouse' | 'touch'>(() => {
    if (typeof window === 'undefined') return 'mouse';
    const hasFine = Boolean(window.matchMedia?.('(pointer: fine)').matches);
    const hasCoarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (hasCoarse && !hasFine) return 'touch';
    if (hasFine) return 'mouse';
    return navigator.maxTouchPoints > 0 ? 'touch' : 'mouse';
  });
  const isTouchDevice = inputMode === 'touch';
  const autoTouchDetected = inputMode === 'touch';
  const [uiScale, setUiScale] = useState<number>(1);
  const [safeInsets, setSafeInsets] = useState<DebugSafeInsets>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  const [activeStoryMatch, setActiveStoryMatch] = useState<StoryMatchDef | null>(null);
  const [activeSideStory, setActiveSideStory] = useState<CharacterSideStoryDef | null>(null);
  const [activeCustomDialogue, setActiveCustomDialogue] = useState<{
    contextId: string;
    title: string;
    phaseLabel?: string;
    sceneBg: StorySceneBg;
    lines: DialogueLine[];
    returnScreen: 'tournament' | 'story';
    returnTournamentTab?: 'tournament' | 'events';
    tournamentAction?: 'launch_next_match';
    eventAction?: { eventId: GameEventId; launchMatch?: boolean };
  } | null>(null);
  const [tournamentInitialTab, setTournamentInitialTab] = useState<'tournament' | 'events'>(
    'tournament'
  );
  const [activeEventId, setActiveEventId] = useState<GameEventId | null>(null);
  const [dialoguePhase, setDialoguePhase] = useState<StoryDialoguePhase>('pre');
  const [lastReward, setLastReward] = useState<MatchRewardSummary | null>(null);
  const [lastRankDelta, setLastRankDelta] = useState<RankedMatchDelta | null>(null);
  const [showCharacterPreview, setShowCharacterPreview] = useState<boolean>(false);
  const [showInMatchSettings, setShowInMatchSettings] = useState<boolean>(false);
  const [showMobileLayoutEditor, setShowMobileLayoutEditor] = useState<boolean>(false);
  const [showTouchOnboarding, setShowTouchOnboarding] = useState<boolean>(false);
  const [showTutorialSetupModal, setShowTutorialSetupModal] = useState<boolean>(false);
  const [tutorialSetupDevice, setTutorialSetupDevice] = useState<'pc' | 'mobile'>('pc');
  const [tutorialRewardSummary, setTutorialRewardSummary] = useState<{
    coinsAdded: number;
    specPointsAdded: number;
    firstClear: boolean;
  } | null>(null);
  const processedTutorialCompleteRef = useRef<boolean>(false);
  const [appearanceOverrides, setAppearanceOverrides] = useState<AppearanceOverridesMap>({});
  const [collectionFocusId, setCollectionFocusId] = useState<string | null>(null);
  const [gachaPreviewBatch, setGachaPreviewBatch] = useState<GachaPullBatchResult | null>(null);
  const [gachaDebugLayers, setGachaDebugLayers] = useState<RevealDebugLayers>(
    DEFAULT_REVEAL_DEBUG_LAYERS
  );
  const [quickCourtThemeOverride, setQuickCourtThemeOverride] = useState<CourtThemeId | null>(null);
  const [trainingCourtThemeOverride, setTrainingCourtThemeOverride] =
    useState<CourtThemeId | null>(null);

  // Fullscreen, Tap-to-Start gate, Portrait orientation & PWA install states
  const [hasStartedSession, setHasStartedSession] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('autostart') === '1' ||
      params.get('select') === '1' ||
      params.get('preview') === '1'
    );
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showHomeScreenHint, setShowHomeScreenHint] = useState<boolean>(false);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const deferredInstallPromptRef = useRef<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | null
  >(null);
  const [canInstallPwa, setCanInstallPwa] = useState<boolean>(false);

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement.requestFullscreen ||
        (document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void })
          .webkitRequestFullscreen
    );

  // Firebase Cloud Account, Profile, Mail & First-Login Migration state
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudPlayerProfile | null>(null);
  const [cloudMails, setCloudMails] = useState<CloudMailItem[]>([]);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showMailboxModal, setShowMailboxModal] = useState<boolean>(false);
  const [showMigrationModal, setShowMigrationModal] = useState<boolean>(false);
  const [migrationConflictSummary, setMigrationConflictSummary] =
    useState<CloudOverwriteSummary | null>(null);
  const preLoginLocalSaveRef = useRef<SaveData | null>(null);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [uploadingSave, setUploadingSave] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const syncQueue = useRef(Promise.resolve());
  const syncSession = useRef(0);
  const applyingCloudSnapshotRef = useRef<boolean>(false);
  const migrationPendingRef = useRef<boolean>(false);

  const hasDebugFeature = Boolean(cloudProfile?.unlockedFeatures?.includes('debug'));
  const unclaimedMailCount =
    countUnclaimedLocalMails(save) + (authUser?.uid ? cloudMails.filter((m) => !m.claimed).length : 0);
  const cloudUsername =
    cloudProfile?.username ?? syntheticEmailToUsername(authUser?.email) ?? null;

  // Serialize automatic and manual writes so an older save cannot finish last.
  const enqueueSave = useCallback((snapshot: SaveData, uid: string) => {
    const session = syncSession.current;
    const result = syncQueue.current.then(() => {
      if (session !== syncSession.current) throw new Error('Phiên đăng nhập đã thay đổi.');
      return syncPlayerSaveCallable(snapshot, uid);
    });
    syncQueue.current = result.then(() => {}, () => {});
    return result;
  }, []);

  const uploadSave = async () => {
    if (uploadingSave) return;
    if (!authUser) return setUploadNotice('Đăng nhập để tải dữ liệu lên tài khoản.');
    if (migrationPendingRef.current || cloudProfile?.uid !== authUser.uid) {
      return setUploadNotice('Hãy chờ tải hồ sơ và hoàn tất chọn bản lưu.');
    }
    if (!navigator.onLine) return setUploadNotice('Mất kết nối mạng. Hãy thử lại khi có mạng.');
    if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = null;
    const snapshot = saveRef.current;
    const session = syncSession.current;
    setUploadingSave(true);
    setUploadNotice('');
    try {
      const { profile } = await enqueueSave(snapshot, authUser.uid);
      if (session !== syncSession.current) return;
      const matches = profile.gold === snapshot.coins && profile.diamonds === snapshot.gems &&
        profile.recruitTickets === snapshot.recruitTickets;
      setUploadNotice(matches
        ? 'Đã tải bản lưu lên lúc ' + new Date().toLocaleTimeString('vi-VN') + '.'
        : 'Máy chủ chỉ nhận một phần tài nguyên. Hãy kiểm tra lại xu, ngọc và vé.');
    } catch (error) {
      if (session === syncSession.current) {
        setUploadNotice(error instanceof Error ? error.message : 'Tải lên thất bại. Hãy thử lại.');
      }
    } finally {
      if (session === syncSession.current) setUploadingSave(false);
    }
  };

  const scheduleCloudSaveSync = useCallback((nextSave: SaveData) => {
    if (!authUser?.uid || applyingCloudSnapshotRef.current || migrationPendingRef.current) {
      return;
    }
    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = setTimeout(() => {
      cloudSyncTimerRef.current = null;
      void enqueueSave(nextSave, authUser.uid).catch(() => {
        // Keep local cache intact if Cloud Functions are temporarily unreachable
      });
    }, 1200);
  }, [authUser?.uid, enqueueSave]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSaveData(next);
      scheduleCloudSaveSync(next);
      return next;
    });
  }, [scheduleCloudSaveSync]);

  // Subscribe to Firebase Auth session & live Firestore cloud profile + mailbox
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubMail: (() => void) | null = null;

    const unsubAuth = subscribeAuthUser((user) => {
      syncSession.current++;
      if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
      setUploadingSave(false);
      setUploadNotice('');
      setAuthUser(user);
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubMail) {
        unsubMail();
        unsubMail = null;
      }

      if (!user) {
        setCloudProfile(null);
        setCloudMails([]);
        setShowMigrationModal(false);
        setMigrationConflictSummary(null);
        migrationPendingRef.current = false;
        return;
      }

      // Capture existing localStorage save before cloud snapshot replaces cache
      const localSnapshot = loadSaveData();
      preLoginLocalSaveRef.current = localSnapshot;
      const migrationKey = `spike_girls_migrated_${user.uid}`;
      const alreadyDecidedMigration =
        typeof window !== 'undefined' && window.localStorage.getItem(migrationKey) === '1';

      if (!alreadyDecidedMigration && hasMeaningfulLocalProgress(localSnapshot)) {
        migrationPendingRef.current = true;
        setMigrationConflictSummary(null);
        setShowMigrationModal(true);
      }

      unsubProfile = subscribePlayerProfile(
        user.uid,
        (profile) => {
          setCloudProfile(profile);
          if (!profile || migrationPendingRef.current) return;
          // Cloud is the primary source of truth; localStorage becomes a synchronized cache
          applyingCloudSnapshotRef.current = true;
          try {
            const merged = cloudProfileToSaveData(profile, saveRef.current.settings);
            saveRef.current = merged;
            persistSaveData(merged);
            setSave(merged);
            engineRef.current?.syncTeamLineup(
              buildPlayerTeamRoster(merged),
              merged.controlledCharacterId
            );
          } finally {
            applyingCloudSnapshotRef.current = false;
          }
        },
        () => {
          // Structured error already logged by handleFirestoreError
        }
      );

      unsubMail = subscribePlayerMail(
        user.uid,
        (mails) => {
          setCloudMails(mails);
        },
        () => {
          // Structured error already logged by handleFirestoreError
        }
      );
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubMail?.();
      if (cloudSyncTimerRef.current) {
        clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
    };
  }, []);

  // Strictly gate F3 (VolleyballEngine) and F4 (CharacterPreviewOverlay) on server unlockedFeatures
  useEffect(() => {
    engineRef.current?.setDebugFeatureUnlocked(hasDebugFeature);
    if (!hasDebugFeature && showCharacterPreview) {
      setShowCharacterPreview(false);
    }
  }, [hasDebugFeature, showCharacterPreview]);

  // Close in-match Settings overlay if match exits paused/playing state
  useEffect(() => {
    if (showInMatchSettings && hud.screen !== 'paused' && hud.screen !== 'playing') {
      setShowInMatchSettings(false);
    }
  }, [showInMatchSettings, hud.screen]);

  const handleConfirmMigrateLocalSave = useCallback(
    async (overwriteCloud: boolean) => {
      const uid = authUser?.uid;
      const localToMigrate = preLoginLocalSaveRef.current ?? saveRef.current;
      if (!uid) return;
      const res = await migrateLocalSaveCallable(localToMigrate, overwriteCloud);
      if (res.needsConfirmation) {
        setMigrationConflictSummary(res.cloudSummary);
        return;
      }
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(`spike_girls_migrated_${uid}`, '1');
      }
      migrationPendingRef.current = false;
      setShowMigrationModal(false);
      setMigrationConflictSummary(null);
      setCloudProfile(res.profile);
      applyingCloudSnapshotRef.current = true;
      try {
        const merged = cloudProfileToSaveData(res.profile, saveRef.current.settings);
        saveRef.current = merged;
        persistSaveData(merged);
        setSave(merged);
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(merged),
          merged.controlledCharacterId
        );
      } finally {
        applyingCloudSnapshotRef.current = false;
      }
    },
    [authUser?.uid]
  );

  const handleKeepCloudSave = useCallback(() => {
    const uid = authUser?.uid;
    if (uid && typeof window !== 'undefined') {
      window.localStorage.setItem(`spike_girls_migrated_${uid}`, '1');
    }
    migrationPendingRef.current = false;
    setShowMigrationModal(false);
    setMigrationConflictSummary(null);
    if (cloudProfile) {
      applyingCloudSnapshotRef.current = true;
      try {
        const merged = cloudProfileToSaveData(cloudProfile, saveRef.current.settings);
        saveRef.current = merged;
        persistSaveData(merged);
        setSave(merged);
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(merged),
          merged.controlledCharacterId
        );
      } finally {
        applyingCloudSnapshotRef.current = false;
      }
    }
  }, [authUser?.uid, cloudProfile]);

  // Prevent long-press context menu & text selection globally (except inside text inputs)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleTouchStart = () => {
      setInputMode('touch');
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setInputMode('touch');
      } else if (e.pointerType === 'mouse') {
        setInputMode('mouse');
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.isComposing && e.key !== 'Unidentified') {
        setInputMode('mouse');
      }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('selectstart', handleSelectStart);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('selectstart', handleSelectStart);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Track dynamic viewport size, numeric --ui root scale, safe-area insets, fullscreen state & PWA install prompt
  useEffect(() => {
    const syncViewportAndTouch = () => {
      if (typeof window === 'undefined') return;
      const vv = window.visualViewport;
      const vw = Math.round(vv?.width ?? window.innerWidth);
      const vh = Math.round(vv?.height ?? window.innerHeight);
      setViewportSize((prev) =>
        prev.width === vw && prev.height === vh ? prev : { width: vw, height: vh }
      );

      // Single unified root scale: clamp(0.7, min(vw / 1280, vh / 720), 1.8)
      const computedUi = Math.max(0.7, Math.min(1.8, Math.min(vw / 1280, vh / 720)));
      document.documentElement.style.setProperty('--ui', computedUi.toFixed(4));
      setUiScale(Number(computedUi.toFixed(3)));

      // Measure env(safe-area-inset-*) from hidden CSS probe
      const probe = safeProbeRef.current;
      if (probe) {
        const cs = getComputedStyle(probe);
        const nextInsets: DebugSafeInsets = {
          top: Math.round(Number.parseFloat(cs.paddingTop) || 0),
          right: Math.round(Number.parseFloat(cs.paddingRight) || 0),
          bottom: Math.round(Number.parseFloat(cs.paddingBottom) || 0),
          left: Math.round(Number.parseFloat(cs.paddingLeft) || 0),
        };
        setSafeInsets((prev) =>
          prev.top === nextInsets.top &&
          prev.right === nextInsets.right &&
          prev.bottom === nextInsets.bottom &&
          prev.left === nextInsets.left
            ? prev
            : nextInsets
        );
      }

      engineRef.current?.syncCanvasDpr();
    };

    const syncFullscreenState = () => {
      const docAny = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || docAny.webkitFullscreenElement));
      syncViewportAndTouch();
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredInstallPromptRef.current = e as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      };
      setCanInstallPwa(true);
    };

    const handleAppInstalled = () => {
      deferredInstallPromptRef.current = null;
      setCanInstallPwa(false);
    };

    syncViewportAndTouch();
    syncFullscreenState();

    window.addEventListener('resize', syncViewportAndTouch);
    window.addEventListener('orientationchange', syncViewportAndTouch);
    window.visualViewport?.addEventListener('resize', syncViewportAndTouch);
    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('resize', syncViewportAndTouch);
      window.removeEventListener('orientationchange', syncViewportAndTouch);
      window.visualViewport?.removeEventListener('resize', syncViewportAndTouch);
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const isPortrait = viewportSize.height > viewportSize.width;

  // Automatically pause active match when device rotates into portrait orientation
  useEffect(() => {
    if (isPortrait && hud.screen === 'playing') {
      engineRef.current?.pauseGame();
    }
  }, [isPortrait, hud.screen]);

  const requestLandscapeFullscreen = useCallback(async () => {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const isStandalone =
      window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

    const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    if (req) {
      try {
        await Promise.resolve(req.call(docEl));
      } catch {
        if (!isStandalone) {
          setShowHomeScreenHint(true);
        }
      }
    } else if (!isStandalone) {
      // iPhone Safari does not support Fullscreen API on documentElement; show non-blocking hint silently
      setShowHomeScreenHint(true);
    }

    try {
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      await orient?.lock?.('landscape');
    } catch {
      // Orientation lock is optional and ignored if unsupported
    }
  }, []);

  const handleTapToStart = useCallback(() => {
    setHasStartedSession(true);
    void requestLandscapeFullscreen();
  }, [requestLandscapeFullscreen]);

  const handleToggleFullscreen = useCallback(async () => {
    const docAny = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const activeFs = document.fullscreenElement || docAny.webkitFullscreenElement;
    if (activeFs) {
      const exitFn = document.exitFullscreen || docAny.webkitExitFullscreen;
      if (exitFn) {
        try {
          await Promise.resolve(exitFn.call(document));
        } catch {
          // Ignore exit errors
        }
      }
    } else {
      await requestLandscapeFullscreen();
    }
  }, [requestLandscapeFullscreen]);

  const handleInstallPwa = useCallback(async () => {
    const promptEvt = deferredInstallPromptRef.current;
    if (!promptEvt) return;
    await promptEvt.prompt();
    await promptEvt.userChoice.catch(() => {});
    deferredInstallPromptRef.current = null;
    setCanInstallPwa(false);
  }, []);

  // Mount isolated 60Hz Canvas 2D engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialSave = loadSaveData();
    const engine = new VolleyballEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    // Apply saved audio, difficulty, and team lineup immediately (debug F3/F4 stays locked until server unlocks "debug")
    engine.setDifficulty(initialSave.settings.defaultDifficulty);
    engine.setVolume(initialSave.settings.volume);
    engine.setSfxVolume(initialSave.settings.sfxVolume ?? AUDIO_CONFIG.defaults.sfxVolume);
    engine.setUiVolume(initialSave.settings.uiVolume ?? AUDIO_CONFIG.defaults.uiVolume);
    engine.setVoiceVolume(initialSave.settings.voiceVolume ?? AUDIO_CONFIG.defaults.voiceVolume);
    engine.setBgmVolume(initialSave.settings.bgmVolume ?? AUDIO_CONFIG.defaults.bgmVolume);
    engine.setStereoPanEnabled(
      initialSave.settings.stereoPanEnabled ?? AUDIO_CONFIG.defaults.stereoPanEnabled
    );
    engine.setCourtPaLanguage(initialSave.settings.courtPaLanguage ?? 'en');
    engine.setMuted(initialSave.settings.muted);
    engine.setApproachMode(Boolean(initialSave.settings.approachMode));
    engine.setSeparateJumpButton(Boolean(initialSave.settings.separateJumpButton));
    engine.setPcControlPreset(sanitizePcControlPreset(initialSave.settings.pcControlPreset));
    engine.setTouchControlMode(getActiveTouchControlMode(initialSave.settings.mobileControls));
    engine.setDebugFeatureUnlocked(false);
    engine.syncTeamLineup(buildPlayerTeamRoster(initialSave), initialSave.controlledCharacterId);
    engine.start();

    const params = new URLSearchParams(window.location.search);
    const charParam = params.get('char') ?? undefined;
    if (charParam && initialSave.unlockedCharacterIds.includes(charParam)) {
      engine.selectCharacter(charParam);
    }
    if (params.get('autostart') === '1') {
      engine.startNewMatch(initialSave.settings.defaultDifficulty, false, charParam);
    } else if (params.get('select') === '1') {
      engine.openCharacterSelect();
    }

    return () => {
      mpClientRef.current?.disconnect();
      mpClientRef.current = null;
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Global F4 shortcut opens/closes the Character Preview dev tool ONLY when server unlocks "debug"
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F4') {
        e.preventDefault();
        e.stopPropagation();
        if (!hasDebugFeature) return;
        setShowCharacterPreview((prev) => !prev);
        return;
      }
      if (e.code === 'Escape' && showCharacterPreview) {
        e.preventDefault();
        e.stopPropagation();
        setShowCharacterPreview(false);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', onGlobalKeyDown, true);
  }, [showCharacterPreview, hasDebugFeature]);

  // Sync active screen to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = hud.screen;
  }, [hud.screen]);

  // Settle rewards, Online Ranked MMR, Story completion, Tournament bracket progression & Training personal bests once per match end
  useEffect(() => {
    if (hud.screen !== 'gameover') {
      processedGameOverRef.current = false;
      return;
    }
    if (processedGameOverRef.current) return;
    processedGameOverRef.current = true;

    // Spectators are strictly read-only and do not receive match rewards or ranked RP
    if (hud.mode === 'online' && hud.onlineMeta?.isSpectator) {
      setLastReward(null);
      setLastRankDelta(null);
      return;
    }

    const playerWon =
      hud.mode === 'training'
        ? true
        : hud.mode === 'online'
          ? hud.winner === (hud.onlineMeta?.localTeam ?? 'left')
          : hud.winner === 'left';

    updateSave((prev) => {
      let working = prev;
      let bonusExp = 0;
      let bonusCoins = 0;
      let bonusGems = 0;
      let bonusTickets = 0;

      if (hud.mode === 'training' && hud.training) {
        const drill = getTrainingDrillById(hud.training.drillId);
        const accFactor = Math.max(0.35, hud.training.accuracyPct / 100);
        const gradeBonusMult =
          hud.training.grade === 'S+'
            ? 1.4
            : hud.training.grade === 'S'
              ? 1.25
              : hud.training.grade === 'A'
                ? 1.12
                : hud.training.grade === 'B'
                  ? 1.0
                  : 0.85;
        const expGain = Math.round(
          (drill.rewardExpBase * accFactor + hud.training.perfectCount * 4) * gradeBonusMult
        );
        const coinGain = Math.round(
          (drill.rewardCoinsBase * accFactor + hud.training.perfectCount * 5) * gradeBonusMult
        );
        const gemGain = Math.round(
          drill.rewardGemsBase * gradeBonusMult + hud.training.perfectCount * 3
        );

        const prevBest = working.trainingBests[hud.training.drillId];
        const elapsed =
          hud.training.successCount > 0 && (hud.training.elapsedSec ?? 0) > 0
            ? Math.round((hud.training.elapsedSec ?? 0) * 10) / 10
            : null;
        const nextFastest =
          elapsed === null
            ? (prevBest.fastestTimeSec ?? null)
            : prevBest.fastestTimeSec && prevBest.fastestTimeSec > 0
              ? Math.min(prevBest.fastestTimeSec, elapsed)
              : elapsed;

        working = {
          ...working,
          trainingBests: {
            ...working.trainingBests,
            [hud.training.drillId]: {
              bestScore: Math.max(prevBest.bestScore, hud.training.score),
              bestAccuracyPct: Math.max(prevBest.bestAccuracyPct, hud.training.accuracyPct),
              bestPerfects: Math.max(prevBest.bestPerfects, hud.training.perfectCount),
              sessionsPlayed: prevBest.sessionsPlayed + 1,
              bestGrade: getHigherTrainingGrade(prevBest.bestGrade, hud.training.grade),
              bestStreak: Math.max(prevBest.bestStreak ?? 0, hud.training.maxStreak ?? 0),
              fastestTimeSec: nextFastest,
              bestPeakSpeedKmh: Math.max(
                prevBest.bestPeakSpeedKmh ?? 0,
                hud.training.peakSpeedKmh ?? 0
              ),
              bestTimingPct: Math.max(prevBest.bestTimingPct ?? 0, hud.training.timingPct ?? 0),
            },
          },
        };
        const granted = grantExpAndCoins(working, expGain, coinGain, gemGain, 0);
        setLastReward(granted.reward);
        return granted.save;
      }

      if (hud.mode === 'story' && activeStoryMatch && playerWon) {
        const firstClear = !working.storyCompletedMatchIds.includes(activeStoryMatch.id);
        bonusExp = firstClear ? activeStoryMatch.rewardExp : Math.round(activeStoryMatch.rewardExp * 0.4);
        bonusCoins = firstClear
          ? activeStoryMatch.rewardCoins
          : Math.round(activeStoryMatch.rewardCoins * 0.4);
        if (firstClear) {
          bonusGems += activeStoryMatch.rewardGems ?? 160;
          bonusTickets += 1;
          working = {
            ...working,
            storyCompletedMatchIds: [...working.storyCompletedMatchIds, activeStoryMatch.id],
          };
        }
      }

      if (hud.mode === 'tournament' && working.activeTournament) {
        const prevRound = working.activeTournament.currentRound;
        const format = getTournamentFormatById(working.activeTournament.formatId);
        const advanced = advanceTournamentAfterMatch(
          working.activeTournament,
          playerWon,
          hud.leftScore,
          hud.rightScore
        );
        let history = working.tournamentHistory;

        if (advanced.currentRound === 'complete') {
          const champWon = advanced.championId === PLAYER_TEAM_ID;
          const champDisplay = getTournamentTeamDisplay(
            advanced.championId,
            advanced.playerTeamName
          );
          if (champWon) {
            bonusExp += format.championBonus.exp;
            bonusCoins += format.championBonus.coins;
            bonusGems += format.championBonus.gems;
            bonusTickets += format.championBonus.tickets;
          } else {
            bonusExp += format.participationBonus.exp;
            bonusCoins += format.participationBonus.coins;
            bonusGems += format.participationBonus.gems;
          }
          const roundReached: 'quarter' | 'semi' | 'final' | 'champion' = champWon
            ? 'champion'
            : prevRound === 'complete'
              ? 'final'
              : prevRound;
          history = [
            {
              id: advanced.id,
              formatId: format.id,
              formatName: format.name,
              dateIso: new Date().toISOString(),
              championName: champDisplay.name,
              playerWon: champWon,
              roundReached,
            },
            ...history,
          ].slice(0, 12);
        }

        working = {
          ...working,
          activeTournament: advanced,
          tournamentHistory: history,
        };
      }

      if (activeEventId && playerWon) {
        working = recordEventMatchWinInSave(working, activeEventId);
        bonusExp += 40;
        bonusCoins += 60;
        bonusGems += 40;
      }

      const activeEventDef = activeEventId ? getGameEventById(activeEventId) : undefined;
      const recordedOpponentName =
        hud.mode === 'online' && hud.onlineMeta?.localTeam === 'right'
          ? hud.leftTeamName
          : hud.rightTeamName;
      working = recordMatchCareerInSave(
        working,
        {
          mode: activeEventId ? 'event' : hud.mode,
          opponentName: recordedOpponentName,
          leftScore: hud.leftScore,
          rightScore: hud.rightScore,
          playerWon,
          characterId:
            hud.mode === 'online' ? hud.selectedCharacterId : working.controlledCharacterId,
          difficulty: hud.difficulty,
          eventTitle: activeEventDef?.title,
        },
        hud.stats
      );

      if (hud.mode === 'online') {
        const isPvpHumanMatch = (hud.onlineMeta?.humanCount ?? 0) >= 2;
        const rankedRes = recordOnlineRankedMatchInSave(working, {
          won: playerWon,
          scoreMargin: Math.abs(hud.leftScore - hud.rightScore),
          isPvpHumanMatch,
        });
        working = rankedRes.save;
        setLastRankDelta(rankedRes.delta);
      } else {
        setLastRankDelta(null);
      }

      const calc = calculateMatchRewards(
        hud.mode,
        playerWon,
        hud.difficulty,
        hud.stats,
        bonusExp,
        bonusCoins,
        bonusGems,
        bonusTickets
      );
      const granted = grantExpAndCoins(
        working,
        calc.expGained,
        calc.coinsGained,
        calc.gemsGained,
        calc.ticketsGained
      );
      const bonded = grantMatchRelationshipExp(granted.save, granted.save.lineupIds, playerWon);
      const specGranted = grantMatchSpecializationPointsInSave(
        bonded.save,
        hud.mode,
        playerWon
      );
      setLastReward({
        ...granted.reward,
        bondLevelUps: bonded.levelUps,
        specializationPointsEarned: specGranted.earned,
      });
      return specGranted.save;
    });
  }, [hud, activeStoryMatch, activeEventId, updateSave]);

  // Grant one-time 6-step Interactive Tutorial rewards when completedAll flips true
  useEffect(() => {
    const completedAll = Boolean(hud.tutorialState?.completedAll);
    if (!completedAll) {
      processedTutorialCompleteRef.current = false;
      setTutorialRewardSummary(null);
      return;
    }
    if (processedTutorialCompleteRef.current) return;
    processedTutorialCompleteRef.current = true;

    const res = claimTutorialRewardInSave(saveRef.current);
    const totalSpecPoints = Object.values(res.specPointsAwarded).reduce<number>(
      (sum, val) => sum + (val ?? 0),
      0
    );
    updateSave(() => res.save);
    setTutorialRewardSummary({
      coinsAdded: res.coinsAwarded,
      specPointsAdded: totalSpecPoints,
      firstClear: res.newlyClaimed,
    });
  }, [hud.tutorialState?.completedAll, updateSave]);

  const launchMatch = useCallback((config: MatchConfig) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const curSave = saveRef.current;
    let energyDrinkActive = false;
    if (config.mode !== 'training' && curSave.energyDrinkCount > 0) {
      const consumed = consumeEnergyDrinkInSave(curSave);
      if (consumed.consumed) {
        energyDrinkActive = true;
        saveRef.current = consumed.save;
        persistSaveData(consumed.save);
        setSave(consumed.save);
      }
    }
    const fullConfig: MatchConfig = {
      ...config,
      ballSkinId: config.ballSkinId ?? curSave.equippedBallSkinId,
      shoeCosmeticId: config.shoeCosmeticId ?? curSave.equippedShoeId,
      vfxPackId: config.vfxPackId ?? curSave.equippedVfxPackId ?? 'additive_atlas',
      energyDrinkActive: config.energyDrinkActive ?? energyDrinkActive,
      courtTheme: config.courtTheme ?? 'gym_morning',
    };
    setLastReward(null);
    setLastRankDelta(null);
    lastMatchConfigRef.current = fullConfig;
    engineRef.current?.setCourtTheme(fullConfig.courtTheme ?? 'gym_morning');
    engineRef.current?.startConfiguredMatch(fullConfig, true);
  }, []);

  const handlePlayQuick = useCallback(() => {
    setActiveEventId(null);
    const effectiveTheme = resolveEffectiveCourtTheme({
      mode: 'quick',
      selectedCourtTheme: quickCourtThemeOverride,
      equippedCourtSkin: save.equippedCourtSkin,
      overrideStoryCourtWithSkin: save.overrideStoryCourtWithSkin,
      modeDefaultTheme: 'gym_morning',
      ownedCourtSkins: save.ownedCourtSkins,
    });
    launchMatch({
      mode: 'quick',
      difficulty: hud.difficulty,
      controlledCharacterId: save.controlledCharacterId,
      leftTeam: buildPlayerTeamRoster(save),
      rightTeam: [...RIGHT_TEAM_CHARACTERS],
      leftTeamName: 'CLB Hinatazaka',
      rightTeamName: 'Học Viện Kurogane',
      rightPlayStyle: 'balanced',
      courtTheme: effectiveTheme,
    });
  }, [hud.difficulty, save, quickCourtThemeOverride, launchMatch]);

  const handleLaunchTutorialStep1 = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const curSave = saveRef.current;
    if (!curSave.tutorialPromptDismissed) {
      updateSave((prev) => ({
        ...prev,
        tutorialPromptDismissed: true,
      }));
    }
    setShowTutorialSetupModal(false);
    processedTutorialCompleteRef.current = false;
    setTutorialRewardSummary(null);
    engineRef.current?.setPcControlPreset(
      sanitizePcControlPreset(curSave.settings.pcControlPreset)
    );
    engineRef.current?.setTouchControlMode(
      getActiveTouchControlMode(curSave.settings.mobileControls)
    );
    engineRef.current?.syncTeamLineup(
      buildPlayerTeamRoster(curSave),
      curSave.controlledCharacterId
    );
    engineRef.current?.startTutorial(true, curSave.controlledCharacterId);
  }, [updateSave]);

  const handleOpenTutorialSetup = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const curSave = saveRef.current;
    if (!curSave.tutorialPromptDismissed) {
      updateSave((prev) => ({
        ...prev,
        tutorialPromptDismissed: true,
      }));
    }
    const preferMobile =
      curSave.settings.touchControlsMode === 'on' ||
      (curSave.settings.touchControlsMode === 'auto' && inputMode === 'touch');
    setTutorialSetupDevice(preferMobile ? 'mobile' : 'pc');
    setShowTutorialSetupModal(true);
  }, [inputMode, updateSave]);

  const handleDismissTutorialPrompt = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      tutorialPromptDismissed: true,
    }));
  }, [updateSave]);

  const ensureMpClient = useCallback((): MultiplayerClient => {
    if (mpClientRef.current) return mpClientRef.current;
    const client = new MultiplayerClient();
    client.onStateChange((next) => {
      setMpState(next);
    });
    mpClientRef.current = client;
    return client;
  }, []);

  const handleOpenOnline = useCallback(() => {
    const client = ensureMpClient();
    const cur = client.getState();
    if (cur.connectionState === 'disconnected') {
      client.connect({ mmr: saveRef.current.onlineRank.mmr });
    } else if (cur.connectionState === 'connected') {
      client.requestRoomList();
      client.requestLeaderboard();
    }
    engineRef.current?.setScreen('online_lobby');
  }, [ensureMpClient]);

  const handleCloseOnlineToTitle = useCallback(() => {
    startedOnlineRoomKeyRef.current = null;
    if (mpClientRef.current) {
      if (mpClientRef.current.getState().room) {
        mpClientRef.current.leaveRoom();
      }
      mpClientRef.current.disconnect();
    }
    engineRef.current?.stopOnlineMatch('title');
  }, []);

  const handleRefreshRooms = useCallback(() => {
    mpClientRef.current?.requestRoomList();
  }, []);

  const handleRefreshLeaderboard = useCallback(() => {
    mpClientRef.current?.requestLeaderboard();
  }, []);

  const handleOnlineLeaveRoom = useCallback(() => {
    startedOnlineRoomKeyRef.current = null;
    mpClientRef.current?.leaveRoom();
    engineRef.current?.stopOnlineMatch('online_lobby');
    mpClientRef.current?.requestRoomList();
    mpClientRef.current?.requestLeaderboard();
  }, []);

  const handleClaimRankMilestone = useCallback(
    (tierId: RankTierId): { claimed: boolean; message: string } => {
      const res = claimOnlineRankMilestoneInSave(saveRef.current, tierId);
      if (res.claimed) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return {
        claimed: res.claimed,
        message: res.claimed ? 'Đã nhận thưởng mốc hạng!' : (res.reason ?? 'Chưa thể nhận mốc hạng'),
      };
    },
    []
  );

  const handleSendOnlineEmote = useCallback((emoteId: QuickEmoteId) => {
    mpClientRef.current?.sendEmote(emoteId);
  }, []);

  // Desktop keyboard shortcuts 1-6 send Quick Emotes during live Online matches
  useEffect(() => {
    if (hud.screen !== 'playing' || hud.mode !== 'online') return;
    const onEmoteKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const match = QUICK_EMOTES.find((em) => em.shortKey === e.key);
      if (match) {
        e.preventDefault();
        mpClientRef.current?.sendEmote(match.id);
      }
    };
    window.addEventListener('keydown', onEmoteKeyDown);
    return () => window.removeEventListener('keydown', onEmoteKeyDown);
  }, [hud.screen, hud.mode]);

  // Synchronize live server room status (playing / gameover / rematch -> lobby / left) with engine
  useEffect(() => {
    const room = mpState.room;
    const client = mpClientRef.current;
    const engine = engineRef.current;
    if (!engine) return;

    if (room && room.status === 'playing' && client && mpState.clientId) {
      const matchKey = `${room.roomCode}:${room.createdAt}`;
      if (startedOnlineRoomKeyRef.current !== matchKey) {
        startedOnlineRoomKeyRef.current = matchKey;
        setLastReward(null);
        setLastRankDelta(null);
        setActiveEventId(null);
        const curSave = saveRef.current;
        const localOnlineTheme = resolveEffectiveCourtTheme({
          mode: 'online',
          equippedCourtSkin: curSave.equippedCourtSkin,
          overrideStoryCourtWithSkin: curSave.overrideStoryCourtWithSkin,
          modeDefaultTheme: 'regional_arena',
          ownedCourtSkins: curSave.ownedCourtSkins,
        });
        engine.startOnlineMatch(client, room, mpState.clientId, localOnlineTheme);
      } else {
        engine.syncOnlineRoom(room);
      }
      return;
    }

    if (room) {
      if (room.status === 'lobby' || room.status === 'countdown') {
        startedOnlineRoomKeyRef.current = null;
      }
      engine.syncOnlineRoom(room);
      return;
    }

    startedOnlineRoomKeyRef.current = null;
    if (
      hud.mode === 'online' &&
      (hud.screen === 'playing' || hud.screen === 'paused' || hud.screen === 'gameover')
    ) {
      engine.stopOnlineMatch('online_lobby');
    }
  }, [mpState.room, mpState.clientId, hud.mode, hud.screen]);

  const handleRestartMatch = useCallback(() => {
    if (lastMatchConfigRef.current) {
      const { ballSkinId: _b, shoeCosmeticId: _s, energyDrinkActive: _e, ...baseConfig } =
        lastMatchConfigRef.current;
      if (baseConfig.mode === 'story' && activeStoryMatch) {
        const storyDeployment = buildStoryMatchRoster(
          save,
          activeStoryMatch,
          Boolean(save.storyUseFreeLineup)
        );
        launchMatch({
          ...baseConfig,
          leftTeam: storyDeployment.leftTeam,
          controlledCharacterId: storyDeployment.controlledCharacterId,
        });
      } else {
        launchMatch({
          ...baseConfig,
          leftTeam: buildPlayerTeamRoster(save),
          controlledCharacterId: save.controlledCharacterId,
        });
      }
    } else {
      handlePlayQuick();
    }
  }, [save, activeStoryMatch, launchMatch, handlePlayQuick]);

  const handleSelectStoryMatch = useCallback(
    (match: StoryMatchDef, replayDialogueOnly: boolean = false) => {
      setActiveCustomDialogue(null);
      setActiveSideStory(null);
      setActiveStoryMatch(match);
      setDialoguePhase(replayDialogueOnly ? 'replay_post' : 'pre');
      engineRef.current?.setScreen('story_dialogue');
    },
    []
  );

  const handleSelectSideStory = useCallback((sideStory: CharacterSideStoryDef) => {
    setActiveCustomDialogue(null);
    setActiveStoryMatch(null);
    setActiveSideStory(sideStory);
    setDialoguePhase('side_story');
    engineRef.current?.setScreen('story_dialogue');
  }, []);

  const handleStoryChoice = useCallback(
    (choiceKey: string, choice: DialogueChoice): string | null => {
      const res = recordStoryChoiceInSave(saveRef.current, choiceKey, choice);
      saveRef.current = res.save;
      persistSaveData(res.save);
      setSave(res.save);
      if (!res.firstTimeReward) {
        return null;
      }
      if (res.bondLeveledUp) {
        return `${choice.effect.tagLabel} · ${res.bondLeveledUp.pairLabel} lên Lv.${res.bondLeveledUp.newLevel}!`;
      }
      return choice.effect.tagLabel;
    },
    []
  );

  const launchTournamentSlotMatch = useCallback(() => {
    const currentSave = saveRef.current;
    if (!currentSave.activeTournament) return;
    const slot = getPlayerCurrentTournamentMatch(currentSave.activeTournament);
    if (!slot) return;
    const rivalId = slot.teamAId === PLAYER_TEAM_ID ? slot.teamBId : slot.teamAId;
    if (!rivalId) return;
    const club = getRivalClubById(rivalId);
    const formatId = currentSave.activeTournament.formatId;
    const format = getTournamentFormatById(formatId);
    const roundDiff: Difficulty = format.roundDifficulties[slot.round];
    const modeDefaultTheme = resolveTournamentCourtTheme(formatId);
    const effectiveTheme = resolveEffectiveCourtTheme({
      mode: 'tournament',
      equippedCourtSkin: currentSave.equippedCourtSkin,
      overrideStoryCourtWithSkin: currentSave.overrideStoryCourtWithSkin,
      modeDefaultTheme,
      ownedCourtSkins: currentSave.ownedCourtSkins,
    });
    setActiveEventId(null);
    launchMatch({
      mode: 'tournament',
      difficulty: roundDiff,
      controlledCharacterId: currentSave.controlledCharacterId,
      leftTeam: buildPlayerTeamRoster(currentSave),
      rightTeam: [...club.roster],
      leftTeamName: 'CLB Hinatazaka',
      rightTeamName: club.shortName,
      rightPlayStyle: club.playStyle,
      courtTheme: effectiveTheme,
    });
  }, [launchMatch]);

  const launchEventShowdownMatch = useCallback(
    (eventId: GameEventId) => {
      const currentSave = saveRef.current;
      const ev = getGameEventById(eventId);
      if (!ev || !ev.showcaseClubId) return;
      const club = getRivalClubById(ev.showcaseClubId);
      const modeDefaultTheme = resolveEventCourtTheme(ev.id);
      const effectiveTheme = resolveEffectiveCourtTheme({
        mode: 'event',
        equippedCourtSkin: currentSave.equippedCourtSkin,
        overrideStoryCourtWithSkin: currentSave.overrideStoryCourtWithSkin,
        modeDefaultTheme,
        ownedCourtSkins: currentSave.ownedCourtSkins,
      });
      setActiveEventId(ev.id);
      launchMatch({
        mode: 'quick',
        difficulty: ev.showcaseDifficulty ?? 'normal',
        controlledCharacterId: currentSave.controlledCharacterId,
        leftTeam: buildPlayerTeamRoster(currentSave),
        rightTeam: [...club.roster],
        leftTeamName: 'CLB Hinatazaka',
        rightTeamName: club.name,
        rightPlayStyle: club.playStyle,
        courtTheme: effectiveTheme,
      });
    },
    [launchMatch]
  );

  const handleFinishStoryDialogue = useCallback(() => {
    if (activeCustomDialogue) {
      const ctx = activeCustomDialogue;
      setActiveCustomDialogue(null);
      if (ctx.tournamentAction === 'launch_next_match') {
        launchTournamentSlotMatch();
        return;
      }
      if (ctx.eventAction?.launchMatch) {
        launchEventShowdownMatch(ctx.eventAction.eventId);
        return;
      }
      if (ctx.returnTournamentTab) {
        setTournamentInitialTab(ctx.returnTournamentTab);
      }
      engineRef.current?.setScreen(ctx.returnScreen);
      return;
    }
    if (dialoguePhase === 'side_story' && activeSideStory) {
      updateSave((prev) => completeSideStoryInSave(prev, activeSideStory).save);
      setActiveSideStory(null);
      engineRef.current?.setScreen('story');
      return;
    }
    if (!activeStoryMatch) {
      engineRef.current?.setScreen('story');
      return;
    }
    if (dialoguePhase === 'pre') {
      setActiveEventId(null);
      const club = getRivalClubById(activeStoryMatch.clubId);
      const chapterSceneBg = STORY_CHAPTERS.find(
        (ch) => ch.id === activeStoryMatch.chapterId
      )?.sceneBg;
      const storySceneBg =
        activeStoryMatch.sceneBg ??
        activeStoryMatch.preDialogue[0]?.sceneBg ??
        chapterSceneBg;
      const modeDefaultTheme = resolveStoryCourtTheme(storySceneBg);
      const effectiveTheme = resolveEffectiveCourtTheme({
        mode: 'story',
        equippedCourtSkin: save.equippedCourtSkin,
        overrideStoryCourtWithSkin: save.overrideStoryCourtWithSkin,
        modeDefaultTheme,
        ownedCourtSkins: save.ownedCourtSkins,
      });
      const storyDeployment = buildStoryMatchRoster(
        save,
        activeStoryMatch,
        Boolean(save.storyUseFreeLineup)
      );
      launchMatch({
        mode: 'story',
        difficulty: activeStoryMatch.difficulty,
        controlledCharacterId: storyDeployment.controlledCharacterId,
        leftTeam: storyDeployment.leftTeam,
        rightTeam: [...club.roster],
        leftTeamName: 'CLB Hinatazaka',
        rightTeamName: club.shortName,
        rightPlayStyle: club.playStyle,
        courtTheme: effectiveTheme,
      });
    } else {
      engineRef.current?.setScreen('story');
    }
  }, [
    activeCustomDialogue,
    activeStoryMatch,
    activeSideStory,
    dialoguePhase,
    save,
    launchMatch,
    launchTournamentSlotMatch,
    launchEventShowdownMatch,
    updateSave,
  ]);

  const handleStartNewTournament = useCallback(
    (formatId: TournamentFormatId = 'cup_summer_8') => {
      const fresh = createTournamentBracket('CLB Hinatazaka', formatId);
      setTournamentInitialTab('tournament');
      updateSave((prev) => ({ ...prev, activeTournament: fresh }));
      const introLines = getTournamentDialogueLines(
        formatId,
        'intro',
        saveRef.current.storyFlags ?? []
      );
      if (introLines.length > 0) {
        const nar = getTournamentNarrative(formatId);
        setActiveStoryMatch(null);
        setActiveSideStory(null);
        setDialoguePhase('tour_intro');
        setActiveCustomDialogue({
          contextId: `tour_${fresh.id}_intro`,
          title: nar?.name ?? getTournamentFormatById(formatId).name,
          sceneBg: nar?.sceneBg ?? 'gym_morning',
          lines: introLines,
          returnScreen: 'tournament',
          returnTournamentTab: 'tournament',
        });
        engineRef.current?.setScreen('story_dialogue');
      }
    },
    [updateSave]
  );

  const handlePlayNextTournamentMatch = useCallback(() => {
    const currentSave = saveRef.current;
    if (!currentSave.activeTournament) return;
    const slot = getPlayerCurrentTournamentMatch(currentSave.activeTournament);
    if (!slot) return;
    const rivalId = slot.teamAId === PLAYER_TEAM_ID ? slot.teamBId : slot.teamAId;
    if (!rivalId) return;

    const formatId = currentSave.activeTournament.formatId ?? 'cup_summer_8';
    if (slot.round === 'semi' || slot.round === 'final') {
      const lines = getTournamentDialogueLines(
        formatId,
        slot.round,
        currentSave.storyFlags ?? [],
        rivalId
      );
      if (lines.length > 0) {
        const nar = getTournamentNarrative(formatId);
        setActiveStoryMatch(null);
        setActiveSideStory(null);
        setDialoguePhase(slot.round === 'semi' ? 'tour_semi' : 'tour_final');
        setActiveCustomDialogue({
          contextId: `tour_${currentSave.activeTournament.id}_${slot.id}`,
          title: nar?.name ?? getTournamentFormatById(formatId).name,
          sceneBg: nar?.sceneBg ?? 'gym_morning',
          lines,
          returnScreen: 'tournament',
          returnTournamentTab: 'tournament',
          tournamentAction: 'launch_next_match',
        });
        engineRef.current?.setScreen('story_dialogue');
        return;
      }
    }

    launchTournamentSlotMatch();
  }, [launchTournamentSlotMatch]);

  const handleLaunchEventAction = useCallback(
    (eventId: GameEventId) => {
      const ev = getGameEventById(eventId);
      if (!ev) return;
      if (ev.type === 'recruitment') {
        engineRef.current?.setScreen('recruit');
        return;
      }
      if (ev.type === 'training') {
        engineRef.current?.setScreen('training');
        return;
      }
      if (ev.showcaseClubId) {
        const introLines = getEventDialogueLines(
          ev.id,
          'intro',
          saveRef.current.storyFlags ?? []
        );
        if (introLines.length > 0) {
          const nar = getEventNarrative(ev.id);
          setActiveStoryMatch(null);
          setActiveSideStory(null);
          setDialoguePhase('event_intro');
          setActiveCustomDialogue({
            contextId: `event_${ev.id}_intro`,
            title: nar?.title ?? ev.title,
            sceneBg: nar?.sceneBg ?? 'regional_arena',
            lines: introLines,
            returnScreen: 'tournament',
            returnTournamentTab: 'events',
            eventAction: { eventId: ev.id, launchMatch: true },
          });
          engineRef.current?.setScreen('story_dialogue');
          return;
        }
        launchEventShowdownMatch(ev.id);
      }
    },
    [launchEventShowdownMatch]
  );

  const handleViewEventStory = useCallback((eventId: GameEventId) => {
    const currentSave = saveRef.current;
    const ev = getGameEventById(eventId);
    const nar = getEventNarrative(eventId);
    const evProg = evaluateGameEvents(currentSave).find((e) => e.def.id === eventId);
    const flags = currentSave.storyFlags ?? [];

    let phase: EventNarrativePhase = 'intro';
    let phaseLabel = 'Giới thiệu Sự kiện';
    if (evProg?.completed && getEventDialogueLines(eventId, 'completion', flags).length > 0) {
      phase = 'completion';
      phaseLabel = 'Tổng kết Sự kiện';
    } else if (
      (evProg?.progress ?? 0) > 0 &&
      getEventDialogueLines(eventId, 'milestone', flags).length > 0
    ) {
      phase = 'milestone';
      phaseLabel = 'Tiến trình Sự kiện';
    }

    const lines = getEventDialogueLines(eventId, phase, flags);
    if (lines.length === 0) return;

    setActiveStoryMatch(null);
    setActiveSideStory(null);
    setDialoguePhase('event_story');
    setActiveCustomDialogue({
      contextId: `event_${eventId}_view_${phase}`,
      title: nar?.title ?? ev?.title ?? 'Sự kiện',
      phaseLabel,
      sceneBg: nar?.sceneBg ?? 'gym_morning',
      lines,
      returnScreen: 'tournament',
      returnTournamentTab: 'events',
    });
    engineRef.current?.setScreen('story_dialogue');
  }, []);

  const handleClaimEventReward = useCallback(
    (eventId: GameEventId): { claimed: boolean; reason?: string } => {
      const res = claimEventRewardInSave(saveRef.current, eventId);
      if (res.claimed) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        const completionLines = getEventDialogueLines(
          eventId,
          'completion',
          res.save.storyFlags ?? []
        );
        if (completionLines.length > 0) {
          const ev = getGameEventById(eventId);
          const nar = getEventNarrative(eventId);
          setActiveStoryMatch(null);
          setActiveSideStory(null);
          setDialoguePhase('event_story');
          setActiveCustomDialogue({
            contextId: `event_${eventId}_claim`,
            title: nar?.title ?? ev?.title ?? 'Sự kiện',
            phaseLabel: 'Hoàn thành Sự kiện',
            sceneBg: nar?.sceneBg ?? 'gym_morning',
            lines: completionLines,
            returnScreen: 'tournament',
            returnTournamentTab: 'events',
          });
          engineRef.current?.setScreen('story_dialogue');
        }
      }
      return { claimed: res.claimed, reason: res.reason };
    },
    []
  );

  const handleStartTrainingDrill = useCallback(
    (drillId: TrainingDrillId) => {
      setActiveEventId(null);
      const effectiveTheme = resolveEffectiveCourtTheme({
        mode: 'training',
        selectedCourtTheme: trainingCourtThemeOverride,
        equippedCourtSkin: save.equippedCourtSkin,
        overrideStoryCourtWithSkin: save.overrideStoryCourtWithSkin,
        modeDefaultTheme: 'gym_morning',
        ownedCourtSkins: save.ownedCourtSkins,
      });
      launchMatch({
        mode: 'training',
        difficulty: 'normal',
        controlledCharacterId: save.controlledCharacterId,
        leftTeam: buildPlayerTeamRoster(save),
        rightTeam: [...RIGHT_TEAM_CHARACTERS],
        leftTeamName: 'CLB Hinatazaka',
        rightTeamName: 'Máy tập luyện',
        rightPlayStyle: 'balanced',
        trainingDrill: drillId,
        courtTheme: effectiveTheme,
      });
    },
    [save, trainingCourtThemeOverride, launchMatch]
  );

  const handleSelectCharacter = useCallback(
    (id: string) => {
      updateSave((prev) => {
        if (!prev.unlockedCharacterIds.includes(id)) return prev;
        let nextLineup = prev.lineupIds;
        if (!nextLineup.includes(id)) {
          nextLineup = [id, nextLineup[1], nextLineup[2]];
        }
        const next: SaveData = {
          ...prev,
          lineupIds: nextLineup,
          controlledCharacterId: id,
        };
        engineRef.current?.syncTeamLineup(buildPlayerTeamRoster(next), id);
        return next;
      });
    },
    [updateSave]
  );

  const handleToggleStoryFreeLineup = useCallback(
    (enabled: boolean) => {
      updateSave((prev) => ({
        ...prev,
        storyUseFreeLineup: enabled,
      }));
    },
    [updateSave]
  );

  const handleMarkLocalMailRead = useCallback(
    (mailId: string) => {
      updateSave((prev) => markLocalMailReadInSave(prev, mailId));
    },
    [updateSave]
  );

  const handleClaimLocalMail = useCallback(
    (mailId: string): { claimed: boolean; rewards: LocalMailRewards; reason?: string } => {
      const res = claimLocalMailInSave(saveRef.current, mailId);
      if (res.claimed) {
        playGlobalUiSfx('mail');
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        scheduleCloudSaveSync(res.save);
      }
      return { claimed: res.claimed, rewards: res.rewards, reason: res.reason };
    },
    [scheduleCloudSaveSync]
  );

  const handleClaimAllLocalMails = useCallback((): {
    claimedCount: number;
    rewards: LocalMailRewards;
  } => {
    const res = claimAllLocalMailsInSave(saveRef.current);
    if (res.claimedCount > 0) {
      playGlobalUiSfx('mail');
      saveRef.current = res.save;
      persistSaveData(res.save);
      setSave(res.save);
      scheduleCloudSaveSync(res.save);
    }
    return { claimedCount: res.claimedCount, rewards: res.rewards };
  }, [scheduleCloudSaveSync]);

  const handleDownloadSave = useCallback((): { ok: boolean; message: string } => {
    try {
      const json = JSON.stringify(saveRef.current, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skyline-spike-save-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true, message: 'Đã tải tệp lưu game (.json) về máy!' };
    } catch {
      return { ok: false, message: 'Không thể xuất tệp lưu game trên trình duyệt này.' };
    }
  }, []);

  const handleUpgradeStat = useCallback(
    (charId: string, statKey: keyof CharacterAttributes) => {
      updateSave((prev) => {
        const res = upgradeCharacterStatInSave(prev, charId, statKey);
        if (res.upgraded) {
          playGlobalUiSfx('upgrade');
          engineRef.current?.syncTeamLineup(
            buildPlayerTeamRoster(res.save),
            res.save.controlledCharacterId
          );
        } else {
          playGlobalUiSfx('error');
        }
        return res.save;
      });
    },
    [updateSave]
  );

  const handleUpgradeSkill = useCallback(
    (charId: string) => {
      updateSave((prev) => {
        const res = upgradeCharacterSkillInSave(prev, charId);
        if (res.upgraded) {
          playGlobalUiSfx('upgrade');
          engineRef.current?.syncTeamLineup(
            buildPlayerTeamRoster(res.save),
            res.save.controlledCharacterId
          );
        } else {
          playGlobalUiSfx('error');
        }
        return res.save;
      });
    },
    [updateSave]
  );

  const handleUpdateLineup = useCallback(
    (nextLineup: [string, string, string], nextControlledId: string) => {
      updateSave((prev) => {
        const next = updateActiveLineupAndPresetInSave(prev, nextLineup, nextControlledId);
        engineRef.current?.syncTeamLineup(buildPlayerTeamRoster(next), next.controlledCharacterId);
        return next;
      });
    },
    [updateSave]
  );

  const handleSelectTeamPreset = useCallback(
    (presetId: string) => {
      updateSave((prev) => {
        const next = selectTeamPresetInSave(prev, presetId);
        engineRef.current?.syncTeamLineup(buildPlayerTeamRoster(next), next.controlledCharacterId);
        return next;
      });
    },
    [updateSave]
  );

  const handleRenameTeamPreset = useCallback(
    (presetId: string, newName: string) => {
      updateSave((prev) => renameTeamPresetInSave(prev, presetId, newName));
    },
    [updateSave]
  );

  const handleTrainPairBond = useCallback(
    (
      idA: string,
      idB: string
    ): { trained: boolean; leveledUp: boolean; newLevel: number; reason?: string } => {
      const res = trainPairBondInSave(saveRef.current, idA, idB);
      if (res.trained) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        engineRef.current?.setVfxPack(res.save.equippedVfxPackId ?? 'additive_atlas');
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(res.save),
          res.save.controlledCharacterId
        );
      }
      return {
        trained: res.trained,
        leveledUp: res.leveledUp,
        newLevel: res.newLevel,
        reason: res.reason,
      };
    },
    []
  );

  const handleExecuteGachaPull = useCallback(
    (bannerId: GachaBannerId, count: 1 | 10): GachaPullBatchResult => {
      const { save: nextSave, batch } = executeGachaPull(saveRef.current, bannerId, count);
      if (batch.ok) {
        saveRef.current = nextSave;
        persistSaveData(nextSave);
        setSave(nextSave);
      }
      return batch;
    },
    []
  );

  const handleSelectBannerFeatured = useCallback(
    (bannerId: GachaBannerId, charId: string) => {
      updateSave((prev) => setBannerFeaturedCharacter(prev, bannerId, charId));
    },
    [updateSave]
  );

  const handleAwakenCharacter = useCallback(
    (charId: string): { awakened: boolean; reason?: string } => {
      const res = awakenCharacterInSave(saveRef.current, charId);
      if (res.awakened) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        engineRef.current?.setVfxPack(res.save.equippedVfxPackId ?? 'additive_atlas');
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(res.save),
          res.save.controlledCharacterId
        );
      }
      return { awakened: res.awakened, reason: res.reason };
    },
    []
  );

  const handleUnlockSpecNode = useCallback(
    (charId: string, nodeId: string): { ok: boolean; reason?: string } => {
      const res = unlockSpecializationNodeInSave(saveRef.current, charId, nodeId);
      if (res.ok) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { ok: res.ok, reason: res.reason };
    },
    []
  );

  const handleAllocateSpecAP = useCallback(
    (charId: string, nodeId: string): { ok: boolean; reason?: string } => {
      const res = allocateSpecializationNodeAPInSave(saveRef.current, charId, nodeId);
      if (res.ok) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        engineRef.current?.setVfxPack(res.save.equippedVfxPackId ?? 'additive_atlas');
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(res.save),
          res.save.controlledCharacterId
        );
      }
      return { ok: res.ok, reason: res.reason };
    },
    []
  );

  const handleDeallocateSpecAP = useCallback(
    (charId: string, nodeId: string): { ok: boolean; reason?: string } => {
      const res = deallocateSpecializationNodeAPInSave(saveRef.current, charId, nodeId);
      if (res.ok) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        engineRef.current?.setVfxPack(res.save.equippedVfxPackId ?? 'additive_atlas');
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(res.save),
          res.save.controlledCharacterId
        );
      }
      return { ok: res.ok, reason: res.reason };
    },
    []
  );

  const handleResetSpecAP = useCallback((charId: string) => {
    const nextSave = resetCharacterSpecPresetAPInSave(saveRef.current, charId);
    saveRef.current = nextSave;
    persistSaveData(nextSave);
    setSave(nextSave);
    engineRef.current?.syncTeamLineup(
      buildPlayerTeamRoster(nextSave),
      nextSave.controlledCharacterId
    );
  }, []);

  const handleSwitchSpecPreset = useCallback((charId: string, presetIndex: 0 | 1 | 2) => {
    const nextSave = switchCharacterSpecPresetInSave(saveRef.current, charId, presetIndex);
    saveRef.current = nextSave;
    persistSaveData(nextSave);
    setSave(nextSave);
    engineRef.current?.syncTeamLineup(
      buildPlayerTeamRoster(nextSave),
      nextSave.controlledCharacterId
    );
  }, []);

  const handleOpenCollection = useCallback((focusCharId?: string) => {
    setCollectionFocusId(focusCharId ?? null);
    engineRef.current?.setScreen('collection');
  }, []);

  const handleClaimMission = useCallback(
    (missionId: string): { claimed: boolean; reason?: string } => {
      const res = claimClubMissionInSave(saveRef.current, missionId);
      if (res.claimed) {
        playGlobalUiSfx('reward');
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { claimed: res.claimed, reason: res.reason };
    },
    []
  );

  const handleClaimAchievement = useCallback(
    (
      achievementId: string
    ): { claimed: boolean; unlockedTitleLabel?: string; reason?: string } => {
      const res = claimAchievementInSave(saveRef.current, achievementId);
      if (res.claimed) {
        playGlobalUiSfx('reward');
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return {
        claimed: res.claimed,
        unlockedTitleLabel: res.unlockedTitleLabel,
        reason: res.reason,
      };
    },
    []
  );

  const handleEquipTitle = useCallback(
    (titleId: string | null): { equipped: boolean; reason?: string } => {
      const res = equipTitleInSave(saveRef.current, titleId);
      if (res.equipped) {
        playGlobalUiSfx('equip');
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { equipped: res.equipped, reason: res.reason };
    },
    []
  );

  const handlePurchaseShopItem = useCallback(
    (
      itemId: ClubShopItemId,
      options?: PurchaseShopOptions
    ): { purchased: boolean; message: string } => {
      const res = purchaseClubShopItemInSave(saveRef.current, itemId, options);
      if (res.purchased) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
        engineRef.current?.setVfxPack(res.save.equippedVfxPackId ?? 'additive_atlas');
        engineRef.current?.syncTeamLineup(
          buildPlayerTeamRoster(res.save),
          res.save.controlledCharacterId
        );
      }
      return { purchased: res.purchased, message: res.message };
    },
    []
  );

  const handleExchangeFragments = useCallback(
    (fromTier: 'C' | 'B' | 'A' | 'S', count: number = 1): { exchanged: boolean; message: string } => {
      const res = exchangeTieredFragmentsInSave(saveRef.current, fromTier, count);
      if (res.exchanged) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { exchanged: res.exchanged, message: res.message };
    },
    []
  );

  const handleEquipBallSkin = useCallback(
    (skinId: BallSkinId) => {
      updateSave((prev) => equipBallSkinInSave(prev, skinId));
    },
    [updateSave]
  );

  const handleEquipShoe = useCallback(
    (shoeId: ShoeCosmeticId) => {
      updateSave((prev) => equipShoeInSave(prev, shoeId));
    },
    [updateSave]
  );

  const handleEquipVfxPack = useCallback(
    (vfxPackId: VfxPackId) => {
      updateSave((prev) => equipVfxPackInSave(prev, vfxPackId));
      engineRef.current?.setVfxPack(vfxPackId);
    },
    [updateSave]
  );

  const handleEquipCharStyle = useCallback(
    (charStyleId: CharacterVisualStyleId) => {
      updateSave((prev) => equipCharStyleInSave(prev, charStyleId));
      engineRef.current?.setCharacterVisualStyle(charStyleId);
    },
    [updateSave]
  );

  const handlePurchaseCourtSkin = useCallback(
    (skinId: CourtSkinId): { purchased: boolean; message: string } => {
      const res = purchaseCourtSkinInSave(saveRef.current, skinId);
      if (res.purchased) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { purchased: res.purchased, message: res.message };
    },
    []
  );

  const handleEquipCourtSkin = useCallback(
    (skinId: CourtSkinId | null): { equipped: boolean; message: string } => {
      const res = equipCourtSkinInSave(saveRef.current, skinId);
      if (res.equipped) {
        saveRef.current = res.save;
        persistSaveData(res.save);
        setSave(res.save);
      }
      return { equipped: res.equipped, message: res.message };
    },
    []
  );

  const handleToggleOverrideStoryCourtWithSkin = useCallback(
    (enabled: boolean) => {
      updateSave((prev) => setOverrideStoryCourtWithSkinInSave(prev, enabled));
    },
    [updateSave]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      updateSave((prev) => {
        const nextSettings: GameSettings = { ...prev.settings, ...patch };
        if (patch.muted !== undefined) engineRef.current?.setMuted(patch.muted);
        if (patch.volume !== undefined) engineRef.current?.setVolume(patch.volume);
        if (patch.sfxVolume !== undefined) engineRef.current?.setSfxVolume(patch.sfxVolume);
        if (patch.uiVolume !== undefined) engineRef.current?.setUiVolume(patch.uiVolume);
        if (patch.voiceVolume !== undefined) engineRef.current?.setVoiceVolume(patch.voiceVolume);
        if (patch.bgmVolume !== undefined) engineRef.current?.setBgmVolume(patch.bgmVolume);
        if (patch.stereoPanEnabled !== undefined) {
          engineRef.current?.setStereoPanEnabled(patch.stereoPanEnabled);
        }
        if (patch.courtPaLanguage !== undefined) {
          engineRef.current?.setCourtPaLanguage(patch.courtPaLanguage);
        }
        if (patch.defaultDifficulty !== undefined)
          engineRef.current?.setDifficulty(patch.defaultDifficulty);
        if (patch.showAiDebug !== undefined) engineRef.current?.setAiDebug(patch.showAiDebug);
        if (patch.approachMode !== undefined) {
          engineRef.current?.setApproachMode(Boolean(patch.approachMode));
        }
        if (patch.beginnerMode !== undefined) {
          const touchNow =
            nextSettings.touchControlsMode === 'on'
              ? true
              : nextSettings.touchControlsMode === 'off'
                ? false
                : autoTouchDetected;
          engineRef.current?.setBeginnerMode(
            resolveBeginnerMode(patch.beginnerMode, touchNow)
          );
        }
        if (patch.backTurnOnRetreat !== undefined) {
          engineRef.current?.setBackTurnOnRetreat(Boolean(patch.backTurnOnRetreat));
        }
        if (patch.separateJumpButton !== undefined) {
          engineRef.current?.setSeparateJumpButton(Boolean(patch.separateJumpButton));
        }
        if (patch.pcControlPreset !== undefined) {
          engineRef.current?.setPcControlPreset(sanitizePcControlPreset(patch.pcControlPreset));
        }
        if (patch.mobileControls !== undefined) {
          engineRef.current?.setTouchControlMode(getActiveTouchControlMode(patch.mobileControls));
        }
        if (patch.showTouchDebug !== undefined) {
          engineRef.current?.setDebugEnabled(Boolean(patch.showTouchDebug));
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [updateSave]
  );

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSaveData();
    persistSaveData(fresh);
    setSave(fresh);
    engineRef.current?.setDifficulty(fresh.settings.defaultDifficulty);
    engineRef.current?.setMuted(fresh.settings.muted);
    engineRef.current?.setVolume(fresh.settings.volume);
    engineRef.current?.setSfxVolume(fresh.settings.sfxVolume ?? AUDIO_CONFIG.defaults.sfxVolume);
    engineRef.current?.setUiVolume(fresh.settings.uiVolume ?? AUDIO_CONFIG.defaults.uiVolume);
    engineRef.current?.setVoiceVolume(
      fresh.settings.voiceVolume ?? AUDIO_CONFIG.defaults.voiceVolume
    );
    engineRef.current?.setBgmVolume(fresh.settings.bgmVolume ?? AUDIO_CONFIG.defaults.bgmVolume);
    engineRef.current?.setStereoPanEnabled(
      fresh.settings.stereoPanEnabled ?? AUDIO_CONFIG.defaults.stereoPanEnabled
    );
    engineRef.current?.setCourtPaLanguage(fresh.settings.courtPaLanguage ?? 'en');
    engineRef.current?.setApproachMode(Boolean(fresh.settings.approachMode));
    engineRef.current?.setSeparateJumpButton(Boolean(fresh.settings.separateJumpButton));
    engineRef.current?.setPcControlPreset(sanitizePcControlPreset(fresh.settings.pcControlPreset));
    engineRef.current?.setTouchControlMode(getActiveTouchControlMode(fresh.settings.mobileControls));
    engineRef.current?.setAiDebug(fresh.settings.showAiDebug);
    engineRef.current?.syncTeamLineup(buildPlayerTeamRoster(fresh), fresh.controlledCharacterId);
  }, []);

  const handleUpdatePreviewAppearance = useCallback(
    (charId: string, patch: CharacterAppearancePatch) => {
      setAppearanceOverrides((prev) => {
        const cur = prev[charId] ?? {};
        return {
          ...prev,
          [charId]: {
            ...cur,
            ...patch,
            palette: { ...cur.palette, ...patch.palette },
            hair: { ...cur.hair, ...patch.hair },
            eyes: { ...cur.eyes, ...patch.eyes },
            outfit: { ...cur.outfit, ...patch.outfit },
          },
        };
      });
    },
    []
  );

  const handleResetPreviewAppearance = useCallback((charId: string) => {
    setAppearanceOverrides((prev) => {
      if (!prev[charId]) return prev;
      const next = { ...prev };
      delete next[charId];
      return next;
    });
  }, []);

  const showTouchControls =
    save.settings.touchControlsMode === 'on'
      ? true
      : save.settings.touchControlsMode === 'off'
        ? false
        : autoTouchDetected;

  // Keep engine mobile input assistance, active control mode, and mobile VFX quality synced with settings & viewport
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setTouchControlMode(getActiveTouchControlMode(save.settings.mobileControls));
    eng.setMobileAssist(save.settings.mobileControls.assist, showTouchControls);
    eng.setBeginnerMode(resolveBeginnerMode(save.settings.beginnerMode, showTouchControls));
    eng.setBackTurnOnRetreat(Boolean(save.settings.backTurnOnRetreat));
    eng.setCharacterVisualStyle(save.equippedCharStyleId ?? 'lineless_spike');
    const targetVfx = resolveMobileVfxPreset(
      save.settings.mobileControls.mobilePerformanceMode,
      autoTouchDetected
    );
    eng.setVfxQuality(targetVfx);
  }, [
    save.settings.beginnerMode,
    save.settings.backTurnOnRetreat,
    save.equippedCharStyleId,
    save.settings.mobileControls.controlMode,
    save.settings.mobileControls.assist,
    save.settings.mobileControls.mobilePerformanceMode,
    showTouchControls,
    autoTouchDetected,
  ]);

  // Show the 3-step quick onboarding overlay on the first time touch controls are enabled
  useEffect(() => {
    if (!showTouchControls || hud.screen !== 'playing') return;
    if (save.settings.mobileControls.onboardingDismissed) return;
    if (typeof window !== 'undefined') {
      const seen = window.localStorage.getItem(TOUCH_ONBOARDING_STORAGE_KEY) === '1';
      if (seen) return;
    }
    setShowTouchOnboarding(true);
  }, [showTouchControls, hud.screen, save.settings.mobileControls.onboardingDismissed]);

  const handleDismissTouchOnboarding = useCallback(() => {
    setShowTouchOnboarding(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(TOUCH_ONBOARDING_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
    handleUpdateSettings({
      mobileControls: {
        ...saveRef.current.settings.mobileControls,
        onboardingDismissed: true,
      },
    });
  }, [handleUpdateSettings]);

  // Context-aware primary button on Match Results modal
  let primaryContinue: (() => void) | undefined;
  let primaryContinueLabel: string | undefined;
  if (hud.screen === 'gameover') {
    if (activeEventId) {
      const evPhase: EventNarrativePhase = hud.winner === 'left' ? 'win' : 'lose';
      const evLines = getEventDialogueLines(
        activeEventId,
        evPhase,
        save.storyFlags ?? []
      );
      if (evLines.length > 0) {
        const evId = activeEventId;
        const ev = getGameEventById(evId);
        const nar = getEventNarrative(evId);
        primaryContinueLabel = 'Xem hội thoại sự kiện ▸';
        primaryContinue = () => {
          setActiveEventId(null);
          setActiveStoryMatch(null);
          setActiveSideStory(null);
          setDialoguePhase(hud.winner === 'left' ? 'event_win' : 'event_lose');
          setActiveCustomDialogue({
            contextId: `event_${evId}_${evPhase}`,
            title: nar?.title ?? ev?.title ?? 'Sự kiện',
            sceneBg: nar?.sceneBg ?? 'regional_arena',
            lines: evLines,
            returnScreen: 'tournament',
            returnTournamentTab: 'events',
          });
          engineRef.current?.setScreen('story_dialogue');
        };
      } else {
        primaryContinueLabel = 'Quay về Sự kiện nhận thưởng ▸';
        primaryContinue = () => {
          setActiveEventId(null);
          setTournamentInitialTab('events');
          engineRef.current?.setScreen('tournament');
        };
      }
    } else if (hud.mode === 'story' && activeStoryMatch) {
      primaryContinueLabel = 'Xem hội thoại sau trận ▸';
      primaryContinue = () => {
        setActiveCustomDialogue(null);
        setDialoguePhase(hud.winner === 'left' ? 'post_win' : 'post_lose');
        engineRef.current?.setScreen('story_dialogue');
      };
    } else if (hud.mode === 'tournament') {
      const tour = save.activeTournament;
      if (tour && tour.currentRound === 'complete') {
        const won = tour.championId === PLAYER_TEAM_ID;
        const formatId = tour.formatId ?? 'cup_summer_8';
        const tourPhase = won ? 'champion' : 'defeat';
        const tourLines = getTournamentDialogueLines(
          formatId,
          tourPhase,
          save.storyFlags ?? []
        );
        if (tourLines.length > 0) {
          const nar = getTournamentNarrative(formatId);
          primaryContinueLabel = won ? 'Lễ đăng quang Giải đấu ▸' : 'Tổng kết Giải đấu ▸';
          primaryContinue = () => {
            setActiveStoryMatch(null);
            setActiveSideStory(null);
            setDialoguePhase(won ? 'tour_champion' : 'tour_defeat');
            setActiveCustomDialogue({
              contextId: `tour_${tour.id}_${tourPhase}`,
              title: nar?.name ?? tour.formatName ?? 'Giải đấu',
              sceneBg: nar?.sceneBg ?? 'championship_hall',
              lines: tourLines,
              returnScreen: 'tournament',
              returnTournamentTab: 'tournament',
            });
            engineRef.current?.setScreen('story_dialogue');
          };
        } else {
          primaryContinueLabel = 'Quay về nhánh Giải đấu ▸';
          primaryContinue = () => {
            setTournamentInitialTab('tournament');
            engineRef.current?.setScreen('tournament');
          };
        }
      } else {
        primaryContinueLabel = 'Quay về nhánh Giải đấu ▸';
        primaryContinue = () => {
          setTournamentInitialTab('tournament');
          engineRef.current?.setScreen('tournament');
        };
      }
    } else if (hud.mode === 'training' && hud.training) {
      const currentDrill = getTrainingDrillById(hud.training.drillId);
      const unlockStatus = getTrainingUnlockStatus(save.trainingBests);
      const nextId = currentDrill.nextDrillId;
      if (nextId && unlockStatus.unlockedDrillIds.has(nextId)) {
        const nextDrill = getTrainingDrillById(nextId);
        primaryContinueLabel = `Bài tiếp theo: ${nextDrill.name} ▸`;
        primaryContinue = () => handleStartTrainingDrill(nextId);
      } else {
        primaryContinueLabel = 'Tập lại bài này';
        primaryContinue = handleRestartMatch;
      }
    }
  }

  // Compute letterboxed 16:9 stage dimensions for the game canvas while keeping 1280x720 logical coordinates
  const canvasBoxWidth = Math.max(
    160,
    Math.floor(Math.min(viewportSize.width, (viewportSize.height * 16) / 9))
  );
  const canvasBoxHeight = Math.max(
    90,
    Math.floor(Math.min(viewportSize.height, (viewportSize.width * 9) / 16))
  );

  return (
    <main className="sg-viewport relative flex items-center justify-center overflow-hidden bg-[#1A2438]">
      {/* Hidden Safe-Area Probe for F3 mobile telemetry */}
      <div
        ref={safeProbeRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 invisible"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
        }}
      />

      {/* Layer 1: Letterboxed 16:9 Canvas Stage (1280x720 logical resolution, rendered at DPR <= 2) */}
      <div
        className="relative overflow-hidden bg-[#FFF7E9] shadow-[0_0_54px_rgba(10,16,30,0.7)]"
        style={{
          width: `${canvasBoxWidth}px`,
          height: `${canvasBoxHeight}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          draggable={false}
          className="block h-full w-full"
        />
      </div>

      {/* Layer 2: Full-Viewport DOM/React UI Overlays (100% of safe area, never trapped inside the scaled canvas frame) */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {/* 1. Main Menu */}
        {hud.screen === 'title' && (
          <TitleOverlay
            difficulty={hud.difficulty}
            selectedCharacterId={save.controlledCharacterId}
            save={save}
            isTouchDevice={isTouchDevice}
            canInstallPwa={canInstallPwa}
            onInstallPwa={handleInstallPwa}
            onSelectDifficulty={(d) => handleUpdateSettings({ defaultDifficulty: d })}
            onCycleCaptain={handleSelectCharacter}
            onClaimMission={handleClaimMission}
            onClaimAchievement={handleClaimAchievement}
            onEquipTitle={handleEquipTitle}
            onPurchaseShopItem={handlePurchaseShopItem}
            onExchangeFragments={handleExchangeFragments}
            onEquipBallSkin={handleEquipBallSkin}
            onEquipShoe={handleEquipShoe}
            onEquipVfxPack={handleEquipVfxPack}
            onEquipCharStyle={handleEquipCharStyle}
            onPurchaseCourtSkin={handlePurchaseCourtSkin}
            onEquipCourtSkin={handleEquipCourtSkin}
            onToggleOverrideStoryCourtWithSkin={handleToggleOverrideStoryCourtWithSkin}
            selectedCourtTheme={quickCourtThemeOverride}
            onSelectCourtTheme={setQuickCourtThemeOverride}
            onPlayQuick={handlePlayQuick}
            onOpenOnline={handleOpenOnline}
            onOpenStory={() => engineRef.current?.setScreen('story')}
            onOpenTournament={() => {
              setTournamentInitialTab('tournament');
              engineRef.current?.setScreen('tournament');
            }}
            onOpenTraining={() => engineRef.current?.setScreen('training')}
            onStartTutorial={handleOpenTutorialSetup}
            onOpenRecruit={() => engineRef.current?.setScreen('recruit')}
            onOpenCollection={() => handleOpenCollection()}
            onOpenCharacters={() => engineRef.current?.setScreen('select')}
            onOpenTeam={() => engineRef.current?.setScreen('team')}
            onOpenSettings={() => engineRef.current?.setScreen('settings')}
            cloudUsername={cloudUsername}
            unclaimedMailCount={unclaimedMailCount}
            hasDebugFeature={hasDebugFeature}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenMailbox={() => setShowMailboxModal(true)}
            onDownloadSave={handleDownloadSave}
            isFullscreen={isFullscreen}
            fullscreenSupported={fullscreenSupported}
            onToggleFullscreen={handleToggleFullscreen}
          />
        )}

        {/* 1a. Online Multiplayer Hub & Room Lobby (1v1 / 2v2 / 3v3 + Ranked + Leaderboard + Spectator) */}
        {hud.screen === 'online_lobby' && (
          <MultiplayerOverlay
            mpState={mpState}
            onlineRank={save.onlineRank}
            unlockedCharacterIds={save.unlockedCharacterIds}
            defaultCharacterId={save.controlledCharacterId}
            playerLevel={save.level}
            onReconnect={() => {
              const client = ensureMpClient();
              client.connect({ mmr: saveRef.current.onlineRank.mmr });
            }}
            onQuickMatch={(mode: MultiplayerMode, targetScore: number, playerName: string, characterId: string) => {
              ensureMpClient().quickMatch({
                mode,
                targetScore,
                playerName,
                characterId,
                mmr: saveRef.current.onlineRank.mmr,
              });
            }}
            onCreateRoom={(mode: MultiplayerMode, targetScore: number, playerName: string, characterId: string) => {
              ensureMpClient().createRoom({
                mode,
                targetScore,
                playerName,
                characterId,
                mmr: saveRef.current.onlineRank.mmr,
              });
            }}
            onJoinRoom={(roomCode: string, playerName: string, characterId: string) => {
              ensureMpClient().joinRoom(roomCode, {
                playerName,
                characterId,
                mmr: saveRef.current.onlineRank.mmr,
              });
            }}
            onSpectateRoom={(roomCode: string, playerName: string) => {
              ensureMpClient().joinSpectator(roomCode, playerName);
            }}
            onRefreshRooms={handleRefreshRooms}
            onRefreshLeaderboard={handleRefreshLeaderboard}
            onClaimRankMilestone={handleClaimRankMilestone}
            onSendEmote={handleSendOnlineEmote}
            onLeaveRoom={handleOnlineLeaveRoom}
            onSwitchSetting={enabled => mpClientRef.current?.setSwitchSetting(enabled)}
            onToggleReady={(ready: boolean) => {
              mpClientRef.current?.setReady(ready);
            }}
            onSelectSlot={(seatIndex: number) => {
              mpClientRef.current?.selectSlot(seatIndex);
            }}
            onSelectCharacter={(characterId: string) => {
              mpClientRef.current?.selectCharacter(characterId);
            }}
            onStartMatch={(allowSoloBot?: boolean) => {
              mpClientRef.current?.startMatch(Boolean(allowSoloBot));
            }}
            onBack={handleCloseOnlineToTitle}
          />
        )}

        {/* 1b. Gacha Recruitment & Canvas 2D Reveal */}
        {hud.screen === 'recruit' && (
          <RecruitOverlay
            save={save}
            onExecutePull={handleExecuteGachaPull}
            onSelectBannerFeatured={handleSelectBannerFeatured}
            onOpenCollection={handleOpenCollection}
            onBack={() => {
              setGachaPreviewBatch(null);
              engineRef.current?.setTemporaryAudioDuck(false);
              engineRef.current?.returnToTitle();
            }}
            initialMuted={hud.muted}
            onToggleMuted={(muted) => handleUpdateSettings({ muted })}
            onSilenceDuckAudio={(active) => engineRef.current?.setTemporaryAudioDuck(active)}
            externalPreviewBatch={gachaPreviewBatch}
            onClearExternalPreview={() => setGachaPreviewBatch(null)}
            debugUnlocked={hasDebugFeature}
            debugLayers={gachaDebugLayers}
            onToggleDebugLayer={(layer) =>
              setGachaDebugLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))
            }
          />
        )}

        {/* 1c. Character Collection & Awakening Showcase */}
        {hud.screen === 'collection' && (
          <CollectionOverlay
            save={save}
            initialFocusId={collectionFocusId}
            onSelectCaptain={handleSelectCharacter}
            onAwakenCharacter={handleAwakenCharacter}
            onOpenRecruit={() => engineRef.current?.setScreen('recruit')}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 2. Story Mode */}
        {hud.screen === 'story' && (
          <StoryOverlay
            completedMatchIds={save.storyCompletedMatchIds}
            completedSideStoryIds={save.storyCompletedSideStoryIds}
            relationships={save.relationships}
            coins={save.coins}
            gems={save.gems}
            recruitTickets={save.recruitTickets}
            specialTickets={save.specialTickets ?? 0}
            useFreeLineup={Boolean(save.storyUseFreeLineup)}
            onToggleFreeLineup={handleToggleStoryFreeLineup}
            playerLineupIds={save.lineupIds}
            unlockedCharacterIds={save.unlockedCharacterIds}
            onSelectMatch={handleSelectStoryMatch}
            onSelectSideStory={handleSelectSideStory}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 2b. Story VN Dialogue (Campaign Matches, Character Side Stories, Tournament & Event Narratives) */}
        {hud.screen === 'story_dialogue' &&
          (activeStoryMatch || activeSideStory || activeCustomDialogue) && (
            <StoryDialogueOverlay
              match={activeStoryMatch}
              sideStory={activeSideStory}
              phase={dialoguePhase}
              storyChoices={save.storyChoices}
              storyFlags={save.storyFlags}
              customLines={activeCustomDialogue?.lines}
              customTitle={activeCustomDialogue?.title}
              customPhaseLabel={activeCustomDialogue?.phaseLabel}
              customSceneBg={activeCustomDialogue?.sceneBg}
              customContextId={activeCustomDialogue?.contextId}
              onSelectChoice={handleStoryChoice}
              onFinishDialogue={handleFinishStoryDialogue}
            />
          )}

        {/* 3. Tournament & Seasonal Events Mode */}
        {hud.screen === 'tournament' && (
          <TournamentOverlay
            save={save}
            tournament={save.activeTournament}
            history={save.tournamentHistory}
            coins={save.coins}
            gems={save.gems}
            initialTab={tournamentInitialTab}
            onStartNewTournament={handleStartNewTournament}
            onPlayNextMatch={handlePlayNextTournamentMatch}
            onClaimEventReward={handleClaimEventReward}
            onLaunchEventAction={handleLaunchEventAction}
            onViewEventStory={handleViewEventStory}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 4. Training Mode */}
        {hud.screen === 'training' && (
          <TrainingOverlay
            bests={save.trainingBests}
            coins={save.coins}
            gems={save.gems}
            recruitTickets={save.recruitTickets}
            specialTickets={save.specialTickets ?? 0}
            isTouchDevice={showTouchControls || isTouchDevice}
            pcControlPreset={sanitizePcControlPreset(save.settings.pcControlPreset)}
            mobileControlMode={getActiveTouchControlMode(save.settings.mobileControls)}
            ownedCourtSkins={save.ownedCourtSkins}
            equippedCourtSkin={save.equippedCourtSkin}
            selectedCourtTheme={trainingCourtThemeOverride}
            onSelectCourtTheme={setTrainingCourtThemeOverride}
            onStartDrill={handleStartTrainingDrill}
            onStartInteractiveTutorial={handleOpenTutorialSetup}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 5. Character Select, Stat/Skill Upgrade & Specialization */}
        {hud.screen === 'select' && (
          <CharacterSelectOverlay
            selectedCharacterId={save.controlledCharacterId}
            difficulty={hud.difficulty}
            save={save}
            onSelectCharacter={handleSelectCharacter}
            onSelectDifficulty={(d) => engineRef.current?.setDifficulty(d)}
            onUpgradeStat={handleUpgradeStat}
            onUpgradeSkill={handleUpgradeSkill}
            onUnlockSpecNode={handleUnlockSpecNode}
            onAllocateSpecAP={handleAllocateSpecAP}
            onDeallocateSpecAP={handleDeallocateSpecAP}
            onResetSpecAP={handleResetSpecAP}
            onSwitchSpecPreset={handleSwitchSpecPreset}
            onOpenRecruit={() => engineRef.current?.setScreen('recruit')}
            selectedCourtTheme={quickCourtThemeOverride}
            onSelectCourtTheme={setQuickCourtThemeOverride}
            onStartMatch={handlePlayQuick}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 6. Team Management & Synergy */}
        {hud.screen === 'team' && (
          <TeamManagementOverlay
            save={save}
            onUpdateLineup={handleUpdateLineup}
            onSelectPreset={handleSelectTeamPreset}
            onRenamePreset={handleRenameTeamPreset}
            onTrainPairBond={handleTrainPairBond}
            onSwitchCharacterSpecPreset={handleSwitchSpecPreset}
            onOpenCharacters={() => engineRef.current?.setScreen('select')}
            onOpenRecruit={() => engineRef.current?.setScreen('recruit')}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* 7. Settings */}
        {hud.screen === 'settings' && (
          <SettingsOverlay
            settings={save.settings}
            saveVersion={SAVE_VERSION}
            coins={save.coins}
            gems={save.gems}
            recruitTickets={save.recruitTickets}
            specialTickets={save.specialTickets ?? 0}
            isFullscreen={isFullscreen}
            fullscreenSupported={fullscreenSupported}
            canInstallPwa={canInstallPwa}
            isTouchActive={showTouchControls}
            hasDebugFeature={hasDebugFeature}
            f3DebugEnabled={hud.debugEnabled}
            onToggleF3Debug={() => engineRef.current?.toggleDebug()}
            onOpenF4Preview={() => {
              if (hasDebugFeature) setShowCharacterPreview(true);
            }}
            onToggleFullscreen={handleToggleFullscreen}
            onInstallPwa={handleInstallPwa}
            onUpdateSettings={handleUpdateSettings}
            onOpenMobileLayoutEditor={() => setShowMobileLayoutEditor(true)}
            onOpenTouchOnboarding={() => setShowTouchOnboarding(true)}
            onUploadSave={uploadSave}
            uploadingSave={uploadingSave}
            uploadNotice={uploadNotice}
            onResetSave={handleResetSave}
            onBack={() => engineRef.current?.returnToTitle()}
          />
        )}

        {/* Active Gameplay HUD */}
        {(hud.screen === 'playing' || hud.screen === 'paused') && (
          <MatchHud
            hud={hud}
            touchControlsActive={showTouchControls}
            isTouchDevice={isTouchDevice}
            showTouchDebug={Boolean(save.settings.showTouchDebug)}
            viewportSize={viewportSize}
            uiScale={uiScale}
            safeInsets={safeInsets}
            onToggleMute={() => handleUpdateSettings({ muted: !hud.muted })}
            onToggleDebugCollapse={() => engineRef.current?.toggleDebugCollapsed()}
            onCloseDebug={() => {
              engineRef.current?.closeAllDebug();
              if (save.settings.showAiDebug || save.settings.showTouchDebug) {
                handleUpdateSettings({ showAiDebug: false, showTouchDebug: false });
              }
            }}
            onChangeHitboxScale={(scale) => engineRef.current?.setHitboxScale(scale)}
            onChangeHitLeniency={(px) => engineRef.current?.setHitLeniency(px)}
            onChangeHitstopScale={(scale) => engineRef.current?.setHitstopScale(scale)}
            onChangeShakeScale={(scale) => engineRef.current?.setShakeScale(scale)}
            onSelectSkillPreview={(skillId, charId) =>
              engineRef.current?.setSkillPreview(skillId, charId)
            }
            onToggleSkillPreviewLoop={(loop) => engineRef.current?.setSkillPreviewLoop(loop)}
            onChangeSkillPreviewSpeed={(scale) => engineRef.current?.setSkillPreviewSpeed(scale)}
            onChangeVfxQuality={(preset) => engineRef.current?.setVfxQuality(preset)}
            onChangeVfxSettings={(patch) => engineRef.current?.setVfxSettings(patch)}
            onTriggerGeneralVfxTest={(kind) => engineRef.current?.triggerGeneralVfxTest(kind)}
            onSelectCourtTheme={(themeId) => engineRef.current?.setCourtTheme(themeId)}
            onToggleCourtLayer={(layer) => {
              const cur = engineRef.current?.getCourtLayerVisibility();
              if (!cur) return;
              engineRef.current?.setCourtLayerVisibility({ [layer]: !cur[layer] });
            }}
            onTriggerCrowdCheer={() => engineRef.current?.triggerCrowdCheerTest()}
            onPreviewGachaRarity={(rarity) => {
              setGachaPreviewBatch(buildPreviewBatchForRarity(rarity, 1));
              engineRef.current?.setScreen('recruit');
            }}
            gachaDebugLayers={gachaDebugLayers}
            onToggleGachaDebugLayer={(layer) =>
              setGachaDebugLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))
            }
            onReplaySkillPreview={() => engineRef.current?.triggerSkillPreviewOnce()}
            onResetHitboxDebug={() => engineRef.current?.resetHitboxDebug()}
            onPause={() => engineRef.current?.pauseGame()}
            onTriggerSkill={() => {
              engineRef.current?.setVirtualInput('skill', true);
              requestAnimationFrame(() => engineRef.current?.setVirtualInput('skill', false));
            }}
            onSkipTutorial={() => engineRef.current?.skipTutorial()}
            onSendOnlineEmote={handleSendOnlineEmote}
            onLeaveSpectator={handleOnlineLeaveRoom}
          />
        )}

        {/* Mobile / Touch Virtual Controls (hidden for read-only spectators) */}
        <TouchControls
          visible={
            hud.screen === 'playing' &&
            showTouchControls &&
            !showMobileLayoutEditor &&
            !showTouchOnboarding &&
            !(hud.mode === 'online' && hud.onlineMeta?.isSpectator)
          }
          settings={save.settings.mobileControls}
          separateJumpButton={Boolean(save.settings.separateJumpButton)}
          rallyPhase={hud.rallyPhase}
          isHumanServing={hud.isHumanServing}
          serveStyle={hud.serveStyle}
          timingQuality={hud.timingQuality}
          touchTeam={hud.touchTeam}
          touchCount={hud.touchCount}
          humanGrounded={hud.humanGrounded}
          humanNearNet={hud.humanNearNet}
          opponentAttacking={Boolean(hud.opponentAttacking)}
          ballHighNearHead={Boolean(hud.ballHighNearHead)}
          ballInSpikeZone={Boolean(hud.ballInSpikeZone)}
          recommendedAction={hud.recommendedMobileAction}
          skillReady={hud.humanSkillReady}
          skillActive={hud.humanSkillActive}
          skillCooldownRatio={hud.humanSkillCooldownRatio}
          skillCooldownSec={hud.humanSkillCooldownSec}
          skillColor={hud.humanSkillColor}
          skillIsPassive={hud.humanSkillIsPassive}
          skillMode={hud.humanSkillMode}
          humanHasActiveSkill={hud.humanHasActiveSkill}
          activeStance={hud.humanActiveStance}
          gaugeColor={hud.humanGaugeColor}
          gaugeLabel={hud.humanGaugeLabel}
          spikeStyle={hud.humanSpikeStyle}
          energizeCharging={hud.humanEnergizeCharging}
          energizeGauge={hud.humanEnergizeGauge}
          humanJumpCharging={hud.humanJumpCharging}
          humanJumpChargeRatio={hud.humanJumpChargeRatio}
          humanJumpBoomZone={hud.humanJumpBoomZone}
          humanReceiveStance={hud.humanReceiveStance}
          humanRole={hud.humanRole}
          canSwitchCharacter={hud.canSwitchCharacter}
          switchCooldownActive={hud.switchCooldownActive}
          tutorialHighlightKeys={hud.tutorialState?.active ? hud.tutorialState.highlightKeys : undefined}
          onInput={(k, p) => engineRef.current?.setVirtualInput(k, p)}
          onAxisChange={(ax, ay) => engineRef.current?.setVirtualAxis(ax, ay)}
          onMobileAction={(intent) => engineRef.current?.triggerMobileAction(intent)}
          onSwitchCharacter={() => engineRef.current?.switchHumanCharacter()}
        />

        {/* 3-Step Quick Onboarding Overlay for Touch Controls */}
        <TouchOnboardingModal
          isOpen={showTouchOnboarding}
          onDismiss={handleDismissTouchOnboarding}
        />

        {/* First-time Dismissible 6-Step Tutorial Prompt Modal on Title */}
        <TutorialPromptModal
          isOpen={Boolean(
            hasStartedSession &&
              hud.screen === 'title' &&
              !save.tutorialPromptDismissed &&
              !save.tutorialCompleted &&
              typeof window !== 'undefined' &&
              !new URLSearchParams(window.location.search).get('autostart') &&
              !new URLSearchParams(window.location.search).get('select')
          )}
          onDismiss={handleDismissTutorialPrompt}
          onAccept={handleOpenTutorialSetup}
        />

        {/* Tutorial Step 0: Quick Control Setup Modal before starting Step 1 */}
        <TutorialSetupModal
          isOpen={showTutorialSetupModal}
          device={tutorialSetupDevice}
          save={save}
          onChangeDevice={setTutorialSetupDevice}
          onUpdateSettings={handleUpdateSettings}
          onCancel={() => setShowTutorialSetupModal(false)}
          onLaunch={handleLaunchTutorialStep1}
        />

        {/* Interactive Tutorial Completion Modal */}
        <TutorialCompleteModal
          isOpen={Boolean(hud.screen === 'playing' && hud.tutorialState?.completedAll)}
          rewardSummary={tutorialRewardSummary}
          onReplay={handleLaunchTutorialStep1}
          onFinish={() => engineRef.current?.returnToTitle()}
        />

        {/* Pause & Complete Match Results Modals */}
        <ModalOverlay
          hud={hud}
          lastReward={lastReward}
          lastRankDelta={lastRankDelta}
          showTouchControls={showTouchControls}
          touchControlMode={getActiveTouchControlMode(save.settings.mobileControls)}
          onChangeTouchControlMode={(mode) =>
            handleUpdateSettings({
              mobileControls: switchTouchControlMode(save.settings.mobileControls, mode),
            })
          }
          onOpenMobileLayout={() => setShowMobileLayoutEditor(true)}
          onOpenTouchOnboarding={() => setShowTouchOnboarding(true)}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handleRestartMatch}
          onPrimaryContinue={primaryContinue}
          primaryContinueLabel={primaryContinueLabel}
          onOpenSelect={() => engineRef.current?.setScreen('select')}
          onOpenTrainingList={() => engineRef.current?.setScreen('training')}
          onOpenSettings={() => setShowInMatchSettings(true)}
          onReturnTitle={() => {
            if (hud.mode === 'online') {
              handleCloseOnlineToTitle();
            } else {
              engineRef.current?.returnToTitle();
            }
          }}
          isOnlineHost={Boolean(
            mpState.room && mpState.clientId && mpState.room.hostClientId === mpState.clientId
          )}
          onOnlineRematch={() => mpClientRef.current?.rematch()}
          onOnlineLeaveRoom={handleOnlineLeaveRoom}
        />

        {/* In-Match Settings Overlay (from Pause menu, preserves active local/online match) */}
        {showInMatchSettings && (hud.screen === 'paused' || hud.screen === 'playing') && (
          <SettingsOverlay
            zIndexClass="z-[55]"
            settings={save.settings}
            saveVersion={SAVE_VERSION}
            coins={save.coins}
            gems={save.gems}
            recruitTickets={save.recruitTickets}
            specialTickets={save.specialTickets ?? 0}
            isFullscreen={isFullscreen}
            fullscreenSupported={fullscreenSupported}
            canInstallPwa={canInstallPwa}
            isTouchActive={showTouchControls}
            hasDebugFeature={hasDebugFeature}
            f3DebugEnabled={hud.debugEnabled}
            onToggleF3Debug={() => engineRef.current?.toggleDebug()}
            onOpenF4Preview={() => {
              if (hasDebugFeature) setShowCharacterPreview(true);
            }}
            onToggleFullscreen={handleToggleFullscreen}
            onInstallPwa={handleInstallPwa}
            onUpdateSettings={handleUpdateSettings}
            onOpenMobileLayoutEditor={() => setShowMobileLayoutEditor(true)}
            onOpenTouchOnboarding={() => setShowTouchOnboarding(true)}
            onUploadSave={uploadSave}
            uploadingSave={uploadingSave}
            uploadNotice={uploadNotice}
            onResetSave={handleResetSave}
            onBack={() => setShowInMatchSettings(false)}
          />
        )}

        {/* Interactive Mobile Control Drag-and-Drop Layout Editor */}
        {showMobileLayoutEditor && (
          <MobileLayoutEditor
            settings={save.settings.mobileControls}
            separateJumpButton={Boolean(save.settings.separateJumpButton)}
            onSave={(nextMobile) => handleUpdateSettings({ mobileControls: nextMobile })}
            onClose={() => setShowMobileLayoutEditor(false)}
          />
        )}

        {/* F4 Character Preview Dev Tool (strictly gated on server unlockedFeatures "debug") */}
        {showCharacterPreview && hasDebugFeature && (
          <CharacterPreviewOverlay
            initialCharacterId={save.controlledCharacterId}
            appearanceOverrides={appearanceOverrides}
            onUpdateAppearance={handleUpdatePreviewAppearance}
            onResetCharacterAppearance={handleResetPreviewAppearance}
            onClose={() => setShowCharacterPreview(false)}
          />
        )}

        {/* Firebase Auth (Username + Password), Mailbox/Giftcode, and First-Login Save Migration Modals */}
        <AuthAccountModal
          isOpen={showAuthModal}
          uid={authUser?.uid ?? null}
          username={cloudUsername}
          profile={cloudProfile}
          unclaimedMailCount={unclaimedMailCount}
          onClose={() => {
            playGlobalUiSfx('close_modal');
            setShowAuthModal(false);
          }}
          onLogin={async (u, p) => {
            await loginCloudAccount(u, p);
          }}
          onRegister={async (u, p) => {
            await registerCloudAccount(u, p);
          }}
          onLogout={async () => {
            await logoutCloudAccount();
          }}
          onOpenMailbox={() => {
            playGlobalUiSfx('open_modal');
            setShowMailboxModal(true);
          }}
        />

        <MailboxGiftcodeModal
          isOpen={showMailboxModal}
          isSignedIn={Boolean(authUser?.uid)}
          mails={cloudMails}
          localMails={save.localMails ?? []}
          onClose={() => {
            playGlobalUiSfx('close_modal');
            setShowMailboxModal(false);
          }}
          onOpenAuth={() => {
            playGlobalUiSfx('open_modal');
            setShowAuthModal(true);
          }}
          onRedeemCode={redeemGiftCodeCallable}
          onMarkRead={async (mailId) => {
            if (!authUser?.uid) return;
            await markMailAsRead(authUser.uid, mailId);
          }}
          onClaimMail={async (mailId) => {
            const r = await claimMailCallable(mailId);
            playGlobalUiSfx('mail');
            return r;
          }}
          onClaimAllMail={async () => {
            const r = await claimAllMailCallable();
            playGlobalUiSfx('mail');
            return r;
          }}
          onMarkLocalMailRead={handleMarkLocalMailRead}
          onClaimLocalMail={handleClaimLocalMail}
          onClaimAllLocalMails={handleClaimAllLocalMails}
        />

        <SaveMigrationModal
          isOpen={showMigrationModal}
          localSave={preLoginLocalSaveRef.current ?? save}
          cloudConflictSummary={migrationConflictSummary}
          onConfirmMigrate={handleConfirmMigrateLocalSave}
          onKeepCloud={handleKeepCloudSave}
        />

        {/* Interactive F3 Audio Debug Panel (voice pool, bus meters, last 10 events, audition & simulated rally) */}
        <AudioDebugPanel visible={hud.debugEnabled} />
      </div>

      {/* First Screen: "Chạm để bắt đầu" (requests Fullscreen + Landscape lock on tap) */}
      {!hasStartedSession && (
        <div
          role="button"
          tabIndex={0}
          data-tap-to-start="true"
          onClick={handleTapToStart}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleTapToStart();
            }
          }}
          className="pointer-events-auto fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[var(--ui-ink)]/88 px-6 text-center text-[var(--ui-ink)] backdrop-blur-xs select-none sg-safe-overlay"
        >
          <div className="ui-ink-border-thick ui-shadow-lg relative flex w-full max-w-md flex-col items-center overflow-hidden bg-[var(--ui-surface)]">
            <div className="ui-hazard-stripe h-2.5 w-full border-b-2 border-[var(--ui-ink)]" />
            <div className="flex w-full flex-col items-center gap-3.5 px-6 py-6">
              <div className="ui-ink-border -skew-x-6 bg-[var(--ui-ink)] px-3 py-1 font-anton text-xs tracking-widest text-[var(--ui-accent)] uppercase shadow-[3px_3px_0_var(--ui-primary)]">
                SKYLINE SPIKE · 3V3 ANIME VOLLEYBALL
              </div>
              <h1 className="font-anton text-3xl tracking-wide text-[var(--ui-ink)] uppercase sm:text-4xl">
                Chạm để bắt đầu
              </h1>
              <p className="text-xs leading-relaxed font-semibold text-[var(--ui-muted)] sm:text-sm">
                Kích hoạt chế độ toàn màn hình ngang & âm thanh WebAudio 60fps
              </p>
              <div className="ui-ink-border-thick ui-shadow-sm ui-pressable mt-1 inline-flex items-center gap-2 bg-[var(--ui-accent)] px-7 py-2.5 font-anton text-lg tracking-wider text-[var(--ui-ink)] uppercase">
                <span>CHẠM ĐỂ VÀO SÂN</span>
                <span>▸</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* iOS / Unsupported Fullscreen Small Hint Banner */}
      {showHomeScreenHint && (
        <div
          data-testid="ios-homescreen-hint"
          className="pointer-events-auto ui-ink-border ui-shadow-sm fixed bottom-3 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2.5 bg-[var(--ui-ink)] px-3.5 py-1.5 text-xs font-bold text-white"
        >
          <span className="bg-[var(--ui-accent)] px-1 text-[10px] font-black text-[var(--ui-ink)]">
            PWA
          </span>
          <span>Thêm vào Màn hình chính để chơi toàn màn hình</span>
          <button
            type="button"
            onClick={() => setShowHomeScreenHint(false)}
            className="ml-1 cursor-pointer border border-[var(--ui-accent)] bg-[var(--ui-ink-elevated)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--ui-accent)] hover:bg-[var(--ui-accent)] hover:text-[var(--ui-ink)]"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Full-Screen Portrait Orientation Overlay (auto-pauses active match) */}
      {isPortrait && (
        <div
          data-testid="portrait-rotate-overlay"
          className="pointer-events-auto fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[var(--ui-ink)]/95 px-6 text-center text-[var(--ui-ink)] sg-safe-overlay"
        >
          <div className="ui-ink-border-thick ui-shadow-lg flex w-full max-w-sm flex-col items-center overflow-hidden bg-[var(--ui-surface)]">
            <div className="ui-hazard-stripe h-2.5 w-full border-b-2 border-[var(--ui-ink)]" />
            <div className="flex flex-col items-center gap-3.5 p-6">
              <div className="ui-ink-border ui-shadow-xs bg-[var(--ui-accent)] p-3 text-[var(--ui-ink)]">
                <svg
                  viewBox="0 0 64 64"
                  className="h-12 w-12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="18" y="10" width="28" height="44" rx="3" />
                  <path d="M10 32 A22 22 0 0 1 32 10" stroke="var(--ui-primary)" />
                  <polyline points="27,6 33,10 28,15" stroke="var(--ui-primary)" />
                  <circle cx="32" cy="48" r="1.5" fill="currentColor" />
                </svg>
              </div>
              <h2 className="font-anton text-2xl tracking-wide text-[var(--ui-ink)] uppercase">
                Xoay ngang màn hình
              </h2>
              <p className="text-xs leading-relaxed font-semibold text-[var(--ui-muted)] sm:text-sm">
                Vui lòng xoay ngang thiết bị (Landscape 16:9) để trải nghiệm đầy đủ sân đấu bóng chuyền Skyline Spike và giao diện điều khiển.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
