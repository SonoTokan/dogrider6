import { ArrowUpCircle, Flame, Medal } from 'lucide-react';
import {
  formatBonesCompact,
  getMilitaryRank,
  getTalismanUpgradeCost,
  MILITARY_RANKS,
  TALISMANS,
} from '../game/data';
import type { UiStrings } from '../game/languages';
import type { SaveData, TalismanDef } from '../game/types';
import { MilitaryRanksPanel } from './MilitaryRanksPanel';

export type WorkshopTab = 'talismans' | 'ranks';

interface TalismansViewProps {
  save: SaveData;
  strings: UiStrings;
  activeTab: WorkshopTab;
  onChangeTab: (tab: WorkshopTab) => void;
  onUpgradeTalisman: (talisman: TalismanDef) => void;
  onPromoteRank: () => void;
}

export function TalismansView({
  save,
  strings,
  activeTab,
  onChangeTab,
  onUpgradeTalisman,
  onPromoteRank,
}: TalismansViewProps) {
  const currentRank = getMilitaryRank(save.militaryRankLevel);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-3xl font-bold text-slate-50">
              {activeTab === 'ranks' ? '铁骑军阶晋升大厅' : strings.talismanTitle}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {activeTab === 'ranks'
                ? '消耗高额骨头（1千 → 15亿）晋升 18 级军阶，永久获得武器伤害、最大生命、技能冷却与超高骨头倍率加成。'
                : '消耗骨头永久升级「狗狗经验符」「手枪符」「冲锋枪符」「步枪符」，所有增益在单人、生存、多人、合作与轴心国入侵中全面生效。'}
            </p>
          </div>

          {/* Segmented Sub-Tab Switcher */}
          <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              onClick={() => onChangeTab('talismans')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'talismans'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              符文强化 (4 种)
            </button>
            <button
              onClick={() => onChangeTab('ranks')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'ranks'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Medal className="w-3.5 h-3.5" />
              军阶晋升 ({currentRank.name} · Lv.{currentRank.level}/{MILITARY_RANKS.length})
            </button>
          </div>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-400">可用骨头</div>
          <div className="font-mono-num text-xl font-bold text-amber-400">
            {formatBonesCompact(save.bones)} {strings.bones}
          </div>
          {save.bones >= 10000 && (
            <div className="font-mono-num text-[11px] text-slate-500">
              {save.bones.toLocaleString()}
            </div>
          )}
        </div>
      </div>

      {activeTab === 'ranks' ? (
        <MilitaryRanksPanel save={save} strings={strings} onPromoteRank={onPromoteRank} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {TALISMANS.map((tal) => {
            const level = save.talismanLevels[tal.id] || 1;
            const isMax = level >= tal.maxLevel;
            const cost = getTalismanUpgradeCost(tal, level);
            const canAfford = !isMax && save.bones >= cost;
            const currentStats = tal.perLevelSummary(Math.max(0, level - 1));
            const nextStats = tal.perLevelSummary(level);

            return (
              <div
                key={tal.id}
                className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 flex flex-col justify-between space-y-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center border border-slate-700 shrink-0"
                        style={{ backgroundColor: `${tal.accentColor}22`, color: tal.accentColor }}
                      >
                        <Flame className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">{tal.enName}</div>
                        <h3 className="text-xl font-bold text-white">{tal.name}</h3>
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-lg font-bold" style={{ color: tal.accentColor }}>
                        Lv.{level} / {tal.maxLevel}
                      </div>
                      <div className="text-[11px] text-slate-400">永久生效</div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(level / tal.maxLevel) * 100}%`,
                        backgroundColor: tal.accentColor,
                      }}
                    />
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed mt-4">{tal.description}</p>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-1.5">
                      <div className="font-semibold text-slate-300">当前等级效果 (Lv.{level})</div>
                      {currentStats.map((line) => (
                        <div key={line} className="text-slate-400 font-mono-num">
                          {line}
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5 space-y-1.5">
                      <div className="font-semibold text-amber-300">
                        {isMax ? '已达最高境界' : `下一级预览 (Lv.${level + 1})`}
                      </div>
                      {nextStats.map((line) => (
                        <div key={line} className="text-emerald-300 font-mono-num">
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-400 font-mono-num">
                    {isMax ? '所有潜能已完全解锁' : `升级消耗：${cost.toLocaleString()} ${strings.bones}`}
                  </div>
                  <button
                    onClick={() => onUpgradeTalisman(tal)}
                    disabled={!canAfford || isMax}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isMax
                        ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                        : canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    {isMax ? strings.maxed : `${strings.upgrade} (${cost})`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

