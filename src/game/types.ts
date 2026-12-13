export type GamePhase = 'title' | 'team_select' | 'playing' | 'paused' | 'gameover' | 'victory';

export type DifficultyId = 'recruit' | 'veteran' | 'elite';

export type MapId = 'justice_city' | 'dust_citadel' | 'cyber_nexus' | 'custom';

export interface MapMeta {
  id: MapId;
  name: string;
  subtitle: string;
  siteALabel: string;
  siteBLabel: string;
  themeColor: string;
}

export const MAP_CONFIG: Record<MapId, MapMeta> = {
  justice_city: {
    id: 'justice_city',
    name: 'Ciudad Justicia',
    subtitle: 'Ciudad Gigante 800m · Centro, Parque, Puerto, Barrio, Polígono y Aeropuerto',
    siteALabel: 'BANCO CENTRAL',
    siteBLabel: 'JOYERÍA',
    themeColor: '#38BDF8',
  },
  dust_citadel: {
    id: 'dust_citadel',
    name: 'Ciudadela del Atraco',
    subtitle: 'Distrito Árido · Bóvedas A / B y Puente Central',
    siteALabel: 'BÓVEDA A',
    siteBLabel: 'BÓVEDA B',
    themeColor: '#F59E0B',
  },
  cyber_nexus: {
    id: 'cyber_nexus',
    name: 'Banco Cyber Nexus',
    subtitle: 'Complejo Tecnológico · Servidores A / B',
    siteALabel: 'SERVIDOR A',
    siteBLabel: 'SERVIDOR B',
    themeColor: '#22D3EE',
  },
  custom: {
    id: 'custom',
    name: 'Mapa Personalizado',
    subtitle: 'Creado en el Editor de Mapas 3D',
    siteALabel: 'BÓVEDA A',
    siteBLabel: 'BÓVEDA B',
    themeColor: '#10B981',
  },
};

export type ActiveWeatherKind = 'clear' | 'fog' | 'rain' | 'storm';
export type WeatherPreset = ActiveWeatherKind | 'auto';
export type TimeOfDayPreset = 'dawn' | 'day' | 'sunset' | 'night' | 'dynamic';

export interface WeatherMeta {
  id: WeatherPreset;
  label: string;
  shortLabel: string;
  hint: string;
}

export const WEATHER_CONFIG: Record<WeatherPreset, WeatherMeta> = {
  clear: {
    id: 'clear',
    label: 'Despejado',
    shortLabel: 'Claro',
    hint: 'Cielo limpio y visibilidad máxima',
  },
  fog: {
    id: 'fog',
    label: 'Niebla Densa',
    shortLabel: 'Niebla',
    hint: 'Bruma táctica de corto alcance',
  },
  rain: {
    id: 'rain',
    label: 'Lluvia Intensa',
    shortLabel: 'Lluvia',
    hint: 'Precipitación continua y cielo nublado',
  },
  storm: {
    id: 'storm',
    label: 'Tormenta Eléctrica',
    shortLabel: 'Tormenta',
    hint: 'Lluvia fuerte, niebla y relámpagos',
  },
  auto: {
    id: 'auto',
    label: 'Clima Dinámico',
    shortLabel: 'Auto',
    hint: 'Lluvia aleatoria ~1 día de cada 4 días',
  },
};

export interface TimeOfDayMeta {
  id: TimeOfDayPreset;
  label: string;
  shortLabel: string;
  hint: string;
}

export const TIME_OF_DAY_CONFIG: Record<TimeOfDayPreset, TimeOfDayMeta> = {
  dawn: {
    id: 'dawn',
    label: 'Amanecer',
    shortLabel: '06:15',
    hint: 'Bruma matinal y luz cálida baja',
  },
  day: {
    id: 'day',
    label: 'Mediodía',
    shortLabel: '13:00',
    hint: 'Luz solar directa y nítida',
  },
  sunset: {
    id: 'sunset',
    label: 'Atardecer',
    shortLabel: '18:30',
    hint: 'Cielo dorado y sombras alargadas',
  },
  night: {
    id: 'night',
    label: 'Noche',
    shortLabel: '23:30',
    hint: 'Cielo estrellado y luz lunar fría',
  },
  dynamic: {
    id: 'dynamic',
    label: 'Ciclo 20 min',
    shortLabel: 'Ciclo 24h',
    hint: '10 min de día a noche y 10 min de noche a día',
  },
};

export const MAX_ROOM_PLAYERS = 16;
export type RoomCapacity = 8 | 12 | 16;

export type GameModeId = 'ciudad' | 'atraco' | 'botin';

export interface GameModeMeta {
  id: GameModeId;
  label: string;
  shortLabel: string;
  isTeamMode: boolean;
  isRoundBased: boolean;
  isCtf: boolean;
  isBomb?: boolean;
  isOpenWorld?: boolean;
  ctAllyBots: number;
  tEnemyBots: number;
}

export const GAME_MODE_CONFIG: Record<GameModeId, GameModeMeta> = {
  ciudad: {
    id: 'ciudad',
    label: 'Mundo Abierto · Atracos',
    shortLabel: 'CIUDAD',
    isTeamMode: true,
    isRoundBased: false,
    isCtf: false,
    isOpenWorld: true,
    ctAllyBots: 7,
    tEnemyBots: 8,
  },
  atraco: {
    id: 'atraco',
    label: 'Gran Atraco C4',
    shortLabel: 'ATRACO C4',
    isTeamMode: true,
    isRoundBased: true,
    isCtf: false,
    isBomb: true,
    ctAllyBots: 7,
    tEnemyBots: 8,
  },
  botin: {
    id: 'botin',
    label: 'Robo de Botín',
    shortLabel: 'BOTÍN',
    isTeamMode: true,
    isRoundBased: false,
    isCtf: true,
    ctAllyBots: 7,
    tEnemyBots: 8,
  },
};

export function isTeamGameMode(mode: GameModeId): boolean {
  return GAME_MODE_CONFIG[mode].isTeamMode;
}

export interface RoomSummary {
  id: string;
  name: string;
  mode: GameModeId;
  mapId: MapId;
  maxPlayers: RoomCapacity;
  activePlayers: number;
  ctScore?: number;
  tScore?: number;
  hostType: 'singleplayer_bots' | 'render_multiplayer';
}

export interface RoomChatMessage {
  id: number;
  clientId: string;
  name: string;
  team: TeamId;
  clanTag?: string | null;
  text: string;
}

export type FuelType = 'gas' | 'diesel' | 'electric';

export type VehicleKind =
  | 'police_car'
  | 'swat_van'
  | 'sports_car'
  | 'suv'
  | 'muscle_car'
  | 'pickup_4x4'
  | 'ambulance'
  | 'bus_city'
  | 'truck_cargo'
  | 'taxi'
  | 'moto_sport'
  | 'moto_police'
  | 'police_heli'
  | 'police_plane'
  | 'cybertruck'
  | 'tesla_sedan'
  | 'tesla_suv'
  | 'lambo'
  | 'ferrari'
  | 'gtr'
  | 'moto_chopper'
  | 'moto_dirt'
  | 'moto_cruiser';

export type VehicleDamageStage = 'ok' | 'smoke' | 'fire' | 'burnt';

export interface VehicleIgnitionHud {
  engineOn: boolean;
  cranking: boolean;
  needle: number;
  zoneStart: number;
  zoneEnd: number;
  lastResult: 'idle' | 'success' | 'stall' | 'no_fuel' | 'flooded';
}

export interface VehicleHudState {
  id: number;
  kind: VehicleKind;
  name: string;
  isAircraft: boolean;
  isHeli: boolean;
  isPlane: boolean;
  isMoto: boolean;
  hasWeapon: boolean;
  speedKmh: number;
  altitude: number;
  sirenActive: boolean;
  damageStage: VehicleDamageStage;
  fuelType: FuelType;
  fuelPct: number;
  seats: number;
  seatIndex: number;
  isDriver: boolean;
  occupiedSeats: number;
  canDriveBy: boolean;
  refuel: {
    canRefuel: boolean;
    stationName: string;
    progress: number;
    compatible: boolean;
  } | null;
  ignition: VehicleIgnitionHud;
}

export type HeistCategory =
  | 'bank'
  | 'casino'
  | 'jewelry'
  | 'warehouse'
  | 'market'
  | 'port'
  | 'gas_station'
  | 'military'
  | 'atm'
  | 'convoy'
  | 'tech_store'
  | 'house'
  | 'office';

export interface HeistSpotHud {
  id: string;
  name: string;
  category: HeistCategory;
  reward: number;
  progress: number;
  cooldown: number;
  canRob: boolean;
  isRobbing: boolean;
  isRobbedAlert: boolean;
  canSecure: boolean;
}

export interface ElevatorFloorHud {
  index: number;
  label: string;
  hasHeist: boolean;
}

export interface NearbyElevatorHud {
  elevatorId: string;
  buildingName: string;
  inside: boolean;
  playerFloor: number;
  currentFloor: number;
  targetFloor: number;
  moving: boolean;
  floors: ElevatorFloorHud[];
}

export interface ClanInfo {
  id: string;
  name: string;
  tag: string;
  color: string;
  faction: 'any' | 'ct' | 't';
  membersCount: number;
  bankCash: number;
  wins: number;
  isCustom?: boolean;
}

export type CtfFlagStatus = 'base' | 'carried' | 'dropped';

export interface CtfHudState {
  ctCaptures: number;
  tCaptures: number;
  maxCaptures: number;
  ctFlagStatus: CtfFlagStatus;
  tFlagStatus: CtfFlagStatus;
  playerCarryingFlag: boolean;
  ctFlagHolder: string | null;
  tFlagHolder: string | null;
  respawnTimer: number;
}

export interface BombHudState {
  status: 'carrying' | 'dropped' | 'planted' | 'defused' | 'exploded';
  site: 'A' | 'B' | null;
  timer: number;
  maxTimer: number;
  defuseProgress: number;
  canDefuse: boolean;
  isDefusing: boolean;
  playerCarryingBomb?: boolean;
  canPlant?: boolean;
  isPlanting?: boolean;
  plantProgress?: number;
  carrierName: string | null;
  siteALabel: string;
  siteBLabel: string;
  defuseWireTarget?: 0 | 1 | 2;
  defuseWireBoosted?: boolean;
}

export type HelmetCosmeticId =
  | 'tactical'
  | 'specops'
  | 'exo'
  | 'beret'
  | 'cap'
  | 'beanie'
  | 'bandana'
  | 'none';
export type SuitCosmeticId = 'cobalt' | 'stealth' | 'cyber' | 'gold_ops' | 'crimson';
export type KillEffectId = 'default' | 'plasma' | 'ember' | 'cyber';
export type ShirtCosmeticId =
  | 'plain'
  | 'stripes'
  | 'camo'
  | 'punk'
  | 'number'
  | 'plaid'
  | 'hazard'
  | 'tie'
  | 'skull'
  | 'gradient'
  | 'jungle'
  | 'retro'
  | 'jersey'
  | 'checker';
export type CosmeticFaction = 'any' | 'ct' | 't';
export type MaskId = 'none' | 'balaclava' | 'halfmask';
export type BeardId = 'none' | 'stubble' | 'goatee' | 'full';

export interface CosmeticLoadout {
  helmet: HelmetCosmeticId;
  suit: SuitCosmeticId;
  killEffect: KillEffectId;
  shirt: ShirtCosmeticId;
  shirtColor: string;
  pants: PantsCosmeticId;
  pantsColor: string;
  gloves: GloveCosmeticId;
  glovesColor: string;
  outfit: OutfitId;
  mask: MaskId;
  beard: BeardId;
  hair: HairId;
  hairColor: string;
  glasses: GlassesId;
  face: FaceId;
  /** false = skin solo con camiseta, sin chaleco antibalas ni placas */
  vest: boolean;
}

export const DEFAULT_COSMETICS: CosmeticLoadout = {
  helmet: 'tactical',
  suit: 'cobalt',
  killEffect: 'default',
  shirt: 'plain',
  shirtColor: '#38BDF8',
  vest: true,
  pants: 'tactical',
  pantsColor: '#243447',
  gloves: 'tactical',
  glovesColor: '#1F2937',
  outfit: 'tactical',
  hair: 'none',
  hairColor: '#2B2118',
  glasses: 'goggles',
  face: 'classic',
  mask: 'none',
  beard: 'none',
};

// Cosméticos únicos: policía (ct) y malandros (t). Los 'any' los usa cualquiera.
export const COSMETIC_FACTION: {
  helmet: Record<HelmetCosmeticId, CosmeticFaction>;
  suit: Record<SuitCosmeticId, CosmeticFaction>;
  killEffect: Record<KillEffectId, CosmeticFaction>;
  shirt: Record<ShirtCosmeticId, CosmeticFaction>;
  pants: Record<PantsCosmeticId, CosmeticFaction>;
  gloves: Record<GloveCosmeticId, CosmeticFaction>;
  hair: Record<HairId, CosmeticFaction>;
  glasses: Record<GlassesId, CosmeticFaction>;
  face: Record<FaceId, CosmeticFaction>;
  mask: Record<MaskId, CosmeticFaction>;
  beard: Record<BeardId, CosmeticFaction>;
} = {
  helmet: {
    tactical: 'any',
    specops: 'ct',
    exo: 'ct',
    beret: 't',
    cap: 'ct',
    beanie: 'any',
    bandana: 'any',
    none: 'any',
  },
  suit: { cobalt: 'ct', stealth: 't', cyber: 'any', gold_ops: 'ct', crimson: 't' },
  killEffect: { default: 'any', plasma: 'any', ember: 't', cyber: 'ct' },
  shirt: {
    plain: 'any',
    stripes: 'any',
    camo: 'ct',
    punk: 't',
    number: 'any',
    plaid: 'any',
    hazard: 'ct',
    tie: 'ct',
    skull: 't',
    gradient: 'any',
    jungle: 'ct',
    retro: 'any',
    jersey: 'ct',
    checker: 'any',
  },
  pants: {
    tactical: 'any',
    cargo: 'any',
    jeans: 'any',
    sweatpants: 'any',
    baggy: 'any',
    ripped: 'any',
  },
  gloves: {
    none: 'any',
    tactical: 'any',
    leather: 't',
    fingerless: 'any',
    riot: 'ct',
  },
  hair: {
    none: 'any',
    buzz: 'any',
    short: 'any',
    long: 'any',
    mohawk: 'any',
    bun: 'any',
    fade: 'any',
    afro: 'any',
    ponytail: 'any',
    wavy: 'any',
    undercut: 'any',
    long_man: 'any',
  },
  mask: {
    none: 'any',
    balaclava: 'any',
    halfmask: 'any',
  },
  beard: {
    none: 'any',
    stubble: 'any',
    goatee: 'any',
    full: 'any',
  },
  glasses: {
    none: 'any',
    goggles: 'any',
    shades: 'any',
    round: 'any',
  },
  face: {
    classic: 'any',
    scar: 'any',
    freckles: 'any',
    stern: 'any',
  },
};

export const SHIRT_COLORS = [
  '#38BDF8',
  '#0EA5E9',
  '#1E40AF',
  '#1E3A8A',
  '#22D3EE',
  '#0D9488',
  '#10B981',
  '#4ADE80',
  '#84CC16',
  '#EAB308',
  '#FBBF24',
  '#F97316',
  '#EA580C',
  '#F43F5E',
  '#BE123C',
  '#A855F7',
  '#7C3AED',
  '#E2E8F0',
  '#94A3B8',
  '#111827',
];

export const COSMETIC_SHIRTS: Record<
  ShirtCosmeticId,
  { id: ShirtCosmeticId; name: string; desc: string; pattern: 'solid' | 'stripes' | 'camo' | 'punk' | 'number' | 'checker' }
> = {
  plain: { id: 'plain', name: 'Camiseta Lisa', desc: 'Color plano a tu gusto', pattern: 'solid' },
  stripes: { id: 'stripes', name: 'Rayas Tácticas', desc: 'Franjas horizontales de contraste', pattern: 'stripes' },
  camo: { id: 'camo', name: 'Camuflaje Policial', desc: 'Exclusiva de policía · patrón urbano', pattern: 'camo' },
  punk: { id: 'punk', name: 'Chaqueta Pandillera', desc: 'Exclusiva de malandros · parches y tachuelas', pattern: 'punk' },
  number: { id: 'number', name: 'Dorsal Operativo', desc: 'Número de unidad en el pecho', pattern: 'number' },
  plaid: { id: 'plaid', name: 'Cuadros Leñador', desc: 'Trama escocesa de dos tonos', pattern: 'stripes' },
  hazard: { id: 'hazard', name: 'Franjas de Peligro', desc: 'Exclusiva de policía · señalización táctica', pattern: 'stripes' },
  tie: { id: 'tie', name: 'Camisa con Corbata', desc: 'Exclusiva de policía · uniforme de gala', pattern: 'number' },
  skull: { id: 'skull', name: 'Calavera Sicario', desc: 'Exclusiva de malandros · estampa de calavera', pattern: 'punk' },
  gradient: { id: 'gradient', name: 'Degradado Neón', desc: 'Degradado vertical de color', pattern: 'camo' },
  jungle: { id: 'jungle', name: 'Selva Cerrada', desc: 'Exclusiva de policía · camuflaje de selva', pattern: 'camo' },
  retro: { id: 'retro', name: 'Aros Retro', desc: 'Franjas noventeras en los bordes', pattern: 'stripes' },
  jersey: { id: 'jersey', name: 'Camiseta Deportiva', desc: 'Exclusiva de policía · dorsal y vivos', pattern: 'number' },
  checker: { id: 'checker', name: 'Cuadros Vivos', desc: 'Trama de dos colores', pattern: 'checker' },
};

export type PantsCosmeticId =
  | 'tactical'
  | 'cargo'
  | 'jeans'
  | 'sweatpants'
  | 'baggy'
  | 'ripped';
export type OutfitId = 'tactical' | 'casual';
export type HairId =
  | 'none'
  | 'buzz'
  | 'short'
  | 'fade'
  | 'long'
  | 'mohawk'
  | 'bun'
  | 'afro'
  | 'ponytail'
  | 'wavy'
  | 'undercut'
  | 'long_man';

export const COSMETIC_MASKS: Record<MaskId, { id: MaskId; name: string; desc: string }> = {
  none: { id: 'none', name: 'Sin Capucha', desc: 'Cara descubierta' },
  balaclava: { id: 'balaclava', name: 'Pasamontañas', desc: 'Tela negra, solo se ven los ojos' },
  halfmask: { id: 'halfmask', name: 'Media Máscara', desc: 'Cubre nariz y boca' },
};

export const COSMETIC_BEARDS: Record<BeardId, { id: BeardId; name: string; desc: string }> = {
  none: { id: 'none', name: 'Sin Barba', desc: 'Rasurado' },
  stubble: { id: 'stubble', name: 'Barba de 3 Días', desc: 'Sombra de barba' },
  goatee: { id: 'goatee', name: 'Barbilla', desc: 'Perilla recortada' },
  full: { id: 'full', name: 'Barba Cerrada', desc: 'Barba completa' },
};
export type GlassesId = 'none' | 'goggles' | 'shades' | 'round';
export type FaceId = 'classic' | 'scar' | 'freckles' | 'stern';

export const COSMETIC_FACES: Record<FaceId, { id: FaceId; name: string; desc: string }> = {
  classic: { id: 'classic', name: 'Clásico', desc: 'Rostro neutro' },
  scar: { id: 'scar', name: 'Cicatriz', desc: 'Marca sobre el ojo' },
  freckles: { id: 'freckles', name: 'Pecas', desc: 'Puntos en las mejillas' },
  stern: { id: 'stern', name: 'Duro', desc: 'Ceño marcado' },
};

export const COSMETIC_GLASSES: Record<
  GlassesId,
  { id: GlassesId; name: string; desc: string }
> = {
  none: { id: 'none', name: 'Sin Lentes', desc: 'Cara al descubierto' },
  goggles: { id: 'goggles', name: 'Gafas Tácticas', desc: 'Visor de protección' },
  shades: { id: 'shades', name: 'Gafas de Sol', desc: 'Cristal oscuro' },
  round: { id: 'round', name: 'Redondas', desc: 'Montura fina' },
};

export const COSMETIC_HAIR: Record<HairId, { id: HairId; name: string; desc: string }> = {
  none: { id: 'none', name: 'Sin Pelo', desc: 'Rapado al cero' },
  buzz: { id: 'buzz', name: 'Rapado', desc: 'Máquina al 1' },
  short: { id: 'short', name: 'Corto', desc: 'Corte clásico' },
  long: { id: 'long', name: 'Melena', desc: 'Largo hasta la nuca' },
  mohawk: { id: 'mohawk', name: 'Cresta', desc: 'Mohicano al aire' },
  bun: { id: 'bun', name: 'Moño', desc: 'Recogido alto' },
  fade: { id: 'fade', name: 'Degradado', desc: 'Laterales rapados' },
  afro: { id: 'afro', name: 'Afro', desc: 'Volumen redondo' },
  ponytail: { id: 'ponytail', name: 'Coleta', desc: 'Recogida atrás' },
  wavy: { id: 'wavy', name: 'Ondulado', desc: 'Melena con ondas laterales' },
  undercut: { id: 'undercut', name: 'Undercut', desc: 'Lados rapados, arriba largo' },
  long_man: { id: 'long_man', name: 'Melena Larga', desc: 'Cae por la espalda' },
};

export const HAIR_COLORS = [
  '#2B2118',
  '#4A3728',
  '#7B5B3A',
  '#C8A165',
  '#E8D5A3',
  '#111111',
  '#5B5B5B',
  '#D1D5DB',
  '#8B1A1A',
  '#1E3A8A',
];

export const COSMETIC_BODIES: Record<
  OutfitId,
  { id: OutfitId; name: string; desc: string }
> = {
  tactical: { id: 'tactical', name: 'Uniforme Táctico', desc: 'Chaleco, placas y protecciones' },
  casual: { id: 'casual', name: 'Casual', desc: 'Camiseta y short · brazos y piernas al aire' },
};
export type GloveCosmeticId = 'none' | 'tactical' | 'leather' | 'fingerless' | 'riot';

export const COSMETIC_PANTS: Record<
  PantsCosmeticId,
  { id: PantsCosmeticId; name: string; desc: string; pattern: 'solid' | 'cargo' | 'camo' | 'denim' | 'stripe' }
> = {
  tactical: { id: 'tactical', name: 'Pantalón Táctico', desc: 'Corte recto con bolsillos laterales', pattern: 'solid' },
  cargo: { id: 'cargo', name: 'Cargo de Dotación', desc: 'Bolsillos cargo y refuerzo en rodilla', pattern: 'cargo' },
  jeans: { id: 'jeans', name: 'Vaqueros', desc: 'Tela denim con costuras vistas', pattern: 'denim' },
  sweatpants: { id: 'sweatpants', name: 'Chándal', desc: 'Franja lateral deportiva', pattern: 'stripe' },
  baggy: { id: 'baggy', name: 'Baggy Ancho', desc: 'Pernera ancha y caída' , pattern: 'solid' },
  ripped: { id: 'ripped', name: 'Vaqueros Rotos', desc: 'Roturas en la rodilla', pattern: 'denim' },
};

export const COSMETIC_GLOVES: Record<
  GloveCosmeticId,
  { id: GloveCosmeticId; name: string; desc: string }
> = {
  none: { id: 'none', name: 'Sin Guantes', desc: 'Manos descubiertas' },
  tactical: { id: 'tactical', name: 'Guantes Tácticos', desc: 'Refuerzo en nudillos' },
  leather: { id: 'leather', name: 'Cuero Malandro', desc: 'Exclusiva de malandros' },
  fingerless: { id: 'fingerless', name: 'Deditos al Aire', desc: 'Media manga, máxima sensación' },
  riot: { id: 'riot', name: 'Guante Antidisturbios', desc: 'Exclusiva de policía' },
};

export const COSMETIC_HELMETS: Record<
  HelmetCosmeticId,
  { id: HelmetCosmeticId; name: string; desc: string }
> = {
  tactical: { id: 'tactical', name: 'Casco SWAT Policial', desc: 'Casco táctico con visor policial' },
  none: { id: 'none', name: 'Sin Gorro', desc: 'Deja ver el pelo y los lentes' },
  cap: { id: 'cap', name: 'Gorra Policial', desc: 'Gorra de plato con escudo' },
  beanie: { id: 'beanie', name: 'Gorro de Lana', desc: 'Punto con dobladillo' },
  bandana: { id: 'bandana', name: 'Bandana', desc: 'Pañuelo anudado atrás' },
  specops: { id: 'specops', name: 'Visor Cyber Dual', desc: 'Óptica doble luminosa de asalto' },
  exo: { id: 'exo', name: 'Casco Antidisturbios', desc: 'Corona reforzada + protector facial' },
  beret: { id: 'beret', name: 'Boina Comando', desc: 'Boina táctica + pasamontañas sigilo' },
};

export const COSMETIC_SUITS: Record<
  SuitCosmeticId,
  {
    id: SuitCosmeticId;
    name: string;
    desc: string;
    swatch: string;
    armorHex: number;
    vestHex: number;
    plateHex: number;
    trimHex: number;
    visorHex: number;
  }
> = {
  cobalt: {
    id: 'cobalt',
    name: 'Azul SWAT Policial',
    desc: 'Uniforme táctico policial y patrulla SWAT',
    swatch: '#38BDF8',
    armorHex: 0x1e40af,
    vestHex: 0x111827,
    plateHex: 0x1e293b,
    trimHex: 0x38bdf8,
    visorHex: 0x38bdf8,
  },
  stealth: {
    id: 'stealth',
    name: 'Carbono Sigilo',
    desc: 'Placas negro mate con acentos esmeralda',
    swatch: '#10B981',
    armorHex: 0x1e252e,
    vestHex: 0x101419,
    plateHex: 0x182028,
    trimHex: 0x10b981,
    visorHex: 0x34d399,
  },
  cyber: {
    id: 'cyber',
    name: 'Titanio Cyber',
    desc: 'Aleación blanca/titanio con núcleo neón',
    swatch: '#22D3EE',
    armorHex: 0x64748b,
    vestHex: 0x1e293b,
    plateHex: 0x94a3b8,
    trimHex: 0x22d3ee,
    visorHex: 0x06b6d4,
  },
  gold_ops: {
    id: 'gold_ops',
    name: 'Élite Dorado',
    desc: 'Armadura negra con placas de oro cepillado',
    swatch: '#FBBF24',
    armorHex: 0x27272a,
    vestHex: 0x18181b,
    plateHex: 0x3f3f46,
    trimHex: 0xfbbf24,
    visorHex: 0xf59e0b,
  },
  crimson: {
    id: 'crimson',
    name: 'Operativo Carmesí',
    desc: 'Blindaje urbano con trim rojo táctico',
    swatch: '#F43F5E',
    armorHex: 0x3f242c,
    vestHex: 0x1c1418,
    plateHex: 0x522633,
    trimHex: 0xf43f5e,
    visorHex: 0xfb7185,
  },
};

export const COSMETIC_KILL_EFFECTS: Record<
  KillEffectId,
  { id: KillEffectId; name: string; desc: string; swatch: string; colors: [number, number, number] }
> = {
  default: {
    id: 'default',
    name: 'Voxel Estándar',
    desc: 'Fragmentación táctica clásica',
    swatch: '#38BDF8',
    colors: [0x38bdf8, 0xf8fafc, 0xf59e0b],
  },
  plasma: {
    id: 'plasma',
    name: 'Pulso Plasma',
    desc: 'Chispas cian de alta energía',
    swatch: '#22D3EE',
    colors: [0x22d3ee, 0x06b6d4, 0xe0f2fe],
  },
  ember: {
    id: 'ember',
    name: 'Brasa Ígnea',
    desc: 'Explosión térmica dorado y carmesí',
    swatch: '#F97316',
    colors: [0xf97316, 0xfacc15, 0xef4444],
  },
  cyber: {
    id: 'cyber',
    name: 'Matriz Neón',
    desc: 'Cubos digitales magenta y esmeralda',
    swatch: '#A855F7',
    colors: [0xa855f7, 0x22d3ee, 0x10b981],
  },
};

export type TeamId = 'ct' | 't' | 'ffa';
export type CriminalPhase = 'civilian' | 'robber';

export type WeaponCategory = 'primary' | 'secondary' | 'melee';

export type EnemyArchetype = 'trooper' | 'rusher' | 'juggernaut';

export type WeaponId =
  | 'rifle'
  | 'm4a1'
  | 'smg'
  | 'p90'
  | 'shotgun'
  | 'sniper'
  | 'minigun'
  | 'rpg'
  | 'glock'
  | 'usp'
  | 'pistol'
  | 'duals'
  | 'combat_knife'
  | 'karambit'
  | 'butterfly'
  | 'pan'
  | 'axe'
  | 'knife';

export interface LoadoutSelection {
  primary: WeaponId;
  secondary: WeaponId;
  melee: WeaponId;
}

export interface WeaponSpec {
  id: WeaponId;
  category: WeaponCategory;
  price: number;
  name: string;
  shortName: string;
  subtitle: string;
  damage: number;
  headshotMult: number;
  fireRate: number;
  automatic: boolean;
  pellets: number;
  spreadHip: number;
  spreadAds: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFov: number;
  moveSpeedMult: number;
  tracerColor: number;
  muzzleColor: number;
  isProjectile?: boolean;
  reach?: number;
  knockback?: number;
  parryReduction?: number;
}

export interface WeaponRuntimeState {
  mag: number;
  reserve: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  team:
    | TeamId
    | 'civilian'
    | 'flag_ct'
    | 'flag_t'
    | 'site_a'
    | 'site_b'
    | 'bomb'
    | 'heist'
    | 'vehicle_air'
    | 'vehicle_car'
    | 'vehicle_moto';
  heistIcon?: HeistCategory;
  isAlerted?: boolean;
  label?: string;
}

export interface WorldMapBlip {
  x: number;
  z: number;
  team: RadarBlip['team'];
  heistIcon?: HeistCategory;
  isAlerted?: boolean;
  label?: string;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  killerTeam: TeamId;
  killerClan?: string;
  victim: string;
  victimTeam: TeamId;
  victimClan?: string;
  weapon: string;
  weaponId?: WeaponId | 'grenade' | 'c4';
  isHeadshot: boolean;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  clanTag?: string;
  team: TeamId;
  criminalPhase?: CriminalPhase;
  isPlayer: boolean;
  kills: number;
  deaths: number;
  alive: boolean;
}

export interface SafeCrackHudState {
  active: boolean;
  heistId: string;
  title: string;
  stage: number;
  totalStages: number;
  dialValue: number;
  proximity: number;
  inSweetSpot: boolean;
  reward: number;
  unlockedPins: number[];
  feedback: 'searching' | 'near' | 'sweet' | 'miss' | 'pin_locked';
}

export interface HudSnapshot {
  phase: GamePhase;
  mapId: MapId;
  mode: GameModeId;
  difficulty: DifficultyId;
  roomName: string;
  maxPlayers: number;
  clanTag: string | null;
  clanColor: string | null;
  cosmetics: CosmeticLoadout;
  pointerLocked: boolean;
  pointerLockFailed: boolean;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  money: number;
  score: number;
  bestScore: number;
  round: number;
  maxRounds: number;
  ctScore: number;
  tScore: number;
  ctAlive: number;
  tAlive: number;
  combo: number;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  playerTeam: TeamId;
  activeWeapon: WeaponId;
  grenadeEquipped: boolean;
  c4Equipped: boolean;
  loadout: LoadoutSelection;
  ownedWeapons: WeaponId[];
  shopOpen: boolean;
  weapons: Record<WeaponId, WeaponRuntimeState>;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isScoped: boolean;
  isSprinting: boolean;
  isSliding: boolean;
  isCrouching: boolean;
  grenades: number;
  maxGrenades: number;
  medkits?: number;
  maxMedkits?: number;
  medkitEquipped?: boolean;
  medkitHealProgress?: number;
  showScoreboard: boolean;
  crosshairSpread: number;
  hitMarkerType: 'none' | 'body' | 'head' | 'kill';
  damageIndicatorAngle: number | null;
  damageFlash: number;
  roundBanner: string | null;
  roundSubBanner: string | null;
  killCallout: { title: string; sub: string; tone: 'head' | 'tnt' | 'streak' | 'melee' } | null;
  radarBlips: RadarBlip[];
  killFeed: KillFeedEntry[];
  scoreboard: ScoreboardEntry[];
  ctf?: CtfHudState;
  bomb?: BombHudState;
  nearbyVehiclePrompt: {
    label: string;
    kind: VehicleKind;
    asPassenger?: boolean;
    occupiedSeats?: number;
    maxSeats?: number;
  } | null;
  activeVehicle: VehicleHudState | null;
  nearbyHeist: HeistSpotHud | null;
  nearbyElevator?: NearbyElevatorHud | null;
  safeCrack?: SafeCrackHudState | null;
  heistBankTotal: number;
  openWorldRespawnTimer: number;
  playerCriminalPhase: CriminalPhase;
  wantedCooldown: number;
  muted: boolean;
  sensitivity: number;
  isSoftwareGl: boolean;
  isMultiplayer?: boolean;
  onlinePlayersCount?: number;
  playerDisplayName?: string;
  chatMessages?: RoomChatMessage[];
  weather?: WeatherPreset;
  activeWeather?: ActiveWeatherKind;
  timeOfDay?: TimeOfDayPreset;
  clockHour?: number;
  worldDay?: number;
  playerWorldPos?: { x: number; z: number };
  playerYaw?: number;
  arenaBounds?: number;
  worldMapBlips?: WorldMapBlip[];
  totalPlayers?: number;
}

export const ARMOR_PRICE = 550;
export const AMMO_PRICE = 200;

export const DEFAULT_LOADOUT: LoadoutSelection = {
  primary: 'rifle',
  secondary: 'usp',
  melee: 'combat_knife',
};

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  // --- ARMAS PRINCIPALES ---
  rifle: {
    id: 'rifle',
    category: 'primary',
    price: 2500,
    name: 'CV-47 VOXEL',
    shortName: 'CV-47',
    subtitle: 'Rifle de Asalto Pesado',
    damage: 34,
    headshotMult: 2.5,
    fireRate: 9.4,
    automatic: true,
    pellets: 1,
    spreadHip: 0.016,
    spreadAds: 0.0025,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.85,
    recoilPitch: 0.022,
    recoilYaw: 0.009,
    adsFov: 58,
    moveSpeedMult: 0.98,
    tracerColor: 0xfbbf24,
    muzzleColor: 0xffaa33,
  },
  m4a1: {
    id: 'm4a1',
    category: 'primary',
    price: 2700,
    name: 'M4A1-S VOXEL',
    shortName: 'M4A1-S',
    subtitle: 'Carabina Silenciada Precisa',
    damage: 31,
    headshotMult: 2.4,
    fireRate: 10.6,
    automatic: true,
    pellets: 1,
    spreadHip: 0.011,
    spreadAds: 0.0016,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.7,
    recoilPitch: 0.015,
    recoilYaw: 0.006,
    adsFov: 57,
    moveSpeedMult: 1.0,
    tracerColor: 0x38bdf8,
    muzzleColor: 0x60a5fa,
  },
  smg: {
    id: 'smg',
    category: 'primary',
    price: 1400,
    name: 'VECTOR-9 SMG',
    shortName: 'Vector-9',
    subtitle: 'Subfusil Táctico Rápido',
    damage: 20,
    headshotMult: 2.15,
    fireRate: 13.5,
    automatic: true,
    pellets: 1,
    spreadHip: 0.02,
    spreadAds: 0.0055,
    magSize: 36,
    reserveMax: 180,
    reloadTime: 1.55,
    recoilPitch: 0.014,
    recoilYaw: 0.01,
    adsFov: 62,
    moveSpeedMult: 1.08,
    tracerColor: 0x38bdf8,
    muzzleColor: 0x38bdf8,
  },
  p90: {
    id: 'p90',
    category: 'primary',
    price: 2100,
    name: 'P90 CYBER-50',
    shortName: 'P90',
    subtitle: 'PDW Bullpup · 50 Balas',
    damage: 21,
    headshotMult: 2.1,
    fireRate: 14.8,
    automatic: true,
    pellets: 1,
    spreadHip: 0.017,
    spreadAds: 0.0048,
    magSize: 50,
    reserveMax: 200,
    reloadTime: 1.75,
    recoilPitch: 0.011,
    recoilYaw: 0.008,
    adsFov: 61,
    moveSpeedMult: 1.07,
    tracerColor: 0x22d3ee,
    muzzleColor: 0x22d3ee,
  },
  shotgun: {
    id: 'shotgun',
    category: 'primary',
    price: 1700,
    name: 'LEONE M3 SUPER',
    shortName: 'M3',
    subtitle: 'Escopeta de Corredera',
    damage: 19,
    headshotMult: 1.75,
    fireRate: 1.35,
    automatic: false,
    pellets: 8,
    spreadHip: 0.06,
    spreadAds: 0.032,
    magSize: 8,
    reserveMax: 48,
    reloadTime: 1.95,
    recoilPitch: 0.06,
    recoilYaw: 0.02,
    adsFov: 62,
    moveSpeedMult: 0.97,
    tracerColor: 0xf97316,
    muzzleColor: 0xff7722,
  },
  sniper: {
    id: 'sniper',
    category: 'primary',
    price: 4200,
    name: 'MAGNUM AWP',
    shortName: 'AWP',
    subtitle: 'Rifle Francotirador',
    damage: 120,
    headshotMult: 2.5,
    fireRate: 1.05,
    automatic: false,
    pellets: 1,
    spreadHip: 0.04,
    spreadAds: 0.0003,
    magSize: 10,
    reserveMax: 35,
    reloadTime: 2.15,
    recoilPitch: 0.068,
    recoilYaw: 0.012,
    adsFov: 24,
    moveSpeedMult: 0.91,
    tracerColor: 0x38bdf8,
    muzzleColor: 0x22d3ee,
  },
  minigun: {
    id: 'minigun',
    category: 'primary',
    price: 5000,
    name: 'VULCAN M134',
    shortName: 'Minigun',
    subtitle: 'Ametralladora Rotativa',
    damage: 23,
    headshotMult: 1.95,
    fireRate: 18.5,
    automatic: true,
    pellets: 1,
    spreadHip: 0.028,
    spreadAds: 0.013,
    magSize: 100,
    reserveMax: 300,
    reloadTime: 2.35,
    recoilPitch: 0.011,
    recoilYaw: 0.011,
    adsFov: 66,
    moveSpeedMult: 0.87,
    tracerColor: 0xfacc15,
    muzzleColor: 0xff8800,
  },
  rpg: {
    id: 'rpg',
    category: 'primary',
    price: 4800,
    name: 'RPG-7 VOXEL',
    shortName: 'RPG-7',
    subtitle: 'Lanzacohetes Explosivo',
    damage: 165,
    headshotMult: 1.2,
    fireRate: 0.8,
    automatic: false,
    pellets: 1,
    spreadHip: 0.004,
    spreadAds: 0.001,
    magSize: 1,
    reserveMax: 6,
    reloadTime: 2.2,
    recoilPitch: 0.085,
    recoilYaw: 0.01,
    adsFov: 60,
    moveSpeedMult: 0.88,
    tracerColor: 0xf97316,
    muzzleColor: 0xff5500,
    isProjectile: true,
  },

  // --- ARMAS SECUNDARIAS ---
  glock: {
    id: 'glock',
    category: 'secondary',
    price: 400,
    name: 'GLOCK-18 VOXEL',
    shortName: 'Glock-18',
    subtitle: 'Pistola 9mm · 20 Balas',
    damage: 24,
    headshotMult: 2.3,
    fireRate: 8.2,
    automatic: false,
    pellets: 1,
    spreadHip: 0.014,
    spreadAds: 0.004,
    magSize: 20,
    reserveMax: 120,
    reloadTime: 1.35,
    recoilPitch: 0.016,
    recoilYaw: 0.008,
    adsFov: 65,
    moveSpeedMult: 1.09,
    tracerColor: 0xfde047,
    muzzleColor: 0xfbbf24,
  },
  usp: {
    id: 'usp',
    category: 'secondary',
    price: 500,
    name: 'USP-S TÁCTICA',
    shortName: 'USP-S',
    subtitle: 'Pistola Silenciada Precisa',
    damage: 33,
    headshotMult: 2.5,
    fireRate: 6.4,
    automatic: false,
    pellets: 1,
    spreadHip: 0.009,
    spreadAds: 0.0015,
    magSize: 12,
    reserveMax: 84,
    reloadTime: 1.4,
    recoilPitch: 0.019,
    recoilYaw: 0.006,
    adsFov: 64,
    moveSpeedMult: 1.08,
    tracerColor: 0x38bdf8,
    muzzleColor: 0x38bdf8,
  },
  pistol: {
    id: 'pistol',
    category: 'secondary',
    price: 700,
    name: 'NIGHTHAWK .50',
    shortName: 'Deagle',
    subtitle: 'Pistola Pesada Calibre .50',
    damage: 54,
    headshotMult: 2.5,
    fireRate: 4.4,
    automatic: false,
    pellets: 1,
    spreadHip: 0.01,
    spreadAds: 0.0018,
    magSize: 8,
    reserveMax: 64,
    reloadTime: 1.45,
    recoilPitch: 0.038,
    recoilYaw: 0.011,
    adsFov: 64,
    moveSpeedMult: 1.06,
    tracerColor: 0xfde047,
    muzzleColor: 0xffb733,
  },
  duals: {
    id: 'duals',
    category: 'secondary',
    price: 850,
    name: 'BERETTA DUALES',
    shortName: 'Duales',
    subtitle: 'Pistolas Dobles Akimbo',
    damage: 25,
    headshotMult: 2.15,
    fireRate: 8.6,
    automatic: false,
    pellets: 1,
    spreadHip: 0.02,
    spreadAds: 0.008,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.85,
    recoilPitch: 0.018,
    recoilYaw: 0.012,
    adsFov: 66,
    moveSpeedMult: 1.07,
    tracerColor: 0xfbbf24,
    muzzleColor: 0xff9922,
  },

  // --- CUERPO A CUERPO ---
  combat_knife: {
    id: 'combat_knife',
    category: 'melee',
    price: 300,
    name: 'CUCHILLO M9',
    shortName: 'Cuchillo M9',
    subtitle: 'Bayoneta Militar Veloz',
    damage: 65,
    headshotMult: 1.75,
    fireRate: 3.3,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.01,
    recoilYaw: 0.008,
    adsFov: 75,
    moveSpeedMult: 1.24,
    tracerColor: 0xffffff,
    muzzleColor: 0xffffff,
    reach: 2.75,
    knockback: 1.0,
    parryReduction: 0.45,
  },
  karambit: {
    id: 'karambit',
    category: 'melee',
    price: 450,
    name: 'KARAMBIT VOXEL',
    shortName: 'Karambit',
    subtitle: 'Hoja Curva · Golpe Crítico',
    damage: 74,
    headshotMult: 1.9,
    fireRate: 3.4,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.01,
    recoilYaw: 0.008,
    adsFov: 75,
    moveSpeedMult: 1.26,
    tracerColor: 0xef4444,
    muzzleColor: 0xef4444,
    reach: 2.8,
    knockback: 1.1,
    parryReduction: 0.45,
  },
  butterfly: {
    id: 'butterfly',
    category: 'melee',
    price: 550,
    name: 'NAVAJA MARIPOSA',
    shortName: 'Mariposa',
    subtitle: 'Balisong · Giros Acrobáticos',
    damage: 72,
    headshotMult: 1.95,
    fireRate: 3.5,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.01,
    recoilYaw: 0.008,
    adsFov: 75,
    moveSpeedMult: 1.27,
    tracerColor: 0xa855f7,
    muzzleColor: 0xa855f7,
    reach: 2.85,
    knockback: 1.05,
    parryReduction: 0.45,
  },
  pan: {
    id: 'pan',
    category: 'melee',
    price: 600,
    name: 'SARTÉN DE HIERRO',
    shortName: 'Sartén',
    subtitle: 'Bloquea Balas · Gran Empuje',
    damage: 88,
    headshotMult: 1.8,
    fireRate: 2.3,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.018,
    recoilYaw: 0.012,
    adsFov: 75,
    moveSpeedMult: 1.16,
    tracerColor: 0xfbbf24,
    muzzleColor: 0xfbbf24,
    reach: 2.95,
    knockback: 3.2,
    parryReduction: 0.68,
  },
  axe: {
    id: 'axe',
    category: 'melee',
    price: 800,
    name: 'HACHA TÁCTICA',
    shortName: 'Hacha',
    subtitle: 'Tomahawk de Impacto Pesado',
    damage: 98,
    headshotMult: 1.75,
    fireRate: 2.0,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.022,
    recoilYaw: 0.012,
    adsFov: 75,
    moveSpeedMult: 1.15,
    tracerColor: 0xf59e0b,
    muzzleColor: 0xf59e0b,
    reach: 3.1,
    knockback: 2.0,
    parryReduction: 0.5,
  },
  knife: {
    id: 'knife',
    category: 'melee',
    price: 950,
    name: 'KATANA VOXEL',
    shortName: 'Katana',
    subtitle: 'Hoja Larga · Corte en Arco',
    damage: 104,
    headshotMult: 1.8,
    fireRate: 2.6,
    automatic: false,
    pellets: 1,
    spreadHip: 0,
    spreadAds: 0,
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0,
    recoilPitch: 0.014,
    recoilYaw: 0.01,
    adsFov: 75,
    moveSpeedMult: 1.22,
    tracerColor: 0x22d3ee,
    muzzleColor: 0x22d3ee,
    reach: 3.45,
    knockback: 1.45,
    parryReduction: 0.52,
  },
};

export const PRIMARY_WEAPONS: WeaponId[] = [
  'rifle',
  'm4a1',
  'smg',
  'p90',
  'shotgun',
  'sniper',
  'minigun',
  'rpg',
];

export const SECONDARY_WEAPONS: WeaponId[] = ['glock', 'usp', 'pistol', 'duals'];

export const MELEE_WEAPONS: WeaponId[] = [
  'combat_knife',
  'karambit',
  'butterfly',
  'pan',
  'axe',
  'knife',
];

export const ALL_WEAPONS: WeaponId[] = [
  ...PRIMARY_WEAPONS,
  ...SECONDARY_WEAPONS,
  ...MELEE_WEAPONS,
];

export function isMeleeWeapon(id: WeaponId): boolean {
  return WEAPON_SPECS[id].category === 'melee';
}

export function createInitialWeaponStates(): Record<WeaponId, WeaponRuntimeState> {
  const out = {} as Record<WeaponId, WeaponRuntimeState>;
  ALL_WEAPONS.forEach((wid) => {
    const spec = WEAPON_SPECS[wid];
    out[wid] = { mag: spec.magSize, reserve: spec.reserveMax };
  });
  return out;
}

export const DIFFICULTY_CONFIG: Record<
  DifficultyId,
  { label: string; botAccuracy: number; botReactionMult: number; scoreMult: number }
> = {
  recruit: { label: 'Recluta', botAccuracy: 0.5, botReactionMult: 1.32, scoreMult: 1.0 },
  veteran: { label: 'Veterano', botAccuracy: 0.74, botReactionMult: 1.04, scoreMult: 1.25 },
  elite: { label: 'Élite', botAccuracy: 0.92, botReactionMult: 0.82, scoreMult: 1.6 },
};
