import type {
  DevicePlatform,
  LanClientMessage,
  LanPlayerLoadout,
  LanRoomSummary,
  LanServerMessage,
  LanVec3,
} from './lanProtocol';
import type { WeaponId } from './types';

export interface LanInfoResponse {
  port: number;
  ips: string[];
}

export interface LanClientCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onRoomsList?: (rooms: LanRoomSummary[]) => void;
  onRoomCreated?: (code: string) => void;
  onMatchStart?: (msg: Extract<LanServerMessage, { type: 'match_start' }>) => void;
  onOpponentState?: (msg: Extract<LanServerMessage, { type: 'opponent_state' }>) => void;
  onOpponentLoadout?: (msg: Extract<LanServerMessage, { type: 'opponent_loadout' }>) => void;
  onRemoteShot?: (msg: Extract<LanServerMessage, { type: 'remote_shot' }>) => void;
  onDamageApplied?: (msg: Extract<LanServerMessage, { type: 'damage_applied' }>) => void;
  onRoundOver?: (msg: Extract<LanServerMessage, { type: 'round_over' }>) => void;
  onRoundStart?: (msg: Extract<LanServerMessage, { type: 'round_start' }>) => void;
  onMatchOver?: (msg: Extract<LanServerMessage, { type: 'match_over' }>) => void;
  onOpponentLeft?: (reason: 'disconnected' | 'left') => void;
  onError?: (message: string) => void;
  onPing?: (pingMs: number) => void;
}

export class LanMultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: LanClientCallbacks = {};
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private connected = false;
  private disposed = false;

  public setCallbacks(next: LanClientCallbacks): void {
    this.callbacks = next;
  }

  public isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  public connect(): void {
    if (this.disposed) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/lan`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.callbacks.onConnectionChange?.(true);
      this.send({ type: 'list_rooms' });
      this.send({ type: 'ping', t: Date.now() });
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.isConnected()) {
          this.send({ type: 'ping', t: Date.now() });
        }
      }, 2500);
    };

    ws.onmessage = (ev) => {
      let msg: LanServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as LanServerMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'pong':
          this.callbacks.onPing?.(Math.max(1, Date.now() - msg.t));
          break;
        case 'rooms_list':
          this.callbacks.onRoomsList?.(msg.rooms);
          break;
        case 'room_created':
          this.callbacks.onRoomCreated?.(msg.code);
          break;
        case 'match_start':
          this.callbacks.onMatchStart?.(msg);
          break;
        case 'opponent_state':
          this.callbacks.onOpponentState?.(msg);
          break;
        case 'opponent_loadout':
          this.callbacks.onOpponentLoadout?.(msg);
          break;
        case 'remote_shot':
          this.callbacks.onRemoteShot?.(msg);
          break;
        case 'damage_applied':
          this.callbacks.onDamageApplied?.(msg);
          break;
        case 'round_over':
          this.callbacks.onRoundOver?.(msg);
          break;
        case 'round_start':
          this.callbacks.onRoundStart?.(msg);
          break;
        case 'match_over':
          this.callbacks.onMatchOver?.(msg);
          break;
        case 'opponent_left':
          this.callbacks.onOpponentLeft?.(msg.reason);
          break;
        case 'error':
          this.callbacks.onError?.(msg.message);
          break;
      }
    };

    ws.onclose = () => {
      this.connected = false;
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.ws === ws) {
        this.ws = null;
      }
      this.callbacks.onConnectionChange?.(false);
    };

    ws.onerror = () => {
      this.callbacks.onError?.('Не удалось подключиться к LAN-серверу / Connection failed');
    };
  }

  private send(msg: LanClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public requestRooms(): void {
    this.connect();
    this.send({ type: 'list_rooms' });
  }

  public createRoom(
    callsign: string,
    platform: DevicePlatform,
    loadout: LanPlayerLoadout,
  ): void {
    this.connect();
    const trySend = () => {
      if (this.isConnected()) {
        this.send({ type: 'create_room', callsign, platform, loadout });
      } else {
        setTimeout(() => {
          if (this.isConnected()) {
            this.send({ type: 'create_room', callsign, platform, loadout });
          }
        }, 120);
      }
    };
    trySend();
  }

  public joinRoom(
    code: string,
    callsign: string,
    platform: DevicePlatform,
    loadout: LanPlayerLoadout,
  ): void {
    this.connect();
    const trySend = () => {
      if (this.isConnected()) {
        this.send({ type: 'join_room', code, callsign, platform, loadout });
      } else {
        setTimeout(() => {
          if (this.isConnected()) {
            this.send({ type: 'join_room', code, callsign, platform, loadout });
          }
        }, 120);
      }
    };
    trySend();
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public sendState(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    weapon: WeaponId,
    firing: boolean,
  ): void {
    this.send({ type: 'state', x, y, z, yaw, pitch, weapon, firing });
  }

  public sendLoadout(loadout: LanPlayerLoadout): void {
    this.send({ type: 'loadout', loadout });
  }

  public sendShoot(
    weapon: WeaponId,
    origin: LanVec3,
    endPoint: LanVec3,
    hit: boolean,
    headshot: boolean,
  ): void {
    this.send({ type: 'shoot', weapon, origin, endPoint, hit, headshot });
  }

  public sendMelee(
    heavy: boolean,
    origin: LanVec3,
    endPoint: LanVec3,
    hit: boolean,
    headshot: boolean,
  ): void {
    this.send({ type: 'melee', heavy, origin, endPoint, hit, headshot });
  }

  public async fetchLanInfo(): Promise<LanInfoResponse> {
    try {
      const res = await fetch('/api/lan-info');
      if (!res.ok) return { port: 3000, ips: [] };
      return (await res.json()) as LanInfoResponse;
    } catch {
      return { port: 3000, ips: [] };
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.leaveRoom();
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
