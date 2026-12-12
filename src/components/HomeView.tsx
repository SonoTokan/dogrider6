import { useState } from 'react';
import {
  ArrowUpCircle,
  ChevronRight,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Crosshair,
  FileCheck2,
  Flame,
  Globe,
  Medal,
  MessageSquare,
  Package,
  Play,
  ShieldAlert,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Volume2,
  Wind,
  Wrench,
} from 'lucide-react';
import { DLC_PACKS, getDlcCarById, getDlcDogSkinById, getDlcRiderSkinById } from '../game/dlc';
import type { DlcModalTab } from './DlcCenterModal';
import type { FeedbackModalTab } from './FeedbackModal';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENTS,
  ASSET_IMAGES,
  DIFFICULTIES,
  formatBonesCompact,
  GAME_MODES_META,
  getDifficultyById,
  getDogById,
  getDogLevelFromXp,
  getMilitaryRank,
  getNextMilitaryRank,
  getWeaponById,
  getWeatherById,
  MILITARY_RANKS,
  WEATHERS,
} from '../game/data';
import { HOME_COMMON_LANGUAGES, type UiStrings } from '../game/languages';
import { funnyVoice } from '../game/voice';
import type {
  AchievementCategory,
  AppView,
  AxisFaction,
  DifficultyId,
  GameMode,
  RunSummary,
  SaveData,
  WeatherId,
} from '../game/types';
import { RankInsignia } from './RankInsignia';

interface HomeViewProps {
  save: SaveData;
  strings: UiStrings;
  currentLanguage: string;
  selectedMode: GameMode;
  selectedDifficulty: DifficultyId;
  selectedWeather: WeatherId;
  axisFaction: AxisFaction;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectWeather: (weather: WeatherId) => void;
  onSelectAxisFaction: (faction: AxisFaction) => void;
  onSelectCommonLanguage: (langCode: string) => void;
  onStartGame: () => void;
  onNavigate: (view: AppView) => void;
  onOpenMilitaryRanks: () => void;
  onPromoteRank: () => void;
  onUpgradeBike: (part: 'tiresLevel' | 'suspensionLevel' | 'brakesLevel') => void;
  onClaimAchievement: (achId: string, reward: number) => void;
  onOpenScorecard: (run: RunSummary | null) => void;
  onOpenDlcCenter: (tab?: DlcModalTab) => void;
  onOpenUpdatePopup: () => void;
  onOpenFeedback: (tab?: FeedbackModalTab) => void;
}

function WeatherGlyph({ id }: { id: WeatherId }) {
  if (id === 'sunny' || id === 'sunset') return <Sun className="w-4 h-4 text-amber-400 shrink-0" />;
  if (id === 'rain') return <CloudRain className="w-4 h-4 text-sky-400 shrink-0" />;
  if (id === 'thunderstorm') return <CloudLightning className="w-4 h-4 text-yellow-300 shrink-0" />;
  if (id === 'snow') return <CloudSnow className="w-4 h-4 text-slate-200 shrink-0" />;
  if (id === 'meteor_bones') return <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />;
  return <Wind className="w-4 h-4 text-slate-300 shrink-0" />;
}

export function HomeView({
  save,
  strings,
  currentLanguage,
  selectedMode,
  selectedDifficulty,
  selectedWeather,
  axisFaction,
  onSelectMode,
  onSelectDifficulty,
  onSelectWeather,
  onSelectAxisFaction,
  onSelectCommonLanguage,
  onStartGame,
  onNavigate,
  onOpenMilitaryRanks,
  onPromoteRank,
  onUpgradeBike,
  onClaimAchievement,
  onOpenScorecard,
  onOpenDlcCenter,
  onOpenUpdatePopup,
  onOpenFeedback,
}: HomeViewProps) {
  const [achFilter, setAchFilter] = useState<'all' | AchievementCategory>('all');
  const activeDog = getDogById(save.selectedDogId);
  const activeWeapon = getWeaponById(save.equippedWeaponId);
  const activeDiff = getDifficultyById(selectedDifficulty);
  const activeWeather = getWeatherById(selectedWeather);
  const dogLv = getDogLevelFromXp(save.dogXp[activeDog.id] || 0);
  const currentRank = getMilitaryRank(save.militaryRankLevel);
  const nextRank = getNextMilitaryRank(save.militaryRankLevel);
  const canPromoteRank = Boolean(nextRank && save.bones >= nextRank.costBones);
  const rankProgressPct = nextRank
    ? Math.min(100, (save.bones / Math.max(1, nextRank.costBones)) * 100)
    : 100;

  const bikeUpgradeParts: {
    key: 'tiresLevel' | 'suspensionLevel' | 'brakesLevel';
    name: string;
    desc: string;
    level: number;
    cost: number;
  }[] = [
    {
      key: 'tiresLevel',
      name: '全天候防滑宽胎',
      desc: '增强暴雨、大雪与台风路面的抓地物理，减少漂移失控',
      level: save.bikeUpgrades.tiresLevel,
      cost: 120 * save.bikeUpgrades.tiresLevel,
    },
    {
      key: 'suspensionLevel',
      name: '双弹簧液压前叉',
      desc: '提升跳跃起跳高度与落地缓冲阻尼，减小重着陆晃动',
      level: save.bikeUpgrades.suspensionLevel,
      cost: 140 * save.bikeUpgrades.suspensionLevel,
    },
    {
      key: 'brakesLevel',
      name: '通风碟刹制动系统',
      desc: '大幅缩短湿滑路面刹车距离，精准控速与抬头压车',
      level: save.bikeUpgrades.brakesLevel,
      cost: 130 * save.bikeUpgrades.brakesLevel,
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-7 space-y-10">
      {/* HERO BANNER: Dominant Visual Anchor */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-800/90 bg-slate-900 shadow-2xl shadow-slate-950/70">
        <div className="relative min-h-[360px] md:min-h-[410px] w-full flex flex-col justify-between">
          <img
            src={ASSET_IMAGES.heroPostalCycling}
            alt="大狗骑自行车6 主角邮递小黄城市狂飙"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/96 via-slate-950/80 to-slate-950/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-slate-950/50" />

          <div className="relative z-10 p-6 md:p-10 flex flex-col justify-between flex-1 gap-8">
            {/* Quiet unboxed metadata line */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
              <div className="flex flex-wrap items-center gap-y-1">
                <span>主角：{activeDog.name} (Lv.{dogLv.level})</span>
                <span className="mx-2 text-slate-600">·</span>
                <span style={{ color: currentRank.insigniaColor }} className="font-semibold">
                  军阶：{currentRank.name} (Lv.{currentRank.level})
                </span>
                <span className="mx-2 text-slate-600">·</span>
                <span>配枪：{activeWeapon.name}</span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="font-mono-num text-amber-400 font-semibold">
                  {formatBonesCompact(save.bones)} {strings.bones}
                </span>
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-emerald-400/90">存档实时保护</span>
              </div>

              {/* MAIN PAGE QUICK LANGUAGE SWITCHER (Strictly ONLY 6 Common Languages) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {HOME_COMMON_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => onSelectCommonLanguage(lang.code)}
                    className={`px-2.5 py-1 text-[11px] rounded-md transition-colors whitespace-nowrap ${
                      currentLanguage === lang.code
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-900/85 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                ))}
                <button
                  onClick={() => onNavigate('settings')}
                  className="ml-1 text-[11px] text-sky-300 hover:text-sky-200 underline underline-offset-2 whitespace-nowrap"
                >
                  {strings.moreLanguagesInSettings}
                </button>
              </div>
            </div>

            {/* Hero Title, Active Match Brief & Single Primary CTA */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-4">
                <h1
                  className="font-display text-4xl md:text-6xl font-bold tracking-tight text-white drop-shadow-sm"
                  style={{ textWrap: 'balance' }}
                >
                  {strings.gameTitle}
                </h1>
                <p className="text-sm md:text-base text-slate-200/95 leading-relaxed max-w-xl">
                  {strings.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    onClick={onStartGame}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-base hover:bg-amber-400 transition-all hover:-translate-y-0.5 shadow-lg shadow-amber-500/25 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-5 h-5 fill-slate-950" />
                    {strings.startRide}
                  </button>

                  <button
                    onClick={() => onNavigate('armory')}
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900/90 border border-slate-700/90 text-slate-100 text-sm font-semibold hover:bg-slate-800 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Crosshair className="w-4 h-4 text-amber-400" />
                    军械库 (100骨头起)
                  </button>

                  <button
                    onClick={() => onNavigate('lan')}
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900/90 border border-slate-700/90 text-slate-100 text-sm font-semibold hover:bg-slate-800 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Users className="w-4 h-4 text-sky-400" />
                    局域网联机
                  </button>
                </div>
              </div>

              {/* Compact Current Deployment Summary Card */}
              <div className="rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800/90 px-4 py-3.5 min-w-[240px] space-y-2 text-xs">
                <div className="text-[11px] font-semibold text-amber-400">当前出战配置</div>
                <div className="space-y-1 font-mono-num text-slate-300">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400">模式</span>
                    <span className="text-white font-semibold">
                      {GAME_MODES_META.find((m) => m.id === selectedMode)?.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400">难度 / 终点</span>
                    <span className="text-sky-300 font-semibold">
                      {activeDiff.name} · {activeDiff.targetDistanceMeters}m
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400">天气</span>
                    <span className="text-amber-300 font-semibold">{activeWeather.name}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FREE OFFICIAL DLC & v6.2 UPDATE QUICK ACCESS BAR */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950/35 to-violet-950/35 border border-sky-500/40 p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Package className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white text-sm md:text-base">
                官方免费 DLC 已上线官网（皮肤 · 豪华汽车 · 自行车组装件 · 精美男女车手皮肤）
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                已安装 {save.dlc.installedPacks.length}/{DLC_PACKS.length} · 全部免费
              </span>
            </div>
            <div className="text-xs text-slate-300 mt-1">
              {save.dlc.installedPacks.length > 0 ? (
                <>
                  当前穿戴：
                  <span className="text-amber-300 font-semibold">
                    {getDlcRiderSkinById(save.dlc.equippedRiderSkinId)?.name ||
                      getDlcDogSkinById(save.dlc.equippedDogSkinId)?.name ||
                      activeDog.name}
                  </span>
                  {' · 载具：'}
                  <span className="text-sky-300 font-semibold">
                    {save.dlc.equippedVehicleType === 'car' && save.dlc.equippedCarId
                      ? getDlcCarById(save.dlc.equippedCarId)?.name || '豪华汽车'
                      : '自由组装自行车'}
                  </span>
                </>
              ) : (
                '在「设置」中可找到官方网址与官网设置免费代码，复制到写代码窗口运行即可免费安装全部花样！'
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenFeedback('submit')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-950/80 border border-emerald-500/50 hover:border-emerald-400 text-emerald-200 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            意见反馈 / 官方频道
          </button>
          <button
            type="button"
            onClick={onOpenUpdatePopup}
            className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            查看更新公告
          </button>
          <button
            type="button"
            onClick={() => onOpenDlcCenter(save.dlc.installedPacks.length > 0 ? 'wardrobe' : 'official_site')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {save.dlc.installedPacks.length > 0 ? '打开 DLC 花样装扮工坊' : '进入官网 · 免费安装 DLC'}
          </button>
        </div>
      </section>

      {/* MILITARY RANK SHOWCASE & QUICK PROMOTION STRIP (1千 → 15亿骨头) */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <RankInsignia rank={currentRank} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <Medal className="w-3.5 h-3.5" />
                铁骑军阶体系
              </span>
              <span>·</span>
              <span className="font-mono-num">
                Lv.{currentRank.level} / {MILITARY_RANKS.length} ({currentRank.category})
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5 mt-0.5">
              <span
                className="font-display text-xl font-bold"
                style={{ color: currentRank.insigniaColor }}
              >
                {currentRank.name}
              </span>
              <span className="text-xs font-mono-num text-slate-300">
                伤害 +{currentRank.damageBonusPct}% · 骨头 +{currentRank.boneBonusPct.toLocaleString()}% · 生命 +{currentRank.hpBonus.toLocaleString()} · 冷却 -{currentRank.skillCdrPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 lg:min-w-[420px]">
          {nextRank ? (
            <div className="flex-1 space-y-1.5 min-w-[200px]">
              <div className="flex items-center justify-between text-[11px] font-mono-num">
                <span className="text-slate-300">
                  下一级：<strong className="text-white">{nextRank.name}</strong>
                </span>
                <span className="text-amber-300 font-semibold">
                  {formatBonesCompact(save.bones)} / {formatBonesCompact(nextRank.costBones)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all"
                  style={{ width: `${Math.max(2, rankProgressPct)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 text-xs font-semibold text-amber-300">
              已登顶 15 亿骨头至高军阶：帝国元帅·巨犬战神！
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {nextRank && (
              <button
                onClick={onPromoteRank}
                disabled={!canPromoteRank}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  canPromoteRank
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                晋升 ({formatBonesCompact(nextRank.costBones)})
              </button>
            )}
            <button
              onClick={onOpenMilitaryRanks}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              全 18 级军阶
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 1: 5 GAME MODES (with Sniper Elite Axis Invasion Spotlight) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">{strings.modeSelect}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              全模式均支持按空格放枪、战地买枪与敌方飙车手同台对抗；轴心国入侵独享击中敌犬真实流血机制！
            </p>
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            当前模式最高分：{save.bestScoreByMode[selectedMode].toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {GAME_MODES_META.map((m) => {
            const active = selectedMode === m.id;
            const isAxis = m.id === 'axis_invasion';
            return (
              <button
                key={m.id}
                onClick={() => onSelectMode(m.id)}
                className={`text-left rounded-xl border p-4 flex flex-col justify-between transition-all hover:-translate-y-0.5 ${
                  active
                    ? isAxis
                      ? 'bg-red-950/65 border-red-500 shadow-lg shadow-red-950/40'
                      : 'bg-slate-800/95 border-amber-500 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className={`text-[11px] font-semibold ${isAxis ? 'text-red-400' : 'text-amber-400'}`}>
                    {m.badge}
                  </div>
                  <div className="text-lg font-bold text-white mt-1">{m.name}</div>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2">{m.desc}</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{m.supportsLan ? '支持局域网联机' : '离线 / 单机畅玩'}</span>
                  {active && <span className="text-amber-400 font-semibold">已选</span>}
                </div>
              </button>
            );
          })}
        </div>

        {/* Axis Invasion Special Tactical Preview Panel */}
        {selectedMode === 'axis_invasion' && (
          <div className="rounded-2xl overflow-hidden border border-red-800/80 bg-slate-900 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] items-stretch">
            <div className="relative min-h-[210px]">
              <img
                src={ASSET_IMAGES.modeAxisInvasion}
                alt="轴心国入侵模式"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-slate-900/90 hidden lg:block" />
            </div>
            <div className="p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-red-400">
                  <ShieldAlert className="w-4 h-4" />
                  <span>狙击精英风格 · 轴心国入侵专属规则</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-white mt-1">
                  猎杀、反侦察与真实流血创伤
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-2">{strings.axisBleedNote}</p>
                <p className="text-xs text-slate-400 leading-relaxed mt-1.5">
                  街道刷新入侵电话亭（按 E 接通暴露敌我坐标），按 F 或右键开启带风偏刻度的狙击镜，爆头击杀将触发慢动作弹道特写镜头！
                </p>
                <div className="mt-2.5 rounded-lg bg-red-950/55 border border-red-800/70 px-3 py-2 text-[11px] text-amber-200 leading-relaxed">
                  彩蛋彩头：选择<strong>「轴心国入侵者」</strong>扮演狙击猎犬，射中<strong>「盟军小黄防卫队」</strong>并冲过终点线通关，将触发专属搞笑配音宣言<strong>「啊哈，我才是主角！」</strong>与 +1,200 骨头隐藏成就！
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs text-slate-400">选择入侵模式出战阵营：</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onSelectAxisFaction('allied_defender')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      axisFaction === 'allied_defender'
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    盟军小黄防卫队（守卫者）
                  </button>
                  <button
                    onClick={() => onSelectAxisFaction('axis_invader')}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      axisFaction === 'axis_invader'
                        ? 'bg-red-600 text-white border-red-500'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    轴心国入侵者（狙击猎犬）
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: 9 EXACT DIFFICULTY TIERS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">{strings.difficultySelect}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              从手把手教学的「教程」到一两枪致命、5 倍骨头赏金的「拟真恶魔版」，共 9 档完整梯度。
            </p>
          </div>
          <div className="text-xs font-mono-num text-amber-400">
            终点距离 {activeDiff.targetDistanceMeters}m · 骨头收益 ×{activeDiff.boneMult.toFixed(2)} · 经验 ×
            {activeDiff.xpMult.toFixed(2)}
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {DIFFICULTIES.map((d) => {
            const active = selectedDifficulty === d.id;
            return (
              <button
                key={d.id}
                onClick={() => onSelectDifficulty(d.id)}
                className={`rounded-xl border px-2.5 py-3 text-center transition-all hover:-translate-y-0.5 ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">{d.name}</div>
                <div className={`text-[10px] font-mono-num mt-1 ${active ? 'text-slate-900' : 'text-sky-300'}`}>
                  终点 {d.targetDistanceMeters}m
                </div>
                <div className={`text-[10px] font-mono-num ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                  ×{d.boneMult} 骨头
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-bold text-white mr-2">{activeDiff.name}</span>
            <span className="text-slate-300">{activeDiff.tagline}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono-num text-slate-400">
            <span className="text-amber-300">全程 {activeDiff.targetDistanceMeters}m</span>
            <span>·</span>
            <span>车速 ×{activeDiff.speedMult}</span>
            <span>·</span>
            <span>后坐力 ×{activeDiff.recoilMult}</span>
            <span>·</span>
            <span>风偏 ×{activeDiff.windMult}</span>
            <span>·</span>
            <span>{activeDiff.minimalHud ? '拟真极简界面' : '标准战术界面'}</span>
          </div>
        </div>
      </section>

      {/* SECTION 3: FUN WEATHER SYSTEM — STRICTLY ONLY ON MAIN PAGE */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">{strings.weatherControlTitle}</h2>
            <p className="text-xs text-slate-400 mt-0.5">{strings.weatherOnlyHomeNote}</p>
          </div>
          <div className="text-xs font-mono-num text-sky-300">
            抓地力 {Math.round(activeWeather.friction * 100)}% · 侧风 {activeWeather.windForce}m/s · 重力{' '}
            {Math.round(activeWeather.gravityMult * 100)}%
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {WEATHERS.map((w) => {
            const active = selectedWeather === w.id;
            return (
              <button
                key={w.id}
                onClick={() => onSelectWeather(w.id)}
                className={`rounded-xl border p-3.5 text-left transition-all hover:-translate-y-0.5 ${
                  active
                    ? 'bg-slate-800/95 border-amber-500 shadow-md shadow-amber-500/10'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <WeatherGlyph id={w.id} />
                    <span className="text-xs font-bold text-white truncate">{w.name}</span>
                  </div>
                  {w.bonusBoneChance > 0 && (
                    <span className="font-mono-num text-[10px] text-amber-400 shrink-0">
                      +{Math.round(w.bonusBoneChance * 100)}%骨
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {w.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: BICYCLE PHYSICS GARAGE & ACHIEVEMENTS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Bike Physics Garage */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-5 h-5 text-amber-400" />
              <h3 className="text-lg font-bold text-white">{strings.garageTitle}</h3>
            </div>
            <button
              onClick={() => onNavigate('talismans')}
              className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              <Flame className="w-3.5 h-3.5" />
              符文工坊
            </button>
          </div>

          <div className="space-y-3">
            {bikeUpgradeParts.map((part) => {
              const isMax = part.level >= 8;
              const canAfford = !isMax && save.bones >= part.cost;
              return (
                <div
                  key={part.key}
                  className="rounded-xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      {part.name}{' '}
                      <span className="font-mono-num text-xs text-sky-400 ml-1">Lv.{part.level}/8</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{part.desc}</div>
                  </div>
                  <button
                    onClick={() => onUpgradeBike(part.key)}
                    disabled={!canAfford || isMax}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isMax
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : canAfford
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? '满级' : `改装 (${part.cost})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Achievements (Axis / Singleplayer / Co-op / Multiplayer / Milestones) & Scorecard Generator */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h3 className="text-lg font-bold text-white">{strings.achievementsTitle}</h3>
              <span className="text-xs font-mono-num text-slate-400 ml-1">
                {save.unlockedAchievements.length}/{ACHIEVEMENTS.length}
              </span>
            </div>

            <button
              onClick={() => onOpenScorecard(save.recentRuns?.[0] || null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              生成成绩单
            </button>
          </div>

          {/* Interactive Achievement Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', '全部'],
                ['axis_invasion', '轴心国入侵'],
                ['singleplayer', '单人'],
                ['coop', '合作'],
                ['multiplayer', '多人'],
                ['milestone', '里程碑'],
              ] as const
            ).map(([catKey, label]) => {
              const active = achFilter === catKey;
              return (
                <button
                  key={catKey}
                  onClick={() => setAchFilter(catKey)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? catKey === 'axis_invasion'
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-500 text-slate-950'
                      : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {ACHIEVEMENTS.filter((a) => achFilter === 'all' || a.category === achFilter).map((ach) => {
              const unlocked = save.unlockedAchievements.includes(ach.id);
              const claimed = save.claimedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-xl bg-slate-950 border px-4 py-3 flex items-center justify-between gap-3 ${
                    unlocked ? 'border-amber-500/45' : 'border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={
                          ach.category === 'axis_invasion'
                            ? 'text-red-400 font-semibold'
                            : ach.category === 'coop'
                            ? 'text-emerald-400 font-semibold'
                            : ach.category === 'multiplayer'
                            ? 'text-sky-400 font-semibold'
                            : 'text-amber-400 font-semibold'
                        }
                      >
                        {ACHIEVEMENT_CATEGORY_LABELS[ach.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-amber-300/90">+{ach.rewardBones} 骨头</span>
                    </div>
                    <div className="text-xs font-bold text-white mt-0.5">{ach.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{ach.description}</div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {ach.funnyVoiceLine && (
                      <button
                        onClick={() => {
                          if (ach.id === 'axis_real_protagonist') {
                            funnyVoice.speakAxisProtagonistTakeover();
                          } else {
                            funnyVoice.speak({
                              speaker: '成就搞笑配音',
                              line: ach.funnyVoiceLine!,
                              tone: ach.category === 'axis_invasion' ? 'axis_villain' : 'achievement',
                              interrupt: true,
                            });
                          }
                        }}
                        title="试听搞笑配音"
                        className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/60 text-slate-300 hover:text-amber-300 flex items-center justify-center transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {claimed ? (
                      <span className="text-xs text-emerald-400 font-semibold px-1.5">已领取</span>
                    ) : unlocked ? (
                      <button
                        onClick={() => onClaimAchievement(ach.id, ach.rewardBones)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 whitespace-nowrap"
                      >
                        领取 +{ach.rewardBones}
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500 px-1.5">未解锁</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
