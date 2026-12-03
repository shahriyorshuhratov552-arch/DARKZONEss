import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bomb, Maximize2, Monitor, SlidersHorizontal, Smartphone, Snowflake, Wifi } from 'lucide-react';
import { getGloveSkinText, getKnifeDisplayName, getWeaponDisplayName, UI_TEXT } from '../game/i18n';
import { getEloRank, getPlayerLevel, mapRotatedPointerDelta } from '../game/rules';
import type {
  BombSide,
  CareerStats,
  DuelHudState,
  GameMode,
  GameSettings,
  GloveSkinId,
  KnifeSkinId,
  SavedActiveMatch,
  ShowcaseKnifeModel,
  ShowcaseMode,
  WeaponId,
  WeaponSkinLoadout,
} from '../game/types';
import { PWAInstallButton } from './PwaUi';
import { TitleModals, type TitleDrawerTab } from './TitleModals';

interface TitleScreenProps {
  mode: GameMode;
  selectedWeapon: WeaponId;
  duel: DuelHudState;
  career: CareerStats;
  callsign: string;
  knifeModel: ShowcaseKnifeModel;
  knifeSkin: KnifeSkinId;
  gloveSkin: GloveSkinId;
  weaponSkins: WeaponSkinLoadout;
  showcaseMode: ShowcaseMode;
  settings: GameSettings;
  muted: boolean;
  savedMatch: SavedActiveMatch | null;
  onSelectMode: (m: GameMode) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onChangeCallsign: (next: string) => void;
  onChangeKnifeLoadout: (model: ShowcaseKnifeModel, skin: KnifeSkinId) => void;
  onChangeGloveSkin: (skin: GloveSkinId) => void;
  onChangeWeaponSkins: (next: WeaponSkinLoadout) => void;
  onChangeShowcaseMode: (mode: ShowcaseMode) => void;
  onChangeSettings: (next: GameSettings) => void;
  onResetDuelElo: () => void;
  onStart: () => void;
  onStartMode: (m: GameMode) => void;
  bombSide: BombSide;
  onSelectBombSide: (side: BombSide) => void;
  onStartBomb: (side: BombSide) => void;
  onContinueSavedMatch: () => void;
  onDragShowcase: (dx: number, dy: number) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenHudEditor: () => void;
  onOpenLan: () => void;
  onToggleFullscreen: () => void;
  onToggleControlMode: () => void;
  modalOpen: boolean;
  touchActive: boolean;
  rotatedLandscape: boolean;
  compactLandscape: boolean;
}

export function TitleScreen({
  mode,
  selectedWeapon,
  duel,
  career,
  callsign,
  knifeModel,
  knifeSkin,
  gloveSkin,
  weaponSkins,
  showcaseMode,
  settings,
  muted,
  savedMatch,
  onSelectMode,
  onSelectWeapon,
  onChangeCallsign,
  onChangeKnifeLoadout,
  onChangeGloveSkin,
  onChangeWeaponSkins,
  onChangeShowcaseMode,
  onChangeSettings,
  onResetDuelElo,
  onStart,
  onStartMode,
  bombSide,
  onSelectBombSide,
  onStartBomb,
  onContinueSavedMatch,
  onDragShowcase,
  onToggleMute,
  onOpenSettings,
  onOpenHudEditor,
  onOpenLan,
  onToggleFullscreen,
  onToggleControlMode,
  modalOpen,
  touchActive,
  rotatedLandscape,
  compactLandscape,
}: TitleScreenProps) {
  const [drawerTab, setDrawerTab] = useState<TitleDrawerTab | null>(null);
  const draggingRef = useRef(false);
  const lastPtrRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const anyModalOpen = modalOpen || drawerTab !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyModalOpen) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyModalOpen, onStart]);

  const rank = getEloRank(duel.playerElo);
  const level = getPlayerLevel(duel.playerElo, duel.wins);
  const weaponLabel = getWeaponDisplayName(selectedWeapon, knifeModel, settings.language, selectedWeapon === 'sniper');
  const t = UI_TEXT[settings.language].title;
  const modalsT = UI_TEXT[settings.language].modals;
  const gloveName = getGloveSkinText(gloveSkin, settings.language).name;
  const knifeName = getKnifeDisplayName(knifeModel, settings.language);

  const compact = compactLandscape || rotatedLandscape;

  return (
    <div
      className={`fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto select-none px-4 sm:px-8 md:px-12 lg:px-16 ${
        compact ? 'gap-1 py-2' : 'gap-2 py-3 sm:py-4 lg:py-5'
      }`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          draggingRef.current = true;
          lastPtrRef.current = { x: e.clientX, y: e.clientY };
        }
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const rawDx = e.clientX - lastPtrRef.current.x;
        const rawDy = e.clientY - lastPtrRef.current.y;
        lastPtrRef.current = { x: e.clientX, y: e.clientY };
        const mapped = mapRotatedPointerDelta(rawDx, rawDy, rotatedLandscape);
        onDragShowcase(mapped.dx, mapped.dy);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    >
      {/* Top Header Row: Left Brand Wordmark + Right Player Profile */}
      <div className="flex items-start justify-between gap-2 sm:gap-6 pointer-events-none">
        <div className="pointer-events-auto shrink-0">
          <h1
            className={`font-display font-bold tracking-[0.06em] uppercase text-stone-100 leading-none ${
              compact ? 'text-2xl' : 'text-2xl sm:text-4xl lg:text-5xl'
            }`}
          >
            DARKZONE
          </h1>
        </div>

        {/* Top-Right Player Identity + Profile / Stats */}
        <div
          className={`flex flex-col items-end pointer-events-auto min-w-0 ${
            compact ? 'gap-1' : 'gap-1.5 sm:gap-2'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="text-right min-w-0">
              <div
                className={`font-display font-bold tracking-wide uppercase text-stone-100 leading-none truncate max-w-[140px] sm:max-w-none ${
                  compact ? 'text-sm' : 'text-sm sm:text-2xl'
                }`}
              >
                {callsign}
              </div>
              <div className="mt-0.5 sm:mt-1 font-mono-hud text-[10px] sm:text-[11px] uppercase tracking-wider text-stone-300 tabular-nums whitespace-nowrap">
                {t.levelShort} {level} · {duel.playerElo} ELO
              </div>
            </div>
            <button
              type="button"
              aria-label={t.openProfileAria}
              onClick={() => setDrawerTab('profile')}
              className={`rounded-sm bg-[#0d0e13] border border-amber-400/60 hover:border-amber-300 flex items-center justify-center font-display font-bold text-amber-400 transition-colors shrink-0 cursor-pointer ${
                compact ? 'w-8 h-8 text-base' : 'w-9 h-9 sm:w-11 sm:h-11 text-lg sm:text-2xl'
              }`}
            >
              ?
            </button>
          </div>

          <div className="flex flex-wrap justify-end items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="quick-platform-toggle"
              aria-label={t.switchPlatformAria}
              aria-pressed={!touchActive}
              onClick={onToggleControlMode}
              className={`px-2 sm:px-3 rounded-sm border text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                compact ? 'py-0.5' : 'py-1 sm:py-1.5'
              } ${
                !touchActive
                  ? 'bg-[#0e1926]/95 border-sky-400/65 text-sky-200 hover:border-sky-300'
                  : 'bg-[#1b150c]/95 border-amber-400/65 text-amber-200 hover:border-amber-300'
              }`}
            >
              {!touchActive ? (
                <>
                  <Monitor className="w-3 h-3 text-sky-300 shrink-0" />
                  <span>{t.platformPc}</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>{t.platformAndroid}</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="newyear-toggle"
              aria-pressed={settings.newYearSeason}
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  newYearSeason: !settings.newYearSeason,
                })
              }
              className={`px-2 sm:px-3 rounded-sm border text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                compact ? 'py-0.5' : 'py-1 sm:py-1.5'
              } ${
                settings.newYearSeason
                  ? 'bg-[#0e1b29]/95 border-sky-400/65 text-sky-200 hover:border-sky-300'
                  : 'bg-[#0d0e13]/92 border-white/14 text-stone-400 hover:text-stone-200'
              }`}
            >
              <Snowflake className="w-3 h-3 text-sky-400 shrink-0" />
              <span>{settings.newYearSeason ? t.winterOn : t.winterOff}</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('profile')}
              className={`px-2.5 sm:px-4 rounded-sm bg-[#0d0e13]/92 hover:bg-[#171922] border border-white/14 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'py-0.5' : 'py-1 sm:py-1.5'
              }`}
            >
              {t.profile}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('stats')}
              className={`px-2.5 sm:px-4 rounded-sm bg-[#0d0e13]/92 hover:bg-[#171922] border border-white/14 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'py-0.5' : 'py-1 sm:py-1.5'
              }`}
            >
              {t.stats}
            </button>
          </div>
        </div>
      </div>

      {/* Left Vertical Navigation Column (clear center-right for spinning 3D knife, or lower half on narrow panes) */}
      <div
        className={`w-full flex flex-col pointer-events-auto ${
          compact
            ? 'my-auto max-w-[255px] gap-1'
            : 'mt-auto mb-1 sm:my-auto max-w-[270px] sm:max-w-[332px] gap-1.5 sm:gap-2'
        }`}
      >
        {/* 1. Featured Hazard-Striped Rating Card */}
        <button
          type="button"
          data-start="true"
          data-mode-duel="true"
          onClick={() => {
            onSelectMode('duel');
            onStartMode('duel');
          }}
          className={`w-full rounded-sm hazard-rating-bg border transition-colors cursor-pointer flex items-center justify-between gap-3 text-left ${
            compact ? 'py-1.5 px-3' : 'py-2.5 px-3.5'
          } ${
            mode === 'duel'
              ? 'border-amber-400/85'
              : 'border-amber-500/45 hover:border-amber-400'
          }`}
        >
          <div>
            <div
              className={`font-display font-bold tracking-wider uppercase text-white leading-none hud-text-shadow ${
                compact ? 'text-lg' : 'text-2xl'
              }`}
            >
              {t.ranked}
            </div>
            <div
              className={`text-[10px] font-semibold uppercase tracking-wider text-stone-200 hud-text-shadow ${
                compact ? 'mt-0.5' : 'mt-1'
              }`}
            >
              {t.rankedSub}
            </div>
          </div>
          <span
            className={`rounded-sm bg-black/55 border border-white/15 flex items-center justify-center text-white shrink-0 ${
              compact ? 'w-7 h-7' : 'w-8 h-8'
            }`}
          >
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>

        {/* Quiet status readout line (zero pills, zero decorative dots) */}
        <div
          className={`px-1 font-mono-hud uppercase tracking-wider text-stone-300 tabular-nums ${
            compact ? 'py-0 text-[10px]' : 'py-0 text-[11px]'
          }`}
        >
          {duel.playerElo} ELO · {rank.label} · {weaponLabel}
        </div>

        {savedMatch && (
          <button
            type="button"
            data-continue="true"
            onClick={onContinueSavedMatch}
            className={`w-full rounded-sm bg-[#121826]/95 hover:bg-[#192236] border border-sky-400/65 hover:border-sky-300 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              compact ? 'py-1 px-3' : 'py-2 px-3.5'
            }`}
          >
            <span
              className={`font-display font-bold tracking-wider uppercase text-sky-300 ${
                compact ? 'text-sm' : 'text-base'
              }`}
            >
              {t.continueMatch}
            </span>
            <span className="text-[10px] font-mono-hud uppercase tracking-wider text-stone-200 whitespace-nowrap shrink-0">
              {savedMatch.mode === 'duel'
                ? `${t.ranked} · ${savedMatch.duelPlayerRounds}:${savedMatch.duelEnemyRounds}`
                : `${t.rangeShort} · ${savedMatch.kills} ${t.killsShort}`}
            </span>
          </button>
        )}

        {/* 2. Classic de_dust 5v5 Bomb Defusal Card + T/CT Side Selector */}
        <div
          className={`w-full rounded-sm border transition-colors ${
            mode === 'bomb'
              ? 'bg-[#1c150c]/95 border-amber-400/85'
              : 'bg-[#16120c]/92 border-amber-500/45 hover:border-amber-400/75'
          } ${compact ? 'p-1.5' : 'p-2.5'}`}
        >
          <button
            type="button"
            data-testid="dust-open-btn"
            onClick={() => onStartBomb(bombSide)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Bomb className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div
                  className={`font-display font-bold tracking-wider uppercase text-amber-200 leading-none truncate ${
                    compact ? 'text-sm' : 'text-lg'
                  }`}
                >
                  {t.dust}
                </div>
                {!compact && (
                  <div className="text-[10px] font-mono-hud uppercase tracking-wider text-amber-400/85 mt-0.5 truncate">
                    {t.dustSub}
                  </div>
                )}
              </div>
            </div>
            <span className="rounded-sm bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-mono-hud font-bold uppercase text-amber-300 shrink-0">
              5×5
            </span>
          </button>
          <div className={`grid grid-cols-2 gap-1 ${compact ? 'mt-1' : 'mt-1.5'}`}>
            <button
              type="button"
              data-testid="dust-side-t"
              onClick={() => onSelectBombSide('t')}
              className={`rounded-sm border text-[10px] font-mono-hud font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                compact ? 'py-0.5 px-1.5' : 'py-1 px-2'
              } ${
                bombSide === 't'
                  ? 'bg-amber-500 text-stone-950 border-amber-300'
                  : 'bg-black/40 text-stone-300 border-white/12 hover:border-amber-400/50'
              }`}
            >
              {t.sideT}
            </button>
            <button
              type="button"
              data-testid="dust-side-ct"
              onClick={() => onSelectBombSide('ct')}
              className={`rounded-sm border text-[10px] font-mono-hud font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                compact ? 'py-0.5 px-1.5' : 'py-1 px-2'
              } ${
                bombSide === 'ct'
                  ? 'bg-sky-400 text-stone-950 border-sky-200'
                  : 'bg-black/40 text-stone-300 border-white/12 hover:border-sky-400/50'
              }`}
            >
              {t.sideCT}
            </button>
          </div>
        </div>

        {/* 3. Local Network LAN 1v1 & Training Range */}
        <div className={`grid grid-cols-2 ${compact ? 'gap-1.5' : 'gap-2'}`}>
          <button
            type="button"
            data-testid="lan-open-btn"
            onClick={onOpenLan}
            className={`w-full rounded-sm bg-[#0d161d]/95 hover:bg-[#13212c] border border-cyan-400/55 hover:border-cyan-300 transition-colors cursor-pointer flex items-center gap-1.5 text-left ${
              compact ? 'py-1.5 px-2.5' : 'py-2 px-3'
            }`}
          >
            <Wifi className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <div
                className={`font-display font-bold tracking-wider uppercase text-cyan-200 leading-none truncate ${
                  compact ? 'text-xs' : 'text-sm'
                }`}
              >
                LAN 1×1
              </div>
              {!compact && (
                <div className="text-[9px] font-mono-hud uppercase tracking-wider text-cyan-400/80 mt-0.5 truncate">
                  Wi-Fi
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectMode('training');
              onStartMode('training');
            }}
            className={`w-full rounded-sm border transition-colors cursor-pointer flex items-center justify-between gap-1 text-left ${
              compact ? 'py-1.5 px-2.5' : 'py-2 px-3'
            } ${
              mode === 'training'
                ? 'bg-[#101c17]/95 border-emerald-400/80 text-stone-100'
                : 'bg-[#0e1015]/92 border-white/12 text-stone-200 hover:border-emerald-400/50 hover:bg-[#14171f]'
            }`}
          >
            <div className="min-w-0">
              <div
                className={`font-display font-bold tracking-wider uppercase leading-none truncate ${
                  compact ? 'text-xs' : 'text-sm'
                }`}
              >
                {t.training}
              </div>
              {!compact && (
                <div className="text-[9px] font-mono-hud uppercase tracking-wider text-emerald-400/90 mt-0.5 truncate">
                  {t.trainingSub}
                </div>
              )}
            </div>
          </button>
        </div>

        {/* 4. Inventory (Weapons + Rotating Knife Model & Skin & Gloves) */}
        <button
          type="button"
          onClick={() => setDrawerTab('inventory')}
          className={`w-full rounded-sm bg-[#0e1015]/92 hover:bg-[#161922] border border-white/12 hover:border-white/25 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
            compact ? 'py-1.5 px-3' : 'py-2.5 px-3.5'
          }`}
        >
          <span
            className={`font-display font-bold tracking-wider uppercase text-stone-200 ${
              compact ? 'text-sm' : 'text-base'
            }`}
          >
            {t.inventory}
          </span>
          <span className="text-[10px] font-mono-hud uppercase tracking-wider text-amber-300 whitespace-nowrap shrink-0 truncate max-w-[140px] sm:max-w-[170px]">
            {knifeName} · {gloveName}
          </span>
        </button>

        {/* 5. Visuals & Settings */}
        <div className={`grid grid-cols-2 ${compact ? 'gap-1.5' : 'gap-2'}`}>
          <button
            type="button"
            onClick={() => setDrawerTab('visuals')}
            className={`w-full rounded-sm bg-[#0e1015]/92 hover:bg-[#161922] border border-white/12 hover:border-white/25 text-left font-display font-bold tracking-wider uppercase text-stone-200 transition-colors cursor-pointer ${
              compact ? 'py-1.5 px-3 text-sm' : 'py-2 px-3.5 text-base'
            }`}
          >
            {t.visuals}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className={`w-full rounded-sm bg-[#0e1015]/92 hover:bg-[#161922] border border-white/12 hover:border-white/25 text-left font-display font-bold tracking-wider uppercase text-stone-200 transition-colors cursor-pointer ${
              compact ? 'py-1.5 px-3 text-sm' : 'py-2 px-3.5 text-base'
            }`}
          >
            {t.settings}
          </button>
        </div>

        {/* 6. Quick Actions: PC Desktop Install + Fullscreen OR Android HUD Buttons + Mobile Install */}
        <div className="grid grid-cols-2 gap-1.5">
          {touchActive ? (
            <>
              <button
                type="button"
                data-testid="title-hud-editor-btn"
                onClick={onOpenHudEditor}
                className={`rounded-sm bg-[#0e1015]/92 hover:bg-[#161922] border border-amber-400/45 text-amber-300 flex items-center justify-center gap-1.5 font-display font-bold tracking-wider uppercase transition-colors cursor-pointer ${
                  compact ? 'py-1.5 px-2.5 text-xs' : 'py-2 px-3 text-sm'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.hudButtons}</span>
              </button>
              <PWAInstallButton language={settings.language} compact={compact} />
            </>
          ) : (
            <>
              <PWAInstallButton language={settings.language} compact={compact} isDesktop />
              <button
                type="button"
                data-testid="pc-fullscreen-btn"
                onClick={onToggleFullscreen}
                className={`rounded-sm bg-[#0e1015]/92 hover:bg-[#161922] border border-white/15 hover:border-sky-400/50 text-stone-200 flex items-center justify-center gap-1.5 font-display font-bold tracking-wider uppercase transition-colors cursor-pointer ${
                  compact ? 'py-1.5 px-2.5 text-xs' : 'py-2 px-2.5 text-xs'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="truncate">{t.fullscreenBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom Footer Row: Audio Vinyl Disc | Quiet Hint | Watermark */}
      <div className="flex flex-wrap items-end justify-between gap-4 pointer-events-none">
        {/* Bottom-Left Audio Disc */}
        <button
          type="button"
          onClick={onToggleMute}
          className="flex items-center gap-3 pointer-events-auto text-left group cursor-pointer"
        >
          <span
            className={`relative rounded-full bg-[#11131a] border border-amber-400/50 flex items-center justify-center shrink-0 ${
              compact ? 'w-8 h-8' : 'w-10 h-10'
            }`}
          >
            <span
              className={`rounded-full border-2 border-dashed border-amber-400/80 flex items-center justify-center ${
                compact ? 'w-5 h-5' : 'w-7 h-7'
              } ${muted ? '' : 'animate-vinyl-spin'}`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            </span>
          </span>
          <span>
            <span className="block text-[10px] font-mono-hud uppercase tracking-wider text-amber-400">
              {muted ? t.soundOff : t.soundOn}
            </span>
            <span className="block text-xs font-semibold text-stone-200 group-hover:text-white">
              Darkzone Tactical
            </span>
          </span>
        </button>

        {/* Bottom-Center Flat Control Hint */}
        <p className="hidden sm:block text-[11px] text-stone-400 tracking-wide hud-text-shadow">
          {touchActive ? t.hintTouch : t.hintPc}
        </p>

        {/* Bottom-Right Showcase Switcher & Quiet Watermark */}
        <div className="flex flex-col items-end gap-2 pointer-events-none">
          <div className="flex flex-wrap justify-end items-center gap-1 pointer-events-auto">
            {(['knife', 'gloves', 'ak47', 'sniper'] as const).map((modeId) => {
              const active = showcaseMode === modeId;
              const label =
                modeId === 'knife'
                  ? modalsT.showcaseKnife
                  : modeId === 'gloves'
                    ? modalsT.showcaseGloves
                    : modeId === 'ak47'
                      ? modalsT.showcaseAk
                      : modalsT.showcaseAwp;
              return (
                <button
                  key={modeId}
                  type="button"
                  data-showcase-mode={modeId}
                  onClick={() => onChangeShowcaseMode(modeId)}
                  className={`px-2 py-1 rounded-sm border text-[10px] font-mono-hud uppercase tracking-wider transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold'
                      : 'bg-[#0e1015]/90 text-stone-300 border-white/15 hover:border-white/30'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <span className="text-[10px] font-mono-hud uppercase tracking-widest text-stone-500">
            3D TACTICAL ARENA
          </span>
        </div>
      </div>

      {drawerTab && (
        <TitleModals
          activeTab={drawerTab}
          callsign={callsign}
          duel={duel}
          career={career}
          selectedWeapon={selectedWeapon}
          knifeModel={knifeModel}
          knifeSkin={knifeSkin}
          gloveSkin={gloveSkin}
          weaponSkins={weaponSkins}
          showcaseMode={showcaseMode}
          settings={settings}
          onChangeCallsign={onChangeCallsign}
          onResetDuelElo={onResetDuelElo}
          onSelectWeapon={onSelectWeapon}
          onChangeKnifeLoadout={onChangeKnifeLoadout}
          onChangeGloveSkin={onChangeGloveSkin}
          onChangeWeaponSkins={onChangeWeaponSkins}
          onChangeShowcaseMode={onChangeShowcaseMode}
          onChangeSettings={onChangeSettings}
          onClose={() => setDrawerTab(null)}
        />
      )}
    </div>
  );
}
