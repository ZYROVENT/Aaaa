import * as THREE from 'three';
import { MapId } from './types';
import { TextureBank } from './textures';
import { CustomMapBlueprint, STARTER_ARENA_BLUEPRINT } from './mapBlueprints';
import {
  buildDetailedDoubleDoorGroup,
  buildMapObjectGroup,
  createMapMaterialBank,
} from './mapPrefabs';
import { buildJusticeCity, HeistSpot, LobbySafeRig } from './cityBuilder';
import { VehicleSpawnDef } from './vehicles';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  cx?: number;
  cz?: number;
  halfW?: number;
  halfD?: number;
  rotY?: number;
}

export interface RampSurface {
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
}

export interface JumpPad {
  pos: THREE.Vector3;
  radius: number;
  boostY: number;
  ringMesh: THREE.Mesh;
}

export interface ExplosiveBarrel {
  id: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  pos: THREE.Vector3;
  hp: number;
  exploded: boolean;
  respawnTimer: number;
}

export interface PickupItem {
  id: number;
  type: 'health' | 'ammo';
  group: THREE.Group;
  pos: THREE.Vector3;
  active: boolean;
  respawnTimer: number;
}

export interface JewelryCase {
  id: number;
  pos: THREE.Vector3;
  glassMesh: THREE.Mesh;
  jewelMesh: THREE.Mesh;
  glassBroken: boolean;
  looted: boolean;
  respawnTimer: number;
  reward: number;
  locationName?: string;
}

export interface BreakableWindow {
  id: number;
  pos: THREE.Vector3;
  width: number;
  height: number;
  mesh: THREE.Mesh;
  collider?: BoxCollider;
  origMinY?: number;
  origMaxY?: number;
  broken: boolean;
  respawnTimer: number;
}

export type DestructiblePropKind =
  | 'street_lamp'
  | 'park_lamp'
  | 'traffic_light'
  | 'hydrant'
  | 'trash_bin'
  | 'park_bench'
  | 'bollard'
  | 'signpost'
  | 'mailbox'
  | 'bus_shelter';

export interface DestructibleProp {
  id: number;
  kind: DestructiblePropKind;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  glowMeshes: THREE.Mesh[];
  originPos: THREE.Vector3;
  originYaw: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  radius: number;
  height: number;
  mass: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  settled: boolean;
  respawnTimer: number;
  sprayTimer: number;
}

export interface ElevatorFloorDef {
  label: string;
  y: number;
  heistSpotIds?: string[];
}

export interface BuildingElevator {
  id: string;
  buildingName: string;
  x: number;
  z: number;
  doorZ: number;
  width: number;
  depth: number;
  floors: ElevatorFloorDef[];
  currentFloor: number;
  targetFloor: number;
  currentY: number;
  state: 'idle' | 'closing' | 'moving' | 'opening';
  doorOpen: number;
  doorHalfSpan: number;
  autoCloseTimer: number;
  justArrived: boolean;
  justDoorMoved: boolean;
  cabinGroup: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
}

export class ArenaWorld {
  public readonly mapId: MapId;
  public readonly group = new THREE.Group();
  public readonly raycastMeshes: THREE.Mesh[] = [];
  public readonly boxColliders: BoxCollider[] = [];
  public readonly ramps: RampSurface[] = [];
  public readonly jumpPads: JumpPad[] = [];
  public readonly barrels: ExplosiveBarrel[] = [];
  public readonly pickups: PickupItem[] = [];
  public readonly jewelryCases: JewelryCase[] = [];
  public readonly breakableWindows: BreakableWindow[] = [];
  public readonly destructibleProps: DestructibleProp[] = [];
  public readonly elevators: BuildingElevator[] = [];

  public readonly ctSpawns: THREE.Vector3[] = [];
  public readonly tSpawns: THREE.Vector3[] = [];
  public readonly waypoints: THREE.Vector3[] = [];
  public readonly heistSpots: HeistSpot[] = [];
  public readonly vehicleSpawns: VehicleSpawnDef[] = [];
  /** Huecos en el firme de la ciudad por los que se baja a un sótano. */
  public readonly basementHoles: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  public arenaBounds = 58;
  public ctFlagBase = new THREE.Vector3(0, 0, -49);
  public tFlagBase = new THREE.Vector3(0, 0, 49);
  public siteAPos = new THREE.Vector3(33, 2, -22);
  public siteBPos = new THREE.Vector3(-33, 0, -20);

  private ctfRoot = new THREE.Group();
  private ctFlagGroup = new THREE.Group();
  private tFlagGroup = new THREE.Group();
  private ctFlagBanner = new THREE.Group();
  private tFlagBanner = new THREE.Group();
  private ctPedestalRing!: THREE.Mesh;
  private tPedestalRing!: THREE.Mesh;

  private bombGroup = new THREE.Group();
  private bombLedMat!: THREE.MeshStandardMaterial;
  private serverLightsA: THREE.MeshStandardMaterial[] = [];
  private serverLightsB: THREE.MeshStandardMaterial[] = [];

  private animatedRotors: THREE.Object3D[] = [];
  private lobbySafeRig: LobbySafeRig | null = null;
  private lobbySafeDialRad = 0;
  private lobbySafeHandleRad = 0;
  private lobbySafeStageTension = 0;
  private lobbySafeHandlePulse = 0;
  private clouds: THREE.Object3D[] = [];
  private cloudMat: THREE.MeshBasicMaterial | null = null;
  private cullables: Array<{ mesh: THREE.Mesh; sphere: THREE.Sphere }> = [];
  private readonly cullFrustum = new THREE.Frustum();
  private readonly cullProjScreen = new THREE.Matrix4();
  private readonly cullCamPos = new THREE.Vector3();
  private readonly tmpCullSphere = new THREE.Sphere();
  public readonly activeBrokenProps: DestructibleProp[] = [];
  private colliderGrid = new Map<number, number[]>();
  private colliderGridCount = -1;
  private colliderStamps = new Uint32Array(0);
  private colliderStampGen = 0;
  private colliderQueryBuf: BoxCollider[] = [];
  private destructibleGrid = new Map<number, number[]>();
  private destructibleGridCount = -1;
  private destructibleStamps = new Uint32Array(0);
  private destructibleStampGen = 0;
  private destructibleQueryBuf: DestructibleProp[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private texturesToDispose: THREE.Texture[] = [];

  constructor(
    scene: THREE.Scene,
    textures: TextureBank,
    enableShadows: boolean,
    mapId: MapId = 'justice_city',
    customBlueprint?: CustomMapBlueprint | null
  ) {
    this.mapId = mapId;
    scene.add(this.group);

    if (mapId === 'justice_city') {
      this.arenaBounds = 398;
      this.ctFlagBase.set(39, 0, -158);
      this.tFlagBase.set(-39, 0, 158);
      this.siteAPos.set(-44, 0, -28);
      this.siteBPos.set(40, 0, 28);
      buildJusticeCity(
        {
          group: this.group,
          raycastMeshes: this.raycastMeshes,
          ctSpawns: this.ctSpawns,
          tSpawns: this.tSpawns,
          waypoints: this.waypoints,
          heistSpots: this.heistSpots,
          vehicleSpawns: this.vehicleSpawns,
          addBasementHole: (minX: number, minZ: number, maxX: number, maxZ: number) => {
            this.basementHoles.push({ minX, minZ, maxX, maxZ });
          },
          addRampSurface: (r) => {
            this.ramps.push(r);
          },
          addBoxCollider: (c) => {
            this.boxColliders.push(c);
          },
          addJewelryCase: (jc) => {
            this.jewelryCases.push(jc);
          },
          addBreakableWindow: (w) => {
            this.breakableWindows.push(w);
          },
          addDestructibleProp: (prop) => {
            this.destructibleProps.push(prop);
          },
          addElevator: (elev) => {
            this.elevators.push(elev);
          },
          setLobbySafeRig: (rig) => {
            this.lobbySafeRig = rig;
          },
          addAnimatedRotor: (obj) => {
            this.animatedRotors.push(obj);
          },
          geometries: this.geometries,
          materials: this.materials,
          addSolidBox: this.addSolidBox.bind(this),
          addWall: this.addWall.bind(this),
          buildRamp: this.buildRamp.bind(this),
          buildExplosiveTnt: this.buildExplosiveTnt.bind(this),
          buildPickup: this.buildPickup.bind(this),
          groundHeightAt: this.groundHeightAt.bind(this),
        },
        textures,
        enableShadows
      );
      const poleMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.65,
      });
      this.materials.push(poleMat);
      this.buildCtfFlags(poleMat);
    } else if (mapId === 'custom') {
      const bp = customBlueprint ?? STARTER_ARENA_BLUEPRINT;
      this.arenaBounds = bp.arenaBounds || 56;
      this.ctFlagBase.set(0, 0, -(this.arenaBounds - 9));
      this.tFlagBase.set(0, 0, this.arenaBounds - 9);
      this.siteAPos.set(26, 0, -16);
      this.siteBPos.set(-26, 0, -16);
      this.buildCustomBlueprint(bp, textures, enableShadows);
    } else if (mapId === 'cyber_nexus') {
      this.arenaBounds = 56;
      this.ctFlagBase.set(0, 0, -47);
      this.tFlagBase.set(0, 0, 47);
      this.siteAPos.set(32, 2.0, -19);
      this.siteBPos.set(-32, 0.0, -17);
      this.buildCyberNexus(textures, enableShadows);
    } else {
      this.arenaBounds = 58;
      this.ctFlagBase.set(0, 0, -49);
      this.tFlagBase.set(0, 0, 49);
      this.siteAPos.set(33, 2.0, -22);
      this.siteBPos.set(-33, 0.0, -20);
      this.buildDustCitadel(textures, enableShadows);
    }

    this.buildBombVisual();
    this.collectCullables();
  }

  /** Registra las mallas estáticas acotadas para ocultar las que queden fuera de visión o niebla. */
  private collectCullables(): void {
    this.cullables.length = 0;
    const excluded = new Set<THREE.Object3D>([
      this.ctfRoot,
      this.bombGroup,
      ...this.animatedRotors,
      ...this.clouds,
      ...this.barrels.map((b) => b.group),
      ...this.pickups.map((p) => p.group),
      ...this.jumpPads.map((p) => p.ringMesh),
      ...this.heistSpots.map((s) => s.ringMesh),
      ...this.heistSpots.map((s) => s.beaconMesh),
      ...this.jewelryCases.map((j) => j.glassMesh),
      ...this.jewelryCases.map((j) => j.jewelMesh),
      ...this.breakableWindows.map((w) => w.mesh),
      ...this.destructibleProps.map((p) => p.group),
    ]);

    const visit = (obj: THREE.Object3D) => {
      if (excluded.has(obj)) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const inst = obj as THREE.InstancedMesh;
        if (inst.isInstancedMesh) {
          if (!inst.boundingSphere) inst.computeBoundingSphere();
          if (inst.boundingSphere && inst.boundingSphere.radius <= 120) {
            inst.updateWorldMatrix(true, false);
            inst.matrixAutoUpdate = false;
            const sphere = inst.boundingSphere.clone().applyMatrix4(inst.matrixWorld);
            this.cullables.push({ mesh, sphere });
          }
        } else if (mesh.geometry) {
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
          if (mesh.geometry.boundingSphere) {
            mesh.updateWorldMatrix(true, false);
            mesh.matrixAutoUpdate = false;
            const sphere = mesh.geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
            // Mantener siempre visibles el suelo global y las vías de 800 m
            if (sphere.radius <= 120) {
              this.cullables.push({ mesh, sphere });
            }
          }
        }
      }
      for (let i = 0; i < obj.children.length; i++) {
        visit(obj.children[i]);
      }
    };
    visit(this.group);
  }

  /** Oculta mallas fuera del frustum de cámara o más allá de la distancia de niebla. */
  public updateFrustumCulling(camera: THREE.Camera, maxDistance = 225): void {
    camera.updateMatrixWorld();
    this.cullProjScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.cullFrustum.setFromProjectionMatrix(this.cullProjScreen);
    const camPos = camera.position;
    this.cullCamPos.copy(camPos);

    for (let i = 0; i < this.cullables.length; i++) {
      const entry = this.cullables[i];
      const maxD = maxDistance + entry.sphere.radius;
      const dx = entry.sphere.center.x - camPos.x;
      const dy = entry.sphere.center.y - camPos.y;
      const dz = entry.sphere.center.z - camPos.z;
      const nextVis =
        dx * dx + dy * dy + dz * dz <= maxD * maxD &&
        this.cullFrustum.intersectsSphere(entry.sphere);
      if (entry.mesh.visible !== nextVis) {
        entry.mesh.visible = nextVis;
      }
    }

    // Distance + Frustum culling for destructible urban furniture (huge draw-call reduction!)
    const propCullD = Math.min(maxDistance * 0.68, 128);
    const propCullDSq = propCullD * propCullD;
    const sphere = this.tmpCullSphere;
    for (let i = 0; i < this.destructibleProps.length; i++) {
      const p = this.destructibleProps[i];
      const dx = p.pos.x - camPos.x;
      const dz = p.pos.z - camPos.z;
      let vis = dx * dx + dz * dz <= propCullDSq;
      if (vis) {
        sphere.center.set(p.pos.x, p.pos.y + p.height * 0.5, p.pos.z);
        sphere.radius = p.height * 0.62 + p.radius + 1.2;
        vis = this.cullFrustum.intersectsSphere(sphere);
      }
      if (p.group.visible !== vis) {
        p.group.visible = vis;
      }
    }

    // Distance + Frustum culling for intact breakable windows
    const winCullDSq = Math.min(maxDistance, 165) ** 2;
    for (let i = 0; i < this.breakableWindows.length; i++) {
      const w = this.breakableWindows[i];
      if (w.broken) {
        if (w.mesh.visible) w.mesh.visible = false;
        continue;
      }
      const dx = w.pos.x - camPos.x;
      const dz = w.pos.z - camPos.z;
      let vis = dx * dx + dz * dz <= winCullDSq;
      if (vis) {
        sphere.center.copy(w.pos);
        sphere.radius = Math.max(w.width, w.height) * 0.72 + 1.0;
        vis = this.cullFrustum.intersectsSphere(sphere);
      }
      if (w.mesh.visible !== vis) {
        w.mesh.visible = vis;
      }
    }
  }

  public breakWindow(windowId: number): BreakableWindow | null {
    const w = this.breakableWindows.find((item) => item.id === windowId);
    if (!w || w.broken) return null;
    w.broken = true;
    w.mesh.visible = false;
    w.respawnTimer = 75;
    if (w.collider) {
      w.collider.minY = 9999;
      w.collider.maxY = 9999;
    }
    return w;
  }

  /** Fast O(1) distance + frustum visibility test reusing the current frame's frustum. */
  public isSphereVisible(
    x: number,
    y: number,
    z: number,
    radius: number,
    maxDistance: number
  ): boolean {
    const dx = x - this.cullCamPos.x;
    const dy = y - this.cullCamPos.y;
    const dz = z - this.cullCamPos.z;
    const lim = maxDistance + radius;
    if (dx * dx + dy * dy + dz * dz > lim * lim) return false;
    this.tmpCullSphere.center.set(x, y, z);
    this.tmpCullSphere.radius = radius;
    return this.cullFrustum.intersectsSphere(this.tmpCullSphere);
  }

  private buildDustCitadel(textures: TextureBank, enableShadows: boolean): void {
    // Dynamic camera-centered sky dome is managed by FpsGameEngine.celestialGroup

    const floorMat = new THREE.MeshStandardMaterial({
      map: textures.voxelFloorAlbedo,
      roughness: 0.9,
      metalness: 0.04,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      map: textures.voxelGrassAlbedo,
      roughness: 0.94,
      metalness: 0.02,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.voxelWallAlbedo,
      roughness: 0.88,
      metalness: 0.04,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: textures.voxelBrickAlbedo,
      roughness: 0.84,
      metalness: 0.08,
    });
    const crateMat = new THREE.MeshStandardMaterial({
      map: textures.crateWoodAlbedo,
      roughness: 0.8,
      metalness: 0.06,
    });
    const containerMat = new THREE.MeshStandardMaterial({
      map: textures.containerAlbedo,
      roughness: 0.56,
      metalness: 0.45,
    });
    const sandbagMat = new THREE.MeshStandardMaterial({
      map: textures.sandbagAlbedo,
      roughness: 0.92,
      metalness: 0.02,
    });
    const steelDeckMat = new THREE.MeshStandardMaterial({
      map: textures.steelDeckAlbedo,
      roughness: 0.44,
      metalness: 0.7,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      map: textures.metalDoorAlbedo,
      roughness: 0.5,
      metalness: 0.62,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: textures.hazardAlbedo,
      roughness: 0.56,
      metalness: 0.25,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x262f3b,
      roughness: 0.36,
      metalness: 0.82,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      color: 0xa48863,
      roughness: 0.94,
      metalness: 0.02,
    });

    this.materials.push(
      floorMat,
      grassMat,
      wallMat,
      brickMat,
      crateMat,
      containerMat,
      sandbagMat,
      steelDeckMat,
      doorMat,
      hazardMat,
      darkMetalMat,
      cliffMat
    );

    // 1. Extended Voxel Terrain + Bigger Compound Floor (124x124)
    const outerGeo = new THREE.PlaneGeometry(440, 440);
    outerGeo.rotateX(-Math.PI / 2);
    this.geometries.push(outerGeo);
    const outerTerrain = new THREE.Mesh(outerGeo, grassMat);
    outerTerrain.position.y = -0.05;
    outerTerrain.receiveShadow = enableShadows;
    this.group.add(outerTerrain);

    const mainFloorGeo = new THREE.PlaneGeometry(124, 124);
    mainFloorGeo.rotateX(-Math.PI / 2);
    this.geometries.push(mainFloorGeo);
    const mainFloor = new THREE.Mesh(mainFloorGeo, floorMat);
    mainFloor.receiveShadow = enableShadows;
    this.group.add(mainFloor);
    this.raycastMeshes.push(mainFloor);

    // 2. MID CITADEL + ANGLED DOUBLE DOORS + XBOX + SHORT A CATWALK
    this.addWall(-12.5, 0, 2.2, 4.6, 15, wallMat, enableShadows);
    this.addWall(12.5, 2.5, 2.2, 4.6, 11, wallMat, enableShadows);
    this.buildDoubleDoor(-2.6, 0.25, 0.24, doorMat, darkMetalMat, enableShadows);
    this.buildDoubleDoor(2.6, -0.25, -0.24, doorMat, darkMetalMat, enableShadows);

    // Mid Xbox + Crouch-Peek Sandbag + Anti-Spawn-Snipe Center Cover
    this.buildCrateStack(4.0, 9.5, 2.4, 1.65, 2.4, crateMat, enableShadows);
    this.buildCrateStack(6.0, 9.5, 1.4, 1.05, 2.0, crateMat, enableShadows);
    this.buildSandbagCover(-4.5, -10.5, 3.2, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildCrateStack(-1.4, 16.5, 3.8, 2.2, 2.3, containerMat, enableShadows);
    this.buildCrateStack(2.2, -21.5, 3.4, 1.8, 2.1, crateMat, enableShadows);

    // Short A Catwalk Platform (y = 2.0) + Flush Walkable Ramp from Mid
    this.buildElevatedPlatform(13.5, -12, 6.2, 11.0, 2.0, steelDeckMat, brickMat, hazardMat, enableShadows);
    this.buildRamp(13.5, -3.5, 4.0, 6.0, 2.0, 0, 'z', steelDeckMat, hazardMat, enableShadows);
    this.addGuardRail(10.55, 2.0, -12, 0.24, 0.52, 6.2, darkMetalMat, enableShadows);

    // Connector Bridge from Short A to Site A
    this.buildElevatedPlatform(20, -16, 6.8, 4.2, 2.0, steelDeckMat, brickMat, hazardMat, enableShadows);

    // Overhead Mid Sniper Skybridge (y = 4.0) with Guardrails + Ramp from Short A
    this.buildElevatedPlatform(0, -19, 20, 3.8, 4.0, steelDeckMat, brickMat, hazardMat, enableShadows, false);
    this.addGuardRail(0, 4.0, -20.78, 17.2, 0.52, 0.22, darkMetalMat, enableShadows);
    this.addGuardRail(0, 4.0, -17.22, 17.2, 0.52, 0.22, darkMetalMat, enableShadows);
    this.buildRamp(12.5, -19, 5.2, 3.0, 4.0, 2.0, 'x', steelDeckMat, hazardMat, enableShadows);

    // 3. EXPANDED BOMBSITE A (East Wing: x = +33, z = -22, y = 2.0) + LONG A PIT + GOOSE + EAST TOWER
    this.buildElevatedPlatform(33, -22, 18, 16, 2.0, wallMat, brickMat, hazardMat, enableShadows);
    this.buildRamp(33, -10.5, 5.2, 7.0, 2.0, 0, 'z', steelDeckMat, hazardMat, enableShadows);
    this.buildRamp(27.5, -33, 4.8, 6.0, 0, 2.0, 'z', steelDeckMat, hazardMat, enableShadows);
    this.addSiteDecal(33, 2.02, -22, textures.bombsiteADecal);

    // Site A Tactical Shipping Container + Crate Stacks + Goose Corner + Crouch-Peek Sandbags
    this.buildCrateStack(35.5, -19.2, 5.6, 2.35, 2.3, containerMat, enableShadows, 2.0);
    this.buildCrateStack(28.0, -20.2, 2.3, 1.85, 2.3, crateMat, enableShadows, 2.0);
    this.buildSandbagCover(32.0, -15.5, 3.2, 1.12, 1.3, sandbagMat, enableShadows, 2.0);
    this.buildCrateStack(38.0, -27.5, 3.2, 1.4, 2.0, crateMat, enableShadows, 2.0);

    // East Watchtower (y = 4.0) + Walkable Ramp from Site A
    this.buildWatchtower(46.5, -26, brickMat, crateMat, hazardMat, enableShadows);
    this.buildRamp(39.5, -26, 7.0, 3.4, 2.0, 4.0, 'x', steelDeckMat, hazardMat, enableShadows);

    // Extended Long A Lane + Long Doors Arch + Pit Cover
    this.addWall(21.5, 14, 2.2, 4.6, 17, wallMat, enableShadows);
    this.addArchway(35, 25, 10, 4.6, wallMat, enableShadows);
    this.buildCrateStack(35, 9.5, 2.5, 2.35, 6.0, containerMat, enableShadows);
    this.buildSandbagCover(29, 19, 3.4, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildSandbagCover(42, 2.0, 3.2, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildCrateStack(48, 16, 2.6, 1.75, 2.6, crateMat, enableShadows);

    // 4. EXPANDED BOMBSITE B (West Wing: x = -33, z = -20) + WEST TOWER + B APARTMENTS
    this.addSiteDecal(-33, 0.02, -20, textures.bombsiteBDecal);
    this.buildCrateStack(-33, -24.5, 6.0, 2.4, 2.5, containerMat, enableShadows);
    this.buildCrateStack(-26, -15.5, 2.4, 2.1, 2.4, crateMat, enableShadows);
    this.buildCrateStack(-23.8, -15.5, 1.4, 1.05, 2.0, crateMat, enableShadows);
    this.buildSandbagCover(-39, -14, 3.2, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildCrateStack(-27, -28, 2.6, 1.6, 2.2, crateMat, enableShadows);

    // West Watchtower (y = 4.0) + Walkable Ramp from Site B
    this.buildWatchtower(-46.5, -26, brickMat, crateMat, hazardMat, enableShadows);
    this.buildRamp(-39.5, -26, 7.0, 3.4, 4.0, 0, 'x', steelDeckMat, hazardMat, enableShadows);

    // Enclosed B Tunnels / Apartments with Roof & Interior Cover
    this.addWall(-43.5, 16, 2.2, 4.6, 20, brickMat, enableShadows);
    this.addWall(-22.5, 16, 2.2, 4.6, 16, brickMat, enableShadows);
    this.addSolidBox(-33, 4.5, 16, 22, 0.75, 15, brickMat, enableShadows);
    this.buildSandbagCover(-33, 15, 3.0, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildCrateStack(-30, 4.5, 2.4, 1.65, 2.4, crateMat, enableShadows);
    this.buildCrateStack(-49, -2, 2.4, 1.7, 4.4, containerMat, enableShadows);

    // 5. EXPANDED CT & T SPAWN BASTIONS & FLANK ARCHWAYS
    this.buildSandbagCover(-7.5, -39, 3.4, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildSandbagCover(7.5, -39, 3.4, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildSandbagCover(-7.5, 39, 3.4, 1.12, 1.3, sandbagMat, enableShadows);
    this.buildSandbagCover(7.5, 39, 3.4, 1.12, 1.3, sandbagMat, enableShadows);
    this.addArchway(0, -31, 13, 4.8, wallMat, enableShadows);
    this.addArchway(0, 31, 13, 4.8, wallMat, enableShadows);
    this.buildCrateStack(-18, -39, 4.2, 2.2, 2.2, containerMat, enableShadows);
    this.buildCrateStack(18, 39, 4.2, 2.2, 2.2, containerMat, enableShadows);

    // 6. JUMP PADS
    this.buildJumpPad(44, 0, -10.5, 14.5, darkMetalMat, hazardMat);
    this.buildJumpPad(-44, 0, -10.5, 14.5, darkMetalMat, hazardMat);
    this.buildJumpPad(-13.5, 0, -19, 13.8, darkMetalMat, hazardMat);
    this.buildJumpPad(13, 2.0, -7.5, 11.4, darkMetalMat, hazardMat);

    // 7. Voxel Clouds, Trees, Radar Tower & Extended Perimeter Cliffs
    this.buildVoxelClouds();
    this.buildVoxelTrees(crateMat, enableShadows);
    this.buildRadarTower(51, -48, darkMetalMat, hazardMat, enableShadows);
    this.buildPerimeterAndCanyon(wallMat, brickMat, cliffMat, enableShadows, 60.5);

    // 8. Explosive Voxel TNT Crates
    const tntCoords: Array<[number, number]> = [
      [-7.5, 7.5],
      [7.5, -7.5],
      [-24, -8.5],
      [27, 4],
      [-17, 25],
      [20, -31],
      [0, -19],
      [41, 13],
      [-48, 12],
    ];
    tntCoords.forEach(([bx, bz], idx) => {
      this.buildExplosiveTnt(idx, bx, bz, textures.tntAlbedo, enableShadows);
    });

    // 9. Tactical Supply Pickups
    const pickupConfigs: Array<{ x: number; z: number; type: 'health' | 'ammo' }> = [
      { x: 0, z: 12.5, type: 'ammo' },
      { x: 0, z: -13.5, type: 'ammo' },
      { x: 32, z: -24, type: 'health' },
      { x: -33, z: -17, type: 'health' },
      { x: 40, z: 14, type: 'ammo' },
      { x: -33, z: 19, type: 'health' },
      { x: 0, z: -19, type: 'health' },
      { x: -49, z: -8, type: 'ammo' },
      { x: 48, z: -6, type: 'health' },
    ];
    pickupConfigs.forEach((cfg, idx) => {
      const py = this.groundHeightAt(cfg.x, cfg.z, 10);
      this.buildPickup(idx, cfg.x, py, cfg.z, cfg.type);
    });

    // 10. CS 1.6 Team Spawns & Navigation Waypoints
    this.ctSpawns.push(
      new THREE.Vector3(-6, 0, -49),
      new THREE.Vector3(0, 0, -51),
      new THREE.Vector3(6, 0, -49),
      new THREE.Vector3(14, 0, -46),
      new THREE.Vector3(-14, 0, -46)
    );

    this.tSpawns.push(
      new THREE.Vector3(-6, 0, 49),
      new THREE.Vector3(0, 0, 51),
      new THREE.Vector3(6, 0, 49),
      new THREE.Vector3(14, 0, 46),
      new THREE.Vector3(-14, 0, 46)
    );

    this.waypoints.push(
      new THREE.Vector3(0, 0, -13.5),
      new THREE.Vector3(0, 0, 12.5),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(33, 2, -22),
      new THREE.Vector3(40, 0, 14),
      new THREE.Vector3(13.5, 2, -12),
      new THREE.Vector3(-33, 0, -20),
      new THREE.Vector3(-33, 0, 19),
      new THREE.Vector3(-18, 0, -30),
      new THREE.Vector3(18, 0, 30),
      new THREE.Vector3(49, 0, 0),
      new THREE.Vector3(-49, 0, -6),
      new THREE.Vector3(24, 0, -42),
      new THREE.Vector3(-24, 0, 42)
    );

    this.buildCtfFlags(darkMetalMat);
  }

  private buildCyberNexus(textures: TextureBank, enableShadows: boolean): void {
    // Dynamic camera-centered sky dome is managed by FpsGameEngine.celestialGroup

    const techFloorMat = new THREE.MeshStandardMaterial({
      map: textures.techFloorAlbedo,
      roughness: 0.38,
      metalness: 0.48,
    });
    const techWallMat = new THREE.MeshStandardMaterial({
      map: textures.techWallAlbedo,
      roughness: 0.46,
      metalness: 0.62,
    });
    const steelDeckMat = new THREE.MeshStandardMaterial({
      map: textures.steelDeckAlbedo,
      roughness: 0.36,
      metalness: 0.78,
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: textures.hazardAlbedo,
      roughness: 0.52,
      metalness: 0.3,
    });
    const rackChassisMat = new THREE.MeshStandardMaterial({
      color: 0x111824,
      roughness: 0.35,
      metalness: 0.8,
    });
    const rackFaceMat = new THREE.MeshStandardMaterial({
      map: textures.serverRackAlbedo,
      emissive: 0x0ea5e9,
      emissiveMap: textures.serverRackAlbedo,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.6,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1b2330,
      roughness: 0.32,
      metalness: 0.85,
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.85,
    });

    this.materials.push(
      techFloorMat,
      techWallMat,
      steelDeckMat,
      hazardMat,
      rackChassisMat,
      rackFaceMat,
      darkMetalMat,
      cyanGlowMat,
      amberGlowMat,
      glassMat
    );

    // 1. Extended Tech Deck & Outer Industrial Apron
    const outerGeo = new THREE.PlaneGeometry(420, 420);
    outerGeo.rotateX(-Math.PI / 2);
    this.geometries.push(outerGeo);
    const outerGround = new THREE.Mesh(outerGeo, darkMetalMat);
    outerGround.position.y = -0.06;
    this.group.add(outerGround);

    const floorGeo = new THREE.PlaneGeometry(120, 120);
    floorGeo.rotateX(-Math.PI / 2);
    this.geometries.push(floorGeo);
    const mainFloor = new THREE.Mesh(floorGeo, techFloorMat);
    mainFloor.receiveShadow = enableShadows;
    this.group.add(mainFloor);
    this.raycastMeshes.push(mainFloor);

    // Perimeter Tech Walls with Glowing Neon Trim Bands
    const b = 58.5;
    this.addWall(0, -b, 118, 6.2, 2.0, techWallMat, enableShadows);
    this.addWall(0, b, 118, 6.2, 2.0, techWallMat, enableShadows);
    this.addWall(-b, 0, 2.0, 6.2, 118, techWallMat, enableShadows);
    this.addWall(b, 0, 2.0, 6.2, 118, techWallMat, enableShadows);

    // 2. CENTRAL QUANTUM REACTOR CORE (Mid Hub)
    this.addSolidBox(0, 2.6, 0, 3.2, 5.2, 3.2, darkMetalMat, enableShadows);
    const coreRingPivot = new THREE.Group();
    coreRingPivot.position.set(0, 5.9, 0);
    const ringBar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 0.45), cyanGlowMat);
    const ringBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.8), cyanGlowMat);
    this.geometries.push(ringBar.geometry, ringBar2.geometry);
    coreRingPivot.add(ringBar, ringBar2);
    this.group.add(coreRingPivot);
    this.animatedRotors.push(coreRingPivot);

    // Mid Anti-Spawn-Snipe Cryo Barricades & Partition Walls
    this.addWall(-11.5, 0, 2.0, 4.6, 13, techWallMat, enableShadows);
    this.addWall(11.5, 0, 2.0, 4.6, 13, techWallMat, enableShadows);
    this.buildCrateStack(-4.8, -6.2, 2.8, 1.15, 1.3, rackChassisMat, enableShadows);
    this.buildCrateStack(4.8, 6.2, 2.8, 1.15, 1.3, rackChassisMat, enableShadows);
    this.buildCrateStack(-2.2, 13.5, 4.0, 2.2, 2.2, techWallMat, enableShadows);
    this.buildCrateStack(2.2, -13.5, 4.0, 2.2, 2.2, techWallMat, enableShadows);

    // Twin Elevated Tech Skybridges (North z = -17 & South z = +17, y = 3.6)
    this.buildElevatedPlatform(0, -17, 19, 3.6, 3.6, steelDeckMat, darkMetalMat, cyanGlowMat, enableShadows, false);
    this.addGuardRail(0, 3.6, -18.68, 16, 0.56, 0.18, glassMat, false);
    this.addGuardRail(0, 3.6, -15.32, 16, 0.56, 0.18, glassMat, false);
    this.buildRamp(12.2, -17, 5.4, 3.0, 3.6, 2.0, 'x', steelDeckMat, hazardMat, enableShadows);

    this.buildElevatedPlatform(0, 17, 19, 3.6, 3.6, steelDeckMat, darkMetalMat, amberGlowMat, enableShadows, false);
    this.addGuardRail(0, 3.6, 18.68, 16, 0.56, 0.18, glassMat, false);
    this.addGuardRail(0, 3.6, 15.32, 16, 0.56, 0.18, glassMat, false);
    this.buildRamp(-12.2, 17, 5.4, 3.0, 0, 3.6, 'x', steelDeckMat, hazardMat, enableShadows);

    // Connector Catwalk linking Mid Skybridge to Servidor A
    this.buildElevatedPlatform(17.5, -17, 6.0, 4.2, 2.0, steelDeckMat, darkMetalMat, cyanGlowMat, enableShadows);
    this.buildRamp(14.5, -8.5, 3.8, 6.0, 2.0, 0, 'z', steelDeckMat, hazardMat, enableShadows);

    // 3. SERVIDOR PRINCIPAL A (East Wing: x = +32, z = -19, y = 2.0)
    this.buildElevatedPlatform(32, -19, 18, 16, 2.0, steelDeckMat, techWallMat, cyanGlowMat, enableShadows);
    this.buildRamp(32, -7.5, 5.0, 7.0, 2.0, 0, 'z', steelDeckMat, hazardMat, enableShadows);
    this.buildRamp(27, -30, 4.8, 6.0, 0, 2.0, 'z', steelDeckMat, hazardMat, enableShadows);
    this.addSiteDecal(32, 2.02, -19, textures.bombsiteADecal);

    // 4 Towering Glowing Server Racks in Site A
    this.buildServerRack(35.5, 2.0, -23.5, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildServerRack(35.5, 2.0, -14.5, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildServerRack(28.5, 2.0, -23.5, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildServerRack(28.5, 2.0, -14.5, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildCrateStack(32, -14.0, 3.2, 1.12, 1.25, darkMetalMat, enableShadows, 2.0);

    // East Mezzanine Balcony (y = 4.0) + Ramp
    this.buildElevatedPlatform(46, -22, 7.2, 8.0, 4.0, steelDeckMat, techWallMat, cyanGlowMat, enableShadows);
    this.addGuardRail(42.5, 4.0, -24.9, 0.22, 0.56, 2.0, glassMat, false);
    this.addGuardRail(42.5, 4.0, -19.1, 0.22, 0.56, 2.0, glassMat, false);
    this.buildRamp(39, -22, 6.8, 3.4, 2.0, 4.0, 'x', steelDeckMat, hazardMat, enableShadows);

    // East Cooling Corridor (Long A)
    this.addWall(21, 14, 2.2, 4.8, 16, techWallMat, enableShadows);
    this.buildServerRack(34, 0, 12, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildServerRack(34, 0, 18, rackChassisMat, rackFaceMat, 'A', enableShadows);
    this.buildCrateStack(28, 22, 3.4, 1.15, 1.3, darkMetalMat, enableShadows);
    this.buildCrateStack(45, 5, 3.6, 2.2, 2.4, rackChassisMat, enableShadows);

    // 4. SERVIDOR PRINCIPAL B (West Wing: x = -32, z = -17, y = 0)
    this.addSiteDecal(-32, 0.02, -17, textures.bombsiteBDecal);
    this.buildServerRack(-36, 0, -22.5, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildServerRack(-28, 0, -22.5, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildServerRack(-36, 0, -11.5, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildServerRack(-28, 0, -11.5, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildCrateStack(-24.5, -17, 2.0, 1.12, 2.8, darkMetalMat, enableShadows);
    this.buildCrateStack(-39.5, -17, 2.0, 1.12, 2.8, darkMetalMat, enableShadows);

    // West Mezzanine Balcony (y = 4.0) + Ramp
    this.buildElevatedPlatform(-46, -22, 7.2, 8.0, 4.0, steelDeckMat, techWallMat, cyanGlowMat, enableShadows);
    this.addGuardRail(-42.5, 4.0, -24.9, 0.22, 0.56, 2.0, glassMat, false);
    this.addGuardRail(-42.5, 4.0, -19.1, 0.22, 0.56, 2.0, glassMat, false);
    this.buildRamp(-39, -22, 6.8, 3.4, 4.0, 0, 'x', steelDeckMat, hazardMat, enableShadows);

    // West Server Hall / B Cryo Tunnels
    this.addWall(-43, 16, 2.2, 4.8, 19, techWallMat, enableShadows);
    this.addWall(-21, 16, 2.2, 4.8, 15, techWallMat, enableShadows);
    this.addSolidBox(-32, 4.6, 16, 22, 0.75, 14, techWallMat, enableShadows);
    this.buildServerRack(-32, 0, 15, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildCrateStack(-29, 4.5, 2.4, 1.4, 2.4, rackChassisMat, enableShadows);

    // 5. CT & T SECURITY BASTIONS
    this.addArchway(0, -32, 13, 5.0, techWallMat, enableShadows);
    this.addArchway(0, 32, 13, 5.0, techWallMat, enableShadows);
    this.buildCrateStack(-7.5, -39, 3.4, 1.15, 1.3, darkMetalMat, enableShadows);
    this.buildCrateStack(7.5, -39, 3.4, 1.15, 1.3, darkMetalMat, enableShadows);
    this.buildCrateStack(-7.5, 39, 3.4, 1.15, 1.3, darkMetalMat, enableShadows);
    this.buildCrateStack(7.5, 39, 3.4, 1.15, 1.3, darkMetalMat, enableShadows);
    this.buildServerRack(-18, 0, -40, rackChassisMat, rackFaceMat, 'B', enableShadows);
    this.buildServerRack(18, 0, 40, rackChassisMat, rackFaceMat, 'A', enableShadows);

    // 6. JUMP PADS
    this.buildJumpPad(44, 0, -8, 14.5, darkMetalMat, cyanGlowMat);
    this.buildJumpPad(-44, 0, -8, 14.5, darkMetalMat, cyanGlowMat);
    this.buildJumpPad(-13, 0, -17, 13.5, darkMetalMat, cyanGlowMat);
    this.buildJumpPad(13, 0, 17, 13.5, darkMetalMat, amberGlowMat);

    // 7. Distant Tech City Skyline Monoliths outside perimeter
    const monoGeo = new THREE.BoxGeometry(1, 1, 1);
    this.geometries.push(monoGeo);
    const monoCount = 36;
    const monoliths = new THREE.InstancedMesh(monoGeo, darkMetalMat, monoCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < monoCount; i++) {
      const ang = (i / monoCount) * Math.PI * 2;
      const dist = 74 + (i % 4) * 14;
      const sx = 6 + (i % 3) * 3.2;
      const sy = 14 + (i % 6) * 6.5;
      const sz = 6 + ((i + 1) % 3) * 3.2;
      dummy.position.set(Math.cos(ang) * dist, sy * 0.5, Math.sin(ang) * dist);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      monoliths.setMatrixAt(i, dummy.matrix);
    }
    monoliths.instanceMatrix.needsUpdate = true;
    monoliths.computeBoundingSphere();
    this.group.add(monoliths);

    // 8. Explosive Plasma / TNT Crates
    const tntCoords: Array<[number, number]> = [
      [-6.5, 8],
      [6.5, -8],
      [-23, -10],
      [25, 3],
      [-16, 26],
      [20, -29],
      [0, -17],
      [41, 12],
      [-47, 10],
    ];
    tntCoords.forEach(([bx, bz], idx) => {
      this.buildExplosiveTnt(idx, bx, bz, textures.tntAlbedo, enableShadows);
    });

    // 9. Tactical Supply Pickups
    const pickupConfigs: Array<{ x: number; z: number; type: 'health' | 'ammo' }> = [
      { x: 0, z: 10.5, type: 'ammo' },
      { x: 0, z: -10.5, type: 'ammo' },
      { x: 32, z: -22, type: 'health' },
      { x: -32, z: -17, type: 'health' },
      { x: 40, z: 14, type: 'ammo' },
      { x: -32, z: 22, type: 'health' },
      { x: 0, z: -17, type: 'health' },
      { x: -48, z: -6, type: 'ammo' },
      { x: 48, z: -4, type: 'health' },
    ];
    pickupConfigs.forEach((cfg, idx) => {
      const py = this.groundHeightAt(cfg.x, cfg.z, 10);
      this.buildPickup(idx, cfg.x, py, cfg.z, cfg.type);
    });

    // 10. Spawns & Tactical Waypoints
    this.ctSpawns.push(
      new THREE.Vector3(-6, 0, -47),
      new THREE.Vector3(0, 0, -49),
      new THREE.Vector3(6, 0, -47),
      new THREE.Vector3(14, 0, -44),
      new THREE.Vector3(-14, 0, -44)
    );

    this.tSpawns.push(
      new THREE.Vector3(-6, 0, 47),
      new THREE.Vector3(0, 0, 49),
      new THREE.Vector3(6, 0, 47),
      new THREE.Vector3(14, 0, 44),
      new THREE.Vector3(-14, 0, 44)
    );

    this.waypoints.push(
      new THREE.Vector3(0, 0, -10.5),
      new THREE.Vector3(0, 0, 10.5),
      new THREE.Vector3(5.5, 0, 0),
      new THREE.Vector3(32, 2, -19),
      new THREE.Vector3(39, 0, 14),
      new THREE.Vector3(17.5, 2, -17),
      new THREE.Vector3(-32, 0, -17),
      new THREE.Vector3(-32, 0, 22),
      new THREE.Vector3(-18, 0, -28),
      new THREE.Vector3(18, 0, 28),
      new THREE.Vector3(48, 0, 0),
      new THREE.Vector3(-48, 0, -4)
    );

    this.buildCtfFlags(darkMetalMat);
  }

  private buildCustomBlueprint(
    bp: CustomMapBlueprint,
    textures: TextureBank,
    enableShadows: boolean
  ): void {
    const bank = createMapMaterialBank(textures, bp.theme);
    this.materials.push(...bank.materials);

    // Dynamic camera-centered sky dome is managed by FpsGameEngine.celestialGroup

    // Outer Ground & Main Arena Floor
    const outerSpan = Math.max(460, bp.arenaBounds * 4.7);
    const outerGeo = new THREE.PlaneGeometry(outerSpan, outerSpan);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshStandardMaterial({
      map: bp.theme === 'cyber' ? undefined : textures.voxelGrassAlbedo,
      color: bp.theme === 'cyber' ? 0x1b2330 : 0xffffff,
      roughness: bp.theme === 'cyber' ? 0.45 : 0.94,
      metalness: bp.theme === 'cyber' ? 0.65 : 0.02,
    });
    this.geometries.push(outerGeo);
    this.materials.push(outerMat);
    const outerGround = new THREE.Mesh(outerGeo, outerMat);
    outerGround.position.y = -0.06;
    outerGround.receiveShadow = enableShadows;
    this.group.add(outerGround);

    const floorSpan = bp.arenaBounds * 2 + 8;
    const floorGeo = new THREE.PlaneGeometry(floorSpan, floorSpan);
    floorGeo.rotateX(-Math.PI / 2);
    const floorRepeat = Math.max(16, Math.round(bp.arenaBounds / 3.5));
    let floorMat: THREE.MeshStandardMaterial;
    if (bp.floorMaterial && bank.byStyle[bp.floorMaterial]) {
      floorMat = bank.byStyle[bp.floorMaterial].clone();
      if (floorMat.map) {
        const clonedMap = floorMat.map.clone();
        clonedMap.repeat.set(floorRepeat, floorRepeat);
        clonedMap.needsUpdate = true;
        floorMat.map = clonedMap;
        this.texturesToDispose?.push(clonedMap);
      }
    } else {
      const baseFloorTex = bp.theme === 'cyber' ? textures.techFloorAlbedo : textures.voxelFloorAlbedo;
      const clonedDefault = baseFloorTex.clone();
      clonedDefault.repeat.set(floorRepeat, floorRepeat);
      clonedDefault.needsUpdate = true;
      this.texturesToDispose?.push(clonedDefault);
      floorMat = new THREE.MeshStandardMaterial({
        map: clonedDefault,
        roughness: bp.theme === 'cyber' ? 0.38 : 0.9,
        metalness: bp.theme === 'cyber' ? 0.48 : 0.04,
      });
    }
    this.geometries.push(floorGeo);
    this.materials.push(floorMat);
    const mainFloor = new THREE.Mesh(floorGeo, floorMat);
    mainFloor.receiveShadow = enableShadows;
    this.group.add(mainFloor);
    this.raycastMeshes.push(mainFloor);

    // Perimeter Walls & Scenery
    const perimB = bp.arenaBounds + 2.5;
    if (bp.theme === 'cyber') {
      const span = perimB * 2 + 2;
      this.addWall(0, -perimB, span, 6.2, 2.0, bank.byStyle.tech_wall, enableShadows);
      this.addWall(0, perimB, span, 6.2, 2.0, bank.byStyle.tech_wall, enableShadows);
      this.addWall(-perimB, 0, 2.0, 6.2, span, bank.byStyle.tech_wall, enableShadows);
      this.addWall(perimB, 0, 2.0, 6.2, span, bank.byStyle.tech_wall, enableShadows);
    } else {
      const cliffMat = new THREE.MeshStandardMaterial({ color: 0xa48863, roughness: 0.94, metalness: 0.02 });
      this.materials.push(cliffMat);
      this.buildVoxelClouds();
      this.buildPerimeterAndCanyon(bank.byStyle.wall, bank.byStyle.brick, cliffMat, enableShadows, perimB);
    }

    const pushRotatedBoxCollider = (
      cx: number,
      minY: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      rotY = 0
    ) => {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      const effW = w * c + d * s;
      const effD = w * s + d * c;
      this.boxColliders.push({
        minX: cx - effW / 2,
        maxX: cx + effW / 2,
        minY,
        maxY: minY + h,
        minZ: cz - effD / 2,
        maxZ: cz + effD / 2,
        cx,
        cz,
        halfW: w / 2,
        halfD: d / 2,
        rotY,
      });
    };

    let tntId = 0;
    let pickupId = 0;

    for (const o of bp.objects) {
      if (o.kind === 'spawn_ct') {
        this.ctSpawns.push(new THREE.Vector3(o.x, o.y, o.z));
        continue;
      }
      if (o.kind === 'spawn_t') {
        this.tSpawns.push(new THREE.Vector3(o.x, o.y, o.z));
        continue;
      }
      if (o.kind === 'waypoint') {
        this.waypoints.push(new THREE.Vector3(o.x, o.y, o.z));
        continue;
      }
      if (o.kind === 'tnt') {
        this.buildExplosiveTnt(tntId++, o.x, o.z, textures.tntAlbedo, enableShadows, o.y);
        continue;
      }
      if (o.kind === 'pickup_health' || o.kind === 'pickup_ammo') {
        this.buildPickup(pickupId++, o.x, o.y, o.z, o.kind === 'pickup_health' ? 'health' : 'ammo');
        continue;
      }
      if (o.kind === 'jump_pad') {
        this.buildJumpPad(
          o.x,
          o.y,
          o.z,
          o.boostY ?? 14.0,
          bank.byStyle.dark_metal,
          bank.byStyle[o.trimMaterial ?? 'hazard']
        );
        continue;
      }
      if (o.kind === 'server_rack') {
        this.buildServerRack(
          o.x,
          o.y,
          o.z,
          bank.rackChassisMat,
          bank.rackFaceMat,
          o.siteTag ?? 'A',
          enableShadows
        );
        continue;
      }
      if (o.kind === 'radar_tower') {
        this.buildRadarTower(o.x, o.z, bank.byStyle.dark_metal, bank.byStyle.hazard, enableShadows);
        continue;
      }
      if (o.kind === 'site_a') {
        this.siteAPos.set(o.x, o.y, o.z);
        this.addSiteDecal(o.x, o.y + 0.02, o.z, textures.bombsiteADecal);
        continue;
      }
      if (o.kind === 'site_b') {
        this.siteBPos.set(o.x, o.y, o.z);
        this.addSiteDecal(o.x, o.y + 0.02, o.z, textures.bombsiteBDecal);
        continue;
      }

      if (o.kind === 'gas_station' || o.kind === 'heist_spot') {
        const cat = o.heistCategory ?? (o.kind === 'gas_station' ? 'gas_station' : 'bank');
        const rev = o.heistReward ?? (o.kind === 'gas_station' ? 1800 : 3000);
        const ringGeo = new THREE.CylinderGeometry(3.6, 3.6, 0.1, 24);
        const ringMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.25 });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(o.x, 0.08, o.z);
        this.group.add(ringMesh);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.24, depthWrite: false });
        const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.55, 18, 10), beaconMat);
        beaconMesh.position.set(o.x, 9.1, o.z);
        this.group.add(beaconMesh);

        this.heistSpots.push({
          id: o.id,
          name: o.label || (o.kind === 'gas_station' ? 'Gasolinera Robable' : 'Bóveda / Sitio de Robo'),
          category: cat,
          pos: new THREE.Vector3(o.x, o.y, o.z),
          radius: 4.8,
          reward: rev,
          robDuration: 2.8,
          progress: 0,
          cooldown: 0,
          alertTimer: 0,
          isRobbed: false,
          ringMesh,
          ringMat,
          beaconMesh,
        });
      }
      if (o.kind === 'vehicle_spawn') {
        this.vehicleSpawns.push({
          kind: o.vehicleKind ?? 'moto_sport',
          x: o.x,
          z: o.z,
          yaw: o.rotY ?? 0,
        });
      }

      // Build shared visual group
      const grp = buildMapObjectGroup(o, bank, enableShadows, false);
      this.group.add(grp);
      grp.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          this.raycastMeshes.push(child as THREE.Mesh);
        }
      });

      const rot = o.rotY ?? 0;
      if (
        o.kind === 'wall' ||
        o.kind === 'solid_box' ||
        o.kind === 'crate' ||
        o.kind === 'container' ||
        o.kind === 'sandbag' ||
        o.kind === 'barrier' ||
        o.kind === 'pillar' ||
        o.kind === 'barrel' ||
        o.kind === 'vent' ||
        o.kind === 'generator' ||
        o.kind === 'guardrail' ||
        o.kind === 'double_door' ||
        o.kind === 'reactor_core'
      ) {
        pushRotatedBoxCollider(o.x, o.y, o.z, o.w, o.h, o.d, rot);
      } else if (o.kind === 'light_pole') {
        pushRotatedBoxCollider(o.x, o.y, o.z, 0.55, o.h, 0.55, rot);
      } else if (o.kind === 'neon_sign') {
        pushRotatedBoxCollider(o.x, o.y, o.z, o.w, o.h + 0.6, Math.max(0.4, o.d), rot);
      } else if (o.kind === 'security_gate') {
        const halfW = (o.w || 4.4) / 2 - 0.32;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        pushRotatedBoxCollider(o.x - halfW * c, o.y, o.z + halfW * s, 0.65, o.h, o.d, rot);
        pushRotatedBoxCollider(o.x + halfW * c, o.y, o.z - halfW * s, 0.65, o.h, o.d, rot);
        pushRotatedBoxCollider(o.x, o.y + o.h - 0.56, o.z, o.w + 0.2, 0.56, o.d + 0.12, rot);
      } else if (o.kind === 'bunker') {
        const w = o.w || 6.4;
        const h = o.h || 3.2;
        const d = o.d || 6.4;
        const wallT = 0.55;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const toWorld = (lx: number, lz: number): [number, number] => [
          o.x + lx * c + lz * s,
          o.z - lx * s + lz * c,
        ];
        const [rx, rz] = toWorld(0, 0);
        pushRotatedBoxCollider(rx, o.y + h - 0.44, rz, w + 0.3, 0.44, d + 0.3, rot);
        const [lwX, lwZ] = toWorld(-w / 2 + wallT / 2, 0);
        pushRotatedBoxCollider(lwX, o.y, lwZ, wallT, h - 0.44, d, rot);
        const [rwX, rwZ] = toWorld(w / 2 - wallT / 2, 0);
        pushRotatedBoxCollider(rwX, o.y, rwZ, wallT, h - 0.44, d, rot);
        const [fwX, fwZ] = toWorld(0, d / 2 - wallT / 2);
        pushRotatedBoxCollider(fwX, o.y, fwZ, w - wallT * 2, 1.25, wallT, rot);
        const pierW = Math.max(0.8, w * 0.28);
        const [bpLX, bpLZ] = toWorld(-w / 2 + pierW / 2, -d / 2 + wallT / 2);
        pushRotatedBoxCollider(bpLX, o.y, bpLZ, pierW, h - 0.44, wallT, rot);
        const [bpRX, bpRZ] = toWorld(w / 2 - pierW / 2, -d / 2 + wallT / 2);
        pushRotatedBoxCollider(bpRX, o.y, bpRZ, pierW, h - 0.44, wallT, rot);
      } else if (o.kind === 'sniper_nest') {
        const w = o.w || 4.8;
        const h = o.h || 4.2;
        const d = o.d || 4.8;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        pushRotatedBoxCollider(o.x, o.y + h - 0.36, o.z, w, 0.36, d, rot);
        [
          [-w / 2 + 0.32, -d / 2 + 0.32],
          [w / 2 - 0.32, -d / 2 + 0.32],
          [-w / 2 + 0.32, d / 2 - 0.32],
          [w / 2 - 0.32, d / 2 - 0.32],
        ].forEach(([lx, lz]) => {
          pushRotatedBoxCollider(o.x + lx * c + lz * s, o.y, o.z - lx * s + lz * c, 0.55, h, 0.55, rot);
        });
        pushRotatedBoxCollider(o.x + (d / 2 - 0.14) * s, o.y + h, o.z + (d / 2 - 0.14) * c, w, 1.15, 0.28, rot);
      } else if (o.kind === 'archway') {
        const pillarW = 1.6;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const offX = (o.w / 2) * c;
        const offZ = -(o.w / 2) * s;
        pushRotatedBoxCollider(o.x - offX, o.y, o.z - offZ, pillarW, o.h, o.d, rot);
        pushRotatedBoxCollider(o.x + offX, o.y, o.z + offZ, pillarW, o.h, o.d, rot);
        pushRotatedBoxCollider(o.x, o.y + o.h - 1.1, o.z, o.w + pillarW, 1.1, o.d + 0.1, rot);
      } else if (o.kind === 'gas_station') {
        const w = o.w || 18;
        const h = o.h || 5.2;
        const d = o.d || 15;
        pushRotatedBoxCollider(o.x, o.y + h - 0.22, o.z, w, 0.45, d, rot); // Canopy
        [-w / 2 + 1.5, w / 2 - 1.5].forEach((px) => {
          [-d / 2 + 1.5, d / 2 - 1.5].forEach((pz) => {
            const c = Math.cos(rot);
            const s = Math.sin(rot);
            pushRotatedBoxCollider(o.x + px * c + pz * s, o.y, o.z - px * s + pz * c, 0.65, h - 0.45, 0.65, rot);
          });
        });
      } else if (o.kind === 'heist_spot') {
        pushRotatedBoxCollider(o.x, o.y, o.z, o.w, o.h, o.d, rot);
      } else if (o.kind === 'platform') {
        if (o.solidBase !== false) {
          pushRotatedBoxCollider(o.x, o.y, o.z, o.w, o.h, o.d, rot);
        } else {
          pushRotatedBoxCollider(o.x, o.y + o.h - 0.5, o.z, o.w, 0.5, o.d, rot);
        }
      } else if (o.kind === 'watchtower') {
        const topY = o.h || 4.0;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const toWorld = (lx: number, lz: number): [number, number] => [
          o.x + lx * c + lz * s,
          o.z - lx * s + lz * c,
        ];
        pushRotatedBoxCollider(o.x, o.y, o.z, o.w, topY, o.d, rot);
        const [p1x, p1z] = toWorld(-2.7, 3.1);
        pushRotatedBoxCollider(p1x, o.y + topY, p1z, 1.3, 1.1, 0.6, rot);
        const [p2x, p2z] = toWorld(2.7, 3.1);
        pushRotatedBoxCollider(p2x, o.y + topY, p2z, 1.3, 1.1, 0.6, rot);
        const [p3x, p3z] = toWorld(0, -3.1);
        pushRotatedBoxCollider(p3x, o.y + topY, p3z, 4.4, 0.9, 0.6, rot);
        pushRotatedBoxCollider(o.x, o.y + topY, o.z, 1.6, 1.1, 1.6, rot);
      } else if (o.kind === 'ramp' || o.kind === 'stairs') {
        const halfW = o.w / 2;
        const halfD = o.d / 2;
        const c = Math.abs(Math.cos(rot));
        const s = Math.abs(Math.sin(rot));
        const effHalfW = halfW * c + halfD * s;
        const effHalfD = halfW * s + halfD * c;
        this.ramps.push({
          minX: o.x - effHalfW,
          maxX: o.x + effHalfW,
          minZ: o.z - effHalfD,
          maxZ: o.z + effHalfD,
          cx: o.x,
          cz: o.z,
          halfW,
          halfD,
          rotY: rot,
          startY: (o.startY ?? o.h) + o.y,
          endY: (o.endY ?? 0) + o.y,
          axis: o.axis ?? 'z',
          isStairs: o.kind === 'stairs',
        });
      }
    }

    this.geometries.push(...bank.geometries);

    // Ensure safe fallback spawns & waypoints so any user map is immediately playable
    if (this.ctSpawns.length === 0) {
      this.ctSpawns.push(
        new THREE.Vector3(-4, 0, -(this.arenaBounds - 9)),
        new THREE.Vector3(0, 0, -(this.arenaBounds - 10)),
        new THREE.Vector3(4, 0, -(this.arenaBounds - 9)),
        new THREE.Vector3(8, 0, -(this.arenaBounds - 8)),
        new THREE.Vector3(-8, 0, -(this.arenaBounds - 8))
      );
    }
    if (this.tSpawns.length === 0) {
      this.tSpawns.push(
        new THREE.Vector3(-4, 0, this.arenaBounds - 9),
        new THREE.Vector3(0, 0, this.arenaBounds - 10),
        new THREE.Vector3(4, 0, this.arenaBounds - 9),
        new THREE.Vector3(8, 0, this.arenaBounds - 8),
        new THREE.Vector3(-8, 0, this.arenaBounds - 8)
      );
    }
    if (this.waypoints.length === 0) {
      this.waypoints.push(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(16, 0, 0),
        new THREE.Vector3(-16, 0, 0),
        new THREE.Vector3(0, 0, -20),
        new THREE.Vector3(0, 0, 20),
        this.siteAPos.clone(),
        this.siteBPos.clone()
      );
    }

    this.buildCtfFlags(bank.byStyle.dark_metal);
  }

  private buildServerRack(
    cx: number,
    baseY: number,
    cz: number,
    chassisMat: THREE.Material,
    faceMat: THREE.Material,
    siteTag: 'A' | 'B',
    castShadow: boolean
  ): void {
    const w = 1.65;
    const h = 2.75;
    const d = 1.35;
    this.addSolidBox(cx, baseY + h / 2, cz, w, h, d, chassisMat, castShadow);

    const faceGeo = new THREE.BoxGeometry(w - 0.14, h - 0.24, d + 0.04);
    this.geometries.push(faceGeo);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(cx, baseY + h / 2, cz);
    this.group.add(face);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    this.materials.push(ledMat);
    if (siteTag === 'A') this.serverLightsA.push(ledMat);
    else this.serverLightsB.push(ledMat);

    const ledGeo = new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.08);
    this.geometries.push(ledGeo);
    const ledTop = new THREE.Mesh(ledGeo, ledMat);
    ledTop.position.set(cx, baseY + h - 0.12, cz);
    this.group.add(ledTop);
  }

  private buildBombVisual(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.45, metalness: 0.7 });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x5c4d3c, roughness: 0.75, metalness: 0.1 });
    this.bombLedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    this.materials.push(bodyMat, packMat, this.bombLedMat, screenMat);

    const baseGeo = new THREE.BoxGeometry(0.56, 0.22, 0.38);
    const packGeo = new THREE.BoxGeometry(0.46, 0.14, 0.3);
    const keypadGeo = new THREE.BoxGeometry(0.22, 0.06, 0.18);
    const screenGeo = new THREE.BoxGeometry(0.18, 0.04, 0.1);
    const ledGeo = new THREE.BoxGeometry(0.08, 0.1, 0.08);
    const beaconGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8);
    this.geometries.push(baseGeo, packGeo, keypadGeo, screenGeo, ledGeo, beaconGeo);

    const base = new THREE.Mesh(baseGeo, packMat);
    base.position.y = 0.11;
    const plate = new THREE.Mesh(packGeo, bodyMat);
    plate.position.y = 0.24;
    const keypad = new THREE.Mesh(keypadGeo, bodyMat);
    keypad.position.set(-0.08, 0.31, 0.02);
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0.12, 0.31, -0.02);
    const led = new THREE.Mesh(ledGeo, this.bombLedMat);
    led.position.set(0.15, 0.36, 0.08);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.materials.push(beaconMat);
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 0.85;

    this.bombGroup.add(base, plate, keypad, screen, led, beacon);
    this.bombGroup.visible = false;
    this.group.add(this.bombGroup);
  }

  public updateBombVisual(
    visible: boolean,
    pos: THREE.Vector3 | null,
    armedSite: 'A' | 'B' | null,
    defused: boolean,
    elapsed: number
  ): void {
    this.bombGroup.visible = visible;
    if (visible && pos) {
      this.bombGroup.position.copy(pos);
      if (armedSite) {
        const pulse = Math.sin(elapsed * 14) > 0 ? 3.2 : 0.4;
        this.bombLedMat.color.setHex(0xef4444);
        this.bombLedMat.emissive.setHex(0xef4444);
        this.bombLedMat.emissiveIntensity = pulse;
      } else if (defused) {
        this.bombLedMat.color.setHex(0x10b981);
        this.bombLedMat.emissive.setHex(0x10b981);
        this.bombLedMat.emissiveIntensity = 1.6;
      } else {
        // Dropped C4 slow amber pulse
        this.bombLedMat.color.setHex(0xf59e0b);
        this.bombLedMat.emissive.setHex(0xf59e0b);
        this.bombLedMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 4) * 0.5;
      }
    }

    // Update Cyber Nexus Server Rack status LEDs
    const setServerHex = (mats: THREE.MeshStandardMaterial[], hex: number, intensity: number) => {
      for (let i = 0; i < mats.length; i++) {
        mats[i].color.setHex(hex);
        mats[i].emissive.setHex(hex);
        mats[i].emissiveIntensity = intensity;
      }
    };

    const alertPulse = Math.sin(elapsed * 11) > 0 ? 2.6 : 0.7;
    if (armedSite === 'A') {
      setServerHex(this.serverLightsA, 0xef4444, alertPulse);
      setServerHex(this.serverLightsB, 0x22d3ee, 1.6);
    } else if (armedSite === 'B') {
      setServerHex(this.serverLightsA, 0x22d3ee, 1.6);
      setServerHex(this.serverLightsB, 0xef4444, alertPulse);
    } else if (defused) {
      setServerHex(this.serverLightsA, 0x10b981, 2.0);
      setServerHex(this.serverLightsB, 0x10b981, 2.0);
    } else {
      setServerHex(this.serverLightsA, 0x22d3ee, 1.8);
      setServerHex(this.serverLightsB, 0x22d3ee, 1.8);
    }
  }

  private buildCtfFlags(poleMat: THREE.Material): void {
    this.ctfRoot.visible = false;
    this.group.add(this.ctfRoot);

    const buildTeamFlag = (
      basePos: THREE.Vector3,
      hex: number,
      flagGrp: THREE.Group,
      bannerGrp: THREE.Group
    ) => {
      const padMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.6,
        roughness: 0.25,
      });
      const clothMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.0,
        roughness: 0.4,
      });
      this.materials.push(padMat, clothMat);

      const pedestal = new THREE.Group();
      pedestal.position.copy(basePos);
      const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.6), poleMat);
      baseSlab.position.y = 0.08;
      const ring = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 2.1), padMat);
      ring.position.y = 0.18;
      this.geometries.push(baseSlab.geometry, ring.geometry);
      pedestal.add(baseSlab, ring);
      this.ctfRoot.add(pedestal);

      flagGrp.position.copy(basePos);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), poleMat);
      pole.position.y = 1.4;
      const finial = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), padMat);
      finial.position.y = 2.88;

      bannerGrp.position.set(0.06, 2.38, 0);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 0.07), clothMat);
      b1.position.x = 0.35;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.07), clothMat);
      b2.position.set(0.92, -0.05, 0.04);
      bannerGrp.add(b1, b2);

      this.geometries.push(pole.geometry, finial.geometry, b1.geometry, b2.geometry);
      flagGrp.add(pole, finial, bannerGrp);
      this.ctfRoot.add(flagGrp);
      return ring;
    };

    this.ctPedestalRing = buildTeamFlag(this.ctFlagBase, 0x38bdf8, this.ctFlagGroup, this.ctFlagBanner);
    this.tPedestalRing = buildTeamFlag(this.tFlagBase, 0xef4444, this.tFlagGroup, this.tFlagBanner);
  }

  public setCtfVisible(visible: boolean): void {
    this.ctfRoot.visible = visible;
  }

  public updateFlagVisual(team: 'ct' | 't', pos: THREE.Vector3, visible: boolean): void {
    const grp = team === 'ct' ? this.ctFlagGroup : this.tFlagGroup;
    grp.visible = visible;
    grp.position.copy(pos);
  }

  private addSolidBox(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    this.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.raycastMeshes.push(mesh);
    this.boxColliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy - h / 2,
      maxY: cy + h / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
    return mesh;
  }

  private addGuardRail(
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean
  ): void {
    this.addSolidBox(cx, baseY + h / 2, cz, w, h, d, mat, castShadow);
  }

  private addWall(
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow: boolean
  ): void {
    this.addSolidBox(cx, h / 2, cz, w, h, d, mat, castShadow);
  }

  private addArchway(
    cx: number,
    cz: number,
    spanW: number,
    h: number,
    mat: THREE.Material,
    castShadow: boolean
  ): void {
    const pillarW = 1.6;
    this.addWall(cx - spanW / 2, cz, pillarW, h, 1.8, mat, castShadow);
    this.addWall(cx + spanW / 2, cz, pillarW, h, 1.8, mat, castShadow);
    this.addSolidBox(cx, h - 0.55, cz, spanW + pillarW, 1.1, 1.9, mat, castShadow);
  }

  private buildDoubleDoor(
    cx: number,
    cz: number,
    rotY: number,
    doorMat: THREE.Material,
    frameMat: THREE.Material,
    castShadow: boolean,
    w = 2.9,
    h = 4.0,
    baseY = 0
  ): void {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const effW = w * c + 0.44 * s;
    const effD = w * s + 0.44 * c;
    this.boxColliders.push({
      minX: cx - effW / 2,
      maxX: cx + effW / 2,
      minY: baseY,
      maxY: baseY + h,
      minZ: cz - effD / 2,
      maxZ: cz + effD / 2,
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xe58e0b,
      roughness: 0.45,
      metalness: 0.35,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.9,
    });
    this.materials.push(accentMat, glassMat);

    const { group, hitMeshes } = buildDetailedDoubleDoorGroup(
      w,
      h,
      doorMat,
      frameMat,
      accentMat,
      glassMat,
      castShadow,
      (g) => this.geometries.push(g)
    );
    group.position.set(cx, baseY, cz);
    group.rotation.y = rotY;
    this.group.add(group);
    this.raycastMeshes.push(...hitMeshes);
  }

  private buildCrateStack(
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    crateMat: THREE.Material,
    castShadow: boolean,
    baseY = 0
  ): void {
    this.addSolidBox(cx, baseY + h / 2, cz, w, h, d, crateMat, castShadow);
  }

  private buildSandbagCover(
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    sandMat: THREE.Material,
    castShadow: boolean,
    baseY = 0
  ): void {
    this.addSolidBox(cx, baseY + h / 2, cz, w, h, d, sandMat, castShadow);
  }

  private addSiteDecal(x: number, y: number, z: number, map: THREE.Texture): void {
    const geo = new THREE.PlaneGeometry(4.8, 4.8);
    const mat = new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.geometries.push(geo);
    this.materials.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.group.add(mesh);
  }

  private buildElevatedPlatform(
    cx: number,
    cz: number,
    w: number,
    d: number,
    topY: number,
    deckMat: THREE.Material,
    pillarMat: THREE.Material,
    trimMat: THREE.Material,
    castShadow: boolean,
    solidBase = true
  ): void {
    if (solidBase) {
      this.addSolidBox(cx, topY / 2, cz, w, topY, d, pillarMat, castShadow);
    } else {
      this.addSolidBox(cx, topY - 0.25, cz, w, 0.5, d, deckMat, castShadow);
      [-1, 1].forEach((sx) => {
        this.addSolidBox(
          cx + sx * (w / 2 - 0.6),
          (topY - 0.5) / 2,
          cz,
          1.2,
          topY - 0.5,
          1.2,
          pillarMat,
          castShadow
        );
      });
    }
    const slabGeo = new THREE.BoxGeometry(w + 0.06, 0.18, d + 0.06);
    const trimGeo = new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1);
    this.geometries.push(slabGeo, trimGeo);
    const slab = new THREE.Mesh(slabGeo, deckMat);
    slab.position.set(cx, topY - 0.09, cz);
    slab.receiveShadow = true;
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(cx, topY - 0.2, cz);
    this.group.add(slab, trim);
  }

  private buildWatchtower(
    cx: number,
    cz: number,
    brickMat: THREE.Material,
    crateMat: THREE.Material,
    trimMat: THREE.Material,
    castShadow: boolean
  ): void {
    this.buildElevatedPlatform(cx, cz, 7.2, 7.2, 4.0, brickMat, brickMat, trimMat, castShadow);
    this.addSolidBox(cx - 2.7, 4.55, cz + 3.1, 1.3, 1.1, 0.6, brickMat, castShadow);
    this.addSolidBox(cx + 2.7, 4.55, cz + 3.1, 1.3, 1.1, 0.6, brickMat, castShadow);
    this.addSolidBox(cx, 4.45, cz - 3.1, 4.4, 0.9, 0.6, brickMat, castShadow);
    this.buildCrateStack(cx, cz, 1.6, 1.1, 1.6, crateMat, castShadow, 4.0);
  }

  private buildRamp(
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
  ): void {
    const length = axis === 'x' ? w : d;
    const width = axis === 'x' ? d : w;
    const heightDiff = endY - startY;
    const hyp = Math.hypot(length, heightDiff);
    const angle = Math.atan2(heightDiff, length);

    const geo = new THREE.BoxGeometry(axis === 'x' ? hyp : width, 0.24, axis === 'x' ? width : hyp);
    this.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, deckMat);
    mesh.position.set(cx, (startY + endY) / 2 - 0.1, cz);
    if (axis === 'x') mesh.rotation.z = angle;
    else mesh.rotation.x = -angle;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.raycastMeshes.push(mesh);

    const railGeo = new THREE.BoxGeometry(axis === 'x' ? hyp : 0.14, 0.16, axis === 'x' ? 0.14 : hyp);
    this.geometries.push(railGeo);
    [-1, 1].forEach((side) => {
      const rail = new THREE.Mesh(railGeo, trimMat);
      rail.position.copy(mesh.position);
      rail.position.y += 0.14;
      if (axis === 'x') {
        rail.position.z += side * (width / 2 - 0.07);
        rail.rotation.z = angle;
      } else {
        rail.position.x += side * (width / 2 - 0.07);
        rail.rotation.x = -angle;
      }
      this.group.add(rail);
    });

    this.ramps.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      cx,
      cz,
      halfW: w / 2,
      halfD: d / 2,
      rotY: 0,
      startY,
      endY,
      axis,
      isStairs: false,
    });
  }

  private buildJumpPad(
    x: number,
    y: number,
    z: number,
    boostY: number,
    baseMat: THREE.Material,
    trimMat: THREE.Material
  ): void {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const padBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 2.2), baseMat);
    padBase.position.y = 0.11;
    const padBorder = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 2.4), trimMat);
    padBorder.position.y = 0.06;

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    this.materials.push(glowMat);
    const ringMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.5), glowMat);
    ringMesh.position.y = 0.24;

    this.geometries.push(padBase.geometry, padBorder.geometry, ringMesh.geometry);
    grp.add(padBase, padBorder, ringMesh);
    this.group.add(grp);

    this.jumpPads.push({
      pos: new THREE.Vector3(x, y, z),
      radius: 1.35,
      boostY,
      ringMesh,
    });
  }

  private buildVoxelClouds(): void {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.86,
      fog: false,
    });
    this.cloudMat = cloudMat;
    this.materials.push(cloudMat);
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    this.geometries.push(blockGeo);

    for (let i = 0; i < 14; i++) {
      const grp = new THREE.Group();
      const blocks = 3 + (i % 3);
      for (let b = 0; b < blocks; b++) {
        const m = new THREE.Mesh(blockGeo, cloudMat);
        m.scale.set(6 + (b % 2) * 3, 2.2, 5 + ((b + i) % 3) * 2);
        m.position.set((b - 1) * 4.5, (b % 2) * 1.1, (b % 2) * 1.8);
        grp.add(m);
      }
      grp.position.set(-100 + i * 16, 46 + (i % 4) * 5, -90 + ((i * 37) % 180));
      this.group.add(grp);
      this.clouds.push(grp);
    }
  }

  private buildVoxelTrees(trunkMat: THREE.Material, castShadow: boolean): void {
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4d7c2b,
      roughness: 0.88,
      metalness: 0.02,
    });
    this.materials.push(leafMat);

    const spots: Array<[number, number]> = [
      [-65, -44],
      [-68, 12],
      [-64, 46],
      [65, -42],
      [67, 10],
      [64, 46],
      [-32, -66],
      [32, 66],
    ];
    spots.forEach(([tx, tz]) => {
      const grp = new THREE.Group();
      grp.position.set(tx, 0, tz);
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), trunkMat);
      trunk.position.y = 3.1;
      trunk.castShadow = castShadow;
      const crown1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 4.4), leafMat);
      crown1.position.y = 6.4;
      crown1.castShadow = castShadow;
      const crown2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 2.8), leafMat);
      crown2.position.y = 7.6;
      this.geometries.push(trunk.geometry, crown1.geometry, crown2.geometry);
      grp.add(trunk, crown1, crown2);
      this.group.add(grp);
    });
  }

  private buildRadarTower(
    cx: number,
    cz: number,
    metalMat: THREE.Material,
    trimMat: THREE.Material,
    castShadow: boolean
  ): void {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 1.4), metalMat);
    mast.position.y = 5.5;
    mast.castShadow = castShadow;
    this.raycastMeshes.push(mast);

    const dishPivot = new THREE.Group();
    dishPivot.position.y = 11.4;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 0.8), trimMat);
    dishPivot.add(bar);
    this.animatedRotors.push(dishPivot);

    this.geometries.push(mast.geometry, bar.geometry);
    grp.add(mast, dishPivot);
    this.group.add(grp);
    this.boxColliders.push({
      minX: cx - 0.8,
      maxX: cx + 0.8,
      minY: 0,
      maxY: 11,
      minZ: cz - 0.8,
      maxZ: cz + 0.8,
    });
  }

  private buildPerimeterAndCanyon(
    wallMat: THREE.Material,
    brickMat: THREE.Material,
    cliffMat: THREE.Material,
    castShadow: boolean,
    b = 60.5
  ): void {
    const span = b * 2 + 2;
    const h = 5.4;
    this.addWall(0, -b, span, h, 2.0, wallMat, castShadow);
    this.addWall(0, b, span, h, 2.0, wallMat, castShadow);
    this.addWall(-b, 0, 2.0, h, span, wallMat, castShadow);
    this.addWall(b, 0, 2.0, h, span, wallMat, castShadow);

    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    this.geometries.push(blockGeo);
    const count = 48;
    const cliffs = new THREE.InstancedMesh(blockGeo, cliffMat, count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = b + 20 + (i % 5) * 11;
      const sx = 9 + (i % 4) * 3.5;
      const sy = 10 + (i % 6) * 3.5;
      const sz = 9 + ((i + 2) % 4) * 3.5;
      dummy.position.set(Math.cos(ang) * dist, sy * 0.45, Math.sin(ang) * dist);
      dummy.rotation.set(0, (i % 4) * (Math.PI / 8), 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      cliffs.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.09, 0.25, 0.44 + (i % 3) * 0.06);
      cliffs.setColorAt(i, color);
    }
    cliffs.instanceMatrix.needsUpdate = true;
    if (cliffs.instanceColor) cliffs.instanceColor.needsUpdate = true;
    cliffs.computeBoundingSphere();
    this.group.add(cliffs);

    const pillarDist = Math.max(72, b + 14);
    [
      [-pillarDist, -pillarDist + 4],
      [pillarDist, pillarDist - 4],
    ].forEach(([px, pz]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 24, 3.4), brickMat);
      m.position.set(px, 12, pz);
      this.geometries.push(m.geometry);
      this.group.add(m);
    });
  }

  private buildExplosiveTnt(
    id: number,
    x: number,
    z: number,
    tntTex: THREE.Texture,
    castShadow: boolean,
    explicitY?: number
  ): void {
    const group = new THREE.Group();
    const y = explicitY !== undefined ? explicitY : this.groundHeightAt(x, z, 10);
    group.position.set(x, y, z);

    const tntMat = new THREE.MeshStandardMaterial({
      map: tntTex,
      roughness: 0.6,
      metalness: 0.12,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1e2632,
      roughness: 0.35,
      metalness: 0.82,
    });
    const fuseMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.materials.push(tntMat, capMat, fuseMat);

    const crateGeo = new THREE.BoxGeometry(1.18, 1.18, 1.18);
    const bandGeo = new THREE.BoxGeometry(1.22, 0.08, 1.22);
    const capGeo = new THREE.BoxGeometry(0.32, 0.14, 0.32);
    const fuseGeo = new THREE.BoxGeometry(0.12, 0.16, 0.12);
    this.geometries.push(crateGeo, bandGeo, capGeo, fuseGeo);

    const hitMesh = new THREE.Mesh(crateGeo, tntMat);
    hitMesh.position.y = 0.59;
    hitMesh.castShadow = castShadow;
    hitMesh.receiveShadow = true;
    hitMesh.userData.barrelId = id;

    const topRim = new THREE.Mesh(bandGeo, capMat);
    topRim.position.y = 1.15;
    const botRim = new THREE.Mesh(bandGeo, capMat);
    botRim.position.y = 0.04;
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.y = 1.25;
    const fuseMesh = new THREE.Mesh(fuseGeo, fuseMat);
    fuseMesh.position.y = 1.38;

    group.add(hitMesh, topRim, botRim, capMesh, fuseMesh);
    this.group.add(group);
    this.raycastMeshes.push(hitMesh);

    this.barrels.push({
      id,
      group,
      hitMesh,
      pos: new THREE.Vector3(x, y + 0.59, z),
      hp: 30,
      exploded: false,
      respawnTimer: 0,
    });
  }

  private buildPickup(
    id: number,
    x: number,
    groundY: number,
    z: number,
    type: 'health' | 'ammo'
  ): void {
    const group = new THREE.Group();
    group.position.set(x, groundY + 0.65, z);

    const color = type === 'health' ? 0x10b981 : 0x06b6d4;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.5,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.6,
    });
    this.materials.push(mat, trimMat);

    if (type === 'health') {
      const darkTrimMat = new THREE.MeshStandardMaterial({
        color: 0x161f2b,
        roughness: 0.42,
        metalness: 0.68,
      });
      const claspRedMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.35,
        roughness: 0.38,
        metalness: 0.25,
      });
      const bioGlowMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.2,
        roughness: 0.2,
        metalness: 0.3,
      });
      this.materials.push(darkTrimMat, claspRedMat, bioGlowMat);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.42), trimMat);
      const lidBevel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.36), trimMat);
      lidBevel.position.y = 0.18;
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.46), darkTrimMat);
      bumper.position.y = -0.14;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.44), darkTrimMat);
      seam.position.y = 0.08;
      const handleBaseL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.08), darkTrimMat);
      handleBaseL.position.set(-0.11, 0.25, 0);
      const handleBaseR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.08), darkTrimMat);
      handleBaseR.position.set(0.11, 0.25, 0);
      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.06), darkTrimMat);
      handleBar.position.set(0, 0.29, 0);
      const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.47), claspRedMat);
      latchL.position.set(-0.18, 0.06, 0);
      const latchR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.47), claspRedMat);
      latchR.position.set(0.18, 0.06, 0);
      const crossPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.45), darkTrimMat);
      crossPlate.position.y = -0.02;
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.065, 0.47), mat);
      crossH.position.y = -0.02;
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.19, 0.47), mat);
      crossV.position.y = -0.02;
      const sideBio = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.06, 0.18), bioGlowMat);
      sideBio.position.y = -0.02;
      this.geometries.push(
        body.geometry,
        lidBevel.geometry,
        bumper.geometry,
        seam.geometry,
        handleBaseL.geometry,
        handleBaseR.geometry,
        handleBar.geometry,
        latchL.geometry,
        latchR.geometry,
        crossPlate.geometry,
        crossH.geometry,
        crossV.geometry,
        sideBio.geometry
      );
      group.add(
        body,
        lidBevel,
        bumper,
        seam,
        handleBaseL,
        handleBaseR,
        handleBar,
        latchL,
        latchR,
        crossPlate,
        crossH,
        crossV,
        sideBio
      );
    } else {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.38), trimMat);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.42), mat);
      this.geometries.push(crate.geometry, band.geometry);
      group.add(crate, band);
    }

    this.group.add(group);
    this.pickups.push({
      id,
      type,
      group,
      pos: new THREE.Vector3(x, groundY + 0.65, z),
      active: true,
      respawnTimer: 0,
    });
  }

  private isInsideBoxXZ(b: BoxCollider, x: number, z: number, margin = 0): boolean {
    if (b.rotY && b.cx !== undefined && b.cz !== undefined && b.halfW !== undefined && b.halfD !== undefined) {
      const dx = x - b.cx;
      const dz = z - b.cz;
      const c = Math.cos(b.rotY);
      const s = Math.sin(b.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      return Math.abs(lx) <= b.halfW + margin && Math.abs(lz) <= b.halfD + margin;
    }
    return x >= b.minX - margin && x <= b.maxX + margin && z >= b.minZ - margin && z <= b.maxZ + margin;
  }

  private getBoxSpanXZ(b: BoxCollider): [number, number] {
    if (b.halfW !== undefined && b.halfD !== undefined) {
      return [b.halfW * 2, b.halfD * 2];
    }
    return [b.maxX - b.minX, b.maxZ - b.minZ];
  }

  private sampleRampHeight(r: RampSurface, x: number, z: number, margin = 0): number | null {
    const dx = x - r.cx;
    const dz = z - r.cz;
    let lx = dx;
    let lz = dz;
    if (r.rotY) {
      const c = Math.cos(r.rotY);
      const s = Math.sin(r.rotY);
      lx = dx * c - dz * s;
      lz = dx * s + dz * c;
    }
    if (Math.abs(lx) > r.halfW + margin || Math.abs(lz) > r.halfD + margin) {
      return null;
    }
    const clx = THREE.MathUtils.clamp(lx, -r.halfW, r.halfW);
    const clz = THREE.MathUtils.clamp(lz, -r.halfD, r.halfD);
    const t =
      r.axis === 'x'
        ? (clx + r.halfW) / Math.max(0.001, r.halfW * 2)
        : (clz + r.halfD) / Math.max(0.001, r.halfD * 2);
    return THREE.MathUtils.lerp(r.startY, r.endY, THREE.MathUtils.clamp(t, 0, 1));
  }

  private isOverBasementHole(x: number, z: number): boolean {
    for (let i = 0; i < this.basementHoles.length; i++) {
      const h = this.basementHoles[i];
      if (x >= h.minX && x <= h.maxX && z >= h.minZ && z <= h.maxZ) return true;
    }
    return false;
  }

  private ensureColliderGrid(): void {
    const len = this.boxColliders.length;
    if (this.colliderGridCount === len) return;
    this.colliderGridCount = len;
    this.colliderGrid.clear();
    this.colliderStamps = new Uint32Array(len);
    const cell = 24;
    for (let i = 0; i < len; i++) {
      const b = this.boxColliders[i];
      const x0 = Math.floor(b.minX / cell);
      const x1 = Math.floor(b.maxX / cell);
      const z0 = Math.floor(b.minZ / cell);
      const z1 = Math.floor(b.maxZ / cell);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const key = (gx + 512) * 1024 + (gz + 512);
          let arr = this.colliderGrid.get(key);
          if (!arr) {
            arr = [];
            this.colliderGrid.set(key, arr);
          }
          arr.push(i);
        }
      }
    }
  }

  private queryCollidersRect(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number
  ): BoxCollider[] {
    this.ensureColliderGrid();
    this.colliderStampGen++;
    if (this.colliderStampGen >= 0xfffffffe) {
      this.colliderStamps.fill(0);
      this.colliderStampGen = 1;
    }
    const gen = this.colliderStampGen;
    const out = this.colliderQueryBuf;
    out.length = 0;
    const cell = 24;
    const x0 = Math.floor(minX / cell);
    const x1 = Math.floor(maxX / cell);
    const z0 = Math.floor(minZ / cell);
    const z1 = Math.floor(maxZ / cell);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const arr = this.colliderGrid.get((gx + 512) * 1024 + (gz + 512));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const idx = arr[k];
          if (this.colliderStamps[idx] !== gen) {
            this.colliderStamps[idx] = gen;
            out.push(this.boxColliders[idx]);
          }
        }
      }
    }
    return out;
  }

  private queryColliders(x: number, z: number, pad: number): BoxCollider[] {
    return this.queryCollidersRect(x - pad, x + pad, z - pad, z + pad);
  }

  private ensureDestructibleGrid(): void {
    const len = this.destructibleProps.length;
    if (this.destructibleGridCount === len) return;
    this.destructibleGridCount = len;
    this.destructibleGrid.clear();
    this.destructibleStamps = new Uint32Array(len);
    const cell = 24;
    for (let i = 0; i < len; i++) {
      const p = this.destructibleProps[i];
      const gx = Math.floor(p.originPos.x / cell);
      const gz = Math.floor(p.originPos.z / cell);
      const key = (gx + 512) * 1024 + (gz + 512);
      let arr = this.destructibleGrid.get(key);
      if (!arr) {
        arr = [];
        this.destructibleGrid.set(key, arr);
      }
      arr.push(i);
    }
  }

  public queryDestructibles(x: number, z: number, pad: number): DestructibleProp[] {
    this.ensureDestructibleGrid();
    this.destructibleStampGen++;
    if (this.destructibleStampGen >= 0xfffffffe) {
      this.destructibleStamps.fill(0);
      this.destructibleStampGen = 1;
    }
    const gen = this.destructibleStampGen;
    const out = this.destructibleQueryBuf;
    out.length = 0;
    const cell = 24;
    const x0 = Math.floor((x - pad) / cell);
    const x1 = Math.floor((x + pad) / cell);
    const z0 = Math.floor((z - pad) / cell);
    const z1 = Math.floor((z + pad) / cell);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const arr = this.destructibleGrid.get((gx + 512) * 1024 + (gz + 512));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const idx = arr[k];
          if (this.destructibleStamps[idx] !== gen) {
            this.destructibleStamps[idx] = gen;
            out.push(this.destructibleProps[idx]);
          }
        }
      }
    }
    return out;
  }

  public resetDestructibleProps(): void {
    this.activeBrokenProps.length = 0;
    for (let i = 0; i < this.destructibleProps.length; i++) {
      const p = this.destructibleProps[i];
      if (!p.broken) continue;
      p.broken = false;
      p.settled = true;
      p.hp = p.maxHp;
      p.respawnTimer = 0;
      p.sprayTimer = 0;
      p.pos.copy(p.originPos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.group.position.copy(p.originPos);
      p.group.rotation.set(0, p.originYaw, 0);
      for (let g = 0; g < p.glowMeshes.length; g++) {
        p.glowMeshes[g].visible = true;
      }
      p.group.updateMatrix();
      p.group.matrixAutoUpdate = false;
    }
  }

  public breakDestructibleProp(
    p: DestructibleProp,
    impX: number,
    impY: number,
    impZ: number
  ): void {
    if (p.broken) return;
    p.broken = true;
    p.settled = false;
    p.hp = 0;
    // Stay knocked down on the ground for the entire match (no magic upright respawn)
    p.respawnTimer = -1;
    p.sprayTimer = p.kind === 'hydrant' ? 16 : 0;
    p.group.matrixAutoUpdate = true;
    for (let i = 0; i < p.glowMeshes.length; i++) {
      p.glowMeshes[i].visible = false;
    }
    this.activeBrokenProps.push(p);
    const invMass = 1 / Math.max(0.45, p.mass);
    const hSpd = Math.hypot(impX, impZ);
    const dirX = hSpd > 0.01 ? impX / hSpd : 1;
    const dirZ = hSpd > 0.01 ? impZ / hSpd : 0;
    const launch = THREE.MathUtils.clamp(hSpd * 0.65 * invMass, 3.8, 18);
    p.vel.set(
      dirX * launch + (Math.random() - 0.5) * 1.8,
      THREE.MathUtils.clamp(2.2 + impY * 0.7 + launch * 0.2, 2.4, 7.8),
      dirZ * launch + (Math.random() - 0.5) * 1.8
    );
    // Tumble cleanly forward away from the impact direction
    const spin = THREE.MathUtils.clamp(2.8 + launch * 0.3, 3.0, 9.5);
    p.angVel.set(dirZ * spin, (Math.random() - 0.5) * 3.5, -dirX * spin);
  }

  public isOnRampOrStairs(x: number, z: number, feetY: number): boolean {
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const h = this.sampleRampHeight(r, x, z, 0.35);
      if (h !== null && Math.abs(h - feetY) <= 0.95) {
        return true;
      }
    }
    return false;
  }

  public groundHeightAt(x: number, z: number, actorFeetY = 10): number {
    // Bajo tierra (o sobre una escalera descendente) el suelo parte de -infinito para que
    // los peldaños y la losa del sótano puedan quedar por debajo del nivel de calle.
    let highest =
      actorFeetY < -0.5 || this.isOverBasementHole(x, z) ? -Infinity : 0;

    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      // Check exact footprint first, then small 0.24m seam margin so ramp->platform edges never drop
      let h = this.sampleRampHeight(r, x, z, 0);
      if (h === null) {
        h = this.sampleRampHeight(r, x, z, 0.24);
      }
      if (h !== null && h <= actorFeetY + 0.85 && h > highest) {
        highest = h;
      }
    }

    const nearby = this.queryColliders(x, z, 0.5);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.maxY <= actorFeetY + 0.65 && this.isInsideBoxXZ(b, x, z, 0.08)) {
        const [spanW, spanD] = this.getBoxSpanXZ(b);
        const isStep = b.maxY - b.minY <= 0.55 && spanW >= 0.35 && spanD >= 0.35;
        if ((spanW >= 0.8 && spanD >= 0.8) || isStep) {
          if (b.maxY > highest) highest = b.maxY;
        }
      }
    }

    // Moving elevator cabin floor support
    for (let i = 0; i < this.elevators.length; i++) {
      const ev = this.elevators[i];
      if (
        Math.abs(x - ev.x) <= ev.width * 0.54 &&
        Math.abs(z - ev.z) <= ev.depth * 0.54
      ) {
        const cabinY = ev.currentY + 0.08;
        if (cabinY <= actorFeetY + 1.15 && cabinY > highest) {
          highest = cabinY;
        }
      }
    }

    return Number.isFinite(highest) ? highest : 0;
  }

  public findVaultLedge(
    x: number,
    z: number,
    feetY: number,
    dirX: number,
    dirZ: number
  ): number | null {
    const probeDist = 0.85;
    const px = x + dirX * probeDist;
    const pz = z + dirZ * probeDist;
    let bestTop: number | null = null;
    const nearby = this.queryColliders(px, pz, 0.6);

    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.maxY < feetY + 0.55 || b.maxY > feetY + 2.25) continue;
      const [spanW, spanD] = this.getBoxSpanXZ(b);
      if (spanW < 0.7 || spanD < 0.7) continue;
      if (this.isInsideBoxXZ(b, px, pz, 0.35)) {
        let blockedAbove = false;
        for (let j = 0; j < nearby.length; j++) {
          if (i === j) continue;
          const o = nearby[j];
          if (
            this.isInsideBoxXZ(o, px, pz, 0.25) &&
            o.minY < b.maxY + 1.5 &&
            o.maxY > b.maxY + 0.2
          ) {
            blockedAbove = true;
            break;
          }
        }
        if (!blockedAbove && (bestTop === null || b.maxY > bestTop)) {
          bestTop = b.maxY;
        }
      }
    }
    return bestTop;
  }

  public resolveHorizontalCollision(
    pos: THREE.Vector3,
    radius: number,
    feetY: number,
    skipDestructibles = false
  ): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -this.arenaBounds, this.arenaBounds);
    pos.z = THREE.MathUtils.clamp(pos.z, -this.arenaBounds, this.arenaBounds);

    const pushOutLocalRect = (
      cx: number,
      cz: number,
      halfW: number,
      halfD: number,
      rotY: number
    ) => {
      const c = rotY ? Math.cos(rotY) : 1;
      const s = rotY ? Math.sin(rotY) : 0;
      const wx = pos.x - cx;
      const wz = pos.z - cz;
      const lx = wx * c - wz * s;
      const lz = wx * s + wz * c;

      const closestX = THREE.MathUtils.clamp(lx, -halfW, halfW);
      const closestZ = THREE.MathUtils.clamp(lz, -halfD, halfD);
      const dx = lx - closestX;
      const dz = lz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) return;

      let pushLX = 0;
      let pushLZ = 0;
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        pushLX = (dx / dist) * overlap;
        pushLZ = (dz / dist) * overlap;
      } else {
        const penLeft = lx + halfW;
        const penRight = halfW - lx;
        const penFront = lz + halfD;
        const penBack = halfD - lz;
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) pushLX = -(penLeft + radius);
        else if (minPen === penRight) pushLX = penRight + radius;
        else if (minPen === penFront) pushLZ = -(penFront + radius);
        else pushLZ = penBack + radius;
      }

      if (rotY) {
        pos.x += pushLX * c + pushLZ * s;
        pos.z += -pushLX * s + pushLZ * c;
      } else {
        pos.x += pushLX;
        pos.z += pushLZ;
      }
    };

    // 1. Box / OBB colliders (spatial hash lookup)
    const nearby = this.queryColliders(pos.x, pos.z, radius + 0.5);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (feetY >= b.maxY - 0.62) continue;
      if (feetY + 1.75 <= b.minY) continue;

      if (b.rotY && b.cx !== undefined && b.cz !== undefined && b.halfW !== undefined && b.halfD !== undefined) {
        pushOutLocalRect(b.cx, b.cz, b.halfW, b.halfD, b.rotY);
      } else {
        const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          } else {
            const penLeft = pos.x - b.minX;
            const penRight = b.maxX - pos.x;
            const penFront = pos.z - b.minZ;
            const penBack = b.maxZ - pos.z;
            const minPen = Math.min(penLeft, penRight, penFront, penBack);
            if (minPen === penLeft) pos.x = b.minX - radius;
            else if (minPen === penRight) pos.x = b.maxX + radius;
            else if (minPen === penFront) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }

    // 1b. Solid collision against intact destructible urban props for actors on foot
    if (!skipDestructibles && this.destructibleProps.length > 0) {
      const nearProps = this.queryDestructibles(pos.x, pos.z, radius + 2.5);
      for (let i = 0; i < nearProps.length; i++) {
        const p = nearProps[i];
        if (p.broken) continue;
        if (feetY >= p.originPos.y + p.height - 0.15) continue;
        if (feetY + 1.75 <= p.originPos.y) continue;
        const minDist = radius + p.radius;
        const dx = pos.x - p.originPos.x;
        const dz = pos.z - p.originPos.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const overlap = minDist - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          } else {
            pos.x += minDist;
          }
        }
      }
    }

    // 1c. Elevator shaft doorway safety (blocks entering empty shaft & keeps riders inside when doors closed)
    if (this.elevators.length > 0) {
      for (let i = 0; i < this.elevators.length; i++) {
        const ev = this.elevators[i];
        const halfW = ev.width * 0.5;
        const halfD = ev.depth * 0.5;
        if (
          Math.abs(pos.x - ev.x) > halfW + radius + 0.45 ||
          Math.abs(pos.z - ev.z) > halfD + radius + 0.9
        ) {
          continue;
        }
        const topFloorY = ev.floors[ev.floors.length - 1]?.y ?? 0;
        if (feetY > topFloorY + 3.2) continue;

        const inDoorWidth = Math.abs(pos.x - ev.x) < halfW + radius * 0.65;
        if (!inDoorWidth) continue;

        const cabinAligned = Math.abs(ev.currentY - feetY) <= 0.72;
        const doorwayOpen = cabinAligned && ev.doorOpen >= 0.52;
        if (!doorwayOpen) {
          // Thin barrier at z = ev.doorZ: keep outside actors >= doorZ + radius, inside actors <= doorZ - radius
          if (pos.z >= ev.doorZ - 0.12) {
            if (pos.z < ev.doorZ + radius + 0.08) {
              pos.z = ev.doorZ + radius + 0.08;
            }
          } else {
            if (pos.z > ev.doorZ - radius - 0.08) {
              pos.z = ev.doorZ - radius - 0.08;
            }
          }
        }
      }
    }

    // 2. Ramp / Stairs side & back solid collision (prevents walking under/through slopes)
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const c = r.rotY ? Math.cos(r.rotY) : 1;
      const s = r.rotY ? Math.sin(r.rotY) : 0;
      const wx = pos.x - r.cx;
      const wz = pos.z - r.cz;
      const lx = wx * c - wz * s;
      const lz = wx * s + wz * c;

      if (Math.abs(lx) >= r.halfW + radius || Math.abs(lz) >= r.halfD + radius) continue;

      const clx = THREE.MathUtils.clamp(lx, -r.halfW, r.halfW);
      const clz = THREE.MathUtils.clamp(lz, -r.halfD, r.halfD);
      const t =
        r.axis === 'x'
          ? (clx + r.halfW) / Math.max(0.001, r.halfW * 2)
          : (clz + r.halfD) / Math.max(0.001, r.halfD * 2);
      const hAtPoint = THREE.MathUtils.lerp(r.startY, r.endY, THREE.MathUtils.clamp(t, 0, 1));
      const blockMinY = r.isStairs ? Math.min(r.startY, r.endY) : hAtPoint - 0.36;

      // Allow walking onto low entrance or standing on top of the slope
      if (feetY >= hAtPoint - 0.78) continue;
      // Allow walking cleanly underneath elevated skybridge ramps if head clears
      if (feetY + 1.75 <= blockMinY) continue;

      pushOutLocalRect(r.cx, r.cz, r.halfW, r.halfD, r.rotY);
    }

    pos.x = THREE.MathUtils.clamp(pos.x, -this.arenaBounds, this.arenaBounds);
    pos.z = THREE.MathUtils.clamp(pos.z, -this.arenaBounds, this.arenaBounds);
  }

  private rayIntersectsBox(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    b: BoxCollider
  ): number | null {
    let rox = ox;
    let roz = oz;
    let rdx = dx;
    let rdz = dz;
    let minX = b.minX;
    let maxX = b.maxX;
    let minZ = b.minZ;
    let maxZ = b.maxZ;

    if (
      b.rotY &&
      b.cx !== undefined &&
      b.cz !== undefined &&
      b.halfW !== undefined &&
      b.halfD !== undefined
    ) {
      const c = Math.cos(b.rotY);
      const s = Math.sin(b.rotY);
      const wx = ox - b.cx;
      const wz = oz - b.cz;
      rox = wx * c - wz * s;
      roz = wx * s + wz * c;
      rdx = dx * c - dz * s;
      rdz = dx * s + dz * c;
      minX = -b.halfW;
      maxX = b.halfW;
      minZ = -b.halfD;
      maxZ = b.halfD;
    }

    let tmin = 0;
    let tmax = maxDist;

    if (Math.abs(rdx) < 1e-7) {
      if (rox < minX || rox > maxX) return null;
    } else {
      const invX = 1 / rdx;
      let t1 = (minX - rox) * invX;
      let t2 = (maxX - rox) * invX;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    if (Math.abs(dy) < 1e-7) {
      if (oy < b.minY || oy > b.maxY) return null;
    } else {
      const invY = 1 / dy;
      let t1 = (b.minY - oy) * invY;
      let t2 = (b.maxY - oy) * invY;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    if (Math.abs(rdz) < 1e-7) {
      if (roz < minZ || roz > maxZ) return null;
    } else {
      const invZ = 1 / rdz;
      let t1 = (minZ - roz) * invZ;
      let t2 = (maxZ - roz) * invZ;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    if (tmax < 0.15 || tmin > maxDist) return null;
    return tmin < 0 ? 0.15 : tmin;
  }

  public checkLineOfSightBlocked(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ): boolean {
    let dx = bx - ax;
    let dy = by - ay;
    let dz = bz - az;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.6) return false;
    const inv = 1 / dist;
    dx *= inv;
    dy *= inv;
    dz *= inv;
    const maxDist = dist - 0.35;
    if (maxDist <= 0.2) return false;

    const segMinY = ay < by ? ay : by;
    const segMaxY = ay > by ? ay : by;
    const segMinX = ax < bx ? ax : bx;
    const segMaxX = ax > bx ? ax : bx;
    const segMinZ = az < bz ? az : bz;
    const segMaxZ = az > bz ? az : bz;

    const candidates = this.queryCollidersRect(segMinX - 0.5, segMaxX + 0.5, segMinZ - 0.5, segMaxZ + 0.5);
    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (b.maxY < segMinY || b.minY > segMaxY) continue;
      if (!b.rotY) {
        if (b.maxX < segMinX || b.minX > segMaxX || b.maxZ < segMinZ || b.minZ > segMaxZ) {
          continue;
        }
      }
      const hit = this.rayIntersectsBox(ax, ay, az, dx, dy, dz, maxDist, b);
      if (hit !== null && hit >= 0.15) return true;
    }
    return false;
  }

  public raycastForwardObstacle(
    ox: number,
    oy: number,
    oz: number,
    dirX: number,
    dirZ: number,
    range: number
  ): number {
    let closest = 0;
    let bestDist = range;
    const endX = ox + dirX * range;
    const endZ = oz + dirZ * range;
    const candidates = this.queryCollidersRect(
      (ox < endX ? ox : endX) - 0.5,
      (ox > endX ? ox : endX) + 0.5,
      (oz < endZ ? oz : endZ) - 0.5,
      (oz > endZ ? oz : endZ) + 0.5
    );
    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (oy < b.minY || oy > b.maxY) continue;
      const hit = this.rayIntersectsBox(ox, oy, oz, dirX, 0, dirZ, bestDist, b);
      if (hit !== null && hit >= 0.18 && hit < bestDist) {
        bestDist = hit;
        closest = hit;
      }
    }
    return closest;
  }

  public update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.animatedRotors.length; i++) {
      this.animatedRotors[i].rotation.y += dt * 0.85;
    }

    for (let i = 0; i < this.jumpPads.length; i++) {
      const jp = this.jumpPads[i];
      jp.ringMesh.position.y = 0.24 + Math.sin(elapsed * 5 + i) * 0.06;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += dt * 1.2;
      if (c.position.x > 110) c.position.x = -110;
    }

    // Track cloud material for weather / time-of-day updates below

    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.group.visible = true;
        }
      } else {
        p.group.rotation.y += dt * 1.8;
        p.group.position.y = p.pos.y + Math.sin(elapsed * 3.2 + p.id) * 0.14;
      }
    }

    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.exploded) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.exploded = false;
          b.hp = 30;
          b.group.visible = true;
        }
      }
    }

    // Update ONLY actively tumbling or spraying destructible props (O(active) instead of scanning all 250+)
    for (let i = this.activeBrokenProps.length - 1; i >= 0; i--) {
      const p = this.activeBrokenProps[i];
      if (p.sprayTimer > 0) {
        p.sprayTimer = Math.max(0, p.sprayTimer - dt);
      }
      if (!p.settled) {
        p.vel.y -= 21 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.group.rotation.x += p.angVel.x * dt;
        p.group.rotation.y += p.angVel.y * dt;
        p.group.rotation.z += p.angVel.z * dt;

        const floorY = this.groundHeightAt(p.pos.x, p.pos.z, p.pos.y + 0.5) + 0.14;
        if (p.pos.y <= floorY) {
          p.pos.y = floorY;
          if (Math.abs(p.vel.y) > 1.8) {
            p.vel.y = Math.abs(p.vel.y) * 0.28;
          } else {
            p.vel.y = 0;
          }
          p.vel.x *= Math.max(0, 1 - 6.8 * dt);
          p.vel.z *= Math.max(0, 1 - 6.8 * dt);
          p.angVel.multiplyScalar(Math.max(0, 1 - 6.5 * dt));

          // Gently flatten onto its side while sliding along the ground
          const curTilt = Math.hypot(
            Math.sin(p.group.rotation.x),
            Math.sin(p.group.rotation.z)
          );
          if (curTilt < 0.85) {
            const targetX = p.group.rotation.x >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            p.group.rotation.x = THREE.MathUtils.damp(p.group.rotation.x, targetX, 6.0, dt);
          }

          if (
            Math.abs(p.vel.x) < 0.16 &&
            Math.abs(p.vel.z) < 0.16 &&
            Math.abs(p.vel.y) < 0.15 &&
            p.angVel.lengthSq() < 0.08
          ) {
            p.vel.set(0, 0, 0);
            p.angVel.set(0, 0, 0);
            p.settled = true;
            // Ensure fallen prop rests horizontally flat on the ground
            const flatSign = p.group.rotation.x >= 0 ? 1 : -1;
            p.group.rotation.x = flatSign * (Math.PI * 0.5);
            p.group.rotation.z = Math.sin(p.group.rotation.z) * 0.12;
            p.group.position.copy(p.pos);
            p.group.updateMatrix();
            p.group.matrixAutoUpdate = false;
            if (p.sprayTimer <= 0) {
              this.activeBrokenProps.splice(i, 1);
            }
            continue;
          }
        }
        p.group.position.copy(p.pos);
      } else if (p.sprayTimer <= 0) {
        this.activeBrokenProps.splice(i, 1);
      }
    }

    for (let i = 0; i < this.breakableWindows.length; i++) {
      const w = this.breakableWindows[i];
      if (!w.broken) continue;
      w.respawnTimer -= dt;
      if (w.respawnTimer <= 0) {
        w.broken = false;
        w.mesh.visible = true;
        if (w.collider && w.origMinY !== undefined && w.origMaxY !== undefined) {
          w.collider.minY = w.origMinY;
          w.collider.maxY = w.origMaxY;
        }
      }
    }

    if (this.ctfRoot.visible) {
      this.ctFlagBanner.rotation.y = Math.sin(elapsed * 4.2) * 0.25;
      this.tFlagBanner.rotation.y = Math.sin(elapsed * 4.2 + 1.5) * 0.25;
      if (this.ctPedestalRing) {
        this.ctPedestalRing.position.y = 0.18 + Math.sin(elapsed * 3.5) * 0.03;
      }
      if (this.tPedestalRing) {
        this.tPedestalRing.position.y = 0.18 + Math.sin(elapsed * 3.5 + 1.2) * 0.03;
      }
    }

    for (let i = 0; i < this.heistSpots.length; i++) {
      const hs = this.heistSpots[i];
      if (hs.isStealableItem) {
        const available = hs.cooldown <= 0;
        if (hs.lootGroup) hs.lootGroup.visible = available;
        hs.ringMesh.visible = available;
        hs.beaconMesh.visible = false;
        if (available) {
          hs.ringMesh.scale.setScalar(0.92 + Math.sin(elapsed * 4.2 + i) * 0.09);
        }
        continue;
      }
      if (hs.alertTimer > 0) {
        const pulse = Math.sin(elapsed * 12) > 0 ? 0xef4444 : 0x38bdf8;
        hs.ringMat.color.setHex(pulse);
        hs.ringMat.emissive.setHex(pulse);
        hs.ringMat.emissiveIntensity = 2.4;
        hs.beaconMesh.visible = true;
      } else if (hs.cooldown > 0) {
        hs.ringMat.color.setHex(0x475569);
        hs.ringMat.emissive.setHex(0x334155);
        hs.ringMat.emissiveIntensity = 0.4;
        hs.beaconMesh.visible = false;
      } else {
        hs.ringMat.color.setHex(0xfbbf24);
        hs.ringMat.emissive.setHex(0xf59e0b);
        hs.ringMat.emissiveIntensity = 1.3 + Math.sin(elapsed * 3 + i) * 0.35;
        hs.beaconMesh.visible = true;
      }
    }

    if (this.lobbySafeRig) {
      const safeSpot = this.heistSpots.find((s) => s.id === this.lobbySafeRig?.heistId);
      const isOpen = safeSpot ? safeSpot.cooldown > 0 : false;
      if (this.lobbySafeHandlePulse > 0) {
        this.lobbySafeHandlePulse = Math.max(0, this.lobbySafeHandlePulse - dt * 3.2);
      }
      const targetDoorY = isOpen ? -1.78 : 0;
      const targetHandleX = isOpen
        ? Math.PI * 0.68
        : this.lobbySafeStageTension * 0.14 + Math.sin(this.lobbySafeHandlePulse * Math.PI) * 0.24;
      this.lobbySafeRig.doorPivot.rotation.y = THREE.MathUtils.damp(
        this.lobbySafeRig.doorPivot.rotation.y,
        targetDoorY,
        6.5,
        dt
      );
      this.lobbySafeHandleRad = THREE.MathUtils.damp(this.lobbySafeHandleRad, targetHandleX, 11, dt);
      this.lobbySafeRig.handleGroup.rotation.x = this.lobbySafeHandleRad;
      this.lobbySafeRig.dialMesh.rotation.x = THREE.MathUtils.damp(
        this.lobbySafeRig.dialMesh.rotation.x,
        this.lobbySafeDialRad,
        16,
        dt
      );
    }

    // Animate active building elevators (doors + smooth vertical cabin travel)
    for (let i = 0; i < this.elevators.length; i++) {
      const ev = this.elevators[i];
      const targetY = ev.floors[ev.targetFloor]?.y ?? 0;

      if (ev.state === 'closing') {
        ev.doorOpen = Math.max(0, ev.doorOpen - dt * 2.8);
        if (ev.doorOpen <= 0.001) {
          ev.doorOpen = 0;
          if (Math.abs(ev.currentY - targetY) > 0.04) {
            ev.state = 'moving';
          } else {
            ev.state = 'idle';
          }
        }
      } else if (ev.state === 'moving') {
        const diff = targetY - ev.currentY;
        const speed = 8.4; // crisp vertical glide (~0.5s per floor)
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
        ev.currentY += step;
        // Track nearest floor index for live floor indicator
        let nearestIdx = ev.currentFloor;
        let nearestD = Infinity;
        for (let f = 0; f < ev.floors.length; f++) {
          const d = Math.abs(ev.floors[f].y - ev.currentY);
          if (d < nearestD) {
            nearestD = d;
            nearestIdx = f;
          }
        }
        ev.currentFloor = nearestIdx;
        if (Math.abs(targetY - ev.currentY) <= 0.03) {
          ev.currentY = targetY;
          ev.currentFloor = ev.targetFloor;
          ev.state = 'opening';
          ev.justArrived = true;
          ev.justDoorMoved = true;
          ev.autoCloseTimer = 5.5;
        }
      } else if (ev.state === 'opening') {
        ev.doorOpen = Math.min(1, ev.doorOpen + dt * 2.6);
        if (ev.doorOpen >= 0.999) {
          ev.doorOpen = 1;
          ev.state = 'idle';
          ev.autoCloseTimer = 5.5;
        }
      } else if (ev.state === 'idle' && ev.doorOpen > 0) {
        if (ev.autoCloseTimer > 0) {
          ev.autoCloseTimer -= dt;
        } else {
          ev.doorOpen = Math.max(0, ev.doorOpen - dt * 1.6);
        }
      }

      ev.cabinGroup.position.y = ev.currentY;
      const slideX = ev.doorHalfSpan * (0.5 + ev.doorOpen * 0.92);
      ev.leftDoor.position.x = -slideX;
      ev.rightDoor.position.x = slideX;
    }
  }

  public commandElevator(ev: BuildingElevator, floorIndex: number): boolean {
    const clamped = Math.max(0, Math.min(ev.floors.length - 1, floorIndex));
    if (clamped === ev.currentFloor && ev.state === 'idle') {
      if (ev.doorOpen < 0.95) {
        ev.state = 'opening';
        ev.justDoorMoved = true;
      }
      ev.autoCloseTimer = 6.0;
      return true;
    }
    ev.targetFloor = clamped;
    if (ev.doorOpen > 0.02) {
      ev.state = 'closing';
      ev.justDoorMoved = true;
    } else {
      ev.state = 'moving';
    }
    return true;
  }

  public setLobbySafeDialAngle(rad: number, unlockedStages = 0, pulse = false): void {
    this.lobbySafeDialRad = rad;
    this.lobbySafeStageTension = unlockedStages;
    if (pulse) {
      this.lobbySafeHandlePulse = 1;
    }
  }

  public setSkyTint(color: THREE.Color, opacity: number): void {
    if (!this.cloudMat) return;
    this.cloudMat.color.copy(color);
    this.cloudMat.opacity = opacity;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.texturesToDispose.forEach((t) => t.dispose());
  }
}
