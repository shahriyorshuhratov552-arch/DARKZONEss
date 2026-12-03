import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { HudButtonEditor } from './components/HudButtonEditor';
import { LanLobbyModal } from './components/LanLobbyModal';
import { PauseOutcomeModal } from './components/PauseOutcomeModal';
import { OfflineIndicator } from './components/PwaUi';
import { PythonSourceModal } from './components/PythonSourceModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { LanMultiplayerClient } from './game/lanClient';
import { sanitizeRoomCode, type DevicePlatform, type LanRoomSummary } from './game/lanProtocol';
import {
  clearActiveMatch,
  createDefaultCareerStats,
  createInitialAmmo,
  DUEL_ROUNDS_TO_WIN,
  DUEL_START_ELO,
  getDuelOpponentConfig,
  getEloRank,
  isPortraitViewport,
  isTouchCapableEnvironment,
  loadActiveMatch,
  loadGameSettings,
  loadGloveSkin,
  loadKnifeLoadout,
  loadPlayerCallsign,
  loadPlayerPrefs,
  loadTouchLayout,
  loadWeaponSkins,
  migrateSettingsForPlatform,
  PC_DEFAULT_MIGRATION_KEY,
  PLAYER_MAX_ARMOR,
  PLAYER_MAX_HP,
  resolveTouchActive,
  saveGameSettings,
  saveGloveSkin,
  saveKnifeLoadout,
  savePlayerCallsign,
  savePlayerPrefs,
  saveTouchLayout,
  saveWeaponSkins,
} from './game/rules';
import type {
  BombSide,
  GameMode,
  GameSettings,
  GloveSkinId,
  HudSnapshot,
  KnifeSkinId,
  SavedActiveMatch,
  ShowcaseKnifeModel,
  ShowcaseMode,
  TouchLayoutConfig,
  WeaponId,
  WeaponSkinLoadout,
} from './game/types';
import { WarZoneEngine } from './game/WarZoneEngine';

const DEFAULT_OPPONENT = getDuelOpponentConfig(DUEL_START_ELO, 0);

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'duel',
  difficulty: 'veteran',
  hp: PLAYER_MAX_HP,
  maxHp: PLAYER_MAX_HP,
  armor: PLAYER_MAX_ARMOR,
  maxArmor: PLAYER_MAX_ARMOR,
  activeWeapon: 'ak47',
  knifeModel: 'butterfly',
  gloveSkin: 'stealth',
  ammo: createInitialAmmo(),
  isReloading: false,
  reloadProgress: 0,
  isAiming: false,
  isInspecting: false,
  isSprinting: false,
  isCrouching: false,
  pointerLocked: false,
  fps: 60,
  scoreboardOpen: false,
  wave: 1,
  totalWaves: 1,
  enemiesAlive: 0,
  kills: 0,
  headshots: 0,
  score: 0,
  shotsFired: 0,
  shotsHit: 0,
  elapsedSeconds: 0,
  damageFlash: 0,
  hitMarker: 0,
  killBannerTimer: 0,
  waveBannerText: '',
  waveBannerTimer: 0,
  crosshairSpread: 0.025,
  pickupToast: '',
  pickupToastTimer: 0,
  duel: {
    playerRounds: 0,
    enemyRounds: 0,
    roundsToWin: DUEL_ROUNDS_TO_WIN,
    currentRound: 1,
    playerElo: DUEL_START_ELO,
    eloBefore: DUEL_START_ELO,
    lastEloDelta: null,
    opponentName: DEFAULT_OPPONENT.name,
    opponentElo: DEFAULT_OPPONENT.elo,
    rankLabel: getEloRank(DUEL_START_ELO).label,
    wins: 0,
    losses: 0,
    streak: 0,
    bestElo: DUEL_START_ELO,
  },
  career: createDefaultCareerStats(),
  killfeed: [],
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = (q: string) => window.matchMedia?.(q)?.matches ?? false;
  return isTouchCapableEnvironment({
    coarsePointer: mq('(pointer: coarse)'),
    finePointer: mq('(pointer: fine)'),
    anyFinePointer: mq('(any-pointer: fine)'),
    noHover: mq('(hover: none)'),
    anyHover: mq('(any-hover: hover)'),
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
  });
}

function loadPlatformAdjustedSettings(isTouchDevice: boolean): GameSettings {
  const loaded = loadGameSettings();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return loaded;
    const alreadyMigrated = window.localStorage.getItem(PC_DEFAULT_MIGRATION_KEY) === '1';
    const { settings: nextSettings, didMigrate } = migrateSettingsForPlatform(
      loaded,
      isTouchDevice,
      alreadyMigrated,
    );
    if (didMigrate) {
      saveGameSettings(nextSettings);
    }
    if (!isTouchDevice && !alreadyMigrated) {
      window.localStorage.setItem(PC_DEFAULT_MIGRATION_KEY, '1');
    }
    return nextSettings;
  } catch {
    return loaded;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WarZoneEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(() => loadPlayerPrefs().selectedWeapon);
  const [callsign, setCallsign] = useState<string>(() => loadPlayerCallsign());
  const [knifeLoadout, setKnifeLoadout] = useState<{ model: ShowcaseKnifeModel; skin: KnifeSkinId }>(
    () => loadKnifeLoadout(),
  );
  const [gloveSkin, setGloveSkin] = useState<GloveSkinId>(() => loadGloveSkin());
  const [weaponSkins, setWeaponSkins] = useState<WeaponSkinLoadout>(() => loadWeaponSkins());
  const [showcaseMode, setShowcaseMode] = useState<ShowcaseMode>('knife');
  const [isTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [settings, setSettings] = useState<GameSettings>(() =>
    loadPlatformAdjustedSettings(isTouchDevice),
  );
  const [touchLayout, setTouchLayout] = useState<TouchLayoutConfig>(() => loadTouchLayout());
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [savedMatch, setSavedMatch] = useState<SavedActiveMatch | null>(() => loadActiveMatch());
  const [showSettings, setShowSettings] = useState(false);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [showPython, setShowPython] = useState(false);
  const [bombSide, setBombSide] = useState<BombSide>('t');

  // LAN 1v1 Multiplayer state
  const lanClientRef = useRef<LanMultiplayerClient | null>(null);
  const [initialRoomParam] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return sanitizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '');
  });
  const [showLanModal, setShowLanModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sanitizeRoomCode(new URLSearchParams(window.location.search).get('room') ?? '').length >= 4;
  });
  const [lanConnected, setLanConnected] = useState(false);
  const [lanRooms, setLanRooms] = useState<LanRoomSummary[]>([]);
  const [lanWaitingCode, setLanWaitingCode] = useState<string | null>(null);
  const [lanError, setLanError] = useState<string | null>(null);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [lanPort, setLanPort] = useState<number>(3000);

  const touchActive = resolveTouchActive(
    settings.controlMode,
    isTouchDevice,
    typeof window !== 'undefined' ? window.location.search : '',
  );

  const rotatedLandscape =
    touchActive && settings.landscapeLock && isPortraitViewport(viewportSize.w, viewportSize.h);
  const compactLandscape = (rotatedLandscape ? viewportSize.w : viewportSize.h) <= 460;

  useEffect(() => {
    const syncViewport = () => {
      setViewportSize({
        w: window.innerWidth,
        h: window.innerHeight,
      });
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  const requestAndroidLandscape = useCallback(() => {
    if (!touchActive || !settings.landscapeLock) return;
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        void rootEl.requestFullscreen().catch(() => {});
      }
      const orientation = screen.orientation as
        | { lock?: (mode: string) => Promise<void> }
        | undefined;
      if (orientation?.lock) {
        void orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock is unsupported in some browsers/iframes; CSS landscape fallback handles it.
    }
  }, [settings.landscapeLock, touchActive]);

  const onHudRef = useRef((next: HudSnapshot) => {
    setHud(next);
  });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSettings = loadGameSettings();
    const initialPrefs = loadPlayerPrefs();

    const engine = new WarZoneEngine(
      mount,
      initialSettings,
      (next) => {
        onHudRef.current(next);
      },
      (saved) => {
        setSavedMatch(saved);
      },
    );
    engineRef.current = engine;
    engine.setTouchModeActive(
      resolveTouchActive(
        initialSettings.controlMode,
        detectTouchDevice(),
        window.location.search,
      ),
    );

    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get('mode');
    const hasExplicitMode =
      paramMode === 'training' || paramMode === 'duel' || paramMode === 'bomb';
    const startMode: GameMode = hasExplicitMode
      ? (paramMode as GameMode)
      : initialPrefs.mode;

    if (params.get('autostart') === '1') {
      engine.startGame(initialPrefs.difficulty, startMode, initialPrefs.selectedWeapon);
    } else if (!hasExplicitMode) {
      const existingMatch = loadActiveMatch();
      if (existingMatch && existingMatch.resumeOnLoad) {
        engine.restoreMatch(existingMatch, 'paused');
      } else if (startMode !== 'duel') {
        engine.setMode(startMode);
      }
    } else if (startMode !== 'duel') {
      engine.setMode(startMode);
    }

    return () => {
      lanClientRef.current?.dispose();
      lanClientRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const myPlatform: DevicePlatform = touchActive ? 'phone' : 'pc';
  const latestLanContextRef = useRef({
    myPlatform,
    selectedWeapon,
    requestAndroidLandscape,
  });
  latestLanContextRef.current = {
    myPlatform,
    selectedWeapon,
    requestAndroidLandscape,
  };

  useEffect(() => {
    const client = new LanMultiplayerClient();
    lanClientRef.current = client;
    client.setCallbacks({
      onConnectionChange: (connected) => {
        setLanConnected(connected);
        if (!connected) {
          setLanWaitingCode(null);
        }
      },
      onRoomsList: (rooms) => {
        setLanRooms(rooms);
      },
      onRoomCreated: (code) => {
        setLanWaitingCode(code);
        setLanError(null);
      },
      onMatchStart: (msg) => {
        setShowLanModal(false);
        setLanWaitingCode(null);
        setLanError(null);
        setShowSettings(false);
        setShowHudEditor(false);
        setShowPython(false);
        const ctx = latestLanContextRef.current;
        ctx.requestAndroidLandscape();
        engineRef.current?.startLanMatch(msg, client, ctx.myPlatform, ctx.selectedWeapon);
      },
      onOpponentState: (msg) => {
        engineRef.current?.handleLanOpponentState(msg);
      },
      onOpponentLoadout: (msg) => {
        engineRef.current?.handleLanOpponentLoadout(msg.loadout);
      },
      onRemoteShot: (msg) => {
        engineRef.current?.handleLanRemoteShot(msg);
      },
      onDamageApplied: (msg) => {
        engineRef.current?.handleLanDamageApplied(msg);
      },
      onRoundOver: (msg) => {
        engineRef.current?.handleLanRoundOver(msg);
      },
      onRoundStart: (msg) => {
        engineRef.current?.handleLanRoundStart(msg);
      },
      onMatchOver: (msg) => {
        engineRef.current?.handleLanMatchOver(msg);
      },
      onOpponentLeft: () => {
        setLanWaitingCode(null);
        engineRef.current?.handleLanOpponentLeft();
      },
      onPing: (ms) => {
        engineRef.current?.setLanPing(ms);
      },
      onError: (message) => {
        setLanError(message);
      },
    });

    if (showLanModal) {
      client.connect();
      void client.fetchLanInfo().then((info) => {
        setLanIps(info.ips);
        setLanPort(info.port);
      });
    }

    return () => {
      client.dispose();
      if (lanClientRef.current === client) {
        lanClientRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchModeActive(touchActive);
  }, [touchActive]);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  const handleModeChange = useCallback(
    (m: GameMode) => {
      savePlayerPrefs({
        mode: m,
        selectedWeapon,
        difficulty: hud.difficulty,
      });
      engineRef.current?.setMode(m);
    },
    [hud.difficulty, selectedWeapon],
  );

  const handleSelectTitleWeapon = useCallback(
    (w: WeaponId) => {
      setSelectedWeapon(w);
      savePlayerPrefs({
        mode: hud.mode,
        selectedWeapon: w,
        difficulty: hud.difficulty,
      });
    },
    [hud.difficulty, hud.mode],
  );

  const handleStart = useCallback(() => {
    requestAndroidLandscape();
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    clearActiveMatch();
    setSavedMatch(null);
    engineRef.current?.startGame(hud.difficulty, hud.mode, selectedWeapon, bombSide);
  }, [bombSide, hud.difficulty, hud.mode, requestAndroidLandscape, selectedWeapon]);

  const handleStartMode = useCallback(
    (targetMode: GameMode) => {
      requestAndroidLandscape();
      setShowSettings(false);
      setShowHudEditor(false);
      setShowPython(false);
      savePlayerPrefs({
        mode: targetMode,
        selectedWeapon,
        difficulty: hud.difficulty,
      });
      clearActiveMatch();
      setSavedMatch(null);
      engineRef.current?.startGame(hud.difficulty, targetMode, selectedWeapon, bombSide);
    },
    [bombSide, hud.difficulty, requestAndroidLandscape, selectedWeapon],
  );

  const handleSelectBombSide = useCallback((side: BombSide) => {
    setBombSide(side);
    engineRef.current?.setBombSide(side);
  }, []);

  const handleStartBomb = useCallback(
    (side: BombSide) => {
      setBombSide(side);
      requestAndroidLandscape();
      setShowSettings(false);
      setShowHudEditor(false);
      setShowPython(false);
      savePlayerPrefs({
        mode: 'bomb',
        selectedWeapon,
        difficulty: hud.difficulty,
      });
      clearActiveMatch();
      setSavedMatch(null);
      engineRef.current?.startGame(hud.difficulty, 'bomb', selectedWeapon, side);
    },
    [hud.difficulty, requestAndroidLandscape, selectedWeapon],
  );

  const handleContinueSavedMatch = useCallback(() => {
    const existing = loadActiveMatch();
    if (!existing) return;
    requestAndroidLandscape();
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    engineRef.current?.restoreMatch(existing, 'paused');
  }, [requestAndroidLandscape]);

  const handleChangeCallsign = useCallback((next: string) => {
    const clean = savePlayerCallsign(next);
    setCallsign(clean);
    engineRef.current?.setPlayerCallsign(clean);
  }, []);

  const handleChangeKnifeLoadout = useCallback((model: ShowcaseKnifeModel, skin: KnifeSkinId) => {
    setKnifeLoadout({ model, skin });
    saveKnifeLoadout(model, skin);
    engineRef.current?.setKnifeLoadout(model, skin);
  }, []);

  const handleChangeGloveSkin = useCallback((skin: GloveSkinId) => {
    setGloveSkin(skin);
    saveGloveSkin(skin);
    engineRef.current?.setGloveSkin(skin);
  }, []);

  const handleChangeWeaponSkins = useCallback((next: WeaponSkinLoadout) => {
    const clean = saveWeaponSkins(next);
    setWeaponSkins(clean);
    engineRef.current?.setWeaponSkins(clean);
  }, []);

  const handleChangeShowcaseMode = useCallback((mode: ShowcaseMode) => {
    setShowcaseMode(mode);
    engineRef.current?.setShowcaseMode(mode);
  }, []);

  const handleDragShowcase = useCallback((dx: number, dy: number) => {
    engineRef.current?.dragShowcase(dx, dy);
  }, []);

  const handleRespawnTraining = useCallback(() => {
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    engineRef.current?.respawnTrainingBots();
    engineRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    requestAndroidLandscape();
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    engineRef.current?.resumeGame();
  }, [requestAndroidLandscape]);

  const handleRestart = useCallback(() => {
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    engineRef.current?.restartGame();
  }, []);

  const handleResetDuelElo = useCallback(() => {
    engineRef.current?.resetDuelProfile();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleInspect = useCallback(() => {
    engineRef.current?.triggerInspect();
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PC_DEFAULT_MIGRATION_KEY, '1');
      }
    } catch {
      // Ignore
    }
    setSettings(next);
    saveGameSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleControlMode = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PC_DEFAULT_MIGRATION_KEY, '1');
      }
    } catch {
      // Ignore
    }
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        controlMode: touchActive ? 'pc' : 'touch',
      };
      saveGameSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, [touchActive]);

  const handleTouchLayoutChange = useCallback((next: TouchLayoutConfig) => {
    const clean = saveTouchLayout(next);
    setTouchLayout(clean);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveGameSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void engineRef.current?.toggleFullscreen();
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchAim = useCallback((dx: number, dy: number) => {
    engineRef.current?.addTouchAim(dx, dy);
  }, []);

  const handleTouchFire = useCallback((down: boolean) => {
    engineRef.current?.setTouchFire(down);
  }, []);

  const handleTouchAds = useCallback(() => {
    engineRef.current?.toggleTouchAds();
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.triggerTouchJump();
  }, []);

  const handleTouchCrouch = useCallback(() => {
    engineRef.current?.toggleTouchCrouch();
  }, []);

  const handleTouchReload = useCallback(() => {
    engineRef.current?.triggerTouchReload();
  }, []);

  const handleTouchBombHold = useCallback((holding: boolean) => {
    engineRef.current?.setTouchBombHold(holding);
  }, []);

  const handleOpenHudEditor = useCallback(() => {
    setShowSettings(false);
    setShowHudEditor(true);
  }, []);

  const buildCurrentLoadout = useCallback(
    () => ({
      weapon: selectedWeapon,
      knifeModel: knifeLoadout.model,
      knifeSkin: knifeLoadout.skin,
      gloveSkin,
      akSkin: weaponSkins.ak47,
      awpSkin: weaponSkins.sniper,
    }),
    [gloveSkin, knifeLoadout.model, knifeLoadout.skin, selectedWeapon, weaponSkins.ak47, weaponSkins.sniper],
  );

  const handleOpenLanModal = useCallback(() => {
    setLanError(null);
    setShowSettings(false);
    setShowHudEditor(false);
    setShowPython(false);
    setShowLanModal(true);
    const client = lanClientRef.current;
    if (client) {
      client.requestRooms();
      void client.fetchLanInfo().then((info) => {
        setLanIps(info.ips);
        setLanPort(info.port);
      });
    }
  }, []);

  const handleLanCreateRoom = useCallback(() => {
    setLanError(null);
    lanClientRef.current?.createRoom(callsign, myPlatform, buildCurrentLoadout());
  }, [buildCurrentLoadout, callsign, myPlatform]);

  const handleLanJoinRoom = useCallback(
    (code: string) => {
      setLanError(null);
      lanClientRef.current?.joinRoom(code, callsign, myPlatform, buildCurrentLoadout());
    },
    [buildCurrentLoadout, callsign, myPlatform],
  );

  const handleLanLeaveRoom = useCallback(() => {
    setLanWaitingCode(null);
    lanClientRef.current?.leaveRoom();
  }, []);

  const handleOpenLanFromOutcome = useCallback(() => {
    engineRef.current?.returnToTitle();
    handleOpenLanModal();
  }, [handleOpenLanModal]);

  const hideCursor =
    hud.phase === 'playing' &&
    hud.pointerLocked &&
    !touchActive &&
    !showSettings &&
    !showHudEditor &&
    !showPython &&
    !showLanModal;

  return (
    <main
      data-platform={touchActive ? 'touch' : 'pc'}
      data-landscape-rotated={rotatedLandscape ? 'true' : 'false'}
      style={
        rotatedLandscape
          ? {
              position: 'fixed',
              top: 0,
              left: 0,
              width: `${viewportSize.h}px`,
              height: `${viewportSize.w}px`,
              transformOrigin: 'top left',
              transform: `translate(${viewportSize.w}px, 0) rotate(90deg)`,
            }
          : undefined
      }
      className={`${rotatedLandscape ? '' : 'relative w-screen h-[100dvh]'} overflow-hidden bg-[#0d1014] ${
        hideCursor ? 'cursor-none' : ''
      }`}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud.phase === 'title' && (
        <TitleScreen
          mode={hud.mode}
          selectedWeapon={selectedWeapon}
          duel={hud.duel}
          career={hud.career}
          callsign={callsign}
          knifeModel={knifeLoadout.model}
          knifeSkin={knifeLoadout.skin}
          gloveSkin={gloveSkin}
          weaponSkins={weaponSkins}
          showcaseMode={showcaseMode}
          settings={settings}
          muted={settings.muted}
          savedMatch={savedMatch}
          onSelectMode={handleModeChange}
          onSelectWeapon={handleSelectTitleWeapon}
          onChangeCallsign={handleChangeCallsign}
          onChangeKnifeLoadout={handleChangeKnifeLoadout}
          onChangeGloveSkin={handleChangeGloveSkin}
          onChangeWeaponSkins={handleChangeWeaponSkins}
          onChangeShowcaseMode={handleChangeShowcaseMode}
          onChangeSettings={handleSettingsChange}
          onResetDuelElo={handleResetDuelElo}
          onStart={handleStart}
          onStartMode={handleStartMode}
          bombSide={bombSide}
          onSelectBombSide={handleSelectBombSide}
          onStartBomb={handleStartBomb}
          onContinueSavedMatch={handleContinueSavedMatch}
          onDragShowcase={handleDragShowcase}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHudEditor={handleOpenHudEditor}
          onOpenLan={handleOpenLanModal}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleControlMode={handleToggleControlMode}
          modalOpen={showSettings || showHudEditor || showPython || showLanModal}
          touchActive={touchActive}
          rotatedLandscape={rotatedLandscape}
          compactLandscape={compactLandscape}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          callsign={callsign}
          showFps={settings.showFps}
          crosshair={settings.crosshair}
          language={settings.language}
          muted={settings.muted}
          touchActive={touchActive}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onPause={handlePause}
          onToggleFullscreen={handleToggleFullscreen}
          onSelectWeapon={handleSelectWeapon}
          onInspect={handleInspect}
        />
      )}

      {hud.phase === 'playing' && touchActive && !showSettings && !showHudEditor && !showPython && (
        <TouchControls
          hud={hud}
          language={settings.language}
          muted={settings.muted}
          layout={touchLayout}
          rotatedLandscape={rotatedLandscape}
          onMove={handleTouchMove}
          onAim={handleTouchAim}
          onFire={handleTouchFire}
          onToggleAds={handleTouchAds}
          onJump={handleTouchJump}
          onToggleCrouch={handleTouchCrouch}
          onReload={handleTouchReload}
          onInspect={handleInspect}
          onSelectWeapon={handleSelectWeapon}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onPause={handlePause}
          onOpenHudEditor={handleOpenHudEditor}
          onBombActionHold={handleTouchBombHold}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'gameover') && (
        <PauseOutcomeModal
          hud={hud}
          touchActive={touchActive}
          language={settings.language}
          knifeModel={knifeLoadout.model}
          knifeSkin={knifeLoadout.skin}
          gloveSkin={gloveSkin}
          weaponSkins={weaponSkins}
          onChangeKnifeLoadout={handleChangeKnifeLoadout}
          onChangeGloveSkin={handleChangeGloveSkin}
          onChangeWeaponSkins={handleChangeWeaponSkins}
          onResume={handleResume}
          onRestart={handleRestart}
          onRespawnTraining={handleRespawnTraining}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHudEditor={handleOpenHudEditor}
          onOpenPython={() => setShowPython(true)}
          onOpenLan={handleOpenLanFromOutcome}
          onToggleControlMode={handleToggleControlMode}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {showLanModal && (
        <LanLobbyModal
          language={settings.language}
          callsign={callsign}
          myPlatform={myPlatform}
          connected={lanConnected}
          waitingRoomCode={lanWaitingCode}
          rooms={lanRooms}
          lanIps={lanIps}
          port={lanPort}
          error={lanError}
          initialRoomCode={initialRoomParam}
          onCreateRoom={handleLanCreateRoom}
          onJoinRoom={handleLanJoinRoom}
          onLeaveRoom={handleLanLeaveRoom}
          onClose={() => setShowLanModal(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          touchLayout={touchLayout}
          touchActive={touchActive}
          onChange={handleSettingsChange}
          onChangeTouchLayout={handleTouchLayoutChange}
          onOpenHudEditor={handleOpenHudEditor}
          onToggleFullscreen={handleToggleFullscreen}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHudEditor && (
        <HudButtonEditor
          layout={touchLayout}
          language={settings.language}
          rotatedLandscape={rotatedLandscape}
          onChange={handleTouchLayoutChange}
          onClose={() => setShowHudEditor(false)}
        />
      )}

      {showPython && (
        <PythonSourceModal
          language={settings.language}
          onClose={() => setShowPython(false)}
        />
      )}

      <OfflineIndicator language={settings.language} />
    </main>
  );
}
