import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bomb,
  Car,
  Crosshair,
  DollarSign,
  Eye,
  HeartPulse,
  LogOut,
  Plane,
  RotateCw,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Swords,
  Volume2,
  Zap,
} from 'lucide-react';
import { HudSnapshot, isMeleeWeapon } from '../game/types';
import { WeaponIcon } from './WeaponIcon';

interface MobileControlsProps {
  hud: HudSnapshot;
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

const findTouchById = (list: TouchList, id: number): Touch | null => {
  for (let i = 0; i < list.length; i++) {
    if (list[i].identifier === id) return list[i];
  }
  return null;
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onMove,
  onThrottle,
  onLook,
  onFire,
  onAds,
  onToggleCrouch,
  onJump,
  onSiren,
  onSlide,
  onReload,
  onGrenade,
  onMedkit,
  onMelee,
  onInspect,
  onDefuse,
  onVehicleInteract,
  onAscend,
  onDescend,
  onHorn,
  onIgnition,
  onRefuel,
}) => {
  const lookPadRef = useRef<HTMLDivElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const fireBtnRef = useRef<HTMLButtonElement | null>(null);

  // Separate native Touch IDs (real mobile multi-touch) + mouse fallback flags (desktop testing)
  const joyTouchId = useRef<number | null>(null);
  const joyMouseActive = useRef(false);
  const lookTouchId = useRef<number | null>(null);
  const lookMouseActive = useRef(false);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireMouseActive = useRef(false);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Latest callbacks & state in refs so window-level native listeners never go stale
  const callbacksRef = useRef({ onMove, onLook, onFire });
  callbacksRef.current = { onMove, onLook, onFire };

  const activeIsMelee = isMeleeWeapon(hud.activeWeapon);
  const inVehicle = hud.activeVehicle !== null;
  const isDrivingVehicle = Boolean(hud.activeVehicle?.isDriver);
  const isPassenger = Boolean(hud.activeVehicle && !hud.activeVehicle.isDriver);
  const inAircraft = Boolean(hud.activeVehicle?.isAircraft && hud.activeVehicle?.isDriver);
  const hasSirenVehicle =
    isDrivingVehicle &&
    (hud.activeVehicle?.kind === 'police_car' ||
      hud.activeVehicle?.kind === 'swat_van' ||
      hud.activeVehicle?.kind === 'police_heli');

  const driveFlagsRef = useRef({ isDrivingVehicle, inAircraft });
  driveFlagsRef.current = { isDrivingVehicle, inAircraft };

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Editor de botones virtuales (posición y escala guardadas en localStorage)
  const [editingLayout, setEditingLayout] = useState(false);
  const [btnLayout, setBtnLayout] = useState<{
    leftX: number;
    leftY: number;
    rightX: number;
    rightY: number;
    scale: number;
  }>(() => {
    try {
      const raw = localStorage.getItem('kestrel_mobile_layout_v1');
      if (raw) return { leftX: 0, leftY: 0, rightX: 0, rightY: 0, scale: 1, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { leftX: 0, leftY: 0, rightX: 0, rightY: 0, scale: 1 };
  });
  const dragClusterRef = useRef<{
    side: 'left' | 'right';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const saveLayout = (next: typeof btnLayout) => {
    setBtnLayout(next);
    try {
      localStorage.setItem('kestrel_mobile_layout_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const [sprintingStick, setSprintingStick] = useState(false);
  const [fireActive, setFireActive] = useState(false);
  const [adsActive, setAdsActive] = useState(false);
  const [throttleDir, setThrottleDir] = useState<-1 | 0 | 1>(0);
  const [driftHeld, setDriftHeld] = useState(false);
  const [turboHeld, setTurboHeld] = useState(false);
  const [ignitionHeld, setIgnitionHeld] = useState(false);
  const [climbHeld, setClimbHeld] = useState<-1 | 0 | 1>(0);

  const resetJoystick = useCallback(() => {
    joyTouchId.current = null;
    joyMouseActive.current = false;
    setJoyActive(false);
    setSprintingStick(false);
    setKnobOffset({ x: 0, y: 0 });
    callbacksRef.current.onMove(0, 0, false);
  }, []);

  const stopFire = useCallback(() => {
    fireTouchId.current = null;
    fireMouseActive.current = false;
    setFireActive(false);
    callbacksRef.current.onFire(false);
  }, []);

  const updateJoystickFromClient = useCallback((clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.38);

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    const rawX = dx / maxR;
    const rawZ = -dy / maxR;
    const dead = 0.1;
    const applyDeadzone = (v: number) =>
      Math.abs(v) < dead ? 0 : Math.sign(v) * ((Math.abs(v) - dead) / (1 - dead));

    const normX = applyDeadzone(rawX);
    const normZ = applyDeadzone(rawZ);

    const { isDrivingVehicle: driving, inAircraft: aircraft } = driveFlagsRef.current;
    if (driving && !aircraft) {
      setKnobOffset({ x: dx, y: dy * 0.22 });
      setSprintingStick(false);
      callbacksRef.current.onMove(normX, 0, false);
    } else {
      setKnobOffset({ x: dx, y: dy });
      const sprint = normZ > 0.75 && Math.abs(normX) < 0.68;
      setSprintingStick(sprint);
      callbacksRef.current.onMove(normX, normZ, sprint);
    }
  }, []);

  // Native non-passive multi-touch listeners on joystick, look pad, fire button, and window
  // Guarantees camera look & joystick NEVER freeze or stick on iOS Safari / Android Chrome
  useEffect(() => {
    const joyEl = joyRef.current;
    const lookEl = lookPadRef.current;
    const fireEl = fireBtnRef.current;

    const onJoyTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Self-heal stale touch ID if it's no longer active
      if (joyTouchId.current !== null && !findTouchById(e.touches, joyTouchId.current)) {
        joyTouchId.current = null;
      }
      if (joyTouchId.current !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      joyTouchId.current = t.identifier;
      setJoyActive(true);
      updateJoystickFromClient(t.clientX, t.clientY);
    };

    const onLookTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      // Self-heal stale look touch ID
      if (lookTouchId.current !== null && !findTouchById(e.touches, lookTouchId.current)) {
        lookTouchId.current = null;
      }
      if (lookTouchId.current !== null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId.current || t.identifier === fireTouchId.current) continue;
        lookTouchId.current = t.identifier;
        lookLast.current = { x: t.clientX, y: t.clientY };
        break;
      }
    };

    const onFireTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (fireTouchId.current !== null && !findTouchById(e.touches, fireTouchId.current)) {
        fireTouchId.current = null;
      }
      const t = e.changedTouches[0];
      if (!t) return;
      fireTouchId.current = t.identifier;
      fireLast.current = { x: t.clientX, y: t.clientY };
      setFireActive(true);
      callbacksRef.current.onFire(true);
    };

    const onWindowTouchMove = (e: TouchEvent) => {
      let handled = false;

      if (joyTouchId.current !== null) {
        const jt = findTouchById(e.touches, joyTouchId.current);
        if (jt) {
          handled = true;
          updateJoystickFromClient(jt.clientX, jt.clientY);
        } else {
          resetJoystick();
        }
      }

      if (lookTouchId.current !== null) {
        const lt = findTouchById(e.touches, lookTouchId.current);
        if (lt) {
          handled = true;
          const dx = lt.clientX - lookLast.current.x;
          const dy = lt.clientY - lookLast.current.y;
          lookLast.current = { x: lt.clientX, y: lt.clientY };
          if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
            callbacksRef.current.onLook(dx, dy);
          }
        } else {
          lookTouchId.current = null;
        }
      }

      if (fireTouchId.current !== null) {
        const ft = findTouchById(e.touches, fireTouchId.current);
        if (ft) {
          handled = true;
          const dx = ft.clientX - fireLast.current.x;
          const dy = ft.clientY - fireLast.current.y;
          fireLast.current = { x: ft.clientX, y: ft.clientY };
          if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
            callbacksRef.current.onLook(dx, dy);
          }
        } else {
          stopFire();
        }
      }

      if (handled && e.cancelable) {
        e.preventDefault();
      }
    };

    const onWindowTouchEnd = (e: TouchEvent) => {
      if (joyTouchId.current !== null && !findTouchById(e.touches, joyTouchId.current)) {
        resetJoystick();
      }
      if (lookTouchId.current !== null && !findTouchById(e.touches, lookTouchId.current)) {
        lookTouchId.current = null;
      }
      if (fireTouchId.current !== null && !findTouchById(e.touches, fireTouchId.current)) {
        stopFire();
      }
    };

    // Mouse-only fallback on window (for desktop users toggling "Táctil: ON")
    const onWindowMouseMove = (e: MouseEvent) => {
      if (joyMouseActive.current) {
        updateJoystickFromClient(e.clientX, e.clientY);
      }
      if (lookMouseActive.current) {
        const dx = e.clientX - lookLast.current.x;
        const dy = e.clientY - lookLast.current.y;
        lookLast.current = { x: e.clientX, y: e.clientY };
        if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          callbacksRef.current.onLook(dx, dy);
        }
      }
      if (fireMouseActive.current) {
        const dx = e.clientX - fireLast.current.x;
        const dy = e.clientY - fireLast.current.y;
        fireLast.current = { x: e.clientX, y: e.clientY };
        if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          callbacksRef.current.onLook(dx, dy);
        }
      }
    };

    const onWindowMouseUp = () => {
      if (joyMouseActive.current) resetJoystick();
      lookMouseActive.current = false;
      if (fireMouseActive.current) stopFire();
    };

    const onBlurOrHide = () => {
      resetJoystick();
      lookTouchId.current = null;
      lookMouseActive.current = false;
      stopFire();
    };

    joyEl?.addEventListener('touchstart', onJoyTouchStart, { passive: false });
    lookEl?.addEventListener('touchstart', onLookTouchStart, { passive: false });
    fireEl?.addEventListener('touchstart', onFireTouchStart, { passive: false });
    window.addEventListener('touchmove', onWindowTouchMove, { passive: false });
    window.addEventListener('touchend', onWindowTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onWindowTouchEnd, { passive: true });
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);

    return () => {
      joyEl?.removeEventListener('touchstart', onJoyTouchStart);
      lookEl?.removeEventListener('touchstart', onLookTouchStart);
      fireEl?.removeEventListener('touchstart', onFireTouchStart);
      window.removeEventListener('touchmove', onWindowTouchMove);
      window.removeEventListener('touchend', onWindowTouchEnd);
      window.removeEventListener('touchcancel', onWindowTouchEnd);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
    };
  }, [resetJoystick, stopFire, updateJoystickFromClient, isDrivingVehicle, inAircraft]);

  useEffect(() => {
    return () => {
      onMove(0, 0, false);
      onThrottle(0);
      onFire(false);
      onAds(false);
      onDefuse(false);
      onAscend(false);
      onDescend(false);
    };
  }, [onAds, onAscend, onDefuse, onDescend, onFire, onMove, onThrottle]);

  // Reset all transient holds when switching vehicle state, pausing, or opening shop
  useEffect(() => {
    resetJoystick();
    lookTouchId.current = null;
    lookMouseActive.current = false;
    stopFire();
    setThrottleDir(0);
    setDriftHeld(false);
    setTurboHeld(false);
    setClimbHeld(0);
    onThrottle(0);
    onAscend(false);
    onDescend(false);
    onDefuse(false);
    if (isDrivingVehicle) {
      setAdsActive(false);
      onAds(false);
    }
  }, [
    inVehicle,
    isDrivingVehicle,
    hud.shopOpen,
    hud.phase,
    onAds,
    onAscend,
    onDefuse,
    onDescend,
    onThrottle,
    resetJoystick,
    stopFire,
  ]);

  useEffect(() => {
    if (!hud.isAds && adsActive && hud.isReloading) {
      setAdsActive(false);
      onAds(false);
    }
  }, [adsActive, hud.isAds, hud.isReloading, onAds]);

  const safeCapturePointer = (el: Element, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // ignore
    }
  };

  const makeHoldHandlers = (onStart: () => void, onStop: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      safeCapturePointer(e.currentTarget, e.pointerId);
      onStart();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onStop();
    },
    onPointerCancel: () => onStop(),
    onLostPointerCapture: () => onStop(),
  });

  if (hud.safeCrack?.active) return null;

  return (
    <div className="fixed inset-0 pointer-events-none select-none touch-none">
      {/* Full-screen background look pad (native multi-touch + mouse fallback) */}
      <div
        ref={lookPadRef}
        className="absolute inset-0 z-0 pointer-events-auto touch-none"
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          lookMouseActive.current = true;
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
      />

      {/* Discreet icon-only Layout Editor toggle tucked cleanly under Top-Right */}
      <div className="absolute top-[42px] right-2 z-30 pointer-events-auto">
        <button
          type="button"
          aria-label="Editar controles táctiles"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setEditingLayout((v) => !v)}
          className={`flex items-center justify-center gap-1 min-w-[30px] h-[28px] px-1.5 rounded-sm text-[9px] font-bold border touch-none ${
            editingLayout
              ? 'bg-amber-400 text-slate-950 border-white'
              : 'bg-[#0a0f18]/75 text-slate-300 border-white/15'
          }`}
        >
          <SlidersHorizontal className="w-3 h-3" />
          {editingLayout && <span>LISTO</span>}
        </button>
      </div>

      {editingLayout && (
        <div
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-[74px] left-1/2 -translate-x-1/2 z-30 max-w-[92vw] flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#0a0f18]/94 border border-amber-400/50 text-[10px] text-white pointer-events-auto shadow-xl"
        >
          <span className="text-amber-300 font-bold hidden sm:inline">Arrastra grupos</span>
          <input
            type="range"
            min={0.75}
            max={1.3}
            step={0.05}
            value={btnLayout.scale}
            onChange={(e) => saveLayout({ ...btnLayout, scale: Number(e.target.value) })}
            className="w-20 accent-amber-400"
          />
          <button
            type="button"
            onClick={() => saveLayout({ leftX: 0, leftY: 0, rightX: 0, rightY: 0, scale: 1 })}
            className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded-xs text-[9px]"
          >
            Clásico
          </button>
          <button
            type="button"
            onClick={() => saveLayout({ leftX: 8, leftY: -12, rightX: -8, rightY: -20, scale: 1.05 })}
            className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded-xs text-[9px]"
          >
            4 Dedos
          </button>
          <button
            type="button"
            onClick={() => saveLayout({ leftX: -4, leftY: 4, rightX: 4, rightY: 4, scale: 0.85 })}
            className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded-xs text-[9px]"
          >
            Compacto
          </button>
        </div>
      )}

      {/* Compact Vertical Tactical Strip (Right Edge, Mid-Screen — cleanly separated from top & bottom) */}
      {!isDrivingVehicle && (
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label={hud.grenadeEquipped ? 'Lanzar granada' : 'Sacar granada'}
            disabled={hud.grenades <= 0}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (hud.grenades > 0) onGrenade();
            }}
            className={`relative touch-none w-9 h-9 rounded-full border flex items-center justify-center ${
              hud.grenadeEquipped
                ? 'bg-emerald-500/35 border-emerald-300 text-white'
                : hud.grenades > 0
                ? 'bg-[#0a0f18]/82 border-emerald-400/50 text-emerald-300 active:bg-emerald-400/25'
                : 'bg-[#0a0f18]/45 border-white/10 text-slate-500'
            }`}
          >
            <WeaponIcon id="grenade" className="w-4 h-4" />
            <span className="absolute -bottom-1 -right-1 px-1 bg-[#0a0f18] border border-white/15 rounded-full text-[8px] font-mono-tabular font-bold text-slate-200 leading-tight">
              {hud.grenades}
            </span>
          </button>

          <button
            type="button"
            aria-label="Botiquín"
            disabled={(hud.medkits ?? 0) <= 0}
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              if ((hud.medkits ?? 0) > 0) onMedkit();
            }}
            className={`relative touch-none w-9 h-9 rounded-full border flex items-center justify-center ${
              hud.medkitEquipped
                ? 'bg-emerald-500/35 border-emerald-300 text-white'
                : (hud.medkits ?? 0) > 0
                ? 'bg-[#0a0f18]/82 border-emerald-400/50 text-emerald-300 active:bg-emerald-400/25'
                : 'bg-[#0a0f18]/45 border-white/10 text-slate-500'
            }`}
          >
            <HeartPulse className="w-4 h-4" />
            <span className="absolute -bottom-1 -right-1 px-1 bg-[#0a0f18] border border-white/15 rounded-full text-[8px] font-mono-tabular font-bold text-slate-200 leading-tight">
              {hud.medkits ?? 0}
            </span>
          </button>

          <button
            type="button"
            aria-label="Golpe cuerpo a cuerpo"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              onMelee();
            }}
            className="touch-none w-9 h-9 rounded-full bg-[#0a0f18]/82 border border-amber-400/45 text-amber-300 active:bg-amber-400/25 flex items-center justify-center"
          >
            <Swords className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Inspeccionar arma"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            className="touch-none w-9 h-9 rounded-full bg-[#0a0f18]/82 border border-cyan-400/45 text-cyan-200 active:bg-cyan-400/25 flex items-center justify-center"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Left Thumb Cluster: Generous Smooth Joystick + Clean Crouch/Slide OR Aircraft Climb */}
      <div
        className={`absolute bottom-3 left-3 z-20 flex items-end gap-2.5 ${
          editingLayout
            ? 'pointer-events-auto ring-2 ring-amber-400/80 rounded-lg p-1 bg-amber-400/10 cursor-move'
            : 'pointer-events-none'
        }`}
        style={{
          transform: `translate(${btnLayout.leftX}px, ${btnLayout.leftY}px) scale(${btnLayout.scale})`,
          transformOrigin: 'bottom left',
        }}
        onPointerDown={(e) => {
          if (!editingLayout) return;
          e.stopPropagation();
          safeCapturePointer(e.currentTarget, e.pointerId);
          dragClusterRef.current = {
            side: 'left',
            startX: e.clientX,
            startY: e.clientY,
            origX: btnLayout.leftX,
            origY: btnLayout.leftY,
          };
        }}
        onPointerMove={(e) => {
          if (!editingLayout || dragClusterRef.current?.side !== 'left') return;
          const dx = e.clientX - dragClusterRef.current.startX;
          const dy = e.clientY - dragClusterRef.current.startY;
          setBtnLayout((prev) => ({
            ...prev,
            leftX: dragClusterRef.current!.origX + dx,
            leftY: dragClusterRef.current!.origY + dy,
          }));
        }}
        onPointerUp={() => {
          if (dragClusterRef.current?.side === 'left') {
            dragClusterRef.current = null;
            saveLayout(btnLayout);
          }
        }}
      >
        <div
          ref={joyRef}
          onMouseDown={(e) => {
            if (e.button !== 0 || editingLayout) return;
            e.stopPropagation();
            joyMouseActive.current = true;
            setJoyActive(true);
            updateJoystickFromClient(e.clientX, e.clientY);
          }}
          className={`relative w-[96px] h-[96px] sm:w-[112px] sm:h-[112px] rounded-full border-2 pointer-events-auto touch-none flex items-center justify-center transition-colors ${
            sprintingStick
              ? 'bg-amber-500/16 border-amber-400/80'
              : joyActive
              ? 'bg-[#0a0f18]/80 border-sky-400/80'
              : 'bg-[#0a0f18]/62 border-white/25'
          }`}
        >
          {isDrivingVehicle && !inAircraft ? (
            <div className="w-[78%] h-8 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-between px-2 text-[9px] font-bold text-slate-300 pointer-events-none">
              <span>◀</span>
              <span>GIRO</span>
              <span>▶</span>
            </div>
          ) : (
            <div className="w-11 h-11 rounded-full border border-white/14 pointer-events-none" />
          )}

          <div
            className={`absolute w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 shadow-lg pointer-events-none ${
              sprintingStick
                ? 'bg-amber-400/92 border-white'
                : 'bg-sky-400/85 border-white/90'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
          {sprintingStick && (
            <span className="absolute -top-5 text-[9px] font-mono-tabular font-bold tracking-wider text-amber-300 pointer-events-none">
              SPRINT
            </span>
          )}
        </div>

        {inAircraft ? (
          <div className="flex flex-col gap-2 pointer-events-auto pb-0.5">
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => {
                  setClimbHeld(1);
                  onAscend(true);
                },
                () => {
                  setClimbHeld(0);
                  onAscend(false);
                }
              )}
              className={`flex items-center justify-center gap-1 px-3 py-2 min-w-[66px] rounded-sm border text-[10px] font-bold tracking-wide touch-none ${
                climbHeld === 1
                  ? 'bg-sky-400 text-slate-950 border-white'
                  : 'bg-[#0a0f18]/84 text-sky-300 border-sky-400/55'
              }`}
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>SUBIR</span>
            </button>
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => {
                  setClimbHeld(-1);
                  onDescend(true);
                },
                () => {
                  setClimbHeld(0);
                  onDescend(false);
                }
              )}
              className={`flex items-center justify-center gap-1 px-3 py-2 min-w-[66px] rounded-sm border text-[10px] font-bold tracking-wide touch-none ${
                climbHeld === -1
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-[#0a0f18]/84 text-amber-300 border-amber-400/45'
              }`}
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>BAJAR</span>
            </button>
          </div>
        ) : !inVehicle ? (
          <div className="flex flex-col gap-2 pointer-events-auto pb-0.5">
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSlide();
              }}
              className={`px-2.5 h-9 min-w-[58px] rounded-sm border text-[9.5px] font-bold tracking-wide touch-none transition-colors ${
                hud.isSliding
                  ? 'bg-sky-400 text-slate-950 border-sky-200'
                  : 'bg-[#0a0f18]/82 text-sky-300 border-sky-400/45 active:bg-sky-400/30'
              }`}
            >
              DESLIZ
            </button>
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleCrouch();
              }}
              className={`px-2.5 h-9 min-w-[58px] rounded-sm border text-[9.5px] font-bold tracking-wide touch-none transition-colors ${
                hud.isCrouching
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : 'bg-[#0a0f18]/82 text-slate-200 border-white/25 active:bg-white/20'
              }`}
            >
              {hud.isCrouching ? 'AGACH.' : 'AGACHAR'}
            </button>
          </div>
        ) : null}
      </div>

      {/* Right Thumb Cluster: Clean Airy Ergonomic Combat Arc OR Vehicle Pedals */}
      <div
        className={`absolute bottom-3 right-3 z-20 flex flex-col items-end gap-2.5 ${
          editingLayout
            ? 'pointer-events-auto ring-2 ring-amber-400/80 rounded-lg p-1 bg-amber-400/10 cursor-move'
            : 'pointer-events-none'
        }`}
        style={{
          transform: `translate(${btnLayout.rightX}px, ${btnLayout.rightY}px) scale(${btnLayout.scale})`,
          transformOrigin: 'bottom right',
        }}
        onPointerDown={(e) => {
          if (!editingLayout) return;
          e.stopPropagation();
          safeCapturePointer(e.currentTarget, e.pointerId);
          dragClusterRef.current = {
            side: 'right',
            startX: e.clientX,
            startY: e.clientY,
            origX: btnLayout.rightX,
            origY: btnLayout.rightY,
          };
        }}
        onPointerMove={(e) => {
          if (!editingLayout || dragClusterRef.current?.side !== 'right') return;
          const dx = e.clientX - dragClusterRef.current.startX;
          const dy = e.clientY - dragClusterRef.current.startY;
          setBtnLayout((prev) => ({
            ...prev,
            rightX: dragClusterRef.current!.origX + dx,
            rightY: dragClusterRef.current!.origY + dy,
          }));
        }}
        onPointerUp={() => {
          if (dragClusterRef.current?.side === 'right') {
            dragClusterRef.current = null;
            saveLayout(btnLayout);
          }
        }}
      >
        {/* Contextual Vehicle / Heist / C4 Action Prompts */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {inVehicle ? (
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                onVehicleInteract();
              }}
              className="touch-none flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 bg-rose-500/92 text-white border-rose-200 font-display text-[10px] font-extrabold tracking-wide shadow-lg active:scale-95"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>BAJAR</span>
            </button>
          ) : hud.nearbyVehiclePrompt ? (
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                onVehicleInteract();
              }}
              className="touch-none flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 bg-sky-500 text-slate-950 border-sky-200 font-display text-[10px] font-extrabold tracking-wide shadow-lg active:scale-95"
            >
              {hud.nearbyVehiclePrompt.kind === 'police_heli' ||
              hud.nearbyVehiclePrompt.kind === 'police_plane' ? (
                <Plane className="w-3.5 h-3.5" />
              ) : (
                <Car className="w-3.5 h-3.5" />
              )}
              <span>
                {hud.nearbyVehiclePrompt.asPassenger
                  ? `PASAJERO (${hud.nearbyVehiclePrompt.occupiedSeats ?? 1}/${hud.nearbyVehiclePrompt.maxSeats ?? 4})`
                  : `SUBIR ${hud.nearbyVehiclePrompt.kind === 'police_heli' || hud.nearbyVehiclePrompt.kind === 'police_plane' ? 'AIRE' : 'AUTO'}`}
              </span>
            </button>
          ) : null}

          {!inVehicle && hud.nearbyHeist && (hud.nearbyHeist.canRob || hud.nearbyHeist.canSecure) && (
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => onDefuse(true),
                () => onDefuse(false)
              )}
              className={`touch-none flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 font-display text-[10px] font-extrabold tracking-wide shadow-lg active:scale-95 ${
                hud.nearbyHeist.canRob
                  ? 'bg-amber-400 text-slate-950 border-amber-100'
                  : 'bg-sky-400 text-slate-950 border-sky-100'
              }`}
            >
              {hud.nearbyHeist.canRob ? <DollarSign className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{hud.nearbyHeist.canRob ? 'ROBAR' : 'ASEGURAR'}</span>
            </button>
          )}

          {!inVehicle && hud.mode === 'atraco' && (hud.bomb?.canDefuse || hud.bomb?.canPlant) && (
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => onDefuse(true),
                () => onDefuse(false)
              )}
              className={`touch-none flex items-center gap-1.5 px-3 py-1.5 rounded-sm border-2 font-display text-[10px] font-extrabold tracking-wide shadow-lg active:scale-95 ${
                hud.bomb?.canPlant
                  ? 'bg-rose-500 text-white border-rose-200'
                  : 'bg-emerald-500 text-slate-950 border-emerald-200'
              }`}
            >
              <Bomb className="w-3.5 h-3.5" />
              <span>{hud.bomb?.canPlant ? 'PLANTAR C4' : 'DESACTIVAR'}</span>
            </button>
          )}
        </div>

        {/* Driver Vehicle Utility Row */}
        {isDrivingVehicle && (
          <div className="flex flex-wrap justify-end items-center gap-1.5 pointer-events-auto">
            {!inAircraft && hud.activeVehicle && !hud.activeVehicle.ignition.engineOn && (
              <button
                type="button"
                aria-label="Arrancar motor"
                onTouchStart={(e) => e.stopPropagation()}
                {...makeHoldHandlers(
                  () => {
                    setIgnitionHeld(true);
                    onIgnition(true);
                  },
                  () => {
                    setIgnitionHeld(false);
                    onIgnition(false);
                  }
                )}
                className={`touch-none flex items-center gap-1 px-2.5 py-1.5 rounded-sm border text-[9.5px] font-extrabold ${
                  ignitionHeld
                    ? 'bg-emerald-400 text-slate-950 border-white'
                    : 'bg-[#0a0f18]/88 border-emerald-400/70 text-emerald-300'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{hud.activeVehicle.ignition.cranking ? 'SUELTA' : 'ARRANCAR'}</span>
              </button>
            )}

            {!inAircraft &&
              hud.activeVehicle?.refuel?.compatible &&
              hud.activeVehicle.fuelPct < 100 && (
                <button
                  type="button"
                  aria-label="Repostar"
                  onTouchStart={(e) => e.stopPropagation()}
                  {...makeHoldHandlers(
                    () => onRefuel(true),
                    () => onRefuel(false)
                  )}
                  className="touch-none flex items-center gap-1 px-2.5 py-1.5 rounded-sm border bg-[#0a0f18]/88 border-amber-400/70 text-amber-300 text-[9.5px] font-extrabold"
                >
                  <span>REPOSTAR</span>
                </button>
              )}

            {!inAircraft && (
              <button
                type="button"
                aria-label="Claxon"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHorn();
                }}
                className="touch-none w-9 h-9 rounded-sm border bg-[#0a0f18]/88 border-white/30 text-white active:bg-white/25 flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}

            {hasSirenVehicle && (
              <button
                type="button"
                aria-label="Sirena policial"
                onTouchStart={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSiren();
                }}
                className={`touch-none w-9 h-9 rounded-sm border flex items-center justify-center ${
                  hud.activeVehicle?.sirenActive
                    ? 'bg-sky-500 text-slate-950 border-white'
                    : 'bg-[#0a0f18]/88 border-sky-400/65 text-sky-300'
                }`}
              >
                <Siren className="w-4 h-4" />
              </button>
            )}

            {!inAircraft && (
              <>
                <button
                  type="button"
                  aria-label="Freno de mano y derrape"
                  onTouchStart={(e) => e.stopPropagation()}
                  {...makeHoldHandlers(
                    () => {
                      setDriftHeld(true);
                      onAscend(true);
                    },
                    () => {
                      setDriftHeld(false);
                      onAscend(false);
                    }
                  )}
                  className={`touch-none px-2.5 py-1.5 rounded-sm border text-[9.5px] font-extrabold ${
                    driftHeld
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-[#0a0f18]/88 border-amber-400/70 text-amber-300'
                  }`}
                >
                  DRIFT
                </button>
                <button
                  type="button"
                  aria-label="Turbo"
                  onTouchStart={(e) => e.stopPropagation()}
                  {...makeHoldHandlers(
                    () => {
                      setTurboHeld(true);
                      onDescend(true);
                    },
                    () => {
                      setTurboHeld(false);
                      onDescend(false);
                    }
                  )}
                  className={`touch-none flex items-center gap-1 px-2.5 py-1.5 rounded-sm border text-[9.5px] font-extrabold ${
                    turboHeld
                      ? 'bg-sky-400 text-slate-950 border-white'
                      : 'bg-sky-500/85 text-slate-950 border-sky-200'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>TURBO</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Primary Thumb Row */}
        {isDrivingVehicle && !inAircraft ? (
          <div className="flex items-end gap-2.5 pointer-events-auto">
            <button
              type="button"
              aria-label="Freno y reversa"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => {
                  setThrottleDir(-1);
                  onThrottle(-1);
                },
                () => {
                  setThrottleDir(0);
                  onThrottle(0);
                }
              )}
              className={`touch-none w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] rounded-md border-2 flex flex-col items-center justify-center shadow-lg transition-transform ${
                throttleDir === -1
                  ? 'bg-rose-500 text-white border-white scale-95'
                  : 'bg-[#0a0f18]/90 text-rose-300 border-rose-400/75'
              }`}
            >
              <ArrowDown className="w-4 h-4" />
              <span className="text-[8.5px] font-extrabold tracking-wide mt-0.5">FRENO</span>
            </button>

            <button
              type="button"
              aria-label="Acelerar"
              onTouchStart={(e) => e.stopPropagation()}
              {...makeHoldHandlers(
                () => {
                  setThrottleDir(1);
                  onThrottle(1);
                },
                () => {
                  setThrottleDir(0);
                  onThrottle(0);
                }
              )}
              className={`touch-none w-[68px] h-[74px] sm:w-[74px] sm:h-[80px] rounded-md border-2 flex flex-col items-center justify-center shadow-xl transition-transform ${
                throttleDir === 1
                  ? 'bg-emerald-400 text-slate-950 border-white scale-95'
                  : 'bg-emerald-500/90 text-slate-950 border-emerald-200'
              }`}
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[9.5px] font-extrabold tracking-wider mt-0.5">ACEL</span>
            </button>
          </div>
        ) : (
          /* Clean 2-Row Ergonomic Combat Arc (Reload + Jump above, ADS + Big Fire below) */
          <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
            {!isDrivingVehicle && (
              <div className="flex items-center gap-2.5 pr-1">
                {!activeIsMelee && !hud.grenadeEquipped && !hud.c4Equipped && (
                  <button
                    type="button"
                    aria-label="Recargar"
                    onTouchStart={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onReload();
                    }}
                    className="touch-none w-11 h-11 rounded-full border-2 bg-[#0a0f18]/84 border-white/35 text-white active:bg-white/25 flex items-center justify-center"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                )}

                {!isPassenger && (
                  <button
                    type="button"
                    aria-label="Saltar"
                    onTouchStart={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onJump();
                    }}
                    className="touch-none w-12 h-12 rounded-full border-2 bg-[#0a0f18]/84 border-emerald-400/80 text-emerald-300 active:bg-emerald-400/30 flex flex-col items-center justify-center"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span className="text-[8px] font-bold leading-none">SALTO</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-end gap-3">
              {!isDrivingVehicle && (
                <button
                  type="button"
                  aria-label={activeIsMelee ? 'Bloquear' : 'Apuntar'}
                  onTouchStart={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const next = !adsActive;
                    setAdsActive(next);
                    onAds(next);
                  }}
                  className={`touch-none w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center mb-1 ${
                    adsActive || hud.isAds
                      ? 'bg-sky-400 text-slate-950 border-white'
                      : 'bg-[#0a0f18]/84 border-sky-400/65 text-sky-300 active:bg-sky-400/25'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                  <span className="text-[8px] font-bold leading-none mt-0.5">
                    {activeIsMelee ? 'PARRY' : 'MIRA'}
                  </span>
                </button>
              )}

              {/* Primary Fire / Aircraft Cannon / Passenger Drive-by Button (Supports Drag-to-Aim) */}
              {(!isDrivingVehicle || hud.activeVehicle?.hasWeapon) && (
                <button
                  ref={fireBtnRef}
                  type="button"
                  aria-label="Disparar o atacar"
                  onMouseDown={(e) => {
                    if (e.button !== 0 || editingLayout) return;
                    e.stopPropagation();
                    fireMouseActive.current = true;
                    fireLast.current = { x: e.clientX, y: e.clientY };
                    setFireActive(true);
                    onFire(true);
                  }}
                  className={`touch-none w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-full border-2 flex flex-col items-center justify-center shadow-xl transition-transform ${
                    fireActive
                      ? 'bg-red-500 text-white border-amber-200 scale-95 shadow-red-500/40'
                      : 'bg-amber-500/92 text-slate-950 border-amber-200 shadow-amber-500/25'
                  }`}
                >
                  <Crosshair className="w-5 h-5" />
                  <span className="text-[9.5px] font-extrabold tracking-wider mt-0.5">
                    {inAircraft
                      ? 'CAÑÓN'
                      : hud.grenadeEquipped
                      ? 'LANZAR'
                      : hud.c4Equipped
                      ? 'C4'
                      : activeIsMelee
                      ? 'ATACAR'
                      : 'FUEGO'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
