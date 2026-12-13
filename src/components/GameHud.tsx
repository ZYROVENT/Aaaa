import React, { useRef } from 'react';
import {
  ArrowUpDown,
  BatteryCharging,
  Bomb,
  Building2,
  Car,
  CloudFog,
  CloudLightning,
  CloudRain,
  Crosshair,
  DollarSign,
  Flag,
  Flame,
  Fuel,
  Lock,
  Map as MapIcon,
  Moon,
  Plane,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Table2,
  Unlock,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  HudSnapshot,
  isMeleeWeapon,
  MAP_CONFIG,
  WEAPON_SPECS,
  WeaponId,
} from '../game/types';
import { WeaponIcon } from './WeaponIcon';
import { MobileControls } from './MobileControls';
import { CityMapView } from './CityMapView';

export interface MobileControlHandlers {
  onMove: (x: number, z: number, sprint: boolean) => void;
  onThrottle: (val: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (held: boolean) => void;
  onAds: (held: boolean) => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onSiren: () => void;
  onSlide: () => void;
  onReload: () => void;
  onGrenade: () => void;
  onMedkit: () => void;
  onCycleWeapon: () => void;
  onMelee: () => void;
  onInspect: () => void;
  onDefuse: (held: boolean) => void;
  onVehicleInteract: () => void;
  onAscend: (held: boolean) => void;
  onDescend: (held: boolean) => void;
  onHorn: () => void;
  onIgnition: (held: boolean) => void;
  onRefuel: (held: boolean) => void;
}

interface GameHudProps {
  hud: HudSnapshot;
  mobileControls: boolean;
  mobileHandlers: MobileControlHandlers;
  onSwitchSlot: (slot: 1 | 2 | 3 | 4 | 5) => void;
  onToggleScoreboard: () => void;
  onOpenMapMenu: () => void;
  onToggleShop: () => void;
  onLockPointer: () => void;
  onCutWire?: (wire: 0 | 1 | 2) => void;
  onTurnSafeDial?: (delta: number) => void;
  onAttemptSafePin?: () => void;
  onCancelSafeCrack?: () => void;
  onSelectElevatorFloor?: (elevatorId: string, floorIndex: number) => void;
}

const formatClockHour = (hour?: number): string => {
  const safe = typeof hour === 'number' && Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 9;
  const hh = Math.floor(safe);
  const mm = Math.floor((safe - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const WIRE_LABELS: Array<{ idx: 0 | 1 | 2; label: string; colorClass: string }> = [
  { idx: 0, label: '[1] ROJO', colorClass: 'border-red-500/70 bg-red-500/20 text-red-200' },
  { idx: 1, label: '[2] CIAN', colorClass: 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200' },
  { idx: 2, label: '[3] ORO', colorClass: 'border-amber-400/70 bg-amber-500/20 text-amber-200' },
];

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  mobileControls,
  mobileHandlers,
  onSwitchSlot,
  onToggleScoreboard,
  onOpenMapMenu,
  onToggleShop,
  onLockPointer,
  onCutWire,
  onTurnSafeDial,
  onAttemptSafePin,
  onCancelSafeCrack,
  onSelectElevatorFloor,
}) => {
  const spec = WEAPON_SPECS[hud.activeWeapon];
  const weaponState = hud.weapons[hud.activeWeapon];
  const activeIsMelee = isMeleeWeapon(hud.activeWeapon);
  const safeDialDragRef = useRef<{ active: boolean; lastAngle: number }>({ active: false, lastAngle: 0 });

  const clockLabel = formatClockHour(hud.clockHour);
  const clockH = typeof hud.clockHour === 'number' ? hud.clockHour : 9;
  const isNightTime = clockH < 6 || clockH >= 19.5;
  const totalPlayers = hud.totalPlayers ?? Math.max(1, hud.scoreboard.length);

  const equippedSlots: Array<{ slot: 1 | 2 | 3; keyLabel: string; id: WeaponId }> = [
    { slot: 1, keyLabel: '1', id: hud.loadout.primary },
    { slot: 2, keyLabel: '2', id: hud.loadout.secondary },
    { slot: 3, keyLabel: '3', id: hud.loadout.melee },
  ];

  const gap = hud.crosshairSpread;
  const hitColor =
    hud.hitMarkerType === 'kill'
      ? '#EF4444'
      : hud.hitMarkerType === 'head'
      ? '#F59E0B'
      : '#F8FAFC';

  const visibleKillFeed = mobileControls ? hud.killFeed.slice(0, 2) : hud.killFeed;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Touch Look Pad sits behind HUD/Control buttons when mobileControls is enabled */}
      {mobileControls && !hud.shopOpen && !hud.safeCrack?.active && (
        <MobileControls hud={hud} {...mobileHandlers} />
      )}

      {/* AWP Sniper Scope Overlay */}
      {hud.isScoped && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-10">
          <div
            className="fixed inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 34%, rgba(4, 7, 12, 0.96) 35.5%, #030508 100%)',
            }}
          />
          <svg viewBox="0 0 400 400" className="relative w-[72vmin] h-[72vmin]">
            <circle cx="200" cy="200" r="196" stroke="#0f172a" strokeWidth="6" fill="none" />
            <line x1="8" y1="200" x2="392" y2="200" stroke="#090d14" strokeWidth="1.6" />
            <line x1="200" y1="8" x2="200" y2="392" stroke="#090d14" strokeWidth="1.6" />
            <line x1="8" y1="200" x2="115" y2="200" stroke="#090d14" strokeWidth="4.2" />
            <line x1="285" y1="200" x2="392" y2="200" stroke="#090d14" strokeWidth="4.2" />
            <line x1="200" y1="285" x2="200" y2="392" stroke="#090d14" strokeWidth="4.2" />
            {[-60, -40, -20, 20, 40, 60].map((offset) => (
              <React.Fragment key={offset}>
                <circle cx={200 + offset} cy="200" r="2.2" fill="#090d14" />
                <circle cx="200" cy={200 + offset} r="2.2" fill="#090d14" />
              </React.Fragment>
            ))}
            <circle cx="200" cy="200" r="2.6" fill="#EF4444" />
          </svg>
        </div>
      )}

      {/* Peripheral Damage Flash */}
      {hud.damageFlash > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 52%, rgba(220, 38, 38, ${
              hud.damageFlash * 0.52
            }) 100%)`,
          }}
        />
      )}

      {/* Directional Damage Arc */}
      {hud.damageIndicatorAngle !== null && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-44 h-44 sm:w-56 sm:h-56 pointer-events-none"
          style={{ transform: `translate(-50%, -50%) rotate(${hud.damageIndicatorAngle}rad)` }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 32 10 Q 50 3 68 10" stroke="#EF4444" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* Dynamic Crosshair + Hitmarker + Reload Ring */}
      {!hud.shopOpen && !hud.safeCrack?.active && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10">
          {!hud.isScoped && (
            <>
              <div
                className="w-1 h-1"
                style={{ backgroundColor: hud.isAds ? '#22D3EE' : 'rgba(248, 250, 252, 0.92)' }}
              />
              {!hud.isReloading && (
                <>
                  <div
                    className="absolute left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-emerald-300/90"
                    style={{ bottom: `${gap}px` }}
                  />
                  <div
                    className="absolute left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-emerald-300/90"
                    style={{ top: `${gap}px` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-emerald-300/90"
                    style={{ right: `${gap}px` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-0.5 w-2.5 bg-emerald-300/90"
                    style={{ left: `${gap}px` }}
                  />
                </>
              )}
            </>
          )}

          {/* Reload Progress Ring */}
          {hud.isReloading && (
            <svg
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 -rotate-90"
              viewBox="0 0 36 36"
            >
              <circle cx="18" cy="18" r="14" stroke="rgba(255,255,255,0.18)" strokeWidth="2.5" fill="none" />
              <circle
                cx="18"
                cy="18"
                r="14"
                stroke="#F59E0B"
                strokeWidth="2.5"
                fill="none"
                strokeDasharray={88}
                strokeDashoffset={88 * (1 - hud.reloadProgress)}
              />
            </svg>
          )}

          {/* Hitmarker X */}
          {hud.hitMarkerType !== 'none' && (
            <svg
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7"
              viewBox="0 0 32 32"
            >
              <line x1="6" y1="6" x2="12" y2="12" stroke={hitColor} strokeWidth={hud.hitMarkerType === 'head' ? 2.6 : 2} />
              <line x1="26" y1="6" x2="20" y2="12" stroke={hitColor} strokeWidth={hud.hitMarkerType === 'head' ? 2.6 : 2} />
              <line x1="6" y1="26" x2="12" y2="20" stroke={hitColor} strokeWidth={hud.hitMarkerType === 'head' ? 2.6 : 2} />
              <line x1="26" y1="26" x2="20" y2="20" stroke={hitColor} strokeWidth={hud.hitMarkerType === 'head' ? 2.6 : 2} />
            </svg>
          )}
        </div>
      )}

      {/* UNIFIED TOP BAR: Single flex row prevents horizontal collisions across any viewport width */}
      <div className="fixed top-2 sm:top-2.5 left-2 right-2 sm:left-3 sm:right-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
        {/* Top-Left: Players + Kills + Clock strip ABOVE Square Zoomed Minimap (clickable to open Big Map & Menu) */}
        <div className="flex flex-col items-start gap-1.5 shrink-0">
          {/* Top info strip above map: Players, Kills, Clock */}
          <div
            className={`flex items-center bg-[#0a0f18]/88 border border-white/14 rounded-sm font-mono-tabular leading-none whitespace-nowrap ${
              mobileControls
                ? 'gap-1.5 px-2 py-1 text-[9.5px]'
                : 'gap-2 px-2 py-1 text-[10px] sm:text-[11px]'
            }`}
          >
            <span className="flex items-center gap-1 text-slate-200 font-semibold" title="Jugadores en sala">
              <Users className="w-3 h-3 text-sky-400 shrink-0" />
              <span>
                {totalPlayers}/{hud.maxPlayers}
              </span>
            </span>
            <span className="text-white/20">·</span>
            <span className="flex items-center gap-1 text-amber-300 font-bold" title="Bajas realizadas">
              <Crosshair className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{hud.kills}</span>
            </span>
            <span className="text-white/20">·</span>
            <span className="flex items-center gap-1 text-slate-100 font-bold" title="Hora de la ciudad">
              {hud.activeWeather === 'storm' ? (
                <CloudLightning className="w-3 h-3 text-amber-300 shrink-0" />
              ) : hud.activeWeather === 'rain' ? (
                <CloudRain className="w-3 h-3 text-sky-300 shrink-0" />
              ) : hud.activeWeather === 'fog' ? (
                <CloudFog className="w-3 h-3 text-slate-300 shrink-0" />
              ) : isNightTime ? (
                <Moon className="w-3 h-3 text-indigo-300 shrink-0" />
              ) : (
                <Sun className="w-3 h-3 text-amber-300 shrink-0" />
              )}
              <span>{clockLabel}</span>
            </span>
          </div>

          {/* Square Zoomed Minimap + Clean Cash Readout */}
          <div className={`flex items-start ${mobileControls ? 'flex-col gap-1' : 'flex-row gap-1.5'}`}>
            <button
              type="button"
              onTouchStart={(e) => {
                if (mobileControls) e.stopPropagation();
              }}
              onPointerDown={(e) => {
                if (mobileControls) e.stopPropagation();
              }}
              onClick={onOpenMapMenu}
              title="Abrir mapa grande y menú [M]"
              aria-label="Abrir mapa grande y menú"
              className={`pointer-events-auto touch-none group relative bg-[#0a0f18]/94 border border-white/20 hover:border-amber-400/80 rounded-sm overflow-hidden shadow-lg cursor-pointer transition shrink-0 ${
                mobileControls
                  ? 'w-[70px] h-[70px] sm:w-[82px] sm:h-[82px]'
                  : 'w-28 h-28 sm:w-36 sm:h-36'
              }`}
            >
              <CityMapView hud={hud} mode="minimap" />
              <div className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 bg-[#06090f]/86 border-t border-white/10 flex items-center justify-between text-[8px] sm:text-[9px] font-mono-tabular font-bold text-slate-200 group-hover:text-amber-300 leading-none">
                <span className="flex items-center gap-0.5">
                  <MapIcon className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                  <span>MAPA</span>
                </span>
                {!mobileControls && (
                  <span className="text-slate-400 group-hover:text-amber-200">[M]</span>
                )}
              </div>
            </button>

            <div
              className={`bg-[#0a0f18]/86 border border-white/12 rounded-sm font-mono-tabular flex items-center gap-1.5 whitespace-nowrap ${
                mobileControls ? 'px-2 py-0.5' : 'px-2 py-1'
              }`}
            >
              <span
                className={`font-extrabold text-emerald-400 ${
                  mobileControls ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                }`}
              >
                ${hud.money.toLocaleString('es-ES')}
              </span>
              {hud.combo > 1 && (
                <span className="text-[9.5px] font-bold text-amber-400">x{hud.combo}</span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Center: Scoreboard Bar + Mode Status + Compact Banners */}
        <div className="flex-1 min-w-0 flex flex-col items-center gap-1">
          {hud.mode === 'botin' && hud.ctf ? (
            <div className="flex flex-col items-center gap-0.5 max-w-full">
              <div className="flex items-center bg-[#0a0f18]/92 border border-white/15 rounded-sm font-mono-tabular overflow-hidden">
                <div className="px-2 sm:px-2.5 py-0.5 sm:py-1 bg-sky-500/18 border-r border-white/10 flex items-center gap-1">
                  <Flag className="w-3 h-3 text-sky-400" />
                  <span className="hidden lg:inline text-[11px] font-bold text-sky-300">
                    {hud.ctf.ctFlagStatus === 'base'
                      ? 'Base'
                      : hud.ctf.ctFlagStatus === 'dropped'
                      ? 'Caída'
                      : hud.ctf.ctFlagHolder ?? 'Tomada'}
                  </span>
                  <span className="text-xs sm:text-base font-bold text-white">{hud.ctf.ctCaptures}</span>
                </div>
                <div className="px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] font-semibold text-slate-300 whitespace-nowrap">
                  BOTÍN · {hud.ctf.maxCaptures}
                </div>
                <div className="px-2 sm:px-2.5 py-0.5 sm:py-1 bg-rose-500/18 border-l border-white/10 flex items-center gap-1">
                  <span className="text-xs sm:text-base font-bold text-white">{hud.ctf.tCaptures}</span>
                  <span className="hidden lg:inline text-[11px] font-bold text-rose-300">
                    {hud.ctf.tFlagStatus === 'base'
                      ? 'Base'
                      : hud.ctf.tFlagStatus === 'dropped'
                      ? 'Caído'
                      : hud.ctf.tFlagHolder ?? 'Robado'}
                  </span>
                  <Flag className="w-3 h-3 text-rose-400" />
                </div>
              </div>
              {hud.ctf.playerCarryingFlag && (
                <div
                  className={`px-2 py-0.5 text-[10px] font-bold tracking-wide rounded-xs whitespace-nowrap ${
                    hud.playerTeam === 't'
                      ? 'bg-rose-500 text-white'
                      : 'bg-sky-500 text-slate-950'
                  }`}
                >
                  {hud.playerTeam === 't'
                    ? 'ESCAPA CON EL BOTÍN A TU GUARIDA'
                    : 'LLEVA EL BOTÍN A LA BASE POLICIAL'}
                </div>
              )}
              {hud.ctf.respawnTimer > 0 && (
                <div className="px-2 py-0.5 text-[10px] font-mono-tabular font-bold text-amber-300 bg-[#0a0f18]/92 border border-amber-400/40 rounded-xs">
                  Reapareciendo {hud.ctf.respawnTimer.toFixed(1)}s
                </div>
              )}
            </div>
          ) : hud.mode === 'ciudad' ? (
            <div className="flex flex-col items-center gap-0.5 max-w-full">
              <div className="flex items-center bg-[#0a0f18]/92 border border-white/15 rounded-sm font-mono-tabular overflow-hidden max-w-full">
                <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 bg-sky-500/15 border-r border-white/10 flex items-center gap-1">
                  <span className="text-[9px] sm:text-[11px] font-bold text-sky-400">POL</span>
                  <span className="text-[11px] sm:text-sm font-bold text-white">{hud.ctAlive}</span>
                </div>
                <div className="px-1.5 sm:px-3 py-0.5 sm:py-1 text-[9px] sm:text-[11px] font-semibold text-slate-200 whitespace-nowrap flex items-center gap-1">
                  <span className="text-sky-300 font-bold">CIUDAD</span>
                  <span className="hidden md:inline text-slate-400">
                    · {hud.ctAlive + hud.tAlive}/{hud.maxPlayers}J
                  </span>
                  <span className="hidden min-[460px]:inline text-amber-300 font-bold">
                    · ${hud.heistBankTotal.toLocaleString('es-ES')}
                  </span>
                </div>
                <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 bg-rose-500/15 border-l border-white/10 flex items-center gap-1">
                  <span className="text-[11px] sm:text-sm font-bold text-white">{hud.tAlive}</span>
                  <span className="text-[9px] sm:text-[11px] font-bold text-rose-400">LAD</span>
                </div>
              </div>
              {hud.playerTeam === 't' ? (
                <div
                  className={`px-1.5 sm:px-2 py-0.5 text-[8.5px] sm:text-[10px] font-mono-tabular font-bold rounded-xs border whitespace-nowrap max-w-full truncate ${
                    hud.playerCriminalPhase === 'robber'
                      ? 'bg-red-950/92 border-red-400/80 text-red-200'
                      : 'bg-slate-900/92 border-white/60 text-white'
                  }`}
                >
                  {hud.playerCriminalPhase === 'robber'
                    ? `LADRÓN · SE BUSCA (${Math.ceil(hud.wantedCooldown)}s)`
                    : 'CIVIL · ENCUBIERTO'}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 px-2 py-0.5 text-[9px] font-mono-tabular text-slate-200 bg-[#0a0f18]/88 border border-white/12 rounded-xs whitespace-nowrap">
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-white border border-slate-900" />
                    Civil
                  </span>
                  <span className="flex items-center gap-1 text-red-300">
                    <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
                    Ladrón
                  </span>
                </div>
              )}
              {hud.openWorldRespawnTimer > 0 && (
                <div className="px-2 py-0.5 text-[10px] font-mono-tabular font-bold text-amber-300 bg-[#0a0f18]/92 border border-amber-400/40 rounded-xs">
                  Reapareciendo en base {hud.openWorldRespawnTimer.toFixed(1)}s
                </div>
              )}
              {hud.nearbyHeist?.isRobbedAlert && (
                <div className="px-2 py-0.5 text-[10px] font-mono-tabular font-bold text-rose-200 bg-rose-950/90 border border-rose-400/60 rounded-xs whitespace-nowrap">
                  ATRACO EN CURSO: {hud.nearbyHeist.name}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-0.5 max-w-full">
              <div className="flex items-center bg-[#0a0f18]/90 border border-white/15 rounded-sm font-mono-tabular overflow-hidden">
                <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 bg-sky-500/15 border-r border-white/10 flex items-center gap-1">
                  <span className="text-[10px] sm:text-[11px] font-bold text-sky-400">POL</span>
                  <span className="hidden lg:inline text-xs text-slate-300">{hud.ctAlive}v</span>
                  <span className="text-xs sm:text-base font-bold text-white">{hud.ctScore}</span>
                </div>
                <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[9px] sm:text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                  ATRACO C4 · R{hud.round}/{hud.maxRounds}
                </div>
                <div className="px-1.5 sm:px-2.5 py-0.5 sm:py-1 bg-rose-500/15 border-l border-white/10 flex items-center gap-1">
                  <span className="text-xs sm:text-base font-bold text-white">{hud.tScore}</span>
                  <span className="hidden lg:inline text-xs text-slate-300">{hud.tAlive}v</span>
                  <span className="text-[10px] sm:text-[11px] font-bold text-rose-400">LAD</span>
                </div>
              </div>

              {/* Heist Bomb C4 Status Strip */}
              {hud.mode === 'atraco' && hud.bomb && (
                <div
                  className={`px-2 py-0.5 rounded-sm border font-mono-tabular text-[9px] sm:text-[11px] flex items-center gap-1.5 shadow max-w-[230px] sm:max-w-none truncate ${
                    hud.bomb.status === 'planted'
                      ? 'bg-red-950/90 border-red-400/80 text-red-100'
                      : hud.bomb.status === 'defused'
                      ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200'
                      : hud.bomb.status === 'exploded'
                      ? 'bg-orange-950/90 border-orange-400/80 text-orange-200'
                      : 'bg-[#0a0f18]/92 border-amber-400/40 text-amber-200'
                  }`}
                >
                  <Bomb
                    className={`w-3 h-3 shrink-0 ${
                      hud.bomb.status === 'planted' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  />
                  {hud.bomb.status === 'planted' ? (
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold">
                        C4 {hud.bomb.site === 'A' ? hud.bomb.siteALabel : hud.bomb.siteBLabel}
                      </span>
                      <div className="w-12 sm:w-20 h-1.5 bg-black/50 rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-red-500 transition-all duration-100"
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(100, (hud.bomb.timer / Math.max(1, hud.bomb.maxTimer)) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="font-bold text-red-300">{hud.bomb.timer.toFixed(1)}s</span>
                    </div>
                  ) : hud.bomb.status === 'carrying' ? (
                    <span className="truncate">
                      C4 ({hud.bomb.carrierName ?? 'LAD'}) · {hud.bomb.siteALabel}/{hud.bomb.siteBLabel}
                    </span>
                  ) : hud.bomb.status === 'dropped' ? (
                    <span>C4 CAÍDA</span>
                  ) : hud.bomb.status === 'defused' ? (
                    <span className="font-bold">C4 DESACTIVADA</span>
                  ) : (
                    <span className="font-bold">C4 DETONADA</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Round Callout Banner (compact on mobile/short height) */}
          {hud.roundBanner && (
            <div
              className={`bg-[#0a0f18]/92 border border-amber-500/45 rounded-sm text-center ${
                mobileControls ? 'px-2.5 py-0.5' : 'px-5 py-1.5'
              }`}
            >
              <div
                className={`font-display font-bold tracking-wider text-amber-400 whitespace-nowrap ${
                  mobileControls ? 'text-[11px]' : 'text-sm md:text-base'
                }`}
              >
                {hud.roundBanner}
              </div>
              {hud.roundSubBanner && (
                <div
                  className={`text-slate-200 whitespace-nowrap ${
                    mobileControls ? 'text-[9px]' : 'text-xs mt-0.5'
                  }`}
                >
                  {hud.roundSubBanner}
                </div>
              )}
            </div>
          )}

          {/* Stylized Kill Callout Banner */}
          {hud.killCallout && !hud.shopOpen && (
            <div
              className={`rounded-sm border text-center shadow-lg ${
                mobileControls ? 'px-2.5 py-0.5' : 'px-4 py-1'
              } ${
                hud.killCallout.tone === 'tnt'
                  ? 'bg-orange-950/90 border-orange-400 text-orange-200'
                  : hud.killCallout.tone === 'streak'
                  ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                  : hud.killCallout.tone === 'head'
                  ? 'bg-yellow-950/90 border-yellow-400 text-yellow-200'
                  : 'bg-cyan-950/90 border-cyan-400 text-cyan-200'
              }`}
            >
              <div className="font-display text-xs font-bold tracking-wider uppercase">
                {hud.killCallout.title}
              </div>
              <div className="text-[10px] font-mono-tabular opacity-90">{hud.killCallout.sub}</div>
            </div>
          )}
        </div>

        {/* Top-Right: Simplified (Tienda + Kill Feed; Pause & extra buttons moved into Map Menu) */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            {mobileControls && (
              <button
                type="button"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onToggleScoreboard}
                aria-label="Marcador"
                className={`pointer-events-auto touch-none p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center border rounded-sm cursor-pointer ${
                  hud.showScoreboard
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                    : 'bg-[#0a0f18]/88 border-white/15 text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onTouchStart={(e) => {
                if (mobileControls) e.stopPropagation();
              }}
              onPointerDown={(e) => {
                if (mobileControls) e.stopPropagation();
              }}
              onClick={onToggleShop}
              aria-label="Abrir tienda"
              className={`pointer-events-auto touch-none flex items-center gap-1 bg-[#0a0f18]/88 border border-emerald-400/45 rounded-sm font-bold text-emerald-300 hover:border-emerald-300 cursor-pointer whitespace-nowrap ${
                mobileControls
                  ? 'px-2.5 py-1.5 min-h-[32px] text-[10.5px]'
                  : 'px-2.5 py-1.5 gap-1.5 text-xs'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden min-[380px]:inline">Tienda</span>
              {!mobileControls && (
                <span className="hidden sm:inline text-[10px] text-emerald-400/80 font-mono-tabular">[B]</span>
              )}
            </button>
          </div>

          {/* Kill Feed */}
          <div className="flex flex-col items-end gap-0.5">
            {visibleKillFeed.map((item) => {
              const killerColor =
                item.killerTeam === 'ct'
                  ? 'text-sky-400'
                  : item.killerTeam === 't'
                  ? 'text-rose-400'
                  : 'text-amber-400';
              const victimColor =
                item.victimTeam === 'ct'
                  ? 'text-sky-400'
                  : item.victimTeam === 't'
                  ? 'text-rose-400'
                  : 'text-amber-400';
              return (
                <div
                  key={item.id}
                  className={`px-1.5 py-0.5 font-medium bg-[#0a0f18]/88 border border-white/10 rounded-sm whitespace-nowrap font-mono-tabular flex items-center gap-1 ${
                    mobileControls ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                  }`}
                >
                  <span className={killerColor}>
                    {item.killerClan ? `[${item.killerClan}] ` : ''}
                    {item.killer}
                  </span>
                  {item.weaponId ? (
                    <WeaponIcon id={item.weaponId} className="w-5 h-2.5 text-slate-200 shrink-0" />
                  ) : (
                    <span className="text-slate-400 text-[9px]">[{item.weapon}]</span>
                  )}
                  {item.isHeadshot && <span className="text-amber-300 font-bold text-[9px]">HS</span>}
                  <span className={victimColor}>
                    {item.victimClan ? `[${item.victimClan}] ` : ''}
                    {item.victim}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Defuse C4 [E] + Wire-Cutting Minigame */}
      {hud.mode === 'atraco' && hud.bomb && (hud.bomb.canDefuse || hud.bomb.isDefusing) && !hud.shopOpen && !hud.activeVehicle && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 px-4 py-2 bg-[#0a0f18]/94 border border-emerald-400/75 rounded-sm shadow-xl z-20 ${
            mobileControls ? 'bottom-12' : 'bottom-32'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-emerald-300 font-mono-tabular whitespace-nowrap">
            <Bomb className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {hud.bomb.isDefusing
                ? `CORTANDO CABLES... ${Math.round(hud.bomb.defuseProgress * 100)}%`
                : 'MANTÉN [E] PARA DESACTIVAR C4'}
            </span>
          </div>
          <div className="w-48 h-1.5 bg-slate-800 rounded-xs overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-75"
              style={{ width: `${Math.round(hud.bomb.defuseProgress * 100)}%` }}
            />
          </div>
          {hud.bomb.isDefusing && !hud.bomb.defuseWireBoosted && (
            <div className="flex items-center gap-1.5 pt-0.5 pointer-events-auto">
              {WIRE_LABELS.map((w) => {
                const isTarget = hud.bomb?.defuseWireTarget === w.idx;
                return (
                  <button
                    key={w.idx}
                    type="button"
                    onClick={() => onCutWire?.(w.idx)}
                    className={`px-2 py-0.5 text-[10px] font-mono-tabular font-bold border rounded-xs cursor-pointer transition ${
                      w.colorClass
                    } ${isTarget ? 'ring-2 ring-white animate-pulse' : 'opacity-70'}`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {hud.mode === 'atraco' && hud.bomb && (hud.bomb.canPlant || hud.bomb.isPlanting) && !hud.shopOpen && !hud.activeVehicle && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 px-4 py-1.5 bg-[#0a0f18]/94 border border-rose-400/80 rounded-sm shadow-xl z-20 ${
            mobileControls ? 'bottom-12' : 'bottom-32'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-rose-300 font-mono-tabular whitespace-nowrap">
            <Bomb className="w-3.5 h-3.5 text-rose-400" />
            <span>
              {hud.bomb.isPlanting
                ? `PLANTANDO C4... ${Math.round((hud.bomb.plantProgress ?? 0) * 100)}%`
                : mobileControls
                ? 'PULSA PLANTAR C4'
                : hud.c4Equipped
                ? 'MANTÉN [E] O CLIC IZQ PARA PLANTAR C4'
                : 'ZONA DE BOMBA — MANTÉN [E] O [5] PARA PLANTAR'}
            </span>
          </div>
          <div className="w-44 h-1.5 bg-slate-800 rounded-xs overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-75"
              style={{ width: `${Math.round((hud.bomb.plantProgress ?? 0) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Nearby Heist Spot Prompt & Progress */}
      {hud.nearbyHeist &&
        (hud.nearbyHeist.canRob || hud.nearbyHeist.canSecure) &&
        !hud.activeVehicle &&
        !hud.shopOpen &&
        !hud.safeCrack?.active && (
          <div
            className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 px-4 py-1.5 bg-[#0a0f18]/94 border rounded-sm shadow-xl z-20 ${
              hud.nearbyHeist.canRob ? 'border-amber-400/80' : 'border-sky-400/80'
            } ${mobileControls ? 'bottom-14' : 'bottom-28'}`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide font-mono-tabular whitespace-nowrap">
              {hud.nearbyHeist.canRob ? (
                <>
                  <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-200">
                    {hud.nearbyHeist.isRobbing
                      ? `ROBANDO ${hud.nearbyHeist.name}... ${Math.round(hud.nearbyHeist.progress * 100)}%`
                      : hud.nearbyHeist.id === 'banco_hall'
                      ? `${mobileControls ? 'PULSA ROBAR · ' : '[E] '}FORZAR CAJA FUERTE (+$${hud.nearbyHeist.reward.toLocaleString('es-ES')})`
                      : `[E] ROBAR ${hud.nearbyHeist.name} (+$${hud.nearbyHeist.reward.toLocaleString('es-ES')})`}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                  <span className="text-sky-200">[E] ASEGURAR {hud.nearbyHeist.name}</span>
                </>
              )}
            </div>
            {hud.nearbyHeist.progress > 0 && (
              <div className="w-44 h-1.5 bg-slate-800 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round(hud.nearbyHeist.progress * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

      {/* Building Elevator Call Prompt & Multi-Floor Control Panel */}
      {hud.nearbyElevator &&
        !hud.activeVehicle &&
        !hud.shopOpen &&
        !hud.safeCrack?.active &&
        !(hud.nearbyHeist && (hud.nearbyHeist.canRob || hud.nearbyHeist.canSecure)) && (() => {
          const ev = hud.nearbyElevator;
          const curLabel = ev.floors[ev.currentFloor]?.label ?? 'PB';
          const needsCall = !ev.inside && ev.currentFloor !== ev.playerFloor;
          return (
            <div
              className={`fixed left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 px-3.5 py-2 bg-[#0a101b]/95 border border-sky-400/70 rounded-sm shadow-2xl pointer-events-auto ${
                mobileControls ? 'bottom-16 max-w-[92vw]' : 'bottom-28'
              }`}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide font-mono-tabular whitespace-nowrap">
                <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="text-sky-100 uppercase">{ev.buildingName}</span>
                <span className="px-1.5 py-0.5 rounded-xs bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px]">
                  {ev.moving ? `→ ${ev.floors[ev.targetFloor]?.label ?? ''}` : curLabel}
                </span>
              </div>

              {ev.inside ? (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {ev.floors.map((fl) => {
                      const isCurrent = fl.index === ev.currentFloor;
                      const isTarget = ev.moving && fl.index === ev.targetFloor;
                      return (
                        <button
                          key={fl.index}
                          type="button"
                          onClick={() => onSelectElevatorFloor?.(ev.elevatorId, fl.index)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-xs border text-[11px] font-bold font-mono-tabular transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-sky-400 text-slate-950 border-sky-200'
                              : isTarget
                              ? 'bg-amber-400/25 text-amber-200 border-amber-400'
                              : 'bg-slate-800/90 text-slate-100 border-slate-600/80 hover:bg-slate-700 hover:border-sky-400'
                          }`}
                        >
                          <span>{fl.label}</span>
                          {fl.hasHeist && (
                            <span
                              className={`text-[10px] font-extrabold ${
                                isCurrent ? 'text-amber-900' : 'text-amber-400'
                              }`}
                            >
                              $
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {!mobileControls && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-300 font-mono-tabular">
                      <ArrowUpDown className="w-3 h-3 text-sky-400" />
                      <span>[E] SUBIR PISO · [Q] BAJAR PISO</span>
                    </div>
                  )}
                </>
              ) : needsCall ? (
                <button
                  type="button"
                  onClick={() => onSelectElevatorFloor?.(ev.elevatorId, ev.playerFloor)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xs bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] tracking-wide font-mono-tabular cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>
                    {mobileControls ? 'LLAMAR ELEVADOR' : `[E] LLAMAR ELEVADOR (EN ${curLabel})`}
                  </span>
                </button>
              ) : (
                <div className="text-[10px] text-emerald-300 font-mono-tabular font-semibold">
                  PUERTAS ABIERTAS · ENTRA AL ELEVADOR PARA ELEGIR PISO
                </div>
              )}
            </div>
          );
        })()}

      {/* Lobby Safe Rotary Combination Minigame Overlay */}
      {hud.safeCrack?.active && !hud.shopOpen && (() => {
        const sc = hud.safeCrack;
        const dialDeg = -(sc.dialValue / 100) * 360;
        const proxPct = Math.round(Math.max(0, Math.min(1, sc.proximity)) * 100);
        const statusMeta =
          sc.feedback === 'pin_locked'
            ? { label: 'PIN FIJADO', badgeClass: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200' }
            : sc.feedback === 'miss'
            ? { label: 'FALLO · REAJUSTA', badgeClass: 'bg-rose-500/20 border-rose-400/70 text-rose-200' }
            : sc.inSweetSpot || sc.feedback === 'sweet'
            ? { label: '¡CLIC DETECTADO! ENCAJA', badgeClass: 'bg-emerald-500/25 border-emerald-400 text-emerald-200' }
            : sc.feedback === 'near'
            ? { label: 'MUY CERCA DEL CLIC', badgeClass: 'bg-amber-500/20 border-amber-400/75 text-amber-200' }
            : { label: 'BUSCANDO CLIC ACÚSTICO', badgeClass: 'bg-white/[0.05] border-white/15 text-slate-300' };

        const handleDialDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          safeDialDragRef.current = {
            active: true,
            lastAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore capture error
          }
        };

        const handleDialDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
          if (!safeDialDragRef.current.active) return;
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const nextAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
          let diff = nextAngle - safeDialDragRef.current.lastAngle;
          if (diff > Math.PI) diff -= Math.PI * 2;
          if (diff < -Math.PI) diff += Math.PI * 2;
          const stepDelta = (-diff / (Math.PI * 2)) * 100;
          if (Math.abs(stepDelta) >= 0.45) {
            safeDialDragRef.current.lastAngle = nextAngle;
            onTurnSafeDial?.(Math.round(stepDelta));
          }
        };

        const handleDialDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
          if (!safeDialDragRef.current.active) return;
          safeDialDragRef.current.active = false;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        };

        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`fixed z-30 pointer-events-auto select-none bg-[#090d14]/94 backdrop-blur-md border border-amber-400/45 rounded-sm shadow-2xl p-3 sm:p-3.5 ${
              mobileControls
                ? 'bottom-3 left-1/2 -translate-x-1/2 w-[min(94vw,340px)]'
                : 'bottom-28 right-4 sm:right-6 w-[328px]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5 min-w-0">
                {sc.inSweetSpot ? (
                  <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold tracking-wider text-white truncate">
                    CAJA FUERTE · SÓTANO
                  </div>
                  <div className="text-[10px] font-mono-tabular text-amber-300/90">
                    BOTÍN +${sc.reward.toLocaleString('es-ES')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCancelSafeCrack?.()}
                aria-label="Cerrar caja fuerte"
                className="p-1.5 rounded-xs border border-white/15 bg-white/[0.04] text-slate-300 hover:text-white hover:border-rose-400/60 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3 Tumbler Pins */}
            <div className="grid grid-cols-3 gap-1.5 my-2.5 font-mono-tabular text-[10px] font-bold">
              {Array.from({ length: sc.totalStages }).map((_, i) => {
                const locked = i < sc.unlockedPins.length;
                const current = i === sc.stage;
                const pinValue = locked ? String(sc.unlockedPins[i]).padStart(2, '0') : null;
                return (
                  <div
                    key={i}
                    className={`px-2 py-1 rounded-xs border flex items-center justify-between ${
                      locked
                        ? 'bg-emerald-500/20 border-emerald-400/75 text-emerald-200'
                        : current
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-500'
                    }`}
                  >
                    <span>PIN {i + 1}</span>
                    <span>{pinValue ?? (current ? 'ACT' : '--')}</span>
                  </div>
                );
              })}
            </div>

            {/* Interactive Combination Dial */}
            <div className="flex items-center gap-3 my-2">
              <div
                onPointerDown={handleDialDragStart}
                onPointerMove={handleDialDragMove}
                onPointerUp={handleDialDragEnd}
                onPointerCancel={handleDialDragEnd}
                onWheel={(e) => {
                  e.stopPropagation();
                  onTurnSafeDial?.(e.deltaY > 0 ? 1 : -1);
                }}
                className="relative w-32 h-32 shrink-0 touch-none cursor-grab active:cursor-grabbing"
                title="Arrastra el dial o usa A / D"
              >
                <svg viewBox="0 0 160 160" className="w-full h-full">
                  <circle
                    cx="80"
                    cy="80"
                    r="74"
                    fill="#0d131d"
                    stroke={sc.inSweetSpot ? '#34D399' : '#D97706'}
                    strokeWidth={sc.inSweetSpot ? '3' : '2'}
                  />
                  <g transform={`rotate(${dialDeg} 80 80)`}>
                    <circle cx="80" cy="80" r="66" fill="#111927" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                    {Array.from({ length: 50 }).map((_, idx) => {
                      const val = idx * 2;
                      const rad = ((val / 100) * Math.PI * 2) - Math.PI / 2;
                      const isMajor = val % 10 === 0;
                      const rOut = 65;
                      const rIn = isMajor ? 53 : 59;
                      const x1 = 80 + Math.cos(rad) * rIn;
                      const y1 = 80 + Math.sin(rad) * rIn;
                      const x2 = 80 + Math.cos(rad) * rOut;
                      const y2 = 80 + Math.sin(rad) * rOut;
                      const tx = 80 + Math.cos(rad) * 44;
                      const ty = 80 + Math.sin(rad) * 44;
                      return (
                        <g key={val}>
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={isMajor ? '#FBBF24' : 'rgba(148,163,184,0.55)'}
                            strokeWidth={isMajor ? '1.6' : '0.9'}
                          />
                          {isMajor && (
                            <text
                              x={tx}
                              y={ty + 2.5}
                              textAnchor="middle"
                              fontSize="7"
                              fontWeight="700"
                              fill="#E2E8F0"
                              transform={`rotate(${(val / 100) * 360} ${tx} ${ty})`}
                            >
                              {val}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                  {/* Fixed Top Index Needle */}
                  <polygon points="80,10 75,2 85,2" fill={sc.inSweetSpot ? '#34D399' : '#F59E0B'} />
                  <circle
                    cx="80"
                    cy="80"
                    r="24"
                    fill="#182232"
                    stroke={sc.inSweetSpot ? '#34D399' : 'rgba(245,158,11,0.55)'}
                    strokeWidth="2"
                  />
                  <text
                    x="80"
                    y="85"
                    textAnchor="middle"
                    fontSize="16"
                    fontWeight="900"
                    fill={sc.inSweetSpot ? '#6EE7B7' : '#F8FAFC'}
                    className="font-mono-tabular"
                  >
                    {String(sc.dialValue).padStart(2, '0')}
                  </text>
                </svg>
              </div>

              {/* Acoustic Probe Meter & Status */}
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <div className={`px-2 py-1 border rounded-xs text-[10px] font-bold font-mono-tabular text-center ${statusMeta.badgeClass}`}>
                  {statusMeta.label}
                </div>

                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 mb-1">
                    <span>SONDA ACÚSTICA</span>
                    <span className={sc.inSweetSpot ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                      {proxPct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-800 border border-white/10 rounded-xs overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        sc.inSweetSpot
                          ? 'bg-emerald-400'
                          : sc.proximity > 0.72
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                      }`}
                      style={{ width: `${proxPct}%` }}
                    />
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 leading-snug">
                  Gira hasta oír el clic agudo y fija el perno.
                </div>
              </div>
            </div>

            {/* Tactile Dial & Pin Lock Buttons */}
            <div className="grid grid-cols-[repeat(2,minmax(0,1fr))_1.55fr_repeat(2,minmax(0,1fr))] gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => onTurnSafeDial?.(-5)}
                className="min-h-[40px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 rounded-xs text-[11px] font-bold font-mono-tabular text-slate-200 flex items-center justify-center gap-0.5 cursor-pointer touch-none"
              >
                <RotateCcw className="w-3 h-3" />5
              </button>
              <button
                type="button"
                onClick={() => onTurnSafeDial?.(-1)}
                className="min-h-[40px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 rounded-xs text-xs font-bold font-mono-tabular text-slate-200 cursor-pointer touch-none"
              >
                -1
              </button>
              <button
                type="button"
                onClick={() => onAttemptSafePin?.()}
                className={`min-h-[40px] px-2 rounded-xs border text-[11px] font-bold tracking-wide cursor-pointer touch-none transition ${
                  sc.inSweetSpot
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950 shadow-lg'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-amber-200'
                }`}
              >
                ENCAJAR
              </button>
              <button
                type="button"
                onClick={() => onTurnSafeDial?.(1)}
                className="min-h-[40px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 rounded-xs text-xs font-bold font-mono-tabular text-slate-200 cursor-pointer touch-none"
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => onTurnSafeDial?.(5)}
                className="min-h-[40px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 rounded-xs text-[11px] font-bold font-mono-tabular text-slate-200 flex items-center justify-center gap-0.5 cursor-pointer touch-none"
              >
                +5<RotateCw className="w-3 h-3" />
              </button>
            </div>

            {!mobileControls && (
              <div className="mt-2 pt-1.5 border-t border-white/10 text-[10px] font-mono-tabular text-slate-400 text-center">
                [A/D] o [Rueda] Girar · [Espacio/E] Encajar · [Esc] Salir
              </div>
            )}
          </div>
        );
      })()}

      {/* Nearby Vehicle Enter Prompt */}
      {hud.nearbyVehiclePrompt && !hud.activeVehicle && !hud.shopOpen && !mobileControls && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1 bg-[#0a0f18]/92 border border-sky-400/60 rounded-sm text-[11px] font-bold text-sky-200 font-mono-tabular whitespace-nowrap">
          {hud.nearbyVehiclePrompt.kind === 'police_heli' ||
          hud.nearbyVehiclePrompt.kind === 'police_plane' ? (
            <Plane className="w-3.5 h-3.5 text-sky-400" />
          ) : ['moto_sport', 'moto_police', 'moto_chopper', 'moto_dirt', 'moto_cruiser'].includes(
              hud.nearbyVehiclePrompt.kind
            ) ? (
            <Zap className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Car className="w-3.5 h-3.5 text-sky-400" />
          )}
          <span>
            {hud.nearbyVehiclePrompt.asPassenger
              ? `Pulsa [F] para subir de PASAJERO a ${hud.nearbyVehiclePrompt.label} (${hud.nearbyVehiclePrompt.occupiedSeats ?? 1}/${hud.nearbyVehiclePrompt.maxSeats ?? 4})`
              : ['moto_sport', 'moto_police', 'moto_chopper', 'moto_dirt', 'moto_cruiser'].includes(
                  hud.nearbyVehiclePrompt.kind
                )
              ? `Pulsa [F] para montar la ${hud.nearbyVehiclePrompt.label}`
              : `Pulsa [F] para subir a ${hud.nearbyVehiclePrompt.label}${
                  (hud.nearbyVehiclePrompt.maxSeats ?? 1) > 1
                    ? ` (${hud.nearbyVehiclePrompt.occupiedSeats ?? 0}/${hud.nearbyVehiclePrompt.maxSeats})`
                    : ''
                }`}
          </span>
        </div>
      )}

      {/* Minimal Vehicle Speedometer / Passenger Drive-by HUD */}
      {hud.activeVehicle && !hud.shopOpen && (
        mobileControls && !hud.activeVehicle.isDriver ? (
          /* Ultra-compact single-row mobile passenger indicator cleanly above HP & weapon stack */
          <div className="fixed bottom-[88px] max-sm:[@media(min-height:500px)]:bottom-[212px] left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 bg-[#090d14]/90 border border-amber-400/55 rounded-sm shadow-lg font-mono-tabular flex items-center gap-2 text-[10px] whitespace-nowrap">
            <span className="font-bold text-amber-300">
              PASAJERO #{hud.activeVehicle.seatIndex + 1}
            </span>
            <span className="text-slate-300 flex items-center gap-0.5">
              <Users className="w-2.5 h-2.5 text-sky-400" />
              {hud.activeVehicle.occupiedSeats}/{hud.activeVehicle.seats}
            </span>
            <span className="text-white font-extrabold">
              {hud.activeVehicle.speedKmh} <span className="text-sky-400 text-[8.5px]">KM/H</span>
            </span>
          </div>
        ) : (
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-20 bg-[#090d14]/88 border rounded-sm shadow-xl font-mono-tabular flex flex-col items-center gap-0.5 sm:gap-1 ${
              hud.activeVehicle.isDriver ? 'border-white/15' : 'border-amber-400/55'
            } ${
              mobileControls
                ? 'bottom-2 px-2.5 py-1 min-w-[112px] max-w-[146px]'
                : 'bottom-4 px-4 py-2 min-w-[205px]'
            }`}
          >
            <div className="flex items-center justify-between w-full gap-2 text-[8.5px] sm:text-[9px] font-bold">
              <span className={hud.activeVehicle.isDriver ? 'text-sky-300' : 'text-amber-300'}>
                {hud.activeVehicle.isDriver
                  ? mobileControls
                    ? 'COND'
                    : 'CONDUCTOR'
                  : `PASAJERO #${hud.activeVehicle.seatIndex + 1}`}
              </span>
              {hud.activeVehicle.seats > 1 && (
                <span className="text-slate-300 flex items-center gap-0.5">
                  <Users className="w-2.5 h-2.5 text-sky-400" />
                  {hud.activeVehicle.occupiedSeats}/{hud.activeVehicle.seats}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1">
              <span
                className={`font-black tracking-tight text-white leading-none ${
                  mobileControls ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                {hud.activeVehicle.speedKmh}
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-sky-400">KM/H</span>
              {hud.activeVehicle.isAircraft && (
                <span className="text-[9px] sm:text-[10px] font-bold text-amber-300 ml-0.5">
                  {hud.activeVehicle.altitude}m
                </span>
              )}
            </div>
            <div className="w-full h-1 bg-slate-800 rounded-xs overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.activeVehicle.isDriver ? 'bg-sky-400' : 'bg-amber-400'
                }`}
                style={{ width: `${Math.min(100, (hud.activeVehicle.speedKmh / 160) * 100)}%` }}
              />
            </div>
            {!hud.activeVehicle.isDriver ? (
              <div className="text-[9px] font-bold text-amber-200 text-center whitespace-nowrap">
                DISPARA POR VENTANA · [C] VOLANTE · [F] BAJAR
              </div>
            ) : (
              <>
                {!hud.activeVehicle.ignition.engineOn && (
                  <div className="w-full mt-0.5">
                    {hud.activeVehicle.ignition.cranking ? (
                      <div className="relative h-2 bg-slate-800 rounded-xs overflow-hidden border border-white/10">
                        <div
                          className="absolute inset-y-0 bg-emerald-500/65"
                          style={{
                            left: `${hud.activeVehicle.ignition.zoneStart * 100}%`,
                            width: `${(hud.activeVehicle.ignition.zoneEnd - hud.activeVehicle.ignition.zoneStart) * 100}%`,
                          }}
                        />
                        <div
                          className="absolute inset-y-0 w-0.5 bg-white"
                          style={{ left: `${hud.activeVehicle.ignition.needle * 100}%` }}
                        />
                      </div>
                    ) : (
                      <div className="text-[8.5px] sm:text-[9px] text-amber-300 font-bold text-center whitespace-nowrap">
                        {hud.activeVehicle.fuelPct <= 0
                          ? 'SIN COMBUSTIBLE'
                          : mobileControls
                          ? 'PULSA ARRANCAR'
                          : 'MANTÉN [I] PARA ARRANCAR'}
                      </div>
                    )}
                  </div>
                )}
                {hud.activeVehicle.refuel?.canRefuel && hud.activeVehicle.fuelPct < 100 && (
                  <div className="text-[8.5px] sm:text-[9px] font-bold text-emerald-300 whitespace-nowrap">
                    {mobileControls ? 'MANTÉN REPOSTAR' : 'MANTÉN [G] REPOSTAR'}
                  </div>
                )}
              </>
            )}
          </div>
        )
      )}

      {/* Pointer Lock / Free-Cursor Hint docked cleanly at bottom-center (Desktop only) */}
      {!hud.pointerLocked && !hud.shopOpen && !hud.safeCrack?.active && !mobileControls && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto ${
            hud.activeVehicle ? 'bottom-24' : 'bottom-4'
          }`}
        >
          {hud.pointerLockFailed ? (
            <div className="px-3 py-1 text-[11px] font-medium text-slate-200 bg-[#0b1019]/90 border border-white/15 rounded-sm whitespace-nowrap">
              Cursor libre · Arrastra para apuntar
            </div>
          ) : (
            <button
              type="button"
              onClick={onLockPointer}
              className="px-3 py-1 text-[11px] font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-sm shadow cursor-pointer whitespace-nowrap"
            >
              Clic para bloquear ratón
            </button>
          )}
        </div>
      )}

      {/* TAB Scoreboard Overlay */}
      {hud.showScoreboard && (
        <div className="fixed inset-0 flex items-center justify-center z-30 p-3 pointer-events-none">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#090d14]/95 border border-white/18 rounded-sm p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-bold text-white tracking-wide truncate">
                  {MAP_CONFIG[hud.mapId].name.toUpperCase()} · MARCADOR
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400 truncate">
                  {hud.roomName} · {hud.ctAlive + hud.tAlive}/{hud.maxPlayers} activos
                </div>
              </div>
              <div className="font-mono-tabular text-[11px] text-amber-400 shrink-0">
                {hud.mode === 'botin' && hud.ctf
                  ? `BOTÍN · POL ${hud.ctf.ctCaptures} - ${hud.ctf.tCaptures} LAD`
                  : hud.mode === 'ciudad'
                  ? `CIUDAD · $${hud.heistBankTotal.toLocaleString('es-ES')}`
                  : `ATRACO C4 · POL ${hud.ctScore} - ${hud.tScore} LAD`}
              </div>
            </div>
            <div className="grid grid-cols-[1fr_56px_64px_60px] text-[10px] font-semibold text-slate-400 pb-1.5 border-b border-white/10">
              <span>JUGADOR</span>
              <span className="text-right">BAJAS</span>
              <span className="text-right">MUERTES</span>
              <span className="text-right">ESTADO</span>
            </div>
            <div className="divide-y divide-white/5 font-mono-tabular text-xs">
              {hud.scoreboard.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-[1fr_56px_64px_60px] py-1 items-center ${
                    row.isPlayer ? 'bg-white/8 px-1.5 -mx-1.5 font-bold' : ''
                  }`}
                >
                  <span
                    className={`truncate flex items-center gap-1.5 ${
                      row.team === 'ct'
                        ? 'text-sky-400'
                        : row.team === 't'
                        ? row.criminalPhase === 'civilian'
                          ? 'text-white'
                          : 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  >
                    <span className="truncate">
                      {row.clanTag ? `[${row.clanTag}] ` : ''}
                      {row.name}
                    </span>
                    {hud.mode === 'ciudad' && row.team === 't' && row.criminalPhase && (
                      <span
                        className={`px-1 py-0.2 text-[9px] font-bold rounded-xs shrink-0 ${
                          row.criminalPhase === 'civilian'
                            ? 'bg-white text-slate-950'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {row.criminalPhase === 'civilian' ? 'CIVIL' : 'LADRÓN'}
                      </span>
                    )}
                  </span>
                  <span className="text-right text-white">{row.kills}</span>
                  <span className="text-right text-slate-300">{row.deaths}</span>
                  <span className={`text-right ${row.alive ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {row.alive ? 'VIVO' : 'CAÍDO'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mobileControls ? (
        !hud.activeVehicle || hud.activeVehicle.canDriveBy ? (
          /* Bottom-Center Mobile Vitals (HP/BL) + Clean Weapon Switcher & Live Ammo */
          <div className="fixed bottom-2.5 max-sm:[@media(min-height:500px)]:bottom-[132px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
            {/* Slim HP & Armor bar cleanly docked above weapon switcher */}
            <div className="w-[168px] sm:w-[196px] px-2 py-1 bg-[#0a0f18]/86 border border-white/14 rounded-sm font-mono-tabular flex items-center gap-2">
              <div className="flex-1 flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[8.5px] leading-none">
                  <span className={hud.health <= 30 ? 'text-red-400 font-bold' : 'text-emerald-300 font-bold'}>
                    HP {hud.health}
                  </span>
                  <span className="text-sky-300 font-bold">BL {hud.armor}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-xs overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-400'}`}
                    style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                  />
                </div>
                <div className="h-1 bg-slate-800 rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-100"
                    style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0a0f18]/88 border border-white/15 rounded-sm pointer-events-auto">
              <div className="flex items-center gap-1">
                {equippedSlots.map((slot) => {
                  const s = WEAPON_SPECS[slot.id];
                  const active = !hud.grenadeEquipped && !hud.c4Equipped && hud.activeWeapon === slot.id;
                  return (
                    <button
                      key={slot.keyLabel}
                      type="button"
                      onTouchStart={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSwitchSlot(slot.slot);
                      }}
                      className={`px-2 py-1.5 text-[9.5px] font-mono-tabular rounded-xs flex items-center gap-1 border touch-none whitespace-nowrap ${
                        active
                          ? 'bg-amber-500/25 text-amber-300 border-amber-400/75'
                          : 'text-slate-300 bg-white/[0.03] border-white/12'
                      }`}
                    >
                      <WeaponIcon id={slot.id} className="w-4 h-2.5 shrink-0" />
                      <span className="hidden sm:inline max-w-[46px] truncate">{s.shortName}</span>
                    </button>
                  );
                })}

                {hud.mode === 'atraco' && hud.bomb?.playerCarryingBomb && (
                  <button
                    type="button"
                    onTouchStart={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSwitchSlot(5);
                    }}
                    className={`touch-none px-2 py-1.5 text-[9.5px] font-mono-tabular font-bold rounded-xs border flex items-center gap-1 whitespace-nowrap ${
                      hud.c4Equipped
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-[#0a0f18]/85 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    <Bomb className="w-3 h-3" />
                    <span>C4</span>
                  </button>
                )}
              </div>

              <div className="pl-2 ml-0.5 border-l border-white/14 font-mono-tabular text-right leading-none shrink-0">
                {hud.c4Equipped ? (
                  <span className="text-[10.5px] font-bold text-rose-400">C4</span>
                ) : hud.grenadeEquipped ? (
                  <span className="text-[10.5px] font-bold text-emerald-300">HE x{hud.grenades}</span>
                ) : activeIsMelee ? (
                  <span className="text-[10.5px] font-bold text-amber-300">MELEE</span>
                ) : (
                  <div className="text-xs font-bold">
                    <span className={weaponState.mag === 0 ? 'text-red-400' : 'text-amber-400'}>
                      {weaponState.mag}
                    </span>
                    <span className="text-[9.5px] text-slate-400">/{weaponState.reserve}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null
      ) : (
        <>
          {/* Desktop Bottom-Left: Health, Kevlar Armor & Mobility */}
          <div className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 w-48 sm:w-56 px-3 py-2 bg-[#0a0f18]/88 border border-white/12 rounded-sm">
            <div className="flex items-center justify-between text-[11px] mb-0.5">
              <div className="flex items-center gap-1 text-sky-400 font-semibold">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 2L4 6v6c0 5.5 3.4 10.6 8 12 4.6-1.4 8-6.5 8-12V6l-8-4z" />
                </svg>
                <span>Blindaje</span>
              </div>
              <span className="font-mono-tabular font-bold text-sky-300">{hud.armor}</span>
            </div>
            <div className="h-1 bg-slate-800 rounded-xs overflow-hidden mb-1.5">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] mb-0.5">
              <div className="flex items-center gap-1 text-slate-200 font-semibold">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-emerald-400">
                  <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z" />
                </svg>
                <span>Salud</span>
              </div>
              <span className={`font-mono-tabular font-bold ${hud.health <= 30 ? 'text-red-400' : 'text-white'}`}>
                {hud.health}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-xs overflow-hidden mb-2">
              <div
                className={`h-full transition-all duration-100 ${hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-400'}`}
                style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
              />
            </div>

            {/* Stance & Grenade */}
            <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
              <div className="text-left shrink-0">
                <div className={`font-semibold ${hud.isCrouching ? 'text-amber-300' : hud.isSliding ? 'text-sky-300' : 'text-slate-300'}`}>
                  {hud.isCrouching ? 'AGACHADO' : hud.isSliding ? 'DESLIZANDO' : 'DE PIE'}
                </div>
              </div>
              <div className="text-right shrink-0 pl-1.5 border-l border-white/10">
                <div
                  className={`flex items-center justify-end gap-1 font-bold ${
                    hud.grenadeEquipped
                      ? 'text-emerald-200 bg-emerald-500/25 px-1.5 py-0.5 rounded-xs border border-emerald-400/70'
                      : hud.grenades > 0
                      ? 'text-emerald-300'
                      : 'text-slate-500'
                  }`}
                >
                  <span>[G]</span>
                  <WeaponIcon id="grenade" className="w-3 h-3" />
                  <span>{hud.grenades}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Bottom-Right: Weapon Readout & Strict 3 Equipped Slots + Utility/C4 */}
          <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 flex flex-col items-end gap-1.5">
            {!hud.grenadeEquipped &&
              !hud.c4Equipped &&
              !activeIsMelee &&
              weaponState.mag <= Math.ceil(spec.magSize * 0.25) &&
              !hud.isReloading &&
              weaponState.reserve > 0 && (
                <div className="px-2 py-0.5 text-[11px] font-semibold text-amber-300 bg-[#0a0f18]/90 border border-amber-500/40 rounded-sm">
                  Pulsa R para recargar
                </div>
              )}

            <div className="px-3 py-2 bg-[#0a0f18]/88 border border-white/12 rounded-sm w-56 sm:w-72">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-10 h-6 sm:w-12 sm:h-6 flex items-center justify-center bg-white/[0.04] border border-white/10 rounded-xs px-1 shrink-0">
                    {hud.c4Equipped ? (
                      <Bomb className="w-5 h-5 text-rose-400" />
                    ) : hud.grenadeEquipped ? (
                      <WeaponIcon id="grenade" className="w-6 h-5 text-emerald-300" />
                    ) : (
                      <WeaponIcon id={hud.activeWeapon} className="w-9 h-5 sm:w-10 sm:h-5 text-amber-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold text-white tracking-wide truncate">
                      {hud.c4Equipped ? 'PAQUETE C4' : hud.grenadeEquipped ? 'GRANADA HE' : spec.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate hidden sm:block">
                      {hud.c4Equipped
                        ? 'Carga explosiva · Mantén E o Clic Izq en A/B'
                        : hud.grenadeEquipped
                        ? 'Clic Izq o G para lanzar · 1-3 cancelar'
                        : spec.subtitle}
                    </div>
                  </div>
                </div>
                <div className="font-mono-tabular text-right shrink-0">
                  {hud.c4Equipped ? (
                    <span className="text-xs sm:text-sm font-bold text-rose-400">C4</span>
                  ) : hud.grenadeEquipped ? (
                    <span className="text-xs sm:text-sm font-bold text-emerald-300">x{hud.grenades}</span>
                  ) : activeIsMelee ? (
                    <span className="text-xs sm:text-sm font-bold text-slate-300">MELEE</span>
                  ) : (
                    <>
                      <span className={`text-xl sm:text-2xl font-bold ${weaponState.mag === 0 ? 'text-red-400' : 'text-amber-400'}`}>
                        {weaponState.mag}
                      </span>
                      <span className="text-xs sm:text-sm text-slate-400 ml-0.5">/{weaponState.reserve}</span>
                    </>
                  )}
                </div>
              </div>

              {hud.medkitEquipped && (hud.medkitHealProgress ?? 0) > 0 && (
                <div className="mt-1.5">
                  <div className="flex justify-between text-[9px] font-mono-tabular text-emerald-300 mb-0.5">
                    <span>VENDANDO BRAZO...</span>
                    <span>{Math.round((hud.medkitHealProgress ?? 0) * 100)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-75"
                      style={{ width: `${Math.round((hud.medkitHealProgress ?? 0) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div
                className={`grid gap-1 mt-2 pt-1.5 border-t border-white/10 pointer-events-auto ${
                  hud.mode === 'atraco' && hud.bomb?.playerCarryingBomb ? 'grid-cols-4' : 'grid-cols-3'
                }`}
              >
                {equippedSlots.map((slot) => {
                  const s = WEAPON_SPECS[slot.id];
                  const active = !hud.grenadeEquipped && !hud.c4Equipped && hud.activeWeapon === slot.id;
                  return (
                    <button
                      key={slot.keyLabel}
                      type="button"
                      onClick={() => onSwitchSlot(slot.slot)}
                      className={`px-1.5 py-1 text-[10px] font-mono-tabular rounded-xs flex items-center justify-between gap-1 cursor-pointer ${
                        active ? 'bg-amber-500/20 text-amber-300 border border-amber-500/45' : 'text-slate-400 bg-white/[0.02] hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate">[{slot.keyLabel}] {s.shortName}</span>
                      <WeaponIcon id={slot.id} className="w-4 h-2.5 sm:w-5 sm:h-3 shrink-0" />
                    </button>
                  );
                })}
                {hud.mode === 'atraco' && hud.bomb?.playerCarryingBomb && (
                  <button
                    type="button"
                    onClick={() => onSwitchSlot(5)}
                    className={`px-1.5 py-1 text-[10px] font-mono-tabular rounded-xs flex items-center justify-between gap-1 cursor-pointer ${
                      hud.c4Equipped
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-400/75'
                        : 'text-rose-300 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20'
                    }`}
                  >
                    <span className="truncate">[5] C4</span>
                    <Bomb className="w-3 h-3 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
