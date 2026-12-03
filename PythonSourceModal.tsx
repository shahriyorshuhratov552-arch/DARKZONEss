import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import pythonSource from '../../python/war_zone_3d.py?raw';
import { UI_TEXT } from '../game/i18n';
import type { Language } from '../game/types';

interface PythonSourceModalProps {
  language: Language;
  onClose: () => void;
}

export function PythonSourceModal({ language, onClose }: PythonSourceModalProps) {
  const [copied, setCopied] = useState(false);
  const t = UI_TEXT[language].python;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pythonSource);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([pythonSource], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'war_zone_3d.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c10]/85 p-4">
      <div className="w-full max-w-4xl max-h-full flex flex-col rounded-lg bg-[#141820] border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-bold text-stone-100">
              DARKZONE — Python (Ursina + Pygame + OpenGL)
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {t.install}{' '}
              <code className="text-amber-300 font-mono-hud">pip install ursina panda3d pygame PyOpenGL numpy</code>{' '}
              · {t.run}{' '}
              <code className="text-amber-300 font-mono-hud">python war_zone_3d.py</code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#1d232e] hover:bg-[#262e3d] text-xs font-semibold text-stone-100 border border-white/12 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t.copied : t.copy}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-stone-950 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.download}
            </button>
            <button
              type="button"
              aria-label={t.closeAria}
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded hover:bg-white/10 text-stone-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-5 text-xs font-mono-hud text-stone-200 bg-[#0b0e13] leading-relaxed select-text">
          <code>{pythonSource}</code>
        </pre>
      </div>
    </div>
  );
}
