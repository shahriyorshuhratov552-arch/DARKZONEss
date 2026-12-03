import { Volume2, VolumeX, Pause, Maximize2, RotateCcw, Bomb } from 'lucide-react';
import { getWeaponDisplayName, getWeaponRole, UI_TEXT } from '../game/i18n';
import { calculateAccuracy, WEAPON_ORDER, WEAPONS } from '../game/rules';
import type {
  CrosshairSettings,
  HudSnapshot,
  KillFeedTeam,
  Language,
  WeaponId,
} from '../game/types';
import { CrosshairGraphic } from './CrosshairGraphic';

function killFeedTeamColor(team: KillFeedTeam): string {
  switch (team) {
    case 't':
      return 'text-amber-400';
    case 'ct':
      return 'text-sky-400';
    case 'ally':
      return 'text-emerald-400';
    case 'enemy':
      return 'text-rose-400';
  }
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function compassArrow(relAngle: number): string {
  const deg = (relAngle * 180) / Math.PI;
  if (Math.abs(deg) <= 24) return '↑';
  if (deg > 24 && deg <= 68) return '↗';
  if (deg > 68 && deg <= 115) return '→';
  if (deg > 115) return '↘';
  if (deg < -24 && deg >= -68) return '↖';
  if (deg < -68 && deg >= -115) return '←';
  return '↙';
}

interface GameHudProps {
  hud: HudSnapshot;
  callsign: string;
  showFps: boolean;
  crosshair: CrosshairSettings;
  language: Language;
  muted: boolean;
  touchActive: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
  onToggleFullscreen: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onInspect: () => void;
}

export function GameHud({
  hud,
  callsign,
  showFps,
  crosshair,
  language,
  muted,
  touchActive,
  onToggleMute,
  onRestart,
  onPause,
  onToggleFullscreen,
  onSelectWeapon,
  onInspect,
}: GameHudProps) {
  const spec = WEAPONS[hud.activeWeapon];
  const weaponAmmo = hud.ammo[hud.activeWeapon];
  const dynamicSpreadPx = Math.round(Math.min(26, Math.max(0, (hud.crosshairSpread - 0.015) * 320)));
  const sniperZoomed = hud.activeWeapon === 'sniper' && hud.isAiming && !hud.isReloading;
  const accuracy = calculateAccuracy(hud.shotsHit, hud.shotsFired);
  const t = UI_TEXT[language].hud;
  const activeWeaponName = getWeaponDisplayName(hud.activeWeapon, hud.knifeModel, language);
  const activeWeaponRole = getWeaponRole(hud.activeWeapon, hud.knifeModel, language);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral damage & low HP vignette */}
      {(hud.damageFlash > 0.02 || hud.hp <= 25) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 52%, rgba(185, 28, 28, ${Math.min(
              0.68,
              Math.max(hud.damageFlash * 0.55, hud.hp <= 25 ? 0.28 : 0),
            )}) 100%)`,
          }}
        />
      )}

      {/* Sniper Scope Overlay when ADS with Sniper Rifle */}
      {sniperZoomed ? (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 27%, rgba(5, 7, 10, 0.96) 33%)',
            }}
          />
          <svg
            viewBox="0 0 200 200"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[54vmin] h-[54vmin] text-stone-900"
          >
            <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
            <line x1="0" y1="100" x2="88" y2="100" stroke="#111" strokeWidth="1.4" />
            <line x1="112" y1="100" x2="200" y2="100" stroke="#111" strokeWidth="1.4" />
            <line x1="100" y1="0" x2="100" y2="88" stroke="#111" strokeWidth="1.4" />
            <line x1="100" y1="112" x2="100" y2="200" stroke="#111" strokeWidth="1.4" />
            <line x1="88" y1="100" x2="112" y2="100" stroke="#ef4444" strokeWidth="0.9" />
            <line x1="100" y1="88" x2="100" y2="112" stroke="#ef4444" strokeWidth="0.9" />
            <circle cx="100" cy="100" r="1.6" fill="#ef4444" />
          </svg>
        </div>
      ) : (
        /* Dynamic Center Crosshair */
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <CrosshairGraphic
              crosshair={crosshair}
              spreadPx={dynamicSpreadPx}
              className="w-24 h-24"
            />

            {/* Hitmarker X */}
            {hud.hitMarker > 0.05 && (
              <svg
                viewBox="0 0 32 32"
                className="absolute w-7 h-7 text-amber-400"
                style={{ opacity: hud.hitMarker }}
              >
                <line x1="6" y1="6" x2="12" y2="12" stroke="currentColor" strokeWidth="2.4" />
                <line x1="26" y1="6" x2="20" y2="12" stroke="currentColor" strokeWidth="2.4" />
                <line x1="6" y1="26" x2="12" y2="20" stroke="currentColor" strokeWidth="2.4" />
                <line x1="26" y1="26" x2="20" y2="20" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            )}

            {/* Reload radial indicator near gaze */}
            {hud.isReloading && (
              <div className="absolute -bottom-6 text-[11px] font-semibold text-amber-400 hud-text-shadow whitespace-nowrap">
                {t.reloading} {Math.round(hud.reloadProgress * 100)}%
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top-Left Cluster: Training Range OR Duel 1v1 Scoreboard */}
      {hud.mode === 'training' ? (
        <div
          className={`fixed flex items-center rounded bg-[#0e1512]/88 border border-emerald-500/35 ${
            touchActive
              ? 'top-2 left-2 gap-2.5 px-2.5 py-1.5'
              : 'top-2.5 left-2.5 sm:top-4 sm:left-4 gap-2 sm:gap-4 px-2.5 py-1.5 sm:px-4 sm:py-2.5'
          }`}
        >
          <div>
            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-emerald-400 leading-none">
              {t.training}
            </div>
            {!touchActive && (
              <div className="hidden sm:block text-xs text-stone-300 leading-tight mt-1">
                {t.trainingHint}
              </div>
            )}
          </div>
          <div className="w-px h-6 sm:h-7 bg-white/12" />
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-400 leading-none">{t.bots}</div>
            <div className="font-mono-hud text-base sm:text-xl font-bold text-emerald-300 tabular-nums leading-tight">
              {hud.enemiesAlive}
            </div>
          </div>
          <div className="w-px h-6 sm:h-7 bg-white/12" />
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-400 leading-none">{t.kills}</div>
            <div className="font-mono-hud text-base sm:text-xl font-bold text-stone-100 tabular-nums leading-tight">
              {hud.kills}
            </div>
          </div>
          <div className="w-px h-7 bg-white/12 hidden sm:block" />
          <div className="hidden sm:block">
            <div className="text-[11px] text-stone-400 leading-none">{t.accuracy}</div>
            <div className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums leading-tight">
              {accuracy}%
            </div>
          </div>
          <div className="w-px h-7 bg-white/12 hidden md:block" />
          <div className="hidden md:block">
            <div className="text-[11px] text-stone-400 leading-none">{t.headshots}</div>
            <div className="font-mono-hud text-xl font-bold text-amber-400 tabular-nums leading-tight">
              {hud.headshots}
            </div>
          </div>
        </div>
      ) : hud.mode === 'lan' ? (
        <div
          data-testid="hud-lan-scoreboard"
          className={`fixed flex items-center rounded bg-[#0c161e]/90 border border-cyan-400/40 ${
            touchActive
              ? 'top-2 left-2 gap-2.5 px-2.5 py-1.5'
              : 'top-2.5 left-2.5 sm:top-4 sm:left-4 gap-2 sm:gap-4 px-2.5 py-1.5 sm:px-4 sm:py-2.5'
          }`}
        >
          <div>
            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-cyan-300 leading-none">
              {t.lanRound}{hud.duel.currentRound}
            </div>
            <div
              className={`font-display font-bold text-stone-100 tabular-nums leading-tight mt-0.5 ${
                touchActive ? 'text-lg sm:text-xl' : 'text-lg sm:text-2xl'
              }`}
            >
              <span className="text-cyan-300">{hud.duel.playerRounds}</span>
              <span className="mx-1 text-stone-500">:</span>
              <span className="text-rose-400">{hud.duel.enemyRounds}</span>
              {!touchActive && (
                <span className="hidden sm:inline ml-2 text-xs font-sans font-normal text-stone-400">
                  ({t.toRounds} {hud.duel.roundsToWin})
                </span>
              )}
            </div>
          </div>
          <div className="w-px h-6 sm:h-7 bg-white/12" />
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-400 leading-none truncate max-w-[110px]">
              {hud.duel.opponentName}
            </div>
            <div className="font-mono-hud text-xs sm:text-sm font-bold text-emerald-300 leading-tight mt-0.5 whitespace-nowrap">
              {hud.lan?.opponentPlatform === 'phone' ? t.phoneTag : t.pcTag}
              {hud.lan?.pingMs ? ` · ${hud.lan.pingMs}ms` : ''}
            </div>
          </div>
        </div>
      ) : hud.mode === 'bomb' && hud.bomb ? (
        <div
          data-testid="hud-bomb-scoreboard"
          className={`fixed flex flex-col gap-1 ${
            touchActive ? 'top-2 left-2' : 'top-2.5 left-2.5 sm:top-4 sm:left-4'
          }`}
        >
          <div
            className={`flex items-center rounded bg-[#0f131a]/92 border ${
              hud.bomb.bombPlanted ? 'border-rose-500/75' : 'border-amber-400/45'
            } ${touchActive ? 'gap-2 px-2.5 py-1.5' : 'gap-3 px-3 py-2'}`}
          >
            {/* Terrorist Team Count + Score */}
            <div className="flex items-center gap-1.5">
              <div className="text-right">
                <div className="text-[9px] font-mono-hud uppercase tracking-wider text-amber-400 leading-none">
                  T {hud.bomb.playerSide === 't' ? '(ВЫ)' : ''}
                </div>
                <div className="font-mono-hud text-xs text-stone-300 leading-tight mt-0.5 tabular-nums">
                  {hud.bomb.tAlive}/5
                </div>
              </div>
              <span className="font-display text-xl sm:text-2xl font-bold text-amber-400 tabular-nums leading-none">
                {hud.bomb.tRounds}
              </span>
            </div>

            <div className="w-px h-7 bg-white/15" />

            {/* Round Clock or Blinking C4 Fuse */}
            <div className="text-center min-w-[66px]">
              <div className="text-[9px] font-mono-hud uppercase tracking-wider text-stone-400 leading-none">
                {t.bombRound}{hud.bomb.currentRound}
              </div>
              {hud.bomb.bombPlanted ? (
                <div
                  data-testid="hud-bomb-fuse"
                  className="font-mono-hud text-sm sm:text-base font-bold text-rose-400 animate-pulse tabular-nums leading-tight mt-0.5 flex items-center justify-center gap-1"
                >
                  <Bomb className="w-3.5 h-3.5" />
                  <span>{hud.bomb.plantedSite} · {hud.bomb.bombFuseLeft}s</span>
                </div>
              ) : (
                <div className="font-mono-hud text-sm sm:text-base font-bold text-stone-100 tabular-nums leading-tight mt-0.5">
                  {formatClock(hud.bomb.roundTimeLeft)}
                </div>
              )}
            </div>

            <div className="w-px h-7 bg-white/15" />

            {/* Counter-Terrorist Score + Count */}
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl sm:text-2xl font-bold text-sky-400 tabular-nums leading-none">
                {hud.bomb.ctRounds}
              </span>
              <div className="text-left">
                <div className="text-[9px] font-mono-hud uppercase tracking-wider text-sky-400 leading-none">
                  CT {hud.bomb.playerSide === 'ct' ? '(ВЫ)' : ''}
                </div>
                <div className="font-mono-hud text-xs text-stone-300 leading-tight mt-0.5 tabular-nums">
                  {hud.bomb.ctAlive}/5
                </div>
              </div>
            </div>
          </div>

          {/* Site A / Site B / Planted C4 Compass */}
          <div className="flex items-center gap-1.5">
            {hud.bomb.compass
              .filter((c) => c.active)
              .map((c) => (
                <div
                  key={c.id}
                  className={`px-2 py-0.5 rounded bg-[#0e1116]/86 border text-[10px] font-mono-hud font-bold tabular-nums flex items-center gap-1 ${
                    c.id === 'C4'
                      ? 'border-rose-500/75 text-rose-300 animate-pulse'
                      : 'border-amber-400/35 text-amber-200'
                  }`}
                >
                  <span>{c.id}</span>
                  <span>{compassArrow(c.relAngle)}</span>
                  <span className="text-stone-400">{c.distance}m</span>
                </div>
              ))}
            {!hud.bomb.playerAlive && (
              <div className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-500/50 text-[10px] font-mono-hud uppercase text-rose-200">
                {t.spectating}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`fixed flex items-center rounded bg-[#0c141e]/88 border border-sky-400/35 ${
            touchActive
              ? 'top-2 left-2 gap-2.5 px-2.5 py-1.5'
              : 'top-2.5 left-2.5 sm:top-4 sm:left-4 gap-2 sm:gap-4 px-2.5 py-1.5 sm:px-4 sm:py-2.5'
          }`}
        >
          <div>
            <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-sky-400 leading-none">
              {t.rankedRound}{hud.duel.currentRound}
            </div>
            <div
              className={`font-display font-bold text-stone-100 tabular-nums leading-tight mt-0.5 ${
                touchActive ? 'text-lg sm:text-xl' : 'text-lg sm:text-2xl'
              }`}
            >
              <span className="text-sky-300">{hud.duel.playerRounds}</span>
              <span className="mx-1 text-stone-500">:</span>
              <span className="text-rose-400">{hud.duel.enemyRounds}</span>
              {!touchActive && (
                <span className="hidden sm:inline ml-2 text-xs font-sans font-normal text-stone-400">
                  ({t.toRounds} {hud.duel.roundsToWin})
                </span>
              )}
            </div>
          </div>
          <div className="w-px h-6 sm:h-7 bg-white/12" />
          <div>
            <div className="text-[10px] sm:text-[11px] text-stone-400 leading-none">{t.elo}</div>
            <div className="font-mono-hud text-base sm:text-xl font-bold text-sky-300 tabular-nums leading-tight">
              {hud.duel.playerElo}
            </div>
          </div>
          <div className="w-px h-7 bg-white/12 hidden sm:block" />
          <div className="hidden sm:block">
            <div className="text-[11px] text-stone-400 leading-none">{hud.duel.opponentName}</div>
            <div className="font-mono-hud text-lg font-bold text-amber-300 tabular-nums leading-tight">
              {hud.duel.opponentElo} {t.eloUnit}
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Cluster: Desktop only (Android uses customizable TouchControls utility bar) */}
      {!touchActive && (
        <div className="fixed top-2.5 right-2.5 sm:top-4 sm:right-4 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {showFps && (
            <div
              data-testid="hud-fps-badge"
              className="h-8 sm:h-10 px-2.5 flex items-center gap-1 rounded bg-[#0e1116]/82 border border-sky-400/25 font-mono-hud text-xs font-bold tabular-nums text-sky-300 pointer-events-none"
            >
              <span>{hud.fps}</span>
              <span className="text-[10px] text-stone-400 font-normal">FPS</span>
            </div>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? t.unmuteAria : t.muteAria}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded bg-[#0e1116]/82 hover:bg-[#1b212b] border border-white/12 text-stone-200 ${
              hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.fullscreenAria}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded bg-[#0e1116]/82 hover:bg-[#1b212b] border border-white/12 text-stone-200 ${
              hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.restartAria}
            title={t.restartTitle}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded bg-[#0e1116]/82 hover:bg-[#1b212b] border border-white/12 text-stone-200 ${
              hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.pauseAria}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded bg-[#0e1116]/82 hover:bg-[#1b212b] border border-white/12 text-stone-200 ${
              hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
            }`}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Subtle PC Pointer-Lock Hint when mouse is unlocked */}
      {!touchActive && !hud.pointerLocked && !hud.scoreboardOpen && (
        <div
          data-testid="pc-pointer-hint"
          className="fixed bottom-13 md:bottom-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-[#0e1116]/78 border border-sky-400/25 text-[11px] font-mono-hud text-stone-300 tracking-wide whitespace-nowrap pointer-events-none"
        >
          {t.pointerLockHint}
        </div>
      )}

      {/* Killfeed Overlay (Top-Right below utility buttons on PC, Top-Center-Right on Mobile) */}
      {hud.killfeed.length > 0 && (
        <div
          data-testid="hud-killfeed"
          className={`fixed pointer-events-none flex flex-col items-end gap-1 ${
            touchActive
              ? 'top-2 right-[228px] max-w-[260px]'
              : 'top-13 sm:top-16 right-2.5 sm:right-4 max-w-[360px]'
          }`}
        >
          {(touchActive ? hud.killfeed.slice(0, 3) : hud.killfeed).map((entry) => (
            <div
              key={entry.id}
              data-testid="hud-killfeed-item"
              style={{ opacity: Math.min(1, Math.max(0.15, entry.ttl / 0.75)) }}
              className={`rounded-sm bg-[#0b0e14]/90 px-2 sm:px-2.5 py-0.5 sm:py-1 font-mono-hud text-[10px] sm:text-xs flex items-center gap-1.5 border ${
                entry.isPlayerInvolved
                  ? 'border-amber-400/75 shadow-[0_0_8px_rgba(245,158,11,0.18)]'
                  : 'border-white/14'
              }`}
            >
              <span className={`font-bold truncate max-w-[82px] sm:max-w-[125px] ${killFeedTeamColor(entry.killerTeam)}`}>
                {entry.killerName}
              </span>
              <span className="px-1 py-px rounded-[2px] bg-white/8 text-stone-200 text-[9px] sm:text-[10px] uppercase tracking-wider shrink-0">
                {entry.weaponLabel}
              </span>
              {entry.headshot && (
                <svg
                  viewBox="0 0 16 16"
                  aria-label="Headshot"
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-400 shrink-0"
                >
                  <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <circle cx="8" cy="8" r="1.8" fill="currentColor" />
                  <line x1="8" y1="0.5" x2="8" y2="3.5" stroke="currentColor" strokeWidth="1.4" />
                  <line x1="8" y1="12.5" x2="8" y2="15.5" stroke="currentColor" strokeWidth="1.4" />
                  <line x1="0.5" y1="8" x2="3.5" y2="8" stroke="currentColor" strokeWidth="1.4" />
                  <line x1="12.5" y1="8" x2="15.5" y2="8" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              )}
              <span className={`font-bold truncate max-w-[82px] sm:max-w-[125px] ${killFeedTeamColor(entry.victimTeam)}`}>
                {entry.victimName}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Wave / Pickup / Bomb Plant-Defuse Prompt Banner */}
      {(hud.waveBannerTimer > 0 || hud.pickupToastTimer > 0) && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
          {hud.waveBannerTimer > 0 && (
            <div className="px-4 sm:px-5 py-1 sm:py-1.5 rounded bg-[#0e1116]/88 border border-amber-500/40 font-display text-sm sm:text-lg font-semibold text-amber-400 tracking-wide whitespace-nowrap">
              {hud.waveBannerText}
            </div>
          )}
          {hud.pickupToastTimer > 0 && (
            <div className="px-3.5 py-1 rounded bg-[#0e1116]/85 border border-emerald-500/40 text-xs font-semibold text-emerald-300">
              {hud.pickupToast}
            </div>
          )}
        </div>
      )}

      {/* Center Bomb Plant / Defuse Progress & Prompt */}
      {hud.mode === 'bomb' && hud.bomb && hud.bomb.playerAlive && (
        (() => {
          const showPlantPrompt = hud.bomb.playerSide === 't' && !hud.bomb.bombPlanted && hud.bomb.inSite !== null;
          const showDefusePrompt = hud.bomb.playerSide === 'ct' && hud.bomb.bombPlanted && hud.bomb.nearPlantedBomb;
          if (!hud.bomb.actionKind && !showPlantPrompt && !showDefusePrompt) return null;
          return (
            <div
              data-testid="hud-bomb-action"
              className="fixed left-1/2 top-[60%] -translate-x-1/2 flex flex-col items-center gap-1.5 px-3.5 py-2 rounded bg-[#0e1116]/90 border border-amber-400/50"
            >
              {hud.bomb.actionKind ? (
                <>
                  <div className="text-xs font-mono-hud font-bold uppercase tracking-wider text-amber-300">
                    {hud.bomb.actionKind === 'plant' ? t.planting : t.defusing}{' '}
                    {Math.round(hud.bomb.actionProgress * 100)}%
                  </div>
                  <div className="w-40 h-2 bg-stone-800 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${
                        hud.bomb.actionKind === 'plant' ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${Math.round(hud.bomb.actionProgress * 100)}%` }}
                    />
                  </div>
                </>
              ) : (
                <div className="text-xs font-mono-hud font-bold uppercase tracking-wider text-amber-200 whitespace-nowrap">
                  {showPlantPrompt ? `${t.holdPlant} ${hud.bomb.inSite}` : t.holdDefuse}
                </div>
              )}
            </div>
          );
        })()
      )}

      {/* Health & Armor Cluster (Compact on Android and mid-width PC screens so bottom-center weapon bar stays clear) */}
      <div
        data-testid="hud-health-card"
        className={`fixed rounded bg-[#0e1116]/84 border border-white/12 ${
          touchActive
            ? 'top-[58px] left-2 w-36 px-2.5 py-1.5 sm:top-auto sm:bottom-2.5 sm:left-2.5 sm:w-44 sm:px-3 sm:py-2'
            : 'bottom-2.5 left-2.5 md:bottom-4 md:left-4 w-32 sm:w-40 md:w-44 lg:w-60 px-2.5 py-2 lg:px-4 lg:py-3'
        }`}
      >
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-stone-300">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" aria-hidden="true">
              <path
                fill="currentColor"
                d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3z"
              />
            </svg>
            <span>HP</span>
            {hud.isCrouching && (
              <span
                data-testid="hud-crouch-badge"
                className="ml-1 px-1.5 py-0.5 rounded-[2px] bg-amber-500/20 border border-amber-400/55 text-[9px] font-mono-hud font-bold uppercase tracking-wider text-amber-300 leading-none"
              >
                {t.crouched}
              </span>
            )}
          </div>
          <span
            className={`font-mono-hud font-bold text-stone-100 tabular-nums ${
              touchActive ? 'text-base sm:text-lg' : 'text-base sm:text-lg md:text-xl'
            }`}
          >
            {hud.hp}
          </span>
        </div>
        <div className="h-1.5 md:h-2 w-full bg-stone-800 rounded-sm overflow-hidden mb-1.5 md:mb-2.5">
          <div
            className={`h-full transition-[width] duration-150 ${
              hud.hp <= 25 ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
          />
        </div>

          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-stone-300">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91c4.59-1.15 8-5.86 8-10.91V5l-8-3z"
                />
              </svg>
              <span>{t.armor}</span>
            </div>
            <span
              className={`font-mono-hud font-bold text-sky-300 tabular-nums ${
                touchActive ? 'text-sm' : 'text-xs sm:text-sm md:text-base'
              }`}
            >
              {hud.armor}
            </span>
          </div>
          <div className="h-1.5 w-full bg-stone-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-150"
              style={{ width: `${Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100))}%` }}
            />
          </div>
        </div>

        {/* Weapon + Ammo Readout */}
        {touchActive ? (
          <div className="fixed top-[66px] sm:top-[58px] right-2 px-3 py-1.5 rounded bg-[#0e1116]/86 border border-white/12 text-right">
            <div className="flex items-baseline justify-end gap-3">
              <span data-testid="hud-weapon-name" className="font-display text-sm sm:text-base font-bold text-amber-400 tracking-wide">
                {activeWeaponName === 'Sniper Rifle' ? 'AWP' : activeWeaponName}
              </span>
              {spec.isMelee ? (
                <span className="font-mono-hud text-xl font-bold text-stone-100 leading-none">
                  ∞
                </span>
              ) : (
                <span className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums leading-none">
                  {weaponAmmo.mag}
                  <span className="text-xs text-stone-400 font-normal"> / {weaponAmmo.reserve}</span>
                </span>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Centered 1-6 PC Weapon Selector Strip */}
            <div
              data-testid="pc-weapon-bar"
              className="fixed bottom-2.5 md:bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 lg:gap-1 p-1 rounded bg-[#0e1116]/86 border border-white/14 pointer-events-auto max-w-[calc(100vw-360px)] lg:max-w-none overflow-x-auto"
            >
              {WEAPON_ORDER.map((id) => {
                const w = WEAPONS[id];
                const active = hud.activeWeapon === id;
                const displayName = getWeaponDisplayName(id, hud.knifeModel, language, true);
                return (
                  <button
                    key={id}
                    type="button"
                    tabIndex={-1}
                    data-weapon-slot={id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeapon(id);
                    }}
                    className={`px-1.5 lg:px-2.5 py-1 lg:py-1.5 rounded text-[10px] lg:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
                    } ${
                      active
                        ? 'bg-amber-500 text-stone-950 shadow-sm'
                        : 'text-stone-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <span className="font-mono-hud mr-0.5 lg:mr-1 opacity-70 text-[9px] lg:text-[10px]">
                      {w.slot}
                    </span>
                    {displayName}
                  </button>
                );
              })}
            </div>

            {/* Bottom-Right Weapon + Ammo + Inspect Readout */}
            <div
              data-testid="hud-ammo-card"
              className="fixed bottom-2.5 right-2.5 md:bottom-4 md:right-4 px-2.5 py-1.5 lg:px-4 lg:py-3 rounded bg-[#0e1116]/84 border border-white/12 text-right min-w-[148px] md:min-w-[170px] lg:min-w-[245px]"
            >
              <div className="flex items-baseline justify-between gap-2.5 lg:gap-4">
                <span
                  data-testid="hud-weapon-name"
                  className="font-display text-sm md:text-base lg:text-xl font-bold text-amber-400 tracking-wide"
                >
                  {activeWeaponName === 'Sniper Rifle' ? 'AWP' : activeWeaponName}
                </span>
                {spec.isMelee ? (
                  <span className="font-mono-hud text-xl lg:text-3xl font-bold text-stone-100 leading-none">
                    ∞
                  </span>
                ) : (
                  <span className="font-mono-hud text-xl lg:text-3xl font-bold text-stone-100 tabular-nums leading-none">
                    {weaponAmmo.mag}
                    <span className="text-[11px] lg:text-base text-stone-400 font-normal">
                      {' '}
                      / {weaponAmmo.reserve}
                    </span>
                  </span>
                )}
              </div>
              <div className="mt-1 lg:mt-1.5 flex items-center justify-end lg:justify-between gap-2 lg:gap-3">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInspect();
                  }}
                  className={`pointer-events-auto px-2 py-0.5 rounded text-[10px] lg:text-[11px] font-semibold border transition-colors ${
                    hud.pointerLocked ? 'cursor-none' : 'cursor-pointer'
                  } ${
                    hud.isInspecting
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                      : 'bg-white/5 border-white/12 text-stone-300 hover:text-white'
                  }`}
                >
                  {t.inspectKey}
                </button>
                <span className="hidden lg:inline text-[11px] text-stone-400">{activeWeaponRole}</span>
              </div>
            </div>
          </>
        )}

      {/* PC Hold-Tab Match Scoreboard */}
      {!touchActive && hud.scoreboardOpen && (
        <div
          data-testid="pc-scoreboard"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090d]/60 pointer-events-none px-4"
        >
          <div className="w-full max-w-lg rounded-md bg-[#0f131b]/95 border border-sky-400/40 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#141a24] border-b border-white/10 flex items-center justify-between gap-4">
              <div>
                <div className="font-display text-lg font-bold uppercase tracking-wider text-sky-300">
                  {t.scoreboardTitle}
                </div>
                <div className="text-[11px] font-mono-hud text-stone-400 uppercase tracking-wider">
                  {hud.mode === 'bomb'
                    ? `de_dust 5×5 · T ${hud.bomb?.tRounds ?? 0} : ${hud.bomb?.ctRounds ?? 0} CT`
                    : hud.mode === 'lan'
                      ? `LAN 1×1 · ${hud.duel.playerRounds} : ${hud.duel.enemyRounds}`
                      : hud.mode === 'duel'
                        ? `1×1 · ${hud.duel.playerRounds} : ${hud.duel.enemyRounds} (${hud.duel.playerElo} ELO)`
                        : t.training}
                </div>
              </div>
              <div className="text-right font-mono-hud text-xs text-stone-300 tabular-nums">
                <div>{t.scoreboardTime}: {formatClock(hud.elapsedSeconds)}</div>
                <div className="text-sky-300">{hud.fps} FPS</div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="grid grid-cols-5 gap-2 text-[10px] font-mono-hud uppercase tracking-wider text-stone-400 px-2">
                <div className="col-span-2">{callsign} ({t.pcTag})</div>
                <div className="text-right">{t.scoreboardKills}</div>
                <div className="text-right">{t.scoreboardHeadshots}</div>
                <div className="text-right">{t.scoreboardAccuracy}</div>
              </div>
              <div className="grid grid-cols-5 gap-2 items-center px-2 py-2.5 rounded bg-sky-500/12 border border-sky-400/35 text-sm font-mono-hud tabular-nums">
                <div className="col-span-2 flex items-center gap-2 min-w-0">
                  <span className="font-display font-bold text-stone-100 truncate">{callsign}</span>
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-sky-400/20 text-sky-300 text-[10px]">
                    {hud.score} {t.scoreboardScore}
                  </span>
                </div>
                <div className="text-right font-bold text-stone-100">{hud.kills}</div>
                <div className="text-right font-bold text-amber-300">{hud.headshots}</div>
                <div className="text-right font-bold text-emerald-300">{accuracy}%</div>
              </div>

              {(hud.mode === 'duel' || hud.mode === 'lan') && (
                <div className="grid grid-cols-5 gap-2 items-center px-2 py-2 rounded bg-rose-500/10 border border-rose-400/25 text-xs font-mono-hud tabular-nums text-stone-300">
                  <div className="col-span-2 truncate text-rose-300 font-semibold">
                    {hud.duel.opponentName}
                  </div>
                  <div className="text-right">{hud.duel.enemyRounds}</div>
                  <div className="text-right">—</div>
                  <div className="text-right">
                    {hud.mode === 'lan' && hud.lan?.pingMs ? `${hud.lan.pingMs}ms` : `${hud.duel.opponentElo}`}
                  </div>
                </div>
              )}

              {hud.mode === 'bomb' && hud.bomb && (
                <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-mono-hud">
                  <div className="px-3 py-2 rounded bg-amber-500/10 border border-amber-400/30 flex items-center justify-between">
                    <span className="text-amber-300 font-bold">TERRORISTS (T)</span>
                    <span className="text-stone-200 tabular-nums">{hud.bomb.tAlive}/5 · {hud.bomb.tRounds}</span>
                  </div>
                  <div className="px-3 py-2 rounded bg-sky-500/10 border border-sky-400/30 flex items-center justify-between">
                    <span className="text-sky-300 font-bold">COUNTER-T (CT)</span>
                    <span className="text-stone-200 tabular-nums">{hud.bomb.ctAlive}/5 · {hud.bomb.ctRounds}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 py-2 bg-[#0b0e14] border-t border-white/8 text-center text-[10px] font-mono-hud uppercase tracking-wider text-stone-500">
              {t.scoreboardHoldHint}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
