import React, { useState } from 'react';
import { Sliders, Volume2, Monitor, Crosshair, X, CloudRain, Sun } from 'lucide-react';
import {
  TIME_OF_DAY_CONFIG,
  TimeOfDayPreset,
  WEATHER_CONFIG,
  WeatherPreset,
} from '../game/types';

export interface GameSettings {
  sensitivity: number;
  adsSensitivity: number;
  invertY: boolean;
  masterVolume: number;
  muted: boolean;
  shadows: boolean;
  renderScale: number;
  viewDistance: number;
  weather: WeatherPreset;
  timeOfDay: TimeOfDayPreset;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  adsSensitivity: 0.75,
  invertY: false,
  masterVolume: 0.85,
  muted: false,
  shadows: true,
  renderScale: 1.0,
  viewDistance: 220,
  weather: 'auto',
  timeOfDay: 'dynamic',
};

const SETTINGS_STORAGE_KEY = 'kestrel_settings_v2';
const LEGACY_SETTINGS_KEY = 'kestrel_settings_v1';

export function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_GAME_SETTINGS, ...JSON.parse(raw) };
    const legacyRaw = localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated: GameSettings = {
        ...DEFAULT_GAME_SETTINGS,
        ...legacy,
        weather: 'auto',
        timeOfDay: 'dynamic',
      };
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_GAME_SETTINGS };
}

export function saveSettings(next: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

interface SettingsModalProps {
  settings: GameSettings;
  mobileControls: boolean;
  onToggleMobileControls: () => void;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

type SettingsTab = 'controls' | 'audio' | 'graphics' | 'sensitivity';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  mobileControls,
  onToggleMobileControls,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('controls');

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...settings, ...patch };
    saveSettings(next);
    onChange(next);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'controls', label: 'Controles', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'audio', label: 'Audio', icon: <Volume2 className="w-3.5 h-3.5" /> },
    { id: 'graphics', label: 'Gráficos', icon: <Monitor className="w-3.5 h-3.5" /> },
    { id: 'sensitivity', label: 'Sensibilidad', icon: <Crosshair className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#06090f]/88 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-[#0d131d] border border-white/15 rounded-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Configuración
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">Ajustes del Juego</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-2 bg-[#090d14] border-b border-white/10">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-bold rounded-xs cursor-pointer transition ${
                tab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'controls' && (
            <>
              <div className="flex items-center justify-between gap-3 p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div>
                  <div className="text-xs font-bold text-white">Controles Táctiles (Móvil)</div>
                  <div className="text-[11px] text-slate-400">
                    Muestra joystick y botones en pantalla (con editor visual en partida)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleMobileControls}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xs cursor-pointer ${
                    mobileControls
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 text-slate-200 border border-white/15'
                  }`}
                >
                  {mobileControls ? 'Activado' : 'Desactivado'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div>
                  <div className="text-xs font-bold text-white">Invertir Eje Y</div>
                  <div className="text-[11px] text-slate-400">Invierte la dirección vertical al apuntar</div>
                </div>
                <button
                  type="button"
                  onClick={() => update({ invertY: !settings.invertY })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xs cursor-pointer ${
                    settings.invertY
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-slate-200 border border-white/15'
                  }`}
                >
                  {settings.invertY ? 'Invertido' : 'Normal'}
                </button>
              </div>

              <div className="p-3 bg-white/[0.02] border border-white/10 rounded-sm text-[11px] text-slate-300 space-y-1">
                <div className="font-bold text-amber-300">Atajos rápidos (PC)</div>
                <div>[WASD] Mover · [Espacio] Saltar · [C] Agachar/Deslizar · [Shift] Sprint</div>
                <div>[1/2/3] Armas · [G/4] Granada · [5] C4 · [H/6] Botiquín · [Q] Inspeccionar</div>
                <div>[E] Robar/Desactivar · [F] Vehículo · [B] Tienda</div>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="flex items-center justify-between text-xs text-white mb-2">
                  <span className="font-bold">Volumen Maestro</span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    {Math.round(settings.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => update({ masterVolume: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-3 p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div>
                  <div className="text-xs font-bold text-white">Silenciar Audio</div>
                  <div className="text-[11px] text-slate-400">Desactiva todos los efectos de sonido</div>
                </div>
                <button
                  type="button"
                  onClick={() => update({ muted: !settings.muted })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xs cursor-pointer ${
                    settings.muted
                      ? 'bg-red-500 text-white'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {settings.muted ? 'Silenciado' : 'Activo'}
                </button>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div className="flex items-center justify-between gap-3 p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div>
                  <div className="text-xs font-bold text-white">Sombras Dinámicas</div>
                  <div className="text-[11px] text-slate-400">
                    Desactívalo en GPU integrada o móvil para más FPS
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => update({ shadows: !settings.shadows })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xs cursor-pointer ${
                    settings.shadows
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/10 text-slate-200 border border-white/15'
                  }`}
                >
                  {settings.shadows ? 'Activadas' : 'Desactivadas'}
                </button>
              </div>

              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="flex items-center justify-between text-xs text-white mb-2">
                  <span className="font-bold">Escala de Resolución</span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    {Math.round(settings.renderScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.1}
                  value={settings.renderScale}
                  onChange={(e) => update({ renderScale: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="flex items-center justify-between text-xs text-white mb-2">
                  <span className="font-bold">Distancia de Visión / Niebla</span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    {settings.viewDistance} m
                  </span>
                </div>
                <input
                  type="range"
                  min={140}
                  max={250}
                  step={10}
                  value={settings.viewDistance}
                  onChange={(e) => update({ viewDistance: parseInt(e.target.value, 10) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-xs text-white">
                  <span className="font-bold flex items-center gap-1.5">
                    <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                    Clima en Combate
                  </span>
                  <span className="text-[11px] text-sky-300 font-semibold">
                    {WEATHER_CONFIG[settings.weather].label}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['clear', 'fog', 'rain', 'storm', 'auto'] as WeatherPreset[]).map((w) => {
                    const active = settings.weather === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => update({ weather: w })}
                        className={`px-2 py-1.5 text-[11px] font-bold rounded-xs border cursor-pointer transition ${
                          active
                            ? 'bg-sky-500 text-slate-950 border-sky-300'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {WEATHER_CONFIG[w].shortLabel}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-400">
                  {WEATHER_CONFIG[settings.weather].hint}
                </div>
              </div>

              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-xs text-white">
                  <span className="font-bold flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    Hora del Día / Iluminación
                  </span>
                  <span className="text-[11px] text-amber-300 font-semibold">
                    {TIME_OF_DAY_CONFIG[settings.timeOfDay].label}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['dawn', 'day', 'sunset', 'night', 'dynamic'] as TimeOfDayPreset[]).map((tod) => {
                    const active = settings.timeOfDay === tod;
                    return (
                      <button
                        key={tod}
                        type="button"
                        onClick={() => update({ timeOfDay: tod })}
                        className={`px-2 py-1.5 text-[11px] font-bold rounded-xs border cursor-pointer transition ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {tod === 'dynamic' ? 'Ciclo' : TIME_OF_DAY_CONFIG[tod].label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-400">
                  {TIME_OF_DAY_CONFIG[settings.timeOfDay].hint}
                </div>
              </div>
            </>
          )}

          {tab === 'sensitivity' && (
            <>
              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="flex items-center justify-between text-xs text-white mb-2">
                  <span className="font-bold">Sensibilidad General (Ratón / Táctil)</span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    {settings.sensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => update({ sensitivity: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="p-3 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="flex items-center justify-between text-xs text-white mb-2">
                  <span className="font-bold">Multiplicador al Apuntar (ADS)</span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    {settings.adsSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.2}
                  step={0.05}
                  value={settings.adsSensitivity}
                  onChange={(e) => update({ adsSensitivity: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-white/10 bg-[#090d14]">
          <button
            type="button"
            onClick={() => {
              const def = { ...DEFAULT_GAME_SETTINGS };
              saveSettings(def);
              onChange(def);
            }}
            className="px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-sm cursor-pointer"
          >
            Restablecer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-sm cursor-pointer"
          >
            Guardar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
