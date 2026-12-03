import { Monitor, Smartphone } from 'lucide-react';
import {
  getAkSkinText,
  getAwpSkinText,
  getGloveSkinText,
  getKnifeFullLabel,
  getKnifeSkinText,
  UI_TEXT,
} from '../game/i18n';
import {
  AK_SKIN_ORDER,
  AK_SKINS,
  AWP_SKIN_ORDER,
  AWP_SKINS,
  calculateAccuracy,
  calculateHeadshotRate,
  GLOVE_SKIN_ORDER,
  GLOVE_SKINS,
  KNIFE_SKIN_ORDER,
  KNIFE_SKINS,
} from '../game/rules';
import type {
  GloveSkinId,
  HudSnapshot,
  KnifeSkinId,
  Language,
  ShowcaseKnifeModel,
  WeaponSkinLoadout,
} from '../game/types';

interface PauseOutcomeModalProps {
  hud: HudSnapshot;
  touchActive: boolean;
  language: Language;
  knifeModel: ShowcaseKnifeModel;
  knifeSkin: KnifeSkinId;
  gloveSkin: GloveSkinId;
  weaponSkins: WeaponSkinLoadout;
  onChangeKnifeLoadout: (model: ShowcaseKnifeModel, skin: KnifeSkinId) => void;
  onChangeGloveSkin: (skin: GloveSkinId) => void;
  onChangeWeaponSkins: (next: WeaponSkinLoadout) => void;
  onResume: () => void;
  onRestart: () => void;
  onRespawnTraining?: () => void;
  onOpenSettings: () => void;
  onOpenHudEditor: () => void;
  onOpenPython: () => void;
  onOpenLan?: () => void;
  onToggleControlMode: () => void;
  onReturnToTitle: () => void;
}

export function PauseOutcomeModal({
  hud,
  touchActive,
  language,
  knifeModel,
  knifeSkin,
  gloveSkin,
  weaponSkins,
  onChangeKnifeLoadout,
  onChangeGloveSkin,
  onChangeWeaponSkins,
  onResume,
  onRestart,
  onRespawnTraining,
  onOpenSettings,
  onOpenHudEditor,
  onOpenPython,
  onOpenLan,
  onToggleControlMode,
  onReturnToTitle,
}: PauseOutcomeModalProps) {
  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const isTraining = hud.mode === 'training';
  const isLan = hud.mode === 'lan';
  const isBomb = hud.mode === 'bomb';
  const accuracy = calculateAccuracy(hud.shotsHit, hud.shotsFired);
  const hsRate = calculateHeadshotRate(hud.headshots, hud.kills);
  const eloDelta = hud.duel.lastEloDelta;
  const t = UI_TEXT[language].pause;
  const hudT = UI_TEXT[language].hud;
  const oppPlatformLabel = hud.lan?.opponentPlatform === 'phone' ? hudT.phoneTag : hudT.pcTag;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090c10]/78 p-3 sm:p-4">
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-lg bg-[#141820] border border-white/15 p-5 sm:p-6 shadow-2xl">
        <h2
          className={`font-display text-3xl font-bold tracking-wide ${
            isTraining
              ? 'text-emerald-400'
              : isBomb
                ? isVictory || isPaused
                  ? 'text-amber-400'
                  : 'text-rose-400'
                : isLan
                  ? isVictory || isPaused
                    ? 'text-cyan-300'
                    : 'text-rose-400'
                  : isVictory || isPaused
                    ? 'text-sky-400'
                    : 'text-rose-400'
          }`}
        >
          {isTraining
            ? t.trainingPaused
            : isBomb
              ? isPaused
                ? t.bombPaused
                : isVictory
                  ? t.bombVictory
                  : t.bombDefeat
              : isLan
                ? isPaused
                  ? t.lanPaused
                  : isVictory
                    ? t.lanVictory
                    : t.lanDefeat
                : isPaused
                  ? t.rankedPaused
                  : isVictory
                    ? t.rankedVictory
                    : t.rankedDefeat}
        </h2>
        <p className="mt-1 text-xs text-stone-400">
          {isTraining
            ? t.trainingDesc
            : isBomb && hud.bomb
              ? `de_dust 5×5 · T ${hud.bomb.tRounds} : ${hud.bomb.ctRounds} CT · ${
                  hud.bomb.playerSide === 't' ? 'T' : 'CT'
                }`
              : isLan
                ? `${hud.duel.opponentName} (${oppPlatformLabel}) · ${t.scoreLabel} ${hud.duel.playerRounds} : ${hud.duel.enemyRounds}`
                : `${hud.duel.opponentName} (${hud.duel.opponentElo} ${t.eloUnit}) · ${t.scoreLabel} ${hud.duel.playerRounds} : ${hud.duel.enemyRounds}`}
        </p>

        {/* Stats snapshot */}
        {isTraining || isLan || isBomb ? (
          <div className="grid grid-cols-3 gap-2.5 my-5">
            <div className="p-3 rounded bg-[#0e1116] border border-white/10">
              <div className="text-[11px] text-stone-400">{t.kills}</div>
              <div className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums">
                {hud.kills}
              </div>
            </div>
            <div className="p-3 rounded bg-[#0e1116] border border-white/10">
              <div className="text-[11px] text-stone-400">{t.headshots}</div>
              <div className="font-mono-hud text-lg font-bold text-amber-400 tabular-nums">
                {hud.headshots} <span className="text-xs text-stone-400">({hsRate}%)</span>
              </div>
            </div>
            <div className="p-3 rounded bg-[#0e1116] border border-white/10">
              <div className="text-[11px] text-stone-400">{t.accuracy}</div>
              <div className="font-mono-hud text-base font-bold text-amber-400 tabular-nums">
                {accuracy}%
              </div>
            </div>
          </div>
        ) : (
          <div className="my-5 space-y-2.5">
            <div className="p-3.5 rounded bg-[#0c131d] border border-sky-400/30 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-stone-400">
                  {t.eloRank} · {hud.duel.rankLabel}
                </div>
                <div className="font-mono-hud text-2xl font-bold text-sky-300 tabular-nums mt-0.5">
                  {eloDelta !== null ? (
                    <>
                      <span className="text-stone-400 text-lg">{hud.duel.eloBefore} → </span>
                      <span>{hud.duel.playerElo}</span>
                    </>
                  ) : (
                    <span>
                      {hud.duel.playerElo} {t.eloUnit}
                    </span>
                  )}
                </div>
              </div>
              {eloDelta !== null && (
                <div
                  className={`px-2.5 py-1 rounded font-mono-hud text-sm font-bold ${
                    eloDelta >= 0
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {eloDelta >= 0 ? `+${eloDelta}` : eloDelta} {t.eloUnit}
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded bg-[#0e1116] border border-white/10">
                <div className="text-[11px] text-stone-400">{t.rounds}</div>
                <div className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums">
                  {hud.duel.playerRounds} : {hud.duel.enemyRounds}
                </div>
              </div>
              <div className="p-3 rounded bg-[#0e1116] border border-white/10">
                <div className="text-[11px] text-stone-400">{t.accuracy}</div>
                <div className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums">
                  {accuracy}%
                </div>
              </div>
              <div className="p-3 rounded bg-[#0e1116] border border-white/10">
                <div className="text-[11px] text-stone-400">{t.wl}</div>
                <div className="font-mono-hud text-base font-bold text-amber-400 tabular-nums">
                  {hud.duel.wins} / {hud.duel.losses}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className={`w-full py-3 rounded-md font-semibold text-sm transition-colors cursor-pointer ${
                isTraining
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                  : isBomb
                    ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                    : isLan
                      ? 'bg-cyan-400 hover:bg-cyan-300 text-stone-950'
                      : 'bg-sky-400 hover:bg-sky-300 text-stone-950'
              }`}
            >
              {isTraining ? t.resumeTraining : t.resumeMatch}
            </button>
          ) : isLan ? (
            onOpenLan && (
              <button
                type="button"
                onClick={onOpenLan}
                className="w-full py-3 rounded-md bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.lanLobbyReturn}
              </button>
            )
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className={`w-full py-3 rounded-md font-semibold text-sm transition-colors cursor-pointer ${
                isBomb
                  ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  : 'bg-sky-400 hover:bg-sky-300 text-stone-950'
              }`}
            >
              {t.nextMatch}
            </button>
          )}

          {isPaused && isTraining && onRespawnTraining && (
            <button
              type="button"
              onClick={onRespawnTraining}
              className="w-full py-2.5 rounded-md bg-[#1d232e] hover:bg-[#262e3d] text-emerald-300 border border-emerald-500/30 text-sm font-medium transition-colors cursor-pointer"
            >
              {t.respawnBots}
            </button>
          )}

          {isPaused && !isLan && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-md bg-[#1d232e] hover:bg-[#262e3d] text-stone-100 border border-white/12 text-sm font-medium transition-colors cursor-pointer"
            >
              {t.restart}
            </button>
          )}

          {isPaused && (
            <div className="p-2.5 rounded-md bg-[#0e1116] border border-white/10 space-y-2.5">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1.5">
                  {t.knifeLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['butterfly', 'karambit'] as const).map((modelId) => (
                    <button
                      key={modelId}
                      type="button"
                      data-pause-knife={modelId}
                      onClick={() => onChangeKnifeLoadout(modelId, knifeSkin)}
                      className={`py-2 px-2.5 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                        knifeModel === modelId
                          ? 'bg-amber-500 text-stone-950 border-amber-400'
                          : 'bg-[#161b24] text-stone-300 border-white/12 hover:border-white/30'
                      }`}
                    >
                      {getKnifeFullLabel(modelId, language)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1.5">
                  {t.glovesLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GLOVE_SKIN_ORDER.map((skinId) => {
                    const skin = GLOVE_SKINS[skinId];
                    const skinText = getGloveSkinText(skinId, language);
                    const active = gloveSkin === skinId;
                    return (
                      <button
                        key={skinId}
                        type="button"
                        data-pause-glove={skinId}
                        onClick={() => onChangeGloveSkin(skinId)}
                        className={`py-1.5 px-2.5 rounded text-xs font-semibold border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#161a24] border-amber-400 text-stone-100'
                            : 'bg-[#161b24] text-stone-300 border-white/12 hover:border-white/30'
                        }`}
                      >
                        <span className="truncate">{skinText.name}</span>
                        <span
                          className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1.5">
                  {UI_TEXT[language].modals.knifeSkinLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {KNIFE_SKIN_ORDER.map((skinId) => {
                    const skin = KNIFE_SKINS[skinId];
                    const active = knifeSkin === skinId;
                    return (
                      <button
                        key={skinId}
                        type="button"
                        data-pause-knife-skin={skinId}
                        onClick={() => onChangeKnifeLoadout(knifeModel, skinId)}
                        className={`py-1 px-2 rounded text-[11px] font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#161a24] border-amber-400 text-stone-100'
                            : 'bg-[#161b24] text-stone-300 border-white/12 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                        <span>{getKnifeSkinText(skinId, language).name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1">
                    {UI_TEXT[language].modals.akSkinLabel}
                  </div>
                  <div className="flex flex-col gap-1">
                    {AK_SKIN_ORDER.map((skinId) => (
                      <button
                        key={skinId}
                        type="button"
                        data-pause-ak={skinId}
                        onClick={() => onChangeWeaponSkins({ ...weaponSkins, ak47: skinId })}
                        className={`py-1 px-2 rounded text-[11px] font-semibold border flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                          weaponSkins.ak47 === skinId
                            ? 'bg-[#161a24] border-amber-400 text-stone-100'
                            : 'bg-[#161b24] text-stone-300 border-white/12 hover:border-white/30'
                        }`}
                      >
                        <span className="truncate">{getAkSkinText(skinId, language).name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: AK_SKINS[skinId].accentHex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1">
                    {UI_TEXT[language].modals.awpSkinLabel}
                  </div>
                  <div className="flex flex-col gap-1">
                    {AWP_SKIN_ORDER.map((skinId) => (
                      <button
                        key={skinId}
                        type="button"
                        data-pause-awp={skinId}
                        onClick={() => onChangeWeaponSkins({ ...weaponSkins, sniper: skinId })}
                        className={`py-1 px-2 rounded text-[11px] font-semibold border flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                          weaponSkins.sniper === skinId
                            ? 'bg-[#161a24] border-amber-400 text-stone-100'
                            : 'bg-[#161b24] text-stone-300 border-white/12 hover:border-white/30'
                        }`}
                      >
                        <span className="truncate">{getAwpSkinText(skinId, language).name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: AWP_SKINS[skinId].accentHex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {touchActive ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenSettings}
                className="py-2.5 rounded-md bg-[#1d232e] hover:bg-[#262e3d] text-stone-100 border border-white/12 text-sm font-medium transition-colors cursor-pointer"
              >
                {t.settings}
              </button>
              <button
                type="button"
                onClick={onOpenHudEditor}
                className="py-2.5 rounded-md bg-[#1d232e] hover:bg-[#262e3d] text-amber-300 border border-amber-500/25 text-sm font-medium transition-colors cursor-pointer"
              >
                {t.androidButtons}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full py-2.5 rounded-md bg-[#1d232e] hover:bg-[#262e3d] text-stone-100 border border-white/12 text-sm font-medium transition-colors cursor-pointer"
            >
              {t.settings}
            </button>
          )}
          <button
            type="button"
            data-testid="pause-platform-toggle"
            onClick={onToggleControlMode}
            className={`w-full py-2 rounded-md border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              touchActive
                ? 'bg-[#0e1a28] hover:bg-[#132539] text-sky-300 border-sky-400/45'
                : 'bg-[#161b24] hover:bg-[#1f2633] text-stone-300 border-white/10'
            }`}
          >
            {touchActive ? (
              <>
                <Monitor className="w-3.5 h-3.5 text-sky-300" />
                <span>{t.switchToPc}</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 text-amber-300" />
                <span>{t.switchToAndroid}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPython}
            className="w-full py-2 rounded-md bg-[#161b24] hover:bg-[#1f2633] text-stone-300 border border-white/10 text-xs font-medium transition-colors cursor-pointer"
          >
            {t.pythonCode}
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 rounded-md bg-transparent hover:bg-white/5 text-stone-300 text-sm font-medium transition-colors cursor-pointer"
          >
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
}

