import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CloudRain,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  HudSnapshot,
  MAP_CONFIG,
  TIME_OF_DAY_CONFIG,
  TimeOfDayPreset,
  WEATHER_CONFIG,
  WeatherPreset,
} from '../game/types';
import { CityMapView } from './CityMapView';

interface GameModalProps {
  hud: HudSnapshot;
  mobileControls: boolean;
  weather: WeatherPreset;
  timeOfDay: TimeOfDayPreset;
  onSelectWeather: (w: WeatherPreset) => void;
  onSelectTimeOfDay: (tod: TimeOfDayPreset) => void;
  onToggleMobileControls: () => void;
  onOpenSettings: () => void;
  onSwitchTeam: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
}

const formatClock = (hour?: number): string => {
  const safe = typeof hour === 'number' && Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 9;
  const hh = Math.floor(safe);
  const mm = Math.floor((safe - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const COMPACT_TIME_LABELS: Record<TimeOfDayPreset, string> = {
  dawn: 'Alba',
  day: 'Día',
  sunset: 'Tarde',
  night: 'Noche',
  dynamic: 'Ciclo',
};

const COMPACT_WEATHER_LABELS: Record<WeatherPreset, string> = {
  clear: 'Sol',
  fog: 'Niebla',
  rain: 'Lluvia',
  storm: 'Torm.',
  auto: 'Auto',
};

export const GameModal: React.FC<GameModalProps> = ({
  hud,
  mobileControls,
  weather,
  timeOfDay,
  onSelectWeather,
  onSelectTimeOfDay,
  onToggleMobileControls,
  onOpenSettings,
  onSwitchTeam,
  onResume,
  onRestart,
  onReturnTitle,
  onToggleMute,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [portraitTab, setPortraitTab] = useState<'map' | 'menu'>('map');

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Fullscreen may be restricted inside iframes
    }
  };

  const accuracy = hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;
  const isPause = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const isBotin = hud.mode === 'botin';
  const isCiudad = hud.mode === 'ciudad';
  const mapName = MAP_CONFIG[hud.mapId].name;

  const isPolice = hud.playerTeam === 'ct';
  const myTeamName = isPolice ? 'Los Policías' : 'Los Ladrones';
  const enemyTeamName = isPolice ? 'Los Ladrones' : 'Los Policías';
  const totalPlayers = hud.totalPlayers ?? Math.max(1, hud.scoreboard.length);
  const clockLabel = formatClock(hud.clockHour);
  const worldDay = hud.worldDay ?? 1;

  if (isPause) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-1.5 sm:p-4 bg-[#05080f]/86">
        <div className="w-full max-w-5xl h-[94dvh] min-[560px]:h-[min(92dvh,640px)] flex flex-col min-[560px]:flex-row bg-[#0c121d] border border-white/15 rounded-sm shadow-2xl overflow-hidden">
          {/* Portrait-only Top Switcher Bar (< 560px) so Map & Menu each get full comfortable space */}
          <div className="flex min-[560px]:hidden items-center justify-between gap-2 px-2.5 py-2 border-b border-white/10 bg-[#090e17] shrink-0">
            <div className="flex items-center gap-1 p-0.5 bg-white/[0.04] border border-white/10 rounded-xs flex-1">
              <button
                type="button"
                onClick={() => setPortraitTab('map')}
                className={`flex-1 min-h-[34px] px-2 py-1 text-xs font-bold rounded-xs flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  portraitTab === 'map'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Mapa</span>
              </button>
              <button
                type="button"
                onClick={() => setPortraitTab('menu')}
                className={`flex-1 min-h-[34px] px-2 py-1 text-xs font-bold rounded-xs flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  portraitTab === 'menu'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Menú</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onResume}
              aria-label="Cerrar mapa y reanudar"
              className="min-h-[36px] px-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Jugar</span>
            </button>
          </div>

          {/* LEFT SIDE: Big Interactive City Map */}
          <div
            className={`${
              portraitTab === 'map' ? 'flex' : 'hidden'
            } min-[560px]:flex flex-1 min-w-0 min-h-0 flex-col min-[560px]:border-r border-white/10 bg-[#080d16]`}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#0a101b] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MapIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-base font-bold text-white truncate leading-tight">
                    {mapName}
                  </div>
                  <div className="text-[9px] sm:text-[10px] font-mono-tabular text-slate-400 truncate">
                    {hud.roomName} · {totalPlayers}/{hud.maxPlayers}J
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-tabular shrink-0">
                <span className="px-1.5 py-0.5 bg-white/[0.05] border border-white/10 rounded-xs text-amber-300 font-bold whitespace-nowrap">
                  Día {worldDay} · {clockLabel}
                </span>
                <span className="hidden md:inline px-1.5 py-0.5 bg-white/[0.05] border border-white/10 rounded-xs text-sky-300 font-semibold whitespace-nowrap">
                  {WEATHER_CONFIG[hud.activeWeather ?? 'clear'].shortLabel}
                </span>
              </div>
            </div>

            <div className="relative flex-1 min-h-0">
              <CityMapView hud={hud} mode="full" />
            </div>

            {/* Compact Map Legend */}
            <div className="px-2.5 py-1.5 border-t border-white/10 bg-[#0a101b] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[9px] sm:text-[10px] font-mono-tabular text-slate-300 shrink-0">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 bg-amber-400 rotate-45" />
                Tú
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-full bg-sky-400" />
                Pol
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
                Lad
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-full bg-white" />
                Civil
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 bg-amber-500" />
                Robo
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-full bg-lime-400" />
                Auto
              </span>
              <span className="ml-auto hidden lg:inline text-slate-500">
                Arrastra para mover · Rueda para zoom
              </span>
            </div>
          </div>

          {/* RIGHT SIDE: Menu Options */}
          <div
            className={`${
              portraitTab === 'menu' ? 'flex' : 'hidden'
            } min-[560px]:flex w-full min-[560px]:w-[250px] sm:w-[290px] lg:w-[340px] flex-1 min-[560px]:flex-none min-h-0 flex-col overflow-y-auto p-3 sm:p-4 bg-[#0d1421] shrink-0`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="min-w-0">
                <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  Menú de Sala
                </div>
                <div className="font-display text-sm sm:text-lg font-bold text-white leading-tight truncate">
                  {hud.playerDisplayName || 'Operador'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider rounded-xs border ${
                    isPolice
                      ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                  }`}
                >
                  {isPolice ? 'Policía' : 'Ladrón'}
                </span>
                <button
                  type="button"
                  onClick={onResume}
                  aria-label="Cerrar menú"
                  className="hidden min-[560px]:flex w-7 h-7 items-center justify-center rounded-xs border border-white/12 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Compact Combat Stats */}
            <div className="grid grid-cols-4 gap-1 py-1.5 px-1.5 bg-white/[0.03] border border-white/10 rounded-sm mb-2.5 font-mono-tabular text-center">
              <div>
                <div className="text-[8px] sm:text-[9px] text-slate-400">Kills</div>
                <div className="text-xs sm:text-sm font-bold text-amber-300">{hud.kills}</div>
              </div>
              <div>
                <div className="text-[8px] sm:text-[9px] text-slate-400">Muertes</div>
                <div className="text-xs sm:text-sm font-bold text-slate-200">{hud.deaths}</div>
              </div>
              <div>
                <div className="text-[8px] sm:text-[9px] text-slate-400">Dinero</div>
                <div className="text-xs sm:text-sm font-bold text-emerald-400 truncate">
                  ${hud.money.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-[8px] sm:text-[9px] text-slate-400">Prec.</div>
                <div className="text-xs sm:text-sm font-bold text-sky-300">{accuracy}%</div>
              </div>
            </div>

            {/* Primary Resume + Switch Team */}
            <div className="flex flex-col gap-1.5 mb-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full min-h-[38px] py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
                <span>Reanudar{mobileControls ? '' : ' [M]'}</span>
              </button>

              <button
                type="button"
                onClick={onSwitchTeam}
                className="w-full min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold text-white bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="truncate">Cambiar Bando</span>
              </button>
            </div>

            {/* Quick Weather & Time Controls */}
            <div className="mb-2.5 p-2 bg-white/[0.03] border border-white/10 rounded-sm space-y-2">
              <div>
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-300 mb-1">
                  <span className="flex items-center gap-1 font-bold text-sky-300">
                    <CloudRain className="w-3 h-3" />
                    Clima
                  </span>
                  <span className="text-slate-400 truncate">{WEATHER_CONFIG[weather].shortLabel}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(['clear', 'fog', 'rain', 'storm', 'auto'] as WeatherPreset[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSelectWeather(w)}
                      className={`min-h-[30px] py-1 px-0.5 text-[9px] sm:text-[10px] font-bold rounded-xs border cursor-pointer transition truncate ${
                        weather === w
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {COMPACT_WEATHER_LABELS[w]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-300 mb-1">
                  <span className="flex items-center gap-1 font-bold text-amber-300">
                    <Sun className="w-3 h-3" />
                    Hora
                  </span>
                  <span className="font-mono-tabular text-slate-300">{clockLabel}</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {(['dawn', 'day', 'sunset', 'night', 'dynamic'] as TimeOfDayPreset[]).map((tod) => (
                    <button
                      key={tod}
                      type="button"
                      onClick={() => onSelectTimeOfDay(tod)}
                      title={TIME_OF_DAY_CONFIG[tod].label}
                      className={`min-h-[30px] py-1 px-0.5 text-[9px] sm:text-[10px] font-bold rounded-xs border cursor-pointer transition truncate ${
                        timeOfDay === tod
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {COMPACT_TIME_LABELS[tod]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Utility Grid */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold text-white bg-white/8 hover:bg-white/14 border border-white/12 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Ajustes</span>
              </button>

              <button
                type="button"
                onClick={onToggleMobileControls}
                className={`min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold rounded-sm border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  mobileControls
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-white/5 border-white/12 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>Táctil: {mobileControls ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/12 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {hud.muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-red-400 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span>{hud.muted ? 'Mudo' : 'Sonido'}</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/12 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                )}
                <span>{isFullscreen ? 'Ventana' : 'Completa'}</span>
              </button>
            </div>

            <div className="mt-auto pt-2 border-t border-white/10 grid grid-cols-2 min-[560px]:grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={onRestart}
                className="w-full min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-bold text-white bg-white/5 hover:bg-white/10 border border-white/12 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reiniciar</span>
              </button>

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[36px] py-1.5 px-2 text-[11px] sm:text-xs font-semibold text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Menú Principal</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Victory / Game Over summary modal
  const title = isVictory ? `Victoria en ${mapName}` : 'Operación Fallida';
  const subtitle = isVictory
    ? isBotin && hud.ctf
      ? `${myTeamName} aseguraron el botín (${hud.ctf.ctCaptures} - ${hud.ctf.tCaptures}).`
      : isCiudad
      ? `${myTeamName} dominaron ${mapName} con $${hud.heistBankTotal.toLocaleString('es-ES')} en botín.`
      : `${myTeamName} ganaron en ${mapName} (${hud.ctScore} - ${hud.tScore}).`
    : isBotin && hud.ctf
    ? `${enemyTeamName} ganaron la disputa del botín (${hud.ctf.tCaptures} - ${hud.ctf.ctCaptures}).`
    : `${enemyTeamName} aseguraron ${mapName} (${hud.ctScore} - ${hud.tScore}).`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-6 bg-[#06090f]/88">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto p-3.5 sm:p-6 bg-[#0d131d] border border-white/15 rounded-sm shadow-2xl">
        <div className="mb-3 sm:mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-amber-400">
              {isVictory ? 'Trabajo Completado' : 'Informe de Partida'}
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-white mt-0.5 truncate">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 line-clamp-2">{subtitle}</p>
          </div>
          <span className="flex items-center gap-1 px-2 py-1 bg-white/5 border border-white/10 rounded-xs text-[11px] font-mono-tabular text-slate-300 shrink-0">
            <Users className="w-3.5 h-3.5 text-sky-400" />
            {totalPlayers}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5 px-2.5 bg-white/[0.02] border border-white/10 rounded-sm mb-3.5">
          <div>
            <div className="text-[10px] text-slate-400">Puntos</div>
            <div className="font-mono-tabular text-sm sm:text-lg font-bold text-white">
              {hud.score.toLocaleString('es-ES')}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">
              {isBotin ? 'Botín' : isCiudad ? 'Robado' : 'Rondas'}
            </div>
            <div className="font-mono-tabular text-sm sm:text-lg font-bold text-amber-400">
              {isBotin && hud.ctf
                ? `${hud.ctf.ctCaptures}-${hud.ctf.tCaptures}`
                : isCiudad
                ? `$${hud.heistBankTotal.toLocaleString('es-ES')}`
                : `${hud.ctScore}-${hud.tScore}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">K / D</div>
            <div className="font-mono-tabular text-sm sm:text-lg font-semibold text-slate-100">
              {hud.kills}/{hud.deaths}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Precisión</div>
            <div className="font-mono-tabular text-sm sm:text-lg font-semibold text-sky-300">
              {accuracy}%
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[40px] py-2.5 text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Jugar de Nuevo</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full min-h-[38px] py-2 text-xs font-semibold text-slate-300 hover:text-white bg-transparent hover:bg-white/5 border border-white/10 rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Volver al Menú Principal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
