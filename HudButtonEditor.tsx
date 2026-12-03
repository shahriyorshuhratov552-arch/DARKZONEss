import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Minus,
  Pause,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { getTouchControlText, UI_TEXT } from '../game/i18n';
import {
  createDefaultTouchLayout,
  mapRotatedPointerDelta,
  sanitizeTouchLayout,
  TOUCH_CONTROL_ORDER,
} from '../game/rules';
import type { Language, TouchControlId, TouchLayoutConfig } from '../game/types';

interface HudButtonEditorProps {
  layout: TouchLayoutConfig;
  language: Language;
  rotatedLandscape: boolean;
  onChange: (next: TouchLayoutConfig) => void;
  onClose: () => void;
}

export function HudButtonEditor({
  layout,
  language,
  rotatedLandscape,
  onChange,
  onClose,
}: HudButtonEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<TouchControlId>('fire');
  const [collapsed, setCollapsed] = useState(false);
  const dragStateRef = useRef<{
    id: TouchControlId;
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const t = UI_TEXT[language].editor;
  const tTouch = UI_TEXT[language].touch;
  const selectedBtn = layout.buttons[selectedId];
  const selectedText = getTouchControlText(selectedId, language);

  const updateSelectedScale = (nextScale: number) => {
    const clamped = Math.round(Math.max(0.55, Math.min(2.0, nextScale)) * 100) / 100;
    onChange(
      sanitizeTouchLayout({
        ...layout,
        buttons: {
          ...layout.buttons,
          [selectedId]: {
            ...selectedBtn,
            scale: clamped,
          },
        },
      }),
    );
  };

  const updateGlobalScale = (nextScale: number) => {
    const clamped = Math.round(Math.max(0.6, Math.min(1.8, nextScale)) * 100) / 100;
    onChange(
      sanitizeTouchLayout({
        ...layout,
        globalScale: clamped,
      }),
    );
  };

  const updateOpacity = (nextOpacity: number) => {
    const clamped = Math.round(Math.max(0.35, Math.min(1.0, nextOpacity)) * 100) / 100;
    onChange(
      sanitizeTouchLayout({
        ...layout,
        opacity: clamped,
      }),
    );
  };

  const handleReset = () => {
    onChange(createDefaultTouchLayout());
  };

  const renderPreviewContent = (id: TouchControlId) => {
    switch (id) {
      case 'joystick':
        return (
          <div className="w-28 h-28 rounded-full bg-[#0d1015]/85 border-2 border-white/30 flex items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-amber-400/90 border-2 border-amber-200" />
          </div>
        );
      case 'fire':
        return (
          <div className="w-20 h-20 rounded-full bg-amber-500/90 border-2 border-amber-200 text-stone-950 flex flex-col items-center justify-center gap-0.5">
            <Crosshair className="w-7 h-7" />
            <span className="text-[10px] font-bold uppercase leading-none">{tTouch.fire}</span>
          </div>
        );
      case 'ads':
        return (
          <div className="w-14 h-14 rounded-full bg-[#0e1116]/90 border border-white/30 text-stone-100 flex flex-col items-center justify-center gap-0.5">
            <Crosshair className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase leading-none">{tTouch.aim}</span>
          </div>
        );
      case 'jump':
        return (
          <div className="w-14 h-14 rounded-full bg-[#0e1116]/90 border border-white/30 text-stone-100 flex flex-col items-center justify-center gap-0.5">
            <ArrowUp className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase leading-none">{tTouch.jump}</span>
          </div>
        );
      case 'crouch':
        return (
          <div className="w-13 h-13 rounded-full bg-[#0e1116]/90 border border-white/30 text-stone-100 flex flex-col items-center justify-center gap-0.5">
            <ArrowDown className="w-4 h-4" />
            <span className="text-[8px] font-bold uppercase leading-none">{tTouch.crouch}</span>
          </div>
        );
      case 'reload':
        return (
          <div className="w-14 h-14 rounded-full bg-[#0e1116]/90 border border-white/30 text-stone-100 flex flex-col items-center justify-center gap-0.5">
            <RotateCw className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase leading-none">{tTouch.reload}</span>
          </div>
        );
      case 'inspect':
        return (
          <div className="w-12 h-12 rounded-full bg-[#0e1116]/90 border border-white/30 text-stone-100 flex flex-col items-center justify-center gap-0.5">
            <Eye className="w-4 h-4" />
            <span className="text-[8px] font-bold uppercase leading-none">{tTouch.inspect}</span>
          </div>
        );
      case 'weaponBar':
        return (
          <div className="flex items-center gap-1 p-1 rounded bg-[#0e1116]/90 border border-white/25 text-[10px] font-bold text-stone-200">
            <span className="px-2 py-1.5 rounded bg-amber-500 text-stone-950">AK-47</span>
            <span className="px-2 py-1.5 rounded bg-white/5">M4A1</span>
            <span className="px-2 py-1.5 rounded bg-white/5">AWP</span>
            <span className="px-2 py-1.5 rounded bg-white/5">{language === 'en' ? 'Knife' : 'Нож'}</span>
          </div>
        );
      case 'utility':
        return (
          <div className="flex items-center gap-1.5">
            <span className="w-10 h-10 rounded bg-[#0e1116]/90 border border-amber-400/50 text-amber-300 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <span className="w-10 h-10 rounded bg-[#0e1116]/90 border border-white/25 text-stone-200 flex items-center justify-center">
              <Pause className="w-4 h-4" />
            </span>
          </div>
        );
    }
  };

  return (
    <div
      ref={editorRef}
      data-testid="hud-button-editor"
      className="fixed inset-0 z-50 bg-[#07090d]/92 select-none touch-none overflow-hidden"
    >
      {/* Subtle tactical grid reference */}
      <div
        className="fixed inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Interactive draggable & selectable buttons preview */}
      {TOUCH_CONTROL_ORDER.map((id) => {
        const btn = layout.buttons[id];
        const isSelected = selectedId === id;
        const effectiveScale = Math.round(btn.scale * layout.globalScale * 100) / 100;
        const controlText = getTouchControlText(id, language);
        return (
          <div
            key={id}
            role="button"
            tabIndex={0}
            aria-label={`${t.dragPrefix} ${controlText.label}`}
            data-editor-button={id}
            style={{
              left: `${btn.xPct}%`,
              top: `${btn.yPct}%`,
              opacity: layout.opacity,
              transform: `translate(-50%, -50%) scale(${effectiveScale})`,
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelectedId(id);
              dragStateRef.current = {
                id,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                origXPct: btn.xPct,
                origYPct: btn.yPct,
              };
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
            }}
            onPointerMove={(e) => {
              const drag = dragStateRef.current;
              if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
              const vw = Math.max(1, editorRef.current?.clientWidth || window.innerWidth);
              const vh = Math.max(1, editorRef.current?.clientHeight || window.innerHeight);
              const mapped = mapRotatedPointerDelta(
                e.clientX - drag.startX,
                e.clientY - drag.startY,
                rotatedLandscape,
              );
              const dxPct = (mapped.dx / vw) * 100;
              const dyPct = (mapped.dy / vh) * 100;
              onChange(
                sanitizeTouchLayout({
                  ...layout,
                  buttons: {
                    ...layout.buttons,
                    [id]: {
                      ...btn,
                      xPct: drag.origXPct + dxPct,
                      yPct: drag.origYPct + dyPct,
                    },
                  },
                }),
              );
            }}
            onPointerUp={(e) => {
              if (dragStateRef.current?.pointerId === e.pointerId) {
                dragStateRef.current = null;
              }
            }}
            onPointerCancel={(e) => {
              if (dragStateRef.current?.pointerId === e.pointerId) {
                dragStateRef.current = null;
              }
            }}
            className={`fixed touch-none cursor-grab active:cursor-grabbing rounded-lg transition-shadow ${
              isSelected
                ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#07090d] z-20'
                : 'z-10'
            }`}
          >
            {renderPreviewContent(id)}
          </div>
        );
      })}

      {/* Floating Compact Editor Control Panel */}
      <div className="fixed top-2 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-16px)] max-w-2xl rounded-md bg-[#11151d]/96 border border-white/18 p-2.5 shadow-2xl touch-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-amber-400 leading-none truncate">
              {t.title}
            </h2>
            <span className="hidden sm:inline text-[11px] text-stone-400 truncate">
              {t.subtitle}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label={collapsed ? t.expandAria : t.collapseAria}
              onClick={() => setCollapsed((prev) => !prev)}
              className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 border border-white/14 text-stone-200 flex items-center cursor-pointer"
            >
              {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 border border-white/14 text-[11px] font-semibold text-stone-200 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.reset}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              {t.save}
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="mt-2 space-y-2">
            {/* Quick selector strip for all 8 controls */}
            <div className="flex flex-wrap gap-1">
              {TOUCH_CONTROL_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedId(id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectedId === id
                      ? 'bg-amber-500 text-stone-950 border-amber-400'
                      : 'bg-[#090c10] text-stone-300 border-white/12 hover:border-white/30'
                  }`}
                >
                  {getTouchControlText(id, language).shortLabel}
                </button>
              ))}
            </div>

            {/* Sliders Grid: Selected Button + All Buttons & Opacity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {/* Selected Button Size */}
              <div className="px-2 py-1.5 rounded bg-[#090c10] border border-white/10">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-stone-200 truncate">
                    <span className="text-amber-400">{selectedText.shortLabel}</span> · {t.sizeSuffix}
                  </span>
                  <span
                    data-testid="selected-button-scale-pct"
                    className="font-mono-hud font-bold text-amber-300 tabular-nums"
                  >
                    {Math.round(selectedBtn.scale * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={t.decreaseSelectedAria}
                    onClick={() => updateSelectedScale(selectedBtn.scale - 0.1)}
                    className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center text-stone-100 shrink-0 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    aria-label={t.selectedSliderAria}
                    type="range"
                    min={0.55}
                    max={2.0}
                    step={0.05}
                    value={selectedBtn.scale}
                    onChange={(e) => updateSelectedScale(Number(e.target.value))}
                    className="flex-1 accent-amber-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={t.increaseSelectedAria}
                    onClick={() => updateSelectedScale(selectedBtn.scale + 0.1)}
                    className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center text-stone-100 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Global Scale + Opacity */}
              <div className="px-2 py-1.5 rounded bg-[#090c10] border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
                  <span>{t.allButtons}</span>
                  <div className="flex items-center gap-2 font-mono-hud tabular-nums">
                    <span data-testid="global-button-scale-pct" className="font-bold text-sky-300">
                      {Math.round(layout.globalScale * 100)}%
                    </span>
                    <span className="text-stone-500">|</span>
                    <span className="text-stone-300">{t.opacityShort} {Math.round(layout.opacity * 100)}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={t.decreaseAllAria}
                    onClick={() => updateGlobalScale(layout.globalScale - 0.1)}
                    className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center text-stone-100 shrink-0 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    aria-label={t.allSliderAria}
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.05}
                    value={layout.globalScale}
                    onChange={(e) => updateGlobalScale(Number(e.target.value))}
                    className="flex-1 accent-sky-400 cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={t.increaseAllAria}
                    onClick={() => updateGlobalScale(layout.globalScale + 0.1)}
                    className="w-7 h-7 rounded bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center text-stone-100 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    aria-label={t.opacitySliderAria}
                    type="range"
                    min={0.35}
                    max={1.0}
                    step={0.05}
                    value={layout.opacity}
                    onChange={(e) => updateOpacity(Number(e.target.value))}
                    className="w-16 accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
