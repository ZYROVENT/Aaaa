import { ClanInfo, RoomSummary } from './types';

const CLANS_STORAGE_KEY = 'justice_rivals_clans_state_v1';

export const PRESET_CLANS: ClanInfo[] = [
  {
    id: 'clan_swat',
    name: 'Fuerza SWAT Alfa',
    tag: 'SWAT',
    color: '#38BDF8',
    faction: 'ct',
    membersCount: 14,
    bankCash: 185000,
    wins: 42,
  },
  {
    id: 'clan_sind',
    name: 'Sindicato Dorado',
    tag: 'SIND',
    color: '#F43F5E',
    faction: 't',
    membersCount: 16,
    bankCash: 240000,
    wins: 49,
  },
  {
    id: 'clan_apex',
    name: 'Lobos de Ciudad',
    tag: 'APEX',
    color: '#F59E0B',
    faction: 'any',
    membersCount: 11,
    bankCash: 132000,
    wins: 31,
  },
  {
    id: 'clan_vortex',
    name: 'Escuadrón Aéreo',
    tag: 'AERO',
    color: '#22D3EE',
    faction: 'ct',
    membersCount: 9,
    bankCash: 98000,
    wins: 24,
  },
];

export const DEFAULT_LOCAL_ROOMS: RoomSummary[] = [
  {
    id: 'sala_central_16',
    name: 'Sala #01 · Ciudad Central (16J)',
    mode: 'ciudad',
    mapId: 'justice_city',
    maxPlayers: 16,
    activePlayers: 16,
    hostType: 'singleplayer_bots',
  },
  {
    id: 'sala_atraco_16',
    name: 'Sala #02 · Gran Atraco Banco',
    mode: 'atraco',
    mapId: 'justice_city',
    maxPlayers: 16,
    activePlayers: 16,
    hostType: 'singleplayer_bots',
  },
  {
    id: 'sala_botin_12',
    name: 'Sala #03 · Distrito Botín',
    mode: 'botin',
    mapId: 'justice_city',
    maxPlayers: 12,
    activePlayers: 12,
    hostType: 'singleplayer_bots',
  },
  {
    id: 'sala_ciudadela_8',
    name: 'Sala #04 · Ciudadela 4v4',
    mode: 'atraco',
    mapId: 'dust_citadel',
    maxPlayers: 8,
    activePlayers: 8,
    hostType: 'singleplayer_bots',
  },
];

export interface StoredClansState {
  activeClanId: string | null;
  clans: ClanInfo[];
}

export function loadClansState(): StoredClansState {
  try {
    const raw = window.localStorage.getItem(CLANS_STORAGE_KEY);
    if (!raw) {
      return {
        activeClanId: PRESET_CLANS[0].id,
        clans: [...PRESET_CLANS],
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredClansState>;
    const savedClans = Array.isArray(parsed.clans) && parsed.clans.length > 0
      ? parsed.clans
      : [...PRESET_CLANS];
    return {
      activeClanId: typeof parsed.activeClanId === 'string' ? parsed.activeClanId : null,
      clans: savedClans,
    };
  } catch {
    return {
      activeClanId: PRESET_CLANS[0].id,
      clans: [...PRESET_CLANS],
    };
  }
}

export function saveClansState(state: StoredClansState): void {
  try {
    window.localStorage.setItem(CLANS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getActiveClan(state: StoredClansState): ClanInfo | null {
  if (!state.activeClanId) return null;
  return state.clans.find((c) => c.id === state.activeClanId) ?? null;
}

export function createClanInState(
  state: StoredClansState,
  input: { name: string; tag: string; color: string; faction: 'any' | 'ct' | 't' }
): StoredClansState {
  const cleanTag = input.tag
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'CLAN';
  const cleanName = input.name.trim().slice(0, 26) || `Clan ${cleanTag}`;
  const newClan: ClanInfo = {
    id: `clan_custom_${Date.now()}`,
    name: cleanName,
    tag: cleanTag,
    color: input.color,
    faction: input.faction,
    membersCount: 1,
    bankCash: 5000,
    wins: 0,
    isCustom: true,
  };
  const next: StoredClansState = {
    activeClanId: newClan.id,
    clans: [newClan, ...state.clans],
  };
  saveClansState(next);
  return next;
}

export const BOT_CT_CLAN_TAGS = ['SWAT', 'AERO', 'PD99', 'POL'];
export const BOT_T_CLAN_TAGS = ['SIND', 'APEX', 'ROJO', 'CART'];
