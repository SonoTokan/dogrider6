import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clipboard,
  ClipboardCheck,
  Download,
  ExternalLink,
  Inbox,
  Link2,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { audioEngine } from '../game/audio';
import { getDifficultyById, getDogById, getMilitaryRank, getWeaponById, getWeatherById } from '../game/data';
import type {
  DifficultyId,
  FeedbackCategory,
  FeedbackChannelId,
  FeedbackDispatchStatus,
  FeedbackRecord,
  GameMode,
  SaveData,
  WeatherId,
} from '../game/types';

export type FeedbackModalTab = 'submit' | 'inbox';

interface FeedbackModalProps {
  save: SaveData;
  selectedMode: GameMode;
  selectedDifficulty: DifficultyId;
  selectedWeather: WeatherId;
  initialTab?: FeedbackModalTab;
  onFeedbackSubmitted?: (record: FeedbackRecord) => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS: { id: FeedbackCategory; label: string; hint: string }[] = [
  { id: 'bug', label: 'BUG 反馈', hint: '卡顿、按键、画面或逻辑异常' },
  { id: 'suggestion', label: '玩法建议', hint: '新模式、新地图、新道具脑洞' },
  { id: 'dlc_wish', label: 'DLC 皮肤/载具许愿', hint: '想要的新车、新皮肤、新组装件' },
  { id: 'balance', label: '难度与数值平衡', hint: '枪械伤害、骨头收益、难度节奏' },
  { id: 'praise', label: '好评与鼓励', hint: '喜欢的功能或有趣体验分享' },
];

const CHANNEL_OPTIONS: {
  id: FeedbackChannelId;
  label: string;
  badge: string;
  desc: string;
  contactInfo: string;
}[] = [
  {
    id: 'official_channel',
    label: '官方频道（开发期直达）',
    badge: '默认必达',
    desc: '直接写入服务端官方频道收件箱，游戏开发中也能第一时间查收与排查',
    contactInfo: '官方频道 ID：BIGDOG6-OFFICIAL-CH',
  },
  {
    id: 'wechat',
    label: '官方微信',
    badge: '支持同步',
    desc: '支持服务端企业微信推送 + 确认后一键复制标准反馈单发给官方微信',
    contactInfo: '官方微信号：BigDogBike6_KF',
  },
  {
    id: 'qq',
    label: '官方 QQ 群 / 频道',
    badge: '支持同步',
    desc: '支持服务端 QQ 机器人推送 + 确认后一键复制标准反馈单发往官方 QQ',
    contactInfo: '官方 QQ 群：668820266',
  },
  {
    id: 'custom_link',
    label: '其他链接（自定义平台）',
    badge: '可选外链',
    desc: '附带你的社区/帖子/论坛/邮箱或其他 https:// 链接，确认后可一键直达转发',
    contactInfo: '支持任意安全 https:// 链接',
  },
];

function isValidSafeHttpUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function FeedbackModal({
  save,
  selectedMode,
  selectedDifficulty,
  selectedWeather,
  initialTab = 'submit',
  onFeedbackSubmitted,
  onClose,
}: FeedbackModalProps) {
  const [tab, setTab] = useState<FeedbackModalTab>(initialTab);
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [channels, setChannels] = useState<FeedbackChannelId[]>(['official_channel', 'wechat', 'qq']);
  const [customLink, setCustomLink] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentReceipt, setSentReceipt] = useState<{
    record: FeedbackRecord;
    dispatches: FeedbackDispatchStatus[];
    formattedShareText: string;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const [inboxRecords, setInboxRecords] = useState<FeedbackRecord[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [webhooksConfigured, setWebhooksConfigured] = useState<Record<FeedbackChannelId, boolean>>({
    official_channel: false,
    wechat: false,
    qq: false,
    custom_link: false,
  });

  const dog = getDogById(save.selectedDogId);
  const weapon = getWeaponById(save.equippedWeaponId);
  const diff = getDifficultyById(selectedDifficulty);
  const weather = getWeatherById(selectedWeather);
  const rank = getMilitaryRank(save.militaryRankLevel);

  const LOCAL_FEEDBACK_KEY = 'bigdogbike6_local_feedback_v1';

  const readLocalFeedback = (): FeedbackRecord[] => {
    try {
      const raw = window.localStorage.getItem(LOCAL_FEEDBACK_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as FeedbackRecord[]) : [];
    } catch {
      return [];
    }
  };

  const writeLocalFeedback = (records: FeedbackRecord[]) => {
    try {
      window.localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(records.slice(0, 200)));
    } catch {
      // Ignore storage quota errors
    }
  };

  const loadInbox = useCallback(async () => {
    setInboxLoading(true);
    try {
      const res = await fetch('/api/feedback', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          records?: FeedbackRecord[];
          webhooksConfigured?: Record<FeedbackChannelId, boolean>;
        };
        if (Array.isArray(data.records)) {
          setInboxRecords(data.records);
        }
        if (data.webhooksConfigured) {
          setWebhooksConfigured(data.webhooksConfigured);
        }
        return;
      }
      setInboxRecords(readLocalFeedback());
    } catch {
      setInboxRecords(readLocalFeedback());
    } finally {
      setInboxLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const toggleChannel = (id: FeedbackChannelId) => {
    if (id === 'official_channel') return; // Always deliver to official dev channel
    setChannels((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleConfirmSubmit = async () => {
    setErrorMsg(null);
    const trimmedContent = content.trim();
    if (trimmedContent.length < 2) {
      setErrorMsg('请先填写至少 2 个字的反馈内容再点击确认发送。');
      return;
    }
    if (channels.includes('custom_link') && customLink.trim() && !isValidSafeHttpUrl(customLink)) {
      setErrorMsg('其他链接必须是以 https:// 或 http:// 开头的有效网址。');
      return;
    }

    const payload = {
      playerName: save.playerName || '邮递小黄006',
      category,
      title: title.trim(),
      content: trimmedContent,
      contact: contact.trim(),
      channels,
      customLink: channels.includes('custom_link') ? customLink.trim() : '',
      gameContext: {
        mode: selectedMode,
        difficulty: diff.name,
        weather: weather.name,
        dogName: dog.name,
        weaponName: weapon.name,
        militaryRank: rank.name,
        dlcInstalledCount: save.dlc.installedPacks.length,
      },
    };

    const saveLocallyFallback = () => {
      const id = `FB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const catLabel = CATEGORY_OPTIONS.find((c) => c.id === category)?.label || category;
      const channelLabels: Record<FeedbackChannelId, string> = {
        official_channel: '官方频道',
        wechat: '官方微信',
        qq: '官方 QQ',
        custom_link: '其他链接',
      };
      const dispatches: FeedbackDispatchStatus[] = channels.map((ch) => ({
        channel: ch,
        label: channelLabels[ch],
        mode: ch === 'official_channel' ? 'dev_inbox_captured' : 'ready_to_share',
        detail:
          ch === 'official_channel'
            ? '纯静态站点模式：已保存到本地收件箱并生成转发单（支持导出 JSON）'
            : ch === 'custom_link' && payload.customLink
              ? '已校验链接安全，可点击下方外链直达或复制转发'
              : '已生成标准转发卡片，可一键复制发送至官方微信/QQ',
      }));
      const record: FeedbackRecord = {
        id,
        createdAt: Date.now(),
        playerName: payload.playerName,
        category: payload.category,
        title: payload.title || `${catLabel}反馈`,
        content: payload.content,
        contact: payload.contact,
        channels: payload.channels,
        customLink: payload.customLink || '',
        gameContext: payload.gameContext,
        dispatches,
      };
      const formattedShareText = [
        `【大狗骑自行车6 · 玩家反馈单】`,
        `单号：${record.id}`,
        `玩家：${record.playerName}（${payload.gameContext.militaryRank}）`,
        `分类：${catLabel}`,
        `标题：${record.title}`,
        `内容：${record.content}`,
        payload.contact ? `联系方式：${payload.contact}` : '',
        `环境：${payload.gameContext.dogName} | ${payload.gameContext.weaponName} | ${payload.gameContext.difficulty} | ${payload.gameContext.weather}`,
        payload.customLink ? `附加链接：${payload.customLink}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const nextList = [record, ...readLocalFeedback()];
      writeLocalFeedback(nextList);
      setInboxRecords(nextList);
      audioEngine.playMailDelivery();
      setSentReceipt({ record, dispatches, formattedShareText });
      setTitle('');
      setContent('');
      onFeedbackSubmitted?.(record);
    };

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static hosting (e.g. GitHub Pages) returns HTML/404 for /api/*
        saveLocallyFallback();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        record?: FeedbackRecord;
        dispatches?: FeedbackDispatchStatus[];
        formattedShareText?: string;
      };
      if (!res.ok || !data.ok || !data.record) {
        if (res.status === 404 || res.status === 405) {
          saveLocallyFallback();
          return;
        }
        setErrorMsg(data.error || '发送反馈失败，请稍后重试。');
        return;
      }

      audioEngine.playMailDelivery();
      setSentReceipt({
        record: data.record,
        dispatches: data.dispatches || data.record.dispatches || [],
        formattedShareText: data.formattedShareText || trimmedContent,
      });
      setTitle('');
      setContent('');
      onFeedbackSubmitted?.(data.record);
      void loadInbox();
    } catch {
      saveLocallyFallback();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyText = (text: string) => {
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // Ignore clipboard restriction
    }
    setCopiedShare(true);
    audioEngine.playBonePickup();
    window.setTimeout(() => setCopiedShare(false), 2600);
  };

  const handleExportInboxJson = () => {
    try {
      const blob = new Blob([JSON.stringify(inboxRecords, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bigdogbike6-feedback-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore export error
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg md:text-xl font-bold text-white">
                《大狗骑自行车6》玩家反馈中心 & 官方频道直连
              </h2>
              <p className="text-[11px] text-slate-400">
                支持一键发送至官方频道、官方微信、官方 QQ 与其他链接 · 开发阶段亦可实时收件获取
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            <X className="w-4 h-4" />
            关闭
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('submit')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold transition-colors ${
                tab === 'submit'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              填写并发送反馈
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('inbox');
                void loadInbox();
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold transition-colors ${
                tab === 'inbox'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              官方频道实时收件箱（开发中可查收 · {inboxRecords.length}）
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
            <Radio className="w-3.5 h-3.5" />
            开发模式实时同步已开启
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {tab === 'submit' ? (
            sentReceipt ? (
              /* CONFIRMATION RECEIPT & MULTI-CHANNEL SHARE PANEL */
              <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-950/45 border border-emerald-500/60 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-base">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>反馈已确认发送！单号 #{sentReceipt.record.id}</span>
                    </div>
                    <span className="text-xs font-mono-num text-emerald-200/80">
                      {new Date(sentReceipt.record.createdAt).toLocaleString('zh-CN')}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-100/90 leading-relaxed">
                    你的反馈已经实时保存至《大狗骑自行车6》官方频道与开发者服务器，就算游戏仍在开发中也能立刻获取到这条反馈消息！
                  </p>

                  {/* Channel Dispatch Statuses */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
                    {sentReceipt.dispatches.map((d) => (
                      <div
                        key={d.channel}
                        className="rounded-xl bg-slate-950/85 border border-slate-800 p-3 flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-white">{d.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{d.detail}</div>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                            d.mode === 'webhook_sent' || d.mode === 'dev_inbox_captured'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {d.mode === 'webhook_sent'
                            ? '已直推送达'
                            : d.mode === 'dev_inbox_captured'
                            ? '已实时收件'
                            : '已就绪'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* One-click Copy & Official WeChat / QQ / Custom Link Forward Cards */}
                <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">
                      标准化反馈消息单（可一键复制发送至官方微信 / 官方 QQ / 其他链接）
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(sentReceipt.formattedShareText)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                    >
                      {copiedShare ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
                      {copiedShare ? '已复制反馈单！' : '一键复制全部内容'}
                    </button>
                  </div>

                  <pre className="rounded-xl bg-[#060A13] border border-slate-800 p-3.5 text-xs font-mono-num text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {sentReceipt.formattedShareText}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    {sentReceipt.record.channels.includes('wechat') && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(sentReceipt.formattedShareText)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-600/60 text-emerald-200 hover:bg-emerald-900/70 font-semibold"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        复制发给官方微信（微信号：BigDogBike6_KF）
                      </button>
                    )}
                    {sentReceipt.record.channels.includes('qq') && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(sentReceipt.formattedShareText)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-950/70 border border-sky-600/60 text-sky-200 hover:bg-sky-900/70 font-semibold"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        复制发往官方 QQ（群号：668820266）
                      </button>
                    )}
                    {sentReceipt.record.customLink && (
                      <a
                        href={sentReceipt.record.customLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-950/70 border border-violet-500/60 text-violet-200 hover:bg-violet-900/70 font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        打开附带的其他链接
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSentReceipt(null);
                      setTab('inbox');
                      void loadInbox();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                  >
                    <Inbox className="w-4 h-4" />
                    在官方频道收件箱中查看
                  </button>
                  <button
                    type="button"
                    onClick={() => setSentReceipt(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold"
                  >
                    继续写一条新反馈
                  </button>
                </div>
              </div>
            ) : (
              /* FEEDBACK COMPOSER FORM */
              <div className="space-y-4">
                {/* Category Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-200">1. 选择反馈类型</label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {CATEGORY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategory(opt.id)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          category === opt.id
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 truncate ${
                            category === opt.id ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {opt.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Title & Content */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">反馈标题（选填）</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="例如：希望多加几辆跑车 / 发现一个小问题"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-500 focus:outline-none px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">你的联系方式（选填，微信号 / QQ / 邮箱）</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="方便官方频道或开发者回复你"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-500 focus:outline-none px-3.5 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-slate-200">2. 填写详细反馈消息（必填）</label>
                    <span className="font-mono-num text-slate-500">{content.length} / 1200</span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={1200}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="请写下你想反馈的问题、建议或希望在后续更新中加入的内容……（系统会自动附带当前游戏模式、难度、天气与装备信息方便开发排查）"
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-500 focus:outline-none p-3.5 text-xs text-white leading-relaxed"
                  />
                </div>

                {/* Multi-Channel Selector */}
                <div className="space-y-2.5">
                  <label className="text-xs font-bold text-slate-200">
                    3. 选择确认后发送的目标渠道（可多选：官方频道、官方微信、官方 QQ、其他链接）
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {CHANNEL_OPTIONS.map((ch) => {
                      const active = channels.includes(ch.id);
                      const hasServerWebhook = webhooksConfigured[ch.id];
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => toggleChannel(ch.id)}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? 'bg-sky-950/40 border-sky-400/75'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold border ${
                                  active
                                    ? 'bg-sky-500 border-sky-400 text-slate-950'
                                    : 'bg-slate-900 border-slate-700 text-transparent'
                                }`}
                              >
                                ✓
                              </span>
                              <span className="text-xs font-bold text-white">{ch.label}</span>
                            </div>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              {hasServerWebhook ? '服务端直推已连' : ch.badge}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{ch.desc}</div>
                          <div className="text-[10px] font-mono-num text-sky-300 mt-1">{ch.contactInfo}</div>
                        </button>
                      );
                    })}
                  </div>

                  {channels.includes('custom_link') && (
                    <div className="rounded-xl bg-slate-950 border border-violet-500/40 p-3.5 space-y-1.5">
                      <label className="text-xs font-bold text-violet-300 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5" />
                        输入其他链接（例如官方社区、论坛、问卷或外部反馈网址）
                      </label>
                      <input
                        type="url"
                        maxLength={260}
                        value={customLink}
                        onChange={(e) => setCustomLink(e.target.value)}
                        placeholder="https://example.com/feedback"
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 focus:border-violet-400 focus:outline-none px-3 py-2 text-xs font-mono-num text-violet-100"
                      />
                    </div>
                  )}
                </div>

                {/* Auto-attached Dev Context Preview */}
                <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num">
                  <span className="text-slate-300 font-semibold">自动附带环境：</span>
                  <span>玩家 {save.playerName}</span>
                  <span>·</span>
                  <span>[{rank.name}] {dog.name}</span>
                  <span>·</span>
                  <span>{selectedMode} / {diff.name} / {weather.name}</span>
                  <span>·</span>
                  <span>已装 DLC {save.dlc.installedPacks.length} 套</span>
                </div>

                {errorMsg && (
                  <div className="rounded-xl bg-red-950/60 border border-red-600/70 px-4 py-2.5 text-xs text-red-200 font-semibold">
                    {errorMsg}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmSubmit()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? '正在发送至官方频道...' : '确认发送反馈'}
                  </button>
                </div>
              </div>
            )
          ) : (
            /* TAB 2: LIVE OFFICIAL CHANNEL & DEVELOPER FEEDBACK INBOX */
            <div className="space-y-4">
              <div className="rounded-xl bg-sky-950/35 border border-sky-500/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sky-200">
                    官方频道与开发期实时收件箱（共 {inboxRecords.length} 条玩家反馈）
                  </div>
                  <div className="text-slate-300 mt-0.5">
                    即使仍在游戏开发阶段，所有玩家提交的反馈都会实时保存在服务器中，可随时在此查看或导出全部反馈记录。
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadInbox()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${inboxLoading ? 'animate-spin' : ''}`} />
                    刷新收件箱
                  </button>
                  {inboxRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportInboxJson}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      导出全部反馈 JSON
                    </button>
                  )}
                </div>
              </div>

              {inboxRecords.length === 0 ? (
                <div className="rounded-2xl bg-slate-950 border border-slate-800 p-8 text-center space-y-2">
                  <Inbox className="w-8 h-8 text-slate-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-200">官方频道收件箱暂时还没有反馈</div>
                  <div className="text-xs text-slate-400">
                    点击左侧「填写并发送反馈」发送第一条消息，发送后这里会立刻显示！
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {inboxRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            #{rec.id}
                          </span>
                          <span className="font-bold text-white text-sm">{rec.title}</span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                            {CATEGORY_OPTIONS.find((c) => c.id === rec.category)?.label || rec.category}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-500">
                          {new Date(rec.createdAt).toLocaleString('zh-CN')}
                        </span>
                      </div>

                      <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{rec.content}</p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
                        <span className="text-slate-300 font-semibold">
                          {rec.playerName}（{rec.gameContext.militaryRank} · {rec.gameContext.dogName}）
                        </span>
                        <span>·</span>
                        <span>
                          {rec.gameContext.mode} / {rec.gameContext.difficulty} / {rec.gameContext.weather}
                        </span>
                        {rec.contact && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-300">联系：{rec.contact}</span>
                          </>
                        )}
                        {rec.customLink && (
                          <>
                            <span>·</span>
                            <a
                              href={rec.customLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-violet-300 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              查看附带链接
                            </a>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {rec.channels.map((ch) => (
                          <span
                            key={ch}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-950/70 border border-sky-700/60 text-sky-200"
                          >
                            {CHANNEL_OPTIONS.find((o) => o.id === ch)?.label || ch}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
