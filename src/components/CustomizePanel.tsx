import { useEffect, useMemo, useState } from 'react';
import {
  COSMETIC_BODIES,
  COSMETIC_BEARDS,
  COSMETIC_FACES,
  COSMETIC_FACTION,
  COSMETIC_GLASSES,
  COSMETIC_HAIR,
  COSMETIC_MASKS,
  COSMETIC_GLOVES,
  COSMETIC_HELMETS,
  COSMETIC_PANTS,
  COSMETIC_KILL_EFFECTS,
  COSMETIC_SHIRTS,
  COSMETIC_SUITS,
  CosmeticFaction,
  CosmeticLoadout,
  DEFAULT_COSMETICS,
  HAIR_COLORS,
  BeardId,
  FaceId,
  GlassesId,
  MaskId,
  HairId,
  HelmetCosmeticId,
  KillEffectId,
  GloveCosmeticId,
  PantsCosmeticId,
  SHIRT_COLORS,
  ShirtCosmeticId,
  SuitCosmeticId,
} from '../game/types';
import { CharacterPreview } from './CharacterPreview';
import { Check, Lock, Save, Shirt, Shield, X } from 'lucide-react';

interface CustomizePanelProps {
  cosmetics: CosmeticLoadout;
  team: 'ct' | 't';
  playerName: string;
  canSave: boolean;
  saving?: boolean;
  onTeamChange: (team: 'ct' | 't') => void;
  onSave: (cosmetics: CosmeticLoadout) => void;
  onClose: () => void;
}

const FACTION_LABEL: Record<Exclude<CosmeticFaction, 'any'>, string> = {
  ct: 'POLICÍA',
  t: 'MALANDRO',
};

function OptionButton({
  active,
  locked,
  label,
  hint,
  swatch,
  onClick,
}: {
  active: boolean;
  locked?: boolean;
  label: string;
  hint?: string;
  swatch?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={locked}
      className={`relative flex items-center gap-2 px-2.5 py-2 rounded-sm border text-left transition-colors cursor-pointer ${
        active
          ? 'border-amber-400/80 bg-amber-500/15 text-white'
          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:bg-white/[0.06]'
      } ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      {swatch ? (
        <span
          className="w-4 h-4 rounded-xs border border-white/30 shrink-0"
          style={{ backgroundColor: swatch }}
        />
      ) : null}
      <span className="min-w-0">
        <span className="block text-[11px] font-bold truncate">{label}</span>
        {hint ? <span className="block text-[10px] text-slate-400 truncate">{hint}</span> : null}
      </span>
      {active && !locked ? <Check className="w-3.5 h-3.5 text-amber-300 ml-auto shrink-0" /> : null}
      {locked ? <Lock className="w-3 h-3 text-slate-500 ml-auto shrink-0" /> : null}
    </button>
  );
}

export function CustomizePanel({
  cosmetics,
  team,
  playerName,
  canSave,
  saving,
  onTeamChange,
  onSave,
  onClose,
}: CustomizePanelProps) {
  const [draft, setDraft] = useState<CosmeticLoadout>({ ...cosmetics });

  useEffect(() => {
    setDraft({ ...cosmetics });
  }, [cosmetics]);

  const allowed = (faction: CosmeticFaction) => faction === 'any' || faction === team;

  const helmets = useMemo(
    () => (Object.values(COSMETIC_HELMETS) as Array<(typeof COSMETIC_HELMETS)[HelmetCosmeticId]>),
    []
  );
  const suits = useMemo(
    () => (Object.values(COSMETIC_SUITS) as Array<(typeof COSMETIC_SUITS)[SuitCosmeticId]>),
    []
  );
  const shirts = useMemo(
    () => (Object.values(COSMETIC_SHIRTS) as Array<(typeof COSMETIC_SHIRTS)[ShirtCosmeticId]>),
    []
  );
  const pants = useMemo(
    () => (Object.values(COSMETIC_PANTS) as Array<(typeof COSMETIC_PANTS)[PantsCosmeticId]>),
    []
  );
  const gloves = useMemo(
    () => (Object.values(COSMETIC_GLOVES) as Array<(typeof COSMETIC_GLOVES)[GloveCosmeticId]>),
    []
  );
  const killEffects = useMemo(
    () => (Object.values(COSMETIC_KILL_EFFECTS) as Array<(typeof COSMETIC_KILL_EFFECTS)[KillEffectId]>),
    []
  );

  const patch = (partial: Partial<CosmeticLoadout>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070c]/90 backdrop-blur-sm p-3 sm:p-6 overflow-hidden">
      <div className="w-full max-w-5xl h-full max-h-[92vh] flex flex-col bg-[#0b111a] border border-white/12 rounded-md shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Shirt className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
              Personalización del personaje
            </h2>
            <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
              {playerName}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex rounded-sm border border-white/15 overflow-hidden">
              {(['ct', 't'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onTeamChange(side)}
                  className={`px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    team === side
                      ? side === 'ct'
                        ? 'bg-sky-500/25 text-sky-100'
                        : 'bg-rose-500/25 text-rose-100'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {side === 'ct' ? 'Policía' : 'Malandro'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-sm cursor-pointer"
              aria-label="Cerrar personalización"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Visor 3D */}
          <div className="md:w-[42%] h-52 md:h-auto shrink-0 bg-gradient-to-b from-[#0e1622] to-[#080c12] border-b md:border-b-0 md:border-r border-white/10 relative">
            <CharacterPreview cosmetics={draft} team={team} className="w-full h-full" />
            <div className="absolute bottom-2 left-0 right-0 text-center text-[10px] text-slate-500 pointer-events-none">
              Arrastra para girar
            </div>
            <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 bg-black/45 rounded-sm">
              {team === 'ct' ? (
                <Shield className="w-3 h-3 text-sky-300" />
              ) : (
                <Shirt className="w-3 h-3 text-rose-300" />
              )}
              <span
                className={`text-[10px] font-bold ${
                  team === 'ct' ? 'text-sky-200' : 'text-rose-200'
                }`}
              >
                {team === 'ct' ? 'POLICÍA' : 'MALANDRO'}
              </span>
            </div>
          </div>

          {/* Opciones */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-3 space-y-4">
            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Traje
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {suits.map((suit) => {
                  const faction = COSMETIC_FACTION.suit[suit.id];
                  return (
                    <OptionButton
                      key={suit.id}
                      active={draft.suit === suit.id}
                      locked={!allowed(faction)}
                      label={suit.name}
                      hint={faction === 'any' ? suit.desc : `Solo ${FACTION_LABEL[faction].toLowerCase()}`}
                      swatch={suit.swatch}
                      onClick={() => patch({ suit: suit.id })}
                    />
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Casco / gorro
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {helmets.map((helmet) => {
                  const faction = COSMETIC_FACTION.helmet[helmet.id];
                  return (
                    <OptionButton
                      key={helmet.id}
                      active={draft.helmet === helmet.id}
                      locked={!allowed(faction)}
                      label={helmet.name}
                      hint={faction === 'any' ? helmet.desc : `Solo ${FACTION_LABEL[faction].toLowerCase()}`}
                      onClick={() => patch({ helmet: helmet.id })}
                    />
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Cuerpo
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {(['tactical', 'casual'] as const).map((id) => (
                  <OptionButton
                    key={id}
                    active={draft.outfit === id}
                    label={COSMETIC_BODIES[id].name}
                    hint={COSMETIC_BODIES[id].desc}
                    onClick={() => patch({ outfit: id })}
                  />
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Camiseta
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {shirts.map((shirt) => {
                  const faction = COSMETIC_FACTION.shirt[shirt.id];
                  return (
                    <OptionButton
                      key={shirt.id}
                      active={draft.shirt === shirt.id}
                      locked={!allowed(faction)}
                      label={shirt.name}
                      hint={faction === 'any' ? shirt.desc : `Solo ${FACTION_LABEL[faction].toLowerCase()}`}
                      onClick={() => patch({ shirt: shirt.id })}
                    />
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-2 bg-white/[0.03] border border-white/10 rounded-sm">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-200">Chaleco antibalas</p>
                  <p className="text-[10px] text-slate-500">
                    Apágalo para una skin de solo camiseta
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ vest: !draft.vest })}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-sm border transition-colors cursor-pointer shrink-0 ${
                    draft.vest
                      ? 'text-emerald-100 bg-emerald-500/25 border-emerald-400/50'
                      : 'text-slate-300 bg-white/5 border-white/15'
                  }`}
                >
                  {draft.vest ? 'Con chaleco' : 'Solo camiseta'}
                </button>
              </div>

              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-3 mb-1.5">
                Color de camiseta
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {SHIRT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => patch({ shirtColor: color })}
                    className={`w-7 h-7 rounded-sm border-2 transition-transform cursor-pointer hover:scale-105 ${
                      draft.shirtColor.toUpperCase() === color.toUpperCase()
                        ? 'border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Color ${color}`}
                  />
                ))}
                <label className="ml-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                  Otro
                  <input
                    type="color"
                    value={draft.shirtColor}
                    onChange={(e) => patch({ shirtColor: e.target.value.toUpperCase() })}
                    className="w-7 h-7 bg-transparent border border-white/20 rounded-sm cursor-pointer"
                  />
                </label>
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Pantalón
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {pants.map((item) => {
                  const faction = COSMETIC_FACTION.pants[item.id];
                  return (
                    <OptionButton
                      key={item.id}
                      active={draft.pants === item.id}
                      locked={!allowed(faction)}
                      label={item.name}
                      hint={item.desc}
                      onClick={() => patch({ pants: item.id })}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {SHIRT_COLORS.map((color) => (
                  <button
                    key={`p-${color}`}
                    type="button"
                    onClick={() => patch({ pantsColor: color })}
                    className={`w-7 h-7 rounded-sm border-2 transition-transform cursor-pointer hover:scale-105 ${
                      draft.pantsColor.toUpperCase() === color.toUpperCase()
                        ? 'border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Color de pantalón ${color}`}
                  />
                ))}
                <label className="ml-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                  Otro
                  <input
                    type="color"
                    value={draft.pantsColor}
                    onChange={(e) => patch({ pantsColor: e.target.value.toUpperCase() })}
                    className="w-7 h-7 bg-transparent border border-white/20 rounded-sm cursor-pointer"
                  />
                </label>
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Guantes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {gloves.map((item) => {
                  const faction = COSMETIC_FACTION.gloves[item.id];
                  return (
                    <OptionButton
                      key={item.id}
                      active={draft.gloves === item.id}
                      locked={!allowed(faction)}
                      label={item.name}
                      hint={faction === 'any' ? item.desc : `Solo ${FACTION_LABEL[faction].toLowerCase()}`}
                      onClick={() => patch({ gloves: item.id })}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {SHIRT_COLORS.slice(0, 14).map((color) => (
                  <button
                    key={`g-${color}`}
                    type="button"
                    onClick={() => patch({ glovesColor: color })}
                    className={`w-7 h-7 rounded-sm border-2 transition-transform cursor-pointer hover:scale-105 ${
                      draft.glovesColor.toUpperCase() === color.toUpperCase()
                        ? 'border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Color de guantes ${color}`}
                  />
                ))}
                <label className="ml-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                  Otro
                  <input
                    type="color"
                    value={draft.glovesColor}
                    onChange={(e) => patch({ glovesColor: e.target.value.toUpperCase() })}
                    className="w-7 h-7 bg-transparent border border-white/20 rounded-sm cursor-pointer"
                  />
                </label>
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Pelo
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(Object.values(COSMETIC_HAIR) as Array<(typeof COSMETIC_HAIR)[HairId]>).map((item) => (
                  <OptionButton
                    key={item.id}
                    active={draft.hair === item.id}
                    label={item.name}
                    hint={item.desc}
                    onClick={() => patch({ hair: item.id })}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {HAIR_COLORS.map((color) => (
                  <button
                    key={`h-${color}`}
                    type="button"
                    onClick={() => patch({ hairColor: color })}
                    className={`w-7 h-7 rounded-sm border-2 transition-transform cursor-pointer hover:scale-105 ${
                      draft.hairColor.toUpperCase() === color.toUpperCase()
                        ? 'border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Color de pelo ${color}`}
                  />
                ))}
              </div>
              <p className="text-[10px] text-slate-500 mt-1.5">
                El pelo se ve con gorra, gorro, bandana o boina; los cascos completos lo tapan.
              </p>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Capucha
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.values(COSMETIC_MASKS) as Array<(typeof COSMETIC_MASKS)[MaskId]>).map(
                  (item) => (
                    <OptionButton
                      key={item.id}
                      active={draft.mask === item.id}
                      label={item.name}
                      hint={item.desc}
                      onClick={() => patch({ mask: item.id })}
                    />
                  )
                )}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Barba
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.values(COSMETIC_BEARDS) as Array<(typeof COSMETIC_BEARDS)[BeardId]>).map(
                  (item) => (
                    <OptionButton
                      key={item.id}
                      active={draft.beard === item.id}
                      label={item.name}
                      hint={item.desc}
                      onClick={() => patch({ beard: item.id })}
                    />
                  )
                )}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Lentes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.values(COSMETIC_GLASSES) as Array<(typeof COSMETIC_GLASSES)[GlassesId]>).map(
                  (item) => (
                    <OptionButton
                      key={item.id}
                      active={draft.glasses === item.id}
                      label={item.name}
                      hint={item.desc}
                      onClick={() => patch({ glasses: item.id })}
                    />
                  )
                )}
              </div>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Rostro
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.values(COSMETIC_FACES) as Array<(typeof COSMETIC_FACES)[FaceId]>).map(
                  (item) => (
                    <OptionButton
                      key={item.id}
                      active={draft.face === item.id}
                      label={item.name}
                      hint={item.desc}
                      onClick={() => patch({ face: item.id })}
                    />
                  )
                )}
              </div>
              <p className="text-[10px] text-slate-500 mt-1.5">
                El rostro parpadea, entrecierra los ojos al apuntar, abre la boca al disparar y
                gesticula al recibir daño.
              </p>
            </section>

            <section>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Efecto de baja
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {killEffects.map((effect) => {
                  const faction = COSMETIC_FACTION.killEffect[effect.id];
                  return (
                    <OptionButton
                      key={effect.id}
                      active={draft.killEffect === effect.id}
                      locked={!allowed(faction)}
                      label={effect.name}
                      hint={faction === 'any' ? effect.desc : `Solo ${FACTION_LABEL[faction].toLowerCase()}`}
                      swatch={effect.swatch}
                      onClick={() => patch({ killEffect: effect.id })}
                    />
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        <footer className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-t border-white/10 bg-black/20">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_COSMETICS })}
            className="text-[11px] text-slate-400 hover:text-white underline underline-offset-2 cursor-pointer"
          >
            Restablecer
          </button>
          <div className="flex items-center gap-2">
            {!canSave ? (
              <span className="text-[10px] text-amber-300/80">
                Inicia sesión para guardar tu skin
              </span>
            ) : null}
            <button
              type="button"
              disabled={!canSave || saving}
              onClick={() => onSave(draft)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-sm transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Guardando…' : 'Guardar skin'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
