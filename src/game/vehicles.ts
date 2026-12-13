import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FuelType, VehicleKind } from './types';

/** Texturas procedurales compartidas para pinturas y detalles automotrices (sin cargas extra) */
const vehicleTextureCache = new Map<string, THREE.CanvasTexture>();

function vehicleTexture(
  kind: 'carbon' | 'steel' | 'knobby' | 'grille' | 'plate'
): THREE.CanvasTexture | null {
  const cached = vehicleTextureCache.get(kind);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const size = kind === 'plate' ? 128 : 64;
  const height = kind === 'plate' ? 48 : 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (kind === 'carbon') {
    ctx.fillStyle = '#101418';
    ctx.fillRect(0, 0, size, height);
    for (let y = 0; y < height; y += 8) {
      for (let x = 0; x < size; x += 8) {
        const odd = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = odd ? '#232a31' : '#161b21';
        ctx.fillRect(x, y, 4, 4);
        ctx.fillRect(x + 4, y + 4, 4, 4);
      }
    }
  } else if (kind === 'steel') {
    const grad = ctx.createLinearGradient(0, 0, size, height);
    grad.addColorStop(0, '#c7cdd4');
    grad.addColorStop(0.5, '#9aa3ad');
    grad.addColorStop(1, '#d5dbe2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, height);
    for (let i = 0; i < 140; i++) {
      ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.10)';
      ctx.beginPath();
      const y = Math.random() * height;
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (Math.random() - 0.5) * 2);
      ctx.stroke();
    }
  } else if (kind === 'grille') {
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, size, height);
    ctx.fillStyle = '#1f2937';
    for (let y = 0; y < height; y += 6) {
      ctx.fillRect(0, y, size, 2);
    }
    ctx.fillStyle = '#151c27';
    for (let x = 0; x < size; x += 8) {
      ctx.fillRect(x, 0, 2, height);
    }
  } else if (kind === 'plate') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, height);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, size, 10);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, size - 4, height - 4);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JC-409', size * 0.5, height * 0.62);
  } else {
    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(0, 0, size, height);
    for (let y = 0; y < height; y += 10) {
      for (let x = 0; x < size; x += 10) {
        ctx.fillStyle = '#1f242a';
        ctx.fillRect(x, y, 6, 3);
        ctx.fillStyle = '#2a3138';
        ctx.fillRect(x, y, 2, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = kind === 'plate' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = kind === 'plate' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (kind !== 'plate') {
    const rep = kind === 'steel' ? 2 : kind === 'grille' ? 3 : 4;
    tex.repeat.set(rep, rep);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  vehicleTextureCache.set(kind, tex);
  return tex;
}

function normalizeVehicleGeo(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  g.applyMatrix4(matrix);
  return g;
}

/**
 * Extruye un perfil lateral 2D [z, y] a lo ancho del coche (-X..+X) con biseles suaves
 * para lograr carrocerías estilizadas (capós inclinados, techos fastback, superdeportivos).
 */
function createSideProfileGeo(
  width: number,
  profileZY: Array<[number, number]>,
  bevel = 0.035
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(profileZY[0][0], profileZY[0][1]);
  for (let i = 1; i < profileZY.length; i++) {
    shape.lineTo(profileZY[i][0], profileZY[i][1]);
  }
  shape.closePath();
  const innerW = Math.max(0.08, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevel > 0.002,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 2,
  });
  // Centrar en Z (eje de extrusión) y rotar -90° en Y para mapear shape.x -> +Z y extrusión -> X
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  seats: number;
  fuelType: FuelType;
  /** Litros de combustible o kWh de batería */
  fuelCapacity: number;
  /** Consumo por segundo a plena carga */
  fuelBurn: number;
  brake: number;
  teamAffinity: 'ct' | 't' | 'any';
  isAircraft: boolean;
  isHeli: boolean;
  isPlane: boolean;
  isMoto: boolean;
  hasWeapon: boolean;
  maxHp: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  radius: number;
  seatYOffset: number;
  camDist: number;
  camHeight: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  police_car: {
    kind: 'police_car',
    name: 'Patrulla Policial',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 62,
    fuelBurn: 0.085,
    brake: 15,
    teamAffinity: 'ct',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 340,
    maxSpeed: 31,
    accel: 22,
    turnSpeed: 2.65,
    radius: 2.15,
    seatYOffset: 1.15,
    camDist: 7.2,
    camHeight: 3.0,
  },
  swat_van: {
    kind: 'swat_van',
    name: 'Blindado SWAT',
    seats: 4,
    fuelType: 'diesel',
    fuelCapacity: 95,
    fuelBurn: 0.12,
    brake: 13,
    teamAffinity: 'ct',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 600,
    maxSpeed: 24,
    accel: 16,
    turnSpeed: 1.95,
    radius: 2.65,
    seatYOffset: 1.45,
    camDist: 8.6,
    camHeight: 3.6,
  },
  sports_car: {
    kind: 'sports_car',
    name: 'Deportivo Escape',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 54,
    fuelBurn: 0.115,
    brake: 17,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 280,
    maxSpeed: 38,
    accel: 27,
    turnSpeed: 2.9,
    radius: 2.1,
    seatYOffset: 1.0,
    camDist: 7.0,
    camHeight: 2.7,
  },
  suv: {
    kind: 'suv',
    name: 'SUV Blindado',
    seats: 4,
    fuelType: 'diesel',
    fuelCapacity: 78,
    fuelBurn: 0.1,
    brake: 13.5,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 440,
    maxSpeed: 28,
    accel: 20,
    turnSpeed: 2.3,
    radius: 2.35,
    seatYOffset: 1.3,
    camDist: 7.6,
    camHeight: 3.3,
  },
  muscle_car: {
    kind: 'muscle_car',
    name: 'Muscle V8 Callejero',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 72,
    fuelBurn: 0.14,
    brake: 14,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 320,
    maxSpeed: 35,
    accel: 25,
    turnSpeed: 2.6,
    radius: 2.15,
    seatYOffset: 1.05,
    camDist: 7.2,
    camHeight: 2.85,
  },
  pickup_4x4: {
    kind: 'pickup_4x4',
    name: 'Camioneta 4x4 Todo Terreno',
    seats: 4,
    fuelType: 'diesel',
    fuelCapacity: 84,
    fuelBurn: 0.12,
    brake: 13,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 420,
    maxSpeed: 29,
    accel: 21,
    turnSpeed: 2.2,
    radius: 2.35,
    seatYOffset: 1.35,
    camDist: 7.6,
    camHeight: 3.4,
  },
  taxi: {
    kind: 'taxi',
    name: 'Taxi Urbano',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 55,
    fuelBurn: 0.09,
    brake: 14,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 300,
    maxSpeed: 29,
    accel: 21,
    turnSpeed: 2.5,
    radius: 2.1,
    seatYOffset: 1.1,
    camDist: 7.2,
    camHeight: 2.9,
  },
  ambulance: {
    kind: 'ambulance',
    name: 'Ambulancia Municipal',
    seats: 4,
    fuelType: 'diesel',
    fuelCapacity: 88,
    fuelBurn: 0.11,
    brake: 13,
    teamAffinity: 'ct',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 340,
    maxSpeed: 30,
    accel: 20,
    turnSpeed: 2.35,
    radius: 2.2,
    seatYOffset: 1.25,
    camDist: 7.6,
    camHeight: 3.1,
  },
  bus_city: {
    kind: 'bus_city',
    name: 'Autobús Urbano',
    seats: 4,
    fuelType: 'diesel',
    fuelCapacity: 160,
    fuelBurn: 0.16,
    brake: 11,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 520,
    maxSpeed: 24,
    accel: 14,
    turnSpeed: 1.75,
    radius: 3.2,
    seatYOffset: 1.55,
    camDist: 10.5,
    camHeight: 4.2,
  },
  truck_cargo: {
    kind: 'truck_cargo',
    name: 'Camión de Carga',
    seats: 2,
    fuelType: 'diesel',
    fuelCapacity: 145,
    fuelBurn: 0.17,
    brake: 11.5,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 460,
    maxSpeed: 27,
    accel: 17,
    turnSpeed: 2.0,
    radius: 2.8,
    seatYOffset: 1.45,
    camDist: 9.4,
    camHeight: 3.8,
  },
  moto_sport: {
    kind: 'moto_sport',
    name: 'Moto Deportiva Ninja',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 16,
    fuelBurn: 0.05,
    brake: 15,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: true,
    hasWeapon: false,
    maxHp: 210,
    maxSpeed: 39,
    accel: 33,
    turnSpeed: 3.55,
    radius: 1.1,
    seatYOffset: 0.88,
    camDist: 5.4,
    camHeight: 2.2,
  },
  moto_police: {
    kind: 'moto_police',
    name: 'Moto Patrulla Policial',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 18,
    fuelBurn: 0.05,
    brake: 14.5,
    teamAffinity: 'ct',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: true,
    hasWeapon: false,
    maxHp: 240,
    maxSpeed: 37,
    accel: 31,
    turnSpeed: 3.35,
    radius: 1.1,
    seatYOffset: 0.88,
    camDist: 5.4,
    camHeight: 2.2,
  },
  police_heli: {
    kind: 'police_heli',
    name: 'Helicóptero Policial',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 140,
    fuelBurn: 0.24,
    brake: 12,
    teamAffinity: 'ct',
    isAircraft: true,
    isHeli: true,
    isPlane: false,
    isMoto: false,
    hasWeapon: true,
    maxHp: 320,
    maxSpeed: 24,
    accel: 12,
    turnSpeed: 1.85,
    radius: 3.0,
    seatYOffset: 1.35,
    camDist: 11.4,
    camHeight: 4.4,
  },
  police_plane: {
    kind: 'police_plane',
    name: 'Avioneta Policial',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 180,
    fuelBurn: 0.3,
    brake: 12,
    teamAffinity: 'ct',
    isAircraft: true,
    isHeli: false,
    isPlane: true,
    isMoto: false,
    hasWeapon: true,
    maxHp: 300,
    maxSpeed: 34,
    accel: 14,
    turnSpeed: 1.35,
    radius: 3.3,
    seatYOffset: 1.25,
    camDist: 13.0,
    camHeight: 4.8,
  },
  cybertruck: {
    kind: 'cybertruck',
    name: 'Cybertruck Acero',
    seats: 4,
    fuelType: 'electric',
    fuelCapacity: 123,
    fuelBurn: 0.07,
    brake: 14,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 520,
    maxSpeed: 33,
    accel: 21,
    turnSpeed: 2.2,
    radius: 2.4,
    seatYOffset: 1.3,
    camDist: 8.0,
    camHeight: 3.5,
  },
  tesla_sedan: {
    kind: 'tesla_sedan',
    name: 'Tesla Model S',
    seats: 4,
    fuelType: 'electric',
    fuelCapacity: 100,
    fuelBurn: 0.055,
    brake: 16,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 330,
    maxSpeed: 46,
    accel: 30,
    turnSpeed: 2.8,
    radius: 2.15,
    seatYOffset: 1.05,
    camDist: 7.4,
    camHeight: 2.9,
  },
  tesla_suv: {
    kind: 'tesla_suv',
    name: 'Tesla Model X',
    seats: 4,
    fuelType: 'electric',
    fuelCapacity: 110,
    fuelBurn: 0.06,
    brake: 15,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 400,
    maxSpeed: 38,
    accel: 25,
    turnSpeed: 2.45,
    radius: 2.3,
    seatYOffset: 1.3,
    camDist: 7.8,
    camHeight: 3.3,
  },
  lambo: {
    kind: 'lambo',
    name: 'Lamborghini Aventador',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 85,
    fuelBurn: 0.16,
    brake: 19,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 280,
    maxSpeed: 52,
    accel: 34,
    turnSpeed: 3.1,
    radius: 2.1,
    seatYOffset: 0.88,
    camDist: 7.0,
    camHeight: 2.5,
  },
  ferrari: {
    kind: 'ferrari',
    name: 'Ferrari 488',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 78,
    fuelBurn: 0.15,
    brake: 18.5,
    teamAffinity: 't',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 270,
    maxSpeed: 48,
    accel: 32,
    turnSpeed: 3.0,
    radius: 2.08,
    seatYOffset: 0.9,
    camDist: 6.9,
    camHeight: 2.5,
  },
  gtr: {
    kind: 'gtr',
    name: 'Nissan GT-R',
    seats: 4,
    fuelType: 'gas',
    fuelCapacity: 74,
    fuelBurn: 0.13,
    brake: 17,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: false,
    hasWeapon: false,
    maxHp: 320,
    maxSpeed: 42,
    accel: 26,
    turnSpeed: 2.85,
    radius: 2.15,
    seatYOffset: 1.02,
    camDist: 7.2,
    camHeight: 2.8,
  },
  moto_chopper: {
    kind: 'moto_chopper',
    name: 'Chopper Custom',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 20,
    fuelBurn: 0.055,
    brake: 11,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: true,
    hasWeapon: false,
    maxHp: 230,
    maxSpeed: 36,
    accel: 22,
    turnSpeed: 2.55,
    radius: 1.35,
    seatYOffset: 0.82,
    camDist: 5.8,
    camHeight: 2.3,
  },
  moto_dirt: {
    kind: 'moto_dirt',
    name: 'Moto de Cross 450',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 12,
    fuelBurn: 0.05,
    brake: 12,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: true,
    hasWeapon: false,
    maxHp: 200,
    maxSpeed: 30,
    accel: 27,
    turnSpeed: 3.5,
    radius: 1.15,
    seatYOffset: 1.0,
    camDist: 5.4,
    camHeight: 2.4,
  },
  moto_cruiser: {
    kind: 'moto_cruiser',
    name: 'Cruiser Nocturna',
    seats: 2,
    fuelType: 'gas',
    fuelCapacity: 22,
    fuelBurn: 0.05,
    brake: 12.5,
    teamAffinity: 'any',
    isAircraft: false,
    isHeli: false,
    isPlane: false,
    isMoto: true,
    hasWeapon: false,
    maxHp: 250,
    maxSpeed: 40,
    accel: 24,
    turnSpeed: 2.9,
    radius: 1.3,
    seatYOffset: 0.85,
    camDist: 5.6,
    camHeight: 2.25,
  },
};

export interface VehicleSeatOccupant {
  kind: 'player' | 'bot' | 'remote';
  id: string | number;
}

export interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  riderMount: THREE.Group;
  seatMounts: THREE.Group[];
  seatSides: Array<-1 | 1>;
  seatOccupants: Array<VehicleSeatOccupant | null>;
  wheels: THREE.Object3D[];
  frontWheelSteerPivots: THREE.Object3D[];
  steeringWheelPivot?: THREE.Object3D;
  handlebarPivot?: THREE.Object3D;
  kickstandPivot?: THREE.Object3D;
  canopyPivot?: THREE.Object3D;
  aileronLeft?: THREE.Object3D;
  aileronRight?: THREE.Object3D;
  elevatorPivot?: THREE.Object3D;
  rudderPivot?: THREE.Object3D;
  gearGroup?: THREE.Object3D;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  propeller?: THREE.Object3D;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  hitMeshes: THREE.Mesh[];
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  forwardSpeed: number;
  latSpeed: number;
  steerAngle: number;
  camOrbitYaw: number;
  camOrbitPitch: number;
  camIdleTimer: number;
  mountProgress: number;
  mountTarget: 0 | 1;
  boardingSide: -1 | 1;
  suspensionDip: number;
  suspensionVel: number;
  ramCooldowns: Map<number, number>;
  hp: number;
  maxHp: number;
  occupiedByPlayer: boolean;
  occupiedByBotId: number | null;
  sirenActive: boolean;
  destroyed: boolean;
  respawnTimer: number;
  fireCooldown: number;
  /** Motor encendido (requiere el minijuego de arranque) */
  engineOn: boolean;
  ignitionCranking: boolean;
      ignitionNeedle: number;
    ignitionCrankTime: number;
    ignitionLastResult: 'idle' | 'success' | 'stall' | 'no_fuel' | 'flooded';
  ignitionResultTimer: number;
  /** Litros o kWh restantes */
  fuel: number;
  /** 0 normal, 1 humo, 2 fuego, 3 calcinado */
  damageStage: 0 | 1 | 2 | 3;
  burnTimer: number;
  smokeTimer: number;
  fireTimer: number;
  charging: boolean;
  /** Optimización: vehículo aparcado en reposo sobre el suelo (evita recalcular pendientes cada frame) */
  resting: boolean;
  materialSnapshots: Array<{
    mat: THREE.MeshStandardMaterial;
    color: number;
    emissive: number;
    emissiveIntensity: number;
    transparent: boolean;
    opacity: number;
    roughness: number;
    metalness: number;
  }>;
}

export interface VehicleSpawnDef {
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
}

export function buildVehicleEntity(
  id: number,
  def: VehicleSpawnDef,
  groundY: number,
  castShadow: boolean,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): VehicleEntity {
  const spec = VEHICLE_SPECS[def.kind];
  const root = new THREE.Group();
  root.position.set(def.x, groundY, def.z);
  root.rotation.y = def.yaw;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const riderMount = new THREE.Group();
  riderMount.position.set(0, spec.seatYOffset, 0);
  bodyPivot.add(riderMount);

  const seatCount = Math.max(1, Math.min(4, spec.seats));
  const seatMounts: THREE.Group[] = [riderMount];
  const seatSides: Array<-1 | 1> = [1];
  for (let si = 1; si < seatCount; si++) {
    const sm = new THREE.Group();
    sm.position.set(si % 2 === 1 ? -0.34 : 0.34, spec.seatYOffset, si >= 2 ? -0.82 : 0);
    bodyPivot.add(sm);
    seatMounts.push(sm);
    seatSides.push(si % 2 === 1 ? -1 : 1);
  }
  let cabinSeatsConfigured = false;

  const wheels: THREE.Object3D[] = [];
  const frontWheelSteerPivots: THREE.Object3D[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const hitMeshSet = new Set<THREE.Mesh>();
  const localGeos = new Set<THREE.BufferGeometry>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const carPaint = (
    color: number,
    roughness = 0.24,
    metalness = 0.55,
    clearcoat = 0.78,
    map?: THREE.Texture | null
  ): THREE.MeshPhysicalMaterial =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.14,
        ...(map ? { map } : {}),
      })
    );

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    isHitMesh = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.userData.vehicleId = id;
    parent.add(m);
    if (isHitMesh) {
      hitMeshes.push(m);
      hitMeshSet.add(m);
    }
    return m;
  };

  const collectMaterials = (): VehicleEntity['materialSnapshots'] => {
    const out: VehicleEntity['materialSnapshots'] = [];
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial) || seen.has(mat)) continue;
        seen.add(mat);
        out.push({
          mat,
          color: mat.color.getHex(),
          emissive: mat.emissive.getHex(),
          emissiveIntensity: mat.emissiveIntensity,
          transparent: mat.transparent,
          opacity: mat.opacity,
          roughness: mat.roughness,
          metalness: mat.metalness,
        });
      }
    });
    return out;
  };

  const carbonTex = vehicleTexture('carbon');
  const steelTex = vehicleTexture('steel');
  const tireTex = vehicleTexture('knobby');
  const grilleTex = vehicleTexture('grille');
  const plateTex = vehicleTexture('plate');

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x11161e,
      roughness: 0.88,
      metalness: 0.08,
      ...(tireTex ? { map: tireTex } : {}),
    })
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.22, metalness: 0.88 })
  );
  const chromeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94 })
  );
  const caliperRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.45 })
  );
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18202c,
      roughness: 0.55,
      metalness: 0.55,
      ...(grilleTex ? { map: grilleTex } : {}),
    })
  );
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.12,
      ...(plateTex ? { map: plateTex } : {}),
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162234,
      roughness: 0.08,
      metalness: 0.72,
      emissive: 0x0b1322,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    })
  );
  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.2 })
  );
  const bumperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.52, metalness: 0.48 })
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    })
  );
  const amberSignalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    })
  );
  const tailLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.25,
      roughness: 0.22,
    })
  );

  // Sculpted 5-spoke alloy wheels + profiled tread tire (shared per wheel size on this vehicle -> 2 draw calls/wheel!)
  const wheelGeoCache = new Map<
    string,
    { tireGeo: THREE.BufferGeometry; rimGeo: THREE.BufferGeometry }
  >();

  const buildMergedWheelGeos = (radius: number, width: number) => {
    const key = `${radius.toFixed(3)}_${width.toFixed(3)}`;
    const existing = wheelGeoCache.get(key);
    if (existing) return existing;

    const idMat = new THREE.Matrix4();
    const tmpMat = new THREE.Matrix4();
    const tmpQuat = new THREE.Quaternion();
    const tmpPos = new THREE.Vector3();
    const tmpScale = new THREE.Vector3(1, 1, 1);

    // 1. Tire: wide main barrel + slightly tapered outer shoulder rings for realistic rounded tire profile
    const tParts: THREE.BufferGeometry[] = [];
    const mainTire = new THREE.CylinderGeometry(radius, radius, width * 0.78, 16);
    mainTire.rotateZ(Math.PI / 2);
    tParts.push(normalizeVehicleGeo(mainTire, idMat));
    mainTire.dispose();

    const shoulderL = new THREE.CylinderGeometry(radius * 0.94, radius, width * 0.13, 16);
    shoulderL.rotateZ(Math.PI / 2);
    tmpMat.makeTranslation(-width * 0.445, 0, 0);
    tParts.push(normalizeVehicleGeo(shoulderL, tmpMat));
    shoulderL.dispose();

    const shoulderR = new THREE.CylinderGeometry(radius, radius * 0.94, width * 0.13, 16);
    shoulderR.rotateZ(Math.PI / 2);
    tmpMat.makeTranslation(width * 0.445, 0, 0);
    tParts.push(normalizeVehicleGeo(shoulderR, tmpMat));
    shoulderR.dispose();

    const tireGeo = trackGeo(mergeGeometries(tParts, false)!);
    tParts.forEach((p) => p.dispose());

    // 2. Alloy Rim: recessed barrel + outer polished lip + center hub + 5 sculpted spokes + inner brake rotor
    const rParts: THREE.BufferGeometry[] = [];
    const rimR = radius * 0.62;
    const barrel = new THREE.CylinderGeometry(rimR * 0.9, rimR * 0.9, width * 0.72, 12);
    barrel.rotateZ(Math.PI / 2);
    rParts.push(normalizeVehicleGeo(barrel, idMat));
    barrel.dispose();

    const lipGeo = new THREE.TorusGeometry(rimR, Math.max(0.022, radius * 0.068), 6, 16);
    lipGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      tmpMat.makeTranslation(side * (width * 0.44), 0, 0);
      rParts.push(normalizeVehicleGeo(lipGeo, tmpMat));
    }
    lipGeo.dispose();

    const hub = new THREE.CylinderGeometry(rimR * 0.3, rimR * 0.34, width + 0.03, 10);
    hub.rotateZ(Math.PI / 2);
    rParts.push(normalizeVehicleGeo(hub, idMat));
    hub.dispose();

    const spokeGeo = new THREE.BoxGeometry(width + 0.015, rimR * 1.82, Math.max(0.032, rimR * 0.24));
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI;
      tmpQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), ang);
      tmpPos.set(0, 0, 0);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      rParts.push(normalizeVehicleGeo(spokeGeo, tmpMat));
    }
    spokeGeo.dispose();

    const rimGeo = trackGeo(mergeGeometries(rParts, false)!);
    rParts.forEach((p) => p.dispose());

    const entry = { tireGeo, rimGeo };
    wheelGeoCache.set(key, entry);
    return entry;
  };

  const addWheel = (
    wx: number,
    wy: number,
    wz: number,
    radius: number,
    width: number,
    isFront: boolean,
    parentOverride?: THREE.Object3D,
    sportCaliper = false
  ) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    (parentOverride ?? root).add(steerPivot);
    if (isFront) frontWheelSteerPivots.push(steerPivot);

    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    wheels.push(spinPivot);

    const { tireGeo, rimGeo } = buildMergedWheelGeos(radius, width);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = castShadow;
    tire.receiveShadow = true;
    spinPivot.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinPivot.add(rim);

    // Performance brake caliper stays fixed on steerPivot behind wheel spokes!
    if (sportCaliper) {
      const sideSign = wx >= 0 ? 1 : -1;
      const calMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(width * 0.34, radius * 0.32, radius * 0.2)),
        caliperRedMat
      );
      calMesh.position.set(sideSign * (width * 0.22), radius * 0.14, -radius * 0.34);
      steerPivot.add(calMesh);
    }
  };

  /** Sculpted 3-segment fender wheel arches around all 4 wheel wells */
  const addWheelArchFlares = (
    halfW: number,
    wheelY: number,
    frontZ: number,
    rearZ: number,
    radius: number,
    mat: THREE.Material,
    flareThick = 0.08
  ) => {
    const archR = radius + 0.09;
    const topGeo = trackGeo(new THREE.BoxGeometry(flareThick, 0.075, archR * 1.18));
    const sideGeo = trackGeo(new THREE.BoxGeometry(flareThick, 0.07, archR * 0.68));
    for (const sx of [-1, 1]) {
      for (const wz of [frontZ, rearZ]) {
        const x = sx * (halfW + flareThick * 0.25);
        addPart(bodyPivot, topGeo, mat, x, wheelY + archR + 0.01, wz, false);
        const fSeg = addPart(
          bodyPivot,
          sideGeo,
          mat,
          x,
          wheelY + archR * 0.64,
          wz + archR * 0.72,
          false
        );
        fSeg.rotation.x = 0.78;
        const rSeg = addPart(
          bodyPivot,
          sideGeo,
          mat,
          x,
          wheelY + archR * 0.64,
          wz - archR * 0.72,
          false
        );
        rSeg.rotation.x = -0.78;
      }
    }
  };

  /** Lower rocker side skirts between front and rear wheel arches */
  const addSideSkirts = (halfW: number, y: number, len: number, mat: THREE.Material, zCenter = 0) => {
    const skirtGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.11, len));
    addPart(bodyPivot, skirtGeo, mat, -halfW - 0.02, y, zCenter, false);
    addPart(bodyPivot, skirtGeo, mat, halfW + 0.02, y, zCenter, false);
  };

  /** Front radiator grille, lower splitter lip & license plate */
  const addFrontGrilleAndPlate = (
    w: number,
    y: number,
    zFront: number,
    grilleH: number,
    splitterMat: THREE.Material,
    includeChromeFrame = false
  ) => {
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(w * 0.56, grilleH, 0.08)), grilleMat, 0, y, zFront, false);
    if (includeChromeFrame) {
      addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(w * 0.6, 0.032, 0.09)),
        chromeTrimMat,
        0,
        y + grilleH * 0.52,
        zFront + 0.01,
        false
      );
      addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(w * 0.6, 0.032, 0.09)),
        chromeTrimMat,
        0,
        y - grilleH * 0.52,
        zFront + 0.01,
        false
      );
    }
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(w * 0.94, 0.075, 0.22)),
      splitterMat,
      0,
      y - grilleH * 0.72,
      zFront + 0.03,
      false
    );
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.03)),
      plateMat,
      0,
      y - grilleH * 0.52,
      zFront + 0.055,
      false
    );
  };

  /** Rear diffuser with vertical aero fins, chrome exhaust pipes & license plate */
  const addRearDiffuserAndExhaust = (
    w: number,
    y: number,
    zRear: number,
    diffuserMat: THREE.Material,
    quadExhaust = false
  ) => {
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(w * 0.88, 0.16, 0.14)), diffuserMat, 0, y, zRear, false);
    const finGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.15, 0.16));
    for (const fx of [-0.36, -0.14, 0.14, 0.36]) {
      addPart(bodyPivot, finGeo, diffuserMat, fx * w * 0.62, y, zRear - 0.02, false);
    }
    const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.26, 8));
    pipeGeo.rotateX(Math.PI / 2);
    const offsets = quadExhaust
      ? [-w * 0.34, -w * 0.26, w * 0.26, w * 0.34]
      : [-w * 0.3, w * 0.3];
    for (const ox of offsets) {
      addPart(bodyPivot, pipeGeo, chromeTrimMat, ox, y - 0.01, zRear - 0.08, false);
    }
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.03)),
      plateMat,
      0,
      y + 0.24,
      zRear - 0.03,
      false
    );
  };

  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  let steeringWheelPivot: THREE.Object3D | undefined;
  let handlebarPivot: THREE.Object3D | undefined;
  let kickstandPivot: THREE.Object3D | undefined;
  let canopyPivot: THREE.Object3D | undefined;
  let aileronLeft: THREE.Object3D | undefined;
  let aileronRight: THREE.Object3D | undefined;
  let elevatorPivot: THREE.Object3D | undefined;
  let rudderPivot: THREE.Object3D | undefined;
  let gearGroup: THREE.Object3D | undefined;
  let mainRotor: THREE.Object3D | undefined;
  let tailRotor: THREE.Object3D | undefined;
  let propeller: THREE.Object3D | undefined;

  const createSirenBar = (yPos: number, zPos: number, parentOverride?: THREE.Object3D) => {
    const targetParent = parentOverride ?? bodyPivot;
    sirenRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    sirenBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    // Aerodynamic low-profile LED lightbar with mounting feet & white center pod
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(0.08, 0.07, 0.18)), bumperMat, -0.48, yPos - 0.04, zPos, false);
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(0.08, 0.07, 0.18)), bumperMat, 0.48, yPos - 0.04, zPos, false);
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(1.24, 0.07, 0.26)), bumperMat, 0, yPos, zPos, false);
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.24)), headlightMat, 0, yPos + 0.045, zPos, false);
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.25)), sirenRedMat, -0.36, yPos + 0.045, zPos, false);
    addPart(targetParent, trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.25)), sirenBlueMat, 0.36, yPos + 0.045, zPos, false);
  };

  // Sculpted sloped-glass greenhouse: angled A/C-pillars, tilted windshield & rear glass, tapered roof, antenna, mirrors & interior
  const buildCarCabin = (
    cabW: number,
    cabH: number,
    cabL: number,
    centerY: number,
    centerZ: number,
    driverX: number,
    seatY: number,
    driverZ: number,
    roofMat: THREE.Material,
    pillarMat: THREE.Material,
    hasPassengerSeat = true,
    hasRearBench = false,
    windshieldRake = 0.46,
    rearRake = 0.38
  ) => {
    riderMount.position.set(driverX, seatY, driverZ);
    const rearSeatZ = driverZ - Math.min(0.92, Math.max(0.66, cabL * 0.36));
    if (seatMounts[1]) seatMounts[1].position.set(-driverX, seatY, driverZ);
    if (seatMounts[2]) seatMounts[2].position.set(driverX, seatY, rearSeatZ);
    if (seatMounts[3]) seatMounts[3].position.set(-driverX, seatY, rearSeatZ);
    cabinSeatsConfigured = true;
    const roofThick = Math.max(0.09, cabH * 0.13);
    const bottomY = centerY - cabH * 0.5;
    const topY = centerY + cabH * 0.5;
    const winH = cabH - roofThick;
    const winCenterY = bottomY + winH * 0.5;

    const frontShift = Math.min(cabL * 0.26, winH * Math.tan(windshieldRake));
    const rearShift = Math.min(cabL * 0.24, winH * Math.tan(rearRake));
    const roofL = Math.max(0.55, cabL - frontShift - rearShift);
    const roofCenterZ = centerZ + (rearShift - frontShift) * 0.5;
    const roofW = cabW * 0.88; // automotive tumblehome taper
    const pxBase = cabW * 0.5 - 0.08;
    const pxTop = roofW * 0.5 - 0.06;
    const pxMid = (pxBase + pxTop) * 0.5;
    const tumbleAngle = Math.atan2(pxBase - pxTop, winH);

    // Sculpted slightly-crowned roof panel + shark-fin antenna
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(roofW, roofThick * 0.72, roofL)),
      roofMat,
      0,
      topY - roofThick * 0.45,
      roofCenterZ
    );
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(roofW * 0.86, roofThick * 0.45, roofL * 0.9)),
      roofMat,
      0,
      topY - roofThick * 0.14,
      roofCenterZ,
      false
    );
    const fin = addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(0.035, 0.08, 0.16)),
      pillarMat,
      0,
      topY + 0.03,
      roofCenterZ - roofL * 0.36,
      false
    );
    fin.rotation.x = -0.35;

    // Angled A-pillars & sloped windshield
    const frontLen = Math.hypot(winH, frontShift) + 0.04;
    const frontZMid = centerZ + cabL * 0.5 - frontShift * 0.5 - 0.06;
    const aPillarGeo = trackGeo(new THREE.BoxGeometry(0.11, frontLen, 0.11));
    for (const sx of [-1, 1]) {
      const ap = addPart(bodyPivot, aPillarGeo, pillarMat, sx * pxMid, winCenterY, frontZMid);
      ap.rotation.x = -windshieldRake;
      ap.rotation.z = sx * tumbleAngle;
    }
    const windshield = addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(roofW - 0.06, frontLen * 0.92, 0.045)),
      glassMat,
      0,
      winCenterY,
      frontZMid - 0.01,
      false
    );
    windshield.rotation.x = -windshieldRake;

    // Angled C-pillars & sloped rear window
    const rearLen = Math.hypot(winH, rearShift) + 0.04;
    const rearZMid = centerZ - cabL * 0.5 + rearShift * 0.5 + 0.06;
    const cPillarGeo = trackGeo(new THREE.BoxGeometry(0.12, rearLen, 0.13));
    for (const sx of [-1, 1]) {
      const cp = addPart(bodyPivot, cPillarGeo, pillarMat, sx * pxMid, winCenterY, rearZMid);
      cp.rotation.x = rearRake;
      cp.rotation.z = sx * tumbleAngle;
    }
    const rearGlass = addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(roofW - 0.08, rearLen * 0.9, 0.045)),
      glassMat,
      0,
      winCenterY,
      rearZMid + 0.01,
      false
    );
    rearGlass.rotation.x = rearRake;

    // Angled B-pillars & side windows
    const bPillarGeo = trackGeo(new THREE.BoxGeometry(0.08, winH + 0.03, 0.12));
    const sideGlassGeo = trackGeo(new THREE.BoxGeometry(0.045, winH * 0.84, Math.max(0.5, roofL * 0.96)));
    for (const sx of [-1, 1]) {
      const bp = addPart(bodyPivot, bPillarGeo, pillarMat, sx * pxMid, winCenterY, roofCenterZ - roofL * 0.04, false);
      bp.rotation.z = sx * tumbleAngle;
      const sg = addPart(bodyPivot, sideGlassGeo, glassMat, sx * (pxMid - 0.01), winCenterY, roofCenterZ, false);
      sg.rotation.z = sx * tumbleAngle;
    }

    // Interior dashboard, instrument binnacle, center console & sculpted bucket seats
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(cabW - 0.22, 0.24, 0.38)),
      interiorMat,
      0,
      bottomY + 0.08,
      driverZ + 0.62,
      false
    );
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.22)),
      bumperMat,
      driverX,
      bottomY + 0.22,
      driverZ + 0.58,
      false
    );
    addPart(
      bodyPivot,
      trackGeo(new THREE.BoxGeometry(0.24, 0.22, 0.72)),
      interiorMat,
      0,
      seatY - 0.04,
      driverZ + 0.16,
      false
    );
    const buildSeat = (sx: number) => {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.44)), interiorMat, sx, seatY - 0.14, driverZ, false);
      const back = addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(0.44, 0.58, 0.11)),
        interiorMat,
        sx,
        seatY + 0.18,
        driverZ - 0.24,
        false
      );
      back.rotation.x = -0.14;
      addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(0.26, 0.17, 0.09)),
        interiorMat,
        sx,
        seatY + 0.53,
        driverZ - 0.29,
        false
      );
    };
    buildSeat(driverX);
    if (hasPassengerSeat) buildSeat(-driverX);

    // Aerodynamic wing mirrors + flush door handles
    const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.13));
    const mirrorArmGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.045, 0.05));
    const mirrorZ = centerZ + cabL * 0.5 - frontShift * 0.24 - 0.12;
    for (const sx of [-1, 1]) {
      addPart(bodyPivot, mirrorGeo, roofMat, sx * (cabW * 0.5 + 0.1), bottomY + 0.12, mirrorZ, false);
      addPart(bodyPivot, mirrorArmGeo, pillarMat, sx * (cabW * 0.5 + 0.01), bottomY + 0.09, mirrorZ, false);
      addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(0.035, 0.045, 0.2)),
        chromeTrimMat,
        sx * (cabW * 0.5 + 0.02),
        bottomY - 0.06,
        centerZ + 0.05,
        false
      );
    }

    if (hasRearBench) {
      const rearZ = driverZ - cabL * 0.34;
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(cabW - 0.32, 0.14, 0.5)), interiorMat, 0, seatY - 0.12, rearZ, false);
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(cabW - 0.34, 0.54, 0.13)), interiorMat, 0, seatY + 0.16, rearZ - 0.26, false);
      const rearHeadrestGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.2, 0.09));
      addPart(bodyPivot, rearHeadrestGeo, interiorMat, -0.35, seatY + 0.46, rearZ - 0.29, false);
      addPart(bodyPivot, rearHeadrestGeo, interiorMat, 0.35, seatY + 0.46, rearZ - 0.29, false);
    }

    // Tilted steering column + rotating steering wheel rim at driver hands
    const colMesh = addPart(
      bodyPivot,
      trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.36, 8)),
      bumperMat,
      driverX,
      seatY + 0.38,
      driverZ + 0.56,
      false
    );
    colMesh.rotation.x = 0.72;

    const swPivot = new THREE.Group();
    swPivot.position.set(driverX, seatY + 0.44, driverZ + 0.44);
    swPivot.rotation.x = -0.34;
    bodyPivot.add(swPivot);
    steeringWheelPivot = swPivot;

    const wheelRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.03, 8, 16)), tireMat);
    swPivot.add(wheelRim);
    const spokeH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.038, 0.028)), rimMat);
    const spokeV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.15, 0.028)), rimMat);
    spokeV.position.y = -0.07;
    swPivot.add(spokeH, spokeV);
  };

  if (def.kind === 'police_car') {
    const bodyNavy = carPaint(0x0f172a, 0.24, 0.56, 0.8);
    const doorWhite = carPaint(0xf8fafc, 0.26, 0.28, 0.72);
    const stripeBlue = carPaint(0x2563eb, 0.24, 0.45, 0.75);

    // Sculpted interceptor sedan body with sloped hood & slight rear deck kick
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.04, [
          [-2.28, 0.42],
          [2.26, 0.4],
          [2.32, 0.74],
          [2.16, 0.92],
          [0.98, 1.04],
          [-1.12, 1.05],
          [-2.18, 0.98],
          [-2.3, 0.76],
        ])
      ),
      bodyNavy,
      0,
      0,
      0
    );
    // Two-tone crisp white doors + royal blue patrol flank stripe
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.08, 0.48, 1.76)), doorWhite, 0, 0.74, -0.05);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.1, 0.1, 4.24)), stripeBlue, 0, 0.86, 0, false);
    // Raised hood crease & rear trunk lip spoiler
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.12, 0.05, 1.2)), bodyNavy, 0, 1.03, 1.48, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.88, 0.06, 0.18)), bodyNavy, 0, 1.02, -2.18, false);
    buildCarCabin(1.82, 0.76, 2.12, 1.41, -0.1, 0.32, 0.72, -0.18, doorWhite, bodyNavy, true, true, 0.5, 0.44);

    // Heavy tubular police pushbar + A-pillar spotlight
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.12, 0.22, 0.2)), bumperMat, 0, 0.49, 2.32);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.06, 0.08, 0.1)), bumperMat, 0, 0.88, 2.41, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.06, 0.08, 0.1)), bumperMat, 0, 0.64, 2.41, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.46, 0.14)), bumperMat, -0.44, 0.72, 2.39, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.46, 0.14)), bumperMat, 0.44, 0.72, 2.39, false);
    addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10)), bumperMat, -0.96, 1.2, 0.82, false);

    addWheelArchFlares(1.02, 0.4, 1.38, -1.38, 0.4, bodyNavy, 0.07);
    addSideSkirts(1.02, 0.42, 1.9, bumperMat);
    addFrontGrilleAndPlate(2.02, 0.76, 2.31, 0.22, bumperMat, true);
    addRearDiffuserAndExhaust(2.02, 0.48, -2.3, bumperMat, false);

    // Dual-element headlights with amber corners & wrap-around taillights
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.09)), headlightMat, -0.7, 0.79, 2.3, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.09)), headlightMat, 0.7, 0.79, 2.3, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.11, 0.13, 0.1)), amberSignalMat, -0.94, 0.79, 2.26, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.11, 0.13, 0.1)), amberSignalMat, 0.94, 0.79, 2.26, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.09)), tailLightMat, -0.68, 0.83, -2.29, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.09)), tailLightMat, 0.68, 0.83, -2.29, false);
    createSirenBar(1.85, -0.05);

    addWheel(-1.03, 0.4, 1.38, 0.4, 0.3, true);
    addWheel(1.03, 0.4, 1.38, 0.4, 0.3, true);
    addWheel(-1.03, 0.4, -1.38, 0.4, 0.3, false);
    addWheel(1.03, 0.4, -1.38, 0.4, 0.3, false);
  } else if (def.kind === 'swat_van') {
    const swatBlue = carPaint(0x1e3a8a, 0.42, 0.48, 0.35);
    const armorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x162030, roughness: 0.56, metalness: 0.62 }));

    // Sculpted ballistic armored hull with angled front hood & tall rear troop compartment
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.34, [
          [-2.68, 0.54],
          [2.64, 0.54],
          [2.72, 1.05],
          [2.46, 1.36],
          [1.0, 1.4],
          [0.86, 2.16],
          [-2.58, 2.16],
          [-2.7, 1.88],
        ])
      ),
      swatBlue,
      0,
      0,
      0
    );
    // Heavy steel lower skirt armor & side step running boards
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.44, 0.24, 5.18)), armorMat, 0, 0.64, 0.06);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.08, 2.2)), armorMat, -1.28, 0.48, 0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.08, 2.2)), armorMat, 1.28, 0.48, 0.1, false);
    // Armored side vision slits
    for (const wz of [-0.35, -1.45]) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.4, 0.24, 0.54)), armorMat, 0, 1.66, wz, false);
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.42, 0.16, 0.42)), glassMat, 0, 1.66, wz, false);
    }
    buildCarCabin(2.14, 0.82, 1.68, 1.75, 1.62, 0.36, 1.04, 1.52, swatBlue, armorMat, true, false, 0.28, 0.12);
    // Heavy steel front ram bumper + roof tactical turret hatch + grab handles
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.46, 0.34, 0.34)), armorMat, 0, 0.66, 2.76);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.4, 0.48, 0.16)), armorMat, 0, 1.02, 2.8, false);
    addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.5, 0.54, 0.18, 10)), armorMat, 0, 2.24, -0.75, false);
    addWheelArchFlares(1.18, 0.48, 1.75, -1.65, 0.48, armorMat, 0.11);
    addFrontGrilleAndPlate(2.3, 1.02, 2.71, 0.3, armorMat, false);
    addRearDiffuserAndExhaust(2.3, 0.62, -2.7, armorMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.1)), headlightMat, -0.84, 0.96, 2.7, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.1)), headlightMat, 0.84, 0.96, 2.7, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.24, 0.1)), tailLightMat, -0.88, 1.02, -2.7, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.24, 0.1)), tailLightMat, 0.88, 1.02, -2.7, false);
    createSirenBar(2.22, 1.48);

    addWheel(-1.19, 0.48, 1.75, 0.48, 0.38, true);
    addWheel(1.19, 0.48, 1.75, 0.48, 0.38, true);
    addWheel(-1.19, 0.48, -1.65, 0.48, 0.38, false);
    addWheel(1.19, 0.48, -1.65, 0.48, 0.38, false);
  } else if (def.kind === 'sports_car') {
    const crimson = carPaint(0xdc2626, 0.18, 0.65, 0.9);
    const goldStripe = carPaint(0xfbbf24, 0.2, 0.72, 0.85);
    const carbonTrim = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e242c,
        roughness: 0.4,
        metalness: 0.6,
        ...(carbonTex ? { map: carbonTex } : {}),
      })
    );

    // Sculpted aerodynamic GT coupe profile with low pointed nose & high haunches
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.06, [
          [-2.24, 0.34],
          [2.24, 0.3],
          [2.3, 0.56],
          [1.96, 0.76],
          [0.86, 0.92],
          [-1.16, 0.95],
          [-2.14, 0.9],
          [-2.28, 0.62],
        ])
      ),
      crimson,
      0,
      0,
      0
    );
    // Dual racing stripes & side aero gill vents
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.04, 4.1)), goldStripe, -0.15, 0.93, -0.02, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.04, 4.1)), goldStripe, 0.15, 0.93, -0.02, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.52)), carbonTrim, -1.03, 0.64, 0.52, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.52)), carbonTrim, 1.03, 0.64, 0.52, false);

    buildCarCabin(1.74, 0.72, 2.04, 1.25, -0.18, 0.3, 0.64, -0.26, crimson, carbonTrim, true, false, 0.58, 0.58);
    // Swan-neck carbon GT rear wing with endplates
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.96, 0.06, 0.36)), carbonTrim, 0, 1.24, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.42)), crimson, -0.99, 1.22, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.42)), crimson, 0.99, 1.22, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.32, 0.16)), carbonTrim, -0.58, 1.06, -2.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.32, 0.16)), carbonTrim, 0.58, 1.06, -2.04, false);

    addWheelArchFlares(1.03, 0.37, 1.38, -1.38, 0.37, crimson, 0.08);
    addSideSkirts(1.03, 0.34, 1.88, carbonTrim);
    addFrontGrilleAndPlate(2.04, 0.5, 2.27, 0.2, carbonTrim, false);
    addRearDiffuserAndExhaust(2.04, 0.4, -2.27, carbonTrim, true);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.1)), headlightMat, -0.7, 0.66, 2.23, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.1)), headlightMat, 0.7, 0.66, 2.23, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.1)), tailLightMat, -0.66, 0.77, -2.27, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.1)), tailLightMat, 0.66, 0.77, -2.27, false);

    addWheel(-1.04, 0.37, 1.38, 0.37, 0.32, true, undefined, true);
    addWheel(1.04, 0.37, 1.38, 0.37, 0.32, true, undefined, true);
    addWheel(-1.05, 0.37, -1.38, 0.37, 0.35, false, undefined, true);
    addWheel(1.05, 0.37, -1.38, 0.37, 0.35, false, undefined, true);
  } else if (def.kind === 'suv') {
    const charcoal = carPaint(0x334155, 0.3, 0.5, 0.72);
    const trim = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.35 }));

    // Sculpted modern executive SUV body
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.14, [
          [-2.34, 0.48],
          [2.32, 0.48],
          [2.38, 0.92],
          [2.24, 1.18],
          [0.95, 1.24],
          [-2.28, 1.24],
          [-2.38, 0.96],
        ])
      ),
      charcoal,
      0,
      0,
      0
    );
    // Sculpted hood power ridge & chrome window sill trim
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.18, 0.06, 1.1)), charcoal, 0, 1.24, 1.56, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.16, 0.04, 2.75)), chromeTrimMat, 0, 1.25, -0.45, false);
    buildCarCabin(1.94, 0.82, 2.78, 1.64, -0.45, 0.34, 0.96, -0.05, charcoal, trim, true, true, 0.36, 0.22);

    // Longitudinal roof rack rails + running boards
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.08, 2.2)), trim, -0.76, 2.08, -0.45, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.08, 2.2)), trim, 0.76, 2.08, -0.45, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.56, 0.05, 0.08)), trim, 0, 2.1, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.56, 0.05, 0.08)), trim, 0, 2.1, -1.0, false);

    addWheelArchFlares(1.07, 0.45, 1.46, -1.46, 0.45, trim, 0.09);
    addSideSkirts(1.08, 0.46, 1.98, trim);
    addFrontGrilleAndPlate(2.12, 0.88, 2.38, 0.36, trim, true);
    addRearDiffuserAndExhaust(2.12, 0.56, -2.37, trim, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.16, 0.1)), headlightMat, -0.76, 0.96, 2.36, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.16, 0.1)), headlightMat, 0.76, 0.96, 2.36, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.11, 0.15, 0.1)), amberSignalMat, -1.01, 0.96, 2.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.11, 0.15, 0.1)), amberSignalMat, 1.01, 0.96, 2.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.66, 0.14, 0.1)), tailLightMat, 0, 1.04, -2.36, false);

    addWheel(-1.09, 0.45, 1.46, 0.45, 0.34, true);
    addWheel(1.09, 0.45, 1.46, 0.45, 0.34, true);
    addWheel(-1.09, 0.45, -1.46, 0.45, 0.34, false);
    addWheel(1.09, 0.45, -1.46, 0.45, 0.34, false);
  } else if (def.kind === 'muscle_car') {
    const charcoalMat = carPaint(0x1f2937, 0.24, 0.62, 0.85);
    const stripeOrange = carPaint(0xf97316, 0.22, 0.52, 0.8);

    // Widebody muscle car profile with long muscular hood & rear ducktail kick
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.12, [
          [-2.3, 0.36],
          [2.28, 0.35],
          [2.34, 0.72],
          [2.26, 0.92],
          [0.92, 0.97],
          [-1.2, 0.98],
          [-2.24, 1.04],
          [-2.34, 0.78],
        ])
      ),
      charcoalMat,
      0,
      0,
      0
    );
    // Bold racing stripe + exposed V8 chrome blower supercharger hood scoop
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.04, 4.44)), stripeOrange, 0, 0.98, 0, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.52, 0.18, 0.86)), charcoalMat, 0, 1.04, 1.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.14, 0.42)), chromeTrimMat, 0, 1.14, 1.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.36, 0.08, 0.06)), tailLightMat, 0, 1.15, 1.54, false);

    buildCarCabin(1.76, 0.74, 2.12, 1.32, -0.22, 0.3, 0.66, -0.26, charcoalMat, bumperMat, true, true, 0.48, 0.56);
    // Rear window muscle louvers + ducktail spoiler
    for (let l = 0; l < 4; l++) {
      addPart(
        bodyPivot,
        trackGeo(new THREE.BoxGeometry(1.42, 0.04, 0.11)),
        bumperMat,
        0,
        1.14 + l * 0.12,
        -1.22 + l * 0.08,
        false
      );
    }
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.02, 0.12, 0.22)), bumperMat, 0, 1.08, -2.26, false);

    addWheelArchFlares(1.07, 0.41, 1.38, -1.38, 0.42, charcoalMat, 0.1);
    addSideSkirts(1.06, 0.38, 1.9, bumperMat);
    addFrontGrilleAndPlate(2.08, 0.64, 2.33, 0.24, bumperMat, true);
    addRearDiffuserAndExhaust(2.08, 0.44, -2.33, bumperMat, true);

    // Quad muscle headlights + full-width rear bar
    for (const hx of [-0.84, -0.62, 0.62, 0.84]) {
      addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 10)).rotateX(Math.PI / 2), headlightMat, hx, 0.71, 2.32, false);
    }
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.88, 0.14, 0.09)), tailLightMat, 0, 0.82, -2.32, false);

    addWheel(-1.08, 0.4, 1.38, 0.4, 0.34, true, undefined, true);
    addWheel(1.08, 0.4, 1.38, 0.4, 0.34, true, undefined, true);
    addWheel(-1.1, 0.44, -1.38, 0.44, 0.42, false, undefined, true);
    addWheel(1.1, 0.44, -1.38, 0.44, 0.42, false, undefined, true);
  } else if (def.kind === 'pickup_4x4') {
    const truckMat = carPaint(0x15803d, 0.34, 0.4, 0.65);
    const bedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161f2c, roughness: 0.76, metalness: 0.28 }));

    // Lifted off-road 4x4 chassis with aggressive hood & deep pickup bed walls
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.18, [
          [-2.4, 0.56],
          [2.38, 0.56],
          [2.44, 1.02],
          [2.3, 1.28],
          [1.26, 1.32],
          [-2.36, 1.32],
          [-2.42, 0.95],
        ])
      ),
      truckMat,
      0,
      0,
      0
    );
    // Open recessed pickup bed floor + inner bed liner walls
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.9, 0.1, 1.92)), bedMat, 0, 1.26, -1.36, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.28, 1.98)), truckMat, -1.01, 1.4, -1.36, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.28, 1.98)), truckMat, 1.01, 1.4, -1.36, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.16, 0.28, 0.14)), truckMat, 0, 1.4, -2.32, false);
    // Hood off-road power bulge
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.06, 0.08, 1.05)), truckMat, 0, 1.33, 1.72, false);

    buildCarCabin(1.98, 0.82, 2.08, 1.71, 0.32, 0.34, 1.0, 0.26, truckMat, bumperMat, true, true, 0.34, 0.14);

    // Tubular off-road roll-bar + roof LED light pods
    addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 8)), bumperMat, -0.84, 1.78, -0.64, false);
    addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 8)), bumperMat, 0.84, 1.78, -0.64, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.78, 0.09, 0.09)), bumperMat, 0, 2.16, -0.64, false);
    for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.12)), headlightMat, lx, 2.24, -0.62, false);
    }
    const braceL = addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.12, 8)), bumperMat, -0.84, 1.76, -1.12, false);
    braceL.rotation.x = 0.78;
    const braceR = addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.12, 8)), bumperMat, 0.84, 1.76, -1.12, false);
    braceR.rotation.x = 0.78;

    // Front off-road bullbar + steel skid plate
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.24, 0.24, 0.26)), bumperMat, 0, 0.64, 2.48);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.48, 0.42, 0.12)), bumperMat, 0, 0.94, 2.54, false);
    const skid = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.24, 0.08, 0.42)), chromeTrimMat, 0, 0.52, 2.34, false);
    skid.rotation.x = -0.35;

    addWheelArchFlares(1.1, 0.5, 1.52, -1.52, 0.5, bumperMat, 0.13);
    addSideSkirts(1.12, 0.56, 1.92, bumperMat, 0.04);
    addFrontGrilleAndPlate(2.14, 1.0, 2.42, 0.34, bumperMat, false);
    addRearDiffuserAndExhaust(2.14, 0.66, -2.41, bumperMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.2, 0.1)), headlightMat, -0.76, 1.08, 2.41, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.2, 0.1)), headlightMat, 0.76, 1.08, 2.41, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.1)), tailLightMat, -0.92, 1.12, -2.41, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.1)), tailLightMat, 0.92, 1.12, -2.41, false);

    addWheel(-1.18, 0.5, 1.52, 0.5, 0.4, true);
    addWheel(1.18, 0.5, 1.52, 0.5, 0.4, true);
    addWheel(-1.18, 0.5, -1.52, 0.5, 0.4, false);
    addWheel(1.18, 0.5, -1.52, 0.5, 0.4, false);
  } else if (def.kind === 'taxi') {
    const taxiYellow = carPaint(0xeab308, 0.24, 0.42, 0.78);
    const taxiCheckers = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.25 }));
    const taxiSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 1.45,
        roughness: 0.2,
      })
    );

    // Sculpted urban sedan chassis
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.04, [
          [-2.24, 0.4],
          [2.22, 0.39],
          [2.28, 0.72],
          [2.12, 0.91],
          [0.95, 1.02],
          [-1.1, 1.03],
          [-2.14, 0.96],
          [-2.26, 0.74],
        ])
      ),
      taxiYellow,
      0,
      0,
      0
    );
    // Iconic side checkered strip
    for (let c = 0; c < 12; c++) {
      const cz = -1.75 + c * 0.32;
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.08, 0.06, 0.14)), taxiCheckers, 0, 0.8 + (c % 2) * 0.06, cz, false);
    }
    buildCarCabin(1.8, 0.76, 2.1, 1.4, -0.1, 0.32, 0.71, -0.18, taxiYellow, taxiCheckers, true, true, 0.48, 0.42);
    // Illuminated roof TAXI beacon pod with dark base
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.3)), taxiCheckers, 0, 1.8, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.62, 0.18, 0.24)), taxiSignMat, 0, 1.9, -0.1, false);

    addWheelArchFlares(1.02, 0.38, 1.36, -1.36, 0.38, taxiYellow, 0.07);
    addSideSkirts(1.02, 0.4, 1.88, bumperMat);
    addFrontGrilleAndPlate(2.0, 0.72, 2.26, 0.22, bumperMat, true);
    addRearDiffuserAndExhaust(2.0, 0.46, -2.25, bumperMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.4, 0.14, 0.1)), headlightMat, -0.68, 0.75, 2.25, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.4, 0.14, 0.1)), headlightMat, 0.68, 0.75, 2.25, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.13, 0.1)), amberSignalMat, -0.92, 0.75, 2.21, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.13, 0.1)), amberSignalMat, 0.92, 0.75, 2.21, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.15, 0.1)), tailLightMat, -0.68, 0.8, -2.25, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.15, 0.1)), tailLightMat, 0.68, 0.8, -2.25, false);

    addWheel(-1.03, 0.38, 1.36, 0.38, 0.29, true);
    addWheel(1.03, 0.38, 1.36, 0.38, 0.29, true);
    addWheel(-1.03, 0.38, -1.36, 0.38, 0.29, false);
    addWheel(1.03, 0.38, -1.36, 0.38, 0.29, false);
  } else if (def.kind === 'ambulance') {
    const ambWhite = carPaint(0xf1f5f9, 0.28, 0.28, 0.72);
    const ambRed = carPaint(0xdc2626, 0.3, 0.32, 0.72);
    const ambLight = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );

    // Sculpted EMS front van chassis + taller beveled medical module box
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.14, [
          [-2.62, 0.48],
          [2.56, 0.48],
          [2.64, 0.94],
          [2.44, 1.24],
          [1.6, 1.32],
          [0.95, 2.02],
          [0.12, 2.02],
          [0.06, 2.28],
          [-2.58, 2.28],
          [-2.64, 2.04],
        ])
      ),
      ambWhite,
      0,
      0,
      0
    );
    // Bold red EMS wrap stripe & medical crosses on both sides + rear
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.18, 0.18, 5.2)), ambRed, 0, 0.78, -0.02, false);
    for (const sx of [-1.09, 1.09]) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.46, 0.14)), ambRed, sx, 1.62, -1.28, false);
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.46)), ambRed, sx, 1.62, -1.28, false);
    }
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.05)), ambRed, 0, 1.68, -2.65, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.05)), ambRed, 0, 1.68, -2.65, false);
    // Open front cab glass & interior seat/steering
    buildCarCabin(1.94, 0.76, 1.5, 1.64, 1.32, 0.34, 0.98, 1.26, ambWhite, bumperMat, true, false, 0.46, 0.08);
    // Front & rear emergency lightbars + side scene lights
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.56, 0.12, 0.24)), ambLight, 0, 2.34, -0.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.4, 0.1, 0.2)), tailLightMat, 0, 2.32, -2.52, false);
    addWheelArchFlares(1.07, 0.42, 1.72, -1.72, 0.42, bumperMat, 0.08);
    addFrontGrilleAndPlate(2.1, 0.86, 2.64, 0.3, bumperMat, true);
    addRearDiffuserAndExhaust(2.1, 0.54, -2.63, bumperMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.16, 0.1)), headlightMat, -0.74, 0.92, 2.61, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.16, 0.1)), headlightMat, 0.74, 0.92, 2.61, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.42, 0.1)), tailLightMat, -0.92, 1.06, -2.63, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.42, 0.1)), tailLightMat, 0.92, 1.06, -2.63, false);

    addWheel(-1.07, 0.42, 1.72, 0.42, 0.32, true);
    addWheel(1.07, 0.42, 1.72, 0.42, 0.32, true);
    addWheel(-1.07, 0.42, -1.72, 0.42, 0.32, false);
    addWheel(1.07, 0.42, -1.72, 0.42, 0.32, false);
  } else if (def.kind === 'bus_city') {
    const busBlue = carPaint(0x1d4ed8, 0.3, 0.38, 0.65);
    const busCream = carPaint(0xe2e8f0, 0.35, 0.22, 0.6);
    const busGlass = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.1, metalness: 0.78 })
    );
    const ledAmber = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.2 })
    );

    // Modern sculpted low-floor city transit bus with sloped panoramic front windshield
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.42, [
          [-4.32, 0.48],
          [4.28, 0.46],
          [4.36, 1.18],
          [4.12, 2.48],
          [-4.24, 2.5],
          [-4.34, 2.26],
        ])
      ),
      busBlue,
      0,
      0,
      0
    );
    // Cream transit livery lower belt + roof cap + rooftop HVAC AC pods
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.46, 0.32, 8.5)), busCream, 0, 0.68, -0.02, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.44, 0.14, 8.3)), busCream, 0, 2.52, -0.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.65, 0.22, 2.1)), busCream, 0, 2.66, 0.9, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.65, 0.22, 2.1)), busCream, 0, 2.66, -1.9, false);
    // Continuous dark tinted passenger glass ribbon + vertical window mullions
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.48, 0.92, 7.55)), busGlass, 0, 1.88, -0.25, false);
    for (let m = -3.4; m <= 3.0; m += 1.28) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.5, 0.94, 0.08)), bumperMat, 0, 1.88, m, false);
    }
    // Sloped front windshield + LED route destination board + twin transit doors
    const busFrontGlass = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.24, 1.26, 0.08)), busGlass, 0, 1.82, 4.24, false);
    busFrontGlass.rotation.x = -0.18;
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.52, 0.22, 0.07)), ledAmber, 0, 2.34, 4.18, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.06, 1.85, 1.1)), busGlass, 1.23, 1.38, 2.0, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.06, 1.85, 1.1)), busGlass, 1.23, 1.38, -0.8, false);
    // Long transit stalk mirrors
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.1)), bumperMat, -1.36, 1.98, 4.12, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.1)), bumperMat, 1.36, 1.98, 4.12, false);

    addWheelArchFlares(1.22, 0.52, 2.85, -2.6, 0.52, bumperMat, 0.09);
    addFrontGrilleAndPlate(2.38, 0.72, 4.34, 0.24, bumperMat, false);
    addRearDiffuserAndExhaust(2.38, 0.6, -4.34, bumperMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.1)), headlightMat, -0.86, 0.82, 4.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.1)), headlightMat, 0.86, 0.82, 4.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.1)), tailLightMat, -0.96, 1.02, -4.33, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.1)), tailLightMat, 0.96, 1.02, -4.33, false);

    addWheel(-1.16, 0.52, 2.85, 0.52, 0.35, true);
    addWheel(1.16, 0.52, 2.85, 0.52, 0.35, true);
    addWheel(-1.16, 0.52, -2.6, 0.52, 0.35, false);
    addWheel(1.16, 0.52, -2.6, 0.52, 0.35, false);
  } else if (def.kind === 'truck_cargo') {
    const truckCab = carPaint(0xb91c1c, 0.28, 0.5, 0.72);
    const truckBox = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.48, metalness: 0.32 }));
    const truckGlass = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.12, metalness: 0.76 }));

    // Sculpted aerodynamic cab-over freight tractor + roof wind fairing
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.3, [
          [0.95, 0.54],
          [3.42, 0.54],
          [3.48, 1.24],
          [3.24, 2.18],
          [1.02, 2.22],
        ])
      ),
      truckCab,
      0,
      0,
      0
    );
    // Roof aero wind deflector
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.12, [
          [1.05, 2.2],
          [2.75, 2.2],
          [1.08, 2.74],
        ])
      ),
      truckCab,
      0,
      0,
      0
    );
    const cabWin = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.14, 0.76, 0.08)), truckGlass, 0, 1.72, 3.36, false);
    cabWin.rotation.x = -0.22;
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.34, 0.68, 1.28)), truckGlass, 0, 1.74, 2.38, false);
    // Corrugated freight cargo box + metallic corner trim + under-chassis fuel tanks
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.42, 2.18, 4.72)), truckBox, 0, 1.72, -1.56);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.46, 0.16, 4.76)), truckCab, 0, 1.7, -1.56, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.46, 0.12, 4.76)), chromeTrimMat, 0, 2.8, -1.56, false);
    for (let rz = -3.6; rz <= 0.4; rz += 0.8) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.45, 2.1, 0.08)), truckBox, 0, 1.72, rz, false);
    }
    // Side diesel tanks + chrome vertical exhaust stack + large mirrors
    const tankGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1.4, 10)).rotateX(Math.PI / 2);
    addPart(bodyPivot, tankGeo, chromeTrimMat, -1.04, 0.56, 0.15, false);
    addPart(bodyPivot, tankGeo, chromeTrimMat, 1.04, 0.56, 0.15, false);
    addPart(bodyPivot, trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 2.1, 10)), chromeTrimMat, 1.12, 1.82, 0.94, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.4, 0.1)), bumperMat, -1.34, 1.76, 3.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.4, 0.1)), bumperMat, 1.34, 1.76, 3.04, false);

    addWheelArchFlares(1.16, 0.52, 2.1, -2.3, 0.52, bumperMat, 0.1);
    addFrontGrilleAndPlate(2.28, 0.98, 3.47, 0.46, bumperMat, true);
    addRearDiffuserAndExhaust(2.38, 0.56, -3.92, bumperMat, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.1)), headlightMat, -0.82, 0.88, 3.45, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.1)), headlightMat, 0.82, 0.88, 3.45, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.18, 0.1)), tailLightMat, -0.82, 0.76, -3.92, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.18, 0.1)), tailLightMat, 0.82, 0.76, -3.92, false);

    addWheel(-1.14, 0.52, 2.1, 0.52, 0.35, true);
    addWheel(1.14, 0.52, 2.1, 0.52, 0.35, true);
    addWheel(-1.14, 0.52, -2.3, 0.52, 0.36, false);
    addWheel(1.14, 0.52, -2.3, 0.52, 0.36, false);
  } else if (def.kind === 'moto_sport') {
    // Ninja Sportbike: Articulated front fork/handlebars, footpegs, folding kickstand & rider mount
    const ninjaGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.28, metalness: 0.65 }));
    const darkFrame = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 }));
    const exhaustMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 }));

    riderMount.position.set(0, 0.86, -0.22);

    // Main frame & engine block
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.44, 1.25)), darkFrame, 0, 0.58, 0.05);
    // Fuel tank & seat
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.28, 0.72)), ninjaGreen, 0, 0.88, 0.22);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.58)), bumperMat, 0, 0.78, -0.28);
    // Rider footpegs
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.1)), exhaustMat, -0.29, 0.42, -0.14, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.1)), exhaustMat, 0.29, 0.42, -0.14, false);

    // Articulated Steerable Front Fork + Cowl + Handlebars
    const steerGroup = new THREE.Group();
    steerGroup.position.set(0, 0.84, 0.64);
    bodyPivot.add(steerGroup);
    handlebarPivot = steerGroup;
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.48, 0.5, 0.56)), ninjaGreen, 0, 0.0, 0.12);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.34, 0.28, 0.28)), glassMat, 0, 0.24, 0.22, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.84, 0.08, 0.1)), bumperMat, 0, 0.12, -0.02, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.1)), ninjaGreen, -0.42, 0.12, -0.02, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.1)), ninjaGreen, 0.42, 0.12, -0.02, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.08, 0.52, 0.1)), exhaustMat, -0.14, -0.22, 0.22, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.08, 0.52, 0.1)), exhaustMat, 0.14, -0.22, 0.22, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.08)), headlightMat, 0, -0.12, 0.44, false);

    // Folding Kickstand
    const stand = new THREE.Group();
    stand.position.set(-0.22, 0.42, -0.18);
    stand.rotation.z = 0.42;
    bodyPivot.add(stand);
    kickstandPivot = stand;
    addPart(stand, trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.06)), darkFrame, 0, -0.2, 0, false);

    // Rear swingarm, exhaust & taillight
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.85)), darkFrame, 0, 0.42, -0.7, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.78)), exhaustMat, 0.28, 0.48, -0.45, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.08)), tailLightMat, 0, 0.82, -0.72, false);

    // Guardabarros delantero, espejos y disco de freno
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.28, 0.07, 0.52)), ninjaGreen, 0, 0.79, 1.05, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.05)), bumperMat, -0.5, 0.16, -0.04, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.05)), bumperMat, 0.5, 0.16, -0.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.07, 0.34, 0.34)), exhaustMat, 0, 0.38, 1.05, false);

    // Front & rear centerline moto wheels
    addWheel(0, 0.38, 1.05, 0.38, 0.22, true);
    addWheel(0, 0.4, -1.02, 0.4, 0.26, false);
  } else if (def.kind === 'moto_police') {
    // Police Interceptor Motorcycle with articulated fork, siren lights, folding kickstand & rider mount
    const policeWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.4 }));
    const policeBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.5 }));
    const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 }));

    riderMount.position.set(0, 0.88, -0.22);

    // Main frame & engine
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.46, 1.3)), bumperMat, 0, 0.6, 0.05);
    // White fuel tank with blue police stripe
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.48, 0.3, 0.75)), policeWhite, 0, 0.9, 0.2);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.08, 0.74)), policeBlue, 0, 0.94, 0.2, false);
    // Rider seat & footpegs
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.4, 0.16, 0.6)), bumperMat, 0, 0.8, -0.26);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.12)), chromeMat, -0.3, 0.44, -0.14, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.12)), chromeMat, 0.3, 0.44, -0.14, false);

    // Steerable Front Fork + Patrol Fairing + Windshield + Handlebars + Strobes
    const steerGroup = new THREE.Group();
    steerGroup.position.set(0, 0.88, 0.64);
    bodyPivot.add(steerGroup);
    handlebarPivot = steerGroup;
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.52, 0.56, 0.64)), policeWhite, 0, 0.0, 0.1);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.44, 0.48, 0.06)), glassMat, 0, 0.37, 0.24, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.86, 0.08, 0.1)), bumperMat, 0, 0.12, 0, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.08, 0.54, 0.1)), chromeMat, -0.16, -0.26, 0.22, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.08, 0.54, 0.1)), chromeMat, 0.16, -0.26, 0.22, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.08)), headlightMat, 0, -0.1, 0.46, false);
    createSirenBar(0.22, 0.2, steerGroup);

    // Folding Kickstand
    const stand = new THREE.Group();
    stand.position.set(-0.24, 0.42, -0.18);
    stand.rotation.z = 0.42;
    bodyPivot.add(stand);
    kickstandPivot = stand;
    addPart(stand, trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.06)), bumperMat, 0, -0.2, 0, false);

    // Rear police saddlebags & radio equipment
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.58)), policeWhite, -0.32, 0.72, -0.65, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.58)), policeWhite, 0.32, 0.72, -0.65, false);
    // Tall rear antenna & taillight
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.04, 1.2, 0.04)), bumperMat, -0.32, 1.32, -0.88, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.08)), tailLightMat, 0, 0.85, -0.85, false);

    // Guardabarros delantero, espejos de patrulla y disco de freno
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.3, 0.07, 0.54)), policeWhite, 0, 0.8, 1.05, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.05)), bumperMat, -0.5, 0.16, -0.04, false);
    addPart(steerGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.05)), bumperMat, 0.5, 0.16, -0.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.07, 0.34, 0.34)), chromeMat, 0, 0.38, 1.05, false);

    addWheel(0, 0.38, 1.05, 0.38, 0.22, true);
    addWheel(0, 0.4, -1.02, 0.4, 0.26, false);
  } else if (def.kind === 'cybertruck') {
    // Cybertruck: auténtico monocasco triangular de acero cepillado con pico único y barras LED
    const steel = carPaint(0xc2c9d1, 0.26, 0.92, 0.3, steelTex);
    const darkTrim = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f1520, roughness: 0.65, metalness: 0.4 }));
    const lightBar = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 2.0,
        roughness: 0.18,
      })
    );
    const rearBar = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xef4444,
        emissiveIntensity: 1.65,
        roughness: 0.22,
      })
    );

    // Lower angular stainless exoskeleton hull + sloped front frunk & rear vault sails
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(
          2.24,
          [
            [-2.74, 0.54],
            [2.72, 0.52],
            [2.78, 1.04],
            [1.64, 1.24],
            [-1.36, 1.26],
            [-2.74, 1.26],
          ],
          0.015
        )
      ),
      steel,
      0,
      0,
      0
    );
    // Iconic triangular sail pillars sloping cleanly from roof peak down to tailgate
    const sailGeo = trackGeo(
      createSideProfileGeo(
        0.12,
        [
          [-2.72, 1.26],
          [-0.65, 1.26],
          [0.12, 1.88],
        ],
        0.008
      )
    );
    addPart(bodyPivot, sailGeo, steel, -1.06, 0, 0, false);
    addPart(bodyPivot, sailGeo, steel, 1.06, 0, 0, false);
    // Matte slatted tonneau vault cover
    const vaultCover = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.02, 0.08, 2.38)), darkTrim, 0, 1.54, -1.48, false);
    vaultCover.rotation.x = 0.25;

    buildCarCabin(2.04, 0.68, 2.15, 1.52, 0.26, 0.34, 0.9, 0.14, steel, darkTrim, true, true, 0.78, 0.32);

    // Heavy angular bumpers, trapezoidal fender flares & lower rock sliders
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.3, 0.26, 0.3)), darkTrim, 0, 0.54, 2.8);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.3, 0.26, 0.28)), darkTrim, 0, 0.56, -2.78);
    addWheelArchFlares(1.13, 0.47, 1.78, -1.78, 0.49, darkTrim, 0.13);
    addSideSkirts(1.14, 0.5, 2.35, darkTrim);
    // Full-width iconic front & rear LED lightbars + rear plate
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.18, 0.08, 0.1)), lightBar, 0, 1.05, 2.77, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.18, 0.08, 0.1)), rearBar, 0, 1.22, -2.75, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.03)), plateMat, 0, 0.86, -2.76, false);

    addWheel(-1.14, 0.47, 1.78, 0.47, 0.37, true);
    addWheel(1.14, 0.47, 1.78, 0.47, 0.37, true);
    addWheel(-1.14, 0.47, -1.78, 0.47, 0.37, false);
    addWheel(1.14, 0.47, -1.78, 0.47, 0.37, false);
  } else if (def.kind === 'tesla_sedan') {
    // Tesla Model S Plaid: berlina fastback ultra fluida con techo panorámico y pinzas rojas
    const pearl = carPaint(0xe2e8f0, 0.18, 0.56, 0.92);
    const teslaDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x161f2c, roughness: 0.44, metalness: 0.5 }));
    const teslaLight = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0f9ff,
        emissive: 0xdbeafe,
        emissiveIntensity: 1.75,
        roughness: 0.18,
      })
    );

    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.04, [
          [-2.4, 0.36],
          [2.38, 0.34],
          [2.44, 0.62],
          [2.12, 0.84],
          [1.06, 0.96],
          [-1.36, 0.98],
          [-2.32, 0.96],
          [-2.44, 0.68],
        ])
      ),
      pearl,
      0,
      0,
      0
    );
    // Clean grille-less nose with subtle lower intake & carbon trunk lip
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.42, 0.14, 0.08)), grilleMat, 0, 0.48, 2.42, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.82, 0.05, 0.14)), teslaDark, 0, 0.99, -2.32, false);
    buildCarCabin(1.86, 0.64, 2.52, 1.24, -0.1, 0.31, 0.68, -0.18, glassMat, teslaDark, true, true, 0.6, 0.62);

    addWheelArchFlares(1.02, 0.4, 1.5, -1.5, 0.4, pearl, 0.07);
    addSideSkirts(1.02, 0.36, 2.04, teslaDark);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.88, 0.14, 0.12)), teslaDark, 0, 0.42, -2.42, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.03)), plateMat, 0, 0.68, -2.44, false);

    // Slim LED headlights + full-width rear bar + glowing charge port
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.1)), teslaLight, -0.68, 0.72, 2.4, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.1)), teslaLight, 0.68, 0.72, 2.4, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.76, 0.08, 0.1)), tailLightMat, 0, 0.84, -2.43, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.1, 0.14)), teslaLight, -1.03, 0.82, -1.78, false);

    addWheel(-1.02, 0.4, 1.5, 0.4, 0.32, true, undefined, true);
    addWheel(1.02, 0.4, 1.5, 0.4, 0.32, true, undefined, true);
    addWheel(-1.02, 0.4, -1.5, 0.4, 0.32, false, undefined, true);
    addWheel(1.02, 0.4, -1.5, 0.4, 0.32, false, undefined, true);
  } else if (def.kind === 'tesla_suv') {
    // Tesla Model X: crossover eléctrico aerodinámico con parabrisas panorámico y línea fastback
    const suvWhite = carPaint(0xeef2f6, 0.2, 0.48, 0.88);
    const suvDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.48, metalness: 0.45 }));

    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.14, [
          [-2.48, 0.46],
          [2.46, 0.45],
          [2.54, 0.84],
          [2.24, 1.12],
          [1.06, 1.24],
          [-1.5, 1.28],
          [-2.4, 1.2],
          [-2.52, 0.84],
        ])
      ),
      suvWhite,
      0,
      0,
      0
    );
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.5, 0.16, 0.08)), grilleMat, 0, 0.6, 2.52, false);
    buildCarCabin(1.98, 0.78, 2.98, 1.62, -0.26, 0.34, 0.96, -0.02, glassMat, suvDark, true, true, 0.52, 0.5);
    // Falcon-wing center roof spine
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.07, 1.9)), suvWhite, 0, 2.02, -0.26, false);

    addWheelArchFlares(1.08, 0.46, 1.58, -1.58, 0.46, suvDark, 0.09);
    addSideSkirts(1.08, 0.48, 2.16, suvDark);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.94, 0.18, 0.12)), suvDark, 0, 0.56, -2.51, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.03)), plateMat, 0, 0.86, -2.52, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.48, 0.09, 0.1)), headlightMat, -0.7, 0.92, 2.48, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.48, 0.09, 0.1)), headlightMat, 0.7, 0.92, 2.48, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.76, 0.1, 0.1)), tailLightMat, 0, 1.06, -2.51, false);

    addWheel(-1.08, 0.46, 1.58, 0.46, 0.34, true, undefined, true);
    addWheel(1.08, 0.46, 1.58, 0.46, 0.34, true, undefined, true);
    addWheel(-1.08, 0.46, -1.58, 0.46, 0.34, false, undefined, true);
    addWheel(1.08, 0.46, -1.58, 0.46, 0.34, false, undefined, true);
  } else if (def.kind === 'lambo') {
    // Lamborghini Aventador SVJ: superdeportivo en cuña agresiva, tomas hex, alerón GT y motor visto
    const lamboYellow = carPaint(0xfacc15, 0.16, 0.64, 0.95);
    const carbon = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262c34,
        roughness: 0.36,
        metalness: 0.65,
        ...(carbonTex ? { map: carbonTex } : {}),
      })
    );

    // Sharp wedge supercar silhouette via side profile extrusion
    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(
          2.1,
          [
            [-2.28, 0.28],
            [2.26, 0.24],
            [2.34, 0.46],
            [1.92, 0.68],
            [0.92, 0.86],
            [-1.18, 0.9],
            [-2.22, 0.92],
            [-2.32, 0.56],
          ],
          0.025
        )
      ),
      lamboYellow,
      0,
      0,
      0
    );
    // Low aggressive glazed cockpit with driver & steering wheel cleanly visible
    buildCarCabin(1.66, 0.52, 1.88, 1.1, 0.04, 0.29, 0.56, -0.08, lamboYellow, carbon, true, false, 0.72, 0.62);
    // Sloped transparent V12 rear engine cover louvers
    const engineDeck = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.16, 0.05, 1.2)), glassMat, 0, 1.04, -1.42, false);
    engineDeck.rotation.x = 0.24;
    for (let lv = 0; lv < 4; lv++) {
      addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.06, 0.035, 0.08)), carbon, 0, 1.16 - lv * 0.06, -1.04 - lv * 0.25, false);
    }
    // Signature deep side aero air scoops + carbon lower splitter + SVJ rear GT wing
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.34, 0.96)), carbon, -1.04, 0.64, -0.62, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.34, 0.96)), carbon, 1.04, 0.64, -0.62, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.14, 0.07, 0.32)), carbon, 0, 0.24, 2.28, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.98, 0.06, 0.34)), carbon, 0, 1.24, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.38)), lamboYellow, -1.0, 1.22, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.22, 0.38)), lamboYellow, 1.0, 1.22, -2.06, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.32, 0.16)), carbon, -0.46, 1.06, -2.04, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.32, 0.16)), carbon, 0.46, 1.06, -2.04, false);

    addWheelArchFlares(1.06, 0.35, 1.42, -1.42, 0.36, lamboYellow, 0.08);
    addSideSkirts(1.06, 0.28, 1.94, carbon);
    addRearDiffuserAndExhaust(2.08, 0.36, -2.31, carbon, true);

    // Sharp Y-style angular front DRLs & aggressive slim rear taillights
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.1)), headlightMat, -0.7, 0.6, 2.26, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.1)), headlightMat, 0.7, 0.6, 2.26, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.78, 0.1, 0.09)), tailLightMat, 0, 0.78, -2.31, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.8, 0.14, 0.06)), grilleMat, 0, 0.62, -2.3, false);

    addWheel(-1.06, 0.34, 1.42, 0.34, 0.34, true, undefined, true);
    addWheel(1.06, 0.34, 1.42, 0.34, 0.34, true, undefined, true);
    addWheel(-1.07, 0.36, -1.42, 0.36, 0.42, false, undefined, true);
    addWheel(1.07, 0.36, -1.42, 0.36, 0.42, false, undefined, true);
  } else if (def.kind === 'ferrari') {
    // Ferrari 488 GTB: berlinetta italiana esculpida, branquias laterales, V8 visible y 4 pilotos redondos
    const rosso = carPaint(0xdc2626, 0.15, 0.64, 0.96);
    const nero = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161d28,
        roughness: 0.38,
        metalness: 0.62,
        ...(carbonTex ? { map: carbonTex } : {}),
      })
    );
    const yellowBadge = carPaint(0xfacc15, 0.2, 0.45, 0.8);

    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.06, [
          [-2.24, 0.3],
          [2.22, 0.28],
          [2.28, 0.54],
          [1.86, 0.74],
          [0.86, 0.88],
          [-1.12, 0.92],
          [-2.14, 0.94],
          [-2.26, 0.6],
        ])
      ),
      rosso,
      0,
      0,
      0
    );
    buildCarCabin(1.66, 0.54, 1.82, 1.12, 0.02, 0.29, 0.58, -0.1, rosso, nero, true, false, 0.66, 0.54);
    // Clear rear engine window showcasing red Ferrari twin-turbo V8 plenum!
    const fDeck = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.12, 0.05, 1.12)), glassMat, 0, 1.02, -1.36, false);
    fDeck.rotation.x = 0.2;
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.76)), rosso, -0.24, 0.9, -1.38, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.76)), rosso, 0.24, 0.9, -1.38, false);
    // Scalloped side turbo air intakes + iconic yellow fender shields
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.82)), nero, -1.02, 0.66, -0.58, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.82)), nero, 1.02, 0.66, -0.58, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.04, 0.12, 0.1)), yellowBadge, -1.04, 0.74, 0.78, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.04, 0.12, 0.1)), yellowBadge, 1.04, 0.74, 0.78, false);
    // Integrated rear lip spoiler + front F1 aero bridge
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.94, 0.07, 0.22)), rosso, 0, 0.98, -2.14, false);

    addWheelArchFlares(1.04, 0.37, 1.38, -1.38, 0.37, rosso, 0.08);
    addSideSkirts(1.04, 0.3, 1.88, nero);
    addFrontGrilleAndPlate(2.04, 0.44, 2.26, 0.18, nero, false);
    addRearDiffuserAndExhaust(2.04, 0.36, -2.26, nero, false);

    // Swept headlights & signature Ferrari round taillights
    const fHeadL = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.08, 0.44)), headlightMat, -0.74, 0.69, 2.02, false);
    fHeadL.rotation.x = 0.22;
    const fHeadR = addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.08, 0.44)), headlightMat, 0.74, 0.69, 2.02, false);
    fHeadR.rotation.x = 0.22;
    const roundTailGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.08, 12)).rotateX(Math.PI / 2);
    for (const tx of [-0.74, 0.74]) {
      addPart(bodyPivot, roundTailGeo, tailLightMat, tx, 0.82, -2.26, false);
    }

    addWheel(-1.04, 0.36, 1.38, 0.36, 0.34, true, undefined, true);
    addWheel(1.04, 0.36, 1.38, 0.36, 0.34, true, undefined, true);
    addWheel(-1.05, 0.38, -1.38, 0.38, 0.42, false, undefined, true);
    addWheel(1.05, 0.38, -1.38, 0.38, 0.42, false, undefined, true);
  } else if (def.kind === 'gtr') {
    // Nissan GT-R R35 Nismo: cupé ancho con tomas NACA, 4 pilotos traseros redondos y alerón carbono
    const gunmetal = carPaint(0x475569, 0.22, 0.72, 0.88);
    const gtrDark = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.4,
        metalness: 0.58,
        ...(carbonTex ? { map: carbonTex } : {}),
      })
    );
    const nismoRed = carPaint(0xef4444, 0.26, 0.45, 0.78);

    addPart(
      bodyPivot,
      trackGeo(
        createSideProfileGeo(2.14, [
          [-2.3, 0.36],
          [2.28, 0.34],
          [2.34, 0.68],
          [2.16, 0.9],
          [0.95, 1.0],
          [-1.24, 1.02],
          [-2.24, 1.0],
          [-2.34, 0.68],
        ])
      ),
      gunmetal,
      0,
      0,
      0
    );
    // Bulged hood with twin NACA air ducts & Nismo red lower accent pinstripe
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.16, 0.06, 1.32)), gunmetal, 0, 1.0, 1.38, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.34)), gtrDark, -0.34, 1.02, 1.48, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.34)), gtrDark, 0.34, 1.02, 1.48, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.18, 0.04, 3.6)), nismoRed, 0, 0.34, 0, false);

    buildCarCabin(1.84, 0.72, 2.06, 1.33, -0.16, 0.3, 0.72, -0.22, gunmetal, gtrDark, true, true, 0.52, 0.5);
    // Carbon GT rear wing + painted endplates
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.98, 0.07, 0.38)), gtrDark, 0, 1.28, -2.08, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.2, 0.42)), gunmetal, -1.0, 1.26, -2.08, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.05, 0.2, 0.42)), gunmetal, 1.0, 1.26, -2.08, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.3, 0.16)), gtrDark, -0.68, 1.11, -2.08, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.3, 0.16)), gtrDark, 0.68, 1.11, -2.08, false);

    addWheelArchFlares(1.08, 0.42, 1.44, -1.44, 0.42, gunmetal, 0.09);
    addSideSkirts(1.08, 0.36, 1.92, gtrDark);
    addFrontGrilleAndPlate(2.12, 0.62, 2.33, 0.3, gtrDark, false);
    addRearDiffuserAndExhaust(2.12, 0.42, -2.33, gtrDark, true);

    // Swept GT-R headlights + iconic 4 round afterburner taillights!
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.36, 0.15, 0.12)), headlightMat, -0.76, 0.76, 2.31, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.36, 0.15, 0.12)), headlightMat, 0.76, 0.76, 2.31, false);
    const gtrTailOuter = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12)).rotateX(Math.PI / 2);
    const gtrTailInner = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12)).rotateX(Math.PI / 2);
    addPart(bodyPivot, gtrTailOuter, tailLightMat, -0.8, 0.85, -2.32, false);
    addPart(bodyPivot, gtrTailInner, tailLightMat, -0.54, 0.85, -2.32, false);
    addPart(bodyPivot, gtrTailInner, tailLightMat, 0.54, 0.85, -2.32, false);
    addPart(bodyPivot, gtrTailOuter, tailLightMat, 0.8, 0.85, -2.32, false);

    addWheel(-1.08, 0.42, 1.44, 0.42, 0.36, true, undefined, true);
    addWheel(1.08, 0.42, 1.44, 0.42, 0.36, true, undefined, true);
    addWheel(-1.08, 0.42, -1.44, 0.42, 0.38, false, undefined, true);
    addWheel(1.08, 0.42, -1.44, 0.42, 0.38, false, undefined, true);
  } else if (def.kind === 'moto_chopper') {
    // Chopper: horquilla larga inclinada, manillar alto y asiento bajo
    const chopperPaint = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.3, metalness: 0.65 }));
    const chrome = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.95 }));
    const chopperDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.5 }));

    riderMount.position.set(0, 0.82, -0.5);
    // Chasis bajo y alargado
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.34, 0.26, 1.7)), chopperDark, 0, 0.5, 0.05);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.4, 0.34, 0.72)), chopperPaint, 0, 0.74, 0.44);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.1, 0.75)), chopperPaint, 0, 0.9, 0.44, false);
    // Asiento mullido y respaldo
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.7)), chopperDark, 0, 0.68, -0.42);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.4, 0.1)), chopperDark, 0, 0.92, -0.82, false);
    // Horquilla inclinada y manillar alto
    const fork = new THREE.Group();
    fork.position.set(0, 0.92, 1.05);
    fork.rotation.x = 0.34;
    bodyPivot.add(fork);
    handlebarPivot = fork;
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.07, 1.4, 0.07)), chrome, -0.15, -0.35, 0.1, false);
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.07, 1.4, 0.07)), chrome, 0.15, -0.35, 0.1, false);
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.08)), chrome, 0, 0.4, 0.12, false);
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.1, 0.34, 0.08)), chopperPaint, -0.44, 0.28, 0.12, false);
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.1, 0.34, 0.08)), chopperPaint, 0.44, 0.28, 0.12, false);
    addPart(fork, trackGeo(new THREE.BoxGeometry(0.3, 0.18, 0.12)), headlightMat, 0, 0.12, 0.34, false);
    // Guardabarros, escapes cromados y faro trasero
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.8)), chopperPaint, 0, 0.72, -0.78, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.1, 1.9)), chrome, -0.26, 0.36, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.1, 1.9)), chrome, 0.26, 0.36, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.08)), tailLightMat, 0, 0.76, -1.16, false);

    addWheel(0, 0.42, 1.62, 0.42, 0.16, true);
    addWheel(0, 0.4, -1.02, 0.4, 0.34, false);
  } else if (def.kind === 'moto_dirt') {
    // Moto de cross: suspensión alta, guardabarros elevados y ruedas de tacos
    const dirtOrange = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.38, metalness: 0.3 }));
    const dirtDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 }));

    riderMount.position.set(0, 1.05, -0.16);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.32, 0.26, 1.15)), dirtDark, 0, 0.68, 0.05);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.74)), dirtOrange, 0, 0.9, 0.22);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.16)), dirtDark, 0, 0.98, 0.62, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.62)), dirtDark, 0, 0.84, -0.3);
    // Guardabarros altos
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.34, 0.08, 0.62)), dirtOrange, 0, 1.18, 0.92, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.34, 0.08, 0.66)), dirtOrange, 0, 0.96, -0.88, false);
    // Manillar, placa y faro
    const steer = new THREE.Group();
    steer.position.set(0, 1.0, 0.68);
    bodyPivot.add(steer);
    handlebarPivot = steer;
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.82, 0.06, 0.08)), dirtDark, 0, 0.3, 0, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.08, 0.5, 0.08)), dirtDark, -0.14, 0.02, 0.18, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.08, 0.5, 0.08)), dirtDark, 0.14, 0.02, 0.18, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.06)), dirtOrange, 0, 0.1, 0.3, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.26, 0.14, 0.1)), headlightMat, 0, -0.12, 0.32, false);
    // Escape elevado y estriberas
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.09, 0.09, 1.0)), tireMat, 0.26, 0.82, -0.42, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.12)), dirtDark, -0.3, 0.5, -0.15, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.12)), dirtDark, 0.3, 0.5, -0.15, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.07, 0.07)), tailLightMat, 0, 0.84, -0.98, false);

    addWheel(0, 0.46, 0.95, 0.46, 0.16, true);
    addWheel(0, 0.46, -0.92, 0.46, 0.2, false);
    // Tacos de las ruedas de cross
    [0.95, -0.92].forEach((z) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(
          bodyPivot,
          trackGeo(new THREE.BoxGeometry(0.2, 0.07, 0.09)),
          tireMat,
          0,
          0.46 + Math.sin(a) * 0.47,
          z + Math.cos(a) * 0.47,
          false
        );
      }
    });
  } else if (def.kind === 'moto_cruiser') {
    // Cruiser: parabrisas, alforjas y plataformas
    const cruiserBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.28, metalness: 0.7 }));
    const cruiserChrome = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.16, metalness: 0.92 }));
    const cruiserDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.4 }));

    riderMount.position.set(0, 0.8, -0.18);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.34, 1.5)), cruiserDark, 0, 0.55, 0.05);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.52, 0.32, 0.8)), cruiserBlue, 0, 0.82, 0.32);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.54, 0.09, 0.82)), cruiserChrome, 0, 0.99, 0.32, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.5, 0.16, 0.72)), cruiserDark, 0, 0.7, -0.42);
    // Alforjas y respaldo
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.36, 0.66)), cruiserBlue, -0.36, 0.62, -0.72);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.36, 0.66)), cruiserBlue, 0.36, 0.62, -0.72);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.1)), cruiserDark, 0, 0.96, -1.0, false);
    // Horquilla, manillar y parabrisas
    const steer = new THREE.Group();
    steer.position.set(0, 0.92, 0.82);
    bodyPivot.add(steer);
    handlebarPivot = steer;
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.88, 0.06, 0.08)), cruiserChrome, 0, 0.26, 0, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.08)), cruiserChrome, -0.16, 0, 0.16, false);
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.08)), cruiserChrome, 0.16, 0, 0.16, false);
    const screen = addPart(steer, trackGeo(new THREE.BoxGeometry(0.62, 0.5, 0.04)), glassMat, 0, 0.52, 0.24, false);
    screen.rotation.x = -0.22;
    addPart(steer, trackGeo(new THREE.BoxGeometry(0.34, 0.16, 0.1)), headlightMat, 0, 0.06, 0.34, false);
    // Plataformas y escapes
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.3, 0.06, 0.34)), cruiserChrome, -0.36, 0.4, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.3, 0.06, 0.34)), cruiserChrome, 0.36, 0.4, -0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.12, 1.5)), cruiserChrome, -0.28, 0.34, -0.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.12, 1.5)), cruiserChrome, 0.28, 0.34, -0.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.3, 0.08, 0.08)), tailLightMat, 0, 0.72, -1.04, false);

    addWheel(0, 0.4, 1.15, 0.4, 0.18, true);
    addWheel(0, 0.42, -1.0, 0.42, 0.32, false);
  } else if (def.kind === 'police_heli') {
    const heliNavy = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.34, metalness: 0.58 }));
    const heliWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.4 }));
    const bladeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }));

    riderMount.position.set(0, 1.18, 0.92);

    // Landing skids
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.12, 0.12, 4.4)), bumperMat, -1.12, 0.12, 0.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.12, 0.12, 4.4)), bumperMat, 1.12, 0.12, 0.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.65, 0.1)), bumperMat, -1.04, 0.44, 1.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.65, 0.1)), bumperMat, 1.04, 0.44, 1.2, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.65, 0.1)), bumperMat, -1.04, 0.44, -0.9, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.1, 0.65, 0.1)), bumperMat, 1.04, 0.44, -0.9, false);

    // Cabin & canopy
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.05, 1.48, 3.6)), heliNavy, 0, 1.42, 0.2);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.12, 0.45, 2.8)), heliWhite, 0, 1.12, 0.1);
    const heliGlass = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.1,
        metalness: 0.75,
        transparent: true,
        opacity: 0.42,
      })
    );
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.88, 1.08, 1.7)), heliGlass, 0, 1.56, 1.65, false);
    // Engine housing + twin side pods + nose cannons
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.28, 0.68, 2.5)), heliNavy, 0, 2.42, -0.15);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.22, 1.45)), bumperMat, -1.18, 1.1, 1.35, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.22, 0.22, 1.45)), bumperMat, 1.18, 1.1, 1.35, false);
    // Tail boom & vertical fin
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.56, 0.56, 4.4)), heliNavy, 0, 1.85, -3.55);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.16, 1.45, 0.72)), heliWhite, 0, 2.38, -5.45);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(2.1, 0.12, 0.52)), heliNavy, 0, 1.9, -4.65);

    // Main rotor
    const mRotor = new THREE.Group();
    mRotor.position.set(0, 2.9, -0.1);
    bodyPivot.add(mRotor);
    mainRotor = mRotor;
    addPart(mRotor, trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.35, 8)), rimMat, 0, -0.05, 0, false);
    addPart(mRotor, trackGeo(new THREE.BoxGeometry(8.6, 0.06, 0.28)), bladeMat, 0, 0.08, 0, false);
    addPart(mRotor, trackGeo(new THREE.BoxGeometry(0.28, 0.06, 8.6)), bladeMat, 0, 0.08, 0, false);

    // Tail rotor
    const tRotor = new THREE.Group();
    tRotor.position.set(0.22, 2.45, -5.55);
    bodyPivot.add(tRotor);
    tailRotor = tRotor;
    addPart(tRotor, trackGeo(new THREE.BoxGeometry(0.06, 1.4, 0.16)), bladeMat, 0, 0, 0, false);
    addPart(tRotor, trackGeo(new THREE.BoxGeometry(0.06, 0.16, 1.4)), bladeMat, 0, 0, 0, false);

    createSirenBar(0.74, 1.4);
  } else {
    // 'police_plane' — Police Interceptor Plane with openable canopy, cockpit interior, control surfaces & retractable gear
    const planeWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.45 }));
    const planeNavy = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.5 }));
    const wingDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.55 }));
    const canopyGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.1,
        metalness: 0.8,
        transparent: true,
        opacity: 0.44,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.18,
      })
    );
    const cockpitHudMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
    );

    riderMount.position.set(0, 1.24, 0.44);

    // Main fuselage (cockpit recess sculpted with front nose, rear spine, left/right coaming walls)
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.38, 0.82, 6.2)), planeWhite, 0, 1.04, 0);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.44, 0.42, 5.4)), planeNavy, 0, 1.05, -0.1);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.38, 0.48, 2.2)), planeWhite, 0, 1.68, -1.65);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.38, 0.44, 1.45)), planeWhite, 0, 1.66, 2.22);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.44, 2.1)), planeWhite, -0.6, 1.66, 0.55);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.18, 0.44, 2.1)), planeWhite, 0.6, 1.66, 0.55);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(1.06, 0.85, 1.2)), wingDark, 0, 1.22, 3.35);

    // Pilot Seat, Throttle, Control Stick & HUD Glass inside Cockpit
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.62, 0.68, 0.18)), wingDark, 0, 1.72, 0.1, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.08, 0.36, 0.08)), bumperMat, 0, 1.56, 0.92, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.24)), wingDark, -0.42, 1.64, 0.85, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.05)), cockpitHudMat, 0, 1.98, 1.42, false);

    // Hinged Cockpit Canopy (opens upward during parked / boarding / dismounting!)
    const canopy = new THREE.Group();
    canopy.position.set(0, 1.88, -0.45);
    canopy.rotation.x = -0.78; // parked open
    bodyPivot.add(canopy);
    canopyPivot = canopy;
    addPart(canopy, trackGeo(new THREE.BoxGeometry(1.04, 0.64, 2.1)), canopyGlassMat, 0, 0.24, 1.05, false);
    addPart(canopy, trackGeo(new THREE.BoxGeometry(1.1, 0.12, 2.16)), wingDark, 0, -0.02, 1.05, false);
    addPart(canopy, trackGeo(new THREE.BoxGeometry(1.08, 0.08, 0.12)), planeNavy, 0, 0.56, 1.05, false);

    // Main swept wings + twin wing cannons
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(9.6, 0.16, 1.95)), planeWhite, 0, 1.22, 0.25);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(8.2, 0.18, 0.42)), planeNavy, 0, 1.24, -0.45);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.2, 1.5)), bumperMat, -2.55, 1.04, 1.05, false);
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.2, 0.2, 1.5)), bumperMat, 2.55, 1.04, 1.05, false);

    // Articulated Wing Ailerons
    const ailL = new THREE.Group();
    ailL.position.set(-3.4, 1.22, -0.68);
    bodyPivot.add(ailL);
    aileronLeft = ailL;
    addPart(ailL, trackGeo(new THREE.BoxGeometry(2.4, 0.1, 0.36)), planeNavy, 0, 0, -0.18, false);

    const ailR = new THREE.Group();
    ailR.position.set(3.4, 1.22, -0.68);
    bodyPivot.add(ailR);
    aileronRight = ailR;
    addPart(ailR, trackGeo(new THREE.BoxGeometry(2.4, 0.1, 0.36)), planeNavy, 0, 0, -0.18, false);

    // Tail stabilizers & articulated Elevator + Rudder
    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(3.4, 0.14, 0.72)), planeNavy, 0, 1.48, -2.65);
    const elev = new THREE.Group();
    elev.position.set(0, 1.48, -3.02);
    bodyPivot.add(elev);
    elevatorPivot = elev;
    addPart(elev, trackGeo(new THREE.BoxGeometry(3.2, 0.1, 0.34)), planeWhite, 0, 0, -0.16, false);

    addPart(bodyPivot, trackGeo(new THREE.BoxGeometry(0.16, 1.55, 0.75)), planeNavy, 0, 2.25, -2.56);
    const rud = new THREE.Group();
    rud.position.set(0, 2.25, -2.95);
    bodyPivot.add(rud);
    rudderPivot = rud;
    addPart(rud, trackGeo(new THREE.BoxGeometry(0.14, 1.42, 0.42)), planeWhite, 0, 0, -0.2, false);

    // Retractable Landing Gear Group
    const gear = new THREE.Group();
    bodyPivot.add(gear);
    gearGroup = gear;
    addPart(gear, trackGeo(new THREE.BoxGeometry(0.12, 0.65, 0.12)), bumperMat, -1.25, 0.62, 0.85, false);
    addPart(gear, trackGeo(new THREE.BoxGeometry(0.12, 0.65, 0.12)), bumperMat, 1.25, 0.62, 0.85, false);
    addPart(gear, trackGeo(new THREE.BoxGeometry(0.12, 0.58, 0.12)), bumperMat, 0, 0.58, -2.35, false);

    addWheel(-1.25, 0.3, 0.85, 0.3, 0.22, false, gear);
    addWheel(1.25, 0.3, 0.85, 0.3, 0.22, false, gear);
    addWheel(0, 0.28, -2.35, 0.28, 0.2, false, gear);

    // Nose propeller
    const propPivot = new THREE.Group();
    propPivot.position.set(0, 1.22, 4.05);
    bodyPivot.add(propPivot);
    propeller = propPivot;
    addPart(propPivot, trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 8)), rimMat, 0, 0, 0, false);
    addPart(propPivot, trackGeo(new THREE.BoxGeometry(2.5, 0.18, 0.06)), wingDark, 0, 0, 0.08, false);
    addPart(propPivot, trackGeo(new THREE.BoxGeometry(0.18, 2.5, 0.06)), wingDark, 0, 0, 0.08, false);

    createSirenBar(1.88, -0.95);
  }

  // Optimización GPU: fusionar todas las mallas estáticas directas de bodyPivot por material
  // Reduce cada coche de ~55-75 draw calls a ~7-10 draw calls manteniendo pivotes articulados y raycast intactos.
  const staticChildren: THREE.Mesh[] = [];
  for (let i = 0; i < bodyPivot.children.length; i++) {
    const ch = bodyPivot.children[i] as THREE.Mesh;
    if (ch.isMesh && ch.children.length === 0 && !Array.isArray(ch.material)) {
      staticChildren.push(ch);
    }
  }
  if (staticChildren.length > 0) {
    interface MergeBucket {
      mat: THREE.Material;
      isHit: boolean;
      casts: boolean;
      geos: THREE.BufferGeometry[];
    }
    const buckets = new Map<string, MergeBucket>();
    const matIds = new Map<THREE.Material, number>();
    let nextMatId = 1;
    const removedSet = new Set<THREE.Mesh>();

    for (let i = 0; i < staticChildren.length; i++) {
      const m = staticChildren[i];
      const mat = m.material as THREE.Material;
      let mid = matIds.get(mat);
      if (mid === undefined) {
        mid = nextMatId++;
        matIds.set(mat, mid);
      }
      const isHit = hitMeshSet.has(m);
      const key = `${mid}_${isHit ? 1 : 0}_${m.castShadow ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { mat, isHit, casts: m.castShadow, geos: [] };
        buckets.set(key, bucket);
      }
      m.updateMatrix();
      bucket.geos.push(normalizeVehicleGeo(m.geometry, m.matrix));
      bodyPivot.remove(m);
      removedSet.add(m);
    }

    // Reconstruir hitMeshes conservando los de sub-grupos articulados y agregando los fusionados
    const nextHitMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < hitMeshes.length; i++) {
      if (!removedSet.has(hitMeshes[i])) nextHitMeshes.push(hitMeshes[i]);
    }
    hitMeshes.length = 0;
    for (let i = 0; i < nextHitMeshes.length; i++) hitMeshes.push(nextHitMeshes[i]);

    buckets.forEach((b) => {
      const mergedGeo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      if (b.geos.length > 1) {
        for (let i = 0; i < b.geos.length; i++) b.geos[i].dispose();
      }
      if (!mergedGeo) return;
      localGeos.add(mergedGeo);
      const mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
      mergedMesh.castShadow = b.casts;
      mergedMesh.receiveShadow = true;
      mergedMesh.userData.vehicleId = id;
      mergedMesh.matrixAutoUpdate = false;
      mergedMesh.updateMatrix();
      bodyPivot.add(mergedMesh);
      if (b.isHit) hitMeshes.push(mergedMesh);
    });
  }

  // Liberar geometrías temporales no referenciadas y registrar solo las activas en `geometries`
  const liveGeos = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) liveGeos.add(mesh.geometry);
  });
  localGeos.forEach((g) => {
    if (liveGeos.has(g)) {
      geometries.push(g);
    } else {
      g.dispose();
    }
  });

  if (!cabinSeatsConfigured) {
    if (spec.isMoto) {
      if (seatMounts[1]) {
        seatMounts[1].position.set(
          0,
          riderMount.position.y + 0.08,
          riderMount.position.z - 0.56
        );
      }
    } else if (def.kind === 'police_heli') {
      riderMount.position.set(0.38, 1.18, 0.92);
      if (seatMounts[1]) seatMounts[1].position.set(-0.38, 1.18, 0.92);
      if (seatMounts[2]) seatMounts[2].position.set(0.46, 1.12, -0.04);
      if (seatMounts[3]) seatMounts[3].position.set(-0.46, 1.12, -0.04);
    } else if (def.kind === 'police_plane') {
      if (seatMounts[1]) seatMounts[1].position.set(0, 1.28, -0.34);
    } else if (def.kind === 'bus_city') {
      riderMount.position.set(0.64, 1.45, 2.55);
      if (seatMounts[1]) seatMounts[1].position.set(-0.64, 1.45, 1.75);
      if (seatMounts[2]) seatMounts[2].position.set(0.64, 1.45, 0.35);
      if (seatMounts[3]) seatMounts[3].position.set(-0.64, 1.45, 0.35);
    } else if (def.kind === 'truck_cargo') {
      riderMount.position.set(0.44, 1.42, 1.55);
      if (seatMounts[1]) seatMounts[1].position.set(-0.44, 1.42, 1.55);
    }
  }

  const seatOccupants: Array<VehicleSeatOccupant | null> = Array.from(
    { length: seatCount },
    () => null
  );

  const materialSnapshots = collectMaterials();

  return {
    id,
    kind: def.kind,
    group: root,
    bodyPivot,
    riderMount,
    seatMounts,
    seatSides,
    seatOccupants,
    wheels,
    frontWheelSteerPivots,
    steeringWheelPivot,
    handlebarPivot,
    kickstandPivot,
    canopyPivot,
    aileronLeft,
    aileronRight,
    elevatorPivot,
    rudderPivot,
    gearGroup,
    mainRotor,
    tailRotor,
    propeller,
    sirenRedMat,
    sirenBlueMat,
    hitMeshes,
    spawnPos: new THREE.Vector3(def.x, groundY, def.z),
    spawnYaw: def.yaw,
    pos: new THREE.Vector3(def.x, groundY, def.z),
    vel: new THREE.Vector3(),
    yaw: def.yaw,
    pitch: 0,
    roll: 0,
    forwardSpeed: 0,
    latSpeed: 0,
    steerAngle: 0,
    camOrbitYaw: 0,
    camOrbitPitch: 0,
    camIdleTimer: 0,
    mountProgress: 0,
    mountTarget: 0,
    boardingSide: 1,
    suspensionDip: 0,
    suspensionVel: 0,
    ramCooldowns: new Map<number, number>(),
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    occupiedByPlayer: false,
    occupiedByBotId: null,
    sirenActive: def.kind === 'police_car' || def.kind === 'swat_van' || def.kind === 'moto_police',
    destroyed: false,
    respawnTimer: 0,
    fireCooldown: 0,
    engineOn: false,
    ignitionCranking: false,
    ignitionNeedle: 0,
    ignitionCrankTime: 0,
    ignitionLastResult: 'idle',
    ignitionResultTimer: 0,
    fuel: spec.fuelCapacity * (0.6 + Math.random() * 0.4),
    damageStage: 0,
    burnTimer: 0,
    smokeTimer: 0,
    fireTimer: 0,
    charging: false,
    resting: false,
    materialSnapshots,
  };
}
