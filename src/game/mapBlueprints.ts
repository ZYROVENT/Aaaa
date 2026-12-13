import { HeistCategory, VehicleKind } from './types';

export type MapThemeId = 'dust' | 'cyber';

export type MapObjectKind =
  | 'wall'
  | 'solid_box'
  | 'archway'
  | 'double_door'
  | 'pillar'
  | 'stairs'
  | 'bunker'
  | 'sniper_nest'
  | 'crate'
  | 'container'
  | 'sandbag'
  | 'barrier'
  | 'barrel'
  | 'vent'
  | 'generator'
  | 'platform'
  | 'ramp'
  | 'guardrail'
  | 'watchtower'
  | 'server_rack'
  | 'reactor_core'
  | 'security_gate'
  | 'light_pole'
  | 'neon_sign'
  | 'jump_pad'
  | 'tnt'
  | 'pickup_health'
  | 'pickup_ammo'
  | 'tree'
  | 'radar_tower'
  | 'site_a'
  | 'site_b'
  | 'spawn_ct'
  | 'spawn_t'
  | 'waypoint'
  | 'gas_station'
  | 'heist_spot'
  | 'vehicle_spawn'
  | 'road_strip';

export type MapMaterialStyle =
  | 'wall'
  | 'brick'
  | 'red_brick'
  | 'concrete'
  | 'asphalt'
  | 'marble'
  | 'tech_wall'
  | 'cyber_grid'
  | 'carbon'
  | 'crate'
  | 'wood_plank'
  | 'container'
  | 'sandbag'
  | 'steel'
  | 'rust_metal'
  | 'door'
  | 'hazard'
  | 'dark_metal'
  | 'glass'
  | 'cyan_glow'
  | 'amber_glow'
  | 'purple_glow'
  | 'emerald_glow';

export interface MapObjectSpec {
  id: string;
  kind: MapObjectKind;
  label?: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY?: number;
  material?: MapMaterialStyle;
  secondaryMaterial?: MapMaterialStyle;
  trimMaterial?: MapMaterialStyle;
  solidBase?: boolean;
  startY?: number;
  endY?: number;
  axis?: 'x' | 'z';
  boostY?: number;
  siteTag?: 'A' | 'B';
  heistCategory?: HeistCategory;
  heistReward?: number;
  vehicleKind?: VehicleKind;
}

export interface CustomMapBlueprint {
  name: string;
  theme: MapThemeId;
  floorMaterial?: MapMaterialStyle;
  arenaBounds: number;
  objects: MapObjectSpec[];
}

export type MapCatalogCategory = 'structures' | 'cover' | 'action' | 'logic';

export interface MapCatalogItem {
  kind: MapObjectKind;
  category: MapCatalogCategory;
  name: string;
  shortDesc: string;
  defaults: Omit<MapObjectSpec, 'id' | 'x' | 'y' | 'z'>;
}

export const MAP_MATERIAL_LABELS: Record<MapMaterialStyle, string> = {
  wall: 'Arenisca',
  brick: 'Ladrillo Gris',
  red_brick: 'Ladrillo Rojo',
  concrete: 'Hormigón',
  asphalt: 'Asfalto',
  marble: 'Mármol Claro',
  tech_wall: 'Titanio Tech',
  cyber_grid: 'Rejilla Cyber',
  carbon: 'Fibra Carbono',
  crate: 'Caja Madera',
  wood_plank: 'Tablones',
  container: 'Contenedor',
  sandbag: 'Sacos Arena',
  steel: 'Cubierta Acero',
  rust_metal: 'Chapa Oxidada',
  door: 'Puerta Acero',
  hazard: 'Peligro',
  dark_metal: 'Metal Oscuro',
  glass: 'Cristal Cyber',
  cyan_glow: 'Neón Cian',
  amber_glow: 'Neón Ámbar',
  purple_glow: 'Neón Púrpura',
  emerald_glow: 'Neón Esmeralda',
};

export interface MaterialSwatchInfo {
  primary: string;
  secondary: string;
  pattern: 'brick' | 'grid' | 'plank' | 'stripe' | 'solid' | 'glow';
}

export const MAP_MATERIAL_SWATCHES: Record<MapMaterialStyle, MaterialSwatchInfo> = {
  wall: { primary: '#cbb08a', secondary: '#9a805f', pattern: 'brick' },
  brick: { primary: '#697280', secondary: '#434a54', pattern: 'brick' },
  red_brick: { primary: '#9c4030', secondary: '#b5ada0', pattern: 'brick' },
  concrete: { primary: '#949ca6', secondary: '#64707d', pattern: 'grid' },
  asphalt: { primary: '#2b2f38', secondary: '#94a3b8', pattern: 'stripe' },
  marble: { primary: '#eef2f6', secondary: '#cbd5e1', pattern: 'grid' },
  tech_wall: { primary: '#2d3b4d', secondary: '#0ea5e9', pattern: 'grid' },
  cyber_grid: { primary: '#0b1322', secondary: '#06b6d4', pattern: 'grid' },
  carbon: { primary: '#232a36', secondary: '#11161d', pattern: 'grid' },
  crate: { primary: '#8f653b', secondary: '#5e3e1f', pattern: 'plank' },
  wood_plank: { primary: '#b8824d', secondary: '#5c3c20', pattern: 'plank' },
  container: { primary: '#2f4f66', secondary: '#d97706', pattern: 'stripe' },
  sandbag: { primary: '#a88e62', secondary: '#6b573b', pattern: 'brick' },
  steel: { primary: '#3d4757', secondary: '#5c6b7e', pattern: 'grid' },
  rust_metal: { primary: '#565c66', secondary: '#9a431d', pattern: 'brick' },
  door: { primary: '#3d4c3e', secondary: '#252e27', pattern: 'plank' },
  hazard: { primary: '#e58e0b', secondary: '#1b2028', pattern: 'stripe' },
  dark_metal: { primary: '#1e2632', secondary: '#334155', pattern: 'solid' },
  glass: { primary: '#38bdf8', secondary: '#bae6fd', pattern: 'solid' },
  cyan_glow: { primary: '#22d3ee', secondary: '#0891b2', pattern: 'glow' },
  amber_glow: { primary: '#fbbf24', secondary: '#d97706', pattern: 'glow' },
  purple_glow: { primary: '#a855f7', secondary: '#7e22ce', pattern: 'glow' },
  emerald_glow: { primary: '#10b981', secondary: '#047857', pattern: 'glow' },
};

export const MAP_OBJECT_CATALOG: MapCatalogItem[] = [
  // Estructuras
  {
    kind: 'wall',
    category: 'structures',
    name: 'Muro Táctico',
    shortDesc: 'Pared sólida con colisión',
    defaults: { kind: 'wall', w: 2.2, h: 4.6, d: 10, rotY: 0, material: 'wall' },
  },
  {
    kind: 'double_door',
    category: 'structures',
    name: 'Puerta Doble',
    shortDesc: 'Marco metálico + hojas blindadas',
    defaults: { kind: 'double_door', w: 3.2, h: 4.0, d: 0.44, rotY: 0, material: 'door', secondaryMaterial: 'dark_metal', trimMaterial: 'hazard' },
  },
  {
    kind: 'archway',
    category: 'structures',
    name: 'Arco / Paso',
    shortDesc: 'Pilares laterales con dintel',
    defaults: { kind: 'archway', w: 10, h: 4.6, d: 1.8, rotY: 0, material: 'wall' },
  },
  {
    kind: 'platform',
    category: 'structures',
    name: 'Plataforma',
    shortDesc: 'Pasarela o terraza elevada',
    defaults: { kind: 'platform', w: 8, h: 2.0, d: 8, rotY: 0, material: 'steel', secondaryMaterial: 'brick', trimMaterial: 'hazard', solidBase: true },
  },
  {
    kind: 'ramp',
    category: 'structures',
    name: 'Rampa',
    shortDesc: 'Subida transitable entre alturas',
    defaults: { kind: 'ramp', w: 4.0, h: 0.24, d: 6.0, rotY: 0, material: 'steel', trimMaterial: 'hazard', startY: 2.0, endY: 0, axis: 'z' },
  },
  {
    kind: 'guardrail',
    category: 'structures',
    name: 'Barandilla',
    shortDesc: 'Protección lateral o cristal',
    defaults: { kind: 'guardrail', w: 6.0, h: 0.56, d: 0.22, rotY: 0, material: 'dark_metal' },
  },
  {
    kind: 'watchtower',
    category: 'structures',
    name: 'Torre Vigía',
    shortDesc: 'Puesto elevado con parapeto',
    defaults: { kind: 'watchtower', w: 7.2, h: 4.0, d: 7.2, rotY: 0, material: 'brick', secondaryMaterial: 'crate', trimMaterial: 'hazard' },
  },
  {
    kind: 'pillar',
    category: 'structures',
    name: 'Columna Táctica',
    shortDesc: 'Pilar con zócalo y capitel',
    defaults: { kind: 'pillar', w: 1.6, h: 4.8, d: 1.6, rotY: 0, material: 'concrete', trimMaterial: 'dark_metal' },
  },
  {
    kind: 'stairs',
    category: 'structures',
    name: 'Escalinata',
    shortDesc: 'Escalera de peldaños subible',
    defaults: { kind: 'stairs', w: 3.4, h: 2.0, d: 5.2, rotY: 0, material: 'concrete', trimMaterial: 'hazard', startY: 2.0, endY: 0, axis: 'z' },
  },
  {
    kind: 'bunker',
    category: 'structures',
    name: 'Búnker Caseta',
    shortDesc: 'Refugio techado con mirilla',
    defaults: { kind: 'bunker', w: 6.4, h: 3.2, d: 6.4, rotY: 0, material: 'concrete', secondaryMaterial: 'steel', trimMaterial: 'hazard' },
  },
  {
    kind: 'sniper_nest',
    category: 'structures',
    name: 'Nido Francotirador',
    shortDesc: 'Puesto elevado con escudo',
    defaults: { kind: 'sniper_nest', w: 4.8, h: 4.2, d: 4.8, rotY: 0, material: 'steel', secondaryMaterial: 'wood_plank', trimMaterial: 'hazard' },
  },
  {
    kind: 'solid_box',
    category: 'structures',
    name: 'Bloque / Techo',
    shortDesc: 'Volumen libre flotante o puente',
    defaults: { kind: 'solid_box', w: 8, h: 0.8, d: 8, rotY: 0, material: 'brick' },
  },

  // Cobertura y Tech
  {
    kind: 'crate',
    category: 'cover',
    name: 'Caja Madera',
    shortDesc: 'Cobertura media escalable',
    defaults: { kind: 'crate', w: 2.4, h: 1.65, d: 2.4, rotY: 0, material: 'crate' },
  },
  {
    kind: 'container',
    category: 'cover',
    name: 'Contenedor',
    shortDesc: 'Contenedor metálico de carga',
    defaults: { kind: 'container', w: 5.6, h: 2.35, d: 2.4, rotY: 0, material: 'container' },
  },
  {
    kind: 'barrier',
    category: 'cover',
    name: 'Barrera Jersey',
    shortDesc: 'Separador pesado de hormigón',
    defaults: { kind: 'barrier', w: 3.6, h: 1.25, d: 0.95, rotY: 0, material: 'concrete', trimMaterial: 'hazard' },
  },
  {
    kind: 'sandbag',
    category: 'cover',
    name: 'Sacos Arena',
    shortDesc: 'Trinchera baja para cobertura',
    defaults: { kind: 'sandbag', w: 3.2, h: 1.12, d: 1.3, rotY: 0, material: 'sandbag' },
  },
  {
    kind: 'barrel',
    category: 'cover',
    name: 'Bidón Industrial',
    shortDesc: 'Tambor metálico con franja',
    defaults: { kind: 'barrel', w: 1.05, h: 1.45, d: 1.05, rotY: 0, material: 'rust_metal', trimMaterial: 'hazard' },
  },
  {
    kind: 'vent',
    category: 'cover',
    name: 'Conducto HVAC',
    shortDesc: 'Caja de ventilación y rejilla',
    defaults: { kind: 'vent', w: 2.6, h: 1.4, d: 2.2, rotY: 0, material: 'steel', trimMaterial: 'dark_metal' },
  },
  {
    kind: 'generator',
    category: 'cover',
    name: 'Generador',
    shortDesc: 'Unidad eléctrica de cobertura',
    defaults: { kind: 'generator', w: 3.4, h: 2.1, d: 1.8, rotY: 0, material: 'dark_metal', secondaryMaterial: 'steel', trimMaterial: 'emerald_glow' },
  },
  {
    kind: 'server_rack',
    category: 'cover',
    name: 'Rack Servidor',
    shortDesc: 'Bastidor tech con LEDs de estado',
    defaults: { kind: 'server_rack', w: 1.65, h: 2.75, d: 1.35, rotY: 0, siteTag: 'A' },
  },
  {
    kind: 'reactor_core',
    category: 'cover',
    name: 'Núcleo Reactor',
    shortDesc: 'Pilar central con rotor neón',
    defaults: { kind: 'reactor_core', w: 3.2, h: 5.2, d: 3.2, rotY: 0 },
  },

  // Acción y Entorno
  {
    kind: 'jump_pad',
    category: 'action',
    name: 'Impulsor',
    shortDesc: 'Plataforma de salto vertical',
    defaults: { kind: 'jump_pad', w: 2.4, h: 0.3, d: 2.4, boostY: 14.0 },
  },
  {
    kind: 'tnt',
    category: 'action',
    name: 'Caja TNT',
    shortDesc: 'Barril explosivo destructible',
    defaults: { kind: 'tnt', w: 1.18, h: 1.18, d: 1.18 },
  },
  {
    kind: 'security_gate',
    category: 'action',
    name: 'Arco Láser',
    shortDesc: 'Pórtico con haces luminosos',
    defaults: { kind: 'security_gate', w: 4.4, h: 4.0, d: 0.9, rotY: 0, material: 'dark_metal', trimMaterial: 'cyan_glow' },
  },
  {
    kind: 'light_pole',
    category: 'action',
    name: 'Farola Táctica',
    shortDesc: 'Poste con foco elevado',
    defaults: { kind: 'light_pole', w: 0.7, h: 6.0, d: 1.4, rotY: 0, material: 'dark_metal', trimMaterial: 'amber_glow' },
  },
  {
    kind: 'neon_sign',
    category: 'action',
    name: 'Panel Neón',
    shortDesc: 'Letrero luminoso futurista',
    defaults: { kind: 'neon_sign', w: 4.2, h: 1.8, d: 0.35, rotY: 0, material: 'dark_metal', trimMaterial: 'purple_glow' },
  },
  {
    kind: 'pickup_health',
    category: 'action',
    name: 'Botiquín',
    shortDesc: 'Recarga de salud en partida',
    defaults: { kind: 'pickup_health', w: 0.6, h: 0.6, d: 0.6 },
  },
  {
    kind: 'pickup_ammo',
    category: 'action',
    name: 'Munición',
    shortDesc: 'Caja de recarga de balas',
    defaults: { kind: 'pickup_ammo', w: 0.6, h: 0.6, d: 0.6 },
  },
  {
    kind: 'tree',
    category: 'action',
    name: 'Árbol Voxel',
    shortDesc: 'Decorado cúbico de follaje',
    defaults: { kind: 'tree', w: 4.4, h: 8.2, d: 4.4 },
  },
  {
    kind: 'radar_tower',
    category: 'action',
    name: 'Torre Radar',
    shortDesc: 'Antena giratoria de vigilancia',
    defaults: { kind: 'radar_tower', w: 1.6, h: 12.0, d: 1.6 },
  },

  // Lógica Policías vs Ladrones / Bots
  {
    kind: 'site_a',
    category: 'logic',
    name: 'Zona Bóveda A',
    shortDesc: 'Objetivo C4 A / Servidor A',
    defaults: { kind: 'site_a', w: 4.8, h: 0.2, d: 4.8 },
  },
  {
    kind: 'site_b',
    category: 'logic',
    name: 'Zona Bóveda B',
    shortDesc: 'Objetivo C4 B / Servidor B',
    defaults: { kind: 'site_b', w: 4.8, h: 0.2, d: 4.8 },
  },
  {
    kind: 'spawn_ct',
    category: 'logic',
    name: 'Spawn Policía',
    shortDesc: 'Punto de aparición Policía (Azul)',
    defaults: { kind: 'spawn_ct', w: 1.6, h: 2.0, d: 1.6 },
  },
  {
    kind: 'spawn_t',
    category: 'logic',
    name: 'Spawn Ladrón',
    shortDesc: 'Punto de aparición Ladrones (Rojo)',
    defaults: { kind: 'spawn_t', w: 1.6, h: 2.0, d: 1.6 },
  },
  {
    kind: 'waypoint',
    category: 'logic',
    name: 'Waypoint Bots',
    shortDesc: 'Ruta táctica para la IA',
    defaults: { kind: 'waypoint', w: 1.0, h: 1.4, d: 1.0 },
  },
  {
    kind: 'gas_station',
    category: 'action',
    name: 'Gasolinera Robable',
    shortDesc: 'Estación con surtidores y caja fuerte robable',
    defaults: {
      kind: 'gas_station',
      w: 18,
      h: 5.2,
      d: 15,
      rotY: 0,
      material: 'dark_metal',
      secondaryMaterial: 'red_brick',
      trimMaterial: 'emerald_glow',
      heistCategory: 'gas_station',
      heistReward: 1800,
    },
  },
  {
    kind: 'heist_spot',
    category: 'action',
    name: 'Punto de Robo (Bóveda)',
    shortDesc: 'Bóveda/caja fuerte robable con baliza e icono en mapa',
    defaults: {
      kind: 'heist_spot',
      w: 3.2,
      h: 2.6,
      d: 3.2,
      rotY: 0,
      material: 'dark_metal',
      secondaryMaterial: 'steel',
      trimMaterial: 'amber_glow',
      heistCategory: 'bank',
      heistReward: 3000,
    },
  },
  {
    kind: 'vehicle_spawn',
    category: 'action',
    name: 'Aparición Vehículo / Moto',
    shortDesc: 'Punto de spawn para motos o coches utilizables',
    defaults: {
      kind: 'vehicle_spawn',
      w: 2.2,
      h: 1.2,
      d: 4.4,
      rotY: 0,
      vehicleKind: 'moto_sport',
    },
  },
  {
    kind: 'road_strip',
    category: 'structures',
    name: 'Tramo Carretera / Asfalto',
    shortDesc: 'Calzada de asfalto transitable con marcas viales',
    defaults: {
      kind: 'road_strip',
      w: 18,
      h: 0.12,
      d: 48,
      rotY: 0,
      material: 'asphalt',
      trimMaterial: 'hazard',
    },
  },
];

let objSeq = 1;
export function createMapObjectId(prefix = 'obj'): string {
  objSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${objSeq}`;
}

function p(
  id: string,
  kind: MapObjectKind,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  extra: Partial<MapObjectSpec> = {}
): MapObjectSpec {
  return { id, kind, x, y, z, w, h, d, ...extra };
}

export const DUST_CITADEL_BLUEPRINT: CustomMapBlueprint = {
  name: 'Dust Citadel',
  theme: 'dust',
  arenaBounds: 58,
  objects: [
    // Mid walls & Double Doors
    p('d_w1', 'wall', -12.5, 0, 0, 2.2, 4.6, 15, { material: 'wall', label: 'Muro Mid Oeste' }),
    p('d_w2', 'wall', 12.5, 0, 2.5, 2.2, 4.6, 11, { material: 'wall', label: 'Muro Mid Este' }),
    p('d_door1', 'double_door', -2.6, 0, 0.25, 2.9, 4.0, 0.44, { rotY: 0.24, material: 'door', secondaryMaterial: 'dark_metal', trimMaterial: 'hazard', label: 'Puerta Mid Oeste' }),
    p('d_door2', 'double_door', 2.6, 0, -0.25, 2.9, 4.0, 0.44, { rotY: -0.24, material: 'door', secondaryMaterial: 'dark_metal', trimMaterial: 'hazard', label: 'Puerta Mid Este' }),

    // Mid Xbox & Cover
    p('d_c1', 'crate', 4.0, 0, 9.5, 2.4, 1.65, 2.4, { material: 'crate', label: 'Xbox Mid' }),
    p('d_c2', 'crate', 6.0, 0, 9.5, 1.4, 1.05, 2.0, { material: 'crate' }),
    p('d_s1', 'sandbag', -4.5, 0, -10.5, 3.2, 1.12, 1.3, { material: 'sandbag' }),
    p('d_cnt1', 'container', -1.4, 0, 16.5, 3.8, 2.2, 2.3, { material: 'container' }),
    p('d_c3', 'crate', 2.2, 0, -21.5, 3.4, 1.8, 2.1, { material: 'crate' }),

    // Short A Catwalk + Ramp + Guardrail + Connector + Overhead Skybridge
    p('d_plat1', 'platform', 13.5, 0, -12, 6.2, 2.0, 11.0, { material: 'steel', secondaryMaterial: 'brick', trimMaterial: 'hazard', solidBase: true, label: 'Catwalk Short A' }),
    p('d_ramp1', 'ramp', 13.5, 0, -3.5, 4.0, 0.24, 6.0, { startY: 2.0, endY: 0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),
    p('d_rail1', 'guardrail', 10.55, 2.0, -12, 0.24, 0.52, 6.2, { material: 'dark_metal' }),
    p('d_plat2', 'platform', 20, 0, -16, 6.8, 2.0, 4.2, { material: 'steel', secondaryMaterial: 'brick', trimMaterial: 'hazard', solidBase: true }),

    p('d_plat3', 'platform', 0, 0, -19, 20, 4.0, 3.8, { material: 'steel', secondaryMaterial: 'brick', trimMaterial: 'hazard', solidBase: false, label: 'Puente Aéreo Mid' }),
    p('d_rail2', 'guardrail', 0, 4.0, -20.78, 17.2, 0.52, 0.22, { material: 'dark_metal' }),
    p('d_rail3', 'guardrail', 0, 4.0, -17.22, 17.2, 0.52, 0.22, { material: 'dark_metal' }),
    p('d_ramp2', 'ramp', 12.5, 0, -19, 5.2, 0.24, 3.0, { startY: 4.0, endY: 2.0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    // Bombsite A + Ramps + Cover + East Watchtower
    p('d_platA', 'platform', 33, 0, -22, 18, 2.0, 16, { material: 'wall', secondaryMaterial: 'brick', trimMaterial: 'hazard', solidBase: true, label: 'Plataforma Zona A' }),
    p('d_rampA1', 'ramp', 33, 0, -10.5, 5.2, 0.24, 7.0, { startY: 2.0, endY: 0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),
    p('d_rampA2', 'ramp', 27.5, 0, -33, 4.8, 0.24, 6.0, { startY: 0, endY: 2.0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),
    p('d_siteA', 'site_a', 33, 2.02, -22, 4.8, 0.2, 4.8),
    p('d_cntA', 'container', 35.5, 2.0, -19.2, 5.6, 2.35, 2.3, { material: 'container' }),
    p('d_cA1', 'crate', 28.0, 2.0, -20.2, 2.3, 1.85, 2.3, { material: 'crate' }),
    p('d_sA1', 'sandbag', 32.0, 2.0, -15.5, 3.2, 1.12, 1.3, { material: 'sandbag' }),
    p('d_cA2', 'crate', 38.0, 2.0, -27.5, 3.2, 1.4, 2.0, { material: 'crate' }),
    p('d_wtE', 'watchtower', 46.5, 0, -26, 7.2, 4.0, 7.2, { material: 'brick', secondaryMaterial: 'crate', trimMaterial: 'hazard', label: 'Torre Este' }),
    p('d_rampE', 'ramp', 39.5, 0, -26, 7.0, 0.24, 3.4, { startY: 2.0, endY: 4.0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    // Long A Lane
    p('d_w3', 'wall', 21.5, 0, 14, 2.2, 4.6, 17, { material: 'wall' }),
    p('d_arch1', 'archway', 35, 0, 25, 10, 4.6, 1.8, { material: 'wall' }),
    p('d_cntLA', 'container', 35, 0, 9.5, 2.5, 2.35, 6.0, { material: 'container' }),
    p('d_sLA1', 'sandbag', 29, 0, 19, 3.4, 1.12, 1.3, { material: 'sandbag' }),
    p('d_sLA2', 'sandbag', 42, 0, 2.0, 3.2, 1.12, 1.3, { material: 'sandbag' }),
    p('d_cLA1', 'crate', 48, 0, 16, 2.6, 1.75, 2.6, { material: 'crate' }),

    // Bombsite B + West Watchtower + B Tunnels
    p('d_siteB', 'site_b', -33, 0.02, -20, 4.8, 0.2, 4.8),
    p('d_cntB', 'container', -33, 0, -24.5, 6.0, 2.4, 2.5, { material: 'container' }),
    p('d_cB1', 'crate', -26, 0, -15.5, 2.4, 2.1, 2.4, { material: 'crate' }),
    p('d_cB2', 'crate', -23.8, 0, -15.5, 1.4, 1.05, 2.0, { material: 'crate' }),
    p('d_sB1', 'sandbag', -39, 0, -14, 3.2, 1.12, 1.3, { material: 'sandbag' }),
    p('d_cB3', 'crate', -27, 0, -28, 2.6, 1.6, 2.2, { material: 'crate' }),
    p('d_wtW', 'watchtower', -46.5, 0, -26, 7.2, 4.0, 7.2, { material: 'brick', secondaryMaterial: 'crate', trimMaterial: 'hazard', label: 'Torre Oeste' }),
    p('d_rampW', 'ramp', -39.5, 0, -26, 7.0, 0.24, 3.4, { startY: 4.0, endY: 0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    p('d_wB1', 'wall', -43.5, 0, 16, 2.2, 4.6, 20, { material: 'brick' }),
    p('d_wB2', 'wall', -22.5, 0, 16, 2.2, 4.6, 16, { material: 'brick' }),
    p('d_roofB', 'solid_box', -33, 4.125, 16, 22, 0.75, 15, { material: 'brick', label: 'Techo Túnel B' }),
    p('d_sTun', 'sandbag', -33, 0, 15, 3.0, 1.12, 1.3, { material: 'sandbag' }),
    p('d_cTun', 'crate', -30, 0, 4.5, 2.4, 1.65, 2.4, { material: 'crate' }),
    p('d_cntW', 'container', -49, 0, -2, 2.4, 1.7, 4.4, { material: 'container' }),

    // Spawn Bastions & Archways
    p('d_sCT1', 'sandbag', -7.5, 0, -39, 3.4, 1.12, 1.3, { material: 'sandbag' }),
    p('d_sCT2', 'sandbag', 7.5, 0, -39, 3.4, 1.12, 1.3, { material: 'sandbag' }),
    p('d_sT1', 'sandbag', -7.5, 0, 39, 3.4, 1.12, 1.3, { material: 'sandbag' }),
    p('d_sT2', 'sandbag', 7.5, 0, 39, 3.4, 1.12, 1.3, { material: 'sandbag' }),
    p('d_archCT', 'archway', 0, 0, -31, 13, 4.8, 1.8, { material: 'wall' }),
    p('d_archT', 'archway', 0, 0, 31, 13, 4.8, 1.8, { material: 'wall' }),
    p('d_cntCT', 'container', -18, 0, -39, 4.2, 2.2, 2.2, { material: 'container' }),
    p('d_cntT', 'container', 18, 0, 39, 4.2, 2.2, 2.2, { material: 'container' }),

    // Jump Pads & Radar
    p('d_jp1', 'jump_pad', 44, 0, -10.5, 2.4, 0.3, 2.4, { boostY: 14.5 }),
    p('d_jp2', 'jump_pad', -44, 0, -10.5, 2.4, 0.3, 2.4, { boostY: 14.5 }),
    p('d_jp3', 'jump_pad', -13.5, 0, -19, 2.4, 0.3, 2.4, { boostY: 13.8 }),
    p('d_jp4', 'jump_pad', 13, 2.0, -7.5, 2.4, 0.3, 2.4, { boostY: 11.4 }),
    p('d_rad', 'radar_tower', 51, 0, -48, 1.6, 12, 1.6),

    // TNT Crates
    p('d_tnt1', 'tnt', -7.5, 0, 7.5, 1.18, 1.18, 1.18),
    p('d_tnt2', 'tnt', 7.5, 0, -7.5, 1.18, 1.18, 1.18),
    p('d_tnt3', 'tnt', -24, 0, -8.5, 1.18, 1.18, 1.18),
    p('d_tnt4', 'tnt', 27, 0, 4, 1.18, 1.18, 1.18),
    p('d_tnt5', 'tnt', -17, 0, 25, 1.18, 1.18, 1.18),
    p('d_tnt6', 'tnt', 20, 0, -31, 1.18, 1.18, 1.18),
    p('d_tnt7', 'tnt', 0, 4.0, -19, 1.18, 1.18, 1.18),
    p('d_tnt8', 'tnt', 41, 0, 13, 1.18, 1.18, 1.18),
    p('d_tnt9', 'tnt', -48, 0, 12, 1.18, 1.18, 1.18),

    // Pickups
    p('d_pk1', 'pickup_ammo', 0, 0, 12.5, 0.6, 0.6, 0.6),
    p('d_pk2', 'pickup_ammo', 0, 0, -13.5, 0.6, 0.6, 0.6),
    p('d_pk3', 'pickup_health', 32, 2.0, -24, 0.6, 0.6, 0.6),
    p('d_pk4', 'pickup_health', -33, 0, -17, 0.6, 0.6, 0.6),
    p('d_pk5', 'pickup_ammo', 40, 0, 14, 0.6, 0.6, 0.6),
    p('d_pk6', 'pickup_health', -33, 0, 19, 0.6, 0.6, 0.6),
    p('d_pk7', 'pickup_health', 0, 4.0, -19, 0.6, 0.6, 0.6),
    p('d_pk8', 'pickup_ammo', -49, 0, -8, 0.6, 0.6, 0.6),
    p('d_pk9', 'pickup_health', 48, 0, -6, 0.6, 0.6, 0.6),

    // Spawns
    p('d_spCT1', 'spawn_ct', -6, 0, -49, 1.6, 2, 1.6),
    p('d_spCT2', 'spawn_ct', 0, 0, -51, 1.6, 2, 1.6),
    p('d_spCT3', 'spawn_ct', 6, 0, -49, 1.6, 2, 1.6),
    p('d_spCT4', 'spawn_ct', 14, 0, -46, 1.6, 2, 1.6),
    p('d_spCT5', 'spawn_ct', -14, 0, -46, 1.6, 2, 1.6),

    p('d_spT1', 'spawn_t', -6, 0, 49, 1.6, 2, 1.6),
    p('d_spT2', 'spawn_t', 0, 0, 51, 1.6, 2, 1.6),
    p('d_spT3', 'spawn_t', 6, 0, 49, 1.6, 2, 1.6),
    p('d_spT4', 'spawn_t', 14, 0, 46, 1.6, 2, 1.6),
    p('d_spT5', 'spawn_t', -14, 0, 46, 1.6, 2, 1.6),

    // Waypoints
    p('d_wp1', 'waypoint', 0, 0, -13.5, 1, 1.4, 1),
    p('d_wp2', 'waypoint', 0, 0, 12.5, 1, 1.4, 1),
    p('d_wp3', 'waypoint', 0, 0, 0, 1, 1.4, 1),
    p('d_wp4', 'waypoint', 33, 2, -22, 1, 1.4, 1),
    p('d_wp5', 'waypoint', 40, 0, 14, 1, 1.4, 1),
    p('d_wp6', 'waypoint', 13.5, 2, -12, 1, 1.4, 1),
    p('d_wp7', 'waypoint', -33, 0, -20, 1, 1.4, 1),
    p('d_wp8', 'waypoint', -33, 0, 19, 1, 1.4, 1),
    p('d_wp9', 'waypoint', -18, 0, -30, 1, 1.4, 1),
    p('d_wp10', 'waypoint', 18, 0, 30, 1, 1.4, 1),
    p('d_wp11', 'waypoint', 49, 0, 0, 1, 1.4, 1),
    p('d_wp12', 'waypoint', -49, 0, -6, 1, 1.4, 1),
    p('d_wp13', 'waypoint', 24, 0, -42, 1, 1.4, 1),
    p('d_wp14', 'waypoint', -24, 0, 42, 1, 1.4, 1),
  ],
};

export const CYBER_NEXUS_BLUEPRINT: CustomMapBlueprint = {
  name: 'Cyber Nexus',
  theme: 'cyber',
  arenaBounds: 56,
  objects: [
    p('c_core', 'reactor_core', 0, 0, 0, 3.2, 5.2, 3.2, { label: 'Reactor Cuántico' }),
    p('c_w1', 'wall', -11.5, 0, 0, 2.0, 4.6, 13, { material: 'tech_wall' }),
    p('c_w2', 'wall', 11.5, 0, 0, 2.0, 4.6, 13, { material: 'tech_wall' }),
    p('c_b1', 'crate', -4.8, 0, -6.2, 2.8, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_b2', 'crate', 4.8, 0, 6.2, 2.8, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_b3', 'crate', -2.2, 0, 13.5, 4.0, 2.2, 2.2, { material: 'tech_wall' }),
    p('c_b4', 'crate', 2.2, 0, -13.5, 4.0, 2.2, 2.2, { material: 'tech_wall' }),

    // Twin Skybridges + Connector
    p('c_p1', 'platform', 0, 0, -17, 19, 3.6, 3.6, { material: 'steel', secondaryMaterial: 'dark_metal', trimMaterial: 'cyan_glow', solidBase: false }),
    p('c_g1', 'guardrail', 0, 3.6, -18.68, 16, 0.56, 0.18, { material: 'glass' }),
    p('c_g2', 'guardrail', 0, 3.6, -15.32, 16, 0.56, 0.18, { material: 'glass' }),
    p('c_r1', 'ramp', 12.2, 0, -17, 5.4, 0.24, 3.0, { startY: 3.6, endY: 2.0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    p('c_p2', 'platform', 0, 0, 17, 19, 3.6, 3.6, { material: 'steel', secondaryMaterial: 'dark_metal', trimMaterial: 'amber_glow', solidBase: false }),
    p('c_g3', 'guardrail', 0, 3.6, 18.68, 16, 0.56, 0.18, { material: 'glass' }),
    p('c_g4', 'guardrail', 0, 3.6, 15.32, 16, 0.56, 0.18, { material: 'glass' }),
    p('c_r2', 'ramp', -12.2, 0, 17, 5.4, 0.24, 3.0, { startY: 0, endY: 3.6, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    p('c_p3', 'platform', 17.5, 0, -17, 6.0, 2.0, 4.2, { material: 'steel', secondaryMaterial: 'dark_metal', trimMaterial: 'cyan_glow', solidBase: true }),
    p('c_r3', 'ramp', 14.5, 0, -8.5, 3.8, 0.24, 6.0, { startY: 2.0, endY: 0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),

    // Servidor A
    p('c_pA', 'platform', 32, 0, -19, 18, 2.0, 16, { material: 'steel', secondaryMaterial: 'tech_wall', trimMaterial: 'cyan_glow', solidBase: true }),
    p('c_rA1', 'ramp', 32, 0, -7.5, 5.0, 0.24, 7.0, { startY: 2.0, endY: 0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),
    p('c_rA2', 'ramp', 27, 0, -30, 4.8, 0.24, 6.0, { startY: 0, endY: 2.0, axis: 'z', material: 'steel', trimMaterial: 'hazard' }),
    p('c_siteA', 'site_a', 32, 2.02, -19, 4.8, 0.2, 4.8),
    p('c_srA1', 'server_rack', 35.5, 2.0, -23.5, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_srA2', 'server_rack', 35.5, 2.0, -14.5, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_srA3', 'server_rack', 28.5, 2.0, -23.5, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_srA4', 'server_rack', 28.5, 2.0, -14.5, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_cA', 'crate', 32, 2.0, -14.0, 3.2, 1.12, 1.25, { material: 'dark_metal' }),

    p('c_pAE', 'platform', 46, 0, -22, 7.2, 4.0, 8.0, { material: 'steel', secondaryMaterial: 'tech_wall', trimMaterial: 'cyan_glow', solidBase: true }),
    p('c_gAE', 'guardrail', 42.5, 4.0, -22, 0.22, 0.56, 7.2, { material: 'glass' }),
    p('c_rAE', 'ramp', 39, 0, -22, 6.8, 0.24, 3.4, { startY: 2.0, endY: 4.0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    // Cooling Corridor
    p('c_wL', 'wall', 21, 0, 14, 2.2, 4.8, 16, { material: 'tech_wall' }),
    p('c_srL1', 'server_rack', 34, 0, 12, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_srL2', 'server_rack', 34, 0, 18, 1.65, 2.75, 1.35, { siteTag: 'A' }),
    p('c_cL1', 'crate', 28, 0, 22, 3.4, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_cL2', 'crate', 45, 0, 5, 3.6, 2.2, 2.4, { material: 'dark_metal' }),

    // Servidor B
    p('c_siteB', 'site_b', -32, 0.02, -17, 4.8, 0.2, 4.8),
    p('c_srB1', 'server_rack', -36, 0, -22.5, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_srB2', 'server_rack', -28, 0, -22.5, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_srB3', 'server_rack', -36, 0, -11.5, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_srB4', 'server_rack', -28, 0, -11.5, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_cB1', 'crate', -24.5, 0, -17, 2.0, 1.12, 2.8, { material: 'dark_metal' }),
    p('c_cB2', 'crate', -39.5, 0, -17, 2.0, 1.12, 2.8, { material: 'dark_metal' }),

    p('c_pBW', 'platform', -46, 0, -22, 7.2, 4.0, 8.0, { material: 'steel', secondaryMaterial: 'tech_wall', trimMaterial: 'cyan_glow', solidBase: true }),
    p('c_gBW', 'guardrail', -42.5, 4.0, -22, 0.22, 0.56, 7.2, { material: 'glass' }),
    p('c_rBW', 'ramp', -39, 0, -22, 6.8, 0.24, 3.4, { startY: 4.0, endY: 0, axis: 'x', material: 'steel', trimMaterial: 'hazard' }),

    p('c_wB1', 'wall', -43, 0, 16, 2.2, 4.8, 19, { material: 'tech_wall' }),
    p('c_wB2', 'wall', -21, 0, 16, 2.2, 4.8, 15, { material: 'tech_wall' }),
    p('c_roofB', 'solid_box', -32, 4.225, 16, 22, 0.75, 14, { material: 'tech_wall' }),
    p('c_srB5', 'server_rack', -32, 0, 15, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_cB3', 'crate', -29, 0, 4.5, 2.4, 1.4, 2.4, { material: 'dark_metal' }),

    // Bastions & Archways
    p('c_archCT', 'archway', 0, 0, -32, 13, 5.0, 1.8, { material: 'tech_wall' }),
    p('c_archT', 'archway', 0, 0, 32, 13, 5.0, 1.8, { material: 'tech_wall' }),
    p('c_cCT1', 'crate', -7.5, 0, -39, 3.4, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_cCT2', 'crate', 7.5, 0, -39, 3.4, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_cT1', 'crate', -7.5, 0, 39, 3.4, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_cT2', 'crate', 7.5, 0, 39, 3.4, 1.15, 1.3, { material: 'dark_metal' }),
    p('c_srCT', 'server_rack', -18, 0, -40, 1.65, 2.75, 1.35, { siteTag: 'B' }),
    p('c_srT', 'server_rack', 18, 0, 40, 1.65, 2.75, 1.35, { siteTag: 'A' }),

    // Jump Pads
    p('c_jp1', 'jump_pad', 44, 0, -8, 2.4, 0.3, 2.4, { boostY: 14.5, trimMaterial: 'cyan_glow' }),
    p('c_jp2', 'jump_pad', -44, 0, -8, 2.4, 0.3, 2.4, { boostY: 14.5, trimMaterial: 'cyan_glow' }),
    p('c_jp3', 'jump_pad', -13, 0, -17, 2.4, 0.3, 2.4, { boostY: 13.5, trimMaterial: 'cyan_glow' }),
    p('c_jp4', 'jump_pad', 13, 0, 17, 2.4, 0.3, 2.4, { boostY: 13.5, trimMaterial: 'amber_glow' }),

    // TNT & Pickups
    p('c_tnt1', 'tnt', -6.5, 0, 8, 1.18, 1.18, 1.18),
    p('c_tnt2', 'tnt', 6.5, 0, -8, 1.18, 1.18, 1.18),
    p('c_tnt3', 'tnt', -23, 0, -10, 1.18, 1.18, 1.18),
    p('c_tnt4', 'tnt', 25, 0, 3, 1.18, 1.18, 1.18),
    p('c_tnt5', 'tnt', -16, 0, 26, 1.18, 1.18, 1.18),
    p('c_tnt6', 'tnt', 20, 0, -29, 1.18, 1.18, 1.18),
    p('c_tnt7', 'tnt', 0, 3.6, -17, 1.18, 1.18, 1.18),
    p('c_tnt8', 'tnt', 41, 0, 12, 1.18, 1.18, 1.18),
    p('c_tnt9', 'tnt', -47, 0, 10, 1.18, 1.18, 1.18),

    p('c_pk1', 'pickup_ammo', 0, 0, 10.5, 0.6, 0.6, 0.6),
    p('c_pk2', 'pickup_ammo', 0, 0, -10.5, 0.6, 0.6, 0.6),
    p('c_pk3', 'pickup_health', 32, 2.0, -22, 0.6, 0.6, 0.6),
    p('c_pk4', 'pickup_health', -32, 0, -17, 0.6, 0.6, 0.6),
    p('c_pk5', 'pickup_ammo', 40, 0, 14, 0.6, 0.6, 0.6),
    p('c_pk6', 'pickup_health', -32, 0, 22, 0.6, 0.6, 0.6),
    p('c_pk7', 'pickup_health', 0, 3.6, -17, 0.6, 0.6, 0.6),
    p('c_pk8', 'pickup_ammo', -48, 0, -6, 0.6, 0.6, 0.6),
    p('c_pk9', 'pickup_health', 48, 0, -4, 0.6, 0.6, 0.6),

    // Spawns & Waypoints
    p('c_spCT1', 'spawn_ct', -6, 0, -47, 1.6, 2, 1.6),
    p('c_spCT2', 'spawn_ct', 0, 0, -49, 1.6, 2, 1.6),
    p('c_spCT3', 'spawn_ct', 6, 0, -47, 1.6, 2, 1.6),
    p('c_spCT4', 'spawn_ct', 14, 0, -44, 1.6, 2, 1.6),
    p('c_spCT5', 'spawn_ct', -14, 0, -44, 1.6, 2, 1.6),

    p('c_spT1', 'spawn_t', -6, 0, 47, 1.6, 2, 1.6),
    p('c_spT2', 'spawn_t', 0, 0, 49, 1.6, 2, 1.6),
    p('c_spT3', 'spawn_t', 6, 0, 47, 1.6, 2, 1.6),
    p('c_spT4', 'spawn_t', 14, 0, 44, 1.6, 2, 1.6),
    p('c_spT5', 'spawn_t', -14, 0, 44, 1.6, 2, 1.6),

    p('c_wp1', 'waypoint', 0, 0, -10.5, 1, 1.4, 1),
    p('c_wp2', 'waypoint', 0, 0, 10.5, 1, 1.4, 1),
    p('c_wp3', 'waypoint', 5.5, 0, 0, 1, 1.4, 1),
    p('c_wp4', 'waypoint', 32, 2, -19, 1, 1.4, 1),
    p('c_wp5', 'waypoint', 39, 0, 14, 1, 1.4, 1),
    p('c_wp6', 'waypoint', 17.5, 2, -17, 1, 1.4, 1),
    p('c_wp7', 'waypoint', -32, 0, -17, 1, 1.4, 1),
    p('c_wp8', 'waypoint', -32, 0, 22, 1, 1.4, 1),
    p('c_wp9', 'waypoint', -18, 0, -28, 1, 1.4, 1),
    p('c_wp10', 'waypoint', 18, 0, 28, 1, 1.4, 1),
    p('c_wp11', 'waypoint', 48, 0, 0, 1, 1.4, 1),
    p('c_wp12', 'waypoint', -48, 0, -4, 1, 1.4, 1),
  ],
};

export const STARTER_ARENA_BLUEPRINT: CustomMapBlueprint = {
  name: 'Mi Arena Táctica',
  theme: 'dust',
  arenaBounds: 56,
  objects: [
    p('s_spCT1', 'spawn_ct', -6, 0, -44, 1.6, 2, 1.6),
    p('s_spCT2', 'spawn_ct', 0, 0, -46, 1.6, 2, 1.6),
    p('s_spCT3', 'spawn_ct', 6, 0, -44, 1.6, 2, 1.6),
    p('s_spT1', 'spawn_t', -6, 0, 44, 1.6, 2, 1.6),
    p('s_spT2', 'spawn_t', 0, 0, 46, 1.6, 2, 1.6),
    p('s_spT3', 'spawn_t', 6, 0, 44, 1.6, 2, 1.6),
    p('s_siteA', 'site_a', 26, 0.02, -16, 4.8, 0.2, 4.8),
    p('s_siteB', 'site_b', -26, 0.02, -16, 4.8, 0.2, 4.8),
    p('s_door', 'double_door', 0, 0, 0, 3.6, 4.0, 0.44, { material: 'door', secondaryMaterial: 'dark_metal', trimMaterial: 'hazard', label: 'Puerta Central' }),
    p('s_w1', 'wall', -9.5, 0, 0, 12, 4.6, 2.0, { material: 'wall' }),
    p('s_w2', 'wall', 9.5, 0, 0, 12, 4.6, 2.0, { material: 'wall' }),
    p('s_c1', 'crate', 0, 0, -14, 2.4, 1.65, 2.4, { material: 'crate' }),
    p('s_c2', 'crate', 0, 0, 14, 2.4, 1.65, 2.4, { material: 'crate' }),
    p('s_wp1', 'waypoint', 0, 0, -16, 1, 1.4, 1),
    p('s_wp2', 'waypoint', 0, 0, 16, 1, 1.4, 1),
    p('s_wp3', 'waypoint', 26, 0, -16, 1, 1.4, 1),
    p('s_wp4', 'waypoint', -26, 0, -16, 1, 1.4, 1),
  ],
};

export const JUSTICE_CITY_BLUEPRINT: CustomMapBlueprint = {
  name: 'Ciudad Justicia (500m)',
  theme: 'dust',
  floorMaterial: 'concrete',
  arenaBounds: 250,
  objects: [
    // Avenidas Principales & Pista de Aeropuerto (320m)
    p('jc_rd_ns', 'road_strip', 0, 0, 0, 24, 0.12, 480, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Bulevar Norte-Sur' }),
    p('jc_rd_ew', 'road_strip', -30, 0, 0, 412, 0.12, 24, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Bulevar Este-Oeste' }),
    p('jc_rd_mn', 'road_strip', -24, 0, -56, 360, 0.12, 18, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Calle Centro Norte' }),
    p('jc_rd_ms', 'road_strip', -24, 0, 56, 360, 0.12, 18, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Calle Centro Sur' }),
    p('jc_rd_rn', 'road_strip', -20, 0, -124, 384, 0.12, 20, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Anillo Norte' }),
    p('jc_rd_rs', 'road_strip', -20, 0, 124, 384, 0.12, 20, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Anillo Sur' }),
    p('jc_rd_av1', 'road_strip', -152, 0, 0, 20, 0.12, 416, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Avenida Oeste' }),
    p('jc_rd_av2', 'road_strip', -74, 0, 0, 18, 0.12, 416, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Avenida Bancaria' }),
    p('jc_rd_av3', 'road_strip', 74, 0, 0, 18, 0.12, 416, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Avenida Comercial' }),
    p('jc_rd_av4', 'road_strip', 144, 0, 0, 20, 0.12, 416, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Avenida Aeropuerto' }),
    p('jc_runway', 'road_strip', 198, 0, -10, 36, 0.14, 320, { material: 'asphalt', trimMaterial: 'marble', label: 'Pista Aeropuerto 320m' }),

    // Monumento Plaza Central
    p('jc_plaza_base', 'solid_box', 0, 0, 0, 11.5, 0.7, 11.5, { material: 'marble', label: 'Plaza Base' }),
    p('jc_plaza_mid', 'solid_box', 0, 0.7, 0, 6.2, 1.3, 6.2, { material: 'dark_metal', label: 'Monumento Pedestal' }),
    p('jc_plaza_top', 'solid_box', 0, 2.0, 0, 2.2, 2.8, 2.2, { material: 'cyan_glow', label: 'Faro Plaza' }),

    // Gran Comisaría Central Norte & Helipuertos
    p('jc_pol_back', 'wall', 0, 0, -222, 46, 10.5, 3.2, { material: 'glass', label: 'Muro Comisaría' }),
    p('jc_pol_l', 'wall', -22, 0, -208, 3.2, 10.5, 28, { material: 'concrete', label: 'Ala Oeste Comisaría' }),
    p('jc_pol_r', 'wall', 22, 0, -208, 3.2, 10.5, 28, { material: 'concrete', label: 'Ala Este Comisaría' }),
    p('jc_pol_roof', 'solid_box', 0, 9.2, -208, 47, 1.4, 31, { material: 'concrete', label: 'Techo Comisaría' }),
    p('jc_heli_pad_e', 'platform', 46, 0, -188, 18, 0.5, 18, { material: 'dark_metal', trimMaterial: 'amber_glow', solidBase: true, label: 'Helipuerto Este' }),
    p('jc_heli_pad_w', 'platform', -46, 0, -188, 18, 0.5, 18, { material: 'dark_metal', trimMaterial: 'amber_glow', solidBase: true, label: 'Helipuerto Oeste' }),

    // Guarida Ladrones Sur
    p('jc_rob_back', 'wall', 0, 0, 222, 46, 9.2, 3.2, { material: 'red_brick', label: 'Muro Guarida' }),
    p('jc_rob_l', 'wall', -22, 0, 208, 3.2, 9.2, 28, { material: 'red_brick', label: 'Ala Oeste Guarida' }),
    p('jc_rob_r', 'wall', 22, 0, 208, 3.2, 9.2, 28, { material: 'red_brick', label: 'Ala Este Guarida' }),
    p('jc_rob_roof', 'solid_box', 0, 8.4, 208, 47, 1.3, 30, { material: 'dark_metal', label: 'Techo Guarida' }),
    p('jc_rob_cnt_l', 'container', -34, 0, 196, 6, 2.4, 2.6, { material: 'container', label: 'Contenedor Guarida O' }),
    p('jc_rob_cnt_r', 'container', 34, 0, 196, 6, 2.4, 2.6, { material: 'container', label: 'Contenedor Guarida E' }),

    // Torre Control & Hangar Aeropuerto
    p('jc_atc_shaft', 'solid_box', 228, 0, -55, 9, 22, 9, { material: 'concrete', label: 'Torre Control Base' }),
    p('jc_atc_cab', 'solid_box', 228, 22, -55, 12, 4.2, 12, { material: 'glass', label: 'Torre Control Cabina' }),
    p('jc_atc_roof', 'solid_box', 228, 26.2, -55, 13, 1.1, 13, { material: 'dark_metal', label: 'Torre Control Techo' }),
    p('jc_hgr_back', 'wall', 238, 0, 68, 2.8, 10, 32, { material: 'dark_metal', label: 'Hangar Fondo' }),
    p('jc_hgr_n', 'wall', 226, 0, 52, 24, 10, 2.8, { material: 'dark_metal', label: 'Hangar Norte' }),
    p('jc_hgr_s', 'wall', 226, 0, 84, 24, 10, 2.8, { material: 'dark_metal', label: 'Hangar Sur' }),
    p('jc_hgr_roof', 'solid_box', 226, 10, 68, 25, 1.1, 34, { material: 'container', label: 'Techo Hangar' }),

    // Sitios de Robo Icónicos + Gasolineras
    p('jc_bank_w1', 'wall', -58, 0, -28, 2.6, 10.5, 28, { material: 'marble', label: 'Banco Muro O' }),
    p('jc_bank_w2', 'wall', -44, 0, -41, 28, 10.5, 2.6, { material: 'marble', label: 'Banco Muro N' }),
    p('jc_bank_w3', 'wall', -44, 0, -15, 28, 10.5, 2.6, { material: 'marble', label: 'Banco Muro S' }),
    p('jc_bank_roof', 'solid_box', -44, 9.6, -28, 30, 1.4, 29, { material: 'marble', label: 'Banco Techo' }),
    p('jc_heist_banco', 'heist_spot', -44, 0, -28, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'amber_glow', heistCategory: 'bank', heistReward: 3000, label: 'Banco Central' }),

    p('jc_cas_w1', 'wall', -128, 0, -28, 2.6, 10, 28, { material: 'purple_glow', label: 'Casino Muro O' }),
    p('jc_cas_w2', 'wall', -114, 0, -41, 28, 10, 2.6, { material: 'purple_glow', label: 'Casino Muro N' }),
    p('jc_cas_w3', 'wall', -114, 0, -15, 28, 10.5, 2.6, { material: 'purple_glow', label: 'Casino Muro S' }),
    p('jc_cas_roof', 'solid_box', -114, 9.2, -28, 30, 1.4, 29, { material: 'dark_metal', label: 'Casino Techo' }),
    p('jc_heist_casino', 'heist_spot', -114, 0, -28, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'purple_glow', heistCategory: 'casino', heistReward: 2400, label: 'Casino Dorado' }),

    p('jc_joy_w1', 'wall', 56, 0, 28, 2.2, 8.8, 24, { material: 'concrete', label: 'Joyería Muro E' }),
    p('jc_joy_w2', 'wall', 42, 0, 39, 28, 8.8, 2.2, { material: 'concrete', label: 'Joyería Muro S' }),
    p('jc_joy_w3', 'wall', 42, 0, 17, 28, 8.8, 2.2, { material: 'concrete', label: 'Joyería Muro N' }),
    p('jc_joy_roof', 'solid_box', 42, 8.0, 28, 29, 1.2, 24, { material: 'dark_metal', label: 'Joyería Techo' }),
    p('jc_heist_joyeria', 'heist_spot', 42, 0, 28, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'cyan_glow', heistCategory: 'jewelry', heistReward: 1800, label: 'Joyería Diamond' }),

    p('jc_alm_w1', 'wall', 56, 0, -28, 2.2, 8.5, 24, { material: 'container', label: 'Almacén Muro E' }),
    p('jc_alm_w2', 'wall', 42, 0, -39, 28, 8.5, 2.2, { material: 'container', label: 'Almacén Muro N' }),
    p('jc_alm_w3', 'wall', 42, 0, -17, 28, 8.5, 2.2, { material: 'container', label: 'Almacén Muro S' }),
    p('jc_alm_roof', 'solid_box', 42, 7.8, -28, 29, 1.2, 24, { material: 'dark_metal', label: 'Almacén Techo' }),
    p('jc_heist_almacen', 'heist_spot', 42, 0, -28, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'steel', heistCategory: 'warehouse', heistReward: 1500, label: 'Almacén Blindado' }),

    p('jc_mkt_w1', 'wall', -56, 0, 88, 2.2, 7.6, 22, { material: 'red_brick', label: 'Supermercado O' }),
    p('jc_mkt_w2', 'wall', -42, 0, 98, 26, 7.6, 2.2, { material: 'red_brick', label: 'Supermercado S' }),
    p('jc_mkt_w3', 'wall', -42, 0, 78, 26, 7.6, 2.2, { material: 'red_brick', label: 'Supermercado N' }),
    p('jc_mkt_roof', 'solid_box', -42, 7.4, 88, 28, 1.1, 22, { material: 'concrete', label: 'Supermercado Techo' }),
    p('jc_heist_market', 'heist_spot', -42, 0, 88, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'amber_glow', heistCategory: 'market', heistReward: 1200, label: 'Supermercado 24/7' }),

    p('jc_prt_w1', 'wall', -128, 0, 90, 2.4, 8.2, 24, { material: 'container', label: 'Puerto Muro O' }),
    p('jc_prt_w2', 'wall', -114, 0, 101, 26, 8.2, 2.4, { material: 'container', label: 'Puerto Muro S' }),
    p('jc_prt_w3', 'wall', -114, 0, 79, 26, 8.2, 2.4, { material: 'container', label: 'Puerto Muro N' }),
    p('jc_prt_roof', 'solid_box', -114, 7.7, 90, 28, 1.1, 24, { material: 'dark_metal', label: 'Puerto Techo' }),
    p('jc_heist_puerto', 'heist_spot', -114, 0, 90, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'cyan_glow', heistCategory: 'port', heistReward: 2100, label: 'Puerto Aduana' }),

    p('jc_gas_n', 'gas_station', 44, 0, -114, 20, 5.2, 15, { material: 'dark_metal', secondaryMaterial: 'red_brick', trimMaterial: 'emerald_glow', heistCategory: 'gas_station', heistReward: 1850, label: 'Gasolinera V8 Norte' }),
    p('jc_gas_s', 'gas_station', 144, 0, 88, 20, 5.2, 15, { material: 'dark_metal', secondaryMaterial: 'concrete', trimMaterial: 'cyan_glow', heistCategory: 'gas_station', heistReward: 1750, label: 'Gasolinera Aeropuerto' }),

    // Rascacielos Urbanos (manzanas entre avenidas)
    p('jc_tw_1', 'solid_box', -112, 0, -90, 26, 36, 26, { material: 'glass', label: 'Torre Noroeste 1' }),
    p('jc_tw_2', 'solid_box', -40, 0, -90, 24, 28, 24, { material: 'concrete', label: 'Torre Centro N' }),
    p('jc_tw_3', 'solid_box', 40, 0, -90, 24, 32, 24, { material: 'glass', label: 'Torre Corporativa N' }),
    p('jc_tw_4', 'solid_box', 110, 0, -90, 24, 26, 24, { material: 'concrete', label: 'Torre Noreste' }),
    p('jc_tw_5', 'solid_box', 110, 0, -28, 24, 34, 26, { material: 'glass', label: 'Rascacielos Este A' }),
    p('jc_tw_6', 'solid_box', 110, 0, 28, 24, 30, 26, { material: 'concrete', label: 'Rascacielos Este B' }),
    p('jc_tw_7', 'solid_box', 110, 0, 90, 24, 28, 24, { material: 'red_brick', label: 'Edificio Sur Este' }),
    p('jc_tw_8', 'solid_box', 40, 0, 90, 24, 34, 24, { material: 'glass', label: 'Torre Diamante Sur' }),
    p('jc_tw_9', 'solid_box', -196, 0, -90, 26, 26, 26, { material: 'concrete', label: 'Bloque Oeste N' }),
    p('jc_tw_10', 'solid_box', -196, 0, -28, 26, 32, 28, { material: 'glass', label: 'Torre Oeste Central' }),
    p('jc_tw_11', 'solid_box', -196, 0, 28, 26, 24, 28, { material: 'red_brick', label: 'Bloque Industrial O' }),
    p('jc_tw_12', 'solid_box', -196, 0, 90, 26, 22, 26, { material: 'container', label: 'Terminal Puerto O' }),
    p('jc_tw_13', 'solid_box', -112, 0, -162, 24, 24, 24, { material: 'glass', label: 'Torre Distrito Norte' }),
    p('jc_tw_14', 'solid_box', 110, 0, -162, 24, 24, 24, { material: 'concrete', label: 'Torre Aeropuerto N' }),
    p('jc_tw_15', 'solid_box', -112, 0, 162, 24, 22, 24, { material: 'red_brick', label: 'Torre Distrito Sur' }),
    p('jc_tw_16', 'solid_box', 110, 0, 162, 24, 26, 24, { material: 'glass', label: 'Torre Aeropuerto Sur' }),

    // Rampas Acrobáticas & Cobertura
    p('jc_rmp1', 'ramp', -18, 0, -16, 7, 0.24, 13, { material: 'hazard', trimMaterial: 'dark_metal', startY: 0, endY: 2.8, axis: 'z', label: 'Rampa Plaza O' }),
    p('jc_rmp2', 'ramp', 18, 0, 16, 7, 0.24, 13, { material: 'hazard', trimMaterial: 'dark_metal', startY: 0, endY: 2.8, axis: 'z', label: 'Rampa Plaza E' }),
    p('jc_rmp3', 'ramp', 162, 0, -10, 14, 0.24, 7, { material: 'hazard', trimMaterial: 'dark_metal', startY: 0, endY: 2.6, axis: 'x', label: 'Rampa Aeropuerto' }),
    p('jc_rmp4', 'ramp', 0, 0, -86, 8, 0.24, 14, { material: 'hazard', trimMaterial: 'dark_metal', startY: 0, endY: 3.0, axis: 'z', label: 'Rampa Bulevar N' }),
    p('jc_rmp5', 'ramp', 0, 0, 86, 8, 0.24, 14, { material: 'hazard', trimMaterial: 'dark_metal', startY: 0, endY: 3.0, axis: 'z', label: 'Rampa Bulevar S' }),
    p('jc_cr1', 'crate', -22, 0, -20, 2.2, 1.8, 2.2, { material: 'crate' }),
    p('jc_cr2', 'crate', 22, 0, -20, 2.2, 1.8, 2.2, { material: 'crate' }),
    p('jc_cr3', 'crate', -22, 0, 20, 2.2, 1.8, 2.2, { material: 'crate' }),
    p('jc_cr4', 'crate', 22, 0, 20, 2.2, 1.8, 2.2, { material: 'crate' }),
    p('jc_tnt1', 'tnt', -28, 0, 36, 1.18, 1.18, 1.18),
    p('jc_tnt2', 'tnt', 28, 0, -36, 1.18, 1.18, 1.18),
    p('jc_tnt3', 'tnt', -88, 0, -34, 1.18, 1.18, 1.18),
    p('jc_hp1', 'pickup_health', -14, 0, -14, 0.6, 0.6, 0.6),
    p('jc_am1', 'pickup_ammo', 14, 0, 14, 0.6, 0.6, 0.6),
    p('jc_tr1', 'tree', -16, 0, -26, 4.4, 8.2, 4.4),
    p('jc_tr2', 'tree', 16, 0, 26, 4.4, 8.2, 4.4),

    // Objetivos Bomba & Spawns Policías / Ladrones + Waypoints IA
    p('jc_siteA', 'site_a', -44, 0.02, -28, 4.8, 0.2, 4.8, { label: 'Bóveda Banco' }),
    p('jc_siteB', 'site_b', 42, 0.02, 28, 4.8, 0.2, 4.8, { label: 'Bóveda Joyería' }),
    p('jc_ct1', 'spawn_ct', -8, 0, -176, 1.6, 2, 1.6),
    p('jc_ct2', 'spawn_ct', 0, 0, -178, 1.6, 2, 1.6),
    p('jc_ct3', 'spawn_ct', 8, 0, -176, 1.6, 2, 1.6),
    p('jc_ct4', 'spawn_ct', -18, 0, -182, 1.6, 2, 1.6),
    p('jc_ct5', 'spawn_ct', 18, 0, -182, 1.6, 2, 1.6),
    p('jc_t1', 'spawn_t', -8, 0, 176, 1.6, 2, 1.6),
    p('jc_t2', 'spawn_t', 0, 0, 178, 1.6, 2, 1.6),
    p('jc_t3', 'spawn_t', 8, 0, 176, 1.6, 2, 1.6),
    p('jc_t4', 'spawn_t', -18, 0, 182, 1.6, 2, 1.6),
    p('jc_t5', 'spawn_t', 18, 0, 182, 1.6, 2, 1.6),

    p('jc_wp1', 'waypoint', 0, 0, -56, 1, 1.4, 1),
    p('jc_wp2', 'waypoint', 0, 0, 56, 1, 1.4, 1),
    p('jc_wp3', 'waypoint', -74, 0, 0, 1, 1.4, 1),
    p('jc_wp4', 'waypoint', 74, 0, 0, 1, 1.4, 1),
    p('jc_wp5', 'waypoint', 0, 0, -124, 1, 1.4, 1),
    p('jc_wp6', 'waypoint', 0, 0, 124, 1, 1.4, 1),
    p('jc_wp7', 'waypoint', -152, 0, -56, 1, 1.4, 1),
    p('jc_wp8', 'waypoint', 144, 0, 56, 1, 1.4, 1),

    // Flota de Vehículos, Motos, Helicópteros y Aviones
    p('jc_v_pol1', 'vehicle_spawn', -14, 0, -170, 2.2, 1.2, 4.4, { rotY: Math.PI, vehicleKind: 'police_car', label: 'Patrulla 1' }),
    p('jc_v_pol2', 'vehicle_spawn', 14, 0, -170, 2.2, 1.2, 4.4, { rotY: Math.PI, vehicleKind: 'police_car', label: 'Patrulla 2' }),
    p('jc_v_swat1', 'vehicle_spawn', -28, 0, -168, 2.4, 1.4, 5.2, { rotY: Math.PI * 0.9, vehicleKind: 'swat_van', label: 'Furgón SWAT' }),
    p('jc_v_mpol1', 'vehicle_spawn', -4, 0, -168, 1.2, 1.2, 2.4, { rotY: Math.PI, vehicleKind: 'moto_police', label: 'Moto Policía 1' }),
    p('jc_v_mpol2', 'vehicle_spawn', 4, 0, -168, 1.2, 1.2, 2.4, { rotY: Math.PI, vehicleKind: 'moto_police', label: 'Moto Policía 2' }),
    p('jc_v_heli1', 'vehicle_spawn', 46, 0.5, -188, 3.2, 2.4, 6.2, { rotY: Math.PI, vehicleKind: 'police_heli', label: 'Helicóptero SWAT E' }),
    p('jc_v_heli2', 'vehicle_spawn', -46, 0.5, -188, 3.2, 2.4, 6.2, { rotY: Math.PI, vehicleKind: 'police_heli', label: 'Helicóptero SWAT O' }),
    p('jc_v_pln1', 'vehicle_spawn', 198, 0, -120, 6.2, 2.4, 6.2, { rotY: 0, vehicleKind: 'police_plane', label: 'Avión Interceptor N' }),
    p('jc_v_pln2', 'vehicle_spawn', 198, 0, 95, 6.2, 2.4, 6.2, { rotY: Math.PI, vehicleKind: 'police_plane', label: 'Avión Interceptor S' }),
    p('jc_v_spt1', 'vehicle_spawn', -14, 0, 170, 2.2, 1.2, 4.4, { rotY: 0, vehicleKind: 'sports_car', label: 'Deportivo Escape 1' }),
    p('jc_v_spt2', 'vehicle_spawn', 14, 0, 170, 2.2, 1.2, 4.4, { rotY: 0, vehicleKind: 'sports_car', label: 'Deportivo Escape 2' }),
    p('jc_v_mus1', 'vehicle_spawn', -26, 0, 172, 2.2, 1.2, 4.4, { rotY: 0.1, vehicleKind: 'muscle_car', label: 'Muscle V8 Guarida' }),
    p('jc_v_pck1', 'vehicle_spawn', 26, 0, 172, 2.2, 1.3, 4.6, { rotY: -0.1, vehicleKind: 'pickup_4x4', label: 'Pickup 4x4' }),
    p('jc_v_mspt1', 'vehicle_spawn', -4, 0, 168, 1.2, 1.2, 2.4, { rotY: 0, vehicleKind: 'moto_sport', label: 'Moto Ninja 1' }),
    p('jc_v_mspt2', 'vehicle_spawn', 4, 0, 168, 1.2, 1.2, 2.4, { rotY: 0, vehicleKind: 'moto_sport', label: 'Moto Ninja 2' }),
    p('jc_v_gas1', 'vehicle_spawn', 48, 0, -122, 1.2, 1.2, 2.4, { rotY: Math.PI / 2, vehicleKind: 'moto_sport', label: 'Moto Gasolinera N' }),
    p('jc_v_taxi', 'vehicle_spawn', 22, 0, -4, 2.2, 1.2, 4.4, { rotY: Math.PI / 2, vehicleKind: 'taxi', label: 'Taxi Plaza' }),
    p('jc_v_suv', 'vehicle_spawn', -74, 0, -20, 2.2, 1.3, 4.6, { rotY: 0, vehicleKind: 'suv', label: 'SUV Bancaria' }),
  ],
};

/** Ciudad Justicia actual (800 m) con la nueva flota y el anillo exterior editable */
export const JUSTICE_CITY_800_BLUEPRINT: CustomMapBlueprint = {
  ...JUSTICE_CITY_BLUEPRINT,
  name: 'Ciudad Justicia (800m · nueva)',
  arenaBounds: 400,
  objects: [
    ...JUSTICE_CITY_BLUEPRINT.objects,
    // Anillo de circunvalación del nuevo mapa
    p('jc8_ring_n', 'road_strip', 0, 0, -320, 700, 0.12, 26, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Circunvalación Norte' }),
    p('jc8_ring_s', 'road_strip', 0, 0, 320, 700, 0.12, 26, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Circunvalación Sur' }),
    p('jc8_ring_w', 'road_strip', -320, 0, 0, 26, 0.12, 700, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Circunvalación Oeste' }),
    p('jc8_ring_e', 'road_strip', 320, 0, 0, 26, 0.12, 700, { material: 'asphalt', trimMaterial: 'amber_glow', label: 'Circunvalación Este' }),
    // Nueva flota: eléctricos en la plaza, superdeportivos en la guarida y motos repartidas
    p('jc8_v_cybertruck', 'vehicle_spawn', -18, 0, 8, 2.6, 1.5, 5.4, { rotY: Math.PI / 2, vehicleKind: 'cybertruck', label: 'Cybertruck Plaza' }),
    p('jc8_v_tesla', 'vehicle_spawn', 20, 0, -6, 2.2, 1.2, 4.6, { rotY: -Math.PI / 2, vehicleKind: 'tesla_sedan', label: 'Tesla Model S' }),
    p('jc8_v_tesla_x', 'vehicle_spawn', 78, 0, -44, 2.4, 1.4, 4.8, { rotY: 0, vehicleKind: 'tesla_suv', label: 'Tesla Model X' }),
    p('jc8_v_lambo', 'vehicle_spawn', 74, 0, 6, 2.2, 1.2, 4.6, { rotY: -Math.PI / 2, vehicleKind: 'lambo', label: 'Lamborghini Aventador' }),
    p('jc8_v_ferrari', 'vehicle_spawn', -100, 0, 14, 2.2, 1.2, 4.6, { rotY: Math.PI / 2, vehicleKind: 'ferrari', label: 'Ferrari 488' }),
    p('jc8_v_gtr', 'vehicle_spawn', -24, 0, 118, 2.2, 1.2, 4.6, { rotY: 0, vehicleKind: 'gtr', label: 'Nissan GT-R' }),
    p('jc8_v_chopper', 'vehicle_spawn', 74, 0, 34, 1.3, 1.3, 2.8, { rotY: 0.4, vehicleKind: 'moto_chopper', label: 'Chopper Custom' }),
    p('jc8_v_dirt', 'vehicle_spawn', 170, 0, 12, 1.3, 1.3, 2.6, { rotY: Math.PI / 2, vehicleKind: 'moto_dirt', label: 'Moto de Cross' }),
    p('jc8_v_cruiser', 'vehicle_spawn', -152, 0, -40, 1.3, 1.3, 2.8, { rotY: 1.2, vehicleKind: 'moto_cruiser', label: 'Cruiser Nocturna' }),
  ],
};

export const CYBER_METROPOLIS_BLUEPRINT: CustomMapBlueprint = {
  name: 'Cyber Metrópolis (320m)',
  theme: 'cyber',
  floorMaterial: 'cyber_grid',
  arenaBounds: 160,
  objects: [
    // Bulevares Cyber & Anillos de Alta Velocidad
    p('cm_rd_ns', 'road_strip', 0, 0, 0, 22, 0.12, 304, { material: 'asphalt', trimMaterial: 'cyan_glow', label: 'Autopista Neón N-S' }),
    p('cm_rd_ew', 'road_strip', 0, 0, 0, 304, 0.12, 22, { material: 'asphalt', trimMaterial: 'cyan_glow', label: 'Autopista Neón E-O' }),
    p('cm_rd_n', 'road_strip', 0, 0, -78, 280, 0.12, 18, { material: 'asphalt', trimMaterial: 'purple_glow', label: 'Anillo Ciber Norte' }),
    p('cm_rd_s', 'road_strip', 0, 0, 78, 280, 0.12, 18, { material: 'asphalt', trimMaterial: 'purple_glow', label: 'Anillo Ciber Sur' }),
    p('cm_rd_w', 'road_strip', -78, 0, 0, 18, 0.12, 280, { material: 'asphalt', trimMaterial: 'purple_glow', label: 'Anillo Ciber Oeste' }),
    p('cm_rd_e', 'road_strip', 78, 0, 0, 18, 0.12, 280, { material: 'asphalt', trimMaterial: 'purple_glow', label: 'Anillo Ciber Este' }),

    // Núcleo Reactor Central & Puente Elevado
    p('cm_core', 'reactor_core', 0, 0, 0, 4.2, 7.0, 4.2, { label: 'Núcleo Metrópolis' }),
    p('cm_ovp_n', 'platform', 0, 0, -44, 18, 4.2, 12, { material: 'tech_wall', secondaryMaterial: 'dark_metal', trimMaterial: 'cyan_glow', solidBase: false, label: 'Pasarela Norte' }),
    p('cm_ovp_s', 'platform', 0, 0, 44, 18, 4.2, 12, { material: 'tech_wall', secondaryMaterial: 'dark_metal', trimMaterial: 'purple_glow', solidBase: false, label: 'Pasarela Sur' }),
    p('cm_rmp_n', 'ramp', -14, 0, -44, 10, 0.24, 6, { material: 'steel', trimMaterial: 'cyan_glow', startY: 0, endY: 4.2, axis: 'x', label: 'Rampa Pasarela N' }),
    p('cm_rmp_s', 'ramp', 14, 0, 44, 10, 0.24, 6, { material: 'steel', trimMaterial: 'purple_glow', startY: 4.2, endY: 0, axis: 'x', label: 'Rampa Pasarela S' }),

    // Megatorres Corporativas Cyber
    p('cm_tw1', 'solid_box', -42, 0, -42, 20, 34, 20, { material: 'tech_wall', label: 'Megatorre NO' }),
    p('cm_tw1_c', 'solid_box', -42, 34, -42, 21, 1.4, 21, { material: 'cyan_glow', label: 'Corona Neón NO' }),
    p('cm_tw2', 'solid_box', 42, 0, -42, 20, 38, 20, { material: 'glass', label: 'Torre Cristal NE' }),
    p('cm_tw2_c', 'solid_box', 42, 38, -42, 21, 1.4, 21, { material: 'purple_glow', label: 'Corona Neón NE' }),
    p('cm_tw3', 'solid_box', -42, 0, 42, 20, 30, 20, { material: 'carbon', label: 'Torre Sindicato SO' }),
    p('cm_tw3_c', 'solid_box', -42, 30, 42, 21, 1.4, 21, { material: 'amber_glow', label: 'Corona Neón SO' }),
    p('cm_tw4', 'solid_box', 42, 0, 42, 20, 36, 20, { material: 'tech_wall', label: 'Torre Nexus SE' }),
    p('cm_tw4_c', 'solid_box', 42, 36, 42, 21, 1.4, 21, { material: 'emerald_glow', label: 'Corona Neón SE' }),
    p('cm_tw5', 'solid_box', -116, 0, -42, 22, 26, 22, { material: 'tech_wall', label: 'Distrito Oeste A' }),
    p('cm_tw6', 'solid_box', 116, 0, -42, 22, 28, 22, { material: 'glass', label: 'Distrito Este A' }),
    p('cm_tw7', 'solid_box', -116, 0, 42, 22, 24, 22, { material: 'carbon', label: 'Distrito Oeste B' }),
    p('cm_tw8', 'solid_box', 116, 0, 42, 22, 32, 22, { material: 'tech_wall', label: 'Distrito Este B' }),

    // Bases N/S + Helipuerto Cyber
    p('cm_ct_base', 'wall', 0, 0, -142, 42, 7.5, 2.6, { material: 'tech_wall', label: 'Comando SWAT Cyber' }),
    p('cm_t_base', 'wall', 0, 0, 142, 42, 7.5, 2.6, { material: 'carbon', label: 'Base Sindicato Cyber' }),
    p('cm_heli_pad', 'platform', 44, 0, -120, 16, 0.5, 16, { material: 'dark_metal', trimMaterial: 'cyan_glow', solidBase: true, label: 'Helipuerto Cyber' }),

    // Bóvedas & Gasolineras Cyber
    p('cm_heist1', 'heist_spot', -42, 0, 0, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'cyan_glow', heistCategory: 'bank', heistReward: 3200, label: 'Banco Cuántico' }),
    p('cm_heist2', 'heist_spot', 42, 0, 0, 3.2, 2.6, 3.2, { material: 'dark_metal', trimMaterial: 'purple_glow', heistCategory: 'casino', heistReward: 2600, label: 'Cyber Casino' }),
    p('cm_gas1', 'gas_station', -112, 0, 0, 20, 5.2, 15, { material: 'dark_metal', secondaryMaterial: 'tech_wall', trimMaterial: 'emerald_glow', heistCategory: 'gas_station', heistReward: 1900, label: 'Electro-Estación Oeste' }),
    p('cm_gas2', 'gas_station', 112, 0, 0, 20, 5.2, 15, { material: 'dark_metal', secondaryMaterial: 'tech_wall', trimMaterial: 'cyan_glow', heistCategory: 'gas_station', heistReward: 1900, label: 'Electro-Estación Este' }),

    // Impulsores, Señales Neón, TNT & Pickups
    p('cm_jp1', 'jump_pad', -14, 0, -14, 2.4, 0.3, 2.4, { boostY: 16, trimMaterial: 'cyan_glow' }),
    p('cm_jp2', 'jump_pad', 14, 0, 14, 2.4, 0.3, 2.4, { boostY: 16, trimMaterial: 'purple_glow' }),
    p('cm_ns1', 'neon_sign', -26, 4.5, -24, 5.0, 2.0, 0.4, { trimMaterial: 'cyan_glow', rotY: Math.PI / 4 }),
    p('cm_ns2', 'neon_sign', 26, 4.5, 24, 5.0, 2.0, 0.4, { trimMaterial: 'purple_glow', rotY: Math.PI / 4 }),
    p('cm_radar', 'radar_tower', -44, 0, -120, 1.6, 12, 1.6),
    p('cm_hp1', 'pickup_health', 0, 0, -24, 0.6, 0.6, 0.6),
    p('cm_am1', 'pickup_ammo', 0, 0, 24, 0.6, 0.6, 0.6),

    // Objetivos Bomba + Spawns + Waypoints
    p('cm_siteA', 'site_a', -42, 0.02, 0, 4.8, 0.2, 4.8),
    p('cm_siteB', 'site_b', 42, 0.02, 0, 4.8, 0.2, 4.8),
    p('cm_ct1', 'spawn_ct', -8, 0, -128, 1.6, 2, 1.6),
    p('cm_ct2', 'spawn_ct', 0, 0, -130, 1.6, 2, 1.6),
    p('cm_ct3', 'spawn_ct', 8, 0, -128, 1.6, 2, 1.6),
    p('cm_t1', 'spawn_t', -8, 0, 128, 1.6, 2, 1.6),
    p('cm_t2', 'spawn_t', 0, 0, 130, 1.6, 2, 1.6),
    p('cm_t3', 'spawn_t', 8, 0, 128, 1.6, 2, 1.6),
    p('cm_wp1', 'waypoint', 0, 0, -78, 1, 1.4, 1),
    p('cm_wp2', 'waypoint', 0, 0, 78, 1, 1.4, 1),
    p('cm_wp3', 'waypoint', -78, 0, 0, 1, 1.4, 1),
    p('cm_wp4', 'waypoint', 78, 0, 0, 1, 1.4, 1),
    p('cm_wp5', 'waypoint', -78, 0, -78, 1, 1.4, 1),
    p('cm_wp6', 'waypoint', 78, 0, 78, 1, 1.4, 1),

    // Vehículos & Motos Cyber
    p('cm_v_pol1', 'vehicle_spawn', -14, 0, -118, 2.2, 1.2, 4.4, { rotY: Math.PI, vehicleKind: 'police_car', label: 'Patrulla Cyber' }),
    p('cm_v_swat', 'vehicle_spawn', 14, 0, -118, 2.4, 1.4, 5.2, { rotY: Math.PI, vehicleKind: 'swat_van', label: 'SWAT Blindado' }),
    p('cm_v_mpol', 'vehicle_spawn', -4, 0, -116, 1.2, 1.2, 2.4, { rotY: Math.PI, vehicleKind: 'moto_police', label: 'Moto Policía' }),
    p('cm_v_heli', 'vehicle_spawn', 44, 0.5, -120, 3.2, 2.4, 6.2, { rotY: Math.PI, vehicleKind: 'police_heli', label: 'Helicóptero Cyber' }),
    p('cm_v_spt1', 'vehicle_spawn', -14, 0, 118, 2.2, 1.2, 4.4, { rotY: 0, vehicleKind: 'sports_car', label: 'Superdeportivo Cyber' }),
    p('cm_v_mus', 'vehicle_spawn', 14, 0, 118, 2.2, 1.2, 4.4, { rotY: 0, vehicleKind: 'muscle_car', label: 'Muscle Cyber' }),
    p('cm_v_mspt', 'vehicle_spawn', 4, 0, 116, 1.2, 1.2, 2.4, { rotY: 0, vehicleKind: 'moto_sport', label: 'Moto Ninja' }),
    p('cm_v_taxi', 'vehicle_spawn', 78, 0, -24, 2.2, 1.2, 4.4, { rotY: 0, vehicleKind: 'taxi', label: 'Taxi Nocturno' }),
  ],
};

const CUSTOM_MAP_STORAGE_KEY = 'kestrel_custom_map_v1';

export function cloneBlueprint(bp: CustomMapBlueprint): CustomMapBlueprint {
  return {
    name: bp.name,
    theme: bp.theme,
    floorMaterial: bp.floorMaterial,
    arenaBounds: bp.arenaBounds,
    objects: bp.objects.map((o) => ({ ...o })),
  };
}

export function loadSavedCustomMap(): CustomMapBlueprint | null {
  try {
    const raw = localStorage.getItem(CUSTOM_MAP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomMapBlueprint;
    if (!parsed || !Array.isArray(parsed.objects)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCustomMap(bp: CustomMapBlueprint): void {
  try {
    localStorage.setItem(CUSTOM_MAP_STORAGE_KEY, JSON.stringify(bp));
  } catch {
    // ignore storage quota errors
  }
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function generateThreeJsCode(bp: CustomMapBlueprint): string {
  const lines: string[] = [];
  lines.push(`// Mapa exportado desde Justice Rivals 3D Editor — "${bp.name}"`);
  lines.push(`// Tema: ${bp.theme} | Objetos: ${bp.objects.length}`);
  lines.push(`import * as THREE from 'three';`);
  lines.push('');
  lines.push(`export function buildCustomMap(scene) {`);
  lines.push(`  const mapGroup = new THREE.Group();`);
  lines.push(`  mapGroup.name = ${JSON.stringify(bp.name)};`);
  lines.push('');
  lines.push(`  const materials = {`);
  lines.push(`    wall: new THREE.MeshStandardMaterial({ color: ${bp.theme === 'cyber' ? '0x2d3b4e' : '0xc2a882'}, roughness: 0.85, metalness: 0.08 }),`);
  lines.push(`    brick: new THREE.MeshStandardMaterial({ color: 0x5c6674, roughness: 0.84, metalness: 0.1 }),`);
  lines.push(`    red_brick: new THREE.MeshStandardMaterial({ color: 0x9c4030, roughness: 0.86, metalness: 0.04 }),`);
  lines.push(`    concrete: new THREE.MeshStandardMaterial({ color: 0x8c96a2, roughness: 0.88, metalness: 0.06 }),`);
  lines.push(`    asphalt: new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.92, metalness: 0.04 }),`);
  lines.push(`    marble: new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.35, metalness: 0.12 }),`);
  lines.push(`    tech_wall: new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.46, metalness: 0.62 }),`);
  lines.push(`    cyber_grid: new THREE.MeshStandardMaterial({ color: 0x0b1322, emissive: 0x083344, emissiveIntensity: 0.45, roughness: 0.4, metalness: 0.5 }),`);
  lines.push(`    carbon: new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.45, metalness: 0.38 }),`);
  lines.push(`    crate: new THREE.MeshStandardMaterial({ color: 0x8b6238, roughness: 0.8, metalness: 0.06 }),`);
  lines.push(`    wood_plank: new THREE.MeshStandardMaterial({ color: 0xb8824d, roughness: 0.78, metalness: 0.04 }),`);
  lines.push(`    container: new THREE.MeshStandardMaterial({ color: 0x2f4f66, roughness: 0.56, metalness: 0.45 }),`);
  lines.push(`    sandbag: new THREE.MeshStandardMaterial({ color: 0xa48b63, roughness: 0.92, metalness: 0.02 }),`);
  lines.push(`    steel: new THREE.MeshStandardMaterial({ color: 0x3b4656, roughness: 0.42, metalness: 0.72 }),`);
  lines.push(`    rust_metal: new THREE.MeshStandardMaterial({ color: 0x7c3f24, roughness: 0.74, metalness: 0.45 }),`);
  lines.push(`    door: new THREE.MeshStandardMaterial({ color: 0x3d4c3e, roughness: 0.48, metalness: 0.65 }),`);
  lines.push(`    hazard: new THREE.MeshStandardMaterial({ color: 0xe58e0b, roughness: 0.52, metalness: 0.28 }),`);
  lines.push(`    dark_metal: new THREE.MeshStandardMaterial({ color: 0x1e2631, roughness: 0.34, metalness: 0.84 }),`);
  lines.push(`    glass: new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.85 }),`);
  lines.push(`    cyan_glow: new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.8, roughness: 0.2 }),`);
  lines.push(`    amber_glow: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.25 }),`);
  lines.push(`    purple_glow: new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.7, roughness: 0.2 }),`);
  lines.push(`    emerald_glow: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.7, roughness: 0.2 }),`);
  lines.push(`    tnt: new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.65, metalness: 0.1 }),`);
  lines.push(`  };`);
  lines.push('');
  lines.push(`  function addBox(x, y, z, w, h, d, mat, rotY = 0) {`);
  lines.push(`    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);`);
  lines.push(`    mesh.position.set(x, y + h / 2, z);`);
  lines.push(`    mesh.rotation.y = rotY;`);
  lines.push(`    mesh.castShadow = true;`);
  lines.push(`    mesh.receiveShadow = true;`);
  lines.push(`    mapGroup.add(mesh);`);
  lines.push(`    return mesh;`);
  lines.push(`  }`);
  lines.push('');
  lines.push(`  function addDoubleDoor(x, y, z, w, h, rotY = 0) {`);
  lines.push(`    const grp = new THREE.Group();`);
  lines.push(`    grp.position.set(x, y, z);`);
  lines.push(`    grp.rotation.y = rotY;`);
  lines.push(`    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.42), materials.dark_metal);`);
  lines.push(`    jambL.position.set(-w / 2 - 0.08, h / 2, 0);`);
  lines.push(`    const jambR = jambL.clone(); jambR.position.x = w / 2 + 0.08;`);
  lines.push(`    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.38, 0.44), materials.dark_metal);`);
  lines.push(`    lintel.position.set(0, h - 0.19, 0);`);
  lines.push(`    const leafW = (w - 0.14) / 2;`);
  lines.push(`    const leafL = new THREE.Mesh(new THREE.BoxGeometry(leafW, h - 0.4, 0.24), materials.door);`);
  lines.push(`    leafL.position.set(-leafW / 2 - 0.03, (h - 0.4) / 2, 0);`);
  lines.push(`    const leafR = leafL.clone(); leafR.position.x = leafW / 2 + 0.03;`);
  lines.push(`    const bar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, 0.32), materials.hazard);`);
  lines.push(`    bar.position.set(0, 1.15, 0);`);
  lines.push(`    grp.add(jambL, jambR, lintel, leafL, leafR, bar);`);
  lines.push(`    mapGroup.add(grp);`);
  lines.push(`    return grp;`);
  lines.push(`  }`);
  lines.push('');
  const floorMatKey = bp.floorMaterial ?? (bp.theme === 'cyber' ? 'cyber_grid' : 'wall');
  lines.push(`  // Suelo principal`);
  lines.push(`  const floor = new THREE.Mesh(new THREE.PlaneGeometry(${bp.arenaBounds * 2 + 8}, ${bp.arenaBounds * 2 + 8}), materials.${floorMatKey});`);
  lines.push(`  floor.rotation.x = -Math.PI / 2;`);
  lines.push(`  floor.receiveShadow = true;`);
  lines.push(`  mapGroup.add(floor);`);
  lines.push('');

  for (const o of bp.objects) {
    const mat = `materials.${o.material ?? 'wall'}`;
    const secMat = `materials.${o.secondaryMaterial ?? 'dark_metal'}`;
    const trimMat = `materials.${o.trimMaterial ?? 'hazard'}`;
    const rot = fmt(o.rotY ?? 0);
    if (o.kind === 'double_door') {
      lines.push(`  addDoubleDoor(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${rot});`);
    } else if (o.kind === 'archway') {
      lines.push(`  // Arco (${o.label ?? o.id})`);
      lines.push(`  addBox(${fmt(o.x - o.w / 2)}, ${fmt(o.y)}, ${fmt(o.z)}, 1.6, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot});`);
      lines.push(`  addBox(${fmt(o.x + o.w / 2)}, ${fmt(o.y)}, ${fmt(o.z)}, 1.6, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot});`);
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y + o.h - 1.1)}, ${fmt(o.z)}, ${fmt(o.w + 1.6)}, 1.1, ${fmt(o.d + 0.1)}, ${mat}, ${rot});`);
    } else if (o.kind === 'ramp') {
      const axis = o.axis ?? 'z';
      const sy = o.startY ?? 2;
      const ey = o.endY ?? 0;
      const len = axis === 'x' ? o.w : o.d;
      const wid = axis === 'x' ? o.d : o.w;
      const hyp = Math.hypot(len, ey - sy);
      const ang = Math.atan2(ey - sy, len);
      lines.push(`  { // Rampa`);
      lines.push(`    const r = new THREE.Mesh(new THREE.BoxGeometry(${axis === 'x' ? fmt(hyp) : fmt(wid)}, 0.24, ${axis === 'x' ? fmt(wid) : fmt(hyp)}), ${mat});`);
      lines.push(`    r.position.set(${fmt(o.x)}, ${fmt((sy + ey) / 2 - 0.1)}, ${fmt(o.z)});`);
      if (axis === 'x') lines.push(`    r.rotation.z = ${fmt(ang)};`);
      else lines.push(`    r.rotation.x = ${fmt(-ang)};`);
      lines.push(`    mapGroup.add(r);`);
      lines.push(`  }`);
    } else if (o.kind === 'stairs') {
      const steps = 8;
      const sy = o.startY ?? o.h;
      const ey = o.endY ?? 0;
      const axis = o.axis ?? 'z';
      lines.push(`  { // Escalinata (${steps} peldaños)`);
      lines.push(`    for (let s = 0; s < ${steps}; s++) {`);
      lines.push(`      const t = (s + 0.5) / ${steps};`);
      lines.push(`      const stepH = Math.max(0.2, ${fmt(ey)} + (${fmt(sy - ey)}) * (1 - t));`);
      if (axis === 'z') {
        lines.push(`      addBox(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z - o.d / 2)} + t * ${fmt(o.d)}, ${fmt(o.w)}, stepH, ${fmt(o.d / steps)}, ${mat});`);
      } else {
        lines.push(`      addBox(${fmt(o.x - o.w / 2)} + t * ${fmt(o.w)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.w / steps)}, stepH, ${fmt(o.d)}, ${mat});`);
      }
      lines.push(`    }`);
      lines.push(`  }`);
    } else if (o.kind === 'platform') {
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot}); // Plataforma`);
    } else if (o.kind === 'tnt') {
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, 1.18, 1.18, 1.18, materials.tnt); // TNT`);
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y + 1.18)}, ${fmt(o.z)}, 0.34, 0.14, 0.34, materials.dark_metal);`);
    } else if (o.kind === 'security_gate') {
      lines.push(`  addBox(${fmt(o.x - o.w / 2)}, ${fmt(o.y)}, ${fmt(o.z)}, 0.6, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot}); // Gate L`);
      lines.push(`  addBox(${fmt(o.x + o.w / 2)}, ${fmt(o.y)}, ${fmt(o.z)}, 0.6, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot}); // Gate R`);
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y + o.h - 0.55)}, ${fmt(o.z)}, ${fmt(o.w + 0.6)}, 0.55, ${fmt(o.d)}, ${trimMat}, ${rot});`);
    } else if (o.kind === 'bunker') {
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y + o.h - 0.45)}, ${fmt(o.z)}, ${fmt(o.w)}, 0.45, ${fmt(o.d)}, ${secMat}, ${rot}); // Techo Bunker`);
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z + o.d / 2)}, ${fmt(o.w)}, 1.35, 0.55, ${mat}, ${rot});`);
    } else if (o.kind === 'spawn_ct' || o.kind === 'spawn_t' || o.kind === 'site_a' || o.kind === 'site_b' || o.kind === 'waypoint') {
      lines.push(`  // Marcador ${o.kind}: { x: ${fmt(o.x)}, y: ${fmt(o.y)}, z: ${fmt(o.z)} }`);
    } else {
      lines.push(`  addBox(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, ${rot}); // ${o.kind}`);
    }
  }

  lines.push('');
  lines.push(`  scene.add(mapGroup);`);
  lines.push(`  return mapGroup;`);
  lines.push(`}`);
  return lines.join('\n');
}

export function generateKestrelArenaCode(bp: CustomMapBlueprint): string {
  const lines: string[] = [];
  lines.push(`// Arena 3D Blueprint — "${bp.name}" (${bp.theme})`);
  for (const o of bp.objects) {
    const mat = `${o.material ?? 'wall'}Mat`;
    switch (o.kind) {
      case 'wall':
        lines.push(`this.addWall(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, enableShadows);`);
        break;
      case 'solid_box':
        lines.push(`this.addSolidBox(${fmt(o.x)}, ${fmt(o.y + o.h / 2)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, enableShadows);`);
        break;
      case 'double_door':
        lines.push(`this.buildDoubleDoor(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.rotY ?? 0)}, doorMat, darkMetalMat, enableShadows, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.y)});`);
        break;
      case 'archway':
        lines.push(`this.addArchway(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${mat}, enableShadows);`);
        break;
      case 'crate':
      case 'container':
        lines.push(`this.buildCrateStack(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, enableShadows, ${fmt(o.y)});`);
        break;
      case 'sandbag':
        lines.push(`this.buildSandbagCover(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, sandbagMat, enableShadows, ${fmt(o.y)});`);
        break;
      case 'platform':
        lines.push(`this.buildElevatedPlatform(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.d)}, ${fmt(o.h)}, ${mat}, ${o.secondaryMaterial ?? 'brick'}Mat, ${o.trimMaterial ?? 'hazard'}Mat, enableShadows, ${o.solidBase !== false});`);
        break;
      case 'ramp':
        lines.push(`this.buildRamp(${fmt(o.x)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.d)}, ${fmt(o.startY ?? 2)}, ${fmt(o.endY ?? 0)}, '${o.axis ?? 'z'}', steelDeckMat, hazardMat, enableShadows);`);
        break;
      case 'guardrail':
        lines.push(`this.addGuardRail(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.w)}, ${fmt(o.h)}, ${fmt(o.d)}, ${mat}, enableShadows);`);
        break;
      case 'watchtower':
        lines.push(`this.buildWatchtower(${fmt(o.x)}, ${fmt(o.z)}, brickMat, crateMat, hazardMat, enableShadows);`);
        break;
      case 'server_rack':
        lines.push(`this.buildServerRack(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, rackChassisMat, rackFaceMat, '${o.siteTag ?? 'A'}', enableShadows);`);
        break;
      case 'jump_pad':
        lines.push(`this.buildJumpPad(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}, ${fmt(o.boostY ?? 14)}, darkMetalMat, hazardMat);`);
        break;
      case 'tnt':
        lines.push(`this.buildExplosiveTnt(idx, ${fmt(o.x)}, ${fmt(o.z)}, textures.tntAlbedo, enableShadows);`);
        break;
      case 'site_a':
        lines.push(`this.siteAPos.set(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)});`);
        break;
      case 'site_b':
        lines.push(`this.siteBPos.set(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)});`);
        break;
      case 'spawn_ct':
        lines.push(`this.ctSpawns.push(new THREE.Vector3(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}));`);
        break;
      case 'spawn_t':
        lines.push(`this.tSpawns.push(new THREE.Vector3(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}));`);
        break;
      case 'waypoint':
        lines.push(`this.waypoints.push(new THREE.Vector3(${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)}));`);
        break;
      default:
        lines.push(`// ${o.kind} at (${fmt(o.x)}, ${fmt(o.y)}, ${fmt(o.z)})`);
    }
  }
  return lines.join('\n');
}
