import { getEloRank } from './rules';
import type {
  AkSkinId,
  AwpSkinId,
  GloveSkinId,
  KnifeSkinId,
  Language,
  ShowcaseKnifeModel,
  TouchControlId,
  WeaponId,
} from './types';

export function getKnifeDisplayName(model: ShowcaseKnifeModel, lang: Language): string {
  if (lang === 'en') {
    return model === 'butterfly' ? 'Butterfly' : 'Karambit';
  }
  return model === 'butterfly' ? 'Бабочка' : 'Керамбит';
}

export function getKnifeFullLabel(model: ShowcaseKnifeModel, lang: Language): string {
  if (lang === 'en') {
    return model === 'butterfly' ? 'Butterfly Knife' : 'Karambit';
  }
  return model === 'butterfly' ? 'Нож-бабочка' : 'Керамбит';
}

export function getWeaponDisplayName(
  id: WeaponId,
  knifeModel: ShowcaseKnifeModel,
  lang: Language,
  short = false,
): string {
  switch (id) {
    case 'ak47':
      return 'AK-47';
    case 'm4a1':
      return 'M4A1';
    case 'pistol':
      if (short) return lang === 'en' ? 'Pistol' : 'Пист';
      return 'Pistol';
    case 'sniper':
      return short ? 'AWP' : 'Sniper Rifle';
    case 'shotgun':
      if (short) return lang === 'en' ? 'Shotgun' : 'Дроб';
      return 'Shotgun';
    case 'karambit':
      return getKnifeDisplayName(knifeModel, lang);
  }
}

export function getWeaponRole(
  id: WeaponId,
  knifeModel: ShowcaseKnifeModel,
  lang: Language,
): string {
  if (lang === 'en') {
    switch (id) {
      case 'ak47':
        return 'Assault · High Damage';
      case 'm4a1':
        return 'Carbine · Accurate Fire';
      case 'pistol':
        return 'Sidearm · Fast Draw';
      case 'sniper':
        return 'Sniper · Scoped Optic';
      case 'shotgun':
        return 'Shotgun · Close Quarters';
      case 'karambit':
        return knifeModel === 'butterfly'
          ? 'Balisong · LMB / RMB Slash'
          : 'Karambit · LMB / RMB Slash';
    }
  }
  switch (id) {
    case 'ak47':
      return 'Штурмовая · Высокий урон';
    case 'm4a1':
      return 'Карабин · Точный огонь';
    case 'pistol':
      return 'Пистолет · Быстрый';
    case 'sniper':
      return 'Снайперская · Оптика';
    case 'shotgun':
      return 'Дробовик · Ближний бой';
    case 'karambit':
      return knifeModel === 'butterfly'
        ? 'Бабочка · ЛКМ / ПКМ удар'
        : 'Нож · ЛКМ / ПКМ удар';
  }
}

const RANK_EN: Record<string, string> = {
  Легенда: 'Legend',
  Элита: 'Elite',
  Мастер: 'Master',
  Ветеран: 'Veteran',
  Боец: 'Fighter',
  Новичок: 'Rookie',
};

export function getLocalizedRank(elo: number, lang: Language): { label: string; colorClass: string } {
  const rank = getEloRank(elo);
  if (lang === 'en') {
    return { label: RANK_EN[rank.label] ?? rank.label, colorClass: rank.colorClass };
  }
  return rank;
}

const BOT_NAME_EN: Record<string, string> = {
  Атлас: 'Atlas',
  Вектор: 'Vector',
  Беркут: 'Eagle',
  Гром: 'Thunder',
  Фантом: 'Phantom',
  Кобальт: 'Cobalt',
};

export function formatBotName(rawName: string, lang: Language): string {
  if (lang === 'ru') return rawName;
  const match = rawName.match(/^Бот «(.+)»$/);
  if (match) {
    const inner = BOT_NAME_EN[match[1]] ?? match[1];
    return `Bot "${inner}"`;
  }
  return rawName;
}

export function getKnifeSkinText(
  skinId: KnifeSkinId,
  lang: Language,
): { name: string; subtitle: string } {
  if (lang === 'en') {
    switch (skinId) {
      case 'galaxy':
        return { name: 'Galaxy', subtitle: 'Starlight nebula & gold' };
      case 'fade':
        return { name: 'Fade', subtitle: 'Titanium fade spectrum' };
      case 'gold':
        return { name: 'Gold', subtitle: 'Damascus steel & gold leaf' };
      case 'crimson':
        return { name: 'Crimson', subtitle: 'Carbon & crimson edge' };
      case 'gamma_doppler':
        return { name: 'Gamma Doppler', subtitle: 'Emerald & toxic cyan phase' };
    }
  }
  switch (skinId) {
    case 'galaxy':
      return { name: 'Космос', subtitle: 'Звёздная туманность и золото' };
    case 'fade':
      return { name: 'Градиент', subtitle: 'Титановый Fade спектр' };
    case 'gold':
      return { name: 'Золото', subtitle: 'Дамасская сталь и позолота' };
    case 'crimson':
      return { name: 'Багрянец', subtitle: 'Карбон и алая кромка' };
    case 'gamma_doppler':
      return { name: 'Gamma Doppler', subtitle: 'Изумрудный неон и бирюза' };
  }
}

export function getGloveSkinText(
  skinId: GloveSkinId,
  lang: Language,
): { name: string; subtitle: string } {
  if (lang === 'en') {
    switch (skinId) {
      case 'stealth':
        return { name: 'Stealth Ops', subtitle: 'Carbon knuckles & kevlar' };
      case 'crimson_weave':
        return { name: 'Crimson Weave', subtitle: 'Scarlet diamond mesh & leather' };
      case 'cobalt_skulls':
        return { name: 'Cobalt Strike', subtitle: 'Sapphire trim & titanium' };
      case 'omega_gold':
        return { name: 'Omega Gold', subtitle: 'Amber-gold sport weave' };
      case 'hedge_maze':
        return { name: 'Hedge Maze', subtitle: 'Neon lime labyrinth & white trim' };
      case 'vice':
        return { name: 'Vice', subtitle: 'Hot magenta & electric cyan' };
    }
  }
  switch (skinId) {
    case 'stealth':
      return { name: 'Спецназ', subtitle: 'Карбоновые кастеты и кевлар' };
    case 'crimson_weave':
      return { name: 'Алая сеть', subtitle: 'Алое плетение и чёрная кожа' };
    case 'cobalt_skulls':
      return { name: 'Кобальт', subtitle: 'Сапфировая отделка и титан' };
    case 'omega_gold':
      return { name: 'Омега', subtitle: 'Золотые вставки и спорт-ткань' };
    case 'hedge_maze':
      return { name: 'Hedge Maze', subtitle: 'Салатовый лабиринт и белый кант' };
    case 'vice':
      return { name: 'Vice', subtitle: 'Неоновый розовый и циан' };
  }
}

export function getAkSkinText(
  skinId: AkSkinId,
  lang: Language,
): { name: string; subtitle: string } {
  if (lang === 'en') {
    return skinId === 'wild_lotus'
      ? { name: 'Wild Lotus', subtitle: 'Jade green & scarlet lotus vines' }
      : { name: 'Classic', subtitle: 'Laminated wood & gunmetal' };
  }
  return skinId === 'wild_lotus'
    ? { name: 'Wild Lotus', subtitle: 'Изумрудный корпус и алые лотосы' }
    : { name: 'Классик', subtitle: 'Лакированное дерево и сталь' };
}

export function getAwpSkinText(
  skinId: AwpSkinId,
  lang: Language,
): { name: string; subtitle: string } {
  if (lang === 'en') {
    switch (skinId) {
      case 'dragon_lore':
        return { name: 'Dragon Lore', subtitle: 'Royal gold & fire-breathing dragon' };
      case 'asiimov':
        return { name: 'Asiimov', subtitle: 'Stark white & safety orange stripes' };
      default:
        return { name: 'Classic', subtitle: 'Tactical desert tan chassis' };
    }
  }
  switch (skinId) {
    case 'dragon_lore':
      return { name: 'Dragon Lore', subtitle: 'Золото и огненный дракон' };
    case 'asiimov':
      return { name: 'Asiimov', subtitle: 'Белый карбон и оранжевые полосы' };
    default:
      return { name: 'Классик', subtitle: 'Тактический песочный корпус' };
  }
}

export function getTouchControlText(
  id: TouchControlId,
  lang: Language,
): { label: string; shortLabel: string } {
  if (lang === 'en') {
    switch (id) {
      case 'joystick':
        return { label: 'Movement Joystick', shortLabel: 'Joystick' };
      case 'fire':
        return { label: 'Fire Button', shortLabel: 'Fire' };
      case 'ads':
        return { label: 'Aim / Heavy Slash', shortLabel: 'Aim' };
      case 'jump':
        return { label: 'Jump', shortLabel: 'Jump' };
      case 'crouch':
        return { label: 'Crouch', shortLabel: 'Crouch' };
      case 'reload':
        return { label: 'Reload', shortLabel: 'Reload' };
      case 'inspect':
        return { label: 'Inspect Weapon', shortLabel: 'Inspect' };
      case 'weaponBar':
        return { label: 'Weapon Selector (1–6)', shortLabel: 'Weapons' };
      case 'utility':
        return { label: 'Pause / Sound / Restart', shortLabel: 'Menu' };
    }
  }
  switch (id) {
    case 'joystick':
      return { label: 'Джойстик движения', shortLabel: 'Джойстик' };
    case 'fire':
      return { label: 'Кнопка огня', shortLabel: 'Огонь' };
    case 'ads':
      return { label: 'Прицел / Сильный удар', shortLabel: 'Прицел' };
    case 'jump':
      return { label: 'Прыжок', shortLabel: 'Прыжок' };
    case 'crouch':
      return { label: 'Присед', shortLabel: 'Присед' };
    case 'reload':
      return { label: 'Перезарядка', shortLabel: 'Перезар.' };
    case 'inspect':
      return { label: 'Осмотр ножа/оружия', shortLabel: 'Осмотр' };
    case 'weaponBar':
      return { label: 'Выбор оружия (1–6)', shortLabel: 'Оружие' };
    case 'utility':
      return { label: 'Пауза / Звук / Заново', shortLabel: 'Меню' };
  }
}

export interface UiDictionary {
  title: {
    levelShort: string;
    openProfileAria: string;
    profile: string;
    stats: string;
    ranked: string;
    rankedSub: string;
    dust: string;
    dustSub: string;
    sideT: string;
    sideCT: string;
    lan: string;
    lanSub: string;
    continueMatch: string;
    rangeShort: string;
    killsShort: string;
    training: string;
    trainingSub: string;
    inventory: string;
    visuals: string;
    settings: string;
    soundOff: string;
    soundOn: string;
    hudButtons: string;
    fullscreenBtn: string;
    newYearSeason: string;
    winterOn: string;
    winterOff: string;
    platformPc: string;
    platformAndroid: string;
    switchPlatformAria: string;
    hintTouch: string;
    hintPc: string;
  };
  modals: {
    closeWindow: string;
    profileTitle: string;
    statsTitle: string;
    inventoryTitle: string;
    visualsTitle: string;
    callsign: string;
    levelFull: string;
    changeCallsign: string;
    save: string;
    resetHint: string;
    resetElo: string;
    currentElo: string;
    bestElo: string;
    winRate: string;
    streak: string;
    rank: string;
    winLoss: string;
    opponent: string;
    kills: string;
    headshots: string;
    accuracy: string;
    knifeModelLabel: string;
    knifeSkinLabel: string;
    gloveSkinLabel: string;
    akSkinLabel: string;
    awpSkinLabel: string;
    showcaseLabel: string;
    showcaseKnife: string;
    showcaseGloves: string;
    showcaseAk: string;
    showcaseAwp: string;
    startingWeaponLabel: string;
    graphicsQuality: string;
    high: string;
    medium: string;
    dynamicShadows: string;
    fov: string;
    done: string;
  };
  settings: {
    title: string;
    closeAria: string;
    languageLabel: string;
    controlModeLabel: string;
    modePc: string;
    modeAuto: string;
    modeAndroid: string;
    touchAllScale: string;
    touchCustomizeEach: string;
    landscapeLock: string;
    graphicsQuality: string;
    high: string;
    medium: string;
    shadows: string;
    fov: string;
    sensitivity: string;
    volume: string;
    muted: string;
    fullscreen: string;
    newYearSeason: string;
    crosshairSection: string;
    crosshairStyle: string;
    crosshairStyleCross: string;
    crosshairStyleCrossDot: string;
    crosshairStyleDot: string;
    crosshairStyleTShape: string;
    crosshairColor: string;
    crosshairSize: string;
    crosshairThickness: string;
    crosshairGap: string;
    crosshairOutline: string;
    crosshairDynamic: string;
    crosshairReset: string;
    pcControlsSection: string;
    pcControlsHint: string;
    invertY: string;
    showFps: string;
    done: string;
  };
  hud: {
    reloading: string;
    training: string;
    trainingHint: string;
    bots: string;
    kills: string;
    accuracy: string;
    headshots: string;
    rankedRound: string;
    lanRound: string;
    bombRound: string;
    bombPlanted: string;
    holdPlant: string;
    holdDefuse: string;
    planting: string;
    defusing: string;
    spectating: string;
    phoneTag: string;
    pcTag: string;
    toRounds: string;
    elo: string;
    eloUnit: string;
    unmuteAria: string;
    muteAria: string;
    fullscreenAria: string;
    restartAria: string;
    restartTitle: string;
    pauseAria: string;
    armor: string;
    crouched: string;
    inspectKey: string;
    pointerLockHint: string;
    scoreboardTitle: string;
    scoreboardTime: string;
    scoreboardKills: string;
    scoreboardHeadshots: string;
    scoreboardAccuracy: string;
    scoreboardScore: string;
    scoreboardHoldHint: string;
  };
  pause: {
    trainingPaused: string;
    rankedPaused: string;
    rankedVictory: string;
    rankedDefeat: string;
    bombPaused: string;
    bombVictory: string;
    bombDefeat: string;
    lanPaused: string;
    lanVictory: string;
    lanDefeat: string;
    lanLobbyReturn: string;
    trainingDesc: string;
    scoreLabel: string;
    kills: string;
    headshots: string;
    accuracy: string;
    eloRank: string;
    eloUnit: string;
    rounds: string;
    wl: string;
    resumeTraining: string;
    resumeMatch: string;
    nextMatch: string;
    respawnBots: string;
    restart: string;
    settings: string;
    androidButtons: string;
    switchToPc: string;
    switchToAndroid: string;
    pythonCode: string;
    mainMenu: string;
    knifeLabel: string;
    glovesLabel: string;
  };
  touch: {
    fire: string;
    slash: string;
    heavy: string;
    aim: string;
    heavyAria: string;
    aimAria: string;
    jump: string;
    jumpAria: string;
    crouch: string;
    crouchAria: string;
    reload: string;
    reloadAria: string;
    inspect: string;
    inspectAria: string;
    selectWeaponPrefix: string;
    buttonSizeAria: string;
    bombPlant: string;
    bombDefuse: string;
  };
  editor: {
    title: string;
    subtitle: string;
    expandAria: string;
    collapseAria: string;
    reset: string;
    save: string;
    sizeSuffix: string;
    allButtons: string;
    opacityShort: string;
    dragPrefix: string;
    decreaseSelectedAria: string;
    increaseSelectedAria: string;
    selectedSliderAria: string;
    decreaseAllAria: string;
    increaseAllAria: string;
    allSliderAria: string;
    opacitySliderAria: string;
  };
  python: {
    install: string;
    run: string;
    copied: string;
    copy: string;
    download: string;
    closeAria: string;
  };
  engine: {
    botsRespawned: string;
    trainingBanner: string;
    roundLost: string;
    roundWon: string;
    roundVerb: string;
    supplyPickup: string;
    ammoRefilled: string;
    headshot: string;
    roundLabel: string;
  };
  pwa: {
    installApp: string;
    installAppCompact: string;
    installedLabel: string;
    installNativeHint: string;
    installManualHint: string;
    installPc: string;
    installPcCompact: string;
    installedPcLabel: string;
    installPcNativeHint: string;
    installPcManualHint: string;
    pcModalTitle: string;
    pcStepDesktop: string;
    pcActionLine: string;
    pcKeybindsTitle: string;
    pcLauncherTitle: string;
    downloadWindows: string;
    downloadMacLinux: string;
    launcherHint: string;
    modalTitle: string;
    androidStep: string;
    androidActionLine: string;
    iosStep: string;
    iosActionLine: string;
    offlineNotice: string;
    close: string;
  };
  lan: {
    title: string;
    subtitle: string;
    yourDevice: string;
    phone: string;
    pc: string;
    connected: string;
    connecting: string;
    createRoom: string;
    openRooms: string;
    noRooms: string;
    joinBtn: string;
    joinByCode: string;
    codePlaceholder: string;
    waitingTitle: string;
    roomCodeLabel: string;
    waitingHint: string;
    shareLink: string;
    copyLink: string;
    copied: string;
    wifiHint: string;
    leaveRoom: string;
    close: string;
    inProgress: string;
    opponentLeftToast: string;
  };
}

export const UI_TEXT: Record<Language, UiDictionary> = {
  ru: {
    title: {
      levelShort: 'Ур.',
      openProfileAria: 'Открыть профиль',
      profile: 'Профиль',
      stats: 'Статистика',
      ranked: 'Рейтинг',
      rankedSub: 'Дуэль 1×1 · Уровни и Эло',
      dust: 'de_dust · 5×5 Бомба',
      dustSub: 'Закладка C4 · Точки A и B',
      sideT: 'T · Атака',
      sideCT: 'CT · Защита',
      lan: 'Локальная сеть · LAN 1×1',
      lanSub: 'Телефон ↔ ПК по Wi-Fi',
      continueMatch: 'Продолжить бой',
      rangeShort: 'Тир',
      killsShort: 'уб.',
      training: 'Тренировка',
      trainingSub: 'Тир · 8 ботов',
      inventory: 'Инвентарь',
      visuals: 'Визуалы',
      settings: 'Настройки',
      soundOff: 'ЗВУК ВЫКЛ',
      soundOn: 'ЗВУК ВКЛ',
      hudButtons: 'Кнопки HUD',
      fullscreenBtn: 'Полный экран',
      newYearSeason: 'Новый год',
      winterOn: 'Зима ВКЛ',
      winterOff: 'Зима ВЫКЛ',
      platformPc: 'ПК',
      platformAndroid: 'Android',
      switchPlatformAria: 'Переключить режим ПК / Android',
      hintTouch: 'Джойстик Движение · Свайп Прицел · Огонь/Прицел Справа · Размер кнопок в Настройках',
      hintPc: 'WASD Движение · Shift Бег · C/Ctrl Присед · Q/Колесо Оружие · ЛКМ/ПКМ Огонь/Прицел · F Осмотр · Enter Старт',
    },
    modals: {
      closeWindow: 'Закрыть окно',
      profileTitle: 'Профиль игрока',
      statsTitle: 'Статистика рейтинга',
      inventoryTitle: 'Инвентарь: нож и перчатки',
      visualsTitle: 'Визуалы и графика',
      callsign: 'Позывной',
      levelFull: 'Уровень',
      changeCallsign: 'Изменить позывной',
      save: 'Сохранить',
      resetHint: 'Сброс вернёт рейтинг к',
      resetElo: 'Сбросить ELO',
      currentElo: 'Текущий ELO',
      bestElo: 'Рекорд ELO',
      winRate: 'Винрейт',
      streak: 'Серия',
      rank: 'Звание',
      winLoss: 'Победы / Пор.',
      opponent: 'Соперник',
      kills: 'Убийства',
      headshots: 'Хедшоты',
      accuracy: 'Точность',
      knifeModelLabel: 'Модель ножа (меню и игра)',
      knifeSkinLabel: 'Расцветка клинка (меню и игра)',
      gloveSkinLabel: 'Тактические перчатки (меню и игра)',
      akSkinLabel: 'Скин AK-47 / AKR (меню и игра)',
      awpSkinLabel: 'Скин AWM (меню и игра)',
      showcaseLabel: '3D-витрина',
      showcaseKnife: 'Нож',
      showcaseGloves: 'Перчатки',
      showcaseAk: 'AKR',
      showcaseAwp: 'AWM',
      startingWeaponLabel: 'Стартовое оружие (1–6)',
      graphicsQuality: 'Качество графики',
      high: 'Высокое',
      medium: 'Среднее',
      dynamicShadows: 'Динамические тени',
      fov: 'Поле зрения (FOV)',
      done: 'Готово',
    },
    settings: {
      title: 'Настройки',
      closeAria: 'Закрыть настройки',
      languageLabel: 'Язык / Language',
      controlModeLabel: 'Режим управления',
      modePc: 'ПК',
      modeAuto: 'Авто',
      modeAndroid: 'Android',
      touchAllScale: 'Размер всех кнопок (Android)',
      touchCustomizeEach: 'Настроить размер каждой кнопки',
      landscapeLock: 'Горизонтальный экран (Телефон)',
      graphicsQuality: 'Качество графики',
      high: 'Высокое',
      medium: 'Среднее',
      shadows: 'Динамические тени',
      fov: 'Поле зрения (FOV)',
      sensitivity: 'Чувствительность прицела',
      volume: 'Громкость звука',
      muted: 'Выкл',
      fullscreen: 'Переключить полноэкранный режим',
      newYearSeason: 'Новогодний сезон (снег и ёлки)',
      crosshairSection: 'Настройка прицела',
      crosshairStyle: 'Форма',
      crosshairStyleCross: 'Крест',
      crosshairStyleCrossDot: 'Крест + точка',
      crosshairStyleDot: 'Точка',
      crosshairStyleTShape: 'Т-форма',
      crosshairColor: 'Цвет',
      crosshairSize: 'Длина лучей',
      crosshairThickness: 'Толщина',
      crosshairGap: 'Зазор',
      crosshairOutline: 'Контур',
      crosshairDynamic: 'Динамический разброс',
      crosshairReset: 'Сброс',
      pcControlsSection: 'Управление на ПК',
      pcControlsHint: 'WASD ход · Shift бег · C/Ctrl присед · 1–6 / Q / Колесо оружие · R перезарядка · F осмотр · E бомба C4 · Tab счёт',
      invertY: 'Инверсия мыши (ось Y)',
      showFps: 'Показывать счётчик FPS',
      done: 'Готово',
    },
    hud: {
      reloading: 'Перезарядка',
      training: 'Тренировка',
      trainingHint: 'Тир · [K] Обновить ботов',
      bots: 'Боты',
      kills: 'Убийства',
      accuracy: 'Точность',
      headshots: 'Хедшоты',
      rankedRound: 'Рейтинг · Р',
      lanRound: 'LAN 1×1 · Р',
      bombRound: 'de_dust · Р',
      bombPlanted: 'БОМБА',
      holdPlant: 'Зажмите [E] — Заложить C4 на точке',
      holdDefuse: 'Зажмите [E] — Обезвредить C4',
      planting: 'Закладка C4…',
      defusing: 'Обезвреживание C4…',
      spectating: 'Наблюдение за командой',
      phoneTag: 'Телефон',
      pcTag: 'ПК',
      toRounds: 'до',
      elo: 'Эло',
      eloUnit: 'Эло',
      unmuteAria: 'Включить звук',
      muteAria: 'Выключить звук',
      fullscreenAria: 'Полный экран',
      restartAria: 'Заново',
      restartTitle: 'Начать заново (G)',
      pauseAria: 'Пауза',
      armor: 'Броня',
      crouched: 'ПРИСЕД',
      inspectKey: '[F] Осмотр',
      pointerLockHint: 'ЛКМ по экрану — захват мыши · [TAB] Таблица счёта',
      scoreboardTitle: 'Таблица матча · ПК',
      scoreboardTime: 'Время',
      scoreboardKills: 'Убийства',
      scoreboardHeadshots: 'Хедшоты',
      scoreboardAccuracy: 'Точность',
      scoreboardScore: 'Очки',
      scoreboardHoldHint: 'Удерживайте TAB во время игры',
    },
    pause: {
      trainingPaused: 'Тренировка — Пауза',
      rankedPaused: 'Рейтинг — Пауза',
      rankedVictory: 'Победа в рейтинге!',
      rankedDefeat: 'Поражение в рейтинге',
      bombPaused: 'de_dust 5×5 — Пауза',
      bombVictory: 'Победа на de_dust!',
      bombDefeat: 'Поражение на de_dust',
      lanPaused: 'Локальный матч — Пауза',
      lanVictory: 'Победа в LAN 1×1!',
      lanDefeat: 'Поражение в LAN 1×1',
      lanLobbyReturn: 'Новая игра LAN',
      trainingDesc: 'Режим тира · Боты не двигаются и не стреляют · [K] Обновить ботов',
      scoreLabel: 'Счёт',
      kills: 'Убийства',
      headshots: 'Хедшоты',
      accuracy: 'Точность',
      eloRank: 'Рейтинг Эло',
      eloUnit: 'Эло',
      rounds: 'Раунды',
      wl: 'В / П',
      resumeTraining: 'Продолжить тренировку',
      resumeMatch: 'Продолжить матч',
      nextMatch: 'Следующий матч',
      respawnBots: 'Обновить ботов',
      restart: 'Начать заново',
      settings: 'Настройки',
      androidButtons: 'Кнопки Android',
      switchToPc: 'Переключить на ПК',
      switchToAndroid: 'Режим Android',
      pythonCode: 'Python-код',
      mainMenu: 'В главное меню',
      knifeLabel: 'Нож',
      glovesLabel: 'Перчатки',
    },
    touch: {
      fire: 'Огонь',
      slash: 'Удар',
      heavy: 'Тяж.',
      aim: 'Приц.',
      heavyAria: 'Сильный удар',
      aimAria: 'Прицел',
      jump: 'Прыг',
      jumpAria: 'Прыжок',
      crouch: 'Присед',
      crouchAria: 'Присесть',
      reload: 'Патрон',
      reloadAria: 'Перезарядка',
      inspect: 'Осм.',
      inspectAria: 'Осмотр оружия',
      selectWeaponPrefix: 'Выбрать',
      buttonSizeAria: 'Размер кнопок',
      bombPlant: 'БОМБА',
      bombDefuse: 'САПЁР',
    },
    editor: {
      title: 'Кнопки Android',
      subtitle: 'Перетащите или выберите кнопку',
      expandAria: 'Развернуть панель',
      collapseAria: 'Свернуть панель',
      reset: 'Сброс',
      save: 'Сохранить',
      sizeSuffix: 'размер',
      allButtons: 'Все кнопки',
      opacityShort: 'Пр.',
      dragPrefix: 'Перетащить кнопку:',
      decreaseSelectedAria: 'Уменьшить выбранную кнопку',
      increaseSelectedAria: 'Увеличить выбранную кнопку',
      selectedSliderAria: 'Ползунок размера выбранной кнопки',
      decreaseAllAria: 'Уменьшить все кнопки',
      increaseAllAria: 'Увеличить все кнопки',
      allSliderAria: 'Ползунок размера всех кнопок',
      opacitySliderAria: 'Прозрачность сенсорных кнопок',
    },
    python: {
      install: 'Установка:',
      run: 'Запуск:',
      copied: 'Скопировано',
      copy: 'Копировать',
      download: 'Скачать .py',
      closeAria: 'Закрыть окно кода',
    },
    engine: {
      botsRespawned: 'Боты на полигоне обновлены',
      trainingBanner: 'Тренировка — Пассивные боты',
      roundLost: 'Раунд проигран',
      roundWon: 'Раунд',
      roundVerb: 'выигран!',
      supplyPickup: '+40 HP · +35 Броня',
      ammoRefilled: 'Боекомплект пополнен',
      headshot: 'В ГОЛОВУ',
      roundLabel: 'Раунд',
    },
    pwa: {
      installApp: 'Установить на Android',
      installAppCompact: 'Установить',
      installedLabel: 'Установлено на Android',
      installNativeHint: 'Добавить DARKZONE на главный экран Android в полноэкранном режиме',
      installManualHint: 'Инструкция по установке как приложение Android',
      installPc: 'Установить на ПК',
      installPcCompact: 'ПК-приложение',
      installedPcLabel: 'Установлено на ПК',
      installPcNativeHint: 'Установить DARKZONE как отдельное приложение для ПК (Windows / macOS / Linux)',
      installPcManualHint: 'Как установить версию для ПК и управление',
      pcModalTitle: 'Версия для ПК',
      pcStepDesktop: 'Нажмите значок установки (⊕) в адресной строке Chrome или Edge справа и выберите «Установить DARKZONE», чтобы запускать игру как отдельное настольное приложение, или скачайте файл запуска для Windows / Mac.',
      pcActionLine: 'Chrome / Edge ⊕ → Установить DARKZONE → Отдельное окно (F11 Полный экран)',
      pcKeybindsTitle: 'Клавиши ПК',
      pcLauncherTitle: 'Скачать лаунчер для ПК',
      downloadWindows: 'Windows (.bat)',
      downloadMacLinux: 'macOS / Linux (.command)',
      launcherHint: 'Запускает DARKZONE в отдельном полноэкранном окне ПК без вкладок браузера.',
      modalTitle: 'Установка на телефон',
      androidStep: 'Откройте меню браузера Android (три точки сверху справа) и выберите пункт «Установить приложение» или «Добавить на главный экран». Игра запустится на весь экран в альбомном режиме.',
      androidActionLine: 'Chrome ⋮ → Установить приложение → На главный экран',
      iosStep: 'Нажмите «Поделиться» в нижней панели Safari и выберите «На экран «Домой»», чтобы запускать DARKZONE на весь экран.',
      iosActionLine: 'Safari Поделиться → На экран «Домой» → Добавить',
      offlineNotice: 'Офлайн-режим · Локальная игра активна',
      close: 'Понятно',
    },
    lan: {
      title: 'Локальная сеть · LAN 1×1',
      subtitle: 'Играйте вместе с телефона и ПК в одной сети Wi-Fi',
      yourDevice: 'Ваше устройство',
      phone: 'Телефон',
      pc: 'ПК',
      connected: 'Сервер готов',
      connecting: 'Подключение…',
      createRoom: 'Создать комнату',
      openRooms: 'Открытые комнаты',
      noRooms: 'Пока нет комнат. Создайте комнату или введите код.',
      joinBtn: 'Войти',
      joinByCode: 'Подключиться по коду',
      codePlaceholder: 'Код (4821)',
      waitingTitle: 'Ожидание соперника…',
      roomCodeLabel: 'Код комнаты',
      waitingHint: 'Откройте эту же страницу на втором телефоне или ПК и выберите комнату или введите код.',
      shareLink: 'Ссылка для второго устройства',
      copyLink: 'Копировать',
      copied: 'Скопировано',
      wifiHint: 'Адреса в локальной сети Wi-Fi:',
      leaveRoom: 'Закрыть комнату',
      close: 'Закрыть',
      inProgress: 'В бою',
      opponentLeftToast: 'Соперник покинул LAN-комнату',
    },
  },
  en: {
    title: {
      levelShort: 'Lv.',
      openProfileAria: 'Open profile',
      profile: 'Profile',
      stats: 'Stats',
      ranked: 'Ranked',
      rankedSub: '1v1 Duel · Ranks & Elo',
      dust: 'de_dust · 5v5 Bomb',
      dustSub: 'Plant C4 · Sites A & B',
      sideT: 'T · Attack',
      sideCT: 'CT · Defend',
      lan: 'Local Network · LAN 1v1',
      lanSub: 'Phone ↔ PC over Wi-Fi',
      continueMatch: 'Resume Match',
      rangeShort: 'Range',
      killsShort: 'kills',
      training: 'Training',
      trainingSub: 'Range · 8 Bots',
      inventory: 'Inventory',
      visuals: 'Visuals',
      settings: 'Settings',
      soundOff: 'SOUND OFF',
      soundOn: 'SOUND ON',
      hudButtons: 'HUD Buttons',
      fullscreenBtn: 'Fullscreen',
      newYearSeason: 'New Year',
      winterOn: 'Winter ON',
      winterOff: 'Winter OFF',
      platformPc: 'PC',
      platformAndroid: 'Android',
      switchPlatformAria: 'Switch PC / Android mode',
      hintTouch: 'Joystick Move · Swipe Aim · Fire/Aim Right · Customize Buttons in Settings',
      hintPc: 'WASD Move · Shift Sprint · C/Ctrl Crouch · Q/Wheel Switch · LMB/RMB Fire/Aim · F Inspect · Enter Start',
    },
    modals: {
      closeWindow: 'Close window',
      profileTitle: 'Player Profile',
      statsTitle: 'Ranked Statistics',
      inventoryTitle: 'Inventory: Knife & Gloves',
      visualsTitle: 'Visuals & Graphics',
      callsign: 'Callsign',
      levelFull: 'Level',
      changeCallsign: 'Change callsign',
      save: 'Save',
      resetHint: 'Reset returns rating to',
      resetElo: 'Reset ELO',
      currentElo: 'Current ELO',
      bestElo: 'Best ELO',
      winRate: 'Win Rate',
      streak: 'Streak',
      rank: 'Rank',
      winLoss: 'Wins / Losses',
      opponent: 'Opponent',
      kills: 'Kills',
      headshots: 'Headshots',
      accuracy: 'Accuracy',
      knifeModelLabel: 'Equipped Knife (Menu & In-Game)',
      knifeSkinLabel: 'Blade Finish (Menu & In-Game)',
      gloveSkinLabel: 'Tactical Gloves (Menu & In-Game)',
      akSkinLabel: 'AK-47 / AKR Skin (Menu & In-Game)',
      awpSkinLabel: 'AWM Skin (Menu & In-Game)',
      showcaseLabel: '3D Showcase',
      showcaseKnife: 'Knife',
      showcaseGloves: 'Gloves',
      showcaseAk: 'AKR',
      showcaseAwp: 'AWM',
      startingWeaponLabel: 'Starting Weapon (1–6)',
      graphicsQuality: 'Graphics Quality',
      high: 'High',
      medium: 'Medium',
      dynamicShadows: 'Dynamic Shadows',
      fov: 'Field of View (FOV)',
      done: 'Done',
    },
    settings: {
      title: 'Settings',
      closeAria: 'Close settings',
      languageLabel: 'Language / Язык',
      controlModeLabel: 'Control Mode',
      modePc: 'PC',
      modeAuto: 'Auto',
      modeAndroid: 'Android',
      touchAllScale: 'All Buttons Scale (Android)',
      touchCustomizeEach: 'Customize Each Button Size',
      landscapeLock: 'Landscape Screen (Phone)',
      graphicsQuality: 'Graphics Quality',
      high: 'High',
      medium: 'Medium',
      shadows: 'Dynamic Shadows',
      fov: 'Field of View (FOV)',
      sensitivity: 'Aim Sensitivity',
      volume: 'Sound Volume',
      muted: 'Muted',
      fullscreen: 'Toggle Fullscreen',
      newYearSeason: 'New Year Season (snow & trees)',
      crosshairSection: 'Crosshair Customization',
      crosshairStyle: 'Style',
      crosshairStyleCross: 'Cross',
      crosshairStyleCrossDot: 'Cross + Dot',
      crosshairStyleDot: 'Dot',
      crosshairStyleTShape: 'T-Shape',
      crosshairColor: 'Color',
      crosshairSize: 'Line Length',
      crosshairThickness: 'Thickness',
      crosshairGap: 'Center Gap',
      crosshairOutline: 'Outline',
      crosshairDynamic: 'Dynamic Spread',
      crosshairReset: 'Reset',
      pcControlsSection: 'PC Controls',
      pcControlsHint: 'WASD move · Shift sprint · C/Ctrl crouch · 1–6 / Q / Wheel weapons · R reload · F inspect · E bomb C4 · Tab scoreboard',
      invertY: 'Invert Mouse Y-Axis',
      showFps: 'Show FPS Counter',
      done: 'Done',
    },
    hud: {
      reloading: 'Reloading',
      training: 'Training',
      trainingHint: 'Range · [K] Respawn Bots',
      bots: 'Bots',
      kills: 'Kills',
      accuracy: 'Accuracy',
      headshots: 'Headshots',
      rankedRound: 'Ranked · R',
      lanRound: 'LAN 1v1 · R',
      bombRound: 'de_dust · R',
      bombPlanted: 'BOMB',
      holdPlant: 'Hold [E] — Plant C4 on Site',
      holdDefuse: 'Hold [E] — Defuse C4',
      planting: 'Planting C4…',
      defusing: 'Defusing C4…',
      spectating: 'Spectating Teammates',
      phoneTag: 'Phone',
      pcTag: 'PC',
      toRounds: 'to',
      elo: 'Elo',
      eloUnit: 'Elo',
      unmuteAria: 'Unmute',
      muteAria: 'Mute',
      fullscreenAria: 'Fullscreen',
      restartAria: 'Restart',
      restartTitle: 'Restart match (G)',
      pauseAria: 'Pause',
      armor: 'Armor',
      crouched: 'CROUCH',
      inspectKey: '[F] Inspect',
      pointerLockHint: 'Click arena to lock mouse · [TAB] Scoreboard',
      scoreboardTitle: 'Match Scoreboard · PC',
      scoreboardTime: 'Time',
      scoreboardKills: 'Kills',
      scoreboardHeadshots: 'Headshots',
      scoreboardAccuracy: 'Accuracy',
      scoreboardScore: 'Score',
      scoreboardHoldHint: 'Hold TAB during match',
    },
    pause: {
      trainingPaused: 'Training — Paused',
      rankedPaused: 'Ranked — Paused',
      rankedVictory: 'Ranked Victory!',
      rankedDefeat: 'Ranked Defeat',
      bombPaused: 'de_dust 5v5 — Paused',
      bombVictory: 'Victory on de_dust!',
      bombDefeat: 'Defeat on de_dust',
      lanPaused: 'LAN Match — Paused',
      lanVictory: 'LAN 1v1 Victory!',
      lanDefeat: 'LAN 1v1 Defeat',
      lanLobbyReturn: 'New LAN Match',
      trainingDesc: 'Shooting Range · Passive bots · [K] Respawn Bots',
      scoreLabel: 'Score',
      kills: 'Kills',
      headshots: 'Headshots',
      accuracy: 'Accuracy',
      eloRank: 'Elo Rating',
      eloUnit: 'Elo',
      rounds: 'Rounds',
      wl: 'W / L',
      resumeTraining: 'Resume Training',
      resumeMatch: 'Resume Match',
      nextMatch: 'Next Match',
      respawnBots: 'Respawn Bots',
      restart: 'Restart Match',
      settings: 'Settings',
      androidButtons: 'Android Buttons',
      switchToPc: 'Switch to PC',
      switchToAndroid: 'Android Mode',
      pythonCode: 'Python Source',
      mainMenu: 'Main Menu',
      knifeLabel: 'Knife',
      glovesLabel: 'Gloves',
    },
    touch: {
      fire: 'Fire',
      slash: 'Slash',
      heavy: 'Heavy',
      aim: 'Aim',
      heavyAria: 'Heavy Slash',
      aimAria: 'Aim',
      jump: 'Jump',
      jumpAria: 'Jump',
      crouch: 'Crouch',
      crouchAria: 'Crouch',
      reload: 'Reload',
      reloadAria: 'Reload',
      inspect: 'Insp.',
      inspectAria: 'Inspect Weapon',
      selectWeaponPrefix: 'Select',
      buttonSizeAria: 'Button Size',
      bombPlant: 'PLANT',
      bombDefuse: 'DEFUSE',
    },
    editor: {
      title: 'Android Buttons',
      subtitle: 'Drag or tap a button',
      expandAria: 'Expand panel',
      collapseAria: 'Collapse panel',
      reset: 'Reset',
      save: 'Save',
      sizeSuffix: 'size',
      allButtons: 'All Buttons',
      opacityShort: 'Op.',
      dragPrefix: 'Drag button:',
      decreaseSelectedAria: 'Decrease selected button',
      increaseSelectedAria: 'Increase selected button',
      selectedSliderAria: 'Selected button scale slider',
      decreaseAllAria: 'Decrease all buttons',
      increaseAllAria: 'Increase all buttons',
      allSliderAria: 'All buttons scale slider',
      opacitySliderAria: 'Touch buttons opacity',
    },
    python: {
      install: 'Install:',
      run: 'Run:',
      copied: 'Copied',
      copy: 'Copy',
      download: 'Download .py',
      closeAria: 'Close code window',
    },
    engine: {
      botsRespawned: 'Range bots respawned',
      trainingBanner: 'Training — Passive Bots',
      roundLost: 'Round lost',
      roundWon: 'Round',
      roundVerb: 'won!',
      supplyPickup: '+40 HP · +35 Armor',
      ammoRefilled: 'Ammo refilled',
      headshot: 'HEADSHOT',
      roundLabel: 'Round',
    },
    pwa: {
      installApp: 'Install Android App',
      installAppCompact: 'Install App',
      installedLabel: 'Installed on Android',
      installNativeHint: 'Install DARKZONE as a fullscreen Android app',
      installManualHint: 'How to install DARKZONE as a mobile app',
      installPc: 'Install PC App',
      installPcCompact: 'PC App',
      installedPcLabel: 'Installed on PC',
      installPcNativeHint: 'Install DARKZONE as a standalone Desktop App (Windows / macOS / Linux)',
      installPcManualHint: 'Desktop installation guide & PC controls',
      pcModalTitle: 'PC Desktop Version',
      pcStepDesktop: 'Click the Install icon (⊕) in Chrome or Edge to install DARKZONE as a desktop app, or download the standalone PC launcher below for Windows / macOS / Linux.',
      pcActionLine: 'Chrome / Edge ⊕ → Install DARKZONE → Standalone Window (F11 Fullscreen)',
      pcKeybindsTitle: 'PC Keybindings',
      pcLauncherTitle: 'Download PC Launcher',
      downloadWindows: 'Windows (.bat)',
      downloadMacLinux: 'macOS / Linux (.command)',
      launcherHint: 'Opens DARKZONE in a dedicated borderless PC game window.',
      modalTitle: 'Install on Phone',
      androidStep: 'Open the Android browser menu (top-right three dots) and tap "Install app" or "Add to Home screen" for fullscreen landscape gameplay.',
      androidActionLine: 'Chrome ⋮ → Install app → Home screen',
      iosStep: 'Tap Share in Safari and select "Add to Home Screen" to launch DARKZONE fullscreen.',
      iosActionLine: 'Safari Share → Add to Home Screen → Add',
      offlineNotice: 'Offline mode · Local arena active',
      close: 'Got it',
    },
    lan: {
      title: 'Local Network · LAN 1v1',
      subtitle: 'Play Phone vs PC seamlessly on the same Wi-Fi network',
      yourDevice: 'Your Device',
      phone: 'Phone',
      pc: 'PC',
      connected: 'Server Ready',
      connecting: 'Connecting…',
      createRoom: 'Create Room',
      openRooms: 'Open Rooms',
      noRooms: 'No rooms yet. Create a room or enter a room code.',
      joinBtn: 'Join',
      joinByCode: 'Join by Code',
      codePlaceholder: 'Code (4821)',
      waitingTitle: 'Waiting for opponent…',
      roomCodeLabel: 'Room Code',
      waitingHint: 'Open this page on a second phone or PC and join this room or enter the code.',
      shareLink: 'Invite Link for Second Device',
      copyLink: 'Copy',
      copied: 'Copied',
      wifiHint: 'Local Wi-Fi addresses:',
      leaveRoom: 'Close Room',
      close: 'Close',
      inProgress: 'In Match',
      opponentLeftToast: 'Opponent left the LAN room',
    },
  },
};
