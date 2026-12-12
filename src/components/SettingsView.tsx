import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Clipboard,
  ClipboardCheck,
  Code2,
  Cpu,
  Globe,
  Inbox,
  MessageSquare,
  Package,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../game/audio';
import {
  DLC_PACKS,
  isOfficialDlcWebsite,
  OFFICIAL_DLC_ACTIVATION_CODE,
  OFFICIAL_DLC_WEBSITE_URL,
} from '../game/dlc';
import { evaluateFpsSafety } from '../game/hardware';
import { WORLD_LANGUAGES, type LanguageEntry, type UiStrings } from '../game/languages';
import { funnyVoice } from '../game/voice';
import type { BikeUpgrades, DlcState, FpsLimitOption, HardwareInfo, SettingsState } from '../game/types';
import type { DlcModalTab } from './DlcCenterModal';
import type { FeedbackModalTab } from './FeedbackModal';

interface SettingsViewProps {
  settings: SettingsState;
  hardware: HardwareInfo | null;
  bikeUpgrades: BikeUpgrades;
  dlc: DlcState;
  strings: UiStrings;
  onUpdateSettings: (patch: Partial<SettingsState>) => void;
  onChangeBellTone: (tone: BikeUpgrades['bellTone']) => void;
  onOpenDlcCenter: (tab?: DlcModalTab) => void;
  onOpenFeedback: (tab?: FeedbackModalTab) => void;
  onResetSave: () => void;
}

const FPS_OPTIONS: { value: FpsLimitOption; label: string }[] = [
  { value: 24, label: '24 FPS (电影省电)' },
  { value: 30, label: '30 FPS (轻薄本/低配)' },
  { value: 45, label: '45 FPS (平衡)' },
  { value: 60, label: '60 FPS (标准流畅)' },
  { value: 75, label: '75 FPS' },
  { value: 90, label: '90 FPS' },
  { value: 120, label: '120 FPS (高刷电竞)' },
  { value: 144, label: '144 FPS (高配独显)' },
  { value: 240, label: '240 FPS (旗舰)' },
  { value: 0, label: '无限制 (慎选)' },
];

const REGION_LABELS: Record<'all' | LanguageEntry['region'], string> = {
  all: '全世界全部',
  east_asia: '东亚',
  europe: '欧洲',
  southeast_asia: '东南亚',
  south_asia: '南亚',
  middle_east_africa: '中东与非洲',
  americas: '美洲',
  oceania: '大洋洲',
};

export function SettingsView({
  settings,
  hardware,
  bikeUpgrades,
  dlc,
  strings,
  onUpdateSettings,
  onChangeBellTone,
  onOpenDlcCenter,
  onOpenFeedback,
  onResetSave,
}: SettingsViewProps) {
  const [langSearch, setLangSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | LanguageEntry['region']>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [siteUrlInput, setSiteUrlInput] = useState(OFFICIAL_DLC_WEBSITE_URL);
  const [siteUrlMsg, setSiteUrlMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const fpsAssessment = useMemo(
    () => evaluateFpsSafety(settings.fpsLimit, hardware),
    [settings.fpsLimit, hardware]
  );

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    return WORLD_LANGUAGES.filter((lang) => {
      if (regionFilter !== 'all' && lang.region !== regionFilter) return false;
      if (!q) return true;
      return (
        lang.nativeName.toLowerCase().includes(q) ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
      );
    });
  }, [langSearch, regionFilter]);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5">
        <h2 className="font-display text-3xl font-bold text-slate-50">{strings.settingsTitle}</h2>
        <p className="text-sm text-slate-400 mt-1">
          控制队友杀伤（友伤）开关、根据现实电脑硬件自动校准安全帧率上限、自由切换全世界 75 种语言、调节声效与操控偏好。（提示：天气系统仅限在主页面调节）
        </p>
      </div>

      {/* SECTION 1: TEAMMATE FRIENDLY FIRE (队友杀伤 / 友伤) — TOP-LEVEL & UNMISSABLE */}
      <section
        className={`rounded-2xl border p-6 space-y-4 transition-colors ${
          settings.friendlyFire
            ? 'bg-red-950/35 border-red-600/75'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className={`w-6 h-6 mt-0.5 shrink-0 ${
                settings.friendlyFire ? 'text-red-400' : 'text-amber-400'
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-lg font-bold text-white">队友杀伤（友伤开关）</h3>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-md ${
                    settings.friendlyFire
                      ? 'bg-red-500/25 text-red-200 border border-red-500/50'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  {settings.friendlyFire ? '已开启 · 子弹会射中队友' : '已关闭 · 子弹不会伤害队友'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-3xl">
                开启队友杀伤后，你、人机队友与联机真人友军发射的子弹都会射中队友；击中敌人仍保持正常全额高伤害。
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={Boolean(settings.friendlyFire)}
            onClick={() => onUpdateSettings({ friendlyFire: !settings.friendlyFire })}
            className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-xl font-bold text-sm border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              settings.friendlyFire
                ? 'bg-red-600 hover:bg-red-500 text-white border-red-400 shadow-lg shadow-red-950/60'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-600'
            }`}
          >
            <span>{settings.friendlyFire ? '队友杀伤：已开启' : '队友杀伤：已关闭'}</span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                settings.friendlyFire ? 'bg-white/30' : 'bg-slate-950'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  settings.friendlyFire ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
            <div className="text-slate-400">普通难度误伤队友</div>
            <div className="font-mono-num text-sm font-bold text-amber-300 mt-1">每次命中仅扣 0.5 血</div>
            <div className="text-[11px] text-slate-500 mt-0.5">教程 / 简单 / 新手 / 接触者 / 骑行者</div>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
            <div className="text-slate-400">高难度误伤队友（上限封顶）</div>
            <div className="font-mono-num text-sm font-bold text-red-400 mt-1">3 / 6 / 8 / 最高 10 血</div>
            <div className="text-[11px] text-slate-500 mt-0.5">熟手 / 超高手 / 拟真 / 拟真恶魔版</div>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
            <div className="text-slate-400">0 血倒地自动下车急救</div>
            <div className="font-mono-num text-sm font-bold text-emerald-400 mt-1">恢复 50 血（高难 15~40 血）</div>
            <div className="text-[11px] text-slate-500 mt-0.5">其他人机/真人队友自动停好车用绷带/医疗包抢救</div>
          </div>
        </div>
      </section>

      {/* SECTION 1B: OFFICIAL FREE DLC WEBSITE & COPYABLE CODE (官方 DLC 网站与免费激活代码) */}
      <section className="rounded-2xl bg-slate-900 border border-sky-500/50 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Package className="w-6 h-6 text-sky-400 mt-0.5 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white">官方免费 DLC 网站与代码设置（全部免费）</h3>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  免费安装 · 已安装 {dlc.installedPacks.length}/{DLC_PACKS.length}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                在下方输入官方 DLC 网站地址即可进入官网；复制「官网设置」里的免费 DLC 代码并粘贴到「写代码窗口」运行，即可打开并正常安装全部皮肤、豪华汽车、自行车组装件与精美男女车手皮肤！
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenDlcCenter('code_runner')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Code2 className="w-4 h-4" />
              打开写代码窗口（激活 DLC）
            </button>
            <button
              type="button"
              onClick={() => onOpenDlcCenter(dlc.installedPacks.length > 0 ? 'wardrobe' : 'official_site')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {dlc.installedPacks.length > 0 ? '打开 DLC 装扮与组装工坊' : '进入官方 DLC 中心'}
            </button>
          </div>
        </div>

        {/* Official Website Address Input & Quick Copy */}
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-300">官方 DLC 网站地址（可输入或直接访问）：</span>
            <button
              type="button"
              onClick={() => {
                try {
                  void navigator.clipboard?.writeText(OFFICIAL_DLC_WEBSITE_URL);
                } catch {
                  // Ignore clipboard restrictions
                }
                setCopiedUrl(true);
                audioEngine.playBonePickup();
                window.setTimeout(() => setCopiedUrl(false), 2500);
              }}
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold"
            >
              {copiedUrl ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
              {copiedUrl ? '已复制网址' : '复制官方网址'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={siteUrlInput}
              onChange={(e) => {
                setSiteUrlInput(e.target.value);
                setSiteUrlMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (isOfficialDlcWebsite(siteUrlInput)) {
                    setSiteUrlMsg(null);
                    onOpenDlcCenter('official_site');
                  } else {
                    setSiteUrlMsg(`请输入官方网址：${OFFICIAL_DLC_WEBSITE_URL}`);
                  }
                }
              }}
              placeholder={OFFICIAL_DLC_WEBSITE_URL}
              className="flex-1 min-w-[220px] bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-num text-sky-200 focus:outline-none focus:border-amber-500"
            />
            <button
              type="button"
              onClick={() => {
                if (isOfficialDlcWebsite(siteUrlInput)) {
                  setSiteUrlMsg(null);
                  onOpenDlcCenter('official_site');
                } else {
                  setSiteUrlMsg(`网址不正确，请输入官方网址：${OFFICIAL_DLC_WEBSITE_URL}（或 bigdogbike6.com）`);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              访问官方 DLC 网站
            </button>
          </div>
          {siteUrlMsg && <div className="text-xs text-red-300">{siteUrlMsg}</div>}
        </div>

        {/* Website Settings Copyable Free DLC Code */}
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-amber-300">
              官网设置 · 官方免费 DLC 代码（复制到「写代码窗口」运行即可打开全部免费 DLC）
            </div>
            <button
              type="button"
              onClick={() => {
                try {
                  void navigator.clipboard?.writeText(OFFICIAL_DLC_ACTIVATION_CODE);
                } catch {
                  // Ignore clipboard restrictions
                }
                setCopiedCode(true);
                audioEngine.playBonePickup();
                window.setTimeout(() => setCopiedCode(false), 2800);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              {copiedCode ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
              {copiedCode ? '已复制代码！点击上方「打开写代码窗口」粘贴' : '复制免费 DLC 代码'}
            </button>
          </div>
          <pre className="rounded-lg bg-[#060A13] border border-slate-800 p-3 text-[11px] font-mono-num text-emerald-300 overflow-x-auto leading-relaxed select-all">
            {OFFICIAL_DLC_ACTIVATION_CODE}
          </pre>
        </div>
      </section>

      {/* SECTION 1C: PLAYER FEEDBACK & OFFICIAL CHANNELS (玩家反馈消息 → 官方频道 / 微信 / QQ / 其他链接) */}
      <section className="rounded-2xl bg-slate-900 border border-emerald-500/45 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <MessageSquare className="w-6 h-6 text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-lg font-bold text-white">玩家反馈消息（发送至官方频道 / 微信 / QQ / 其他链接）</h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              遇到 BUG、有新玩法建议或想许愿新 DLC 皮肤与汽车？点击右侧填写反馈并确认发送，系统将实时收录至官方频道与开发者收件箱（开发中也能直接获取），同时支持转发至官方微信、官方 QQ 与其他外部链接！
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenFeedback('submit')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4" />
            立即填写反馈
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedback('inbox')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Inbox className="w-4 h-4" />
            打开官方频道收件箱（开发中查收）
          </button>
        </div>
      </section>

      {/* SECTION 2: HARDWARE-AWARE FPS & GRAPHICS */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cpu className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-lg font-bold text-white">{strings.fpsSectionTitle}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                帧率设置过高超出电脑实际配置会导致严重掉帧与发烫卡顿。下方展示已检测到的当前设备硬件参数：
              </p>
            </div>
          </div>

          {hardware && (
            <button
              onClick={() =>
                onUpdateSettings({
                  fpsLimit: hardware.recommendedFps,
                  autoMatchHardwareFps: true,
                })
              }
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              一键匹配本机推荐 ({hardware.recommendedFps === 0 ? '无限制' : `${hardware.recommendedFps} FPS`})
            </button>
          )}
        </div>

        {/* Real Hardware Spec Readout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono-num text-xs">
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
            <div className="text-slate-400">CPU 逻辑核心</div>
            <div className="text-base font-bold text-white mt-1">
              {hardware ? `${hardware.cpuCores} 核` : '检测中...'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
            <div className="text-slate-400">屏幕实测刷新率</div>
            <div className="text-base font-bold text-sky-400 mt-1">
              {hardware ? `${hardware.measuredHz} Hz` : '检测中...'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
            <div className="text-slate-400">设备内存 / 性能档位</div>
            <div className="text-base font-bold text-emerald-400 mt-1">
              {hardware
                ? `${hardware.memoryGb ? `${hardware.memoryGb}GB` : '自动'} · ${hardware.tier.toUpperCase()}`
                : '检测中...'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
            <div className="text-slate-400">GPU 图形渲染器</div>
            <div className="text-xs font-semibold text-slate-200 mt-1 truncate" title={hardware?.gpuRenderer}>
              {hardware ? hardware.gpuRenderer : '检测中...'}
            </div>
          </div>
        </div>

        {/* FPS Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {FPS_OPTIONS.map((opt) => {
            const active = settings.fpsLimit === opt.value;
            const isRec = hardware && hardware.recommendedFps === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => onUpdateSettings({ fpsLimit: opt.value, autoMatchHardwareFps: false })}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors text-left ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="font-mono-num">{opt.label}</div>
                {isRec && (
                  <div className={`text-[10px] mt-0.5 ${active ? 'text-slate-900' : 'text-emerald-400'}`}>
                    本机推荐
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Dynamic Hardware Safety Feedback */}
        <div
          className={`rounded-xl px-4 py-3 border text-xs flex items-center gap-2.5 ${
            fpsAssessment.level === 'overload'
              ? 'bg-red-950/70 border-red-700 text-red-200'
              : fpsAssessment.level === 'caution'
              ? 'bg-amber-950/60 border-amber-700 text-amber-200'
              : 'bg-emerald-950/50 border-emerald-800 text-emerald-200'
          }`}
        >
          {fpsAssessment.level === 'optimal' ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{fpsAssessment.message}</span>
        </div>

        {/* Particle & Telemetry Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-800 text-xs">
          <div>
            <div className="text-slate-400 mb-2">粒子特效密度（雨雪/血花/弹壳）</div>
            <div className="flex gap-1.5">
              {(['low', 'medium', 'high'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => onUpdateSettings({ particleQuality: q })}
                  className={`flex-1 py-2 rounded-lg font-semibold border ${
                    settings.particleQuality === q
                      ? 'bg-slate-100 text-slate-950 border-slate-100'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {q === 'low' ? '低配流畅' : q === 'medium' ? '中等' : '极致细节'}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 cursor-pointer">
            <div>
              <div className="font-semibold text-slate-200">开火与碰撞镜头震动</div>
              <div className="text-slate-500 mt-0.5">增强后坐力与冲撞临场感</div>
            </div>
            <input
              type="checkbox"
              checked={settings.screenShake}
              onChange={(e) => onUpdateSettings({ screenShake: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 cursor-pointer">
            <div>
              <div className="font-semibold text-slate-200">显示自行车物理参数</div>
              <div className="text-slate-500 mt-0.5">HUD 显示仰角与实时风速</div>
            </div>
            <input
              type="checkbox"
              checked={settings.showPhysicsTelemetry}
              onChange={(e) => onUpdateSettings({ showPhysicsTelemetry: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
          </label>
        </div>
      </section>

      {/* SECTION 2: ALL 75 WORLD LANGUAGES (ONLY IN SETTINGS!) */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h3 className="text-lg font-bold text-white">{strings.worldLangSectionTitle}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                主页面仅保留 6 种常用语言快捷切换，此处收录全球 {WORLD_LANGUAGES.length} 种语言任你挑选！
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={langSearch}
              onChange={(e) => setLangSearch(e.target.value)}
              placeholder={strings.searchLanguage}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Region Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(REGION_LABELS) as ('all' | LanguageEntry['region'])[]).map((reg) => (
            <button
              key={reg}
              onClick={() => setRegionFilter(reg)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                regionFilter === reg
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {REGION_LABELS[reg]}
            </button>
          ))}
        </div>

        {/* World Language Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-[340px] overflow-y-auto pr-1">
          {filteredLanguages.map((lang) => {
            const active = settings.language === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => onUpdateSettings({ language: lang.code })}
                className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold truncate">{lang.nativeName}</div>
                <div className={`text-[11px] truncate ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                  {lang.englishName}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: AUDIO & BIKE BELL SYNTHESIZER */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Volume2 className="w-5 h-5 text-emerald-400" />
          <h3 className="text-lg font-bold text-white">{strings.audioSectionTitle}</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            ['主音量', 'masterVolume', settings.masterVolume],
            ['枪械与交互音效', 'sfxVolume', settings.sfxVolume],
            ['天气雷鸣环境音', 'ambientVolume', settings.ambientVolume],
            ['搞笑配音音量', 'voiceVolume', settings.voiceVolume ?? 0.92],
          ].map(([label, key, val]) => (
            <div key={String(key)} className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-300 font-semibold">{label}</span>
                <span className="font-mono-num text-amber-400">{Math.round(Number(val) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={Number(val)}
                onChange={(e) => onUpdateSettings({ [String(key)]: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
          ))}
        </div>

        {/* Funny Voice Acting Switch & Preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.funnyVoiceEnabled ?? true}
              onChange={(e) => onUpdateSettings({ funnyVoiceEnabled: e.target.checked })}
              className="w-4 h-4 accent-amber-500"
            />
            <div>
              <div className="font-semibold text-slate-100">开启游戏全程搞笑配音与字幕</div>
              <div className="text-slate-400">包含邮递小黄飙车吐槽、轴心国狙击猎犬「啊哈，我才是主角！」与成就播报</div>
            </div>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => funnyVoice.speakRandom('run_start_postal', '邮递小黄')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-amber-500 text-slate-200 font-semibold transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              试听小黄搞笑配音
            </button>
            <button
              onClick={() => funnyVoice.speakAxisProtagonistTakeover()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/70 border border-red-700/80 hover:border-red-500 text-red-100 font-semibold transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-red-400" />
              试听“啊哈，我才是主角！”
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">自行车铃声选择 (游戏中按 G)：</span>
            {(
              [
                ['postal', '邮差经典铃'],
                ['classic', '清脆钢铃'],
                ['brass', '复古铜铃'],
                ['airhorn', '重卡气喇叭'],
              ] as const
            ).map(([tone, lbl]) => (
              <button
                key={tone}
                onClick={() => {
                  onChangeBellTone(tone);
                  audioEngine.playBikeBell(tone);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold ${
                  bikeUpgrades.bellTone === tone
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: CONTROLS REFERENCE & SAVE MANAGEMENT */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 text-xs text-slate-300">
          <div className="font-bold text-white text-sm">{strings.controlsGuide}</div>
          <div>W / S 或 ↑ / ↓：控制巨狗变道（受天气抓地力与漂移惯性影响）</div>
          <div>A / D 或 ← / →：真实刹车压前叉 / 猛蹬翘头加速</div>
          <div>Shift 或 K：抛物线跳跃飞跃路障 · 空格键 (Space)：放枪开火</div>
          <div>E：发动大狗专属技能 / 接通轴心国入侵电话亭 · F 或鼠标右键：狙击开镜 · Q：切枪 · R：换弹 · B：战地买枪 · G：车铃</div>
        </div>

        <div>
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-red-950/70 text-red-300 border border-red-800 hover:bg-red-900/70"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置本地存档
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-500"
              >
                确认清空所有骨头与进度
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs rounded-lg bg-slate-800 text-slate-300"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
