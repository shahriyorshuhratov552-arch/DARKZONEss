import { useRef } from 'react';
import { Monitor, RotateCcw, SlidersHorizontal, Snowflake, X } from 'lucide-react';
import { UI_TEXT } from '../game/i18n';
import { CROSSHAIR_COLORS, DEFAULT_CROSSHAIR } from '../game/rules';
import type {
  ControlMode,
  CrosshairSettings,
  CrosshairStyle,
  GameSettings,
  Language,
  TouchLayoutConfig,
} from '../game/types';
import { CrosshairGraphic } from './CrosshairGraphic';
import { PWAInstallButton } from './PwaUi';

interface SettingsModalProps {
  settings: GameSettings;
  touchLayout: TouchLayoutConfig;
  touchActive: boolean;
  onChange: (next: GameSettings) => void;
  onChangeTouchLayout: (next: TouchLayoutConfig) => void;
  onOpenHudEditor: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  touchLayout,
  touchActive,
  onChange,
  onChangeTouchLayout,
  onOpenHudEditor,
  onToggleFullscreen,
  onClose,
}: SettingsModalProps) {
  const lang = settings.language;
  const t = UI_TEXT[lang].settings;
  const latestRef = useRef(settings);
  latestRef.current = settings;

  const commitSettings = (buildNext: (cur: GameSettings) => GameSettings) => {
    const next = buildNext(latestRef.current);
    latestRef.current = next;
    onChange(next);
  };

  const updateCrosshair = (patch: Partial<CrosshairSettings>) => {
    commitSettings((cur) => ({
      ...cur,
      crosshair: {
        ...cur.crosshair,
        ...patch,
      },
    }));
  };

  const controlModeOptions: Array<{ id: ControlMode; label: string }> = [
    { id: 'pc', label: t.modePc },
    { id: 'auto', label: t.modeAuto },
    { id: 'touch', label: t.modeAndroid },
  ];

  const languageOptions: Array<{ id: Language; label: string }> = [
    { id: 'ru', label: 'Русский' },
    { id: 'en', label: 'English' },
  ];

  const crosshairStyles: Array<{ id: CrosshairStyle; label: string }> = [
    { id: 'cross', label: t.crosshairStyleCross },
    { id: 'cross_dot', label: t.crosshairStyleCrossDot },
    { id: 'dot', label: t.crosshairStyleDot },
    { id: 't_shape', label: t.crosshairStyleTShape },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c10]/82 p-3 sm:p-4">
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-lg bg-[#141820] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-bold text-stone-100">
            {t.title}
          </h2>
          <button
            type="button"
            aria-label={t.closeAria}
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded hover:bg-white/10 text-stone-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Language Switcher (RU / EN) */}
          <div>
            <div className="text-xs font-medium text-stone-300 mb-1.5">{t.languageLabel}</div>
            <div className="grid grid-cols-2 gap-2">
              {languageOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-lang-option={opt.id}
                  onClick={() => onChange({ ...settings, language: opt.id })}
                  className={`py-2 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.language === opt.id
                      ? 'bg-amber-500 text-stone-950 border-amber-500'
                      : 'bg-[#0e1116] text-stone-300 border-white/12 hover:bg-white/5'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Control Mode (PC / Auto / Android Touch) */}
          <div>
            <div className="text-xs font-medium text-stone-300 mb-1.5">{t.controlModeLabel}</div>
            <div className="grid grid-cols-3 gap-2">
              {controlModeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...settings, controlMode: opt.id })}
                  className={`py-2 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.controlMode === opt.id
                      ? 'bg-amber-500 text-stone-950 border-amber-500'
                      : 'bg-[#0e1116] text-stone-300 border-white/12 hover:bg-white/5'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Android Touch Button Sizing OR PC Controls & Desktop App */}
          {settings.controlMode === 'touch' || (settings.controlMode === 'auto' && touchActive) ? (
            <div className="p-3 rounded bg-[#0e1116] border border-amber-400/25 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-stone-200">
                <label htmlFor="touch-global-scale">{t.touchAllScale}</label>
                <span className="font-mono-hud font-bold text-amber-400 tabular-nums">
                  {Math.round(touchLayout.globalScale * 100)}%
                </span>
              </div>
              <input
                id="touch-global-scale"
                type="range"
                min={0.6}
                max={1.8}
                step={0.05}
                value={touchLayout.globalScale}
                onChange={(e) =>
                  onChangeTouchLayout({
                    ...touchLayout,
                    globalScale: Number(e.target.value),
                  })
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={onOpenHudEditor}
                className="w-full py-2 px-3 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {t.touchCustomizeEach}
              </button>
              <div className="flex items-center justify-between pt-1">
                <label htmlFor="landscape-lock-toggle" className="text-xs text-stone-200">
                  {t.landscapeLock}
                </label>
                <input
                  id="landscape-lock-toggle"
                  type="checkbox"
                  checked={settings.landscapeLock}
                  onChange={(e) =>
                    commitSettings((cur) => ({ ...cur, landscapeLock: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </div>
              <div className="pt-1">
                <PWAInstallButton language={settings.language} fullWidth />
              </div>
            </div>
          ) : (
            <div
              data-testid="settings-pc-controls"
              className="p-3 rounded bg-[#0e1116] border border-sky-400/25 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Monitor className="w-4 h-4 shrink-0" />
                <span>{t.pcControlsSection}</span>
              </div>
              <p className="text-[11px] text-stone-300 leading-relaxed">
                {t.pcControlsHint}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                <label
                  htmlFor="pc-show-fps-toggle"
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#141820] border border-white/10 text-xs text-stone-200 cursor-pointer"
                >
                  <span>{t.showFps}</span>
                  <input
                    id="pc-show-fps-toggle"
                    data-testid="settings-show-fps-toggle"
                    type="checkbox"
                    checked={settings.showFps}
                    onChange={(e) =>
                      commitSettings((cur) => ({ ...cur, showFps: e.target.checked }))
                    }
                    className="w-4 h-4 accent-sky-400 cursor-pointer"
                  />
                </label>
                <label
                  htmlFor="pc-invert-y-toggle"
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#141820] border border-white/10 text-xs text-stone-200 cursor-pointer"
                >
                  <span>{t.invertY}</span>
                  <input
                    id="pc-invert-y-toggle"
                    data-testid="settings-invert-y-toggle"
                    type="checkbox"
                    checked={settings.invertY}
                    onChange={(e) =>
                      commitSettings((cur) => ({ ...cur, invertY: e.target.checked }))
                    }
                    className="w-4 h-4 accent-sky-400 cursor-pointer"
                  />
                </label>
              </div>
              <div className="pt-0.5">
                <PWAInstallButton language={settings.language} fullWidth isDesktop />
              </div>
            </div>
          )}

          {/* Crosshair Customization Section */}
          <div
            data-testid="settings-crosshair-section"
            className="p-3 rounded bg-[#0e1116] border border-white/12 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-200">
                {t.crosshairSection}
              </span>
              <button
                type="button"
                data-testid="crosshair-reset-btn"
                onClick={() =>
                  commitSettings((cur) => ({ ...cur, crosshair: { ...DEFAULT_CROSSHAIR } }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/6 hover:bg-white/12 border border-white/12 text-[11px] font-semibold text-stone-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {t.crosshairReset}
              </button>
            </div>

            {/* Live 1:1 Crosshair Preview */}
            <div
              data-testid="crosshair-preview"
              className="relative h-24 w-full rounded bg-gradient-to-b from-[#1e2938] via-[#131820] to-[#0a0d12] border border-white/12 flex items-center justify-center overflow-hidden"
            >
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/6 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/6 pointer-events-none" />
              <CrosshairGraphic crosshair={settings.crosshair} className="w-20 h-20" />
            </div>

            {/* Crosshair Style */}
            <div>
              <div className="text-[11px] font-medium text-stone-400 mb-1">{t.crosshairStyle}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {crosshairStyles.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    data-crosshair-style={st.id}
                    onClick={() => updateCrosshair({ style: st.id })}
                    className={`min-h-[32px] py-1 px-1.5 rounded text-[10px] sm:text-[11px] font-semibold border transition-colors flex items-center justify-center whitespace-nowrap cursor-pointer ${
                      settings.crosshair.style === st.id
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-[#141820] text-stone-300 border-white/12 hover:bg-white/5'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Crosshair Color Swatches */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-stone-400">{t.crosshairColor}</span>
              <div className="flex items-center gap-1.5">
                {CROSSHAIR_COLORS.map((hex) => {
                  const active = settings.crosshair.color.toLowerCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      data-crosshair-color={hex}
                      aria-label={`${t.crosshairColor} ${hex}`}
                      onClick={() => updateCrosshair({ color: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-sm border transition-transform cursor-pointer ${
                        active
                          ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0e1116] border-white scale-105'
                          : 'border-white/25 hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Size / Thickness / Gap Sliders */}
            <div className="grid grid-cols-1 gap-2">
              <div>
                <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
                  <label htmlFor="crosshair-size-range">{t.crosshairSize}</label>
                  <span className="font-mono-hud tabular-nums">{settings.crosshair.size}px</span>
                </div>
                <input
                  id="crosshair-size-range"
                  type="range"
                  min={4}
                  max={20}
                  step={1}
                  value={settings.crosshair.size}
                  onChange={(e) => updateCrosshair({ size: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
                  <label htmlFor="crosshair-thickness-range">{t.crosshairThickness}</label>
                  <span className="font-mono-hud tabular-nums">{settings.crosshair.thickness}px</span>
                </div>
                <input
                  id="crosshair-thickness-range"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={settings.crosshair.thickness}
                  onChange={(e) => updateCrosshair({ thickness: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
                  <label htmlFor="crosshair-gap-range">{t.crosshairGap}</label>
                  <span className="font-mono-hud tabular-nums">{settings.crosshair.gap}px</span>
                </div>
                <input
                  id="crosshair-gap-range"
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={settings.crosshair.gap}
                  onChange={(e) => updateCrosshair({ gap: Number(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Outline & Dynamic Toggles */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <label
                htmlFor="crosshair-outline-toggle"
                className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#141820] border border-white/10 text-xs text-stone-200 cursor-pointer"
              >
                <span>{t.crosshairOutline}</span>
                <input
                  id="crosshair-outline-toggle"
                  type="checkbox"
                  checked={settings.crosshair.outline}
                  onChange={(e) => updateCrosshair({ outline: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>
              <label
                htmlFor="crosshair-dynamic-toggle"
                className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#141820] border border-white/10 text-xs text-stone-200 cursor-pointer"
              >
                <span>{t.crosshairDynamic}</span>
                <input
                  id="crosshair-dynamic-toggle"
                  type="checkbox"
                  checked={settings.crosshair.dynamic}
                  onChange={(e) => updateCrosshair({ dynamic: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-medium text-stone-300 mb-1.5">{t.graphicsQuality}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['high', 'medium'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q })}
                  className={`py-2 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 text-stone-950 border-amber-500'
                      : 'bg-[#0e1116] text-stone-300 border-white/12 hover:bg-white/5'
                  }`}
                >
                  {q === 'high' ? t.high : t.medium}
                </button>
              ))}
            </div>
          </div>

          {/* New Year Season toggle */}
          <div className="flex items-center justify-between py-1">
            <label htmlFor="newyear-season-toggle" className="flex items-center gap-2 text-sm text-sky-200 cursor-pointer">
              <Snowflake className="w-4 h-4 text-sky-400" />
              <span>{t.newYearSeason}</span>
            </label>
            <input
              id="newyear-season-toggle"
              data-testid="settings-newyear-toggle"
              type="checkbox"
              checked={settings.newYearSeason}
              onChange={(e) =>
                commitSettings((cur) => ({ ...cur, newYearSeason: e.target.checked }))
              }
              className="w-4 h-4 accent-sky-400 cursor-pointer"
            />
          </div>

          {/* Shadows toggle */}
          <div className="flex items-center justify-between py-1">
            <label htmlFor="shadows-toggle" className="text-sm text-stone-200">
              {t.shadows}
            </label>
            <input
              id="shadows-toggle"
              type="checkbox"
              checked={settings.shadows}
              onChange={(e) => onChange({ ...settings, shadows: e.target.checked })}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </div>

          {/* FOV */}
          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <label htmlFor="fov-range">{t.fov}</label>
              <span className="font-mono-hud tabular-nums">{settings.fov}°</span>
            </div>
            <input
              id="fov-range"
              type="range"
              min={65}
              max={105}
              step={1}
              value={settings.fov}
              onChange={(e) => onChange({ ...settings, fov: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Aim Sensitivity */}
          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <label htmlFor="sens-range">{t.sensitivity}</label>
              <span className="font-mono-hud tabular-nums">{settings.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              id="sens-range"
              type="range"
              min={0.3}
              max={2.5}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Sound Volume */}
          <div>
            <div className="flex justify-between text-xs text-stone-300 mb-1">
              <label htmlFor="vol-range">{t.volume}</label>
              <span className="font-mono-hud tabular-nums">
                {settings.muted ? t.muted : `${Math.round(settings.volume * 100)}%`}
              </span>
            </div>
            <input
              id="vol-range"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.muted ? 0 : settings.volume}
              onChange={(e) =>
                onChange({
                  ...settings,
                  volume: Number(e.target.value),
                  muted: Number(e.target.value) === 0,
                })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="w-full py-2.5 rounded bg-[#1d232e] hover:bg-[#262e3d] text-stone-100 border border-white/12 text-xs font-semibold transition-colors cursor-pointer"
          >
            {t.fullscreen}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          {t.done}
        </button>
      </div>
    </div>
  );
}

