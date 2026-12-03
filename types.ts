export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type GameMode = 'duel' | 'training' | 'lan' | 'bomb';

export type BombSide = 't' | 'ct';

export type BombSiteId = 'A' | 'B';

export interface BombSiteDef {
  id: BombSiteId;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export type KillFeedTeam = 't' | 'ct' | 'ally' | 'enemy';

export interface KillFeedEntry {
  id: number;
  killerName: string;
  killerTeam: KillFeedTeam;
  victimName: string;
  victimTeam: KillFeedTeam;
  weaponLabel: string;
  headshot: boolean;
  isPlayerInvolved: boolean;
  ttl: number;
}

export interface BombCompassTarget {
  id: 'A' | 'B' | 'C4';
  relAngle: number; // radians relative to player forward (-PI..PI, positive = right)
  distance: number; // meters
  active: boolean;
}

export interface BombHudState {
  playerSide: BombSide;
  playerAlive: boolean;
  tRounds: number;
  ctRounds: number;
  roundsToWin: number;
  currentRound: number;
  tAlive: number;
  ctAlive: number;
  phase: 'fighting' | 'planted' | 'round_over';
  roundTimeLeft: number;
  bombPlanted: boolean;
  plantedSite: BombSiteId | null;
  bombFuseLeft: number;
  inSite: BombSiteId | null;
  nearPlantedBomb: boolean;
  actionProgress: number; // 0..1
  actionKind: 'plant' | 'defuse' | null;
  botActionActive: boolean;
  compass: BombCompassTarget[];
}

export type DifficultyId = 'recruit' | 'veteran' | 'hardcore';

export type WeaponId = 'ak47' | 'm4a1' | 'pistol' | 'sniper' | 'shotgun' | 'karambit';

export type KnifeSkinId = 'galaxy' | 'fade' | 'gold' | 'crimson' | 'gamma_doppler';

export type GloveSkinId =
  | 'stealth'
  | 'crimson_weave'
  | 'cobalt_skulls'
  | 'omega_gold'
  | 'hedge_maze'
  | 'vice';

export type AkSkinId = 'default' | 'wild_lotus';

export type AwpSkinId = 'default' | 'dragon_lore' | 'asiimov';

export interface WeaponSkinLoadout {
  ak47: AkSkinId;
  sniper: AwpSkinId;
}

export type ShowcaseKnifeModel = 'butterfly' | 'karambit';

export type ShowcaseMode = 'knife' | 'gloves' | 'ak47' | 'sniper';

export type Language = 'ru' | 'en';

export type EnemyArchetype = 'assault' | 'heavy' | 'sniper';

export interface DuelProfile {
  elo: number;
  wins: number;
  losses: number;
  streak: number;
  bestElo: number;
}

export interface CareerStats {
  totalKills: number;
  totalHeadshots: number;
  totalShotsFired: number;
  totalShotsHit: number;
  totalMatches: number;
}

export interface SavedPlayerPrefs {
  mode: GameMode;
  selectedWeapon: WeaponId;
  difficulty: DifficultyId;
}

export interface SavedEnemySnapshot {
  archetype: EnemyArchetype;
  x: number;
  y: number;
  z: number;
  hp: number;
  passive: boolean;
  slotIndex?: number;
}

export interface SavedActiveMatch {
  version: 1;
  resumeOnLoad: boolean;
  mode: GameMode;
  difficulty: DifficultyId;
  activeWeapon: WeaponId;
  ammo: Record<WeaponId, WeaponAmmoState>;
  hp: number;
  armor: number;
  playerPos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  kills: number;
  headshots: number;
  score: number;
  shotsFired: number;
  shotsHit: number;
  elapsedSeconds: number;
  duelPlayerRounds: number;
  duelEnemyRounds: number;
  duelCurrentRound: number;
  duelEloBefore: number;
  duelOpponentName: string;
  duelOpponentElo: number;
  enemies: SavedEnemySnapshot[];
  savedAt: number;
}

export interface DuelHudState {
  playerRounds: number;
  enemyRounds: number;
  roundsToWin: number;
  currentRound: number;
  playerElo: number;
  eloBefore: number;
  lastEloDelta: number | null;
  opponentName: string;
  opponentElo: number;
  rankLabel: string;
  wins: number;
  losses: number;
  streak: number;
  bestElo: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  role: string;
  slot: number;
  automatic: boolean;
  isMelee?: boolean;
  damage: number;
  heavyDamage?: number;
  pellets: number;
  fireInterval: number; // seconds between shots
  reloadTime: number; // seconds
  magSize: number;
  startReserve: number;
  hipSpread: number; // radians
  adsSpread: number; // radians
  recoilPitch: number; // radians
  recoilKick: number; // viewmodel kick
  adsFov: number; // target FOV when aiming
  range: number;
}

export interface WeaponAmmoState {
  mag: number;
  reserve: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  enemyFireRateMult: number;
}

export type ControlMode = 'auto' | 'touch' | 'pc';

export type TouchControlId =
  | 'joystick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'inspect'
  | 'weaponBar'
  | 'utility';

export interface TouchButtonLayout {
  scale: number; // 0.55..2.0
  xPct: number; // 4..96
  yPct: number; // 6..94
}

export interface TouchLayoutConfig {
  globalScale: number; // 0.6..1.8
  opacity: number; // 0.35..1.0
  buttons: Record<TouchControlId, TouchButtonLayout>;
}

export type CrosshairStyle = 'cross' | 'cross_dot' | 'dot' | 't_shape';

export interface CrosshairSettings {
  style: CrosshairStyle;
  color: string;
  size: number; // 4..20 px
  thickness: number; // 1..5 px
  gap: number; // 0..16 px
  outline: boolean;
  dynamic: boolean;
}

export interface GameSettings {
  fov: number; // 65..105
  sensitivity: number; // 0.3..2.5
  invertY: boolean;
  showFps: boolean;
  volume: number; // 0..1
  muted: boolean;
  shadows: boolean;
  graphicsQuality: 'high' | 'medium';
  controlMode: ControlMode;
  landscapeLock: boolean;
  language: Language;
  newYearSeason: boolean;
  crosshair: CrosshairSettings;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: DifficultyId;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  activeWeapon: WeaponId;
  knifeModel: ShowcaseKnifeModel;
  gloveSkin: GloveSkinId;
  ammo: Record<WeaponId, WeaponAmmoState>;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  isAiming: boolean;
  isInspecting: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  pointerLocked: boolean;
  fps: number;
  scoreboardOpen: boolean;
  wave: number;
  totalWaves: number;
  enemiesAlive: number;
  kills: number;
  headshots: number;
  score: number;
  shotsFired: number;
  shotsHit: number;
  elapsedSeconds: number;
  damageFlash: number; // 0..1
  hitMarker: number; // 0..1
  killBannerTimer: number;
  waveBannerText: string;
  waveBannerTimer: number;
  crosshairSpread: number;
  pickupToast: string;
  pickupToastTimer: number;
  duel: DuelHudState;
  career: CareerStats;
  lan?: {
    roomCode: string;
    yourSlot: 0 | 1;
    myPlatform: 'phone' | 'pc';
    opponentPlatform: 'phone' | 'pc';
    pingMs: number | null;
  };
  bomb?: BombHudState;
  killfeed: KillFeedEntry[];
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksBullets?: boolean;
}

export interface WaveDefinition {
  wave: number;
  assaultCount: number;
  heavyCount: number;
  sniperCount: number;
  title: string;
}
