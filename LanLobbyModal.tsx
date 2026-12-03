import { useState } from 'react';
import { Check, Copy, Monitor, Plus, Smartphone, Wifi, X } from 'lucide-react';
import { UI_TEXT } from '../game/i18n';
import { sanitizeRoomCode, type DevicePlatform, type LanRoomSummary } from '../game/lanProtocol';
import type { Language } from '../game/types';

interface LanLobbyModalProps {
  language: Language;
  callsign: string;
  myPlatform: DevicePlatform;
  connected: boolean;
  waitingRoomCode: string | null;
  rooms: LanRoomSummary[];
  lanIps: string[];
  port: number;
  error: string | null;
  initialRoomCode?: string;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function LanLobbyModal({
  language,
  callsign,
  myPlatform,
  connected,
  waitingRoomCode,
  rooms,
  lanIps,
  port,
  error,
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}: LanLobbyModalProps) {
  const [joinCode, setJoinCode] = useState(() => sanitizeRoomCode(initialRoomCode));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const t = UI_TEXT[language].lan;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = waitingRoomCode
    ? `${currentOrigin}?room=${waitingRoomCode}`
    : currentOrigin;

  const copyText = (key: string, value: string) => {
    try {
      void navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard API may require focus/HTTPS
    }
  };

  return (
    <div
      data-testid="lan-lobby-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-[#141820] border border-cyan-400/35 p-4 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Wifi className="w-5 h-5 text-cyan-400 shrink-0" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100 uppercase leading-none">
                {t.title}
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-stone-400">{t.subtitle}</p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              if (waitingRoomCode) onLeaveRoom();
              onClose();
            }}
            className="w-8 h-8 rounded bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-stone-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Device identity + Connection bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#0e1116] border border-white/10 text-xs">
          <div className="flex items-center gap-2 text-stone-200">
            {myPlatform === 'phone' ? (
              <Smartphone className="w-4 h-4 text-emerald-400" />
            ) : (
              <Monitor className="w-4 h-4 text-sky-400" />
            )}
            <span className="font-semibold">{callsign}</span>
            <span className="px-1.5 py-0.5 rounded bg-white/8 text-[10px] font-mono-hud uppercase tracking-wider text-cyan-300">
              {myPlatform === 'phone' ? t.phone : t.pc}
            </span>
          </div>
          <span
            className={`text-[11px] font-mono-hud uppercase tracking-wider ${
              connected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connected ? t.connected : t.connecting}
          </span>
        </div>

        {error && (
          <div
            data-testid="lan-error"
            className="mt-3 px-3 py-2 rounded bg-rose-500/15 border border-rose-400/40 text-xs text-rose-300"
          >
            {error}
          </div>
        )}

        {waitingRoomCode ? (
          <div className="mt-4 p-4 rounded-md bg-[#0e151f] border border-cyan-400/45 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-cyan-300">
                  {t.waitingTitle}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-xs text-stone-400">{t.roomCodeLabel}:</span>
                  <span
                    data-testid="lan-room-code"
                    className="font-mono-hud text-3xl font-bold tracking-[0.2em] text-white"
                  >
                    {waitingRoomCode}
                  </span>
                </div>
              </div>
              <button
                type="button"
                data-testid="lan-leave-room-btn"
                onClick={onLeaveRoom}
                className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer"
              >
                {t.leaveRoom}
              </button>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">{t.waitingHint}</p>

            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1">
                {t.shareLink}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#090c10] border border-white/12 text-xs font-mono-hud text-stone-200"
                />
                <button
                  type="button"
                  onClick={() => copyText('url', shareUrl)}
                  className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-stone-950 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === 'url' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {t.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {t.copyLink}
                    </>
                  )}
                </button>
              </div>
            </div>

            {lanIps.length > 0 && (
              <div className="pt-1 border-t border-white/10">
                <div className="text-[11px] text-stone-400 mb-1">{t.wifiHint}</div>
                <div className="flex flex-wrap gap-1.5">
                  {lanIps.map((ip) => {
                    const lanUrl = `http://${ip}:${port}?room=${waitingRoomCode}`;
                    return (
                      <button
                        key={ip}
                        type="button"
                        onClick={() => copyText(ip, lanUrl)}
                        className="px-2 py-1 rounded bg-[#090c10] hover:bg-white/5 border border-white/12 text-[11px] font-mono-hud text-cyan-300 cursor-pointer"
                      >
                        {copiedKey === ip ? `${t.copied}: ` : ''}
                        {ip}:{port}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Primary Create Room CTA + Manual Code Join */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="lan-create-room-btn"
                onClick={onCreateRoom}
                className="py-3 px-4 rounded-md bg-cyan-500 hover:bg-cyan-400 text-stone-950 font-display font-bold text-base uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {t.createRoom}
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = sanitizeRoomCode(joinCode);
                  if (cleaned.length >= 4) {
                    onJoinRoom(cleaned);
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  data-testid="lan-code-input"
                  value={joinCode}
                  onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
                  placeholder={t.codePlaceholder}
                  maxLength={6}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-md bg-[#0e1116] border border-white/15 focus:border-cyan-400 outline-none font-mono-hud text-sm text-stone-100 uppercase tracking-widest"
                />
                <button
                  type="submit"
                  data-testid="lan-join-code-btn"
                  disabled={joinCode.length < 4}
                  className="px-3.5 py-2.5 rounded-md bg-[#1c2330] hover:bg-[#263042] disabled:opacity-45 border border-cyan-400/40 text-cyan-300 text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                >
                  {t.joinBtn}
                </button>
              </form>
            </div>

            {/* Live Open Rooms List */}
            <div>
              <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-2">
                {t.openRooms} ({rooms.length})
              </div>
              {rooms.length === 0 ? (
                <div className="p-4 rounded bg-[#0e1116] border border-white/10 text-xs text-stone-400 text-center">
                  {t.noRooms}
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {rooms.map((room) => (
                    <div
                      key={room.code}
                      data-testid={`lan-room-row-${room.code}`}
                      className="px-3 py-2.5 rounded bg-[#0e1116] border border-white/12 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-hud text-sm font-bold text-cyan-300 tracking-wider shrink-0">
                          #{room.code}
                        </span>
                        <span className="text-sm font-semibold text-stone-100 truncate">
                          {room.hostName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 text-[10px] font-mono-hud uppercase text-stone-300 shrink-0">
                          {room.hostPlatform === 'phone' ? (
                            <Smartphone className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Monitor className="w-3 h-3 text-sky-400" />
                          )}
                          {room.hostPlatform === 'phone' ? t.phone : t.pc}
                        </span>
                      </div>
                      {room.status === 'waiting' ? (
                        <button
                          type="button"
                          data-testid={`lan-join-room-${room.code}`}
                          onClick={() => onJoinRoom(room.code)}
                          className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0"
                        >
                          {t.joinBtn}
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono-hud uppercase text-amber-400 shrink-0">
                          {t.inProgress}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {lanIps.length > 0 && (
              <div className="px-3 py-2 rounded bg-[#0e1116] border border-white/10 text-[11px] text-stone-400">
                <span>{t.wifiHint} </span>
                <span className="font-mono-hud text-cyan-300">
                  {lanIps.map((ip) => `http://${ip}:${port}`).join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
