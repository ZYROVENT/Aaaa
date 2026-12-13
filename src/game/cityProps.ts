import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DestructibleProp, DestructiblePropKind } from './arena';
import { BuildingBatcher } from './buildingBatcher';
import type { CityBuildContext } from './cityBuilder';

export interface CityMaterials {
  citySlabMat: THREE.Material;
  roadMat: THREE.Material;
  sidewalkMat: THREE.Material;
  curbMat: THREE.Material;
  parkGrassMat: THREE.Material;
  waterMat: THREE.Material;
  marbleMat: THREE.Material;
  stoneAshlarMat: THREE.Material;
  buildingConcreteMat: THREE.Material;
  brickMat: THREE.Material;
  stuccoMat: THREE.Material;
  facadeTileMat: THREE.Material;
  ceramicMat: THREE.Material;
  carpetMat: THREE.Material;
  darkMetalMat: THREE.Material;
  corrugatedMat: THREE.Material;
  rustMetalMat: THREE.Material;
  containerMat: THREE.Material;
  woodPlankMat: THREE.Material;
  crateMat: THREE.Material;
  hazardMat: THREE.Material;
  towerGlassMat: THREE.Material;
  curtainWallMat: THREE.Material;
  winLitMat: THREE.Material;
  winDarkMat: THREE.Material;
  policeBlueMat: THREE.Material;
  robberRedMat: THREE.Material;
  brassMat: THREE.Material;
  goldMat: THREE.Material;
  cyanNeonMat: THREE.Material;
  interiorLightMat: THREE.Material;
  lampGlowMat: THREE.Material;
  redLampMat: THREE.Material;
  greenLampMat: THREE.Material;
  stripeYellowMat: THREE.Material;
  stripeWhiteMat: THREE.Material;
  leafMat: THREE.Material;
  leafMat2: THREE.Material;
  bushMat: THREE.Material;
  roofMat: THREE.Material;
  awningRedMat: THREE.Material;
  awningBlueMat: THREE.Material;
  flowerMats: THREE.Material[];
}

export type SpawnDestructibleFn = (
  kind: DestructiblePropKind,
  x: number,
  z: number,
  yaw?: number,
  opts?: { skipRoadCheck?: boolean; variant?: number }
) => boolean;

export type AddColBoxFn = (
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number
) => void;

function mergePropParts(
  parts: Array<{
    geo: THREE.BufferGeometry;
    x?: number;
    y?: number;
    z?: number;
    rx?: number;
    ry?: number;
    rz?: number;
  }>
): THREE.BufferGeometry {
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3(1, 1, 1);
  const prepared: THREE.BufferGeometry[] = [];

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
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
    pos.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
    quat.setFromEuler(euler);
    mat4.compose(pos, quat, scale);
    g.applyMatrix4(mat4);
    prepared.push(g);
  }

  const merged = prepared.length === 1 ? prepared[0] : mergeGeometries(prepared, false);
  if (prepared.length > 1) {
    for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
  }
  const result = merged ?? prepared[0];
  result.computeBoundingSphere();
  return result;
}

export function createDestructiblePropSpawner(
  ctx: CityBuildContext,
  mats: CityMaterials,
  _enableShadows: boolean,
  isOnAnyRoad: (x: number, z: number, pad?: number) => boolean
): SpawnDestructibleFn {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ctx.materials.push(m);
    return m;
  };

  // Pre-merged shared geometries per prop kind: cuts draw calls by 50-70% with identical silhouettes!
  const poleBaseTmp = new THREE.CylinderGeometry(0.24, 0.3, 0.45, 7);
  const poleTallTmp = new THREE.CylinderGeometry(0.1, 0.16, 6.4, 7);
  const lampArmTmp = new THREE.BoxGeometry(1.7, 0.14, 0.16);
  const lampHousingTmp = new THREE.BoxGeometry(0.85, 0.18, 0.36);
  const streetLampMetalGeo = trackGeo(
    mergePropParts([
      { geo: poleBaseTmp, y: 0.22 },
      { geo: poleTallTmp, y: 3.3 },
      { geo: lampArmTmp, x: 0.8, y: 6.45 },
      { geo: lampHousingTmp, x: 1.55, y: 6.42 },
    ])
  );
  const lampBulbGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.1, 0.28));
  poleTallTmp.dispose();
  lampArmTmp.dispose();
  lampHousingTmp.dispose();

  const parkPedTmp = new THREE.CylinderGeometry(0.2, 0.26, 0.65, 7);
  const parkPostTmp = new THREE.CylinderGeometry(0.08, 0.13, 3.6, 7);
  const parkLampMetalGeo = trackGeo(
    mergePropParts([
      { geo: parkPedTmp, y: 0.32 },
      { geo: parkPostTmp, y: 2.25 },
    ])
  );
  const parkGlobeGeo = trackGeo(new THREE.SphereGeometry(0.28, 8, 6));
  const parkCapGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.24, 7));
  parkPedTmp.dispose();
  parkPostTmp.dispose();

  const tlMastTmp = new THREE.CylinderGeometry(0.14, 0.2, 5.8, 7);
  const tlArmTmp = new THREE.BoxGeometry(0.18, 0.18, 3.2);
  const tlBoxTmp = new THREE.BoxGeometry(0.56, 1.8, 0.48);
  const trafficLightMetalGeo = trackGeo(
    mergePropParts([
      { geo: poleBaseTmp, y: 0.22 },
      { geo: tlMastTmp, y: 3.0 },
      { geo: tlArmTmp, y: 5.7, z: 1.5 },
      { geo: tlBoxTmp, y: 5.15, z: 2.85 },
    ])
  );
  const tlLensGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 8));
  poleBaseTmp.dispose();
  tlMastTmp.dispose();
  tlArmTmp.dispose();
  tlBoxTmp.dispose();

  const hydBodyGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.2, 0.72, 8));
  const hydCapTmp = new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const hydNozTmp = new THREE.CylinderGeometry(0.075, 0.075, 0.48, 6);
  const hydMetalGeo = trackGeo(
    mergePropParts([
      { geo: hydCapTmp, y: 0.72 },
      { geo: hydNozTmp, y: 0.54, rz: Math.PI / 2 },
    ])
  );
  hydCapTmp.dispose();
  hydNozTmp.dispose();

  const binBodyGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 8));
  const binLidGeo = trackGeo(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 8));

  const benchSeatTmp = new THREE.BoxGeometry(2.1, 0.1, 0.56);
  const benchBackTmp = new THREE.BoxGeometry(2.1, 0.44, 0.09);
  const benchLegTmp = new THREE.BoxGeometry(0.12, 0.52, 0.5);
  const benchWoodGeo = trackGeo(
    mergePropParts([
      { geo: benchSeatTmp, y: 0.5 },
      { geo: benchBackTmp, y: 0.82, z: -0.25, rx: -0.14 },
    ])
  );
  const benchLegsGeo = trackGeo(
    mergePropParts([
      { geo: benchLegTmp, x: -0.82, y: 0.26 },
      { geo: benchLegTmp, x: 0.82, y: 0.26 },
    ])
  );
  benchSeatTmp.dispose();
  benchBackTmp.dispose();
  benchLegTmp.dispose();

  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 0.92, 8));
  const bollardBandGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 8));

  const signPoleGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 2.9, 6));
  const signPlateStopGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 8));
  const signPlateRectGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.55, 0.06));

  const mailLegGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.3, 0.44));
  const mailBodyTmp = new THREE.BoxGeometry(0.55, 0.92, 0.52);
  const mailTopTmp = new THREE.CylinderGeometry(0.26, 0.26, 0.55, 8, 1, false, 0, Math.PI);
  const mailBodyMergedGeo = trackGeo(
    mergePropParts([
      { geo: mailBodyTmp, y: 0.72 },
      { geo: mailTopTmp, y: 1.18, rz: Math.PI / 2 },
    ])
  );
  mailBodyTmp.dispose();
  mailTopTmp.dispose();

  const busGlassGeo = trackGeo(new THREE.BoxGeometry(4.2, 2.5, 0.14));
  const busRoofTmp = new THREE.BoxGeometry(4.8, 0.18, 1.9);
  const busPostTmp = new THREE.BoxGeometry(0.14, 2.6, 0.14);
  const busFrameMergedGeo = trackGeo(
    mergePropParts([
      { geo: busRoofTmp, y: 2.75 },
      { geo: busPostTmp, x: -2.15, y: 1.35, z: -0.75 },
      { geo: busPostTmp, x: 2.15, y: 1.35, z: -0.75 },
      { geo: busPostTmp, x: -2.15, y: 1.35, z: 0.72 },
    ])
  );
  busRoofTmp.dispose();
  busPostTmp.dispose();
  const busBenchGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.14, 0.48));
  const busSignGeo = trackGeo(new THREE.BoxGeometry(0.85, 1.4, 0.18));

  const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const hydrantRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.28 }));
  const mailBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.45, metalness: 0.35 }));
  const amberLampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  const signBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.2 }));
  const signRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.2 }));

  const hitGeoCache = new Map<string, THREE.BoxGeometry>();
  const getHitGeo = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
    let g = hitGeoCache.get(key);
    if (!g) {
      g = trackGeo(new THREE.BoxGeometry(w, h, d));
      hitGeoCache.set(key, g);
    }
    return g;
  };

  let nextId = 1;

  const freezeStaticChild = (m: THREE.Mesh): THREE.Mesh => {
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  };

  return (
    kind: DestructiblePropKind,
    x: number,
    z: number,
    yaw = 0,
    opts?: { skipRoadCheck?: boolean; variant?: number }
  ): boolean => {
    const clearance = kind === 'bus_shelter' ? 2.1 : kind === 'park_bench' ? 1.2 : 0.75;
    if (!opts?.skipRoadCheck && isOnAnyRoad(x, z, clearance)) {
      return false;
    }

    const id = nextId++;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;

    const glowMeshes: THREE.Mesh[] = [];
    let radius = 0.35;
    let height = 2.0;
    let mass = 1.0;
    let maxHp = 30;
    let hitW = 0.7;
    let hitH = 2.0;
    let hitD = 0.7;

    if (kind === 'street_lamp') {
      radius = 0.36;
      height = 6.5;
      mass = 1.15;
      maxHp = 35;
      hitW = 0.7;
      hitH = 6.5;
      hitD = 0.7;

      const metal = freezeStaticChild(new THREE.Mesh(streetLampMetalGeo, mats.darkMetalMat));
      const bulb = new THREE.Mesh(lampBulbGeo, mats.lampGlowMat);
      bulb.position.set(1.55, 6.3, 0);
      freezeStaticChild(bulb);
      glowMeshes.push(bulb);
      group.add(metal, bulb);
    } else if (kind === 'park_lamp') {
      radius = 0.32;
      height = 4.3;
      mass = 0.85;
      maxHp = 28;
      hitW = 0.65;
      hitH = 4.3;
      hitD = 0.65;

      const metal = freezeStaticChild(new THREE.Mesh(parkLampMetalGeo, mats.darkMetalMat));
      const globe = new THREE.Mesh(parkGlobeGeo, mats.lampGlowMat);
      globe.position.y = 4.15;
      freezeStaticChild(globe);
      const cap = new THREE.Mesh(parkCapGeo, mats.brassMat);
      cap.position.y = 4.44;
      freezeStaticChild(cap);
      glowMeshes.push(globe);
      group.add(metal, globe, cap);
    } else if (kind === 'traffic_light') {
      radius = 0.42;
      height = 6.0;
      mass = 1.45;
      maxHp = 45;
      hitW = 0.85;
      hitH = 6.0;
      hitD = 0.85;

      const metal = freezeStaticChild(new THREE.Mesh(trafficLightMetalGeo, mats.darkMetalMat));
      const rLens = new THREE.Mesh(tlLensGeo, mats.redLampMat);
      rLens.rotation.x = Math.PI / 2;
      rLens.position.set(0, 5.65, 3.12);
      freezeStaticChild(rLens);
      const aLens = new THREE.Mesh(tlLensGeo, amberLampMat);
      aLens.rotation.x = Math.PI / 2;
      aLens.position.set(0, 5.15, 3.12);
      freezeStaticChild(aLens);
      const gLens = new THREE.Mesh(tlLensGeo, mats.greenLampMat);
      gLens.rotation.x = Math.PI / 2;
      gLens.position.set(0, 4.65, 3.12);
      freezeStaticChild(gLens);
      glowMeshes.push(rLens, aLens, gLens);
      group.add(metal, rLens, aLens, gLens);
    } else if (kind === 'hydrant') {
      radius = 0.34;
      height = 0.92;
      mass = 0.65;
      maxHp = 22;
      hitW = 0.65;
      hitH = 0.95;
      hitD = 0.65;

      const body = new THREE.Mesh(hydBodyGeo, hydrantRedMat);
      body.position.y = 0.36;
      freezeStaticChild(body);
      const metal = freezeStaticChild(new THREE.Mesh(hydMetalGeo, mats.darkMetalMat));
      group.add(body, metal);
    } else if (kind === 'trash_bin') {
      radius = 0.4;
      height = 0.98;
      mass = 0.55;
      maxHp = 18;
      hitW = 0.72;
      hitH = 1.0;
      hitD = 0.72;

      const body = new THREE.Mesh(binBodyGeo, mats.darkMetalMat);
      body.position.y = 0.43;
      freezeStaticChild(body);
      const lid = new THREE.Mesh(binLidGeo, mats.corrugatedMat);
      lid.position.y = 0.92;
      freezeStaticChild(lid);
      group.add(body, lid);
    } else if (kind === 'park_bench') {
      radius = 0.95;
      height = 0.98;
      mass = 0.9;
      maxHp = 28;
      hitW = 2.15;
      hitH = 1.0;
      hitD = 0.75;

      const wood = freezeStaticChild(new THREE.Mesh(benchWoodGeo, mats.woodPlankMat));
      const legs = freezeStaticChild(new THREE.Mesh(benchLegsGeo, mats.darkMetalMat));
      group.add(wood, legs);
    } else if (kind === 'bollard') {
      radius = 0.28;
      height = 0.96;
      mass = 0.7;
      maxHp = 32;
      hitW = 0.5;
      hitH = 1.0;
      hitD = 0.5;

      const post = new THREE.Mesh(bollardGeo, mats.darkMetalMat);
      post.position.y = 0.46;
      freezeStaticChild(post);
      const band = new THREE.Mesh(
        bollardBandGeo,
        (opts?.variant ?? 0) % 2 === 0 ? mats.stripeYellowMat : mats.cyanNeonMat
      );
      band.position.y = 0.78;
      freezeStaticChild(band);
      glowMeshes.push(band);
      group.add(post, band);
    } else if (kind === 'signpost') {
      radius = 0.28;
      height = 3.0;
      mass = 0.6;
      maxHp = 20;
      hitW = 0.7;
      hitH = 3.0;
      hitD = 0.5;

      const pole = new THREE.Mesh(signPoleGeo, mats.darkMetalMat);
      pole.position.y = 1.45;
      freezeStaticChild(pole);
      const isStop = (opts?.variant ?? 0) % 2 === 0;
      const plate = new THREE.Mesh(
        isStop ? signPlateStopGeo : signPlateRectGeo,
        isStop ? signRedMat : signBlueMat
      );
      if (isStop) {
        plate.rotation.x = Math.PI / 2;
      }
      plate.position.set(0, 2.75, 0.06);
      freezeStaticChild(plate);
      group.add(pole, plate);
    } else if (kind === 'mailbox') {
      radius = 0.4;
      height = 1.24;
      mass = 0.7;
      maxHp = 25;
      hitW = 0.65;
      hitH = 1.25;
      hitD = 0.65;

      const leg = new THREE.Mesh(mailLegGeo, mats.darkMetalMat);
      leg.position.y = 0.15;
      freezeStaticChild(leg);
      const body = freezeStaticChild(new THREE.Mesh(mailBodyMergedGeo, mailBlueMat));
      group.add(leg, body);
    } else if (kind === 'bus_shelter') {
      radius = 1.65;
      height = 2.9;
      mass = 2.1;
      maxHp = 65;
      hitW = 4.6;
      hitH = 2.9;
      hitD = 1.9;

      const frame = freezeStaticChild(new THREE.Mesh(busFrameMergedGeo, mats.darkMetalMat));
      const backGlass = new THREE.Mesh(busGlassGeo, mats.towerGlassMat);
      backGlass.position.set(0, 1.35, -0.75);
      freezeStaticChild(backGlass);
      const bench = new THREE.Mesh(busBenchGeo, mats.woodPlankMat);
      bench.position.set(-0.4, 0.52, -0.35);
      freezeStaticChild(bench);
      const signBox = new THREE.Mesh(busSignGeo, mats.cyanNeonMat);
      signBox.position.set(2.15, 1.5, 0.1);
      freezeStaticChild(signBox);
      glowMeshes.push(signBox);
      group.add(frame, backGlass, bench, signBox);
    }

    const hitMesh = new THREE.Mesh(getHitGeo(hitW, hitH, hitD), hitMat);
    hitMesh.position.y = hitH * 0.5;
    hitMesh.userData.destructiblePropId = id;
    freezeStaticChild(hitMesh);
    group.add(hitMesh);

    group.matrixAutoUpdate = false;
    group.updateMatrix();
    ctx.group.add(group);
    ctx.raycastMeshes.push(hitMesh);

    const prop: DestructibleProp = {
      id,
      kind,
      group,
      hitMesh,
      glowMeshes,
      originPos: new THREE.Vector3(x, 0, z),
      originYaw: yaw,
      pos: new THREE.Vector3(x, 0, z),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      height,
      mass,
      hp: maxHp,
      maxHp,
      broken: false,
      settled: true,
      respawnTimer: 0,
      sprayTimer: 0,
    };
    ctx.addDestructibleProp?.(prop);
    return true;
  };
}

/**
 * 4-Block Central Park ("Parque Central · 4 Cuadras")
 * Occupies X ∈ [-140, -15], Z ∈ [+15, +112] (125m x 97m) — ZERO roads inside!
 */
export function buildFourBlockCentralPark(
  ctx: CityBuildContext,
  mats: CityMaterials,
  spawnProp: SpawnDestructibleFn,
  addColBox: AddColBoxFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ctx.materials.push(m);
    return m;
  };

  const cx = -77.5;
  const cz = 63.5;
  const parkW = 125;
  const parkD = 97;

  // Base park lawn & paved promenade walkways
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const addFlat = (x: number, z: number, w: number, d: number, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(unitPlaneGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.set(w, d, 1);
    m.receiveShadow = enableShadows;
    ctx.group.add(m);
  };

  addFlat(cx, cz, parkW, parkD, mats.parkGrassMat, 0.032);
  // Perimeter pedestrian promenade inside the stone wall
  addFlat(cx, 18.5, parkW - 2, 4.5, mats.sidewalkMat, 0.048);
  addFlat(cx, 108.5, parkW - 2, 4.5, mats.sidewalkMat, 0.048);
  addFlat(-136.5, cz, 4.5, parkD - 2, mats.sidewalkMat, 0.048);
  addFlat(-18.5, cz, 4.5, parkD - 2, mats.sidewalkMat, 0.048);
  // Main cross avenues (N-S & E-W dividing the 4 quadrants)
  addFlat(cx, cz, 7.2, parkD - 4, mats.sidewalkMat, 0.05);
  addFlat(cx, cz, parkW - 4, 7.2, mats.sidewalkMat, 0.05);

  // Central Circular Marble Plaza (-77.5, +63.5)
  const plazaDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(16.5, 32)), mats.marbleMat);
  plazaDisc.rotation.x = -Math.PI / 2;
  plazaDisc.position.set(cx, 0.056, cz);
  plazaDisc.receiveShadow = enableShadows;
  ctx.group.add(plazaDisc);

  // NW Duck Pond (-108, +38)
  const pondWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(13.2, 28)), mats.waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(-108, 0.058, 38);
  ctx.group.add(pondWater);

  // SE Basketball Court (-46, +88)
  const courtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85, metalness: 0.04 }));
  const courtKeyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85, metalness: 0.04 }));
  addFlat(-46, 88, 28, 17, courtMat, 0.052);
  addFlat(-46, 88, 26.8, 15.8, courtMat, 0.054);
  addFlat(-55.5, 88, 6.2, 5.4, courtKeyMat, 0.056);
  addFlat(-36.5, 88, 6.2, 5.4, courtKeyMat, 0.056);
  addFlat(-46, 88, 0.26, 15.8, mats.stripeWhiteMat, 0.058);
  addFlat(-46, 80.1, 26.8, 0.26, mats.stripeWhiteMat, 0.058);
  addFlat(-46, 95.9, 26.8, 0.26, mats.stripeWhiteMat, 0.058);
  addFlat(-59.4, 88, 0.26, 15.8, mats.stripeWhiteMat, 0.058);
  addFlat(-32.6, 88, 0.26, 15.8, mats.stripeWhiteMat, 0.058);

  const pb = new BuildingBatcher();

  // 1. Stone Perimeter Walls with Wide Open Pedestrian Entrances (all with colliders!)
  const wallH = 1.15;
  const wallT = 0.75;
  // North wall Z = 15.4 (gap X ∈ [-84, -71])
  pb.addBox(-112, wallH / 2, 15.4, 56, wallH, wallT, mats.stoneAshlarMat, { collider: true, raycast: true });
  pb.addBox(-43, wallH / 2, 15.4, 56, wallH, wallT, mats.stoneAshlarMat, { collider: true, raycast: true });
  // South wall Z = 111.6 (gap X ∈ [-84, -71])
  pb.addBox(-112, wallH / 2, 111.6, 56, wallH, wallT, mats.stoneAshlarMat, { collider: true, raycast: true });
  pb.addBox(-43, wallH / 2, 111.6, 56, wallH, wallT, mats.stoneAshlarMat, { collider: true, raycast: true });
  // West wall X = -139.6 (gap Z ∈ [57, 70])
  pb.addBox(-139.6, wallH / 2, 36.2, wallT, wallH, 41.6, mats.stoneAshlarMat, { collider: true, raycast: true });
  pb.addBox(-139.6, wallH / 2, 90.8, wallT, wallH, 41.6, mats.stoneAshlarMat, { collider: true, raycast: true });
  // East wall X = -15.4 (gap Z ∈ [57, 70])
  pb.addBox(-15.4, wallH / 2, 36.2, wallT, wallH, 41.6, mats.stoneAshlarMat, { collider: true, raycast: true });
  pb.addBox(-15.4, wallH / 2, 90.8, wallT, wallH, 41.6, mats.stoneAshlarMat, { collider: true, raycast: true });

  // Stone Gate Piers at all 4 Entrances
  const gatePiers: Array<[number, number]> = [
    [-84, 15.4], [-71, 15.4],
    [-84, 111.6], [-71, 111.6],
    [-139.6, 57], [-139.6, 70],
    [-15.4, 57], [-15.4, 70],
  ];
  gatePiers.forEach(([px, pz]) => {
    pb.addBox(px, 1.5, pz, 1.35, 3.0, 1.35, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
    pb.addBox(px, 3.12, pz, 1.55, 0.24, 1.55, mats.goldMat);
  });

  // 2. Central 3-Tier Grand Marble Fountain (-77.5, +63.5)
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(6.6, 7.1, 0.9, 24)), cx, 0.45, cz, mats.marbleMat, {
    raycast: true,
    castShadow: enableShadows,
  });
  addColBox(cx, 0.6, cz, 13.0, 1.2, 13.0);
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(5.8, 5.8, 0.14, 24)), cx, 0.88, cz, mats.waterMat);
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(3.4, 3.8, 0.65, 20)), cx, 1.3, cz, mats.marbleMat, { raycast: true });
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(0.95, 1.2, 3.2, 14)), cx, 2.8, cz, mats.marbleMat, { raycast: true });
  addColBox(cx, 2.8, cz, 2.2, 3.6, 2.2);
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(2.6, 2.1, 0.42, 18)), cx, 4.35, cz, mats.goldMat);
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(0.42, 0.58, 1.5, 12)), cx, 5.2, cz, mats.marbleMat);
  pb.addGeo(trackGeo(new THREE.OctahedronGeometry(0.62, 0)), cx, 6.25, cz, mats.cyanNeonMat);

  // 3. NE Quadrant: Bandstand Gazebo Pavilion (-46, +38)
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 0.45, 8)), -46, 0.22, 38, mats.marbleMat, {
    raycast: true,
    receiveShadow: enableShadows,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = -46 + Math.cos(a) * 5.8;
    const pz = 38 + Math.sin(a) * 5.8;
    pb.addBox(px, 2.45, pz, 0.55, 4.1, 0.55, mats.woodPlankMat, { collider: true, raycast: true, castShadow: enableShadows });
    pb.addBox(px, 0.6, pz, 0.85, 0.45, 0.85, mats.marbleMat);
  }
  pb.addGeo(trackGeo(new THREE.ConeGeometry(8.4, 2.8, 8)), -46, 5.9, 38, mats.roofMat, {
    raycast: true,
    castShadow: enableShadows,
  });
  pb.addGeo(trackGeo(new THREE.CylinderGeometry(8.1, 8.1, 0.35, 8)), -46, 4.55, 38, mats.darkMetalMat, {
    collider: true,
    raycast: true,
  });
  pb.addGeo(trackGeo(new THREE.SphereGeometry(0.45, 10, 8)), -46, 7.45, 38, mats.goldMat);

  // 4. NW Quadrant: Pond Rim + Walkable Arched Wooden Footbridge (-108, +38)
  pb.addGeo(trackGeo(new THREE.TorusGeometry(13.6, 0.6, 8, 28)), -108, 0.16, 38, mats.stoneAshlarMat, {
    rotX: -Math.PI / 2,
  });
  // Footbridge spanning East-West across pond
  pb.addBox(-108, 0.48, 38, 28.4, 0.26, 3.2, mats.woodPlankMat, { collider: true, raycast: true, castShadow: enableShadows });
  [-1.55, 1.55].forEach((rz) => {
    pb.addBox(-108, 1.15, 38 + rz, 28.0, 0.18, 0.16, mats.woodPlankMat, { collider: true, raycast: true });
    for (let bx = -120; bx <= -96; bx += 4) {
      pb.addBox(bx, 0.82, 38 + rz, 0.18, 0.72, 0.18, mats.darkMetalMat);
    }
  });

  // 5. SE Quadrant: Basketball Hoops + Court Bleachers (-46, +88)
  [-60.2, -31.8].forEach((hx) => {
    const dir = hx < -46 ? 1 : -1;
    pb.addBox(hx, 2.1, 88, 0.32, 4.2, 0.32, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
    pb.addBox(hx + dir * 0.75, 3.85, 88, 1.5, 0.2, 0.2, mats.darkMetalMat);
    pb.addBox(hx + dir * 1.45, 3.9, 88, 0.14, 1.25, 2.0, mats.towerGlassMat, { raycast: true });
    pb.addBox(hx + dir * 1.85, 3.45, 88, 0.65, 0.08, 0.65, mats.robberRedMat);
  });
  // Side bleachers along north edge of basketball court
  pb.addBox(-46, 0.35, 76.2, 16, 0.7, 1.6, mats.woodPlankMat, { collider: true, raycast: true });
  pb.addBox(-46, 0.85, 75.1, 16, 0.7, 1.4, mats.woodPlankMat, { collider: true, raycast: true });

  // 6. SW Quadrant: Sculpture Garden Obelisk & Raised Planters (-108, +88)
  pb.addBox(-108, 0.35, 88, 9.6, 0.7, 9.6, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  pb.addBox(-108, 0.88, 88, 6.4, 0.45, 6.4, mats.stoneAshlarMat, { collider: true, raycast: true });
  pb.addBox(-108, 3.9, 88, 2.2, 5.6, 2.2, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  pb.addGeo(trackGeo(new THREE.ConeGeometry(1.55, 2.2, 4)), -108, 7.8, 88, mats.goldMat, { rotY: Math.PI / 4 });
  // 4 Corner Raised Flower Planters around Sculpture Garden
  [[-118, 78], [-98, 78], [-118, 98], [-98, 98]].forEach(([px, pz], idx) => {
    pb.addBox(px, 0.42, pz, 4.4, 0.84, 4.4, mats.stoneAshlarMat, { collider: true, raycast: true });
    pb.addBox(px, 0.96, pz, 3.6, 0.45, 3.6, mats.flowerMats[idx % mats.flowerMats.length]);
  });

  pb.flush(ctx, 0, 0, 0);

  // 7. Park Trees (Solid trunk colliders on EVERY tree!)
  const treeCoords: Array<[number, number]> = [];
  for (let tx = -132; tx <= -23; tx += 11) {
    for (let tz = 23; tz <= 104; tz += 12) {
      // Keep main cross walks clear
      if (Math.abs(tx - cx) < 7.5 || Math.abs(tz - cz) < 7.5) continue;
      // Keep central plaza clear
      if (Math.hypot(tx - cx, tz - cz) < 20.5) continue;
      // Keep NE gazebo clear
      if (Math.hypot(tx + 46, tz - 38) < 12.5) continue;
      // Keep NW pond clear
      if (Math.hypot(tx + 108, tz - 38) < 17.5) continue;
      // Keep SE basketball court + bleachers clear
      if (tx > -64 && tx < -28 && tz > 72 && tz < 100) continue;
      // Keep SW sculpture garden clear
      if (tx > -124 && tx < -92 && tz > 73 && tz < 103) continue;
      treeCoords.push([tx, tz]);
    }
  }
  if (treeCoords.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.5, 4.6, 8));
    const canopyLowGeo = trackGeo(new THREE.DodecahedronGeometry(2.35, 0));
    const canopyTopGeo = trackGeo(new THREE.DodecahedronGeometry(1.75, 0));
    const trkIm = new THREE.InstancedMesh(trunkGeo, mats.woodPlankMat, treeCoords.length);
    const crwIm1 = new THREE.InstancedMesh(canopyLowGeo, mats.leafMat, treeCoords.length);
    const crwIm2 = new THREE.InstancedMesh(canopyTopGeo, mats.leafMat2, treeCoords.length);
    const dummy = new THREE.Object3D();
    treeCoords.forEach(([tx, tz], i) => {
      const hScale = 0.88 + ((i * 37) % 10) * 0.032;
      dummy.position.set(tx, 2.3 * hScale, tz);
      dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      trkIm.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 5.1 * hScale, tz);
      dummy.scale.set(1.05, 0.92, 1.05);
      dummy.updateMatrix();
      crwIm1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 6.7 * hScale, tz);
      dummy.scale.set(0.95, 0.9, 0.95);
      dummy.updateMatrix();
      crwIm2.setMatrixAt(i, dummy.matrix);

      // Solid trunk collider!
      addColBox(tx, 2.3, tz, 1.05, 4.6, 1.05);
    });
    trkIm.instanceMatrix.needsUpdate = true;
    crwIm1.instanceMatrix.needsUpdate = true;
    crwIm2.instanceMatrix.needsUpdate = true;
    crwIm1.castShadow = enableShadows;
    trkIm.computeBoundingSphere();
    crwIm1.computeBoundingSphere();
    crwIm2.computeBoundingSphere();
    ctx.group.add(trkIm, crwIm1, crwIm2);
  }

  // 8. Destructible Park Lamps, Benches, Trash Bins & Entrance Bollards
  // Central Plaza Ring (8 Victorian park lamps + 4 benches + 4 trash bins)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    spawnProp('park_lamp', cx + Math.cos(a) * 14.5, cz + Math.sin(a) * 14.5, -a, { skipRoadCheck: true });
    if (i % 2 === 0) {
      spawnProp('park_bench', cx + Math.cos(a) * 11.4, cz + Math.sin(a) * 11.4, -a + Math.PI / 2, {
        skipRoadCheck: true,
      });
    } else {
      spawnProp('trash_bin', cx + Math.cos(a) * 12.2, cz + Math.sin(a) * 12.2, 0, { skipRoadCheck: true });
    }
  }
  // Along Cross Walkways (park lamps + benches)
  [-124, -104, -52, -32].forEach((lx) => {
    spawnProp('park_lamp', lx, cz - 4.4, 0, { skipRoadCheck: true });
    spawnProp('park_lamp', lx, cz + 4.4, Math.PI, { skipRoadCheck: true });
    spawnProp('park_bench', lx + 4.5, cz - 4.8, 0, { skipRoadCheck: true });
  });
  [28, 44, 82, 98].forEach((lz) => {
    spawnProp('park_lamp', cx - 4.4, lz, Math.PI / 2, { skipRoadCheck: true });
    spawnProp('park_lamp', cx + 4.4, lz, -Math.PI / 2, { skipRoadCheck: true });
    spawnProp('trash_bin', cx + 4.8, lz + 4.0, 0, { skipRoadCheck: true });
  });
  // Destructible Bollards at all 4 Park Entrances
  [
    [-81, 15.4], [-74, 15.4],
    [-81, 111.6], [-74, 111.6],
    [-139.6, 60], [-139.6, 67],
    [-15.4, 60], [-15.4, 67],
  ].forEach(([bx, bz], i) => {
    spawnProp('bollard', bx, bz, 0, { skipRoadCheck: true, variant: i });
  });
}

/**
 * Upgraded Gran Comisaría Central (Flagship Police HQ)
 * Cleanly inside Block X ∈ [+15, +63], Z ∈ [-198, -136] (ZERO overlap with Main Blvd X = 0!)
 * + East Precinct Helipad Depot in Block X ∈ [+85, +132], Z ∈ [-198, -136]
 */
export function buildUpgradedPoliceHQ(
  ctx: CityBuildContext,
  mats: CityMaterials,
  spawnProp: SpawnDestructibleFn,
  addColBox: AddColBoxFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ctx.materials.push(m);
    return m;
  };
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const addFlat = (x: number, z: number, w: number, d: number, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(unitPlaneGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.set(w, d, 1);
    m.receiveShadow = enableShadows;
    ctx.group.add(m);
  };

  // Procedural high-contrast "COMISARÍA CENTRAL · POLICÍA" facade banner texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 192;
  const sctx = signCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#0c1d3d';
    sctx.fillRect(0, 0, 1024, 192);
    sctx.strokeStyle = '#38bdf8';
    sctx.lineWidth = 8;
    sctx.strokeRect(8, 8, 1008, 176);
    sctx.fillStyle = '#fbbf24';
    sctx.beginPath();
    sctx.moveTo(92, 42);
    sctx.lineTo(132, 62);
    sctx.lineTo(124, 122);
    sctx.lineTo(92, 150);
    sctx.lineTo(60, 122);
    sctx.lineTo(52, 62);
    sctx.closePath();
    sctx.fill();
    sctx.fillStyle = '#0c1d3d';
    sctx.font = 'bold 40px sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('★', 92, 98);
    sctx.fillStyle = '#f8fafc';
    sctx.font = '900 66px sans-serif';
    sctx.textAlign = 'left';
    sctx.fillText('COMISARÍA CENTRAL', 164, 82);
    sctx.fillStyle = '#38bdf8';
    sctx.font = 'bold 34px sans-serif';
    sctx.fillText('CUERPO DE POLICÍA · DISTRITO NORTE', 166, 140);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const policeSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  const origSignDispose = policeSignMat.dispose.bind(policeSignMat);
  policeSignMat.dispose = () => {
    signTex.dispose();
    origSignDispose();
  };

  // Tactical Dispatch City Map screen texture for interior wall
  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = 512;
  dispCanvas.height = 256;
  const dctx = dispCanvas.getContext('2d');
  if (dctx) {
    dctx.fillStyle = '#071324';
    dctx.fillRect(0, 0, 512, 256);
    dctx.strokeStyle = 'rgba(56,189,248,0.28)';
    dctx.lineWidth = 2;
    for (let gx = 32; gx < 512; gx += 32) {
      dctx.beginPath();
      dctx.moveTo(gx, 0);
      dctx.lineTo(gx, 256);
      dctx.stroke();
    }
    for (let gy = 32; gy < 256; gy += 32) {
      dctx.beginPath();
      dctx.moveTo(0, gy);
      dctx.lineTo(512, gy);
      dctx.stroke();
    }
    dctx.fillStyle = 'rgba(34,197,94,0.35)';
    dctx.fillRect(140, 120, 92, 68);
    dctx.fillStyle = '#38bdf8';
    dctx.fillRect(262, 24, 34, 24);
    dctx.fillStyle = '#ef4444';
    dctx.fillRect(216, 206, 34, 24);
    dctx.fillStyle = '#fbbf24';
    dctx.beginPath();
    dctx.arc(240, 110, 6, 0, Math.PI * 2);
    dctx.arc(286, 110, 6, 0, Math.PI * 2);
    dctx.fill();
    dctx.fillStyle = '#e0f2fe';
    dctx.font = 'bold 20px monospace';
    dctx.fillText('CENTRAL 911 · RADAR CIUDAD JUSTICIA', 18, 28);
  }
  const dispTex = new THREE.CanvasTexture(dispCanvas);
  dispTex.colorSpace = THREE.SRGBColorSpace;
  const dispatchWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dispTex,
      emissiveMap: dispTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.2,
    })
  );
  const origDispDispose = dispatchWallMat.dispose.bind(dispatchWallMat);
  dispatchWallMat.dispose = () => {
    dispTex.dispose();
    origDispDispose();
  };

  // Front Courtyard Asphalt & Marked Police Parking Plaza (X ∈ [16, 62], Z ∈ [-164, -136])
  addFlat(39, -150, 46, 28, mats.roadMat, 0.032);
  addFlat(39, -165.2, 46, 5.2, mats.sidewalkMat, 0.048);
  // Blue-trimmed police parking bay dividers
  for (let px = 27; px <= 57; px += 6) {
    addFlat(px, -144, 0.24, 6.4, mats.stripeWhiteMat, 0.044);
  }
  // Yellow crosswalk leading from courtyard straight into main portico
  for (let cz = -162; cz <= -156; cz += 1.4) {
    addFlat(39, cz, 5.2, 0.65, mats.stripeYellowMat, 0.046);
  }

  const ox = 39;
  const oz = -179;
  const pol = new BuildingBatcher();

  // Floor & Limestone Base Plinth (38.4m wide x 24.4m deep -> X ∈ [20, 58], Z ∈ [-191, -167])
  pol.addBox(0, 0.05, 0, 38.4, 0.1, 24.4, mats.ceramicMat, { receiveShadow: enableShadows });
  pol.addBox(0, 0.55, -12.18, 39.6, 1.1, 0.45, mats.stoneAshlarMat);
  pol.addBox(-19.18, 0.55, 0, 0.45, 1.1, 25.0, mats.stoneAshlarMat);
  pol.addBox(19.18, 0.55, 0, 0.45, 1.1, 25.0, mats.stoneAshlarMat);

  // Exterior Perimeter Walls (12.0m tall, generous 10m central front portal facing South +Z)
  pol.addBox(0, 6.0, -11.6, 38.4, 12.0, 1.0, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(-18.7, 6.0, 0, 1.0, 12.0, 23.6, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(18.7, 6.0, 0, 1.0, 12.0, 23.6, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });

  // South Front Facade with wide open 10m entry hall (local X ∈ [-5, +5]) + architectural pilasters
  pol.addBox(-12.0, 6.0, 11.6, 14.0, 12.0, 1.0, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(12.0, 6.0, 11.6, 14.0, 12.0, 1.0, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(0, 8.2, 11.6, 10.6, 7.6, 1.0, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Vertical limestone pilasters across front & side facades for crisp architectural rhythm
  [-18.2, -13.5, -8.5, 8.5, 13.5, 18.2].forEach((px) => {
    pol.addBox(px, 6.0, 12.18, 0.9, 12.0, 0.42, mats.marbleMat, { castShadow: enableShadows });
  });
  [-8, 0, 8].forEach((pz) => {
    pol.addBox(-19.28, 6.0, pz, 0.42, 12.0, 0.9, mats.marbleMat);
    pol.addBox(19.28, 6.0, pz, 0.42, 12.0, 0.9, mats.marbleMat);
  });

  // Two-tier Illuminated Glass Window Ribbons on Front & Sides
  [-13.2, 13.2].forEach((wx) => {
    pol.addBox(wx, 2.9, 12.16, 7.8, 2.7, 0.14, mats.winLitMat);
    pol.addBox(wx, 7.6, 12.16, 7.8, 2.9, 0.14, mats.curtainWallMat);
    pol.addBox(wx, 4.5, 12.22, 8.4, 0.32, 0.3, mats.policeBlueMat);
  });
  pol.addBox(-19.28, 7.5, 0, 0.14, 3.2, 16.5, mats.curtainWallMat);
  pol.addBox(19.28, 7.5, 0, 0.14, 3.2, 16.5, mats.curtainWallMat);
  pol.addBox(-19.28, 3.0, 0, 0.14, 2.4, 15.0, mats.winLitMat);
  pol.addBox(19.28, 3.0, 0, 0.14, 2.4, 15.0, mats.winLitMat);

  // Heavy Roof Cornice + Upper Precinct Floor + Command Observation Tower
  pol.addBox(0, 12.3, 0, 40.4, 1.0, 26.2, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(0, 12.95, 12.6, 40.0, 0.35, 0.4, mats.policeBlueMat);
  pol.addBox(0, 14.4, -1.8, 27.2, 3.4, 17.2, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(0, 14.5, 6.86, 22.0, 1.9, 0.16, mats.curtainWallMat);
  pol.addBox(0, 16.3, -1.8, 28.0, 0.55, 18.0, mats.darkMetalMat, { collider: true, raycast: true });

  // Elevated Glass Air/Dispatch Control Tower on West-Rear Roof (Y = 16.6..21.8)
  pol.addBox(-9.5, 18.8, -6.5, 7.2, 4.6, 7.2, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(-9.5, 19.3, -2.84, 5.8, 2.1, 0.16, mats.curtainWallMat);
  pol.addBox(-9.5, 19.3, -10.16, 5.8, 2.1, 0.16, mats.curtainWallMat);
  pol.addBox(-5.84, 19.3, -6.5, 0.16, 2.1, 5.8, mats.curtainWallMat);
  pol.addBox(-13.16, 19.3, -6.5, 0.16, 2.1, 5.8, mats.curtainWallMat);
  pol.addBox(-9.5, 21.35, -6.5, 8.2, 0.55, 8.2, mats.policeBlueMat, { collider: true, raycast: true });
  // Communications Mast & Strobe Tip
  pol.addGeo(trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 5.2, 8)), -9.5, 24.1, -6.5, mats.darkMetalMat);
  pol.addBox(-9.5, 26.8, -6.5, 0.55, 0.55, 0.55, mats.redLampMat);

  // Rooftop Helipad Pad & Yellow H Marking on East-Center Roof (Y = 16.6)
  pol.addGeo(trackGeo(new THREE.CylinderGeometry(5.6, 5.8, 0.18, 24)), 4.5, 16.68, -1.8, mats.roadMat);
  pol.addBox(2.5, 16.8, -1.8, 0.85, 0.05, 5.8, mats.stripeYellowMat);
  pol.addBox(6.5, 16.8, -1.8, 0.85, 0.05, 5.8, mats.stripeYellowMat);
  pol.addBox(4.5, 16.8, -1.8, 4.0, 0.05, 0.85, mats.stripeYellowMat);
  // Corner helipad beacons
  [
    [-0.5, -6.8], [9.5, -6.8], [-0.5, 3.2], [9.5, 3.2],
  ].forEach(([bx, bz]) => {
    pol.addBox(bx, 16.75, bz, 0.42, 0.3, 0.42, mats.cyanNeonMat);
  });

  // Grand 4-Column South Portico, Procedural Sign Banner & Red/Blue Roof Lightbar
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 10.2, 12));
  [-7.4, -4.9, 4.9, 7.4].forEach((px) => {
    pol.addGeo(colGeo, px, 5.2, 14.0, mats.marbleMat, { raycast: true, castShadow: enableShadows });
    addColBox(ox + px, 5.2, oz + 14.0, 1.18, 10.2, 1.18);
    pol.addBox(px, 0.35, 14.0, 1.48, 0.5, 1.48, mats.stoneAshlarMat);
    pol.addBox(px, 10.3, 14.0, 1.48, 0.42, 1.48, mats.goldMat);
  });
  pol.addBox(0, 11.1, 13.4, 18.6, 1.65, 3.8, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Crisp Canvas Banner "COMISARÍA CENTRAL"
  pol.addBox(0, 11.2, 15.38, 15.2, 2.1, 0.22, policeSignMat);
  // Gold Crest Emblem above portico
  pol.addGeo(trackGeo(new THREE.CylinderGeometry(1.25, 1.25, 0.28, 6)), 0, 13.4, 13.2, mats.goldMat, { rotX: Math.PI / 2 });
  // Police Lightbar on Upper Crown
  pol.addBox(-4.2, 16.85, 6.8, 4.6, 0.52, 0.72, mats.redLampMat);
  pol.addBox(4.2, 16.85, 6.8, 4.6, 0.52, 0.72, mats.cyanNeonMat);

  // Twin Entrance Planters + Flagpoles Flanking Portico (with solid colliders!)
  [-11.2, 11.2].forEach((fx) => {
    pol.addBox(fx, 0.45, 13.8, 3.2, 0.9, 1.8, mats.stoneAshlarMat, { collider: true, raycast: true });
    pol.addBox(fx, 1.1, 13.8, 2.7, 0.65, 1.35, mats.leafMat, { collider: true });
    // Flagpole + waving blue banner
    pol.addGeo(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 8.6, 8)), fx, 4.3, 15.4, mats.darkMetalMat);
    addColBox(ox + fx, 4.3, oz + 15.4, 0.4, 8.6, 0.4);
    pol.addBox(fx + 0.95, 7.7, 15.4, 1.85, 1.05, 0.08, mats.policeBlueMat);
    pol.addBox(fx + 0.95, 7.7, 15.4, 0.55, 0.55, 0.1, mats.goldMat);
  });

  // Walkable Interior — Reception & 911 Dispatch Wall Map
  pol.addBox(0, 0.58, -2.8, 10.4, 1.16, 1.5, mats.woodPlankMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(0, 1.2, -2.8, 10.7, 0.12, 1.75, mats.marbleMat);
  [-3.2, -1.0, 1.0, 3.2].forEach((mx) => {
    pol.addBox(mx, 1.58, -2.8, 0.95, 0.56, 0.12, mats.cyanNeonMat);
  });
  // Glowing Tactical City Dispatch Wall behind reception
  pol.addBox(0, 3.6, -10.95, 11.5, 4.8, 0.18, dispatchWallMat);

  // Interior East Wing: Armory Cage, Weapon Racks & Tactical Lockers
  pol.addBox(16.2, 1.3, -6.2, 1.8, 2.6, 8.4, mats.darkMetalMat, { collider: true, raycast: true });
  pol.addBox(11.6, 0.58, 2.8, 5.2, 1.16, 1.6, mats.woodPlankMat, { collider: true, raycast: true });
  pol.addBox(11.6, 1.2, 2.8, 5.4, 0.1, 1.75, mats.darkMetalMat);
  // Briefing benches
  pol.addBox(11.5, 0.45, -4.2, 4.4, 0.5, 0.9, mats.woodPlankMat, { collider: true, raycast: true });
  pol.addBox(11.5, 0.45, -1.8, 4.4, 0.5, 0.9, mats.woodPlankMat, { collider: true, raycast: true });

  // Interior West Wing: 3 Barred Holding Cells (all solid!)
  pol.addBox(-13.2, 2.2, -4.5, 10.2, 4.4, 0.38, mats.stoneAshlarMat, { collider: true, raycast: true });
  pol.addBox(-15.0, 2.2, -8.0, 0.35, 4.4, 7.0, mats.stoneAshlarMat, { collider: true, raycast: true });
  pol.addBox(-11.2, 2.2, -8.0, 0.35, 4.4, 7.0, mats.stoneAshlarMat, { collider: true, raycast: true });
  for (let bx = -17.8; bx <= -8.4; bx += 0.78) {
    pol.addBox(bx, 1.95, 2.0, 0.12, 3.9, 0.12, mats.darkMetalMat);
  }
  addColBox(ox - 13.1, 1.95, oz + 2.0, 9.8, 3.9, 0.38);
  // Cell bunks
  [-16.6, -13.1, -9.6].forEach((cx) => {
    pol.addBox(cx, 0.45, -9.8, 2.2, 0.48, 1.15, mats.darkMetalMat, { collider: true, raycast: true });
  });

  // Interior Upper Mezzanine Overlook Balcony (Y = 4.6) along Rear Wall
  pol.addBox(0, 4.5, -9.0, 34.0, 0.36, 4.4, mats.stoneAshlarMat, { collider: true, raycast: true });
  pol.addBox(0, 5.2, -6.85, 34.0, 1.05, 0.16, mats.curtainWallMat, { collider: true, raycast: true });

  // Interior Ceiling Light Strips
  [-10, 0, 10].forEach((lx) => {
    pol.addBox(lx, 11.4, -5, 4.8, 0.14, 1.0, mats.interiorLightMat);
    pol.addBox(lx, 11.4, 5, 4.8, 0.14, 1.0, mats.interiorLightMat);
  });

  // Covered Tactical Patrol Garage Wing on West side of Courtyard (local X ∈ [-21.5, -14.5], Z ∈ [+18, +36])
  pol.addBox(-18.2, 4.4, 27.0, 7.8, 0.45, 19.0, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(-21.8, 2.2, 27.0, 0.65, 4.4, 19.0, mats.stoneAshlarMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(-18.2, 4.12, 27.0, 0.4, 0.12, 16.0, mats.interiorLightMat);
  [18.5, 27.0, 35.5].forEach((gz) => {
    pol.addBox(-14.6, 2.2, gz, 0.55, 4.4, 0.55, mats.policeBlueMat, { collider: true, raycast: true });
  });

  // Courtyard Perimeter Low Walls + Security Guardhouse Booth at South Gate (Z = -137 -> local Z = +42)
  pol.addBox(-17.8, 1.35, 42.0, 8.6, 2.7, 0.85, mats.stoneAshlarMat, { collider: true, raycast: true });
  pol.addBox(17.8, 1.35, 42.0, 8.6, 2.7, 0.85, mats.stoneAshlarMat, { collider: true, raycast: true });
  // Tall Illuminated Gate Pillars flanking the wide 22m drive-through entrance
  pol.addBox(-12.6, 2.1, 42.0, 1.8, 4.2, 1.8, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(12.6, 2.1, 42.0, 1.8, 4.2, 1.8, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(-12.6, 4.35, 42.0, 2.0, 0.28, 2.0, mats.cyanNeonMat);
  pol.addBox(12.6, 4.35, 42.0, 2.0, 0.28, 2.0, mats.cyanNeonMat);
  // Security Guardhouse Booth tucked cleanly on East side of gate
  pol.addBox(16.2, 1.7, 38.8, 4.4, 3.4, 3.8, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  pol.addBox(16.2, 2.0, 40.76, 3.2, 1.3, 0.14, mats.winLitMat);
  pol.addBox(13.94, 2.0, 38.8, 0.14, 1.3, 2.8, mats.winLitMat);
  pol.addBox(16.2, 3.55, 38.8, 5.2, 0.35, 4.6, mats.darkMetalMat, { collider: true, raycast: true });
  // Raised overhead clearance arch sign above entrance (clearance 5.6m so trucks/SWAT pass freely!)
  pol.addBox(0, 6.2, 42.0, 26.8, 0.9, 0.75, mats.policeBlueMat);
  pol.addBox(0, 6.2, 42.42, 18.0, 0.5, 0.14, mats.cyanNeonMat);

  pol.flush(ctx, ox, 0, oz);

  // Rotating Radar Dish on Police HQ Command Roof
  const radarPivot = new THREE.Group();
  radarPivot.position.set(ox + 10.5, 17.8, oz - 6.8);
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 2.6, 8)), mats.darkMetalMat);
  mast.position.y = -0.6;
  const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.52, 0.38)), mats.cyanNeonMat);
  bar.position.y = 0.72;
  radarPivot.add(mast, bar);
  ctx.group.add(radarPivot);
  ctx.addAnimatedRotor?.(radarPivot);

  // Destructible Courtyard Security Bollards, Floodlights, Hydrants & Benches
  [-9.5, -6.5, 6.5, 9.5].forEach((bx, i) => {
    spawnProp('bollard', ox + bx, -163.2, 0, { skipRoadCheck: true, variant: i });
  });
  spawnProp('street_lamp', 26.2, -152, 0, { skipRoadCheck: true });
  spawnProp('street_lamp', 59.8, -152, Math.PI, { skipRoadCheck: true });
  spawnProp('hydrant', 19.5, -138.2, 0, { skipRoadCheck: true });
  spawnProp('trash_bin', 59.2, -138.2, 0, { skipRoadCheck: true });
  spawnProp('park_bench', 57.5, -162.8, Math.PI / 2, { skipRoadCheck: true });

  // East Precinct Twin Helipad & Air Support Depot (Block X ∈ [+85, +132], Z ∈ [-198, -136])
  addFlat(108, -168, 44, 54, mats.roadMat, 0.032);
  const heliBatch = new BuildingBatcher();
  [97, 119].forEach((hx) => {
    heliBatch.addBox(hx, 0.22, -168, 17.5, 0.44, 17.5, mats.darkMetalMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    heliBatch.addBox(hx - 2.6, 0.46, -168, 1.1, 0.04, 7.4, mats.stripeYellowMat);
    heliBatch.addBox(hx + 2.6, 0.46, -168, 1.1, 0.04, 7.4, mats.stripeYellowMat);
    heliBatch.addBox(hx, 0.46, -168, 5.2, 0.04, 1.1, mats.stripeYellowMat);
    // Corner pad perimeter lights
    [-7.8, 7.8].forEach((dx) => {
      [-7.8, 7.8].forEach((dz) => {
        heliBatch.addBox(hx + dx, 0.56, -168 + dz, 0.45, 0.24, 0.45, mats.cyanNeonMat);
      });
    });
  });
  // Flight Control Tower & Hangar Dispatch Booth North of Helipads
  heliBatch.addBox(108, 2.4, -189, 16.5, 4.8, 8.2, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  heliBatch.addBox(108, 2.6, -184.8, 11.4, 2.0, 0.16, mats.winLitMat);
  heliBatch.addBox(108, 5.1, -189, 17.4, 0.55, 9.0, mats.darkMetalMat, { collider: true, raycast: true });
  // Elevated Glass Air-Control Cab
  heliBatch.addBox(108, 7.2, -189, 7.6, 3.8, 5.8, mats.darkMetalMat, { collider: true, raycast: true });
  heliBatch.addBox(108, 7.4, -186.02, 6.4, 1.8, 0.16, mats.curtainWallMat);
  heliBatch.addBox(108, 9.3, -189, 8.4, 0.45, 6.6, mats.policeBlueMat);
  heliBatch.addBox(108, 9.75, -189, 2.4, 0.4, 0.4, mats.redLampMat);
  heliBatch.flush(ctx, 0, 0, 0);

  // Destructible safety bollards & lights on Helipad apron
  [88, 128].forEach((lx, i) => {
    spawnProp('street_lamp', lx, -150, i === 0 ? 0 : Math.PI, { skipRoadCheck: true });
    spawnProp('bollard', lx, -140, 0, { skipRoadCheck: true, variant: i });
  });
}

/**
 * Upgraded Gran Guarida & Taller Tuning (Criminal Safehouse)
 * Cleanly inside Block X ∈ [-63, -15], Z ∈ [+136, +198] (ZERO overlap with Main Blvd X = 0!)
 */
export function buildUpgradedGuarida(
  ctx: CityBuildContext,
  mats: CityMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const unitPlaneGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const m = new THREE.Mesh(unitPlaneGeo, mats.roadMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(-39, 0.032, 150);
  m.scale.set(46, 28, 1);
  m.receiveShadow = enableShadows;
  ctx.group.add(m);

  const ox = -39;
  const oz = 179;
  const g = new BuildingBatcher();

  // Floor & Reinforced Industrial Brick/Corrugated Shell (38m x 24m -> X ∈ [-58, -20], Z ∈ [167, 191])
  g.addBox(0, 0.05, 0, 38.4, 0.1, 24.4, mats.citySlabMat, { receiveShadow: enableShadows });
  g.addBox(0, 4.8, 11.6, 38.4, 9.6, 1.1, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(-18.7, 4.8, 0, 1.1, 9.6, 23.6, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(18.7, 4.8, 0, 1.1, 9.6, 23.6, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });

  // North Facade with Twin Wide Open Garage Bays (X ∈ [-13, -3] and X ∈ [+3, +13])
  g.addBox(-16.0, 4.8, -11.6, 6.2, 9.6, 1.1, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(0, 4.8, -11.6, 5.2, 9.6, 1.1, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(16.0, 4.8, -11.6, 6.2, 9.6, 1.1, mats.brickMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(-8.0, 7.2, -11.6, 11.2, 4.8, 1.1, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(8.0, 7.2, -11.6, 11.2, 4.8, 1.1, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Hazard Stripes & Red Neon Hideout Fascia
  g.addBox(-8.0, 4.95, -12.2, 10.8, 0.45, 0.25, mats.hazardMat);
  g.addBox(8.0, 4.95, -12.2, 10.8, 0.45, 0.25, mats.hazardMat);
  g.addBox(0, 8.2, -12.3, 26.0, 1.35, 0.35, mats.robberRedMat);
  g.addBox(0, 8.2, -12.52, 14.0, 0.55, 0.16, mats.redLampMat);

  // Heavy Roof + Rooftop Lookout Parapet
  g.addBox(0, 9.9, 0, 40.0, 1.1, 25.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(0, 11.0, -12.3, 39.6, 1.1, 0.55, mats.brickMat);
  g.addBox(-11.0, 11.6, 4.0, 5.2, 2.2, 4.2, mats.corrugatedMat);

  // Interior: Heist War-Room Table, Monitors, Tool Racks, Car-Lift Pillars & Weapon Crates
  g.addBox(0, 0.55, 4.0, 6.2, 1.1, 2.4, mats.woodPlankMat, { collider: true, raycast: true });
  g.addBox(0, 1.14, 4.0, 4.8, 0.06, 1.6, mats.cyanNeonMat);
  g.addBox(-15.5, 1.2, 7.2, 4.2, 2.4, 1.2, mats.rustMetalMat, { collider: true, raycast: true });
  g.addBox(15.5, 1.2, 7.2, 4.2, 2.4, 1.2, mats.rustMetalMat, { collider: true, raycast: true });
  // Car lift columns in west tuning bay
  [-11.0, -5.0].forEach((lx) => {
    g.addBox(lx, 1.8, 0.5, 0.45, 3.6, 0.45, mats.robberRedMat, { collider: true, raycast: true });
  });
  [-10, 0, 10].forEach((lx) => g.addBox(lx, 9.2, 0, 4.8, 0.14, 0.95, mats.interiorLightMat));

  // Staging Yard Shipping Containers neatly on flanks (inside the block!)
  g.addBox(-19.5, 1.4, -28.0, 3.2, 2.8, 10.5, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  g.addBox(19.5, 1.4, -28.0, 3.2, 2.8, 10.5, mats.robberRedMat, { collider: true, raycast: true, castShadow: enableShadows });

  g.flush(ctx, ox, 0, oz);

  // Destructible Yard Floodlights, Bollards & Hydrant
  spawnProp('street_lamp', -58.5, 150, 0, { skipRoadCheck: true });
  spawnProp('street_lamp', -19.5, 150, Math.PI, { skipRoadCheck: true });
  [-51, -27].forEach((bx, i) => {
    spawnProp('bollard', bx, 138.2, 0, { skipRoadCheck: true, variant: i });
  });
  spawnProp('hydrant', -18.2, 138.2, 0, { skipRoadCheck: true });
  spawnProp('trash_bin', -59.2, 138.2, 0, { skipRoadCheck: true });
}
