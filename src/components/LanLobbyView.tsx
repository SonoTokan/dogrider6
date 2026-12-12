import { useEffect, useState } from 'react';
import { Copy, Play, Plus, RefreshCw, Send, Users, Wifi, WifiOff, LogOut } from 'lucide-react';
import { DIFFICULTIES, getDifficultyById, getDogById, getWeatherById, WEATHERS } from '../game/data';
import type { UiStrings } from '../game/languages';
import { lanClient, type LanInfoResponse } from '../game/network';
import type {
  AxisFaction,
  DifficultyId,
  GameMode,
  LanChatMessage,
  LanRoomSummary,
  SaveData,
  WeatherId,
} from '../game/types';

interface LanLobbyViewProps {
  save: SaveData;
  strings: UiStrings;
  selectedDifficulty: DifficultyId;
  selectedWeather: WeatherId;
  axisFaction: AxisFaction;
  onUpdatePlayerName: (name: string) => void;
  onLaunchLanMatch: (room: LanRoomSummary) => void;
  onLanJoinedAchievement: () => void;
}

export function LanLobbyView({
  save,
  strings,
  selectedDifficulty,
  selectedWeather,
  axisFaction,
  onUpdatePlayerName,
  onLaunchLanMatch,
  onLanJoinedAchievement,
}: LanLobbyViewProps) {
  const [connected, setConnected] = useState(lanClient.connected);
  const [clientId, setClientId] = useState<string | null>(lanClient.clientId);
  const [pingMs, setPingMs] = useState(lanClient.pingMs);
  const [rooms, setRooms] = useState<LanRoomSummary[]>(lanClient.rooms);
  const [currentRoom, setCurrentRoom] = useState<LanRoomSummary | null>(lanClient.currentRoom);
  const [lanInfo, setLanInfo] = useState<LanInfoResponse | null>(null);
  const [chatList, setChatList] = useState<LanChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Create room form
  const [roomName, setRoomName] = useState(`${save.playerName}的局域网车队`);
  const [roomMode, setRoomMode] = useState<GameMode>('axis_invasion');
  const [roomDiff, setRoomDiff] = useState<DifficultyId>(selectedDifficulty);
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    lanClient.connect();
    void lanClient.fetchLanInfo().then((info) => {
      if (info) setLanInfo(info);
    });

    const unsub = lanClient.subscribe({
      onStatusChange: (isConn, cid) => {
        setConnected(isConn);
        setClientId(cid);
      },
      onPingUpdate: (ms) => setPingMs(ms),
      onRoomList: (list) => setRooms(list),
      onRoomUpdate: (room) => {
        setCurrentRoom(room);
        if (room) {
          setErrorText(null);
          onLanJoinedAchievement();
        }
      },
      onMatchStarted: (room) => {
        onLaunchLanMatch(room);
      },
      onChat: (msg) => {
        setChatList((prev) => [...prev.slice(-40), msg]);
      },
      onError: (err) => setErrorText(err),
    });

    lanClient.requestRoomList();
    return unsub;
  }, [onLanJoinedAchievement, onLaunchLanMatch]);

  const handleCopy = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedMsg('已复制到剪贴板');
    setTimeout(() => setCopiedMsg(null), 1800);
  };

  const handleCreateRoom = () => {
    lanClient.createRoom({
      roomName: roomName.trim() || `${save.playerName}的房间`,
      playerName: save.playerName.trim() || '邮递小黄',
      mode: roomMode,
      difficulty: roomDiff,
      weather: selectedWeather,
      dogId: save.selectedDogId,
      weaponId: save.equippedWeaponId,
      faction: axisFaction,
    });
  };

  const handleJoinByCode = (codeToJoin: string) => {
    const clean = codeToJoin.trim().toUpperCase();
    if (!clean) return;
    lanClient.joinRoom({
      code: clean,
      playerName: save.playerName.trim() || '都市大狗',
      dogId: save.selectedDogId,
      weaponId: save.equippedWeaponId,
    });
  };

  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    lanClient.sendChat(chatInput.trim());
    setChatInput('');
  };

  const primaryLanUrl =
    lanInfo && lanInfo.lanAddresses.length > 0
      ? `http://${lanInfo.lanAddresses[0]}:${lanInfo.port}`
      : typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3000';

  const isHost = Boolean(currentRoom && clientId && currentRoom.hostId === clientId);
  const myPlayer = currentRoom?.players.find((p) => p.id === clientId);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-6">
      {/* Header & Real WebSocket Connection Status */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-slate-50">{strings.lanTitle}</h2>
          <p className="text-sm text-slate-400 mt-1">
            真实 WebSocket 局域网联机服务器！同一局域网 Wi-Fi 或同一链接下的好友可输入房间码或直接点击房间列表加入多人竞速、合作护航或轴心国入侵！
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-num">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
              connected
                ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-300'
                : 'bg-red-950/60 border-red-700/70 text-red-300'
            }`}
          >
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connected ? `局域网已连接 · ${pingMs || 1} ms` : '正在重连服务器...'}
          </span>
        </div>
      </div>

      {/* LAN IP & Player Name Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-400">本机局域网联机地址（发给同 Wi-Fi 好友用浏览器打开）</div>
            <div className="font-mono-num text-sm font-semibold text-amber-300 mt-0.5 break-all">
              {primaryLanUrl}
            </div>
            {lanInfo && lanInfo.lanAddresses.length > 1 && (
              <div className="text-[11px] text-slate-500 mt-0.5 font-mono-num">
                备用网卡 IP: {lanInfo.lanAddresses.slice(1).join(', ')}
              </div>
            )}
          </div>
          <button
            onClick={() => handleCopy(primaryLanUrl)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedMsg || '复制联机地址'}
          </button>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3">
          <div className="flex-1">
            <label htmlFor="lan-player-name" className="text-xs text-slate-400 block">
              我的联机昵称
            </label>
            <input
              id="lan-player-name"
              type="text"
              value={save.playerName}
              maxLength={20}
              onChange={(e) => onUpdatePlayerName(e.target.value)}
              className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="text-right text-xs text-slate-400 shrink-0">
            <div>当前出战大狗</div>
            <div className="font-semibold text-amber-300 mt-1">{getDogById(save.selectedDogId).name}</div>
          </div>
        </div>
      </div>

      {errorText && (
        <div className="rounded-lg bg-red-950/80 border border-red-700 px-4 py-2.5 text-xs text-red-200">
          {errorText}
        </div>
      )}

      {/* ACTIVE ROOM LOBBY vs ROOM BROWSER */}
      {currentRoom ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold">
                  房间码：{currentRoom.code} · {getDifficultyById(currentRoom.difficulty).name} ·{' '}
                  {getWeatherById(currentRoom.weather).name}
                </div>
                <h3 className="text-2xl font-bold text-white mt-0.5">{currentRoom.name}</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCopy(currentRoom.code)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制房间码
                </button>
                <button
                  onClick={() => lanClient.leaveRoom()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-red-950/70 text-red-300 border border-red-800 hover:bg-red-900/70 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  退出房间
                </button>
              </div>
            </div>

            {/* Players in Room */}
            <div className="space-y-2.5">
              <div className="text-xs text-slate-400">
                房间成员 ({currentRoom.players.length}/{currentRoom.maxPlayers})
              </div>
              {currentRoom.players.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-slate-950 border border-slate-800 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {p.name}
                      {p.id === currentRoom.hostId && (
                        <span className="ml-2 text-xs text-amber-400">房主</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {getDogById(p.dogId).name}
                      {currentRoom.mode === 'axis_invasion' && (
                        <>
                          {' '}
                          ·{' '}
                          <span className={p.faction === 'axis_invader' ? 'text-red-400' : 'text-sky-400'}>
                            {p.faction === 'axis_invader' ? '轴心国入侵猎犬' : '盟军防卫骑手'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className={`text-xs font-semibold ${p.ready ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {p.ready ? '已就绪' : '准备中'}
                  </div>
                </div>
              ))}
            </div>

            {/* Ready / Faction Switch / Start Match */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {currentRoom.mode === 'axis_invasion' && myPlayer && (
                <button
                  onClick={() =>
                    lanClient.toggleReady(
                      save.selectedDogId,
                      save.equippedWeaponId,
                      myPlayer.faction === 'allied_defender' ? 'axis_invader' : 'allied_defender'
                    )
                  }
                  className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700"
                >
                  切换阵营（当前：{myPlayer.faction === 'axis_invader' ? '轴心国入侵者' : '盟军骑手'}）
                </button>
              )}

              {!isHost && (
                <button
                  onClick={() =>
                    lanClient.toggleReady(
                      save.selectedDogId,
                      save.equippedWeaponId,
                      myPlayer?.faction || axisFaction
                    )
                  }
                  className="px-4 py-2.5 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:bg-sky-500"
                >
                  {myPlayer?.ready ? '取消准备' : '准备出战'}
                </button>
              )}

              {isHost && (
                <button
                  onClick={() => lanClient.startMatch()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  房主立即发车（支持单人先开房等好友加入）
                </button>
              )}
            </div>
          </div>

          {/* Room Live Chat */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col h-[420px]">
            <div className="text-sm font-semibold text-slate-200 border-b border-slate-800 pb-3">
              局域网房间实时聊天
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs">
              {chatList.length === 0 ? (
                <div className="text-slate-500 text-center py-8">
                  暂无聊天记录，发送消息与局域网队友沟通战术吧！
                </div>
              ) : (
                chatList.map((m) => (
                  <div key={m.id} className={m.system ? 'text-amber-400/90' : 'text-slate-200'}>
                    <span className="font-semibold text-slate-400">{m.sender}: </span>
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <div className="pt-2 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                placeholder="输入战术消息..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
              <button
                onClick={handleSendChat}
                className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-6">
          {/* Create Room Panel */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">创建局域网联机房间</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">房间名称</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">联机模式</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['multiplayer', '多人竞速'],
                      ['coop', '合作护航'],
                      ['axis_invasion', '轴心国入侵'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      onClick={() => setRoomMode(m)}
                      className={`py-2 px-2 rounded-lg font-semibold border transition-colors ${
                        roomMode === m
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">房间难度</label>
                <select
                  value={roomDiff}
                  onChange={(e) => setRoomDiff(e.target.value as DifficultyId)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.enName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-slate-400">
                当前采用主页面已选天气：
                <span className="text-amber-300 font-semibold ml-1">
                  {WEATHERS.find((w) => w.id === selectedWeather)?.name}
                </span>
              </div>
            </div>

            <button
              onClick={handleCreateRoom}
              disabled={!connected}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors"
            >
              <Plus className="w-4 h-4" />
              创建局域网房间
            </button>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <label className="text-xs text-slate-400 block">通过 6 位房间码直接加入</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="例如: A7K9P2"
                  maxLength={6}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono-num uppercase text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={() => handleJoinByCode(joinCode)}
                  disabled={!connected || !joinCode.trim()}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-950 font-semibold text-xs hover:bg-white disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap"
                >
                  加入房间
                </button>
              </div>
            </div>
          </div>

          {/* Active LAN Room Browser */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                在线局域网房间列表 ({rooms.length})
              </h3>
              <button
                onClick={() => lanClient.requestRoomList()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                刷新
              </button>
            </div>

            {rooms.length === 0 ? (
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 py-14 px-6 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-300">当前局域网暂无等待中的房间</div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  在左侧创建一个新房间，并将上方的局域网地址或 6 位房间码发给同局域网好友（或在另一浏览器标签页打开）即可实时联机！
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {rooms.map((r) => (
                  <div
                    key={r.code}
                    className="rounded-xl bg-slate-950 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {r.name}{' '}
                        <span className="font-mono-num text-xs text-amber-400 ml-1">[{r.code}]</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        房主 {r.hostName} · {r.mode === 'axis_invasion' ? '轴心国入侵' : r.mode === 'coop' ? '合作护航' : '多人竞速'} ·{' '}
                        {getDifficultyById(r.difficulty).name} · {getWeatherById(r.weather).name}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-xs text-slate-300">
                        {r.playerCount}/{r.maxPlayers} 人
                      </span>
                      <button
                        onClick={() => handleJoinByCode(r.code)}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                      >
                        加入
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
