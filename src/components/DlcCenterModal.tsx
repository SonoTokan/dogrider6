import { useEffect, useState } from 'react';
import {
  Bike,
  Car,
  Check,
  CheckCircle2,
  Clipboard,
  ClipboardCheck,
  Code2,
  Download,
  Globe,
  Lock,
  Package,
  Play,
  Settings2,
  Sparkles,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/audio';
import {
  DLC_BIKE_PARTS,
  DLC_CARS,
  DLC_DOG_SKINS,
  DLC_HUMAN_RIDER_SKINS,
  DLC_PACKS,
  isOfficialDlcWebsite,
  OFFICIAL_DLC_ACTIVATION_CODE,
  OFFICIAL_DLC_WEBSITE_URL,
  validateDlcActivationCode,
} from '../game/dlc';
import type { DlcBikePartSlot, DlcPackId, DlcState } from '../game/types';

export type DlcModalTab = 'official_site' | 'code_runner' | 'installer' | 'wardrobe';

interface DlcCenterModalProps {
  dlc: DlcState;
  initialTab?: DlcModalTab;
  onUnlockByCode: () => void;
  onInstallPacks: (packs: DlcPackId[]) => void;
  onUpdateDlc: (patch: Partial<DlcState>) => void;
  onClose: () => void;
}

const BIKE_SLOT_LABELS: Record<DlcBikePartSlot, string> = {
  frame: '车架花样',
  wheels: '轮毂花样',
  front: '前叉与车头装饰',
  rear: '车尾与加速套件',
};

export function DlcCenterModal({
  dlc,
  initialTab,
  onUnlockByCode,
  onInstallPacks,
  onUpdateDlc,
  onClose,
}: DlcCenterModalProps) {
  const defaultTab: DlcModalTab =
    initialTab || (dlc.installedPacks.length > 0 ? 'wardrobe' : dlc.codeUnlocked ? 'installer' : 'official_site');
  const [tab, setTab] = useState<DlcModalTab>(defaultTab);
  const [urlInput, setUrlInput] = useState(OFFICIAL_DLC_WEBSITE_URL);
  const [siteOpened, setSiteOpened] = useState(true);
  const [siteError, setSiteError] = useState<string | null>(null);
  const [siteSubTab, setSiteSubTab] = useState<'overview' | 'site_settings'>('site_settings');
  const [copiedCode, setCopiedCode] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [installingId, setInstallingId] = useState<DlcPackId | 'all' | null>(null);
  const [installProgress, setInstallProgress] = useState(0);

  const [wardrobeSection, setWardrobeSection] = useState<'riders' | 'dog_skins' | 'cars' | 'bike_parts'>('riders');
  const [genderFilter, setGenderFilter] = useState<'all' | 'female' | 'male'>('all');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const handleVisitWebsite = () => {
    if (isOfficialDlcWebsite(urlInput)) {
      setSiteOpened(true);
      setSiteError(null);
      audioEngine.playMailDelivery();
    } else {
      setSiteOpened(false);
      setSiteError(
        `未找到该网站。请输入设置中提供的官方 DLC 网址：${OFFICIAL_DLC_WEBSITE_URL}（或简写 bigdogbike6.com）`
      );
    }
  };

  const handleCopyCode = () => {
    try {
      void navigator.clipboard?.writeText(OFFICIAL_DLC_ACTIVATION_CODE);
    } catch {
      // Clipboard API may be blocked in restricted iframes; still mark copied and allow quick paste
    }
    setCopiedCode(true);
    audioEngine.playBonePickup();
    window.setTimeout(() => setCopiedCode(false), 3000);
  };

  const handleRunCode = () => {
    const res = validateDlcActivationCode(codeInput);
    setCodeFeedback({ ok: res.valid, msg: res.reason });
    if (res.valid) {
      onUnlockByCode();
      audioEngine.playMailDelivery();
      window.setTimeout(() => {
        setTab('installer');
      }, 650);
    }
  };

  const triggerInstall = (target: DlcPackId | 'all') => {
    if (!dlc.codeUnlocked || installingId) return;
    setInstallingId(target);
    setInstallProgress(12);
    let step = 12;
    const timer = window.setInterval(() => {
      step = Math.min(100, step + 22);
      setInstallProgress(step);
      if (step >= 100) {
        window.clearInterval(timer);
        const packsToInstall: DlcPackId[] =
          target === 'all' ? DLC_PACKS.map((p) => p.id) : [target];
        onInstallPacks(packsToInstall);
        audioEngine.playMailDelivery();
        setInstallingId(null);
        setInstallProgress(0);
      }
    }, 150);
  };

  const hasPack = (id: DlcPackId) => dlc.installedPacks.includes(id);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg md:text-xl font-bold text-white">
                《大狗骑自行车6》官方免费 DLC 中心 & 精美工坊
              </h2>
              <p className="text-[11px] text-slate-400">
                所有官方 DLC 全部免费（0 骨头）· 已安装 {dlc.installedPacks.length}/{DLC_PACKS.length} 套扩展包
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            <X className="w-4 h-4" />
            关闭返回
          </button>
        </div>

        {/* 4 Workflow Tabs */}
        <div className="px-5 py-2.5 bg-slate-950/70 border-b border-slate-800 flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: 'official_site', label: '1. 访问官网 & 官网设置取代码', icon: Globe },
              { id: 'code_runner', label: '2. 写代码打开免费 DLC', icon: Code2 },
              {
                id: 'installer',
                label: `3. 免费安装 DLC (${dlc.installedPacks.length}/4)`,
                icon: Download,
              },
              { id: 'wardrobe', label: '4. 装扮皮肤 / 汽车 / 组装件 / 男女车手', icon: Sparkles },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: OFFICIAL WEBSITE BROWSER & WEBSITE SETTINGS CODE */}
          {tab === 'official_site' && (
            <div className="space-y-4">
              {/* Simulated Official Website Address Bar */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex flex-wrap items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400 shrink-0 ml-1" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleVisitWebsite();
                  }}
                  placeholder={`输入官方网址，例如 ${OFFICIAL_DLC_WEBSITE_URL}`}
                  className="flex-1 min-w-[220px] bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono-num text-sky-200 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleVisitWebsite}
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  访问官网
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput(OFFICIAL_DLC_WEBSITE_URL);
                    setSiteOpened(true);
                    setSiteError(null);
                  }}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  填入官方网址
                </button>
              </div>

              {siteError && (
                <div className="rounded-xl bg-red-950/60 border border-red-700/70 px-4 py-3 text-xs text-red-200">
                  {siteError}
                </div>
              )}

              {siteOpened && (
                <div className="rounded-2xl bg-slate-950 border border-sky-500/40 overflow-hidden">
                  {/* Website Navbar */}
                  <div className="px-5 py-3.5 bg-gradient-to-r from-sky-950/80 via-slate-900 to-amber-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono-num text-sky-300">{OFFICIAL_DLC_WEBSITE_URL}</div>
                      <div className="font-display text-lg font-bold text-white mt-0.5">
                        《大狗骑自行车6》官方免费 DLC 发行官网
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setSiteSubTab('overview')}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          siteSubTab === 'overview'
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 border border-slate-700'
                        }`}
                      >
                        官网更新内容
                      </button>
                      <button
                        type="button"
                        onClick={() => setSiteSubTab('site_settings')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                          siteSubTab === 'site_settings'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-amber-300 border border-amber-500/50'
                        }`}
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        官网设置（获取免费代码）
                      </button>
                    </div>
                  </div>

                  {siteSubTab === 'overview' ? (
                    <div className="p-5 space-y-4">
                      <div className="text-sm text-slate-200 leading-relaxed">
                        欢迎来到《大狗骑自行车6》官方网站！本次 v6.2 全新官方扩展包已正式上架，包含全部精美皮肤、豪华汽车载具、自行车精密组装件与精美男女车手皮肤，
                        <span className="text-emerald-300 font-bold">永久 100% 免费</span>。点击右上角「官网设置（获取免费代码）」即可复制激活代码！
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {DLC_PACKS.map((p) => (
                          <div key={p.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-white">{p.name}</span>
                              <span className="text-emerald-400 font-mono-num font-bold">FREE · 免费</span>
                            </div>
                            <p className="text-slate-400 mt-1">{p.tagline}</p>
                            <div className="text-[11px] text-amber-300 mt-2">
                              {p.itemCountLabel} · {p.version} · {p.sizeLabel}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-amber-300">
                            官网设置 → 官方免费 DLC 激活代码
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            复制下方代码，然后点击「去写代码打开 DLC」将其粘贴并运行，即可立即开启并免费安装全部 DLC！
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
                          >
                            {copiedCode ? <ClipboardCheck className="w-4 h-4" /> : <Clipboard className="w-4 h-4" />}
                            {copiedCode ? '已复制免费 DLC 代码！' : '一键复制官网代码'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab('code_runner')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
                          >
                            <Code2 className="w-4 h-4" />
                            去写代码打开 DLC →
                          </button>
                        </div>
                      </div>

                      <pre className="rounded-xl bg-[#070B14] border border-slate-700 p-4 text-xs font-mono-num text-emerald-300 overflow-x-auto leading-relaxed select-all">
                        {OFFICIAL_DLC_ACTIVATION_CODE}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CODE EDITOR TO OPEN FREE DLC */}
          {tab === 'code_runner' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-950 border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Code2 className="w-5 h-5 text-emerald-400" />
                      写代码激活区（粘贴官网免费 DLC 代码运行）
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      将官网设置中复制的代码粘贴到下方编辑器中，点击「运行代码并打开 DLC」即可免费解锁全部官方扩展包。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeInput(OFFICIAL_DLC_ACTIVATION_CODE);
                      setCodeFeedback(null);
                      audioEngine.playBonePickup();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Clipboard className="w-3.5 h-3.5" />
                    快捷粘贴已复制的官网代码
                  </button>
                </div>

                <textarea
                  rows={8}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder={`在此粘贴或输入从官网设置复制的代码，例如：\nBIGDOG6_OFFICIAL_DLC.install({ token: "BD6-FREE-DLC-2026-ALL", price: 0 });`}
                  className="w-full rounded-xl bg-[#060A13] border border-slate-700 focus:border-emerald-400 focus:outline-none p-4 font-mono-num text-xs text-emerald-300 leading-relaxed"
                />

                {codeFeedback && (
                  <div
                    className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
                      codeFeedback.ok
                        ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                        : 'bg-red-950/60 border-red-600/70 text-red-200'
                    }`}
                  >
                    {codeFeedback.msg}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    状态：
                    {dlc.codeUnlocked ? (
                      <span className="text-emerald-400 font-bold ml-1">代码已验证 · 官方免费 DLC 已打开！</span>
                    ) : (
                      <span className="text-amber-300 font-semibold ml-1">等待运行官网代码</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('official_site')}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                    >
                      返回官网复制代码
                    </button>
                    <button
                      type="button"
                      onClick={handleRunCode}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      运行代码并打开免费 DLC
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FREE DLC INSTALLER */}
          {tab === 'installer' && (
            <div className="space-y-4">
              {!dlc.codeUnlocked ? (
                <div className="rounded-2xl bg-slate-950 border border-amber-500/50 p-6 text-center space-y-3">
                  <Lock className="w-8 h-8 text-amber-400 mx-auto" />
                  <h3 className="text-base font-bold text-white">请先用官网代码打开免费 DLC</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    所有官方 DLC 均完全免费（0 骨头）。请先访问官网设置复制代码，并粘贴到「写代码打开免费 DLC」运行，即可一键安装到《大狗骑自行车6》中。
                  </p>
                  <div className="flex justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setTab('official_site')}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold"
                    >
                      去官网设置复制代码
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('code_runner')}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      去写代码窗口激活
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-emerald-200">
                        官方免费 DLC 通道已打开！可正常安装到《大狗骑自行车6》主程序
                      </div>
                      <div className="text-xs text-emerald-300/80 mt-0.5">
                        安装后永久保存在本地与云端存档中，刷新不丢失，并立即在战斗骑行画面中生效！
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {dlc.installedPacks.length < DLC_PACKS.length ? (
                        <button
                          type="button"
                          disabled={installingId !== null}
                          onClick={() => triggerInstall('all')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          <Download className="w-4 h-4" />
                          一键免费安装全部 4 套 DLC (0 骨头)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setTab('wardrobe')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-4 h-4" />
                          全部已安装 · 去装扮花样 →
                        </button>
                      )}
                    </div>
                  </div>

                  {installingId !== null && (
                    <div className="rounded-xl bg-slate-950 border border-sky-500/60 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-sky-300 font-semibold">
                          正在下载并安装免费 DLC 到《大狗骑自行车6》...
                        </span>
                        <span className="font-mono-num text-white font-bold">{installProgress}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-150"
                          style={{ width: `${installProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {DLC_PACKS.map((pack) => {
                      const installed = hasPack(pack.id);
                      return (
                        <div
                          key={pack.id}
                          className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                            installed
                              ? 'bg-emerald-950/20 border-emerald-600/60'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-bold text-white text-base">{pack.name}</h4>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                免费 FREE
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{pack.tagline}</p>
                            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-400">
                              <span className="text-amber-300">{pack.itemCountLabel}</span>
                              <span>·</span>
                              <span>{pack.version}</span>
                              <span>·</span>
                              <span>{pack.sizeLabel}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                            {installed ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                                <CheckCircle2 className="w-4 h-4" />
                                已正常安装至《大狗骑自行车6》
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">价格：0 骨头（免费）</span>
                            )}
                            {installed ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setWardrobeSection(
                                    pack.id === 'pack_riders'
                                      ? 'riders'
                                      : pack.id === 'pack_cars'
                                      ? 'cars'
                                      : pack.id === 'pack_bike_parts'
                                      ? 'bike_parts'
                                      : 'dog_skins'
                                  );
                                  setTab('wardrobe');
                                }}
                                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                              >
                                立即装扮
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={installingId !== null}
                                onClick={() => triggerInstall(pack.id)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
                              >
                                <Download className="w-3.5 h-3.5" />
                                免费安装
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: DLC WARDROBE & ASSEMBLY WORKSHOP */}
          {tab === 'wardrobe' && (
            <div className="space-y-4">
              {dlc.installedPacks.length === 0 ? (
                <div className="rounded-2xl bg-slate-950 border border-slate-800 p-6 text-center space-y-3">
                  <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
                  <h3 className="text-base font-bold text-white">尚未安装免费 DLC 扩展包</h3>
                  <p className="text-xs text-slate-400">
                    安装全部免费 DLC 后，即可在此自由搭配精美男女车手皮肤、华彩大狗涂装、豪华可驾驶汽车与精密自行车组装件！
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab(dlc.codeUnlocked ? 'installer' : 'official_site')}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    {dlc.codeUnlocked ? '前往免费安装 DLC' : '前往官网获取免费代码'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Category Switcher */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {(
                      [
                        { id: 'riders', label: '精美男女车手皮肤 (8)', icon: UserRound, pack: 'pack_riders' as DlcPackId },
                        { id: 'dog_skins', label: '华彩大狗涂装皮肤 (6)', icon: Sparkles, pack: 'pack_skins' as DlcPackId },
                        { id: 'cars', label: '豪华可驾驶汽车 (6)', icon: Car, pack: 'pack_cars' as DlcPackId },
                        { id: 'bike_parts', label: '自行车精密组装件 (16)', icon: Wrench, pack: 'pack_bike_parts' as DlcPackId },
                      ] as const
                    ).map((cat) => {
                      const Icon = cat.icon;
                      const installed = hasPack(cat.pack);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setWardrobeSection(cat.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold border transition-colors ${
                            wardrobeSection === cat.id
                              ? 'bg-slate-100 text-slate-950 border-slate-100'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {cat.label}
                          {!installed && <Lock className="w-3 h-3 text-amber-400 ml-0.5" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* SUB-PANEL: MALE & FEMALE RIDER SKINS */}
                  {wardrobeSection === 'riders' && (
                    <div className="space-y-4">
                      {!hasPack('pack_riders') ? (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-300">请先免费安装「精美男女车手皮肤典藏包」。</span>
                          <button
                            type="button"
                            onClick={() => setTab('installer')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                          >
                            去免费安装
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onUpdateDlc({ equippedRiderSkinId: null })}
                                className={`px-3 py-1.5 rounded-lg font-semibold border ${
                                  dlc.equippedRiderSkinId === null
                                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                                    : 'bg-slate-900 text-slate-300 border-slate-700'
                                }`}
                              >
                                切回经典大狗形态
                              </button>
                              {(['all', 'female', 'male'] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => setGenderFilter(g)}
                                  className={`px-3 py-1.5 rounded-lg font-semibold ${
                                    genderFilter === g
                                      ? 'bg-violet-500 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {g === 'all' ? '全部男女车手' : g === 'female' ? '精美女车手 (4)' : '帅气男车手 (4)'}
                                </button>
                              ))}
                            </div>
                            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={dlc.companionMiniDog}
                                onChange={(e) => onUpdateDlc({ companionMiniDog: e.target.checked })}
                                className="accent-amber-500"
                              />
                              <span>车篮 / 副驾携带迷你邮递小黄陪伴</span>
                            </label>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {DLC_HUMAN_RIDER_SKINS.filter(
                              (r) => genderFilter === 'all' || r.gender === genderFilter
                            ).map((rider) => {
                              const active = dlc.equippedRiderSkinId === rider.id;
                              return (
                                <button
                                  key={rider.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdateDlc({ equippedRiderSkinId: rider.id });
                                    audioEngine.playBonePickup();
                                  }}
                                  className={`text-left rounded-xl border p-4 transition-all ${
                                    active
                                      ? 'bg-violet-950/45 border-violet-400 ring-1 ring-violet-400'
                                      : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                      <div
                                        className="w-11 h-11 rounded-xl border-2 flex items-center justify-center shrink-0 relative overflow-hidden"
                                        style={{
                                          background: `linear-gradient(135deg, ${rider.outfitPrimary}, ${rider.outfitSecondary})`,
                                          borderColor: rider.patternAccent,
                                        }}
                                      >
                                        <span
                                          className="w-5 h-5 rounded-full border border-white/60"
                                          style={{ backgroundColor: rider.hairColor }}
                                        />
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-2">
                                          <span className="font-bold text-white text-sm">{rider.name}</span>
                                          <span
                                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                              rider.gender === 'female'
                                                ? 'bg-pink-500/20 text-pink-300'
                                                : 'bg-sky-500/20 text-sky-300'
                                            }`}
                                          >
                                            {rider.gender === 'female' ? '女性皮肤' : '男性皮肤'}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-amber-300">{rider.title}</div>
                                      </div>
                                    </div>
                                    {active && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 shrink-0">
                                        <Check className="w-3.5 h-3.5" />
                                        已穿戴
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
                                    {rider.outfitDescription}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* SUB-PANEL: ORNATE DOG SKINS */}
                  {wardrobeSection === 'dog_skins' && (
                    <div className="space-y-4">
                      {!hasPack('pack_skins') ? (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-300">请先免费安装「华彩大狗涂装皮肤包」。</span>
                          <button
                            type="button"
                            onClick={() => setTab('installer')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                          >
                            去免费安装
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs">
                            <span className="text-slate-300">
                              装备精美涂装后，大狗会身着专属华彩战衣与流光花纹（若当前为男女车手形态，点右侧可切换回大狗形态）。
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateDlc({ equippedDogSkinId: null, equippedRiderSkinId: null })}
                              className={`px-3 py-1.5 rounded-lg font-semibold border whitespace-nowrap ${
                                dlc.equippedDogSkinId === null && dlc.equippedRiderSkinId === null
                                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                                  : 'bg-slate-900 text-slate-300 border-slate-700'
                              }`}
                            >
                              恢复原版大狗涂装
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {DLC_DOG_SKINS.map((skin) => {
                              const active = dlc.equippedDogSkinId === skin.id && dlc.equippedRiderSkinId === null;
                              return (
                                <button
                                  key={skin.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdateDlc({ equippedDogSkinId: skin.id, equippedRiderSkinId: null });
                                    audioEngine.playBonePickup();
                                  }}
                                  className={`text-left rounded-xl border p-4 transition-all ${
                                    active
                                      ? 'bg-pink-950/40 border-pink-400 ring-1 ring-pink-400'
                                      : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                                  }`}
                                >
                                  <div
                                    className="h-14 rounded-lg mb-3 border border-white/15 flex items-end justify-between p-2"
                                    style={{
                                      background: `linear-gradient(120deg, ${skin.primaryColor}, ${skin.secondaryColor}, ${skin.accentColor})`,
                                    }}
                                  >
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950/75 text-white">
                                      {skin.badgeText}
                                    </span>
                                    {active && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500 text-slate-950">
                                        已装备
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-bold text-white text-sm">{skin.name}</div>
                                  <div className="text-xs text-slate-400 mt-1">{skin.subtitle}</div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* SUB-PANEL: DRIVABLE CARS */}
                  {wardrobeSection === 'cars' && (
                    <div className="space-y-4">
                      {!hasPack('pack_cars') ? (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-300">请先免费安装「极速豪华汽车载具包」。</span>
                          <button
                            type="button"
                            onClick={() => setTab('installer')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                          >
                            去免费安装
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs">
                            <span className="text-slate-300">
                              当前载具：
                              <strong className="text-amber-300 ml-1">
                                {dlc.equippedVehicleType === 'car' && dlc.equippedCarId
                                  ? DLC_CARS.find((c) => c.id === dlc.equippedCarId)?.name || '豪华汽车'
                                  : '自定义组装自行车'}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateDlc({ equippedVehicleType: 'bike' })}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border ${
                                dlc.equippedVehicleType === 'bike'
                                  ? 'bg-sky-500 text-slate-950 border-sky-500'
                                  : 'bg-slate-900 text-slate-300 border-slate-700'
                              }`}
                            >
                              <Bike className="w-3.5 h-3.5" />
                              切换回自行车模式
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {DLC_CARS.map((car) => {
                              const active = dlc.equippedVehicleType === 'car' && dlc.equippedCarId === car.id;
                              return (
                                <button
                                  key={car.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdateDlc({ equippedVehicleType: 'car', equippedCarId: car.id });
                                    audioEngine.playBikeBell('airhorn');
                                  }}
                                  className={`text-left rounded-xl border p-4 transition-all ${
                                    active
                                      ? 'bg-amber-950/40 border-amber-400 ring-1 ring-amber-400'
                                      : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                                  }`}
                                >
                                  <div
                                    className="h-14 rounded-lg mb-3 border border-white/15 flex items-end justify-between p-2"
                                    style={{
                                      background: `linear-gradient(125deg, ${car.bodyColor}, ${car.trimColor})`,
                                    }}
                                  >
                                    <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-slate-950/80 text-amber-300">
                                      速度 +{car.speedBonusPct}% · 护甲 +{car.armorBonusHp} HP
                                    </span>
                                    {active && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500 text-slate-950">
                                        驾驶中
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-bold text-white text-sm">{car.name}</div>
                                  <div className="text-xs text-slate-400 mt-1">{car.subtitle}</div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* SUB-PANEL: BIKE ASSEMBLY PARTS */}
                  {wardrobeSection === 'bike_parts' && (
                    <div className="space-y-4">
                      {!hasPack('pack_bike_parts') ? (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-300">请先免费安装「精密自行车组装件工坊包」。</span>
                          <button
                            type="button"
                            onClick={() => setTab('installer')}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                          >
                            去免费安装
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {(['frame', 'wheels', 'front', 'rear'] as DlcBikePartSlot[]).map((slot) => {
                            const parts = DLC_BIKE_PARTS.filter((p) => p.slot === slot);
                            return (
                              <div key={slot} className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                                <div className="text-xs font-bold text-sky-300 flex items-center justify-between">
                                  <span>{BIKE_SLOT_LABELS[slot]}</span>
                                  <span className="text-slate-500 font-normal">点击即刻拼装（自动切换至自行车预览）</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                  {parts.map((part) => {
                                    const active = dlc.equippedBikeParts[slot] === part.id;
                                    return (
                                      <button
                                        key={part.id}
                                        type="button"
                                        onClick={() => {
                                          onUpdateDlc({
                                            equippedVehicleType: 'bike',
                                            equippedBikeParts: {
                                              ...dlc.equippedBikeParts,
                                              [slot]: part.id,
                                            },
                                          });
                                          audioEngine.playBonePickup();
                                        }}
                                        className={`text-left rounded-lg border p-3 transition-all ${
                                          active
                                            ? 'bg-sky-950/45 border-sky-400'
                                            : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            <span
                                              className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0"
                                              style={{ backgroundColor: part.color }}
                                            />
                                            <span className="text-xs font-bold text-white">{part.name}</span>
                                          </div>
                                          {active && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                                        </div>
                                        <div className="text-[11px] text-slate-400 mt-1">{part.subtitle}</div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
