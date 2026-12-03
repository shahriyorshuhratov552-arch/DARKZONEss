import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bomb,
  Crosshair,
  Eye,
  Pause,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getTouchControlText, getWeaponDisplayName, UI_TEXT } from '../game/i18n';
import { mapRotatedPointerDelta, WEAPON_ORDER, WEAPONS } from '../game/rules';
import type {
  HudSnapshot,
  Language,
  TouchButtonLayout,
  TouchControlId,
  TouchLayoutConfig,
  WeaponId,
} from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  language: Language;
  muted: boolean;
  layout: TouchLayoutConfig;
  rotatedLandscape: boolean;
  onMove: (x: number, y: number) => void;
  onAim: (dx: number, dy: number) => void;
  onFire: (down: boolean) => void;
  onToggleAds: () => void;
  onJump: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onInspect: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
  onOpenHudEditor: () => void;
  onBombActionHold?: (holding: boolean) => void;
}

function getControlStyle(btn: TouchButtonLayout, globalScale: number, opacity: number) {
  const effective = Math.round(btn.scale * globalScale * 100) / 100;
  return {
    left: `${btn.xPct}%`,
    top: `${btn.yPct}%`,
    opacity,
    transform: `translate(-50%, -50%) scale(${effective})`,
  };
}

export function TouchControls({
  hud,
  language,
  muted,
  layout,
  rotatedLandscape,
  onMove,
  onAim,
  onFire,
  onToggleAds,
  onJump,
  onToggleCrouch,
  onReload,
  onInspect,
  onSelectWeapon,
  onToggleMute,
  onRestart,
  onPause,
  onOpenHudEditor,
  onBombActionHold,
}: TouchControlsProps) {
  const aimPointerIdRef = useRef<number | null>(null);
  const aimLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [fireActive, setFireActive] = useState(false);
  const [bombHoldActive, setBombHoldActive] = useState(false);

  const t = UI_TEXT[language].touch;
  const thud = UI_TEXT[language].hud;
  const spec = WEAPONS[hud.activeWeapon];
  const isMelee = Boolean(spec.isMelee);

  const eff = (id: TouchControlId) =>
    String(Math.round(layout.buttons[id].scale * layout.globalScale * 100) / 100);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const maxR = 40 * layout.buttons.joystick.scale * layout.globalScale;
    const rawDx = clientX - joyOriginRef.current.x;
    const rawDy = clientY - joyOriginRef.current.y;
    const { dx, dy } = mapRotatedPointerDelta(rawDx, rawDy, rotatedLandscape);
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? (Math.cos(angle) * clampedDist) / (layout.buttons.joystick.scale * layout.globalScale) : 0;
    const ky = dist > 0.01 ? (Math.sin(angle) * clampedDist) / (layout.buttons.joystick.scale * layout.globalScale) : 0;
    setJoyKnob({ x: kx, y: ky });
    const normX = maxR > 0 ? Math.max(-1, Math.min(1, dx / maxR)) : 0;
    const normY = maxR > 0 ? Math.max(-1, Math.min(1, -dy / maxR)) : 0;
    onMove(normX, normY);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none touch-game-zone">
      {/* Full-screen drag-to-aim touch surface behind buttons */}
      <div
        data-testid="touch-aim-surface"
        className="fixed inset-0 pointer-events-auto touch-none"
        onPointerDown={(e) => {
          if (aimPointerIdRef.current !== null) return;
          aimPointerIdRef.current = e.pointerId;
          aimLastRef.current = { x: e.clientX, y: e.clientY };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture error
          }
        }}
        onPointerMove={(e) => {
          if (aimPointerIdRef.current !== e.pointerId) return;
          const rawDx = e.clientX - aimLastRef.current.x;
          const rawDy = e.clientY - aimLastRef.current.y;
          aimLastRef.current = { x: e.clientX, y: e.clientY };
          const mapped = mapRotatedPointerDelta(rawDx, rawDy, rotatedLandscape);
          onAim(mapped.dx, mapped.dy);
        }}
        onPointerUp={(e) => {
          if (aimPointerIdRef.current === e.pointerId) {
            aimPointerIdRef.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (aimPointerIdRef.current === e.pointerId) {
            aimPointerIdRef.current = null;
          }
        }}
      />

      {/* 1. Virtual Movement Joystick */}
      <div
        data-touch-id="joystick"
        data-button-scale={layout.buttons.joystick.scale}
        data-effective-scale={eff('joystick')}
        style={getControlStyle(layout.buttons.joystick, layout.globalScale, layout.opacity)}
        className="fixed pointer-events-auto touch-none"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (joyPointerIdRef.current !== null) return;
          joyPointerIdRef.current = e.pointerId;
          const rect = e.currentTarget.getBoundingClientRect();
          joyOriginRef.current = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
          handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          handleJoyMove(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          joyPointerIdRef.current = null;
          setJoyKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onPointerCancel={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          joyPointerIdRef.current = null;
          setJoyKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
      >
        <div
          aria-label={getTouchControlText('joystick', language).label}
          className="w-28 h-28 rounded-full bg-[#0d1015]/75 border-2 border-white/20 flex items-center justify-center relative shadow-lg"
        >
          <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />
          <div
            className="absolute w-11 h-11 rounded-full bg-amber-400/85 border-2 border-amber-200 shadow-md pointer-events-none"
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
          />
        </div>
      </div>

      {/* 2. Fire Button */}
      <button
        type="button"
        data-touch-id="fire"
        data-button-scale={layout.buttons.fire.scale}
        data-effective-scale={eff('fire')}
        aria-label={t.fire}
        style={getControlStyle(layout.buttons.fire, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
          setFireActive(true);
          onFire(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setFireActive(false);
          onFire(false);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          setFireActive(false);
          onFire(false);
        }}
        className={`fixed pointer-events-auto touch-none w-20 h-20 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl transition-colors ${
          fireActive
            ? 'bg-rose-500 border-rose-200 text-white'
            : 'bg-amber-500/88 border-amber-200/80 text-stone-950'
        }`}
      >
        {isMelee ? <Swords className="w-7 h-7" /> : <Crosshair className="w-7 h-7" />}
        <span className="text-[10px] font-bold uppercase tracking-wider leading-none">
          {isMelee ? t.slash : t.fire}
        </span>
      </button>

      {/* 3. ADS / Heavy Melee Toggle Button */}
      <button
        type="button"
        data-touch-id="ads"
        data-button-scale={layout.buttons.ads.scale}
        data-effective-scale={eff('ads')}
        aria-label={isMelee ? t.heavyAria : t.aimAria}
        style={getControlStyle(layout.buttons.ads, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggleAds();
        }}
        className={`fixed pointer-events-auto touch-none w-14 h-14 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-lg ${
          hud.isAiming
            ? 'bg-amber-400 text-stone-950 border-amber-200'
            : 'bg-[#0e1116]/85 text-stone-100 border-white/22'
        }`}
      >
        <Crosshair className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase leading-none">
          {isMelee ? t.heavy : t.aim}
        </span>
      </button>

      {/* 4. Jump Button */}
      <button
        type="button"
        data-touch-id="jump"
        data-button-scale={layout.buttons.jump.scale}
        data-effective-scale={eff('jump')}
        aria-label={t.jumpAria}
        style={getControlStyle(layout.buttons.jump, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onJump();
        }}
        className="fixed pointer-events-auto touch-none w-14 h-14 rounded-full bg-[#0e1116]/85 active:bg-amber-500 active:text-stone-950 text-stone-100 border border-white/22 flex flex-col items-center justify-center gap-0.5 shadow-lg"
      >
        <ArrowUp className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase leading-none">{t.jump}</span>
      </button>

      {/* 4b. Crouch Toggle Button */}
      <button
        type="button"
        data-touch-id="crouch"
        data-button-scale={layout.buttons.crouch.scale}
        data-effective-scale={eff('crouch')}
        aria-label={t.crouchAria}
        aria-pressed={hud.isCrouching}
        style={getControlStyle(layout.buttons.crouch, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggleCrouch();
        }}
        className={`fixed pointer-events-auto touch-none w-13 h-13 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-lg transition-colors ${
          hud.isCrouching
            ? 'bg-amber-400 text-stone-950 border-amber-200'
            : 'bg-[#0e1116]/85 text-stone-100 border-white/22'
        }`}
      >
        <ArrowDown className="w-4 h-4" />
        <span className="text-[8px] font-bold uppercase leading-none">{t.crouch}</span>
      </button>

      {/* 5. Reload Button */}
      <button
        type="button"
        data-touch-id="reload"
        data-button-scale={layout.buttons.reload.scale}
        data-effective-scale={eff('reload')}
        aria-label={t.reloadAria}
        style={getControlStyle(layout.buttons.reload, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onReload();
        }}
        className={`fixed pointer-events-auto touch-none w-14 h-14 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-lg ${
          hud.isReloading
            ? 'bg-amber-500/30 border-amber-400 text-amber-300'
            : 'bg-[#0e1116]/85 active:bg-amber-500 active:text-stone-950 text-stone-100 border-white/22'
        }`}
      >
        <RotateCw className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase leading-none">
          {hud.isReloading ? `${Math.round(hud.reloadProgress * 100)}%` : t.reload}
        </span>
      </button>

      {/* 6. Inspect Button */}
      <button
        type="button"
        data-touch-id="inspect"
        data-button-scale={layout.buttons.inspect.scale}
        data-effective-scale={eff('inspect')}
        aria-label={t.inspectAria}
        style={getControlStyle(layout.buttons.inspect, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onInspect();
        }}
        className={`fixed pointer-events-auto touch-none w-12 h-12 rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-lg ${
          hud.isInspecting
            ? 'bg-amber-500/25 border-amber-400 text-amber-300'
            : 'bg-[#0e1116]/85 text-stone-200 border-white/20'
        }`}
      >
        <Eye className="w-4 h-4" />
        <span className="text-[8px] font-bold uppercase leading-none">{t.inspect}</span>
      </button>

      {/* Contextual Bomb Plant / Defuse Hold Button for de_dust 5v5 */}
      {hud.mode === 'bomb' &&
        hud.bomb &&
        hud.bomb.playerAlive &&
        ((hud.bomb.playerSide === 't' && !hud.bomb.bombPlanted && hud.bomb.inSite !== null) ||
          (hud.bomb.playerSide === 'ct' && hud.bomb.bombPlanted && hud.bomb.nearPlantedBomb)) && (
          <button
            type="button"
            data-testid="touch-bomb-btn"
            aria-label={hud.bomb.playerSide === 't' ? t.bombPlant : t.bombDefuse}
            style={{ left: '50%', top: '70%', transform: 'translate(-50%, -50%)' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              setBombHoldActive(true);
              onBombActionHold?.(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setBombHoldActive(false);
              onBombActionHold?.(false);
            }}
            onPointerCancel={(e) => {
              e.stopPropagation();
              setBombHoldActive(false);
              onBombActionHold?.(false);
            }}
            className={`fixed pointer-events-auto touch-none w-18 h-18 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 shadow-xl ${
              bombHoldActive || hud.bomb.actionKind
                ? 'bg-rose-500 border-rose-200 text-white'
                : hud.bomb.playerSide === 't'
                  ? 'bg-amber-500/92 border-amber-200 text-stone-950'
                  : 'bg-sky-400/92 border-sky-200 text-stone-950'
            }`}
          >
            <Bomb className="w-6 h-6" />
            <span className="text-[9px] font-bold uppercase leading-none">
              {hud.bomb.actionKind
                ? `${Math.round(hud.bomb.actionProgress * 100)}%`
                : hud.bomb.playerSide === 't'
                  ? t.bombPlant
                  : t.bombDefuse}
            </span>
          </button>
        )}

      {/* 7. Weapon Selector Bar (1-6) */}
      <div
        data-touch-id="weaponBar"
        data-button-scale={layout.buttons.weaponBar.scale}
        data-effective-scale={eff('weaponBar')}
        style={getControlStyle(layout.buttons.weaponBar, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed pointer-events-auto touch-none flex items-center gap-1 p-1 rounded bg-[#0e1116]/88 border border-white/15 shadow-lg"
      >
        {WEAPON_ORDER.map((id) => {
          const active = hud.activeWeapon === id;
          const shortName = getWeaponDisplayName(id, hud.knifeModel, language, true);
          const fullName = getWeaponDisplayName(id, hud.knifeModel, language, false);
          return (
            <button
              key={id}
              type="button"
              aria-label={`${t.selectWeaponPrefix} ${fullName}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onSelectWeapon(id);
              }}
              className={`min-w-[40px] h-9 px-2 rounded text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-amber-500 text-stone-950' : 'text-stone-200 bg-white/5'
              }`}
            >
              {shortName}
            </button>
          );
        })}
      </div>

      {/* 8. Top-Right Utility Cluster (Mute / Button Sizer / Restart / Pause) */}
      <div
        data-touch-id="utility"
        data-button-scale={layout.buttons.utility.scale}
        data-effective-scale={eff('utility')}
        style={getControlStyle(layout.buttons.utility, layout.globalScale, layout.opacity)}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed pointer-events-auto touch-none flex items-center gap-1.5"
      >
        <button
          type="button"
          aria-label={t.buttonSizeAria}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onOpenHudEditor();
          }}
          className="w-10 h-10 flex items-center justify-center rounded bg-[#0e1116]/88 border border-amber-400/50 text-amber-300"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label={muted ? thud.unmuteAria : thud.muteAria}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onToggleMute();
          }}
          className="w-10 h-10 flex items-center justify-center rounded bg-[#0e1116]/88 border border-white/15 text-stone-200"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          aria-label={thud.restartAria}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onRestart();
          }}
          className="w-10 h-10 flex items-center justify-center rounded bg-[#0e1116]/88 border border-white/15 text-stone-200"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label={thud.pauseAria}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onPause();
          }}
          className="w-10 h-10 flex items-center justify-center rounded bg-[#0e1116]/88 border border-white/15 text-stone-200"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
