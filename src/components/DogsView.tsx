import { Check, Lock, Sparkles } from 'lucide-react';
import { DOGS, formatBonesCompact, getDogLevelFromXp } from '../game/data';
import type { UiStrings } from '../game/languages';
import type { DogProfile, SaveData } from '../game/types';

interface DogsViewProps {
  save: SaveData;
  strings: UiStrings;
  onUnlockDog: (dog: DogProfile) => void;
  onSelectDog: (dogId: string) => void;
}

function ProceduralDogPortrait({ dog }: { dog: DogProfile }) {
  return (
    <div
      className="w-full h-full flex items-center justify-center relative overflow-hidden"
      style={{
        background: `radial-gradient(circle at 35% 30%, ${dog.bikeColor}44, #0f172a 78%)`,
      }}
    >
      <svg viewBox="0 0 120 120" className="w-28 h-28">
        {/* Ears */}
        <ellipse cx="32" cy="52" rx="12" ry="22" fill={dog.earColor} transform="rotate(14 32 52)" />
        <ellipse cx="88" cy="52" rx="12" ry="22" fill={dog.earColor} transform="rotate(-14 88 52)" />
        {/* Head */}
        <circle cx="60" cy="60" r="32" fill={dog.coatColor} />
        {/* Muzzle */}
        <ellipse cx="60" cy="70" rx="18" ry="13" fill={dog.secondaryColor} />
        {/* Nose */}
        <ellipse cx="60" cy="65" rx="6.5" ry="4.5" fill="#0F172A" />
        {/* Eyes */}
        <circle cx="47" cy="52" r="4" fill="#0F172A" />
        <circle cx="73" cy="52" r="4" fill="#0F172A" />
        <circle cx="48.2" cy="50.8" r="1.4" fill="#FFFFFF" />
        <circle cx="74.2" cy="50.8" r="1.4" fill="#FFFFFF" />
        {/* Smile */}
        <path d="M51 75 Q60 82 69 75" stroke="#0F172A" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        {/* Bike color cap / visor */}
        <rect x="35" y="26" width="50" height="12" rx="6" fill={dog.bikeColor} />
        <rect x="42" y="34" width="36" height="5" rx="2.5" fill="#0F172A" />
      </svg>
    </div>
  );
}

export function DogsView({ save, strings, onUnlockDog, onSelectDog }: DogsViewProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-slate-50">{strings.dogsTitle}</h2>
          <p className="text-sm text-slate-400 mt-1">
            每只巨型骑士狗均拥有独立背景档案、专属重型自行车、独特主动技能与被动特质。主角「邮递小黄」默认出战！
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">可用骨头</div>
          <div className="font-mono-num text-xl font-bold text-amber-400">
            {formatBonesCompact(save.bones)} {strings.bones}
          </div>
          {save.bones >= 10000 && (
            <div className="font-mono-num text-[11px] text-slate-500">{save.bones.toLocaleString()}</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {DOGS.map((dog) => {
          const unlocked = save.unlockedDogs.includes(dog.id);
          const selected = save.selectedDogId === dog.id;
          const xp = save.dogXp[dog.id] || 0;
          const lvInfo = getDogLevelFromXp(xp);
          const canAfford = save.bones >= dog.cost;

          return (
            <div
              key={dog.id}
              className={`rounded-2xl border overflow-hidden transition-colors ${
                selected
                  ? 'bg-slate-800/85 border-amber-500/80'
                  : 'bg-slate-900/85 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
                {/* Portrait */}
                <div className="relative h-44 sm:h-auto bg-slate-950 border-b sm:border-b-0 sm:border-r border-slate-800">
                  {dog.portraitUrl ? (
                    <img
                      src={dog.portraitUrl}
                      alt={dog.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ProceduralDogPortrait dog={dog} />
                  )}
                  <div className="absolute bottom-2 left-2 right-2 bg-slate-950/85 backdrop-blur-sm rounded-md px-2 py-1 text-[11px] font-mono-num text-slate-200 flex justify-between">
                    <span>Lv.{lvInfo.level}</span>
                    <span>
                      {dog.heightMeters}m · {dog.weightKg}kg
                    </span>
                  </div>
                </div>

                {/* Detailed Dossier */}
                <div className="p-5 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-amber-400">{dog.title}</div>
                        <h3 className="text-xl font-bold text-white mt-0.5">
                          {dog.name}{' '}
                          <span className="text-xs font-normal text-slate-400">{dog.enName}</span>
                        </h3>
                      </div>
                      {dog.cost === 0 ? (
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">默认主角</span>
                      ) : (
                        <span className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                          {dog.cost} {strings.bones}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 text-xs text-slate-400 space-y-1">
                      <div>品种：{dog.breed} · 年龄：{dog.age}</div>
                      <div>座驾：{dog.bikeModel}</div>
                      <div>性格：{dog.personality}</div>
                      <div>最爱零食：{dog.favoriteTreat} · 叫声：{dog.barkStyle}</div>
                    </div>

                    <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{dog.intro}</p>

                    {/* Active Skill + Passive */}
                    <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          主动技能 [E]：{dog.skill.name}（冷却 {dog.skill.cooldownSec}s · 持续 {dog.skill.durationSec}s）
                        </span>
                      </div>
                      <p className="text-slate-400 leading-relaxed">{dog.skill.description}</p>
                      <div className="text-sky-300">
                        被动特质【{dog.passiveName}】：<span className="text-slate-400">{dog.passiveDesc}</span>
                      </div>
                    </div>

                    {/* 5 Core Attributes */}
                    <div className="mt-3 grid grid-cols-5 gap-2 text-center font-mono-num">
                      {[
                        ['速度', dog.stats.speed],
                        ['护甲', dog.stats.armor],
                        ['敏捷', dog.stats.agility],
                        ['耐力', dog.stats.stamina],
                        ['火力', dog.stats.firepower],
                      ].map(([lbl, val]) => (
                        <div key={String(lbl)} className="rounded-lg bg-slate-950/90 border border-slate-800 py-1.5">
                          <div className="text-[10px] text-slate-400">{lbl}</div>
                          <div className="text-xs font-bold text-slate-100">{val}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* XP & Action */}
                  <div className="pt-2 flex items-center justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex justify-between text-[11px] text-slate-400 font-mono-num">
                        <span>经验 Lv.{lvInfo.level}</span>
                        <span>
                          {lvInfo.currentXp}/{lvInfo.nextLevelXp}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 mt-1 overflow-hidden">
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.min(100, (lvInfo.currentXp / lvInfo.nextLevelXp) * 100)}%` }}
                        />
                      </div>
                    </div>

                    {selected ? (
                      <button
                        disabled
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        当前出战
                      </button>
                    ) : unlocked ? (
                      <button
                        onClick={() => onSelectDog(dog.id)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                      >
                        选择出战
                      </button>
                    ) : (
                      <button
                        onClick={() => onUnlockDog(dog)}
                        disabled={!canAfford}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          canAfford
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {strings.unlock} ({dog.cost})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
