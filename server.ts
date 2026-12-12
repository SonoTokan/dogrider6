import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs/promises';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAVE_DIR = path.resolve(__dirname, '.game-data');
const SAVE_FILE = path.join(SAVE_DIR, 'profiles.json');
const FEEDBACK_FILE = path.join(SAVE_DIR, 'feedback.json');
const TTS_CACHE_DIR = path.join(SAVE_DIR, 'tts-cache');

// Module-scope Gemini TTS client (apiVersion: 'v1beta' required for speechMetadata & speechConfig)
const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsMemoryCache = new Map<string, Buffer>();
const ttsInflight = new Map<string, Promise<Buffer>>();
let ttsQuotaExhaustedUntil = 0;

const TTS_VOICE_PROFILES: Record<string, { voiceName: string; style: string }> = {
  axis_villain: {
    voiceName: 'Fenrir',
    style: 'Smug, theatrical, funny cartoon villain boasting dramatically in Mandarin Chinese',
  },
  postal_huang: {
    voiceName: 'Puck',
    style: 'Super energetic, upbeat, hilarious cartoon courier dog speaking enthusiastically in Mandarin Chinese',
  },
  panic: {
    voiceName: 'Puck',
    style: 'Hilarious exaggerated cartoon panic and dramatic comedic yelp in Mandarin Chinese',
  },
  scream_normal: {
    voiceName: 'Puck',
    style: 'Dramatic, funny slapstick cartoon scream and exclamation in Mandarin Chinese',
  },
  scream_mega: {
    voiceName: 'Fenrir',
    style: 'Explosively loud, ultra-dramatic comedic action movie scream in Mandarin Chinese',
  },
  victory: {
    voiceName: 'Kore',
    style: 'Excited, triumphant, funny arcade host cheering enthusiastically in Mandarin Chinese',
  },
  achievement: {
    voiceName: 'Kore',
    style: 'Cheerful, witty, playful game announcer celebrating in Mandarin Chinese',
  },
  announcer: {
    voiceName: 'Zephyr',
    style: 'Lively, humorous, fast-talking Chinese comedy sports commentator',
  },
};

async function synthesizeFunnyVoiceWav(text: string, tone: string): Promise<Buffer> {
  if (!ttsAi) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  const profile = TTS_VOICE_PROFILES[tone] || TTS_VOICE_PROFILES.announcer;
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${profile.voiceName}|${tone}|${text}`)
    .digest('hex')
    .slice(0, 28);

  const cached = ttsMemoryCache.get(cacheKey);
  if (cached) return cached;

  const diskPath = path.join(TTS_CACHE_DIR, `${cacheKey}.wav`);
  try {
    const diskBuf = await fs.readFile(diskPath);
    if (diskBuf.length > 44) {
      ttsMemoryCache.set(cacheKey, diskBuf);
      return diskBuf;
    }
  } catch {
    // Cache miss on disk
  }

  const existingPromise = ttsInflight.get(cacheKey);
  if (existingPromise) return existingPromise;

  if (Date.now() < ttsQuotaExhaustedUntil) {
    throw new Error('TTS_QUOTA_EXHAUSTED');
  }

  const task = (async () => {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style: profile.style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: profile.voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS_EMPTY_AUDIO');
    }
    const wavBuffer = Buffer.from(base64Audio, 'base64');
    if (ttsMemoryCache.size > 120) {
      const firstKey = ttsMemoryCache.keys().next().value;
      if (firstKey) ttsMemoryCache.delete(firstKey);
    }
    ttsMemoryCache.set(cacheKey, wavBuffer);
    void fs
      .mkdir(TTS_CACHE_DIR, { recursive: true })
      .then(() => fs.writeFile(diskPath, wavBuffer))
      .catch(() => {});
    return wavBuffer;
  })();

  ttsInflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    ttsInflight.delete(cacheKey);
  }
}

interface PersistedBundle {
  save: Record<string, unknown>;
  settings: Record<string, unknown>;
  matchPrefs: Record<string, unknown>;
  updatedAt: number;
}

let persistedProfiles: Record<string, PersistedBundle> = {};
let saveLoadedFromDisk = false;
let diskWriteChain: Promise<void> = Promise.resolve();

function sanitizeProfileId(raw: unknown): string {
  const s = String(raw || '').trim();
  if (/^[a-zA-Z0-9_-]{1,64}$/.test(s)) return s;
  return 'default_player';
}

async function ensureProfilesLoaded(): Promise<void> {
  if (saveLoadedFromDisk) return;
  saveLoadedFromDisk = true;
  try {
    const raw = await fs.readFile(SAVE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, PersistedBundle>;
    if (parsed && typeof parsed === 'object') {
      persistedProfiles = parsed;
    }
  } catch {
    persistedProfiles = {};
  }
}

function scheduleDiskWrite(): Promise<void> {
  diskWriteChain = diskWriteChain
    .then(async () => {
      await fs.mkdir(SAVE_DIR, { recursive: true });
      const tmp = `${SAVE_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(persistedProfiles), 'utf8');
      await fs.rename(tmp, SAVE_FILE);
    })
    .catch(() => {
      // Ignore transient disk write errors
    });
  return diskWriteChain;
}

type ServerFeedbackCategory = 'bug' | 'suggestion' | 'dlc_wish' | 'balance' | 'praise';
type ServerFeedbackChannel = 'official_channel' | 'wechat' | 'qq' | 'custom_link';

interface ServerFeedbackDispatch {
  channel: ServerFeedbackChannel;
  label: string;
  mode: 'webhook_sent' | 'dev_inbox_captured' | 'ready_to_share' | 'webhook_error';
  detail: string;
}

interface ServerFeedbackRecord {
  id: string;
  createdAt: number;
  playerName: string;
  category: ServerFeedbackCategory;
  title: string;
  content: string;
  contact: string;
  channels: ServerFeedbackChannel[];
  customLink: string;
  gameContext: {
    mode: string;
    difficulty: string;
    weather: string;
    dogName: string;
    weaponName: string;
    militaryRank: string;
    dlcInstalledCount: number;
  };
  dispatches: ServerFeedbackDispatch[];
}

const VALID_FEEDBACK_CATEGORIES = new Set<ServerFeedbackCategory>([
  'bug',
  'suggestion',
  'dlc_wish',
  'balance',
  'praise',
]);
const VALID_FEEDBACK_CHANNELS = new Set<ServerFeedbackChannel>([
  'official_channel',
  'wechat',
  'qq',
  'custom_link',
]);

const FEEDBACK_CHANNEL_LABELS: Record<ServerFeedbackChannel, string> = {
  official_channel: '官方频道（开发同步收件箱）',
  wechat: '官方微信',
  qq: '官方 QQ 群/频道',
  custom_link: '其他外部链接',
};

let feedbackRecords: ServerFeedbackRecord[] = [];
let feedbackLoadedFromDisk = false;
let feedbackWriteChain: Promise<void> = Promise.resolve();

async function ensureFeedbackLoaded(): Promise<void> {
  if (feedbackLoadedFromDisk) return;
  feedbackLoadedFromDisk = true;
  try {
    const raw = await fs.readFile(FEEDBACK_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      feedbackRecords = parsed.slice(0, 500) as ServerFeedbackRecord[];
    }
  } catch {
    feedbackRecords = [];
  }
}

function scheduleFeedbackDiskWrite(): Promise<void> {
  feedbackWriteChain = feedbackWriteChain
    .then(async () => {
      await fs.mkdir(SAVE_DIR, { recursive: true });
      const tmp = `${FEEDBACK_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(feedbackRecords, null, 2), 'utf8');
      await fs.rename(tmp, FEEDBACK_FILE);
    })
    .catch(() => {
      // Ignore transient disk write errors
    });
  return feedbackWriteChain;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function sanitizePublicHttpUrl(raw: unknown, maxLen = 260): string {
  const s = String(raw || '').trim().slice(0, maxLen);
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (isPrivateOrLocalHostname(parsed.hostname)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function getConfiguredWebhookUrl(channel: ServerFeedbackChannel): string {
  const envMap: Record<ServerFeedbackChannel, string | undefined> = {
    official_channel: process.env.OFFICIAL_CHANNEL_WEBHOOK_URL,
    wechat: process.env.WECHAT_WEBHOOK_URL,
    qq: process.env.QQ_WEBHOOK_URL,
    custom_link: process.env.CUSTOM_FEEDBACK_WEBHOOK_URL,
  };
  const candidate = (envMap[channel] || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return '';
    if (isPrivateOrLocalHostname(parsed.hostname)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function buildFeedbackSummaryText(record: ServerFeedbackRecord): string {
  const catLabels: Record<ServerFeedbackCategory, string> = {
    bug: 'BUG 反馈',
    suggestion: '玩法建议',
    dlc_wish: 'DLC 皮肤/载具许愿',
    balance: '数值平衡',
    praise: '好评表扬',
  };
  const lines = [
    `【《大狗骑自行车6》玩家反馈 #${record.id}】`,
    `分类：${catLabels[record.category]}`,
    `玩家：${record.playerName}（${record.gameContext.militaryRank} · ${record.gameContext.dogName}）`,
    `对局环境：${record.gameContext.mode} / ${record.gameContext.difficulty} / ${record.gameContext.weather} / 武器:${record.gameContext.weaponName} / DLC:${record.gameContext.dlcInstalledCount}套`,
    record.title ? `标题：${record.title}` : '',
    `内容：${record.content}`,
    record.contact ? `联系方式：${record.contact}` : '',
    record.customLink ? `附带链接：${record.customLink}` : '',
    `时间：${new Date(record.createdAt).toLocaleString('zh-CN')}`,
  ].filter(Boolean);
  return lines.join('\n');
}

async function forwardFeedbackToWebhook(
  channel: ServerFeedbackChannel,
  webhookUrl: string,
  record: ServerFeedbackRecord,
  summaryText: string
): Promise<ServerFeedbackDispatch> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    // Format payload compatible with WeCom / Enterprise WeChat, Discord, Feishu, DingTalk, or generic JSON webhook
    const payload =
      channel === 'wechat'
        ? { msgtype: 'text', text: { content: summaryText } }
        : {
            content: summaryText,
            text: summaryText,
            game: '大狗骑自行车6',
            feedback: record,
          };
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (resp.ok) {
      return {
        channel,
        label: FEEDBACK_CHANNEL_LABELS[channel],
        mode: 'webhook_sent',
        detail: '已通过服务端通道实时推送送达！',
      };
    }
    return {
      channel,
      label: FEEDBACK_CHANNEL_LABELS[channel],
      mode: 'webhook_error',
      detail: `已保存在开发者收件箱（外部接口返回 HTTP ${resp.status}）`,
    };
  } catch {
    return {
      channel,
      label: FEEDBACK_CHANNEL_LABELS[channel],
      mode: 'webhook_error',
      detail: '已保存在开发者收件箱（外部推送超时，可一键复制转发）',
    };
  } finally {
    clearTimeout(timer);
  }
}

interface ServerPlayer {
  id: string;
  name: string;
  dogId: string;
  weaponId: string;
  faction: 'allied_defender' | 'axis_invader';
  ready: boolean;
  x: number;
  laneY: number;
  z: number;
  speed: number;
  hp: number;
  maxHp: number;
  score: number;
  bleeding: boolean;
  alive: boolean;
  downed?: boolean;
  dismounted?: boolean;
  revivingAlly?: boolean;
  reviveTool?: 'bandage' | 'medkit';
  lastUpdated: number;
}

interface ServerRoom {
  code: string;
  name: string;
  hostId: string;
  hostName: string;
  mode: 'singleplayer' | 'survival' | 'multiplayer' | 'coop' | 'axis_invasion';
  difficulty: string;
  weather: string;
  status: 'lobby' | 'playing';
  maxPlayers: number;
  players: Map<string, ServerPlayer>;
  sockets: Map<string, WebSocket>;
}

const rooms = new Map<string, ServerRoom>();
const lobbySockets = new Set<WebSocket>();
const socketMeta = new WeakMap<WebSocket, { clientId: string; roomCode: string | null }>();

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const ifaceList of Object.values(nets)) {
    if (!ifaceList) continue;
    for (const iface of ifaceList) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

function serializeRoom(room: ServerRoom) {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    hostName: room.hostName,
    mode: room.mode,
    difficulty: room.difficulty,
    weather: room.weather,
    status: room.status,
    playerCount: room.players.size,
    maxPlayers: room.maxPlayers,
    players: Array.from(room.players.values()),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: ServerRoom, payload: unknown, excludeClientId?: string): void {
  const data = JSON.stringify(payload);
  for (const [cid, sock] of room.sockets.entries()) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(data);
    }
  }
}

function broadcastRoomList(): void {
  const list = Array.from(rooms.values()).map(serializeRoom);
  const msg = JSON.stringify({ type: 'room_list', rooms: list });
  for (const sock of lobbySockets) {
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(msg);
    }
  }
}

function leaveCurrentRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  const leaving = room.players.get(meta.clientId);
  room.players.delete(meta.clientId);
  room.sockets.delete(meta.clientId);

  if (room.players.size === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === meta.clientId) {
      const nextHost = Array.from(room.players.values())[0];
      if (nextHost) {
        room.hostId = nextHost.id;
        room.hostName = nextHost.name;
      }
    }
    broadcastRoom(room, {
      type: 'room_updated',
      room: serializeRoom(room),
    });
    if (leaving) {
      broadcastRoom(room, {
        type: 'chat_message',
        message: {
          id: generateId('sys'),
          sender: '系统',
          text: `${leaving.name} 离开了房间`,
          timestamp: Date.now(),
          system: true,
        },
      });
    }
  }
  broadcastRoomList();
}

async function startServer() {
  await ensureProfilesLoaded();
  await ensureFeedbackLoaded();

  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use(express.text({ type: 'text/plain', limit: '256kb' }));

  app.get('/api/save', async (req, res) => {
    await ensureProfilesLoaded();
    const profileId = sanitizeProfileId(req.query.profileId);
    const bundle = persistedProfiles[profileId] || persistedProfiles['default_player'] || null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, profileId, bundle });
  });

  app.post('/api/save', async (req, res) => {
    await ensureProfilesLoaded();
    let body: Record<string, unknown> | null = null;
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        res.status(400).json({ ok: false, error: 'invalid_json' });
        return;
      }
    } else if (req.body && typeof req.body === 'object') {
      body = req.body as Record<string, unknown>;
    }

    if (!body || !body.save || typeof body.save !== 'object') {
      res.status(400).json({ ok: false, error: 'missing_save' });
      return;
    }

    const profileId = sanitizeProfileId(body.profileId);
    const forceReset = Boolean(body.reset);
    const incomingUpdatedAt = Number(body.updatedAt) || Date.now();
    const existing = persistedProfiles[profileId];

    // Prevent stale/fresh default boot state from clobbering newer saved progress
    if (!forceReset && existing && existing.updatedAt > incomingUpdatedAt) {
      res.json({ ok: true, ignoredStale: true, bundle: existing });
      return;
    }

    const nextBundle: PersistedBundle = {
      save: body.save as Record<string, unknown>,
      settings: (body.settings && typeof body.settings === 'object'
        ? body.settings
        : existing?.settings || {}) as Record<string, unknown>,
      matchPrefs: (body.matchPrefs && typeof body.matchPrefs === 'object'
        ? body.matchPrefs
        : existing?.matchPrefs || {}) as Record<string, unknown>,
      updatedAt: incomingUpdatedAt,
    };

    persistedProfiles[profileId] = nextBundle;
    if (profileId !== 'default_player') {
      // Mirror latest save under default_player fallback for iframe cookie-less reloads
      const existingDefault = persistedProfiles['default_player'];
      if (forceReset || !existingDefault || incomingUpdatedAt >= existingDefault.updatedAt) {
        persistedProfiles['default_player'] = nextBundle;
      }
    }

    await scheduleDiskWrite();
    res.json({ ok: true, updatedAt: incomingUpdatedAt });
  });

  app.post('/api/tts', async (req, res) => {
    const text = String(req.body?.text || '').trim().slice(0, 160);
    const tone = String(req.body?.tone || 'announcer').trim().slice(0, 32);
    if (!text) {
      res.status(400).json({ ok: false, error: 'missing_text' });
      return;
    }
    if (!ttsAi) {
      res.status(503).json({ ok: false, error: 'tts_unavailable' });
      return;
    }
    try {
      const wavBuffer = await synthesizeFunnyVoiceWav(text, tone);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuota =
        msg.includes('TTS_QUOTA_EXHAUSTED') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('"code":429') ||
        msg.includes('429');
      if (isQuota) {
        if (Date.now() >= ttsQuotaExhaustedUntil) {
          ttsQuotaExhaustedUntil = Date.now() + 30 * 60_000;
          console.warn('[TTS] Gemini free-tier daily quota reached; switching clients to local browser voice.');
        }
        res.status(429).json({
          ok: false,
          error: 'tts_quota_exceeded',
          fallback: 'browser_speech',
          retryAfterSec: Math.max(60, Math.ceil((ttsQuotaExhaustedUntil - Date.now()) / 1000)),
        });
        return;
      }
      console.warn('[TTS] Falling back to browser speech:', msg.slice(0, 180));
      res.status(502).json({ ok: false, error: 'tts_synthesis_failed', fallback: 'browser_speech' });
    }
  });

  app.get('/api/feedback', async (_req, res) => {
    await ensureFeedbackLoaded();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      records: feedbackRecords,
      total: feedbackRecords.length,
      webhooksConfigured: {
        official_channel: Boolean(getConfiguredWebhookUrl('official_channel')),
        wechat: Boolean(getConfiguredWebhookUrl('wechat')),
        qq: Boolean(getConfiguredWebhookUrl('qq')),
        custom_link: Boolean(getConfiguredWebhookUrl('custom_link')),
      },
      devCaptureActive: true,
    });
  });

  app.post('/api/feedback', async (req, res) => {
    await ensureFeedbackLoaded();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawCategory = String(body.category || 'suggestion').trim() as ServerFeedbackCategory;
    const category: ServerFeedbackCategory = VALID_FEEDBACK_CATEGORIES.has(rawCategory)
      ? rawCategory
      : 'suggestion';

    const title = String(body.title || '').trim().slice(0, 100);
    const content = String(body.content || '').trim().slice(0, 1200);
    const contact = String(body.contact || '').trim().slice(0, 80);
    const playerName = String(body.playerName || '邮递小黄006').trim().slice(0, 40) || '邮递小黄006';
    const customLink = sanitizePublicHttpUrl(body.customLink, 260);

    if (content.length < 2) {
      res.status(400).json({ ok: false, error: '反馈内容至少需要输入 2 个字。' });
      return;
    }

    const rawChannels = Array.isArray(body.channels) ? body.channels : ['official_channel'];
    const channels = Array.from(
      new Set(
        rawChannels
          .map((c) => String(c || '').trim() as ServerFeedbackChannel)
          .filter((c) => VALID_FEEDBACK_CHANNELS.has(c))
      )
    );
    if (!channels.includes('official_channel')) {
      channels.unshift('official_channel');
    }

    const ctxObj = (body.gameContext && typeof body.gameContext === 'object'
      ? body.gameContext
      : {}) as Record<string, unknown>;

    const record: ServerFeedbackRecord = {
      id: `FB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      createdAt: Date.now(),
      playerName,
      category,
      title: title || content.slice(0, 28),
      content,
      contact,
      channels,
      customLink,
      gameContext: {
        mode: String(ctxObj.mode || 'singleplayer').slice(0, 32),
        difficulty: String(ctxObj.difficulty || 'cyclist').slice(0, 32),
        weather: String(ctxObj.weather || 'sunny').slice(0, 32),
        dogName: String(ctxObj.dogName || '邮递小黄').slice(0, 40),
        weaponName: String(ctxObj.weaponName || '生锈邮差手枪').slice(0, 40),
        militaryRank: String(ctxObj.militaryRank || '列兵犬').slice(0, 32),
        dlcInstalledCount: Math.max(0, Math.min(20, Number(ctxObj.dlcInstalledCount) || 0)),
      },
      dispatches: [],
    };

    const summaryText = buildFeedbackSummaryText(record);

    // Dispatch to every selected channel (developer inbox always captures immediately, plus real server webhooks if configured!)
    const dispatches: ServerFeedbackDispatch[] = await Promise.all(
      channels.map(async (ch) => {
        const envWebhook = getConfiguredWebhookUrl(ch);
        if (envWebhook) {
          return forwardFeedbackToWebhook(ch, envWebhook, record, summaryText);
        }
        if (ch === 'official_channel') {
          return {
            channel: ch,
            label: FEEDBACK_CHANNEL_LABELS[ch],
            mode: 'dev_inbox_captured',
            detail: '已实时收录至官方频道与开发者本地收件箱（开发中也能立即查收！）',
          };
        }
        return {
          channel: ch,
          label: FEEDBACK_CHANNEL_LABELS[ch],
          mode: 'ready_to_share',
          detail:
            ch === 'wechat'
              ? '已同步至开发者收件箱，下方可一键复制发送至官方微信'
              : ch === 'qq'
              ? '已同步至开发者收件箱，下方可一键复制发送至官方 QQ'
              : customLink
              ? '已同步至开发者收件箱并附上安全外链，可直接打开转发'
              : '已同步至开发者收件箱，可一键复制发送至其他链接平台',
        };
      })
    );

    record.dispatches = dispatches;
    feedbackRecords.unshift(record);
    if (feedbackRecords.length > 500) {
      feedbackRecords = feedbackRecords.slice(0, 500);
    }
    await scheduleFeedbackDiskWrite();

    // Real-time dev console log so developers see player feedback immediately during development
    console.log(`\n[玩家反馈已收到] ${record.id} | ${record.playerName} | 通道: ${channels.join(', ')}\n${record.content}\n`);

    // Broadcast to connected WebSocket clients so Official Channel Live Inbox updates in real time!
    for (const sock of lobbySockets) {
      sendJson(sock, { type: 'feedback_received', record });
    }
    for (const room of rooms.values()) {
      broadcastRoom(room, { type: 'feedback_received', record });
    }

    res.status(201).json({
      ok: true,
      record,
      dispatches,
      formattedShareText: summaryText,
    });
  });

  app.get('/api/lan-info', (_req, res) => {
    res.json({
      lanAddresses: getLanIpv4Addresses(),
      port: Number(process.env.PORT || 3000),
      activeRooms: rooms.size,
      serverTime: Date.now(),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: Array.from(rooms.values()).map(serializeRoom),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/lan' });

  wss.on('connection', (ws) => {
    const clientId = generateId('dog');
    socketMeta.set(ws, { clientId, roomCode: null });
    lobbySockets.add(ws);

    sendJson(ws, {
      type: 'welcome',
      clientId,
      rooms: Array.from(rooms.values()).map(serializeRoom),
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      const meta = socketMeta.get(ws);
      if (!meta) return;

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (type === 'list_rooms') {
        sendJson(ws, {
          type: 'room_list',
          rooms: Array.from(rooms.values()).map(serializeRoom),
        });
        return;
      }

      if (type === 'create_room') {
        leaveCurrentRoom(ws);
        const code = generateRoomCode();
        const playerName = String(msg.playerName || '邮递小黄').slice(0, 24);
        const roomName = String(msg.roomName || `${playerName}的都市狂飙房`).slice(0, 36);
        const mode = (['multiplayer', 'coop', 'axis_invasion'].includes(String(msg.mode))
          ? String(msg.mode)
          : 'multiplayer') as ServerRoom['mode'];
        const difficulty = String(msg.difficulty || 'cyclist').slice(0, 24);
        const weather = String(msg.weather || 'sunny').slice(0, 24);
        const dogId = String(msg.dogId || 'postal_huang').slice(0, 32);
        const weaponId = String(msg.weaponId || 'rusty_postal_pistol').slice(0, 36);
        const faction = msg.faction === 'axis_invader' ? 'axis_invader' : 'allied_defender';

        const player: ServerPlayer = {
          id: meta.clientId,
          name: playerName,
          dogId,
          weaponId,
          faction,
          ready: true,
          x: 0,
          laneY: 1,
          z: 0,
          speed: 0,
          hp: 100,
          maxHp: 100,
          score: 0,
          bleeding: false,
          alive: true,
          lastUpdated: Date.now(),
        };

        const room: ServerRoom = {
          code,
          name: roomName,
          hostId: meta.clientId,
          hostName: playerName,
          mode,
          difficulty,
          weather,
          status: 'lobby',
          maxPlayers: mode === 'axis_invasion' ? 4 : 6,
          players: new Map([[meta.clientId, player]]),
          sockets: new Map([[meta.clientId, ws]]),
        };

        rooms.set(code, room);
        meta.roomCode = code;

        sendJson(ws, { type: 'room_joined', room: serializeRoom(room) });
        broadcastRoomList();
        return;
      }

      if (type === 'join_room') {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: `未找到房间码 ${code}` });
          return;
        }
        if (room.players.size >= room.maxPlayers && !room.players.has(meta.clientId)) {
          sendJson(ws, { type: 'error', message: '该房间人数已满' });
          return;
        }
        leaveCurrentRoom(ws);

        const playerName = String(msg.playerName || '都市大狗').slice(0, 24);
        const dogId = String(msg.dogId || 'postal_huang').slice(0, 32);
        const weaponId = String(msg.weaponId || 'rusty_postal_pistol').slice(0, 36);

        // In Axis Invasion, auto-assign opposite faction if possible for real hunter vs defender gameplay!
        const existingHost = room.players.get(room.hostId);
        let faction: 'allied_defender' | 'axis_invader' =
          msg.faction === 'axis_invader' ? 'axis_invader' : 'allied_defender';
        if (room.mode === 'axis_invasion' && existingHost && !msg.faction) {
          faction = existingHost.faction === 'allied_defender' ? 'axis_invader' : 'allied_defender';
        }

        const player: ServerPlayer = {
          id: meta.clientId,
          name: playerName,
          dogId,
          weaponId,
          faction,
          ready: false,
          x: 0,
          laneY: room.players.size % 4,
          z: 0,
          speed: 0,
          hp: 100,
          maxHp: 100,
          score: 0,
          bleeding: false,
          alive: true,
          lastUpdated: Date.now(),
        };

        room.players.set(meta.clientId, player);
        room.sockets.set(meta.clientId, ws);
        meta.roomCode = code;

        sendJson(ws, { type: 'room_joined', room: serializeRoom(room) });
        broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
        broadcastRoom(room, {
          type: 'chat_message',
          message: {
            id: generateId('sys'),
            sender: '系统',
            text: `${playerName} 加入了局域网房间`,
            timestamp: Date.now(),
            system: true,
          },
        });
        broadcastRoomList();
        return;
      }

      if (type === 'leave_room') {
        leaveCurrentRoom(ws);
        sendJson(ws, { type: 'room_left' });
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.clientId);
      if (!player) return;

      if (type === 'toggle_ready') {
        player.ready = !player.ready;
        if (typeof msg.dogId === 'string') player.dogId = msg.dogId.slice(0, 32);
        if (typeof msg.weaponId === 'string') player.weaponId = msg.weaponId.slice(0, 36);
        if (msg.faction === 'axis_invader' || msg.faction === 'allied_defender') {
          player.faction = msg.faction;
        }
        broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
        return;
      }

      if (type === 'start_match') {
        if (room.hostId !== meta.clientId) return;
        room.status = 'playing';
        for (const p of room.players.values()) {
          p.alive = true;
          p.hp = 100;
          p.score = 0;
          p.bleeding = false;
        }
        broadcastRoom(room, {
          type: 'match_started',
          room: serializeRoom(room),
          seed: Math.floor(Math.random() * 1_000_000),
        });
        broadcastRoomList();
        return;
      }

      if (type === 'player_state') {
        player.x = Number(msg.x) || 0;
        player.laneY = Number(msg.laneY) || 1;
        player.z = Number(msg.z) || 0;
        player.speed = Number(msg.speed) || 0;
        player.hp = Number(msg.hp) || 0;
        player.maxHp = Number(msg.maxHp) || 100;
        player.score = Number(msg.score) || 0;
        player.bleeding = Boolean(msg.bleeding);
        player.alive = Boolean(msg.alive);
        player.downed = Boolean(msg.downed);
        player.dismounted = Boolean(msg.dismounted);
        player.revivingAlly = Boolean(msg.revivingAlly);
        player.reviveTool = msg.reviveTool === 'medkit' ? 'medkit' : 'bandage';
        if (typeof msg.dogId === 'string') player.dogId = msg.dogId.slice(0, 32);
        if (typeof msg.weaponId === 'string') player.weaponId = msg.weaponId.slice(0, 36);
        player.lastUpdated = Date.now();

        broadcastRoom(
          room,
          {
            type: 'peer_state',
            player,
          },
          meta.clientId
        );
        return;
      }

      if (type === 'player_shoot') {
        broadcastRoom(
          room,
          {
            type: 'peer_shoot',
            playerId: meta.clientId,
            weaponId: String(msg.weaponId || player.weaponId),
            laneY: Number(msg.laneY) || player.laneY,
            x: Number(msg.x) || player.x,
          },
          meta.clientId
        );
        return;
      }

      if (type === 'invasion_phone') {
        broadcastRoom(room, {
          type: 'invasion_phone_ping',
          callerId: meta.clientId,
          callerName: player.name,
          callerLaneY: player.laneY,
          callerX: player.x,
        });
        return;
      }

      if (type === 'invasion_hit') {
        const targetId = String(msg.targetId || '');
        const dmg = Math.max(0, Math.min(200, Number(msg.damage) || 0));
        const friendlyFire = Boolean(msg.friendlyFire);
        const causeBleed = room.mode === 'axis_invasion' && Boolean(msg.bleed) && !friendlyFire;
        const targetSock = room.sockets.get(targetId);
        if (targetSock) {
          sendJson(targetSock, {
            type: 'incoming_hit',
            attackerId: meta.clientId,
            attackerName: player.name,
            damage: dmg,
            bleed: causeBleed,
            headshot: Boolean(msg.headshot),
            friendlyFire,
          });
        }
        return;
      }

      if (type === 'revive_ally') {
        const targetId = String(msg.targetId || '');
        const restoredHp = Math.max(10, Math.min(50, Number(msg.restoredHp) || 50));
        const tool = msg.tool === 'medkit' ? 'medkit' : 'bandage';
        const targetSock = room.sockets.get(targetId);
        if (targetSock) {
          sendJson(targetSock, {
            type: 'revive_ally',
            rescuerId: meta.clientId,
            rescuerName: player.name,
            targetId,
            restoredHp,
            tool,
          });
        }
        return;
      }

      if (type === 'chat') {
        const text = String(msg.text || '').trim().slice(0, 180);
        if (!text) return;
        broadcastRoom(room, {
          type: 'chat_message',
          message: {
            id: generateId('msg'),
            sender: player.name,
            text,
            timestamp: Date.now(),
          },
        });
      }
    });

    ws.on('close', () => {
      lobbySockets.delete(ws);
      leaveCurrentRoom(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Big Dog Cycling 6] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
