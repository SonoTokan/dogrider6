import { Car, CheckCircle2, Code2, Globe, Package, Sparkles, UserRound, Wrench, X } from 'lucide-react';
import { OFFICIAL_DLC_WEBSITE_URL } from '../game/dlc';
import type { DlcState } from '../game/types';

interface UpdateAnnouncementModalProps {
  dlc: DlcState;
  onOpenDlcSite: () => void;
  onGoToSettings: () => void;
  onClose: () => void;
}

export function UpdateAnnouncementModal({
  dlc,
  onOpenDlcSite,
  onGoToSettings,
  onClose,
}: UpdateAnnouncementModalProps) {
  const installedCount = dlc.installedPacks.length;
  const allInstalled = installedCount >= 4;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-amber-500/70 shadow-2xl shadow-amber-950/40 overflow-hidden my-auto">
        {/* Top Announcement Banner */}
        <div className="relative bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-sky-500/20 border-b border-slate-800 px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭更新公告"
            className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-950/70 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>《大狗骑自行车6》v6.2 重磅更新公告 · 官方免费 DLC 已上线官网</span>
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-white mt-1.5">
            全新免费豪华 DLC 已在官网发布！
          </h2>
          <p className="text-xs md:text-sm text-slate-300 mt-1.5 leading-relaxed">
            官方 DLC 现已全面上线，所有内容<span className="text-emerald-300 font-bold">全部免费安装（0 骨头）</span>！
            在「设置」中可找到官方 DLC 网站地址与官网设置代码，复制代码粘贴到写代码窗口运行，即可正常安装到《大狗骑自行车6》中！
          </p>
        </div>

        {/* Highlights Grid */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950/90 border border-pink-500/35 p-3.5 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">6 款华彩大狗涂装皮肤</div>
                <div className="text-slate-400 mt-0.5 leading-relaxed">
                  樱花和风锦缎、赛博霓虹机甲、金龙祥云、星河幻彩、英伦格纹、极光冰晶，花样精美带专属光效。
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-amber-500/35 p-3.5 flex items-start gap-3">
              <Car className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">6 款炫酷可驾驶豪华汽车</div>
                <div className="text-slate-400 mt-0.5 leading-relaxed">
                  复古超跑 GT、黄金礼宾加长车、赛博悬浮车、特快邮递装甲车、樱花敞篷跑车、狂野大脚越野车！
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-sky-500/35 p-3.5 flex items-start gap-3">
              <Wrench className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">16 款精密自行车组装件</div>
                <div className="text-slate-400 mt-0.5 leading-relaxed">
                  车架涂装、霓虹/金星/火焰/冰晶轮毂、金龙与涡轮前叉、碳纤大尾翼与双筒氮气喷口自由拼装。
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/90 border border-violet-500/35 p-3.5 flex items-start gap-3">
              <UserRound className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">8 款精美男性与女性车手皮肤</div>
                <div className="text-slate-400 mt-0.5 leading-relaxed">
                  樱花少女、赛博女武神、星光洛丽塔、火焰女王、幻影男骑士、英伦绅士、龙纹战将、王牌飞行员！
                </div>
              </div>
            </div>
          </div>

          {/* Official Website & Free Install Steps */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sky-300">
                <Globe className="w-4 h-4" />
                <span>DLC 官方网址：{OFFICIAL_DLC_WEBSITE_URL}</span>
              </div>
              {allInstalled ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  已全部免费安装 ({installedCount}/4)
                </span>
              ) : (
                <span className="text-emerald-300 font-semibold">全部免费 · 0 骨头</span>
              )}
            </div>
            <div className="text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>① 在设置或官网输入框进入官网</span>
              <span>② 打开「官网设置」复制免费 DLC 代码</span>
              <span>③ 粘贴到写代码框运行即可打开并安装全部 DLC</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onGoToSettings}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Code2 className="w-4 h-4 text-sky-400" />
              去设置查看官网与代码
            </button>
            <button
              type="button"
              onClick={onOpenDlcSite}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Package className="w-4 h-4" />
              {allInstalled ? '打开 DLC 精美装扮工坊' : '前往官网 · 免费安装 DLC'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              先玩游戏
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
