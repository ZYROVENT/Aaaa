import * as THREE from 'three';
import { TextureBank } from './textures';
import { VehicleSpawnDef } from './vehicles';
import { HeistCategory } from './types';
import type { BreakableWindow, BuildingElevator, DestructibleProp, ElevatorFloorDef, JewelryCase } from './arena';
import {
  BatchCollider,
  BuildingBatcher,
  instantiateCompiledBuilding,
} from './buildingBatcher';
import {
  buildFourBlockCentralPark,
  buildUpgradedGuarida,
  buildUpgradedPoliceHQ,
  CityMaterials,
  createDestructiblePropSpawner,
} from './cityProps';
import {
  buildArmoredConvoyHeist,
  buildHeistSpotProp,
  buildMilitaryBase,
  buildTechPharmacyStore,
  buildUpgradedBankExtras,
  buildUpgradedCasino,
  buildUpgradedGasStation,
  buildUpgradedJewelry,
  buildUpgradedMuseum,
  buildUpgradedPortCustoms,
  buildUpgradedSouthTerminalOffice,
  buildUpgradedSupermarket,
  buildUpgradedWarehouse,
  HeistBuildingMaterials,
  resetHeistCounters,
  spawnBreakableWindow,
} from './heistBuildings';

export interface HeistSpot {
  id: string;
  name: string;
  category: HeistCategory;
  pos: THREE.Vector3;
  radius: number;
  reward: number;
  robDuration: number;
  progress: number;
  cooldown: number;
  alertTimer: number;
  isRobbed: boolean;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  beaconMesh: THREE.Mesh;
  lootGroup?: THREE.Object3D;
  isStealableItem?: boolean;
}

export interface LobbySafeRig {
  heistId: string;
  doorPivot: THREE.Group;
  dialMesh: THREE.Mesh;
  handleGroup: THREE.Group;
  lootGroup: THREE.Group;
}

export interface CityBuildContext {
  group: THREE.Group;
  raycastMeshes: THREE.Mesh[];
  ctSpawns: THREE.Vector3[];
  tSpawns: THREE.Vector3[];
  waypoints: THREE.Vector3[];
  heistSpots: HeistSpot[];
  vehicleSpawns: VehicleSpawnDef[];
  /** Registra un hueco en el firme para poder bajar a un sótano. */
  addBasementHole: (minX: number, minZ: number, maxX: number, maxZ: number) => void;
  addRampSurface?: (r: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    cx: number;
    cz: number;
    halfW: number;
    halfD: number;
    rotY: number;
    startY: number;
    endY: number;
    axis: 'x' | 'z';
    isStairs?: boolean;
  }) => void;
  addBoxCollider?: (c: BatchCollider) => void;
  addJewelryCase?: (jc: JewelryCase) => void;
  addBreakableWindow?: (w: BreakableWindow) => void;
  addDestructibleProp?: (prop: DestructibleProp) => void;
  addElevator?: (elev: BuildingElevator) => void;
  setLobbySafeRig?: (rig: LobbySafeRig) => void;
  addAnimatedRotor?: (obj: THREE.Object3D) => void;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  addSolidBox: (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean
  ) => THREE.Mesh;
  addWall: (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean
  ) => void;
  buildRamp: (
    cx: number,
    cz: number,
    w: number,
    d: number,
    startY: number,
    endY: number,
    axis: 'x' | 'z',
    deckMat: THREE.Material,
    trimMat: THREE.Material,
    castShadow: boolean
  ) => void;
  buildExplosiveTnt: (
    id: number,
    x: number,
    z: number,
    tntTex: THREE.Texture,
    castShadow: boolean,
    explicitY?: number
  ) => void;
  buildPickup: (
    id: number,
    x: number,
    groundY: number,
    z: number,
    type: 'health' | 'ammo'
  ) => void;
  groundHeightAt: (x: number, z: number, actorFeetY?: number) => number;
}

export function buildJusticeCity(
  ctx: CityBuildContext,
  textures: TextureBank,
  enableShadows: boolean
): void {
  resetHeistCounters();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ctx.materials.push(m);
    return m;
  };

  const addColBox = (cx: number, cy: number, cz: number, w: number, h: number, d: number) => {
    ctx.addBoxCollider?.({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy - h / 2,
      maxY: cy + h / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  };

  // 1. Dynamic camera-centered sky dome is managed by FpsGameEngine.celestialGroup

  // Materials
  const asphaltTex = textures.asphaltAlbedo.clone();
  asphaltTex.repeat.set(92, 92);
  asphaltTex.needsUpdate = true;

  const concreteTex = textures.concreteAlbedo.clone();
  concreteTex.repeat.set(86, 86);
  concreteTex.needsUpdate = true;

  const grassTex = textures.voxelGrassAlbedo.clone();
  grassTex.repeat.set(150, 150);
  grassTex.needsUpdate = true;

  const groundGrassMat = trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 }));
  const citySlabMat = trackMat(new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.05 }));
  const roadMat = trackMat(new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0x262d38, roughness: 0.84, metalness: 0.08 }));
  const stripeYellowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const stripeWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.marbleAlbedo, roughness: 0.45, metalness: 0.12 }));
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.redBrickAlbedo,
      bumpMap: textures.brickBump,
      bumpScale: 0.035,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.65 }));
  darkMetalMat.name = 'metal';
  const towerGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      roughness: 0.18,
      metalness: 0.82,
    })
  );
  towerGlassMat.name = 'glass';
  const curtainWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.curtainWallAlbedo,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.16,
      roughness: 0.2,
      metalness: 0.78,
    })
  );
  curtainWallMat.name = 'glass';
  const stoneAshlarMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneAshlarAlbedo,
      bumpMap: textures.brickBump,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.05,
    })
  );
  const buildingConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteAlbedo,
      bumpMap: textures.concreteBump,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  const terracottaMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.terracottaRoofAlbedo, roughness: 0.76, metalness: 0.06 }));
  const drywallMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.drywallInteriorAlbedo, roughness: 0.92, metalness: 0.02 }));
  const ceramicMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.ceramicTileAlbedo, roughness: 0.34, metalness: 0.08 }));
  const carpetMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.carpetPlushAlbedo, roughness: 0.95, metalness: 0.02 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.brassGoldAlbedo, roughness: 0.24, metalness: 0.86 }));
  brassMat.name = 'metal';

  const policeBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.35 }));
  const robberRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.25 }));
  const casinoPurpleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.3,
      roughness: 0.36,
      metalness: 0.45,
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.48,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const cyanNeonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );
  const containerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.containerAlbedo, roughness: 0.58, metalness: 0.45 }));
  containerMat.name = 'metal';
  const crateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.crateWoodAlbedo, roughness: 0.82, metalness: 0.05 }));
  crateMat.name = 'wood';
  const hazardMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.hazardAlbedo, roughness: 0.52, metalness: 0.25 }));
  const stuccoMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stuccoWallAlbedo, roughness: 0.86, metalness: 0.03 }));
  const facadeTileMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.facadeTileAlbedo, roughness: 0.52, metalness: 0.35 }));
  const roofShingleMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.roofShingleAlbedo, roughness: 0.84, metalness: 0.05 }));
  const corrugatedMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.corrugatedMetalAlbedo, roughness: 0.54, metalness: 0.58 }));
  corrugatedMat.name = 'metal';
  const woodPlankMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankAlbedo,
      bumpMap: textures.woodPlankBump,
      bumpScale: 0.025,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  woodPlankMat.name = 'wood';
  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.darkWoodAlbedo,
      bumpMap: textures.woodPlankBump,
      bumpScale: 0.02,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  darkWoodMat.name = 'wood';
  const clapboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.clapboardSidingAlbedo,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const wallpaperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.wallpaperInteriorAlbedo,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const modernDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.modernFacadeDarkAlbedo,
      roughness: 0.44,
      metalness: 0.36,
    })
  );
  modernDarkMat.name = 'metal';
  const artDecoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.artDecoStoneAlbedo,
      bumpMap: textures.brickBump,
      bumpScale: 0.02,
      roughness: 0.66,
      metalness: 0.14,
    })
  );
  const spanishPlasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.spanishPlasterAlbedo,
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const kitchenBacksplashMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.kitchenBacksplashAlbedo,
      roughness: 0.24,
      metalness: 0.12,
    })
  );
  const sofaSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b556e,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const sofaWarmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9c4f3b,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const applianceSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd1d9e2,
      roughness: 0.24,
      metalness: 0.82,
    })
  );
  applianceSteelMat.name = 'metal';
  const bedLinenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.94,
      metalness: 0.01,
    })
  );
  const bedBlanketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const tvScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.52,
      roughness: 0.14,
      metalness: 0.35,
    })
  );
  tvScreenMat.name = 'glass';
  const rustMetalMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.rustMetalAlbedo, roughness: 0.72, metalness: 0.42 }));
  rustMetalMat.name = 'metal';
  const winLitMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.windowLitAlbedo,
      emissive: 0xfde68a,
      emissiveIntensity: 0.32,
      roughness: 0.25,
      metalness: 0.15,
    })
  );
  winLitMat.name = 'glass';
  const winDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.windowDarkAlbedo,
      roughness: 0.22,
      metalness: 0.65,
    })
  );
  winDarkMat.name = 'glass';
  const interiorLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  const awningRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.75, metalness: 0.08 }));
  const awningBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.75, metalness: 0.08 }));

  // Hueco del firme en el ala sureste del banco para bajar al sótano sin obstruir el vestíbulo
  const bankStairHole = { x0: -46.0, x1: -35.0, z0: -21.2, z1: -17.8 };
  ctx.addBasementHole(bankStairHole.x0, bankStairHole.z0, bankStairHole.x1, bankStairHole.z1);

  // Suelo de ciudad dividido en losas de 100x100 m (radio ~70.7 m <= 120 m) para que el frustum culling
  // oculte automáticamente el suelo detrás del jugador y más allá de la niebla, evitando overdraw.
  const tileSize = 100;
  const tilePlaneGeo = trackGeo(new THREE.PlaneGeometry(tileSize, tileSize));
  for (let tx = -400; tx < 400; tx += tileSize) {
    for (let tz = -400; tz < 400; tz += tileSize) {
      const x0 = tx;
      const x1 = tx + tileSize;
      const z0 = tz;
      const z1 = tz + tileSize;
      const hasHole =
        bankStairHole.x0 >= x0 &&
        bankStairHole.x1 <= x1 &&
        bankStairHole.z0 >= z0 &&
        bankStairHole.z1 <= z1;

      if (hasHole) {
        const tileShape = new THREE.Shape();
        tileShape.moveTo(x0, -z0);
        tileShape.lineTo(x1, -z0);
        tileShape.lineTo(x1, -z1);
        tileShape.lineTo(x0, -z1);
        tileShape.closePath();

        const holePath = new THREE.Path();
        holePath.moveTo(bankStairHole.x0, -bankStairHole.z0);
        holePath.lineTo(bankStairHole.x1, -bankStairHole.z0);
        holePath.lineTo(bankStairHole.x1, -bankStairHole.z1);
        holePath.lineTo(bankStairHole.x0, -bankStairHole.z1);
        holePath.closePath();
        tileShape.holes.push(holePath);

        const holeGeo = trackGeo(new THREE.ShapeGeometry(tileShape));
        const posAttr = holeGeo.getAttribute('position');
        const uvAttr = holeGeo.getAttribute('uv');
        for (let i = 0; i < posAttr.count; i++) {
          uvAttr.setXY(i, posAttr.getX(i) / 800 + 0.5, posAttr.getY(i) / 800 + 0.5);
        }
        uvAttr.needsUpdate = true;

        const holeTile = new THREE.Mesh(holeGeo, citySlabMat);
        holeTile.rotation.x = -Math.PI / 2;
        holeTile.position.y = 0;
        holeTile.receiveShadow = enableShadows;
        ctx.group.add(holeTile);
        ctx.raycastMeshes.push(holeTile);
      } else {
        const tile = new THREE.Mesh(tilePlaneGeo, citySlabMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(tx + tileSize / 2, 0, tz + tileSize / 2);
        tile.receiveShadow = enableShadows;
        ctx.group.add(tile);
        ctx.raycastMeshes.push(tile);
      }
    }
  }

  // Borde exterior verde en 4 franjas (sin dibujar debajo de los 800x800 m de la ciudad)
  const addOuterBorder = (cx: number, cz: number, w: number, d: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), groundGrassMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, -0.04, cz);
    ctx.group.add(m);
  };
  addOuterBorder(0, -675, 1900, 550);
  addOuterBorder(0, 675, 1900, 550);
  addOuterBorder(-675, 0, 550, 800);
  addOuterBorder(675, 0, 550, 800);

  // Extra shared urban & park materials (declared up-front for destructible props & landmarks)
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.88 }));
  const leafMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f6b18, roughness: 0.9 }));
  const bushMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c8c2b, roughness: 0.92 }));
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.sidewalkTileAlbedo, roughness: 0.9, metalness: 0.03 }));
  const curbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x707b8c, roughness: 0.88, metalness: 0.04 }));
  const parkGrassMat = trackMat(new THREE.MeshStandardMaterial({ map: grassTex, color: 0x9fe07d, roughness: 0.96 }));
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2c7fa6, emissive: 0x0c4a6e, emissiveIntensity: 0.25, roughness: 0.12, metalness: 0.42 })
  );
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4a3a, roughness: 0.82, metalness: 0.06 }));
  const lampGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff1c1 }));
  const redLampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  const greenLampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const flowerMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.8 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.8 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.8 })),
  ];

  // 2. Single-Source-of-Truth Road Grid & Airport Runway (cleanly routing around the 4-Block Central Park)
  // 4-Block Central Park occupies X ∈ [-140, -15], Z ∈ [+15, +112] — ZERO roads cut through it!
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const roadStrips: Array<[number, number, number, number]> = [];
  const roadRects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const addRoadStrip = (cx: number, cz: number, w: number, d: number) => {
    roadStrips.push([cx, cz, w, d]);
    roadRects.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };
  const isOnAnyRoad = (x: number, z: number, pad = 0): boolean => {
    for (let i = 0; i < roadRects.length; i++) {
      const r = roadRects[i];
      if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
        return true;
      }
    }
    return false;
  };
  const isInCentralPark = (x: number, z: number, pad = 0): boolean =>
    x >= -140 - pad && x <= -15 + pad && z >= 15 - pad && z <= 112 + pad;

  // Main North-South Boulevard (X = 0, 26m wide, completely open from -350 to +350!)
  addRoadStrip(0, 0, 26, 700);
  // Main West-East Boulevard (Z = 0, 26m wide) — meets Airport Runway cleanly at X = +180, resumes East of Taxiway
  addRoadStrip(-86, 0, 528, 26); // X ∈ [-350, +178]
  addRoadStrip(309, 0, 82, 26);  // X ∈ [+268, +350]
  // North Midtown Cross Street (Z = -56, 18m wide)
  addRoadStrip(-98, -56, 504, 18); // X ∈ [-350, +154]
  // South Midtown Cross Street (Z = +56, 18m wide) — split cleanly around 4-Block Central Park!
  addRoadStrip(-246, 56, 208, 18); // X ∈ [-350, -142]
  addRoadStrip(70.5, 56, 167, 18); // X ∈ [-13, +154]
  // Outer Ring Boulevards (Z = -124, +124, 20m wide), split around Airport Runway
  addRoadStrip(-98, -124, 504, 20);
  addRoadStrip(309, -124, 82, 20);
  addRoadStrip(-98, 124, 504, 20);
  addRoadStrip(309, 124, 82, 20);
  // Parallel North-South Avenues (X = -152, -74, +74, +144)
  addRoadStrip(-152, 0, 20, 700);
  // X = -74 stops cleanly at North & South perimeter of 4-Block Central Park!
  addRoadStrip(-74, -168.5, 18, 363); // Z ∈ [-350, +13]
  addRoadStrip(-74, 232, 18, 236);    // Z ∈ [+114, +350]
  addRoadStrip(74, 0, 18, 700);
  addRoadStrip(144, 0, 20, 700);
  // Outer Avenues (West / East districts)
  addRoadStrip(-260, 0, 18, 700);
  addRoadStrip(300, 0, 18, 700);
  // Outer Perimeter Ring Road (square at ±340)
  addRoadStrip(-340, 0, 20, 700);
  addRoadStrip(340, 0, 20, 700);
  addRoadStrip(0, -340, 700, 20);
  addRoadStrip(0, 340, 700, 20);

  // Grand Airport Runway (East Strip: X = 180..216, Z = -280..280 -> 36m x 560m!)
  addRoadStrip(198, 0, 36, 560);
  // Airport taxiway parallel to the runway
  addRoadStrip(262, 0, 12, 520);

  {
    const roadInst = new THREE.InstancedMesh(unitPlaneGeo, roadMat, roadStrips.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < roadStrips.length; i++) {
      const [cx, cz, w, d] = roadStrips[i];
      dummy.position.set(cx, 0.025, cz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(w, d, 1);
      dummy.updateMatrix();
      roadInst.setMatrixAt(i, dummy.matrix);
    }
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.receiveShadow = enableShadows;
    roadInst.computeBoundingSphere();
    ctx.group.add(roadInst);
  }

  // Batched Road & Runway Markings (respecting Park perimeter & Runway edges!)
  const yellowTransforms: Array<[number, number, number, number, number]> = [];
  for (let z = -332; z <= 332; z += 14) {
    if (Math.abs(z) < 16 || Math.abs(z + 56) < 12 || Math.abs(z - 56) < 12 || Math.abs(z + 124) < 14 || Math.abs(z - 124) < 14) continue;
    yellowTransforms.push([0, 0.04, z, 0.5, 6.0]);
  }
  for (let x = -332; x <= 168; x += 14) {
    if (Math.abs(x) < 16 || Math.abs(x + 74) < 12 || Math.abs(x - 74) < 12 || Math.abs(x + 152) < 14 || Math.abs(x - 144) < 14 || Math.abs(x + 260) < 12) continue;
    yellowTransforms.push([x, 0.04, 0, 6.0, 0.5]);
  }
  for (let x = 278; x <= 332; x += 14) {
    if (Math.abs(x - 300) < 12) continue;
    yellowTransforms.push([x, 0.04, 0, 6.0, 0.5]);
  }
  // Lane dashes for secondary N-S avenues
  [-152, -74, 74, 144, -260, 300].forEach((ax) => {
    for (let z = -328; z <= 328; z += 16) {
      if (Math.abs(z) < 16) continue;
      if (ax === -74 && z > 8 && z < 118) continue;
      yellowTransforms.push([ax, 0.04, z, 0.42, 4.2]);
    }
  });
  // Lane dashes for outer ring road
  [-340, 340].forEach((rz) => {
    for (let x = -324; x <= 324; x += 16) {
      if (Math.abs(x) < 16) continue;
      yellowTransforms.push([x, 0.04, rz, 4.2, 0.42]);
    }
  });
  const whiteTransforms: Array<[number, number, number, number, number]> = [];
  for (let z = -270; z <= 270; z += 18) {
    whiteTransforms.push([198, 0.045, z, 1.0, 9.0]);
  }
  for (let offset = -12; offset <= 12; offset += 4.8) {
    whiteTransforms.push([198 + offset, 0.045, -272, 2.0, 8.0]);
    whiteTransforms.push([198 + offset, 0.045, 272, 2.0, 8.0]);
  }
  for (let z = -250; z <= 250; z += 22) {
    whiteTransforms.push([262, 0.045, z, 0.5, 5.0]);
  }
  const buildInstancedStripes = (
    list: Array<[number, number, number, number, number]>,
    mat: THREE.Material
  ) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(unitPlaneGeo, mat, list.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < list.length; i++) {
      const [px, py, pz, sx, sz] = list[i];
      dummy.position.set(px, py, pz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(sx, sz, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    ctx.group.add(im);
  };
  buildInstancedStripes(yellowTransforms, stripeYellowMat);
  buildInstancedStripes(whiteTransforms, stripeWhiteMat);

  // Shared materials bundle & Destructible Prop Spawner (enforces !isOnAnyRoad)
  const cityMats: CityMaterials = {
    citySlabMat,
    roadMat,
    sidewalkMat,
    curbMat,
    parkGrassMat,
    waterMat,
    marbleMat,
    stoneAshlarMat,
    buildingConcreteMat,
    brickMat,
    stuccoMat,
    facadeTileMat,
    ceramicMat,
    carpetMat,
    darkMetalMat,
    corrugatedMat,
    rustMetalMat,
    containerMat,
    woodPlankMat,
    crateMat,
    hazardMat,
    towerGlassMat,
    curtainWallMat,
    winLitMat,
    winDarkMat,
    policeBlueMat,
    robberRedMat,
    brassMat,
    goldMat,
    cyanNeonMat,
    interiorLightMat,
    lampGlowMat,
    redLampMat,
    greenLampMat,
    stripeYellowMat,
    stripeWhiteMat,
    leafMat,
    leafMat2,
    bushMat,
    roofMat,
    awningRedMat,
    awningBlueMat,
    flowerMats,
  };
  const spawnProp = createDestructiblePropSpawner(ctx, cityMats, enableShadows, isOnAnyRoad);

  // 3. Central Intersection (0, 0) is now 100% OPEN & DRIVABLE (old roundabout obstacle removed!)

  // 4. Gran Comisaría Central & Twin Helipuerto (cleanly inside Block [+15..+63] x [-198..-136], OFF X=0!)
  buildUpgradedPoliceHQ(ctx, cityMats, spawnProp, addColBox, enableShadows);

  // 5. Gran Guarida de Ladrones & Taller Tuning (cleanly inside Block [-63..-15] x [+136..+198], OFF X=0!)
  buildUpgradedGuarida(ctx, cityMats, spawnProp, enableShadows);

  // 6. Aeropuerto Internacional: Torre de Control con Radar, Terminal y Hangar (East of Runway)
  {
    const ctrl = new BuildingBatcher();
    // Base técnica y torre de control
    ctrl.addBox(0, 1.8, 0, 12.6, 3.6, 12.6, citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
    ctrl.addBox(0, 13.0, 0, 8.2, 20.0, 8.2, facadeTileMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Nervaduras verticales del fuste
    [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]].forEach(([rx, rz]) => {
      ctrl.addBox(rx, 13.0, rz, 0.7, 20.0, 0.7, darkMetalMat);
    });
    // Cubierta de observación y cabina acristalada
    ctrl.addBox(0, 23.0, 0, 13.2, 1.2, 13.2, darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ctrl.addBox(0, 25.5, 0, 12.2, 3.8, 12.2, towerGlassMat, { collider: true, raycast: true, castShadow: enableShadows });
    ctrl.addBox(0, 27.9, 0, 14.0, 1.0, 14.0, darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ctrl.addBox(0, 28.5, 0, 14.4, 0.25, 14.4, cyanNeonMat);
    ctrl.addBox(0, 30.2, 0, 0.45, 3.6, 0.45, darkMetalMat);
    ctrl.flush(ctx, 228, 0, -55);

    // Radar giratorio en lo alto de la torre
    const radarPivot = new THREE.Group();
    radarPivot.position.set(228, 32.1, -55);
    const radarBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.75, 0.55)), goldMat);
    const radarHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 0.9, 10)), darkMetalMat);
    radarPivot.add(radarBar, radarHub);
    ctx.group.add(radarPivot);
    ctx.addAnimatedRotor?.(radarPivot);

    // Terminal de Pasajeros transitable entre pista y calle de rodaje (X=234, Z=-12)
    const term = new BuildingBatcher();
    term.addBox(0, 0.04, 0, 15.2, 0.08, 25.2, facadeTileMat, { receiveShadow: true });
    term.addBox(7.5, 4.2, 0, 1.0, 8.4, 26, citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
    term.addBox(0, 4.2, -12.5, 16, 8.4, 1.0, citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
    term.addBox(0, 4.2, 12.5, 16, 8.4, 1.0, citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Fachada oeste (hacia la pista) con puerta de embarque de 6 m + ventanales
    term.addBox(-7.5, 4.2, -8.0, 0.9, 8.4, 9.0, facadeTileMat, { collider: true, raycast: true, castShadow: enableShadows });
    term.addBox(-7.5, 4.2, 8.0, 0.9, 8.4, 9.0, facadeTileMat, { collider: true, raycast: true, castShadow: enableShadows });
    term.addBox(-7.5, 6.4, 0, 0.9, 4.0, 7.0, towerGlassMat, { collider: true, raycast: true });
    term.addBox(-8.1, 2.2, -8.0, 0.12, 3.0, 6.2, winLitMat);
    term.addBox(-8.1, 2.2, 8.0, 0.12, 3.0, 6.2, winLitMat);
    term.addBox(-8.5, 4.4, 0, 2.4, 0.35, 9.6, awningBlueMat);
    term.addBox(0, 8.6, 0, 17.6, 0.9, 27.6, darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    term.addBox(-8.2, 7.6, 0, 0.3, 0.65, 16, cyanNeonMat);
    // Mostradores de facturación, bancos y luces interiores
    term.addBox(4.2, 0.55, 0, 1.5, 1.1, 10.0, woodPlankMat, { collider: true, raycast: true });
    term.addBox(-2.0, 0.4, -6.5, 4.0, 0.8, 1.2, darkMetalMat, { collider: true, raycast: true });
    term.addBox(-2.0, 0.4, 6.5, 4.0, 0.8, 1.2, darkMetalMat, { collider: true, raycast: true });
    term.addBox(0, 8.0, 0, 1.2, 0.12, 18, interiorLightMat);
    term.flush(ctx, 234, 0, -12);

    // Hangar Abierto Reforzado (226, 68) con cerchas metálicas y zona de mantenimiento
    const hang = new BuildingBatcher();
    hang.addBox(0, 0.04, 0, 23, 0.08, 31, citySlabMat, { receiveShadow: true });
    hang.addBox(12, 5.0, 0, 2.4, 10, 32, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    hang.addBox(0, 5.0, -16, 24, 10, 2.4, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    hang.addBox(0, 5.0, 16, 24, 10, 2.4, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    hang.addBox(0, 10.4, 0, 25.5, 1.2, 34.4, containerMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Franjas de seguridad en los pilares de entrada y cerchas superiores
    hang.addBox(-11.4, 5.0, -14.8, 0.5, 10, 0.5, hazardMat);
    hang.addBox(-11.4, 5.0, 14.8, 0.5, 10, 0.5, hazardMat);
    hang.addBox(-11.8, 9.6, 0, 0.8, 1.0, 32, hazardMat);
    [-10, 0, 10].forEach((rz) => {
      hang.addBox(0, 9.5, rz, 22.5, 0.45, 0.45, darkMetalMat);
      hang.addBox(-2, 9.25, rz, 10, 0.12, 0.65, interiorLightMat);
    });
    // Cajas y bancos de trabajo al fondo del hangar
    hang.addBox(9.2, 0.9, -10, 2.4, 1.8, 4.2, crateMat, { collider: true, raycast: true });
    hang.addBox(9.2, 0.6, 10, 2.2, 1.2, 4.8, darkMetalMat, { collider: true, raycast: true });
    hang.flush(ctx, 226, 0, 68);
  }
  // Balizas luminosas de pista y calle de rodaje (2 InstancedMesh)
  {
    const rwEdgeLights: Array<{ x: number; z: number }> = [];
    const twEdgeLights: Array<{ x: number; z: number }> = [];
    for (let z = -270; z <= 270; z += 30) {
      rwEdgeLights.push({ x: 179.5, z }, { x: 216.5, z });
    }
    for (let z = -250; z <= 250; z += 36) {
      twEdgeLights.push({ x: 255.6, z }, { x: 268.4, z });
    }
    const beaconGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.35, 0.45));
    const rwIm = new THREE.InstancedMesh(beaconGeo, goldMat, rwEdgeLights.length);
    const twIm = new THREE.InstancedMesh(beaconGeo, cyanNeonMat, twEdgeLights.length);
    const dummy = new THREE.Object3D();
    rwEdgeLights.forEach((p, i) => {
      dummy.position.set(p.x, 0.18, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rwIm.setMatrixAt(i, dummy.matrix);
    });
    twEdgeLights.forEach((p, i) => {
      dummy.position.set(p.x, 0.18, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      twIm.setMatrixAt(i, dummy.matrix);
    });
    rwIm.instanceMatrix.needsUpdate = true;
    twIm.instanceMatrix.needsUpdate = true;
    rwIm.computeBoundingSphere();
    twIm.computeBoundingSphere();
    ctx.group.add(rwIm, twIm);
  }

  // Shared landmark & heist interior materials (used by Bank + all upgraded robbery buildings)
  const bankStoneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd7cbb2, roughness: 0.74, metalness: 0.06 })
  );
  const bankTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8b7f68, roughness: 0.8, metalness: 0.12 })
  );
  const bankCarpetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5b1d25, roughness: 0.96, metalness: 0.02 })
  );
  const bankGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9dc9e8,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.5,
    })
  );
  const bankRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5e8f7c, roughness: 0.5, metalness: 0.55 })
  );
  const bankPlantMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.9, metalness: 0.02 })
  );
  const bankLampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  const bankAlarmMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2d2d }));
  const bankDoorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.62, metalness: 0.15 })
  );

  const heistMats: HeistBuildingMaterials = {
    ...cityMats,
    casinoPurpleMat,
    bankStoneMat,
    bankTrimMat,
    bankCarpetMat,
    bankGlassMat,
    bankPlantMat,
    bankLampMat,
    bankAlarmMat,
  };

  // 7. Register Rob-able Heist Locations (Iconic Justice Rivals Spots)
  const registerHeistSpot = (
    id: string,
    name: string,
    x: number,
    z: number,
    reward: number,
    robDuration: number,
    category: HeistCategory,
    baseY = 0,
    visual: 'safe' | 'register' | 'atm' | 'military' | 'convoy' | 'none' = 'safe'
  ) => {
    let beaconHex = 0xfbbf24;
    let emissiveHex = 0xf59e0b;
    if (category === 'gas_station') {
      beaconHex = 0x10b981;
      emissiveHex = 0x059669;
    } else if (category === 'casino') {
      beaconHex = 0xa855f7;
      emissiveHex = 0x7e22ce;
    } else if (category === 'jewelry') {
      beaconHex = 0x38bdf8;
      emissiveHex = 0x0284c7;
    } else if (category === 'port') {
      beaconHex = 0x06b6d4;
      emissiveHex = 0x0891b2;
    } else if (category === 'warehouse') {
      beaconHex = 0x94a3b8;
      emissiveHex = 0x64748b;
    } else if (category === 'military') {
      beaconHex = 0xef4444;
      emissiveHex = 0xb91c1c;
    } else if (category === 'atm') {
      beaconHex = 0x22c55e;
      emissiveHex = 0x15803d;
    } else if (category === 'convoy') {
      beaconHex = 0xf97316;
      emissiveHex = 0xc2410c;
    } else if (category === 'tech_store') {
      beaconHex = 0xec4899;
      emissiveHex = 0xbe185d;
    } else if (category === 'house') {
      beaconHex = 0xf59e0b;
      emissiveHex = 0xd97706;
    } else if (category === 'office') {
      beaconHex = 0x818cf8;
      emissiveHex = 0x4f46e5;
    }

    const isIndoorSmall = category === 'house' || category === 'office';
    const isCompact = isIndoorSmall || visual === 'register' || visual === 'atm' || visual === 'none';
    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: beaconHex,
        emissive: emissiveHex,
        emissiveIntensity: isIndoorSmall ? 1.25 : 1.6,
        roughness: 0.25,
      })
    );
    const ringRadius = isIndoorSmall ? 1.4 : isCompact ? 2.4 : 3.6;
    const ringMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(ringRadius, ringRadius, 0.08, 16)),
      ringMat
    );
    ringMesh.position.set(x, baseY + 0.06, z);
    ctx.group.add(ringMesh);

    buildHeistSpotProp(ctx, heistMats, x, baseY, z, visual, enableShadows);

    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: beaconHex,
        transparent: true,
        opacity: isIndoorSmall ? 0.16 : 0.24,
        depthWrite: false,
      })
    );
    const beaconHeight = isIndoorSmall
      ? 2.0
      : isCompact
      ? 4.2
      : baseY < -0.5
      ? 4.2
      : category === 'military'
      ? 24
      : 18;
    const beaconMesh = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          isIndoorSmall ? 0.14 : 0.24,
          isIndoorSmall ? 0.34 : 0.55,
          beaconHeight,
          10
        )
      ),
      beaconMat
    );
    beaconMesh.position.set(x, baseY + beaconHeight / 2 + 0.08, z);
    ctx.group.add(beaconMesh);

    ctx.heistSpots.push({
      id,
      name,
      category,
      pos: new THREE.Vector3(x, baseY, z),
      radius: isIndoorSmall ? 2.65 : isCompact ? 3.1 : 4.8,
      reward,
      robDuration,
      progress: 0,
      cooldown: 0,
      alertTimer: 0,
      isRobbed: false,
      ringMesh,
      ringMat,
      beaconMesh,
    });
  };

  // --- Shared-Geometry Physical Stealable Items for Houses & Multi-Floor Buildings ---
  type StealableItemKind =
    | 'tv'
    | 'laptop'
    | 'jewelry_box'
    | 'art'
    | 'console'
    | 'briefcase'
    | 'server_drive'
    | 'luxury_bar';

  const stealItemRingGeo = trackGeo(new THREE.RingGeometry(0.28, 0.4, 18));
  stealItemRingGeo.rotateX(-Math.PI / 2);
  const stealItemRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.25,
    })
  );
  const cashGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  const dummyStealBeacon = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.01, 0.01, 0.01)),
    stealItemRingMat
  );
  dummyStealBeacon.visible = false;

  // Shared tiny BufferGeometries reused across all stealable items (zero extra allocations per house/tower)
  const itemGeos = {
    tvStandBase: trackGeo(new THREE.BoxGeometry(0.68, 0.036, 0.24)),
    tvStandNeck: trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.08)),
    tvBezel: trackGeo(new THREE.BoxGeometry(1.48, 0.84, 0.06)),
    tvScreen: trackGeo(new THREE.BoxGeometry(1.4, 0.76, 0.02)),
    tvLed: trackGeo(new THREE.BoxGeometry(0.06, 0.02, 0.02)),

    lapBase: trackGeo(new THREE.BoxGeometry(0.54, 0.03, 0.36)),
    lapKeys: trackGeo(new THREE.BoxGeometry(0.46, 0.014, 0.22)),
    lapLid: trackGeo(new THREE.BoxGeometry(0.54, 0.36, 0.024)),
    lapScreen: trackGeo(new THREE.BoxGeometry(0.48, 0.3, 0.014)),

    jBoxBase: trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.3)),
    jBoxVelvet: trackGeo(new THREE.BoxGeometry(0.36, 0.04, 0.24)),
    jBoxLid: trackGeo(new THREE.BoxGeometry(0.42, 0.036, 0.3)),
    jBoxGem: trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.11)),
    jBoxClasp: trackGeo(new THREE.BoxGeometry(0.09, 0.05, 0.03)),

    artStand: trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.28)),
    artFrame: trackGeo(new THREE.BoxGeometry(0.82, 0.64, 0.05)),
    artCanvas: trackGeo(new THREE.BoxGeometry(0.68, 0.5, 0.03)),
    artAccent: trackGeo(new THREE.BoxGeometry(0.34, 0.22, 0.036)),

    conBody: trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.3)),
    conCore: trackGeo(new THREE.BoxGeometry(0.4, 0.08, 0.31)),
    conLed: trackGeo(new THREE.BoxGeometry(0.42, 0.02, 0.02)),
    conPad: trackGeo(new THREE.BoxGeometry(0.22, 0.045, 0.12)),

    briefBody: trackGeo(new THREE.BoxGeometry(0.56, 0.14, 0.4)),
    briefLatch: trackGeo(new THREE.BoxGeometry(0.08, 0.05, 0.03)),
    briefHandle: trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.05)),
    cashBundle: trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.12)),
    cashBand: trackGeo(new THREE.BoxGeometry(0.05, 0.054, 0.126)),

    srvBody: trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.34)),
    srvHandle: trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.05)),
    srvLedStrip: trackGeo(new THREE.BoxGeometry(0.36, 0.026, 0.02)),

    barTray: trackGeo(new THREE.BoxGeometry(0.66, 0.03, 0.4)),
    barBottleTall: trackGeo(new THREE.CylinderGeometry(0.052, 0.062, 0.36, 8)),
    barBottleMid: trackGeo(new THREE.CylinderGeometry(0.058, 0.072, 0.28, 8)),
    barGlass: trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.19, 8)),
  };

  const registerStealableItem = (
    id: string,
    name: string,
    x: number,
    floorY: number,
    surfaceY: number,
    z: number,
    rotY: number,
    kind: StealableItemKind,
    reward: number,
    robDuration: number,
    category: HeistCategory
  ) => {
    const lootGroup = new THREE.Group();
    lootGroup.position.set(x, surfaceY, z);
    lootGroup.rotation.y = rotY;

    const addPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      px: number,
      py: number,
      pz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      if (rx !== 0) m.rotation.x = rx;
      if (ry !== 0) m.rotation.y = ry;
      if (rz !== 0) m.rotation.z = rz;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      lootGroup.add(m);
    };

    if (kind === 'tv') {
      addPart(itemGeos.tvStandBase, darkMetalMat, 0, 0.018, 0);
      addPart(itemGeos.tvStandNeck, darkMetalMat, 0, 0.1, -0.02);
      addPart(itemGeos.tvBezel, darkMetalMat, 0, 0.58, 0);
      addPart(itemGeos.tvScreen, tvScreenMat, 0, 0.58, 0.032);
      addPart(itemGeos.tvLed, greenLampMat, 0.56, 0.17, 0.035);
    } else if (kind === 'laptop') {
      addPart(itemGeos.lapBase, applianceSteelMat, 0, 0.015, 0);
      addPart(itemGeos.lapKeys, darkMetalMat, 0, 0.032, 0.03);
      addPart(itemGeos.lapLid, applianceSteelMat, 0, 0.19, -0.19, -0.22);
      addPart(itemGeos.lapScreen, tvScreenMat, 0, 0.19, -0.175, -0.22);
    } else if (kind === 'jewelry_box') {
      addPart(itemGeos.jBoxBase, darkWoodMat, 0, 0.07, 0);
      addPart(itemGeos.jBoxVelvet, robberRedMat, 0, 0.15, 0);
      addPart(itemGeos.jBoxLid, darkWoodMat, 0, 0.25, -0.17, -1.25);
      addPart(itemGeos.jBoxGem, goldMat, -0.08, 0.185, 0.02, 0, 0.4);
      addPart(itemGeos.jBoxGem, cyanNeonMat, 0.08, 0.185, -0.02, 0, -0.35);
      addPart(itemGeos.jBoxClasp, brassMat, 0, 0.09, 0.155);
    } else if (kind === 'art') {
      addPart(itemGeos.artStand, brassMat, 0, 0.02, -0.02);
      addPart(itemGeos.artFrame, goldMat, 0, 0.34, 0, -0.16);
      addPart(itemGeos.artCanvas, casinoPurpleMat, 0, 0.34, 0.022, -0.16);
      addPart(itemGeos.artAccent, awningRedMat, 0.08, 0.36, 0.03, -0.16, 0, 0.18);
    } else if (kind === 'console') {
      addPart(itemGeos.conBody, bedLinenMat, 0, 0.06, -0.04);
      addPart(itemGeos.conCore, darkMetalMat, 0, 0.065, -0.04);
      addPart(itemGeos.conLed, cyanNeonMat, 0, 0.095, 0.115);
      addPart(itemGeos.conPad, bedLinenMat, 0.04, 0.024, 0.24, 0, 0.18);
    } else if (kind === 'briefcase') {
      addPart(itemGeos.briefBody, darkMetalMat, 0, 0.07, 0);
      addPart(itemGeos.briefLatch, brassMat, -0.16, 0.08, 0.205);
      addPart(itemGeos.briefLatch, brassMat, 0.16, 0.08, 0.205);
      addPart(itemGeos.briefHandle, darkMetalMat, 0, 0.07, 0.228);
      addPart(itemGeos.cashBundle, cashGreenMat, -0.06, 0.165, 0.02, 0, 0.14);
      addPart(itemGeos.cashBand, goldMat, -0.06, 0.165, 0.02, 0, 0.14);
      addPart(itemGeos.cashBundle, cashGreenMat, 0.1, 0.165, -0.05, 0, -0.22);
    } else if (kind === 'server_drive') {
      addPart(itemGeos.srvBody, modernDarkMat, 0, 0.11, 0);
      addPart(itemGeos.srvHandle, applianceSteelMat, 0, 0.24, 0);
      addPart(itemGeos.srvLedStrip, cyanNeonMat, 0, 0.145, 0.175);
      addPart(itemGeos.srvLedStrip, cyanNeonMat, 0, 0.085, 0.175);
      addPart(itemGeos.tvLed, greenLampMat, 0.16, 0.18, 0.175);
    } else if (kind === 'luxury_bar') {
      addPart(itemGeos.barTray, brassMat, 0, 0.015, 0);
      addPart(itemGeos.barBottleTall, goldMat, -0.18, 0.21, -0.02);
      addPart(itemGeos.barBottleMid, robberRedMat, 0.0, 0.17, 0.03);
      addPart(itemGeos.barGlass, bankGlassMat, 0.18, 0.125, -0.04);
      addPart(itemGeos.barGlass, bankGlassMat, 0.14, 0.125, 0.09);
    }

    ctx.group.add(lootGroup);

    const ringMesh = new THREE.Mesh(stealItemRingGeo, stealItemRingMat);
    ringMesh.position.set(x, surfaceY + 0.016, z);
    ctx.group.add(ringMesh);

    ctx.heistSpots.push({
      id,
      name,
      category,
      pos: new THREE.Vector3(x, floorY, z),
      radius: 2.25,
      reward,
      robDuration,
      progress: 0,
      cooldown: 0,
      alertTimer: 0,
      isRobbed: false,
      ringMesh,
      ringMat: stealItemRingMat,
      beaconMesh: dummyStealBeacon,
      lootGroup,
      isStealableItem: true,
    });
  };

  // --- HEIST 1: BANCO CENTRAL (-44, -28) ---
  // Arquitectura neoclásica coherente: fachadas caladas con ventanales, 3 accesos transitables,
  // atrio central de doble altura, entreplanta en U alineada a los vanos y bóveda subterránea lógica.
  const bankMainBatch = new BuildingBatcher();
  const bankVaultBatch = new BuildingBatcher();

  const bankFloor = (
    batch: BuildingBatcher,
    cx: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material,
    y: number
  ) => {
    batch.addBox(cx, y - 0.02, cz, w, 0.04, d, mat, { receiveShadow: enableShadows });
  };

  const bankColumn = (cx: number, cz: number, radius: number, height: number) => {
    bankMainBatch.addGeo(
      trackGeo(new THREE.CylinderGeometry(radius, radius * 1.05, height, 12)),
      cx,
      height / 2,
      cz,
      marbleMat,
      { raycast: true, castShadow: enableShadows }
    );
    addColBox(cx, height / 2, cz, radius * 2.1, height, radius * 2.1);
    bankMainBatch.addBox(cx, 0.18, cz, radius * 2.6, 0.36, radius * 2.6, bankTrimMat);
    bankMainBatch.addBox(cx, height - 0.2, cz, radius * 2.5, 0.4, radius * 2.5, bankTrimMat);
    bankMainBatch.addBox(cx, height + 0.12, cz, radius * 2.8, 0.24, radius * 2.8, goldMat);
  };

  const bankWallSolid = (x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = 9.5) => {
    bankMainBatch.addBox(
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      (z0 + z1) * 0.5,
      x1 - x0,
      y1 - y0,
      z1 - z0,
      bankStoneMat,
      { collider: true, raycast: true, castShadow: enableShadows }
    );
  };

  // Ventanal calado de dos pisos (1.1..3.8 abajo, 5.3..8.2 arriba) separado por el forjado de entreplanta (3.8..5.3)
  const bankPiercedWindowBay = (
    axis: 'x' | 'z',
    wallCoord: number,
    c0: number,
    c1: number
  ) => {
    const span = c1 - c0;
    const mid = (c0 + c1) * 0.5;
    const thick = 0.8;
    const x0 = axis === 'x' ? c0 : wallCoord - thick * 0.5;
    const x1 = axis === 'x' ? c1 : wallCoord + thick * 0.5;
    const z0 = axis === 'x' ? wallCoord - thick * 0.5 : c0;
    const z1 = axis === 'x' ? wallCoord + thick * 0.5 : c1;
    // Antepecho inferior, banda de entreplanta y dintel superior sólidos
    bankWallSolid(x0, x1, z0, z1, 0, 1.1);
    bankWallSolid(x0, x1, z0, z1, 3.8, 5.3);
    bankWallSolid(x0, x1, z0, z1, 8.2, 9.5);

    const addPane = (y0: number, y1: number, breakable = false) => {
      const cy = (y0 + y1) * 0.5;
      const h = y1 - y0;
      if (axis === 'x') {
        if (breakable) {
          spawnBreakableWindow(ctx, mid, cy, wallCoord, span, h, 0.18, bankGlassMat, true);
        } else {
          bankMainBatch.addBox(mid, cy, wallCoord, span, h, 0.14, bankGlassMat);
        }
        bankMainBatch.addBox(mid, y1 + 0.06, wallCoord, span + 0.28, 0.14, 0.96, goldMat);
        bankMainBatch.addBox(mid, y0 - 0.06, wallCoord, span + 0.34, 0.14, 1.0, bankTrimMat);
        bankMainBatch.addBox(mid, cy, wallCoord, 0.1, h, 0.24, goldMat);
        bankMainBatch.addBox(mid, cy, wallCoord, span, 0.1, 0.24, goldMat);
      } else {
        if (breakable) {
          spawnBreakableWindow(ctx, wallCoord, cy, mid, 0.18, h, span, bankGlassMat, true);
        } else {
          bankMainBatch.addBox(wallCoord, cy, mid, 0.14, h, span, bankGlassMat);
        }
        bankMainBatch.addBox(wallCoord, y1 + 0.06, mid, 0.96, 0.14, span + 0.28, goldMat);
        bankMainBatch.addBox(wallCoord, y0 - 0.06, mid, 1.0, 0.14, span + 0.34, bankTrimMat);
        bankMainBatch.addBox(wallCoord, cy, mid, 0.24, h, 0.1, goldMat);
        bankMainBatch.addBox(wallCoord, cy, mid, 0.24, 0.1, span, goldMat);
      }
    };
    addPane(1.1, 3.8, true);
    addPane(5.3, 8.2, false);
  };

  // Fachada oeste (-57.6) con 2 bahías acristaladas de doble nivel detrás de las cajas
  bankWallSolid(-58.0, -57.2, -41.0, -37.5);
  bankPiercedWindowBay('z', -57.6, -37.5, -32.5);
  bankWallSolid(-58.0, -57.2, -32.5, -23.5);
  bankPiercedWindowBay('z', -57.6, -23.5, -18.5);
  bankWallSolid(-58.0, -57.2, -18.5, -15.0);

  // Fachada norte (-40.6): 2 ventanales calados + puerta lateral norte transitable en X=-37.5
  bankWallSolid(-58.0, -54.5, -41.0, -40.2);
  bankPiercedWindowBay('x', -40.6, -54.5, -49.5);
  bankWallSolid(-49.5, -46.5, -41.0, -40.2);
  bankPiercedWindowBay('x', -40.6, -46.5, -41.5);
  bankWallSolid(-41.5, -39.0, -41.0, -40.2);
  // Vano de puerta lateral norte (-39.0..-36.0) + ventana superior
  bankWallSolid(-39.0, -36.0, -41.0, -40.2, 3.8, 5.3);
  bankMainBatch.addBox(-37.5, 6.75, -40.6, 3.0, 2.9, 0.14, bankGlassMat);
  bankMainBatch.addBox(-37.5, 8.26, -40.6, 3.3, 0.14, 0.96, goldMat);
  bankWallSolid(-39.0, -36.0, -41.0, -40.2, 8.2, 9.5);
  bankWallSolid(-36.0, -30.0, -41.0, -40.2);

  // Fachada sur (-15.4): puerta lateral sur transitable en X=-50.0 + 2 ventanales calados
  bankWallSolid(-58.0, -51.5, -15.8, -15.0);
  // Vano de puerta lateral sur (-51.5..-48.5) + ventana superior
  bankWallSolid(-51.5, -48.5, -15.8, -15.0, 3.8, 5.3);
  bankMainBatch.addBox(-50.0, 6.75, -15.4, 3.0, 2.9, 0.14, bankGlassMat);
  bankMainBatch.addBox(-50.0, 8.26, -15.4, 3.3, 0.14, 0.96, goldMat);
  bankWallSolid(-51.5, -48.5, -15.8, -15.0, 8.2, 9.5);
  bankWallSolid(-48.5, -46.5, -15.8, -15.0);
  bankPiercedWindowBay('x', -15.4, -46.5, -41.5);
  bankWallSolid(-41.5, -38.5, -15.8, -15.0);
  bankPiercedWindowBay('x', -15.4, -38.5, -33.5);
  bankWallSolid(-33.5, -30.0, -15.8, -15.0);

  // Fachada este (-30.4): pórtico monumental de 11 m con acceso central de 5 m y alas laterales
  bankWallSolid(-30.8, -30.0, -41.0, -33.5);
  bankWallSolid(-30.8, -30.0, -22.5, -15.0);
  bankWallSolid(-30.8, -30.0, -33.5, -30.5, 0, 5.0);
  bankWallSolid(-30.8, -30.0, -25.5, -22.5, 0, 5.0);
  bankWallSolid(-30.8, -30.0, -33.5, -22.5, 5.0, 9.5);

  // Cubierta principal (Y = 9.5..10.9)
  bankMainBatch.addBox(-44, 10.2, -28, 28.8, 1.4, 26.8, bankStoneMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Zócalo, cornisa y pretil de la azotea
  bankMainBatch.addBox(-44, 0.3, -14.95, 28.4, 0.6, 0.4, bankTrimMat);
  bankMainBatch.addBox(-44, 0.3, -41.05, 28.4, 0.6, 0.4, bankTrimMat);
  bankMainBatch.addBox(-58.05, 0.3, -28, 0.4, 0.6, 25.8, bankTrimMat);
  bankMainBatch.addBox(-29.95, 0.3, -37.25, 0.4, 0.6, 7.6, bankTrimMat);
  bankMainBatch.addBox(-29.95, 0.3, -18.75, 0.4, 0.6, 7.6, bankTrimMat);
  bankMainBatch.addBox(-44, 9.3, -14.95, 29.2, 0.7, 1.0, bankTrimMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-44, 9.3, -41.05, 29.2, 0.7, 1.0, bankTrimMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-58.0, 9.3, -28, 1.0, 0.7, 27, bankTrimMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-29.95, 9.3, -28, 1.0, 0.7, 27, bankTrimMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-44, 11.3, -15.35, 28.8, 0.9, 0.55, bankStoneMat);
  bankMainBatch.addBox(-44, 11.3, -40.65, 28.8, 0.9, 0.55, bankStoneMat);
  bankMainBatch.addBox(-57.65, 11.3, -28, 0.55, 0.9, 26.4, bankStoneMat);
  bankMainBatch.addBox(-30.35, 11.3, -28, 0.55, 0.9, 26.4, bankStoneMat);
  const bankCorners: Array<[number, number]> = [
    [-57.6, -40.6],
    [-57.6, -15.4],
    [-30.4, -40.6],
    [-30.4, -15.4],
  ];
  bankCorners.forEach(([qx, qz]) => {
    bankMainBatch.addBox(qx, 5, qz, 1.4, 10, 1.4, bankTrimMat, { castShadow: enableShadows });
    bankMainBatch.addBox(qx, 11.6, qz, 1.5, 1.6, 1.5, bankStoneMat);
    bankMainBatch.addBox(qx, 12.5, qz, 1.7, 0.25, 1.7, goldMat);
    bankMainBatch.addBox(qx + (qx < -44 ? 0.62 : -0.62), 4.6, qz + (qz < -28 ? 0.62 : -0.62), 0.16, 9.2, 0.16, darkMetalMat);
  });

  // Cúpula de cobre, remate dorado y equipos de azotea
  bankMainBatch.addGeo(trackGeo(new THREE.CylinderGeometry(6.4, 6.8, 1.6, 20)), -44, 11.7, -28, bankStoneMat, {
    castShadow: enableShadows,
  });
  bankMainBatch.addBox(-44, 12.55, -28, 13.2, 0.3, 13.2, goldMat);
  bankMainBatch.addGeo(
    trackGeo(new THREE.SphereGeometry(5.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    -44,
    12.6,
    -28,
    bankRoofMat,
    { castShadow: enableShadows }
  );
  bankMainBatch.addGeo(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8)), -44, 19.3, -28, goldMat);
  bankMainBatch.addGeo(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), -44, 20.7, -28, goldMat);
  bankMainBatch.addBox(-52, 11.15, -34, 3.4, 0.7, 2.2, darkMetalMat);
  bankMainBatch.addBox(-36, 11.15, -22, 3.4, 0.7, 2.2, darkMetalMat);
  bankMainBatch.addBox(-52, 11.15, -22, 2.2, 0.5, 2.2, goldMat);

  // Columnata, entablamento, rótulo y faroles de la fachada este
  [-40, -37, -34, -22, -19, -16].forEach((cz) => bankColumn(-29.55, cz, 0.42, 8.6));
  bankMainBatch.addBox(-29.8, 9.05, -28, 1.0, 0.9, 27, bankTrimMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-29.72, 9.55, -28, 0.8, 0.22, 25.6, goldMat);
  bankMainBatch.addBox(-29.5, 7.3, -28, 0.35, 1.75, 10.2, goldMat);
  bankMainBatch.addBox(-29.34, 7.3, -28, 0.2, 1.58, 9.8, bankTrimMat);
  [-31.8, -24.2].forEach((lz) => {
    bankMainBatch.addBox(-29.6, 4.1, lz, 0.5, 0.16, 0.5, goldMat);
    bankMainBatch.addBox(-29.45, 4.55, lz, 0.55, 0.9, 0.55, bankLampMat);
    bankMainBatch.addBox(-29.45, 5.1, lz, 0.7, 0.14, 0.7, bankTrimMat);
  });

  // Escalinata exterior este y escalones de los accesos norte/sur
  bankFloor(bankMainBatch, -28.95, -28, 1.0, 11.6, marbleMat, 0.04);
  bankFloor(bankMainBatch, -29.5, -28, 1.0, 11.8, marbleMat, 0.08);
  bankFloor(bankMainBatch, -30.05, -28, 0.9, 12, marbleMat, 0.12);
  bankFloor(bankMainBatch, -37.5, -41.4, 3.6, 1.1, marbleMat, 0.06);
  bankFloor(bankMainBatch, -50.0, -14.6, 3.6, 1.1, marbleMat, 0.06);

  // PLANTA BAJA: suelo continuo de mármol partido con exactitud alrededor del hueco (-46..-35, -21.2..-17.8)
  bankFloor(bankMainBatch, -51.6, -28, 11.2, 24.4, marbleMat, 0.05);
  bankFloor(bankMainBatch, -32.9, -28, 4.2, 24.4, marbleMat, 0.05);
  bankFloor(bankMainBatch, -40.5, -30.7, 11.0, 19.0, marbleMat, 0.05);
  bankFloor(bankMainBatch, -40.5, -16.8, 11.0, 2.0, marbleMat, 0.05);

  // Alfombra central del vestíbulo: eje limpio desde la puerta este hasta los mostradores oeste
  bankFloor(bankMainBatch, -40.0, -28, 18.4, 5.2, bankCarpetMat, 0.072);
  bankFloor(bankMainBatch, -40.0, -30.65, 18.4, 0.2, goldMat, 0.084);
  bankFloor(bankMainBatch, -40.0, -25.35, 18.4, 0.2, goldMat, 0.084);

  // 4 columnas estructurales del atrio alineadas con las esquinas de la entreplanta superior
  bankColumn(-49.5, -33.5, 0.46, 9.0);
  bankColumn(-49.5, -22.5, 0.46, 9.0);
  bankColumn(-35.5, -33.5, 0.46, 9.0);
  bankColumn(-35.5, -22.5, 0.46, 9.0);
  [-33.5, -22.5].forEach((bz) => bankMainBatch.addBox(-44, 9.35, bz, 24, 0.3, 0.5, bankTrimMat));

  // Mostradores de cajas al oeste con pasillo de empleados atrás (X=-57.2..-55.0)
  const bankCounter = (cz: number) => {
    bankMainBatch.addBox(-53.8, 0.65, cz, 2.2, 1.3, 6.8, marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
    bankMainBatch.addBox(-53.8, 1.36, cz, 2.5, 0.14, 7.1, goldMat);
    bankMainBatch.addBox(-53.45, 2.25, cz, 0.14, 1.65, 6.8, bankGlassMat);
    [cz - 3.2, cz, cz + 3.2].forEach((pz) => {
      bankMainBatch.addBox(-53.45, 1.88, pz, 0.2, 0.95, 0.2, goldMat);
      bankMainBatch.addBox(-53.45, 3.1, pz, 0.26, 0.16, 0.26, goldMat);
    });
    bankMainBatch.addBox(-53.45, 3.2, cz, 0.18, 0.12, 6.8, goldMat);
  };
  bankCounter(-34.2);
  bankCounter(-21.8);

  // Protecciones de seguridad alrededor de la bajada al sótano (entrada abierta por el este en X=-35.0, Z=-19.5)
  bankMainBatch.addBox(-40.5, 0.52, -21.35, 11.2, 1.04, 0.26, marbleMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-40.5, 1.08, -21.35, 11.3, 0.1, 0.34, goldMat);
  bankMainBatch.addBox(-40.5, 0.52, -17.65, 11.2, 1.04, 0.26, marbleMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-40.5, 1.08, -17.65, 11.3, 0.1, 0.34, goldMat);
  bankMainBatch.addBox(-46.15, 0.52, -19.5, 0.26, 1.04, 3.9, marbleMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-46.15, 1.08, -19.5, 0.34, 0.1, 4.0, goldMat);
  // Arco de acceso al sótano en X=-35.0
  bankMainBatch.addBox(-35.0, 1.5, -21.3, 0.42, 3.0, 0.34, bankTrimMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-35.0, 1.5, -17.7, 0.42, 3.0, 0.34, bankTrimMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-35.0, 3.15, -19.5, 0.45, 0.55, 3.9, goldMat);
  bankMainBatch.addBox(-34.78, 3.15, -19.5, 0.12, 0.36, 2.4, cyanNeonMat);

  // Postes VIP, bancos de espera laterales y mostrador de información
  [-33.0, -30.8, -25.2, -23.0].forEach((rz) => {
    bankMainBatch.addBox(-50.8, 0.5, rz, 0.14, 1.0, 0.14, goldMat);
  });
  bankMainBatch.addBox(-50.8, 0.85, -31.9, 0.08, 0.08, 2.2, bankCarpetMat);
  bankMainBatch.addBox(-50.8, 0.85, -24.1, 0.08, 0.08, 2.2, bankCarpetMat);
  bankMainBatch.addBox(-33.4, 0.35, -36.5, 1.3, 0.7, 3.2, woodPlankMat, { collider: true, raycast: true });
  bankMainBatch.addBox(-33.4, 0.72, -36.5, 1.1, 0.08, 3.0, bankCarpetMat);
  // Mesa del vestíbulo (recepción frente a la entrada) con silla, monitor y lámpara de latón
  bankMainBatch.addBox(-34.25, 0.52, -24.0, 1.1, 1.04, 2.35, woodPlankMat, { collider: true, raycast: true, castShadow: enableShadows });
  bankMainBatch.addBox(-34.25, 1.08, -24.0, 1.24, 0.1, 2.48, marbleMat);
  bankMainBatch.addBox(-34.25, 1.14, -24.0, 0.7, 0.02, 1.1, bankCarpetMat);
  bankMainBatch.addBox(-34.45, 1.34, -24.45, 0.08, 0.38, 0.58, cyanNeonMat);
  bankMainBatch.addBox(-34.45, 1.15, -24.45, 0.18, 0.08, 0.22, darkMetalMat);
  bankMainBatch.addBox(-34.3, 1.24, -23.15, 0.18, 0.24, 0.18, goldMat);
  bankMainBatch.addBox(-34.3, 1.4, -23.15, 0.34, 0.14, 0.34, bankLampMat);
  // Silla ejecutiva detrás de la mesa del vestíbulo
  bankMainBatch.addBox(-33.2, 0.26, -24.0, 0.54, 0.52, 0.54, darkMetalMat);
  bankMainBatch.addBox(-32.98, 0.76, -24.0, 0.14, 0.56, 0.52, bankCarpetMat);

  // Marcos y puertas del pórtico este + accesos laterales norte y sur
  bankMainBatch.addBox(-30.3, 2.4, -30.5, 1.0, 4.8, 0.3, bankTrimMat);
  bankMainBatch.addBox(-30.3, 2.4, -25.5, 1.0, 4.8, 0.3, bankTrimMat);
  bankMainBatch.addBox(-30.3, 4.9, -28, 1.0, 0.45, 5.3, goldMat);
  const bankOpenSidePortal = (sx: number, sz: number, facing: 1 | -1) => {
    bankMainBatch.addBox(sx - 1.55, 1.9, sz, 0.24, 3.8, 0.98, bankTrimMat);
    bankMainBatch.addBox(sx + 1.55, 1.9, sz, 0.24, 3.8, 0.98, bankTrimMat);
    bankMainBatch.addBox(sx, 3.92, sz + facing * 0.06, 3.4, 0.28, 1.05, goldMat);
  };
  bankOpenSidePortal(-37.5, -40.6, -1);
  bankOpenSidePortal(-50.0, -15.4, 1);

  for (let bz = -40; bz <= -16; bz += 2.4) {
    bankMainBatch.addBox(-30.35, 12.0, bz, 0.36, 0.95, 0.36, bankStoneMat);
    bankMainBatch.addBox(-30.35, 12.52, bz, 0.5, 0.12, 0.5, goldMat);
  }
  [-52, -44, -36].forEach((wx) => {
    [1, -1].forEach((side) => {
      const wz = side === -1 ? -14.85 : -41.15;
      bankMainBatch.addBox(wx, 8.55, wz, 5.4, 0.26, 0.42, bankTrimMat);
      bankMainBatch.addBox(wx, 8.82, wz, 3.6, 0.26, 0.42, bankTrimMat);
    });
  });
  [-33.4, -22.6].forEach((cz) => {
    bankMainBatch.addBox(-29.65, 6.6, cz, 0.3, 0.3, 0.3, darkMetalMat);
    bankMainBatch.addBox(-29.45, 6.45, cz, 0.5, 0.18, 0.18, darkMetalMat);
    bankMainBatch.addBox(-29.2, 6.4, cz, 0.1, 0.1, 0.1, bankAlarmMat);
  });
  // Neoclassical stepped pediment gable crowning the East Portico of Banco Central
  bankMainBatch.addBox(-29.7, 10.6, -28, 1.2, 0.95, 22.0, bankStoneMat, { castShadow: enableShadows });
  bankMainBatch.addBox(-29.7, 11.45, -28, 1.1, 0.85, 14.8, bankStoneMat);
  bankMainBatch.addBox(-29.7, 12.2, -28, 1.0, 0.72, 7.6, goldMat);
  // Destructible sidewalk security bollards outside Bank East Portico
  [-32.4, -30.3, -25.7, -23.6].forEach((bz, idx) => {
    spawnProp('bollard', -28.2, bz, 0, { skipRoadCheck: true, variant: idx });
  });

  // Lámpara central del atrio y tiras de luz del techo
  bankMainBatch.addBox(-43, 8.9, -28, 3.6, 0.28, 3.6, goldMat);
  bankMainBatch.addBox(-43, 9.05, -28, 2.2, 0.18, 2.2, bankTrimMat);
  bankMainBatch.addGeo(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6)), -43, 9.35, -28, darkMetalMat);
  const bankGlobeGeo = trackGeo(new THREE.SphereGeometry(0.32, 10, 8));
  [[-1.4, -1.4], [-1.4, 1.4], [1.4, -1.4], [1.4, 1.4]].forEach(([ox, oz]) => {
    bankMainBatch.addGeo(bankGlobeGeo, -43 + ox, 8.62, -28 + oz, bankLampMat);
  });
  bankMainBatch.addBox(-43, 9.44, -36.8, 16, 0.12, 1.0, bankLampMat);
  bankMainBatch.addBox(-43, 9.44, -19.2, 16, 0.12, 1.0, bankLampMat);

  // Jardineras de interior en esquinas despejadas
  [[-32.2, -38.8], [-32.2, -17.2], [-55.8, -38.8], [-55.8, -17.2]].forEach(([px, pz]) => {
    bankMainBatch.addBox(px, 0.45, pz, 1.4, 0.9, 1.4, darkMetalMat, { collider: true, raycast: true });
    bankMainBatch.addBox(px, 1.5, pz, 1.6, 1.3, 1.6, bankPlantMat);
  });

  // SEGUNDA PLANTA EN U (Y = 4.50): alas norte y sur + galería oeste sobre los cajeros
  {
    const y2 = 4.5;
    // Losa de 0.30 m (4.20..4.50) alineada con las franjas de muro entre ventanas
    bankMainBatch.addBox(-44.5, 4.35, -36.85, 25.4, 0.3, 6.7, marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
    bankMainBatch.addBox(-44.5, 4.35, -19.15, 25.4, 0.3, 6.7, marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
    bankMainBatch.addBox(-53.35, 4.35, -28.0, 7.7, 0.3, 11.0, marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Alfombras de entreplanta
    bankMainBatch.addBox(-44.5, y2 + 0.02, -36.85, 22.0, 0.03, 3.8, bankCarpetMat);
    bankMainBatch.addBox(-44.5, y2 + 0.02, -19.15, 22.0, 0.03, 3.8, bankCarpetMat);
    bankMainBatch.addBox(-53.35, y2 + 0.02, -28.0, 4.2, 0.03, 12.0, bankCarpetMat);
    // Barandillas doradas con hueco de entrada para la escalera en X=[-46.2, -43.8], Z=-33.5
    bankMainBatch.addBox(-49.5, y2 + 0.48, -28.0, 0.22, 0.96, 11.2, goldMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-37.8, y2 + 0.48, -33.5, 12.0, 0.96, 0.22, goldMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-47.85, y2 + 0.48, -33.5, 3.3, 0.96, 0.22, goldMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-40.65, y2 + 0.48, -22.5, 17.7, 0.96, 0.22, goldMat, { collider: true, raycast: true });
    // Escritorios ejecutivos y caja fuerte de gerencia
    bankMainBatch.addBox(-54.8, y2 + 0.45, -36.5, 2.6, 0.9, 1.3, woodPlankMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-54.8, y2 + 0.45, -19.5, 2.6, 0.9, 1.3, woodPlankMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-35.8, y2 + 0.45, -37.2, 3.0, 0.9, 1.3, woodPlankMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-35.8, y2 + 0.45, -18.8, 3.0, 0.9, 1.3, woodPlankMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-56.2, y2 + 1.1, -28, 0.9, 2.2, 4.0, darkMetalMat, { collider: true, raycast: true });
    bankMainBatch.addBox(-53.35, 9.3, -28, 1.1, 0.12, 16.0, interiorLightMat);
  }

  // ESCALERA INTERIOR DEL ATRIO A LA 2ª PLANTA: sube de este (X=-34.0, Y=0) a oeste (X=-45.0, Y=4.5) en Z=-32.3
  {
    const upSteps = 16;
    const upRun = 11.0 / upSteps;
    const upRise = 4.5 / upSteps;
    for (let i = 0; i < upSteps; i++) {
      const top = (i + 1) * upRise;
      const sx = -34.0 - (i + 0.5) * upRun;
      const h = Math.max(0.24, top);
      bankMainBatch.addBox(sx, h * 0.5, -32.3, upRun + 0.04, h, 2.4, marbleMat);
      bankMainBatch.addBox(sx, top + 0.02, -32.3, upRun, 0.04, 2.1, bankCarpetMat);
    }
    // Barandilla lateral sur de la escalera inclinada
    bankMainBatch.addBox(-39.5, 2.75, -31.15, 11.2, 0.24, 0.16, goldMat, { rotZ: -Math.atan2(4.5, 11.0) });
    ctx.addRampSurface?.({
      minX: -45.0,
      maxX: -34.0,
      minZ: -33.5,
      maxZ: -31.1,
      cx: -39.5,
      cz: -32.3,
      halfW: 5.5,
      halfD: 1.2,
      rotY: 0,
      startY: 4.5,
      endY: 0,
      axis: 'x',
      isStairs: true,
    });
  }
  buildUpgradedBankExtras(ctx, heistMats, bankMainBatch, bankVaultBatch, -4.2);
  bankMainBatch.flush(ctx, 0, 0, 0);

  // ESCALERA AL SÓTANO (ala sureste Z=-19.5): desciende de X=-35.0 (Y=0) a X=-46.0 (Y=-4.2) sin chocar con la bóveda
  const downSteps = 15;
  const downRun = 11.0 / downSteps;
  const downRise = 4.2 / downSteps;
  for (let i = 0; i < downSteps; i++) {
    const top = -(i + 1) * downRise;
    const cx = -35.0 - (i + 0.5) * downRun;
    const stepHeight = top + 4.25;
    bankVaultBatch.addBox(cx, top - stepHeight / 2, -19.5, downRun + 0.03, stepHeight, 3.4, marbleMat);
    bankVaultBatch.addBox(cx, top + 0.02, -19.5, downRun, 0.04, 3.1, bankCarpetMat);
  }
  ctx.addRampSurface?.({
    minX: -46.0,
    maxX: -35.0,
    minZ: -21.2,
    maxZ: -17.8,
    cx: -40.5,
    cz: -19.5,
    halfW: 5.5,
    halfD: 1.7,
    rotY: 0,
    startY: -4.2,
    endY: 0,
    axis: 'x',
    isStairs: true,
  });

  // SÓTANO Y CÁMARA ACORAZADA (Y = -4.2)
  const vaultY = -4.2;
  bankVaultBatch.addBox(-44, -4.5, -28, 26.4, 0.6, 24.4, marbleMat, { collider: true, raycast: true, receiveShadow: enableShadows });
  bankVaultBatch.addBox(-56.8, -2.2, -28, 0.8, 4.0, 24.4, bankStoneMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-31.2, -2.2, -28, 0.8, 4.0, 24.4, bankStoneMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-44, -2.2, -16.2, 26.4, 4.0, 0.8, bankStoneMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-44, -2.2, -39.8, 26.4, 4.0, 0.8, bankStoneMat, { collider: true, raycast: true });

  // Techo estructural del sótano con el hueco exacto para las escaleras en Z=[-21.2, -17.8]
  bankVaultBatch.addBox(-51.6, -0.25, -28, 11.2, 0.45, 24.4, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-32.9, -0.25, -28, 4.2, 0.45, 24.4, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-40.5, -0.25, -30.7, 11.0, 0.45, 19.0, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-40.5, -0.25, -16.8, 11.0, 0.45, 2.0, bankTrimMat, { collider: true, raycast: true });

  // Cámara acorazada blindada al oeste (X=-56.4..-47.5, Z=-34.5..-21.5) con arco hacia el vestíbulo subterráneo
  bankVaultBatch.addBox(-51.9, -2.2, -34.5, 9.4, 4.0, 0.8, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-51.9, -2.2, -21.5, 9.4, 4.0, 0.8, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-47.5, -2.2, -32.2, 0.8, 4.0, 4.6, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-47.5, -2.2, -23.8, 0.8, 4.0, 4.6, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-47.5, -0.7, -28.0, 0.8, 1.0, 3.8, bankTrimMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-51.9, vaultY + 0.02, -28, 9.0, 0.06, 12.2, darkMetalMat);

  // Cajas de seguridad y lingotes dentro de la bóveda
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const bz = -32.8 + col * 1.5;
      const by = -3.7 + row * 0.78;
      bankVaultBatch.addBox(-56.2, by, bz, 0.3, 0.68, 1.2, bankTrimMat);
      bankVaultBatch.addBox(-56.02, by, bz, 0.08, 0.1, 0.5, goldMat);
    }
  }
  [[-54.2, -23.8], [-52.6, -23.8], [-54.2, -32.2]].forEach(([gx, gz]) => {
    bankVaultBatch.addBox(gx, vaultY + 0.35, gz, 1.1, 0.7, 0.9, goldMat);
    bankVaultBatch.addBox(gx, vaultY + 0.72, gz - 0.1, 0.8, 0.16, 0.5, goldMat);
  });

  // Puesto de control subterráneo e iluminación interior correctamente ubicada
  bankVaultBatch.addBox(-36.2, vaultY + 0.55, -28.5, 1.4, 1.1, 3.8, darkMetalMat, { collider: true, raycast: true });
  bankVaultBatch.addBox(-36.2, vaultY + 1.16, -28.5, 1.6, 0.12, 4.0, bankTrimMat);
  bankVaultBatch.addBox(-36.2, vaultY + 1.45, -28.5, 0.12, 0.48, 1.4, cyanNeonMat);
  [-34.0, -28.0].forEach((lz) => bankVaultBatch.addBox(-39.5, -0.54, lz, 10, 0.12, 1.1, bankLampMat));
  bankVaultBatch.addBox(-52.0, -0.54, -28, 7.5, 0.12, 1.1, bankLampMat);
  bankFloor(bankVaultBatch, -42.5, -28, 9.0, 4.2, bankCarpetMat, vaultY + 0.04);
  bankVaultBatch.addBox(-52.0, -0.8, -28, 0.4, 0.4, 0.4, bankAlarmMat);
  bankVaultBatch.flush(ctx, 0, 0, 0);

  // Puerta acorazada circular y hojas dobles articuladas
  const vaultPivot = new THREE.Group();
  vaultPivot.position.set(-47.05, -2.45, -29.85);
  vaultPivot.rotation.y = 1.42;
  ctx.group.add(vaultPivot);
  const vaultDoor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.7, 1.7, 0.4, 24)), darkMetalMat);
  vaultDoor.rotation.z = Math.PI / 2;
  vaultDoor.position.set(0, 0, 1.8);
  vaultPivot.add(vaultDoor);
  const vaultRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.36, 0.12, 8, 24)), goldMat);
  vaultRing.rotation.y = Math.PI / 2;
  vaultRing.position.set(0.22, 0, 1.8);
  vaultPivot.add(vaultRing);
  const vaultBarH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.26, 2.6)), goldMat);
  vaultBarH.position.set(0.26, 0, 1.8);
  vaultPivot.add(vaultBarH);
  const vaultBarV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.6, 0.26)), goldMat);
  vaultBarV.position.set(0.26, 0, 1.8);
  vaultPivot.add(vaultBarV);
  const vaultHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.31, 0.31, 0.24, 12)), bankTrimMat);
  vaultHub.rotation.z = Math.PI / 2;
  vaultHub.position.set(0.28, 0, 1.8);
  vaultPivot.add(vaultHub);
  [-1.55, 1.55].forEach((oz) => {
    const hinge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.5, 0.3)), goldMat);
    hinge.position.set(-0.2, 0, 1.8 + oz);
    vaultPivot.add(hinge);
  });

  const bankDoorPanel = (
    hx: number,
    hz: number,
    w: number,
    h: number,
    rotY: number,
    mat: THREE.Material,
    baseY = 0
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(hx, baseY, hz);
    pivot.rotation.y = rotY;
    const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.16)), mat);
    leaf.position.set(w / 2, h / 2, 0);
    pivot.add(leaf);
    const inset = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.66, h * 0.5, 0.06)), goldMat);
    inset.position.set(0, 0.4, 0.1);
    leaf.add(inset);
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 6)), goldMat);
    knob.position.set(w * 0.4, 0, 0.13);
    leaf.add(knob);
    ctx.group.add(pivot);
  };
  // Hojas dobles abiertas en el pórtico este y en los accesos laterales norte/sur
  bankDoorPanel(-30.4, -30.5, 2.5, 4.6, -Math.PI / 2 - 1.15, bankDoorMat);
  bankDoorPanel(-30.4, -25.5, 2.5, 4.6, Math.PI / 2 + 1.15, bankDoorMat);
  bankDoorPanel(-39.0, -40.5, 1.45, 3.7, -1.15, bankDoorMat);
  bankDoorPanel(-36.0, -40.5, 1.45, 3.7, Math.PI + 1.15, bankDoorMat);
  bankDoorPanel(-51.5, -15.5, 1.45, 3.7, 1.15, bankDoorMat);
  bankDoorPanel(-48.5, -15.5, 1.45, 3.7, Math.PI - 1.15, bankDoorMat);

  // Caja Fuerte blindada en el sótano (junto a la bóveda en X=-46.45, Z=-32.8 mirando hacia el vestíbulo subterráneo +X)
  {
    const safeGroup = new THREE.Group();
    safeGroup.position.set(-46.45, vaultY + 0.04, -32.8);
    safeGroup.rotation.y = Math.PI;
    const safeW = 1.06;
    const safeH = 1.72;
    const safeD = 1.28;
    const safeShellMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.76, roughness: 0.36 })
    );
    const safeInnerMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f141c, metalness: 0.58, roughness: 0.52 })
    );
    const cashGreenMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, metalness: 0.08 })
    );
    const dialFaceMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.25, roughness: 0.45 })
    );

    // Cápsula exterior abierta hacia el este (+X tras rotar Math.PI)
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, safeH, safeD)), safeShellMat);
    backWall.position.set(safeW * 0.5 - 0.07, safeH * 0.5, 0);
    const topWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(safeW, 0.14, safeD)), safeShellMat);
    topWall.position.set(0, safeH - 0.07, 0);
    const botWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(safeW, 0.14, safeD)), safeShellMat);
    botWall.position.set(0, 0.07, 0);
    const northWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(safeW, safeH, 0.14)), safeShellMat);
    northWall.position.set(0, safeH * 0.5, -safeD * 0.5 + 0.07);
    const southWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(safeW, safeH, 0.14)), safeShellMat);
    southWall.position.set(0, safeH * 0.5, safeD * 0.5 - 0.07);
    const shelfMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(safeW - 0.26, 0.06, safeD - 0.28)), safeInnerMat);
    shelfMid.position.set(0.06, 0.86, 0);
    const frameTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, safeH + 0.06, safeD + 0.06)), goldMat);
    frameTrim.position.set(-safeW * 0.5 + 0.04, safeH * 0.5, 0);
    const frameInnerCut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, safeH - 0.24, safeD - 0.24)), safeInnerMat);
    frameInnerCut.position.set(-safeW * 0.5 + 0.04, safeH * 0.5, 0);
    safeGroup.add(backWall, topWall, botWall, northWall, southWall, shelfMid, frameTrim, frameInnerCut);

    // Botín interior: lingotes de oro y fajos de billetes
    const lootGroup = new THREE.Group();
    const ingotGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.14));
    const cashGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.12));
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const ingot = new THREE.Mesh(ingotGeo, goldMat);
        ingot.position.set(0.12 - row * 0.12, 0.94 + row * 0.1, -0.3 + col * 0.28);
        lootGroup.add(ingot);
      }
    }
    for (let b = 0; b < 4; b++) {
      const cash = new THREE.Mesh(cashGeo, cashGreenMat);
      cash.position.set(0.06 - (b % 2) * 0.18, 0.2 + Math.floor(b / 2) * 0.1, -0.24 + (b % 2) * 0.42);
      lootGroup.add(cash);
    }
    safeGroup.add(lootGroup);

    // Puerta blindada con bisagra lateral
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-safeW * 0.5 + 0.02, safeH * 0.5, safeD * 0.5 - 0.1);
    const doorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, safeH - 0.24, safeD - 0.2)), safeShellMat);
    doorPanel.position.set(-0.04, 0, -(safeD - 0.2) * 0.5);
    const doorRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, safeH - 0.34, safeD - 0.3)), goldMat);
    doorRim.position.set(-0.09, 0, -(safeD - 0.2) * 0.5);
    doorPivot.add(doorPanel, doorRim);

    // Tres pasadores de acero en el canto de la puerta
    [-0.45, 0, 0.45].forEach((by) => {
      const bolt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10)), goldMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(-0.03, by, -(safeD - 0.16));
      doorPivot.add(bolt);
    });

    // Dial giratorio combinado + indicador rojo en la cara exterior
    const dialPlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 20)), dialFaceMat);
    dialPlate.rotation.z = Math.PI / 2;
    dialPlate.position.set(-0.115, 0.16, -(safeD - 0.2) * 0.5);
    const dialMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.105, 0.055, 20)), goldMat);
    dialMesh.rotation.z = Math.PI / 2;
    dialMesh.position.set(-0.14, 0.16, -(safeD - 0.2) * 0.5);
    const dialNotch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.075, 0.02)), bankAlarmMat);
    dialNotch.position.set(-0.005, 0.045, 0);
    dialMesh.add(dialNotch);
    doorPivot.add(dialPlate, dialMesh);

    // Timón de apertura de 3 radios
    const handleGroup = new THREE.Group();
    handleGroup.position.set(-0.14, -0.14, -(safeD - 0.2) * 0.5);
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 12)), goldMat);
    hub.rotation.z = Math.PI / 2;
    handleGroup.add(hub);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8)), goldMat);
      spoke.rotation.x = (s * Math.PI * 2) / 3;
      spoke.position.set(-0.02, 0, 0);
      handleGroup.add(spoke);
    }
    doorPivot.add(handleGroup);

    safeGroup.add(doorPivot);
    ctx.group.add(safeGroup);
    ctx.addBoxCollider?.({
      minX: -46.45 - safeW * 0.55,
      maxX: -46.45 + safeW * 0.55,
      minY: vaultY,
      maxY: vaultY + safeH + 0.15,
      minZ: -32.8 - safeD * 0.52,
      maxZ: -32.8 + safeD * 0.52,
    });
    ctx.raycastMeshes.push(backWall, doorPanel);
    ctx.setLobbySafeRig?.({
      heistId: 'banco_hall',
      doorPivot,
      dialMesh,
      handleGroup,
      lootGroup,
    });
  }

  registerHeistSpot('banco', 'Banco Central · Bóveda', -52.0, -28, 5200, 5.2, 'bank', vaultY);
  registerHeistSpot('banco_hall', 'Banco Central · Caja Fuerte', -45.0, -32.8, 3400, 3.2, 'bank', vaultY);

  // --- HEIST 2: CASINO DORADO PLAZA (-112, -28) — Upgraded Art-Deco Grand Palace ---
  buildUpgradedCasino(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('casino', 'Casino Dorado', -112, -28, 2400, 3.4, 'casino');

  // --- HEIST 3: JOYERÍA DIAMOND (+40, +28) — Upgraded Luxury Marble & Brass Flagship ---
  buildUpgradedJewelry(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('joyeria', 'Joyería Diamond', 40, 28, 1800, 3.0, 'jewelry');

  // --- HEIST 4: ALMACÉN BLINDADO TECH (+40, -28) — Upgraded Armored Data & Cargo Bunker ---
  buildUpgradedWarehouse(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('almacen', 'Almacén Blindado', 40, -28, 1500, 2.8, 'warehouse');

  // --- HEIST 5: SUPERMERCADO 24/7 (+40, +88) — Upgraded Modern Corner Supermarket + 2 Fast Cash Registers ---
  buildUpgradedSupermarket(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('tienda', 'Supermercado 24/7 · Caja Fuerte', 40, 88, 1200, 2.2, 'market');
  registerHeistSpot('tienda_caja1', 'Caja Registradora 1 · Súper', 34.5, 82.6, 650, 1.5, 'market', 0, 'none');
  registerHeistSpot('tienda_caja2', 'Caja Registradora 2 · Súper', 34.5, 93.4, 650, 1.5, 'market', 0, 'none');

  // --- HEIST 6: PUERTO DE CONTENEDORES & ADUANA (-206, +88) — Upgraded Maritime Customs Hub ---
  buildUpgradedPortCustoms(ctx, heistMats, enableShadows);
  registerHeistSpot('puerto', 'Puerto Aduana', -206, 88, 2100, 3.2, 'port');

  // --- HEIST 7: GRAN GASOLINERA V8 NORTE (-112, -82) ---
  buildUpgradedGasStation(
    ctx,
    heistMats,
    spawnProp,
    -112,
    -82,
    1,
    brickMat,
    hazardMat,
    robberRedMat,
    'V8 FUEL',
    '#fbbf24',
    0xf59e0b,
    enableShadows
  );
  registerHeistSpot('gasolinera_norte_c1', 'Caja 1 · Gasolinera Norte', -115.4, -97.0, 650, 1.7, 'gas_station', 0, 'register');
  registerHeistSpot('gasolinera_norte_c2', 'Caja 2 · Gasolinera Norte', -108.6, -97.0, 700, 1.9, 'gas_station', 0, 'register');

  // --- HEIST 8: GASOLINERA AEROPUERTO SUR (+108, +82) ---
  buildUpgradedGasStation(
    ctx,
    heistMats,
    spawnProp,
    108,
    82,
    -1,
    citySlabMat,
    policeBlueMat,
    policeBlueMat,
    'AERO FUEL',
    '#38bdf8',
    0x0ea5e9,
    enableShadows
  );
  registerHeistSpot('gasolinera_sur', 'Caja · Gasolinera Aeropuerto', 108, 97.0, 1600, 2.2, 'gas_station', 0, 'register');

  // --- HEIST 11: BASE MILITAR OMEGA (-300, -90) — Fortified Compound, Tank, Radar & Classified Heist ---
  buildMilitaryBase(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('base_militar_ojiva', 'Base Militar · Ojiva Clasificada', -311, -90, 6800, 5.8, 'military', 0, 'military');
  registerHeistSpot('base_militar_arsenal', 'Base Militar · Arsenal Táctico', -292, -101, 2200, 3.0, 'military', 0, 'safe');

  // --- HEIST 12: CYBER TECH & FARMACIA 24H (-300, +90) — Breakable Glass Store, 2 Registers & 2 Display Cases ---
  buildTechPharmacyStore(ctx, heistMats, spawnProp, enableShadows);
  registerHeistSpot('tech_caja1', 'Caja 1 · Cyber Tech 24H', -293.5, 85.0, 750, 1.6, 'tech_store', 0, 'register');
  registerHeistSpot('tech_caja2', 'Caja 2 · Farmacia 24H', -293.5, 95.0, 750, 1.6, 'tech_store', 0, 'register');

  // --- HEIST 13: CONVOY BLINDADO (+40, +214) — Armored Cash Transport Ambush Plaza ---
  buildArmoredConvoyHeist(ctx, heistMats, enableShadows);
  registerHeistSpot('convoy_blindado', 'Convoy Blindado · Lingotes', 40, 214, 3600, 3.8, 'convoy', 0, 'convoy');

  // --- HEIST 14 & 15: CAJEROS ATM CALLEJEROS (Hackeo / Robo Rápido en Acera) ---
  registerHeistSpot('atm_banco', 'Cajero ATM · Plaza Banco', -28.4, -36.5, 950, 1.6, 'atm', 0, 'atm');
  registerHeistSpot('atm_plaza', 'Cajero ATM · Avenida Comercial', 24.5, 46.0, 950, 1.6, 'atm', 0, 'atm');

  // 8. Urban Skyscrapers, Art-Deco Towers, Neo-Tech Offices, Brick Lofts & Grand Hotels (5 distinct architectural styles!)
  const towers: Array<{ x: number; z: number; w: number; h: number; d: number; mat: THREE.Material; style?: number }> = [
    { x: -40, z: -90, w: 24, h: 30, d: 24, mat: artDecoMat, style: 1 },
    { x: 40, z: -90, w: 24, h: 34, d: 24, mat: towerGlassMat, style: 0 },
    { x: 110, z: -90, w: 24, h: 28, d: 24, mat: modernDarkMat, style: 2 },
    { x: 110, z: -28, w: 24, h: 36, d: 26, mat: towerGlassMat, style: 0 },
    { x: 110, z: 28, w: 24, h: 30, d: 26, mat: spanishPlasterMat, style: 4 },
    { x: -196, z: -90, w: 26, h: 26, d: 26, mat: artDecoMat, style: 1 },
    { x: -196, z: -28, w: 26, h: 34, d: 28, mat: modernDarkMat, style: 2 },
    { x: -196, z: 28, w: 26, h: 24, d: 28, mat: brickMat, style: 3 },
    { x: -112, z: -156, w: 24, h: 26, d: 24, mat: towerGlassMat, style: 0 },
    { x: -112, z: 162, w: 24, h: 22, d: 24, mat: brickMat, style: 3 },
    { x: 40, z: 162, w: 24, h: 30, d: 24, mat: modernDarkMat, style: 2 },
    { x: 110, z: 162, w: 24, h: 26, d: 24, mat: spanishPlasterMat, style: 4 },
    // Outer-district mid-rise & landmark towers (cleanly inside blocks)
    { x: -300, z: -252, w: 28, h: 32, d: 28, mat: towerGlassMat, style: 0 },
    { x: -300, z: -302, w: 26, h: 26, d: 24, mat: brickMat, style: 3 },
    { x: -206, z: -260, w: 28, h: 34, d: 28, mat: artDecoMat, style: 1 },
    { x: -206, z: 258, w: 26, h: 28, d: 26, mat: modernDarkMat, style: 2 },
    { x: -112, z: 258, w: 28, h: 26, d: 26, mat: brickMat, style: 3 },
    { x: -40, z: -260, w: 28, h: 32, d: 26, mat: towerGlassMat, style: 0 },
    { x: 40, z: -260, w: 26, h: 28, d: 26, mat: spanishPlasterMat, style: 4 },
    { x: 110, z: -260, w: 24, h: 26, d: 24, mat: artDecoMat, style: 1 },
    { x: -40, z: 268, w: 26, h: 24, d: 26, mat: spanishPlasterMat, style: 4 },
    { x: 40, z: 268, w: 26, h: 30, d: 26, mat: modernDarkMat, style: 2 },
    { x: 110, z: 292, w: 24, h: 26, d: 24, mat: citySlabMat, style: 1 },
    { x: 205, z: -308, w: 24, h: 28, d: 24, mat: towerGlassMat, style: 0 },
    { x: 205, z: 308, w: 24, h: 30, d: 24, mat: modernDarkMat, style: 2 },
    // 4 new landmark apartment & commercial towers in clear outer-north/south blocks
    { x: -40, z: -305, w: 24, h: 26, d: 22, mat: brickMat, style: 3 },
    { x: 40, z: -305, w: 24, h: 34, d: 22, mat: artDecoMat, style: 1 },
    { x: 110, z: -305, w: 22, h: 28, d: 22, mat: spanishPlasterMat, style: 4 },
    { x: -40, z: 305, w: 22, h: 28, d: 22, mat: towerGlassMat, style: 0 },
  ];
  // Shared lightweight geometries for all 29 working 3D building elevators (high FPS!)
  const elevCabW = 3.0;
  const elevCabD = 2.5;
  const elevCabH = 3.12;
  const elevFloorGeo = trackGeo(new THREE.BoxGeometry(elevCabW, 0.14, elevCabD));
  const elevCeilGeo = trackGeo(new THREE.BoxGeometry(elevCabW, 0.14, elevCabD));
  const elevCeilLightGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.05, 1.55));
  const elevBackGeo = trackGeo(new THREE.BoxGeometry(elevCabW - 0.1, elevCabH, 0.1));
  const elevSideGeo = trackGeo(new THREE.BoxGeometry(0.1, elevCabH, elevCabD - 0.1));
  const elevRailGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.07, 0.07));
  const elevPanelGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.24));
  const elevDoorGeo = trackGeo(new THREE.BoxGeometry(1.44, 2.94, 0.08));

  const towerStyleNames = [
    'Torre Corporativa',
    'Edificio Empire',
    'Torre Neo-Tech',
    'Lofts Urbanos',
    'Grand Hotel',
  ];

  towers.forEach((t, idx) => {
    const tb = new BuildingBatcher();
    const style = t.style ?? idx % 5; // 0=Glass Corporate, 1=Art-Deco Empire, 2=Neo-Tech Dark, 3=Brick Loft Retail, 4=Mediterranean Hotel
    const wallT = 0.62;
    const lobbyH = 4.6;
    const storyH = 4.2;
    const numUpperFloors = Math.max(3, Math.min(5, Math.round((t.h - lobbyH) / storyH)));
    const roofY = lobbyH + numUpperFloors * storyH;
    const doorW = 3.8;
    const doorH = 3.4;
    const hw = t.w / 2;
    const hd = t.d / 2;
    const sideW = (t.w - doorW) / 2;
    const isGlassTower = style === 0;
    const isArtDeco = style === 1;
    const isNeoTech = style === 2;
    const isBrickLoft = style === 3;
    const isHotel = style === 4;

    const buildingName = `${towerStyleNames[style]} #${idx + 1}`;
    const facadeMat = isGlassTower
      ? curtainWallMat
      : isArtDeco
      ? artDecoMat
      : isNeoTech
      ? modernDarkMat
      : isBrickLoft
      ? brickMat
      : spanishPlasterMat;
    const trimMat = isArtDeco || isHotel ? brassMat : isNeoTech ? cyanNeonMat : darkMetalMat;
    const lobbyWallMat = isBrickLoft ? drywallMat : isHotel ? wallpaperMat : marbleMat;
    const lobbyFloorMat = isBrickLoft ? woodPlankMat : marbleMat;
    const upperFloorMat = isBrickLoft ? woodPlankMat : isHotel ? carpetMat : isArtDeco ? marbleMat : ceramicMat;
    const upperWallMat = isHotel ? wallpaperMat : isArtDeco ? stuccoMat : drywallMat;
    const accentSofaMat = isHotel || isArtDeco ? sofaWarmMat : sofaSlateMat;

    // Central vertical elevator shaft coordinates (open shaft all the way from PB to Azotea!)
    const shaftZ = -hd + wallT + elevCabD * 0.5 + 0.16;
    const shaftFrontZ = shaftZ + elevCabD * 0.5;
    const shaftHalfW = elevCabW * 0.5 + 0.18; // 1.68m
    const totalShaftH = roofY + 3.5;

    // Helper: 3-piece floor/roof slab leaving the central elevator shaft 100% hollow
    const addSlottedSlab = (slabCenterY: number, mat: THREE.Material, castShad: boolean) => {
      const innerW = t.w - wallT * 2;
      const frontD = hd - wallT - shaftFrontZ;
      if (frontD > 0.2) {
        tb.addBox(0, slabCenterY, shaftFrontZ + frontD * 0.5, innerW, 0.26, frontD, mat, {
          collider: true,
          raycast: true,
          receiveShadow: true,
          castShadow: castShad,
        });
      }
      const backD = shaftFrontZ - (-hd + wallT);
      const wingW = hw - wallT - (shaftHalfW + 0.17);
      if (wingW > 0.2 && backD > 0.2) {
        const backCZ = -hd + wallT + backD * 0.5;
        tb.addBox(-hw + wallT + wingW * 0.5, slabCenterY, backCZ, wingW, 0.26, backD, mat, {
          collider: true,
          raycast: true,
          receiveShadow: true,
        });
        tb.addBox(hw - wallT - wingW * 0.5, slabCenterY, backCZ, wingW, 0.26, backD, mat, {
          collider: true,
          raycast: true,
          receiveShadow: true,
        });
      }
    };

    // === 1. PLANTA BAJA (VESTÍBULO TRANSITABLE CON ACCESO DIRECTO AL ELEVADOR) ===
    tb.addBox(0, 0.04, 0, t.w - 0.6, 0.08, t.d - 0.6, lobbyFloorMat, { receiveShadow: true });
    tb.addBox(0, 0.09, 1.2, 4.6, 0.03, t.d - 5.2, isHotel ? sofaWarmMat : carpetMat);
    // Zócalo perimetral de piedra / metal
    tb.addBox(0, 0.55, -hd - 0.04, t.w + 0.16, 1.1, 0.18, isNeoTech ? darkMetalMat : stoneAshlarMat);
    tb.addBox(-hw - 0.04, 0.55, 0, 0.18, 1.1, t.d + 0.16, isNeoTech ? darkMetalMat : stoneAshlarMat);
    tb.addBox(hw + 0.04, 0.55, 0, 0.18, 1.1, t.d + 0.16, isNeoTech ? darkMetalMat : stoneAshlarMat);
    // Muros del vestíbulo
    tb.addBox(0, lobbyH / 2, -hd + wallT / 2, t.w, lobbyH, wallT, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    tb.addBox(-hw + wallT / 2, lobbyH / 2, 0, wallT, lobbyH, t.d - wallT * 2, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    tb.addBox(hw - wallT / 2, lobbyH / 2, 0, wallT, lobbyH, t.d - wallT * 2, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    // Muro frontal (+Z) con puerta ancha + dintel
    tb.addBox(-hw + sideW / 2, lobbyH / 2, hd - wallT / 2, sideW, lobbyH, wallT, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    tb.addBox(hw - sideW / 2, lobbyH / 2, hd - wallT / 2, sideW, lobbyH, wallT, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    tb.addBox(0, doorH + (lobbyH - doorH) / 2, hd - wallT / 2, doorW, lobbyH - doorH, wallT, facadeMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    // Revestimiento interior cálido del vestíbulo (laterales del hueco de ascensor)
    tb.addBox(-hw + wallT + 0.06, lobbyH / 2, 0, 0.08, lobbyH - 0.3, t.d - wallT * 2 - 0.2, lobbyWallMat);
    tb.addBox(hw - wallT - 0.06, lobbyH / 2, 0, 0.08, lobbyH - 0.3, t.d - wallT * 2 - 0.2, lobbyWallMat);
    // Escaparates comerciales, pilares de entrada y marquesina
    tb.addBox(-hw + sideW * 0.5, 2.1, hd + 0.04, sideW * 0.72, 2.6, 0.1, winLitMat);
    tb.addBox(hw - sideW * 0.5, 2.1, hd + 0.04, sideW * 0.72, 2.6, 0.1, winLitMat);
    tb.addBox(-doorW * 0.5 - 0.22, 1.9, hd + 0.2, 0.42, 3.8, 0.42, isArtDeco || isHotel ? brassMat : darkMetalMat);
    tb.addBox(doorW * 0.5 + 0.22, 1.9, hd + 0.2, 0.42, 3.8, 0.42, isArtDeco || isHotel ? brassMat : darkMetalMat);
    tb.addBox(
      0,
      doorH + 0.28,
      hd + 0.95,
      isBrickLoft ? t.w * 0.9 : doorW + 2.2,
      0.3,
      1.8,
      isBrickLoft || isHotel ? (idx % 2 === 0 ? awningRedMat : awningBlueMat) : darkMetalMat
    );
    tb.addBox(0, lobbyH - 0.12, hd + 0.12, t.w + 0.4, 0.34, 0.3, isArtDeco ? stoneAshlarMat : darkMetalMat);

    // Interior del vestíbulo: recepción a la izquierda (dejando pasillo directo al elevador!), sofás a la derecha y jardineras
    tb.addBox(-hw + 4.8, 0.55, -hd + 5.6, 4.4, 1.1, 1.15, isNeoTech ? modernDarkMat : darkWoodMat, {
      collider: true,
      raycast: true,
    });
    tb.addBox(-hw + 4.8, 1.12, -hd + 5.6, 4.55, 0.08, 1.25, marbleMat);
    tb.addBox(-hw + 4.1, 1.48, -hd + 5.5, 0.95, 0.55, 0.08, tvScreenMat);
    tb.addBox(-hw + 5.5, 1.48, -hd + 5.5, 0.95, 0.55, 0.08, tvScreenMat);
    // Waiting lounge sofas (right side & left front, keeping center elevator corridor clear!)
    tb.addBox(hw - 2.3, 0.38, 1.2, 1.1, 0.56, 3.6, accentSofaMat, { collider: true, raycast: true });
    tb.addBox(hw - 1.9, 0.72, 1.2, 0.32, 0.52, 3.6, accentSofaMat);
    tb.addBox(-hw + 2.3, 0.38, 3.2, 1.1, 0.56, 3.0, accentSofaMat, { collider: true, raycast: true });
    tb.addBox(-hw + 1.9, 0.72, 3.2, 0.32, 0.52, 3.0, accentSofaMat);
    // Potted lobby planters framing the interior doorway
    tb.addBox(-doorW * 0.5 - 1.2, 0.45, hd - 2.0, 0.9, 0.9, 0.9, stoneAshlarMat);
    tb.addBox(-doorW * 0.5 - 1.2, 1.35, hd - 2.0, 1.1, 1.0, 1.1, leafMat);
    tb.addBox(doorW * 0.5 + 1.2, 0.45, hd - 2.0, 0.9, 0.9, 0.9, stoneAshlarMat);
    tb.addBox(doorW * 0.5 + 1.2, 1.35, hd - 2.0, 1.1, 1.0, 1.1, leafMat);
    // Warm recessed ceiling light panels in lobby
    tb.addBox(0, lobbyH - 0.2, 1.4, 3.6, 0.1, 2.2, interiorLightMat);
    tb.addBox(-hw * 0.45, lobbyH - 0.2, -hd * 0.25, 2.6, 0.1, 1.2, interiorLightMat);
    tb.addBox(hw * 0.45, lobbyH - 0.2, -hd * 0.25, 2.6, 0.1, 1.2, interiorLightMat);

    // === 2. HUECO VERTICAL DEL ELEVADOR (DE PB HASTA LA AZOTEA) ===
    tb.addBox(-shaftHalfW, totalShaftH * 0.5, shaftZ, 0.34, totalShaftH, elevCabD + 0.46, darkMetalMat, {
      collider: true,
      raycast: true,
    });
    tb.addBox(shaftHalfW, totalShaftH * 0.5, shaftZ, 0.34, totalShaftH, elevCabD + 0.46, darkMetalMat, {
      collider: true,
      raycast: true,
    });
    // Marco puerta elevador PB + dintel + indicador luminoso
    tb.addBox(0, 3.12 + (lobbyH - 3.12) * 0.5, shaftFrontZ, 3.4, lobbyH - 3.12, 0.3, darkMetalMat, {
      collider: true,
      raycast: true,
    });
    tb.addBox(0, 3.24, shaftFrontZ + 0.18, 1.2, 0.22, 0.08, isArtDeco ? goldMat : cyanNeonMat);
    tb.addBox(1.88, 1.35, shaftFrontZ + 0.18, 0.26, 0.54, 0.08, darkMetalMat); // Botonera llamada PB
    tb.addBox(1.88, 1.35, shaftFrontZ + 0.23, 0.12, 0.26, 0.04, greenLampMat);

    const floorDefs: ElevatorFloorDef[] = [{ label: 'PB', y: 0 }];
    const midRobFloor = Math.max(1, Math.floor(numUpperFloors / 2));

    // === 3. MÚLTIPLES PISOS INTERIORES TRANSITABLES, AMUEBLADOS Y CON VENTANALES PANORÁMICOS ===
    for (let fl = 1; fl <= numUpperFloors; fl++) {
      const slabY = lobbyH + (fl - 1) * storyH;
      const fy = slabY + 0.13; // Superficie pisable del piso
      const isPenthouse = fl === numUpperFloors;
      const floorMat = isPenthouse ? marbleMat : upperFloorMat;

      // Forjado con hueco exacto del elevador
      addSlottedSlab(slabY, floorMat, fl === 1 && enableShadows);

      // Marco puerta elevador en este piso + dintel + indicador luminoso + botonera
      tb.addBox(0, fy + 3.05 + (storyH - 3.18) * 0.5, shaftFrontZ, 3.4, storyH - 3.18, 0.3, darkMetalMat, {
        collider: true,
        raycast: true,
      });
      tb.addBox(0, fy + 3.2, shaftFrontZ + 0.18, 1.2, 0.2, 0.08, isPenthouse ? goldMat : cyanNeonMat);
      tb.addBox(1.88, fy + 1.32, shaftFrontZ + 0.18, 0.26, 0.52, 0.08, darkMetalMat);
      tb.addBox(1.88, fy + 1.32, shaftFrontZ + 0.23, 0.12, 0.24, 0.04, greenLampMat);

      // 4 fachadas huecas con ventanales panorámicos transparentes reales (vistas a Justice City!)
      const sillH = 1.02;
      const headH = 0.92;
      const winBandH = storyH - sillH - headH;
      const cornerW = 2.4;
      const glassSpanX = Math.max(2, t.w - cornerW * 2);
      const glassSpanZ = Math.max(2, t.d - cornerW * 2);
      const winMidY = slabY + sillH + winBandH * 0.5;

      // Pilares de esquina
      const corners: Array<[number, number]> = [
        [-hw + cornerW * 0.5, hd - wallT * 0.5],
        [hw - cornerW * 0.5, hd - wallT * 0.5],
        [-hw + cornerW * 0.5, -hd + wallT * 0.5],
        [hw - cornerW * 0.5, -hd + wallT * 0.5],
      ];
      corners.forEach(([cx, cz]) => {
        tb.addBox(cx, slabY + storyH * 0.5, cz, cornerW, storyH, wallT, facadeMat, {
          collider: true,
          raycast: true,
          castShadow: enableShadows,
        });
      });
      // Fachada Frontal (+Z): antepecho + dintel + ventanal panorámico
      tb.addBox(0, slabY + sillH * 0.5, hd - wallT * 0.5, glassSpanX, sillH, wallT, facadeMat, { collider: true, raycast: true });
      tb.addBox(0, slabY + storyH - headH * 0.5, hd - wallT * 0.5, glassSpanX, headH, wallT, facadeMat, { collider: true, raycast: true });
      tb.addBox(0, winMidY, hd - wallT * 0.5, glassSpanX, winBandH, 0.14, bankGlassMat, { collider: true, raycast: true });
      // Fachada Trasera (-Z): muro sólido tras el hueco de ascensor + ventanales laterales
      tb.addBox(0, slabY + storyH * 0.5, -hd + wallT * 0.5, 4.0, storyH, wallT, facadeMat, { collider: true, raycast: true });
      const backWinW = Math.max(1.2, hw - cornerW - 2.0);
      [-1, 1].forEach((side) => {
        const bx = side * (2.0 + backWinW * 0.5);
        tb.addBox(bx, slabY + sillH * 0.5, -hd + wallT * 0.5, backWinW, sillH, wallT, facadeMat, { collider: true, raycast: true });
        tb.addBox(bx, slabY + storyH - headH * 0.5, -hd + wallT * 0.5, backWinW, headH, wallT, facadeMat, { collider: true, raycast: true });
        tb.addBox(bx, winMidY, -hd + wallT * 0.5, backWinW, winBandH, 0.14, bankGlassMat, { collider: true, raycast: true });
      });
      // Fachadas Laterales (-X y +X): antepechos + dinteles + ventanales panorámicos
      [-1, 1].forEach((side) => {
        const wx = side * (hw - wallT * 0.5);
        tb.addBox(wx, slabY + sillH * 0.5, 0, wallT, sillH, glassSpanZ, facadeMat, { collider: true, raycast: true });
        tb.addBox(wx, slabY + storyH - headH * 0.5, 0, wallT, headH, glassSpanZ, facadeMat, { collider: true, raycast: true });
        tb.addBox(wx, winMidY, 0, 0.14, winBandH, glassSpanZ, bankGlassMat, { collider: true, raycast: true });
        tb.addBox(wx, slabY + storyH * 0.5, -hd + cornerW * 0.5, wallT, storyH, cornerW, facadeMat, { collider: true, raycast: true });
        tb.addBox(wx, slabY + storyH * 0.5, hd - cornerW * 0.5, wallT, storyH, cornerW, facadeMat, { collider: true, raycast: true });
      });
      // Cornisa exterior entre plantas
      tb.addBox(0, slabY, hd + 0.1, t.w + 0.24, 0.24, 0.22, isBrickLoft || isHotel ? stoneAshlarMat : darkMetalMat);
      tb.addBox(0, slabY, -hd - 0.1, t.w + 0.24, 0.24, 0.22, isBrickLoft || isHotel ? stoneAshlarMat : darkMetalMat);

      // Iluminación cálida de techo en cada piso
      tb.addBox(0, slabY + storyH - 0.2, 1.5, t.w * 0.48, 0.08, 1.2, interiorLightMat);
      tb.addBox(-hw * 0.45, slabY + storyH - 0.2, -hd * 0.15, 2.8, 0.08, 0.9, interiorLightMat);
      tb.addBox(hw * 0.45, slabY + storyH - 0.2, -hd * 0.15, 2.8, 0.08, 0.9, interiorLightMat);

      const isRobFloor = fl === midRobFloor || isPenthouse;
      const floorHeistIds: string[] = [];

      // Mobiliario interior variado según tipo de edificio y si es Penthouse!
      if (isHotel) {
        // Suites de Hotel con pasillo central alfombrado y 2 habitaciones amuebladas
        tb.addBox(0, fy + 0.02, 0.6, 3.6, 0.03, t.d - 5.4, sofaWarmMat);
        // Tabiques bajos / divisorios de suites dejando amplio paso
        tb.addBox(-3.6, fy + 1.9, -2.0, 0.24, 3.7, 5.2, upperWallMat, { collider: true, raycast: true });
        tb.addBox(3.6, fy + 1.9, -2.0, 0.24, 3.7, 5.2, upperWallMat, { collider: true, raycast: true });
        // Suite Oeste (Cama king + mesillas + lámparas + consola maletas)
        tb.addBox(-hw + 3.6, fy + 0.34, 1.8, 2.4, 0.34, 2.5, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(-hw + 3.6, fy + 0.62, 1.8, 2.26, 0.24, 2.38, bedLinenMat);
        tb.addBox(-hw + 3.6, fy + 0.72, 2.3, 2.3, 0.14, 1.4, bedBlanketMat);
        tb.addBox(-hw + 3.6, fy + 0.94, 0.52, 2.5, 1.1, 0.16, darkWoodMat);
        tb.addBox(-hw + 2.0, fy + 0.44, 0.85, 0.6, 0.56, 0.56, darkWoodMat);
        tb.addBox(-hw + 2.0, fy + 0.88, 0.85, 0.26, 0.3, 0.26, interiorLightMat);
        tb.addBox(-hw + 2.4, fy + 0.34, 4.6, 1.25, 0.64, 1.05, darkWoodMat, { collider: true, raycast: true });
        // Suite Este (Cama king + consola TV)
        tb.addBox(hw - 3.6, fy + 0.34, 1.8, 2.4, 0.34, 2.5, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(hw - 3.6, fy + 0.62, 1.8, 2.26, 0.24, 2.38, bedLinenMat);
        tb.addBox(hw - 3.6, fy + 0.72, 2.3, 2.3, 0.14, 1.4, isPenthouse ? goldMat : sofaWarmMat);
        tb.addBox(hw - 3.6, fy + 0.94, 0.52, 2.5, 1.1, 0.16, darkWoodMat);
        tb.addBox(hw - 2.3, fy + 0.34, 4.6, 0.68, 0.6, 2.2, darkWoodMat, { collider: true, raycast: true });
        if (!isRobFloor) {
          tb.addBox(hw - 2.2, fy + 1.15, 4.6, 0.12, 0.95, 1.75, tvScreenMat);
        } else if (isPenthouse) {
          const id1 = `edificio_${idx}_p${fl + 1}_joyas`;
          const id2 = `edificio_${idx}_p${fl + 1}_arte`;
          floorHeistIds.push(id1, id2);
          registerStealableItem(
            id1,
            `Joyas Suite VIP · ${buildingName}`,
            t.x - hw + 2.4,
            fy,
            fy + 0.66,
            t.z + 4.6,
            0.3,
            'jewelry_box',
            1150 + (idx % 4) * 100,
            1.6,
            'office'
          );
          registerStealableItem(
            id2,
            `Obra de Arte · ${buildingName}`,
            t.x + hw - 2.3,
            fy,
            fy + 0.64,
            t.z + 4.6,
            -Math.PI / 2,
            'art',
            1250 + (idx % 3) * 100,
            1.7,
            'office'
          );
        } else {
          const id1 = `edificio_${idx}_p${fl + 1}_tv`;
          const id2 = `edificio_${idx}_p${fl + 1}_maletin`;
          floorHeistIds.push(id1, id2);
          registerStealableItem(
            id1,
            `Smart TV 65" · Suite P${fl + 1}`,
            t.x + hw - 2.3,
            fy,
            fy + 0.64,
            t.z + 4.6,
            -Math.PI / 2,
            'tv',
            540 + (idx % 3) * 40,
            1.4,
            'office'
          );
          registerStealableItem(
            id2,
            `Maletín de Huésped · Suite P${fl + 1}`,
            t.x - hw + 2.4,
            fy,
            fy + 0.66,
            t.z + 4.6,
            0.25,
            'briefcase',
            680 + (idx % 4) * 50,
            1.4,
            'office'
          );
        }
      } else if (isBrickLoft) {
        // Loft Residencial Urbano: salón + cocina + dormitorio
        tb.addBox(-hw + 4.4, fy + 0.02, 2.2, 5.2, 0.03, 4.6, carpetMat);
        tb.addBox(-hw + 4.4, fy + 0.32, 0.8, 3.4, 0.46, 1.0, accentSofaMat, { collider: true, raycast: true });
        tb.addBox(-hw + 4.4, fy + 0.7, 0.4, 3.4, 0.52, 0.26, accentSofaMat);
        tb.addBox(-hw + 4.4, fy + 0.38, 2.4, 1.8, 0.1, 0.95, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(-hw + 4.4, fy + 0.38, 4.6, 2.6, 0.58, 0.68, darkWoodMat, { collider: true, raycast: true });
        if (!isRobFloor) {
          tb.addBox(-hw + 4.4, fy + 1.24, 4.7, 1.85, 0.96, 0.08, tvScreenMat);
        }
        // Cocina americana en esquina noreste
        tb.addBox(hw - 4.4, fy + 0.5, -hd + 3.2, 3.8, 0.96, 0.95, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(hw - 4.4, fy + 1.02, -hd + 3.2, 3.9, 0.08, 1.04, marbleMat);
        tb.addBox(hw - 1.9, fy + 1.12, -hd + 3.2, 0.96, 2.18, 0.96, applianceSteelMat, { collider: true, raycast: true });
        // Dormitorio este-delantero
        tb.addBox(hw - 4.0, fy + 0.34, 3.2, 2.3, 0.34, 2.45, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(hw - 4.0, fy + 0.62, 3.2, 2.16, 0.24, 2.34, bedLinenMat);
        tb.addBox(hw - 4.0, fy + 0.72, 3.7, 2.2, 0.14, 1.4, bedBlanketMat);

        if (isRobFloor) {
          if (isPenthouse) {
            const id1 = `edificio_${idx}_p${fl + 1}_tv`;
            const id2 = `edificio_${idx}_p${fl + 1}_joyas`;
            const id3 = `edificio_${idx}_p${fl + 1}_laptop`;
            floorHeistIds.push(id1, id2, id3);
            registerStealableItem(
              id1,
              `Smart TV 65" · Ático P${fl + 1}`,
              t.x - hw + 4.4,
              fy,
              fy + 0.67,
              t.z + 4.6,
              Math.PI,
              'tv',
              620 + (idx % 3) * 50,
              1.4,
              'office'
            );
            registerStealableItem(
              id2,
              `Joyero y Relojes · Ático P${fl + 1}`,
              t.x - hw + 4.4,
              fy,
              fy + 0.43,
              t.z + 2.4,
              Math.PI,
              'jewelry_box',
              940 + (idx % 4) * 60,
              1.5,
              'office'
            );
            registerStealableItem(
              id3,
              `Laptop Pro · Ático P${fl + 1}`,
              t.x + hw - 4.4,
              fy,
              fy + 1.06,
              t.z - hd + 3.2,
              0,
              'laptop',
              780 + (idx % 3) * 50,
              1.4,
              'office'
            );
          } else {
            const id1 = `edificio_${idx}_p${fl + 1}_tv`;
            const id2 = `edificio_${idx}_p${fl + 1}_consola`;
            floorHeistIds.push(id1, id2);
            registerStealableItem(
              id1,
              `Smart TV 4K · Loft P${fl + 1}`,
              t.x - hw + 4.4,
              fy,
              fy + 0.67,
              t.z + 4.6,
              Math.PI,
              'tv',
              520 + (idx % 3) * 40,
              1.35,
              'office'
            );
            registerStealableItem(
              id2,
              `Consola Next-Gen · Loft P${fl + 1}`,
              t.x - hw + 4.4,
              fy,
              fy + 0.43,
              t.z + 2.4,
              Math.PI,
              'console',
              480 + (idx % 3) * 40,
              1.3,
              'office'
            );
          }
        }
      } else if (isPenthouse) {
        // Penthouse Ejecutivo / Club de Lujo en el último piso de rascacielos
        tb.addBox(0, fy + 0.02, 2.2, t.w * 0.52, 0.03, t.d * 0.46, isArtDeco ? sofaWarmMat : carpetMat);
        // Barra de cóctel / bar ejecutivo en ala este
        tb.addBox(hw - 4.2, fy + 0.55, 0.5, 1.1, 1.08, 4.8, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(hw - 4.2, fy + 1.12, 0.5, 1.24, 0.08, 5.0, marbleMat);
        tb.addBox(hw - 2.1, fy + 1.3, 0.5, 0.5, 2.4, 4.4, isArtDeco ? brassMat : modernDarkMat, { collider: true, raycast: true });
        // Salón panorámico central con sofás en U y mesa de mármol
        tb.addBox(0, fy + 0.32, 4.6, 4.4, 0.46, 1.05, accentSofaMat, { collider: true, raycast: true });
        tb.addBox(0, fy + 0.72, 5.0, 4.4, 0.52, 0.26, accentSofaMat);
        tb.addBox(0, fy + 0.38, 2.8, 2.4, 0.12, 1.25, marbleMat, { collider: true, raycast: true });
        // Despacho del CEO en ala oeste (laptop robable directo sobre el escritorio!)
        tb.addBox(-hw + 4.4, fy + 0.78, 0.4, 2.6, 0.12, 1.25, darkWoodMat, { collider: true, raycast: true });
        tb.addBox(-hw + 4.4, fy + 0.38, 0.4, 2.4, 0.74, 1.1, isNeoTech ? modernDarkMat : darkWoodMat);

        const id1 = `edificio_${idx}_p${fl + 1}_ceo_laptop`;
        const id2 = `edificio_${idx}_p${fl + 1}_bar`;
        const id3 = `edificio_${idx}_p${fl + 1}_vip`;
        floorHeistIds.push(id1, id2, id3);
        registerStealableItem(
          id1,
          `Laptop del CEO · ${buildingName}`,
          t.x - hw + 4.4,
          fy,
          fy + 0.84,
          t.z + 0.4,
          0,
          'laptop',
          920 + (idx % 4) * 60,
          1.5,
          'office'
        );
        registerStealableItem(
          id2,
          `Licores y Cristal VIP · ${buildingName}`,
          t.x + hw - 4.2,
          fy,
          fy + 1.16,
          t.z + 0.5,
          -Math.PI / 2,
          'luxury_bar',
          980 + (idx % 3) * 80,
          1.5,
          'office'
        );
        registerStealableItem(
          id3,
          idx % 2 === 0 ? `Obra de Arte · ${buildingName}` : `Maletín VIP · ${buildingName}`,
          t.x,
          fy,
          fy + 0.44,
          t.z + 2.8,
          Math.PI,
          idx % 2 === 0 ? 'art' : 'briefcase',
          1280 + (idx % 4) * 90,
          1.6,
          'office'
        );
      } else {
        // Oficinas Corporativas / Neo-Tech / Art-Deco (mesa conferencias + escritorios PC + servidores/librerías)
        tb.addBox(0, fy + 0.02, 2.8, 6.2, 0.03, 5.2, carpetMat);
        // Mesa de conferencias central frente al ventanal
        tb.addBox(0, fy + 0.78, 3.2, 4.4, 0.12, 1.85, isArtDeco ? darkWoodMat : marbleMat, { collider: true, raycast: true });
        tb.addBox(-1.4, fy + 0.38, 3.2, 0.28, 0.76, 1.2, darkMetalMat);
        tb.addBox(1.4, fy + 0.38, 3.2, 0.28, 0.76, 1.2, darkMetalMat);
        // 4 sillas ejecutivas alrededor de la mesa
        [-1.3, 1.3].forEach((cx) => {
          tb.addBox(cx, fy + 0.46, 1.85, 0.58, 0.14, 0.56, accentSofaMat);
          tb.addBox(cx, fy + 0.82, 1.6, 0.58, 0.66, 0.1, accentSofaMat);
          tb.addBox(cx, fy + 0.46, 4.55, 0.58, 0.14, 0.56, accentSofaMat);
          tb.addBox(cx, fy + 0.82, 4.8, 0.58, 0.66, 0.1, accentSofaMat);
        });
        // Puestos de trabajo con monitores a izquierda y derecha
        [-1, 1].forEach((side) => {
          const dx = side * (hw - 3.6);
          tb.addBox(dx, fy + 0.76, -0.4, 2.2, 0.1, 1.05, woodPlankMat, { collider: true, raycast: true });
          tb.addBox(dx, fy + 0.38, -0.4, 2.0, 0.72, 0.92, isNeoTech ? modernDarkMat : darkWoodMat);
          if (!(isRobFloor && side === 1)) {
            tb.addBox(dx, fy + 1.14, -0.55, 1.15, 0.58, 0.08, tvScreenMat);
          }
          // Servidores / Librerías contra muros laterales
          tb.addBox(side * (hw - 1.3), fy + 1.15, 3.4, 0.78, 2.28, 2.8, isArtDeco ? darkWoodMat : darkMetalMat, {
            collider: true,
            raycast: true,
          });
          if (isNeoTech || isGlassTower) {
            tb.addBox(side * (hw - 1.72), fy + 1.45, 3.4, 0.06, 1.5, 2.2, cyanNeonMat);
          }
        });

        if (isRobFloor) {
          const id1 = `edificio_${idx}_p${fl + 1}_laptop`;
          const id2 = `edificio_${idx}_p${fl + 1}_mesa`;
          floorHeistIds.push(id1, id2);
          registerStealableItem(
            id1,
            `Laptop Ejecutiva · P${fl + 1}`,
            t.x + hw - 3.6,
            fy,
            fy + 0.81,
            t.z - 0.4,
            0,
            'laptop',
            580 + (idx % 4) * 40,
            1.35,
            'office'
          );
          const isTechData = isNeoTech || isGlassTower;
          registerStealableItem(
            id2,
            isTechData ? `Unidad de Datos VIP · P${fl + 1}` : `Maletín con Efectivo · P${fl + 1}`,
            t.x,
            fy,
            fy + 0.84,
            t.z + 3.2,
            Math.PI,
            isTechData ? 'server_drive' : 'briefcase',
            740 + (idx % 4) * 60,
            1.45,
            'office'
          );
        }
      }

      floorDefs.push({
        label: isPenthouse ? `P${fl + 1} ★` : `P${fl + 1}`,
        y: fy,
        heistSpotIds: floorHeistIds.length > 0 ? floorHeistIds : undefined,
      });
    }

    // === 4. AZOTEA TRANSITABLE CON CASETA DE ELEVADOR, PETO DE SEGURIDAD Y CORONACIÓN ===
    addSlottedSlab(roofY, isHotel ? terracottaMat : darkMetalMat, false);
    const roofTopY = roofY + 0.13;
    floorDefs.push({ label: 'AZOTEA', y: roofTopY });

    // Caseta de salida del elevador en la azotea (techo + muro trasero + dintel frontal abierto a +Z)
    tb.addBox(0, roofTopY + 1.72, -hd + wallT * 0.5, 3.74, 3.45, wallT, facadeMat, { collider: true, raycast: true });
    tb.addBox(0, roofTopY + 3.45, shaftZ, 3.9, 0.34, elevCabD + 0.6, darkMetalMat, { collider: true, raycast: true });
    tb.addBox(0, roofTopY + 3.16, shaftFrontZ, 3.4, 0.45, 0.3, darkMetalMat, { collider: true, raycast: true });
    tb.addBox(0, roofTopY + 3.18, shaftFrontZ + 0.18, 1.2, 0.2, 0.08, goldMat);
    tb.addBox(1.88, roofTopY + 1.32, shaftFrontZ + 0.18, 0.26, 0.52, 0.08, darkMetalMat);
    tb.addBox(1.88, roofTopY + 1.32, shaftFrontZ + 0.23, 0.12, 0.24, 0.04, greenLampMat);

    // Peto perimetral con colisión en la azotea (para no caerse accidentalmente)
    const parapetMat = isNeoTech ? darkMetalMat : isHotel ? terracottaMat : stoneAshlarMat;
    tb.addBox(0, roofTopY + 0.55, -hd - 0.15, t.w + 0.7, 1.1, 0.35, parapetMat, { collider: true, raycast: true });
    tb.addBox(0, roofTopY + 0.55, hd + 0.15, t.w + 0.7, 1.1, 0.35, parapetMat, { collider: true, raycast: true });
    tb.addBox(-hw - 0.15, roofTopY + 0.55, 0, 0.35, 1.1, t.d + 0.7, parapetMat, { collider: true, raycast: true });
    tb.addBox(hw + 0.15, roofTopY + 0.55, 0, 0.35, 1.1, t.d + 0.7, parapetMat, { collider: true, raycast: true });

    // Coronación arquitectónica (desplazada/elevada para dejar libre la salida del elevador en la azotea!)
    if (isArtDeco) {
      tb.addBox(-hw * 0.45, roofTopY + 1.4, hd * 0.35, 4.2, 2.8, 4.2, artDecoMat, { collider: true, raycast: true });
      tb.addBox(-hw * 0.45, roofTopY + 2.95, hd * 0.35, 4.5, 0.28, 4.5, brassMat);
      tb.addBox(hw * 0.45, roofTopY + 1.4, hd * 0.35, 4.2, 2.8, 4.2, artDecoMat, { collider: true, raycast: true });
      tb.addBox(hw * 0.45, roofTopY + 2.95, hd * 0.35, 4.5, 0.28, 4.5, brassMat);
      tb.addBox(0, roofTopY + 6.4, shaftZ, 0.55, 5.8, 0.55, brassMat);
    } else if (isNeoTech) {
      tb.addBox(0, roofTopY + 1.12, hd + 0.22, t.w + 0.8, 0.26, 0.26, cyanNeonMat);
      tb.addBox(0, roofTopY + 1.12, -hd - 0.22, t.w + 0.8, 0.26, 0.26, cyanNeonMat);
      tb.addBox(-1.2, roofTopY + 5.6, shaftZ, 0.28, 4.2, 0.28, darkMetalMat);
      tb.addBox(1.2, roofTopY + 5.0, shaftZ, 0.28, 3.0, 0.28, darkMetalMat);
    } else if (isHotel) {
      // Pérgola mediterránea con terraza en la azotea
      tb.addBox(0, roofTopY + 3.0, hd * 0.35, t.w * 0.56, 0.32, 4.8, terracottaMat);
      tb.addBox(-t.w * 0.24, roofTopY + 1.5, hd * 0.35, 0.36, 3.0, 0.36, spanishPlasterMat, { collider: true });
      tb.addBox(t.w * 0.24, roofTopY + 1.5, hd * 0.35, 0.36, 3.0, 0.36, spanishPlasterMat, { collider: true });
    }

    // Helipuerto en azotea de torres acristaladas altas (accesible por elevador!)
    if (isGlassTower && numUpperFloors >= 4) {
      const hy = roofTopY + 0.08;
      tb.addBox(0, hy, 2.4, 9.6, 0.1, 9.6, darkMetalMat);
      tb.addBox(-1.6, hy + 0.06, 2.4, 0.7, 0.04, 4.8, stripeYellowMat);
      tb.addBox(1.6, hy + 0.06, 2.4, 0.7, 0.04, 4.8, stripeYellowMat);
      tb.addBox(0, hy + 0.06, 2.4, 3.2, 0.04, 0.7, stripeYellowMat);
    }

    // Parteluces / pilastras verticales en las 4 fachadas
    const upperSpanH = roofY - lobbyH;
    if (isGlassTower || isArtDeco || isNeoTech) {
      const pilMat = isArtDeco ? brassMat : darkMetalMat;
      [-hw * 0.52, 0, hw * 0.52].forEach((mx) => {
        tb.addBox(mx, lobbyH + upperSpanH / 2, hd + 0.08, 0.32, upperSpanH - 0.2, 0.2, pilMat);
        tb.addBox(mx, lobbyH + upperSpanH / 2, -hd - 0.08, 0.32, upperSpanH - 0.2, 0.2, pilMat);
      });
      [-hd * 0.52, 0, hd * 0.52].forEach((mz) => {
        tb.addBox(hw + 0.08, lobbyH + upperSpanH / 2, mz, 0.2, upperSpanH - 0.2, 0.32, pilMat);
        tb.addBox(-hw - 0.08, lobbyH + upperSpanH / 2, mz, 0.2, upperSpanH - 0.2, 0.32, pilMat);
      });
    }

    // Escalera de incendios exterior + depósito de agua en torres de ladrillo
    if (isBrickLoft) {
      for (let fl = 1; fl <= Math.min(4, numUpperFloors); fl++) {
        const fyBalc = lobbyH + (fl - 1) * storyH + 0.2;
        tb.addBox(-hw - 0.55, fyBalc, 0, 1.0, 0.14, 4.6, darkMetalMat);
        tb.addBox(-hw - 1.0, fyBalc + 0.45, 0, 0.08, 0.9, 4.6, darkMetalMat);
      }
      tb.addBox(t.w * 0.28, roofTopY + 1.0, t.d * 0.22, 2.2, 1.4, 2.2, darkMetalMat, { collider: true });
      tb.addBox(t.w * 0.28, roofTopY + 2.7, t.d * 0.22, 2.8, 2.4, 2.8, woodPlankMat, { collider: true });
      tb.addBox(t.w * 0.28, roofTopY + 4.05, t.d * 0.22, 3.0, 0.35, 3.0, roofShingleMat);
    }

    // Unidad HVAC en una esquina de la azotea (lejos del elevador y helipuerto)
    tb.addBox(-hw + 3.2, roofTopY + 0.5, -hd + 3.2, 2.8, 0.95, 2.2, darkMetalMat, { collider: true, raycast: true });
    tb.addBox(-hw + 3.2, roofTopY + 1.02, -hd + 3.2, 2.2, 0.14, 1.6, applianceSteelMat);

    // Cartel luminoso decorativo en la cornisa superior en torres seleccionadas
    if (idx % 2 === 0) {
      const faceZ = hd + 0.22;
      tb.addBox(0, roofTopY + 0.55, faceZ, t.w * 0.58 + 0.4, 1.1, 0.18, darkMetalMat);
      tb.addBox(0, roofTopY + 0.55, faceZ + 0.1, t.w * 0.58, 0.72, 0.14, trimMat === brassMat ? goldMat : cyanNeonMat);
    }

    tb.flush(ctx, t.x, 0, t.z);

    // === 5. CABINA DE ELEVADOR 3D REAL Y FUNCIONAL (COMPARTIENDO GEOMETRÍAS) ===
    const cabinGroup = new THREE.Group();
    cabinGroup.position.set(t.x, 0, t.z + shaftZ);

    const cFloor = new THREE.Mesh(elevFloorGeo, isHotel || isArtDeco ? marbleMat : darkMetalMat);
    cFloor.position.set(0, 0.05, 0);
    const cCeil = new THREE.Mesh(elevCeilGeo, darkMetalMat);
    cCeil.position.set(0, elevCabH, 0);
    const cLight = new THREE.Mesh(elevCeilLightGeo, interiorLightMat);
    cLight.position.set(0, elevCabH - 0.08, 0);
    const cBack = new THREE.Mesh(elevBackGeo, isNeoTech ? modernDarkMat : darkWoodMat);
    cBack.position.set(0, elevCabH * 0.5, -elevCabD * 0.5 + 0.05);
    const cRail = new THREE.Mesh(elevRailGeo, isArtDeco || isHotel ? brassMat : applianceSteelMat);
    cRail.position.set(0, 1.05, -elevCabD * 0.5 + 0.16);
    const cLeft = new THREE.Mesh(elevSideGeo, applianceSteelMat);
    cLeft.position.set(-elevCabW * 0.5 + 0.05, elevCabH * 0.5, 0);
    const cRight = new THREE.Mesh(elevSideGeo, applianceSteelMat);
    cRight.position.set(elevCabW * 0.5 - 0.05, elevCabH * 0.5, 0);
    const cPanel = new THREE.Mesh(elevPanelGeo, cyanNeonMat);
    cPanel.position.set(elevCabW * 0.5 - 0.13, 1.38, elevCabD * 0.5 - 0.36);

    const doorHalfSpan = 0.72;
    const leftDoor = new THREE.Mesh(elevDoorGeo, isArtDeco ? brassMat : applianceSteelMat);
    leftDoor.position.set(-doorHalfSpan * 0.5, 1.52, elevCabD * 0.5 - 0.05);
    const rightDoor = new THREE.Mesh(elevDoorGeo, isArtDeco ? brassMat : applianceSteelMat);
    rightDoor.position.set(doorHalfSpan * 0.5, 1.52, elevCabD * 0.5 - 0.05);

    cabinGroup.add(cFloor, cCeil, cLight, cBack, cRail, cLeft, cRight, cPanel, leftDoor, rightDoor);
    ctx.group.add(cabinGroup);

    ctx.addElevator?.({
      id: `elev_${idx}`,
      buildingName,
      x: t.x,
      z: t.z + shaftZ,
      doorZ: t.z + shaftFrontZ,
      width: elevCabW,
      depth: elevCabD,
      floors: floorDefs,
      currentFloor: 0,
      targetFloor: 0,
      currentY: 0,
      state: 'idle',
      doorOpen: 0,
      doorHalfSpan,
      autoCloseTimer: 0,
      justArrived: false,
      justDoorMoved: false,
      cabinGroup,
      leftDoor,
      rightDoor,
    });
  });

  // 9. Highway Direction Portals & Sidewalk Cover Crates (all outdoor stunt ramps removed!)

  // Portales direccionales elevados en las 4 entradas al centro (pilares en acera, altura libre 7.8 m)
  {
    const portalTpl = new BuildingBatcher();
    portalTpl.addBox(-15.2, 4.2, 0, 1.1, 8.4, 1.1, darkMetalMat, { collider: true, raycast: true });
    portalTpl.addBox(15.2, 4.2, 0, 1.1, 8.4, 1.1, darkMetalMat, { collider: true, raycast: true });
    portalTpl.addBox(0, 8.2, 0, 31.8, 0.85, 1.25, darkMetalMat, { raycast: true });
    portalTpl.addBox(0, 8.2, 0.68, 16.0, 1.4, 0.2, policeBlueMat);
    portalTpl.addBox(0, 8.2, -0.68, 16.0, 1.4, 0.2, policeBlueMat);
    portalTpl.addBox(0, 8.95, 0, 16.4, 0.18, 1.5, cyanNeonMat);
    const compiledPortal = portalTpl.compile(ctx.geometries);
    instantiateCompiledBuilding(compiledPortal, ctx, 0, 0, -106, 0);
    instantiateCompiledBuilding(compiledPortal, ctx, 0, 0, 106, 0);
    instantiateCompiledBuilding(compiledPortal, ctx, -58, 0, 0, Math.PI / 2);
    instantiateCompiledBuilding(compiledPortal, ctx, 58, 0, 0, Math.PI / 2);
  }

  // Cajas de cobertura estrictamente en aceras/patios (NUNCA sobre la calzada ni dentro del parque)
  const crateSpots: Array<[number, number]> = [
    [-21, -20],
    [21, -20],
    [21, 20],
    [-25, -36],
    [23, 36],
    [-92, -36],
    [23, -36],
    [-180, 96],
    [22, 82],
    [-300, 196],
    [318, 184],
    [20, -296],
    [-20, 296],
  ].filter(([cx, cz]) => !isOnAnyRoad(cx, cz, 2.2) && !isInCentralPark(cx, cz, 1.0)) as Array<[number, number]>;
  {
    const crateInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(2.1, 1.8, 2.1)), crateMat, crateSpots.length);
    const dummy = new THREE.Object3D();
    crateSpots.forEach(([cx, cz], i) => {
      dummy.position.set(cx, 0.9, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crateInst.setMatrixAt(i, dummy.matrix);
      addColBox(cx, 0.9, cz, 2.1, 1.8, 2.1);
    });
    crateInst.instanceMatrix.needsUpdate = true;
    crateInst.computeBoundingSphere();
    ctx.group.add(crateInst);
  }

  // City Perimeter Wall (bound = 400, batched into 1 BuildingBatcher)
  {
    const wallH = 7;
    const bound = 400;
    const perim = new BuildingBatcher();
    perim.addBox(0, wallH / 2, -bound, bound * 2 + 4, wallH, 3.5, darkMetalMat, { collider: true, raycast: true, receiveShadow: false });
    perim.addBox(0, wallH / 2, bound, bound * 2 + 4, wallH, 3.5, darkMetalMat, { collider: true, raycast: true, receiveShadow: false });
    perim.addBox(-bound, wallH / 2, 0, 3.5, wallH, bound * 2 + 4, darkMetalMat, { collider: true, raycast: true, receiveShadow: false });
    perim.addBox(bound, wallH / 2, 0, 3.5, wallH, bound * 2 + 4, darkMetalMat, { collider: true, raycast: true, receiveShadow: false });
    perim.flush(ctx, 0, 0, 0);
  }

  // Boulevard Trees strictly on sidewalks (with solid trunk colliders!)
  const treeSpots: Array<[number, number]> = (
    [
      [-17.2, -26],
      [17.2, -26],
      [17.2, 26],
      [-24, -108],
      [24, -108],
      [24, 108],
      [-136, -17.5],
      [126, -17.5],
      [126, 17.5],
      [-17.2, -88],
      [17.2, -88],
      [17.2, 88],
    ] as Array<[number, number]>
  ).filter(([tx, tz]) => !isOnAnyRoad(tx, tz, 2.4) && !isInCentralPark(tx, tz, 1.5));
  {
    const trkIm = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.5, 4.8, 8)), crateMat, treeSpots.length);
    const crwIm = new THREE.InstancedMesh(trackGeo(new THREE.DodecahedronGeometry(2.3, 0)), leafMat, treeSpots.length);
    const dummy = new THREE.Object3D();
    treeSpots.forEach(([tx, tz], i) => {
      dummy.position.set(tx, 2.4, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trkIm.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 5.6, tz);
      dummy.updateMatrix();
      crwIm.setMatrixAt(i, dummy.matrix);
      addColBox(tx, 2.4, tz, 1.05, 4.8, 1.05);
    });
    trkIm.instanceMatrix.needsUpdate = true;
    crwIm.instanceMatrix.needsUpdate = true;
    trkIm.computeBoundingSphere();
    crwIm.computeBoundingSphere();
    ctx.group.add(trkIm, crwIm);
  }

  // 9b. Sidewalks, Curbs, Crosswalks, Destructible Street Furniture & 4-Block Central Park
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));

  const addFlatStrip = (cx: number, cz: number, w: number, d: number, mat: THREE.Material, y = 0.045) => {
    const m = new THREE.Mesh(unitPlaneGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, y, cz);
    m.scale.set(w, d, 1);
    m.receiveShadow = enableShadows;
    ctx.group.add(m);
  };

  const addInstancedBoxes = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    list: Array<{ x: number; y: number; z: number; sx?: number; sy?: number; sz?: number; ry?: number }>,
    castShadow = false
  ) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const dummy = new THREE.Object3D();
    list.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.ry ?? 0, 0);
      dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.computeBoundingSphere();
    ctx.group.add(im);
  };

  // Aceras limpias en bulevares y avenidas (respetando el Parque de 4 Cuadras y la pista del Aeropuerto)
  {
    const swList: Array<[number, number, number, number]> = [
      [-15.2, 0, 3.6, 680],
      [15.2, 0, 3.6, 680],
      [-86, -15.2, 516, 3.6],
      [-86, 15.2, 516, 3.6],
      [309, -15.2, 80, 3.6],
      [309, 15.2, 80, 3.6],
      // Secondary N-S avenue sidewalks (X = -74 split around Park!)
      [-163.8, 0, 3.0, 680],
      [-140.2, 0, 3.0, 680],
      [-84.8, -168.5, 3.0, 354],
      [-63.2, -168.5, 3.0, 354],
      [-84.8, 232, 3.0, 226],
      [-63.2, 232, 3.0, 226],
      [63.2, 0, 3.0, 680],
      [84.8, 0, 3.0, 680],
      [132.2, 0, 3.0, 680],
      [155.8, 0, 3.0, 680],
      [-270.8, 0, 3.0, 680],
      [-249.2, 0, 3.0, 680],
      [289.2, 0, 3.0, 680],
      [310.8, 0, 3.0, 680],
    ];
    const swIm = new THREE.InstancedMesh(unitPlaneGeo, sidewalkMat, swList.length);
    const dummy = new THREE.Object3D();
    swList.forEach(([cx, cz, w, d], i) => {
      dummy.position.set(cx, 0.042, cz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(w, d, 1);
      dummy.updateMatrix();
      swIm.setMatrixAt(i, dummy.matrix);
    });
    swIm.instanceMatrix.needsUpdate = true;
    swIm.receiveShadow = enableShadows;
    swIm.computeBoundingSphere();
    ctx.group.add(swIm);
  }

  // Bordillos instanciados (respetando la pista del aeropuerto y el parque)
  const curbList: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const pushCurb = (cx: number, cz: number, sx: number, sz: number) =>
    curbList.push({ x: cx, y: 0.055, z: cz, sx, sy: 0.11, sz });
  pushCurb(-13.35, 0, 0.65, 680);
  pushCurb(13.35, 0, 0.65, 680);
  pushCurb(-86, -13.35, 516, 0.65);
  pushCurb(-86, 13.35, 516, 0.65);
  [-152, 74, 144, -260, 300].forEach((sx) => {
    const hw = Math.abs(sx) === 152 || sx === 144 ? 10 : 9;
    pushCurb(sx - hw - 0.35, 0, 0.65, 680);
    pushCurb(sx + hw + 0.35, 0, 0.65, 680);
  });
  pushCurb(-83.35, -168.5, 0.65, 354);
  pushCurb(-64.65, -168.5, 0.65, 354);
  pushCurb(-83.35, 232, 0.65, 226);
  pushCurb(-64.65, 232, 0.65, 226);
  [-340, 340].forEach((rz) => {
    pushCurb(rz - 10.35, 0, 0.65, 680);
    pushCurb(rz + 10.35, 0, 0.65, 680);
    pushCurb(0, rz - 10.35, 680, 0.65);
    pushCurb(0, rz + 10.35, 680, 0.65);
  });
  addInstancedBoxes(unitBoxGeo, curbMat, curbList);

  // Pasos de cebra en intersecciones clave
  const crosswalkList: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const addCrosswalk = (cx: number, cz: number) => {
    for (let o = -10; o <= 10; o += 2.5) {
      crosswalkList.push({ x: cx + o, y: 0.045, z: cz - 15, sx: 1.1, sy: 0.03, sz: 2.6 });
      crosswalkList.push({ x: cx + o, y: 0.045, z: cz + 15, sx: 1.1, sy: 0.03, sz: 2.6 });
      crosswalkList.push({ x: cx - 15, y: 0.045, z: cz + o, sx: 2.6, sy: 0.03, sz: 1.1 });
      crosswalkList.push({ x: cx + 15, y: 0.045, z: cz + o, sx: 2.6, sy: 0.03, sz: 1.1 });
    }
  };
  (
    [
      [0, 0], [0, -56], [0, 56], [0, -124], [0, 124],
      [-74, 0], [74, 0], [-152, 0], [144, 0],
      [-260, 0], [300, 0], [0, -340], [0, 340], [-340, 0], [340, 0],
    ] as Array<[number, number]>
  ).forEach(([cx, cz]) => addCrosswalk(cx, cz));
  addInstancedBoxes(unitBoxGeo, stripeWhiteMat, crosswalkList);

  // FAROLAS DESTRUCTIBLES EN ACERAS (se pueden chocar con autos o disparar!)
  // Main N-S Boulevard sidewalks (X = ±14.6)
  for (let z = -316; z <= 316; z += 44) {
    if (Math.abs(z) < 20) continue;
    spawnProp('street_lamp', -14.6, z, 0);
    spawnProp('street_lamp', 14.6, z, Math.PI);
  }
  // Main E-W Boulevard sidewalks (Z = ±14.6), stopping cleanly before Airport Runway
  for (let x = -316; x <= 124; x += 44) {
    if (Math.abs(x) < 20) continue;
    spawnProp('street_lamp', x, -14.6, -Math.PI / 2);
    spawnProp('street_lamp', x, 14.6, Math.PI / 2);
  }
  // Secondary Avenues sidewalks
  [-152, -74, 74, 144, -260, 300].forEach((ax) => {
    const hw = Math.abs(ax) === 152 || ax === 144 ? 11.4 : 10.4;
    for (let z = -310; z <= 310; z += 68) {
      if (Math.abs(z) < 22) continue;
      if (ax === -74 && z > 10 && z < 118) continue;
      spawnProp('street_lamp', ax - hw, z, 0);
      spawnProp('street_lamp', ax + hw, z, Math.PI);
    }
  });
  // Ring Boulevards Z = ±124 sidewalks
  [-124, 124].forEach((rz) => {
    for (let x = -300; x <= 120; x += 64) {
      if (Math.abs(x) < 22) continue;
      spawnProp('street_lamp', x, rz - 11.4, -Math.PI / 2);
      spawnProp('street_lamp', x, rz + 11.4, Math.PI / 2);
    }
  });

  // SEMÁFOROS DESTRUCTIBLES EN ESQUINAS DE ACERA (NUNCA sobre la calzada!)
  const trafficLightPlacements: Array<[number, number, number]> = [
    [-14.6, -14.6, 0],
    [14.6, -14.6, -Math.PI / 2],
    [-14.6, 14.6, Math.PI / 2],
    [14.6, 14.6, Math.PI],
    [-14.6, -66.5, 0],
    [14.6, -45.5, Math.PI],
    [14.6, 45.5, Math.PI],
    [-14.6, -135.5, 0],
    [14.6, -112.5, Math.PI],
    [-14.6, 135.5, Math.PI / 2],
    [14.6, 112.5, -Math.PI / 2],
    [-84.5, -14.6, 0],
    [63.5, -14.6, -Math.PI / 2],
    [84.5, 14.6, Math.PI],
    [-163.5, -14.6, 0],
    [-140.5, 14.6, Math.PI],
    [132.5, -14.6, -Math.PI / 2],
    [155.5, 14.6, Math.PI],
    [-270.5, -14.6, 0],
    [289.5, 14.6, Math.PI],
  ];
  trafficLightPlacements.forEach(([tx, tz, yaw]) => {
    spawnProp('traffic_light', tx, tz, yaw);
  });

  // SEÑALES DE TRÁFICO Y BUZONES DESTRUCTIBLES EN ACERAS
  const signpostSpots: Array<[number, number, number]> = [
    [-14.8, -42, 0], [14.8, -42, Math.PI],
    [-14.8, 42, 0], [14.8, 42, Math.PI],
    [-14.8, -108, 0], [14.8, -108, Math.PI],
    [-14.8, 108, 0], [14.8, 108, Math.PI],
    [-60, -14.8, -Math.PI / 2], [60, 14.8, Math.PI / 2],
    [-136, -14.8, -Math.PI / 2], [126, 14.8, Math.PI / 2],
    [85, -44, 0], [-85, -44, Math.PI],
    [132.5, 68, Math.PI], [-163.5, 68, 0],
  ];
  signpostSpots.forEach(([sx, sz, yaw], i) => {
    spawnProp('signpost', sx, sz, yaw, { variant: i });
  });
  (
    [
      [-16.4, -34], [16.4, -34], [16.4, 34],
      [-86, -34], [86, 34], [-165, -34], [131, -34],
    ] as Array<[number, number]>
  ).forEach(([mx, mz]) => {
    spawnProp('mailbox', mx, mz, 0);
  });

  // --- PARQUE CENTRAL DE 4 CUADRAS (X ∈ [-140, -15], Z ∈ [+15, +112]) ---
  buildFourBlockCentralPark(ctx, cityMats, spawnProp, addColBox, enableShadows);

  // --- MUSEO DE JUSTICIA (Neoclásico con pórtico, cúpula de cristal, pinturas y vitrinas) ---
  buildUpgradedMuseum(ctx, heistMats, addColBox, enableShadows);
  registerHeistSpot('museo', 'Museo de Justicia', -300, -148, 2600, 3.2, 'jewelry');

  // --- TERMINAL PORTUARIA SUR (bloque suroeste) ---
  addFlatStrip(-300, 236, 56, 180, citySlabMat, 0.035);
  addFlatStrip(-376, 236, 40, 200, waterMat, 0.03);
  {
    const portBatch = new BuildingBatcher();
    // Muelle y bolardos de amarre
    portBatch.addBox(-354, 0.9, 236, 4, 1.8, 204, darkMetalMat, { collider: true, raycast: true });
    for (let bz = 148; bz <= 324; bz += 22) {
      portBatch.addBox(-353.5, 2.15, bz, 0.65, 0.7, 0.65, goldMat);
    }
    // Buques cargueros detallados (casco, puente escalonado, chimenea, mástil y contenedores de cubierta)
    [[-378, 178], [-374, 274]].forEach(([bx, bz], i) => {
      portBatch.addBox(bx, 1.6, bz, 22, 3.2, 7.8, i === 0 ? robberRedMat : policeBlueMat, {
        collider: true,
        raycast: true,
        castShadow: enableShadows,
      });
      portBatch.addBox(bx - 1.5, 3.4, bz, 17.5, 0.45, 7.2, darkMetalMat);
      portBatch.addBox(bx + 5.5, 4.7, bz, 6.2, 2.2, 5.4, citySlabMat);
      portBatch.addBox(bx + 5.5, 6.4, bz, 4.0, 1.3, 4.2, towerGlassMat);
      portBatch.addBox(bx + 6.5, 7.8, bz, 1.4, 1.8, 1.4, i === 0 ? goldMat : robberRedMat);
      portBatch.addBox(bx - 4.0, 4.6, bz, 8.2, 2.0, 5.0, containerMat);
    });
    // Grúas portuarias articuladas (torre, cabina, contrapeso, pluma y carro portacontenedores)
    [180, 292].forEach((cz) => {
      const cx = -300;
      portBatch.addBox(cx - 2.6, 12, cz, 1.4, 24, 1.4, darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
      portBatch.addBox(cx + 2.6, 12, cz, 1.4, 24, 1.4, darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
      portBatch.addBox(cx, 12, cz, 5.2, 1.2, 1.4, hazardMat);
      portBatch.addBox(cx - 2.2, 20.5, cz + 2.2, 3.0, 2.4, 2.6, towerGlassMat);
      portBatch.addBox(cx - 6.5, 23.4, cz, 5.4, 2.4, 2.8, robberRedMat);
      portBatch.addBox(cx + 6.5, 23.2, cz, 26, 1.3, 1.6, darkMetalMat, { castShadow: enableShadows });
      portBatch.addBox(cx + 15.5, 20.4, cz, 2.2, 5.6, 1.2, hazardMat);
      portBatch.addBox(cx + 15.5, 17.3, cz, 7.5, 0.7, 2.8, containerMat);
    });
    // Pilas de contenedores
    [-320, -280].forEach((cx) => {
      for (let cz = 164; cz <= 304; cz += 24) {
        portBatch.addBox(cx, 1.5, cz, 13, 3.0, 2.9, containerMat, { collider: true, raycast: true, castShadow: enableShadows });
        if ((cx + cz) % 3 === 0) {
          portBatch.addBox(cx, 4.5, cz, 13, 3.0, 2.9, robberRedMat, { collider: true, raycast: true, castShadow: enableShadows });
        }
      }
    });
    portBatch.flush(ctx, 0, 0, 0);
  }
  // Oficina de aduana HUECA de dos niveles + arco de control en Terminal Portuaria Sur
  buildUpgradedSouthTerminalOffice(ctx, heistMats, enableShadows);
  registerHeistSpot('terminal_sur', 'Terminal Portuaria Sur', -300, 240, 2300, 3.4, 'port');

  // --- BARRIOS RESIDENCIALES (Este, Bulevar Este y Colinas) ---
  // 28 casas HUECAS y transitables de 7 ESTILOS ARQUITECTÓNICOS distintos fusionadas en 1 solo lote por material!
  // Cada casa incluye interiores amueblados completos: salón con sofá en L + TV encendida + alfombra,
  // cocina equipada con muebles de nogal + encimera de mármol + azulejos + nevera acero + fogón,
  // comedor con mesa y sillas, tabiques interiores, y en casas de 2 plantas escalera + dormitorio + escritorio!
  const houseTypes = 7;
  const allHousesBatch = new BuildingBatcher();
  const houseGableShape = new THREE.Shape();
  houseGableShape.moveTo(-5.0, 0);
  houseGableShape.lineTo(5.0, 0);
  houseGableShape.lineTo(0, 2.25);
  houseGableShape.closePath();
  const houseGableGeo = trackGeo(
    new THREE.ExtrudeGeometry(houseGableShape, { depth: 0.44, bevelEnabled: false })
  );
  houseGableGeo.translate(0, 0, -0.22);
  houseGableGeo.rotateY(Math.PI / 2);
  const porchColGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.75, 10));

  const addHouseAt = (hx: number, hz: number, idx: number) => {
    const variant = idx % houseTypes;
    // 0 = Brick Cottage (1F)        1 = Colonial Clapboard Townhouse (2F)
    // 2 = Modern Glass Villa (2F)   3 = Mediterranean Spanish Villa (2F)
    // 4 = Timber Cabin (1F)         5 = Art-Deco Urban Duplex (2F)
    // 6 = Suburban Family Ranch w/ Attached Garage (1F)
    const w = 12;
    const d = 10;
    const t = 0.44;
    const isModernVilla = variant === 2;
    const isSpanishVilla = variant === 3;
    const isArtDecoDuplex = variant === 5;
    const hasGarage = variant === 6;
    const twoStory = variant === 1 || variant === 2 || variant === 3 || variant === 5;
    const floorH = 3.45;
    const totalH = twoStory ? floorH * 2 : 3.9;

    const wallMat =
      variant === 0
        ? brickMat
        : variant === 1
        ? clapboardMat
        : variant === 2
        ? modernDarkMat
        : variant === 3
        ? spanishPlasterMat
        : variant === 4
        ? woodPlankMat
        : variant === 5
        ? artDecoMat
        : stuccoMat;
    const interiorWallMat =
      variant === 1 || variant === 3 || variant === 5 ? wallpaperMat : drywallMat;
    const roofCoverMat =
      variant === 0 || variant === 3
        ? terracottaMat
        : variant === 2
        ? darkMetalMat
        : roofShingleMat;
    const sofaMat = variant % 2 === 0 ? sofaSlateMat : sofaWarmMat;
    const winMatA = variant % 2 === 0 ? winLitMat : winDarkMat;
    const winMatB = variant % 2 === 0 ? winDarkMat : winLitMat;
    const ab = (
      cx: number,
      cy: number,
      cz: number,
      bw: number,
      bh: number,
      bd: number,
      mat: THREE.Material,
      opts?: Parameters<BuildingBatcher['addBox']>[7]
    ) => allHousesBatch.addBox(hx + cx, cy, hz + cz, bw, bh, bd, mat, opts);

    const addFramedWindow = (
      wx: number,
      wy: number,
      wz: number,
      ww: number,
      wh: number,
      axis: 'z' | 'x',
      glassMat: THREE.Material
    ) => {
      const frameMat = isArtDecoDuplex ? brassMat : darkMetalMat;
      if (axis === 'z') {
        ab(wx, wy, wz, ww + 0.26, wh + 0.26, 0.1, frameMat);
        ab(wx, wy - wh * 0.5 - 0.1, wz + (wz > 0 ? 0.06 : -0.06), ww + 0.38, 0.13, 0.24, stoneAshlarMat);
        ab(wx, wy, wz + (wz > 0 ? 0.03 : -0.03), ww, wh, 0.09, glassMat);
      } else {
        ab(wx, wy, wz, 0.1, wh + 0.26, ww + 0.26, frameMat);
        ab(wx + (wx > 0 ? 0.06 : -0.06), wy - wh * 0.5 - 0.1, wz, 0.24, 0.13, ww + 0.38, stoneAshlarMat);
        ab(wx + (wx > 0 ? 0.03 : -0.03), wy, wz, 0.09, wh, ww, glassMat);
      }
    };

    // Zócalo exterior de piedra / ladrillo + suelo interior planta baja (tarima + baldosa cocina + alfombra salón)
    const plinthMat = hasGarage ? brickMat : isModernVilla ? darkMetalMat : stoneAshlarMat;
    const plinthH = hasGarage ? 0.95 : 0.56;
    ab(0, plinthH / 2, -d / 2 - 0.04, w + 0.24, plinthH, 0.18, plinthMat);
    ab(-w / 2 - 0.04, plinthH / 2, 0, 0.18, plinthH, d + 0.24, plinthMat);
    ab(w / 2 + 0.04, plinthH / 2, 0, 0.18, plinthH, d + 0.24, plinthMat);

    // Suelos interiores planta baja (tarima noble o mármol + baldosa cerámica cocina + alfombra tejida)
    ab(0, 0.04, 0, w - 0.5, 0.08, d - 0.5, isModernVilla ? marbleMat : woodPlankMat, { receiveShadow: true });
    ab(2.85, 0.09, -2.0, 4.7, 0.03, 4.4, ceramicMat);
    ab(-2.65, 0.09, -0.35, 4.3, 0.03, 4.2, carpetMat);

    // 4 muros exteriores estructurales con puerta delantera ancha (2.0 x 2.65 m)
    ab(0, totalH / 2, -d / 2 + t / 2, w, totalH, t, wallMat, { collider: true, raycast: true, castShadow: enableShadows });
    ab(-w / 2 + t / 2, totalH / 2, 0, t, totalH, d - t * 2, wallMat, { collider: true, raycast: true, castShadow: enableShadows });
    ab(w / 2 - t / 2, totalH / 2, 0, t, totalH, d - t * 2, wallMat, { collider: true, raycast: true, castShadow: enableShadows });

    const doorW = 2.05;
    const doorH = 2.65;
    const sideW = (w - doorW) / 2;
    ab(-w / 2 + sideW / 2, totalH / 2, d / 2 - t / 2, sideW, totalH, t, wallMat, { collider: true, raycast: true, castShadow: enableShadows });
    ab(w / 2 - sideW / 2, totalH / 2, d / 2 - t / 2, sideW, totalH, t, wallMat, { collider: true, raycast: true, castShadow: enableShadows });
    ab(0, doorH + (totalH - doorH) / 2, d / 2 - t / 2, doorW, totalH - doorH, t, wallMat, { collider: true, raycast: true, castShadow: enableShadows });

    // Revestimiento interior cálido (paredes interiores con zócalo / papel pintado, sin obstruir ventanas)
    ab(0, floorH / 2, -d / 2 + t + 0.04, w - t * 2 - 0.1, floorH - 0.2, 0.06, interiorWallMat);
    ab(-w / 2 + t + 0.04, floorH / 2, 0, 0.06, floorH - 0.2, d - t * 2 - 0.1, interiorWallMat);
    ab(w / 2 - t - 0.04, floorH / 2, 0, 0.06, floorH - 0.2, d - t * 2 - 0.1, interiorWallMat);

    // Tabique interior con arco/paso amplio separando Salón y Cocina-Comedor (nunca bloquea el paso central!)
    ab(0.35, floorH / 2, -3.25, 0.22, floorH - 0.2, 2.5, interiorWallMat, { collider: true, raycast: true });
    ab(0.35, floorH - 0.42, -0.7, 0.24, 0.65, 2.8, darkWoodMat);

    // Marco puerta + porche de entrada + columnas + escalón + jardinera delantera
    const trimAccent = isArtDecoDuplex ? brassMat : isModernVilla ? darkWoodMat : darkMetalMat;
    ab(-doorW / 2 - 0.09, doorH / 2, d / 2 + 0.02, 0.18, doorH, 0.2, trimAccent);
    ab(doorW / 2 + 0.09, doorH / 2, d / 2 + 0.02, 0.18, doorH, 0.2, trimAccent);
    ab(0, doorH + 0.08, d / 2 + 0.03, doorW + 0.36, 0.16, 0.22, trimAccent);
    ab(0, 0.1, d / 2 + 0.95, 4.2, 0.2, 1.9, stoneAshlarMat);
    const colMat = isModernVilla ? darkMetalMat : isSpanishVilla || isArtDecoDuplex ? stuccoMat : drywallMat;
    allHousesBatch.addGeo(porchColGeo, hx - 1.7, 1.52, hz + d / 2 + 1.6, colMat);
    allHousesBatch.addGeo(porchColGeo, hx + 1.7, 1.52, hz + d / 2 + 1.6, colMat);
    addColBox(hx - 1.7, 1.52, hz + d / 2 + 1.6, 0.36, 2.75, 0.36);
    addColBox(hx + 1.7, 1.52, hz + d / 2 + 1.6, 0.36, 2.75, 0.36);
    ab(0, doorH + 0.34, d / 2 + 0.95, 4.4, 0.26, 2.05, isModernVilla ? darkWoodMat : roofCoverMat);
    ab(0, doorH + 0.18, d / 2 + 0.85, 1.25, 0.07, 0.42, interiorLightMat);
    // Front flower planter boxes under front windows
    ab(-w * 0.3, 0.38, d / 2 + 0.42, 1.9, 0.52, 0.55, stoneAshlarMat);
    ab(-w * 0.3, 0.72, d / 2 + 0.42, 1.75, 0.32, 0.44, leafMat);
    ab(w * 0.3, 0.38, d / 2 + 0.42, 1.9, 0.52, 0.55, stoneAshlarMat);
    ab(w * 0.3, 0.72, d / 2 + 0.42, 1.75, 0.32, 0.44, leafMat);

    // Ventanas en las 4 fachadas (panorámicas en Modern Villa!)
    const winW = isModernVilla ? 2.55 : 1.85;
    const winH = isModernVilla ? 2.15 : 1.38;
    const winY = isModernVilla ? 1.82 : 1.92;
    addFramedWindow(-w * 0.3, winY, d / 2 + 0.04, winW, winH, 'z', winMatA);
    addFramedWindow(w * 0.3, winY, d / 2 + 0.04, winW, winH, 'z', winMatB);
    addFramedWindow(-w * 0.28, winY, -d / 2 - 0.04, winW, winH, 'z', winMatB);
    addFramedWindow(w * 0.28, winY, -d / 2 - 0.04, winW, winH, 'z', winMatA);
    addFramedWindow(-w / 2 - 0.04, winY, 0, isModernVilla ? 3.2 : 2.2, winH, 'x', winMatA);
    addFramedWindow(w / 2 + 0.04, winY, 0, isModernVilla ? 3.2 : 2.2, winH, 'x', winMatB);

    // === INTERIOR PLANTA BAJA DETALLADO ===
    // 1) SALÓN (zona izquierda — desplazado limpiamente de la escalera en casas de 2 plantas!)
    const sofaCX = twoStory ? -1.45 : -2.45;
    const sofaW = twoStory ? 2.45 : 3.1;
    ab(sofaCX, 0.28, -2.35, sofaW, 0.44, 0.94, sofaMat, { collider: true, raycast: true }); // Base sofá
    ab(sofaCX, 0.66, -2.72, sofaW, 0.52, 0.24, sofaMat); // Respaldo sofá
    ab(sofaCX - sofaW * 0.5 + 0.13, 0.52, -2.35, 0.26, 0.42, 0.96, sofaMat); // Brazo izq
    ab(sofaCX + sofaW * 0.5 - 0.13, 0.52, -2.35, 0.26, 0.42, 0.96, sofaMat); // Brazo der
    ab(sofaCX - 0.5, 0.56, -2.5, 0.5, 0.32, 0.22, bedLinenMat); // Cojín 1
    ab(sofaCX + 0.5, 0.56, -2.5, 0.5, 0.32, 0.22, bedBlanketMat); // Cojín 2
    // Mesita de centro de nogal
    const tableW = twoStory ? 1.4 : 1.75;
    ab(sofaCX, 0.36, -0.88, tableW, 0.09, 0.86, darkWoodMat, { collider: true, raycast: true });
    ab(sofaCX - tableW * 0.4, 0.18, -1.18, 0.1, 0.36, 0.1, darkWoodMat);
    ab(sofaCX + tableW * 0.4, 0.18, -1.18, 0.1, 0.36, 0.1, darkWoodMat);
    ab(sofaCX - tableW * 0.4, 0.18, -0.58, 0.1, 0.36, 0.1, darkWoodMat);
    ab(sofaCX + tableW * 0.4, 0.18, -0.58, 0.1, 0.36, 0.1, darkWoodMat);
    // Consola multimedia contra muro oeste (o tabique central si hay escalera) — el Smart TV robable va encima!
    if (!twoStory) {
      ab(-5.05, 0.34, -0.6, 0.68, 0.58, 2.4, darkWoodMat, { collider: true, raycast: true });
      // Lámpara de pie cálida junto al sofá
      ab(-4.55, 0.85, -3.55, 0.1, 1.65, 0.1, brassMat);
      ab(-4.55, 1.72, -3.55, 0.44, 0.34, 0.44, interiorLightMat);
    } else {
      ab(-0.14, 0.34, -0.9, 0.52, 0.58, 1.85, darkWoodMat, { collider: true, raycast: true });
    }
    // Cuadro decorativo enmarcado en pared trasera del salón
    ab(sofaCX, 1.98, -d / 2 + t + 0.1, 1.7, 1.05, 0.08, darkWoodMat);
    ab(sofaCX, 1.98, -d / 2 + t + 0.14, 1.48, 0.84, 0.05, variant % 2 === 0 ? awningBlueMat : spanishPlasterMat);

    // 2) COCINA EQUIPADA (zona derecha-trasera): muebles bajos + encimera mármol + backsplash + alacenas + nevera + campana
    ab(2.65, 0.5, -4.02, 3.6, 0.96, 0.9, darkWoodMat, { collider: true, raycast: true });
    ab(2.65, 1.01, -4.02, 3.7, 0.08, 0.98, marbleMat); // Encimera mármol
    ab(2.65, 1.48, -4.44, 3.6, 0.86, 0.07, kitchenBacksplashMat); // Azulejo cocina
    ab(2.65, 2.38, -4.16, 3.55, 0.82, 0.54, darkWoodMat); // Alacenas altas
    // Fogón / vitrocerámica + campana extractora metálica
    ab(2.25, 1.07, -4.0, 0.92, 0.05, 0.68, darkMetalMat);
    ab(2.25, 2.25, -4.12, 0.98, 0.34, 0.62, applianceSteelMat);
    // Fregadero acero inoxidable
    ab(3.45, 1.06, -4.0, 0.78, 0.05, 0.54, applianceSteelMat);
    // Nevera / Refrigerador grande de acero inoxidable en esquina noreste
    ab(4.92, 1.12, -3.96, 0.94, 2.16, 0.92, applianceSteelMat, { collider: true, raycast: true });
    ab(4.92, 1.38, -3.48, 0.96, 0.05, 0.04, darkMetalMat); // Línea separación congelador
    ab(4.56, 1.65, -3.46, 0.06, 0.45, 0.08, darkMetalMat); // Tirador puerta

    // 3) COMEDOR & ESTANTERÍA (zona derecha-delantera)
    ab(3.15, 0.76, 1.55, 2.05, 0.1, 1.25, darkWoodMat, { collider: true, raycast: true }); // Mesa comedor
    ab(2.25, 0.38, 1.02, 0.1, 0.76, 0.1, darkWoodMat);
    ab(4.05, 0.38, 1.02, 0.1, 0.76, 0.1, darkWoodMat);
    ab(2.25, 0.38, 2.08, 0.1, 0.76, 0.1, darkWoodMat);
    ab(4.05, 0.38, 2.08, 0.1, 0.76, 0.1, darkWoodMat);
    // 4 sillas de comedor alrededor de la mesa
    [-0.52, 0.52].forEach((cx) => {
      ab(3.15 + cx, 0.46, 0.62, 0.48, 0.1, 0.46, sofaMat);
      ab(3.15 + cx, 0.76, 0.42, 0.48, 0.54, 0.08, darkWoodMat);
      ab(3.15 + cx, 0.46, 2.48, 0.48, 0.1, 0.46, sofaMat);
      ab(3.15 + cx, 0.76, 2.68, 0.48, 0.54, 0.08, darkWoodMat);
    });
    // Estantería / Librería contra pared este
    ab(5.1, 1.05, -0.75, 0.58, 2.05, 2.1, darkWoodMat, { collider: true, raycast: true });
    ab(5.0, 0.75, -0.75, 0.48, 0.07, 1.95, woodPlankMat);
    ab(5.0, 1.35, -0.75, 0.48, 0.07, 1.95, woodPlankMat);

    // Lámparas de techo cálidas planta baja (salón + cocina/comedor)
    ab(-2.4, floorH - 0.14, -1.2, 2.2, 0.1, 0.72, interiorLightMat);
    ab(2.8, floorH - 0.14, -0.8, 2.4, 0.1, 0.72, interiorLightMat);

    const houseStyleLabels = [
      'Casa de Ladrillo',
      'Casa Colonial',
      'Villa Moderna',
      'Villa Mediterránea',
      'Cabaña de Madera',
      'Dúplex Art-Deco',
      'Casa con Garaje',
    ];
    const houseLabel = `${houseStyleLabels[variant]} #${idx + 1}`;
    const houseHeistId = `casa_${Math.round(hx)}_${Math.round(hz)}_${idx}`;

    // === SEGUNDA PLANTA (en casas de 2 pisos) O TEJADO A DOS AGUAS (en casas de 1 piso) ===
    if (twoStory) {
      const upperFloorTopY = floorH + 0.12;
      // Forjado planta superior perfectamente alineado al hueco de la escalera (X ∈ [-5.56, -3.25], Z ∈ [-2.42, +2.78])
      ab(1.155, floorH, 0, 8.81, 0.24, d - 0.88, woodPlankMat, {
        collider: true,
        raycast: true,
        castShadow: enableShadows,
      });
      ab(-4.405, floorH, -3.49, 2.31, 0.24, 2.14, woodPlankMat, { collider: true, raycast: true });

      // === ESCALERA ARQUITECTÓNICA REAL DE 14 PELDAÑOS EN MADERA CON BARANDILLA Y ZANCA ===
      const stairCX = -4.37;
      const stairW = 2.18;
      const stairZBottom = 2.75;
      const stairZTop = -2.42;
      const stairLen = stairZBottom - stairZTop;
      const numSteps = 14;
      const stepRise = upperFloorTopY / numSteps;
      const stepRun = stairLen / numSteps;
      const stairSlopeAngle = Math.atan2(upperFloorTopY, stairLen);
      const stairHyp = Math.hypot(stairLen, upperFloorTopY);

      // 14 peldaños reales: tabica oscura + huella de roble con voladizo (batched!)
      for (let s = 0; s < numSteps; s++) {
        const topY = (s + 1) * stepRise;
        const sz = stairZBottom - (s + 0.5) * stepRun;
        // Tabica vertical (riser)
        ab(stairCX, topY - stepRise * 0.5, sz + stepRun * 0.45, stairW - 0.12, stepRise, 0.055, darkWoodMat);
        // Huella horizontal de madera noble (tread)
        ab(stairCX, topY - 0.038, sz, stairW - 0.04, 0.075, stepRun + 0.05, woodPlankMat);
      }
      // Zancas laterales inclinadas (stringer beams) a izquierda y derecha
      ab(stairCX - stairW * 0.5 + 0.05, upperFloorTopY * 0.5 - 0.12, (stairZBottom + stairZTop) * 0.5, 0.1, 0.28, stairHyp, darkWoodMat, {
        rotX: stairSlopeAngle,
      });
      ab(stairCX + stairW * 0.5 - 0.05, upperFloorTopY * 0.5 - 0.12, (stairZBottom + stairZTop) * 0.5, 0.1, 0.28, stairHyp, darkWoodMat, {
        rotX: stairSlopeAngle,
      });
      // Hueco cerrado elegante bajo el tramo superior de escalera (con puerta de armario bajo escalera!)
      ab(stairCX, 0.96, -1.05, stairW - 0.14, 1.92, 2.7, interiorWallMat, { collider: true, raycast: true });
      ab(stairCX + stairW * 0.5 - 0.05, 0.92, -1.05, 0.06, 1.72, 1.05, darkWoodMat);
      ab(stairCX + stairW * 0.5, 0.92, -0.72, 0.08, 0.08, 0.08, brassMat); // Pomo armario

      // Pasamanos inclinado de nogal + postes (newel posts con remate dorado) + balaustres verticales
      const railX = stairCX + stairW * 0.5 - 0.04;
      ab(railX, 0.56, stairZBottom + 0.04, 0.16, 1.12, 0.16, darkWoodMat); // Poste inferior
      ab(railX, 1.16, stairZBottom + 0.04, 0.2, 0.08, 0.2, brassMat);
      ab(railX, upperFloorTopY + 0.52, stairZTop - 0.02, 0.16, 1.04, 0.16, darkWoodMat); // Poste superior
      ab(railX, upperFloorTopY + 1.08, stairZTop - 0.02, 0.2, 0.08, 0.2, brassMat);
      ab(railX, upperFloorTopY * 0.5 + 0.94, (stairZBottom + stairZTop) * 0.5, 0.11, 0.1, stairHyp + 0.15, darkWoodMat, {
        rotX: stairSlopeAngle,
      });
      for (let bIdx = 1; bIdx <= 7; bIdx++) {
        const frac = bIdx / 8;
        const bz = stairZBottom - frac * stairLen;
        const baseStepY = frac * upperFloorTopY;
        ab(railX, baseStepY + 0.46, bz, 0.065, 0.92, 0.065, drywallMat);
      }

      // Barandilla arquitectónica de seguridad en el borde del hueco de la 2ª planta
      ab(-3.26, upperFloorTopY + 0.5, 0.65, 0.14, 0.96, 5.4, darkWoodMat, { collider: true, raycast: true });
      ab(-3.26, upperFloorTopY + 0.96, 0.65, 0.16, 0.1, 5.65, darkWoodMat); // Pasamanos superior
      ab(-3.26, upperFloorTopY + 0.06, 0.65, 0.16, 0.12, 5.65, darkWoodMat); // Rodapié
      ab(-3.26, upperFloorTopY + 0.52, 3.35, 0.16, 1.04, 0.16, darkWoodMat); // Poste esquina
      ab(-3.26, upperFloorTopY + 1.08, 3.35, 0.2, 0.08, 0.2, brassMat);

      // Superficie lisa de subida/bajada para caminar suavemente sobre los 14 peldaños
      ctx.addRampSurface?.({
        minX: hx + stairCX - stairW * 0.52,
        maxX: hx + stairCX + stairW * 0.52,
        minZ: hz + stairZTop - 0.08,
        maxZ: hz + stairZBottom + 0.08,
        cx: hx + stairCX,
        cz: hz + (stairZBottom + stairZTop) * 0.5,
        halfW: stairW * 0.52,
        halfD: stairLen * 0.5 + 0.08,
        rotY: 0,
        startY: upperFloorTopY,
        endY: 0,
        axis: 'z',
        isStairs: true,
      });

      // Revestimiento interior segunda planta
      ab(0, floorH + floorH / 2, -d / 2 + t + 0.04, w - t * 2 - 0.1, floorH - 0.25, 0.06, interiorWallMat);
      ab(w / 2 - t - 0.04, floorH + floorH / 2, 0, 0.06, floorH - 0.25, d - t * 2 - 0.1, interiorWallMat);

      // Ventanas segunda planta
      addFramedWindow(-w * 0.3, floorH + 1.85, d / 2 + 0.04, winW, winH, 'z', winMatB);
      addFramedWindow(w * 0.3, floorH + 1.85, d / 2 + 0.04, winW, winH, 'z', winMatA);
      addFramedWindow(0, floorH + 1.85, -d / 2 - 0.04, isModernVilla ? 4.2 : 2.8, winH, 'z', winMatA);
      addFramedWindow(w / 2 + 0.04, floorH + 1.85, 0, isModernVilla ? 3.2 : 2.2, winH, 'x', winMatA);
      // Balcón frontal con barandilla elegante
      ab(0, floorH + 0.1, d / 2 + 0.72, 5.6, 0.2, 1.44, isModernVilla ? modernDarkMat : darkMetalMat);
      ab(0, floorH + 0.6, d / 2 + 1.38, 5.6, 0.86, 0.12, isModernVilla ? winDarkMat : darkMetalMat);

      // DORMITORIO PRINCIPAL (cama completa con cabecero, colchón, almohadas, edredón, mesillas con lámparas y armario!)
      ab(2.6, floorH + 0.16, -1.65, 3.2, 0.05, 3.4, carpetMat); // Alfombra dormitorio
      ab(2.9, floorH + 0.34, -2.35, 2.25, 0.32, 2.45, darkWoodMat, { collider: true, raycast: true }); // Base cama
      ab(2.9, floorH + 0.62, -2.35, 2.12, 0.26, 2.34, bedLinenMat); // Colchón blanco
      ab(2.9, floorH + 0.72, -1.85, 2.16, 0.14, 1.45, bedBlanketMat); // Edredón azul
      ab(2.35, floorH + 0.82, -3.1, 0.78, 0.16, 0.45, bedLinenMat); // Almohada 1
      ab(3.45, floorH + 0.82, -3.1, 0.78, 0.16, 0.45, bedLinenMat); // Almohada 2
      ab(2.9, floorH + 0.92, -3.62, 2.35, 1.15, 0.18, darkWoodMat); // Cabecero nogal
      // Dos mesillas de noche (lámpara en izquierda, joyero de lujo robable en derecha!)
      ab(1.38, floorH + 0.42, -3.35, 0.62, 0.56, 0.56, darkWoodMat, { collider: true, raycast: true });
      ab(1.38, floorH + 0.86, -3.35, 0.26, 0.3, 0.26, interiorLightMat);
      ab(4.42, floorH + 0.42, -3.35, 0.62, 0.56, 0.56, darkWoodMat, { collider: true, raycast: true });
      // Armario ropero alto contra muro este
      ab(4.95, floorH + 1.25, 0.5, 0.72, 2.28, 2.0, darkWoodMat, { collider: true, raycast: true });
      ab(4.58, floorH + 1.25, 0.5, 0.04, 2.15, 0.05, brassMat); // Tiradores
      // Escritorio de estudio y silla (Laptop Gamer robable encima!)
      ab(1.25, floorH + 0.76, 2.75, 2.05, 0.1, 0.92, woodPlankMat, { collider: true, raycast: true });
      ab(0.38, floorH + 0.42, 2.75, 0.12, 0.72, 0.82, darkMetalMat);
      ab(2.12, floorH + 0.42, 2.75, 0.12, 0.72, 0.82, darkMetalMat);
      ab(1.25, floorH + 0.46, 1.95, 0.56, 0.12, 0.56, sofaMat); // Silla escritorio
      ab(1.25, floorH + 0.78, 1.7, 0.56, 0.56, 0.1, sofaMat);

      // Objetos reales robables en casas de 2 plantas (desaparecen físicamente al robarlos!)
      registerStealableItem(
        `${houseHeistId}_tv`,
        `Smart TV 4K · ${houseLabel}`,
        hx - 0.14,
        0.08,
        0.63,
        hz - 0.9,
        -Math.PI / 2,
        'tv',
        480 + (idx % 3) * 40,
        1.35,
        'house'
      );
      registerStealableItem(
        `${houseHeistId}_laptop`,
        `Laptop Gamer · ${houseLabel}`,
        hx + 1.25,
        upperFloorTopY,
        floorH + 0.81,
        hz + 2.75,
        Math.PI,
        'laptop',
        580 + (idx % 4) * 50,
        1.3,
        'house'
      );
      registerStealableItem(
        `${houseHeistId}_joyas`,
        `Joyero de Lujo · ${houseLabel}`,
        hx + 4.42,
        upperFloorTopY,
        floorH + 0.7,
        hz - 3.35,
        0,
        'jewelry_box',
        640 + (idx % 4) * 60,
        1.4,
        'house'
      );
      // Luz de techo superior
      ab(1.4, totalH - 0.14, -0.4, 3.2, 0.1, 0.75, interiorLightMat);

      // Tejado / Azotea según estilo de 2 plantas
      if (isSpanishVilla || variant === 1) {
        ab(0, totalH - 0.14, 0, w, 0.28, d, drywallMat, { collider: true, raycast: true });
        allHousesBatch.addGeo(houseGableGeo, hx - w / 2 + 0.22, totalH, hz, wallMat, { castShadow: enableShadows });
        allHousesBatch.addGeo(houseGableGeo, hx + w / 2 - 0.22, totalH, hz, wallMat, { castShadow: enableShadows });
        ab(0, totalH + 1.14, -d * 0.255, w + 1.35, 0.34, d * 0.6, roofCoverMat, { rotX: -0.415, castShadow: enableShadows });
        ab(0, totalH + 1.14, d * 0.255, w + 1.35, 0.34, d * 0.6, roofCoverMat, { rotX: 0.415, castShadow: enableShadows });
        ab(0, totalH + 2.28, 0, w + 1.45, 0.28, 0.48, darkMetalMat);
        ab(-3.2, totalH + 1.75, -2.2, 1.0, 2.2, 1.0, brickMat);
        ab(-3.2, totalH + 2.9, -2.2, 1.24, 0.16, 1.24, stoneAshlarMat);
      } else {
        const overhang = isModernVilla ? 1.5 : 0.75;
        ab(0, totalH + 0.24, 0, w + overhang, 0.46, d + overhang, isModernVilla ? modernDarkMat : roofCoverMat, { collider: true, raycast: true, castShadow: enableShadows });
        ab(0, totalH + 0.78, -d / 2 - 0.1, w + 0.7, 0.62, 0.32, isModernVilla ? winDarkMat : wallMat);
        ab(0, totalH + 0.78, d / 2 + 0.1, w + 0.7, 0.62, 0.32, isModernVilla ? winDarkMat : wallMat);
        if (isArtDecoDuplex) {
          ab(0, totalH + 1.15, d / 2 + 0.12, w + 0.75, 0.2, 0.36, brassMat);
        }
        ab(-3.2, totalH + 0.85, -2.2, 1.4, 0.8, 1.2, applianceSteelMat); // Unidad HVAC moderna
      }
    } else {
      // Objetos reales robables en casas de 1 planta (TV en consola, Consola en mesita, Joyero en comedor!)
      registerStealableItem(
        `${houseHeistId}_tv`,
        `Smart TV 4K · ${houseLabel}`,
        hx - 5.02,
        0.08,
        0.63,
        hz - 0.6,
        Math.PI / 2,
        'tv',
        450 + (idx % 3) * 40,
        1.3,
        'house'
      );
      registerStealableItem(
        `${houseHeistId}_consola`,
        `Consola y Audio Hi-Fi · ${houseLabel}`,
        hx + sofaCX,
        0.08,
        0.405,
        hz - 0.88,
        -Math.PI / 2,
        'console',
        360 + (idx % 3) * 35,
        1.2,
        'house'
      );
      registerStealableItem(
        `${houseHeistId}_joyas`,
        `Joyero y Relojes · ${houseLabel}`,
        hx + 3.15,
        0.08,
        0.81,
        hz + 1.55,
        0,
        'jewelry_box',
        420 + (idx % 3) * 45,
        1.25,
        'house'
      );

      // Casas de 1 planta: techo interior + tejado a dos aguas COMPLETAMENTE CERRADO + chimenea
      ab(0, totalH - 0.15, 0, w, 0.3, d, drywallMat, { collider: true, raycast: true });
      allHousesBatch.addGeo(houseGableGeo, hx - w / 2 + 0.22, totalH, hz, wallMat, { castShadow: enableShadows });
      allHousesBatch.addGeo(houseGableGeo, hx + w / 2 - 0.22, totalH, hz, wallMat, { castShadow: enableShadows });
      ab(0, totalH + 1.14, -d * 0.255, w + 1.3, 0.32, d * 0.6, roofCoverMat, { rotX: -0.415, castShadow: enableShadows });
      ab(0, totalH + 1.14, d * 0.255, w + 1.3, 0.32, d * 0.6, roofCoverMat, { rotX: 0.415, castShadow: enableShadows });
      ab(0, totalH + 2.28, 0, w + 1.4, 0.26, 0.48, darkMetalMat);
      ab(-3.4, totalH + 1.75, -2.0, 0.98, 2.35, 0.98, variant === 4 ? stoneAshlarMat : brickMat);
      ab(-3.4, totalH + 2.98, -2.0, 1.2, 0.16, 1.2, stoneAshlarMat);
    }

    // Garaje adosado lateral para Suburban Family Ranch (variant 6)
    if (hasGarage) {
      ab(-w / 2 - 2.4, 1.65, -0.3, 4.6, 3.3, 6.4, wallMat, { collider: true, raycast: true, castShadow: enableShadows });
      ab(-w / 2 - 2.4, 3.45, -0.3, 5.0, 0.34, 6.8, roofCoverMat, { castShadow: enableShadows });
      ab(-w / 2 - 2.4, 1.42, 2.94, 3.6, 2.45, 0.12, clapboardMat); // Puerta enrollable garaje
      ab(-w / 2 - 2.4, 0.05, 4.8, 4.4, 0.1, 3.6, sidewalkMat); // Acceso garaje
    } else {
      // Valla de madera lateral y buzón
      ab(w / 2 + 1.35, 0.7, 0, 0.22, 1.4, d + 3.6, darkWoodMat, { collider: true, raycast: true });
      ab(-w / 2 - 1.15, 0.55, d / 2 + 1.2, 0.5, 1.1, 0.5, darkMetalMat);
    }
  };

  [-302, -274, -246, -218, -190, -162].forEach((hz, i) => {
    addHouseAt(280, hz, i);
    addHouseAt(320, hz + 13, i + 1);
  });
  // Nuevo corredor residencial Bulevar Este (6 villas y casas modernas en X=320, lejos de las calzadas!)
  [-92, -62, -32, 32, 62, 92].forEach((hz, i) => {
    addHouseAt(320, hz, i + 2);
  });
  // Jardineras con colisión del barrio residencial este
  const resHedges = [-300, -264, -228, -192, -156].flatMap((hz) => [
    { x: 288.2, y: 0.7, z: hz, sx: 1.2, sy: 1.4, sz: 3.6 },
    { x: 311.8, y: 0.7, z: hz + 13, sx: 1.2, sy: 1.4, sz: 3.6 },
  ]);
  addInstancedBoxes(unitBoxGeo, leafMat, resHedges);
  resHedges.forEach((h) => addColBox(h.x, h.y, h.z, h.sx, h.sy, h.sz));

  // --- POLÍGONO INDUSTRIAL (bloque sureste) — Naves HUECAS y transitables ---
  {
    const ind1 = new BuildingBatcher();
    ind1.addBox(0, 0.04, 0, 22.8, 0.08, 22.8, citySlabMat, { receiveShadow: true });
    ind1.addBox(0, 5.2, 11.6, 24, 10.4, 0.8, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(-11.6, 5.2, 0, 0.8, 10.4, 24, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(11.6, 5.2, 0, 0.8, 10.4, 24, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(-7.5, 5.2, -11.6, 9.0, 10.4, 0.8, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(7.5, 5.2, -11.6, 9.0, 10.4, 0.8, corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(0, 7.4, -11.6, 6.0, 6.0, 0.8, hazardMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind1.addBox(0, 10.8, 0, 25, 0.8, 25, darkMetalMat, { collider: true, raycast: true });
    ind1.addBox(-6, 1.0, 5, 4.2, 2.0, 2.2, crateMat, { collider: true, raycast: true });
    ind1.addBox(6, 1.0, 5, 4.2, 2.0, 2.2, crateMat, { collider: true, raycast: true });
    ind1.addBox(0, 10.1, 0, 12, 0.14, 1.2, interiorLightMat);
    ind1.flush(ctx, 277, 0, 186);

    const ind2 = new BuildingBatcher();
    ind2.addBox(0, 0.04, 0, 16.8, 0.08, 24.8, citySlabMat, { receiveShadow: true });
    ind2.addBox(0, 5.0, 12.6, 18, 10, 0.8, rustMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind2.addBox(-8.6, 5.0, 0, 0.8, 10, 26, rustMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind2.addBox(8.6, 5.0, 0, 0.8, 10, 26, rustMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind2.addBox(-5.8, 5.0, -12.6, 6.4, 10, 0.8, rustMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind2.addBox(5.8, 5.0, -12.6, 6.4, 10, 0.8, rustMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    ind2.addBox(0, 7.2, -12.6, 5.2, 5.6, 0.8, cyanNeonMat, { collider: true, raycast: true });
    ind2.addBox(0, 10.4, 0, 19, 0.8, 27, darkMetalMat, { collider: true, raycast: true });
    ind2.addBox(-4.5, 0.9, 4, 3.6, 1.8, 2.0, crateMat, { collider: true, raycast: true });
    ind2.addBox(0, 9.7, 0, 10, 0.14, 1.2, interiorLightMat);
    ind2.flush(ctx, 320, 0, 258);
  }
  // Silos, tuberías y cajas del polígono agrupados en 1 BuildingBatcher
  const pipeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.7 }));
  {
    const indProps = new BuildingBatcher();
    const siloGeo = trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 14, 18));
    const capGeo = trackGeo(new THREE.CylinderGeometry(4.4, 4.4, 0.8, 18));
    [266, 276, 286].forEach((sx, i) => {
      indProps.addGeo(siloGeo, sx, 7, 318, i === 1 ? policeBlueMat : containerMat, {
        raycast: true,
        castShadow: enableShadows,
      });
      addColBox(sx, 7, 318, 8.0, 14, 8.0);
      indProps.addGeo(capGeo, sx, 14.4, 318, darkMetalMat);
    });
    indProps.addBox(272, 1.2, 226, 22, 1.0, 1.0, pipeMat, { collider: true, raycast: true });
    indProps.addBox(262, 1.2, 213, 1.0, 1.0, 30, pipeMat, { collider: true, raycast: true });
    [[262, 210], [268, 218], [324, 210], [328, 218]].forEach(([cx, cz]) => {
      indProps.addBox(cx, 0.95, cz, 2.1, 1.9, 2.1, crateMat, { collider: true, raycast: true });
    });
    indProps.flush(ctx, 0, 0, 0);
  }

  // Árboles en avenidas exteriores (filtrados lejos de calzadas, parque y pista del aeropuerto + con colisión!)
  const avenueTrees: Array<{ x: number; y: number; z: number }> = [];
  [-364, -246, -166, 162, 364].forEach((tx) => {
    for (let tz = -318; tz <= 318; tz += 48) {
      if (Math.abs(tz) < 26) continue;
      if (isOnAnyRoad(tx, tz, 3.0) || isInCentralPark(tx, tz, 2.0)) continue;
      avenueTrees.push({ x: tx, y: 2.3, z: tz });
      addColBox(tx, 2.3, tz, 1.0, 4.6, 1.0);
    }
  });
  addInstancedBoxes(trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 4.6, 8)), crateMat, avenueTrees, false);
  addInstancedBoxes(
    trackGeo(new THREE.DodecahedronGeometry(2.15, 0)),
    leafMat,
    avenueTrees.map((t) => ({ x: t.x, y: 5.3, z: t.z })),
    false
  );

  // 9c. Barrio Colinas, subcomisarías y vegetación con colisión
  // --- BARRIO COLINAS (oeste): casas limpiamente separadas de la torre (-112, -156) ---
  [-312, -284, -256, -228, -200].forEach((hz, i) => {
    addHouseAt(-130, hz, i + 2);
    addHouseAt(-95, hz + 10, i + 3);
    addFlatStrip(-130, hz + 8, 5.5, 7, sidewalkMat, 0.055);
    addFlatStrip(-95, hz + 18, 5.5, 7, sidewalkMat, 0.055);
  });
  allHousesBatch.flush(ctx, 0, 0, 0);
  addFlatStrip(-130, -250, 4.5, 140, sidewalkMat, 0.07);
  addFlatStrip(-95, -244, 4.5, 140, sidewalkMat, 0.07);
  addFlatStrip(-112.5, -250, 5.5, 140, citySlabMat, 0.06);

  const hillTrees: Array<{ x: number; y: number; z: number }> = [];
  for (let hz = -318; hz <= -186; hz += 36) {
    if (!isOnAnyRoad(-139.5, hz, 2.4)) {
      hillTrees.push({ x: -139.5, y: 2.3, z: hz });
      addColBox(-139.5, 2.3, hz, 1.0, 4.6, 1.0);
    }
    if (!isOnAnyRoad(-85.5, hz + 18, 2.4)) {
      hillTrees.push({ x: -85.5, y: 2.3, z: hz + 18 });
      addColBox(-85.5, 2.3, hz + 18, 1.0, 4.6, 1.0);
    }
  }
  addInstancedBoxes(trackGeo(new THREE.CylinderGeometry(0.35, 0.46, 4.6, 8)), crateMat, hillTrees, false);
  addInstancedBoxes(
    trackGeo(new THREE.DodecahedronGeometry(2.05, 0)),
    leafMat2,
    hillTrees.map((t) => ({ x: t.x, y: 5.3, z: t.z })),
    false
  );
  // Contenedores de servicio con colisión en Barrio Colinas
  [-296, -260, -224].forEach((hz) => {
    ctx.addSolidBox(-112.5, 0.85, hz, 1.7, 1.7, 1.7, darkMetalMat, false);
  });

  // (Mid-road alleys removed so Z = -56 avenue is 100% open & drivable!)

  // --- SUBCOMISARÍAS: Oeste, Norte y Este (HUECAS y transitables) ---
  const buildSubstation = (sx: number, sz: number, facing: 1 | -1, withGarage: boolean) => {
    const front = sz + facing * 8;
    const sub = new BuildingBatcher();
    const w = 22;
    const d = 16;
    const h = 7.6;
    const t = 0.55;
    const doorW = 3.0;
    const doorH = 3.2;
    const sideW = (w - doorW) / 2;

    // Suelo interior cerámico y zócalo exterior
    sub.addBox(0, 0.04, 0, w - 0.6, 0.08, d - 0.6, ceramicMat, { receiveShadow: true });
    sub.addBox(0, 0.4, -facing * (d / 2 + 0.04), w + 0.2, 0.8, 0.16, stoneAshlarMat);
    // Muros trasero, izquierdo y derecho
    sub.addBox(0, h / 2, -facing * (d / 2 - t / 2), w, h, t, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    sub.addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    sub.addBox(w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Fachada frontal con puerta de 3.0 x 3.2 m + dintel
    const fz = facing * (d / 2 - t / 2);
    sub.addBox(-w / 2 + sideW / 2, h / 2, fz, sideW, h, t, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    sub.addBox(w / 2 - sideW / 2, h / 2, fz, sideW, h, t, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    sub.addBox(0, doorH + (h - doorH) / 2, fz, doorW, h - doorH, t, buildingConcreteMat, { collider: true, raycast: true, castShadow: enableShadows });
    // Ventanas en fachada frontal y laterales + rótulo azul
    sub.addBox(-w * 0.28, 2.2, facing * (d / 2 + 0.04), 3.6, 2.0, 0.1, winLitMat);
    sub.addBox(w * 0.28, 2.2, facing * (d / 2 + 0.04), 3.6, 2.0, 0.1, winLitMat);
    sub.addBox(-w / 2 - 0.04, 2.4, 0, 0.1, 2.0, 4.4, winDarkMat);
    sub.addBox(w / 2 + 0.04, 2.4, 0, 0.1, 2.0, 4.4, winDarkMat);
    sub.addBox(0, 6.4, facing * (d / 2 + 0.15), 12, 0.9, 0.3, policeBlueMat);
    // Techo y detalles de azotea
    sub.addBox(0, h + 0.35, 0, w + 1.0, 0.7, d + 1.0, policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
    sub.addBox(0, h + 0.85, 0, 10, 0.35, 8, darkMetalMat);
    sub.addBox(-6, h + 2.3, -3, 0.35, 3.2, 0.35, darkMetalMat);
    sub.addBox(4, h + 1.05, 2, 1.4, 0.7, 1.4, redLampMat);
    sub.addBox(6.5, h + 1.0, -4, 3.2, 0.7, 2.6, darkMetalMat);
    // Interior: mostrador policial, armero y luces de techo
    sub.addBox(0, 0.55, -facing * 3.8, 6.4, 1.1, 1.2, woodPlankMat, { collider: true, raycast: true });
    sub.addBox(-8.5, 1.1, -facing * 5.5, 3.2, 2.2, 0.9, darkMetalMat, { collider: true, raycast: true });
    sub.addBox(8.5, 1.1, -facing * 5.5, 3.2, 2.2, 0.9, darkMetalMat, { collider: true, raycast: true });
    sub.addBox(0, h - 0.15, 0, 10, 0.12, 1.0, interiorLightMat);

    if (withGarage) {
      // Garaje HUECO junto a la subcomisaría
      const gx = 16;
      const gz = -facing * 2;
      sub.addBox(gx, 0.04, gz, 9.2, 0.08, 11.2, citySlabMat, { receiveShadow: true });
      sub.addBox(gx, 3.2, gz - facing * 5.7, 10, 6.4, 0.55, policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
      sub.addBox(gx + 4.7, 3.2, gz, 0.55, 6.4, 12, policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
      sub.addBox(gx, 5.4, gz + facing * 5.7, 10, 2.0, 0.55, hazardMat, { collider: true, raycast: true });
      sub.addBox(gx, 6.6, gz, 10.4, 0.6, 12.4, darkMetalMat, { collider: true, raycast: true });
      sub.addBox(gx, 6.15, gz, 5.5, 0.12, 0.9, interiorLightMat);
    }

    sub.flush(ctx, sx, 0, sz);

    // Farolas destructibles y aparcamiento de la subcomisaría
    spawnProp('street_lamp', sx - 11.5, front + facing * 2.5, 0, { skipRoadCheck: true });
    spawnProp('street_lamp', sx + 11.5, front + facing * 2.5, Math.PI, { skipRoadCheck: true });
    addFlatStrip(sx, front + facing * 6, 24, 13, sidewalkMat, 0.045);
    spawnProp('bollard', sx - 11.5, front + facing * 10.5, 0, { skipRoadCheck: true, variant: 0 });
    spawnProp('bollard', sx + 11.5, front + facing * 10.5, 0, { skipRoadCheck: true, variant: 1 });
    ctx.vehicleSpawns.push(
      { kind: 'police_car', x: sx - 5.5, z: front + facing * 5.5, yaw: facing === 1 ? 0 : Math.PI },
      { kind: 'police_car', x: sx + 4.5, z: front + facing * 5.5, yaw: facing === 1 ? 0 : Math.PI },
      { kind: 'moto_police', x: sx - 10.5, z: front + facing * 6.5, yaw: facing === 1 ? 0 : Math.PI }
    );
  };
  buildSubstation(-212, 180, 1, true);
  buildSubstation(-212, -180, 1, true);
  buildSubstation(108, 224, -1, false);

  // --- VEGETACIÓN EN ACERAS CON COLISIÓN (filtrada estrictamente fuera de calzadas y parque!) ---
  const bushList: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const tryPushBush = (x: number, z: number, sx = 1.4, sy = 1.05, sz = 1.4) => {
    if (isOnAnyRoad(x, z, 1.8) || isInCentralPark(x, z, 1.0)) return;
    bushList.push({ x, y: sy * 0.5, z, sx, sy, sz });
    addColBox(x, sy * 0.5, z, sx, sy, sz);
  };
  [-16.2, 16.2].forEach((bx) => {
    for (let bz = -324; bz <= 324; bz += 56) {
      if (Math.abs(bz) < 28) continue;
      tryPushBush(bx, bz, 1.4, 1.05, 1.4);
    }
  });
  for (let bx = -324; bx <= 124; bx += 56) {
    if (Math.abs(bx) < 28) continue;
    tryPushBush(bx, -16.2, 1.4, 1.05, 1.4);
    tryPushBush(bx, 16.2, 1.4, 1.05, 1.4);
  }
  for (let bz = -312; bz <= -194; bz += 20) {
    tryPushBush(-122.8, bz, 1.2, 1.0, 1.2);
    tryPushBush(-102.2, bz + 9, 1.2, 1.0, 1.2);
  }
  for (let bx = -324; bx <= -276; bx += 12) {
    tryPushBush(bx, -172, 1.3, 1.05, 1.3);
  }
  addInstancedBoxes(unitBoxGeo, bushMat, bushList, false);

  // Parterres de flores únicamente en aceras/bloques seguros (eliminados los de la calzada X=0!)
  const flowerPink: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const flowerYellow: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const flowerPurple: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
  const addFlowerBed = (cx: number, cz: number, w: number, d: number) => {
    addFlatStrip(cx, cz, w + 0.6, d + 0.6, curbMat, 0.05);
    addColBox(cx, 0.45, cz, w + 0.4, 0.9, d + 0.4);
    let i = 0;
    for (let fx = cx - w / 2 + 0.6; fx <= cx + w / 2 - 0.6; fx += 1.2) {
      for (let fz = cz - d / 2 + 0.6; fz <= cz + d / 2 - 0.6; fz += 1.2) {
        const item = { x: fx, y: 0.45, z: fz, sx: 0.85, sy: 0.55, sz: 0.85 };
        if (i % 3 === 0) flowerPink.push(item);
        else if (i % 3 === 1) flowerYellow.push(item);
        else flowerPurple.push(item);
        i++;
      }
    }
  };
  addFlowerBed(-300, -184, 18, 3.0);
  addFlowerBed(271, -220, 2.4, 52);
  addInstancedBoxes(unitBoxGeo, flowerMats[0], flowerPink);
  addInstancedBoxes(unitBoxGeo, flowerMats[1], flowerYellow);
  addInstancedBoxes(unitBoxGeo, flowerMats[2], flowerPurple);

  // HIDRANTES, PAPELERAS Y MARQUESINAS DE AUTOBÚS DESTRUCTIBLES EN ACERAS!
  for (let hz = -308; hz <= 308; hz += 76) {
    if (Math.abs(hz) > 26) {
      spawnProp('hydrant', 14.5, hz + 10, 0);
      spawnProp('hydrant', -14.5, hz + 44, 0);
      spawnProp('trash_bin', 16.2, hz + 28, 0);
      spawnProp('trash_bin', -16.2, hz + 60, 0);
    }
  }
  for (let hx = -300; hx <= 120; hx += 88) {
    if (Math.abs(hx) > 28) {
      spawnProp('hydrant', hx + 12, -14.5, 0);
      spawnProp('trash_bin', hx + 36, 16.0, 0);
    }
  }
  // Marquesinas de autobús destructibles en aceras (NUNCA sobre la calzada!)
  (
    [
      [-16.4, -78, Math.PI / 2],
      [16.4, 78, -Math.PI / 2],
      [16.4, -78, -Math.PI / 2],
      [-16.4, 186, Math.PI / 2],
      [-271.5, 224, Math.PI / 2],
      [311.5, -162, -Math.PI / 2],
      [62.0, -16.4, 0],
      [-108.0, -16.4, 0],
    ] as Array<[number, number, number]>
  ).forEach(([bx, bz, yaw]) => {
    spawnProp('bus_shelter', bx, bz, yaw);
  });

  // 10. TNT Crates & Supply Pickups — 100% en aceras, patios y parque (CERO en la calle!)
  const tntCoords: Array<[number, number]> = (
    [
      [-21, -34],
      [21, -34],
      [21, 34],
      [-92, -34],
      [-178, 92],
      [21, 88],
      [-126, -74],
      [94, 76],
      [-18, -148],
      [18, 148],
      [-300, 194],
      [288, -220],
      [318, 188],
      [22, -296],
      [-22, 296],
      [-242, -96],
    ] as Array<[number, number]>
  ).filter(([x, z]) => !isOnAnyRoad(x, z, 1.8));
  tntCoords.forEach(([x, z], idx) => {
    ctx.buildExplosiveTnt(idx, x, z, textures.tntAlbedo, enableShadows);
  });

  const pickupDefs: Array<{ x: number; z: number; type: 'health' | 'ammo' }> = (
    [
      { x: -16.5, z: -16.5, type: 'health' as const },
      { x: 16.5, z: 16.5, type: 'ammo' as const },
      { x: -27, z: -28, type: 'health' as const },
      { x: -94, z: -28, type: 'ammo' as const },
      { x: 24, z: 28, type: 'health' as const },
      { x: 24, z: 88, type: 'ammo' as const },
      { x: -186, z: 88, type: 'health' as const },
      { x: 24, z: -28, type: 'ammo' as const },
      { x: 39, z: -158, type: 'ammo' as const },
      { x: -39, z: 158, type: 'health' as const },
      { x: -77.5, z: 48, type: 'health' as const },
      { x: -77.5, z: 79, type: 'ammo' as const },
      { x: 160, z: -16, type: 'health' as const },
      { x: -300, z: -140, type: 'health' as const },
      { x: -300, z: 244, type: 'ammo' as const },
      { x: 288, z: -230, type: 'health' as const },
      { x: 318, z: 204, type: 'ammo' as const },
      { x: 20, z: -296, type: 'ammo' as const },
      { x: -20, z: 296, type: 'health' as const },
    ]
  ).filter((p) => !isOnAnyRoad(p.x, p.z, 1.5));
  pickupDefs.forEach((p, idx) => {
    const py = ctx.groundHeightAt(p.x, p.z, 10);
    ctx.buildPickup(idx, p.x, py, p.z, p.type);
  });

  // 11. Spawns Limpios en Aceras y Patios (CT en Gran Comisaría Central + Subcomisarías, T en Gran Guarida)
  const ctCoords: Array<[number, number]> = [
    // Gran Comisaría Central (Patio frontal & vestíbulo: X ∈ [+22..+56], Z ∈ [-168..-154])
    [33, -158],
    [39, -158],
    [45, -158],
    [27, -162],
    [51, -162],
    [35, -170],
    [43, -170],
    [39, -152],
    // Subcomisaría Oeste-Sur (-212, 180)
    [-218, 198],
    [-212, 198],
    [-206, 198],
    // Subcomisaría Oeste-Norte (-212, -180)
    [-218, -162],
    [-212, -162],
    [-206, -162],
    // Subcomisaría Este-Sur (108, 224)
    [102, 206],
    [108, 206],
    [114, 206],
  ];
  ctCoords.forEach(([x, z]) => ctx.ctSpawns.push(new THREE.Vector3(x, 0, z)));

  const tCoords: Array<[number, number]> = [
    // Gran Guarida & Taller Tuning (Patio frontal & interior: X ∈ [-56..-22], Z ∈ [+152..+170])
    [-45, 158],
    [-39, 158],
    [-33, 158],
    [-51, 162],
    [-27, 162],
    [-43, 170],
    [-35, 170],
    [-39, 152],
  ];
  tCoords.forEach(([x, z]) => ctx.tSpawns.push(new THREE.Vector3(x, 0, z)));

  // Complete, clean road-intersection, Central Park walkway & landmark-entrance waypoint graph
  // Every node sits on open asphalt, clear plaza apron, or park path (never inside walls or water!)
  const wps: Array<[number, number]> = [
    // --- Core Midtown Intersections (prioritized for high-action patrols) ---
    [0, 0],
    [0, -56],
    [0, 56],
    [-74, 0],
    [74, 0],
    [-74, -56],
    [74, -56],
    [74, 56],
    [0, -124],
    [0, 124],
    [-74, -124],
    [74, -124],
    [-74, 124],
    [74, 124],

    // --- Inner Ring Avenues (X = -152, +144) ---
    [-152, 0],
    [-152, -56],
    [-152, 56],
    [-152, -124],
    [-152, 124],
    [144, 0],
    [144, -56],
    [144, 56],
    [144, -124],
    [144, 124],

    // --- Mid-Block Roadway & Heist Landmark Entrances (clear curb/apron access!) ---
    [0, -28],      // Central Boulevard between Banco & Almacén
    [0, 28],       // Central Boulevard by Joyería Diamond & Park East
    [0, 88],       // Central Boulevard by Supermercado 24/7
    [-22, -28],    // Banco Central front portico plaza
    [-112, 0],     // Casino Dorado south road entrance
    [-112, -56],   // Casino Dorado north road / Gasolinera V8 access
    [-112, -70],   // Gasolinera V8 Norte forecourt
    [40, 0],       // Joyería Diamond / Almacén central road
    [40, 56],      // Joyería / Supermercado street
    [40, -56],     // Almacén Blindado north street
    [40, 124],     // Supermercado south boulevard
    [108, 56],     // Gasolinera Aeropuerto Sur north access
    [108, 70],     // Gasolinera Aeropuerto Sur forecourt
    [108, 124],    // Gasolinera Sur south avenue
    [-206, 56],    // Puerto Aduana north road
    [-206, 124],   // Puerto Aduana south boulevard
    [-152, 88],    // Puerto Aduana east road entrance

    // --- 4-Block Central Park Walkways & Gates (bypassing central fountain) ---
    [-77.5, 16],   // Park North Gate
    [-77.5, 111],  // Park South Gate
    [-136, 63.5],  // Park West Gate
    [-18, 63.5],   // Park East Gate
    [-77.5, 48],   // Park Plaza North of Fountain
    [-77.5, 79],   // Park Plaza South of Fountain
    [-95, 63.5],   // Park Plaza West of Fountain
    [-60, 63.5],   // Park Plaza East of Fountain

    // --- Gran Comisaría Central & Gran Guarida Front Aprons ---
    [39, -124],    // Comisaría boulevard curb
    [39, -142],    // Comisaría parking apron
    [0, -156],     // North Boulevard outside Comisaría
    [-39, 124],    // Guarida boulevard curb
    [-39, 142],    // Guarida escape apron
    [0, 156],      // South Boulevard outside Guarida

    // --- West & Outer Heist District Roads (Base Militar Omega, Cyber Tech 24H, Museo) ---
    [-260, 0],
    [-260, -56],
    [-260, 56],
    [-260, -90],   // Base Militar Omega East Road Gate
    [-274, -90],   // Base Militar Omega Courtyard Entry
    [-260, -124],
    [-260, -148],  // Museo de Justicia East Road Approach
    [-298, -124],  // Museo South Boulevard
    [-260, 88],    // Cyber Tech & Farmacia 24H Road Curb
    [-272, 88],    // Cyber Tech Forecourt
    [-260, 124],
    [-340, -124],
    [-340, -56],
    [-340, 0],
    [-340, 56],
    [-340, 124],

    // --- Convoy Blindado & South Avenue Network ---
    [0, 214],      // South Boulevard by Armored Convoy
    [40, 214],     // Convoy Blindado road stretch
    [74, 214],     // East Avenue by Armored Convoy
    [-74, 214],
    [-152, 214],
    [-260, 214],
    [144, 214],

    // --- North & South Outer Avenue Crossroads ---
    [-260, -240],
    [-152, -240],
    [-74, -240],
    [0, -240],
    [74, -240],
    [144, -240],
    [300, -240],
    [300, -124],
    [300, 0],
    [300, 124],
    [300, 240],

    // --- Airport Runway & Perimeter Ring Road (±340) ---
    [198, -120],
    [198, 0],
    [198, 120],
    [-340, -340],
    [-152, -340],
    [0, -340],
    [144, -340],
    [340, -340],
    [340, -124],
    [340, 0],
    [340, 124],
    [340, 340],
    [144, 340],
    [0, 340],
    [-152, 340],
    [-340, 340],
  ];
  wps.forEach(([x, z]) => ctx.waypoints.push(new THREE.Vector3(x, 0, z)));

  // 12. Vehículos, Motos y Aeronaves — 100% estacionados en patios, estacionamientos, gasolineras y pista (CERO bloqueando carriles!)
  ctx.vehicleSpawns.push(
    // Gran Comisaría Central — Estacionamiento frontal (Block [+15..+63] x [-164..-136])
    { kind: 'police_car', x: 24, z: -144, yaw: Math.PI },
    { kind: 'police_car', x: 30, z: -144, yaw: Math.PI },
    { kind: 'swat_van', x: 48, z: -144, yaw: Math.PI },
    { kind: 'swat_van', x: 54, z: -144, yaw: Math.PI },
    { kind: 'moto_police', x: 36, z: -146, yaw: Math.PI },
    { kind: 'moto_police', x: 42, z: -146, yaw: Math.PI },
    // East Precinct Twin Helipad Depot (Block [+85..+132] x [-198..-136])
    { kind: 'police_heli', x: 97, z: -168, yaw: Math.PI },
    { kind: 'police_heli', x: 119, z: -168, yaw: Math.PI },
    // Airport Runway & Apron Aircraft
    { kind: 'police_plane', x: 198, z: -120, yaw: 0 },
    { kind: 'police_plane', x: 198, z: 95, yaw: Math.PI },
    { kind: 'police_plane', x: 198, z: -230, yaw: 0 },
    { kind: 'police_heli', x: 238, z: 18, yaw: -Math.PI / 2 },
    // Gran Guarida & Taller Tuning — Patio de fuga (Block [-63..-15] x [+136..+164])
    { kind: 'sports_car', x: -54, z: 144, yaw: 0 },
    { kind: 'sports_car', x: -48, z: 144, yaw: 0 },
    { kind: 'muscle_car', x: -30, z: 144, yaw: 0 },
    { kind: 'pickup_4x4', x: -24, z: 144, yaw: 0 },
    { kind: 'moto_sport', x: -42, z: 146, yaw: 0 },
    { kind: 'moto_sport', x: -36, z: 146, yaw: 0 },
    // Gasolinera V8 Norte (-112, -82) — Forecourt parking
    { kind: 'moto_sport', x: -126, z: -80, yaw: Math.PI / 2 },
    { kind: 'pickup_4x4', x: -96, z: -80, yaw: -Math.PI / 2 },
    // Gasolinera Aeropuerto Sur (+108, +82) — Forecourt parking
    { kind: 'moto_police', x: 94, z: 80, yaw: Math.PI / 2 },
    { kind: 'muscle_car', x: 122, z: 80, yaw: -Math.PI / 2 },
    // Estacionamientos y plazas de acera en puntos calientes (siempre fuera de los carriles!)
    { kind: 'taxi', x: 20, z: -40, yaw: Math.PI },
    { kind: 'taxi', x: -94, z: -40, yaw: Math.PI },
    { kind: 'bus_city', x: 20, z: 72, yaw: 0 },
    { kind: 'bus_city', x: -20, z: -104, yaw: Math.PI },
    { kind: 'truck_cargo', x: -182, z: 74, yaw: Math.PI / 2 },
    { kind: 'truck_cargo', x: 92, z: -74, yaw: Math.PI },
    { kind: 'ambulance', x: 20, z: -104, yaw: Math.PI },
    { kind: 'ambulance', x: 92, z: 106, yaw: 0 },
    { kind: 'suv', x: -92, z: -16, yaw: Math.PI / 2 },
    { kind: 'sports_car', x: 22, z: 42, yaw: 0 },
    { kind: 'police_car', x: 20, z: -68, yaw: Math.PI },
    // Distritos exteriores: museo, puerto, residencial e industrial (en patios/estacionamientos!)
    { kind: 'sports_car', x: -282, z: -140, yaw: Math.PI / 2 },
    { kind: 'taxi', x: -318, z: -140, yaw: Math.PI / 2 },
    { kind: 'truck_cargo', x: -280, z: 210, yaw: Math.PI },
    { kind: 'bus_city', x: 286, z: -144, yaw: 0 },
    { kind: 'pickup_4x4', x: 318, z: 196, yaw: Math.PI / 2 },
    { kind: 'ambulance', x: 22, z: 292, yaw: 0 },
    { kind: 'suv', x: -322, z: 100, yaw: Math.PI / 2 },
    { kind: 'moto_sport', x: 274, z: -158, yaw: 0 },
    // Flota de superdeportivos, eléctricos y motos custom en bahías laterales seguras
    { kind: 'cybertruck', x: 22, z: -18, yaw: Math.PI / 2 },
    { kind: 'tesla_sedan', x: -22, z: -18, yaw: -Math.PI / 2 },
    { kind: 'tesla_suv', x: 92, z: -42, yaw: 0 },
    { kind: 'lambo', x: 92, z: 18, yaw: -Math.PI / 2 },
    { kind: 'ferrari', x: -94, z: -18, yaw: Math.PI / 2 },
    { kind: 'gtr', x: -22, z: 142, yaw: 0 },
    { kind: 'moto_chopper', x: 90, z: 38, yaw: 0.4 },
    { kind: 'moto_dirt', x: 164, z: 22, yaw: Math.PI / 2 },
    { kind: 'moto_cruiser', x: -168, z: -40, yaw: Math.PI }
  );
}
