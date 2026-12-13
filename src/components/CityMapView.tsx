import React, { useMemo, useRef, useState } from 'react';
import { Crosshair, Minus, Plus } from 'lucide-react';
import { HudSnapshot, WorldMapBlip } from '../game/types';

interface CityMapViewProps {
  hud: HudSnapshot;
  mode: 'minimap' | 'full';
  className?: string;
}

const CITY_LANDMARKS: Array<{
  x: number;
  z: number;
  label: string;
  color: string;
}> = [
  { x: 39, z: -166, label: 'COMISARÍA', color: '#38BDF8' },
  { x: 108, z: -166, label: 'HELIPUERTO', color: '#7DD3FC' },
  { x: -39, z: 166, label: 'GUARIDA', color: '#FB7185' },
  { x: -78, z: 64, label: 'PARQUE', color: '#4ADE80' },
  { x: -44, z: -28, label: 'BANCO', color: '#FBBF24' },
  { x: -112, z: -28, label: 'CASINO', color: '#C084FC' },
  { x: 40, z: 28, label: 'JOYERÍA', color: '#38BDF8' },
  { x: 40, z: -28, label: 'ALMACÉN', color: '#CBD5E1' },
  { x: 215, z: 0, label: 'AEROPUERTO', color: '#94A3B8' },
  { x: -206, z: 88, label: 'PUERTO', color: '#22D3EE' },
  { x: -300, z: -90, label: 'BASE MILITAR', color: '#F87171' },
  { x: -300, z: 90, label: 'CYBER TECH', color: '#F472B6' },
  { x: -300, z: -150, label: 'MUSEO', color: '#FDE047' },
  { x: 40, z: 214, label: 'CONVOY', color: '#FB923C' },
];

const StaticCityMapLayer: React.FC<{ showLabels: boolean; unit: number }> = React.memo(
  ({ showLabels, unit }) => (
    <>
      {/* Outer Harbor / Ocean on Far West */}
      <rect x={-440} y={-440} width={100} height={880} fill="#0c2842" />
      <line x1={-340} y1={-420} x2={-340} y2={420} stroke="#38BDF8" strokeOpacity={0.35} strokeWidth={2.2} />

      {/* Urban City Footprint */}
      <rect x={-340} y={-340} width={680} height={680} fill="#152033" />

      {/* Base Militar Omega Compound (-328..-272, -112..-68) */}
      <rect x={-328} y={-112} width={56} height={44} rx={3} fill="#253322" stroke="#EF4444" strokeWidth={1.6} />
      {/* Cyber Tech & Farmacia 24H (-328..-272, 68..112) */}
      <rect x={-314} y={78} width={28} height={24} rx={2} fill="#2e1065" stroke="#EC4899" strokeWidth={1.2} />
      {/* Convoy Blindado Ambush Plaza (+24..+56, +199..+229) */}
      <rect x={24} y={199} width={32} height={30} rx={2} fill="#291d14" stroke="#F97316" strokeWidth={1.3} />

      {/* Airport Tarmac & Runway (East) */}
      <rect x={180} y={-158} width={84} height={316} rx={3} fill="#1e293b" stroke="#475569" strokeWidth={1.2} />
      <rect x={202} y={-142} width={28} height={284} fill="#0f172a" />
      <line
        x1={216}
        y1={-136}
        x2={216}
        y2={136}
        stroke="#E2E8F0"
        strokeOpacity={0.65}
        strokeWidth={1.6}
        strokeDasharray="8 6"
      />

      {/* Subtle Urban Blocks */}
      <g fill="#1d2b42" stroke="#263652" strokeWidth={0.8}>
        <rect x={-140} y={-120} width={58} height={56} rx={2} />
        <rect x={-66} y={-120} width={58} height={56} rx={2} />
        <rect x={8} y={-120} width={58} height={56} rx={2} />
        <rect x={82} y={-120} width={58} height={56} rx={2} />

        <rect x={-140} y={-48} width={58} height={40} rx={2} />
        <rect x={-66} y={-48} width={58} height={40} rx={2} />
        <rect x={8} y={-48} width={58} height={40} rx={2} />
        <rect x={82} y={-48} width={58} height={40} rx={2} />

        <rect x={8} y={8} width={58} height={40} rx={2} />
        <rect x={82} y={8} width={58} height={40} rx={2} />
        <rect x={8} y={64} width={58} height={56} rx={2} />
        <rect x={82} y={64} width={58} height={56} rx={2} />
      </g>

      {/* 4-Block Central Park (X: -140..-15, Z: +15..+112) */}
      <g>
        <rect x={-140} y={15} width={125} height={97} rx={4} fill="#14532d" stroke="#22c55e" strokeOpacity={0.45} strokeWidth={1.4} />
        <line x1={-140} y1={63.5} x2={-15} y2={63.5} stroke="#94a3b8" strokeOpacity={0.45} strokeWidth={3} />
        <line x1={-77.5} y1={15} x2={-77.5} y2={112} stroke="#94a3b8" strokeOpacity={0.45} strokeWidth={3} />
        <ellipse cx={-108} cy={38} rx={14} ry={10} fill="#0ea5e9" fillOpacity={0.55} stroke="#7dd3fc" strokeWidth={0.9} />
        <circle cx={-77.5} cy={63.5} r={7.5} fill="#38bdf8" fillOpacity={0.7} stroke="#e0f2fe" strokeWidth={1} />
        <rect x={-57} y={78} width={22} height={18} rx={1.5} fill="#b45309" fillOpacity={0.65} stroke="#fde68a" strokeWidth={0.8} />
      </g>

      {/* Street Network */}
      <g stroke="#334155" strokeLinecap="square">
        <line x1={0} y1={-215} x2={0} y2={215} strokeWidth={11} />
        <line x1={-220} y1={0} x2={195} y2={0} strokeWidth={11} />
        <line x1={-74} y1={-215} x2={-74} y2={15} strokeWidth={8} />
        <line x1={-74} y1={112} x2={-74} y2={215} strokeWidth={8} />
        <line x1={74} y1={-215} x2={74} y2={215} strokeWidth={8} />
        <line x1={-220} y1={-56} x2={195} y2={-56} strokeWidth={8} />
        <line x1={-220} y1={56} x2={-140} y2={56} strokeWidth={8} />
        <line x1={-15} y1={56} x2={195} y2={56} strokeWidth={8} />
        <line x1={-148} y1={-215} x2={-148} y2={215} strokeWidth={9} />
        <line x1={148} y1={-215} x2={148} y2={215} strokeWidth={9} />
        <line x1={-220} y1={-128} x2={195} y2={-128} strokeWidth={9} />
        <line x1={-220} y1={128} x2={195} y2={128} strokeWidth={9} />
      </g>

      {/* Centerline Road Markings */}
      <g stroke="#94a3b8" strokeOpacity={0.42} strokeWidth={0.85} strokeDasharray="5 5">
        <line x1={0} y1={-210} x2={0} y2={210} />
        <line x1={-215} y1={0} x2={190} y2={0} />
        <line x1={-148} y1={-210} x2={-148} y2={210} />
        <line x1={148} y1={-210} x2={148} y2={210} />
        <line x1={-215} y1={-128} x2={190} y2={-128} />
        <line x1={-215} y1={128} x2={190} y2={128} />
      </g>

      {/* Gran Comisaría Central (Policía HQ) */}
      <rect x={15} y={-198} width={48} height={62} rx={3} fill="#0c4a6e" stroke="#38BDF8" strokeWidth={1.8} />
      {/* Police Air Wing & Helipads */}
      <rect x={85} y={-198} width={47} height={62} rx={3} fill="#102a43" stroke="#0284c7" strokeWidth={1.4} />
      <circle cx={108} cy={-178} r={8} fill="none" stroke="#38BDF8" strokeWidth={1.1} />
      <circle cx={108} cy={-152} r={8} fill="none" stroke="#38BDF8" strokeWidth={1.1} />

      {/* Gran Guarida (Ladrones HQ) */}
      <rect x={-63} y={136} width={48} height={62} rx={3} fill="#4c0519" stroke="#FB7185" strokeWidth={1.8} />

      {/* Landmark Labels (visible in full map) */}
      {showLabels && (
        <g pointerEvents="none">
          {CITY_LANDMARKS.map((lm) => (
            <text
              key={lm.label}
              x={lm.x}
              y={lm.z}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={Math.max(4.5, unit * 2.15)}
              fontWeight="800"
              fill={lm.color}
              stroke="#020617"
              strokeWidth={unit * 0.45}
              paintOrder="stroke"
              opacity={0.92}
            >
              {lm.label}
            </text>
          ))}
        </g>
      )}
    </>
  )
);

const StaticArenaMapLayer: React.FC<{ bounds: number; unit: number }> = React.memo(({ bounds, unit }) => (
  <>
    <rect
      x={-bounds}
      y={-bounds}
      width={bounds * 2}
      height={bounds * 2}
      fill="#152033"
      stroke="#475569"
      strokeWidth={unit * 0.8}
    />
    <line x1={0} y1={-bounds} x2={0} y2={bounds} stroke="#334155" strokeWidth={unit * 0.5} strokeDasharray={`${unit * 2} ${unit * 2}`} />
    <line x1={-bounds} y1={0} x2={bounds} y2={0} stroke="#334155" strokeWidth={unit * 0.5} strokeDasharray={`${unit * 2} ${unit * 2}`} />
    <rect x={-bounds * 0.35} y={-bounds * 0.92} width={bounds * 0.7} height={bounds * 0.22} fill="#0c4a6e" fillOpacity={0.55} stroke="#38BDF8" strokeWidth={unit * 0.45} />
    <rect x={-bounds * 0.35} y={bounds * 0.7} width={bounds * 0.7} height={bounds * 0.22} fill="#4c0519" fillOpacity={0.55} stroke="#FB7185" strokeWidth={unit * 0.45} />
  </>
));

export const CityMapView: React.FC<CityMapViewProps> = React.memo(({ hud, mode, className = '' }) => {
  const isCity = hud.mapId === 'justice_city';
  const bounds = hud.arenaBounds ?? (isCity ? 400 : 56);
  const px = hud.playerWorldPos?.x ?? 0;
  const pz = hud.playerWorldPos?.z ?? 0;
  const playerYaw = hud.playerYaw ?? 0;
  const playerDeg = (-playerYaw * 180) / Math.PI;
  const blips: WorldMapBlip[] = hud.worldMapBlips ?? [];

  // Interactive zoom & pan for full modal map
  const [zoom, setZoom] = useState(isCity ? 1.55 : 1.0);
  const [pan, setPan] = useState<{ x: number; z: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originZ: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originZ: 0 });

  const viewBox = useMemo(() => {
    if (mode === 'minimap') {
      const isDriving = Boolean(hud.activeVehicle);
      const half = isCity
        ? isDriving
          ? 84
          : 58
        : Math.min(bounds * 0.78, 34);
      return {
        minX: px - half,
        minZ: pz - half,
        size: half * 2,
      };
    }

    const baseHalf = isCity ? 260 : bounds + 10;
    const half = baseHalf / zoom;
    const cx = pan ? pan.x : px * 0.45;
    const cz = pan ? pan.z : pz * 0.45;
    return {
      minX: cx - half,
      minZ: cz - half,
      size: half * 2,
    };
  }, [mode, isCity, bounds, px, pz, hud.activeVehicle, zoom, pan]);

  // Scale symbol sizes cleanly relative to current viewBox span
  const unit = viewBox.size / 100;

  // Cull blips outside visible minimap bounds to avoid rendering ~70 off-screen SVG nodes
  const visibleBlips = useMemo(() => {
    if (mode === 'full') return blips;
    const pad = viewBox.size * 0.12;
    const x0 = viewBox.minX - pad;
    const x1 = viewBox.minX + viewBox.size + pad;
    const z0 = viewBox.minZ - pad;
    const z1 = viewBox.minZ + viewBox.size + pad;
    return blips.filter((b) => b.x >= x0 && b.x <= x1 && b.z >= z0 && b.z <= z1);
  }, [blips, mode, viewBox]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode !== 'full') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const curX = pan ? pan.x : px * 0.45;
    const curZ = pan ? pan.z : pz * 0.45;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: curX,
      originZ: curZ,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode !== 'full' || !dragRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dxPx = e.clientX - dragRef.current.startX;
    const dyPx = e.clientY - dragRef.current.startY;
    const worldPerPx = viewBox.size / Math.max(1, Math.min(rect.width, rect.height));
    const clampLim = isCity ? 240 : bounds;
    setPan({
      x: Math.max(-clampLim, Math.min(clampLim, dragRef.current.originX - dxPx * worldPerPx)),
      z: Math.max(-clampLim, Math.min(clampLim, dragRef.current.originZ - dyPx * worldPerPx)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (mode !== 'full') return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setZoom((z) => Math.max(0.85, Math.min(4.2, Number((z + delta).toFixed(2)))));
  };

  const centerOnPlayer = () => {
    setPan({ x: px, z: pz });
    setZoom((z) => Math.max(z, isCity ? 2.2 : 1.3));
  };

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#0b1220] ${className}`}>
      <svg
        viewBox={`${viewBox.minX} ${viewBox.minZ} ${viewBox.size} ${viewBox.size}`}
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`w-full h-full block ${mode === 'full' ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
      >
        {/* Base terrain */}
        <rect
          x={-bounds - 120}
          y={-bounds - 120}
          width={(bounds + 120) * 2}
          height={(bounds + 120) * 2}
          fill="#0f172a"
        />

        {isCity ? (
          <StaticCityMapLayer showLabels={mode === 'full'} unit={mode === 'full' ? unit : 1} />
        ) : (
          <StaticArenaMapLayer bounds={bounds} unit={unit} />
        )}

        {/* World Blips (Vehicles, Heists, Objectives, Players/Bots) */}
        {visibleBlips.map((b, idx) => {
          const r = unit * (mode === 'minimap' ? 2.4 : 1.75);
          if (b.team === 'vehicle_car') {
            return (
              <circle
                key={idx}
                cx={b.x}
                cy={b.z}
                r={r * 0.72}
                fill="#A3E635"
                stroke="#090d14"
                strokeWidth={unit * 0.35}
                opacity={0.85}
              />
            );
          }
          if (b.team === 'vehicle_moto') {
            return (
              <circle
                key={idx}
                cx={b.x}
                cy={b.z}
                r={r * 0.75}
                fill="#F97316"
                stroke="#090d14"
                strokeWidth={unit * 0.35}
                opacity={0.88}
              />
            );
          }
          if (b.team === 'vehicle_air') {
            return (
              <polygon
                key={idx}
                points={`${b.x},${b.z - r * 1.15} ${b.x - r * 0.95},${b.z + r * 0.85} ${b.x + r * 0.95},${b.z + r * 0.85}`}
                fill="#38BDF8"
                stroke="#FFFFFF"
                strokeWidth={unit * 0.3}
              />
            );
          }
          if (b.team === 'heist') {
            const box = r * 1.45;
            const fill =
              b.heistIcon === 'bank'
                ? '#D97706'
                : b.heistIcon === 'casino'
                ? '#7C3AED'
                : b.heistIcon === 'jewelry'
                ? '#0284C7'
                : b.heistIcon === 'gas_station'
                ? '#059669'
                : b.heistIcon === 'market'
                ? '#16A34A'
                : b.heistIcon === 'military'
                ? '#DC2626'
                : b.heistIcon === 'atm'
                ? '#10B981'
                : b.heistIcon === 'convoy'
                ? '#EA580C'
                : b.heistIcon === 'tech_store'
                ? '#EC4899'
                : b.heistIcon === 'house'
                ? '#F59E0B'
                : b.heistIcon === 'office'
                ? '#6366F1'
                : '#0891B2';
            const sym =
              b.heistIcon === 'bank'
                ? '$'
                : b.heistIcon === 'gas_station'
                ? 'G'
                : b.heistIcon === 'market'
                ? 'M'
                : b.heistIcon === 'casino'
                ? '♦'
                : b.heistIcon === 'jewelry'
                ? '◆'
                : b.heistIcon === 'military'
                ? 'B'
                : b.heistIcon === 'atm'
                ? 'A'
                : b.heistIcon === 'convoy'
                ? 'C'
                : b.heistIcon === 'tech_store'
                ? 'T'
                : b.heistIcon === 'house'
                ? 'H'
                : b.heistIcon === 'office'
                ? 'E'
                : '★';
            return (
              <g key={idx} transform={`translate(${b.x}, ${b.z})`}>
                {b.isAlerted && (
                  <circle
                    cx={0}
                    cy={0}
                    r={box * 1.45}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth={unit * 0.65}
                    strokeDasharray={`${unit * 1.2} ${unit * 1.0}`}
                  />
                )}
                <rect
                  x={-box}
                  y={-box}
                  width={box * 2}
                  height={box * 2}
                  rx={unit * 0.55}
                  fill={fill}
                  stroke="#FFFFFF"
                  strokeWidth={unit * 0.38}
                />
                <text
                  x={0}
                  y={unit * 0.15}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={box * 1.35}
                  fontWeight="900"
                  fill="#FFFFFF"
                >
                  {sym}
                </text>
              </g>
            );
          }
          if (b.team === 'site_a' || b.team === 'site_b') {
            const box = r * 1.45;
            return (
              <g key={idx} transform={`translate(${b.x}, ${b.z})`}>
                <rect
                  x={-box}
                  y={-box}
                  width={box * 2}
                  height={box * 2}
                  fill={b.team === 'site_a' ? '#0891B2' : '#D97706'}
                  stroke="#FFFFFF"
                  strokeWidth={unit * 0.4}
                />
                <text
                  x={0}
                  y={unit * 0.15}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={box * 1.3}
                  fontWeight="900"
                  fill="#FFFFFF"
                >
                  {b.team === 'site_a' ? 'A' : 'B'}
                </text>
              </g>
            );
          }
          if (b.team === 'bomb') {
            return (
              <rect
                key={idx}
                x={b.x - r * 1.2}
                y={b.z - r * 1.2}
                width={r * 2.4}
                height={r * 2.4}
                fill="#EF4444"
                stroke="#FEF08A"
                strokeWidth={unit * 0.5}
              />
            );
          }
          if (b.team === 'flag_ct' || b.team === 'flag_t') {
            return (
              <rect
                key={idx}
                x={b.x - r * 1.15}
                y={b.z - r * 1.15}
                width={r * 2.3}
                height={r * 2.3}
                fill={b.team === 'flag_ct' ? '#38BDF8' : '#EF4444'}
                stroke="#FFFFFF"
                strokeWidth={unit * 0.45}
              />
            );
          }
          if (b.team === 'civilian') {
            return (
              <circle
                key={idx}
                cx={b.x}
                cy={b.z}
                r={r * 0.95}
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth={unit * 0.45}
              />
            );
          }
          return (
            <circle
              key={idx}
              cx={b.x}
              cy={b.z}
              r={r * 1.05}
              fill={b.team === 'ct' ? '#38BDF8' : b.team === 't' ? '#EF4444' : '#F59E0B'}
              stroke="#090d14"
              strokeWidth={unit * 0.42}
            />
          );
        })}

        {/* Local Player Marker + Heading Cone */}
        <g transform={`translate(${px}, ${pz}) rotate(${playerDeg})`}>
          <polygon
            points={`0,0 ${-unit * 9},${-unit * 22} ${unit * 9},${-unit * 22}`}
            fill="rgba(56, 189, 248, 0.22)"
          />
          <circle cx={0} cy={0} r={unit * (mode === 'minimap' ? 5.2 : 3.6)} fill="rgba(255,255,255,0.18)" />
          <polygon
            points={`0,${-unit * (mode === 'minimap' ? 5.2 : 3.8)} ${-unit * (mode === 'minimap' ? 3.5 : 2.6)},${unit * (mode === 'minimap' ? 3.8 : 2.8)} 0,${unit * (mode === 'minimap' ? 1.8 : 1.3)} ${unit * (mode === 'minimap' ? 3.5 : 2.6)},${unit * (mode === 'minimap' ? 3.8 : 2.8)}`}
            fill="#FACC15"
            stroke="#090d14"
            strokeWidth={unit * 0.65}
          />
        </g>
      </svg>

      {/* North Compass Marker */}
      <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[9px] font-mono-tabular font-extrabold text-slate-200 bg-[#090d14]/88 border border-white/15 rounded-xs pointer-events-none">
        N
      </div>

      {/* Interactive Controls on Full Map */}
      {mode === 'full' && (
        <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.4).toFixed(2))))}
            title="Alejar"
            aria-label="Alejar mapa"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center bg-[#090d14]/92 hover:bg-slate-800 border border-white/15 rounded-xs text-slate-200 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.2, Number((z + 0.4).toFixed(2))))}
            title="Acercar"
            aria-label="Acercar mapa"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center bg-[#090d14]/92 hover:bg-slate-800 border border-white/15 rounded-xs text-slate-200 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={centerOnPlayer}
            title="Centrar en tu posición"
            className="min-h-[34px] px-2.5 bg-amber-500/90 hover:bg-amber-400 text-slate-950 rounded-xs text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Yo</span>
          </button>
        </div>
      )}
    </div>
  );
});
