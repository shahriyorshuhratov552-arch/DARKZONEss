import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AK_SKIN_ORDER,
  AK_SKINS,
  applyDuelMatchToProfile,
  applyPlayerDamage,
  AWP_SKIN_ORDER,
  AWP_SKINS,
  BOMB_DEFUSE_RADIUS,
  BOMB_FUSE_SECONDS,
  BOMB_ROUNDS_TO_WIN,
  buildPcLauncherScripts,
  calculateAccuracy,
  calculateHeadshotRate,
  calculateKillScore,
  checkBombMatchOutcome,
  checkBombRoundWinner,
  checkDuelRoundOutcome,
  checkTdmOutcome,
  completeReload,
  computeBotSteerDirection,
  computeEloUpdate,
  computeSupportingFloorY,
  computeWeaponSpread,
  createDefaultDuelProfile,
  createInitialAmmo,
  cycleWeaponSlot,
  DEFAULT_CROSSHAIR,
  DUEL_ROUNDS_TO_WIN,
  DUEL_START_ELO,
  getBombPlantSite,
  getBotCallsign,
  getDuelOpponentConfig,
  getEloRank,
  getPlayerCombatTargetY,
  getPlayerLevel,
  GLOVE_SKIN_ORDER,
  GLOVE_SKINS,
  hasMeaningfulMatchProgress,
  isNearPlantedBomb,
  isPortraitViewport,
  isTouchCapableEnvironment,
  KILLFEED_MAX_ITEMS,
  KILLFEED_TTL_SECONDS,
  KNIFE_SKIN_ORDER,
  KNIFE_SKINS,
  mapRotatedPointerDelta,
  migrateSettingsForPlatform,
  pushKillFeedEntry,
  resolveHorizontalCollision,
  resolvePcQuickSwitch,
  resolveTouchActive,
  sanitizeActiveMatch,
  sanitizeCareerStats,
  sanitizeCrosshairSettings,
  sanitizeGameSettings,
  sanitizeGloveSkin,
  sanitizePlayerPrefs,
  sanitizeTouchLayout,
  sanitizeWeaponSkins,
  TDM_SCORE_LIMIT,
  TOUCH_CONTROL_ORDER,
  tickKillFeed,
  TRAINING_BOT_SLOTS,
  WEAPONS,
} from './rules';
import {
  formatBotName,
  getAkSkinText,
  getAwpSkinText,
  getGloveSkinText,
  getKnifeDisplayName,
  getLocalizedRank,
  getWeaponDisplayName,
  getWeaponRole,
} from './i18n';
import {
  applyLanServerDamage,
  computeLanWeaponDamage,
  getLanSpawnTransform,
  LAN_ROUNDS_TO_WIN,
  LAN_WEAPON_SPECS,
  sanitizeCallsignInput,
  sanitizeRoomCode,
} from './lanProtocol';
import type { AABBCollider, WeaponId } from './types';

test('createInitialAmmo initializes all 6 weapons including Karambit', () => {
  const ammo = createInitialAmmo();
  assert.equal(ammo.ak47.mag, WEAPONS.ak47.magSize);
  assert.equal(ammo.m4a1.mag, WEAPONS.m4a1.magSize);
  assert.equal(ammo.pistol.mag, WEAPONS.pistol.magSize);
  assert.equal(ammo.sniper.mag, WEAPONS.sniper.magSize);
  assert.equal(ammo.shotgun.mag, WEAPONS.shotgun.magSize);
  assert.equal(ammo.karambit.mag, 0);
  assert.equal(WEAPONS.karambit.isMelee, true);
  assert.equal(WEAPONS.karambit.slot, 6);
  assert.deepEqual(completeReload(ammo.karambit, WEAPONS.karambit.magSize, true), { mag: 0, reserve: 0 });
});

test('applyPlayerDamage absorbs 65% via armor before depleting HP', () => {
  const res = applyPlayerDamage(100, 100, 40);
  assert.equal(res.armor, 74);
  assert.equal(res.hp, 86);
  assert.equal(res.defeated, false);

  const lethal = applyPlayerDamage(10, 0, 20);
  assert.equal(lethal.hp, 0);
  assert.equal(lethal.defeated, true);
});

test('completeReload transfers only needed rounds from reserve and supports training infinite reserve', () => {
  const reloaded = completeReload({ mag: 12, reserve: 40 }, 30);
  assert.deepEqual(reloaded, { mag: 30, reserve: 22 });

  const partial = completeReload({ mag: 0, reserve: 4 }, 8);
  assert.deepEqual(partial, { mag: 4, reserve: 0 });

  const trainingReload = completeReload({ mag: 5, reserve: 10 }, 30, true);
  assert.equal(trainingReload.mag, 30);
  assert.ok(trainingReload.reserve >= 150);
});

test('computeWeaponSpread tightens during ADS and widens while airborne', () => {
  const hip = computeWeaponSpread(WEAPONS.ak47, false, 0, true);
  const ads = computeWeaponSpread(WEAPONS.ak47, true, 0, true);
  const jump = computeWeaponSpread(WEAPONS.ak47, false, 5, false);
  assert.ok(ads < hip);
  assert.ok(jump > hip);
});

test('resolveHorizontalCollision pushes player out of solid walls', () => {
  const wall: AABBCollider = {
    id: 'wall1',
    minX: 2,
    maxX: 4,
    minY: 0,
    maxY: 3,
    minZ: -2,
    maxZ: 2,
  };
  const resolved = resolveHorizontalCollision(1.8, 0, 0, 1.85, 0.45, [wall]);
  assert.ok(resolved.x <= 2 - 0.45 + 1e-4);
});

test('computeSupportingFloorY returns top of steppable platform', () => {
  const crate: AABBCollider = {
    id: 'crate',
    minX: -1,
    maxX: 1,
    minY: 0,
    maxY: 1.0,
    minZ: -1,
    maxZ: 1,
  };
  assert.equal(computeSupportingFloorY(0, 0, 0.9, 0.4, [crate]), 1.0);
  assert.equal(computeSupportingFloorY(5, 5, 0.9, 0.4, [crate]), 0);
});

test('checkTdmOutcome resolves continue, team victory, and team defeat cleanly', () => {
  assert.equal(checkTdmOutcome(10, 12), 'continue');
  assert.equal(checkTdmOutcome(TDM_SCORE_LIMIT, 18), 'victory');
  assert.equal(checkTdmOutcome(20, TDM_SCORE_LIMIT), 'defeat');
  assert.ok(calculateKillScore('heavy', true, 'hardcore') > calculateKillScore('assault', false, 'recruit'));
});

test('training bot slots and accuracy helpers stay valid', () => {
  assert.equal(TRAINING_BOT_SLOTS.length, 8);
  assert.ok(TRAINING_BOT_SLOTS.every((s) => s.z < 20));
  assert.equal(calculateAccuracy(0, 0), 0);
  assert.equal(calculateAccuracy(15, 20), 75);
  assert.equal(calculateHeadshotRate(3, 6), 50);
});

test('computeEloUpdate rewards wins, penalizes losses, and scales with upset margin', () => {
  const evenWin = computeEloUpdate(1000, 1000, true);
  assert.equal(evenWin.delta, 16);
  assert.equal(evenWin.nextElo, 1016);

  const upsetWin = computeEloUpdate(1000, 1400, true);
  assert.ok(upsetWin.delta > evenWin.delta);

  const evenLoss = computeEloUpdate(1000, 1000, false);
  assert.equal(evenLoss.delta, -16);
  assert.equal(evenLoss.nextElo, 984);

  const floorClamp = computeEloUpdate(105, 105, false);
  assert.equal(floorClamp.nextElo, 100);
});

test('getEloRank, getDuelOpponentConfig, and duel match outcomes progress cleanly', () => {
  assert.equal(getEloRank(850).label, 'Новичок');
  assert.equal(getEloRank(DUEL_START_ELO).label, 'Боец');
  assert.equal(getEloRank(1550).label, 'Элита');
  assert.equal(getEloRank(1800).label, 'Легенда');

  const lowOpp = getDuelOpponentConfig(800, 0);
  const highOpp = getDuelOpponentConfig(1700, 1);
  assert.ok(highOpp.diff.enemyDamageMult > lowOpp.diff.enemyDamageMult);
  assert.ok(highOpp.diff.enemyFireRateMult > lowOpp.diff.enemyFireRateMult);

  assert.equal(checkDuelRoundOutcome(2, 3), 'continue');
  assert.equal(checkDuelRoundOutcome(DUEL_ROUNDS_TO_WIN, 2), 'victory');
  assert.equal(checkDuelRoundOutcome(1, DUEL_ROUNDS_TO_WIN), 'defeat');

  const profile0 = createDefaultDuelProfile();
  const winRes = applyDuelMatchToProfile(profile0, 1020, true);
  assert.ok(winRes.delta >= 16);
  assert.equal(winRes.profile.wins, 1);
  assert.equal(winRes.profile.streak, 1);
  assert.equal(winRes.profile.bestElo, winRes.profile.elo);

  const lossRes = applyDuelMatchToProfile(winRes.profile, 980, false);
  assert.ok(lossRes.delta < 0);
  assert.equal(lossRes.profile.losses, 1);
  assert.equal(lossRes.profile.streak, -1);
  assert.equal(lossRes.profile.bestElo, winRes.profile.elo);
});

test('getPlayerLevel scales with Elo and wins and KNIFE_SKINS stay complete', () => {
  assert.equal(getPlayerLevel(1000, 0), 1);
  assert.ok(getPlayerLevel(1300, 6) > getPlayerLevel(1000, 0));
  assert.equal(KNIFE_SKIN_ORDER.length, 5);
  assert.ok(KNIFE_SKIN_ORDER.includes('gamma_doppler'));
  for (const id of KNIFE_SKIN_ORDER) {
    assert.ok(KNIFE_SKINS[id].name.length > 0);
  }
});

test('settings, prefs, career stats, and active match snapshots sanitize cleanly for persistence', () => {
  const settings = sanitizeGameSettings({
    fov: 96,
    sensitivity: 1.84,
    volume: 0.45,
    muted: true,
    shadows: false,
    graphicsQuality: 'medium',
    controlMode: 'touch',
    landscapeLock: false,
  });
  assert.deepEqual(settings, {
    fov: 96,
    sensitivity: 1.8,
    invertY: false,
    showFps: true,
    volume: 0.45,
    muted: true,
    shadows: false,
    graphicsQuality: 'medium',
    controlMode: 'touch',
    landscapeLock: false,
    language: 'ru',
    newYearSeason: true,
    crosshair: { ...DEFAULT_CROSSHAIR },
  });
  assert.equal(sanitizeGameSettings({ language: 'en' }).language, 'en');
  assert.equal(sanitizeGameSettings({ language: 'fr' }).language, 'ru');
  assert.equal(sanitizeGameSettings({ controlMode: 'weird' }).controlMode, 'auto');
  assert.equal(sanitizeGameSettings({ controlMode: 'pc' }).controlMode, 'pc');
  assert.equal(sanitizeGameSettings({}).controlMode, 'auto');
  assert.equal(sanitizeGameSettings({}).landscapeLock, true);

  const prefs = sanitizePlayerPrefs({ mode: 'training', selectedWeapon: 'sniper', difficulty: 'hardcore' });
  assert.deepEqual(prefs, { mode: 'training', selectedWeapon: 'sniper', difficulty: 'hardcore' });
  assert.deepEqual(sanitizePlayerPrefs({ selectedWeapon: 'invalid' }).selectedWeapon, 'ak47');

  const career = sanitizeCareerStats({
    totalKills: 10,
    totalHeadshots: 99,
    totalShotsFired: 50,
    totalShotsHit: 80,
    totalMatches: 3,
  });
  assert.deepEqual(career, {
    totalKills: 10,
    totalHeadshots: 10,
    totalShotsFired: 50,
    totalShotsHit: 50,
    totalMatches: 3,
  });

  assert.equal(sanitizeActiveMatch({ version: 99 }), null);
  const restored = sanitizeActiveMatch({
    version: 1,
    resumeOnLoad: true,
    mode: 'duel',
    difficulty: 'veteran',
    activeWeapon: 'm4a1',
    ammo: { m4a1: { mag: 14, reserve: 75 } },
    hp: 68,
    armor: 45,
    playerPos: { x: 2.5, y: 0, z: 12 },
    yaw: 0.4,
    pitch: -0.1,
    kills: 2,
    headshots: 1,
    score: 250,
    shotsFired: 18,
    shotsHit: 7,
    elapsedSeconds: 42.3,
    duelPlayerRounds: 2,
    duelEnemyRounds: 1,
    duelCurrentRound: 4,
    duelEloBefore: 1000,
    duelOpponentName: 'Бот «Вектор»',
    duelOpponentElo: 1015,
    enemies: [{ archetype: 'assault', x: 0, y: 0, z: -12, hp: 55, passive: false }],
    savedAt: 1700000000,
  });
  assert.ok(restored !== null);
  assert.equal(restored.activeWeapon, 'm4a1');
  assert.deepEqual(restored.ammo.m4a1, { mag: 14, reserve: 75 });
  assert.equal(restored.duelPlayerRounds, 2);
  assert.equal(restored.duelEnemyRounds, 1);
  assert.equal(restored.enemies.length, 1);
  assert.equal(restored.enemies[0].hp, 55);
  assert.equal(hasMeaningfulMatchProgress(restored), true);
  assert.equal(
    hasMeaningfulMatchProgress({
      duelPlayerRounds: 0,
      duelEnemyRounds: 0,
      kills: 0,
      shotsFired: 0,
      elapsedSeconds: 0.4,
    }),
    false,
  );
  assert.equal(
    hasMeaningfulMatchProgress({
      duelPlayerRounds: 0,
      duelEnemyRounds: 0,
      kills: 0,
      shotsFired: 1,
      elapsedSeconds: 0.2,
    }),
    true,
  );
});

test('touch layout sanitization clamps scales and coordinates for every Android button', () => {
  const layout = sanitizeTouchLayout({
    globalScale: 4.5,
    opacity: 0.1,
    buttons: {
      fire: { scale: 3.0, xPct: 120, yPct: -10 },
      jump: { scale: 0.2, xPct: 1, yPct: 99 },
    },
  });
  assert.equal(layout.globalScale, 1.8);
  assert.equal(layout.opacity, 0.35);
  assert.equal(layout.buttons.fire.scale, 2.0);
  assert.equal(layout.buttons.fire.xPct, 96);
  assert.equal(layout.buttons.fire.yPct, 6);
  assert.equal(layout.buttons.jump.scale, 0.55);
  assert.equal(layout.buttons.jump.xPct, 4);
  assert.equal(layout.buttons.jump.yPct, 94);
  for (const id of TOUCH_CONTROL_ORDER) {
    assert.ok(layout.buttons[id].scale >= 0.55 && layout.buttons[id].scale <= 2.0);
  }
});

test('resolveTouchActive honors explicit settings and ?mobile query overrides', () => {
  assert.equal(resolveTouchActive('touch', false, ''), true);
  assert.equal(resolveTouchActive('pc', true, '?mobile=1'), false);
  assert.equal(resolveTouchActive('auto', false, '?mobile=1'), true);
  assert.equal(resolveTouchActive('auto', true, '?mobile=0'), false);
  assert.equal(resolveTouchActive('auto', false, ''), false);
  assert.equal(resolveTouchActive('auto', true, ''), true);
});

test('isPortraitViewport and mapRotatedPointerDelta handle 90-degree landscape rotation', () => {
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(isPortraitViewport(844, 390), false);
  assert.deepEqual(mapRotatedPointerDelta(12, -8, false), { dx: 12, dy: -8 });
  assert.deepEqual(mapRotatedPointerDelta(12, -8, true), { dx: -8, dy: -12 });
});

test('i18n helpers return equipped knife labels, weapon roles, ranks, and bot names in RU and EN', () => {
  assert.equal(getKnifeDisplayName('butterfly', 'ru'), 'Бабочка');
  assert.equal(getKnifeDisplayName('butterfly', 'en'), 'Butterfly');
  assert.equal(getKnifeDisplayName('karambit', 'ru'), 'Керамбит');
  assert.equal(getKnifeDisplayName('karambit', 'en'), 'Karambit');

  assert.equal(getWeaponDisplayName('karambit', 'butterfly', 'en'), 'Butterfly');
  assert.equal(getWeaponDisplayName('karambit', 'karambit', 'en'), 'Karambit');
  assert.equal(getWeaponDisplayName('karambit', 'butterfly', 'ru'), 'Бабочка');
  assert.ok(getWeaponRole('karambit', 'butterfly', 'en').includes('Balisong'));

  assert.equal(getLocalizedRank(1800, 'en').label, 'Legend');
  assert.equal(getLocalizedRank(1800, 'ru').label, 'Легенда');
  assert.equal(formatBotName('Бот «Вектор»', 'en'), 'Bot "Vector"');
  assert.equal(formatBotName('Бот «Вектор»', 'ru'), 'Бот «Вектор»');
});

test('tactical glove and weapon skins sanitize safely and provide RU/EN localization', () => {
  assert.equal(GLOVE_SKIN_ORDER.length, 6);
  assert.ok(GLOVE_SKIN_ORDER.includes('hedge_maze'));
  assert.ok(GLOVE_SKIN_ORDER.includes('vice'));
  for (const id of GLOVE_SKIN_ORDER) {
    assert.ok(GLOVE_SKINS[id].accentHex.startsWith('#'));
    assert.equal(sanitizeGloveSkin(id), id);
    assert.ok(getGloveSkinText(id, 'ru').name.length > 0);
    assert.ok(getGloveSkinText(id, 'en').name.length > 0);
  }
  assert.equal(sanitizeGloveSkin('unknown_skin'), 'stealth');
  assert.equal(sanitizeGloveSkin(null), 'stealth');

  assert.deepEqual(AK_SKIN_ORDER, ['default', 'wild_lotus']);
  assert.deepEqual(AWP_SKIN_ORDER, ['default', 'dragon_lore', 'asiimov']);
  assert.ok(AK_SKINS.wild_lotus.accentHex.startsWith('#'));
  assert.ok(AWP_SKINS.dragon_lore.accentHex.startsWith('#'));
  assert.ok(AWP_SKINS.asiimov.accentHex.startsWith('#'));

  assert.deepEqual(sanitizeWeaponSkins({ ak47: 'wild_lotus', sniper: 'dragon_lore' }), {
    ak47: 'wild_lotus',
    sniper: 'dragon_lore',
  });
  assert.deepEqual(sanitizeWeaponSkins({ ak47: 'bad', sniper: 'asiimov' }), {
    ak47: 'default',
    sniper: 'asiimov',
  });
  assert.deepEqual(sanitizeWeaponSkins(null), { ak47: 'default', sniper: 'default' });
  assert.equal(getAkSkinText('wild_lotus', 'ru').name, 'Wild Lotus');
  assert.equal(getAwpSkinText('dragon_lore', 'en').name, 'Dragon Lore');
  assert.equal(getAwpSkinText('asiimov', 'ru').name, 'Asiimov');
});

test('lanProtocol sanitizes codes/callsigns, keeps weapon parity, and applies server damage cleanly', () => {
  assert.equal(sanitizeRoomCode(' ab-12!9 '), 'AB129');
  assert.equal(sanitizeRoomCode('123456789'), '123456');
  assert.equal(sanitizeCallsignInput('  '), 'PLAYER');
  assert.equal(sanitizeCallsignInput('Боец_01!'), 'Боец_01');
  assert.equal(LAN_ROUNDS_TO_WIN, 5);

  const s0 = getLanSpawnTransform(0);
  const s1 = getLanSpawnTransform(1);
  assert.ok(s0.z > 0 && s1.z < 0);
  assert.notEqual(s0.yaw, s1.yaw);

  (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
    assert.equal(LAN_WEAPON_SPECS[id].damage, WEAPONS[id].damage);
    assert.equal(LAN_WEAPON_SPECS[id].pellets, WEAPONS[id].pellets);
  });

  assert.equal(computeLanWeaponDamage('ak47', false), 34);
  assert.equal(computeLanWeaponDamage('ak47', true), Math.round(34 * 1.8));
  assert.equal(computeLanWeaponDamage('karambit', false, true), 95);

  const hit = applyLanServerDamage(100, 100, 34);
  assert.ok(hit.hp < 100 && hit.armor < 100 && !hit.killed);
  const lethal = applyLanServerDamage(20, 0, 120);
  assert.equal(lethal.hp, 0);
  assert.equal(lethal.killed, true);
});

test('de_dust bomb rules detect plant sites, defuse proximity, round winners, and match outcome', () => {
  const sites = [
    { id: 'A' as const, label: 'Site A', x: 26, y: 0, z: -18, radius: 6.2 },
    { id: 'B' as const, label: 'Site B', x: -26, y: 0, z: -18, radius: 6.2 },
  ];

  assert.equal(getBombPlantSite(26, -18, sites), 'A');
  assert.equal(getBombPlantSite(-24, -19, sites), 'B');
  assert.equal(getBombPlantSite(0, 0, sites), null);

  assert.equal(isNearPlantedBomb(26, -18, 26, -18), true);
  assert.equal(isNearPlantedBomb(26 + BOMB_DEFUSE_RADIUS - 0.1, -18, 26, -18), true);
  assert.equal(isNearPlantedBomb(26 + BOMB_DEFUSE_RADIUS + 0.5, -18, 26, -18), false);

  // When C4 is planted and all Ts are eliminated, CTs still must defuse
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: true,
      bombDefused: false,
      bombFuseLeft: 12,
      roundTimeLeft: 0,
      tAlive: 0,
      ctAlive: 2,
    }),
    null,
  );

  // Defusing wins immediately for CT
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: true,
      bombDefused: true,
      bombFuseLeft: 5,
      roundTimeLeft: 0,
      tAlive: 3,
      ctAlive: 1,
    }),
    'ct',
  );

  // Detonation wins for T
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: true,
      bombDefused: false,
      bombFuseLeft: 0,
      roundTimeLeft: 0,
      tAlive: 0,
      ctAlive: 3,
    }),
    't',
  );

  // Eliminating all CTs after plant also wins for T
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: true,
      bombDefused: false,
      bombFuseLeft: BOMB_FUSE_SECONDS,
      roundTimeLeft: 0,
      tAlive: 2,
      ctAlive: 0,
    }),
    't',
  );

  // Pre-plant timeout and team wipes
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: false,
      bombDefused: false,
      bombFuseLeft: 0,
      roundTimeLeft: 0,
      tAlive: 5,
      ctAlive: 3,
    }),
    'ct',
  );
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: false,
      bombDefused: false,
      bombFuseLeft: 0,
      roundTimeLeft: 40,
      tAlive: 0,
      ctAlive: 2,
    }),
    'ct',
  );
  assert.equal(
    checkBombRoundWinner({
      bombPlanted: false,
      bombDefused: false,
      bombFuseLeft: 0,
      roundTimeLeft: 40,
      tAlive: 3,
      ctAlive: 0,
    }),
    't',
  );

  assert.equal(checkBombMatchOutcome(3, 4), 'continue');
  assert.equal(checkBombMatchOutcome(BOMB_ROUNDS_TO_WIN, 2), 't');
  assert.equal(checkBombMatchOutcome(4, BOMB_ROUNDS_TO_WIN), 'ct');
  assert.equal(sanitizePlayerPrefs({ mode: 'bomb' }).mode, 'bomb');
});

test('killfeed helpers prepend entries, cap length, expire by TTL, and generate bot callsigns', () => {
  assert.equal(getBotCallsign('t', 0, 1), 'Phoenix');
  assert.equal(getBotCallsign('ct', 1, 2), 'GIGN-2');
  assert.equal(getBotCallsign('default', undefined, 2), 'Bot #3');

  let feed = pushKillFeedEntry([], {
    id: 1,
    killerName: 'PLAYER',
    killerTeam: 't',
    victimName: 'SAS-1',
    victimTeam: 'ct',
    weaponLabel: 'AK-47',
    headshot: true,
    isPlayerInvolved: true,
  });
  assert.equal(feed.length, 1);
  assert.equal(feed[0].ttl, KILLFEED_TTL_SECONDS);

  for (let i = 2; i <= KILLFEED_MAX_ITEMS + 2; i++) {
    feed = pushKillFeedEntry(feed, {
      id: i,
      killerName: 'Phoenix',
      killerTeam: 't',
      victimName: `GIGN-${i}`,
      victimTeam: 'ct',
      weaponLabel: 'M4A1',
      headshot: false,
      isPlayerInvolved: false,
    });
  }
  assert.equal(feed.length, KILLFEED_MAX_ITEMS);
  assert.equal(feed[0].id, KILLFEED_MAX_ITEMS + 2);

  const halfTicked = tickKillFeed(feed, 2.0);
  assert.equal(halfTicked.length, KILLFEED_MAX_ITEMS);
  assert.ok(Math.abs(halfTicked[0].ttl - (KILLFEED_TTL_SECONDS - 2.0)) < 1e-6);

  const expired = tickKillFeed(halfTicked, KILLFEED_TTL_SECONDS);
  assert.equal(expired.length, 0);
});

test('crouching lowers combat target heights and tightens grounded weapon spread', () => {
  const standSpread = computeWeaponSpread(WEAPONS.ak47, false, 0, true, false);
  const crouchSpread = computeWeaponSpread(WEAPONS.ak47, false, 0, true, true);
  assert.ok(crouchSpread < standSpread);

  const standChest = getPlayerCombatTargetY(0, false, false);
  const crouchChest = getPlayerCombatTargetY(0, true, false);
  const standHead = getPlayerCombatTargetY(0, false, true);
  const crouchHead = getPlayerCombatTargetY(0, true, true);
  assert.ok(crouchChest < standChest && crouchChest < 1.0);
  assert.ok(crouchHead < standHead && crouchHead < 1.15);
});

test('crosshair settings, newYearSeason flag, and touch crouch slot sanitize cleanly', () => {
  const cleanCrosshair = sanitizeCrosshairSettings({
    style: 't_shape',
    color: '#22C55E',
    size: 40,
    thickness: 0,
    gap: -4,
    outline: false,
    dynamic: false,
  });
  assert.deepEqual(cleanCrosshair, {
    style: 't_shape',
    color: '#22c55e',
    size: 20,
    thickness: 1,
    gap: 0,
    outline: false,
    dynamic: false,
  });

  const fallbackCrosshair = sanitizeCrosshairSettings({ style: 'star', color: 'red' });
  assert.equal(fallbackCrosshair.style, DEFAULT_CROSSHAIR.style);
  assert.equal(fallbackCrosshair.color, DEFAULT_CROSSHAIR.color);

  assert.equal(sanitizeGameSettings({ newYearSeason: false }).newYearSeason, false);
  assert.equal(sanitizeGameSettings({}).newYearSeason, true);
  assert.ok(TOUCH_CONTROL_ORDER.includes('crouch'));
  assert.ok(sanitizeTouchLayout({}).buttons.crouch.scale >= 0.55);
});

test('computeBotSteerDirection steers around blocking walls instead of getting stuck', () => {
  const blocker: AABBCollider = {
    id: 'pillar',
    minX: -1.5,
    maxX: 1.5,
    minY: 0,
    maxY: 3.0,
    minZ: -1.5,
    maxZ: 1.5,
  };

  // Clear open path goes straight toward goal
  const clear = computeBotSteerDirection(0, 6, 0, 0, 12, 0.5, [blocker], 1);
  assert.equal(clear.blockedDirect, false);
  assert.ok(clear.dirZ > 0.99);

  // Blocked path directly across wall steers sideways around the pillar
  const blocked = computeBotSteerDirection(0, 2.2, 0, 0, -4, 0.5, [blocker], 1);
  assert.equal(blocked.blockedDirect, true);
  assert.ok(Math.abs(blocked.dirX) > 0.4);
});

test('PC edition weapon cycling, quick-switch (Q), and ?pc=1 override work cleanly', () => {
  assert.equal(cycleWeaponSlot('ak47', 1), 'm4a1');
  assert.equal(cycleWeaponSlot('karambit', 1), 'ak47');
  assert.equal(cycleWeaponSlot('ak47', -1), 'karambit');

  const q1 = resolvePcQuickSwitch('ak47', 'karambit');
  assert.equal(q1.next, 'karambit');
  assert.equal(q1.previous, 'ak47');

  const qSame = resolvePcQuickSwitch('ak47', 'ak47');
  assert.equal(qSame.next, 'karambit');
  assert.equal(qSame.previous, 'ak47');

  assert.equal(resolveTouchActive('auto', true, '?pc=1'), false);
  assert.equal(resolveTouchActive('auto', true, '?desktop=1'), false);
  assert.equal(resolveTouchActive('touch', false, '?pc=1'), true);
});

test('PC settings (invertY, showFps) sanitize cleanly and buildPcLauncherScripts generates valid scripts', () => {
  const defaults = sanitizeGameSettings({});
  assert.equal(defaults.invertY, false);
  assert.equal(defaults.showFps, true);

  const custom = sanitizeGameSettings({ invertY: true, showFps: false });
  assert.equal(custom.invertY, true);
  assert.equal(custom.showFps, false);

  const scripts = buildPcLauncherScripts('https://darkzone.example.com/some/path?foo=bar');
  assert.equal(scripts.targetUrl, 'https://darkzone.example.com/?pc=1');
  assert.ok(scripts.windowsBat.includes('--app="%URL%" --start-fullscreen'));
  assert.ok(scripts.windowsBat.includes('https://darkzone.example.com/?pc=1'));
  assert.ok(scripts.unixCommand.includes('#!/usr/bin/env bash'));
  assert.ok(scripts.unixCommand.includes('https://darkzone.example.com/?pc=1'));

  const fallback = buildPcLauncherScripts('javascript:alert(1)');
  assert.equal(fallback.targetUrl, 'http://localhost:3000/?pc=1');
});

test('isTouchCapableEnvironment keeps touchscreen PCs on desktop HUD and migrates legacy touch default once', () => {
  // Desktop with mouse/trackpad
  assert.equal(
    isTouchCapableEnvironment({
      coarsePointer: false,
      finePointer: true,
      anyFinePointer: true,
      noHover: false,
      anyHover: true,
      maxTouchPoints: 0,
    }),
    false,
  );

  // Convertible touchscreen laptop / Windows 2-in-1 with mouse/trackpad + touch
  assert.equal(
    isTouchCapableEnvironment({
      coarsePointer: true,
      finePointer: false,
      anyFinePointer: true,
      noHover: false,
      anyHover: true,
      maxTouchPoints: 10,
    }),
    false,
  );

  // Mobile phone / Android tablet without fine pointer or hover
  assert.equal(
    isTouchCapableEnvironment({
      coarsePointer: true,
      finePointer: false,
      anyFinePointer: false,
      noHover: true,
      anyHover: false,
      maxTouchPoints: 5,
    }),
    true,
  );

  // Legacy 'touch' persisted on a PC migrates once to 'auto', then preserves explicit user choice afterward
  const base = sanitizeGameSettings({ controlMode: 'touch' });
  const migrated = migrateSettingsForPlatform(base, false, false);
  assert.equal(migrated.didMigrate, true);
  assert.equal(migrated.settings.controlMode, 'auto');

  const explicitAfterMigration = migrateSettingsForPlatform(base, false, true);
  assert.equal(explicitAfterMigration.didMigrate, false);
  assert.equal(explicitAfterMigration.settings.controlMode, 'touch');

  // Phone users keep 'touch' untouched
  const phoneUser = migrateSettingsForPlatform(base, true, false);
  assert.equal(phoneUser.didMigrate, false);
  assert.equal(phoneUser.settings.controlMode, 'touch');
});



