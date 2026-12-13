import { CosmeticLoadout } from './types';
import { DEFAULT_RENDER_SERVER_URL } from './multiplayerClient';

export interface PlayerProfile {
  id: string;
  username: string | null;
  display_name: string;
  level: number;
  cash: number;
  xp: number;
  kills: number;
  deaths: number;
  wins: number;
  is_admin: boolean;
  cosmetics:
    | Partial<CosmeticLoadout>
    | { ct?: Partial<CosmeticLoadout>; t?: Partial<CosmeticLoadout> }
    | null;
  loadout: { primary?: string; secondary?: string; melee?: string } | null;
  owned_weapons?: string[] | null;
  active_clan_id: string | null;
  clan_role: string | null;
  clan?: { id: string; name: string; tag: string; color?: string; faction?: string } | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  profile: PlayerProfile;
  isAdmin: boolean;
}

export interface ClanInvite {
  id: string;
  clan_id: string;
  status: string;
  created_at: string;
  clan: { id: string; name: string; tag: string; color?: string; faction?: string } | null;
}

const SESSION_KEY = 'kestrel_session_v1';

// Respaldo en memoria: si el navegador bloquea el almacenamiento (iframes,
// modo privado, politicas de terceros) la sesion sigue viva en la pestana.
let memorySession: AuthSession | null = null;

function readStore(kind: 'local' | 'session'): string | null {
  try {
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    return store ? store.getItem(SESSION_KEY) : null;
  } catch {
    return null;
  }
}

function writeStore(kind: 'local' | 'session', value: string | null): void {
  try {
    const store = kind === 'local' ? window.localStorage : window.sessionStorage;
    if (!store) return;
    if (value === null) store.removeItem(SESSION_KEY);
    else store.setItem(SESSION_KEY, value);
  } catch {
    // almacenamiento no disponible: queda el respaldo en memoria
  }
}

function parseSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.profile) return null;
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      profile: parsed.profile as PlayerProfile,
      isAdmin: Boolean(parsed.isAdmin),
    };
  } catch {
    return null;
  }
}

export function loadSession(): AuthSession | null {
  const stored = parseSession(readStore('local')) ?? parseSession(readStore('session'));
  if (stored) {
    memorySession = stored;
    return stored;
  }
  return memorySession;
}

export function saveSession(session: AuthSession | null): void {
  memorySession = session;
  const value = session ? JSON.stringify(session) : null;
  writeStore('local', value);
  writeStore('session', value);
}

/** Token de refresco guardado (se conserva al revalidar el perfil) */
export function getStoredRefreshToken(): string | undefined {
  return loadSession()?.refreshToken;
}

function bearerOf(init?: RequestInit): string | null {
  const headers = init?.headers as Record<string, string> | undefined;
  const value = headers?.Authorization;
  return typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : null;
}

function withToken(init: RequestInit | undefined, token: string): RequestInit {
  const headers: Record<string, string> = {
    ...((init?.headers as Record<string, string>) ?? {}),
    Authorization: `Bearer ${token}`,
  };
  return { ...(init ?? {}), headers };
}

function tokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1];
    if (!payload) return false;
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' && json.exp * 1000 < Date.now() + 30_000;
  } catch {
    return false;
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = loadSession()?.refreshToken;
  if (!refreshToken) return null;
  const urls = ['/api/mp/auth/refresh', `${DEFAULT_RENDER_SERVER_URL}/api/auth/refresh`];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        accessToken?: string;
        refreshToken?: string;
        profile?: PlayerProfile;
        isAdmin?: boolean;
      };
      if (!data?.accessToken || !data.profile) continue;
      saveSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        profile: data.profile,
        isAdmin: Boolean(data.isAdmin),
      });
      return data.accessToken;
    } catch {
      // prueba la siguiente URL
    }
  }
  return null;
}

export async function callApi<T>(
  proxyPath: string,
  directPath: string,
  init?: RequestInit
): Promise<T> {
  const candidates = [proxyPath, `${DEFAULT_RENDER_SERVER_URL}${directPath}`];
  let lastError: Error | null = null;
  let requestInit = init;
  let refreshed = false;

  // Si el token ya vencio, se renueva antes de gastar la peticion
  const currentToken = bearerOf(requestInit);
  if (currentToken && tokenExpired(currentToken)) {
    const fresh = await tryRefreshToken();
    if (fresh) {
      requestInit = withToken(requestInit, fresh);
      refreshed = true;
    }
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    for (const url of candidates) {
      try {
        const res = await fetch(url, requestInit);
        const text = await res.text();
        let data: unknown = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!res.ok) {
          // Token rechazado: se intenta renovar una sola vez
          if (res.status === 401 && !refreshed) {
            const fresh = await tryRefreshToken();
            if (fresh) {
              refreshed = true;
              requestInit = withToken(requestInit, fresh);
              break;
            }
          }
          let message = `HTTP ${res.status}`;
          if (data && typeof data === 'object' && 'error' in data) {
            const raw = (data as { error: unknown }).error;
            if (raw) message = String(raw);
          }
          throw new Error(message);
        }
        return data as T;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  throw lastError ?? new Error('Servidor no disponible');
}

function jsonInit(method: string, body: unknown, token?: string): RequestInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { method, headers, body: JSON.stringify(body) };
}

export async function login(email: string, password: string): Promise<AuthSession> {
  const data = await callApi<AuthSession>('/api/mp/auth/login', '/api/auth/login', {
    ...jsonInit('POST', { email, password }),
  });
  saveSession(data);
  return data;
}

export async function register(
  email: string,
  password: string,
  displayName: string
): Promise<AuthSession> {
  const data = await callApi<AuthSession>('/api/mp/auth/register', '/api/auth/register', {
    ...jsonInit('POST', { email, password, displayName }),
  });
  saveSession(data);
  return data;
}

export async function refreshProfile(token: string): Promise<AuthSession> {
  const data = await callApi<{ profile: PlayerProfile; isAdmin: boolean }>(
    '/api/mp/me',
    '/api/me',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const session: AuthSession = {
    accessToken: loadSession()?.accessToken ?? token,
    refreshToken: getStoredRefreshToken(),
    profile: data.profile,
    isAdmin: Boolean(data.isAdmin ?? data.profile?.is_admin),
  };
  saveSession(session);
  return session;
}

export async function saveProfile(
  token: string,
  patch: {
    displayName?: string;
    cosmetics?: CosmeticLoadout | Record<string, unknown>;
    loadout?: Record<string, string>;
  }
): Promise<AuthSession> {
  const data = await callApi<{ profile: PlayerProfile; isAdmin: boolean }>(
    '/api/mp/profile',
    '/api/profile',
    jsonInit('PATCH', patch, token)
  );
  const session: AuthSession = {
    accessToken: loadSession()?.accessToken ?? token,
    refreshToken: getStoredRefreshToken(),
    profile: data.profile,
    isAdmin: Boolean(data.isAdmin ?? data.profile?.is_admin),
  };
  saveSession(session);
  return session;
}

export async function fetchClanInvites(token: string): Promise<ClanInvite[]> {
  const data = await callApi<{ invites?: ClanInvite[] }>(
    '/api/mp/clans/invites',
    '/api/clans/invites',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return Array.isArray(data.invites) ? data.invites : [];
}

export async function acceptClanInvite(token: string, inviteId: string): Promise<AuthSession> {
  const data = await callApi<{ profile: PlayerProfile; isAdmin: boolean }>(
    '/api/mp/clans/invites/accept',
    '/api/clans/invites/accept',
    jsonInit('POST', { inviteId }, token)
  );
  const session: AuthSession = {
    accessToken: loadSession()?.accessToken ?? token,
    refreshToken: getStoredRefreshToken(),
    profile: data.profile,
    isAdmin: Boolean(data.isAdmin ?? data.profile?.is_admin),
  };
  saveSession(session);
  return session;
}

export async function declineClanInvite(token: string, inviteId: string): Promise<void> {
  await callApi<unknown>(
    '/api/mp/clans/invites/decline',
    '/api/clans/invites/decline',
    jsonInit('POST', { inviteId }, token)
  );
}
