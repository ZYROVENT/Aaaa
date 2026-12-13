import React from 'react';
import { Lock, LogOut, Shield, Swords, Users } from 'lucide-react';
import { GAME_MODE_CONFIG, HudSnapshot, MAP_CONFIG } from '../game/types';

interface TeamSelectModalProps {
  hud: HudSnapshot;
  isJoiningTeam: boolean;
  onSelectTeam: (team: 'ct' | 't') => void;
  onReturnTitle: () => void;
}

export const TeamSelectModal: React.FC<TeamSelectModalProps> = ({
  hud,
  isJoiningTeam,
  onSelectTeam,
  onReturnTitle,
}) => {
  const ctMembers = hud.scoreboard.filter((e) => e.team === 'ct');
  const tMembers = hud.scoreboard.filter((e) => e.team === 't');
  const maxPerTeam = Math.max(1, Math.ceil(hud.maxPlayers / 2));

  const ctLocked =
    ctMembers.length >= maxPerTeam || ctMembers.length - tMembers.length >= 1;
  const tLocked =
    tMembers.length >= maxPerTeam || tMembers.length - ctMembers.length >= 1;

  const ctLockReason =
    ctMembers.length >= maxPerTeam
      ? 'Bando lleno'
      : 'Demasiados en Policía';
  const tLockReason =
    tMembers.length >= maxPerTeam
      ? 'Bando lleno'
      : 'Demasiados en Ladrón';

  const mapMeta = MAP_CONFIG[hud.mapId];
  const modeMeta = GAME_MODE_CONFIG[hud.mode];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#05080f]/86">
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col bg-[#0c121d] border border-white/15 rounded-sm shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-3 border-b border-white/10 bg-[#090e17] shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Elige tu Bando
            </div>
            <h2 className="font-display text-base sm:text-xl font-bold text-white truncate leading-tight">
              {hud.roomName}
            </h2>
            <p className="text-[10px] sm:text-xs text-slate-400 truncate">
              {mapMeta.name} · {modeMeta.label}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-white/[0.05] border border-white/10 rounded-xs text-[10px] sm:text-xs font-mono-tabular text-slate-200">
              <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400" />
              <span>
                {ctMembers.length + tMembers.length}/{hud.maxPlayers}
              </span>
            </span>
            <button
              type="button"
              onClick={onReturnTitle}
              disabled={isJoiningTeam}
              className="px-2.5 py-1.5 min-h-[34px] text-[11px] sm:text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/12 rounded-sm flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Two Faction Columns (Side-by-side on landscape phones >= 520px and desktop) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2 sm:p-4 grid grid-cols-1 min-[520px]:grid-cols-2 gap-2 sm:gap-3.5">
          {/* POLICÍA COLUMN */}
          <div
            className={`flex flex-col bg-[#0e1828] border rounded-sm overflow-hidden ${
              ctLocked ? 'border-white/10 opacity-85' : 'border-sky-400/45'
            }`}
          >
            <div className="px-3 py-2 sm:px-4 sm:py-3 bg-sky-500/12 border-b border-sky-400/20 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-sm bg-sky-500/20 border border-sky-400/40 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-sky-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-lg font-bold text-sky-200 leading-tight truncate">
                    POLICÍA
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-sky-300/80 truncate">
                    Patrulla y detén los robos
                  </p>
                </div>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <div className="text-sm sm:text-lg font-extrabold text-white leading-none">
                  {ctMembers.length}/{maxPerTeam}
                </div>
                <div className="text-[9px] sm:text-[10px] text-slate-400">en bando</div>
              </div>
            </div>

            {/* Roster List */}
            <div className="flex-1 min-h-[60px] max-h-[120px] min-[520px]:max-h-[150px] md:min-h-[140px] md:max-h-[250px] overflow-y-auto p-2 sm:p-3 space-y-1">
              {ctMembers.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[11px] sm:text-xs text-slate-500 py-3 sm:py-6 text-center">
                  Sin policías todavía — sé el primero
                </div>
              ) : (
                ctMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 sm:px-2.5 sm:py-1.5 bg-white/[0.03] border border-white/5 rounded-xs text-[11px] sm:text-xs font-mono-tabular"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-sky-400 shrink-0" />
                      {m.clanTag && (
                        <span className="text-[9px] sm:text-[10px] font-bold text-sky-300 shrink-0">
                          [{m.clanTag}]
                        </span>
                      )}
                      <span className="text-slate-100 font-semibold truncate">{m.name}</span>
                    </div>
                    <span className="text-[10px] sm:text-[11px] text-slate-400 shrink-0">{m.kills} K</span>
                  </div>
                ))
              )}
            </div>

            {/* Join Police Button */}
            <div className="p-2 sm:p-3 border-t border-white/10 bg-[#0a111d] shrink-0">
              <button
                type="button"
                disabled={ctLocked || isJoiningTeam}
                onClick={() => onSelectTeam('ct')}
                className={`w-full min-h-[40px] py-2 sm:py-2.5 px-3 text-xs sm:text-sm font-bold rounded-sm flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                  ctLocked || isJoiningTeam
                    ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                }`}
              >
                {ctLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="truncate">{ctLockReason}</span>
                  </>
                ) : (
                  <>
                    <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span>{isJoiningTeam ? 'Entrando...' : 'Unirse a Policía'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* LADRÓN COLUMN */}
          <div
            className={`flex flex-col bg-[#1b1018] border rounded-sm overflow-hidden ${
              tLocked ? 'border-white/10 opacity-85' : 'border-rose-400/45'
            }`}
          >
            <div className="px-3 py-2 sm:px-4 sm:py-3 bg-rose-500/12 border-b border-rose-400/20 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-sm bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
                  <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm sm:text-lg font-bold text-rose-200 leading-tight truncate">
                    LADRÓN
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-rose-300/80 truncate">
                    Infíltrate y atraca la ciudad
                  </p>
                </div>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <div className="text-sm sm:text-lg font-extrabold text-white leading-none">
                  {tMembers.length}/{maxPerTeam}
                </div>
                <div className="text-[9px] sm:text-[10px] text-slate-400">en bando</div>
              </div>
            </div>

            {/* Roster List */}
            <div className="flex-1 min-h-[60px] max-h-[120px] min-[520px]:max-h-[150px] md:min-h-[140px] md:max-h-[250px] overflow-y-auto p-2 sm:p-3 space-y-1">
              {tMembers.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[11px] sm:text-xs text-slate-500 py-3 sm:py-6 text-center">
                  Sin ladrones todavía — sé el primero
                </div>
              ) : (
                tMembers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 sm:px-2.5 sm:py-1.5 bg-white/[0.03] border border-white/5 rounded-xs text-[11px] sm:text-xs font-mono-tabular"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-500 shrink-0" />
                      {m.clanTag && (
                        <span className="text-[9px] sm:text-[10px] font-bold text-rose-300 shrink-0">
                          [{m.clanTag}]
                        </span>
                      )}
                      <span className="text-slate-100 font-semibold truncate">{m.name}</span>
                    </div>
                    <span className="text-[10px] sm:text-[11px] text-slate-400 shrink-0">{m.kills} K</span>
                  </div>
                ))
              )}
            </div>

            {/* Join Robber Button */}
            <div className="p-2 sm:p-3 border-t border-white/10 bg-[#140c12] shrink-0">
              <button
                type="button"
                disabled={tLocked || isJoiningTeam}
                onClick={() => onSelectTeam('t')}
                className={`w-full min-h-[40px] py-2 sm:py-2.5 px-3 text-xs sm:text-sm font-bold rounded-sm flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                  tLocked || isJoiningTeam
                    ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                    : 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                }`}
              >
                {tLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="truncate">{tLockReason}</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span>{isJoiningTeam ? 'Entrando...' : 'Unirse a Ladrón'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
