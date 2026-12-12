import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Crosshair,
  Crown,
  FileCheck2,
  Heart,
  HeartPulse,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Users,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import type { FeedbackModalTab } from './FeedbackModal';
import { BigDogGameEngine } from '../game/engine';
import {
  formatBonesCompact,
  getDifficultyById,
  getDogById,
  getMilitaryRank,
  getWeaponById,
  getWeatherById,
} from '../game/data';
import { funnyVoice } from '../game/voice';
import type { UiStrings } from '../game/languages';
import type {
  AxisFaction,
  DifficultyId,
  GameMode,
  HardwareInfo,
  HudSnapshot,
  RunSummary,
  SaveData,
  SettingsState,
  WeaponDef,
  WeatherId,
} from '../game/types';
import { ArmoryView } from './ArmoryView';

interface GameCanvasProps {
  mode: GameMode;
  difficultyId: DifficultyId;
  weatherId: WeatherId;
  axisFaction: AxisFaction;
  isLanMatch: boolean;
  save: SaveData;
  settings: SettingsState;
  hardware: HardwareInfo | null;
  strings: UiStrings;
  onBonesGained: (delta: number) => void;
  onBuyWeapon: (weapon: WeaponDef) => void;
  onEquipWeapon: (weaponId: string) => void;
  onRunFinished: (summary: RunSummary) => void;
  onAchievementUnlock: (achievementId: string) => void;
  onMilestoneNotify: (evt: {
    kind: 'milestone' | 'takeover';
    categoryLabel: string;
    title: string;
    subtitle: string;
    accent: 'amber' | 'red' | 'sky' | 'emerald';
  }) => void;
  onOpenScorecard: (run: RunSummary) => void;
  onExitToHome: () => void;
  onAutoLowerFps: () => void;
  onToggleFriendlyFire: (enabled: boolean) => void;
  onOpenFeedback: (tab?: FeedbackModalTab) => void;
}

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  speedKmh: 48,
  distanceMeters: 0,
  targetDistanceMeters: 2300,
  remainingMeters: 2300,
  progressPct: 0,
  score: 0,
  runBones: 0,
  combo: 1,
  ammo: 8,
  maxAmmo: 8,
  reloading: false,
  reloadProgress: 1,
  skillCooldown: 0,
  skillMaxCooldown: 13,
  skillActiveSec: 0,
  deliveries: 0,
  wave: 1,
  fps: 60,
  frameTimeMs: 16.6,
  fpsLagWarning: false,
  bleedingStacks: 0,
  scoped: false,
  windSpeedMs: 0.8,
  suspensionCompression: 0,
  pitchDeg: 0,
  airborne: false,
  invasionAlert: null,
  invaderName: null,
  invaderDistanceM: null,
  invaderHp: null,
  invaderMaxHp: null,
  invaderBleeding: false,
  phoneAvailable: false,
  phoneCooldownSec: 0,
  bulletCamText: null,
  tutorialStep: null,
  militaryRankLevel: 1,
  militaryRankName: '列兵犬',
  liveMultiplayerUnpausable: false,
  realHumanCount: 1,
  friendlyFireEnabled: false,
  friendlyFireDmg: 0.5,
  reviveHpAmount: 50,
  allyTotalCount: 3,
  allyDownedCount: 0,
  allyRevivingCount: 0,
  playerDowned: false,
  playerReviveProgress: 0,
  alive: true,
  paused: false,
};

export function GameCanvas({
  mode,
  difficultyId,
  weatherId,
  axisFaction,
  isLanMatch,
  save,
  settings,
  hardware,
  strings,
  onBonesGained,
  onBuyWeapon,
  onEquipWeapon,
  onRunFinished,
  onAchievementUnlock,
  onMilestoneNotify,
  onOpenScorecard,
  onExitToHome,
  onAutoLowerFps,
  onToggleFriendlyFire,
  onOpenFeedback,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BigDogGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [shopOpen, setShopOpen] = useState(false);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [runKey, setRunKey] = useState(0);

  const dog = getDogById(save.selectedDogId);
  const weapon = getWeaponById(save.equippedWeaponId);
  const difficulty = getDifficultyById(difficultyId);
  const weather = getWeatherById(weatherId);
  const militaryRank = getMilitaryRank(save.militaryRankLevel);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new BigDogGameEngine({
      canvas,
      mode,
      difficultyId,
      weatherId,
      dogId: save.selectedDogId,
      weaponId: save.equippedWeaponId,
      ownedWeaponIds: save.unlockedWeapons,
      talismanLevels: save.talismanLevels,
      dogXp: save.dogXp[save.selectedDogId] || 0,
      militaryRankLevel: save.militaryRankLevel,
      bikeUpgrades: save.bikeUpgrades,
      dlc: save.dlc,
      settings,
      hardware,
      axisFaction,
      isLanMatch,
      onHudUpdate: (snap) => setHud(snap),
      onBonesGained,
      onRunFinished: (res) => {
        setSummary(res);
        onRunFinished(res);
      },
      onOpenFieldArmory: () => setShopOpen(true),
      onCloseFieldArmory: () => setShopOpen(false),
      onWeaponSwitched: (wid) => onEquipWeapon(wid),
      onAchievementUnlock,
      onMilestoneNotify,
    });

    engineRef.current = engine;
    engine.start();
    // Auto-focus canvas so WASD / Arrow / Space keys work immediately inside iframes
    requestAnimationFrame(() => {
      canvas.focus({ preventScroll: true });
    });

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally recreate engine only on run restart or match config change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, mode, difficultyId, weatherId, axisFaction, isLanMatch]);

  // Sync live weapon switches / purchases without restarting the run!
  useEffect(() => {
    engineRef.current?.equipWeaponLive(save.equippedWeaponId, save.unlockedWeapons);
  }, [save.equippedWeaponId, save.unlockedWeapons]);

  // Sync live FPS / audio settings without restarting the run
  useEffect(() => {
    engineRef.current?.updateSettingsLive(settings, hardware);
  }, [settings, hardware]);

  // Sync live DLC outfit/car/bike-part changes
  useEffect(() => {
    engineRef.current?.updateDlcLive(save.dlc);
  }, [save.dlc]);

  const focusGameCanvas = () => {
    requestAnimationFrame(() => {
      canvasRef.current?.focus({ preventScroll: true });
    });
  };

  const handleResume = () => {
    setShopOpen(false);
    engineRef.current?.setArmoryOpen(false);
    engineRef.current?.setPaused(false);
    focusGameCanvas();
  };

  const handleOpenShop = () => {
    engineRef.current?.setPaused(false);
    engineRef.current?.setArmoryOpen(true);
    setShopOpen(true);
  };

  const handleTogglePause = () => {
    if (shopOpen) {
      setShopOpen(false);
      engineRef.current?.setArmoryOpen(false);
      engineRef.current?.setPaused(true);
      return;
    }
    const nextPaused = !hud.paused;
    engineRef.current?.setPaused(nextPaused);
    if (!nextPaused) focusGameCanvas();
  };

  const handleRestart = () => {
    setSummary(null);
    setShopOpen(false);
    setHud(INITIAL_HUD);
    setRunKey((k) => k + 1);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));

  return (
    <div className="relative w-full h-[calc(100vh-64px)] min-h-[560px] bg-slate-950 overflow-hidden select-none">
      {/* Main 2D Physics Canvas (tabIndex=0 for guaranteed iframe keyboard focus) */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        className="block w-full h-full cursor-crosshair outline-none"
      />

      {/* TOP TACTICAL HUD BAR (Unobtrusive, clean tabular numerals) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 p-3 md:p-4 flex flex-wrap items-start justify-between gap-3">
        {/* Left: Health, Bleeding Status, Bike Telemetry */}
        <div className="pointer-events-auto bg-slate-950/82 backdrop-blur-sm border border-slate-800 rounded-xl px-4 py-2.5 min-w-[240px]">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-100">
              <span style={{ color: militaryRank.insigniaColor }} className="mr-1.5">
                [{militaryRank.name}]
              </span>
              {dog.name}
            </span>
            <span className="text-slate-400">
              {difficulty.name} · {weather.name}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2">
            <Heart className={`w-4 h-4 shrink-0 ${hud.bleedingStacks > 0 ? 'text-red-500' : 'text-rose-400'}`} />
            <div className="flex-1 h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-600'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-num text-xs font-bold text-slate-100 w-18 text-right">
              {Number.isInteger(hud.hp) ? hud.hp : hud.hp.toFixed(1)}/{hud.maxHp}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-400">
            <span>{hud.speedKmh} km/h</span>
            <span>·</span>
            <span>
              {hud.distanceMeters}m / {hud.targetDistanceMeters}m
            </span>
            {settings.showPhysicsTelemetry && !difficulty.minimalHud && (
              <>
                <span>·</span>
                <span>仰角 {hud.pitchDeg}°</span>
                <span>·</span>
                <span>风 {hud.windSpeedMs}m/s</span>
              </>
            )}
            {hud.liveMultiplayerUnpausable && (
              <span className="text-sky-300 font-semibold">· 真人联机 x{hud.realHumanCount} (实时不暂停)</span>
            )}
            {hud.bleedingStacks > 0 && mode === 'axis_invasion' && (
              <span className="text-red-400 font-bold">· 流血 x{hud.bleedingStacks}</span>
            )}
          </div>

          {/* Squad Support & Friendly Fire Live Telemetry */}
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
              <Users className="w-3 h-3" />
              友军掩护 {Math.max(0, hud.allyTotalCount - hud.allyDownedCount)}/{hud.allyTotalCount}
            </span>
            {hud.allyDownedCount > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <HeartPulse className="w-3 h-3" />
                {hud.allyDownedCount}只倒地 · {hud.allyRevivingCount > 0 ? '队友已下车绷带/医疗包急救中' : '等待救援'}
              </span>
            )}
            {hud.friendlyFireEnabled && (
              <span className="inline-flex items-center gap-1 text-red-300 font-mono-num font-semibold">
                <ShieldAlert className="w-3 h-3 text-red-400" />
                友伤开 (-{hud.friendlyFireDmg} HP)
              </span>
            )}
          </div>

          {/* Start-to-Finish Route Progress Bar */}
          <div className="mt-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 mb-1">
              <span className="text-emerald-400 font-semibold">起点 0m</span>
              <span className="text-amber-300">
                距终点 {hud.remainingMeters}m ({Math.round(hud.progressPct)}%)
              </span>
              <span className="text-amber-400 font-semibold">终点 {hud.targetDistanceMeters}m</span>
            </div>
            <div className="relative h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 transition-all duration-100"
                style={{ width: `${Math.max(2, hud.progressPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center: Score, Bones, Combo, Wave */}
        <div className="bg-slate-950/82 backdrop-blur-sm border border-slate-800 rounded-xl px-5 py-2.5 flex items-center gap-5 font-mono-num">
          <div>
            <div className="text-[11px] text-slate-400">总分</div>
            <div className="text-lg font-bold text-white">{hud.score.toLocaleString()}</div>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">骨头余额</div>
            <div className="text-lg font-bold text-amber-400">
              {formatBonesCompact(save.bones)}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">连击 / 波次</div>
            <div className="text-sm font-bold text-sky-300">
              x{hud.combo} · W{hud.wave}
            </div>
          </div>
          {!difficulty.minimalHud && (
            <>
              <div className="h-7 w-px bg-slate-800 hidden sm:block" />
              <div className="hidden sm:block">
                <div className="text-[11px] text-slate-400">帧率 FPS</div>
                <div
                  className={`text-sm font-bold ${
                    hud.fpsLagWarning ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {hud.fps} ({hud.frameTimeMs}ms)
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Quick Action Buttons (Field Armory, Bell, Pause) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              handleOpenShop();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {strings.fieldArmory}
          </button>
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.triggerMobileAction('bell', true);
              focusGameCanvas();
            }}
            title="敲车铃 (G)"
            className="p-2 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              handleTogglePause();
            }}
            title={hud.liveMultiplayerUnpausable ? '暂停菜单 (ESC · 真人联机不冻结战场)' : '暂停 (ESC)'}
            className="p-2 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {hud.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Hardware Lag Warning Banner (Live FPS below user-selected cap) */}
      {hud.fpsLagWarning && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-red-950/92 border border-red-600/70 rounded-lg px-4 py-2 text-xs text-red-100">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>
            当前设定的帧率偏高，实测仅 {hud.fps} FPS 出现卡顿风险。
          </span>
          <button
            onClick={onAutoLowerFps}
            className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-500 whitespace-nowrap"
          >
            自动降至推荐帧率
          </button>
        </div>
      )}

      {/* AXIS INVASION TACTICAL ALERT & INVADER TRACKER */}
      {mode === 'axis_invasion' ? (
        <div className="pointer-events-none absolute top-24 left-4 right-4 flex flex-col items-center gap-2">
          {hud.invasionAlert && (
            <div className="bg-red-950/90 border border-red-500/70 rounded-lg px-4 py-2 text-xs md:text-sm font-semibold text-red-100 shadow-lg">
              {hud.invasionAlert}
            </div>
          )}

          {hud.invaderHp !== null && hud.invaderMaxHp !== null && (
            <div className="bg-slate-950/88 border border-red-800/80 rounded-lg px-4 py-1.5 flex items-center gap-3 text-xs shadow-md">
              <span className="font-semibold text-red-300">
                {hud.invaderName || (axisFaction === 'axis_invader' ? '盟军目标' : '轴心入侵猎犬')} · {hud.invaderDistanceM}m
              </span>
              <div className="w-28 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-100"
                  style={{ width: `${(hud.invaderHp / Math.max(1, hud.invaderMaxHp)) * 100}%` }}
                />
              </div>
              {hud.invaderBleeding && <span className="text-red-400 font-bold">流血中</span>}
            </div>
          )}

          {hud.phoneAvailable && (
            <div className="bg-amber-500 text-slate-950 font-bold text-xs px-3.5 py-1.5 rounded-lg">
              检测到入侵电话亭！按 E 键接通获取敌犬精准坐标
            </div>
          )}
        </div>
      ) : (
        hud.invaderHp !== null &&
        hud.invaderMaxHp !== null && (
          <div className="pointer-events-none absolute top-24 left-4 right-4 flex justify-center">
            <div className="bg-slate-950/85 backdrop-blur-sm border border-amber-500/45 rounded-lg px-4 py-1.5 flex items-center gap-3 text-xs shadow-md">
              <span className="font-semibold text-amber-300">
                敌方车手 · {hud.invaderName || '街头飙车犬'} · {hud.invaderDistanceM}m
              </span>
              <div className="w-28 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-100"
                  style={{ width: `${(hud.invaderHp / Math.max(1, hud.invaderMaxHp)) * 100}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] text-slate-300">
                {hud.invaderHp}/{hud.invaderMaxHp}
              </span>
            </div>
          </div>
        )
      )}

      {/* PLAYER DOWNED — TEAMMATES AUTO-DISMOUNTING TO REVIVE BANNER */}
      {hud.playerDowned && !summary && (
        <div className="pointer-events-none absolute top-36 left-1/2 -translate-x-1/2 z-20 bg-slate-950/92 border border-emerald-500/80 rounded-xl px-5 py-3 text-center shadow-xl min-w-[290px]">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-300">
            <HeartPulse className="w-4 h-4 text-emerald-400" />
            <span>已倒地 (0 HP) · 队友已自动下车用绷带 / 医疗包为你急救！</span>
          </div>
          <div className="mt-2 h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-100"
              style={{ width: `${Math.max(4, Math.round(hud.playerReviveProgress * 100))}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-slate-300">
            急救进度 {Math.round(hud.playerReviveProgress * 100)}% · 修复完毕将恢复 {hud.reviveHpAmount} HP
          </div>
        </div>
      )}

      {/* SLOW-MO BULLET CAM CALLOUT */}
      {hud.bulletCamText && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-950/90 border border-red-500 rounded-xl px-6 py-3 text-center">
          <div className="text-[11px] font-mono-num text-red-400">SNIPER ELITE BALLISTIC CAM</div>
          <div className="text-base font-bold text-white mt-0.5">{hud.bulletCamText}</div>
        </div>
      )}

      {/* TUTORIAL STEP GUIDE */}
      {hud.tutorialStep && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 bg-sky-950/90 border border-sky-500/70 rounded-xl px-5 py-2.5 text-xs md:text-sm font-semibold text-sky-100">
          {hud.tutorialStep}
        </div>
      )}

      {/* BOTTOM TACTICAL BAR: WEAPON, SKILL, CONTROLS */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 p-3 md:p-4 flex flex-wrap items-end justify-between gap-3">
        {/* Equipped Gun & Ammo */}
        <div className="bg-slate-950/85 backdrop-blur-sm border border-slate-800 rounded-xl px-4 py-2.5 min-w-[230px]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-amber-300">{weapon.name}</span>
            <span className="text-slate-400 font-mono-num">Q 切枪 · R 换弹</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="font-mono-num text-lg font-bold text-white">
              {hud.reloading ? '换弹中...' : `${hud.ammo} / ${hud.maxAmmo}`}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              <span>空格键开火 · F/右键开镜</span>
            </div>
          </div>
          {hud.reloading && (
            <div className="mt-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* Center Compact Key Hints */}
        <div className="hidden lg:flex items-center gap-3 bg-slate-950/75 border border-slate-800/80 rounded-lg px-4 py-2 text-xs text-slate-300">
          <Wind className="w-3.5 h-3.5 text-sky-400" />
          <span>{strings.spaceFireHint}</span>
        </div>

        {/* Dog Active Skill Status */}
        <div className="pointer-events-auto bg-slate-950/85 backdrop-blur-sm border border-slate-800 rounded-xl px-4 py-2.5 min-w-[210px]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-100">{dog.skill.name}</span>
            <span className="font-mono-num text-amber-400">[E]</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full ${hud.skillActiveSec > 0 ? 'bg-amber-400' : 'bg-sky-500'}`}
                style={{
                  width: `${
                    hud.skillActiveSec > 0
                      ? 100
                      : Math.max(0, 100 - (hud.skillCooldown / Math.max(1, hud.skillMaxCooldown)) * 100)
                  }%`,
                }}
              />
            </div>
            <span className="font-mono-num text-xs text-slate-200 w-12 text-right">
              {hud.skillActiveSec > 0
                ? `${hud.skillActiveSec}s`
                : hud.skillCooldown > 0
                ? `${hud.skillCooldown}s`
                : '就绪'}
            </span>
          </div>
        </div>
      </div>

      {/* MOBILE / TOUCH QUICK CONTROLS (Full 4-Way D-Pad + Actions) */}
      <div className="md:hidden absolute bottom-20 left-3 right-3 flex items-end justify-between pointer-events-none">
        <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
          <div />
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('up', true)}
            onTouchEnd={() => engineRef.current?.triggerMobileAction('up', false)}
            onMouseDown={() => engineRef.current?.triggerMobileAction('up', true)}
            onMouseUp={() => engineRef.current?.triggerMobileAction('up', false)}
            onMouseLeave={() => engineRef.current?.triggerMobileAction('up', false)}
            className="w-11 h-11 rounded-xl bg-slate-900/85 border border-slate-700 text-white font-bold"
          >
            ▲
          </button>
          <div />
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('left', true)}
            onTouchEnd={() => engineRef.current?.triggerMobileAction('left', false)}
            onMouseDown={() => engineRef.current?.triggerMobileAction('left', true)}
            onMouseUp={() => engineRef.current?.triggerMobileAction('left', false)}
            onMouseLeave={() => engineRef.current?.triggerMobileAction('left', false)}
            className="w-11 h-11 rounded-xl bg-slate-900/85 border border-slate-700 text-white font-bold"
          >
            ◀
          </button>
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('down', true)}
            onTouchEnd={() => engineRef.current?.triggerMobileAction('down', false)}
            onMouseDown={() => engineRef.current?.triggerMobileAction('down', true)}
            onMouseUp={() => engineRef.current?.triggerMobileAction('down', false)}
            onMouseLeave={() => engineRef.current?.triggerMobileAction('down', false)}
            className="w-11 h-11 rounded-xl bg-slate-900/85 border border-slate-700 text-white font-bold"
          >
            ▼
          </button>
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('right', true)}
            onTouchEnd={() => engineRef.current?.triggerMobileAction('right', false)}
            onMouseDown={() => engineRef.current?.triggerMobileAction('right', true)}
            onMouseUp={() => engineRef.current?.triggerMobileAction('right', false)}
            onMouseLeave={() => engineRef.current?.triggerMobileAction('right', false)}
            className="w-11 h-11 rounded-xl bg-slate-900/85 border border-slate-700 text-white font-bold"
          >
            ▶
          </button>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('jump', true)}
            className="px-3.5 h-12 rounded-xl bg-sky-600/90 text-white text-xs font-bold"
          >
            跳
          </button>
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('skill', true)}
            className="px-3.5 h-12 rounded-xl bg-amber-500/95 text-slate-950 text-xs font-bold"
          >
            技能
          </button>
          <button
            onTouchStart={() => engineRef.current?.triggerMobileAction('fire', true)}
            onTouchEnd={() => engineRef.current?.triggerMobileAction('fire', false)}
            className="px-4 h-12 rounded-xl bg-red-600/95 text-white text-xs font-bold"
          >
            放枪
          </button>
        </div>
      </div>

      {/* IN-RUN FIELD ARMORY MODAL (Accessible in ALL 5 Modes via B key or HUD button) */}
      {shopOpen && !summary && (
        <div
          className={`absolute inset-0 z-30 overflow-y-auto p-4 md:p-8 ${
            hud.liveMultiplayerUnpausable
              ? 'bg-slate-950/72 backdrop-blur-[2px]'
              : 'bg-slate-950/90 backdrop-blur-md'
          }`}
        >
          <div className="max-w-5xl mx-auto space-y-3">
            {hud.liveMultiplayerUnpausable ? (
              <div className="rounded-xl bg-amber-950/90 border border-amber-500/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    真人联机实时进行中（共 {hud.realHumanCount} 名真人）：更换或购买武器时游戏仍在继续，请留意生命值与敌情！
                  </span>
                </div>
                <div className="font-mono-num text-amber-300 font-bold">
                  生命 {hud.hp}/{hud.maxHp} · 里程 {hud.distanceMeters}/{hud.targetDistanceMeters}m
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-900/90 border border-slate-700 px-4 py-2 text-xs text-slate-300">
                单人 / 人机模式：战场已暂停，可安心购买与切换枪械（按 B 或 ESC 恢复骑行）。
              </div>
            )}
            <ArmoryView
              save={save}
              strings={strings}
              onBuyWeapon={onBuyWeapon}
              onEquipWeapon={(wid) => {
                onEquipWeapon(wid);
              }}
              compact
              onCloseCompact={handleResume}
            />
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.paused && !shopOpen && !summary && (
        <div
          className={`absolute inset-0 z-30 flex items-center justify-center p-4 ${
            hud.liveMultiplayerUnpausable
              ? 'bg-slate-950/58 backdrop-blur-[2px]'
              : 'bg-slate-950/80 backdrop-blur-sm'
          }`}
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-slate-700 p-6 space-y-5">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                {hud.liveMultiplayerUnpausable ? '联机暂停菜单' : '骑行已暂停'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                [{militaryRank.name}] {dog.name} · {difficulty.name} · {weather.name} · 已骑行 {hud.distanceMeters}m
              </p>
              {hud.liveMultiplayerUnpausable ? (
                <div className="mt-3 rounded-xl bg-amber-950/85 border border-amber-500/60 px-3.5 py-2.5 text-xs text-amber-100 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    真人联机进行中（共 {hud.realHumanCount} 名真人）— 游戏仍在实时继续
                  </div>
                  <div className="font-mono-num text-[11px] text-amber-200/90">
                    当前生命 {hud.hp}/{hud.maxHp} · 速度 {hud.speedKmh} km/h · 距终点 {hud.remainingMeters}m
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 text-[11px] text-emerald-400">
                  单人 / 人机对战：战场已完全冻结，恢复后继续。
                </div>
              )}
            </div>
            {/* Live Friendly Fire (队友杀伤) Quick Toggle inside Pause Menu */}
            <button
              type="button"
              onClick={() => onToggleFriendlyFire(!settings.friendlyFire)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                settings.friendlyFire
                  ? 'bg-red-950/60 border-red-500/70 text-red-100'
                  : 'bg-slate-950/85 border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 ${settings.friendlyFire ? 'text-red-400' : 'text-slate-400'}`}
                />
                <div>
                  <div className="text-xs font-bold">队友杀伤（友伤）</div>
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    {settings.friendlyFire
                      ? `已开启 · 误伤队友扣 ${hud.friendlyFireDmg} HP`
                      : '已关闭 · 子弹不会误伤队友'}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold shrink-0 ${
                  settings.friendlyFire ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {settings.friendlyFire ? '开启' : '关闭'}
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                onClick={handleResume}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
              >
                {strings.resume}
              </button>
              <button
                onClick={handleOpenShop}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-800 text-slate-100 font-semibold text-sm hover:bg-slate-700 transition-colors"
              >
                {hud.liveMultiplayerUnpausable
                  ? '打开战地军械库（实时更换武器 · 不暂停）'
                  : '打开战地军械库（购买 / 切换枪械）'}
              </button>
              {!hud.liveMultiplayerUnpausable && (
                <button
                  onClick={handleRestart}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 text-slate-200 font-semibold text-sm hover:bg-slate-700 transition-colors"
                >
                  {strings.restart}
                </button>
              )}
              <button
                onClick={() => onOpenFeedback('submit')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-950/80 border border-emerald-600/60 text-emerald-200 font-semibold text-sm hover:bg-emerald-900/70 transition-colors"
              >
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                发送游戏反馈（官方频道 / 微信 / QQ）
              </button>
              <button
                onClick={onExitToHome}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-700 text-slate-300 font-semibold text-sm hover:bg-slate-800 transition-colors"
              >
                {strings.exitToHome}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RUN SUMMARY / VICTORY & GAME OVER MODAL */}
      {summary && (
        <div className="absolute inset-0 z-40 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
          <div
            className={`w-full max-w-lg rounded-2xl bg-slate-900 border p-6 space-y-5 ${
              summary.victory ? 'border-amber-500' : 'border-slate-700'
            }`}
          >
            <div>
              <div
                className={`text-xs font-semibold ${
                  summary.victory ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {summary.victory
                  ? '冲线通关胜利 · 全程达成'
                  : mode === 'axis_invasion'
                  ? '轴心国入侵战报'
                  : '都市骑行结算报告'}
              </div>
              <h3 className="font-display text-3xl font-bold text-white mt-1">{summary.reason}</h3>
              <p className="text-xs text-slate-400 mt-1">
                [{militaryRank.name}] {dog.name} · {difficulty.name}（终点 {summary.targetDistanceMeters}m）· {weather.name} · 耗时{' '}
                {summary.survivedSec} 秒
              </p>
            </div>

            {/* SPECIAL AXIS INVADER PROTAGONIST TAKEOVER BANNER ("啊哈，我才是主角！") */}
            {summary.axisProtagonistTakeover && (
              <div className="rounded-xl bg-gradient-to-r from-red-950/90 via-red-900/75 to-amber-950/80 border border-amber-400/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>轴心国入侵者·狙击猎犬 主角宣言</span>
                  </div>
                  <button
                    onClick={() => funnyVoice.speakAxisProtagonistTakeover()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] font-semibold text-amber-200 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    重听配音
                  </button>
                </div>
                <div className="font-display text-2xl font-bold text-white tracking-wide">
                  “啊哈，我才是主角！”
                </div>
                <p className="text-xs text-red-100/90">
                  成功射中「盟军小黄防卫队」（共命中 {summary.alliedHuangHits || 1} 次）并冲过终点线，已解锁专属轴心国入侵成就！
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-num">
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">最终得分</div>
                <div className="text-lg font-bold text-white mt-0.5">{summary.score.toLocaleString()}</div>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">进度 / 终点</div>
                <div className="text-lg font-bold text-sky-400 mt-0.5">
                  {summary.distanceMeters}/{summary.targetDistanceMeters}m
                </div>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">获得骨头</div>
                <div className="text-lg font-bold text-amber-400 mt-0.5">
                  +{formatBonesCompact(summary.bonesEarned)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="text-[11px] text-slate-400">狗狗经验</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">+{summary.xpEarned}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 border-t border-slate-800 pt-3">
              <span>投递信箱: {summary.deliveries}</span>
              <span>·</span>
              <span>命中目标: {summary.targetsHit}</span>
              <span>·</span>
              {mode === 'axis_invasion' ? (
                <span className="text-red-400">击杀敌犬: {summary.invasionKills} (爆头 {summary.headshots})</span>
              ) : (
                <span className="text-amber-300">击退敌方车手: {summary.invasionKills} (暴击 {summary.headshots})</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={() => onOpenScorecard(summary)}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-sky-500 text-slate-950 font-bold text-sm hover:bg-sky-400 transition-colors whitespace-nowrap"
              >
                <FileCheck2 className="w-4 h-4" />
                生成成绩单
              </button>
              <button
                onClick={handleRestart}
                className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                再来一局
              </button>
              <button
                onClick={onExitToHome}
                className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-100 font-semibold text-sm hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                {strings.exitToHome}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
