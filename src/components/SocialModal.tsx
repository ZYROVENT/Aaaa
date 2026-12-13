import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addFriend,
  ChatMessage,
  ClanCaptcha,
  ClanDetail,
  ClanMember,
  ClanSnapshot,
  createClan,
  disbandClan,
  fetchChat,
  fetchClanCaptcha,
  fetchClanSnapshot,
  fetchFriends,
  FriendEntry,
  kickClanMember,
  leaveClan,
  respondFriend,
  sendChat,
  setClanMemberRole,
  transferClanLeadership,
  updateClan,
} from '../game/social';
import {
  Users,
  MessageSquare,
  UserPlus,
  Crown,
  Check,
  X,
  Send,
  Loader2,
  RefreshCw,
  Settings2,
  Shield,
  Trash2,
  ArrowUpCircle,
  ArrowDownCircle,
  LogOut,
} from 'lucide-react';

interface SocialModalProps {
  token: string;
  clan: ClanDetail | null;
  onClose: () => void;
  onClanChanged: () => void;
}

type Tab = 'clan' | 'amigos' | 'global';

const ROLE_LABEL: Record<string, string> = {
  leader: 'Líder',
  officer: 'Oficial',
  member: 'Miembro',
};

export function SocialModal({ token, clan, onClose, onClanChanged }: SocialModalProps) {
  const [tab, setTab] = useState<Tab>('clan');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Clan
  const [snapshot, setSnapshot] = useState<ClanSnapshot | null>(null);
  const [clanLoading, setClanLoading] = useState(true);
  const [clanName, setClanName] = useState('');
  const [clanTag, setClanTag] = useState('');
  const [clanColor, setClanColor] = useState('#38BDF8');
  const [captcha, setCaptcha] = useState<ClanCaptcha | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editColor, setEditColor] = useState('#38BDF8');

  // Amigos
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incoming, setIncoming] = useState<FriendEntry[]>([]);
  const [outgoing, setOutgoing] = useState<FriendEntry[]>([]);
  const [friendName, setFriendName] = useState('');

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const activeClan = snapshot?.clan ?? clan ?? null;
  const myRole = snapshot?.me?.role ?? null;
  const isLeader = myRole === 'leader';
  const canKick = isLeader || myRole === 'officer';
  const chatScope: 'global' | 'clan' = tab === 'global' ? 'global' : 'clan';
  const chatVisible = tab === 'global' || (tab === 'clan' && Boolean(activeClan));

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      setCaptcha(await fetchClanCaptcha());
      setCaptchaAnswer('');
    } catch {
      setError('No se pudo cargar el captcha. Revisa tu conexión.');
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  const loadClan = useCallback(async () => {
    setClanLoading(true);
    try {
      const data = await fetchClanSnapshot(token);
      setSnapshot(data);
      if (data.clan) {
        setEditName(data.clan.name);
        setEditTag(data.clan.tag);
        setEditColor(data.clan.color);
      } else {
        void loadCaptcha();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu clan');
    } finally {
      setClanLoading(false);
    }
  }, [token, loadCaptcha]);

  const loadChat = useCallback(async () => {
    if (!chatVisible) return;
    try {
      setMessages(await fetchChat(token, chatScope));
    } catch {
      /* el chat se reintenta solo */
    }
  }, [token, chatScope, chatVisible]);

  const loadFriends = useCallback(async () => {
    try {
      const data = await fetchFriends(token);
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la lista de amigos');
    }
  }, [token]);

  useEffect(() => {
    if (tab === 'clan') void loadClan();
    if (tab === 'amigos') void loadFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  useEffect(() => {
    void loadChat();
    if (!chatVisible) return;
    const timer = window.setInterval(() => void loadChat(), 5000);
    return () => window.clearInterval(timer);
  }, [loadChat, chatVisible]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const handleCreateClan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !captcha) return;
    if (captchaAnswer.trim().length < 4) {
      setError('Escribe el código del captcha');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createClan(token, {
        name: clanName.trim(),
        tag: clanTag.trim().toUpperCase(),
        color: clanColor,
        faction: 'any',
        captchaId: captcha.id,
        captchaAnswer: captchaAnswer.trim().toUpperCase(),
      });
      setClanName('');
      setClanTag('');
      setNotice('Clan creado. Ya eres el líder.');
      onClanChanged();
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el clan');
      void loadCaptcha();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveClan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await updateClan(token, {
        name: editName.trim(),
        tag: editTag.trim().toUpperCase(),
        color: editColor,
      });
      setNotice('Clan actualizado');
      setEditing(false);
      onClanChanged();
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el clan');
    } finally {
      setBusy(false);
    }
  };

  const handleKick = async (member: ClanMember) => {
    if (!window.confirm(`¿Expulsar a ${member.name} del clan?`)) return;
    setBusy(true);
    try {
      await kickClanMember(token, member.userId);
      setNotice(`${member.name} fue expulsado`);
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo expulsar');
    } finally {
      setBusy(false);
    }
  };

  const handleRole = async (member: ClanMember) => {
    const next = member.role === 'officer' ? 'member' : 'officer';
    setBusy(true);
    try {
      await setClanMemberRole(token, member.userId, next);
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el rango');
    } finally {
      setBusy(false);
    }
  };

  const handleTransfer = async (member: ClanMember) => {
    if (!window.confirm(`¿Transferir el liderazgo a ${member.name}? Perderás el control del clan.`))
      return;
    setBusy(true);
    try {
      await transferClanLeadership(token, member.userId);
      setNotice(`${member.name} es ahora el líder`);
      onClanChanged();
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo transferir el clan');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!window.confirm('¿Salir del clan?')) return;
    setBusy(true);
    try {
      await leaveClan(token);
      setNotice('Has salido del clan');
      onClanChanged();
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo salir del clan');
    } finally {
      setBusy(false);
    }
  };

  const handleDisband = async () => {
    if (!window.confirm('¿Disolver el clan? Se borrarán sus miembros y su banco.')) return;
    setBusy(true);
    try {
      await disbandClan(token);
      setNotice('Clan disuelto');
      onClanChanged();
      await loadClan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo disolver el clan');
    } finally {
      setBusy(false);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await addFriend(token, friendName.trim());
      setFriendName('');
      setNotice('Solicitud enviada');
      await loadFriends();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (id: string, accept: boolean) => {
    setBusy(true);
    try {
      await respondFriend(token, id, accept);
      await loadFriends();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo responder');
    } finally {
      setBusy(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sendChat(token, chatScope, body);
      setDraft('');
      await loadChat();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el mensaje');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-0 sm:p-6">
      <div className="flex h-full sm:h-[82vh] w-full max-w-2xl flex-col overflow-hidden border border-white/15 bg-[#0b1018] sm:rounded-sm">
        <header className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="h-4 w-4 shrink-0 text-sky-400" />
            <h2 className="truncate text-sm font-bold text-white">
              Comunidad
              {activeClan && (
                <span className="text-slate-400">
                  {' '}
                  · [{activeClan.tag}] {activeClan.name}
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm border border-white/15 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:border-white/40 hover:text-white"
          >
            Cerrar
          </button>
        </header>

        <nav className="flex border-b border-white/10 text-xs font-bold">
          {(
            [
              ['clan', 'Mi clan'],
              ['amigos', 'Amigos'],
              ['global', 'Chat global'],
            ] as Array<[Tab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
                setError(null);
              }}
              className={`flex-1 px-3 py-2.5 transition-colors ${
                tab === id
                  ? 'bg-sky-500/15 text-sky-200 border-b-2 border-sky-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {(error || notice) && (
          <div
            className={`mx-3 mt-2 rounded-sm border px-3 py-1.5 text-[11px] ${
              error
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            {error || notice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-2.5">
          {tab === 'clan' && clanLoading && (
            <p className="py-6 text-center text-xs text-slate-500">Cargando clan…</p>
          )}

          {/* Crear clan */}
          {tab === 'clan' && !clanLoading && !activeClan && (
            <form onSubmit={handleCreateClan} className="mx-auto max-w-md space-y-2.5 py-2">
              <div>
                <h3 className="text-sm font-bold text-white">Crea tu clan</h3>
                <p className="text-[11px] text-slate-400">
                  Elige nombre, etiqueta y color. Empiezas con 5.000 de banco y eres el líder.
                </p>
              </div>
              <input
                value={clanName}
                onChange={(e) => setClanName(e.target.value)}
                placeholder="Nombre del clan (2-32)"
                maxLength={32}
                className="w-full rounded-sm border border-white/15 bg-[#070a10] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  value={clanTag}
                  onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                  placeholder="TAG"
                  maxLength={4}
                  className="w-24 rounded-sm border border-white/15 bg-[#070a10] px-3 py-2 text-sm font-bold tracking-widest text-white focus:border-sky-400 focus:outline-none"
                />
                <input
                  type="color"
                  value={clanColor}
                  onChange={(e) => setClanColor(e.target.value.toUpperCase())}
                  aria-label="Color del clan"
                  className="h-10 w-14 cursor-pointer rounded-sm border border-white/15 bg-transparent"
                />
                <div className="flex-1 rounded-sm border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-slate-400">
                  Vista previa:{' '}
                  <span
                    className="ml-1 rounded-xs px-1 py-0.5 font-mono-tabular text-[10px] font-extrabold text-slate-950"
                    style={{ backgroundColor: clanColor }}
                  >
                    [{(clanTag || 'TAG').slice(0, 4)}]
                  </span>
                </div>
              </div>

              <div className="rounded-sm border border-white/12 bg-[#070a10] p-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Verificación anti-bots
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadCaptcha()}
                    disabled={captchaLoading}
                    className="flex items-center gap-1 text-[10px] font-semibold text-sky-300 hover:text-sky-200 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${captchaLoading ? 'animate-spin' : ''}`} />
                    Otro código
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="shrink-0 overflow-hidden rounded-sm border border-white/15 bg-[#0b1018]"
                    aria-label="Código captcha"
                    // SVG generado por el servidor (solo texto y líneas)
                    dangerouslySetInnerHTML={{ __html: captcha?.svg ?? '' }}
                  />
                  <input
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO"
                    maxLength={5}
                    autoComplete="off"
                    className="w-full rounded-sm border border-white/15 bg-[#0b1018] px-3 py-2 text-sm font-bold tracking-[0.3em] text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  Escribe las 5 letras/números de la imagen (caduca en 5 minutos).
                </p>
              </div>

              <button
                type="submit"
                disabled={busy || !captcha}
                className="w-full rounded-sm bg-amber-500 px-3 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
              >
                {busy ? 'Creando clan…' : 'Crear clan'}
              </button>
            </form>
          )}

          {/* Clan existente */}
          {tab === 'clan' && activeClan && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-xs border border-white/40"
                    style={{ backgroundColor: activeClan.color }}
                  />
                  <span className="truncate text-xs font-bold text-white">
                    [{activeClan.tag}] {activeClan.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span>{activeClan.members_count ?? snapshot?.members.length ?? 0} miembros</span>
                  <span className="rounded-xs bg-sky-500/15 px-1.5 py-0.5 font-bold text-sky-200">
                    {ROLE_LABEL[myRole ?? 'member'] ?? 'Miembro'}
                  </span>
                </div>
              </div>

              {isLeader && (
                <div className="rounded-sm border border-white/10">
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] font-bold text-slate-200"
                  >
                    <span className="flex items-center gap-1.5">
                      <Settings2 className="h-3.5 w-3.5 text-sky-400" /> Administrar clan
                    </span>
                    <span className="text-slate-500">{editing ? '−' : '+'}</span>
                  </button>
                  {editing && (
                    <form onSubmit={handleSaveClan} className="space-y-2 border-t border-white/10 p-2.5">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={32}
                        placeholder="Nombre"
                        className="w-full rounded-sm border border-white/15 bg-[#070a10] px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <input
                          value={editTag}
                          onChange={(e) => setEditTag(e.target.value.toUpperCase())}
                          maxLength={4}
                          className="w-20 rounded-sm border border-white/15 bg-[#070a10] px-2.5 py-1.5 text-xs font-bold tracking-widest text-white focus:border-sky-400 focus:outline-none"
                        />
                        <input
                          type="color"
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value.toUpperCase())}
                          aria-label="Color del clan"
                          className="h-8 w-12 cursor-pointer rounded-sm border border-white/15 bg-transparent"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="flex-1 rounded-sm bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
                        >
                          Guardar cambios
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        La etiqueta debe ser única (2-4 letras o números).
                      </p>
                    </form>
                  )}
                </div>
              )}

              <div className="space-y-1">
                {(snapshot?.members ?? []).map((m) => (
                  <div
                    key={m.userId}
                    className="rounded-sm border border-white/10 bg-white/[0.02] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {m.role === 'leader' ? (
                          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        ) : m.role === 'officer' ? (
                          <Shield className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                        ) : (
                          <Users className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {m.name}
                          {m.isMe && <span className="ml-1 text-[10px] text-slate-500">(tú)</span>}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[10px] text-slate-400">
                        <span>Nv.{m.level}</span>
                        <span className="uppercase text-slate-500">{ROLE_LABEL[m.role] ?? m.role}</span>
                      </div>
                    </div>

                    {!m.isMe && m.role !== 'leader' && (isLeader || canKick) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {isLeader && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleRole(m)}
                              className="flex items-center gap-1 rounded-xs border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/20"
                            >
                              {m.role === 'officer' ? (
                                <>
                                  <ArrowDownCircle className="h-3 w-3" /> Degradar
                                </>
                              ) : (
                                <>
                                  <ArrowUpCircle className="h-3 w-3" /> Ascender
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleTransfer(m)}
                              className="flex items-center gap-1 rounded-xs border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
                            >
                              <Crown className="h-3 w-3" /> Transferir
                            </button>
                          </>
                        )}
                        {(isLeader || m.role === 'member') && (
                          <button
                            type="button"
                            onClick={() => void handleKick(m)}
                            className="flex items-center gap-1 rounded-xs border border-rose-400/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                          >
                            <X className="h-3 w-3" /> Expulsar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {snapshot && snapshot.members.length === 0 && (
                  <p className="py-2 text-center text-[11px] text-slate-500">Cargando miembros…</p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {!isLeader && (
                  <button
                    type="button"
                    onClick={() => void handleLeave()}
                    disabled={busy}
                    className="flex items-center gap-1 rounded-sm border border-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-rose-400/60 hover:text-rose-200 disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Salir del clan
                  </button>
                )}
                {isLeader && (
                  <button
                    type="button"
                    onClick={() => void handleDisband()}
                    disabled={busy}
                    className="flex items-center gap-1 rounded-sm border border-rose-400/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Disolver clan
                  </button>
                )}
              </div>

              <p className="pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Chat del clan
              </p>
            </div>
          )}

          {/* Amigos */}
          {tab === 'amigos' && (
            <div className="space-y-3">
              <form onSubmit={handleAddFriend} className="flex gap-2">
                <input
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="Usuario del jugador"
                  className="flex-1 rounded-sm border border-white/15 bg-[#070a10] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex items-center gap-1 rounded-sm bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-60"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Añadir
                </button>
              </form>

              {incoming.length > 0 && (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Solicitudes recibidas
                  </p>
                  {incoming.map((f) => (
                    <div
                      key={f.id}
                      className="mb-1 flex items-center justify-between rounded-sm border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-semibold text-white">{f.name}</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => void handleRespond(f.id, true)}
                          className="rounded-sm border border-emerald-400/50 bg-emerald-500/20 p-1 text-emerald-200"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespond(f.id, false)}
                          className="rounded-sm border border-rose-400/50 bg-rose-500/20 p-1 text-rose-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Amigos ({friends.length})
                </p>
                {friends.map((f) => (
                  <div
                    key={f.id}
                    className="mb-1 flex items-center justify-between rounded-sm border border-white/10 bg-white/[0.02] px-2.5 py-1.5"
                  >
                    <span className="text-xs font-semibold text-slate-100">{f.name}</span>
                    <span className="text-[10px] text-slate-500">Nv.{f.level}</span>
                  </div>
                ))}
                {friends.length === 0 && (
                  <p className="text-[11px] text-slate-500">Todavía no tienes amigos añadidos.</p>
                )}
              </div>

              {outgoing.length > 0 && (
                <p className="text-[11px] text-slate-500">
                  {outgoing.length} solicitud(es) enviada(s) esperando respuesta.
                </p>
              )}
            </div>
          )}

          {/* Chat */}
          {chatVisible && (
            <div ref={listRef} className="mt-2 h-[34vh] space-y-1 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div key={m.id} className="rounded-sm bg-white/[0.03] px-2.5 py-1.5">
                  <span className="mr-2 text-[11px] font-bold text-sky-300">{m.author_name}</span>
                  <span className="text-[11px] text-slate-200">{m.body}</span>
                </div>
              ))}
              {messages.length === 0 && (
                <p className="py-3 text-center text-[11px] text-slate-500">
                  Sin mensajes todavía. Escribe el primero.
                </p>
              )}
            </div>
          )}
        </div>

        {chatVisible && (
          <form
            onSubmit={handleSend}
            className="flex gap-2 border-t border-white/10 bg-black/20 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <MessageSquare className="mt-2 h-4 w-4 shrink-0 text-slate-500" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={200}
              placeholder={tab === 'global' ? 'Mensaje para todos…' : 'Mensaje para tu clan…'}
              className="flex-1 rounded-sm border border-white/15 bg-[#070a10] px-3 py-1.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              className="flex items-center gap-1 rounded-sm bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
