import * as THREE from 'three';

interface ParticleItem {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  gravity: number;
  baseScale: number;
  bounceFloor: boolean;
  colorHex: number;
}

interface TracerItem {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  thickness: number;
  length: number;
  colorHex: number;
}

const SPARK_CAPACITY = 190;
const SHELL_CAPACITY = 36;
const TRACER_CAPACITY = 32;

const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

export class ParticlePool {
  private group = new THREE.Group();
  private sparks: ParticleItem[] = [];
  private shells: ParticleItem[] = [];
  private tracers: TracerItem[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private shellMesh: THREE.InstancedMesh;
  private tracerMesh: THREE.InstancedMesh;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    // 1. Cubic Voxel Spark & Debris Instanced Pool (1 draw call for all 190 particles)
    const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.geometries.push(sparkGeo);
    this.materials.push(sparkMat);
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_CAPACITY);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _color.setHex(0xffaa33);
    for (let i = 0; i < SPARK_CAPACITY; i++) {
      this.sparkMesh.setColorAt(i, _color);
      this.sparks.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        pos: new THREE.Vector3(),
        rot: new THREE.Euler(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        gravity: 14,
        baseScale: 1,
        bounceFloor: false,
        colorHex: 0xffaa33,
      });
    }
    this.sparkMesh.count = 0;
    this.group.add(this.sparkMesh);

    // 2. Brass Shell Casings Instanced Pool (1 draw call for all 36 shells)
    const shellGeo = new THREE.BoxGeometry(0.024, 0.024, 0.056);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.85,
      roughness: 0.25,
    });
    this.geometries.push(shellGeo);
    this.materials.push(shellMat);
    this.shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, SHELL_CAPACITY);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < SHELL_CAPACITY; i++) {
      this.shells.push({
        active: false,
        life: 0,
        maxLife: 1.5,
        pos: new THREE.Vector3(),
        rot: new THREE.Euler(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        gravity: 16,
        baseScale: 1,
        bounceFloor: true,
        colorHex: 0xd9a441,
      });
    }
    this.shellMesh.count = 0;
    this.group.add(this.shellMesh);

    // 3. Bullet Tracer Streaks Instanced Pool (1 draw call for all 32 tracers)
    const tracerGeo = new THREE.BoxGeometry(0.036, 1, 0.036);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.geometries.push(tracerGeo);
    this.materials.push(tracerMat);
    this.tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, TRACER_CAPACITY);
    this.tracerMesh.frustumCulled = false;
    this.tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _color.setHex(0xfbbf24);
    for (let i = 0; i < TRACER_CAPACITY; i++) {
      this.tracerMesh.setColorAt(i, _color);
      this.tracers.push({
        active: false,
        life: 0,
        maxLife: 0.08,
        pos: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        thickness: 1,
        length: 1,
        colorHex: 0xfbbf24,
      });
    }
    this.tracerMesh.count = 0;
    this.group.add(this.tracerMesh);
  }

  public spawnImpactSparks(
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    colorHex: number,
    count = 10,
    scale = 1
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.24 + Math.random() * 0.26;
      p.gravity = 13;
      p.baseScale = (0.7 + Math.random() * 0.9) * scale;
      p.bounceFloor = true;
      p.pos.copy(pos);
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = colorHex;

      p.vel.set(
        normal.x * (2.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 4.5,
        normal.y * (2.5 + Math.random() * 4.5) + Math.random() * 3.5,
        normal.z * (2.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 4.5
      );
      p.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      spawned++;
    }
  }

  public spawnVoxelBurst(
    pos: THREE.Vector3,
    colorHex: number,
    count = 18,
    palette?: [number, number, number]
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.45;
      p.gravity = 16;
      p.baseScale = 1.4 + Math.random() * 1.6;
      p.bounceFloor = true;
      p.pos.copy(pos).addScaledVector(_up, 0.9);
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = palette
        ? palette[spawned % palette.length]
        : spawned % 3 === 0
        ? 0xf8fafc
        : colorHex;

      const ang = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 6.8;
      p.vel.set(Math.cos(ang) * spd, 3.4 + Math.random() * 5.8, Math.sin(ang) * spd);
      p.rotVel.set(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
      );
      spawned++;
    }
  }

  public spawnExplosionGibs(
    pos: THREE.Vector3,
    palette?: [number, number, number],
    count = 26
  ): void {
    let spawned = 0;
    const defaultCols = [0xef4444, 0xf97316, 0xfacc15, 0x334155];
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.72 + Math.random() * 0.52;
      p.gravity = 19;
      p.baseScale = 2.0 + Math.random() * 2.1;
      p.bounceFloor = true;
      p.pos.copy(pos).addScaledVector(_up, 0.95);
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex =
        palette && spawned % 2 === 0
          ? palette[spawned % palette.length]
          : defaultCols[spawned % defaultCols.length];

      const ang = Math.random() * Math.PI * 2;
      const spd = 4.5 + Math.random() * 11.5;
      p.vel.set(Math.cos(ang) * spd, 5.5 + Math.random() * 9.5, Math.sin(ang) * spd);
      p.rotVel.set(
        (Math.random() - 0.5) * 22,
        (Math.random() - 0.5) * 22,
        (Math.random() - 0.5) * 22
      );
      spawned++;
    }
  }

  public spawnSlashArc(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    comboIndex: number
  ): void {
    const count = 14;
    let spawned = 0;
    const slope = comboIndex % 2 === 0 ? -0.55 : 0.15;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      const t = spawned / (count - 1) - 0.5;
      const dirSign = comboIndex % 2 === 0 ? 1 : -1;
      const lat = t * 1.45 * dirSign;
      const vert = t * slope * 1.1 + 0.08;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.16 + Math.random() * 0.08;
      p.gravity = 2;
      p.baseScale = 0.75 + Math.random() * 0.45;
      p.bounceFloor = false;
      p.pos
        .copy(origin)
        .addScaledVector(forward, 1.35 - Math.abs(t) * 0.4)
        .addScaledVector(right, lat)
        .addScaledVector(up, vert);
      p.rot.set(0, 0, 0);
      p.colorHex = spawned % 3 === 0 ? 0xf8fafc : 0x22d3ee;

      p.vel
        .copy(forward)
        .multiplyScalar(2.4)
        .addScaledVector(right, dirSign * 1.8)
        .addScaledVector(up, slope * 1.4);
      p.rotVel.set(12, 12, 12);
      spawned++;
    }
  }

  public spawnSlideDust(pos: THREE.Vector3, slideDir: THREE.Vector3, count = 4): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.24 + Math.random() * 0.16;
      p.gravity = 5.5;
      p.baseScale = 0.85 + Math.random() * 0.65;
      p.bounceFloor = false;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + 0.08 + Math.random() * 0.1,
        pos.z + (Math.random() - 0.5) * 0.45
      );
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = spawned % 2 === 0 ? 0xcbd5e1 : 0x94a3b8;

      p.vel.set(
        -slideDir.x * (1.5 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4,
        1.1 + Math.random() * 1.8,
        -slideDir.z * (1.5 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4
      );
      p.rotVel.set(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9
      );
      spawned++;
    }
  }

  public spawnExplosion(pos: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 42; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.48;
      p.gravity = 10;
      p.baseScale = 2.0 + Math.random() * 3.0;
      p.bounceFloor = true;
      p.pos.copy(pos).addScaledVector(_up, 0.55);
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = spawned % 3 === 0 ? 0xfef08a : spawned % 2 === 0 ? 0xf97316 : 0xef4444;

      const angle = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 14;
      p.vel.set(Math.cos(angle) * spd, 4 + Math.random() * 11, Math.sin(angle) * spd);
      p.rotVel.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );
      spawned++;
    }
  }

  /** Humo del motor dañado: sube despacio y se disipa */
  public spawnSmokePuff(pos: THREE.Vector3, dark = false, count = 2): void {
    let spawned = 0;
    const shades = dark ? [0x111827, 0x1f2937, 0x334155] : [0x334155, 0x475569, 0x64748b];
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.9 + Math.random() * 0.7;
      p.gravity = -1.6;
      p.baseScale = 2.1 + Math.random() * 2.4;
      p.bounceFloor = false;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + (Math.random() - 0.5) * 0.25,
        pos.z + (Math.random() - 0.5) * 0.55
      );
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = shades[spawned % shades.length];
      p.vel.set(
        (Math.random() - 0.5) * 1.1,
        1.6 + Math.random() * 1.9,
        (Math.random() - 0.5) * 1.1
      );
      p.rotVel.set(
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 2.4
      );
      spawned++;
    }
  }

  /** Llamas cortas del motor incendiado o del coche calcinado */
  public spawnFireBurst(pos: THREE.Vector3, count = 3, scale = 1): void {
    let spawned = 0;
    const cols = [0xf97316, 0xfacc15, 0xef4444, 0xfbbf24];
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.gravity = -4.2;
      p.baseScale = (1.5 + Math.random() * 1.8) * scale;
      p.bounceFloor = false;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.5,
        pos.y + (Math.random() - 0.5) * 0.2,
        pos.z + (Math.random() - 0.5) * 0.5
      );
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.colorHex = cols[spawned % cols.length];
      p.vel.set(
        (Math.random() - 0.5) * 1.6,
        2.4 + Math.random() * 2.6,
        (Math.random() - 0.5) * 1.6
      );
      p.rotVel.set(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8
      );
      spawned++;
    }
  }

  public spawnShellCasing(pos: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3): void {
    let s: ParticleItem | null = null;
    for (let i = 0; i < this.shells.length; i++) {
      if (!this.shells[i].active) {
        s = this.shells[i];
        break;
      }
    }
    if (!s) return;
    s.active = true;
    s.life = 0;
    s.maxLife = 1.4;
    s.baseScale = 1;
    s.pos.copy(pos);
    s.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);

    s.vel
      .copy(right)
      .multiplyScalar(2.1 + Math.random() * 0.9)
      .addScaledVector(up, 1.8 + Math.random() * 0.7);
    s.rotVel.set(14 + Math.random() * 10, 10 + Math.random() * 10, 12);
  }

  public spawnTracer(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness = 1,
    duration = 0.08
  ): void {
    let t: TracerItem | null = null;
    for (let i = 0; i < this.tracers.length; i++) {
      if (!this.tracers[i].active) {
        t = this.tracers[i];
        break;
      }
    }
    if (!t) return;
    _tmpDir.subVectors(end, start);
    const len = _tmpDir.length();
    if (len < 0.05) return;
    _tmpDir.divideScalar(len);
    _tmpMid.addVectors(start, end).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_up, _tmpDir);

    t.active = true;
    t.life = 0;
    t.maxLife = duration;
    t.pos.copy(_tmpMid);
    t.quat.copy(_quat);
    t.thickness = thickness;
    t.length = len;
    t.colorHex = colorHex;
  }

  public update(dt: number, groundHeightFn: (x: number, z: number) => number): void {
    // 1. Sparks & debris
    let activeSparks = 0;
    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      if (p.bounceFloor) {
        const floorY = groundHeightFn(p.pos.x, p.pos.z) + 0.06;
        if (p.pos.y < floorY) {
          p.pos.y = floorY;
          p.vel.y = Math.abs(p.vel.y) * 0.4;
          p.vel.x *= 0.7;
          p.vel.z *= 0.7;
        }
      }
      const ratio = 1 - p.life / p.maxLife;
      const s = Math.max(0.04, p.baseScale * ratio);
      _quat.setFromEuler(p.rot);
      _scale.setScalar(s);
      _mat4.compose(p.pos, _quat, _scale);
      this.sparkMesh.setMatrixAt(activeSparks, _mat4);
      _color.setHex(p.colorHex);
      this.sparkMesh.setColorAt(activeSparks, _color);
      activeSparks++;
    }
    if (activeSparks > 0 || this.sparkMesh.count !== 0) {
      this.sparkMesh.count = activeSparks;
      if (activeSparks > 0) {
        this.sparkMesh.instanceMatrix.needsUpdate = true;
        if (this.sparkMesh.instanceColor) {
          this.sparkMesh.instanceColor.needsUpdate = true;
        }
      }
    }

    // 2. Shell casings
    let activeShells = 0;
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        continue;
      }
      s.vel.y -= s.gravity * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.rot.x += s.rotVel.x * dt;
      s.rot.y += s.rotVel.y * dt;
      const floorY = groundHeightFn(s.pos.x, s.pos.z) + 0.02;
      if (s.pos.y < floorY) {
        s.pos.y = floorY;
        s.vel.y = Math.abs(s.vel.y) * 0.42;
        s.vel.x *= 0.65;
        s.vel.z *= 0.65;
        s.rotVel.multiplyScalar(0.5);
      }
      _quat.setFromEuler(s.rot);
      _scale.setScalar(1);
      _mat4.compose(s.pos, _quat, _scale);
      this.shellMesh.setMatrixAt(activeShells, _mat4);
      activeShells++;
    }
    if (activeShells > 0 || this.shellMesh.count !== 0) {
      this.shellMesh.count = activeShells;
      if (activeShells > 0) {
        this.shellMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 3. Bullet tracers
    let activeTracers = 0;
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      const ratio = 1 - t.life / t.maxLife;
      const w = Math.max(0.15, t.thickness * ratio);
      _scale.set(w, t.length, w);
      _mat4.compose(t.pos, t.quat, _scale);
      this.tracerMesh.setMatrixAt(activeTracers, _mat4);
      _color.setHex(t.colorHex);
      this.tracerMesh.setColorAt(activeTracers, _color);
      activeTracers++;
    }
    if (activeTracers > 0 || this.tracerMesh.count !== 0) {
      this.tracerMesh.count = activeTracers;
      if (activeTracers > 0) {
        this.tracerMesh.instanceMatrix.needsUpdate = true;
        if (this.tracerMesh.instanceColor) {
          this.tracerMesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  public dispose(): void {
    this.sparkMesh.dispose();
    this.shellMesh.dispose();
    this.tracerMesh.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
