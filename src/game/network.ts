import type {
  AxisFaction,
  DifficultyId,
  GameMode,
  LanChatMessage,
  LanPlayerState,
  LanRoomSummary,
  WeatherId,
} from './types';

export interface LanInfoResponse {
  lanAddresses: string[];
  port: number;
  activeRooms: number;
  serverTime: number;
}

export interface LanEventHandlers {
  onStatusChange?: (connected: boolean, clientId: string | null) => void;
  onPingUpdate?: (pingMs: number) => void;
  onRoomList?: (rooms: LanRoomSummary[]) => void;
  onRoomUpdate?: (room: LanRoomSummary | null) => void;
  onMatchStarted?: (room: LanRoomSummary, seed: number) => void;
  onPeerState?: (peer: LanPlayerState) => void;
  onPeerShoot?: (payload: { playerId: string; weaponId: string; laneY: number; x: number }) => void;
  onInvasionPing?: (payload: { callerId: string; callerName: string; callerLaneY: number; callerX: number }) => void;
  onIncomingHit?: (payload: { attackerId: string; attackerName: string; damage: number; bleed: boolean; headshot: boolean; friendlyFire?: boolean }) => void;
  onReviveAlly?: (payload: { rescuerId: string; rescuerName: string; targetId: string; restoredHp: number; tool: 'bandage' | 'medkit' }) => void;
  onChat?: (msg: LanChatMessage) => void;
  onError?: (err: string) => void;
}

class LanNetworkClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private handlers = new Set<LanEventHandlers>();
  public clientId: string | null = null;
  public connected = false;
  public currentRoom: LanRoomSummary | null = null;
  public rooms: LanRoomSummary[] = [];
  public pingMs = 0;

  public subscribe(h: LanEventHandlers): () => void {
    this.handlers.add(h);
    return () => {
      this.handlers.delete(h);
    };
  }

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/lan`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.emit((h) => h.onStatusChange?.(true, this.clientId));
        this.startPingLoop();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          this.handleMessage(msg);
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.stopPingLoop();
        this.emit((h) => h.onStatusChange?.(false, this.clientId));
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // Handled by onclose
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 2500);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', ts: performance.now() });
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private emit(fn: (h: LanEventHandlers) => void): void {
    for (const h of this.handlers) {
      fn(h);
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    if (type === 'welcome') {
      this.clientId = String(msg.clientId || '');
      this.rooms = (msg.rooms as LanRoomSummary[]) || [];
      this.emit((h) => {
        h.onStatusChange?.(true, this.clientId);
        h.onRoomList?.(this.rooms);
      });
    } else if (type === 'pong') {
      const sent = Number(msg.ts || 0);
      if (sent > 0) {
        this.pingMs = Math.max(1, Math.round(performance.now() - sent));
        this.emit((h) => h.onPingUpdate?.(this.pingMs));
      }
    } else if (type === 'room_list') {
      this.rooms = (msg.rooms as LanRoomSummary[]) || [];
      this.emit((h) => h.onRoomList?.(this.rooms));
    } else if (type === 'room_joined' || type === 'room_updated') {
      this.currentRoom = (msg.room as LanRoomSummary) || null;
      this.emit((h) => h.onRoomUpdate?.(this.currentRoom));
    } else if (type === 'room_left') {
      this.currentRoom = null;
      this.emit((h) => h.onRoomUpdate?.(null));
    } else if (type === 'match_started') {
      this.currentRoom = (msg.room as LanRoomSummary) || this.currentRoom;
      const seed = Number(msg.seed || 42);
      if (this.currentRoom) {
        const room = this.currentRoom;
        this.emit((h) => h.onMatchStarted?.(room, seed));
      }
    } else if (type === 'peer_state') {
      const peer = msg.player as LanPlayerState;
      if (peer) this.emit((h) => h.onPeerState?.(peer));
    } else if (type === 'peer_shoot') {
      this.emit((h) =>
        h.onPeerShoot?.({
          playerId: String(msg.playerId || ''),
          weaponId: String(msg.weaponId || ''),
          laneY: Number(msg.laneY || 1),
          x: Number(msg.x || 0),
        })
      );
    } else if (type === 'invasion_phone_ping') {
      this.emit((h) =>
        h.onInvasionPing?.({
          callerId: String(msg.callerId || ''),
          callerName: String(msg.callerName || ''),
          callerLaneY: Number(msg.callerLaneY || 1),
          callerX: Number(msg.callerX || 0),
        })
      );
    } else if (type === 'incoming_hit') {
      this.emit((h) =>
        h.onIncomingHit?.({
          attackerId: String(msg.attackerId || ''),
          attackerName: String(msg.attackerName || ''),
          damage: Number(msg.damage || 15),
          bleed: Boolean(msg.bleed),
          headshot: Boolean(msg.headshot),
          friendlyFire: Boolean(msg.friendlyFire),
        })
      );
    } else if (type === 'revive_ally') {
      this.emit((h) =>
        h.onReviveAlly?.({
          rescuerId: String(msg.rescuerId || ''),
          rescuerName: String(msg.rescuerName || ''),
          targetId: String(msg.targetId || ''),
          restoredHp: Number(msg.restoredHp || 50),
          tool: msg.tool === 'medkit' ? 'medkit' : 'bandage',
        })
      );
    } else if (type === 'chat_message') {
      const chat = msg.message as LanChatMessage;
      if (chat) this.emit((h) => h.onChat?.(chat));
    } else if (type === 'error') {
      this.emit((h) => h.onError?.(String(msg.message || '网络错误')));
    }
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public requestRoomList(): void {
    this.send({ type: 'list_rooms' });
  }

  public createRoom(params: {
    roomName: string;
    playerName: string;
    mode: GameMode;
    difficulty: DifficultyId;
    weather: WeatherId;
    dogId: string;
    weaponId: string;
    faction: AxisFaction;
  }): void {
    this.send({ type: 'create_room', ...params });
  }

  public joinRoom(params: {
    code: string;
    playerName: string;
    dogId: string;
    weaponId: string;
    faction?: AxisFaction;
  }): void {
    this.send({ type: 'join_room', ...params });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.currentRoom = null;
  }

  public toggleReady(dogId: string, weaponId: string, faction: AxisFaction): void {
    this.send({ type: 'toggle_ready', dogId, weaponId, faction });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public sendPlayerState(state: {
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
    dogId: string;
    weaponId: string;
  }): void {
    this.send({ type: 'player_state', ...state });
  }

  public sendShoot(weaponId: string, laneY: number, x: number): void {
    this.send({ type: 'player_shoot', weaponId, laneY, x });
  }

  public sendInvasionPhone(): void {
    this.send({ type: 'invasion_phone' });
  }

  public sendInvasionHit(
    targetId: string,
    damage: number,
    bleed: boolean,
    headshot: boolean,
    friendlyFire = false
  ): void {
    this.send({ type: 'invasion_hit', targetId, damage, bleed, headshot, friendlyFire });
  }

  public sendReviveAlly(targetId: string, restoredHp: number, tool: 'bandage' | 'medkit'): void {
    this.send({ type: 'revive_ally', targetId, restoredHp, tool });
  }

  public sendChat(text: string): void {
    this.send({ type: 'chat', text });
  }

  public async fetchLanInfo(): Promise<LanInfoResponse | null> {
    try {
      const res = await fetch('/api/lan-info');
      if (!res.ok) return null;
      return (await res.json()) as LanInfoResponse;
    } catch {
      return null;
    }
  }
}

export const lanClient = new LanNetworkClient();
