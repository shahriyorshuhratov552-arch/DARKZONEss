import { useEffect } from 'react';
import { Check, Download, Monitor, Smartphone, WifiOff, X } from 'lucide-react';
import { UI_TEXT } from '../game/i18n';
import { buildPcLauncherScripts } from '../game/rules';
import type { Language } from '../game/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface PWAInstallButtonProps {
  language: Language;
  compact?: boolean;
  fullWidth?: boolean;
  isDesktop?: boolean;
}

export function PWAInstallButton({
  language,
  compact = false,
  fullWidth = false,
  isDesktop = false,
}: PWAInstallButtonProps) {
  const { isInstalled, hasNativePrompt, isIOS, showIOSHelp, setShowIOSHelp, promptInstall } =
    usePWAInstall();
  const t = UI_TEXT[language].pwa;
  const tSettings = UI_TEXT[language].settings;

  useEffect(() => {
    if (!showIOSHelp) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setShowIOSHelp(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSHelp, setShowIOSHelp]);

  const installedLabel = isDesktop ? t.installedPcLabel : t.installedLabel;
  const buttonLabel = isDesktop
    ? !fullWidth || compact
      ? t.installPcCompact
      : t.installPc
    : compact
      ? t.installAppCompact
      : t.installApp;
  const buttonHint = isDesktop
    ? hasNativePrompt
      ? t.installPcNativeHint
      : t.installPcManualHint
    : hasNativePrompt
      ? t.installNativeHint
      : t.installManualHint;

  const handleDownloadLauncher = (kind: 'windows' | 'unix') => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const scripts = buildPcLauncherScripts(origin);
    if (kind === 'windows') {
      downloadTextFile('DARKZONE-PC.bat', scripts.windowsBat);
    } else {
      downloadTextFile('DARKZONE-PC.command', scripts.unixCommand);
    }
  };

  if (isInstalled) {
    return (
      <div
        data-testid="pwa-installed-badge"
        className={`rounded-sm bg-[#0e1512]/90 border border-emerald-400/40 text-emerald-300 flex items-center justify-center gap-1.5 font-mono-hud uppercase tracking-wider ${
          fullWidth ? 'w-full py-2 px-3 text-[11px]' : compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-2 text-[11px]'
        }`}
      >
        <Check className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{installedLabel}</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        data-install-platform={isDesktop ? 'pc' : 'mobile'}
        onClick={() => {
          void promptInstall();
        }}
        className={`rounded-sm border flex items-center justify-center gap-1.5 font-display font-bold uppercase tracking-wider transition-colors cursor-pointer ${
          isDesktop
            ? 'border-sky-400/55 bg-sky-500/14 hover:bg-sky-500/24 text-sky-200'
            : 'border-amber-400/60 bg-amber-500/14 hover:bg-amber-500/24 text-amber-300'
        } ${
          fullWidth
            ? 'w-full py-2 px-3 text-xs'
            : compact
              ? 'px-2.5 py-1.5 text-xs'
              : isDesktop
                ? 'px-2.5 py-2 text-xs'
                : 'px-3.5 py-2 text-sm'
        }`}
        title={buttonHint}
      >
        {hasNativePrompt ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : isDesktop ? (
          <Monitor className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="truncate">{buttonLabel}</span>
      </button>

      {showIOSHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c10]/86 p-4"
          onClick={() => setShowIOSHelp(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            data-testid={isDesktop ? 'pc-install-modal' : 'mobile-install-modal'}
            className={`w-full max-w-md rounded-sm bg-[#141820] border p-4 shadow-2xl space-y-3 ${
              isDesktop ? 'border-sky-400/45' : 'border-amber-400/45'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                className={`font-display text-lg font-bold uppercase tracking-wide flex items-center gap-2 ${
                  isDesktop ? 'text-sky-300' : 'text-amber-400'
                }`}
              >
                {isDesktop && <Monitor className="w-4 h-4 shrink-0" />}
                <span>{isDesktop ? t.pcModalTitle : t.modalTitle}</span>
              </h3>
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setShowIOSHelp(false)}
                className="w-8 h-8 flex items-center justify-center rounded-sm bg-white/5 hover:bg-white/10 text-stone-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-200 leading-relaxed">
              {isDesktop ? t.pcStepDesktop : isIOS ? t.iosStep : t.androidStep}
            </p>
            <div className="p-2.5 rounded-sm bg-[#0c0f14] border border-white/10 text-[11px] font-mono-hud text-stone-300">
              {isDesktop ? t.pcActionLine : isIOS ? t.iosActionLine : t.androidActionLine}
            </div>
            {isDesktop && (
              <>
                <div className="p-2.5 rounded-sm bg-[#0c0f14] border border-sky-400/25 space-y-2">
                  <div className="text-[10px] font-mono-hud uppercase tracking-wider text-sky-300">
                    {t.pcLauncherTitle}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="download-win-launcher"
                      onClick={() => handleDownloadLauncher('windows')}
                      className="py-1.5 px-2.5 rounded-sm bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-[11px] font-semibold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.downloadWindows}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="download-unix-launcher"
                      onClick={() => handleDownloadLauncher('unix')}
                      className="py-1.5 px-2.5 rounded-sm bg-white/6 hover:bg-white/12 border border-white/15 text-[11px] font-semibold text-stone-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.downloadMacLinux}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-stone-400 leading-snug">{t.launcherHint}</p>
                </div>
                <div className="p-2.5 rounded-sm bg-[#0c0f14] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono-hud uppercase tracking-wider text-sky-300">
                    {t.pcKeybindsTitle}
                  </div>
                  <p className="text-[11px] text-stone-300 leading-relaxed">
                    {tSettings.pcControlsHint}
                  </p>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowIOSHelp(false)}
              className={`w-full py-2 rounded-sm font-display text-sm font-bold uppercase tracking-wider cursor-pointer ${
                isDesktop
                  ? 'bg-sky-400 hover:bg-sky-300 text-stone-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ language }: { language: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  const t = UI_TEXT[language].pwa;
  return (
    <div
      data-testid="offline-banner"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-sm bg-[#1f1215]/95 border border-rose-500/60 text-rose-200 text-[11px] font-mono-hud uppercase tracking-wider flex items-center gap-1.5 pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
      <span>{t.offlineNotice}</span>
    </div>
  );
}
