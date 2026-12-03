import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { EnemyManager } from './enemies3d';
import { getWeaponDisplayName } from './i18n';
import {
  applyDuelMatchToProfile,
  applyPlayerDamage,
  BOMB_DEFUSE_SECONDS,
  BOMB_FUSE_SECONDS,
  BOMB_PLANT_SECONDS,
  BOMB_ROUND_SECONDS,
  BOMB_ROUNDS_TO_WIN,
  calculateKillScore,
  checkBombMatchOutcome,
  checkBombRoundWinner,
  checkDuelRoundOutcome,
  clearActiveMatch,
  completeReload,
  computeSupportingFloorY,
  computeWeaponSpread,
  createDefaultDuelProfile,
  createInitialAmmo,
  cycleWeaponSlot,
  DIFFICULTIES,
  DUEL_ROUNDS_TO_WIN,
  getBombPlantSite,
  getDuelDifficultyForElo,
  getDuelOpponentConfig,
  getEloRank,
  hasMeaningfulMatchProgress,
  isNearPlantedBomb,
  loadCareerStats,
  loadDuelProfile,
  loadGloveSkin,
  loadKnifeLoadout,
  loadPlayerCallsign,
  loadWeaponSkins,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_MAX_ARMOR,
  PLAYER_MAX_HP,
  PLAYER_RADIUS,
  pushKillFeedEntry,
  resolveHorizontalCollision,
  resolvePcQuickSwitch,
  saveActiveMatch,
  saveCareerStats,
  saveDuelProfile,
  tickKillFeed,
  TRAINING_BOT_SLOTS,
  WEAPON_ORDER,
  WEAPONS,
} from './rules';
import type {
  BombCompassTarget,
  BombSide,
  BombSiteId,
  CareerStats,
  DifficultyId,
  DuelProfile,
  EnemyArchetype,
  GameMode,
  GamePhase,
  GameSettings,
  GloveSkinId,
  HudSnapshot,
  KillFeedEntry,
  KillFeedTeam,
  KnifeSkinId,
  SavedActiveMatch,
  ShowcaseKnifeModel,
  ShowcaseMode,
  WeaponAmmoState,
  WeaponId,
  WeaponSkinLoadout,
} from './types';
import { KnifeShowcaseStage } from './knifeShowcase3d';
import type { LanMultiplayerClient } from './lanClient';
import type { DevicePlatform, LanPlayerLoadout, LanServerMessage } from './lanProtocol';
import { RemoteOpponentRig } from './remoteOpponent3d';
import { FirstPersonWeaponRig } from './weapons3d';
import { buildMilitaryBaseWorld, type GameWorld } from './world3d';
import { buildDuelArenaWorld } from './duelWorld3d';
import { buildDustWorld } from './dustWorld3d';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
}

interface TracerSlot {
  active: boolean;
  life: number;
  mesh: THREE.Line;
}

// Module-scope reusable math objects (zero GC in tick loop)
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _moveVec = new THREE.Vector3();
const _shootDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WarZoneEngine {
  private readonly mountEl: HTMLElement;
  private readonly onHudUpdate: (hud: HudSnapshot) => void;
  private readonly sound = new SoundEngine();

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly weaponRig: FirstPersonWeaponRig;
  private readonly showcase: KnifeShowcaseStage;
  private world: GameWorld;
  private activeMapKind: 'base' | 'duel' | 'dust' = 'duel';
  private readonly enemyMgr: EnemyManager;
  private readonly remoteOpponent: RemoteOpponentRig;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;

  // Pooled particles (96 impact/spark cubes) & 12 tracers
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private readonly tracers: TracerSlot[] = [];
  private tracerCursor = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private mouseLeftJustPressed = false;
  private mouseRightJustPressed = false;
  private dragAiming = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private touchModeActive = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFireDown = false;
  private touchFireJustPressed = false;

  // Game state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'duel';
  private difficulty: DifficultyId = 'veteran';
  private settings: GameSettings;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 21.5); // feet position
  private playerVel = new THREE.Vector3();
  private yaw = 0; // facing -Z (north toward base center)
  private pitch = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private stepDistAccum = 0;
  private crouchToggled = false;
  private touchCrouch = false;
  private scoreboardOpen = false;
  private currentFps = 60;
  private fpsSampleFrames = 0;
  private fpsSampleElapsed = 0;
  private currentEyeHeight = PLAYER_EYE_HEIGHT;

  private hp = PLAYER_MAX_HP;
  private armor = PLAYER_MAX_ARMOR;
  private activeWeapon: WeaponId = 'ak47';
  private previousWeapon: WeaponId = 'karambit';
  private lastWheelSwitchAt = 0;
  private knifeModel: ShowcaseKnifeModel = 'butterfly';
  private knifeSkin: KnifeSkinId = 'galaxy';
  private gloveSkin: GloveSkinId = 'stealth';
  private weaponSkins: WeaponSkinLoadout = loadWeaponSkins();
  private ammo: Record<WeaponId, WeaponAmmoState> = createInitialAmmo();
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private recoilRecoveryPitch = 0;
  private trauma = 0;
  private hitstopTimer = 0;

  // Match metrics
  private wave = 1;
  private kills = 0;
  private headshots = 0;
  private score = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private elapsedSeconds = 0;
  private nextWaveDelay = 0;
  private trainingRespawns: Array<{ slotIndex: number; timer: number }> = [];

  // Duel 1v1 & Elo state
  private duelProfile: DuelProfile = loadDuelProfile();
  private careerStats: CareerStats = loadCareerStats();
  private duelPlayerRounds = 0;
  private duelEnemyRounds = 0;
  private duelCurrentRound = 1;
  private duelRoundState: 'fighting' | 'round_over' = 'fighting';
  private duelRoundDelay = 0;
  private duelEloBefore = this.duelProfile.elo;
  private duelLastDelta: number | null = null;
  private duelOpponent = getDuelOpponentConfig(this.duelProfile.elo, this.duelProfile.wins + this.duelProfile.losses);

  // LAN 1v1 state
  private lanClient: LanMultiplayerClient | null = null;
  private lanRoomCode: string | null = null;
  private lanYourSlot: 0 | 1 = 0;
  private lanMyPlatform: DevicePlatform = 'pc';
  private lanOpponentPlatform: DevicePlatform = 'pc';
  private lanOpponentLoadout: LanPlayerLoadout | null = null;
  private lanOpponentWeapon: WeaponId = 'ak47';
  private lanPingMs: number | null = null;
  private lanSyncTimer = 0;
  private lanFiredThisTick = false;

  // de_dust 5v5 Bomb Defusal state
  private bombSide: BombSide = 't';
  private bombPlayerAlive = true;
  private bombTRounds = 0;
  private bombCtRounds = 0;
  private bombCurrentRound = 1;
  private bombRoundPhase: 'fighting' | 'planted' | 'round_over' = 'fighting';
  private bombRoundDelay = 0;
  private bombRoundTimeLeft = BOMB_ROUND_SECONDS;
  private bombPlanted = false;
  private bombPlantedSite: BombSiteId | null = null;
  private bombPlantedPos = new THREE.Vector3();
  private bombFuseLeft = BOMB_FUSE_SECONDS;
  private bombDefused = false;
  private bombActionProgress = 0;
  private bombActionKind: 'plant' | 'defuse' | null = null;
  private bombBotActionActive = false;
  private bombBeepTimer = 0;
  private touchBombHold = false;

  // Visual timers & Killfeed
  private playerCallsign = loadPlayerCallsign();
  private killfeed: KillFeedEntry[] = [];
  private nextKillFeedId = 1;
  private damageFlash = 0;
  private hitMarker = 0;
  private killBannerTimer = 0;
  private waveBannerText = '';
  private waveBannerTimer = 0;
  private pickupToast = '';
  private pickupToastTimer = 0;

  // Loop & autosave
  private frameId = 0;
  private lastTime = performance.now();
  private elapsedTotal = 0;
  private hudThrottleTimer = 0;
  private autoSaveTimer = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private readonly onSavedMatchChange?: (saved: SavedActiveMatch | null) => void;

  constructor(
    mountEl: HTMLElement,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HudSnapshot) => void,
    onSavedMatchChange?: (saved: SavedActiveMatch | null) => void,
  ) {
    this.mountEl = mountEl;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.onSavedMatchChange = onSavedMatchChange;
    this.sound.setVolume(this.settings.volume, this.settings.muted);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    mountEl.appendChild(this.renderer.domElement);

    // Scene & horizon-matched desert haze
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xc5b89e);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xc5b89e, 0.0085);

    // Studio IBL reflections so metals & weapon optics look rich
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    const aspect = (mountEl.clientWidth || window.innerWidth) / Math.max(1, mountEl.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, aspect, 0.05, 420);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Subtle dedicated viewmodel key & cool rim lights for Source 2-style metallic bevel speculars
    const vmKeyLight = new THREE.PointLight(0xfff1dc, 1.35, 1.4, 2);
    vmKeyLight.position.set(-0.18, 0.24, -0.14);
    const vmRimLight = new THREE.PointLight(0xa6ccf0, 0.9, 1.4, 2);
    vmRimLight.position.set(0.28, 0.08, -0.45);
    this.camera.add(vmKeyLight, vmRimLight);

    // Warm Sun + Cool Sky Hemisphere
    this.hemiLight = new THREE.HemisphereLight(0x9ec4e6, 0x6b5a44, 0.82);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.1);
    this.sunLight.position.set(48, 72, 34);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.shadows;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    // Weapon Rig attached to Camera
    this.weaponRig = new FirstPersonWeaponRig();
    this.camera.add(this.weaponRig.container);
    this.weaponRig.container.visible = false; // hidden on title tour

    // Menu 3D Rotating Knife Showcase Stage & First-Person Knife/Glove Loadout
    const savedKnife = loadKnifeLoadout();
    const savedGlove = loadGloveSkin();
    const savedWeaponSkins = loadWeaponSkins();
    this.knifeModel = savedKnife.model;
    this.knifeSkin = savedKnife.skin;
    this.gloveSkin = savedGlove;
    this.weaponSkins = savedWeaponSkins;
    this.showcase = new KnifeShowcaseStage(aspect, this.scene.environment);
    this.showcase.setLoadout(savedKnife.model, savedKnife.skin);
    this.showcase.setGloveSkin(savedGlove);
    this.showcase.setAkSkin(savedWeaponSkins.ak47);
    this.showcase.setAwpSkin(savedWeaponSkins.sniper);
    this.weaponRig.setKnifeModel(savedKnife.model);
    this.weaponRig.setKnifeSkin(savedKnife.skin);
    this.weaponRig.setGloveSkin(savedGlove);
    this.weaponRig.setAkSkin(savedWeaponSkins.ak47);
    this.weaponRig.setAwpSkin(savedWeaponSkins.sniper);

    // Duel Arena World (default)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.showcase.setNewYearSeason(this.settings.newYearSeason);
    this.world = buildDuelArenaWorld(
      this.scene,
      maxAniso,
      !this.isSoftwareGl && this.settings.shadows,
      this.settings.newYearSeason,
    );
    this.applyWorldAtmosphere(this.world);

    // Enemy Manager & LAN Remote Opponent
    this.enemyMgr = new EnemyManager(
      this.scene,
      !this.isSoftwareGl && this.settings.shadows,
      this.world.textures.contactShadowMap,
    );
    this.remoteOpponent = new RemoteOpponentRig(
      this.scene,
      !this.isSoftwareGl && this.settings.shadows,
      this.world.textures.contactShadowMap,
    );

    // Pooled particle InstancedMesh (96 slots)
    const pGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 96);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 96; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.3,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Pooled tracers (12 slots)
    for (let i = 0; i < 12; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, -1),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Line(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.tracers.push({ active: false, life: 0, mesh });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncBodyState();
    this.emitHud(true);
    this.renderCurrentFrame();

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('beforeunload', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.onResize();
      });
      this.resizeObserver.observe(this.mountEl);
    }
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('beforeunload', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.touchModeActive) return;
    if (Math.abs(e.deltaY) < 4) return;
    const now = performance.now();
    if (now - this.lastWheelSwitchAt < 110) return;
    this.lastWheelSwitchAt = now;
    const delta: 1 | -1 = e.deltaY > 0 ? 1 : -1;
    this.selectWeapon(cycleWeaponSlot(this.activeWeapon, delta));
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.showcase.resize(w / h);
    this.renderer.setSize(w, h, false);
    this.renderCurrentFrame();
  };

  private onBlur = () => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.dragAiming = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireDown = false;
    this.touchFireJustPressed = false;
    this.touchBombHold = false;
    if (this.scoreboardOpen) {
      this.scoreboardOpen = false;
      this.syncBodyState();
      this.emitHud(true);
    }
  };

  private onPageHide = () => {
    this.persistProgressNow(true);
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onBlur();
      this.persistProgressNow(true);
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(true);
  };

  private isPlayerCrouching(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.mode === 'bomb' && !this.bombPlayerAlive) return false;
    return (
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.crouchToggled ||
      this.touchCrouch
    );
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
        return;
      }
    }

    if (this.phase !== 'playing') return;

    if (code === 'ControlLeft' || code === 'ControlRight') {
      e.preventDefault();
    } else if (code === 'Tab') {
      e.preventDefault();
      if (!this.touchModeActive && !this.scoreboardOpen) {
        this.scoreboardOpen = true;
        this.syncBodyState();
        this.emitHud(true);
      }
      this.keys.add(code);
      return;
    }

    if (!this.keys.has(code)) {
      if (code === 'Space') {
        this.jumpBuffer = 0.12;
        this.crouchToggled = false;
        this.touchCrouch = false;
      } else if (code === 'KeyC') {
        e.preventDefault();
        this.crouchToggled = !this.crouchToggled;
        this.syncBodyState();
        this.emitHud(true);
      } else if (code === 'ControlLeft' || code === 'ControlRight') {
        this.keys.add(code);
        this.syncBodyState();
        this.emitHud(true);
        return;
      } else if (code === 'KeyR') {
        this.startReload();
      } else if (code === 'Digit1') {
        this.selectWeapon('ak47');
      } else if (code === 'Digit2') {
        this.selectWeapon('m4a1');
      } else if (code === 'Digit3') {
        this.selectWeapon('pistol');
      } else if (code === 'Digit4') {
        this.selectWeapon('sniper');
      } else if (code === 'Digit5') {
        this.selectWeapon('shotgun');
      } else if (code === 'Digit6') {
        this.selectWeapon('karambit');
      } else if (code === 'KeyQ') {
        const res = resolvePcQuickSwitch(this.activeWeapon, this.previousWeapon);
        this.selectWeapon(res.next);
      } else if (code === 'KeyV') {
        if (!WEAPONS[this.activeWeapon].isMelee) {
          this.mouseRightDown = !this.mouseRightDown;
        }
      } else if (code === 'KeyM') {
        this.updateSettings({ ...this.settings, muted: !this.settings.muted });
      } else if (code === 'KeyF' || code === 'KeyI') {
        this.triggerInspect();
      } else if (code === 'KeyG' && this.mode !== 'lan') {
        this.restartGame();
      } else if (code === 'KeyK' && this.mode === 'training') {
        this.respawnTrainingBots();
      }
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
      this.syncBodyState();
      this.emitHud(true);
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (this.scoreboardOpen) {
        this.scoreboardOpen = false;
        this.syncBodyState();
        this.emitHud(true);
      }
    }
  };

  private lockCursor(): void {
    if (this.touchModeActive) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    this.renderer.domElement.style.cursor = 'none';
    if (!this.pointerLocked && !this.isSoftwareGl) {
      try {
        Promise.resolve(this.renderer.domElement.requestPointerLock?.()).catch(() => {});
      } catch {
        // Ignore if blocked in sandbox
      }
    }
  }

  private unlockCursor(): void {
    this.renderer.domElement.style.cursor = 'default';
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.touchModeActive) return;
    if (e.button === 0) {
      this.lockCursor();
      this.mouseLeftDown = true;
      this.mouseLeftJustPressed = true;
      this.dragAiming = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseRightDown = true;
      this.mouseRightJustPressed = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (this.touchModeActive) return;
    if (e.button === 0) {
      this.mouseLeftDown = false;
      this.dragAiming = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.touchModeActive) return;
    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.dragAiming || e.buttons === 0 || (e.buttons & 2) !== 0) {
      if (this.lastPointerX !== 0 || this.lastPointerY !== 0) {
        const rawDx = e.movementX || (e.clientX - this.lastPointerX);
        const rawDy = e.movementY || (e.clientY - this.lastPointerY);
        if (Math.abs(rawDx) <= 140 && Math.abs(rawDy) <= 140) {
          dx = rawDx;
          dy = rawDy;
        }
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    const adsFactor = this.mouseRightDown
      ? this.activeWeapon === 'sniper'
        ? 0.35
        : 0.65
      : 1.0;
    const sens = 0.0022 * this.settings.sensitivity * adsFactor;
    const invertSign = this.settings.invertY ? -1 : 1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * invertSign, -1.42, 1.42);
  };

  public setTouchModeActive(active: boolean): void {
    this.touchModeActive = active;
    if (active) {
      this.scoreboardOpen = false;
      this.unlockCursor();
    } else {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchFireDown = false;
      this.touchFireJustPressed = false;
    }
    this.syncBodyState();
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addTouchAim(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const adsFactor = this.mouseRightDown
      ? this.activeWeapon === 'sniper'
        ? 0.35
        : 0.65
      : 1.0;
    const sens = 0.0042 * this.settings.sensitivity * adsFactor;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.42, 1.42);
  }

  public setTouchFire(down: boolean): void {
    if (this.phase !== 'playing') {
      this.touchFireDown = false;
      return;
    }
    if (down && !this.touchFireDown) {
      this.touchFireJustPressed = true;
    }
    this.touchFireDown = down;
  }

  public toggleTouchAds(): void {
    if (this.phase !== 'playing') return;
    if (WEAPONS[this.activeWeapon].isMelee) {
      this.mouseRightJustPressed = true;
    } else {
      this.mouseRightDown = !this.mouseRightDown;
      this.emitHud(true);
    }
  }

  public triggerTouchJump(): void {
    if (this.phase !== 'playing') return;
    this.jumpBuffer = 0.12;
    this.crouchToggled = false;
    this.touchCrouch = false;
  }

  public toggleTouchCrouch(): void {
    if (this.phase !== 'playing') return;
    this.touchCrouch = !this.touchCrouch;
    this.syncBodyState();
    this.emitHud(true);
  }

  public triggerTouchReload(): void {
    if (this.phase !== 'playing') return;
    this.startReload();
  }

  public setTouchBombHold(holding: boolean): void {
    if (this.phase !== 'playing') {
      this.touchBombHold = false;
      return;
    }
    this.touchBombHold = holding;
  }

  public setBombSide(side: BombSide): void {
    this.bombSide = side;
    this.emitHud(true);
  }

  public setPlayerCallsign(name: string): void {
    this.playerCallsign = name.trim() || 'DARKZONE БОЕЦ';
  }

  private getBotWeaponLabel(archetype: EnemyArchetype, visualTeam: 'default' | 't' | 'ct'): string {
    if (archetype === 'sniper') return 'AWP';
    if (archetype === 'heavy') return 'M249';
    return visualTeam === 't' ? 'AK-47' : 'M4A1';
  }

  private pushKillFeed(entry: Omit<KillFeedEntry, 'id' | 'ttl'>): void {
    this.killfeed = pushKillFeedEntry(this.killfeed, {
      ...entry,
      id: this.nextKillFeedId++,
    });
  }

  private applyWorldAtmosphere(world: GameWorld): void {
    this.scene.background = new THREE.Color(world.skyColor);
    this.scene.fog = new THREE.FogExp2(world.skyColor, world.fogDensity);
    this.hemiLight.color.setHex(world.hemiSky);
    this.hemiLight.groundColor.setHex(world.hemiGround);
    this.hemiLight.intensity = world.hemiIntensity;
    this.sunLight.color.setHex(world.sunColor);
    this.sunLight.intensity = world.sunIntensity;
  }

  private rebuildActiveWorld(targetKind: 'base' | 'duel' | 'dust'): void {
    this.world.dispose();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadows = !this.isSoftwareGl && this.settings.shadows;
    const winter = this.settings.newYearSeason;
    this.world =
      targetKind === 'dust'
        ? buildDustWorld(this.scene, maxAniso, shadows, winter)
        : targetKind === 'duel'
          ? buildDuelArenaWorld(this.scene, maxAniso, shadows, winter)
          : buildMilitaryBaseWorld(this.scene, maxAniso, shadows, winter);
    this.activeMapKind = targetKind;
    this.enemyMgr.setContactShadowMap(this.world.textures.contactShadowMap);
    this.remoteOpponent.setContactShadowMap(this.world.textures.contactShadowMap);
    this.applyWorldAtmosphere(this.world);
    if (targetKind === 'dust' && this.mode === 'bomb' && this.bombPlanted && this.bombPlantedSite) {
      this.world.dustMeta?.setPlantedBomb(
        this.bombPlantedSite,
        this.bombPlantedPos.x,
        this.bombPlantedPos.y,
        this.bombPlantedPos.z,
      );
    }
  }

  private ensureWorldForMode(mode: GameMode): void {
    const targetKind: 'base' | 'duel' | 'dust' =
      mode === 'training' ? 'base' : mode === 'bomb' ? 'dust' : 'duel';
    if (this.activeMapKind === targetKind) return;

    this.enemyMgr.clearAll();
    this.remoteOpponent.hide();
    this.rebuildActiveWorld(targetKind);
  }

  private buildCurrentLanLoadout(): LanPlayerLoadout {
    return {
      weapon: this.activeWeapon,
      knifeModel: this.knifeModel,
      knifeSkin: this.knifeSkin,
      gloveSkin: this.gloveSkin,
      akSkin: this.weaponSkins.ak47,
      awpSkin: this.weaponSkins.sniper,
    };
  }

  private syncLanLoadoutIfActive(): void {
    if (this.mode === 'lan' && this.lanClient && this.lanRoomCode) {
      this.lanClient.sendLoadout(this.buildCurrentLanLoadout());
    }
  }

  public startLanMatch(
    msg: Extract<LanServerMessage, { type: 'match_start' }>,
    client: LanMultiplayerClient,
    myPlatform: DevicePlatform,
    initialWeapon: WeaponId,
  ): void {
    this.mode = 'lan';
    this.ensureWorldForMode('lan');
    this.resetMatchState(initialWeapon);

    this.lanClient = client;
    this.lanRoomCode = msg.code;
    this.lanYourSlot = msg.yourSlot;
    this.lanMyPlatform = myPlatform;
    this.lanSyncTimer = 0;
    this.lanFiredThisTick = false;

    const oppSlot: 0 | 1 = msg.yourSlot === 0 ? 1 : 0;
    const oppInfo = msg.players[oppSlot];
    this.lanOpponentPlatform = oppInfo.platform;
    this.lanOpponentLoadout = oppInfo.loadout;
    this.lanOpponentWeapon = oppInfo.loadout.weapon ?? 'ak47';

    this.duelPlayerRounds = 0;
    this.duelEnemyRounds = 0;
    this.duelCurrentRound = 1;
    this.duelRoundState = 'fighting';
    this.duelRoundDelay = 0;
    this.duelLastDelta = null;
    this.duelOpponent = {
      name: oppInfo.callsign,
      elo: 0,
      archetype: 'assault',
      diff: DIFFICULTIES.veteran,
    };

    const mySpawn = msg.spawns[msg.yourSlot];
    const oppSpawn = msg.spawns[oppSlot];
    this.playerPos.set(mySpawn.x, mySpawn.y, mySpawn.z);
    this.yaw = mySpawn.yaw;
    this.pitch = 0;

    this.remoteOpponent.spawnAt(
      oppSpawn.x,
      oppSpawn.y,
      oppSpawn.z,
      oppSpawn.yaw,
      oppInfo.loadout,
    );

    this.phase = 'playing';
    this.weaponRig.container.visible = true;
    this.waveBannerText = `LAN 1×1 · ${oppInfo.callsign}`;
    this.waveBannerTimer = 2.6;
    this.syncBodyState();
    this.lockCursor();
    this.renderCurrentFrame();
    this.emitHud(true);

    client.sendLoadout(this.buildCurrentLanLoadout());
    client.sendState(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.yaw,
      this.pitch,
      this.activeWeapon,
      false,
    );

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public setLanPing(pingMs: number | null): void {
    this.lanPingMs = pingMs;
  }

  public handleLanOpponentState(
    msg: Extract<LanServerMessage, { type: 'opponent_state' }>,
  ): void {
    if (this.mode !== 'lan') return;
    this.lanOpponentWeapon = msg.weapon;
    this.remoteOpponent.setTargetState(
      msg.x,
      msg.y,
      msg.z,
      msg.yaw,
      msg.pitch,
      msg.weapon,
      msg.firing,
    );
  }

  public handleLanOpponentLoadout(loadout: LanPlayerLoadout): void {
    this.lanOpponentLoadout = loadout;
    if (this.mode === 'lan') {
      this.remoteOpponent.setLoadout(loadout);
    }
  }

  public handleLanRemoteShot(msg: Extract<LanServerMessage, { type: 'remote_shot' }>): void {
    if (this.mode !== 'lan') return;
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.lanOpponentWeapon = msg.weapon;
    const origin = new THREE.Vector3(msg.origin.x, msg.origin.y, msg.origin.z);
    const end = new THREE.Vector3(msg.endPoint.x, msg.endPoint.y, msg.endPoint.z);
    this.spawnTracer(origin, end);
    this.remoteOpponent.triggerMuzzleFlash();
    const dist = this.camera.position.distanceTo(this.remoteOpponent.getPosition());
    this.sound.playEnemyShot(dist);
  }

  public handleLanDamageApplied(
    msg: Extract<LanServerMessage, { type: 'damage_applied' }>,
  ): void {
    if (this.mode !== 'lan') return;
    if (msg.targetSlot === this.lanYourSlot) {
      this.hp = msg.newHp;
      this.armor = msg.newArmor;
      this.damageFlash = 0.85;
      this.trauma = Math.min(1, this.trauma + 0.35);
      this.sound.playPlayerHurt();
      if (msg.killed) {
        const oppWeaponLabel = getWeaponDisplayName(
          this.lanOpponentWeapon,
          this.lanOpponentLoadout?.knifeModel ?? 'butterfly',
          this.settings.language,
          true,
        );
        this.pushKillFeed({
          killerName: this.duelOpponent.name,
          killerTeam: 'enemy',
          victimName: this.playerCallsign,
          victimTeam: 'ally',
          weaponLabel: oppWeaponLabel,
          headshot: msg.headshot,
          isPlayerInvolved: true,
        });
      }
    } else if (msg.attackerSlot === this.lanYourSlot) {
      this.shotsHit += 1;
      this.careerStats.totalShotsHit += 1;
      this.hitMarker = 1.0;
      this.sound.playHitMarker(msg.killed);
      this.remoteOpponent.triggerHitFlash(msg.killed);
      if (msg.killed) {
        this.kills += 1;
        this.careerStats.totalKills += 1;
        if (msg.headshot) {
          this.headshots += 1;
          this.careerStats.totalHeadshots += 1;
        }
        this.killBannerTimer = 1.2;
        this.hitstopTimer = 0.035;
        this.pushKillFeed({
          killerName: this.playerCallsign,
          killerTeam: 'ally',
          victimName: this.duelOpponent.name,
          victimTeam: 'enemy',
          weaponLabel: getWeaponDisplayName(this.activeWeapon, this.knifeModel, this.settings.language, true),
          headshot: msg.headshot,
          isPlayerInvolved: true,
        });
      }
    }
    this.emitHud(true);
  }

  public handleLanRoundOver(msg: Extract<LanServerMessage, { type: 'round_over' }>): void {
    if (this.mode !== 'lan') return;
    const oppSlot: 0 | 1 = this.lanYourSlot === 0 ? 1 : 0;
    this.duelPlayerRounds = msg.rounds[this.lanYourSlot];
    this.duelEnemyRounds = msg.rounds[oppSlot];
    this.duelRoundState = 'round_over';
    const wonRound = msg.winnerSlot === this.lanYourSlot;
    if (wonRound) {
      this.sound.playWaveClear();
    }
    this.waveBannerText = wonRound
      ? `Раунд ${this.duelCurrentRound} выигран! (${this.duelPlayerRounds} : ${this.duelEnemyRounds})`
      : `Раунд проигран (${this.duelPlayerRounds} : ${this.duelEnemyRounds})`;
    this.waveBannerTimer = 1.6;
    this.emitHud(true);
  }

  public handleLanRoundStart(msg: Extract<LanServerMessage, { type: 'round_start' }>): void {
    if (this.mode !== 'lan') return;
    const oppSlot: 0 | 1 = this.lanYourSlot === 0 ? 1 : 0;
    this.duelCurrentRound = msg.round;
    this.duelPlayerRounds = msg.rounds[this.lanYourSlot];
    this.duelEnemyRounds = msg.rounds[oppSlot];
    this.duelRoundState = 'fighting';

    const s = msg.spawns[this.lanYourSlot];
    const oppS = msg.spawns[oppSlot];
    this.playerPos.set(s.x, s.y, s.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = s.yaw;
    this.pitch = 0;
    this.hp = PLAYER_MAX_HP;
    this.armor = PLAYER_MAX_ARMOR;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.crouchToggled = false;
    this.touchCrouch = false;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.ammo = createInitialAmmo();

    if (this.lanOpponentLoadout) {
      this.remoteOpponent.spawnAt(oppS.x, oppS.y, oppS.z, oppS.yaw, this.lanOpponentLoadout);
    }

    this.waveBannerText = `LAN · Раунд ${msg.round} (${this.duelPlayerRounds} : ${this.duelEnemyRounds})`;
    this.waveBannerTimer = 2.0;
    this.emitHud(true);
  }

  public handleLanMatchOver(msg: Extract<LanServerMessage, { type: 'match_over' }>): void {
    if (this.mode !== 'lan') return;
    const oppSlot: 0 | 1 = this.lanYourSlot === 0 ? 1 : 0;
    this.duelPlayerRounds = msg.rounds[this.lanYourSlot];
    this.duelEnemyRounds = msg.rounds[oppSlot];
    const won = msg.winnerSlot === this.lanYourSlot;
    this.phase = won ? 'victory' : 'gameover';
    this.sound.playOutcome(won);
    this.unlockCursor();
    this.syncBodyState();
    this.emitHud(true);
  }

  public handleLanOpponentLeft(): void {
    if (this.mode !== 'lan') return;
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.pickupToast = 'Соперник покинул LAN-комнату';
      this.pickupToastTimer = 3.0;
      this.phase = 'victory';
      this.sound.playOutcome(true);
      this.unlockCursor();
      this.syncBodyState();
      this.emitHud(true);
    }
  }

  public startGame(
    difficulty?: DifficultyId,
    mode?: GameMode,
    initialWeapon?: WeaponId,
    bombSide?: BombSide,
  ): void {
    if (difficulty) {
      this.difficulty = difficulty;
    }
    if (mode) {
      this.mode = mode;
    }
    if (bombSide) {
      this.bombSide = bombSide;
    }
    this.remoteOpponent.hide();
    this.lanRoomCode = null;
    this.ensureWorldForMode(this.mode);
    this.resetMatchState(initialWeapon ?? 'ak47');
    this.phase = 'playing';
    this.weaponRig.container.visible = true;
    this.syncBodyState();
    if (this.mode === 'training') {
      this.spawnTrainingRange();
    } else if (this.mode === 'bomb') {
      this.startBombMatch(this.bombSide);
    } else {
      this.startDuelMatch();
    }
    this.persistProgressNow(true);
    this.lockCursor();
    this.renderCurrentFrame();
    this.emitHud(true);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public restoreMatch(saved: SavedActiveMatch, targetPhase: 'playing' | 'paused' = 'paused'): void {
    this.mode = saved.mode;
    this.difficulty = saved.difficulty;
    this.ensureWorldForMode(saved.mode);
    this.resetMatchState(saved.activeWeapon);

    this.playerPos.set(saved.playerPos.x, saved.playerPos.y, saved.playerPos.z);
    this.yaw = saved.yaw;
    this.pitch = saved.pitch;
    this.hp = saved.hp;
    this.armor = saved.armor;
    this.ammo = {
      ak47: { ...saved.ammo.ak47 },
      m4a1: { ...saved.ammo.m4a1 },
      pistol: { ...saved.ammo.pistol },
      sniper: { ...saved.ammo.sniper },
      shotgun: { ...saved.ammo.shotgun },
      karambit: { ...saved.ammo.karambit },
    };
    this.kills = saved.kills;
    this.headshots = saved.headshots;
    this.score = saved.score;
    this.shotsFired = saved.shotsFired;
    this.shotsHit = saved.shotsHit;
    this.elapsedSeconds = saved.elapsedSeconds;

    this.duelPlayerRounds = saved.duelPlayerRounds;
    this.duelEnemyRounds = saved.duelEnemyRounds;
    this.duelCurrentRound = saved.duelCurrentRound;
    this.duelEloBefore = saved.duelEloBefore;
    this.duelLastDelta = null;
    this.duelOpponent = {
      name: saved.duelOpponentName,
      elo: saved.duelOpponentElo,
      archetype: 'assault',
      diff: getDuelDifficultyForElo(saved.duelOpponentElo),
    };

    this.enemyMgr.clearAll();
    this.trainingRespawns = [];
    if (saved.enemies.length > 0) {
      for (const e of saved.enemies) {
        const diffCfg = saved.mode === 'training' ? DIFFICULTIES.veteran : this.duelOpponent.diff;
        const soldier = this.enemyMgr.spawnEnemy(
          e.archetype,
          new THREE.Vector3(e.x, e.y, e.z),
          diffCfg,
          e.passive,
          e.slotIndex,
        );
        soldier.hp = Math.max(1, Math.min(soldier.maxHp, e.hp));
      }
      if (saved.mode === 'training') {
        const presentSlots = new Set(
          saved.enemies.map((e) => e.slotIndex).filter((idx): idx is number => idx !== undefined),
        );
        TRAINING_BOT_SLOTS.forEach((_slot, idx) => {
          if (!presentSlots.has(idx)) {
            this.trainingRespawns.push({ slotIndex: idx, timer: 1.0 });
          }
        });
      }
      this.duelRoundState = 'fighting';
      this.duelRoundDelay = 0;
    } else if (saved.mode === 'training') {
      this.spawnTrainingRange();
    } else {
      this.duelRoundState = 'round_over';
      this.duelRoundDelay = 0.8;
    }

    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + PLAYER_EYE_HEIGHT,
      this.playerPos.z,
    );

    this.phase = targetPhase;
    this.weaponRig.container.visible = true;
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    if (targetPhase === 'playing') {
      this.lockCursor();
    } else {
      this.unlockCursor();
    }
    this.syncBodyState();
    this.persistProgressNow(true);
    this.renderCurrentFrame();
    this.emitHud(true);
  }

  public exportActiveMatch(resumeOnLoad: boolean): SavedActiveMatch | null {
    if (this.mode === 'lan' || this.mode === 'bomb') return null;
    if (this.phase !== 'playing' && this.phase !== 'paused') return null;
    const aliveEnemies = this.enemyMgr.enemies
      .filter((e) => !e.dead && e.koTimer <= 0)
      .map((e) => ({
        archetype: e.archetype,
        x: Math.round(e.position.x * 100) / 100,
        y: Math.round(e.position.y * 100) / 100,
        z: Math.round(e.position.z * 100) / 100,
        hp: Math.max(1, Math.round(e.hp)),
        passive: e.passive,
        slotIndex: e.slotIndex,
      }));
    return {
      version: 1,
      resumeOnLoad,
      mode: this.mode,
      difficulty: this.difficulty,
      activeWeapon: this.activeWeapon,
      ammo: {
        ak47: { ...this.ammo.ak47 },
        m4a1: { ...this.ammo.m4a1 },
        pistol: { ...this.ammo.pistol },
        sniper: { ...this.ammo.sniper },
        shotgun: { ...this.ammo.shotgun },
        karambit: { ...this.ammo.karambit },
      },
      hp: Math.max(1, Math.round(this.hp)),
      armor: Math.max(0, Math.round(this.armor)),
      playerPos: {
        x: Math.round(this.playerPos.x * 100) / 100,
        y: Math.round(this.playerPos.y * 100) / 100,
        z: Math.round(this.playerPos.z * 100) / 100,
      },
      yaw: Math.round(this.yaw * 1000) / 1000,
      pitch: Math.round(this.pitch * 1000) / 1000,
      kills: this.kills,
      headshots: this.headshots,
      score: this.score,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      elapsedSeconds: Math.round(this.elapsedSeconds * 10) / 10,
      duelPlayerRounds: this.duelPlayerRounds,
      duelEnemyRounds: this.duelEnemyRounds,
      duelCurrentRound: this.duelCurrentRound,
      duelEloBefore: this.duelEloBefore,
      duelOpponentName: this.duelOpponent.name,
      duelOpponentElo: this.duelOpponent.elo,
      enemies: aliveEnemies,
      savedAt: Date.now(),
    };
  }

  private persistProgressNow(resumeOnLoad: boolean): void {
    saveCareerStats(this.careerStats);
    saveDuelProfile(this.duelProfile);
    if (this.phase === 'playing' || this.phase === 'paused') {
      const snap = this.exportActiveMatch(resumeOnLoad);
      if (snap) {
        saveActiveMatch(snap);
        this.onSavedMatchChange?.(snap);
      }
    }
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.ensureWorldForMode(mode);
    this.duelOpponent = getDuelOpponentConfig(
      this.duelProfile.elo,
      this.duelProfile.wins + this.duelProfile.losses,
    );
    this.syncBodyState();
    this.emitHud(true);
  }

  public resetDuelProfile(): void {
    this.duelProfile = createDefaultDuelProfile();
    this.duelEloBefore = this.duelProfile.elo;
    this.duelLastDelta = null;
    saveDuelProfile(this.duelProfile);
    this.duelOpponent = getDuelOpponentConfig(this.duelProfile.elo, 0);
    this.emitHud(true);
  }

  public setKnifeLoadout(model: ShowcaseKnifeModel, skin: KnifeSkinId): void {
    this.knifeModel = model;
    this.knifeSkin = skin;
    this.showcase.setLoadout(model, skin);
    this.weaponRig.setKnifeModel(model);
    this.weaponRig.setKnifeSkin(skin);
    this.syncLanLoadoutIfActive();
    this.syncBodyState();
    this.renderCurrentFrame();
    this.emitHud(true);
  }

  public setGloveSkin(skin: GloveSkinId): void {
    this.gloveSkin = skin;
    this.showcase.setGloveSkin(skin);
    this.weaponRig.setGloveSkin(skin);
    this.syncLanLoadoutIfActive();
    this.syncBodyState();
    this.renderCurrentFrame();
    this.emitHud(true);
  }

  public setWeaponSkins(skins: WeaponSkinLoadout): void {
    this.weaponSkins = { ...skins };
    this.showcase.setAkSkin(skins.ak47);
    this.showcase.setAwpSkin(skins.sniper);
    this.weaponRig.setAkSkin(skins.ak47);
    this.weaponRig.setAwpSkin(skins.sniper);
    this.syncLanLoadoutIfActive();
    this.syncBodyState();
    this.renderCurrentFrame();
    this.emitHud(true);
  }

  public setShowcaseMode(mode: ShowcaseMode): void {
    this.showcase.setShowcaseMode(mode);
    this.renderCurrentFrame();
  }

  public dragShowcase(dx: number, dy: number): void {
    this.showcase.addDragImpulse(dx, dy);
  }

  public respawnTrainingBots(): void {
    if (this.mode !== 'training') return;
    this.spawnTrainingRange();
    this.pickupToast = 'Боты на полигоне обновлены';
    this.pickupToastTimer = 1.8;
    this.persistProgressNow(true);
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.scoreboardOpen = false;
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireDown = false;
    this.touchFireJustPressed = false;
    this.unlockCursor();
    this.syncBodyState();
    this.persistProgressNow(true);
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireDown = false;
    this.touchFireJustPressed = false;
    this.lockCursor();
    this.syncBodyState();
    this.persistProgressNow(true);
    this.emitHud(true);
  }

  public restartGame(): void {
    if (this.mode === 'lan') return;
    clearActiveMatch();
    this.onSavedMatchChange?.(null);
    this.startGame(this.difficulty, this.mode, this.activeWeapon, this.bombSide);
  }

  public returnToTitle(): void {
    if (this.mode === 'lan') {
      if (this.lanRoomCode && this.lanClient) {
        this.lanClient.leaveRoom();
      }
      this.lanRoomCode = null;
      this.remoteOpponent.hide();
      this.mode = 'duel';
    } else {
      const snap = this.exportActiveMatch(false);
      if (snap && hasMeaningfulMatchProgress(snap)) {
        saveActiveMatch(snap);
        this.onSavedMatchChange?.(snap);
      } else {
        clearActiveMatch();
        this.onSavedMatchChange?.(null);
      }
    }
    saveCareerStats(this.careerStats);
    this.enemyMgr.clearAll();
    this.trainingRespawns = [];
    this.phase = 'title';
    this.weaponRig.container.visible = false;
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireDown = false;
    this.touchFireJustPressed = false;
    this.crouchToggled = false;
    this.touchCrouch = false;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.unlockCursor();
    this.syncBodyState();
    this.renderCurrentFrame();
    this.emitHud(true);
  }

  public setDifficulty(diff: DifficultyId): void {
    this.difficulty = diff;
    this.emitHud(true);
  }

  public selectWeapon(id: WeaponId): void {
    if (this.activeWeapon === id) return;
    this.previousWeapon = this.activeWeapon;
    this.activeWeapon = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0.2;
    this.weaponRig.setWeapon(id);
    this.syncLanLoadoutIfActive();
    this.syncBodyState();
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.persistProgressNow(true);
    }
    this.emitHud(true);
  }

  public triggerInspect(): void {
    if (this.phase !== 'playing' || this.isReloading) return;
    this.mouseRightDown = false;
    this.weaponRig.triggerInspect();
    this.sound.playInspectSound(this.activeWeapon === 'karambit');
    this.emitHud(true);
  }

  public updateSettings(next: GameSettings): void {
    const prevWinter = this.settings.newYearSeason;
    const prevShadows = this.settings.shadows;
    this.settings = { ...next, crosshair: { ...next.crosshair } };
    this.sound.setVolume(this.settings.volume, this.settings.muted);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows;
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.shadows;
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        this.settings.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1,
      );
    }
    this.showcase.setNewYearSeason(this.settings.newYearSeason);
    if (this.settings.newYearSeason !== prevWinter || this.settings.shadows !== prevShadows) {
      this.rebuildActiveWorld(this.activeMapKind);
    }
    if (this.phase === 'title') {
      this.renderCurrentFrame();
    }
    this.emitHud(true);
  }

  public async toggleFullscreen(): Promise<void> {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in restricted frames
    }
  }

  private resetMatchState(initialWeapon: WeaponId = 'ak47'): void {
    this.enemyMgr.clearAll();
    this.trainingRespawns = [];
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.mouseLeftJustPressed = false;
    this.mouseRightJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireDown = false;
    this.touchFireJustPressed = false;
    this.crouchToggled = false;
    this.touchCrouch = false;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;

    this.playerPos.copy(this.world.playerSpawn);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0; // Look straight North
    this.pitch = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;

    this.hp = PLAYER_MAX_HP;
    this.armor = PLAYER_MAX_ARMOR;
    this.activeWeapon = initialWeapon;
    this.weaponRig.setWeapon(initialWeapon);
    this.ammo = createInitialAmmo();
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.recoilRecoveryPitch = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;

    this.wave = 1;
    this.kills = 0;
    this.headshots = 0;
    this.score = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.elapsedSeconds = 0;
    this.nextWaveDelay = 0;

    this.killfeed = [];
    this.damageFlash = 0;
    this.hitMarker = 0;
    this.killBannerTimer = 0;
    this.waveBannerTimer = 0;
    this.pickupToastTimer = 0;

    // Reset pickups
    for (const p of this.world.pickups) {
      p.active = true;
      p.respawnTimer = 0;
      p.mesh.visible = true;
    }
  }

  private spawnTrainingRange(): void {
    this.enemyMgr.clearAll();
    this.trainingRespawns = [];
    const diffCfg = DIFFICULTIES.veteran;
    this.waveBannerText = 'Тренировка — Пассивные боты';
    this.waveBannerTimer = 3.2;

    TRAINING_BOT_SLOTS.forEach((slot, idx) => {
      this.enemyMgr.spawnEnemy(
        slot.archetype,
        new THREE.Vector3(slot.x, 0, slot.z),
        diffCfg,
        true,
        idx,
      );
    });
  }

  private startDuelMatch(): void {
    this.duelPlayerRounds = 0;
    this.duelEnemyRounds = 0;
    this.duelEloBefore = this.duelProfile.elo;
    this.duelLastDelta = null;
    this.duelOpponent = getDuelOpponentConfig(
      this.duelProfile.elo,
      this.duelProfile.wins + this.duelProfile.losses,
    );
    this.startDuelRound(1);
  }

  private startDuelRound(roundNum: number): void {
    this.enemyMgr.clearAll();
    this.duelCurrentRound = roundNum;
    this.duelRoundState = 'fighting';
    this.duelRoundDelay = 0;

    this.playerPos.copy(this.world.playerSpawn);
    this.playerVel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.hp = PLAYER_MAX_HP;
    this.armor = PLAYER_MAX_ARMOR;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.crouchToggled = false;
    this.touchCrouch = false;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.ammo = createInitialAmmo();

    const spawns = this.world.enemySpawnPoints;
    const spawnIdx = (roundNum - 1) % spawns.length;
    const oppSpawn = spawns[spawnIdx].clone();
    const bot = this.enemyMgr.spawnEnemy(
      this.duelOpponent.archetype,
      oppSpawn,
      this.duelOpponent.diff,
      false,
    );
    bot.fireCooldown = 1.05;

    this.waveBannerText = `Раунд ${roundNum} · ${this.duelOpponent.name} (${this.duelOpponent.elo} Эло)`;
    this.waveBannerTimer = 2.4;
    if (this.phase === 'playing') {
      this.persistProgressNow(true);
    }
  }

  private finishDuelMatch(won: boolean): void {
    const res = applyDuelMatchToProfile(this.duelProfile, this.duelOpponent.elo, won);
    this.duelProfile = res.profile;
    this.duelLastDelta = res.delta;
    this.careerStats.totalMatches += 1;
    saveDuelProfile(this.duelProfile);
    saveCareerStats(this.careerStats);
    clearActiveMatch();
    this.onSavedMatchChange?.(null);

    this.phase = won ? 'victory' : 'gameover';
    this.sound.playOutcome(won);
    this.unlockCursor();
    this.syncBodyState();
    this.emitHud(true);
  }

  private startBombMatch(side: BombSide): void {
    this.bombSide = side;
    this.bombTRounds = 0;
    this.bombCtRounds = 0;
    this.startBombRound(1);
  }

  private startBombRound(roundNum: number): void {
    this.enemyMgr.clearAll();
    const meta = this.world.dustMeta;
    if (!meta) return;

    this.bombCurrentRound = roundNum;
    this.bombRoundPhase = 'fighting';
    this.bombRoundDelay = 0;
    this.bombRoundTimeLeft = BOMB_ROUND_SECONDS;
    this.bombPlanted = false;
    this.bombPlantedSite = null;
    this.bombFuseLeft = BOMB_FUSE_SECONDS;
    this.bombDefused = false;
    this.bombActionProgress = 0;
    this.bombActionKind = null;
    this.bombBotActionActive = false;
    this.bombBeepTimer = 0;
    this.touchBombHold = false;
    this.bombPlayerAlive = true;
    this.weaponRig.container.visible = true;
    meta.setPlantedBomb(null);

    const playerSpawns = this.bombSide === 't' ? meta.tSpawns : meta.ctSpawns;
    const oppSpawns = this.bombSide === 't' ? meta.ctSpawns : meta.tSpawns;
    const oppSide: BombSide = this.bombSide === 't' ? 'ct' : 't';

    this.playerPos.copy(playerSpawns[0]);
    this.playerVel.set(0, 0, 0);
    this.yaw = this.bombSide === 't' ? 0 : Math.PI;
    this.pitch = 0;
    this.hp = PLAYER_MAX_HP;
    this.armor = PLAYER_MAX_ARMOR;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.crouchToggled = false;
    this.touchCrouch = false;
    this.currentEyeHeight = PLAYER_EYE_HEIGHT;
    this.ammo = createInitialAmmo();

    const diffCfg = DIFFICULTIES[this.difficulty] ?? DIFFICULTIES.veteran;
    const archetypes: EnemyArchetype[] = ['assault', 'assault', 'heavy', 'sniper', 'assault'];

    const tLanes = [meta.lanes.tToA, meta.lanes.tToB, meta.lanes.tMid, meta.lanes.tToA, meta.lanes.tToB];
    const ctLanes = [meta.lanes.ctToA, meta.lanes.ctToB, meta.lanes.ctMid, meta.lanes.ctToA, meta.lanes.ctToB];

    // Alternate primary push focus every round for variety
    const focusAFirst = roundNum % 2 === 1;
    const playerLanes = this.bombSide === 't' ? tLanes : ctLanes;
    const oppLanes = oppSide === 't' ? tLanes : ctLanes;

    // 4 allied bots on player's side (slots 1..4)
    for (let idx = 1; idx < 5; idx++) {
      const spawn = playerSpawns[idx].clone();
      const laneIdx = (idx + (focusAFirst ? 0 : 1)) % playerLanes.length;
      const ally = this.enemyMgr.spawnEnemy(archetypes[idx], spawn, diffCfg, false, idx, {
        team: 'ally',
        visualTeam: this.bombSide,
        waypoints: playerLanes[laneIdx],
        hasBomb: false,
      });
      ally.group.rotation.y = this.bombSide === 't' ? Math.PI : 0;
      ally.fireCooldown = 1.0 + Math.random() * 0.5;
    }

    // 5 enemy bots on opposing side (slots 0..4)
    for (let idx = 0; idx < 5; idx++) {
      const spawn = oppSpawns[idx].clone();
      const laneIdx = (idx + (focusAFirst ? 0 : 1)) % oppLanes.length;
      const opp = this.enemyMgr.spawnEnemy(archetypes[idx], spawn, diffCfg, false, idx, {
        team: 'enemy',
        visualTeam: oppSide,
        waypoints: oppLanes[laneIdx],
        hasBomb: oppSide === 't' && idx === 0,
      });
      opp.group.rotation.y = oppSide === 't' ? Math.PI : 0;
      opp.fireCooldown = 1.0 + Math.random() * 0.5;
    }

    const sideTag = this.bombSide === 't' ? 'T (Атака C4)' : 'CT (Защита)';
    this.waveBannerText = `de_dust 5×5 · Р${roundNum} · ${sideTag}`;
    this.waveBannerTimer = 2.6;
    this.emitHud(true);
  }

  private plantBombAt(site: BombSiteId, x: number, z: number): void {
    if (this.bombPlanted || this.bombRoundPhase !== 'fighting') return;
    this.bombPlanted = true;
    this.bombPlantedSite = site;
    this.bombPlantedPos.set(x, 0, z);
    this.bombRoundPhase = 'planted';
    this.bombFuseLeft = BOMB_FUSE_SECONDS;
    this.bombBeepTimer = 0.25;
    this.bombActionProgress = 0;
    this.bombActionKind = null;
    this.world.dustMeta?.setPlantedBomb(site, x, 0, z);
    this.sound.playBombPlanted();
    this.waveBannerText = `C4 установлена на точке ${site}!`;
    this.waveBannerTimer = 2.8;
    this.emitHud(true);
  }

  private defuseBombSuccess(): void {
    if (!this.bombPlanted || this.bombDefused || this.bombRoundPhase === 'round_over') return;
    this.bombDefused = true;
    this.bombActionProgress = 0;
    this.bombActionKind = null;
    this.sound.playBombDefused();
    this.resolveBombRoundEnd('ct', 'C4 обезврежена! Победа CT');
  }

  private resolveBombRoundEnd(winner: BombSide, reason: string): void {
    if (this.bombRoundPhase === 'round_over') return;
    this.bombRoundPhase = 'round_over';
    this.bombRoundDelay = 2.0;
    this.bombActionProgress = 0;
    this.bombActionKind = null;

    if (winner === 't') {
      this.bombTRounds += 1;
    } else {
      this.bombCtRounds += 1;
    }

    const playerWonRound = winner === this.bombSide;
    if (playerWonRound) {
      this.sound.playWaveClear();
    }

    const matchOutcome = checkBombMatchOutcome(this.bombTRounds, this.bombCtRounds, BOMB_ROUNDS_TO_WIN);
    if (matchOutcome !== 'continue') {
      this.finishBombMatch(matchOutcome === this.bombSide);
      return;
    }

    this.waveBannerText = `${reason} (${this.bombTRounds} : ${this.bombCtRounds})`;
    this.waveBannerTimer = 2.0;
    this.emitHud(true);
  }

  private finishBombMatch(won: boolean): void {
    this.careerStats.totalMatches += 1;
    saveCareerStats(this.careerStats);
    clearActiveMatch();
    this.onSavedMatchChange?.(null);

    this.phase = won ? 'victory' : 'gameover';
    this.sound.playOutcome(won);
    this.unlockCursor();
    this.syncBodyState();
    this.emitHud(true);
  }

  private getBombAliveCounts(): { tAlive: number; ctAlive: number } {
    let tBots = 0;
    let ctBots = 0;
    for (let i = 0; i < this.enemyMgr.enemies.length; i++) {
      const e = this.enemyMgr.enemies[i];
      if (e.dead || e.koTimer > 0) continue;
      if (e.visualTeam === 't') tBots++;
      else if (e.visualTeam === 'ct') ctBots++;
    }
    return {
      tAlive: tBots + (this.bombSide === 't' && this.bombPlayerAlive ? 1 : 0),
      ctAlive: ctBots + (this.bombSide === 'ct' && this.bombPlayerAlive ? 1 : 0),
    };
  }

  private startReload(): void {
    if (this.isReloading) return;
    const spec = WEAPONS[this.activeWeapon];
    if (spec.isMelee || spec.magSize <= 0) return;
    const st = this.ammo[this.activeWeapon];
    if (st.mag >= spec.magSize || st.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    this.mouseRightDown = false;
    this.sound.playReload();
    this.emitHud(true);
  }

  private tryMelee(heavy: boolean): void {
    if (this.fireCooldown > 0) return;
    const spec = WEAPONS[this.activeWeapon];
    this.fireCooldown = heavy ? 0.78 : spec.fireInterval;
    this.shotsFired += 1;
    this.careerStats.totalShotsFired += 1;
    this.lanFiredThisTick = true;
    this.weaponRig.triggerSlash(heavy);
    this.sound.playKnifeSwing(heavy);

    _shootDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.raycaster.set(this.camera.position, _shootDir);
    this.raycaster.far = spec.range;

    const enemyHitBoxes =
      this.mode === 'lan' ? this.remoteOpponent.getHitBoxes() : this.enemyMgr.getAllHitBoxes();
    const allTargets = [...enemyHitBoxes, ...this.world.raycastMeshes];
    const hits = this.raycaster.intersectObjects(allTargets, false);

    let remoteHit = false;
    let remoteHeadshot = false;
    let remoteEndPoint = this.camera.position.clone().addScaledVector(_shootDir, spec.range);

    if (hits.length > 0) {
      const hit = hits[0];
      remoteEndPoint = hit.point;
      if (hit.object.userData?.remoteOpponent && this.mode === 'lan') {
        remoteHit = true;
        remoteHeadshot = Boolean(hit.object.userData?.headshot);
        this.sound.playKnifeHit(true);
        this.spawnParticles(hit.point, 8, 0xd93838);
        this.trauma = Math.min(1, this.trauma + (heavy ? 0.22 : 0.12));
      } else {
        const enemyId = hit.object.userData?.enemyId as number | undefined;
        if (enemyId !== undefined) {
          const headshot = Boolean(hit.object.userData?.headshot);
          const baseDmg = heavy ? (spec.heavyDamage ?? 95) : spec.damage;
          const dmg = Math.round(baseDmg * (headshot ? 1.6 : 1.0));
          const res = this.enemyMgr.applyDamageToEnemy(enemyId, dmg, _shootDir);
          if (res.hit) {
            this.shotsHit += 1;
            this.careerStats.totalShotsHit += 1;
            this.hitMarker = 1.0;
            this.sound.playKnifeHit(true);
            this.sound.playHitMarker(Boolean(res.killed));
            this.spawnParticles(hit.point, 8, 0xd93838);
            this.trauma = Math.min(1, this.trauma + (heavy ? 0.22 : 0.12));
            if (res.killed && res.archetype) {
              this.kills += 1;
              this.careerStats.totalKills += 1;
              if (headshot) {
                this.headshots += 1;
                this.careerStats.totalHeadshots += 1;
              }
              this.score += calculateKillScore(res.archetype, headshot, this.difficulty);
              this.killBannerTimer = 1.2;
              this.hitstopTimer = 0.04;
              this.spawnParticles(hit.point, 14, 0xffaa33);
              const killerTeam: KillFeedTeam = this.mode === 'bomb' ? this.bombSide : 'ally';
              const victimTeam: KillFeedTeam =
                this.mode === 'bomb' ? (res.visualTeam === 't' ? 't' : 'ct') : 'enemy';
              const victimName =
                this.mode === 'duel'
                  ? this.duelOpponent.name
                  : res.displayName ?? `Bot #${enemyId}`;
              this.pushKillFeed({
                killerName: this.playerCallsign,
                killerTeam,
                victimName,
                victimTeam,
                weaponLabel: getWeaponDisplayName(this.activeWeapon, this.knifeModel, this.settings.language, true),
                headshot,
                isPlayerInvolved: true,
              });
              if (this.mode === 'training' && res.slotIndex !== undefined) {
                this.trainingRespawns.push({ slotIndex: res.slotIndex, timer: 1.6 });
              }
              this.persistProgressNow(true);
            }
          }
        } else {
          // Metallic spark on concrete/crate/metal
          this.sound.playKnifeHit(false);
          this.spawnParticles(hit.point, 5, 0xfbbf24);
        }
      }
    }

    if (this.mode === 'lan' && this.lanClient && this.duelRoundState === 'fighting') {
      this.lanClient.sendMelee(
        heavy,
        { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
        { x: remoteEndPoint.x, y: remoteEndPoint.y, z: remoteEndPoint.z },
        remoteHit,
        remoteHeadshot,
      );
    }

    this.emitHud(true);
  }

  private tryShoot(): void {
    if (this.fireCooldown > 0 || this.isReloading) return;
    const spec = WEAPONS[this.activeWeapon];
    if (spec.isMelee) {
      this.tryMelee(false);
      return;
    }
    const st = this.ammo[this.activeWeapon];

    if (st.mag <= 0) {
      this.startReload();
      return;
    }

    st.mag -= 1;
    this.fireCooldown = spec.fireInterval;
    this.shotsFired += 1;
    this.careerStats.totalShotsFired += 1;
    this.lanFiredThisTick = true;

    this.sound.playShot(this.activeWeapon);
    this.weaponRig.triggerFire(spec.recoilKick);
    this.trauma = Math.min(1, this.trauma + (this.activeWeapon === 'sniper' || this.activeWeapon === 'shotgun' ? 0.35 : 0.14));

    // Apply camera recoil kick
    this.pitch = THREE.MathUtils.clamp(this.pitch + spec.recoilPitch, -1.42, 1.42);
    this.recoilRecoveryPitch += spec.recoilPitch * 0.6;

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const spread = computeWeaponSpread(
      spec,
      this.mouseRightDown,
      horizSpeed,
      this.grounded,
      this.isPlayerCrouching(),
    );

    const enemyHitBoxes =
      this.mode === 'lan' ? this.remoteOpponent.getHitBoxes() : this.enemyMgr.getAllHitBoxes();
    const allTargets = [...enemyHitBoxes, ...this.world.raycastMeshes];

    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;
    let killedVictimInfo: { name: string; team: KillFeedTeam; headshot: boolean } | null = null;
    const muzzleWorld = this.camera.position
      .clone()
      .add(new THREE.Vector3(this.mouseRightDown ? 0 : 0.18, -0.14, -0.45).applyQuaternion(this.camera.quaternion));
    let lastEndPoint = this.camera.position.clone().addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion), 45);

    for (let p = 0; p < spec.pellets; p++) {
      _shootDir.set(
        (Math.random() - 0.5) * 2 * spread,
        (Math.random() - 0.5) * 2 * spread,
        -1,
      ).normalize();
      _shootDir.applyQuaternion(this.camera.quaternion);

      this.raycaster.set(this.camera.position, _shootDir);
      this.raycaster.far = spec.range;
      const hits = this.raycaster.intersectObjects(allTargets, false);

      let endPoint = this.camera.position.clone().addScaledVector(_shootDir, 45);

      if (hits.length > 0) {
        const hit = hits[0];
        endPoint = hit.point;
        if (hit.object.userData?.remoteOpponent && this.mode === 'lan') {
          anyHit = true;
          if (hit.object.userData?.headshot) {
            anyHeadshot = true;
          }
          this.spawnParticles(hit.point, 7, 0xd93838);
        } else {
          const enemyId = hit.object.userData?.enemyId as number | undefined;
          if (enemyId !== undefined) {
            const headshot = Boolean(hit.object.userData?.headshot);
            const dmg = Math.round(spec.damage * (headshot ? 1.8 : 1.0));
            const res = this.enemyMgr.applyDamageToEnemy(enemyId, dmg, _shootDir);
            if (res.hit) {
              anyHit = true;
              this.spawnParticles(hit.point, 7, 0xd93838);
              if (res.killed && res.archetype) {
                anyKill = true;
                this.kills += 1;
                this.careerStats.totalKills += 1;
                if (headshot) {
                  this.headshots += 1;
                  this.careerStats.totalHeadshots += 1;
                }
                this.score += calculateKillScore(res.archetype, headshot, this.difficulty);
                this.killBannerTimer = 1.2;
                this.hitstopTimer = 0.035;
                this.spawnParticles(hit.point, 14, 0xffaa33);
                killedVictimInfo = {
                  name:
                    this.mode === 'duel'
                      ? this.duelOpponent.name
                      : res.displayName ?? `Bot #${enemyId}`,
                  team: this.mode === 'bomb' ? (res.visualTeam === 't' ? 't' : 'ct') : 'enemy',
                  headshot,
                };
                if (this.mode === 'training' && res.slotIndex !== undefined) {
                  this.trainingRespawns.push({ slotIndex: res.slotIndex, timer: 1.6 });
                }
              }
            }
          } else {
            // Wall/ground spark
            this.spawnParticles(hit.point, 4, 0xfbbf24);
          }
        }
      }

      lastEndPoint = endPoint;
      this.spawnTracer(muzzleWorld, endPoint);
    }

    if (killedVictimInfo) {
      this.pushKillFeed({
        killerName: this.playerCallsign,
        killerTeam: this.mode === 'bomb' ? this.bombSide : 'ally',
        victimName: killedVictimInfo.name,
        victimTeam: killedVictimInfo.team,
        weaponLabel: getWeaponDisplayName(this.activeWeapon, this.knifeModel, this.settings.language, true),
        headshot: killedVictimInfo.headshot,
        isPlayerInvolved: true,
      });
    }

    if (this.mode === 'lan') {
      if (this.lanClient && this.duelRoundState === 'fighting') {
        this.lanClient.sendShoot(
          this.activeWeapon,
          { x: muzzleWorld.x, y: muzzleWorld.y, z: muzzleWorld.z },
          { x: lastEndPoint.x, y: lastEndPoint.y, z: lastEndPoint.z },
          anyHit,
          anyHeadshot,
        );
      }
    } else if (anyHit) {
      this.shotsHit += 1;
      this.careerStats.totalShotsHit += 1;
      this.hitMarker = 1.0;
      this.sound.playHitMarker(anyKill);
    }

    if (anyKill) {
      this.persistProgressNow(true);
    }

    if (st.mag === 0 && st.reserve > 0) {
      this.startReload();
    }
    this.emitHud(true);
  }

  private spawnParticles(origin: THREE.Vector3, count: number, _colorHex: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      slot.active = true;
      slot.life = 0.25 + Math.random() * 0.22;
      slot.maxLife = slot.life;
      slot.pos.copy(origin);
      slot.vel.set(
        (Math.random() - 0.5) * 6,
        1.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 6,
      );
      slot.scale = 0.6 + Math.random() * 0.9;
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    const slot = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    slot.active = true;
    slot.life = 0.055;
    const attr = slot.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.setXYZ(0, start.x, start.y, start.z);
    attr.setXYZ(1, end.x, end.y, end.z);
    attr.needsUpdate = true;
    slot.mesh.visible = true;
  }

  private syncBodyState(): void {
    const mapped =
      this.phase === 'victory'
        ? 'gameover'
        : this.phase;
    document.body.dataset.state = mapped;
    document.body.dataset.mode = this.mode;
    document.body.dataset.weapon = this.activeWeapon;
    document.body.dataset.knife = this.knifeModel;
    document.body.dataset.gloves = this.gloveSkin;
    document.body.dataset.akSkin = this.weaponSkins.ak47;
    document.body.dataset.awpSkin = this.weaponSkins.sniper;
    document.body.dataset.crouching = this.isPlayerCrouching() ? 'true' : 'false';
    document.body.dataset.platform = this.touchModeActive ? 'touch' : 'pc';
    document.body.dataset.scoreboard = this.scoreboardOpen ? 'true' : 'false';
  }

  private emitHud(force = false): void {
    if (!force && this.hudThrottleTimer < 0.08) return;
    this.hudThrottleTimer = 0;

    const spec = WEAPONS[this.activeWeapon];
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const crouching = this.isPlayerCrouching();
    document.body.dataset.crouching = crouching ? 'true' : 'false';
    const spread = computeWeaponSpread(spec, this.mouseRightDown, horizSpeed, this.grounded, crouching);

    let bombState: HudSnapshot['bomb'] = undefined;
    if (this.mode === 'bomb' && this.world.dustMeta) {
      const sites = this.world.dustMeta.sites;
      const inSite = this.bombPlayerAlive
        ? getBombPlantSite(this.playerPos.x, this.playerPos.z, sites)
        : null;
      const nearPlantedBomb =
        this.bombPlayerAlive &&
        this.bombPlanted &&
        isNearPlantedBomb(
          this.playerPos.x,
          this.playerPos.z,
          this.bombPlantedPos.x,
          this.bombPlantedPos.z,
        );
      const { tAlive, ctAlive } = this.getBombAliveCounts();

      const calcCompass = (id: 'A' | 'B' | 'C4', tx: number, tz: number, active: boolean): BombCompassTarget => {
        const dx = tx - this.playerPos.x;
        const dz = tz - this.playerPos.z;
        const dist = Math.round(Math.hypot(dx, dz));
        // Player forward vector is (-sin(yaw), -cos(yaw)); right is (+cos(yaw), -sin(yaw))
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw);
        const rz = -Math.sin(this.yaw);
        const forwardDot = dx * fx + dz * fz;
        const rightDot = dx * rx + dz * rz;
        return {
          id,
          relAngle: Math.atan2(rightDot, forwardDot),
          distance: dist,
          active,
        };
      };

      const siteA = sites.find((s) => s.id === 'A') ?? sites[0];
      const siteB = sites.find((s) => s.id === 'B') ?? sites[1];
      const compass: BombCompassTarget[] = [
        calcCompass('A', siteA.x, siteA.z, !this.bombPlanted),
        calcCompass('B', siteB.x, siteB.z, !this.bombPlanted),
      ];
      if (this.bombPlanted) {
        compass.push(calcCompass('C4', this.bombPlantedPos.x, this.bombPlantedPos.z, true));
      }

      bombState = {
        playerSide: this.bombSide,
        playerAlive: this.bombPlayerAlive,
        tRounds: this.bombTRounds,
        ctRounds: this.bombCtRounds,
        roundsToWin: BOMB_ROUNDS_TO_WIN,
        currentRound: this.bombCurrentRound,
        tAlive,
        ctAlive,
        phase: this.bombRoundPhase,
        roundTimeLeft: Math.max(0, Math.ceil(this.bombRoundTimeLeft)),
        bombPlanted: this.bombPlanted,
        plantedSite: this.bombPlantedSite,
        bombFuseLeft: Math.max(0, Math.ceil(this.bombFuseLeft)),
        inSite,
        nearPlantedBomb,
        actionProgress: this.bombActionProgress,
        actionKind: this.bombActionKind,
        botActionActive: this.bombBotActionActive,
        compass,
      };
    }

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      hp: this.hp,
      maxHp: PLAYER_MAX_HP,
      armor: this.armor,
      maxArmor: PLAYER_MAX_ARMOR,
      activeWeapon: this.activeWeapon,
      knifeModel: this.knifeModel,
      gloveSkin: this.gloveSkin,
      ammo: {
        ak47: { ...this.ammo.ak47 },
        m4a1: { ...this.ammo.m4a1 },
        pistol: { ...this.ammo.pistol },
        sniper: { ...this.ammo.sniper },
        shotgun: { ...this.ammo.shotgun },
        karambit: { ...this.ammo.karambit },
      },
      isReloading: this.isReloading,
      reloadProgress:
        this.isReloading && spec.reloadTime > 0
          ? Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTime))
          : 0,
      isAiming: !spec.isMelee && this.mouseRightDown && !this.isReloading,
      isInspecting: this.weaponRig.isInspecting(),
      isSprinting:
        !crouching &&
        (this.keys.has('ShiftLeft') ||
          this.keys.has('ShiftRight') ||
          (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85 && this.touchMoveY > 0.45)),
      isCrouching: crouching,
      pointerLocked: this.pointerLocked,
      fps: this.currentFps,
      scoreboardOpen: this.scoreboardOpen,
      wave: this.wave,
      totalWaves: 1,
      enemiesAlive: this.enemyMgr.enemies.filter((e) => e.team === 'enemy' && !e.dead && e.koTimer <= 0).length,
      kills: this.kills,
      headshots: this.headshots,
      score: this.score,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      elapsedSeconds: this.elapsedSeconds,
      damageFlash: this.damageFlash,
      hitMarker: this.hitMarker,
      killBannerTimer: this.killBannerTimer,
      waveBannerText: this.waveBannerText,
      waveBannerTimer: this.waveBannerTimer,
      crosshairSpread: spread,
      pickupToast: this.pickupToast,
      pickupToastTimer: this.pickupToastTimer,
      duel: {
        playerRounds: this.duelPlayerRounds,
        enemyRounds: this.duelEnemyRounds,
        roundsToWin: DUEL_ROUNDS_TO_WIN,
        currentRound: this.duelCurrentRound,
        playerElo: this.duelProfile.elo,
        eloBefore: this.duelEloBefore,
        lastEloDelta: this.duelLastDelta,
        opponentName: this.duelOpponent.name,
        opponentElo: this.duelOpponent.elo,
        rankLabel: getEloRank(this.duelProfile.elo).label,
        wins: this.duelProfile.wins,
        losses: this.duelProfile.losses,
        streak: this.duelProfile.streak,
        bestElo: this.duelProfile.bestElo,
      },
      career: { ...this.careerStats },
      lan:
        this.mode === 'lan' && this.lanRoomCode
          ? {
              roomCode: this.lanRoomCode,
              yourSlot: this.lanYourSlot,
              myPlatform: this.lanMyPlatform,
              opponentPlatform: this.lanOpponentPlatform,
              pingMs: this.lanPingMs,
            }
          : undefined,
      bomb: bombState,
      killfeed: this.killfeed,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private renderCurrentFrame(): void {
    if (this.disposed) return;
    if (this.phase === 'title') {
      this.showcase.update(0, this.elapsedTotal);
      this.renderer.render(this.showcase.scene, this.showcase.camera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTotal += dt;

    this.fpsSampleFrames += 1;
    this.fpsSampleElapsed += rawDt;
    if (this.fpsSampleElapsed >= 0.45) {
      this.currentFps = Math.max(1, Math.round(this.fpsSampleFrames / this.fpsSampleElapsed));
      this.fpsSampleFrames = 0;
      this.fpsSampleElapsed = 0;
    }

    if (this.phase === 'title') {
      this.showcase.update(dt, this.elapsedTotal);
      this.renderer.render(this.showcase.scene, this.showcase.camera);
    } else {
      if (this.phase === 'playing') {
        this.updatePlaying(dt);
      } else if (this.mode === 'lan' && this.phase === 'paused') {
        this.remoteOpponent.update(dt);
      }
      this.updateParticlesAndTracers(dt);
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  };

  private updatePlaying(dt: number): void {
    this.hudThrottleTimer += dt;
    this.autoSaveTimer += dt;
    this.elapsedSeconds += dt;
    if (this.autoSaveTimer >= 1.5) {
      this.autoSaveTimer = 0;
      this.persistProgressNow(true);
    }

    // Decay HUD visual feedback even during hitstop
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.hitMarker = Math.max(0, this.hitMarker - dt * 5.0);
    this.killBannerTimer = Math.max(0, this.killBannerTimer - dt);
    this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    this.pickupToastTimer = Math.max(0, this.pickupToastTimer - dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.killfeed = tickKillFeed(this.killfeed, dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.world.update(dt, this.elapsedTotal, this.bombPlanted, this.bombFuseLeft);

    // Optional keyboard look fallback (ArrowLeft/ArrowRight)
    if (this.keys.has('ArrowLeft')) this.yaw += 1.9 * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= 1.9 * dt;
    if (this.keys.has('ArrowUp')) this.pitch = Math.min(1.42, this.pitch + 1.4 * dt);
    if (this.keys.has('ArrowDown')) this.pitch = Math.max(-1.42, this.pitch - 1.4 * dt);

    // Smooth recoil recovery
    if (this.recoilRecoveryPitch > 0 && !this.mouseLeftDown && !this.touchFireDown) {
      const recover = Math.min(this.recoilRecoveryPitch, dt * 0.08);
      this.pitch = THREE.MathUtils.clamp(this.pitch - recover, -1.42, 1.42);
      this.recoilRecoveryPitch -= recover;
    }

    // Player movement (Keyboard WASD + Touch Virtual Joystick)
    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.crossVectors(_fwd, _up).normalize();
    _moveVec.set(0, 0, 0);

    if (this.keys.has('KeyW')) _moveVec.add(_fwd);
    if (this.keys.has('KeyS')) _moveVec.sub(_fwd);
    if (this.keys.has('KeyD')) _moveVec.add(_right);
    if (this.keys.has('KeyA')) _moveVec.sub(_right);
    if (Math.abs(this.touchMoveY) > 0.05) _moveVec.addScaledVector(_fwd, this.touchMoveY);
    if (Math.abs(this.touchMoveX) > 0.05) _moveVec.addScaledVector(_right, this.touchMoveX);

    const hasMoveInput = _moveVec.lengthSq() > 0.002;
    if (_moveVec.lengthSq() > 1) _moveVec.normalize();
    else if (hasMoveInput && (this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD'))) {
      _moveVec.normalize();
    }

    const playerControllable = this.mode !== 'bomb' || this.bombPlayerAlive;
    const isMeleeActive = Boolean(WEAPONS[this.activeWeapon].isMelee);
    const crouching = this.isPlayerCrouching();
    const touchSprint = Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85 && this.touchMoveY > 0.45;
    const sprinting =
      playerControllable &&
      !crouching &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || touchSprint) &&
      hasMoveInput &&
      (!this.mouseRightDown || isMeleeActive);
    const knifeAgility = isMeleeActive ? 1.12 : 1.0;
    const maxSpeed = playerControllable
      ? (crouching
          ? 3.6
          : sprinting
            ? 9.6
            : this.mouseRightDown && !isMeleeActive
              ? 4.2
              : 6.4) * knifeAgility
      : 0;

    const accel = this.grounded ? 36 : 14;
    const targetVx = _moveVec.x * maxSpeed;
    const targetVz = _moveVec.z * maxSpeed;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accel * 0.35, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accel * 0.35, dt);

    // Jump & Coyote Time
    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBuffer > 0) {
      this.jumpBuffer -= dt;
      if (this.coyoteTimer > 0) {
        this.playerVel.y = 8.2;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
      }
    }

    // Gravity
    this.playerVel.y -= 21.0 * dt;

    // Integrate & collide
    const bounds = this.world.mapBounds;
    const nextX = THREE.MathUtils.clamp(
      this.playerPos.x + this.playerVel.x * dt,
      bounds.minX,
      bounds.maxX,
    );
    const nextZ = THREE.MathUtils.clamp(
      this.playerPos.z + this.playerVel.z * dt,
      bounds.minZ,
      bounds.maxZ,
    );
    const playerColHeight = crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
    const resolved = resolveHorizontalCollision(
      nextX,
      nextZ,
      this.playerPos.y,
      playerColHeight,
      PLAYER_RADIUS,
      this.world.colliders,
    );
    this.playerPos.x = resolved.x;
    this.playerPos.z = resolved.z;

    this.playerPos.y += this.playerVel.y * dt;
    const floorY = computeSupportingFloorY(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y,
      PLAYER_RADIUS * 0.85,
      this.world.colliders,
    );
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Footstep cadence
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpeed > 1.2) {
      this.stepDistAccum += horizSpeed * dt;
      const stepStride = sprinting ? 2.5 : 2.1;
      if (this.stepDistAccum >= stepStride) {
        this.stepDistAccum = 0;
        this.sound.playFootstep(sprinting);
      }
    }

    // Check tactical pickups
    for (const p of this.world.pickups) {
      if (!p.active) continue;
      const dx = this.playerPos.x - p.position.x;
      const dz = this.playerPos.z - p.position.z;
      if (dx * dx + dz * dz < 1.9 * 1.9) {
        if (p.kind === 'medkit' && (this.hp < PLAYER_MAX_HP || this.armor < PLAYER_MAX_ARMOR)) {
          this.hp = Math.min(PLAYER_MAX_HP, this.hp + 40);
          this.armor = Math.min(PLAYER_MAX_ARMOR, this.armor + 35);
          p.active = false;
          p.mesh.visible = false;
          p.respawnTimer = 24;
          this.pickupToast = '+40 HP · +35 Броня';
          this.pickupToastTimer = 2.2;
          this.sound.playPickup();
          this.emitHud(true);
        } else if (p.kind === 'ammo') {
          for (const wid of WEAPON_ORDER) {
            this.ammo[wid].reserve += WEAPONS[wid].magSize;
          }
          p.active = false;
          p.mesh.visible = false;
          p.respawnTimer = 22;
          this.pickupToast = 'Боекомплект пополнен';
          this.pickupToastTimer = 2.2;
          this.sound.playPickup();
          this.emitHud(true);
        }
      }
    }

    // Camera transform + trauma shake + ADS FOV zoom
    const shake = this.trauma * this.trauma * 0.025;
    _euler.set(
      this.pitch + (Math.random() - 0.5) * shake,
      this.yaw + (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake * 0.6,
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(_euler);
    const targetEyeHeight =
      this.mode === 'bomb' && !this.bombPlayerAlive
        ? PLAYER_EYE_HEIGHT + 3.2
        : crouching
          ? PLAYER_CROUCH_EYE_HEIGHT
          : PLAYER_EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEyeHeight, 14, dt);
    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight,
      this.playerPos.z,
    );

    const spec = WEAPONS[this.activeWeapon];
    const targetFov =
      playerControllable && !spec.isMelee && this.mouseRightDown && !this.isReloading
        ? spec.adsFov
        : sprinting
          ? this.settings.fov + 5
          : this.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Weapon firing, melee & reloading
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (!playerControllable) {
      this.mouseLeftJustPressed = false;
      this.mouseRightJustPressed = false;
      this.touchFireJustPressed = false;
    } else if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        this.ammo[this.activeWeapon] = completeReload(
          this.ammo[this.activeWeapon],
          spec.magSize,
          this.mode === 'training',
        );
        this.emitHud(true);
      }
    } else if (spec.isMelee) {
      if (this.mouseRightJustPressed) {
        this.tryMelee(true);
      } else if (this.mouseLeftJustPressed || this.touchFireJustPressed) {
        this.tryMelee(false);
      }
    } else if (
      (spec.automatic && (this.mouseLeftDown || this.touchFireDown)) ||
      (!spec.automatic && (this.mouseLeftJustPressed || this.touchFireJustPressed))
    ) {
      this.tryShoot();
    }
    this.mouseLeftJustPressed = false;
    this.mouseRightJustPressed = false;
    this.touchFireJustPressed = false;

    const isSniperScopeActive =
      playerControllable &&
      this.activeWeapon === 'sniper' &&
      this.mouseRightDown &&
      !this.isReloading &&
      this.camera.fov < 45;

    this.weaponRig.container.visible = playerControllable;
    if (playerControllable) {
      this.weaponRig.update(
        dt,
        horizSpeed,
        sprinting,
        !spec.isMelee && this.mouseRightDown,
        this.isReloading,
        this.isReloading && spec.reloadTime > 0 ? 1 - this.reloadTimer / spec.reloadTime : 0,
        this.grounded,
        isSniperScopeActive,
      );
    }

    if (this.mode === 'lan') {
      this.remoteOpponent.update(dt);
      this.lanSyncTimer += dt;
      if ((this.lanSyncTimer >= 0.04 || this.lanFiredThisTick) && this.lanClient && this.lanRoomCode) {
        this.lanSyncTimer = 0;
        this.lanClient.sendState(
          this.playerPos.x,
          this.playerPos.y,
          this.playerPos.z,
          this.yaw,
          this.pitch,
          this.activeWeapon,
          this.lanFiredThisTick,
        );
        this.lanFiredThisTick = false;
      }
      this.emitHud(false);
      return;
    }

    // Update enemies & multi-team bots
    const suppressEnemyAttacks =
      (this.mode === 'duel' && this.duelRoundState === 'round_over') ||
      (this.mode === 'bomb' && this.bombRoundPhase === 'round_over');
    this.enemyMgr.update(
      dt,
      this.playerPos,
      this.world.colliders,
      this.world.raycastMeshes,
      (dmg, _fromPos, attacker) => {
        if (this.phase !== 'playing' || this.mode === 'training') return;
        if (this.mode === 'duel' && this.duelRoundState === 'round_over') return;
        if (this.mode === 'bomb' && (this.bombRoundPhase === 'round_over' || !this.bombPlayerAlive)) {
          return;
        }
        const res = applyPlayerDamage(this.hp, this.armor, dmg);
        this.hp = res.hp;
        this.armor = res.armor;
        this.damageFlash = 0.85;
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.sound.playPlayerHurt();
        if (res.defeated) {
          this.pushKillFeed({
            killerName: attacker
              ? this.mode === 'duel'
                ? this.duelOpponent.name
                : attacker.displayName
              : this.duelOpponent.name,
            killerTeam:
              this.mode === 'bomb'
                ? attacker?.visualTeam === 't'
                  ? 't'
                  : 'ct'
                : 'enemy',
            victimName: this.playerCallsign,
            victimTeam: this.mode === 'bomb' ? this.bombSide : 'ally',
            weaponLabel: attacker
              ? this.getBotWeaponLabel(attacker.archetype, attacker.visualTeam)
              : 'AK-47',
            headshot: false,
            isPlayerInvolved: true,
          });
          if (this.mode === 'bomb') {
            this.bombPlayerAlive = false;
            this.bombActionProgress = 0;
            this.bombActionKind = null;
            this.weaponRig.container.visible = false;
            this.waveBannerText = 'Вы выбыли — наблюдение за командой';
            this.waveBannerTimer = 2.0;
          } else if (this.mode === 'duel') {
            this.duelEnemyRounds += 1;
            const duelResult = checkDuelRoundOutcome(this.duelPlayerRounds, this.duelEnemyRounds);
            if (duelResult === 'defeat') {
              this.finishDuelMatch(false);
              return;
            }
            this.enemyMgr.clearAll();
            this.duelRoundState = 'round_over';
            this.duelRoundDelay = 1.45;
            this.waveBannerText = `Раунд проигран (${this.duelPlayerRounds} : ${this.duelEnemyRounds})`;
            this.waveBannerTimer = 1.45;
          } else {
            this.phase = 'gameover';
            this.sound.playOutcome(false);
            this.unlockCursor();
            this.syncBodyState();
          }
        }
        this.emitHud(true);
      },
      (dist) => {
        this.sound.playEnemyShot(dist);
      },
      this.world.mapBounds,
      suppressEnemyAttacks,
      {
        playerAlive: this.mode === 'bomb' ? this.bombPlayerAlive : true,
        playerCrouching: crouching,
        onBotTracer: (from, to) => {
          this.spawnTracer(from, to);
        },
        onBotKill: (killer, victim, headshot) => {
          const kTeam: KillFeedTeam =
            this.mode === 'bomb' ? (killer.visualTeam === 't' ? 't' : 'ct') : killer.team;
          const vTeam: KillFeedTeam =
            this.mode === 'bomb' ? (victim.visualTeam === 't' ? 't' : 'ct') : victim.team;
          this.pushKillFeed({
            killerName: killer.displayName,
            killerTeam: kTeam,
            victimName: victim.displayName,
            victimTeam: vTeam,
            weaponLabel: this.getBotWeaponLabel(killer.archetype, killer.visualTeam),
            headshot,
            isPlayerInvolved: false,
          });
          this.emitHud(true);
        },
        bombContext:
          this.mode === 'bomb' && this.world.dustMeta
            ? {
                playerSide: this.bombSide,
                bombPlanted: this.bombPlanted,
                bombPos: this.bombPlanted ? this.bombPlantedPos : null,
                sites: this.world.dustMeta.sites,
                onBotPlant: (site, x, z) => {
                  this.plantBombAt(site, x, z);
                },
                onBotDefuse: () => {
                  this.defuseBombSuccess();
                },
                onBotActionTick: (active) => {
                  this.bombBotActionActive = active;
                },
              }
            : undefined,
      },
    );

    if (this.mode === 'training') {
      for (let i = this.trainingRespawns.length - 1; i >= 0; i--) {
        this.trainingRespawns[i].timer -= dt;
        if (this.trainingRespawns[i].timer <= 0) {
          const slotIdx = this.trainingRespawns[i].slotIndex;
          const slot = TRAINING_BOT_SLOTS[slotIdx];
          if (slot) {
            this.enemyMgr.spawnEnemy(
              slot.archetype,
              new THREE.Vector3(slot.x, 0, slot.z),
              DIFFICULTIES.veteran,
              true,
              slotIdx,
            );
          }
          this.trainingRespawns.splice(i, 1);
        }
      }
      this.emitHud(false);
      return;
    }

    if (this.mode === 'bomb') {
      if (this.bombRoundPhase === 'round_over') {
        this.bombRoundDelay -= dt;
        if (this.bombRoundDelay <= 0) {
          this.startBombRound(this.bombCurrentRound + 1);
        }
        this.emitHud(false);
        return;
      }

      // Player Hold E / Touch Bomb Action (Plant or Defuse)
      const holdingBombKey = this.keys.has('KeyE') || this.touchBombHold;
      const sites = this.world.dustMeta?.sites ?? [];
      const inSite = this.bombPlayerAlive
        ? getBombPlantSite(this.playerPos.x, this.playerPos.z, sites)
        : null;
      const nearBomb =
        this.bombPlayerAlive &&
        this.bombPlanted &&
        isNearPlantedBomb(
          this.playerPos.x,
          this.playerPos.z,
          this.bombPlantedPos.x,
          this.bombPlantedPos.z,
        );

      if (holdingBombKey && this.bombPlayerAlive) {
        if (this.bombSide === 't' && !this.bombPlanted && inSite) {
          this.bombActionKind = 'plant';
          this.bombActionProgress = Math.min(1, this.bombActionProgress + dt / BOMB_PLANT_SECONDS);
          if (this.bombActionProgress >= 1) {
            this.plantBombAt(inSite, this.playerPos.x, this.playerPos.z);
          }
        } else if (this.bombSide === 'ct' && this.bombPlanted && nearBomb) {
          this.bombActionKind = 'defuse';
          this.bombActionProgress = Math.min(1, this.bombActionProgress + dt / BOMB_DEFUSE_SECONDS);
          if (this.bombActionProgress >= 1) {
            this.defuseBombSuccess();
          }
        } else {
          this.bombActionProgress = 0;
          this.bombActionKind = null;
        }
      } else {
        this.bombActionProgress = 0;
        this.bombActionKind = null;
      }

      if (this.bombPlanted) {
        this.bombFuseLeft = Math.max(0, this.bombFuseLeft - dt);
        this.bombBeepTimer -= dt;
        if (this.bombBeepTimer <= 0) {
          const urgent = this.bombFuseLeft <= 10;
          this.sound.playBombBeep(urgent);
          this.bombBeepTimer = urgent ? 0.25 : this.bombFuseLeft <= 20 ? 0.52 : 0.95;
        }
      } else {
        this.bombRoundTimeLeft = Math.max(0, this.bombRoundTimeLeft - dt);
      }

      const { tAlive, ctAlive } = this.getBombAliveCounts();
      const roundWinner = checkBombRoundWinner({
        bombPlanted: this.bombPlanted,
        bombDefused: this.bombDefused,
        bombFuseLeft: this.bombFuseLeft,
        roundTimeLeft: this.bombRoundTimeLeft,
        tAlive,
        ctAlive,
      });

      if (roundWinner) {
        if (this.bombPlanted && this.bombFuseLeft <= 0 && !this.bombDefused) {
          this.sound.playBombExplosion();
          this.spawnParticles(this.bombPlantedPos, 28, 0xff5500);
          this.trauma = 1.0;
          this.world.dustMeta?.setPlantedBomb(null);
          this.pushKillFeed({
            killerName: `C4 · ${this.bombPlantedSite ?? 'A'}`,
            killerTeam: 't',
            victimName: 'CT Squad',
            victimTeam: 'ct',
            weaponLabel: 'C4',
            headshot: false,
            isPlayerInvolved: true,
          });
          this.resolveBombRoundEnd('t', 'Взрыв C4! Победа T');
        } else if (roundWinner === 't') {
          this.resolveBombRoundEnd('t', 'Все CT ликвидированы! Победа T');
        } else {
          this.resolveBombRoundEnd(
            'ct',
            this.bombRoundTimeLeft <= 0 ? 'Время вышло! Победа CT' : 'Все T ликвидированы! Победа CT',
          );
        }
      }
      this.emitHud(false);
      return;
    }

    if (this.duelRoundState === 'round_over') {
      this.duelRoundDelay -= dt;
      if (this.duelRoundDelay <= 0) {
        this.startDuelRound(this.duelCurrentRound + 1);
        this.emitHud(true);
      }
    } else {
      const alive = this.enemyMgr.enemies.filter((e) => !e.dead && e.koTimer <= 0).length;
      if (alive === 0) {
        this.duelPlayerRounds += 1;
        this.sound.playWaveClear();
        const duelResult = checkDuelRoundOutcome(this.duelPlayerRounds, this.duelEnemyRounds);
        if (duelResult === 'victory') {
          this.finishDuelMatch(true);
          return;
        }
        this.duelRoundState = 'round_over';
        this.duelRoundDelay = 1.45;
        this.waveBannerText = `Раунд ${this.duelCurrentRound} выигран! (${this.duelPlayerRounds} : ${this.duelEnemyRounds})`;
        this.waveBannerTimer = 1.45;
        this.emitHud(true);
      }
    }
    this.emitHud(false);
  }

  private updateParticlesAndTracers(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      } else {
        p.vel.y -= 14 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = p.scale * (p.life / p.maxLife);
        _dummy.position.copy(p.pos);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      }
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      }
    }
  }

  public dispose(): void {
    this.persistProgressNow(this.phase === 'playing' || this.phase === 'paused');
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.weaponRig.dispose();
    this.showcase.dispose();
    this.enemyMgr.dispose();
    this.remoteOpponent.dispose();
    this.world.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.tracers.forEach((t) => {
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
