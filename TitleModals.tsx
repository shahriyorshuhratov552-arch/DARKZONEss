import { useState } from 'react';
import { RotateCcw, Swords, Target, Trophy, User, X } from 'lucide-react';
import {
  getAkSkinText,
  getAwpSkinText,
  getGloveSkinText,
  getKnifeFullLabel,
  getKnifeSkinText,
  getLocalizedRank,
  getWeaponDisplayName,
  UI_TEXT,
} from '../game/i18n';
import {
  AK_SKIN_ORDER,
  AK_SKINS,
  AWP_SKIN_ORDER,
  AWP_SKINS,
  calculateAccuracy,
  calculateHeadshotRate,
  DUEL_START_ELO,
  getPlayerLevel,
  GLOVE_SKIN_ORDER,
  GLOVE_SKINS,
  KNIFE_SKIN_ORDER,
  KNIFE_SKINS,
  WEAPON_ORDER,
} from '../game/rules';
import type {
  CareerStats,
  DuelHudState,
  GameSettings,
  GloveSkinId,
  KnifeSkinId,
  ShowcaseKnifeModel,
  ShowcaseMode,
  WeaponId,
  WeaponSkinLoadout,
} from '../game/types';

export type TitleDrawerTab = 'profile' | 'stats' | 'inventory' | 'visuals';

interface TitleModalsProps {
  activeTab: TitleDrawerTab;
  callsign: string;
  duel: DuelHudState;
  career: CareerStats;
  selectedWeapon: WeaponId;
  knifeModel: ShowcaseKnifeModel;
  knifeSkin: KnifeSkinId;
  gloveSkin: GloveSkinId;
  weaponSkins: WeaponSkinLoadout;
  showcaseMode: ShowcaseMode;
  settings: GameSettings;
  onChangeCallsign: (next: string) => void;
  onResetDuelElo: () => void;
  onSelectWeapon: (w: WeaponId) => void;
  onChangeKnifeLoadout: (model: ShowcaseKnifeModel, skin: KnifeSkinId) => void;
  onChangeGloveSkin: (skin: GloveSkinId) => void;
  onChangeWeaponSkins: (next: WeaponSkinLoadout) => void;
  onChangeShowcaseMode: (mode: ShowcaseMode) => void;
  onChangeSettings: (next: GameSettings) => void;
  onClose: () => void;
}

export function TitleModals({
  activeTab,
  callsign,
  duel,
  career,
  selectedWeapon,
  knifeModel,
  knifeSkin,
  gloveSkin,
  weaponSkins,
  showcaseMode,
  settings,
  onChangeCallsign,
  onResetDuelElo,
  onSelectWeapon,
  onChangeKnifeLoadout,
  onChangeGloveSkin,
  onChangeWeaponSkins,
  onChangeShowcaseMode,
  onChangeSettings,
  onClose,
}: TitleModalsProps) {
  const [draftName, setDraftName] = useState(callsign);
  const lang = settings.language;
  const t = UI_TEXT[lang].modals;
  const rank = getLocalizedRank(duel.playerElo, lang);
  const level = getPlayerLevel(duel.playerElo, duel.wins);
  const totalMatches = duel.wins + duel.losses;
  const winRate = totalMatches > 0 ? Math.round((duel.wins / totalMatches) * 100) : 0;
  const careerAcc = calculateAccuracy(career.totalShotsHit, career.totalShotsFired);
  const careerHs = calculateHeadshotRate(career.totalHeadshots, career.totalKills);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060709]/84 p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-md bg-[#0f1116] border border-white/14 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            {activeTab === 'profile' && <User className="w-5 h-5 text-amber-400" />}
            {activeTab === 'stats' && <Trophy className="w-5 h-5 text-amber-400" />}
            {activeTab === 'inventory' && <Swords className="w-5 h-5 text-amber-400" />}
            {activeTab === 'visuals' && <Target className="w-5 h-5 text-amber-400" />}
            <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-stone-100">
              {activeTab === 'profile' && t.profileTitle}
              {activeTab === 'stats' && t.statsTitle}
              {activeTab === 'inventory' && t.inventoryTitle}
              {activeTab === 'visuals' && t.visualsTitle}
            </h2>
          </div>
          <button
            type="button"
            aria-label={t.closeWindow}
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/12 text-stone-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeTab === 'profile' && (
          <div className="space-y-4">
            <div className="p-4 rounded bg-[#0a0b0e] border border-white/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-stone-400">{t.callsign}</div>
                <div className="font-display text-2xl font-bold text-stone-100 uppercase">
                  {callsign}
                </div>
                <div className="text-xs text-amber-400 font-mono-hud mt-0.5">
                  {t.levelFull} {level} · {duel.playerElo} ELO · {rank.label}
                </div>
              </div>
              <div className="w-14 h-14 rounded bg-[#14171f] border border-amber-400/50 flex items-center justify-center font-display text-2xl font-bold text-amber-300">
                {callsign.slice(0, 1).toUpperCase()}
              </div>
            </div>

            <div>
              <label htmlFor="player-callsign" className="block text-xs text-stone-300 mb-1.5">
                {t.changeCallsign}
              </label>
              <div className="flex gap-2">
                <input
                  id="player-callsign"
                  type="text"
                  maxLength={18}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded bg-[#090a0d] border border-white/15 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                  placeholder="DARKZONE"
                />
                <button
                  type="button"
                  onClick={() => onChangeCallsign(draftName)}
                  className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  {t.save}
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <div className="text-xs text-stone-400">
                {t.resetHint} {DUEL_START_ELO} ELO
              </div>
              <button
                type="button"
                onClick={onResetDuelElo}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white/5 hover:bg-white/12 border border-white/12 text-xs font-semibold text-stone-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.resetElo}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded bg-[#0a0b0e] border border-white/10">
                <div className="text-[11px] uppercase text-stone-400">{t.currentElo}</div>
                <div className="font-mono-hud text-xl font-bold text-amber-400 tabular-nums mt-0.5">
                  {duel.playerElo}
                </div>
              </div>
              <div className="p-3 rounded bg-[#0a0b0e] border border-white/10">
                <div className="text-[11px] uppercase text-stone-400">{t.bestElo}</div>
                <div className="font-mono-hud text-xl font-bold text-sky-300 tabular-nums mt-0.5">
                  {duel.bestElo}
                </div>
              </div>
              <div className="p-3 rounded bg-[#0a0b0e] border border-white/10">
                <div className="text-[11px] uppercase text-stone-400">{t.winRate}</div>
                <div className="font-mono-hud text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                  {winRate}%
                </div>
              </div>
              <div className="p-3 rounded bg-[#0a0b0e] border border-white/10">
                <div className="text-[11px] uppercase text-stone-400">{t.streak}</div>
                <div className="font-mono-hud text-xl font-bold text-stone-100 tabular-nums mt-0.5">
                  {duel.streak > 0 ? `+${duel.streak}` : duel.streak}
                </div>
              </div>
            </div>

            <div className="p-4 rounded bg-[#0a0b0e] border border-white/10 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.rank}</div>
                <div className={`font-display text-lg font-bold ${rank.colorClass}`}>{rank.label}</div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.winLoss}</div>
                <div className="font-mono-hud text-lg font-bold text-stone-100 tabular-nums">
                  {duel.wins} / {duel.losses}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.opponent}</div>
                <div className="text-xs font-semibold text-amber-300 mt-1">
                  {duel.opponentName} · {duel.opponentElo}
                </div>
              </div>
            </div>

            <div className="p-4 rounded bg-[#0a0b0e] border border-white/10 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.kills}</div>
                <div className="font-mono-hud text-lg font-bold text-stone-100 tabular-nums">
                  {career.totalKills}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.headshots}</div>
                <div className="font-mono-hud text-lg font-bold text-amber-400 tabular-nums">
                  {career.totalHeadshots} <span className="text-xs text-stone-400">({careerHs}%)</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase text-stone-400">{t.accuracy}</div>
                <div className="font-mono-hud text-lg font-bold text-emerald-400 tabular-nums">
                  {careerAcc}%
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.showcaseLabel}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['knife', 'gloves', 'ak47', 'sniper'] as const).map((modeId) => {
                  const label =
                    modeId === 'knife'
                      ? t.showcaseKnife
                      : modeId === 'gloves'
                        ? t.showcaseGloves
                        : modeId === 'ak47'
                          ? t.showcaseAk
                          : t.showcaseAwp;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      data-modal-showcase={modeId}
                      onClick={() => onChangeShowcaseMode(modeId)}
                      className={`py-2 px-2 rounded text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                        showcaseMode === modeId
                          ? 'bg-amber-500 text-stone-950 border-amber-400'
                          : 'bg-[#0a0b0e] text-stone-300 border-white/12 hover:border-white/30'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.knifeModelLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['butterfly', 'karambit'] as const).map((modelId) => (
                  <button
                    key={modelId}
                    type="button"
                    data-knife-model={modelId}
                    onClick={() => {
                      onChangeKnifeLoadout(modelId, knifeSkin);
                      onChangeShowcaseMode('knife');
                    }}
                    className={`py-2.5 px-3 rounded text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                      knifeModel === modelId
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-[#0a0b0e] text-stone-300 border-white/12 hover:border-white/30'
                    }`}
                  >
                    {getKnifeFullLabel(modelId, lang)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.knifeSkinLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {KNIFE_SKIN_ORDER.map((skinId) => {
                  const skin = KNIFE_SKINS[skinId];
                  const skinText = getKnifeSkinText(skinId, lang);
                  const active = knifeSkin === skinId;
                  return (
                    <button
                      key={skinId}
                      type="button"
                      data-knife-skin={skinId}
                      onClick={() => {
                        onChangeKnifeLoadout(knifeModel, skinId);
                        onChangeShowcaseMode('knife');
                      }}
                      className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#161a24] border-amber-400 text-stone-100'
                          : 'bg-[#0a0b0e] border-white/10 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold uppercase">{skinText.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">{skinText.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.gloveSkinLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {GLOVE_SKIN_ORDER.map((skinId) => {
                  const skin = GLOVE_SKINS[skinId];
                  const skinText = getGloveSkinText(skinId, lang);
                  const active = gloveSkin === skinId;
                  return (
                    <button
                      key={skinId}
                      type="button"
                      data-glove-skin={skinId}
                      onClick={() => {
                        onChangeGloveSkin(skinId);
                        onChangeShowcaseMode('gloves');
                      }}
                      className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#161a24] border-amber-400 text-stone-100'
                          : 'bg-[#0a0b0e] border-white/10 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold uppercase">{skinText.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">{skinText.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.akSkinLabel}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {AK_SKIN_ORDER.map((skinId) => {
                  const skin = AK_SKINS[skinId];
                  const skinText = getAkSkinText(skinId, lang);
                  const active = weaponSkins.ak47 === skinId;
                  return (
                    <button
                      key={skinId}
                      type="button"
                      data-ak-skin={skinId}
                      onClick={() => {
                        onChangeWeaponSkins({ ...weaponSkins, ak47: skinId });
                        onChangeShowcaseMode('ak47');
                      }}
                      className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#161a24] border-amber-400 text-stone-100'
                          : 'bg-[#0a0b0e] border-white/10 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold uppercase">{skinText.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">{skinText.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.awpSkinLabel}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {AWP_SKIN_ORDER.map((skinId) => {
                  const skin = AWP_SKINS[skinId];
                  const skinText = getAwpSkinText(skinId, lang);
                  const active = weaponSkins.sniper === skinId;
                  return (
                    <button
                      key={skinId}
                      type="button"
                      data-awp-skin={skinId}
                      onClick={() => {
                        onChangeWeaponSkins({ ...weaponSkins, sniper: skinId });
                        onChangeShowcaseMode('sniper');
                      }}
                      className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#161a24] border-amber-400 text-stone-100'
                          : 'bg-[#0a0b0e] border-white/10 text-stone-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-sm font-bold uppercase truncate">{skinText.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: skin.accentHex }}
                        />
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5 line-clamp-2">{skinText.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.startingWeaponLabel}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {WEAPON_ORDER.map((id, idx) => {
                  const active = selectedWeapon === id;
                  const label = getWeaponDisplayName(id, knifeModel, lang, true);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectWeapon(id)}
                      className={`px-2.5 py-2 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-stone-950 border-amber-400'
                          : 'bg-[#0a0b0e] text-stone-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span className="font-mono-hud opacity-75 mr-1">{idx + 1}</span>
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'visuals' && (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                {t.graphicsQuality}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['high', 'medium'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, graphicsQuality: q })}
                    className={`py-2 rounded text-xs font-bold uppercase border transition-colors cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-[#0a0b0e] text-stone-300 border-white/12 hover:border-white/25'
                    }`}
                  >
                    {q === 'high' ? t.high : t.medium}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <label htmlFor="vis-shadows" className="text-sm text-stone-200">
                {t.dynamicShadows}
              </label>
              <input
                id="vis-shadows"
                type="checkbox"
                checked={settings.shadows}
                onChange={(e) => onChangeSettings({ ...settings, shadows: e.target.checked })}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-stone-300 mb-1">
                <label htmlFor="vis-fov">{t.fov}</label>
                <span className="font-mono-hud tabular-nums">{settings.fov}°</span>
              </div>
              <input
                id="vis-fov"
                type="range"
                min={65}
                max={105}
                step={1}
                value={settings.fov}
                onChange={(e) => onChangeSettings({ ...settings, fov: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
        >
          {t.done}
        </button>
      </div>
    </div>
  );
}

