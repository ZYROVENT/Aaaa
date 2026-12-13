import React, { useEffect, useState } from 'react';
import { Palette, Shield, Sparkles, X } from 'lucide-react';
import {
  AMMO_PRICE,
  ARMOR_PRICE,
  COSMETIC_HELMETS,
  COSMETIC_KILL_EFFECTS,
  COSMETIC_SUITS,
  CosmeticLoadout,
  DEFAULT_COSMETICS,
  LoadoutSelection,
  MELEE_WEAPONS,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  WEAPON_SPECS,
  WeaponCategory,
  WeaponId,
} from '../game/types';
import { WeaponIcon } from './WeaponIcon';

export type ShopSection = WeaponCategory | 'gear' | 'cosmetics';

interface WeaponShopModalProps {
  mode: 'prematch' | 'shop';
  loadout: LoadoutSelection;
  cosmetics?: CosmeticLoadout;
  initialSection?: ShopSection;
  money?: number;
  armor?: number;
  maxArmor?: number;
  ownedWeapons?: WeaponId[];
  onSelectPrematchWeapon?: (category: WeaponCategory, id: WeaponId) => void;
  onSelectCosmetic?: (partial: Partial<CosmeticLoadout>) => void;
  onBuyWeapon?: (id: WeaponId) => void;
  onBuyArmor?: () => void;
  onBuyAmmo?: () => void;
  onClose: () => void;
  onStartMatch?: () => void;
}

const SECTIONS: Array<{ id: ShopSection; label: string; shopOnly?: boolean }> = [
  { id: 'primary', label: 'Principales' },
  { id: 'secondary', label: 'Secundarias' },
  { id: 'melee', label: 'Cuerpo a Cuerpo' },
  { id: 'gear', label: 'Chaleco y Munición', shopOnly: true },
  { id: 'cosmetics', label: 'Cosméticos' },
];

export const WeaponShopModal: React.FC<WeaponShopModalProps> = ({
  mode,
  loadout,
  cosmetics = DEFAULT_COSMETICS,
  initialSection = 'primary',
  money = 0,
  armor = 100,
  maxArmor = 100,
  ownedWeapons = [],
  onSelectPrematchWeapon,
  onSelectCosmetic,
  onBuyWeapon,
  onBuyArmor,
  onBuyAmmo,
  onClose,
  onStartMatch,
}) => {
  const isShop = mode === 'shop';
  const [section, setSection] = useState<ShopSection>(initialSection);
  const [hoveredWeapon, setHoveredWeapon] = useState<WeaponId>(loadout.primary);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const visibleSections = SECTIONS.filter((s) => isShop || !s.shopOnly);

  const weaponsInSection: WeaponId[] =
    section === 'primary'
      ? PRIMARY_WEAPONS
      : section === 'secondary'
      ? SECONDARY_WEAPONS
      : section === 'melee'
      ? MELEE_WEAPONS
      : [];

  const handleSelectWeapon = (wid: WeaponId) => {
    const spec = WEAPON_SPECS[wid];
    if (isShop) {
      const isOwned = ownedWeapons.includes(wid);
      const isEquipped = loadout[spec.category] === wid;
      if (!isEquipped && (isOwned || money >= spec.price)) {
        onBuyWeapon?.(wid);
      }
    } else {
      onSelectPrematchWeapon?.(spec.category, wid);
    }
    setHoveredWeapon(wid);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (!e.code.startsWith('Digit')) return;
      const num = parseInt(e.code.replace('Digit', ''), 10);
      if (Number.isNaN(num) || num < 1 || num > 9) return;

      if (section === 'gear') {
        if (num === 1 && money >= ARMOR_PRICE && armor < maxArmor) {
          onBuyArmor?.();
        } else if (num === 2 && money >= AMMO_PRICE) {
          onBuyAmmo?.();
        }
        return;
      }

      if (section === 'cosmetics') {
        return;
      }

      const targetId = weaponsInSection[num - 1];
      if (targetId) {
        e.preventDefault();
        handleSelectWeapon(targetId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const previewSpec = WEAPON_SPECS[hoveredWeapon] || WEAPON_SPECS[loadout.primary];
  const activeSuit = COSMETIC_SUITS[cosmetics.suit];
  const activeHelmet = COSMETIC_HELMETS[cosmetics.helmet];
  const activeKillEffect = COSMETIC_KILL_EFFECTS[cosmetics.killEffect];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05080d]/82">
      <div className="w-full max-w-2xl bg-[#0a0f18] border border-white/15 rounded-sm shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Compact Arsenal & Heist Shop Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#0e1420] border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-amber-500 text-slate-950 rounded-xs">
              {isShop ? 'TIENDA [B]' : 'ARSENAL'}
            </span>
            <h2 className="font-display text-base font-bold text-white tracking-wide">
              {isShop
                ? 'Menú de Compra Rápida'
                : 'Equipamiento y Cosméticos (1 Principal · 1 Secundaria · 1 Melee)'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {isShop && (
              <span className="font-mono-tabular text-base font-bold text-emerald-400">
                ${money.toLocaleString('es-ES')}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean 2-Column Body */}
        <div className="flex flex-col sm:flex-row flex-1 min-h-0">
          {/* Left Category & Active 3-Slot Rail */}
          <div className="sm:w-48 bg-[#080c14] border-b sm:border-b-0 sm:border-r border-white/10 p-2.5 flex flex-col justify-between gap-3 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
              {visibleSections.map((sec) => {
                const active = section === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSection(sec.id)}
                    className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xs transition-colors cursor-pointer flex items-center justify-between ${
                      active
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span>{sec.label}</span>
                    {sec.id === 'cosmetics' && (
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/30 shrink-0"
                        style={{ backgroundColor: activeSuit.swatch }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Compact 3-Slot + Cosmetic Summary */}
            <div className="hidden sm:flex flex-col gap-1.5 pt-2.5 border-t border-white/10 font-mono-tabular text-[11px]">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-0.5">
                Ranuras Activas
              </div>
              <div className="flex items-center justify-between gap-1.5 text-slate-200">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-400">[1]</span>
                  <span className="truncate font-semibold">{WEAPON_SPECS[loadout.primary].shortName}</span>
                </div>
                <WeaponIcon id={loadout.primary} className="w-8 h-3.5 text-slate-300 shrink-0" />
              </div>
              <div className="flex items-center justify-between gap-1.5 text-sky-300">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-400">[2]</span>
                  <span className="truncate font-semibold">{WEAPON_SPECS[loadout.secondary].shortName}</span>
                </div>
                <WeaponIcon id={loadout.secondary} className="w-7 h-3.5 text-sky-300 shrink-0" />
              </div>
              <div className="flex items-center justify-between gap-1.5 text-amber-300">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-slate-400">[3]</span>
                  <span className="truncate font-semibold">{WEAPON_SPECS[loadout.melee].shortName}</span>
                </div>
                <WeaponIcon id={loadout.melee} className="w-7 h-3.5 text-amber-300 shrink-0" />
              </div>
              <div className="mt-1 pt-1.5 border-t border-white/10 flex items-center justify-between gap-1.5 text-slate-300">
                <span className="truncate text-[10px]">{activeSuit.name}</span>
                <span
                  className="w-2.5 h-2.5 rounded-xs border border-white/30 shrink-0"
                  style={{ backgroundColor: activeSuit.swatch }}
                />
              </div>
            </div>
          </div>

          {/* Right Fast Buy / Cosmetics List */}
          <div className="flex-1 overflow-y-auto p-3">
            {section === 'gear' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={money < ARMOR_PRICE || armor >= maxArmor}
                  onClick={onBuyArmor}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xs border text-left transition-colors ${
                    money >= ARMOR_PRICE && armor < maxArmor
                      ? 'bg-[#0e1522] border-sky-400/40 hover:border-sky-300 cursor-pointer'
                      : 'bg-white/[0.02] border-white/10 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-5 flex items-center justify-center bg-white/10 text-[11px] font-mono-tabular font-bold text-slate-200 rounded-xs">
                      1
                    </span>
                    <Shield className="w-4 h-4 text-sky-400" />
                    <div>
                      <div className="text-sm font-bold text-white">Chaleco Kevlar Táctico</div>
                      <div className="text-[11px] text-slate-400">
                        Blindaje actual: {armor}/{maxArmor}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-sky-300">
                    {armor >= maxArmor ? 'COMPLETO' : `$${ARMOR_PRICE}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={money < AMMO_PRICE}
                  onClick={onBuyAmmo}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xs border text-left transition-colors ${
                    money >= AMMO_PRICE
                      ? 'bg-[#0e1522] border-amber-400/40 hover:border-amber-300 cursor-pointer'
                      : 'bg-white/[0.02] border-white/10 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-5 flex items-center justify-center bg-white/10 text-[11px] font-mono-tabular font-bold text-slate-200 rounded-xs">
                      2
                    </span>
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <div>
                      <div className="text-sm font-bold text-white">Recarga Completa de Munición</div>
                      <div className="text-[11px] text-slate-400">
                        Llena cargador y reserva de Principal y Secundaria
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                    ${AMMO_PRICE}
                  </span>
                </button>
              </div>
            ) : section === 'cosmetics' ? (
              <div className="space-y-4">
                {/* Helmet / Visor */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Casco y Visor Táctico
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {Object.values(COSMETIC_HELMETS).map((h) => {
                      const active = cosmetics.helmet === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => onSelectCosmetic?.({ helmet: h.id })}
                          className={`px-3 py-2 rounded-xs border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/75 text-white'
                              : 'bg-[#0e1522] border-white/10 hover:border-sky-400/50 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate">{h.name}</span>
                            {active && (
                              <span className="text-[10px] font-mono-tabular font-bold text-amber-300">
                                ACTIVO
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{h.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Suit / Armor Skin */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Blindaje y Traje del Personaje
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {Object.values(COSMETIC_SUITS).map((s) => {
                      const active = cosmetics.suit === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onSelectCosmetic?.({ suit: s.id })}
                          className={`px-3 py-2 rounded-xs border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/75 text-white'
                              : 'bg-[#0e1522] border-white/10 hover:border-sky-400/50 text-slate-200'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-xs border border-white/30 shrink-0"
                            style={{ backgroundColor: s.swatch }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold truncate">{s.name}</span>
                              {active && (
                                <span className="text-[10px] font-mono-tabular font-bold text-amber-300">
                                  ACTIVO
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">{s.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Kill Particle Effect */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Efecto de Eliminación
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {Object.values(COSMETIC_KILL_EFFECTS).map((k) => {
                      const active = cosmetics.killEffect === k.id;
                      return (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => onSelectCosmetic?.({ killEffect: k.id })}
                          className={`px-3 py-2 rounded-xs border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/75 text-white'
                              : 'bg-[#0e1522] border-white/10 hover:border-sky-400/50 text-slate-200'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: k.swatch }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold truncate">{k.name}</span>
                              {active && (
                                <span className="text-[10px] font-mono-tabular font-bold text-amber-300">
                                  ACTIVO
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">{k.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {weaponsInSection.map((wid, idx) => {
                  const spec = WEAPON_SPECS[wid];
                  const isEquipped = loadout[spec.category] === wid;
                  const isOwned = ownedWeapons.includes(wid);
                  const canAfford = !isShop || isOwned || money >= spec.price;
                  const statSummary =
                    spec.category === 'melee'
                      ? `${spec.damage} DMG · ${spec.reach?.toFixed(1) ?? '2.8'}m`
                      : `${spec.pellets > 1 ? `${spec.damage}×${spec.pellets}` : spec.damage} DMG · ${spec.magSize}/${spec.reserveMax}`;

                  return (
                    <button
                      key={wid}
                      type="button"
                      disabled={isEquipped || !canAfford}
                      onMouseEnter={() => setHoveredWeapon(wid)}
                      onClick={() => handleSelectWeapon(wid)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xs border text-left transition-colors ${
                        isEquipped
                          ? 'bg-amber-500/15 border-amber-400/70 cursor-default'
                          : !canAfford
                          ? 'bg-white/[0.02] border-white/10 opacity-50 cursor-not-allowed'
                          : 'bg-[#0e1522] border-white/10 hover:border-sky-400/60 hover:bg-[#131d2e] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 h-5 flex items-center justify-center text-[11px] font-mono-tabular font-bold rounded-xs shrink-0 ${
                            isEquipped ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="w-12 h-6 flex items-center justify-center bg-black/30 border border-white/5 rounded-xs px-1 shrink-0">
                          <WeaponIcon
                            id={wid}
                            className={`w-10 h-5 ${
                              isEquipped ? 'text-amber-300' : 'text-slate-200'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{spec.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                            {statSummary}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono-tabular text-xs font-bold shrink-0">
                        {isEquipped ? (
                          <span className="text-amber-300">EQUIPADO</span>
                        ) : !isShop ? (
                          <span className="text-sky-300">ELEGIR</span>
                        ) : isOwned ? (
                          <span className="text-sky-300">GRATIS</span>
                        ) : (
                          <span className={canAfford ? 'text-emerald-400' : 'text-red-400'}>
                            ${spec.price.toLocaleString('es-ES')}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Slim Bottom Spec Preview & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#0e1420] border-t border-white/10">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 truncate">
            {section === 'gear' ? (
              <span>Pulsa [1] o [2] para compra instantánea</span>
            ) : section === 'cosmetics' ? (
              <>
                <Palette className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="font-semibold text-white">{activeSuit.name}</span>
                <span className="text-slate-400">
                  · {activeHelmet.name} · {activeKillEffect.name}
                </span>
              </>
            ) : (
              <>
                <WeaponIcon id={previewSpec.id} className="w-9 h-4 text-amber-300 shrink-0" />
                <span className="font-semibold text-white">{previewSpec.shortName}</span>
                <span className="text-slate-400"> · {previewSpec.subtitle} · Teclas 1-{weaponsInSection.length}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {mode === 'prematch' && onStartMatch ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 border border-white/15 rounded-xs cursor-pointer"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="px-4 py-1.5 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xs cursor-pointer"
                >
                  Entrar en Partida
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xs cursor-pointer"
              >
                Volver [B / Esc]
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
