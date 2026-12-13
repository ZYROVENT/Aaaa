import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface BatchCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  cx?: number;
  cz?: number;
  halfW?: number;
  halfD?: number;
  rotY?: number;
}

export interface BatchBuildTarget {
  group: THREE.Group;
  raycastMeshes: THREE.Mesh[];
  geometries: THREE.BufferGeometry[];
  addBoxCollider?: (c: BatchCollider) => void;
}

export interface BatchPieceOptions {
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  collider?: boolean;
  raycast?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

interface RawPiece {
  geo: THREE.BufferGeometry;
  pos: THREE.Vector3;
  euler: THREE.Euler;
  scale: THREE.Vector3;
  mat: THREE.Material;
  raycast: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
}

interface LocalCollider {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
}

export interface CompiledBuildingPart {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  raycast: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
}

export interface CompiledBuildingTemplate {
  parts: CompiledBuildingPart[];
  colliders: LocalCollider[];
}

const unitBoxCache = new THREE.BoxGeometry(1, 1, 1);

function normalizeForMerge(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4
): THREE.BufferGeometry {
  const cloned = source.index ? source.toNonIndexed() : source.clone();
  // Keep only standard attributes so heterogeneous primitives merge cleanly.
  for (const key of Object.keys(cloned.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      cloned.deleteAttribute(key);
    }
  }
  if (!cloned.getAttribute('normal')) {
    cloned.computeVertexNormals();
  }
  if (!cloned.getAttribute('uv')) {
    const count = cloned.getAttribute('position').count;
    cloned.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  cloned.applyMatrix4(matrix);
  return cloned;
}

/**
 * Collects static geometry pieces for a single building/object and merges them
 * by material + render flags so each building emits minimal draw calls without
 * world-wide chunk deformation.
 */
export class BuildingBatcher {
  private pieces: RawPiece[] = [];
  private colliders: LocalCollider[] = [];

  addBox(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    opts: BatchPieceOptions = {}
  ): void {
    if (w <= 0 || h <= 0 || d <= 0) return;
    const rotX = opts.rotX ?? 0;
    const rotY = opts.rotY ?? 0;
    const rotZ = opts.rotZ ?? 0;

    this.pieces.push({
      geo: unitBoxCache,
      pos: new THREE.Vector3(cx, cy, cz),
      euler: new THREE.Euler(rotX, rotY, rotZ),
      scale: new THREE.Vector3(w, h, d),
      mat,
      raycast: opts.raycast ?? false,
      castShadow: opts.castShadow ?? false,
      receiveShadow: opts.receiveShadow ?? true,
    });

    if (opts.collider) {
      this.colliders.push({ cx, cy, cz, w, h, d });
    }
  }

  addGeo(
    geo: THREE.BufferGeometry,
    cx: number,
    cy: number,
    cz: number,
    mat: THREE.Material,
    opts: BatchPieceOptions = {}
  ): void {
    this.pieces.push({
      geo,
      pos: new THREE.Vector3(cx, cy, cz),
      euler: new THREE.Euler(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0),
      scale: new THREE.Vector3(1, 1, 1),
      mat,
      raycast: opts.raycast ?? false,
      castShadow: opts.castShadow ?? false,
      receiveShadow: opts.receiveShadow ?? true,
    });
  }

  compile(trackGeometries?: THREE.BufferGeometry[]): CompiledBuildingTemplate {
    const groups = new Map<
      string,
      {
        mat: THREE.Material;
        raycast: boolean;
        castShadow: boolean;
        receiveShadow: boolean;
        geos: THREE.BufferGeometry[];
      }
    >();

    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();

    for (const p of this.pieces) {
      if (p.scale.x <= 0 || p.scale.y <= 0 || p.scale.z <= 0) continue;
      const key = `${p.mat.uuid}|${p.raycast ? 1 : 0}|${p.castShadow ? 1 : 0}|${p.receiveShadow ? 1 : 0}`;
      let grp = groups.get(key);
      if (!grp) {
        grp = {
          mat: p.mat,
          raycast: p.raycast,
          castShadow: p.castShadow,
          receiveShadow: p.receiveShadow,
          geos: [],
        };
        groups.set(key, grp);
      }
      quat.setFromEuler(p.euler);
      mat4.compose(p.pos, quat, p.scale);
      grp.geos.push(normalizeForMerge(p.geo, mat4));
    }

    const parts: CompiledBuildingPart[] = [];
    for (const grp of groups.values()) {
      const merged =
        grp.geos.length === 1 ? grp.geos[0] : mergeGeometries(grp.geos, false);
      if (grp.geos.length > 1) {
        for (const g of grp.geos) g.dispose();
      }
      if (!merged) continue;
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      if (trackGeometries) trackGeometries.push(merged);
      parts.push({
        geo: merged,
        mat: grp.mat,
        raycast: grp.raycast,
        castShadow: grp.castShadow,
        receiveShadow: grp.receiveShadow,
      });
    }

    return {
      parts,
      colliders: [...this.colliders],
    };
  }

  flush(
    target: BatchBuildTarget,
    originX = 0,
    originY = 0,
    originZ = 0,
    rotY = 0
  ): void {
    const template = this.compile(target.geometries);
    instantiateCompiledBuilding(template, target, originX, originY, originZ, rotY);
  }
}

export function instantiateCompiledBuilding(
  template: CompiledBuildingTemplate,
  target: BatchBuildTarget,
  originX: number,
  originY: number,
  originZ: number,
  rotY = 0
): void {
  for (const part of template.parts) {
    const mesh = new THREE.Mesh(part.geo, part.mat);
    mesh.position.set(originX, originY, originZ);
    if (rotY !== 0) mesh.rotation.y = rotY;
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = part.receiveShadow;
    target.group.add(mesh);
    if (part.raycast) {
      target.raycastMeshes.push(mesh);
    }
  }

  if (target.addBoxCollider) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    for (const c of template.colliders) {
      const wx = originX + c.cx * cos + c.cz * sin;
      const wz = originZ - c.cx * sin + c.cz * cos;
      const wy = originY + c.cy;
      if (Math.abs(rotY) < 0.001) {
        target.addBoxCollider({
          minX: wx - c.w / 2,
          maxX: wx + c.w / 2,
          minY: wy - c.h / 2,
          maxY: wy + c.h / 2,
          minZ: wz - c.d / 2,
          maxZ: wz + c.d / 2,
        });
      } else {
        const hw = c.w / 2;
        const hd = c.d / 2;
        const absCos = Math.abs(cos);
        const absSin = Math.abs(sin);
        const ex = hw * absCos + hd * absSin;
        const ez = hw * absSin + hd * absCos;
        target.addBoxCollider({
          minX: wx - ex,
          maxX: wx + ex,
          minY: wy - c.h / 2,
          maxY: wy + c.h / 2,
          minZ: wz - ez,
          maxZ: wz + ez,
          cx: wx,
          cz: wz,
          halfW: hw,
          halfD: hd,
          rotY,
        });
      }
    }
  }
}
