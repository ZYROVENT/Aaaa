import { CustomMapBlueprint } from './mapBlueprints';
import {
  ClanInfo,
  CosmeticLoadout,
  CriminalPhase,
  GameModeId,
  MapId,
  RoomCapacity,
  RoomSummary,
  TeamId,
  VehicleKind,
  WeaponId,
} from './types';

export const DEFAULT_RENDER_SERVER_URL = (
  import.meta.env.VITE_MULTIPLAYER_URL || 'https://arcade-z.onrender.com'
).replace(/\/+$/, '');

export interface ServerHealthInfo {
  ok: boolean;
  service: string;
  rooms: number;
  onlinePlayers: number;
  supabaseConnected: boolean;
  uptimeSec: number;
}

export interface RemotePlayerPayload {
  clientId: string;
  name: string;
  clanTag?: string | null;
  team: 'ct' | 't';
  criminalPhase?: CriminalPhase;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  anim: string;
  weapon: WeaponId;
  hp: number;
  maxHp?: number;
  armor?: number;
  alive: boolean;
  kills?: number;
  deaths?: number;
  headshots?: number;
  score?: number;
  vehicleId: number | null;
  seatIndex?: number;
  cosmetics?: CosmeticLoadout | null;
}

export interface RemoteVehiclePayload {
  id: number;
  kind: VehicleKind | string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  hp: number;
  maxHp: number;
  driverId: string | null;
  seats?: Array<string | null>;
  sirenActive: boolean;
}

export type ServerWsEvent =
  | {
      type: 'room_joined';
      clientId: string;
      room: RoomSummary;
      customBlueprint?: CustomMapBlueprint | null;
      self: RemotePlayerPayload;
      players: RemotePlayerPayload[];
      vehicles: RemoteVehiclePayload[];
    }
  | { type: 'player_joined'; player: RemotePlayerPayload }
  | { type: 'player_left'; clientId: string }
  | { type: 'player_respawned'; player: RemotePlayerPayload }
  | {
      type: 'world_tick';
      t: number;
      players: RemotePlayerPayload[];
      vehicles: RemoteVehiclePayload[];
    }
  | {
      type: 'remote_shot';
      clientId: string;
      weapon: WeaponId;
      origin?: [number, number, number];
      dir?: [number, number, number];
    }
  | {
      type: 'player_damaged';
      targetId: string;
      attackerId: string;
      hp: number;
      armor: number;
      isHeadshot: boolean;
    }
  | {
      type: 'player_killed';
      killerId: string;
      killerName: string;
      killerTeam: 'ct' | 't';
      killerClan?: string | null;
      victimId: string;
      victimName: string;
      victimTeam: 'ct' | 't';
      victimClan?: string | null;
      weapon: WeaponId | 'grenade' | 'c4';
      isHeadshot: boolean;
      ctScore: number;
      tScore: number;
    }
  | {
      type: 'vehicle_seat';
      vehicleId: number;
      driverId: string | null;
      seats?: Array<string | null>;
      seatIndex?: number;
      clientId?: string;
      vehicle?: RemoteVehiclePayload;
    }
  | { type: 'vehicle_denied'; vehicleId: number; reason: string }
  | {
      type: 'heist_completed';
      heistId: string;
      byId: string;
      byName: string;
      reward: number;
      cooldownSec: number;
      clanBankBalance?: number | null;
    }
  | { type: 'heist_rejected'; heistId: string; retryInSec: number }
  | {
      type: 'chat';
      clientId: string;
      name: string;
      team: 'ct' | 't';
      clanTag?: string | null;
      text: string;
    }
  | {
      type: 'player_cosmetics';
      clientId: string;
      cosmetics: CosmeticLoadout;
    }
  | {
      type: 'clan_invited';
      inviteId: string | null;
      clanId: string;
      clanTag: string | null;
      fromName: string;
    }
  | { type: 'clan_invite_sent'; toName: string }
  | { type: 'clan_invite_failed'; message: string }
  | { type: 'error'; code?: string; message: string };

async function fetchMpJson<T>(proxyPath: string, directPath: string, init?: RequestInit): Promise<T> {
  // Prefer same-origin Express proxy (/api/mp/*) so preview iframes never hit CORS errors;
  // fallback to direct Render URL if running purely static without server.ts.
  const candidates = [proxyPath, `${DEFAULT_RENDER_SERVER_URL}${directPath}`];
  let lastError: Error | null = null;
  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return (await res.json()) as T;
      } finally {
        window.clearTimeout(timer);
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError ?? new Error('Servidor no disponible');
}

export async function checkRenderHealth(): Promise<ServerHealthInfo> {
  return fetchMpJson<ServerHealthInfo>('/api/mp/health', '/health');
}

export async function fetchOnlineRooms(): Promise<RoomSummary[]> {
  const data = await fetchMpJson<{ rooms?: RoomSummary[] }>('/api/mp/rooms', '/api/rooms');
  return Array.isArray(data.rooms) ? data.rooms : [];
}

export async function createOnlineRoom(input: {
  name: string;
  mode: GameModeId;
  mapId: MapId;
  maxPlayers: RoomCapacity;
  customBlueprint?: CustomMapBlueprint | null;
}): Promise<RoomSummary> {
  const data = await fetchMpJson<{ room: RoomSummary }>('/api/mp/rooms', '/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return data.room;
}

export async function fetchOnlineClans(): Promise<{ clans: ClanInfo[]; source: string }> {
  const data = await fetchMpJson<{
    clans?: Array<{
      id: string;
      name: string;
      tag: string;
      color?: string;
      faction?: 'any' | 'ct' | 't';
      members_count?: number;
      bank_cash?: number;
      wins?: number;
      is_official?: boolean;
    }>;
    source?: string;
  }>('/api/mp/clans', '/api/clans');
  const mapped: ClanInfo[] = (data.clans || []).map((row) => ({
    id: row.id,
    name: row.name,
    tag: row.tag,
    color: row.color || '#38BDF8',
    faction: row.faction === 'ct' || row.faction === 't' ? row.faction : 'any',
    membersCount: Number(row.members_count) || 1,
    bankCash: Number(row.bank_cash) || 0,
    wins: Number(row.wins) || 0,
    isCustom: row.is_official === false,
  }));
  return { clans: mapped, source: data.source || 'supabase' };
}

export interface MultiplayerJoinConfig {
  roomId: string;
  name: string;
  team: TeamId;
  clanTag: string | null;
  weapon: WeaponId;
  cosmetics: CosmeticLoadout;
  accessToken?: string | null;
}

export class MultiplayerSession {
  private ws: WebSocket | null = null;
  private closedManually = false;
  public clientId: string | null = null;
  public connected = false;

  private listeners = new Set<(ev: ServerWsEvent) => void>();

  public subscribe(fn: (ev: ServerWsEvent) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(ev: ServerWsEvent): void {
    this.listeners.forEach((fn) => fn(ev));
  }

  public async connectAndJoin(
    join: MultiplayerJoinConfig,
    timeoutMs = 15_000
  ): Promise<Extract<ServerWsEvent, { type: 'room_joined' }>> {
    this.disconnect();
    this.closedManually = false;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const proxyWsUrl = `${proto}//${window.location.host}/mp-ws`;
    const directWsUrl = DEFAULT_RENDER_SERVER_URL.startsWith('https://')
      ? `wss://${DEFAULT_RENDER_SERVER_URL.slice('https://'.length)}/ws`
      : `ws://${DEFAULT_RENDER_SERVER_URL.slice('http://'.length)}/ws`;

    // En Vercel/hosting estático no existe proxy WebSocket (/mp-ws): conectar directo a Render
    const isStaticHost = window.location.hostname.endsWith('.vercel.app');
    if (isStaticHost) {
      return await this.tryConnectUrl(directWsUrl, join, timeoutMs);
    }

    try {
      return await this.tryConnectUrl(proxyWsUrl, join, timeoutMs);
    } catch {
      if (this.closedManually) throw new Error('Conexión cancelada');
      return await this.tryConnectUrl(directWsUrl, join, timeoutMs);
    }
  }

  private tryConnectUrl(
    wsUrl: string,
    join: MultiplayerJoinConfig,
    timeoutMs: number
  ): Promise<Extract<ServerWsEvent, { type: 'room_joined' }>> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(new Error('Tiempo de espera agotado conectando al servidor multijugador'));
        }
      }, timeoutMs);

      ws.onopen = () => {
        if (this.closedManually) {
          ws.close();
          return;
        }
        this.connected = true;
        ws.send(
          JSON.stringify({
            type: 'join_room',
            roomId: join.roomId,
            name: join.name,
            team: join.team === 't' ? 't' : 'ct',
            clanTag: join.clanTag,
            weapon: join.weapon,
            cosmetics: join.cosmetics,
            accessToken: join.accessToken ?? undefined,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: ServerWsEvent;
        try {
          msg = JSON.parse(String(event.data)) as ServerWsEvent;
        } catch {
          return;
        }
        if (msg.type === 'room_joined') {
          this.clientId = msg.clientId;
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            resolve(msg);
          }
        } else if (msg.type === 'error' && !settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error(msg.message || 'No se pudo entrar a la sala'));
        }
        this.emit(msg);
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error('No se pudo conectar por WebSocket al servidor'));
        }
      };

      ws.onclose = () => {
        this.connected = false;
        window.clearTimeout(timer);
        if (!settled && !this.closedManually) {
          settled = true;
          reject(new Error('Conexión cerrada antes de entrar a la sala'));
        }
      };
    });
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public disconnect(): void {
    this.closedManually = true;
    this.connected = false;
    this.clientId = null;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
