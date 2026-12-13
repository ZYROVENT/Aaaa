import React from 'react';
import { Check, Clock, LogIn, Shield, Users, X } from 'lucide-react';
import { ClanInfo } from '../game/types';
import { ClanInvite } from '../game/auth';

interface ClanModalProps {
  clans: ClanInfo[];
  activeClanId: string | null;
  isLoggedIn: boolean;
  invites: ClanInvite[];
  onAcceptInvite: (inviteId: string) => void;
  onDeclineInvite: (inviteId: string) => void;
  onOpenLogin: () => void;
  onLeaveClan: () => void;
  onClose: () => void;
}

/**
 * Clanes: ya no hay lista pública. Un miembro del clan te invita dentro de una
 * partida y aquí aceptas o rechazas. Sin invitación aceptada no entras.
 */
export const ClanModal: React.FC<ClanModalProps> = ({
  clans,
  activeClanId,
  isLoggedIn,
  invites,
  onAcceptInvite,
  onDeclineInvite,
  onOpenLogin,
  onLeaveClan,
  onClose,
}) => {
  const activeClan = clans.find((c) => c.id === activeClanId) ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05080e]/88">
      <div className="w-full max-w-lg bg-[#0b111a] border border-white/12 rounded-md shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-300" />
            <h2 className="font-display text-sm font-bold text-white">Clanes</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-sm cursor-pointer"
            aria-label="Cerrar clanes"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {!isLoggedIn && (
            <div className="flex items-start gap-2 px-3 py-2.5 text-xs text-amber-100 bg-amber-500/12 border border-amber-400/35 rounded-sm">
              <LogIn className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Necesitas una cuenta para recibir invitaciones.</p>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="underline underline-offset-2 hover:text-white cursor-pointer"
                >
                  Iniciar sesión
                </button>
              </div>
            </div>
          )}

          {/* Tu clan */}
          <section>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Tu clan
            </h3>
            {activeClan ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white/[0.04] border border-white/12 rounded-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 rounded-xs shrink-0"
                    style={{ backgroundColor: activeClan.color }}
                  >
                    {activeClan.tag}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{activeClan.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {activeClan.membersCount} miembros · ${activeClan.bankCash.toLocaleString('es-ES')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLeaveClan}
                  className="px-2 py-1 text-[10px] font-bold text-rose-200 bg-rose-500/15 border border-rose-400/40 rounded-sm hover:bg-rose-500/25 cursor-pointer shrink-0"
                >
                  Salir
                </button>
              </div>
            ) : (
              <div className="px-3 py-2.5 text-[11px] text-slate-400 bg-white/[0.03] border border-white/10 rounded-sm">
                Sin clan. Un miembro tiene que invitarte <strong className="text-slate-200">dentro de una partida</strong>;
                cuando aceptes, aparecerás aquí.
              </div>
            )}
          </section>

          {/* Invitaciones */}
          <section>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Invitaciones pendientes
            </h3>
            {invites.length === 0 ? (
              <div className="flex items-center gap-2 px-3 py-2.5 text-[11px] text-slate-500 bg-white/[0.03] border border-white/10 rounded-sm">
                <Clock className="w-3.5 h-3.5" />
                No tienes invitaciones ahora mismo.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {invites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-sky-500/10 border border-sky-400/35 rounded-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 rounded-xs shrink-0"
                        style={{ backgroundColor: invite.clan?.color || '#38BDF8' }}
                      >
                        {invite.clan?.tag ?? 'CLAN'}
                      </span>
                      <span className="text-xs text-white truncate">
                        {invite.clan?.name ?? 'Clan'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAcceptInvite(invite.id)}
                        className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-emerald-100 bg-emerald-500/25 border border-emerald-400/50 rounded-sm hover:bg-emerald-500/35 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Aceptar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeclineInvite(invite.id)}
                        className="px-2 py-1 text-[10px] font-bold text-slate-300 bg-white/5 border border-white/15 rounded-sm hover:bg-white/10 cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="flex items-start gap-1.5 text-[10px] text-slate-500">
            <Shield className="w-3 h-3 mt-0.5 shrink-0" />
            Solo los miembros pueden invitar, y solo a jugadores que estén en la misma partida.
          </p>
        </div>
      </div>
    </div>
  );
};
