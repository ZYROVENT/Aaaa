import * as THREE from 'three';
import { BuildingBatcher } from './buildingBatcher';
import type { CityBuildContext } from './cityBuilder';
import type { AddColBoxFn, CityMaterials, SpawnDestructibleFn } from './cityProps';

import type { BatchCollider } from './buildingBatcher';

let nextBreakableWindowId = 0;
let nextJewelryCaseId = 0;

export function resetHeistCounters(): void {
  nextBreakableWindowId = 0;
  nextJewelryCaseId = 0;
}

/**
 * Spawns a real shootable, smashable, vehicle-rammable glass window pane.
 * When `withCollider` is true, its collider is automatically disabled upon shattering
 * so players and bullets can pass straight through the broken frame.
 */
export function spawnBreakableWindow(
  ctx: CityBuildContext,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  withCollider = false
): void {
  const id = nextBreakableWindowId++;
  const geo = new THREE.BoxGeometry(w, h, d);
  ctx.geometries.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.userData.breakableWindowId = id;
  ctx.group.add(mesh);
  ctx.raycastMeshes.push(mesh);

  let collider: BatchCollider | undefined;
  let origMinY: number | undefined;
  let origMaxY: number | undefined;
  if (withCollider) {
    collider = {
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y - h * 0.5,
      maxY: y + h * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
    };
    origMinY = collider.minY;
    origMaxY = collider.maxY;
    ctx.addBoxCollider?.(collider);
  }

  ctx.addBreakableWindow?.({
    id,
    pos: new THREE.Vector3(x, y, z),
    width: Math.max(w, d),
    height: h,
    mesh,
    collider,
    origMinY,
    origMaxY,
    broken: false,
    respawnTimer: 0,
  });
}

/**
 * Spawns a smashable glass jewelry/relic display case with unique ID, breakable vitrine glass,
 * and a glowing lootable gem/artifact inside.
 */
export function spawnSmashableJewelryCase(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  x: number,
  z: number,
  opts: {
    reward?: number;
    locationName?: string;
    glassY?: number;
    glassW?: number;
    glassH?: number;
    glassD?: number;
    jewelY?: number;
    jewelScale?: number;
    colorIdx?: number;
    enableShadows?: boolean;
    skipPedestal?: boolean;
    rotating?: boolean;
  } = {}
): void {
  const cid = nextJewelryCaseId++;
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };

  if (!opts.skipPedestal) {
    ctx.addSolidBox(x, 0.52, z, 2.2, 1.04, 1.3, mats.marbleMat, opts.enableShadows ?? false);
    const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.34, 0.1, 1.44)), mats.brassMat);
    rim.position.set(x, 1.04, z);
    ctx.group.add(rim);
  }

  const gw = opts.glassW ?? 2.0;
  const gh = opts.glassH ?? 0.72;
  const gd = opts.glassD ?? 1.1;
  const gy = opts.glassY ?? 1.45;
  const glassMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw, gh, gd)), mats.bankGlassMat);
  glassMesh.position.set(x, gy, z);
  glassMesh.userData.jewelryCaseId = cid;
  ctx.group.add(glassMesh);
  ctx.raycastMeshes.push(glassMesh);

  const jewelMat = (opts.colorIdx ?? cid) % 2 === 0 ? mats.cyanNeonMat : mats.goldMat;
  const jewelMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(opts.jewelScale ?? 0.28, 0)),
    jewelMat
  );
  jewelMesh.position.set(x, opts.jewelY ?? gy - 0.05, z);
  ctx.group.add(jewelMesh);
  if (opts.rotating) {
    ctx.addAnimatedRotor?.(jewelMesh);
  }

  ctx.addJewelryCase?.({
    id: cid,
    pos: new THREE.Vector3(x, 0, z),
    glassMesh,
    jewelMesh,
    glassBroken: false,
    looted: false,
    respawnTimer: 0,
    reward: opts.reward ?? 450,
    locationName: opts.locationName,
  });
}

export interface HeistBuildingMaterials extends CityMaterials {
  casinoPurpleMat: THREE.Material;
  bankStoneMat: THREE.Material;
  bankTrimMat: THREE.Material;
  bankCarpetMat: THREE.Material;
  bankGlassMat: THREE.Material;
  bankPlantMat: THREE.Material;
  bankLampMat: THREE.Material;
  bankAlarmMat: THREE.Material;
}

interface SignOptions {
  bg: string;
  bg2?: string;
  border: string;
  titleColor: string;
  subColor: string;
  accentColor: string;
  emissiveHex: number;
  emissiveIntensity?: number;
  icon?:
    | 'bank'
    | 'casino'
    | 'diamond'
    | 'vault'
    | 'market'
    | 'port'
    | 'fuel'
    | 'museum'
    | 'military'
    | 'atm'
    | 'convoy'
    | 'tech';
  width?: number;
  height?: number;
}

/**
 * Generates a crisp, high-contrast procedural facade sign CanvasTexture
 * with automatic disposal bound to the returned MeshStandardMaterial.
 */
export function makeHeistSignMat(
  ctx: CityBuildContext,
  title: string,
  subtitle: string,
  opts: SignOptions
): THREE.MeshStandardMaterial {
  const w = opts.width ?? 1024;
  const h = opts.height ?? 224;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (c) {
    const grad = c.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, opts.bg);
    grad.addColorStop(1, opts.bg2 ?? opts.bg);
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    // Subtle Art-Deco / architectural inner frame
    c.strokeStyle = opts.border;
    c.lineWidth = 10;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.strokeStyle = opts.accentColor;
    c.lineWidth = 3;
    c.strokeRect(24, 24, w - 48, h - 48);

    // Corner decorative squares
    c.fillStyle = opts.accentColor;
    const sq = 16;
    c.fillRect(16, 16, sq, sq);
    c.fillRect(w - 16 - sq, 16, sq, sq);
    c.fillRect(16, h - 16 - sq, sq, sq);
    c.fillRect(w - 16 - sq, h - 16 - sq, sq, sq);

    // Emblem on left
    const ex = 108;
    const ey = h * 0.5;
    c.save();
    c.fillStyle = opts.accentColor;
    c.strokeStyle = opts.accentColor;
    c.lineWidth = 6;
    if (opts.icon === 'diamond') {
      c.beginPath();
      c.moveTo(ex, ey - 52);
      c.lineTo(ex + 46, ey - 10);
      c.lineTo(ex, ey + 52);
      c.lineTo(ex - 46, ey - 10);
      c.closePath();
      c.fill();
      c.strokeStyle = opts.bg;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(ex - 42, ey - 10);
      c.lineTo(ex + 42, ey - 10);
      c.moveTo(ex, ey - 50);
      c.lineTo(ex - 16, ey - 10);
      c.lineTo(ex, ey + 50);
      c.lineTo(ex + 16, ey - 10);
      c.closePath();
      c.stroke();
    } else if (opts.icon === 'casino') {
      // Gold star + spade diamond burst
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 52 : 24;
        const px = ex + Math.cos(a) * r;
        const py = ey + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      c.fillStyle = opts.bg;
      c.font = '900 40px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('$', ex, ey + 2);
    } else if (opts.icon === 'bank' || opts.icon === 'museum') {
      // Classical pediment + columns glyph
      c.beginPath();
      c.moveTo(ex - 46, ey - 18);
      c.lineTo(ex, ey - 50);
      c.lineTo(ex + 46, ey - 18);
      c.closePath();
      c.fill();
      c.fillRect(ex - 46, ey + 34, 92, 12);
      [-30, -10, 10, 30].forEach((ox) => {
        c.fillRect(ex + ox - 5, ey - 14, 10, 46);
      });
    } else if (opts.icon === 'vault') {
      c.beginPath();
      c.arc(ex, ey, 46, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(ex, ey, 14, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        c.beginPath();
        c.moveTo(ex + Math.cos(a) * 14, ey + Math.sin(a) * 14);
        c.lineTo(ex + Math.cos(a) * 40, ey + Math.sin(a) * 40);
        c.stroke();
      }
    } else if (opts.icon === 'market') {
      c.fillRect(ex - 42, ey - 20, 84, 52);
      c.fillStyle = opts.bg;
      c.font = '900 36px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('24H', ex, ey + 8);
      c.fillStyle = opts.accentColor;
      c.beginPath();
      c.arc(ex, ey - 20, 26, Math.PI, 0);
      c.stroke();
    } else if (opts.icon === 'port') {
      // Maritime anchor / container emblem
      c.strokeRect(ex - 44, ey - 30, 88, 60);
      for (let rx = -28; rx <= 28; rx += 14) {
        c.beginPath();
        c.moveTo(ex + rx, ey - 26);
        c.lineTo(ex + rx, ey + 26);
        c.stroke();
      }
    } else if (opts.icon === 'fuel') {
      c.fillRect(ex - 30, ey - 42, 48, 84);
      c.fillStyle = opts.bg;
      c.fillRect(ex - 20, ey - 30, 28, 24);
      c.strokeStyle = opts.accentColor;
      c.beginPath();
      c.moveTo(ex + 18, ey - 24);
      c.lineTo(ex + 36, ey - 12);
      c.lineTo(ex + 36, ey + 28);
      c.lineTo(ex + 24, ey + 28);
      c.stroke();
    } else if (opts.icon === 'military') {
      // Tactical 5-point military star inside armored chevron ring
      c.beginPath();
      c.arc(ex, ey, 48, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? 38 : 16;
        const px = ex + Math.cos(a) * r;
        const py = ey + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    } else if (opts.icon === 'atm') {
      c.strokeRect(ex - 42, ey - 32, 84, 64);
      c.fillRect(ex - 42, ey - 16, 84, 14);
      c.font = '900 32px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('ATM', ex, ey + 14);
    } else if (opts.icon === 'convoy') {
      c.beginPath();
      c.moveTo(ex, ey - 48);
      c.lineTo(ex + 42, ey - 28);
      c.lineTo(ex + 36, ey + 20);
      c.lineTo(ex, ey + 50);
      c.lineTo(ex - 36, ey + 20);
      c.lineTo(ex - 42, ey - 28);
      c.closePath();
      c.stroke();
      c.font = '900 44px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('$', ex, ey + 4);
    } else if (opts.icon === 'tech') {
      // Pharmacy cross + glowing microchip outline
      c.fillRect(ex - 14, ey - 42, 28, 84);
      c.fillRect(ex - 42, ey - 14, 84, 28);
      c.strokeStyle = opts.titleColor;
      c.lineWidth = 4;
      c.strokeRect(ex - 48, ey - 48, 96, 96);
    }
    c.restore();

    // Title & Subtitle
    const textX = opts.icon ? 184 : w * 0.5;
    c.textAlign = opts.icon ? 'left' : 'center';
    c.textBaseline = 'middle';
    c.fillStyle = opts.titleColor;
    c.font = '900 72px sans-serif';
    c.fillText(title, textX, h * 0.41);

    c.fillStyle = opts.subColor;
    c.font = '700 34px sans-serif';
    c.fillText(subtitle, textX, h * 0.74);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(opts.emissiveHex),
    emissiveIntensity: opts.emissiveIntensity ?? 0.55,
    roughness: 0.3,
    metalness: 0.22,
  });
  const origDispose = mat.dispose.bind(mat);
  mat.dispose = () => {
    tex.dispose();
    origDispose();
  };
  ctx.materials.push(mat);
  return mat;
}

/**
 * Generates an illuminated fuel price totem board CanvasTexture for gas stations.
 */
function makeFuelTotemMat(
  ctx: CityBuildContext,
  brand: string,
  accentHex: string,
  emissiveHex: number
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext('2d');
  if (c) {
    c.fillStyle = '#0a0f1c';
    c.fillRect(0, 0, 256, 512);
    c.strokeStyle = accentHex;
    c.lineWidth = 10;
    c.strokeRect(8, 8, 240, 496);

    c.fillStyle = accentHex;
    c.fillRect(18, 20, 220, 88);
    c.fillStyle = '#090d16';
    c.font = '900 42px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(brand, 128, 66);

    const grades: Array<[string, string, string]> = [
      ['REGULAR', '3.49', '#22c55e'],
      ['SUPER 98', '3.89', '#fbbf24'],
      ['DIESEL', '4.19', '#38bdf8'],
    ];
    grades.forEach(([label, price, col], idx) => {
      const y = 136 + idx * 112;
      c.fillStyle = '#111827';
      c.fillRect(22, y, 212, 92);
      c.fillStyle = '#94a3b8';
      c.font = '700 20px sans-serif';
      c.textAlign = 'left';
      c.fillText(label, 34, y + 26);
      c.fillStyle = col;
      c.font = '900 48px monospace';
      c.textAlign = 'right';
      c.fillText(`$${price}`, 222, y + 66);
    });

    c.fillStyle = '#e2e8f0';
    c.font = '700 22px sans-serif';
    c.textAlign = 'center';
    c.fillText('OPEN 24/7', 128, 482);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.15,
  });
  const origDispose = mat.dispose.bind(mat);
  mat.dispose = () => {
    tex.dispose();
    origDispose();
  };
  ctx.materials.push(mat);
  return mat;
}

/**
 * Builds an upgraded, batched heist objective prop (Armored Vault Safe or POS Cash Register)
 * replacing the basic boxy placeholder inside registerHeistSpot.
 */
export function buildHeistSpotProp(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  x: number,
  baseY: number,
  z: number,
  visual: 'safe' | 'register' | 'atm' | 'military' | 'convoy' | 'none',
  enableShadows: boolean
): void {
  if (visual === 'none') return;
  const b = new BuildingBatcher();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };

  if (visual === 'atm') {
    // Illuminated Street ATM Kiosk Booth with security canopy, cyan screen, keypad & cash dispenser
    b.addBox(0, 0.1, -1.65, 2.2, 0.2, 1.5, mats.stoneAshlarMat, { collider: true, raycast: true });
    b.addBox(0, 1.35, -1.7, 1.48, 2.42, 1.02, mats.darkMetalMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    // Side privacy wings & top illuminated ATM canopy
    b.addBox(-0.82, 1.45, -1.48, 0.14, 2.3, 1.25, mats.policeBlueMat);
    b.addBox(0.82, 1.45, -1.48, 0.14, 2.3, 1.25, mats.policeBlueMat);
    b.addBox(0, 2.66, -1.52, 1.88, 0.36, 1.48, mats.darkMetalMat, { collider: true, raycast: true });
    b.addBox(0, 2.68, -0.76, 1.66, 0.24, 0.08, mats.greenLampMat);
    // Glowing screen, card slot, steel keypad & cash slot
    b.addBox(0, 1.8, -1.16, 0.92, 0.62, 0.08, mats.cyanNeonMat);
    b.addBox(0.56, 1.68, -1.16, 0.14, 0.24, 0.08, mats.greenLampMat);
    b.addBox(-0.1, 1.24, -1.12, 0.62, 0.14, 0.26, mats.ceramicMat, { rotX: 0.25 });
    b.addBox(0, 0.96, -1.16, 0.72, 0.16, 0.08, mats.brassMat);
    b.addBox(0, 0.45, -1.16, 1.28, 0.56, 0.08, mats.policeBlueMat);
  } else if (visual === 'military') {
    // Fortified Military Warhead & Classified Arsenal Vault Console
    b.addBox(0, 0.14, -2.5, 3.6, 0.28, 2.2, mats.darkMetalMat, { collider: true, raycast: true });
    b.addBox(0, 0.2, -1.42, 3.65, 0.16, 0.12, mats.hazardMat);
    b.addBox(0, 1.45, -2.55, 3.2, 2.35, 1.75, mats.containerMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    // Heavy steel ribs & armored top shield
    [-1.45, 0, 1.45].forEach((rx) => {
      b.addBox(rx, 1.45, -1.65, 0.22, 2.38, 0.18, mats.darkMetalMat);
    });
    b.addBox(0, 2.72, -2.55, 3.4, 0.22, 1.95, mats.hazardMat);
    // Illuminated tactical warhead cylinder core visible in central window + keypad + red alert bar
    b.addBox(0, 1.55, -1.64, 1.25, 1.45, 0.1, mats.darkMetalMat);
    b.addGeo(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.15, 12)),
      0,
      1.55,
      -1.56,
      mats.redLampMat
    );
    b.addBox(-0.85, 1.55, -1.62, 0.58, 0.44, 0.08, mats.cyanNeonMat);
    b.addBox(0.85, 1.55, -1.62, 0.58, 0.44, 0.08, mats.greenLampMat);
    b.addBox(0, 2.48, -1.6, 1.8, 0.14, 0.1, mats.redLampMat);
  } else if (visual === 'convoy') {
    // Spilled Gold Bullion Pallets & Armored Cash Crates behind Open Bank Convoy Van
    b.addBox(0, 0.1, -1.9, 2.6, 0.2, 1.8, mats.woodPlankMat, { collider: true, raycast: true });
    b.addBox(-0.55, 0.44, -1.9, 1.1, 0.48, 1.15, mats.goldMat, { collider: true, raycast: true });
    b.addBox(-0.55, 0.82, -1.9, 0.78, 0.28, 0.84, mats.goldMat);
    b.addBox(0.62, 0.48, -1.85, 0.96, 0.56, 1.05, mats.greenLampMat, { collider: true, raycast: true });
    b.addBox(0.62, 0.86, -1.85, 0.72, 0.22, 0.76, mats.darkMetalMat);
    // Open steel security chest lid + scattered gold bars
    b.addBox(0, 0.42, -0.78, 0.9, 0.36, 0.58, mats.darkMetalMat);
    b.addBox(0, 0.62, -0.78, 0.74, 0.14, 0.42, mats.goldMat);
  } else if (visual === 'register') {
    // Detailed Checkout Counter + Angled POS Terminal + Cash Drawer + Card Reader
    b.addBox(0, 0.52, -1.5, 3.0, 1.04, 1.24, mats.woodPlankMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    b.addBox(0, 0.12, -0.86, 3.04, 0.24, 0.1, mats.darkMetalMat);
    b.addBox(0, 1.09, -1.5, 3.16, 0.12, 1.42, mats.marbleMat);
    // Cash drawer base + handle
    b.addBox(0, 1.26, -1.48, 0.92, 0.2, 0.72, mats.darkMetalMat);
    b.addBox(0, 1.26, -1.1, 0.34, 0.06, 0.06, mats.goldMat);
    // Angled POS monitor stand & glowing screen
    b.addBox(0, 1.48, -1.56, 0.18, 0.26, 0.18, mats.darkMetalMat);
    b.addBox(0, 1.66, -1.5, 0.68, 0.42, 0.1, mats.darkMetalMat, { rotX: -0.22 });
    b.addBox(0, 1.66, -1.44, 0.58, 0.34, 0.04, mats.cyanNeonMat, { rotX: -0.22 });
    // Receipt printer + card terminal + impulse snack rack
    b.addBox(0.68, 1.28, -1.46, 0.32, 0.24, 0.34, mats.ceramicMat);
    b.addBox(-0.68, 1.24, -1.32, 0.24, 0.14, 0.3, mats.darkMetalMat, { rotX: 0.25 });
    b.addBox(-0.68, 1.32, -1.28, 0.16, 0.08, 0.12, mats.greenLampMat, { rotX: 0.25 });
    // Mini customer price display pole
    b.addBox(1.05, 1.48, -1.62, 0.07, 0.68, 0.07, mats.darkMetalMat);
    b.addBox(1.05, 1.84, -1.62, 0.46, 0.2, 0.14, mats.darkMetalMat);
    b.addBox(1.05, 1.84, -1.54, 0.38, 0.12, 0.04, mats.goldMat);
  } else {
    // Detailed Armored Vault Safe with stepped steel frame, bolts, dial, 3-spoke brass wheel & status LED
    b.addBox(0, 0.12, -2.5, 2.7, 0.24, 1.9, mats.stoneAshlarMat, { collider: true, raycast: true });
    b.addBox(0, 1.32, -2.5, 2.45, 2.2, 1.65, mats.darkMetalMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    // Heavy chamfered top crown & corner armor plates
    b.addBox(0, 2.48, -2.5, 2.58, 0.16, 1.78, mats.brassMat);
    [-1.18, 1.18].forEach((sx) => {
      b.addBox(sx, 1.32, -1.66, 0.18, 2.22, 0.16, mats.brassMat);
    });
    // Armored door recessed panel + gold trim border
    b.addBox(0, 1.32, -1.64, 1.86, 1.82, 0.14, mats.goldMat);
    b.addBox(0, 1.32, -1.56, 1.62, 1.58, 0.12, mats.darkMetalMat);
    // Heavy steel hinges on left side
    [-0.52, 0.52].forEach((hy) => {
      b.addGeo(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8)), -0.94, 1.32 + hy, -1.58, mats.brassMat);
    });
    // Locking steel bolts visible on right side
    [-0.45, 0, 0.45].forEach((by) => {
      b.addGeo(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8)),
        0.86,
        1.32 + by,
        -1.56,
        mats.goldMat,
        { rotZ: Math.PI / 2 }
      );
    });
    // Combination dial & 3-spoke brass vault wheel
    b.addGeo(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 14)),
      0,
      1.74,
      -1.46,
      mats.brassMat,
      { rotX: Math.PI / 2 }
    );
    b.addGeo(
      trackGeo(new THREE.TorusGeometry(0.36, 0.045, 8, 16)),
      0,
      1.18,
      -1.44,
      mats.goldMat
    );
    b.addGeo(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10)),
      0,
      1.18,
      -1.46,
      mats.brassMat,
      { rotX: Math.PI / 2 }
    );
    for (let s = 0; s < 3; s++) {
      b.addBox(0, 1.18, -1.44, 0.66, 0.055, 0.055, mats.goldMat, { rotZ: (s * Math.PI) / 3 });
    }
    // Electronic keypad & glowing green/red status bar
    b.addBox(0.56, 1.72, -1.48, 0.24, 0.32, 0.08, mats.ceramicMat);
    b.addBox(0.56, 1.94, -1.48, 0.2, 0.07, 0.06, mats.redLampMat);
  }

  b.flush(ctx, x, baseY, z);
}

/**
 * Adds extra neoclassical architectural details, facade signage, ATMs, teller monitors,
 * and underground vault gold/cash props to Banco Central (-44, -28).
 */
export function buildUpgradedBankExtras(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  bankMainBatch: BuildingBatcher,
  bankVaultBatch: BuildingBatcher,
  vaultY: number
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };

  // Crisp engraved "BANCO CENTRAL" facade plaque mounted on East Portico entablature
  const bankSignMat = makeHeistSignMat(ctx, 'BANCO CENTRAL', 'RESERVA NACIONAL · BÓVEDA', {
    bg: '#1c1917',
    bg2: '#292524',
    border: '#eab308',
    titleColor: '#fef08a',
    subColor: '#d6d3d1',
    accentColor: '#facc15',
    emissiveHex: 0xfde047,
    emissiveIntensity: 0.38,
    icon: 'bank',
  });
  bankMainBatch.addBox(-29.18, 7.3, -28, 0.12, 1.5, 9.6, bankSignMat);

  // Monumental Pediment Clock Medallion on East Portico crown
  bankMainBatch.addGeo(
    trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.28, 20)),
    -29.02,
    11.45,
    -28,
    mats.goldMat,
    { rotZ: Math.PI / 2 }
  );
  bankMainBatch.addGeo(
    trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.32, 20)),
    -28.98,
    11.45,
    -28,
    mats.ceramicMat,
    { rotZ: Math.PI / 2 }
  );
  bankMainBatch.addBox(-28.8, 11.72, -28, 0.06, 0.56, 0.07, mats.darkMetalMat);
  bankMainBatch.addBox(-28.8, 11.45, -27.76, 0.06, 0.07, 0.44, mats.darkMetalMat);

  // Decorative rooftop dome ribs (gold meridian bands)
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 6;
    bankMainBatch.addGeo(
      trackGeo(new THREE.TorusGeometry(5.96, 0.11, 6, 20, Math.PI)),
      -44,
      12.6,
      -28,
      mats.goldMat,
      { rotY: angle }
    );
  }

  // Row of 3 glowing ATM machines along North interior wall (clear of North side door at X=-37.5)
  [-45.2, -43.2, -41.2].forEach((ax) => {
    bankMainBatch.addBox(ax, 1.15, -39.75, 1.25, 2.3, 0.82, mats.darkMetalMat, { collider: true, raycast: true });
    bankMainBatch.addBox(ax, 1.62, -39.32, 0.84, 0.58, 0.06, mats.cyanNeonMat);
    bankMainBatch.addBox(ax, 1.08, -39.3, 0.72, 0.14, 0.26, mats.brassMat);
    bankMainBatch.addBox(ax, 2.36, -39.75, 1.32, 0.18, 0.88, mats.goldMat);
  });

  // Teller computer monitors & brass desk lamps behind both West teller counters
  [-36.2, -34.2, -32.2, -23.8, -21.8, -19.8].forEach((tz) => {
    bankMainBatch.addBox(-54.45, 1.56, tz, 0.1, 0.36, 0.54, mats.darkMetalMat);
    bankMainBatch.addBox(-54.39, 1.56, tz, 0.04, 0.28, 0.44, mats.cyanNeonMat);
    bankMainBatch.addBox(-54.15, 1.48, tz + 0.55, 0.22, 0.24, 0.22, mats.goldMat);
  });

  // Grand multi-tier crystal chandelier below main lobby gold frame
  bankMainBatch.addGeo(
    trackGeo(new THREE.TorusGeometry(1.9, 0.08, 8, 20)),
    -43,
    8.35,
    -28,
    mats.goldMat,
    { rotX: Math.PI / 2 }
  );
  bankMainBatch.addGeo(
    trackGeo(new THREE.TorusGeometry(1.15, 0.07, 8, 16)),
    -43,
    7.82,
    -28,
    mats.goldMat,
    { rotX: Math.PI / 2 }
  );
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    bankMainBatch.addGeo(bulbGeo, -43 + Math.cos(a) * 1.9, 8.2, -28 + Math.sin(a) * 1.9, mats.bankLampMat);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    bankMainBatch.addGeo(bulbGeo, -43 + Math.cos(a) * 1.15, 7.68, -28 + Math.sin(a) * 1.15, mats.bankLampMat);
  }

  // Underground Vault enhancements: steel armor ribs, gold bullion pallet stacks & cash trolley
  [-33.2, -30.6, -25.4, -22.8].forEach((vz) => {
    bankVaultBatch.addBox(-56.25, vaultY + 2.0, vz, 0.24, 3.9, 0.24, mats.darkMetalMat);
  });
  // Armored arch frame around circular vault entrance + laser security sensors
  bankVaultBatch.addBox(-47.05, vaultY + 3.45, -28, 0.3, 0.34, 4.1, mats.goldMat);
  bankVaultBatch.addBox(-47.05, vaultY + 3.25, -28, 0.12, 0.08, 3.6, mats.bankAlarmMat);
  // Extra wooden pallet + gleaming gold pyramids inside vault corners (leaving central heist circle clear)
  [
    [-54.4, -26.2],
    [-54.4, -29.8],
    [-50.4, -23.2],
    [-50.4, -32.8],
  ].forEach(([px, pz]) => {
    bankVaultBatch.addBox(px, vaultY + 0.1, pz, 1.5, 0.2, 1.3, mats.woodPlankMat);
    bankVaultBatch.addBox(px, vaultY + 0.38, pz, 1.25, 0.36, 1.0, mats.goldMat);
    bankVaultBatch.addBox(px, vaultY + 0.68, pz, 0.95, 0.26, 0.76, mats.goldMat);
    bankVaultBatch.addBox(px, vaultY + 0.9, pz, 0.62, 0.2, 0.48, mats.brassMat);
  });
  // Cash bundle trolley beside guard control desk
  bankVaultBatch.addBox(-36.2, vaultY + 0.35, -31.8, 1.1, 0.12, 1.6, mats.darkMetalMat);
  bankVaultBatch.addBox(-36.2, vaultY + 0.62, -31.8, 0.82, 0.44, 1.2, mats.greenLampMat);
  bankVaultBatch.addBox(-36.2, vaultY + 0.88, -31.8, 0.55, 0.18, 0.85, mats.goldMat);
}

/**
 * HEIST 2: CASINO DORADO (-112, -28) — Grand Art-Deco Palace & VIP Gaming Floor
 */
export function buildUpgradedCasino(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'CASINO DORADO', 'GRAN SALÓN VIP · RULETA & PÓKER', {
    bg: '#2e1065',
    bg2: '#581c87',
    border: '#fbbf24',
    titleColor: '#fef08a',
    subColor: '#f5d0fe',
    accentColor: '#f59e0b',
    emissiveHex: 0xf59e0b,
    emissiveIntensity: 0.72,
    icon: 'casino',
  });

  const cas = new BuildingBatcher();
  // Luxury carpet floor + marble perimeter inlay
  cas.addBox(0, 0.04, 0, 26.2, 0.08, 25.4, mats.marbleMat, { receiveShadow: enableShadows });
  cas.addBox(0, 0.085, 0, 23.2, 0.03, 21.8, mats.bankCarpetMat);
  cas.addBox(0, 0.105, 0, 17.5, 0.02, 15.2, mats.carpetMat);
  // Gold floor border runner from east entrance to central vault
  cas.addBox(6.8, 0.115, 0, 12.0, 0.02, 4.4, mats.bankCarpetMat);
  cas.addBox(6.8, 0.125, -2.25, 12.0, 0.02, 0.16, mats.goldMat);
  cas.addBox(6.8, 0.125, 2.25, 12.0, 0.02, 0.16, mats.goldMat);

  // Exterior Art-Deco Walls (West, North, South, East with wide 6m VIP entrance)
  cas.addBox(-13, 5.5, 0, 1.6, 11.0, 26.8, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(0, 5.5, -13, 27.6, 11.0, 1.6, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(0, 5.5, 13, 27.6, 11.0, 1.6, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(13, 5.5, -8.2, 1.3, 11.0, 10.6, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(13, 5.5, 8.2, 1.3, 11.0, 10.6, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(13, 7.6, 0, 1.3, 6.8, 5.8, mats.casinoPurpleMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Stone base plinth wrap around exterior
  cas.addBox(-13.88, 0.6, 0, 0.28, 1.2, 27.4, mats.darkMetalMat);
  cas.addBox(0, 0.6, -13.88, 28.0, 1.2, 0.28, mats.darkMetalMat);
  cas.addBox(0, 0.6, 13.88, 28.0, 1.2, 0.28, mats.darkMetalMat);
  cas.addBox(13.72, 0.6, -8.2, 0.26, 1.2, 10.6, mats.darkMetalMat);
  cas.addBox(13.72, 0.6, 8.2, 0.26, 1.2, 10.6, mats.darkMetalMat);

  // Fluted Art-Deco vertical gold pilasters & horizontal neon friezes on all 4 facades
  [
    [-13.85, -13.5],
    [-13.85, -6.5],
    [-13.85, 0],
    [-13.85, 6.5],
    [-13.85, 13.5],
    [13.65, -13.5],
    [13.65, -3.15],
    [13.65, 3.15],
    [13.65, 13.5],
  ].forEach(([px, pz]) => {
    cas.addBox(px, 5.8, pz, 0.72, 11.6, 0.72, mats.brassMat, { collider: true, raycast: true });
    cas.addBox(px, 11.9, pz, 0.92, 0.65, 0.92, mats.goldMat);
  });
  [-7.0, 0, 7.0].forEach((px) => {
    [-13.85, 13.85].forEach((pz) => {
      cas.addBox(px, 5.8, pz, 0.72, 11.6, 0.72, mats.brassMat);
      cas.addBox(px, 11.9, pz, 0.92, 0.65, 0.92, mats.goldMat);
    });
  });

  // Illuminated recessed Art-Deco window bays (East ground panes spawned as breakable windows!)
  [-8.2, 8.2].forEach((wz) => {
    cas.addBox(13.75, 2.7, wz, 0.14, 3.4, 0.18, mats.goldMat);
    cas.addBox(13.75, 4.45, wz, 0.3, 0.2, 6.8, mats.goldMat);
    cas.addBox(13.7, 7.1, wz, 0.16, 2.4, 6.4, mats.cyanNeonMat);
  });
  [-7.5, 0, 7.5].forEach((wx) => {
    [-13.85, 13.85].forEach((wz) => {
      cas.addBox(wx, 5.5, wz, 4.6, 6.2, 0.16, mats.winLitMat);
      cas.addBox(wx, 5.5, wz, 0.18, 6.2, 0.26, mats.goldMat);
      cas.addBox(wx, 8.75, wz, 5.0, 0.22, 0.34, mats.goldMat);
    });
  });

  // Grand Tiered Art-Deco VIP Marquee Canopy + Gold Columns + Red Carpet
  cas.addBox(15.6, 0.06, 0, 4.8, 0.06, 5.4, mats.bankCarpetMat);
  cas.addBox(15.6, 0.08, -2.75, 4.8, 0.04, 0.18, mats.goldMat);
  cas.addBox(15.6, 0.08, 2.75, 4.8, 0.04, 0.18, mats.goldMat);
  cas.addBox(15.5, 4.45, 0, 4.2, 0.72, 9.6, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(15.5, 4.92, 0, 3.6, 0.35, 8.6, mats.casinoPurpleMat);
  cas.addBox(17.65, 4.45, 0, 0.2, 0.52, 9.4, mats.goldMat);
  cas.addBox(17.75, 4.82, 0, 0.12, 0.14, 9.6, mats.cyanNeonMat);
  cas.addBox(15.5, 4.04, 0, 3.4, 0.1, 8.2, mats.interiorLightMat);
  // Two fluted brass marquee columns flanking the red carpet
  const marqColGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 4.1, 12));
  [-4.1, 4.1].forEach((cz) => {
    cas.addGeo(marqColGeo, 17.1, 2.05, cz, mats.brassMat, { castShadow: enableShadows });
    cas.addBox(17.1, 0.25, cz, 0.8, 0.5, 0.8, mats.darkMetalMat, { collider: true, raycast: true });
    cas.addBox(17.1, 3.9, cz, 0.85, 0.28, 0.85, mats.goldMat);
  });
  // Velvet VIP rope stanchions flanking entry
  [-3.2, 3.2].forEach((sz) => {
    [14.4, 16.0, 17.4].forEach((sx) => {
      cas.addBox(sx, 0.45, sz, 0.14, 0.9, 0.14, mats.goldMat);
    });
    cas.addBox(15.9, 0.78, sz, 3.0, 0.08, 0.08, mats.robberRedMat);
  });

  // Stepped Art-Deco Ziggurat Crown Roof + Glowing Sunburst Spire + Crisp Facade Banner
  cas.addBox(0, 11.4, 0, 29.8, 1.1, 28.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  cas.addBox(0, 12.1, 0, 30.2, 0.28, 29.2, mats.goldMat);
  cas.addBox(0, 13.1, 0, 21.0, 2.0, 20.0, mats.casinoPurpleMat, { collider: true, raycast: true });
  cas.addBox(0, 14.25, 0, 21.8, 0.36, 20.8, mats.goldMat);
  cas.addBox(0, 15.2, 0, 12.0, 1.6, 12.0, mats.darkMetalMat);
  cas.addBox(0, 16.1, 0, 12.6, 0.3, 12.6, mats.cyanNeonMat);
  // Central Art-Deco golden spire crown
  cas.addGeo(trackGeo(new THREE.CylinderGeometry(0.18, 1.8, 4.4, 8)), 0, 18.3, 0, mats.goldMat);
  cas.addGeo(trackGeo(new THREE.OctahedronGeometry(0.85, 0)), 0, 20.9, 0, mats.cyanNeonMat);

  // Main East Luminous "CASINO DORADO" Banner Sign + Decorative Art-Deco Fin
  cas.addBox(13.95, 9.25, 0, 0.75, 3.0, 17.6, mats.darkMetalMat);
  cas.addBox(14.38, 9.25, 0, 0.16, 2.6, 16.6, signMat);
  cas.addBox(14.1, 10.95, 0, 0.85, 0.24, 18.2, mats.goldMat);
  cas.addBox(14.1, 7.55, 0, 0.85, 0.24, 18.2, mats.goldMat);

  // --- LUXURY CASINO INTERIOR ---
  // Multi-tier Grand Chandelier overhead
  cas.addGeo(trackGeo(new THREE.TorusGeometry(3.2, 0.14, 8, 24)), 0, 9.5, 0, mats.goldMat, { rotX: Math.PI / 2 });
  cas.addGeo(trackGeo(new THREE.TorusGeometry(2.0, 0.12, 8, 20)), 0, 8.85, 0, mats.goldMat, { rotX: Math.PI / 2 });
  cas.addGeo(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 1.9, 8)), 0, 10.1, 0, mats.brassMat);
  const chanOrb = trackGeo(new THREE.SphereGeometry(0.26, 8, 6));
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    cas.addGeo(chanOrb, Math.cos(a) * 3.2, 9.28, Math.sin(a) * 3.2, mats.interiorLightMat);
  }
  cas.addBox(0, 10.65, -7.8, 18, 0.12, 0.9, mats.interiorLightMat);
  cas.addBox(0, 10.65, 7.8, 18, 0.12, 0.9, mats.interiorLightMat);

  // 2 Detailed Roulette Tables (South & North Mid-Floor) with Brass Wheel & Stools
  const wheelRimGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.18, 16));
  const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.65, 10));
  [-6.4, 6.4].forEach((tz) => {
    // Roulette table
    cas.addBox(-4.6, 0.48, tz, 4.2, 0.96, 2.2, mats.woodPlankMat, { collider: true, raycast: true });
    cas.addBox(-4.6, 1.0, tz, 3.7, 0.08, 1.75, mats.bankPlantMat);
    cas.addGeo(wheelRimGeo, -6.0, 1.08, tz, mats.brassMat);
    cas.addGeo(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12)), -6.0, 1.1, tz, mats.robberRedMat);
    // Blackjack table next to it
    cas.addBox(3.8, 0.48, tz, 3.6, 0.96, 2.1, mats.woodPlankMat, { collider: true, raycast: true });
    cas.addBox(3.8, 1.0, tz, 3.1, 0.08, 1.65, mats.bankPlantMat);
    cas.addBox(3.8, 1.06, tz - 0.35, 2.2, 0.03, 0.12, mats.goldMat);
    // Casino stools around tables
    [-5.4, -3.8, 2.9, 4.7].forEach((sx) => {
      cas.addGeo(stoolGeo, sx, 0.33, tz + (tz > 0 ? 1.55 : -1.55), mats.darkMetalMat);
      cas.addGeo(
        trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 10)),
        sx,
        0.68,
        tz + (tz > 0 ? 1.55 : -1.55),
        mats.robberRedMat
      );
    });
  });

  // Full Bank of Detailed Slot Machines along West Wall (angled screens, glowing headers, levers)
  [-9.2, -6.9, -4.6, 4.6, 6.9, 9.2].forEach((sz, idx) => {
    cas.addBox(-11.1, 0.95, sz, 1.2, 1.9, 1.5, mats.darkMetalMat, { collider: true, raycast: true });
    cas.addBox(-10.45, 1.25, sz, 0.14, 0.72, 1.15, idx % 2 === 0 ? mats.cyanNeonMat : mats.goldMat);
    cas.addBox(-10.55, 2.15, sz, 0.9, 0.48, 1.35, idx % 2 === 0 ? mats.goldMat : mats.robberRedMat);
    cas.addBox(-10.35, 0.72, sz, 0.32, 0.14, 1.2, mats.brassMat);
    cas.addBox(-10.6, 1.35, sz + 0.82, 0.1, 0.55, 0.1, mats.brassMat);
    cas.addGeo(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), -10.6, 1.66, sz + 0.82, mats.redLampMat);
  });

  // VIP Cocktail Bar along North Wall with illuminated bottle shelves + barstools
  cas.addBox(2.5, 0.56, -10.5, 9.2, 1.12, 1.45, mats.darkMetalMat, { collider: true, raycast: true });
  cas.addBox(2.5, 1.16, -10.5, 9.5, 0.1, 1.65, mats.marbleMat);
  cas.addBox(2.5, 1.85, -11.95, 8.6, 2.4, 0.55, mats.woodPlankMat);
  cas.addBox(2.5, 1.9, -11.65, 8.0, 1.8, 0.08, mats.goldMat);
  // Cashier Cage along South Wall with brass security bars
  cas.addBox(2.5, 0.58, 10.6, 8.4, 1.16, 1.35, mats.marbleMat, { collider: true, raycast: true });
  cas.addBox(2.5, 1.2, 10.6, 8.6, 0.1, 1.5, mats.brassMat);
  for (let bx = -1.2; bx <= 6.2; bx += 0.75) {
    cas.addBox(bx, 2.25, 10.1, 0.07, 2.0, 0.07, mats.goldMat);
  }
  cas.addBox(2.5, 3.28, 10.6, 8.6, 0.24, 1.4, mats.brassMat);

  cas.flush(ctx, -112, 0, -28);
  // Breakable East ground storefront glass panes on Casino Dorado
  [-8.2, 8.2].forEach((wz) => {
    spawnBreakableWindow(ctx, -112 + 13.72, 2.7, -28 + wz, 0.18, 3.4, 6.4, mats.winLitMat, false);
  });
  [-4.4, 4.4].forEach((bz, i) =>
    spawnProp('bollard', -93.8, -28 + bz, 0, { skipRoadCheck: true, variant: i })
  );
}

/**
 * HEIST 3: JOYERÍA DIAMOND (+40, +28) — Parisian Luxury Marble & Brass Flagship Boutique
 */
export function buildUpgradedJewelry(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'JOYERÍA DIAMOND', 'ALTA RELOJERÍA · DIAMANTES', {
    bg: '#0f172a',
    bg2: '#1e3a5f',
    border: '#38bdf8',
    titleColor: '#f8fafc',
    subColor: '#bae6fd',
    accentColor: '#38bdf8',
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 0.65,
    icon: 'diamond',
  });

  const joy = new BuildingBatcher();
  // Polished marble floor + inlaid velvet runner & brass border
  joy.addBox(0, 0.04, 0, 25.2, 0.08, 21.4, mats.marbleMat, { receiveShadow: enableShadows });
  joy.addBox(0, 0.09, 0, 19.6, 0.03, 15.2, mats.bankCarpetMat);
  joy.addBox(0, 0.1, -7.65, 19.6, 0.02, 0.16, mats.goldMat);
  joy.addBox(0, 0.1, 7.65, 19.6, 0.02, 0.16, mats.goldMat);

  // Perimeter Marble Walls
  joy.addBox(12.6, 4.7, 0, 1.4, 9.4, 22.8, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(0, 4.7, 10.8, 26.4, 9.4, 1.4, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(0, 4.7, -10.8, 26.4, 9.4, 1.4, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  // West Storefront Facade (open 5.2m boutique doorway at local Z ∈ [-2.6, +2.6])
  joy.addBox(-12.6, 4.7, -6.7, 1.4, 9.4, 8.2, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(-12.6, 4.7, 6.7, 1.4, 9.4, 8.2, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(-12.6, 6.7, 0, 1.4, 5.4, 5.2, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Black Granite Base Plinth + Fluted Brass Pilasters on West, North & South Facades
  joy.addBox(-13.38, 0.45, -6.7, 0.24, 0.9, 8.2, mats.darkMetalMat);
  joy.addBox(-13.38, 0.45, 6.7, 0.24, 0.9, 8.2, mats.darkMetalMat);
  joy.addBox(0, 0.45, -11.55, 26.6, 0.9, 0.24, mats.darkMetalMat);
  joy.addBox(0, 0.45, 11.55, 26.6, 0.9, 0.24, mats.darkMetalMat);

  [-10.9, -3.0, 3.0, 10.9].forEach((pz) => {
    joy.addBox(-13.38, 4.7, pz, 0.56, 9.4, 0.56, mats.brassMat);
    joy.addBox(-13.38, 9.5, pz, 0.78, 0.35, 0.78, mats.goldMat);
  });
  [-8.0, 0, 8.0].forEach((px) => {
    [-11.58, 11.58].forEach((pz) => {
      joy.addBox(px, 4.7, pz, 0.56, 9.4, 0.56, mats.brassMat);
    });
  });

  // Recessed Luxury Storefront Showcase Windows (glass panes spawned as breakable windows!)
  [-6.8, 6.8].forEach((wz) => {
    joy.addBox(-13.34, 2.35, wz, 0.14, 3.1, 5.8, mats.darkMetalMat);
    joy.addBox(-13.46, 3.92, wz, 0.36, 0.24, 6.0, mats.brassMat);
    joy.addBox(-13.46, 0.86, wz, 0.36, 0.22, 6.0, mats.brassMat);
    // Upper arched-style boutique display windows
    joy.addBox(-13.42, 6.2, wz, 0.14, 2.1, 4.6, mats.towerGlassMat);
    joy.addBox(-13.46, 7.32, wz, 0.3, 0.18, 5.0, mats.goldMat);
  });
  [-4.5, 4.5].forEach((wx) => {
    [-11.55, 11.55].forEach((wz) => {
      joy.addBox(wx, 4.18, wz, 6.0, 0.2, 0.28, mats.brassMat);
    });
  });

  // Boutique Entrance Portico Canopy, Brass Pillars & Crisp "JOYERÍA DIAMOND" Plaque
  joy.addBox(-14.6, 0.06, 0, 3.6, 0.06, 5.6, mats.marbleMat);
  joy.addBox(-14.4, 4.25, 0, 3.2, 0.46, 6.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(-16.02, 4.25, 0, 0.16, 0.28, 6.6, mats.cyanNeonMat);
  joy.addBox(-14.4, 3.96, 0, 2.6, 0.1, 5.8, mats.interiorLightMat);
  const joyColGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 4.0, 10));
  [-2.9, 2.9].forEach((cz) => {
    joy.addGeo(joyColGeo, -15.65, 2.0, cz, mats.brassMat);
    joy.addBox(-15.65, 0.22, cz, 0.65, 0.44, 0.65, mats.darkMetalMat, { collider: true, raycast: true });
  });
  // Main Illuminated Facade Sign
  joy.addBox(-13.65, 8.2, 0, 0.65, 2.25, 16.4, mats.darkMetalMat);
  joy.addBox(-14.02, 8.2, 0, 0.14, 1.95, 15.6, signMat);

  // Rooftop Gilded Parapet, Glass Skylight Pyramid & Crown Pedestal under Rotating Diamond
  joy.addBox(0, 9.65, 0, 28.0, 1.0, 23.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  joy.addBox(0, 10.25, 0, 28.4, 0.25, 24.2, mats.brassMat);
  // Glass atrium pyramid base on roof
  joy.addBox(0, 10.6, 0, 9.0, 0.9, 9.0, mats.bankGlassMat);
  joy.addBox(0, 10.95, 0, 4.2, 0.6, 4.2, mats.brassMat);
  joy.addGeo(trackGeo(new THREE.CylinderGeometry(1.4, 1.9, 0.8, 8)), 0, 11.4, 0, mats.darkMetalMat);

  // --- LUXURY INTERIOR ---
  // East Consultation Counter with Velvet Backwall, Display Niches & Stools
  joy.addBox(9.8, 0.58, 0, 1.6, 1.16, 9.4, mats.casinoPurpleMat, { collider: true, raycast: true });
  joy.addBox(9.8, 1.2, 0, 1.8, 0.1, 9.6, mats.marbleMat);
  joy.addBox(9.8, 1.38, 0, 1.2, 0.26, 8.4, mats.bankGlassMat);
  joy.addBox(11.6, 2.4, 0, 0.45, 3.8, 9.8, mats.darkMetalMat);
  [-3.2, 0, 3.2].forEach((nz) => {
    joy.addBox(11.34, 2.5, nz, 0.14, 2.0, 2.2, mats.cyanNeonMat);
    joy.addBox(11.3, 1.45, nz, 0.45, 0.1, 2.4, mats.goldMat);
  });
  // Illuminated wall display niches along North & South interior walls
  [-5.5, 1.5, 7.5].forEach((nx) => {
    [-9.8, 9.8].forEach((nz) => {
      joy.addBox(nx, 2.2, nz, 3.2, 2.4, 0.55, mats.darkMetalMat);
      joy.addBox(nx, 2.2, nz + (nz < 0 ? 0.3 : -0.3), 2.7, 1.8, 0.08, mats.winLitMat);
      joy.addBox(nx, 3.48, nz, 3.4, 0.16, 0.65, mats.brassMat);
    });
  });
  // Overhead Ring Chandelier & Ceiling Lighting Strips
  joy.addGeo(trackGeo(new THREE.TorusGeometry(2.6, 0.12, 8, 22)), 1.0, 8.3, 0, mats.goldMat, { rotX: Math.PI / 2 });
  joy.addGeo(trackGeo(new THREE.TorusGeometry(1.5, 0.09, 8, 18)), 1.0, 7.8, 0, mats.cyanNeonMat, { rotX: Math.PI / 2 });
  joy.addBox(0, 8.95, -5.2, 16, 0.12, 0.8, mats.interiorLightMat);
  joy.addBox(0, 8.95, 5.2, 16, 0.12, 0.8, mats.interiorLightMat);

  joy.flush(ctx, 40, 0, 28);

  // Giant Rotating Faceted Diamond Roof Monument
  const roofDiamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(2.35, 0)), mats.cyanNeonMat);
  roofDiamond.position.set(40, 13.7, 28);
  ctx.group.add(roofDiamond);
  ctx.addAnimatedRotor?.(roofDiamond);

  [-3.6, 3.6].forEach((bz, i) =>
    spawnProp('bollard', 24.4, 28 + bz, 0, { skipRoadCheck: true, variant: i })
  );

  // Breakable Luxury Showcase Windows on Joyería Diamond (West, North & South facades)
  [-6.8, 6.8].forEach((wz) => {
    spawnBreakableWindow(ctx, 40 - 13.46, 2.35, 28 + wz, 0.16, 2.85, 5.4, mats.winLitMat, false);
  });
  [-4.5, 4.5].forEach((wx) => {
    [-11.55, 11.55].forEach((wz) => {
      spawnBreakableWindow(ctx, 40 + wx, 2.6, 28 + wz, 5.6, 3.0, 0.18, mats.winLitMat, false);
    });
  });

  // 6 Smashable Jewelry Display Cases inside Joyería Diamond (break glass by shooting/melee, then grab jewels!)
  const caseCoords: Array<[number, number]> = [
    [40 - 6.0, 28 - 5.6],
    [40 - 0.5, 28 - 5.6],
    [40 + 5.0, 28 - 5.6],
    [40 - 6.0, 28 + 5.6],
    [40 - 0.5, 28 + 5.6],
    [40 + 5.0, 28 + 5.6],
  ];
  caseCoords.forEach(([jx, jz], idx) => {
    spawnSmashableJewelryCase(ctx, mats, jx, jz, {
      reward: 480,
      locationName: 'Joyería Diamond',
      colorIdx: idx,
      enableShadows,
    });
  });
}

/**
 * HEIST 4: ALMACÉN BLINDADO TECH (+40, -28) — Armored Data Vault & Cargo Bunker
 */
export function buildUpgradedWarehouse(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'ALMACÉN BLINDADO', 'TECH CARGO · ZONA RESTRINGIDA', {
    bg: '#111827',
    bg2: '#1f2937',
    border: '#f59e0b',
    titleColor: '#f8fafc',
    subColor: '#fbbf24',
    accentColor: '#f59e0b',
    emissiveHex: 0xf59e0b,
    emissiveIntensity: 0.55,
    icon: 'vault',
  });

  const alm = new BuildingBatcher();
  // Industrial concrete floor + yellow safety lane stripes
  alm.addBox(0, 0.04, 0, 25.8, 0.08, 21.8, mats.facadeTileMat, { receiveShadow: enableShadows });
  alm.addBox(0, 0.085, -3.5, 22.0, 0.02, 0.22, mats.stripeYellowMat);
  alm.addBox(0, 0.085, 3.5, 22.0, 0.02, 0.22, mats.stripeYellowMat);

  // Armored Corrugated Steel + Concrete Bunker Walls (West loading bay open local Z ∈ [-3.4, +3.4])
  alm.addBox(12.8, 4.7, 0, 1.6, 9.4, 23.0, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(0, 4.7, -11.0, 27.0, 9.4, 1.6, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(0, 4.7, 11.0, 27.0, 9.4, 1.6, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(-12.8, 4.7, -7.2, 1.4, 9.4, 7.6, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(-12.8, 4.7, 7.2, 1.4, 9.4, 7.6, mats.corrugatedMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(-12.8, 6.8, 0, 1.4, 5.2, 6.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Reinforced concrete exo-buttresses & steel I-beams around all walls
  [-9.5, -3.2, 3.2, 9.5].forEach((bx) => {
    [-12.0, 12.0].forEach((bz) => {
      alm.addBox(bx, 4.7, bz, 1.15, 9.4, 0.72, mats.buildingConcreteMat);
      alm.addBox(bx, 1.2, bz + (bz < 0 ? -0.35 : 0.35), 1.3, 2.4, 0.45, mats.darkMetalMat);
    });
  });
  [-8.0, 0, 8.0].forEach((bz) => {
    alm.addBox(13.8, 4.7, bz, 0.72, 9.4, 1.15, mats.buildingConcreteMat);
  });

  // Armored Loading Bay Portal: partially rolled-up security shutter, hazard bumper, amber beacons & sign
  alm.addBox(-13.65, 4.35, 0, 0.45, 0.72, 7.4, mats.hazardMat);
  alm.addBox(-13.6, 5.05, 0, 0.55, 0.9, 6.7, mats.rustMetalMat);
  [-3.85, 3.85].forEach((bz) => {
    alm.addBox(-13.65, 2.2, bz, 0.5, 4.4, 0.55, mats.hazardMat);
    alm.addBox(-13.75, 4.55, bz, 0.28, 0.34, 0.28, mats.redLampMat);
  });
  // Cantilevered steel awning over loading bay
  alm.addBox(-14.6, 5.65, 0, 2.4, 0.28, 8.8, mats.darkMetalMat);
  // Crisp backlit "ALMACÉN BLINDADO" sign on West front
  alm.addBox(-13.65, 7.75, 0, 0.55, 2.2, 15.2, mats.darkMetalMat);
  alm.addBox(-13.98, 7.75, 0, 0.14, 1.9, 14.4, signMat);

  // Heavy Fortified Roof: Observation Cupola, Dual Chillers, Vent Pipes & Satellite Dish Array
  alm.addBox(0, 9.6, 0, 28.4, 1.1, 24.4, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  alm.addBox(0, 10.25, 0, 28.6, 0.22, 24.6, mats.hazardMat);
  // Dual industrial HVAC chillers with fans
  [-5.5, 5.5].forEach((hx) => {
    alm.addBox(hx, 10.9, -5.2, 5.2, 1.6, 3.8, mats.containerMat);
    alm.addGeo(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 12)), hx - 1.1, 11.8, -5.2, mats.darkMetalMat);
    alm.addGeo(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 12)), hx + 1.1, 11.8, -5.2, mats.darkMetalMat);
  });
  // Armored rooftop comms cupola & satellite dish
  alm.addBox(-6.5, 11.2, 5.2, 5.4, 2.2, 5.0, mats.buildingConcreteMat);
  alm.addBox(-9.25, 11.4, 5.2, 0.14, 1.0, 3.8, mats.cyanNeonMat);
  alm.addGeo(trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 4.6, 8)), 6.8, 12.4, 5.0, mats.darkMetalMat);
  alm.addGeo(trackGeo(new THREE.CylinderGeometry(2.1, 0.25, 0.72, 14)), 6.8, 14.8, 5.0, mats.marbleMat, { rotZ: 0.48 });
  alm.addBox(6.8, 15.4, 5.0, 0.16, 1.1, 0.16, mats.redLampMat);

  // --- HIGH-TECH BUNKER INTERIOR ---
  // Overhead steel roof trusses & industrial light fixtures
  [-7.0, 0, 7.0].forEach((tx) => {
    alm.addBox(tx, 8.8, 0, 0.45, 0.55, 20.4, mats.darkMetalMat);
  });
  alm.addBox(0, 8.5, -5.5, 18, 0.14, 0.9, mats.interiorLightMat);
  alm.addBox(0, 8.5, 5.5, 18, 0.14, 0.9, mats.interiorLightMat);

  // Dual Glowing Server & Crypto-Vault Rack Banks along North & South walls
  [-7.6, 7.6].forEach((sz) => {
    [1.8, 5.4, 9.0].forEach((sx, idx) => {
      alm.addBox(sx, 1.45, sz, 2.8, 2.9, 1.5, mats.darkMetalMat, { collider: true, raycast: true });
      alm.addBox(sx, 1.5, sz + (sz < 0 ? 0.78 : -0.78), 2.3, 2.2, 0.08, idx === 1 ? mats.greenLampMat : mats.cyanNeonMat);
      alm.addBox(sx, 2.96, sz, 2.9, 0.12, 1.6, mats.hazardMat);
    });
  });

  // High-Value Cargo Pallet Racks & Crates on West flanks
  [-7.4, 7.4].forEach((cz) => {
    alm.addBox(-6.2, 0.95, cz, 2.6, 1.9, 2.4, mats.crateMat, { collider: true, raycast: true });
    alm.addBox(-6.2, 2.55, cz, 2.1, 1.3, 1.9, mats.containerMat, { collider: true, raycast: true });
    alm.addBox(-3.2, 0.75, cz, 2.1, 1.5, 2.1, mats.containerMat, { collider: true, raycast: true });
  });

  // Mini Yellow Armored Forklift parked in SE corner
  alm.addBox(9.2, 0.65, 0, 2.4, 1.1, 1.4, mats.hazardMat, { collider: true, raycast: true });
  alm.addBox(9.4, 1.65, 0, 1.2, 1.0, 1.2, mats.darkMetalMat);
  alm.addBox(7.5, 0.25, -0.36, 1.4, 0.1, 0.16, mats.darkMetalMat);
  alm.addBox(7.5, 0.25, 0.36, 1.4, 0.1, 0.16, mats.darkMetalMat);
  alm.addBox(8.1, 1.35, 0, 0.18, 2.5, 1.0, mats.darkMetalMat);

  alm.flush(ctx, 40, 0, -28);
  [-4.4, 4.4].forEach((bz, i) =>
    spawnProp('bollard', 24.4, -28 + bz, 0, { skipRoadCheck: true, variant: i })
  );
}

/**
 * HEIST 5: SUPERMERCADO 24/7 (+40, +88) — Vibrant Modern Corner Supermarket
 */
export function buildUpgradedSupermarket(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const signMat = makeHeistSignMat(ctx, 'SUPERMERCADO 24/7', 'MERCADO EXPRESS · ABIERTO 24H', {
    bg: '#991b1b',
    bg2: '#b91c1c',
    border: '#facc15',
    titleColor: '#ffffff',
    subColor: '#fef08a',
    accentColor: '#22c55e',
    emissiveHex: 0xfef08a,
    emissiveIntensity: 0.55,
    icon: 'market',
  });

  const sup = new BuildingBatcher();
  // Clean tiled retail floor
  sup.addBox(0, 0.04, 0, 25.2, 0.08, 19.6, mats.ceramicMat, { receiveShadow: enableShadows });

  // Two-tone walls (warm stucco upper + red brick wainscot base)
  sup.addBox(12.6, 4.2, 0, 1.5, 8.4, 21.0, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });
  sup.addBox(0, 4.2, 10.0, 26.2, 8.4, 1.5, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });
  sup.addBox(0, 4.2, -10.0, 26.2, 8.4, 1.5, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });
  // West Glazed Storefront (wide 6m sliding door at local Z ∈ [-3, +3])
  sup.addBox(-12.4, 4.2, -6.5, 1.4, 8.4, 7.0, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });
  sup.addBox(-12.4, 4.2, 6.5, 1.4, 8.4, 7.0, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });
  sup.addBox(-12.4, 6.2, 0, 1.4, 4.4, 6.0, mats.stuccoMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Red brick exterior wainscot wrap
  sup.addBox(-13.18, 0.55, -6.5, 0.22, 1.1, 7.1, mats.brickMat);
  sup.addBox(-13.18, 0.55, 6.5, 0.22, 1.1, 7.1, mats.brickMat);
  sup.addBox(0, 0.55, -10.82, 26.4, 1.1, 0.22, mats.brickMat);
  sup.addBox(0, 0.55, 10.82, 26.4, 1.1, 0.22, mats.brickMat);

  // Expansive Storefront Windows (glass panes spawned as breakable windows!)
  [-6.5, 6.5].forEach((wz) => {
    [-1.8, 0, 1.8].forEach((oz) => {
      sup.addBox(-13.25, 2.5, wz + oz, 0.1, 2.8, 0.1, mats.darkMetalMat);
    });
    sup.addBox(-13.25, 3.94, wz, 0.2, 0.14, 5.8, mats.darkMetalMat);
  });
  // Sliding glass door frame
  sup.addBox(-13.15, 2.0, -3.05, 0.22, 4.0, 0.22, mats.darkMetalMat);
  sup.addBox(-13.15, 2.0, 3.05, 0.22, 4.0, 0.22, mats.darkMetalMat);
  sup.addBox(-13.15, 4.05, 0, 0.28, 0.24, 6.3, mats.darkMetalMat);
  // Green neon "OPEN 24H" strip above door
  sup.addBox(-13.3, 4.05, 0, 0.12, 0.14, 3.8, mats.greenLampMat);

  // Sloped Red-and-White Striped Retail Awning Canopy across full West storefront
  sup.addBox(-14.2, 4.45, 0, 2.8, 0.22, 19.6, mats.awningRedMat, { rotZ: -0.22, collider: true, raycast: true });
  for (let az = -8.4; az <= 8.4; az += 2.4) {
    sup.addBox(-14.2, 4.49, az, 2.82, 0.22, 1.1, mats.stripeWhiteMat, { rotZ: -0.22 });
  }
  sup.addBox(-15.5, 4.15, 0, 0.14, 0.34, 19.6, mats.awningRedMat);

  // Roof + Rooftop Luminous "SUPERMERCADO 24/7" Billboard Tower + HVAC units
  sup.addBox(0, 8.6, 0, 27.6, 1.0, 22.0, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  sup.addBox(0, 9.2, 0, 27.8, 0.24, 22.2, mats.robberRedMat);
  sup.addBox(-10.8, 10.65, 0, 1.4, 3.1, 15.8, mats.darkMetalMat, { collider: true, raycast: true });
  sup.addBox(-11.56, 10.65, 0, 0.14, 2.7, 15.0, signMat);
  sup.addBox(5.5, 9.8, -4.2, 3.8, 1.4, 2.8, mats.containerMat);
  sup.addBox(5.5, 9.8, 4.2, 3.4, 1.2, 2.4, mats.containerMat);

  // Outside Vending Machine & Ice Chest beside entrance
  sup.addBox(-13.7, 1.1, -8.8, 0.95, 2.1, 1.35, mats.robberRedMat, { collider: true, raycast: true });
  sup.addBox(-14.22, 1.3, -8.8, 0.08, 1.25, 0.95, mats.cyanNeonMat);
  sup.addBox(-13.7, 0.65, 8.6, 1.0, 1.2, 2.0, mats.ceramicMat, { collider: true, raycast: true });
  sup.addBox(-14.24, 0.72, 8.6, 0.08, 0.55, 1.5, mats.policeBlueMat);

  // --- STOCKED SUPERMARKET INTERIOR ---
  // 2 Full Multi-Tier Grocery Aisles with Colorful Stocked Products
  [-6.0, 6.0].forEach((az) => {
    sup.addBox(3.0, 1.15, az, 9.6, 2.3, 1.25, mats.darkMetalMat, { collider: true, raycast: true });
    // 3 tiers of colorful merchandise blocks on both sides
    [0.55, 1.25, 1.92].forEach((sy, tier) => {
      for (let gx = -1.0; gx <= 7.0; gx += 1.6) {
        const prodMat =
          (tier + Math.round(gx)) % 3 === 0
            ? mats.robberRedMat
            : (tier + Math.round(gx)) % 3 === 1
              ? mats.goldMat
              : mats.policeBlueMat;
        sup.addBox(gx, sy, az, 1.25, 0.44, 1.36, prodMat);
      }
    });
    // End-cap promotional display
    sup.addBox(-2.2, 0.85, az, 0.9, 1.7, 1.3, mats.awningRedMat, { collider: true, raycast: true });
  });

  // Back-Wall Illuminated Beverage & Frozen Coolers (East wall)
  sup.addBox(11.0, 1.65, 0, 1.2, 3.3, 14.4, mats.darkMetalMat, { collider: true, raycast: true });
  for (let cz = -6.0; cz <= 6.0; cz += 2.0) {
    sup.addBox(10.35, 1.65, cz, 0.14, 2.6, 1.65, mats.cyanNeonMat);
    sup.addBox(10.3, 1.65, cz + 0.9, 0.16, 2.7, 0.12, mats.ceramicMat);
  }
  sup.addBox(10.6, 3.45, 0, 1.5, 0.35, 14.6, mats.policeBlueMat);

  // 2 Detailed Checkout Lanes with Conveyor Belts & Glowing Lane Numbers (West side)
  [-5.4, 5.4].forEach((cz) => {
    sup.addBox(-6.6, 0.52, cz, 3.8, 1.04, 1.35, mats.woodPlankMat, { collider: true, raycast: true });
    sup.addBox(-6.8, 1.07, cz, 2.4, 0.06, 0.88, mats.darkMetalMat);
    sup.addBox(-5.1, 1.32, cz, 0.55, 0.44, 0.55, mats.darkMetalMat);
    sup.addBox(-5.1, 1.38, cz + (cz > 0 ? -0.28 : 0.28), 0.38, 0.24, 0.06, mats.cyanNeonMat);
    // Glowing lane sign pole
    sup.addBox(-5.0, 2.05, cz, 0.08, 1.6, 0.08, mats.ceramicMat);
    sup.addBox(-5.0, 2.85, cz, 0.42, 0.42, 0.42, mats.goldMat);
  });

  // Bright Overhead Retail Light Strips
  [-4.2, 0, 4.2].forEach((lz) => {
    sup.addBox(0, 7.85, lz, 18.0, 0.12, 0.85, mats.interiorLightMat);
  });

  sup.flush(ctx, 40, 0, 88);
  // Breakable West storefront glass panes on Supermercado 24/7
  [-6.5, 6.5].forEach((wz) => {
    spawnBreakableWindow(ctx, 40 - 13.18, 2.5, 88 + wz, 0.16, 2.8, 5.6, mats.winLitMat, false);
  });
  [-4.4, 4.4].forEach((bz, i) =>
    spawnProp('bollard', 24.4, 88 + bz, 0, { skipRoadCheck: true, variant: i })
  );
}

/**
 * HEIST 6: PUERTO ADUANA (-206, +88) — Maritime Customs Warehouse & Gantry Crane Hub
 */
export function buildUpgradedPortCustoms(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  enableShadows: boolean
): void {
  const signMat = makeHeistSignMat(ctx, 'PUERTO ADUANA', 'DEPÓSITO DE CONTENEDORES · CARGO', {
    bg: '#0c2340',
    bg2: '#1e3a5f',
    border: '#facc15',
    titleColor: '#f8fafc',
    subColor: '#fde047',
    accentColor: '#facc15',
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 0.48,
    icon: 'port',
  });

  const pue = new BuildingBatcher();
  pue.addBox(0, 0.04, 0, 26.2, 0.08, 21.4, mats.citySlabMat, { receiveShadow: enableShadows });
  // Corrugated steel customs warehouse walls
  pue.addBox(-13.0, 4.5, 0, 1.6, 9.0, 23.0, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(0, 4.5, 11.0, 27.0, 9.0, 1.6, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(0, 4.5, -11.0, 27.0, 9.0, 1.6, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(12.6, 4.5, -7.0, 1.4, 9.0, 8.0, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(12.6, 4.5, 7.0, 1.4, 9.0, 8.0, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(12.6, 6.6, 0, 1.4, 4.8, 6.0, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Exterior structural steel I-columns & loading dock hazard bumpers
  [-8.0, 0, 8.0].forEach((bx) => {
    pue.addBox(bx, 4.5, -11.95, 0.65, 9.0, 0.45, mats.darkMetalMat);
    pue.addBox(bx, 4.5, 11.95, 0.65, 9.0, 0.45, mats.darkMetalMat);
  });
  pue.addBox(13.45, 4.3, 0, 0.35, 0.62, 6.6, mats.hazardMat);
  [-3.3, 3.3].forEach((bz) => {
    pue.addBox(13.45, 2.1, bz, 0.42, 4.2, 0.45, mats.hazardMat);
    pue.addBox(13.55, 4.4, bz, 0.25, 0.28, 0.25, mats.redLampMat);
  });
  // Loading bay steel canopy + crisp maritime "PUERTO ADUANA" backlit sign
  pue.addBox(14.5, 5.2, 0, 2.8, 0.32, 9.2, mats.darkMetalMat);
  pue.addBox(13.6, 7.45, 0, 0.55, 2.2, 15.0, mats.darkMetalMat);
  pue.addBox(13.92, 7.45, 0, 0.14, 1.9, 14.2, signMat);

  // Roof + Clerestory Monitor Skylight
  pue.addBox(0, 9.2, 0, 28.4, 1.1, 24.4, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(0, 10.35, 0, 18.0, 1.2, 7.2, mats.corrugatedMat);
  pue.addBox(0, 10.35, -3.65, 16.4, 0.72, 0.12, mats.winLitMat);
  pue.addBox(0, 10.35, 3.65, 16.4, 0.72, 0.12, mats.winLitMat);

  // Detailed Yellow/Black Overhead Container Gantry Crane outside East Loading Bay
  [-9.8, 9.8].forEach((gz) => {
    pue.addBox(17.5, 5.4, gz, 1.1, 10.8, 1.1, mats.hazardMat, { collider: true, raycast: true, castShadow: enableShadows });
    pue.addBox(17.5, 0.4, gz, 2.2, 0.8, 1.8, mats.darkMetalMat, { collider: true, raycast: true });
    pue.addBox(17.5, 5.4, gz + (gz < 0 ? 1.4 : -1.4), 0.35, 7.5, 0.35, mats.darkMetalMat, {
      rotX: gz < 0 ? -0.35 : 0.35,
    });
  });
  pue.addBox(17.5, 10.6, 0, 1.5, 1.15, 21.8, mats.hazardMat);
  pue.addBox(17.5, 11.4, 0, 1.7, 0.4, 22.0, mats.darkMetalMat);
  // Crane operator cab & overhead trolley spreader
  pue.addBox(16.1, 9.1, -6.4, 2.0, 2.0, 2.4, mats.policeBlueMat);
  pue.addBox(15.05, 9.1, -6.4, 0.12, 1.2, 1.8, mats.cyanNeonMat);
  pue.addBox(17.5, 9.7, 2.2, 2.4, 0.7, 3.2, mats.darkMetalMat);
  pue.addBox(17.5, 8.2, 2.2, 0.14, 2.4, 2.2, mats.rustMetalMat);
  pue.addBox(17.5, 6.9, 2.2, 1.8, 0.42, 4.4, mats.hazardMat);

  // Interior: Customs Inspection Desk, X-Ray Scanner Tunnel, Cargo Crates & Steel Shelving
  pue.addBox(-5.2, 0.56, -6.8, 4.4, 1.12, 1.45, mats.woodPlankMat, { collider: true, raycast: true });
  pue.addBox(-5.2, 1.38, -6.8, 0.9, 0.46, 0.14, mats.cyanNeonMat);
  pue.addBox(-5.2, 1.08, 6.8, 4.8, 2.16, 1.8, mats.crateMat, { collider: true, raycast: true });
  pue.addBox(-5.2, 2.7, 6.8, 3.2, 1.1, 1.4, mats.containerMat);
  // X-ray cargo scanner tunnel on North side
  pue.addBox(4.8, 1.4, -7.2, 4.6, 2.8, 2.4, mats.darkMetalMat, { collider: true, raycast: true });
  pue.addBox(4.8, 2.4, -6.0, 2.6, 0.45, 0.12, mats.cyanNeonMat);
  pue.addBox(4.8, 0.55, 7.2, 5.2, 1.1, 2.2, mats.crateMat, { collider: true, raycast: true });
  pue.addBox(-11.0, 1.25, 0, 1.4, 2.5, 7.4, mats.darkMetalMat, { collider: true, raycast: true });
  pue.addBox(0, 8.45, -4.5, 16, 0.14, 0.9, mats.interiorLightMat);
  pue.addBox(0, 8.45, 4.5, 16, 0.14, 0.9, mats.interiorLightMat);

  // Stacked Shipping Containers neatly inside West Logistics Yard
  pue.addBox(-24.0, 1.6, -6.0, 4.0, 3.2, 11.5, mats.robberRedMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(-24.0, 1.6, 7.5, 4.0, 3.2, 11.5, mats.policeBlueMat, { collider: true, raycast: true, castShadow: enableShadows });
  pue.addBox(-24.0, 4.8, -6.0, 4.0, 3.2, 11.5, mats.containerMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Container corner posts
  [-11.6, -0.4, 1.8, 13.1].forEach((cz) => {
    pue.addBox(-22.0, 1.6, cz, 0.25, 3.2, 0.25, mats.darkMetalMat);
  });

  pue.flush(ctx, -206, 0, 88);
}

/**
 * HEIST 7 & 8: UPGRADED GAS STATIONS — Sculpted Canopy, Detailed Multi-Grade Fuel Pumps,
 * Illuminated Fuel Price Totem, and Modern 24/7 Mini-Market!
 */
export function buildUpgradedGasStation(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  cx: number,
  cz: number,
  martFront: 1 | -1,
  martWallMat: THREE.Material,
  brandMat: THREE.Material,
  pumpMat: THREE.Material,
  brandName: string,
  accentHex: string,
  emissiveHex: number,
  enableShadows: boolean
): void {
  const signMat = makeHeistSignMat(ctx, brandName, 'GASOLINERA & MINI MARKET 24H', {
    bg: '#0f172a',
    bg2: '#1e293b',
    border: accentHex,
    titleColor: '#f8fafc',
    subColor: accentHex,
    accentColor: accentHex,
    emissiveHex,
    emissiveIntensity: 0.62,
    icon: 'fuel',
  });
  const totemMat = makeFuelTotemMat(ctx, brandName.split(' ')[0] || 'V8', accentHex, emissiveHex);

  const gs = new BuildingBatcher();
  // Concrete forecourt pad + yellow drive lane guides
  gs.addBox(0, 0.03, -martFront * 6, 32, 0.06, 36, mats.citySlabMat, { receiveShadow: enableShadows });
  [-8.6, 0, 8.6].forEach((lx) => {
    gs.addBox(lx, 0.07, 0, 0.22, 0.02, 12.0, mats.stripeYellowMat);
  });

  // Sculpted Double-Fascia Illuminated Canopy
  gs.addBox(0, 5.45, 0, 21.4, 0.85, 14.4, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  gs.addBox(0, 6.02, 0, 22.0, 0.42, 15.0, brandMat);
  gs.addBox(0, 6.28, 0, 22.2, 0.12, 15.2, mats.stripeWhiteMat);
  gs.addBox(0, 5.62, 7.42, 21.6, 0.2, 0.14, mats.cyanNeonMat);
  gs.addBox(0, 5.62, -7.42, 21.6, 0.2, 0.14, mats.cyanNeonMat);
  gs.addBox(0, 4.96, -3.6, 17.0, 0.12, 0.9, mats.interiorLightMat);
  gs.addBox(0, 4.96, 3.6, 17.0, 0.12, 0.9, mats.interiorLightMat);
  // Brand sign plaque on front canopy edge
  gs.addBox(0, 5.82, martFront * 7.56, 11.2, 1.05, 0.12, signMat);

  // 4 Cladded Canopy Columns with Safety Bases
  [-7.8, 7.8].forEach((px) => {
    [-5.0, 5.0].forEach((pz) => {
      gs.addBox(px, 2.6, pz, 0.92, 5.2, 0.92, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
      gs.addBox(px, 0.65, pz, 1.12, 1.3, 1.12, brandMat);
      gs.addBox(px, 4.85, pz, 1.18, 0.35, 1.18, mats.stripeWhiteMat);
    });
  });

  // 2 Detailed Fuel Pump Islands (4 Multi-Grade Dispensers + Nozzle Holsters + Trash Bins)
  [-4.5, 4.5].forEach((pumpX) => {
    gs.addBox(pumpX, 0.2, 0, 2.0, 0.4, 9.0, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
    gs.addBox(pumpX, 0.22, 0, 2.08, 0.12, 9.08, mats.hazardMat);
    [-4.2, 4.2].forEach((bz) => {
      [-0.72, 0.72].forEach((bx) => {
        gs.addBox(pumpX + bx, 0.72, bz, 0.2, 1.05, 0.2, mats.hazardMat, { collider: true });
      });
      gs.addBox(pumpX, 1.18, bz, 1.62, 0.16, 0.2, mats.hazardMat);
    });
    // Central island trash/squeegee bin
    gs.addBox(pumpX, 0.85, 0, 0.72, 0.92, 0.72, mats.darkMetalMat, { collider: true, raycast: true });
    gs.addBox(pumpX, 1.36, 0, 0.78, 0.14, 0.78, brandMat);

    [-2.2, 2.2].forEach((pumpZ) => {
      // Lower dispenser base + stainless body + overhead brand topper
      gs.addBox(pumpX, 0.75, pumpZ, 1.18, 0.72, 0.92, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
      gs.addBox(pumpX, 1.62, pumpZ, 1.12, 1.1, 0.86, pumpMat, { collider: true, raycast: true, castShadow: enableShadows });
      gs.addBox(pumpX, 2.38, pumpZ, 1.24, 0.36, 0.94, brandMat);
      // Dual-sided digital LED screens + grade buttons
      gs.addBox(pumpX, 1.82, pumpZ, 0.84, 0.44, 0.92, mats.cyanNeonMat);
      gs.addBox(pumpX - 0.24, 1.38, pumpZ, 0.16, 0.16, 0.9, mats.greenLampMat);
      gs.addBox(pumpX, 1.38, pumpZ, 0.16, 0.16, 0.9, mats.goldMat);
      gs.addBox(pumpX + 0.24, 1.38, pumpZ, 0.16, 0.16, 0.9, mats.redLampMat);
      // Side nozzle holster & curved hose pipe
      gs.addBox(pumpX + 0.64, 1.48, pumpZ, 0.18, 0.65, 0.26, mats.darkMetalMat);
      gs.addBox(pumpX - 0.64, 1.48, pumpZ, 0.18, 0.65, 0.26, mats.darkMetalMat);
    });
  });

  // Tall Illuminated Fuel Price Totem Sign (front & back readable prices!)
  gs.addBox(11.6, 4.2, 0, 0.62, 8.4, 0.62, mats.darkMetalMat, { collider: true, raycast: true });
  gs.addBox(11.6, 6.2, 0, 2.7, 4.6, 0.78, mats.darkMetalMat);
  gs.addBox(11.6, 6.2, 0.43, 2.45, 4.35, 0.06, totemMat);
  gs.addBox(11.6, 6.2, -0.43, 2.45, 4.35, 0.06, totemMat);

  // --- MODERN 24/7 CONVENIENCE MART (Exact walkable layout & clear register area!) ---
  const mz = -martFront * 16.5;
  const backZ = mz - martFront * 4.75;
  const faceZ = mz + martFront * 4.75;
  gs.addBox(0, 0.05, mz, 15.6, 0.08, 9.4, mats.ceramicMat, { receiveShadow: enableShadows });
  gs.addBox(0, 2.85, backZ, 16.4, 5.7, 0.5, martWallMat, { collider: true, raycast: true, castShadow: enableShadows });
  gs.addBox(-7.95, 2.85, mz, 0.5, 5.7, 10.0, martWallMat, { collider: true, raycast: true, castShadow: enableShadows });
  gs.addBox(7.95, 2.85, mz, 0.5, 5.7, 10.0, martWallMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Glazed Storefront with Mullions & Wide Entry Door (local X ∈ [-1.5, +1.5])
  // Glass panes are real breakable windows with colliders that shatter on shots/melee/ramming!
  gs.addBox(-4.8, 0.55, faceZ, 6.6, 1.1, 0.46, martWallMat, { collider: true, raycast: true });
  gs.addBox(4.8, 0.55, faceZ, 6.6, 1.1, 0.46, martWallMat, { collider: true, raycast: true });
  [-6.8, -4.8, -2.8, 2.8, 4.8, 6.8].forEach((mx) => {
    gs.addBox(mx, 2.38, faceZ, 0.14, 2.56, 0.42, mats.darkMetalMat);
  });
  gs.addBox(0, 4.68, faceZ, 16.4, 2.05, 0.48, martWallMat, { collider: true, raycast: true, castShadow: enableShadows });
  gs.addBox(-1.52, 1.85, faceZ + martFront * 0.06, 0.18, 3.7, 0.5, mats.darkMetalMat);
  gs.addBox(1.52, 1.85, faceZ + martFront * 0.06, 0.18, 3.7, 0.5, mats.darkMetalMat);
  gs.addBox(0, 3.74, faceZ + martFront * 0.06, 3.22, 0.18, 0.5, mats.darkMetalMat);

  // Mart Cantilevered Overhang, Branded Fascia Sign & Rooftop HVAC
  gs.addBox(0, 4.05, faceZ + martFront * 1.15, 17.0, 0.26, 2.1, mats.darkMetalMat);
  gs.addBox(0, 4.95, faceZ + martFront * 0.34, 10.4, 1.45, 0.16, signMat);
  gs.addBox(0, 4.2, faceZ + martFront * 2.2, 17.2, 0.24, 0.14, brandMat);
  gs.addBox(0, 5.95, mz, 16.8, 0.5, 10.4, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  gs.addBox(-4.2, 6.6, mz, 2.6, 0.85, 2.0, mats.containerMat);
  gs.addBox(4.2, 6.5, mz, 1.6, 0.7, 1.6, mats.containerMat);

  // Exterior Ice Chest & Air/Water Kiosk outside Mart
  gs.addBox(-6.6, 0.62, faceZ + martFront * 0.85, 2.1, 1.15, 0.9, mats.ceramicMat, { collider: true, raycast: true });
  gs.addBox(-6.6, 0.72, faceZ + martFront * 1.32, 1.6, 0.45, 0.08, mats.policeBlueMat);
  gs.addBox(6.6, 0.95, faceZ + martFront * 0.85, 0.8, 1.85, 0.7, mats.robberRedMat, { collider: true, raycast: true });
  gs.addBox(6.6, 1.25, faceZ + martFront * 1.22, 0.55, 0.55, 0.08, mats.cyanNeonMat);

  // Interior: Stocked Snack Shelves, Illuminated Back-Wall Drink Coolers & Coffee Bar
  // (Leaving center checkout zone open for registerHeistSpot registers!)
  [-6.2, 6.2].forEach((sx) => {
    gs.addBox(sx, 0.95, mz - martFront * 0.8, 1.15, 1.9, 4.6, mats.darkMetalMat, { collider: true, raycast: true });
    gs.addBox(sx, 0.7, mz - martFront * 0.8, 1.22, 0.4, 4.1, mats.goldMat);
    gs.addBox(sx, 1.35, mz - martFront * 0.8, 1.22, 0.4, 4.1, mats.robberRedMat);
  });
  // Back-wall glowing glass-door beverage coolers
  [-5.2, 0, 5.2].forEach((kx) => {
    gs.addBox(kx, 1.5, backZ + martFront * 0.72, 3.6, 2.9, 0.9, mats.darkMetalMat, { collider: true, raycast: true });
    gs.addBox(kx, 1.5, backZ + martFront * 1.19, 3.2, 2.35, 0.08, mats.cyanNeonMat);
  });
  gs.addBox(0, 5.45, mz, 13.4, 0.12, 6.8, mats.interiorLightMat);

  gs.flush(ctx, cx, 0, cz);
  // Real breakable storefront windows on Gas Station Mart (with collider that clears on shatter!)
  spawnBreakableWindow(ctx, cx - 4.8, 2.38, cz + faceZ, 6.4, 2.56, 0.26, mats.bankGlassMat, true);
  spawnBreakableWindow(ctx, cx + 4.8, 2.38, cz + faceZ, 6.4, 2.56, 0.26, mats.bankGlassMat, true);
  [-12.5, 12.5].forEach((bx, i) => {
    spawnProp('bollard', cx + bx, cz + martFront * 8.2, 0, { skipRoadCheck: true, variant: i });
  });
}

/**
 * HEIST 9: MUSEO DE JUSTICIA (-300, -150) — Grand Neoclassical Royal Gallery & Dome
 */
export function buildUpgradedMuseum(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  addColBox: AddColBoxFn,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'MUSEO DE JUSTICIA', 'GALERÍA REAL · TESOROS HISTÓRICOS', {
    bg: '#1c1917',
    bg2: '#3f2e21',
    border: '#fbbf24',
    titleColor: '#fef9c3',
    subColor: '#fde68a',
    accentColor: '#f59e0b',
    emissiveHex: 0xfde047,
    emissiveIntensity: 0.42,
    icon: 'museum',
  });

  const mus = new BuildingBatcher();
  // Grand 3-Tier Marble Stepped Plinth & Ceremonial Red Carpet
  mus.addBox(0, 0.09, 2.5, 36.2, 0.18, 26.8, mats.stoneAshlarMat, { receiveShadow: enableShadows });
  mus.addBox(0, 0.22, 1.8, 34.4, 0.22, 24.8, mats.marbleMat, { collider: true, raycast: true, receiveShadow: enableShadows });
  mus.addBox(0, 0.35, 1.4, 5.6, 0.04, 22.8, mats.bankCarpetMat);
  mus.addBox(-2.85, 0.36, 1.4, 0.16, 0.04, 22.8, mats.goldMat);
  mus.addBox(2.85, 0.36, 1.4, 0.16, 0.04, 22.8, mats.goldMat);

  // Exterior Fluted Neoclassical Perimeter Walls
  mus.addBox(0, 5.1, -9.2, 30.8, 9.8, 2.2, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  mus.addBox(-14.4, 5.1, 0, 2.2, 9.8, 20.6, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  mus.addBox(14.4, 5.1, 0, 2.2, 9.8, 20.6, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Exterior wall pilasters & stone relief panels
  [-11.0, -5.5, 0, 5.5, 11.0].forEach((px) => {
    mus.addBox(px, 5.1, -10.45, 0.95, 9.8, 0.4, mats.bankTrimMat);
  });
  [-6.5, 0, 6.5].forEach((pz) => {
    mus.addBox(-15.65, 5.1, pz, 0.4, 9.8, 0.95, mats.bankTrimMat);
    mus.addBox(15.65, 5.1, pz, 0.4, 9.8, 0.95, mats.bankTrimMat);
    mus.addBox(-15.55, 5.4, pz, 0.18, 4.4, 3.6, mats.winLitMat);
    mus.addBox(15.55, 5.4, pz, 0.18, 4.4, 3.6, mats.winLitMat);
  });

  // Grand Classical Entablature, Stepped Pediment Gable, "MUSEO DE JUSTICIA" Frieze & Glass Dome
  mus.addBox(0, 10.2, 0.8, 33.6, 1.15, 22.8, mats.marbleMat, { collider: true, raycast: true, castShadow: enableShadows });
  mus.addBox(0, 11.05, 1.0, 34.6, 0.65, 23.4, mats.goldMat);
  // Crisp Illuminated Frieze Plaque on South Front
  mus.addBox(0, 10.25, 12.28, 17.6, 1.55, 0.16, signMat);
  // Stepped Triangular Classical Pediment above South Colonnade
  mus.addBox(0, 11.75, 11.2, 26.0, 0.85, 1.8, mats.marbleMat, { castShadow: enableShadows });
  mus.addBox(0, 12.55, 11.2, 18.6, 0.8, 1.7, mats.marbleMat);
  mus.addBox(0, 13.3, 11.2, 11.2, 0.75, 1.6, mats.goldMat);
  mus.addBox(0, 14.0, 11.2, 4.8, 0.65, 1.5, mats.marbleMat);
  // Central Rooftop Classical Drum & Glass-and-Gold Atrium Dome
  mus.addGeo(trackGeo(new THREE.CylinderGeometry(6.6, 7.0, 1.8, 20)), 0, 11.9, -1.5, mats.marbleMat, {
    castShadow: enableShadows,
  });
  mus.addGeo(trackGeo(new THREE.TorusGeometry(6.6, 0.22, 8, 24)), 0, 12.85, -1.5, mats.goldMat, {
    rotX: Math.PI / 2,
  });
  mus.addGeo(
    trackGeo(new THREE.SphereGeometry(6.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    0,
    12.85,
    -1.5,
    mats.bankGlassMat
  );
  for (let i = 0; i < 6; i++) {
    mus.addGeo(
      trackGeo(new THREE.TorusGeometry(6.28, 0.12, 6, 20, Math.PI)),
      0,
      12.85,
      -1.5,
      mats.goldMat,
      { rotY: (i * Math.PI) / 6 }
    );
  }
  mus.addGeo(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 2.0, 8)), 0, 19.8, -1.5, mats.goldMat);
  mus.addGeo(trackGeo(new THREE.SphereGeometry(0.45, 10, 8)), 0, 21.0, -1.5, mats.goldMat);

  // 6 Monumental Fluted South Portico Columns + Ceremonial Hanging Exhibition Banners
  const musColGeo = trackGeo(new THREE.CylinderGeometry(0.66, 0.78, 9.1, 14));
  [-12.2, -7.6, -3.3, 3.3, 7.6, 12.2].forEach((cx) => {
    mus.addGeo(musColGeo, cx, 4.95, 10.2, mats.marbleMat, { raycast: true, castShadow: enableShadows });
    addColBox(-300 + cx, 4.95, -150 + 10.2, 1.55, 9.1, 1.55);
    mus.addBox(cx, 0.55, 10.2, 2.05, 0.45, 2.05, mats.bankTrimMat);
    mus.addBox(cx, 9.5, 10.2, 2.1, 0.42, 2.1, mats.goldMat);
  });
  // Crimson & gold museum banners hanging between outer columns
  [-9.9, 9.9].forEach((bx) => {
    mus.addBox(bx, 6.6, 10.4, 2.1, 4.6, 0.12, mats.robberRedMat);
    mus.addBox(bx, 8.95, 10.4, 2.4, 0.18, 0.22, mats.goldMat);
    mus.addBox(bx, 4.25, 10.4, 2.4, 0.18, 0.22, mats.goldMat);
  });
  // Flanking grand entrance stone pedestals with golden urns
  [-15.2, 15.2].forEach((px) => {
    mus.addBox(px, 1.0, 12.4, 2.2, 1.8, 2.2, mats.stoneAshlarMat, { collider: true, raycast: true });
    mus.addGeo(trackGeo(new THREE.CylinderGeometry(0.65, 0.42, 1.1, 12)), px, 2.45, 12.4, mats.goldMat);
  });

  // --- GRAND GALLERY INTERIOR ---
  // 4 Ornate Gilded Pedestals (glass vitrines & relics spawned below as smashable JewelryCases!)
  [-9.5, 9.5].forEach((px) => {
    [-3.5, 3.5].forEach((pz) => {
      mus.addBox(px, 0.82, pz, 2.0, 1.32, 2.0, mats.marbleMat, { collider: true, raycast: true });
      mus.addBox(px, 1.52, pz, 2.2, 0.14, 2.2, mats.goldMat);
    });
  });
  // Framed Gold-Trimmed Masterpiece Paintings on North, West & East Gallery Walls
  [-7.5, 0, 7.5].forEach((px, i) => {
    mus.addBox(px, 4.4, -8.0, 4.4, 3.1, 0.22, mats.goldMat);
    mus.addBox(px, 4.4, -7.86, 3.8, 2.5, 0.1, i === 1 ? mats.policeBlueMat : mats.casinoPurpleMat);
  });
  [-3.8, 3.8].forEach((pz, i) => {
    [-13.18, 13.18].forEach((wx) => {
      mus.addBox(wx, 4.4, pz, 0.22, 3.0, 4.2, mats.goldMat);
      mus.addBox(wx + (wx < 0 ? 0.14 : -0.14), 4.4, pz, 0.1, 2.4, 3.6, i === 0 ? mats.robberRedMat : mats.awningBlueMat);
    });
  });
  // Marble Gallery Benches (provide great tactical cover!)
  [-5.2, 5.2].forEach((bx) => {
    mus.addBox(bx, 0.45, 0, 1.2, 0.62, 3.6, mats.marbleMat, { collider: true, raycast: true });
    mus.addBox(bx, 0.8, 0, 1.0, 0.1, 3.4, mats.bankCarpetMat);
  });
  mus.addBox(0, 9.45, -1.5, 14.0, 0.12, 1.2, mats.interiorLightMat);
  mus.flush(ctx, -300, 0, -150);

  // 4 Smashable Relic Vitrines inside Museo de Justicia (shoot/smash glass & loot $650 relics!)
  [
    [-309.5, -153.5],
    [-290.5, -153.5],
    [-309.5, -146.5],
    [-290.5, -146.5],
  ].forEach(([rx, rz], idx) => {
    spawnSmashableJewelryCase(ctx, mats, rx, rz, {
      reward: 650,
      locationName: 'Museo de Justicia',
      skipPedestal: true,
      glassY: 2.15,
      glassW: 1.55,
      glassH: 1.12,
      glassD: 1.55,
      jewelY: 2.15,
      jewelScale: 0.38,
      colorIdx: idx + 1,
      rotating: true,
    });
  });
}

/**
 * HEIST 10: TERMINAL PORTUARIA SUR — Upgraded Two-Story Customs Control Building (-300, 268)
 * + Container Yard Security Arch around Heist Spot (-300, 240)
 */
export function buildUpgradedSouthTerminalOffice(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'TERMINAL SUR', 'CONTROL ADUANERO · MUELLE', {
    bg: '#0f172a',
    bg2: '#1e293b',
    border: '#06b6d4',
    titleColor: '#f8fafc',
    subColor: '#67e8f9',
    accentColor: '#06b6d4',
    emissiveHex: 0x06b6d4,
    emissiveIntensity: 0.55,
    icon: 'port',
  });

  const adu = new BuildingBatcher();
  // Ground floor customs office (open 3.4m North doorway facing heist yard at local Z = -5.75)
  adu.addBox(0, 0.04, 0, 17.6, 0.08, 11.4, mats.facadeTileMat, { receiveShadow: enableShadows });
  adu.addBox(0, 4.4, 5.75, 18.4, 8.8, 0.55, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(-8.95, 4.4, 0, 0.55, 8.8, 12.0, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(8.95, 4.4, 0, 0.55, 8.8, 12.0, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(-5.45, 4.4, -5.75, 7.5, 8.8, 0.55, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(5.45, 4.4, -5.75, 7.5, 8.8, 0.55, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(0, 6.4, -5.75, 3.4, 4.8, 0.55, mats.citySlabMat, { collider: true, raycast: true, castShadow: enableShadows });

  // Maritime Steel Canopy, Windows, Security Columns & Crisp Backlit Sign
  adu.addBox(0, 4.15, -7.0, 5.6, 0.3, 2.2, mats.darkMetalMat);
  adu.addBox(0, 4.18, -8.12, 5.6, 0.2, 0.12, mats.hazardMat);
  adu.addBox(-5.4, 2.5, -6.08, 4.6, 2.4, 0.1, mats.winLitMat);
  adu.addBox(5.4, 2.5, -6.08, 4.6, 2.4, 0.1, mats.winLitMat);
  adu.addBox(0, 6.8, -6.12, 12.4, 1.95, 0.14, signMat);

  // Roof Deck + Upper Port Watchtower Control Cab & Rotating-Style Radar Dome
  adu.addBox(0, 9.0, 0, 19.6, 0.75, 13.2, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  adu.addBox(0, 10.9, 0.6, 11.4, 3.2, 7.6, mats.darkMetalMat, { castShadow: enableShadows });
  adu.addBox(0, 11.1, -3.26, 10.4, 1.65, 0.14, mats.cyanNeonMat);
  adu.addBox(-5.76, 11.1, 0.6, 0.14, 1.65, 6.4, mats.towerGlassMat);
  adu.addBox(5.76, 11.1, 0.6, 0.14, 1.65, 6.4, mats.towerGlassMat);
  adu.addBox(0, 12.7, 0.6, 12.6, 0.45, 8.6, mats.policeBlueMat);
  // Rooftop maritime radar mast & dome
  adu.addGeo(trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8)), 3.6, 14.1, 0.6, mats.darkMetalMat);
  adu.addGeo(trackGeo(new THREE.SphereGeometry(0.95, 12, 8)), 3.6, 15.6, 0.6, mats.ceramicMat);
  adu.addBox(-3.6, 13.7, 0.6, 0.16, 1.8, 0.16, mats.darkMetalMat);
  adu.addBox(-3.6, 14.7, 0.6, 0.24, 0.24, 0.24, mats.redLampMat);

  // Interior Customs Counter, Dispatch Monitors & Security Lockers
  adu.addBox(0, 0.56, 2.6, 6.8, 1.12, 1.35, mats.woodPlankMat, { collider: true, raycast: true });
  adu.addBox(-1.6, 1.36, 2.6, 0.9, 0.46, 0.12, mats.cyanNeonMat);
  adu.addBox(1.6, 1.36, 2.6, 0.9, 0.46, 0.12, mats.cyanNeonMat);
  adu.addBox(-7.4, 1.25, 2.4, 1.2, 2.5, 4.4, mats.darkMetalMat, { collider: true, raycast: true });
  adu.addBox(7.4, 1.25, 2.4, 1.2, 2.5, 4.4, mats.containerMat, { collider: true, raycast: true });
  adu.addBox(0, 8.45, 0, 11.5, 0.12, 1.1, mats.interiorLightMat);
  adu.flush(ctx, -300, 0, 268);

  // Security Inspection Gantry Arch framing the Terminal Sur Heist Spot (-300, 240)
  const arch = new BuildingBatcher();
  [-6.2, 6.2].forEach((ax) => {
    arch.addBox(ax, 3.6, 0, 0.9, 7.2, 0.9, mats.hazardMat, { collider: true, raycast: true });
    arch.addBox(ax, 0.35, 0, 1.4, 0.7, 1.4, mats.darkMetalMat, { collider: true, raycast: true });
  });
  arch.addBox(0, 7.1, 0, 13.6, 0.9, 1.1, mats.darkMetalMat);
  arch.addBox(0, 7.1, -0.58, 11.2, 0.55, 0.12, mats.cyanNeonMat);
  arch.addBox(0, 7.1, 0.58, 11.2, 0.55, 0.12, mats.cyanNeonMat);
  arch.addBox(0, 6.55, 0, 8.0, 0.12, 0.65, mats.interiorLightMat);
  arch.flush(ctx, -300, 0, 240);
}

/**
 * HEIST 11: BASE MILITAR OMEGA (-300, -90) — Fortified Compound, Watchtowers, Radar Dome,
 * Parked Armored Tank, Command Bunker & Classified Warhead/Arsenal Vault!
 * Cleanly fits inside verified empty block X ∈ [-328, -272], Z ∈ [-112, -68].
 */
export function buildMilitaryBase(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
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
  const oliveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4933, roughness: 0.78, metalness: 0.18 })
  );
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9a8966, roughness: 0.94, metalness: 0.02 })
  );
  const signMat = makeHeistSignMat(ctx, 'BASE MILITAR OMEGA', 'ZONA RESTRINGIDA · ARSENAL & OJIVA', {
    bg: '#1c2419',
    bg2: '#293523',
    border: '#ef4444',
    titleColor: '#f8fafc',
    subColor: '#fca5a5',
    accentColor: '#eab308',
    emissiveHex: 0xef4444,
    emissiveIntensity: 0.58,
    icon: 'military',
  });

  const mil = new BuildingBatcher();
  // Reinforced military concrete compound apron (52m x 40m)
  mil.addBox(0, 0.04, 0, 52.0, 0.08, 40.0, mats.citySlabMat, { receiveShadow: enableShadows });
  // Hazard yellow perimeter lane markings & helipad-style tactical crosshair in courtyard
  mil.addBox(12.0, 0.085, 0, 14.0, 0.02, 0.28, mats.stripeYellowMat);
  mil.addBox(12.0, 0.085, -5.2, 14.0, 0.02, 0.24, mats.stripeYellowMat);
  mil.addBox(12.0, 0.085, 5.2, 14.0, 0.02, 0.24, mats.stripeYellowMat);

  // Fortified Concrete Blast Walls (West, North, South + East with wide 10m armored gate Z ∈ [-5, +5])
  mil.addBox(-25.8, 2.6, 0, 1.2, 5.2, 41.2, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  mil.addBox(0, 2.6, -19.8, 52.8, 5.2, 1.2, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  mil.addBox(0, 2.6, 19.8, 52.8, 5.2, 1.2, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  // East perimeter blast walls flanking 10m gate
  mil.addBox(25.8, 2.6, -12.6, 1.2, 5.2, 15.6, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  mil.addBox(25.8, 2.6, 12.6, 1.2, 5.2, 15.6, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  // Hazard stripes & razor-steel crest along perimeter walls
  mil.addBox(-25.8, 5.32, 0, 1.35, 0.26, 41.4, mats.darkMetalMat);
  mil.addBox(0, 5.32, -19.8, 53.0, 0.26, 1.35, mats.darkMetalMat);
  mil.addBox(0, 5.32, 19.8, 53.0, 0.26, 1.35, mats.darkMetalMat);

  // East Fortified Gate Arch + Guardhouse Booth + Raised Striped Security Arm
  [-5.2, 5.2].forEach((gz) => {
    mil.addBox(25.8, 3.6, gz, 1.6, 7.2, 1.6, mats.hazardMat, { collider: true, raycast: true });
    mil.addBox(25.8, 7.35, gz, 1.8, 0.35, 1.8, mats.redLampMat);
  });
  mil.addBox(25.8, 7.0, 0, 1.8, 1.35, 12.6, mats.darkMetalMat, { collider: true, raycast: true });
  mil.addBox(26.75, 7.0, 0, 0.14, 1.15, 11.4, signMat);
  // Guardhouse booth beside North gate pier (windows spawned as breakable below!)
  mil.addBox(22.2, 0.55, -7.8, 4.0, 1.1, 3.8, oliveMat, { collider: true, raycast: true });
  mil.addBox(22.2, 3.1, -7.8, 4.4, 0.45, 4.2, mats.darkMetalMat, { collider: true, raycast: true });
  [
    [20.3, -9.6],
    [24.1, -9.6],
    [20.3, -6.0],
    [24.1, -6.0],
  ].forEach(([px, pz]) => {
    mil.addBox(px, 1.95, pz, 0.26, 2.0, 0.26, mats.darkMetalMat);
  });

  // 2 Elevated Perimeter Watchtowers (NE & SE corners) with breakable glass cabins
  [-16.4, 16.4].forEach((tz) => {
    [
      [21.0, tz - 1.6],
      [24.4, tz - 1.6],
      [21.0, tz + 1.6],
      [24.4, tz + 1.6],
    ].forEach(([lx, lz]) => {
      mil.addBox(lx, 3.4, lz, 0.42, 6.8, 0.42, mats.darkMetalMat, { collider: true, raycast: true });
    });
    mil.addBox(22.7, 6.95, tz, 4.4, 0.45, 4.4, mats.darkMetalMat, { collider: true, raycast: true });
    mil.addBox(22.7, 7.75, tz, 4.1, 1.15, 4.1, oliveMat);
    mil.addBox(22.7, 10.1, tz, 4.8, 0.42, 4.8, mats.darkMetalMat);
    mil.addBox(22.7, 10.5, tz, 0.3, 0.4, 0.3, mats.redLampMat);
  });

  // Main Fortified Command Bunker & Arsenal Hangar on West Side (local X ∈ [-22, -1], Z ∈ [-12, +12])
  // Wide East armored hangar bay open at local Z ∈ [-4.4, +4.4]
  mil.addBox(-11.5, 0.08, 0, 20.6, 0.08, 23.6, mats.facadeTileMat, { receiveShadow: enableShadows });
  mil.addBox(-21.8, 4.6, 0, 1.6, 9.2, 24.8, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-11.5, 4.6, -12.0, 21.8, 9.2, 1.6, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-11.5, 4.6, 12.0, 21.8, 9.2, 1.6, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-1.2, 4.6, -8.3, 1.4, 9.2, 7.8, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-1.2, 4.6, 8.3, 1.4, 9.2, 7.8, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-1.2, 6.85, 0, 1.4, 4.7, 8.8, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  // Hangar hazard portal trim & backlit bunker sign
  mil.addBox(-0.42, 4.65, 0, 0.32, 0.56, 9.4, mats.hazardMat);
  mil.addBox(-0.32, 7.4, 0, 0.14, 2.0, 14.8, signMat);
  // Sloped armor roof + rotating-style tactical radar dome + dual comms masts
  mil.addBox(-11.5, 9.5, 0, 23.2, 1.0, 26.2, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(-11.5, 10.15, 0, 23.4, 0.24, 26.4, mats.hazardMat);
  mil.addGeo(trackGeo(new THREE.CylinderGeometry(1.4, 1.8, 1.4, 12)), -14.5, 10.7, -5.5, mats.darkMetalMat);
  mil.addGeo(trackGeo(new THREE.SphereGeometry(2.6, 16, 10)), -14.5, 12.9, -5.5, mats.ceramicMat);
  mil.addBox(-8.0, 12.2, 6.0, 0.25, 4.6, 0.25, mats.darkMetalMat);
  mil.addBox(-8.0, 14.6, 6.0, 0.42, 0.42, 0.42, mats.redLampMat);

  // Command Bunker Interior: Tactical Map Console, Weapon Lockers, Ammo Crates & Ceiling Lights
  mil.addBox(-11.5, 8.7, -5.5, 16.0, 0.14, 0.9, mats.interiorLightMat);
  mil.addBox(-11.5, 8.7, 5.5, 16.0, 0.14, 0.9, mats.interiorLightMat);
  // Side weapon rack banks along North & South bunker walls
  [-18.0, -14.0, -10.0, -6.0].forEach((wx) => {
    [-10.2, 10.2].forEach((wz) => {
      mil.addBox(wx, 1.35, wz, 2.8, 2.6, 1.35, mats.darkMetalMat, { collider: true, raycast: true });
      mil.addBox(wx, 1.55, wz + (wz < 0 ? 0.72 : -0.72), 2.3, 1.6, 0.08, mats.greenLampMat);
    });
  });

  // North Munitions Shelter around Secondary Arsenal Heist Spot (local X=+8, Z=-11 -> world -292, -101)
  mil.addBox(8.0, 4.2, -14.2, 12.6, 0.4, 7.4, mats.darkMetalMat, { collider: true, raycast: true, castShadow: enableShadows });
  [2.2, 13.8].forEach((px) => {
    [-17.4, -10.8].forEach((pz) => {
      mil.addBox(px, 2.1, pz, 0.55, 4.2, 0.55, mats.hazardMat, { collider: true, raycast: true });
    });
  });
  // Sandbag defense breastworks & ammo pallets
  mil.addBox(14.5, 0.55, -14.2, 1.2, 1.1, 6.0, sandbagMat, { collider: true, raycast: true });
  mil.addBox(4.0, 0.65, -16.4, 2.8, 1.3, 1.8, mats.crateMat, { collider: true, raycast: true });
  mil.addBox(11.6, 0.65, -16.4, 2.6, 1.3, 1.8, mats.containerMat, { collider: true, raycast: true });

  // Detailed Parked 3D Main Battle Tank in South Motor Pool (local X=+10, Z=+12 -> world -290, -78)
  const tx = 10.0;
  const tz = 12.5;
  // Left & Right Armored Treads
  mil.addBox(tx, 0.55, tz - 1.65, 6.8, 1.1, 0.95, mats.darkMetalMat, { collider: true, raycast: true });
  mil.addBox(tx, 0.55, tz + 1.65, 6.8, 1.1, 0.95, mats.darkMetalMat, { collider: true, raycast: true });
  // Main Armored Hull
  mil.addBox(tx, 1.22, tz, 6.4, 1.05, 3.3, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addBox(tx + 3.0, 1.05, tz, 0.9, 0.72, 3.1, oliveMat, { rotZ: -0.4 });
  // Turret + Long Main Cannon Barrel pointing East toward gate + Commander Cupola
  mil.addBox(tx - 0.3, 2.15, tz, 3.6, 0.92, 2.4, oliveMat, { collider: true, raycast: true, castShadow: enableShadows });
  mil.addGeo(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 10)),
    tx + 3.8,
    2.18,
    tz,
    mats.darkMetalMat,
    { rotZ: Math.PI / 2 }
  );
  mil.addGeo(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 10)),
    tx + 6.3,
    2.18,
    tz,
    mats.darkMetalMat,
    { rotZ: Math.PI / 2 }
  );
  mil.addGeo(trackGeo(new THREE.CylinderGeometry(0.45, 0.48, 0.34, 10)), tx - 0.8, 2.75, tz - 0.55, mats.darkMetalMat);
  // Sandbag defensive perimeter around gate courtyard
  mil.addBox(17.5, 0.55, 7.6, 4.6, 1.1, 1.1, sandbagMat, { collider: true, raycast: true });

  mil.flush(ctx, -300, 0, -90);

  // Rotating Radar Dish on Bunker Roof!
  const radarDish = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.95, 0.22)), mats.hazardMat);
  radarDish.position.set(-300 - 8.0, 11.4, -90 + 6.0);
  ctx.group.add(radarDish);
  ctx.addAnimatedRotor?.(radarDish);

  // Breakable Guardhouse & Watchtower Windows!
  spawnBreakableWindow(ctx, -300 + 24.1, 1.95, -90 - 7.8, 0.16, 1.55, 3.2, mats.bankGlassMat, true);
  spawnBreakableWindow(ctx, -300 + 22.2, 1.95, -90 - 5.95, 3.2, 1.55, 0.16, mats.bankGlassMat, true);
  [-16.4, 16.4].forEach((wz) => {
    spawnBreakableWindow(ctx, -300 + 24.75, 9.1, -90 + wz, 0.16, 1.5, 3.7, mats.bankGlassMat, false);
    spawnBreakableWindow(ctx, -300 + 20.65, 9.1, -90 + wz, 0.16, 1.5, 3.7, mats.bankGlassMat, false);
  });

  // Destructible military gate bollards
  [-6.8, 6.8].forEach((bz, i) => {
    spawnProp('bollard', -300 + 27.6, -90 + bz, 0, { skipRoadCheck: true, variant: i });
  });
}

/**
 * HEIST 12: CYBER TECH & FARMACIA 24H (-300, +90) — Modern High-Tech Electronics & Pharmacy Boutique
 * Features 4 breakable glass storefront windows, 2 fast cash registers & 2 smashable luxury display cases!
 * Cleanly fits inside verified empty block X ∈ [-328, -272], Z ∈ [+68, +112].
 */
export function buildTechPharmacyStore(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  spawnProp: SpawnDestructibleFn,
  enableShadows: boolean
): void {
  const signMat = makeHeistSignMat(ctx, 'CYBER TECH & FARMACIA', 'ELECTRÓNICA · RELOJES · 24H', {
    bg: '#0f172a',
    bg2: '#1e1b4b',
    border: '#ec4899',
    titleColor: '#f8fafc',
    subColor: '#f9a8d4',
    accentColor: '#22c55e',
    emissiveHex: 0xec4899,
    emissiveIntensity: 0.68,
    icon: 'tech',
  });

  const shop = new BuildingBatcher();
  // Glossy tile floor (24m x 20m)
  shop.addBox(0, 0.04, 0, 24.0, 0.08, 20.0, mats.ceramicMat, { receiveShadow: enableShadows });
  // Perimeter walls (East front open with wide 5.6m doorway + 2 huge breakable glass bays!)
  shop.addBox(-12.0, 4.2, 0, 1.2, 8.4, 21.0, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  shop.addBox(0, 4.2, -10.2, 25.0, 8.4, 1.2, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  shop.addBox(0, 4.2, 10.2, 25.0, 8.4, 1.2, mats.buildingConcreteMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  // East storefront piers + low sills + lintel above breakable glass bays (Z ∈ [-9.2, -3.2] and [+3.2, +9.2])
  shop.addBox(12.0, 0.55, -6.2, 0.9, 1.1, 6.4, mats.darkMetalMat, { collider: true, raycast: true });
  shop.addBox(12.0, 0.55, 6.2, 0.9, 1.1, 6.4, mats.darkMetalMat, { collider: true, raycast: true });
  shop.addBox(12.0, 6.2, 0, 1.2, 4.4, 21.0, mats.darkMetalMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  [-9.6, -2.95, 2.95, 9.6].forEach((pz) => {
    shop.addBox(12.0, 2.1, pz, 0.95, 4.2, 0.65, mats.darkMetalMat, { collider: true, raycast: true });
  });

  // Glowing East Storefront Canopy, Neon Accent Trim & Backlit Sign
  shop.addBox(13.6, 4.25, 0, 3.0, 0.36, 20.4, mats.darkMetalMat, { collider: true, raycast: true });
  shop.addBox(15.14, 4.25, 0, 0.14, 0.24, 20.4, mats.cyanNeonMat);
  shop.addBox(12.75, 6.65, 0, 0.52, 2.2, 16.8, mats.darkMetalMat);
  shop.addBox(13.06, 6.65, 0, 0.14, 1.95, 16.0, signMat);
  // Glowing green pharmacy cross emblem on roof corner
  shop.addBox(12.4, 9.7, -8.2, 0.45, 2.2, 0.72, mats.greenLampMat);
  shop.addBox(12.4, 9.7, -8.2, 0.45, 0.72, 2.2, mats.greenLampMat);

  // Roof + HVAC units
  shop.addBox(0, 8.6, 0, 26.2, 0.9, 22.0, mats.darkMetalMat, {
    collider: true,
    raycast: true,
    castShadow: enableShadows,
  });
  shop.addBox(-4.5, 9.6, -4.0, 3.6, 1.2, 2.6, mats.containerMat);
  shop.addBox(-4.5, 9.6, 4.0, 3.2, 1.2, 2.6, mats.containerMat);

  // Interior: Pharmacy Back-Wall Shelves (West) + Tech Display Tables + Bright Lights
  shop.addBox(-10.4, 1.65, 0, 1.2, 3.3, 16.0, mats.ceramicMat, { collider: true, raycast: true });
  for (let pz = -6.0; pz <= 6.0; pz += 3.0) {
    shop.addBox(-9.75, 1.8, pz, 0.12, 2.2, 2.4, mats.greenLampMat);
  }
  // North & South tech display wall counters
  [-8.6, 8.6].forEach((sz) => {
    shop.addBox(-2.0, 0.58, sz, 11.0, 1.16, 1.3, mats.darkMetalMat, { collider: true, raycast: true });
    shop.addBox(-2.0, 1.22, sz, 11.2, 0.1, 1.4, mats.cyanNeonMat);
  });
  shop.addBox(0, 7.9, -4.5, 18.0, 0.12, 0.9, mats.interiorLightMat);
  shop.addBox(0, 7.9, 4.5, 18.0, 0.12, 0.9, mats.interiorLightMat);

  shop.flush(ctx, -300, 0, 90);

  // 2 Huge Breakable East Storefront Windows WITH colliders (shoot/smash/ram right into the shop!)
  spawnBreakableWindow(ctx, -300 + 12.0, 2.55, 90 - 6.2, 0.24, 2.9, 5.9, mats.bankGlassMat, true);
  spawnBreakableWindow(ctx, -300 + 12.0, 2.55, 90 + 6.2, 0.24, 2.9, 5.9, mats.bankGlassMat, true);
  // 2 Breakable Side Showcase Windows on North & South facades
  spawnBreakableWindow(ctx, -300 + 3.5, 2.55, 90 - 10.85, 6.2, 2.8, 0.18, mats.winLitMat, false);
  spawnBreakableWindow(ctx, -300 + 3.5, 2.55, 90 + 10.85, 6.2, 2.8, 0.18, mats.winLitMat, false);

  // 2 Smashable High-Tech & Luxury Watch Display Cases inside!
  spawnSmashableJewelryCase(ctx, mats, -300 - 4.2, 90 - 3.6, {
    reward: 500,
    locationName: 'Cyber Tech 24H',
    colorIdx: 0,
    enableShadows,
  });
  spawnSmashableJewelryCase(ctx, mats, -300 - 4.2, 90 + 3.6, {
    reward: 500,
    locationName: 'Cyber Tech 24H',
    colorIdx: 1,
    enableShadows,
  });

  [-4.2, 4.2].forEach((bz, i) => {
    spawnProp('bollard', -300 + 15.6, 90 + bz, 0, { skipRoadCheck: true, variant: i });
  });
}

/**
 * HEIST 13: CONVOY BLINDADO (+40, +214) — Staged Armored Bank-Truck Ambush Plaza
 * 2 detailed 3D Armored Cash Transports, open vault doors, tactical roadblock barriers & breakable cab glass!
 * Cleanly fits inside verified empty block X ∈ [+15, +63], Z ∈ [+196, +248].
 */
export function buildArmoredConvoyHeist(
  ctx: CityBuildContext,
  mats: HeistBuildingMaterials,
  enableShadows: boolean
): void {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ctx.geometries.push(g);
    return g;
  };
  const signMat = makeHeistSignMat(ctx, 'CONVOY BLINDADO', 'TRANSPORTE DE ORO · RESERVA', {
    bg: '#1c1917',
    bg2: '#431407',
    border: '#f97316',
    titleColor: '#fff7ed',
    subColor: '#fdba74',
    accentColor: '#f97316',
    emissiveHex: 0xf97316,
    emissiveIntensity: 0.62,
    icon: 'convoy',
  });

  const cv = new BuildingBatcher();
  // Paved security transfer plaza
  cv.addBox(0, 0.04, 0, 32.0, 0.08, 30.0, mats.citySlabMat, { receiveShadow: enableShadows });
  cv.addBox(0, 0.085, 0, 14.0, 0.02, 24.0, mats.roadMat);
  [-6.8, 6.8].forEach((lx) => {
    cv.addBox(lx, 0.095, 0, 0.25, 0.02, 23.0, mats.stripeYellowMat);
  });

  const addArmoredTruck = (ox: number, oz: number, openRear: boolean) => {
    // Heavy chassis + wheels
    cv.addBox(ox, 0.72, oz, 2.7, 0.65, 7.6, mats.darkMetalMat, { collider: true, raycast: true });
    [-1.42, 1.42].forEach((wx) => {
      [-2.4, 2.2].forEach((wz) => {
        cv.addGeo(
          trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.42, 12)),
          ox + wx,
          0.58,
          oz + wz,
          mats.darkMetalMat,
          { rotZ: Math.PI / 2 }
        );
      });
    });
    // Armored cargo box + blue/gold security stripe
    cv.addBox(ox, 2.15, oz + 0.85, 2.85, 2.45, 5.4, mats.policeBlueMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    cv.addBox(ox, 2.15, oz + 0.85, 2.94, 0.36, 5.45, mats.goldMat);
    // Front armored cab
    cv.addBox(ox, 1.85, oz - 2.7, 2.65, 1.95, 2.1, mats.policeBlueMat, {
      collider: true,
      raycast: true,
      castShadow: enableShadows,
    });
    cv.addBox(ox, 1.05, oz - 3.82, 2.75, 0.45, 0.35, mats.hazardMat);
    // Roof emergency lightbar
    cv.addBox(ox - 0.55, 2.98, oz - 2.6, 0.65, 0.24, 0.34, mats.redLampMat);
    cv.addBox(ox + 0.55, 2.98, oz - 2.6, 0.65, 0.24, 0.34, mats.cyanNeonMat);
    if (openRear) {
      // Swung-open armored rear vault doors facing +Z (toward heist spot!)
      cv.addBox(ox - 1.55, 2.05, oz + 4.05, 0.18, 2.2, 1.25, mats.darkMetalMat, { rotY: -0.45 });
      cv.addBox(ox + 1.55, 2.05, oz + 4.05, 0.18, 2.2, 1.25, mats.darkMetalMat, { rotY: 0.45 });
      // Interior gleaming gold stacks visible at rear lip
      cv.addBox(ox, 1.45, oz + 3.45, 1.9, 0.72, 0.65, mats.goldMat);
    }
  };

  // Main Gold Bullion Truck parked North of heist spot, open rear doors facing (40, 214)
  addArmoredTruck(0, -6.8, true);
  // Lead Escort Armored Truck angled slightly on East flank
  addArmoredTruck(7.8, 5.2, false);

  // Overhead Checkpoint Security Gantry & Backlit Sign
  [-9.5, 9.5].forEach((gx) => {
    cv.addBox(gx, 3.2, -12.5, 0.9, 6.4, 0.9, mats.hazardMat, { collider: true, raycast: true });
  });
  cv.addBox(0, 6.2, -12.5, 20.2, 1.1, 1.1, mats.darkMetalMat);
  cv.addBox(0, 6.2, -11.9, 13.8, 1.65, 0.16, signMat);
  cv.addBox(0, 6.2, -13.1, 13.8, 1.65, 0.16, signMat);

  // Concrete Jersey Barriers & Security Cover Crates around ambush perimeter
  [
    [-8.8, -1.5, 0],
    [-8.8, 6.5, 0],
    [10.2, -4.5, 0],
    [-4.2, 11.4, Math.PI / 2],
    [4.2, 11.4, Math.PI / 2],
  ].forEach(([bx, bz, ry]) => {
    cv.addBox(bx, 0.55, bz, 0.9, 1.1, 4.4, mats.buildingConcreteMat, {
      rotY: ry,
      collider: true,
      raycast: true,
    });
    cv.addBox(bx, 1.12, bz, 0.95, 0.14, 4.45, mats.hazardMat, { rotY: ry });
  });

  cv.flush(ctx, 40, 0, 214);

  // Breakable Armored Truck Windshields!
  spawnBreakableWindow(ctx, 40, 2.25, 214 - 6.8 - 3.78, 2.1, 0.78, 0.16, mats.bankGlassMat, false);
  spawnBreakableWindow(ctx, 40 + 7.8, 2.25, 214 + 5.2 - 3.78, 2.1, 0.78, 0.16, mats.bankGlassMat, false);
}
