import { callApi } from './auth';

export interface ChatMessage {
  id: number;
  scope: 'global' | 'clan';
  author_name: string;
  body: string;
  created_at: string;
}

export interface ClanMember {
  userId: string;
  name: string;
  role: 'leader' | 'officer' | 'member' | string;
  level: number;
  wins: number;
  joinedAt: string;
  contributed: number;
  isMe?: boolean;
}

export interface ClanDetail {
  id: string;
  name: string;
  tag: string;
  color: string;
  faction?: string;
  members_count?: number;
  bank_cash?: number;
}

export interface ClanSnapshot {
  clan: ClanDetail | null;
  me: { userId?: string; role: 'leader' | 'officer' | 'member' | null };
  members: ClanMember[];
}

export interface ClanCaptcha {
  id: string;
  svg: string;
  expiresIn: number;
}

export interface FriendEntry {
  id: string;
  status: 'pending' | 'accepted' | 'declined' | string;
  direction: 'in' | 'out';
  name: string;
  level: number;
}

const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

export async function fetchClanCaptcha(): Promise<ClanCaptcha> {
  return callApi<ClanCaptcha>('/api/mp/clans/captcha', '/api/clans/captcha');
}

export async function createClan(
  token: string,
  payload: {
    name: string;
    tag: string;
    color: string;
    faction: 'any' | 'ct' | 't';
    captchaId: string;
    captchaAnswer: string;
  }
) {
  return callApi<{ clan: { id: string; name: string; tag: string; color: string } }>(
    '/api/mp/clans',
    '/api/clans',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchClanSnapshot(token: string): Promise<ClanSnapshot> {
  const data = await callApi<Partial<ClanSnapshot>>(
    '/api/mp/clans/members',
    '/api/clans/members',
    auth(token)
  );
  return {
    clan: data.clan ?? null,
    me: data.me ?? { role: null },
    members: Array.isArray(data.members) ? data.members : [],
  };
}

export async function fetchClanMembers(token: string): Promise<ClanMember[]> {
  return (await fetchClanSnapshot(token)).members;
}

export async function updateClan(
  token: string,
  payload: { name?: string; tag?: string; color?: string }
) {
  return callApi<{ clan: ClanDetail }>('/api/mp/clans', '/api/clans', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export async function kickClanMember(token: string, userId: string) {
  return callApi<{ ok: boolean }>('/api/mp/clans/kick', '/api/clans/kick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  });
}

export async function setClanMemberRole(token: string, userId: string, role: 'officer' | 'member') {
  return callApi<{ ok: boolean }>('/api/mp/clans/role', '/api/clans/role', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId, role }),
  });
}

export async function transferClanLeadership(token: string, userId: string) {
  return callApi<{ ok: boolean }>('/api/mp/clans/transfer', '/api/clans/transfer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  });
}

export async function leaveClan(token: string) {
  return callApi<{ ok: boolean }>('/api/mp/clans/leave', '/api/clans/leave', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function disbandClan(token: string) {
  return callApi<{ ok: boolean }>('/api/mp/clans', '/api/clans', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchFriends(
  token: string
): Promise<{ friends: FriendEntry[]; incoming: FriendEntry[]; outgoing: FriendEntry[] }> {
  const data = await callApi<{
    friends?: FriendEntry[];
    incoming?: FriendEntry[];
    outgoing?: FriendEntry[];
  }>('/api/mp/friends', '/api/friends', auth(token));
  return {
    friends: data.friends ?? [],
    incoming: data.incoming ?? [],
    outgoing: data.outgoing ?? [],
  };
}

export async function addFriend(token: string, username: string) {
  return callApi<{ id: string; name: string }>('/api/mp/friends', '/api/friends', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ username }),
  });
}

export async function respondFriend(token: string, id: string, accept: boolean) {
  return callApi<{ ok: boolean }>('/api/mp/friends/respond', '/api/friends/respond', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ id, accept }),
  });
}

export async function removeFriend(token: string, id: string) {
  return callApi<{ ok: boolean }>(`/api/mp/friends/${id}`, `/api/friends/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchChat(token: string, scope: 'global' | 'clan'): Promise<ChatMessage[]> {
  const data = await callApi<{ messages?: ChatMessage[] }>(
    `/api/mp/chat?scope=${scope}`,
    `/api/chat?scope=${scope}`,
    auth(token)
  );
  return Array.isArray(data.messages) ? data.messages : [];
}

export async function sendChat(token: string, scope: 'global' | 'clan', body: string) {
  return callApi<{ message: ChatMessage }>('/api/mp/chat', '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ scope, body }),
  });
}
