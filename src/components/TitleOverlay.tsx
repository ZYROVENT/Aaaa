import React, { useEffect, useState } from 'react';
import {
  CloudRain,
  Database,
  ExternalLink,
  Globe,
  Hammer,
  LogIn,
  MapPin,
  Maximize2,
  MessageCircle,
  Minimize2,
  Palette,
  Plus,
  RefreshCw,
  Server,
  Shield,
  Sun,
  Swords,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ServerDeployModal } from './ServerDeployModal';
import { DEFAULT_LOCAL_ROOMS } from '../game/clans';
import {
  ClanInfo,
  COSMETIC_HELMETS,
  COSMETIC_SUITS,
  CosmeticLoadout,
  DIFFICULTY_CONFIG,
  DifficultyId,
  GameModeId,
  LoadoutSelection,
  MAP_CONFIG,
  MapId,
  MAX_ROOM_PLAYERS,
  RoomCapacity,
  RoomSummary,
  TIME_OF_DAY_CONFIG,
  TimeOfDayPreset,
  WEAPON_SPECS,
  WEATHER_CONFIG,
  WeatherPreset,
} from '../game/types';
import { WeaponIcon } from './WeaponIcon';

interface TitleOverlayProps {
  mode: GameModeId;
  difficulty: DifficultyId;
  mapId: MapId;
  selectedRoomId: string;
  roomCapacity: RoomCapacity;
  roomSource: 'online' | 'local';
  onlineRooms: RoomSummary[];
  roomsLoading: boolean;
  isJoiningOnline: boolean;
  joinError: string | null;
  playerName: string;
  activeClan: ClanInfo | null;
  hasCustomMap: boolean;
  customMapName?: string;
  loadout: LoadoutSelection;
  cosmetics: CosmeticLoadout;
  bestScore: number;
  muted: boolean;
  onChangePlayerName: (name: string) => void;
  onChangeRoomSource: (source: 'online' | 'local') => void;
  onRefreshOnlineRooms: () => void;
  onCreateOnlineRoom: (name: string) => Promise<void>;
  onSelectMode: (m: GameModeId) => void;
  onSelectDifficulty: (d: DifficultyId) => void;
  onSelectMap: (m: MapId) => void;
  weather: WeatherPreset;
  timeOfDay: TimeOfDayPreset;
  onSelectWeather: (w: WeatherPreset) => void;
  onSelectTimeOfDay: (tod: TimeOfDayPreset) => void;
  onSelectRoom: (room: RoomSummary) => void;
  onSelectRoomCapacity: (cap: RoomCapacity) => void;
  onOpenClans: () => void;
  onOpenSocial: () => void;
  onOpenArmory: () => void;
  onOpenCosmetics: () => void;
  onOpenMapEditor: () => void;
  onStart: () => void;
  onToggleMute: () => void;
  isAdmin: boolean;
  accountName: string | null;
  accountLevel: number | null;
  invitesCount: number;
  onOpenLogin: () => void;
  onOpenCustomize: () => void;
  onLogout: () => void;
}

/** Bloque de césped pixelado, el icono clásico de Minecraft. */
const GrassBlock: React.FC<{ size?: number }> = ({ size = 52 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="shrink-0 drop-shadow-[3px_3px_0_rgba(0,0,0,0.55)]"
  >
    <rect width="16" height="16" fill="#7a5533" />
    <rect x="0" y="5" width="16" height="11" fill="#8a5f38" />
    <rect x="0" y="0" width="16" height="5" fill="#5f9a37" />
    <rect x="0" y="4" width="16" height="1" fill="#4a7a28" />
    <rect x="2" y="1" width="2" height="2" fill="#78b845" />
    <rect x="9" y="0" width="2" height="1" fill="#78b845" />
    <rect x="12" y="2" width="2" height="2" fill="#6aa93d" />
    <rect x="5" y="3" width="1" height="1" fill="#4a7a28" />
    <rect x="1" y="7" width="2" height="2" fill="#734826" />
    <rect x="11" y="8" width="2" height="2" fill="#9a6b40" />
    <rect x="5" y="11" width="2" height="2" fill="#6b4322" />
    <rect x="13" y="13" width="2" height="2" fill="#9a6b40" />
    <rect x="3" y="14" width="2" height="1" fill="#5e3b1e" />
  </svg>
);

type MenuTab = 'salas' | 'escenario' | 'equipo';

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  difficulty,
  mapId,
  selectedRoomId,
  roomCapacity,
  roomSource,
  onlineRooms,
  roomsLoading,
  isJoiningOnline,
  joinError,
  playerName,
  activeClan,
  hasCustomMap,
  customMapName,
  loadout,
  cosmetics,
  bestScore,
  muted,
  onChangePlayerName,
  onChangeRoomSource,
  onRefreshOnlineRooms,
  onCreateOnlineRoom,
  onSelectMode,
  onSelectDifficulty,
  onSelectMap,
  weather,
  timeOfDay,
  onSelectWeather,
  onSelectTimeOfDay,
  onSelectRoom,
  onSelectRoomCapacity,
  onOpenClans,
  onOpenSocial,
  onOpenArmory,
  onOpenMapEditor,
  onStart,
  onToggleMute,
  isAdmin,
  accountName,
  accountLevel,
  invitesCount,
  onOpenLogin,
  onOpenCustomize,
  onLogout,
}) => {
  const difficulties: DifficultyId[] = ['recruit', 'veteran', 'elite'];
  const capacities: RoomCapacity[] = [8, 12, 16];
  const maps: MapId[] = hasCustomMap
    ? ['justice_city', 'dust_citadel', 'cyber_nexus', 'custom']
    : ['justice_city', 'dust_citadel', 'cyber_nexus'];
  const modes: Array<{ id: GameModeId; label: string; hint: string }> = [
    { id: 'ciudad', label: 'Ciudad Abierta', hint: 'Mundo libre' },
    { id: 'atraco', label: 'Atraco C4', hint: 'Objetivo' },
    { id: 'botin', label: 'Robo Botín', hint: 'Saqueo' },
  ];

  const primarySpec = WEAPON_SPECS[loadout.primary];
  const secondarySpec = WEAPON_SPECS[loadout.secondary];
  const meleeSpec = WEAPON_SPECS[loadout.melee];
  const mapMeta = MAP_CONFIG[mapId];
  const suitMeta = COSMETIC_SUITS[cosmetics.suit];
  const helmetMeta = COSMETIC_HELMETS[cosmetics.helmet];

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [tab, setTab] = useState<MenuTab>('salas');
  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const displayedRooms = roomSource === 'online' ? onlineRooms : DEFAULT_LOCAL_ROOMS;

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Fullscreen may be restricted inside nested preview iframes
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingRoom) return;
    setCreatingRoom(true);
    try {
      await onCreateOnlineRoom(newRoomName);
      setNewRoomName('');
    } finally {
      setCreatingRoom(false);
    }
  };

  const tabs: Array<{ id: MenuTab; label: string }> = [
    { id: 'salas', label: 'Salas' },
    { id: 'escenario', label: 'Escenario' },
    { id: 'equipo', label: 'Equipo' },
  ];

  const startLabel = isJoiningOnline
    ? 'Conectando...'
    : roomSource === 'online'
    ? `Jugar Online (${roomCapacity}J)`
    : `Jugar vs Bots (${roomCapacity}J)`;

  return (
    <div className="mc-overlay fixed inset-0 z-20 flex flex-col overflow-hidden pointer-events-none">
      {/* Barra superior */}
      <header className="pointer-events-auto flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#151515]/97 px-2 py-1.5 sm:px-4 sm:py-2">
        <div className="min-w-0 font-mc text-[11px] font-semibold uppercase tracking-wider text-[#b9b9b9] sm:text-xs">
          <span className="truncate text-[#8ed15f]">{mapMeta.name}</span>
          <span className="hidden sm:inline"> · Máx. {MAX_ROOM_PLAYERS}J</span>
          {bestScore > 0 && (
            <span className="hidden md:inline"> · Récord {bestScore.toLocaleString('es-ES')}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {accountName ? (
            <div className="flex min-w-0 items-center gap-1.5 border-2 border-black bg-[#2a2a2a] px-2 py-1 font-mc text-[11px] text-white shadow-[inset_2px_2px_0_#4a4a4a,inset_-2px_-2px_0_#111]">
              <User className="h-3.5 w-3.5 shrink-0 text-[#8ed15f]" />
              <span className="max-w-[86px] truncate font-bold sm:max-w-[130px]">{accountName}</span>
              {accountLevel ? <span className="hidden text-[#a8a8a8] sm:inline">Nv.{accountLevel}</span> : null}
              <button
                type="button"
                onClick={onLogout}
                className="ml-1 hidden text-[10px] text-[#c9c9c9] underline hover:text-white sm:inline cursor-pointer"
              >
                Salir
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="mc-btn mc-icon-btn sm:px-2.5"
              aria-label="Iniciar sesión"
              title="Iniciar sesión"
            >
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">Entrar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="mc-btn mc-icon-btn"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="mc-btn mc-icon-btn"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir en una pestaña nueva"
            title="Abrir en una pestaña nueva"
            className="mc-btn mc-icon-btn"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setServerModalOpen(true)}
              aria-label="Servidor y SQL"
              title="Servidor / SQL"
              className="mc-btn mc-icon-btn hidden sm:inline-flex"
            >
              <Database className="h-4 w-4" />
              <span className="hidden md:inline">Servidor</span>
            </button>
          )}
        </div>
      </header>

      {/* Contenido desplazable */}
      <div className="mc-scroll pointer-events-none min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full max-w-6xl px-2 py-2.5 sm:px-4 sm:py-4">
          <div className="grid gap-2.5 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
            {/* Columna izquierda: identidad y ajustes de partida */}
            <div className="mc-panel pointer-events-auto p-3 sm:p-4">
              <div className="mb-3 flex items-center gap-2.5 sm:gap-3">
                <GrassBlock size={46} />
                <div className="min-w-0">
                  <p className="font-mc text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8ed15f] sm:text-[11px]">
                    Mundo abierto · Policías vs Ladrones
                  </p>
                  <h1 className="font-mc-title mc-title-shadow mt-1 text-[15px] leading-[1.35] sm:text-[22px] lg:text-[26px]">
                    JUSTICE RIVALS
                  </h1>
                  <p className="font-mc text-[10px] text-[#a9a9a9] sm:text-[11px]">
                    {mapMeta.name} · {mapMeta.subtitle}
                  </p>
                </div>
              </div>

              <div className="mb-3">
                <label className="mb-1 block font-mc text-[11px] font-semibold uppercase tracking-wider text-[#c7c7c7]">
                  Jugador
                </label>
                <div className="mc-inset flex items-center gap-2 px-2 py-1.5">
                  <User className="h-3.5 w-3.5 shrink-0 text-[#8ed15f]" />
                  <input
                    type="text"
                    maxLength={20}
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    placeholder="Tu nombre de operador"
                    className="font-mc w-full bg-transparent text-[13px] font-semibold text-white placeholder:text-[#7d7d7d] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mb-3">
                <p className="mb-1 font-mc text-[11px] font-semibold uppercase tracking-wider text-[#c7c7c7]">
                  Modo de juego
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {modes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMode(m.id)}
                      aria-pressed={mode === m.id}
                      className={`mc-btn flex-col gap-0 px-1 py-1.5 sm:py-2 ${
                        mode === m.id ? 'mc-btn-active' : 'mc-btn-secondary'
                      }`}
                    >
                      <span className="text-[11px] leading-tight sm:text-[12px]">{m.label}</span>
                      <span className="text-[9px] leading-tight text-white/60 sm:text-[10px]">{m.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1 font-mc text-[11px] font-semibold uppercase tracking-wider text-[#c7c7c7]">
                  Dificultad de Bots
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {difficulties.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onSelectDifficulty(d)}
                      aria-pressed={difficulty === d}
                      className={`mc-btn px-1 py-2 text-[11px] sm:text-[12px] ${
                        difficulty === d ? 'mc-btn-active' : 'mc-btn-secondary'
                      }`}
                    >
                      {DIFFICULTY_CONFIG[d].label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 font-mc text-[10px] text-[#9eb6cf]">
                  Al entrar a la sala elegirás si ser Policía o Ladrón según el balance de equipos.
                </p>
              </div>

              {joinError && (
                <div className="mt-3 border-[3px] border-black bg-[#5c1f1f] px-2.5 py-2 font-mc text-[11px] text-[#ffd3d3] shadow-[inset_2px_2px_0_#8a3232,inset_-2px_-2px_0_#3a1010]">
                  {joinError}
                </div>
              )}

              <button
                type="button"
                disabled={isJoiningOnline}
                onClick={onStart}
                className="mc-btn mc-btn-primary mt-3 hidden w-full px-4 py-3.5 text-[15px] font-bold tracking-wide sm:flex"
              >
                <Swords className="h-4 w-4" />
                <span>{startLabel}</span>
              </button>

              <p className="mt-2 hidden font-mc text-[10px] text-[#8c8c8c] lg:block">
                WASD mover · F vehículo · E interactuar/sirena · Shift turbo · Tab marcador
              </p>
            </div>

            {/* Columna derecha: salas, escenario y equipo */}
            <div className="mc-panel pointer-events-auto flex flex-col p-2.5 sm:p-3">
              <div className="mb-2.5 flex gap-1.5">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    aria-pressed={tab === t.id}
                    className={`mc-btn flex-1 px-2 py-2 text-[11px] sm:text-[12px] ${
                      tab === t.id ? 'mc-btn-active' : 'mc-btn-secondary'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {tab === 'salas' && (
                <div>
                  <div className="mb-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeRoomSource('online')}
                      aria-pressed={roomSource === 'online'}
                      className={`mc-btn px-1 py-1.5 text-[11px] ${
                        roomSource === 'online' ? 'mc-btn-active' : 'mc-btn-secondary'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>Online</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeRoomSource('local')}
                      aria-pressed={roomSource === 'local'}
                      className={`mc-btn px-1 py-1.5 text-[11px] ${
                        roomSource === 'local' ? 'mc-btn-active' : 'mc-btn-secondary'
                      }`}
                    >
                      <Server className="h-3.5 w-3.5" />
                      <span>Solo bots</span>
                    </button>
                  </div>

                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">
                      {roomSource === 'online' ? 'Salas reales' : 'Salas locales'} · máx. 16J
                    </span>
                    {roomSource === 'online' && (
                      <button
                        type="button"
                        onClick={onRefreshOnlineRooms}
                        disabled={roomsLoading}
                        className="mc-btn mc-btn-secondary px-2 py-1 text-[10px]"
                      >
                        <RefreshCw className={`h-3 w-3 ${roomsLoading ? 'animate-spin' : ''}`} />
                        <span>{roomsLoading ? 'Cargando' : 'Actualizar'}</span>
                      </button>
                    )}
                  </div>

                  {roomSource === 'online' && displayedRooms.length === 0 ? (
                    <div className="mc-inset mb-2 px-2.5 py-2 font-mc text-[11px] leading-snug text-[#f0d98a]">
                      {roomsLoading
                        ? 'Conectando con el servidor...'
                        : 'No se pudo obtener la lista de salas. Pulsa Actualizar o cambia a Solo bots.'}
                    </div>
                  ) : (
                    <div className="mc-scroll mb-2 grid max-h-[34vh] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:max-h-[30vh]">
                      {displayedRooms.map((room) => {
                        const active = selectedRoomId === room.id;
                        const fill = Math.min(100, Math.round((room.activePlayers / Math.max(1, room.maxPlayers)) * 100));
                        return (
                          <button
                            key={room.id}
                            type="button"
                            onClick={() => onSelectRoom(room)}
                            aria-pressed={active}
                            className={`border-[3px] border-black px-2 py-1.5 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#3d6ba8] shadow-[inset_2px_2px_0_#7fa8da,inset_-2px_-2px_0_#1f3d63]'
                                : 'bg-[#2b2b2b] shadow-[inset_2px_2px_0_#464646,inset_-2px_-2px_0_#141414] hover:bg-[#363636]'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-1.5">
                              <span className="font-mc truncate text-[11px] font-bold text-white">{room.name}</span>
                              <span className="font-mc shrink-0 text-[10px] font-bold text-[#f6e27a]">
                                {room.activePlayers}/{room.maxPlayers}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full bg-black/60">
                              <div
                                className={`h-full ${active ? 'bg-[#8ed15f]' : 'bg-[#6b9e3e]'}`}
                                style={{ width: `${fill}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {roomSource === 'online' && (
                    <form onSubmit={handleCreateRoom} className="mb-2 flex items-stretch gap-1.5">
                      <input
                        type="text"
                        maxLength={36}
                        value={newRoomName}
                        onChange={(e) => setNewRoomName(e.target.value)}
                        placeholder="Nombre de sala nueva"
                        className="mc-input min-w-0 flex-1 px-2 py-1.5 text-[11px]"
                      />
                      <button
                        type="submit"
                        disabled={creatingRoom}
                        className="mc-btn mc-btn-primary shrink-0 px-2.5 py-1.5 text-[11px]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{creatingRoom ? '...' : 'Crear'}</span>
                      </button>
                    </form>
                  )}

                  <div className="mc-divider mb-2" />

                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">Capacidad</span>
                    <div className="flex gap-1.5">
                      {capacities.map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => onSelectRoomCapacity(cap)}
                          aria-pressed={roomCapacity === cap}
                          className={`mc-btn px-2.5 py-1 font-mono-tabular text-[11px] ${
                            roomCapacity === cap ? 'mc-btn-active' : 'mc-btn-secondary'
                          }`}
                        >
                          {cap}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'escenario' && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">
                    <MapPin className="h-3 w-3 text-[#f6e27a]" />
                    Elige el mapa
                  </p>
                  <div className={`grid gap-1.5 ${hasCustomMap ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                    {maps.map((m) => {
                      const info = MAP_CONFIG[m];
                      const active = mapId === m;
                      const titleText = m === 'custom' && customMapName ? customMapName : info.name;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onSelectMap(m)}
                          aria-pressed={active}
                          className={`border-[3px] border-black px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#3d6ba8] shadow-[inset_2px_2px_0_#7fa8da,inset_-2px_-2px_0_#1f3d63]'
                              : 'bg-[#2b2b2b] shadow-[inset_2px_2px_0_#464646,inset_-2px_-2px_0_#141414] hover:bg-[#363636]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mc truncate text-[12px] font-bold text-white">{titleText}</span>
                            {active ? (
                              <span
                                className="shrink-0 px-1 py-0.5 font-mc text-[9px] font-bold text-black"
                                style={{ backgroundColor: info.themeColor }}
                              >
                                ACTIVO
                              </span>
                            ) : null}
                          </div>
                          <div className="font-mc mt-0.5 truncate text-[10px] text-[#a9a9a9]">{info.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mc-divider my-2.5" />

                  <div className="space-y-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">
                          <CloudRain className="h-3 w-3 text-[#7fa8da]" />
                          Clima
                        </span>
                        <span className="font-mc text-[10px] text-[#f6e27a]">
                          {WEATHER_CONFIG[weather].label}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {(['clear', 'fog', 'rain', 'storm', 'auto'] as WeatherPreset[]).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => onSelectWeather(w)}
                            aria-pressed={weather === w}
                            className={`mc-btn px-1 py-1 text-[10px] ${
                              weather === w ? 'mc-btn-active' : 'mc-btn-secondary'
                            }`}
                          >
                            {WEATHER_CONFIG[w].shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">
                          <Sun className="h-3 w-3 text-[#f6e27a]" />
                          Iluminación / Hora
                        </span>
                        <span className="font-mc text-[10px] text-[#f6e27a]">
                          {TIME_OF_DAY_CONFIG[timeOfDay].label}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {(['dawn', 'day', 'sunset', 'night', 'dynamic'] as TimeOfDayPreset[]).map((tod) => (
                          <button
                            key={tod}
                            type="button"
                            onClick={() => onSelectTimeOfDay(tod)}
                            aria-pressed={timeOfDay === tod}
                            className={`mc-btn px-1 py-1 text-[10px] ${
                              timeOfDay === tod ? 'mc-btn-active' : 'mc-btn-secondary'
                            }`}
                          >
                            {tod === 'dynamic' ? 'Ciclo' : TIME_OF_DAY_CONFIG[tod].label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'equipo' && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mc text-[10px] uppercase tracking-wider text-[#a9a9a9]">
                      Loadout · {suitMeta.name} / {helmetMeta.name}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenCustomize}
                      className="mc-btn mc-btn-secondary px-2 py-1 text-[10px]"
                    >
                      <Palette className="h-3 w-3" />
                      <span>Skin</span>
                    </button>
                  </div>

                  <div className="mc-panel-light mb-2 grid grid-cols-3 gap-1.5 p-1.5">
                    <div className="mc-slot px-1.5 py-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-tabular text-[10px] font-bold text-[#4a4a4a]">[1]</span>
                        <WeaponIcon id={loadout.primary} className="h-3 w-7 shrink-0 text-[#2b2b2b]" />
                      </div>
                      <div className="font-mc mt-0.5 truncate text-[11px] font-bold">{primarySpec.shortName}</div>
                    </div>
                    <div className="mc-slot px-1.5 py-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-tabular text-[10px] font-bold text-[#4a4a4a]">[2]</span>
                        <WeaponIcon id={loadout.secondary} className="h-3 w-6 shrink-0 text-[#2b2b2b]" />
                      </div>
                      <div className="font-mc mt-0.5 truncate text-[11px] font-bold">{secondarySpec.shortName}</div>
                    </div>
                    <div className="mc-slot px-1.5 py-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-tabular text-[10px] font-bold text-[#4a4a4a]">[3]</span>
                        <WeaponIcon id={loadout.melee} className="h-3 w-6 shrink-0 text-[#2b2b2b]" />
                      </div>
                      <div className="font-mc mt-0.5 truncate text-[11px] font-bold">{meleeSpec.shortName}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={onOpenArmory} className="mc-btn px-2 py-2 text-[11px]">
                      <Swords className="h-3.5 w-3.5" />
                      <span>Armería</span>
                    </button>
                    <button type="button" onClick={onOpenCustomize} className="mc-btn px-2 py-2 text-[11px]">
                      <Palette className="h-3.5 w-3.5" />
                      <span>Apariencia</span>
                    </button>
                    <button type="button" onClick={onOpenClans} className="mc-btn px-2 py-2 text-[11px]">
                      <Shield className="h-3.5 w-3.5" />
                      <span className="truncate">
                        {activeClan ? `[${activeClan.tag}] ${activeClan.name}` : 'Clanes'}
                      </span>
                      {invitesCount > 0 && (
                        <span className="ml-0.5 bg-[#f6e27a] px-1 text-[9px] font-bold text-black">{invitesCount}</span>
                      )}
                    </button>
                    <button type="button" onClick={onOpenSocial} className="mc-btn px-2 py-2 text-[11px]">
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Amigos y chat</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenMapEditor}
                        className="mc-btn col-span-2 px-2 py-2 text-[11px]"
                      >
                        <Hammer className="h-3.5 w-3.5" />
                        <span>Editor de mapas</span>
                      </button>
                    )}
                  </div>

                  <div className="mc-divider my-2" />

                  <div className="flex items-center justify-between gap-2 font-mc text-[10px] text-[#a9a9a9]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3 w-3" />
                      {activeClan ? `Clan ${activeClan.tag}` : 'Sin clan'}
                    </span>
                    <span className="truncate">
                      Récord {bestScore.toLocaleString('es-ES')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <p className="mt-3 hidden text-center font-mc text-[10px] leading-relaxed text-[#8c8c8c] md:block">
            WASD mover/conducir · F subir/bajar vehículo · E robar/asegurar/sirena · Espacio saltar · Shift turbo ·
            B tienda · Tab marcador
          </p>
        </div>
      </div>

      {/* Barra de acción móvil */}
      <div className="pointer-events-auto flex shrink-0 items-center gap-2 border-t-[3px] border-black bg-[#151515]/97 px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:hidden">
        <button
          type="button"
          disabled={isJoiningOnline}
          onClick={onStart}
          className="mc-btn mc-btn-primary flex-1 px-3 py-3.5 text-[14px] font-bold"
        >
          <Swords className="h-4 w-4" />
          <span>{startLabel}</span>
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenMapEditor}
            aria-label="Editor de mapas"
            className="mc-btn mc-icon-btn"
          >
            <Hammer className="h-4 w-4" />
          </button>
        )}
      </div>

      {serverModalOpen && <ServerDeployModal onClose={() => setServerModalOpen(false)} />}
    </div>
  );
};
