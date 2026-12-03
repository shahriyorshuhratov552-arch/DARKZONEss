import type {
  AABBCollider,
  AkSkinId,
  AwpSkinId,
  BombSide,
  BombSiteDef,
  BombSiteId,
  CareerStats,
  ControlMode,
  CrosshairSettings,
  CrosshairStyle,
  DifficultyConfig,
  DifficultyId,
  DuelProfile,
  EnemyArchetype,
  GameMode,
  GameSettings,
  GloveSkinId,
  KillFeedEntry,
  KnifeSkinId,
  SavedActiveMatch,
  SavedEnemySnapshot,
  SavedPlayerPrefs,
  ShowcaseKnifeModel,
  TouchButtonLayout,
  TouchControlId,
  TouchLayoutConfig,
  WeaponAmmoState,
  WeaponId,
  WeaponSkinLoadout,
  WeaponSpec,
} from './types';

export const DUEL_START_ELO = 1000;
export const DUEL_ROUNDS_TO_WIN = 4;
export const DUEL_PROFILE_STORAGE_KEY = 'warzone3d_duel_profile_v1';
export const PLAYER_CALLSIGN_STORAGE_KEY = 'warzone3d_callsign_v1';
export const KNIFE_LOADOUT_STORAGE_KEY = 'warzone3d_knife_loadout_v1';
export const GLOVE_LOADOUT_STORAGE_KEY = 'darkzone_glove_loadout_v1';
export const WEAPON_SKIN_LOADOUT_STORAGE_KEY = 'darkzone_weapon_skins_v1';
export const SETTINGS_STORAGE_KEY = 'darkzone_settings_v1';
export const ANDROID_DEFAULT_MIGRATED_KEY = 'darkzone_android_default_v3';
export const PLAYER_PREFS_STORAGE_KEY = 'darkzone_player_prefs_v1';
export const CAREER_STATS_STORAGE_KEY = 'darkzone_career_stats_v1';
export const ACTIVE_MATCH_STORAGE_KEY = 'darkzone_active_match_v1';
export const TOUCH_LAYOUT_STORAGE_KEY = 'darkzone_touch_layout_v1';
export const TDM_SCORE_LIMIT = 25;
export const TDM_ALLY_BOT_COUNT = 3;
export const TDM_ENEMY_BOT_COUNT = 4;
export const BOMB_ROUNDS_TO_WIN = 5;
export const BOMB_ROUND_SECONDS = 90;
export const BOMB_FUSE_SECONDS = 35;
export const BOMB_PLANT_SECONDS = 2.6;
export const BOMB_DEFUSE_SECONDS = 3.5;
export const BOMB_DEFUSE_RADIUS = 3.2;

export interface KnifeSkinSpec {
  id: KnifeSkinId;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const KNIFE_SKIN_ORDER: KnifeSkinId[] = [
  'galaxy',
  'fade',
  'gold',
  'crimson',
  'gamma_doppler',
];

export const KNIFE_SKINS: Record<KnifeSkinId, KnifeSkinSpec> = {
  galaxy: {
    id: 'galaxy',
    name: 'Космос',
    subtitle: 'Звёздная туманность и золото',
    accentHex: '#60a5fa',
  },
  fade: {
    id: 'fade',
    name: 'Градиент',
    subtitle: 'Титановый Fade спектр',
    accentHex: '#f472b6',
  },
  gold: {
    id: 'gold',
    name: 'Золото',
    subtitle: 'Дамасская сталь и позолота',
    accentHex: '#f59e0b',
  },
  crimson: {
    id: 'crimson',
    name: 'Багрянец',
    subtitle: 'Карбон и алая кромка',
    accentHex: '#f87171',
  },
  gamma_doppler: {
    id: 'gamma_doppler',
    name: 'Gamma Doppler',
    subtitle: 'Изумрудный неон и бирюза',
    accentHex: '#10b981',
  },
};

export interface GloveSkinSpec {
  id: GloveSkinId;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const GLOVE_SKIN_ORDER: GloveSkinId[] = [
  'stealth',
  'crimson_weave',
  'cobalt_skulls',
  'omega_gold',
  'hedge_maze',
  'vice',
];

export const GLOVE_SKINS: Record<GloveSkinId, GloveSkinSpec> = {
  stealth: {
    id: 'stealth',
    name: 'Спецназ',
    subtitle: 'Карбоновые кастеты и кевлар',
    accentHex: '#64748b',
  },
  crimson_weave: {
    id: 'crimson_weave',
    name: 'Алая сеть',
    subtitle: 'Алое плетение и чёрная кожа',
    accentHex: '#ef4444',
  },
  cobalt_skulls: {
    id: 'cobalt_skulls',
    name: 'Кобальт',
    subtitle: 'Сапфировая отделка и титан',
    accentHex: '#3b82f6',
  },
  omega_gold: {
    id: 'omega_gold',
    name: 'Омега',
    subtitle: 'Золотые вставки и спорт-ткань',
    accentHex: '#f59e0b',
  },
  hedge_maze: {
    id: 'hedge_maze',
    name: 'Hedge Maze',
    subtitle: 'Салатовый лабиринт и белый кант',
    accentHex: '#65e83a',
  },
  vice: {
    id: 'vice',
    name: 'Vice',
    subtitle: 'Неоновый розовый и циан',
    accentHex: '#ec4899',
  },
};

export interface WeaponSkinSpec<T extends string> {
  id: T;
  name: string;
  subtitle: string;
  accentHex: string;
}

export const AK_SKIN_ORDER: AkSkinId[] = ['default', 'wild_lotus'];

export const AK_SKINS: Record<AkSkinId, WeaponSkinSpec<AkSkinId>> = {
  default: {
    id: 'default',
    name: 'Классик',
    subtitle: 'Лакированное дерево и сталь',
    accentHex: '#9a4f25',
  },
  wild_lotus: {
    id: 'wild_lotus',
    name: 'Wild Lotus',
    subtitle: 'Изумрудный корпус и алые лотосы',
    accentHex: '#16a34a',
  },
};

export const AWP_SKIN_ORDER: AwpSkinId[] = ['default', 'dragon_lore', 'asiimov'];

export const AWP_SKINS: Record<AwpSkinId, WeaponSkinSpec<AwpSkinId>> = {
  default: {
    id: 'default',
    name: 'Классик',
    subtitle: 'Тактический песочный корпус',
    accentHex: '#9c8864',
  },
  dragon_lore: {
    id: 'dragon_lore',
    name: 'Dragon Lore',
    subtitle: 'Золото и огненный дракон',
    accentHex: '#eab308',
  },
  asiimov: {
    id: 'asiimov',
    name: 'Asiimov',
    subtitle: 'Белый карбон и оранжевые полосы',
    accentHex: '#f97316',
  },
};

export interface TrainingBotSlot {
  archetype: EnemyArchetype;
  x: number;
  z: number;
}

export const TRAINING_BOT_SLOTS: TrainingBotSlot[] = [
  { archetype: 'assault', x: -3.6, z: 14 },
  { archetype: 'assault', x: 3.6, z: 13 },
  { archetype: 'heavy', x: -2.6, z: 6 },
  { archetype: 'assault', x: 2.8, z: 4 },
  { archetype: 'assault', x: -10.5, z: 0 },
  { archetype: 'heavy', x: 10.5, z: -2 },
  { archetype: 'sniper', x: -4.5, z: -9 },
  { archetype: 'sniper', x: 4.5, z: -16 },
];

export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_ARMOR = 100;
export const PLAYER_EYE_HEIGHT = 1.72;
export const PLAYER_CROUCH_EYE_HEIGHT = 1.06;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT = 1.85;
export const PLAYER_CROUCH_HEIGHT = 1.18;

export const CROSSHAIR_COLORS = [
  '#ffffff',
  '#22c55e',
  '#38bdf8',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
] as const;

export const DEFAULT_CROSSHAIR: CrosshairSettings = {
  style: 'cross_dot',
  color: '#ffffff',
  size: 10,
  thickness: 2,
  gap: 5,
  outline: true,
  dynamic: true,
};

export const DEFAULT_SETTINGS: GameSettings = {
  fov: 78,
  sensitivity: 1.0,
  invertY: false,
  showFps: true,
  volume: 0.75,
  muted: false,
  shadows: true,
  graphicsQuality: 'high',
  controlMode: 'auto',
  landscapeLock: true,
  language: 'ru',
  newYearSeason: true,
  crosshair: { ...DEFAULT_CROSSHAIR },
};

export const WEAPON_ORDER: WeaponId[] = ['ak47', 'm4a1', 'pistol', 'sniper', 'shotgun', 'karambit'];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    role: 'Штурмовая · Высокий урон',
    slot: 1,
    automatic: true,
    damage: 34,
    pellets: 1,
    fireInterval: 0.115,
    reloadTime: 1.75,
    magSize: 30,
    startReserve: 150,
    hipSpread: 0.028,
    adsSpread: 0.007,
    recoilPitch: 0.022,
    recoilKick: 0.065,
    adsFov: 58,
    range: 140,
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    role: 'Карабин · Точный огонь',
    slot: 2,
    automatic: true,
    damage: 28,
    pellets: 1,
    fireInterval: 0.088,
    reloadTime: 1.55,
    magSize: 30,
    startReserve: 180,
    hipSpread: 0.02,
    adsSpread: 0.004,
    recoilPitch: 0.015,
    recoilKick: 0.048,
    adsFov: 56,
    range: 140,
  },
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    role: 'Пистолет · Быстрый',
    slot: 3,
    automatic: false,
    damage: 27,
    pellets: 1,
    fireInterval: 0.18,
    reloadTime: 1.1,
    magSize: 15,
    startReserve: 90,
    hipSpread: 0.016,
    adsSpread: 0.005,
    recoilPitch: 0.018,
    recoilKick: 0.055,
    adsFov: 64,
    range: 95,
  },
  sniper: {
    id: 'sniper',
    name: 'Sniper Rifle',
    role: 'Снайперская · Оптика',
    slot: 4,
    automatic: false,
    damage: 120,
    pellets: 1,
    fireInterval: 0.95,
    reloadTime: 2.25,
    magSize: 5,
    startReserve: 30,
    hipSpread: 0.06,
    adsSpread: 0.0008,
    recoilPitch: 0.055,
    recoilKick: 0.12,
    adsFov: 32,
    range: 240,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    role: 'Дробовик · Ближний бой',
    slot: 5,
    automatic: false,
    damage: 19,
    pellets: 7,
    fireInterval: 0.72,
    reloadTime: 1.9,
    magSize: 8,
    startReserve: 48,
    hipSpread: 0.075,
    adsSpread: 0.045,
    recoilPitch: 0.048,
    recoilKick: 0.11,
    adsFov: 62,
    range: 55,
  },
  karambit: {
    id: 'karambit',
    name: 'Karambit',
    role: 'Нож · ЛКМ / ПКМ удар',
    slot: 6,
    automatic: false,
    isMelee: true,
    damage: 55,
    heavyDamage: 95,
    pellets: 1,
    fireInterval: 0.42,
    reloadTime: 0,
    magSize: 0,
    startReserve: 0,
    hipSpread: 0,
    adsSpread: 0,
    recoilPitch: 0,
    recoilKick: 0.04,
    adsFov: 78,
    range: 2.8,
  },
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  recruit: {
    id: 'recruit',
    label: 'Новобранец',
    enemyHpMult: 0.8,
    enemyDamageMult: 0.65,
    enemySpeedMult: 0.88,
    enemyFireRateMult: 0.8,
  },
  veteran: {
    id: 'veteran',
    label: 'Ветеран',
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    enemyFireRateMult: 1.0,
  },
  hardcore: {
    id: 'hardcore',
    label: 'Хардкор',
    enemyHpMult: 1.3,
    enemyDamageMult: 1.4,
    enemySpeedMult: 1.15,
    enemyFireRateMult: 1.25,
  },
};

export function createInitialAmmo(): Record<WeaponId, WeaponAmmoState> {
  return {
    ak47: { mag: WEAPONS.ak47.magSize, reserve: WEAPONS.ak47.startReserve },
    m4a1: { mag: WEAPONS.m4a1.magSize, reserve: WEAPONS.m4a1.startReserve },
    pistol: { mag: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.startReserve },
    sniper: { mag: WEAPONS.sniper.magSize, reserve: WEAPONS.sniper.startReserve },
    shotgun: { mag: WEAPONS.shotgun.magSize, reserve: WEAPONS.shotgun.startReserve },
    karambit: { mag: 0, reserve: 0 },
  };
}

export function applyPlayerDamage(
  hp: number,
  armor: number,
  incomingDamage: number,
): { hp: number; armor: number; defeated: boolean } {
  const dmg = Math.max(0, incomingDamage);
  let nextArmor = armor;
  let hpDamage = dmg;

  if (armor > 0) {
    const absorbed = Math.min(armor, dmg * 0.65);
    nextArmor = Math.max(0, armor - absorbed);
    hpDamage = dmg - absorbed;
  }

  const nextHp = Math.max(0, hp - hpDamage);
  return {
    hp: Math.round(nextHp),
    armor: Math.round(nextArmor),
    defeated: nextHp <= 0,
  };
}

export function completeReload(
  state: WeaponAmmoState,
  magSize: number,
  infiniteReserve = false,
): WeaponAmmoState {
  if (magSize <= 0) {
    return state;
  }
  if (infiniteReserve) {
    return {
      mag: magSize,
      reserve: Math.max(state.reserve, magSize * 5),
    };
  }
  if (state.mag >= magSize || state.reserve <= 0) {
    return state;
  }
  const needed = magSize - state.mag;
  const taken = Math.min(needed, state.reserve);
  return {
    mag: state.mag + taken,
    reserve: state.reserve - taken,
  };
}

export function computeWeaponSpread(
  spec: WeaponSpec,
  isAiming: boolean,
  moveSpeed: number,
  isGrounded: boolean,
  isCrouching = false,
): number {
  let spread = isAiming ? spec.adsSpread : spec.hipSpread;
  const speedFactor = Math.min(1, moveSpeed / 9);
  spread += speedFactor * (isAiming ? 0.008 : 0.022);
  if (!isGrounded) {
    spread += 0.032;
  }
  if (isCrouching && isGrounded) {
    spread *= 0.68;
  }
  return spread;
}

export function resolveHorizontalCollision(
  x: number,
  z: number,
  feetY: number,
  entityHeight: number,
  radius: number,
  colliders: readonly AABBCollider[],
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const topY = feetY + entityHeight;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    // Skip if actor is cleanly above or below collider vertically (allow stepping up <= 0.35m)
    if (topY <= c.minY + 0.05 || feetY >= c.maxY - 0.35) {
      continue;
    }

    const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Center is inside box; push out along shallowest axis
        const penLeft = Math.abs(rx - c.minX);
        const penRight = Math.abs(c.maxX - rx);
        const penFront = Math.abs(rz - c.minZ);
        const penBack = Math.abs(c.maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) rx = c.minX - radius;
        else if (minPen === penRight) rx = c.maxX + radius;
        else if (minPen === penFront) rz = c.minZ - radius;
        else rz = c.maxZ + radius;
      }
    }
  }

  return { x: rx, z: rz };
}

export function computeSupportingFloorY(
  x: number,
  z: number,
  feetY: number,
  radius: number,
  colliders: readonly AABBCollider[],
): number {
  let highest = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      if (c.maxY <= feetY + 0.45 && c.maxY > highest) {
        highest = c.maxY;
      }
    }
  }
  return highest;
}

export function calculateKillScore(
  archetype: 'assault' | 'heavy' | 'sniper',
  headshot: boolean,
  difficulty: DifficultyId,
): number {
  const base = archetype === 'heavy' ? 180 : archetype === 'sniper' ? 150 : 100;
  const headBonus = headshot ? 50 : 0;
  const mult = difficulty === 'hardcore' ? 1.5 : difficulty === 'veteran' ? 1.2 : 1.0;
  return Math.round((base + headBonus) * mult);
}

export function checkTdmOutcome(
  allyScore: number,
  enemyScore: number,
  scoreLimit = TDM_SCORE_LIMIT,
): 'continue' | 'victory' | 'defeat' {
  if (allyScore >= scoreLimit) return 'victory';
  if (enemyScore >= scoreLimit) return 'defeat';
  return 'continue';
}

export function calculateAccuracy(shotsHit: number, shotsFired: number): number {
  if (shotsFired <= 0) return 0;
  return Math.min(100, Math.round((shotsHit / shotsFired) * 100));
}

export function calculateHeadshotRate(headshots: number, kills: number): number {
  if (kills <= 0) return 0;
  return Math.min(100, Math.round((headshots / kills) * 100));
}

export function createDefaultDuelProfile(): DuelProfile {
  return {
    elo: DUEL_START_ELO,
    wins: 0,
    losses: 0,
    streak: 0,
    bestElo: DUEL_START_ELO,
  };
}

export function computeEloUpdate(
  playerElo: number,
  opponentElo: number,
  won: boolean,
  kFactor = 32,
): { nextElo: number; delta: number } {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actual = won ? 1 : 0;
  let rawDelta = Math.round(kFactor * (actual - expected));
  if (won && rawDelta < 1) rawDelta = 1;
  if (!won && rawDelta > -1) rawDelta = -1;
  const nextElo = Math.max(100, playerElo + rawDelta);
  return {
    nextElo,
    delta: nextElo - playerElo,
  };
}

export function getEloRank(elo: number): { label: string; colorClass: string } {
  if (elo >= 1750) return { label: 'Легенда', colorClass: 'text-rose-400' };
  if (elo >= 1500) return { label: 'Элита', colorClass: 'text-purple-400' };
  if (elo >= 1300) return { label: 'Мастер', colorClass: 'text-amber-400' };
  if (elo >= 1100) return { label: 'Ветеран', colorClass: 'text-emerald-400' };
  if (elo >= 900) return { label: 'Боец', colorClass: 'text-sky-400' };
  return { label: 'Новичок', colorClass: 'text-stone-300' };
}

const DUEL_BOT_NAMES = ['Атлас', 'Вектор', 'Беркут', 'Гром', 'Фантом', 'Кобальт'];
const DUEL_ELO_OFFSETS = [-20, 15, 35, -10, 25, 45];

export function getDuelDifficultyForElo(oppElo: number): DifficultyConfig {
  const safeElo = Math.max(400, Math.round(oppElo));
  const t = Math.max(0, Math.min(1, (safeElo - 750) / 1000));
  return {
    id: 'veteran',
    label: `Эло ${safeElo}`,
    enemyHpMult: 0.85 + t * 0.45,
    enemyDamageMult: 0.72 + t * 0.68,
    enemySpeedMult: 0.92 + t * 0.36,
    enemyFireRateMult: 0.85 + t * 0.55,
  };
}

export function getDuelOpponentConfig(
  playerElo: number,
  matchIndex = 0,
): { name: string; elo: number; archetype: EnemyArchetype; diff: DifficultyConfig } {
  const safeIdx = Math.abs(matchIndex);
  const name = `Бот «${DUEL_BOT_NAMES[safeIdx % DUEL_BOT_NAMES.length]}»`;
  const offset = DUEL_ELO_OFFSETS[safeIdx % DUEL_ELO_OFFSETS.length];
  const oppElo = Math.max(400, playerElo + offset);
  return {
    name,
    elo: oppElo,
    archetype: 'assault',
    diff: getDuelDifficultyForElo(oppElo),
  };
}

export function checkDuelRoundOutcome(
  playerRounds: number,
  enemyRounds: number,
  roundsToWin = DUEL_ROUNDS_TO_WIN,
): 'continue' | 'victory' | 'defeat' {
  if (playerRounds >= roundsToWin) return 'victory';
  if (enemyRounds >= roundsToWin) return 'defeat';
  return 'continue';
}

export function applyDuelMatchToProfile(
  profile: DuelProfile,
  opponentElo: number,
  won: boolean,
): { profile: DuelProfile; delta: number } {
  const { nextElo, delta } = computeEloUpdate(profile.elo, opponentElo, won);
  const nextStreak = won ? (profile.streak > 0 ? profile.streak + 1 : 1) : profile.streak < 0 ? profile.streak - 1 : -1;
  return {
    profile: {
      elo: nextElo,
      wins: profile.wins + (won ? 1 : 0),
      losses: profile.losses + (won ? 0 : 1),
      streak: nextStreak,
      bestElo: Math.max(profile.bestElo, nextElo),
    },
    delta,
  };
}

export function loadDuelProfile(): DuelProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultDuelProfile();
    }
    const raw = window.localStorage.getItem(DUEL_PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultDuelProfile();
    const parsed = JSON.parse(raw) as Partial<DuelProfile>;
    if (typeof parsed.elo !== 'number' || !Number.isFinite(parsed.elo)) {
      return createDefaultDuelProfile();
    }
    const elo = Math.max(100, Math.round(parsed.elo));
    return {
      elo,
      wins: typeof parsed.wins === 'number' ? Math.max(0, parsed.wins) : 0,
      losses: typeof parsed.losses === 'number' ? Math.max(0, parsed.losses) : 0,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      bestElo: typeof parsed.bestElo === 'number' ? Math.max(elo, parsed.bestElo) : elo,
    };
  } catch {
    return createDefaultDuelProfile();
  }
}

export function saveDuelProfile(profile: DuelProfile): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DUEL_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function getPlayerLevel(elo: number, wins: number): number {
  const eloBonus = Math.max(0, Math.floor((elo - DUEL_START_ELO) / 75));
  const winBonus = Math.floor(Math.max(0, wins) / 2);
  return Math.max(1, 1 + eloBonus + winBonus);
}

export function loadPlayerCallsign(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'DARKZONE БОЕЦ';
    const raw = window.localStorage.getItem(PLAYER_CALLSIGN_STORAGE_KEY)?.trim();
    return raw && raw.length > 0 ? raw.slice(0, 18) : 'DARKZONE БОЕЦ';
  } catch {
    return 'DARKZONE БОЕЦ';
  }
}

export function savePlayerCallsign(name: string): string {
  const clean = name.trim().slice(0, 18) || 'DARKZONE БОЕЦ';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PLAYER_CALLSIGN_STORAGE_KEY, clean);
    }
  } catch {
    // Ignore
  }
  return clean;
}

export function loadKnifeLoadout(): { model: ShowcaseKnifeModel; skin: KnifeSkinId } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { model: 'butterfly', skin: 'galaxy' };
    }
    const raw = window.localStorage.getItem(KNIFE_LOADOUT_STORAGE_KEY);
    if (!raw) return { model: 'butterfly', skin: 'galaxy' };
    const parsed = JSON.parse(raw) as { model?: string; skin?: string };
    const model: ShowcaseKnifeModel = parsed.model === 'karambit' ? 'karambit' : 'butterfly';
    const skin: KnifeSkinId =
      parsed.skin === 'fade' ||
      parsed.skin === 'gold' ||
      parsed.skin === 'crimson' ||
      parsed.skin === 'gamma_doppler'
        ? parsed.skin
        : 'galaxy';
    return { model, skin };
  } catch {
    return { model: 'butterfly', skin: 'galaxy' };
  }
}

export function saveKnifeLoadout(model: ShowcaseKnifeModel, skin: KnifeSkinId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(KNIFE_LOADOUT_STORAGE_KEY, JSON.stringify({ model, skin }));
  } catch {
    // Ignore
  }
}

export function sanitizeGloveSkin(raw: unknown): GloveSkinId {
  if (
    raw === 'crimson_weave' ||
    raw === 'cobalt_skulls' ||
    raw === 'omega_gold' ||
    raw === 'hedge_maze' ||
    raw === 'vice' ||
    raw === 'stealth'
  ) {
    return raw;
  }
  return 'stealth';
}

export function loadGloveSkin(): GloveSkinId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'stealth';
    }
    const raw = window.localStorage.getItem(GLOVE_LOADOUT_STORAGE_KEY);
    if (!raw) return 'stealth';
    return sanitizeGloveSkin(JSON.parse(raw));
  } catch {
    return 'stealth';
  }
}

export function saveGloveSkin(skin: GloveSkinId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(GLOVE_LOADOUT_STORAGE_KEY, JSON.stringify(sanitizeGloveSkin(skin)));
  } catch {
    // Ignore
  }
}

export function sanitizeWeaponSkins(raw: unknown): WeaponSkinLoadout {
  if (!raw || typeof raw !== 'object') {
    return { ak47: 'default', sniper: 'default' };
  }
  const p = raw as Partial<WeaponSkinLoadout>;
  const ak47: AkSkinId = p.ak47 === 'wild_lotus' ? 'wild_lotus' : 'default';
  const sniper: AwpSkinId =
    p.sniper === 'dragon_lore' || p.sniper === 'asiimov' ? p.sniper : 'default';
  return { ak47, sniper };
}

export function loadWeaponSkins(): WeaponSkinLoadout {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizeWeaponSkins(null);
    }
    const raw = window.localStorage.getItem(WEAPON_SKIN_LOADOUT_STORAGE_KEY);
    if (!raw) return sanitizeWeaponSkins(null);
    return sanitizeWeaponSkins(JSON.parse(raw));
  } catch {
    return sanitizeWeaponSkins(null);
  }
}

export function saveWeaponSkins(skins: WeaponSkinLoadout): WeaponSkinLoadout {
  const clean = sanitizeWeaponSkins(skins);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        WEAPON_SKIN_LOADOUT_STORAGE_KEY,
        JSON.stringify(clean),
      );
    }
  } catch {
    // Ignore
  }
  return clean;
}

export function sanitizeCrosshairSettings(raw: unknown): CrosshairSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CROSSHAIR };
  const p = raw as Partial<CrosshairSettings>;
  const clampNum = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
  const style: CrosshairStyle =
    p.style === 'cross' || p.style === 'cross_dot' || p.style === 'dot' || p.style === 't_shape'
      ? p.style
      : DEFAULT_CROSSHAIR.style;
  const color =
    typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color)
      ? p.color.toLowerCase()
      : DEFAULT_CROSSHAIR.color;
  return {
    style,
    color,
    size: Math.round(clampNum(p.size, 4, 20, DEFAULT_CROSSHAIR.size)),
    thickness: Math.round(clampNum(p.thickness, 1, 5, DEFAULT_CROSSHAIR.thickness)),
    gap: Math.round(clampNum(p.gap, 0, 16, DEFAULT_CROSSHAIR.gap)),
    outline: typeof p.outline === 'boolean' ? p.outline : DEFAULT_CROSSHAIR.outline,
    dynamic: typeof p.dynamic === 'boolean' ? p.dynamic : DEFAULT_CROSSHAIR.dynamic,
  };
}

export function sanitizeGameSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS, crosshair: { ...DEFAULT_CROSSHAIR } };
  }
  const p = raw as Partial<GameSettings>;
  const clampNum = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
  const controlMode: ControlMode =
    p.controlMode === 'pc' || p.controlMode === 'touch' ? p.controlMode : 'auto';
  return {
    fov: Math.round(clampNum(p.fov, 65, 105, DEFAULT_SETTINGS.fov)),
    sensitivity: Math.round(clampNum(p.sensitivity, 0.3, 2.5, DEFAULT_SETTINGS.sensitivity) * 10) / 10,
    invertY: typeof p.invertY === 'boolean' ? p.invertY : DEFAULT_SETTINGS.invertY,
    showFps: typeof p.showFps === 'boolean' ? p.showFps : DEFAULT_SETTINGS.showFps,
    volume: Math.round(clampNum(p.volume, 0, 1, DEFAULT_SETTINGS.volume) * 100) / 100,
    muted: typeof p.muted === 'boolean' ? p.muted : DEFAULT_SETTINGS.muted,
    shadows: typeof p.shadows === 'boolean' ? p.shadows : DEFAULT_SETTINGS.shadows,
    graphicsQuality: p.graphicsQuality === 'medium' ? 'medium' : 'high',
    controlMode,
    landscapeLock:
      typeof p.landscapeLock === 'boolean' ? p.landscapeLock : DEFAULT_SETTINGS.landscapeLock,
    language: p.language === 'en' ? 'en' : 'ru',
    newYearSeason:
      typeof p.newYearSeason === 'boolean' ? p.newYearSeason : DEFAULT_SETTINGS.newYearSeason,
    crosshair: sanitizeCrosshairSettings(p.crosshair),
  };
}

export function loadGameSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_SETTINGS };
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? sanitizeGameSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeGameSettings(settings)));
  } catch {
    // Ignore
  }
}

const VALID_WEAPONS = new Set<WeaponId>(WEAPON_ORDER);

function isValidWeaponId(w: unknown): w is WeaponId {
  return typeof w === 'string' && VALID_WEAPONS.has(w as WeaponId);
}

export function sanitizePlayerPrefs(raw: unknown): SavedPlayerPrefs {
  const defaults: SavedPlayerPrefs = {
    mode: 'duel',
    selectedWeapon: 'ak47',
    difficulty: 'veteran',
  };
  if (!raw || typeof raw !== 'object') return defaults;
  const p = raw as Partial<SavedPlayerPrefs>;
  const mode: GameMode =
    p.mode === 'training' ? 'training' : p.mode === 'bomb' ? 'bomb' : 'duel';
  const selectedWeapon: WeaponId = isValidWeaponId(p.selectedWeapon) ? p.selectedWeapon : 'ak47';
  const difficulty: DifficultyId =
    p.difficulty === 'recruit' || p.difficulty === 'hardcore' ? p.difficulty : 'veteran';
  return { mode, selectedWeapon, difficulty };
}

export function loadPlayerPrefs(): SavedPlayerPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizePlayerPrefs(null);
    }
    const raw = window.localStorage.getItem(PLAYER_PREFS_STORAGE_KEY);
    if (!raw) return sanitizePlayerPrefs(null);
    return sanitizePlayerPrefs(JSON.parse(raw));
  } catch {
    return sanitizePlayerPrefs(null);
  }
}

export function savePlayerPrefs(prefs: SavedPlayerPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PLAYER_PREFS_STORAGE_KEY, JSON.stringify(sanitizePlayerPrefs(prefs)));
  } catch {
    // Ignore
  }
}

export function createDefaultCareerStats(): CareerStats {
  return {
    totalKills: 0,
    totalHeadshots: 0,
    totalShotsFired: 0,
    totalShotsHit: 0,
    totalMatches: 0,
  };
}

export function sanitizeCareerStats(raw: unknown): CareerStats {
  const defaults = createDefaultCareerStats();
  if (!raw || typeof raw !== 'object') return defaults;
  const p = raw as Partial<CareerStats>;
  const nonNegInt = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  const totalKills = nonNegInt(p.totalKills);
  const totalHeadshots = Math.min(totalKills, nonNegInt(p.totalHeadshots));
  const totalShotsFired = nonNegInt(p.totalShotsFired);
  const totalShotsHit = Math.min(totalShotsFired, nonNegInt(p.totalShotsHit));
  const totalMatches = nonNegInt(p.totalMatches);
  return {
    totalKills,
    totalHeadshots,
    totalShotsFired,
    totalShotsHit,
    totalMatches,
  };
}

export function loadCareerStats(): CareerStats {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultCareerStats();
    const raw = window.localStorage.getItem(CAREER_STATS_STORAGE_KEY);
    if (!raw) return createDefaultCareerStats();
    return sanitizeCareerStats(JSON.parse(raw));
  } catch {
    return createDefaultCareerStats();
  }
}

export function saveCareerStats(stats: CareerStats): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CAREER_STATS_STORAGE_KEY, JSON.stringify(sanitizeCareerStats(stats)));
  } catch {
    // Ignore
  }
}

export function sanitizeActiveMatch(raw: unknown): SavedActiveMatch | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<SavedActiveMatch>;
  if (p.version !== 1) return null;

  const mode: GameMode = p.mode === 'training' ? 'training' : 'duel';
  const difficulty: DifficultyId =
    p.difficulty === 'recruit' || p.difficulty === 'hardcore' ? p.difficulty : 'veteran';
  const activeWeapon: WeaponId = isValidWeaponId(p.activeWeapon) ? p.activeWeapon : 'ak47';

  const baseAmmo = createInitialAmmo();
  if (p.ammo && typeof p.ammo === 'object') {
    for (const wid of WEAPON_ORDER) {
      const slot = (p.ammo as Record<string, Partial<WeaponAmmoState>>)[wid];
      if (slot && typeof slot === 'object') {
        const mag =
          typeof slot.mag === 'number' && Number.isFinite(slot.mag)
            ? Math.max(0, Math.min(WEAPONS[wid].magSize, Math.round(slot.mag)))
            : baseAmmo[wid].mag;
        const reserve =
          typeof slot.reserve === 'number' && Number.isFinite(slot.reserve)
            ? Math.max(0, Math.round(slot.reserve))
            : baseAmmo[wid].reserve;
        baseAmmo[wid] = { mag, reserve };
      }
    }
  }

  const num = (v: unknown, min: number, max: number, fallback: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  const int = (v: unknown, min: number, max: number, fallback: number): number =>
    Math.round(num(v, min, max, fallback));

  const posRaw = p.playerPos && typeof p.playerPos === 'object' ? p.playerPos : { x: 0, y: 0, z: 18 };
  const playerPos = {
    x: num(posRaw.x, -80, 80, 0),
    y: num(posRaw.y, 0, 20, 0),
    z: num(posRaw.z, -80, 80, 18),
  };

  const enemies: SavedEnemySnapshot[] = [];
  if (Array.isArray(p.enemies)) {
    for (const e of p.enemies.slice(0, 16)) {
      if (!e || typeof e !== 'object') continue;
      const arch: EnemyArchetype =
        e.archetype === 'heavy' || e.archetype === 'sniper' ? e.archetype : 'assault';
      const hp = int(e.hp, 1, 500, 100);
      enemies.push({
        archetype: arch,
        x: num(e.x, -80, 80, 0),
        y: num(e.y, 0, 20, 0),
        z: num(e.z, -80, 80, 0),
        hp,
        passive: Boolean(e.passive),
        slotIndex: typeof e.slotIndex === 'number' && Number.isFinite(e.slotIndex) ? int(e.slotIndex, 0, 32, 0) : undefined,
      });
    }
  }

  return {
    version: 1,
    resumeOnLoad: Boolean(p.resumeOnLoad),
    mode,
    difficulty,
    activeWeapon,
    ammo: baseAmmo,
    hp: int(p.hp, 1, PLAYER_MAX_HP, PLAYER_MAX_HP),
    armor: int(p.armor, 0, PLAYER_MAX_ARMOR, PLAYER_MAX_ARMOR),
    playerPos,
    yaw: num(p.yaw, -100, 100, 0),
    pitch: num(p.pitch, -1.42, 1.42, 0),
    kills: int(p.kills, 0, 99999, 0),
    headshots: int(p.headshots, 0, 99999, 0),
    score: int(p.score, 0, 9999999, 0),
    shotsFired: int(p.shotsFired, 0, 999999, 0),
    shotsHit: int(p.shotsHit, 0, 999999, 0),
    elapsedSeconds: num(p.elapsedSeconds, 0, 86400, 0),
    duelPlayerRounds: int(p.duelPlayerRounds, 0, DUEL_ROUNDS_TO_WIN - 1, 0),
    duelEnemyRounds: int(p.duelEnemyRounds, 0, DUEL_ROUNDS_TO_WIN - 1, 0),
    duelCurrentRound: int(p.duelCurrentRound, 1, DUEL_ROUNDS_TO_WIN * 2, 1),
    duelEloBefore: int(p.duelEloBefore, 100, 10000, DUEL_START_ELO),
    duelOpponentName:
      typeof p.duelOpponentName === 'string' && p.duelOpponentName.trim().length > 0
        ? p.duelOpponentName.trim().slice(0, 40)
        : 'Бот «Атлас»',
    duelOpponentElo: int(p.duelOpponentElo, 400, 10000, DUEL_START_ELO),
    enemies,
    savedAt: typeof p.savedAt === 'number' && Number.isFinite(p.savedAt) ? p.savedAt : Date.now(),
  };
}

export function loadActiveMatch(): SavedActiveMatch | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ACTIVE_MATCH_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeActiveMatch(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveActiveMatch(match: SavedActiveMatch): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ACTIVE_MATCH_STORAGE_KEY, JSON.stringify(match));
  } catch {
    // Ignore
  }
}

export function clearActiveMatch(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function hasMeaningfulMatchProgress(
  match: Pick<
    SavedActiveMatch,
    'duelPlayerRounds' | 'duelEnemyRounds' | 'kills' | 'shotsFired' | 'elapsedSeconds'
  >,
): boolean {
  return (
    match.duelPlayerRounds > 0 ||
    match.duelEnemyRounds > 0 ||
    match.kills > 0 ||
    match.shotsFired > 0 ||
    match.elapsedSeconds >= 1
  );
}

export const TOUCH_CONTROL_ORDER: TouchControlId[] = [
  'joystick',
  'fire',
  'ads',
  'jump',
  'crouch',
  'reload',
  'inspect',
  'weaponBar',
  'utility',
];

export const TOUCH_CONTROL_META: Record<
  TouchControlId,
  { label: string; shortLabel: string }
> = {
  joystick: { label: 'Джойстик движения', shortLabel: 'Джойстик' },
  fire: { label: 'Кнопка огня', shortLabel: 'Огонь' },
  ads: { label: 'Прицел / Сильный удар', shortLabel: 'Прицел' },
  jump: { label: 'Прыжок', shortLabel: 'Прыжок' },
  crouch: { label: 'Присед', shortLabel: 'Присед' },
  reload: { label: 'Перезарядка', shortLabel: 'Перезар.' },
  inspect: { label: 'Осмотр ножа/оружия', shortLabel: 'Осмотр' },
  weaponBar: { label: 'Выбор оружия (1–6)', shortLabel: 'Оружие' },
  utility: { label: 'Пауза / Звук / Заново', shortLabel: 'Меню' },
};

export function createDefaultTouchLayout(): TouchLayoutConfig {
  return {
    globalScale: 1.0,
    opacity: 0.88,
    buttons: {
      joystick: { scale: 1.0, xPct: 14, yPct: 56 },
      fire: { scale: 1.15, xPct: 85, yPct: 64 },
      ads: { scale: 1.0, xPct: 71, yPct: 54 },
      jump: { scale: 1.0, xPct: 90, yPct: 40 },
      crouch: { scale: 0.95, xPct: 59, yPct: 58 },
      reload: { scale: 0.95, xPct: 73, yPct: 76 },
      inspect: { scale: 0.9, xPct: 59, yPct: 76 },
      weaponBar: { scale: 0.95, xPct: 50, yPct: 90 },
      utility: { scale: 1.0, xPct: 84, yPct: 9 },
    },
  };
}

export function sanitizeTouchLayout(raw: unknown): TouchLayoutConfig {
  const defaults = createDefaultTouchLayout();
  if (!raw || typeof raw !== 'object') return defaults;
  const p = raw as Partial<TouchLayoutConfig>;
  const clamp = (v: unknown, min: number, max: number, fallback: number, step = 100): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.round(Math.max(min, Math.min(max, v)) * step) / step;
  };

  const buttons = { ...defaults.buttons };
  if (p.buttons && typeof p.buttons === 'object') {
    for (const id of TOUCH_CONTROL_ORDER) {
      const b = (p.buttons as Record<string, Partial<TouchButtonLayout>>)[id];
      if (b && typeof b === 'object') {
        buttons[id] = {
          scale: clamp(b.scale, 0.55, 2.0, defaults.buttons[id].scale, 100),
          xPct: clamp(b.xPct, 4, 96, defaults.buttons[id].xPct, 10),
          yPct: clamp(b.yPct, 6, 94, defaults.buttons[id].yPct, 10),
        };
      }
    }
  }

  return {
    globalScale: clamp(p.globalScale, 0.6, 1.8, defaults.globalScale, 100),
    opacity: clamp(p.opacity, 0.35, 1.0, defaults.opacity, 100),
    buttons,
  };
}

export function loadTouchLayout(): TouchLayoutConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultTouchLayout();
    }
    const raw = window.localStorage.getItem(TOUCH_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultTouchLayout();
    return sanitizeTouchLayout(JSON.parse(raw));
  } catch {
    return createDefaultTouchLayout();
  }
}

export function saveTouchLayout(layout: TouchLayoutConfig): TouchLayoutConfig {
  const clean = sanitizeTouchLayout(layout);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore
  }
  return clean;
}

export const PC_DEFAULT_MIGRATION_KEY = 'darkzone_pc_default_v1';

export interface PointerCapabilityHints {
  coarsePointer: boolean;
  finePointer: boolean;
  anyFinePointer: boolean;
  noHover: boolean;
  anyHover: boolean;
  maxTouchPoints: number;
}

export function isTouchCapableEnvironment(hints: PointerCapabilityHints): boolean {
  if ((hints.finePointer || hints.anyFinePointer) && hints.anyHover) {
    return false;
  }
  if (hints.coarsePointer && hints.noHover) {
    return true;
  }
  return hints.noHover && hints.maxTouchPoints > 0;
}

export function migrateSettingsForPlatform(
  settings: GameSettings,
  isTouchDevice: boolean,
  alreadyMigrated: boolean,
): { settings: GameSettings; didMigrate: boolean } {
  if (!alreadyMigrated && !isTouchDevice && settings.controlMode === 'touch') {
    return {
      settings: { ...settings, controlMode: 'auto' },
      didMigrate: true,
    };
  }
  return { settings, didMigrate: false };
}

export function resolveTouchActive(
  controlMode: ControlMode,
  isTouchDevice: boolean,
  search = '',
): boolean {
  if (controlMode === 'touch') return true;
  if (controlMode === 'pc') return false;
  if (search) {
    const params = new URLSearchParams(search);
    const pcParam = params.get('pc') ?? params.get('desktop');
    if (pcParam === '1' || pcParam === 'true') return false;
    const mobileParam = params.get('mobile') ?? params.get('touch');
    if (mobileParam === '1' || mobileParam === 'true') return true;
    if (mobileParam === '0' || mobileParam === 'false') return false;
  }
  return isTouchDevice;
}

export function isPortraitViewport(width: number, height: number): boolean {
  return width > 0 && height > width;
}

export function mapRotatedPointerDelta(
  dx: number,
  dy: number,
  rotatedLandscape: boolean,
): { dx: number; dy: number } {
  if (!rotatedLandscape) {
    return { dx, dy };
  }
  // Container is rotated +90deg clockwise (translate(100vw, 0) rotate(90deg))
  // Screen +Y maps to local +X, and screen -X maps to local +Y
  return { dx: dy, dy: -dx };
}

export function getBombPlantSite(
  x: number,
  z: number,
  sites: readonly BombSiteDef[],
): BombSiteId | null {
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz <= s.radius * s.radius) {
      return s.id;
    }
  }
  return null;
}

export function isNearPlantedBomb(
  x: number,
  z: number,
  bombX: number,
  bombZ: number,
  maxRadius = BOMB_DEFUSE_RADIUS,
): boolean {
  const dx = x - bombX;
  const dz = z - bombZ;
  return dx * dx + dz * dz <= maxRadius * maxRadius;
}

export function checkBombRoundWinner(params: {
  bombPlanted: boolean;
  bombDefused: boolean;
  bombFuseLeft: number;
  roundTimeLeft: number;
  tAlive: number;
  ctAlive: number;
}): BombSide | null {
  if (params.bombDefused) return 'ct';
  if (params.bombPlanted) {
    if (params.bombFuseLeft <= 0) return 't';
    if (params.ctAlive <= 0) return 't';
    // When bomb is planted, eliminating all Ts does NOT end the round — CTs must still defuse!
    return null;
  }
  if (params.tAlive <= 0) return 'ct';
  if (params.ctAlive <= 0) return 't';
  if (params.roundTimeLeft <= 0) return 'ct';
  return null;
}

export function checkBombMatchOutcome(
  tRounds: number,
  ctRounds: number,
  roundsToWin = BOMB_ROUNDS_TO_WIN,
): 'continue' | BombSide {
  if (tRounds >= roundsToWin) return 't';
  if (ctRounds >= roundsToWin) return 'ct';
  return 'continue';
}

export const KILLFEED_MAX_ITEMS = 5;
export const KILLFEED_TTL_SECONDS = 5.0;

const T_BOT_CALLSIGNS = ['Phoenix', 'Viper', 'Kobra', 'Bizon', 'Scorpion'];
const CT_BOT_CALLSIGNS = ['SAS-1', 'GIGN-2', 'Seal-3', 'GSG-4', 'SWAT-5'];

export function getBotCallsign(
  visualTeam: 'default' | 't' | 'ct',
  slotIndex: number | undefined,
  fallbackId: number,
): string {
  const idx = Math.abs(slotIndex ?? fallbackId);
  if (visualTeam === 't') {
    return T_BOT_CALLSIGNS[idx % T_BOT_CALLSIGNS.length];
  }
  if (visualTeam === 'ct') {
    return CT_BOT_CALLSIGNS[idx % CT_BOT_CALLSIGNS.length];
  }
  return `Bot #${idx + 1}`;
}

export function pushKillFeedEntry(
  feed: readonly KillFeedEntry[],
  entry: Omit<KillFeedEntry, 'ttl'>,
  maxItems = KILLFEED_MAX_ITEMS,
  ttlSeconds = KILLFEED_TTL_SECONDS,
): KillFeedEntry[] {
  const next: KillFeedEntry = {
    ...entry,
    ttl: ttlSeconds,
  };
  return [next, ...feed].slice(0, Math.max(1, maxItems));
}

export function tickKillFeed(
  feed: readonly KillFeedEntry[],
  dt: number,
): KillFeedEntry[] {
  if (feed.length === 0 || dt <= 0) return feed as KillFeedEntry[];
  let changed = false;
  const out: KillFeedEntry[] = [];
  for (let i = 0; i < feed.length; i++) {
    const nextTtl = feed[i].ttl - dt;
    if (nextTtl > 0) {
      out.push({ ...feed[i], ttl: nextTtl });
    }
    changed = true;
  }
  return changed ? out : (feed as KillFeedEntry[]);
}

export function getPlayerCombatTargetY(feetY: number, isCrouching: boolean, head = false): number {
  if (head) {
    return feetY + (isCrouching ? 1.06 : 1.58);
  }
  return feetY + (isCrouching ? 0.84 : 1.32);
}

function isCircleBlockedByColliders(
  px: number,
  pz: number,
  feetY: number,
  height: number,
  radius: number,
  colliders: readonly AABBCollider[],
): boolean {
  const topY = feetY + height;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (topY <= c.minY + 0.05 || feetY >= c.maxY - 0.35) continue;
    const closestX = Math.max(c.minX, Math.min(px, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(pz, c.maxZ));
    const dx = px - closestX;
    const dz = pz - closestZ;
    if (dx * dx + dz * dz < radius * radius) {
      return true;
    }
  }
  return false;
}

const STEER_ANGLE_MAGS = [0, 0.55, 1.05, 1.55, 2.15];

export function computeBotSteerDirection(
  x: number,
  z: number,
  feetY: number,
  goalX: number,
  goalZ: number,
  radius: number,
  colliders: readonly AABBCollider[],
  preferredSign: number,
  forceDetour = false,
): { dirX: number; dirZ: number; blockedDirect: boolean } {
  const rawDx = goalX - x;
  const rawDz = goalZ - z;
  const dist = Math.hypot(rawDx, rawDz);
  if (dist < 0.001) {
    return { dirX: 0, dirZ: 0, blockedDirect: false };
  }
  const baseDx = rawDx / dist;
  const baseDz = rawDz / dist;
  const sign = preferredSign >= 0 ? 1 : -1;

  const isAngleClear = (angle: number): boolean => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = baseDx * cos - baseDz * sin;
    const dz = baseDx * sin + baseDz * cos;
    const probe1 = Math.min(0.95, dist);
    if (isCircleBlockedByColliders(x + dx * probe1, z + dz * probe1, feetY, 1.8, radius, colliders)) {
      return false;
    }
    if (dist > 1.35) {
      const probe2 = Math.min(1.85, dist);
      if (isCircleBlockedByColliders(x + dx * probe2, z + dz * probe2, feetY, 1.8, radius, colliders)) {
        return false;
      }
    }
    return true;
  };

  const directClear = isAngleClear(0);
  if (directClear && !forceDetour) {
    return { dirX: baseDx, dirZ: baseDz, blockedDirect: false };
  }

  for (let i = 1; i < STEER_ANGLE_MAGS.length; i++) {
    const mag = STEER_ANGLE_MAGS[i];
    for (const s of [sign, -sign]) {
      const ang = mag * s;
      if (isAngleClear(ang)) {
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        return {
          dirX: baseDx * cos - baseDz * sin,
          dirZ: baseDx * sin + baseDz * cos,
          blockedDirect: !directClear,
        };
      }
    }
  }

  if (directClear) {
    return { dirX: baseDx, dirZ: baseDz, blockedDirect: false };
  }
  // Last resort: slide perpendicular along preferredSign
  return {
    dirX: -baseDz * sign,
    dirZ: baseDx * sign,
    blockedDirect: true,
  };
}

export function cycleWeaponSlot(current: WeaponId, delta: 1 | -1): WeaponId {
  const idx = WEAPON_ORDER.indexOf(current);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextIdx = (safeIdx + delta + WEAPON_ORDER.length) % WEAPON_ORDER.length;
  return WEAPON_ORDER[nextIdx];
}

export function resolvePcQuickSwitch(
  current: WeaponId,
  previous: WeaponId,
): { next: WeaponId; previous: WeaponId } {
  const safePrev = WEAPON_ORDER.includes(previous) ? previous : 'karambit';
  if (safePrev === current) {
    const fallback: WeaponId = current === 'karambit' ? 'ak47' : 'karambit';
    return { next: fallback, previous: current };
  }
  return { next: safePrev, previous: current };
}

export function buildPcLauncherScripts(rawOrigin: string): {
  targetUrl: string;
  windowsBat: string;
  unixCommand: string;
} {
  let origin = 'http://localhost:3000';
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      origin = parsed.origin;
    }
  } catch {
    origin = 'http://localhost:3000';
  }
  const targetUrl = `${origin}/?pc=1`;
  const windowsBat = [
    '@echo off',
    'title DARKZONE PC Edition',
    `set "URL=${targetUrl}"`,
    'for %%B in (',
    '  "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    '  "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    '  "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
    '  "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    '  "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    ') do (',
    '  if exist %%~B (',
    '    start "" %%~B --app="%URL%" --start-fullscreen',
    '    exit /b 0',
    '  )',
    ')',
    'start "" "%URL%"',
    '',
  ].join('\r\n');

  const unixCommand = [
    '#!/usr/bin/env bash',
    `URL="${targetUrl}"`,
    'if command -v google-chrome >/dev/null 2>&1; then',
    '  exec google-chrome --app="$URL" --start-fullscreen >/dev/null 2>&1 &',
    'elif command -v chromium >/dev/null 2>&1; then',
    '  exec chromium --app="$URL" --start-fullscreen >/dev/null 2>&1 &',
    'elif [ -d "/Applications/Google Chrome.app" ]; then',
    '  exec open -a "Google Chrome" --args --app="$URL" --start-fullscreen',
    'elif [ -d "/Applications/Microsoft Edge.app" ]; then',
    '  exec open -a "Microsoft Edge" --args --app="$URL" --start-fullscreen',
    'elif command -v open >/dev/null 2>&1; then',
    '  exec open "$URL"',
    'else',
    '  exec xdg-open "$URL"',
    'fi',
    '',
  ].join('\n');

  return { targetUrl, windowsBat, unixCommand };
}








