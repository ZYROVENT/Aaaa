import * as THREE from 'three';
import {
  MapMaterialStyle,
  MapObjectSpec,
  MapThemeId,
} from './mapBlueprints';
import { TextureBank } from './textures';

export interface MapMaterialBank {
  byStyle: Record<MapMaterialStyle, THREE.MeshStandardMaterial>;
  tntMat: THREE.MeshStandardMaterial;
  rackChassisMat: THREE.MeshStandardMaterial;
  rackFaceMat: THREE.MeshStandardMaterial;
  healthMat: THREE.MeshStandardMaterial;
  ammoMat: THREE.MeshStandardMaterial;
  trimWhiteMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  doorGlassMat: THREE.MeshStandardMaterial;
  spawnCtMat: THREE.MeshStandardMaterial;
  spawnTMat: THREE.MeshStandardMaterial;
  waypointMat: THREE.MeshStandardMaterial;
  siteAMat: THREE.MeshBasicMaterial;
  siteBMat: THREE.MeshBasicMaterial;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  dispose: () => void;
}

export function createMapMaterialBank(
  textures: TextureBank,
  theme: MapThemeId
): MapMaterialBank {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const reg = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const wall = reg(
    new THREE.MeshStandardMaterial({
      map: theme === 'cyber' ? textures.techWallAlbedo : textures.voxelWallAlbedo,
      roughness: theme === 'cyber' ? 0.5 : 0.88,
      metalness: theme === 'cyber' ? 0.56 : 0.04,
    })
  );
  const brick = reg(
    new THREE.MeshStandardMaterial({
      map: textures.voxelBrickAlbedo,
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  const tech_wall = reg(
    new THREE.MeshStandardMaterial({
      map: textures.techWallAlbedo,
      roughness: 0.46,
      metalness: 0.62,
    })
  );
  const crate = reg(
    new THREE.MeshStandardMaterial({
      map: textures.crateWoodAlbedo,
      roughness: 0.8,
      metalness: 0.06,
    })
  );
  const container = reg(
    new THREE.MeshStandardMaterial({
      map: textures.containerAlbedo,
      roughness: 0.56,
      metalness: 0.45,
    })
  );
  const sandbag = reg(
    new THREE.MeshStandardMaterial({
      map: textures.sandbagAlbedo,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const steel = reg(
    new THREE.MeshStandardMaterial({
      map: textures.steelDeckAlbedo,
      roughness: 0.42,
      metalness: 0.72,
    })
  );
  const door = reg(
    new THREE.MeshStandardMaterial({
      map: textures.metalDoorAlbedo,
      roughness: 0.46,
      metalness: 0.66,
    })
  );
  const hazard = reg(
    new THREE.MeshStandardMaterial({
      map: textures.hazardAlbedo,
      roughness: 0.54,
      metalness: 0.28,
    })
  );
  const dark_metal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1e2632,
      roughness: 0.34,
      metalness: 0.84,
    })
  );
  const glass = reg(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.85,
    })
  );
  const cyan_glow = reg(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    })
  );
  const amber_glow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  );
  const purple_glow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.75,
      roughness: 0.22,
    })
  );
  const emerald_glow = reg(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.7,
      roughness: 0.22,
    })
  );
  const concrete = reg(
    new THREE.MeshStandardMaterial({
      map: textures.concreteAlbedo,
      roughness: 0.88,
      metalness: 0.06,
    })
  );
  const asphalt = reg(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltAlbedo,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const red_brick = reg(
    new THREE.MeshStandardMaterial({
      map: textures.redBrickAlbedo,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const wood_plank = reg(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankAlbedo,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const rust_metal = reg(
    new THREE.MeshStandardMaterial({
      map: textures.rustMetalAlbedo,
      roughness: 0.74,
      metalness: 0.48,
    })
  );
  const carbon = reg(
    new THREE.MeshStandardMaterial({
      map: textures.carbonTileAlbedo,
      roughness: 0.44,
      metalness: 0.36,
    })
  );
  const cyber_grid = reg(
    new THREE.MeshStandardMaterial({
      map: textures.cyberGridAlbedo,
      emissive: 0x083344,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.55,
    })
  );
  const marble = reg(
    new THREE.MeshStandardMaterial({
      map: textures.marbleAlbedo,
      roughness: 0.32,
      metalness: 0.14,
    })
  );

  const tntMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.tntAlbedo,
      roughness: 0.6,
      metalness: 0.12,
    })
  );
  const rackChassisMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x111824,
      roughness: 0.35,
      metalness: 0.8,
    })
  );
  const rackFaceMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.serverRackAlbedo,
      emissive: 0x0ea5e9,
      emissiveMap: textures.serverRackAlbedo,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.6,
    })
  );
  const healthMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.5,
    })
  );
  const ammoMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.5,
    })
  );
  const trimWhiteMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.6,
    })
  );
  const leafMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4d7c2b,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const doorGlassMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.9,
    })
  );
  const spawnCtMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.8,
      roughness: 0.3,
    })
  );
  const spawnTMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.8,
      roughness: 0.3,
    })
  );
  const waypointMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.85,
      roughness: 0.3,
    })
  );
  const siteAMat = reg(
    new THREE.MeshBasicMaterial({
      map: textures.bombsiteADecal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const siteBMat = reg(
    new THREE.MeshBasicMaterial({
      map: textures.bombsiteBDecal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  return {
    byStyle: {
      wall,
      brick,
      red_brick,
      concrete,
      asphalt,
      marble,
      tech_wall,
      cyber_grid,
      carbon,
      crate,
      wood_plank,
      container,
      sandbag,
      steel,
      rust_metal,
      door,
      hazard,
      dark_metal,
      glass,
      cyan_glow,
      amber_glow,
      purple_glow,
      emerald_glow,
    },
    tntMat,
    rackChassisMat,
    rackFaceMat,
    healthMat,
    ammoMat,
    trimWhiteMat,
    leafMat,
    doorGlassMat,
    spawnCtMat,
    spawnTMat,
    waypointMat,
    siteAMat,
    siteBMat,
    geometries,
    materials,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Detailed 10-part tactical double door (replaces bare flat slabs).
 * Grounded at local y = 0 inside returned Group.
 */
export function buildDetailedDoubleDoorGroup(
  w: number,
  h: number,
  doorMat: THREE.Material,
  frameMat: THREE.Material,
  accentMat: THREE.Material,
  glassMat: THREE.Material,
  castShadow: boolean,
  trackGeo: (g: THREE.BufferGeometry) => void
): { group: THREE.Group; hitMeshes: THREE.Mesh[] } {
  const grp = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    isHit = false
  ) => {
    trackGeo(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    grp.add(m);
    if (isHit) hitMeshes.push(m);
    return m;
  };

  // 1. Grounded heavy steel threshold sill
  addPart(new THREE.BoxGeometry(w + 0.36, 0.06, 0.48), frameMat, 0, 0.03, 0);

  // 2. Left & Right structural jamb pillars
  const jambW = 0.18;
  addPart(new THREE.BoxGeometry(jambW, h, 0.42), frameMat, -w / 2 - jambW / 2 + 0.04, h / 2, 0, true);
  addPart(new THREE.BoxGeometry(jambW, h, 0.42), frameMat, w / 2 + jambW / 2 - 0.04, h / 2, 0, true);

  // 3. Overhead steel lintel / transom header + caution stripe
  const headerH = 0.36;
  addPart(new THREE.BoxGeometry(w + 0.34, headerH, 0.44), frameMat, 0, h - headerH / 2, 0, true);
  addPart(new THREE.BoxGeometry(w + 0.36, 0.09, 0.46), accentMat, 0, h - headerH - 0.03, 0);

  // 4. Dual armored door leaves
  const innerW = Math.max(1.2, w - 0.24);
  const leafW = innerW / 2 - 0.025;
  const leafH = Math.max(1.8, h - headerH - 0.08);
  const leafCY = 0.06 + leafH / 2;

  [-1, 1].forEach((side) => {
    const lx = side * (leafW / 2 + 0.025);
    // Main armored panel
    addPart(new THREE.BoxGeometry(leafW, leafH, 0.22), doorMat, lx, leafCY, 0, true);
    // Lower kickplate
    addPart(new THREE.BoxGeometry(leafW - 0.12, 0.44, 0.26), frameMat, lx, 0.28, 0);
    // Horizontal cross-beam brace
    addPart(new THREE.BoxGeometry(leafW - 0.1, 0.14, 0.27), frameMat, lx, 1.32, 0);
    // Tactical push-bar handle (both faces)
    addPart(new THREE.BoxGeometry(Math.min(0.46, leafW * 0.55), 0.07, 0.34), accentMat, lx - side * 0.14, 1.12, 0);
    // Upper armored observation slit + dark glass
    const slitY = Math.min(leafH - 0.42, 2.55);
    addPart(new THREE.BoxGeometry(Math.min(0.48, leafW * 0.58), 0.34, 0.26), frameMat, lx, slitY, 0);
    addPart(new THREE.BoxGeometry(Math.min(0.36, leafW * 0.44), 0.22, 0.28), glassMat, lx, slitY, 0);
    // Corner hinge knuckles
    addPart(new THREE.BoxGeometry(0.12, 0.28, 0.3), frameMat, side * (innerW / 2 - 0.04), 0.65, 0);
    addPart(new THREE.BoxGeometry(0.12, 0.28, 0.3), frameMat, side * (innerW / 2 - 0.04), leafH - 0.45, 0);
  });

  // 5. Central astragal seam strip
  addPart(new THREE.BoxGeometry(0.05, leafH, 0.25), frameMat, 0, leafCY, 0);

  return { group: grp, hitMeshes };
}

/**
 * Builds the 3D Group for any MapObjectSpec (used identically by MapEditor and ArenaWorld).
 */
export function buildMapObjectGroup(
  spec: MapObjectSpec,
  bank: MapMaterialBank,
  castShadow: boolean,
  showEditorMarkers: boolean
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(spec.x, spec.y, spec.z);
  grp.rotation.y = spec.rotY ?? 0;

  const trackGeo = (g: THREE.BufferGeometry) => {
    bank.geometries.push(g);
  };

  const matPrimary = bank.byStyle[spec.material ?? 'wall'];
  const matSecondary = bank.byStyle[spec.secondaryMaterial ?? 'brick'];
  const matTrim = bank.byStyle[spec.trimMaterial ?? 'hazard'];

  const addLocalBox = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  };

  switch (spec.kind) {
    case 'wall':
    case 'solid_box':
    case 'crate':
    case 'container':
    case 'sandbag':
    case 'guardrail': {
      addLocalBox(spec.w, spec.h, spec.d, matPrimary, 0, spec.h / 2, 0);
      break;
    }

    case 'archway': {
      const pillarW = 1.6;
      addLocalBox(pillarW, spec.h, spec.d, matPrimary, -spec.w / 2, spec.h / 2, 0);
      addLocalBox(pillarW, spec.h, spec.d, matPrimary, spec.w / 2, spec.h / 2, 0);
      addLocalBox(spec.w + pillarW, 1.1, spec.d + 0.1, matPrimary, 0, spec.h - 0.55, 0);
      break;
    }

    case 'double_door': {
      const { group } = buildDetailedDoubleDoorGroup(
        spec.w,
        spec.h,
        matPrimary,
        matSecondary ?? bank.byStyle.dark_metal,
        matTrim,
        bank.doorGlassMat,
        castShadow,
        trackGeo
      );
      grp.add(group);
      break;
    }

    case 'platform': {
      const topY = spec.h;
      if (spec.solidBase !== false) {
        addLocalBox(spec.w, topY, spec.d, matSecondary, 0, topY / 2, 0);
      } else {
        addLocalBox(spec.w, 0.5, spec.d, matPrimary, 0, topY - 0.25, 0);
        [-1, 1].forEach((sx) => {
          addLocalBox(
            1.2,
            Math.max(0.5, topY - 0.5),
            1.2,
            matSecondary,
            sx * (spec.w / 2 - 0.6),
            (topY - 0.5) / 2,
            0
          );
        });
      }
      addLocalBox(spec.w + 0.06, 0.18, spec.d + 0.06, matPrimary, 0, topY - 0.09, 0);
      addLocalBox(spec.w + 0.1, 0.12, spec.d + 0.1, matTrim, 0, topY - 0.2, 0);
      break;
    }

    case 'ramp': {
      const axis = spec.axis ?? 'z';
      const startY = spec.startY ?? 2.0;
      const endY = spec.endY ?? 0;
      const length = axis === 'x' ? spec.w : spec.d;
      const width = axis === 'x' ? spec.d : spec.w;
      const heightDiff = endY - startY;
      const hyp = Math.hypot(length, heightDiff);
      const angle = Math.atan2(heightDiff, length);

      const deckGeo = new THREE.BoxGeometry(axis === 'x' ? hyp : width, 0.24, axis === 'x' ? width : hyp);
      trackGeo(deckGeo);
      const deck = new THREE.Mesh(deckGeo, matPrimary);
      deck.position.set(0, (startY + endY) / 2 - 0.1, 0);
      if (axis === 'x') deck.rotation.z = angle;
      else deck.rotation.x = -angle;
      deck.castShadow = castShadow;
      deck.receiveShadow = true;
      grp.add(deck);

      const railGeo = new THREE.BoxGeometry(axis === 'x' ? hyp : 0.14, 0.16, axis === 'x' ? 0.14 : hyp);
      trackGeo(railGeo);
      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(railGeo, matTrim);
        rail.position.copy(deck.position);
        rail.position.y += 0.14;
        if (axis === 'x') {
          rail.position.z += side * (width / 2 - 0.07);
          rail.rotation.z = angle;
        } else {
          rail.position.x += side * (width / 2 - 0.07);
          rail.rotation.x = -angle;
        }
        grp.add(rail);
      });
      break;
    }

    case 'watchtower': {
      const topY = spec.h || 4.0;
      addLocalBox(spec.w, topY, spec.d, matPrimary, 0, topY / 2, 0);
      addLocalBox(spec.w + 0.06, 0.18, spec.d + 0.06, matPrimary, 0, topY - 0.09, 0);
      addLocalBox(spec.w + 0.1, 0.12, spec.d + 0.1, matTrim, 0, topY - 0.2, 0);
      addLocalBox(1.3, 1.1, 0.6, matPrimary, -2.7, topY + 0.55, 3.1);
      addLocalBox(1.3, 1.1, 0.6, matPrimary, 2.7, topY + 0.55, 3.1);
      addLocalBox(4.4, 0.9, 0.6, matPrimary, 0, topY + 0.45, -3.1);
      addLocalBox(1.6, 1.1, 1.6, matSecondary, 0, topY + 0.55, 0);
      break;
    }

    case 'server_rack': {
      const w = spec.w || 1.65;
      const h = spec.h || 2.75;
      const d = spec.d || 1.35;
      addLocalBox(w, h, d, bank.rackChassisMat, 0, h / 2, 0);
      addLocalBox(w - 0.14, h - 0.24, d + 0.04, bank.rackFaceMat, 0, h / 2, 0);
      addLocalBox(w + 0.06, 0.12, d + 0.08, bank.byStyle.cyan_glow, 0, h - 0.12, 0);
      break;
    }

    case 'reactor_core': {
      addLocalBox(spec.w, spec.h, spec.d, bank.byStyle.dark_metal, 0, spec.h / 2, 0);
      addLocalBox(spec.w + 1.6, 0.45, 0.45, bank.byStyle.cyan_glow, 0, spec.h + 0.65, 0);
      addLocalBox(0.45, 0.45, spec.d + 1.6, bank.byStyle.cyan_glow, 0, spec.h + 0.65, 0);
      break;
    }

    case 'jump_pad': {
      addLocalBox(2.2, 0.22, 2.2, bank.byStyle.dark_metal, 0, 0.11, 0);
      addLocalBox(2.4, 0.12, 2.4, matTrim, 0, 0.06, 0);
      addLocalBox(1.5, 0.14, 1.5, bank.byStyle.cyan_glow, 0, 0.24, 0);
      break;
    }

    case 'tnt': {
      // Enhanced 3D TNT crate with top corner frame, steel straps & fuse detonator cap
      addLocalBox(1.18, 1.18, 1.18, bank.tntMat, 0, 0.59, 0);
      addLocalBox(1.22, 0.08, 1.22, bank.byStyle.dark_metal, 0, 1.15, 0);
      addLocalBox(1.22, 0.08, 1.22, bank.byStyle.dark_metal, 0, 0.04, 0);
      addLocalBox(0.32, 0.14, 0.32, bank.byStyle.dark_metal, 0, 1.25, 0);
      addLocalBox(0.12, 0.16, 0.12, bank.byStyle.amber_glow, 0, 1.38, 0);
      break;
    }

    case 'barrier': {
      const w = spec.w || 3.6;
      const h = spec.h || 1.25;
      const d = spec.d || 0.95;
      addLocalBox(w, h * 0.35, d, matPrimary, 0, h * 0.175, 0);
      addLocalBox(w, h * 0.5, d * 0.68, matPrimary, 0, h * 0.6, 0);
      addLocalBox(w - 0.16, h * 0.18, d * 0.44, matPrimary, 0, h * 0.91, 0);
      addLocalBox(w + 0.04, 0.14, d * 0.72, matTrim, 0, h * 0.52, 0);
      break;
    }

    case 'pillar': {
      const w = spec.w || 1.6;
      const h = spec.h || 4.8;
      const d = spec.d || 1.6;
      addLocalBox(w + 0.36, 0.38, d + 0.36, matTrim, 0, 0.19, 0);
      addLocalBox(w, h - 0.76, d, matPrimary, 0, 0.38 + (h - 0.76) / 2, 0);
      addLocalBox(w + 0.36, 0.38, d + 0.36, matTrim, 0, h - 0.19, 0);
      break;
    }

    case 'stairs': {
      const startY = spec.startY ?? spec.h;
      const endY = spec.endY ?? 0;
      const axis = spec.axis ?? 'z';
      const steps = 8;
      const minH = Math.min(startY, endY);
      const maxH = Math.max(startY, endY);
      const span = axis === 'z' ? spec.d : spec.w;
      const width = axis === 'z' ? spec.w : spec.d;
      const stepSpan = span / steps;

      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const stepTop = Math.max(0.22, startY + (endY - startY) * t);
        const posAlong = -span / 2 + t * span;
        if (axis === 'z') {
          addLocalBox(width - 0.24, stepTop, stepSpan + 0.02, matPrimary, 0, stepTop / 2, posAlong);
        } else {
          addLocalBox(stepSpan + 0.02, stepTop, width - 0.24, matPrimary, posAlong, stepTop / 2, 0);
        }
      }
      // Side stringer trim rails
      const hyp = Math.hypot(span, maxH - minH);
      const ang = Math.atan2(endY - startY, span);
      const railGeo = new THREE.BoxGeometry(axis === 'x' ? hyp : 0.18, 0.2, axis === 'x' ? 0.18 : hyp);
      trackGeo(railGeo);
      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(railGeo, matTrim);
        rail.position.y = (startY + endY) / 2 + 0.16;
        if (axis === 'x') {
          rail.position.z = side * (width / 2 - 0.09);
          rail.rotation.z = ang;
        } else {
          rail.position.x = side * (width / 2 - 0.09);
          rail.rotation.x = -ang;
        }
        grp.add(rail);
      });
      break;
    }

    case 'bunker': {
      const w = spec.w || 6.4;
      const h = spec.h || 3.2;
      const d = spec.d || 6.4;
      const wallT = 0.55;
      // Roof & trim
      addLocalBox(w + 0.3, 0.44, d + 0.3, matSecondary, 0, h - 0.22, 0);
      addLocalBox(w + 0.38, 0.12, d + 0.38, matTrim, 0, h - 0.48, 0);
      // Side walls
      addLocalBox(wallT, h - 0.44, d, matPrimary, -w / 2 + wallT / 2, (h - 0.44) / 2, 0);
      addLocalBox(wallT, h - 0.44, d, matPrimary, w / 2 - wallT / 2, (h - 0.44) / 2, 0);
      // Front firing-slit wall (waist cover + top lintel)
      addLocalBox(w - wallT * 2, 1.25, wallT, matPrimary, 0, 0.625, d / 2 - wallT / 2);
      addLocalBox(w - wallT * 2, 0.65, wallT, matPrimary, 0, h - 0.44 - 0.325, d / 2 - wallT / 2);
      // Rear doorway piers (walkable doorway in back)
      const pierW = Math.max(0.8, w * 0.28);
      addLocalBox(pierW, h - 0.44, wallT, matPrimary, -w / 2 + pierW / 2, (h - 0.44) / 2, -d / 2 + wallT / 2);
      addLocalBox(pierW, h - 0.44, wallT, matPrimary, w / 2 - pierW / 2, (h - 0.44) / 2, -d / 2 + wallT / 2);
      break;
    }

    case 'sniper_nest': {
      const w = spec.w || 4.8;
      const h = spec.h || 4.2;
      const d = spec.d || 4.8;
      // 4 sturdy corner legs
      const legOffsets = [
        [-w / 2 + 0.32, -d / 2 + 0.32],
        [w / 2 - 0.32, -d / 2 + 0.32],
        [-w / 2 + 0.32, d / 2 - 0.32],
        [w / 2 - 0.32, d / 2 - 0.32],
      ];
      legOffsets.forEach(([lx, lz]) => {
        addLocalBox(0.55, h, 0.55, bank.byStyle.dark_metal, lx, h / 2, lz);
      });
      // Deck & trim
      addLocalBox(w, 0.36, d, matPrimary, 0, h - 0.18, 0);
      addLocalBox(w + 0.14, 0.12, d + 0.14, matTrim, 0, h - 0.38, 0);
      // Low crouch-height armored shields on 3 sides
      addLocalBox(w, 1.15, 0.28, matSecondary, 0, h + 0.575, d / 2 - 0.14);
      addLocalBox(0.28, 0.95, d - 0.3, matSecondary, -w / 2 + 0.14, h + 0.475, 0);
      addLocalBox(0.28, 0.95, d - 0.3, matSecondary, w / 2 - 0.14, h + 0.475, 0);
      break;
    }

    case 'gas_station': {
      const w = spec.w || 18;
      const h = spec.h || 5.2;
      const d = spec.d || 15;
      // Canopy roof
      addLocalBox(w, 0.45, d, matPrimary, 0, h - 0.22, 0);
      addLocalBox(w + 0.3, 0.14, d + 0.3, matTrim, 0, h - 0.48, 0);
      // 4 Support pillars
      [-w / 2 + 1.5, w / 2 - 1.5].forEach((px) => {
        [-d / 2 + 1.5, d / 2 - 1.5].forEach((pz) => {
          addLocalBox(0.65, h - 0.45, 0.65, matSecondary, px, (h - 0.45) / 2, pz);
        });
      });
      // Fuel pump islands & dispenser units
      [-w * 0.25, w * 0.25].forEach((px) => {
        addLocalBox(3.2, 0.25, 1.8, bank.byStyle.concrete, px, 0.12, 0);
        addLocalBox(1.1, 1.4, 0.9, matTrim, px, 0.95, 0);
        addLocalBox(0.6, 0.4, 0.7, bank.byStyle.glass, px, 1.25, 0);
      });
      // Mini-mart store block at back
      addLocalBox(w * 0.65, h - 0.6, 4.8, matSecondary, 0, (h - 0.6) / 2, -d / 2 + 2.6);
      addLocalBox(3.4, 2.4, 0.2, bank.byStyle.glass, 0, 1.2, -d / 2 + 0.2);
      break;
    }

    case 'heist_spot': {
      const w = spec.w || 3.2;
      const h = spec.h || 2.6;
      const d = spec.d || 3.2;
      // Stepped concrete plinth & heavy armored vault body
      addLocalBox(w + 0.35, 0.24, d + 0.35, bank.byStyle.concrete, 0, 0.12, 0);
      addLocalBox(w, h, d, matPrimary, 0, h / 2 + 0.12, 0);
      addLocalBox(w + 0.14, 0.18, d + 0.14, matTrim, 0, h + 0.2, 0);
      // Recessed vault door frame & armored steel plate
      addLocalBox(w - 0.36, h - 0.36, 0.24, matTrim, 0, h / 2 + 0.12, d / 2 + 0.04);
      addLocalBox(w - 0.64, h - 0.64, 0.26, matSecondary, 0, h / 2 + 0.12, d / 2 + 0.09);
      // Locking steel bolts & combination dial
      [-0.5, 0, 0.5].forEach((oy) => {
        addLocalBox(0.24, 0.12, 0.14, matTrim, w * 0.34, h / 2 + 0.12 + oy, d / 2 + 0.2);
      });
      const wheelGeo = new THREE.TorusGeometry(0.36, 0.055, 8, 16);
      trackGeo(wheelGeo);
      const wheel = new THREE.Mesh(wheelGeo, matTrim);
      wheel.position.set(0, h / 2 + 0.05, d / 2 + 0.26);
      grp.add(wheel);
      addLocalBox(0.68, 0.07, 0.07, matTrim, 0, h / 2 + 0.05, d / 2 + 0.26);
      addLocalBox(0.07, 0.68, 0.07, matTrim, 0, h / 2 + 0.05, d / 2 + 0.26);
      addLocalBox(0.34, 0.34, 0.12, bank.byStyle.glass, 0, h / 2 + 0.62, d / 2 + 0.22);
      // Overhead alarm beacon housing
      addLocalBox(0.55, 0.45, 0.55, matTrim, 0, h + 0.45, 0);
      break;
    }

    case 'vehicle_spawn': {
      const w = spec.w || 2.2;
      const d = spec.d || 4.4;
      addLocalBox(w, 0.08, d, bank.byStyle.concrete, 0, 0.04, 0);
      addLocalBox(w - 0.3, 0.14, 0.6, matPrimary, 0, 0.1, 0);
      break;
    }

    case 'road_strip': {
      const w = spec.w || 18;
      const h = spec.h || 0.12;
      const d = spec.d || 48;
      addLocalBox(w, h, d, matPrimary, 0, h / 2, 0);
      // Central dashed yellow / white lanes
      for (let zOff = -d / 2 + 4; zOff < d / 2 - 2; zOff += 8) {
        addLocalBox(0.5, h + 0.02, 3.2, matTrim, 0, h + 0.02, zOff);
      }
      break;
    }

    case 'barrel': {
      const w = spec.w || 1.05;
      const h = spec.h || 1.45;
      const d = spec.d || 1.05;
      const rad = Math.min(w, d) * 0.48;
      const cylGeo = new THREE.CylinderGeometry(rad, rad, h, 10);
      trackGeo(cylGeo);
      const cyl = new THREE.Mesh(cylGeo, matPrimary);
      cyl.position.y = h / 2;
      cyl.castShadow = castShadow;
      cyl.receiveShadow = true;
      grp.add(cyl);

      const bandGeo = new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, h * 0.22, 10);
      trackGeo(bandGeo);
      const band = new THREE.Mesh(bandGeo, matTrim);
      band.position.y = h * 0.56;
      grp.add(band);

      const rimGeo = new THREE.CylinderGeometry(rad * 1.05, rad * 1.05, 0.09, 10);
      trackGeo(rimGeo);
      [0.05, h - 0.05].forEach((ry) => {
        const rim = new THREE.Mesh(rimGeo, bank.byStyle.dark_metal);
        rim.position.y = ry;
        grp.add(rim);
      });
      break;
    }

    case 'vent': {
      const w = spec.w || 2.6;
      const h = spec.h || 1.4;
      const d = spec.d || 2.2;
      addLocalBox(w, h, d, matPrimary, 0, h / 2, 0);
      addLocalBox(w + 0.12, 0.14, d + 0.12, matTrim, 0, h - 0.07, 0);
      for (let i = 0; i < 3; i++) {
        addLocalBox(w * 0.72, 0.12, d + 0.08, bank.byStyle.dark_metal, 0, h * (0.28 + i * 0.22), 0);
      }
      break;
    }

    case 'generator': {
      const w = spec.w || 3.4;
      const h = spec.h || 2.1;
      const d = spec.d || 1.8;
      addLocalBox(w + 0.2, 0.24, d + 0.2, matPrimary, 0, 0.12, 0);
      addLocalBox(w, h - 0.24, d, matSecondary, 0, 0.24 + (h - 0.24) / 2, 0);
      addLocalBox(w * 0.65, 0.18, d + 0.08, matTrim, -w * 0.1, h * 0.66, 0);
      addLocalBox(0.32, 0.75, 0.32, matPrimary, w * 0.34, h + 0.35, 0);
      break;
    }

    case 'security_gate': {
      const w = spec.w || 4.4;
      const h = spec.h || 4.0;
      const d = spec.d || 0.9;
      addLocalBox(0.65, h, d, matPrimary, -w / 2 + 0.32, h / 2, 0);
      addLocalBox(0.65, h, d, matPrimary, w / 2 - 0.32, h / 2, 0);
      addLocalBox(w + 0.2, 0.56, d + 0.12, matPrimary, 0, h - 0.28, 0);
      addLocalBox(w - 0.6, 0.12, 0.12, matTrim, 0, h - 0.58, 0);
      addLocalBox(0.14, h - 0.6, 0.14, matTrim, -w / 2 + 0.68, (h - 0.6) / 2, 0);
      addLocalBox(0.14, h - 0.6, 0.14, matTrim, w / 2 - 0.68, (h - 0.6) / 2, 0);
      break;
    }

    case 'light_pole': {
      const h = spec.h || 6.0;
      addLocalBox(0.58, 0.35, 0.58, matPrimary, 0, 0.175, 0);
      addLocalBox(0.24, h, 0.24, matPrimary, 0, h / 2, 0);
      addLocalBox(0.22, 0.2, 1.35, matPrimary, 0, h - 0.12, 0.55);
      addLocalBox(0.55, 0.14, 0.72, matTrim, 0, h - 0.26, 0.95);
      break;
    }

    case 'neon_sign': {
      const w = spec.w || 4.2;
      const h = spec.h || 1.8;
      const d = spec.d || 0.35;
      addLocalBox(w + 0.24, h + 0.24, d, matPrimary, 0, h / 2 + 0.6, 0);
      addLocalBox(w - 0.1, h - 0.1, d + 0.06, matTrim, 0, h / 2 + 0.6, 0);
      addLocalBox(0.18, 0.6, 0.18, matPrimary, -w * 0.32, 0.3, 0);
      addLocalBox(0.18, 0.6, 0.18, matPrimary, w * 0.32, 0.3, 0);
      break;
    }

    case 'pickup_health': {
      addLocalBox(0.56, 0.42, 0.42, bank.trimWhiteMat, 0, 0.65, 0);
      addLocalBox(0.28, 0.09, 0.46, bank.healthMat, 0, 0.65, 0);
      addLocalBox(0.09, 0.28, 0.46, bank.healthMat, 0, 0.65, 0);
      break;
    }

    case 'pickup_ammo': {
      addLocalBox(0.54, 0.38, 0.38, bank.trimWhiteMat, 0, 0.65, 0);
      addLocalBox(0.58, 0.12, 0.42, bank.ammoMat, 0, 0.65, 0);
      break;
    }

    case 'tree': {
      addLocalBox(1.1, 6.2, 1.1, bank.byStyle.crate, 0, 3.1, 0);
      addLocalBox(4.4, 1.4, 4.4, bank.leafMat, 0, 6.4, 0);
      addLocalBox(2.8, 1.2, 2.8, bank.leafMat, 0, 7.6, 0);
      break;
    }

    case 'radar_tower': {
      addLocalBox(1.4, 11, 1.4, bank.byStyle.dark_metal, 0, 5.5, 0);
      addLocalBox(4.2, 0.8, 0.8, bank.byStyle.hazard, 0, 11.4, 0);
      break;
    }

    case 'site_a':
    case 'site_b': {
      const geo = new THREE.PlaneGeometry(4.8, 4.8);
      trackGeo(geo);
      const decal = new THREE.Mesh(geo, spec.kind === 'site_a' ? bank.siteAMat : bank.siteBMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.y = 0.03;
      grp.add(decal);
      if (showEditorMarkers) {
        const markerMat = spec.kind === 'site_a' ? bank.byStyle.cyan_glow : bank.byStyle.amber_glow;
        addLocalBox(0.35, 3.2, 0.35, markerMat, 0, 1.6, 0);
      }
      break;
    }

    case 'spawn_ct':
    case 'spawn_t': {
      if (showEditorMarkers) {
        const mat = spec.kind === 'spawn_ct' ? bank.spawnCtMat : bank.spawnTMat;
        addLocalBox(1.4, 0.12, 1.4, mat, 0, 0.06, 0);
        addLocalBox(0.55, 1.75, 0.55, mat, 0, 0.9, 0);
      }
      break;
    }

    case 'waypoint': {
      if (showEditorMarkers) {
        addLocalBox(0.5, 0.5, 0.5, bank.waypointMat, 0, 0.75, 0);
        addLocalBox(0.14, 0.7, 0.14, bank.waypointMat, 0, 0.35, 0);
      }
      break;
    }
  }

  return grp;
}
