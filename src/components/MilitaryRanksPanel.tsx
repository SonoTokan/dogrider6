import { ArrowUpCircle, Check, Lock, Medal, Shield } from 'lucide-react';
import {
  formatBonesCompact,
  getMilitaryRank,
  getNextMilitaryRank,
  MILITARY_RANKS,
} from '../game/data';
import type { UiStrings } from '../game/languages';
import type { MilitaryRankCategory, SaveData } from '../game/types';
import { RankInsignia } from './RankInsignia';

interface MilitaryRanksPanelProps {
  save: SaveData;
  strings: UiStrings;
  onPromoteRank: () => void;
}

const CATEGORY_ORDER: MilitaryRankCategory[] = ['士兵', '士官', '尉官', '校官', '将官', '元帅'];

export function MilitaryRanksPanel({ save, strings, onPromoteRank }: MilitaryRanksPanelProps) {
  const currentRank = getMilitaryRank(save.militaryRankLevel);
  const nextRank = getNextMilitaryRank(save.militaryRankLevel);
  const canPromote = Boolean(nextRank && save.bones >= nextRank.costBones);
  const progressPct = nextRank
    ? Math.min(100, (save.bones / Math.max(1, nextRank.costBones)) * 100)
    : 100;

  return (
    <div className="space-y-8">
      {/* TOP SHOWCASE: Current Rank + Next Promotion Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Current Rank Card */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/95 border border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <RankInsignia rank={currentRank} size="lg" />
              <div>
                <div className="text-xs text-slate-400">
                  当前军阶 · Lv.{currentRank.level} / {MILITARY_RANKS.length} · {currentRank.category}
                </div>
                <h3
                  className="font-display text-2xl md:text-3xl font-bold mt-0.5"
                  style={{ color: currentRank.insigniaColor }}
                >
                  {currentRank.name}
                </h3>
                <div className="text-xs text-slate-400 mt-0.5">{currentRank.enName}</div>
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="text-[11px] text-slate-400">可用骨头资产</div>
              <div className="text-xl font-bold text-amber-400">
                {formatBonesCompact(save.bones)} {strings.bones}
              </div>
              <div className="text-[11px] text-slate-500">{save.bones.toLocaleString()}</div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{currentRank.motto}</p>

          {/* Active Permanent Combat & Economy Multipliers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-num">
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">全武器伤害</div>
              <div className="text-lg font-bold text-rose-400 mt-0.5">
                +{currentRank.damageBonusPct}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">骨头收益倍率</div>
              <div className="text-lg font-bold text-amber-400 mt-0.5">
                +{currentRank.boneBonusPct.toLocaleString()}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">最大生命加成</div>
              <div className="text-lg font-bold text-emerald-400 mt-0.5">
                +{currentRank.hpBonus.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
              <div className="text-[11px] text-slate-400">技能冷却缩减</div>
              <div className="text-lg font-bold text-sky-400 mt-0.5">
                -{currentRank.skillCdrPct}%
              </div>
            </div>
          </div>
        </div>

        {/* Next Promotion Action Card */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/95 border border-amber-500/35 p-6 flex flex-col justify-between gap-4">
          {nextRank ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                    <Medal className="w-3.5 h-3.5" />
                    下一军阶晋升目标 · Lv.{nextRank.level}
                  </div>
                  <div className="text-xl font-bold text-white mt-1">{nextRank.name}</div>
                  <div className="text-xs text-slate-400">
                    {nextRank.category} · {nextRank.enName}
                  </div>
                </div>
                <RankInsignia rank={nextRank} size="md" />
              </div>

              <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-2 text-xs font-mono-num">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">晋升所需骨头</span>
                  <span className="text-amber-300 font-bold">
                    {formatBonesCompact(nextRank.costBones)} ({nextRank.costBones.toLocaleString()})
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-200"
                    style={{ width: `${Math.max(2, progressPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>筹集进度 {progressPct.toFixed(1)}%</span>
                  <span>
                    {canPromote
                      ? '骨头充足，可立即授衔！'
                      : `还差 ${formatBonesCompact(nextRank.costBones - save.bones)} 骨头`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-num text-emerald-300">
                <div>伤害 → +{nextRank.damageBonusPct}%</div>
                <div>骨头 → +{nextRank.boneBonusPct.toLocaleString()}%</div>
                <div>生命 → +{nextRank.hpBonus.toLocaleString()}</div>
                <div>冷却 → -{nextRank.skillCdrPct}%</div>
              </div>

              <button
                onClick={onPromoteRank}
                disabled={!canPromote}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                  canPromote
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg shadow-amber-500/20'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                {canPromote
                  ? `立即晋升「${nextRank.name}」(-${formatBonesCompact(nextRank.costBones)} 骨头)`
                  : `需 ${formatBonesCompact(nextRank.costBones)} 骨头解锁晋升`}
              </button>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-3">
              <Shield className="w-10 h-10 text-amber-400" />
              <div className="font-display text-2xl font-bold text-amber-300">
                已登顶至高元帅军阶！
              </div>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                你已消耗十五亿骨头解锁「帝国元帅·巨犬战神」，坐拥 +400% 全武器伤害与 +450,000% 骨头收益！
              </p>
            </div>
          )}
        </div>
      </section>

      {/* FULL 18-TIER MILITARY LADDER GROUPED BY CATEGORY (1千 → 15亿骨头) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">
              全 18 级铁骑军阶谱系（1千 → 15亿骨头）
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              每一级军阶均永久叠加武器伤害、最大生命、技能冷却与指数级骨头收益倍率，助你一路冲击亿元将星与十五亿帝国元帅。
            </p>
          </div>
          <div className="text-xs font-mono-num text-slate-400">
            已授衔 {currentRank.level} / {MILITARY_RANKS.length}
          </div>
        </div>

        <div className="space-y-6">
          {CATEGORY_ORDER.map((category) => {
            const ranksInCat = MILITARY_RANKS.filter((r) => r.category === category);
            return (
              <div key={category} className="space-y-3">
                <div className="flex items-center gap-3 text-xs font-semibold text-slate-300">
                  <span>{category}阶梯</span>
                  <span className="h-px flex-1 bg-slate-800" />
                  <span className="text-slate-500 font-mono-num">
                    Lv.{ranksInCat[0].level}
                    {ranksInCat.length > 1 ? ` - Lv.${ranksInCat[ranksInCat.length - 1].level}` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ranksInCat.map((rank) => {
                    const achieved = save.militaryRankLevel >= rank.level;
                    const isCurrent = save.militaryRankLevel === rank.level;
                    const isNext = nextRank?.level === rank.level;

                    return (
                      <div
                        key={rank.id}
                        className={`rounded-xl p-4 border transition-colors ${
                          isCurrent
                            ? 'bg-amber-500/10 border-amber-400'
                            : isNext
                            ? 'bg-slate-900 border-amber-500/45'
                            : achieved
                            ? 'bg-slate-900/90 border-emerald-500/35'
                            : 'bg-slate-900/60 border-slate-800/90'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <RankInsignia rank={rank} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-slate-400">
                                <span>Lv.{rank.level}</span>
                                <span>·</span>
                                <span style={{ color: rank.insigniaColor }}>{rank.category}</span>
                              </div>
                              <div className="text-sm font-bold text-white truncate">{rank.name}</div>
                            </div>
                          </div>

                          <div className="shrink-0 text-right font-mono-num">
                            {isCurrent ? (
                              <span className="text-[11px] font-bold text-amber-300">当前军阶</span>
                            ) : achieved ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                                <Check className="w-3.5 h-3.5" />
                                已授衔
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Lock className="w-3 h-3" />
                                未解锁
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono-num">
                          <span className="text-slate-400">晋升骨头</span>
                          <span className="font-bold text-amber-300">
                            {rank.costBones === 0
                              ? '初始军阶'
                              : `${formatBonesCompact(rank.costBones)} (${rank.costBones.toLocaleString()})`}
                          </span>
                        </div>

                        <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] font-mono-num text-slate-300">
                          <div>伤害 +{rank.damageBonusPct}%</div>
                          <div className="text-amber-300">骨头 +{rank.boneBonusPct.toLocaleString()}%</div>
                          <div>生命 +{rank.hpBonus.toLocaleString()}</div>
                          <div>冷却 -{rank.skillCdrPct}%</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
