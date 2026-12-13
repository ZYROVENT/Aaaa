import * as THREE from 'three';
import {
  COSMETIC_SUITS,
  CosmeticLoadout,
  isMeleeWeapon,
  WeaponId,
  WEAPON_SPECS,
} from './types';
import { TextureBank } from './textures';
import { createShirtTexture } from './characterRig';

export type HealBodyZone = 'left_arm' | 'right_arm' | 'torso' | 'left_leg' | 'right_leg';

const smooth01 = (x: number): number => {
  const c = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

/** C1-continuous bell curve: 0 outside [start, end], peaking smoothly at 1 in the center with zero end slopes */
const segBell = (p: number, start: number, end: number): number => {
  if (p <= start || p >= end || end <= start) return 0;
  const u = (p - start) / (end - start);
  return 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
};

const segRamp = (p: number, start: number, end: number): number =>
  end <= start ? (p >= start ? 1 : 0) : smooth01((p - start) / (end - start));

interface WeaponModelParts {
  root: THREE.Group;
  bolt: THREE.Object3D;
  magazine: THREE.Object3D;
  pump: THREE.Object3D | null;
  boltHandle: THREE.Object3D | null;
  rotaryCluster: THREE.Object3D | null;
  warhead: THREE.Object3D | null;
  leftRoot?: THREE.Group | null;
  leftBolt?: THREE.Object3D | null;
  leftMuzzleFlash?: THREE.Mesh | null;
  leftMuzzlePoint?: THREE.Object3D | null;
  leftEjectPoint?: THREE.Object3D | null;
  baseLeftBoltPos?: THREE.Vector3;
  muzzleFlash: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  ejectPoint: THREE.Object3D;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  baseMagPos: THREE.Vector3;
  baseMagRot: THREE.Euler;
  baseBoltPos: THREE.Vector3;
  spinPivot?: THREE.Group | null;
  baseSpinPos?: THREE.Vector3;
  bfBasePivot?: THREE.Group | null;
  bfSafeHandle?: THREE.Group | null;
  bfBiteHandle?: THREE.Group | null;
  bfBasePos?: THREE.Vector3;
  meleePivot?: THREE.Group | null;
  baseMeleePos?: THREE.Vector3;
  baseMeleeRot?: THREE.Euler;
  rightGripPos: THREE.Vector3;
  rightGripRot: THREE.Euler;
  leftIdlePos: THREE.Vector3;
  leftIdleRot: THREE.Euler;
}

interface FingerChain {
  prox: THREE.Group;
  dist: THREE.Group;
  baseSplay: number;
}

interface HandFingerRig {
  side: -1 | 1;
  fingers: FingerChain[];
  thumbProx: THREE.Group;
  thumbDist: THREE.Group;
  curl: number;
  indexExtend: number;
  pinkyCurl: number;
  spreadBias: number;
}

export class ViewmodelRig {
  public readonly root = new THREE.Group();
  private swayPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private leftPivotOffset = new THREE.Vector3();
  private leftPivotEuler = new THREE.Vector3();
  private tmpBasePos = new THREE.Vector3();
  private ikTargetLocal = new THREE.Vector3();
  private ikTargetWorld = new THREE.Vector3();
  private ikShoulder = new THREE.Vector3(-0.28, -0.24, 0.22);
  private ikRightShoulder = new THREE.Vector3(0.28, -0.24, 0.22);
  private ikUp = new THREE.Vector3(-0.22, 1, 0).normalize();
  private ikRightUp = new THREE.Vector3(0.22, 1, 0).normalize();
  private ikMat = new THREE.Matrix4();
  private ikQuat = new THREE.Quaternion();
  private ikEuler = new THREE.Euler();
  private handLocalQuat = new THREE.Quaternion();
  private handLocalEuler = new THREE.Euler();
  private wristLocal = new THREE.Vector3(0, 0.012, 0.068);
  private wristWorld = new THREE.Vector3();
  private armWorldQuat = new THREE.Quaternion();
  private forearmInvQuat = new THREE.Quaternion();
  private forearmQuat = new THREE.Quaternion();
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private leftForearmPivot!: THREE.Group;
  private rightForearmPivot!: THREE.Group;
  private leftHandRig!: HandFingerRig;
  private rightHandRig!: HandFingerRig;
  private sleeveMat: THREE.MeshStandardMaterial;
  private sleeveTex: THREE.CanvasTexture | null = null;
  private cuffMat: THREE.MeshStandardMaterial;
  private wristLedMat: THREE.MeshBasicMaterial;
  private weaponModels: Record<WeaponId, WeaponModelParts>;
  private activeWeapon: WeaponId = 'rifle';

  // Kinematic state
  private bobTimer = 0;
  private swayX = 0;
  private swayY = 0;
  private recoilKickZ = 0;
  private recoilKickPitch = 0;
  private boltTravel = 0;
  private pumpProgress = 0;
  private sniperBoltCycle = 0;
  private minigunSpinSpeed = 0;
  private minigunAngle = 0;
  private flashTimer = 0;
  private reloadTimer = 0;
  private reloadDuration = 1.85;
  private isReloading = false;
  private inspectTimer = 0;
  private meleeTimer = 0;
  private meleeCombo = 0;
  private adsAlpha = 0;
  private switchDrop = 0;
  private airOffsetY = 0;
  private landDipY = 0;
  private slideAlpha = 0;
  private crouchAlpha = 0;
  private dualsParity: 0 | 1 = 0;
  private leftBoltTravel = 0;
  private leftKickZ = 0;
  private leftKickPitch = 0;
  private karDrawTimer = 0;
  private bfDrawTimer = 0;

  // Special items (Grenade G, C4 Explosive Pack, Medkit H/6 & Safe Cracking)
  private specialMode: 'none' | 'grenade' | 'c4' | 'medkit' | 'safe_crack' = 'none';
  private grenadeGroup: THREE.Group;
  private grenadePinPivot: THREE.Group;
  private grenadePinTimer = 0;
  private grenadeThrowTimer = 0;
  private c4Group: THREE.Group;
  private c4LedMat: THREE.MeshBasicMaterial;
  private c4ScreenMat: THREE.MeshBasicMaterial;
  private c4Action: 'idle' | 'plant' | 'defuse' = 'idle';
  private c4ActionProgress = 0;
  private c4Time = 0;
  private defusePliersGroup = new THREE.Group();
  private pliersBladeA = new THREE.Group();
  private pliersBladeB = new THREE.Group();
  private defuseTesterGroup = new THREE.Group();
  private defuseTesterLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  private safeProbeGroup = new THREE.Group();
  private safeProbeLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  private safeDialNorm = 0;
  private safeDialSmooth = 0;
  private safeProximity = 0;
  private safeInSweetSpot = false;
  private safePinPulseTimer = 0;
  private safePinPulseOk = false;

  // Medkit / Bandage Healing Rig
  private medkitGroup = new THREE.Group();
  private medkitLidPivot = new THREE.Group();
  private medkitLatchLPivot = new THREE.Group();
  private medkitLatchRPivot = new THREE.Group();
  private medkitVialSeat!: THREE.Mesh;
  private medkitVialInspectGroup = new THREE.Group();
  private medkitInspectTimer = 0;
  private healGroup = new THREE.Group();
  private healLimbPivot = new THREE.Group();
  private healLimbMesh: THREE.Mesh;
  private healBandageRoll = new THREE.Group();
  private healInjector = new THREE.Group();
  private healInjectorPlunger!: THREE.Mesh;
  private healInjectorSerum!: THREE.Mesh;
  private healRightArm = new THREE.Group();
  private healWrapRings: THREE.Mesh[] = [];
  private healTimer = 0;
  private healDuration = 2.1;
  private healActive = false;
  private healProgress = 0;
  private healZone: HealBodyZone = 'left_arm';

  constructor(textures: TextureBank) {
    this.root.add(this.swayPivot);
    this.swayPivot.add(this.rightArmPivot, this.leftArmPivot);

    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.gunmetalAlbedo,
      roughnessMap: textures.gunmetalRoughness,
      metalness: 0.85,
      roughness: 0.42,
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x9aa6b8,
      map: textures.gunmetalAlbedo,
      roughnessMap: textures.gunmetalRoughness,
      metalness: 0.84,
      roughness: 0.36,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0xbec6d2,
      map: textures.polymerGripAlbedo,
      metalness: 0.16,
      roughness: 0.78,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      metalness: 0.06,
      roughness: 0.56,
    });
    const oliveMat = new THREE.MeshStandardMaterial({
      color: 0x45583a,
      roughnessMap: textures.gunmetalRoughness,
      metalness: 0.24,
      roughness: 0.58,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      roughnessMap: textures.gunmetalRoughness,
      metalness: 0.94,
      roughness: 0.2,
    });
    const damascusMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.damascusAlbedo,
      roughnessMap: textures.gunmetalRoughness,
      metalness: 0.9,
      roughness: 0.24,
    });
    const accentAmberMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brassGoldAlbedo,
      metalness: 0.78,
      roughness: 0.3,
    });
    const shellRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      metalness: 0.25,
      roughness: 0.42,
    });
    const opticGlowMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92,
    });
    const redDotMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x243b55,
      map: textures.voxelArmorAlbedo,
      metalness: 0.22,
      roughness: 0.72,
    });
    this.sleeveMat = sleeveMat;
    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x5c687a,
      metalness: 0.8,
      roughness: 0.3,
    });
    this.cuffMat = cuffMat;
    const wristLedMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });
    this.wristLedMat = wristLedMat;
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      map: textures.polymerGripAlbedo,
      metalness: 0.2,
      roughness: 0.68,
    });

    // Palm-centered FPS Tactical Arms with 5 articulated multi-phalanx fingers (origin 0,0,0 = palm grip center)
    const buildFpArm = (side: -1 | 1) => {
      const arm = new THREE.Group();

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.086), gloveMat);
      glove.position.set(0, 0.015, 0.018);
      const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.015, 0.036), cuffMat);
      knucklePlate.position.set(0, 0.034, -0.014);

      const fingerWidths = [0.0135, 0.0138, 0.0132, 0.012];
      const proxLens = [0.034, 0.037, 0.035, 0.029];
      const distLens = [0.028, 0.031, 0.029, 0.024];
      const baseSplays = [-0.09, -0.02, 0.04, 0.1];
      const fingers: FingerChain[] = [];

      for (let i = 0; i < 4; i++) {
        const w = fingerWidths[i];
        const pLen = proxLens[i];
        const dLen = distLens[i];
        const xPos = side * (-0.024 + i * 0.016);

        const prox = new THREE.Group();
        prox.position.set(xPos, 0.014, -0.022);

        const proxMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.015, pLen), gloveMat);
        proxMesh.position.set(0, 0, -pLen * 0.5);
        const knuckleCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.006, 0.012), cuffMat);
        knuckleCap.position.set(0, 0.008, -0.006);

        const dist = new THREE.Group();
        dist.position.set(0, 0, -pLen);
        const distMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.0135, dLen), gloveMat);
        distMesh.position.set(0, 0, -dLen * 0.5);
        const tipPad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.005, dLen * 0.55), cuffMat);
        tipPad.position.set(0, -0.0055, -dLen * 0.65);
        dist.add(distMesh, tipPad);

        prox.add(proxMesh, knuckleCap, dist);
        arm.add(prox);
        fingers.push({ prox, dist, baseSplay: baseSplays[i] });
      }

      const thumbProx = new THREE.Group();
      thumbProx.position.set(side * -0.034, 0.008, 0.002);
      const thumbProxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.017, 0.032), gloveMat);
      thumbProxMesh.position.set(0, 0, -0.016);
      const thumbDist = new THREE.Group();
      thumbDist.position.set(0, 0, -0.03);
      const thumbDistMesh = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.026), gloveMat);
      thumbDistMesh.position.set(0, 0, -0.013);
      const thumbPad = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.016), cuffMat);
      thumbPad.position.set(0, -0.006, -0.016);
      thumbDist.add(thumbDistMesh, thumbPad);
      thumbProx.add(thumbProxMesh, thumbDist);

      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, 0.012, 0.068);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.084, 0.044), cuffMat);
      cuff.position.set(0, 0, 0.018);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.084, 0.78), sleeveMat);
      sleeve.position.set(0, 0, 0.415);
      forearmPivot.add(cuff, sleeve);

      if (side === -1) {
        const wristLed = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.064), wristLedMat);
        wristLed.position.set(-0.018, 0.046, 0.068);
        forearmPivot.add(wristLed);
      }

      arm.add(glove, knucklePlate, thumbProx, forearmPivot);
      const handRig: HandFingerRig = {
        side,
        fingers,
        thumbProx,
        thumbDist,
        curl: 0.92,
        indexExtend: 0,
        pinkyCurl: 0.92,
        spreadBias: 0,
      };
      this.applyHandFingers(handRig, 0.92, 0, 1);
      return { arm, forearmPivot, handRig };
    };

    const leftRig = buildFpArm(-1);
    const rightRig = buildFpArm(1);
    this.leftArm = leftRig.arm;
    this.leftForearmPivot = leftRig.forearmPivot;
    this.leftHandRig = leftRig.handRig;
    this.rightArm = rightRig.arm;
    this.rightForearmPivot = rightRig.forearmPivot;
    this.rightHandRig = rightRig.handRig;
    this.rightArm.position.set(0.006, -0.062, 0.115);
    this.rightArm.rotation.set(0.24, 0.14, -1.25);
    this.leftArm.position.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);

    this.rightArmPivot.add(this.rightArm);
    this.leftArmPivot.add(this.leftArm);

    // First-person Medkit / Bandage Healing Rig (solo brazo táctico con guante + herida + vendaje en espiral)
    const bandageWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.86, metalness: 0.02 });
    const bandageRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.08 });
    const woundMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x450a0a, emissiveIntensity: 0.4, roughness: 0.7 });
    const limbClothMat = new THREE.MeshStandardMaterial({ color: 0x293548, roughness: 0.78, metalness: 0.1 });
    const limbCuffMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 });
    const limbGloveMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 });

    this.healLimbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.086, 0.3), limbClothMat);
    const limbCuff = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.094, 0.04), limbCuffMat);
    limbCuff.position.set(0, 0, -0.14);
    const limbGlove = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.056, 0.088), limbGloveMat);
    limbGlove.position.set(0, -0.004, -0.198);
    const woundPatch = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.095), woundMat);
    woundPatch.position.set(0, 0.04, -0.02);
    this.healLimbPivot.add(this.healLimbMesh, limbCuff, limbGlove, woundPatch);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.015, 0.048 - (i === 3 ? 0.01 : 0)), limbGloveMat);
      f.position.set(-0.024 + i * 0.016, -0.014, -0.254);
      f.rotation.x = -(0.42 + i * 0.05);
      this.healLimbPivot.add(f);
    }
    const limbThumb = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.017, 0.042), limbGloveMat);
    limbThumb.position.set(0.035, 0.004, -0.215);
    limbThumb.rotation.set(-0.24, 0.34, -0.22);
    this.healLimbPivot.add(limbThumb);

    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.102, 0.036), bandageWhiteMat);
      ring.position.set(0, 0, -0.095 + i * 0.038);
      ring.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
      ring.visible = false;
      this.healWrapRings.push(ring);
      this.healLimbPivot.add(ring);
    }

    const rollCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.052, 14), bandageWhiteMat);
    rollCyl.rotation.z = Math.PI / 2;
    const rollCore = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.055, 10), limbCuffMat);
    rollCore.rotation.z = Math.PI / 2;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.014, 0.032), bandageRedMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.032, 0.014), bandageRedMat);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.005, 0.09), bandageWhiteMat);
    strip.position.set(0, -0.022, -0.042);
    this.healBandageRoll.add(rollCyl, rollCore, crossH, crossV, strip);

    // Brazo derecho articulado (manga + puño + guante + 5 dedos individuales para sujetar inyector o venda)
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.28), limbClothMat);
    rSleeve.position.set(0, 0, 0.16);
    const rCuff = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.04), limbCuffMat);
    rCuff.position.set(0, 0, 0.02);
    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.082), limbGloveMat);
    rGlove.position.set(0, -0.002, -0.038);
    this.healRightArm.add(rSleeve, rCuff, rGlove);
    for (let i = 0; i < 4; i++) {
      const rf = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.015, 0.046 - (i === 3 ? 0.009 : 0)), limbGloveMat);
      rf.position.set(-0.024 + i * 0.016, -0.012, -0.088);
      rf.rotation.x = -(0.56 + i * 0.06);
      this.healRightArm.add(rf);
    }
    const rThumb = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.017, 0.044), limbGloveMat);
    rThumb.position.set(-0.034, 0.006, -0.064);
    rThumb.rotation.set(-0.26, -0.34, 0.22);
    this.healRightArm.add(rThumb);

    // Bio-stim autoinyector táctico (Fase 1 del botiquín)
    const injBody = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.095, 12), limbCuffMat);
    injBody.rotation.x = Math.PI / 2;
    const injWindow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0115, 0.0115, 0.052, 10),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    injWindow.rotation.x = Math.PI / 2;
    injWindow.position.set(0, 0, -0.006);
    this.healInjectorSerum = injWindow;
    const injTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.009, 0.028, 10), bandageWhiteMat);
    injTip.rotation.x = Math.PI / 2;
    injTip.position.set(0, 0, -0.06);
    const injPlunger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.032, 10), bandageRedMat);
    injPlunger.rotation.x = Math.PI / 2;
    injPlunger.position.set(0, 0, 0.056);
    this.healInjectorPlunger = injPlunger;
    this.healInjector.add(injBody, injWindow, injTip, injPlunger);
    this.healInjector.visible = false;

    this.healGroup.add(this.healLimbPivot, this.healBandageRoll, this.healInjector, this.healRightArm);
    this.healGroup.visible = false;
    this.swayPivot.add(this.healGroup);

    // First-person Detailed Tactical IFAK Trauma Case (Equip + 2-Arm Inspect)
    const mkCaseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.16 });
    const mkDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.65 });
    const mkInnerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.22 });
    const mkFoamMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.88, metalness: 0.08 });
    const mkVialMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.28,
    });
    const mkLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    const mkBase = new THREE.Mesh(new THREE.BoxGeometry(0.194, 0.106, 0.142), mkCaseMat);
    const mkBumper = new THREE.Mesh(new THREE.BoxGeometry(0.204, 0.032, 0.152), mkDarkMat);
    mkBumper.position.set(0, -0.038, 0);
    const mkSeamBand = new THREE.Mesh(new THREE.BoxGeometry(0.198, 0.011, 0.146), mkDarkMat);
    mkSeamBand.position.set(0, 0.046, 0);

    // Corner impact guards
    for (const sx of [-0.094, 0.094]) {
      for (const sz of [-0.068, 0.068]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.098, 0.018), mkDarkMat);
        cap.position.set(sx, -0.004, sz);
        this.medkitGroup.add(cap);
      }
    }
    // Side MOLLE webbing ribs
    for (let r = 0; r < 3; r++) {
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.095), mkDarkMat);
      ribL.position.set(-0.099, -0.006 + r * 0.02, 0);
      const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.095), mkDarkMat);
      ribR.position.set(0.099, -0.006 + r * 0.02, 0);
      this.medkitGroup.add(ribL, ribR);
    }

    const mkInnerTray = new THREE.Mesh(new THREE.BoxGeometry(0.176, 0.02, 0.124), mkFoamMat);
    mkInnerTray.position.set(0, 0.048, 0);
    const mkHandle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.018, 0.024), mkDarkMat);
    mkHandle.position.set(0, 0.024, 0.082);
    const mkLed = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.01), mkLedMat);
    mkLed.position.set(0.072, 0.042, 0.073);

    // Articulated front snap clasps (open during medkit inspection)
    const latchGeo = new THREE.BoxGeometry(0.024, 0.04, 0.018);
    const latchAccentGeo = new THREE.BoxGeometry(0.02, 0.014, 0.02);
    this.medkitLatchLPivot.position.set(-0.056, 0.016, 0.074);
    const latchLBody = new THREE.Mesh(latchGeo, mkDarkMat);
    latchLBody.position.set(0, 0.014, 0);
    const latchLClip = new THREE.Mesh(latchAccentGeo, bandageRedMat);
    latchLClip.position.set(0, 0.024, 0.002);
    this.medkitLatchLPivot.add(latchLBody, latchLClip);

    this.medkitLatchRPivot.position.set(0.056, 0.016, 0.074);
    const latchRBody = new THREE.Mesh(latchGeo, mkDarkMat);
    latchRBody.position.set(0, 0.014, 0);
    const latchRClip = new THREE.Mesh(latchAccentGeo, bandageRedMat);
    latchRClip.position.set(0, 0.024, 0.002);
    this.medkitLatchRPivot.add(latchRBody, latchRClip);

    // Hinged beveled lid with glowing medical emblem & inner pouch mesh
    const mkLid = new THREE.Mesh(new THREE.BoxGeometry(0.196, 0.026, 0.144), mkCaseMat);
    mkLid.position.set(0, 0, 0.07);
    const mkLidRim = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.01, 0.115), mkDarkMat);
    mkLidRim.position.set(0, 0.011, 0.07);
    const mkBadge = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.008, 0.076), mkInnerMat);
    mkBadge.position.set(0, 0.016, 0.07);
    const mkCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.01, 0.02), bandageRedMat);
    mkCrossH.position.set(0, 0.018, 0.07);
    const mkCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 0.058), bandageRedMat);
    mkCrossV.position.set(0, 0.018, 0.07);
    const mkLidInnerPad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.112), mkFoamMat);
    mkLidInnerPad.position.set(0, -0.011, 0.07);
    this.medkitLidPivot.position.set(0, 0.056, -0.07);
    this.medkitLidPivot.add(mkLid, mkLidRim, mkBadge, mkCrossH, mkCrossV, mkLidInnerPad);

    // Detailed medical inserts inside tray
    const mkInnerBandage = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.068, 12), bandageWhiteMat);
    mkInnerBandage.rotation.z = Math.PI / 2;
    mkInnerBandage.position.set(-0.044, 0.064, -0.018);
    const mkBandageStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.048, 0.048), bandageRedMat);
    mkBandageStripe.position.set(-0.044, 0.064, -0.018);

    const mkVial = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.068, 12), mkVialMat);
    mkVial.rotation.z = Math.PI / 2;
    mkVial.position.set(0.038, 0.063, 0.024);
    this.medkitVialSeat = mkVial;

    const mkTourniquet = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.018, 0.034), mkDarkMat);
    mkTourniquet.position.set(0.038, 0.06, -0.026);
    const mkTqTip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, 0.036), bandageRedMat);
    mkTqTip.position.set(0.054, 0.061, -0.026);
    const mkShears = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.018), cuffMat);
    mkShears.position.set(-0.042, 0.06, 0.032);
    mkShears.rotation.y = 0.28;

    this.medkitGroup.add(
      mkBase,
      mkBumper,
      mkSeamBand,
      mkInnerTray,
      mkHandle,
      mkLed,
      this.medkitLatchLPivot,
      this.medkitLatchRPivot,
      mkInnerBandage,
      mkBandageStripe,
      mkVial,
      mkTourniquet,
      mkTqTip,
      mkShears,
      this.medkitLidPivot
    );
    this.medkitGroup.visible = false;
    this.rightArmPivot.add(this.medkitGroup);

    // Removable Bio-Stim Vial held in Left Hand during Medkit Inspection
    const vialInspGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.072, 12), mkVialMat);
    vialInspGlass.rotation.x = Math.PI / 2;
    const vialInspCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 12), mkDarkMat);
    vialInspCap.rotation.x = Math.PI / 2;
    vialInspCap.position.z = -0.04;
    const vialInspBase = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 12), bandageRedMat);
    vialInspBase.rotation.x = Math.PI / 2;
    vialInspBase.position.z = 0.04;
    this.medkitVialInspectGroup.add(vialInspGlass, vialInspCap, vialInspBase);
    this.medkitVialInspectGroup.position.set(0.0, -0.012, -0.012);
    this.medkitVialInspectGroup.rotation.set(0.15, 0.45, 0);
    this.medkitVialInspectGroup.visible = false;
    this.leftArm.add(this.medkitVialInspectGroup);

    // 3D Wire Cutters / Scissors for C4 Defusal (Right Hand)
    const plierSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    const plierGripMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, metalness: 0.1 });
    const plierBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 10), gunmetalMat);
    plierBolt.rotation.x = Math.PI / 2;

    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.078, 0.005), plierSteelMat);
    bladeA.position.set(0.004, 0.039, 0.002);
    const gripA = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.098, 0.015), plierGripMat);
    gripA.position.set(0.011, -0.049, 0);
    this.pliersBladeA.add(bladeA, gripA);

    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.078, 0.005), plierSteelMat);
    bladeB.position.set(-0.004, 0.039, -0.002);
    const gripB = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.098, 0.015), plierGripMat);
    gripB.position.set(-0.011, -0.049, 0);
    this.pliersBladeB.add(bladeB, gripB);

    this.defusePliersGroup.add(plierBolt, this.pliersBladeA, this.pliersBladeB);
    this.defusePliersGroup.visible = false;
    this.rightArmPivot.add(this.defusePliersGroup);

    // EOD Continuity Tester Probe (Left Hand during C4 Defusal)
    const testerBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.092), accentAmberMat);
    const testerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.005, 0.045, 8), plierSteelMat);
    testerTip.rotation.x = Math.PI / 2;
    testerTip.position.z = -0.068;
    const testerLed = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.016), this.defuseTesterLedMat);
    testerLed.position.set(0, 0.013, -0.016);
    const testerWire = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.07), carbonMat);
    testerWire.position.set(-0.008, -0.01, 0.068);
    this.defuseTesterGroup.add(testerBody, testerTip, testerLed, testerWire);
    this.defuseTesterGroup.position.set(0.0, -0.008, -0.028);
    this.defuseTesterGroup.visible = false;
    this.leftArm.add(this.defuseTesterGroup);

    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      metalness: 0.72,
      roughness: 0.44,
    });
    const cyanMagMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      metalness: 0.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const purpleMat = new THREE.MeshStandardMaterial({
      color: 0x9333ea,
      metalness: 0.72,
      roughness: 0.28,
    });
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    this.weaponModels = {
      rifle: this.buildRifle(gunmetalMat, titaniumMat, woodMat, chromeMat, accentAmberMat, redDotMat),
      m4a1: this.buildM4a1(gunmetalMat, titaniumMat, carbonMat, chromeMat, opticGlowMat, redDotMat, glassMat),
      smg: this.buildSmg(gunmetalMat, titaniumMat, carbonMat, opticGlowMat, chromeMat, glassMat),
      p90: this.buildP90(gunmetalMat, titaniumMat, carbonMat, cyanMagMat, opticGlowMat, accentAmberMat, chromeMat, glassMat),
      shotgun: this.buildShotgun(gunmetalMat, titaniumMat, carbonMat, chromeMat, accentAmberMat, shellRedMat, opticGlowMat),
      sniper: this.buildSniper(oliveMat, gunmetalMat, titaniumMat, chromeMat, carbonMat, opticGlowMat),
      minigun: this.buildMinigun(gunmetalMat, titaniumMat, chromeMat, accentAmberMat, opticGlowMat),
      rpg: this.buildRpg(oliveMat, woodMat, gunmetalMat, accentAmberMat, shellRedMat),
      glock: this.buildGlock(carbonMat, gunmetalMat, titaniumMat, opticGlowMat),
      usp: this.buildUsp(titaniumMat, gunmetalMat, carbonMat, opticGlowMat),
      pistol: this.buildPistol(chromeMat, gunmetalMat, carbonMat, opticGlowMat),
      duals: this.buildDuals(chromeMat, gunmetalMat, carbonMat, opticGlowMat),
      combat_knife: this.buildCombatKnife(damascusMat, titaniumMat, oliveMat, carbonMat),
      karambit: this.buildKarambit(damascusMat, chromeMat, shellRedMat, carbonMat, accentAmberMat),
      butterfly: this.buildButterfly(titaniumMat, damascusMat, purpleMat, carbonMat, accentAmberMat, opticGlowMat),
      pan: this.buildPan(castIronMat, titaniumMat, accentAmberMat, carbonMat),
      axe: this.buildAxe(woodMat, titaniumMat, damascusMat, accentAmberMat, carbonMat),
      knife: this.buildKnife(damascusMat, titaniumMat, carbonMat, accentAmberMat, shellRedMat, opticGlowMat),
    };

    Object.entries(this.weaponModels).forEach(([id, model]) => {
      model.root.visible = id === this.activeWeapon;
      this.rightArmPivot.add(model.root);
      if (model.leftRoot) {
        model.leftRoot.visible = id === this.activeWeapon;
        this.leftArmPivot.add(model.leftRoot);
      }
    });

    // Build Sculpted Composite HE Frag Grenade Viewmodel
    this.grenadeGroup = new THREE.Group();
    this.grenadeGroup.visible = false;
    const grenCore = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), oliveMat);
    grenCore.scale.set(0.95, 1.18, 0.95);
    const grenRibH = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.012, 14), gunmetalMat);
    const grenRibH2 = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.035, 0.012, 14), gunmetalMat);
    grenRibH2.position.y = -0.024;
    const grenBand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.011, 14), accentAmberMat);
    grenBand.position.y = 0.024;
    const grenNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.026, 12), titaniumMat);
    grenNeck.position.y = 0.054;
    const grenSpoon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.022), titaniumMat);
    grenSpoon.position.set(0.038, 0.022, 0);
    grenSpoon.rotation.z = -0.16;

    this.grenadePinPivot = new THREE.Group();
    this.grenadePinPivot.position.set(-0.02, 0.06, 0);
    const pinStem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.024, 8), chromeMat);
    pinStem.rotation.z = Math.PI / 2;
    pinStem.position.x = -0.008;
    const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0028, 8, 16), chromeMat);
    pinRing.rotation.y = Math.PI / 2;
    pinRing.position.set(-0.026, 0, 0);
    this.grenadePinPivot.add(pinStem, pinRing);

    this.grenadeGroup.add(grenCore, grenRibH, grenRibH2, grenBand, grenNeck, grenSpoon, this.grenadePinPivot);
    this.rightArmPivot.add(this.grenadeGroup);

    // Acoustic stethoscope / vibration sensor held by left hand while cracking bank safe
    const probeHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 0.038, 16),
      gunmetalMat
    );
    probeHousing.rotation.x = Math.PI / 2;
    const probeRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.008, 16),
      accentAmberMat
    );
    probeRim.rotation.x = Math.PI / 2;
    probeRim.position.z = -0.018;
    const probeLed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12),
      this.safeProbeLedMat
    );
    probeLed.rotation.x = Math.PI / 2;
    probeLed.position.z = 0.02;
    const probeWire = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.095), carbonMat);
    probeWire.position.set(0.015, -0.018, 0.048);
    this.safeProbeGroup.add(probeHousing, probeRim, probeLed, probeWire);
    this.safeProbeGroup.position.set(0.0, -0.006, -0.032);
    this.safeProbeGroup.visible = false;
    this.leftArm.add(this.safeProbeGroup);

    // Build Composite CS 1.6 C4 Explosive Satchel Pack Viewmodel
    this.c4Group = new THREE.Group();
    this.c4Group.visible = false;
    const puttyMat = new THREE.MeshStandardMaterial({
      color: 0xd6c79c,
      roughness: 0.72,
      metalness: 0.06,
    });
    const satchelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4432,
      roughness: 0.85,
      metalness: 0.08,
    });
    this.c4LedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    this.c4ScreenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    const satchelBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.046, 0.22), satchelMat);
    const brickLeft = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.165), puttyMat);
    brickLeft.position.set(-0.044, 0.024, 0.005);
    const brickRight = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.165), puttyMat);
    brickRight.position.set(0.044, 0.024, 0.005);
    const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.056, 0.026), carbonMat);
    strapFront.position.set(0, 0.016, -0.058);
    const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.056, 0.026), carbonMat);
    strapBack.position.set(0, 0.016, 0.058);

    const keypadHousing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.14), gunmetalMat);
    keypadHousing.position.set(0, 0.05, 0.01);
    const c4Screen = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.008, 0.034), this.c4ScreenMat);
    c4Screen.position.set(0, 0.064, -0.032);

    // 12 Tactile Keypad Keys (3x4 grid)
    const keyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.2 });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const keyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.007, 0.014), keyMat);
        keyMesh.position.set((c - 1) * 0.026, 0.064, -0.002 + r * 0.019);
        this.c4Group.add(keyMesh);
      }
    }

    const c4Led = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.016), this.c4LedMat);
    c4Led.position.set(0.042, 0.064, -0.048);
    const c4WireRed = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.075), shellRedMat);
    c4WireRed.position.set(-0.048, 0.046, -0.065);
    const c4Antenna = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.07, 0.009), titaniumMat);
    c4Antenna.position.set(0.065, 0.058, -0.08);

    this.c4Group.add(
      satchelBase,
      brickLeft,
      brickRight,
      strapFront,
      strapBack,
      keypadHousing,
      c4Screen,
      c4Led,
      c4WireRed,
      c4Antenna
    );
    this.leftArmPivot.add(this.c4Group);
  }

  private createMuzzleFlash(colorHex: number): THREE.Mesh {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.22);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    return mesh;
  }

  private makeBasicParts(
    root: THREE.Group,
    bolt: THREE.Object3D,
    magazine: THREE.Object3D,
    muzzleFlash: THREE.Mesh,
    muzzlePoint: THREE.Object3D,
    ejectPoint: THREE.Object3D,
    hipPos: THREE.Vector3,
    adsPos: THREE.Vector3,
    baseMagPos: THREE.Vector3,
    baseBoltPos: THREE.Vector3,
    rightGripPos = new THREE.Vector3(0.006, -0.062, 0.115),
    rightGripRot = new THREE.Euler(0.24, 0.14, -1.25),
    leftIdlePos = new THREE.Vector3(-0.012, -0.024, -0.27),
    leftIdleRot = new THREE.Euler(0.12, -0.35, 2.28)
  ): WeaponModelParts {
    return {
      root,
      bolt,
      magazine,
      pump: null,
      boltHandle: null,
      rotaryCluster: null,
      warhead: null,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      hipPos,
      adsPos,
      baseMagPos,
      baseMagRot: magazine.rotation.clone(),
      baseBoltPos,
      rightGripPos,
      rightGripRot,
      leftIdlePos,
      leftIdleRot,
    };
  }

  private buildRifle(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    wood: THREE.Material,
    chrome: THREE.Material,
    accent: THREE.Material,
    redDot: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.078, 0.42), gunmetal);
    receiver.position.set(0, 0.005, 0.01);
    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.025, 0.34), titanium);
    dustCover.position.set(0, 0.05, 0.02);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.19), wood);
    stock.position.set(0, -0.012, 0.28);
    const stockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.092, 0.02), gunmetal);
    stockPlate.position.set(0, -0.012, 0.375);

    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.18), titanium);
    sideRail.position.set(-0.036, 0.012, 0.01);
    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.08), chrome);
    selector.position.set(0.034, 0.0, 0.08);
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.06), gunmetal);
    triggerGuard.position.set(0, -0.044, 0.06);

    const woodHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.24), wood);
    woodHandguard.position.set(0, 0.005, -0.28);
    const upperWood = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.21, 10), wood);
    upperWood.rotation.x = Math.PI / 2;
    upperWood.position.set(0, 0.038, -0.28);
    const handguardCap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.064, 0.024), titanium);
    handguardCap.position.set(0, 0.01, -0.4);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.25, 10), gunmetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.04, -0.28);
    const cleaningRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.42, 8), chrome);
    cleaningRod.rotation.x = Math.PI / 2;
    cleaningRod.position.set(0, -0.014, -0.46);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.38, 12), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.49);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.048, 0.045), gunmetal);
    gasBlock.position.set(0, 0.026, -0.43);
    const frontSightPost = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.048, 0.026), gunmetal);
    frontSightPost.position.set(0, 0.036, -0.58);
    const slantBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.062, 12), gunmetal);
    slantBrake.rotation.x = Math.PI / 2;
    slantBrake.position.set(0, 0.012, -0.68);

    const opticMount = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.09), titanium);
    opticMount.position.set(0, 0.072, -0.02);
    const opticFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.032, 14), gunmetal);
    opticFrame.rotation.x = Math.PI / 2;
    opticFrame.position.set(0, 0.096, -0.02);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 8), redDot);
    dot.position.set(0, 0.096, -0.018);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.115, 0.048), wood);
    grip.position.set(0, -0.072, 0.12);
    grip.rotation.x = 0.28;

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 10), chrome);
    bolt.rotation.x = Math.PI / 2;
    const baseBoltPos = new THREE.Vector3(0.034, 0.022, -0.02);
    bolt.position.copy(baseBoltPos);

    // Sculpted Curved AK Magazine with ribs and steel floorplate
    const magazine = new THREE.Group();
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.062), accent);
    const magMid = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.061), accent);
    magMid.position.set(0, -0.06, -0.012);
    magMid.rotation.x = 0.2;
    const magBot = new THREE.Mesh(new THREE.BoxGeometry(0.039, 0.068, 0.06), accent);
    magBot.position.set(0, -0.105, -0.032);
    magBot.rotation.x = 0.36;
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.015, 0.066), gunmetal);
    magPlate.position.set(0, -0.136, -0.045);
    magPlate.rotation.x = 0.36;
    magazine.add(magTop, magMid, magBot, magPlate);
    const baseMagPos = new THREE.Vector3(0, -0.075, -0.07);
    magazine.position.copy(baseMagPos);

    const muzzleFlash = this.createMuzzleFlash(0xffb733);
    muzzleFlash.position.set(0, 0.012, -0.78);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.012, -0.7);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.045, 0.024, 0.01);

    root.add(
      receiver,
      dustCover,
      stock,
      stockPlate,
      sideRail,
      selector,
      triggerGuard,
      woodHandguard,
      upperWood,
      handguardCap,
      gasTube,
      cleaningRod,
      barrel,
      gasBlock,
      frontSightPost,
      slantBrake,
      opticMount,
      opticFrame,
      dot,
      grip,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.22, -0.21, -0.44),
      new THREE.Vector3(0, -0.096, -0.34),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.06, 0.118),
      new THREE.Euler(0.26, 0.12, -1.26),
      new THREE.Vector3(-0.01, -0.022, -0.275),
      new THREE.Euler(0.12, -0.32, 2.26)
    );
  }

  private buildSmg(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    carbon: THREE.Material,
    glow: THREE.Material,
    chrome: THREE.Material,
    glass: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.088, 0.3), gunmetal);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.32), titanium);
    topRail.position.set(0, 0.052, -0.02);
    const stockHinge = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.14), carbon);
    stockHinge.position.set(0, 0.012, 0.2);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.15, 12), carbon);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.005, -0.21);
    const sidePort = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.09), titanium);
    sidePort.position.set(0, 0.008, -0.21);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 12), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.34);
    const comp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.048, 12), gunmetal);
    comp.rotation.x = Math.PI / 2;
    comp.position.set(0, 0.01, -0.41);

    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.085, 10), carbon);
    foregrip.position.set(0, -0.068, -0.19);
    const rearGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.046), carbon);
    rearGrip.position.set(0, -0.07, 0.09);
    rearGrip.rotation.x = 0.22;
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.055), titanium);
    triggerGuard.position.set(0, -0.048, 0.02);

    const opticHood = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.045, 14), gunmetal);
    opticHood.rotation.x = Math.PI / 2;
    opticHood.position.set(0, 0.074, -0.1);
    const opticGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 14), glass);
    opticGlass.rotation.x = Math.PI / 2;
    opticGlass.position.set(0, 0.074, -0.1);
    const sightGlow = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), glow);
    sightGlow.position.set(0, 0.074, -0.1);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.06, 10), chrome);
    bolt.rotation.x = Math.PI / 2;
    const baseBoltPos = new THREE.Vector3(-0.034, 0.022, -0.05);
    bolt.position.copy(baseBoltPos);

    // Long Vector Stick Mag with tactical bumper pad
    const magazine = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.19, 0.05), titanium);
    const magPad = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.056), carbon);
    magPad.position.set(0, -0.095, 0);
    magazine.add(magBody, magPad);
    const baseMagPos = new THREE.Vector3(0, -0.12, -0.08);
    magazine.position.copy(baseMagPos);
    magazine.rotation.x = -0.2;

    const muzzleFlash = this.createMuzzleFlash(0x38bdf8);
    muzzleFlash.position.set(0, 0.01, -0.48);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.01, -0.42);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.04, 0.02, 0);

    root.add(
      receiver,
      topRail,
      stockHinge,
      shroud,
      sidePort,
      barrel,
      comp,
      foregrip,
      rearGrip,
      triggerGuard,
      opticHood,
      opticGlass,
      sightGlow,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.2, -0.2, -0.44),
      new THREE.Vector3(0, -0.074, -0.36),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.058, 0.088),
      new THREE.Euler(0.22, 0.12, -1.26),
      new THREE.Vector3(-0.008, -0.068, -0.19),
      new THREE.Euler(0.14, 0.24, 1.32)
    );
  }

  private buildPistol(
    chrome: THREE.Material,
    gunmetal: THREE.Material,
    carbon: THREE.Material,
    tritium: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.23), gunmetal);
    frame.position.set(0, -0.004, -0.02);
    const underRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.085), carbon);
    underRail.position.set(0, -0.022, -0.09);
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.055), gunmetal);
    triggerGuard.position.set(0, -0.032, -0.01);

    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.04, 0.25), chrome);
    barrel.position.set(0, 0.026, -0.06);
    const ventRib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.21), gunmetal);
    ventRib.position.set(0, 0.048, -0.05);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.16), chrome);
    const baseBoltPos = new THREE.Vector3(0, 0.028, 0.03);
    bolt.position.copy(baseBoltPos);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.022), gunmetal);
    hammer.position.set(0, 0.026, 0.118);

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.018), gunmetal);
    rearSight.position.set(0, 0.052, 0.09);
    const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), tritium);
    frontDot.position.set(0, 0.052, -0.17);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.115, 0.052), carbon);
    grip.position.set(0, -0.068, 0.055);
    grip.rotation.x = 0.24;

    const magazine = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.044), gunmetal);
    const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.052), chrome);
    magFloor.position.set(0, -0.058, 0);
    magazine.add(magBody, magFloor);
    const baseMagPos = new THREE.Vector3(0, -0.072, 0.055);
    magazine.position.copy(baseMagPos);
    magazine.rotation.x = 0.24;

    const muzzleFlash = this.createMuzzleFlash(0xfde047);
    muzzleFlash.position.set(0, 0.026, -0.28);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.026, -0.2);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.028, 0.035, 0.02);

    root.add(
      frame,
      underRail,
      triggerGuard,
      barrel,
      ventRib,
      bolt,
      hammer,
      rearSight,
      frontDot,
      grip,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.18, -0.19, -0.45),
      new THREE.Vector3(0, -0.052, -0.38),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.056, 0.056),
      new THREE.Euler(0.24, 0.12, -1.26),
      new THREE.Vector3(-0.024, -0.054, 0.042),
      new THREE.Euler(0.22, 0.34, 1.32)
    );
  }

  private buildShotgun(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    carbon: THREE.Material,
    chrome: THREE.Material,
    accent: THREE.Material,
    shellRed: THREE.Material,
    opticGlow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.38), gunmetal);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.044, 0.14), carbon);
    saddle.position.set(-0.038, 0.005, -0.02);
    root.add(saddle);
    for (let s = 0; s < 4; s++) {
      const shellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.042, 10), shellRed);
      shellBody.position.set(-0.046, 0.008, -0.065 + s * 0.03);
      const brassHead = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 10), accent);
      brassHead.position.set(-0.046, -0.015, -0.065 + s * 0.03);
      root.add(shellBody, brassHead);
    }

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.54, 14), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.41);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 12), gunmetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.016, -0.38);

    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.19, 12), carbon);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.016, -0.29);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.014, 12), titanium);
      rib.position.set(0, -0.06 + r * 0.04, 0);
      pump.add(rib);
    }

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.016), titanium);
    rearSight.position.set(0, 0.055, 0.08);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.02, 0.016), opticGlow);
    frontPost.position.set(0, 0.048, -0.64);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.054), carbon);
    grip.position.set(0, -0.072, 0.14);
    grip.rotation.x = 0.32;

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.075), chrome);
    const baseBoltPos = new THREE.Vector3(0.032, 0.016, -0.02);
    bolt.position.copy(baseBoltPos);

    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.052), shellRed);
    const baseMagPos = new THREE.Vector3(0, -0.048, -0.02);
    magazine.position.copy(baseMagPos);

    const muzzleFlash = this.createMuzzleFlash(0xff7722);
    muzzleFlash.scale.setScalar(1.45);
    muzzleFlash.position.set(0, 0.022, -0.76);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.022, -0.68);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.048, 0.02, -0.02);

    root.add(
      receiver,
      barrel,
      magTube,
      pump,
      rearSight,
      frontPost,
      grip,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.24, -0.23, -0.42),
      new THREE.Vector3(0, -0.056, -0.34),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.06, 0.138),
      new THREE.Euler(0.28, 0.12, -1.26),
      new THREE.Vector3(-0.01, -0.024, -0.29),
      new THREE.Euler(0.12, -0.34, 2.28)
    );
    parts.pump = pump;
    return parts;
  }

  private buildSniper(
    olive: THREE.Material,
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    chrome: THREE.Material,
    carbon: THREE.Material,
    opticGlow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.092, 0.56), olive);
    chassis.position.set(0, -0.005, -0.04);
    const cheekRest = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.16), carbon);
    cheekRest.position.set(0, 0.05, 0.18);

    const heavyBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.62, 14), gunmetal);
    heavyBarrel.rotation.x = Math.PI / 2;
    heavyBarrel.position.set(0, 0.024, -0.52);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.088), titanium);
    muzzleBrake.position.set(0, 0.024, -0.84);
    const brakeCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.024, 12), gunmetal);
    brakeCrown.rotation.x = Math.PI / 2;
    brakeCrown.position.set(0, 0.024, -0.88);
    const bipodBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.06), titanium);
    bipodBase.position.set(0, -0.034, -0.28);
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), gunmetal);
    bipodL.rotation.x = Math.PI / 2;
    bipodL.position.set(-0.032, -0.036, -0.36);
    const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), gunmetal);
    bipodR.rotation.x = Math.PI / 2;
    bipodR.position.set(0.032, -0.036, -0.36);

    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.16), titanium);
    scopeMount.position.set(0, 0.054, -0.04);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.3, 16), gunmetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.084, -0.05);
    const scopeTurretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 12), titanium);
    scopeTurretTop.position.set(0, 0.112, -0.05);
    const scopeTurretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 12), titanium);
    scopeTurretSide.rotation.z = Math.PI / 2;
    scopeTurretSide.position.set(0.028, 0.084, -0.05);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.085, 16), gunmetal);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.084, -0.22);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 16), opticGlow);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.084, 0.102);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 12), chrome);
    bolt.rotation.x = Math.PI / 2;
    const baseBoltPos = new THREE.Vector3(0.024, 0.026, 0.02);
    bolt.position.copy(baseBoltPos);

    const boltHandle = new THREE.Group();
    boltHandle.position.copy(baseBoltPos);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.042, 8), chrome);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(0.024, 0, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), gunmetal);
    knob.position.set(0.048, 0, 0);
    boltHandle.add(stem, knob);

    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.1, 0.085), gunmetal);
    const baseMagPos = new THREE.Vector3(0, -0.082, -0.06);
    magazine.position.copy(baseMagPos);

    const muzzleFlash = this.createMuzzleFlash(0x38bdf8);
    muzzleFlash.scale.setScalar(1.3);
    muzzleFlash.position.set(0, 0.024, -0.94);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.024, -0.88);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.042, 0.03, 0.02);

    root.add(
      chassis,
      cheekRest,
      heavyBarrel,
      muzzleBrake,
      brakeCrown,
      bipodBase,
      bipodL,
      bipodR,
      scopeMount,
      scopeTube,
      scopeTurretTop,
      scopeTurretSide,
      scopeBell,
      scopeLens,
      bolt,
      boltHandle,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.24, -0.22, -0.44),
      new THREE.Vector3(0, -0.084, -0.32),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.036, 0.14),
      new THREE.Euler(0.22, 0.12, -1.26),
      new THREE.Vector3(-0.012, -0.034, -0.27),
      new THREE.Euler(0.12, -0.34, 2.32)
    );
    parts.boltHandle = boltHandle;
    return parts;
  }

  private buildMinigun(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    chrome: THREE.Material,
    accent: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.28, 16), gunmetal);
    motorHousing.rotation.x = Math.PI / 2;
    motorHousing.position.set(0, 0, 0.04);
    const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.24), titanium);
    topHandle.position.set(0, 0.098, 0.04);
    const powerCell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), glow);
    powerCell.rotation.x = Math.PI / 2;
    powerCell.position.set(-0.064, 0.04, 0.04);

    // 6-Barrel Spinning Rotary Cluster
    const rotaryCluster = new THREE.Group();
    rotaryCluster.position.set(0, 0, -0.32);
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.44, 10), chrome);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0);
      rotaryCluster.add(barrel);
    }
    const clampFront = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.036, 16), titanium);
    clampFront.rotation.x = Math.PI / 2;
    clampFront.position.set(0, 0, -0.14);
    const clampMid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.036, 16), titanium);
    clampMid.rotation.x = Math.PI / 2;
    clampMid.position.set(0, 0, 0.08);
    rotaryCluster.add(clampFront, clampMid);

    // Cylindrical Ammo Drum Magazine
    const magazine = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.125, 16), accent);
    const baseMagPos = new THREE.Vector3(-0.08, -0.09, 0.02);
    magazine.position.copy(baseMagPos);

    const bolt = new THREE.Object3D();
    const baseBoltPos = new THREE.Vector3();

    const muzzleFlash = this.createMuzzleFlash(0xfacc15);
    muzzleFlash.scale.setScalar(1.35);
    muzzleFlash.position.set(0, 0, -0.64);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0, -0.56);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.08, -0.02, 0.02);

    root.add(
      motorHousing,
      topHandle,
      powerCell,
      rotaryCluster,
      magazine,
      bolt,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.26, -0.25, -0.44),
      new THREE.Vector3(0.1, -0.15, -0.38),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.012, -0.044, 0.158),
      new THREE.Euler(0.22, 0.12, -1.24),
      new THREE.Vector3(-0.012, 0.11, -0.02),
      new THREE.Euler(0.14, 0.16, -0.24)
    );
    parts.rotaryCluster = rotaryCluster;
    return parts;
  }

  private buildRpg(
    olive: THREE.Material,
    wood: THREE.Material,
    gunmetal: THREE.Material,
    accent: THREE.Material,
    red: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.68, 16), olive);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.01, -0.04);
    const woodShield = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 16), wood);
    woodShield.rotation.x = Math.PI / 2;
    woodShield.position.set(0, 0.01, 0.02);
    const frontFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.08, 16), gunmetal);
    frontFunnel.rotation.x = Math.PI / 2;
    frontFunnel.position.set(0, 0.01, -0.4);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.05), wood);
    grip.position.set(0, -0.08, -0.12);
    const ironSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.024), gunmetal);
    ironSight.position.set(-0.042, 0.068, -0.24);

    // Sculpted PG-7V Rocket Warhead seated in front muzzle
    const warhead = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.036, 0.14, 16), olive);
    cone.rotation.x = Math.PI / 2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.11, 16), red);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -0.115;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.026, 16), accent);
    band.rotation.x = Math.PI / 2;
    warhead.add(cone, nose, band);
    const baseMagPos = new THREE.Vector3(0, 0.01, -0.5);
    warhead.position.copy(baseMagPos);

    const bolt = new THREE.Object3D();
    const baseBoltPos = new THREE.Vector3();

    const muzzleFlash = this.createMuzzleFlash(0xff6600);
    muzzleFlash.scale.setScalar(1.6);
    muzzleFlash.position.set(0, 0.01, -0.72);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.01, -0.64);
    const ejectPoint = new THREE.Object3D();

    root.add(
      tube,
      woodShield,
      frontFunnel,
      grip,
      ironSight,
      warhead,
      bolt,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    const parts = this.makeBasicParts(
      root,
      bolt,
      warhead,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.25, -0.2, -0.42),
      new THREE.Vector3(0.08, -0.11, -0.36),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.068, -0.118),
      new THREE.Euler(0.16, 0.12, -1.26),
      new THREE.Vector3(-0.016, -0.022, -0.265),
      new THREE.Euler(0.1, -0.32, 2.26)
    );
    parts.warhead = warhead;
    return parts;
  }

  private buildKnife(
    chrome: THREE.Material,
    titanium: THREE.Material,
    carbon: THREE.Material,
    gold: THREE.Material,
    crimson: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    // Sword group coaxial with right fist below the tsuba guard
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0.052, -0.076, 0.024);
    swordGroup.rotation.set(-0.46, -0.14, 0.24);

    // 1. Kashira (gold pommel cap) & 2. Two-handed Tsuka (wrapped hilt)
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.042), gold);
    pommel.position.set(0, -0.135, 0);

    const handleCore = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.22, 0.036), carbon);
    handleCore.position.set(0, -0.02, 0);

    for (let i = 0; i < 4; i++) {
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.022, 0.041), crimson);
      wrap.position.set(0, -0.095 + i * 0.048, 0);
      wrap.rotation.x = i % 2 === 0 ? 0.14 : -0.14;
      swordGroup.add(wrap);
    }

    // 3. Fuchi collar & 4. Ornate stepped Tsuba (crossguard)
    const fuchi = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.042), titanium);
    fuchi.position.set(0, 0.096, 0);

    const tsubaOuter = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.014, 0.088), gold);
    tsubaOuter.position.set(0, 0.112, 0);
    const tsubaInner = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.02, 0.064), titanium);
    tsubaInner.position.set(0, 0.112, 0);

    // 5. Brass Habaki collar
    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.044), gold);
    habaki.position.set(0, 0.136, -0.002);

    // 6. Stepped Curved Voxel Blade (Sori) + Dark Mune Spine + Glowing Cyan Hamon Edge
    const bladeSegments = [
      { y: 0.23, z: -0.004, rotX: -0.02, len: 0.17 },
      { y: 0.39, z: -0.014, rotX: -0.065, len: 0.17 },
      { y: 0.54, z: -0.034, rotX: -0.115, len: 0.16 },
    ];
    bladeSegments.forEach((seg) => {
      const steel = new THREE.Mesh(new THREE.BoxGeometry(0.011, seg.len, 0.032), chrome);
      steel.position.set(0, seg.y, seg.z);
      steel.rotation.x = seg.rotX;

      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.014, seg.len, 0.012), titanium);
      spine.position.set(0, seg.y, seg.z + 0.014);
      spine.rotation.x = seg.rotX;

      const hamon = new THREE.Mesh(new THREE.BoxGeometry(0.013, seg.len, 0.008), glow);
      hamon.position.set(0, seg.y, seg.z - 0.016);
      hamon.rotation.x = seg.rotX;

      swordGroup.add(steel, spine, hamon);
    });

    // 7. Kissaki (stepped voxel katana tip)
    const tipBase = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.075, 0.024), chrome);
    tipBase.position.set(0, 0.648, -0.056);
    tipBase.rotation.x = -0.22;
    const tipEdge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.078, 0.009), glow);
    tipEdge.position.set(0, 0.652, -0.068);
    tipEdge.rotation.x = -0.25;
    const tipPoint = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.042, 0.014), chrome);
    tipPoint.position.set(0, 0.695, -0.074);
    tipPoint.rotation.x = -0.35;

    swordGroup.add(
      pommel,
      handleCore,
      fuchi,
      tsubaOuter,
      tsubaInner,
      habaki,
      tipBase,
      tipEdge,
      tipPoint
    );

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0x22d3ee);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.25, -0.36);
    const ejectPoint = new THREE.Object3D();

    root.add(swordGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.22, -0.21, -0.42),
      new THREE.Vector3(0.03, -0.14, -0.44),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.064, -0.054, 0.028),
      new THREE.Euler(-0.42, 0.14, -1.24),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.meleePivot = swordGroup;
    parts.baseMeleePos = swordGroup.position.clone();
    parts.baseMeleeRot = swordGroup.rotation.clone();
    return parts;
  }

  private buildM4a1(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    carbon: THREE.Material,
    chrome: THREE.Material,
    glow: THREE.Material,
    redDot: THREE.Material,
    glass: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.36), gunmetal);
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.48), titanium);
    upperRail.position.set(0, 0.052, -0.06);
    const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.024), chrome);
    chargingHandle.position.set(0, 0.046, 0.185);
    const brassDeflector = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.032), titanium);
    brassDeflector.position.set(0.035, 0.022, 0.05);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.062, 0.24), carbon);
    handguard.position.set(0, 0.008, -0.28);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.022, 0.02), titanium);
      rib.position.set(0, 0.008, -0.2 + r * -0.055);
      root.add(rib);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.16, 12), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.45);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.24, 16), carbon);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.012, -0.63);
    const supRing = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.024, 16), titanium);
    supRing.rotation.x = Math.PI / 2;
    supRing.position.set(0, 0.012, -0.52);
    const supTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 16), titanium);
    supTip.rotation.x = Math.PI / 2;
    supTip.position.set(0, 0.012, -0.742);

    const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.095), gunmetal);
    holoBase.position.set(0, 0.074, -0.02);
    const holoHood = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.042, 0.07), titanium);
    holoHood.position.set(0, 0.104, -0.02);
    const holoGlass = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, 0.006), glass);
    holoGlass.position.set(0, 0.104, -0.02);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 8), redDot);
    dot.position.set(0, 0.104, -0.018);

    const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.08), gunmetal);
    peqBox.position.set(-0.038, 0.018, -0.28);
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 8), glow);
    led.rotation.x = Math.PI / 2;
    led.position.set(-0.042, 0.022, -0.322);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.048), carbon);
    grip.position.set(0, -0.072, 0.11);
    grip.rotation.x = 0.26;
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.055), gunmetal);
    triggerGuard.position.set(0, -0.044, 0.05);
    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.075, 10), titanium);
    foregrip.position.set(0, -0.054, -0.28);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.075), chrome);
    const baseBoltPos = new THREE.Vector3(0.033, 0.018, -0.02);
    bolt.position.copy(baseBoltPos);

    const magazine = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.165, 0.064), titanium);
    const magPull = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.068), carbon);
    magPull.position.set(0, -0.082, 0);
    magazine.add(magBody, magPull);
    const baseMagPos = new THREE.Vector3(0, -0.105, -0.07);
    magazine.position.copy(baseMagPos);
    magazine.rotation.x = 0.14;

    const muzzleFlash = this.createMuzzleFlash(0x60a5fa);
    muzzleFlash.scale.setScalar(0.65);
    muzzleFlash.position.set(0, 0.012, -0.8);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.012, -0.76);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.042, 0.022, 0);

    root.add(
      receiver,
      upperRail,
      chargingHandle,
      brassDeflector,
      handguard,
      barrel,
      suppressor,
      supRing,
      supTip,
      holoBase,
      holoHood,
      holoGlass,
      dot,
      peqBox,
      led,
      grip,
      triggerGuard,
      foregrip,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.22, -0.21, -0.44),
      new THREE.Vector3(0, -0.104, -0.34),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.06, 0.108),
      new THREE.Euler(0.24, 0.12, -1.26),
      new THREE.Vector3(-0.008, -0.056, -0.28),
      new THREE.Euler(0.14, 0.24, 1.32)
    );
  }

  private buildP90(
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    carbon: THREE.Material,
    cyanMag: THREE.Material,
    glow: THREE.Material,
    brass: THREE.Material,
    chrome: THREE.Material,
    glass: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();

    // 1. Sculpted Bullpup Polymer Frame with Twin Cutouts (Thumbhole Stock + Foregrip Finger Hole)
    const upperSpine = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.44), carbon);
    upperSpine.position.set(0, 0.032, 0.02);
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.028, 0.36), carbon);
    lowerRail.position.set(0, -0.088, 0.03);

    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.145, 0.038), gunmetal);
    buttPlate.position.set(0, -0.028, 0.245);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.15, 0.018), carbon);
    buttPad.position.set(0, -0.028, 0.268);
    const cheekRest = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.16), titanium);
    cheekRest.position.set(0, 0.054, 0.165);

    const rearGripStrut = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.048), carbon);
    rearGripStrut.position.set(0, -0.03, 0.105);
    rearGripStrut.rotation.x = 0.26;
    const rearGripPanel = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.082, 0.032), titanium);
    rearGripPanel.position.set(0, -0.034, 0.106);
    rearGripPanel.rotation.x = 0.26;

    const triggerWeb = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.072, 0.038), carbon);
    triggerWeb.position.set(0, -0.032, -0.045);
    triggerWeb.rotation.x = 0.18;
    const triggerShoe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.018), titanium);
    triggerShoe.position.set(0, -0.016, -0.072);
    triggerShoe.rotation.x = -0.25;
    const selectorDrum = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.022), brass);
    selectorDrum.position.set(0, -0.018, -0.042);

    // Iconic Sloped P90 Front Handstop + Ribbed Finger Guard
    const frontHandstop = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.128, 0.052), carbon);
    frontHandstop.position.set(0, -0.032, -0.175);
    frontHandstop.rotation.x = -0.34;
    const handstopLip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.038), titanium);
    handstopLip.position.set(0, -0.092, -0.202);
    const ejectionChute = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.062), gunmetal);
    ejectionChute.position.set(0, -0.098, 0.06);

    // 2. Machined Gunmetal Upper Receiver & Ambidextrous Dual Charging Handles
    const receiverSaddle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.042, 0.25), gunmetal);
    receiverSaddle.position.set(0, 0.034, -0.145);
    const frontNose = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.054, 0.11), gunmetal);
    frontNose.position.set(0, 0.022, -0.245);

    const bolt = new THREE.Group();
    const baseBoltPos = new THREE.Vector3(0, 0.03, -0.17);
    bolt.position.copy(baseBoltPos);
    const boltBar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.028), titanium);
    const knobLeft = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.032), chrome);
    knobLeft.position.set(-0.038, 0, 0);
    const knobRight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.032), chrome);
    knobRight.position.set(0.038, 0, 0);
    bolt.add(boltBar, knobLeft, knobRight);

    // 3. Fluted Barrel, Cooling Collar & Multi-Slotted P90 Flash Hider
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 12), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.024, -0.335);
    const barrelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.045, 12), titanium);
    barrelCollar.rotation.x = Math.PI / 2;
    barrelCollar.position.set(0, 0.024, -0.305);
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.068, 12), gunmetal);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.024, -0.405);
    const compRibA = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.018), titanium);
    compRibA.position.set(0, 0.024, -0.39);
    const compRibB = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.018), titanium);
    compRibB.position.set(0, 0.024, -0.422);

    // 4. Translucent Smoked-Cyan Top-Mounted 50-Round Horizontal Magazine + 11 Brass 5.7mm Cartridges
    const magazine = new THREE.Group();
    const magShell = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.295), cyanMag);
    magazine.add(magShell);

    const magFeedRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.054, 12), gunmetal);
    magFeedRoller.rotation.z = Math.PI / 2;
    magFeedRoller.position.set(0, -0.002, 0.125);
    const magLatchTabs = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.032), brass);
    magLatchTabs.position.set(0, 0.005, 0.132);
    magazine.add(magFeedRoller, magLatchTabs);

    [-0.1, 0, 0.075].forEach((rz) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.014), carbon);
      rib.position.set(0, 0, rz);
      magazine.add(rib);
    });

    for (let b = 0; b < 11; b++) {
      const bz = -0.115 + b * 0.021;
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.006, 0.028, 8), brass);
      casing.rotation.z = Math.PI / 2;
      casing.position.set(-0.005, 0.002, bz);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.013, 8), titanium);
      tip.rotation.z = -Math.PI / 2;
      tip.position.set(0.014, 0.002, bz);
      magazine.add(casing, tip);
    }
    const baseMagPos = new THREE.Vector3(0, 0.072, -0.025);
    magazine.position.copy(baseMagPos);

    // 5. Elevated Picatinny Optic Bridge, Ring/Holo Sight & Side Laser Module
    const sightBridgeBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.13), gunmetal);
    sightBridgeBase.position.set(0, 0.088, -0.185);
    const sightPostRear = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.046, 0.028), titanium);
    sightPostRear.position.set(0, 0.066, -0.135);
    const sightPostFront = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.046, 0.028), titanium);
    sightPostFront.position.set(0, 0.066, -0.235);

    for (let r = 0; r < 5; r++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.012), titanium);
      tooth.position.set(0, 0.102, -0.23 + r * 0.022);
      root.add(tooth);
    }

    const holoWallL = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.036, 0.048), gunmetal);
    holoWallL.position.set(-0.019, 0.118, -0.182);
    const holoWallR = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.036, 0.048), gunmetal);
    holoWallR.position.set(0.019, 0.118, -0.182);
    const holoTop = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.009, 0.048), gunmetal);
    holoTop.position.set(0, 0.138, -0.182);
    const holoGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.005), glass);
    holoGlass.position.set(0, 0.118, -0.182);
    const reflexDot = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.006), glow);
    reflexDot.position.set(0, 0.118, -0.182);

    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.088), titanium);
    sideRail.position.set(0.034, 0.056, -0.205);
    const laserBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.062), gunmetal);
    laserBody.position.set(0.046, 0.056, -0.205);
    const laserLens = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.008), glow);
    laserLens.position.set(0.046, 0.056, -0.238);

    const muzzleFlash = this.createMuzzleFlash(0x22d3ee);
    muzzleFlash.position.set(0, 0.024, -0.49);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.024, -0.44);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0, -0.095, 0.06);

    root.add(
      upperSpine,
      lowerRail,
      buttPlate,
      buttPad,
      cheekRest,
      rearGripStrut,
      rearGripPanel,
      triggerWeb,
      triggerShoe,
      selectorDrum,
      frontHandstop,
      handstopLip,
      ejectionChute,
      receiverSaddle,
      frontNose,
      bolt,
      barrel,
      barrelCollar,
      flashHider,
      compRibA,
      compRibB,
      magazine,
      sightBridgeBase,
      sightPostRear,
      sightPostFront,
      holoWallL,
      holoWallR,
      holoTop,
      holoGlass,
      reflexDot,
      sideRail,
      laserBody,
      laserLens,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );

    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.2, -0.21, -0.42),
      new THREE.Vector3(0, -0.118, -0.31),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.032, 0.102),
      new THREE.Euler(0.24, 0.12, -1.26),
      new THREE.Vector3(-0.012, -0.048, -0.185),
      new THREE.Euler(0.16, 0.22, 1.48)
    );
  }

  private buildGlock(
    carbon: THREE.Material,
    gunmetal: THREE.Material,
    titanium: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.032, 0.19), carbon);
    frame.position.set(0, -0.004, -0.01);
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.046), carbon);
    triggerGuard.position.set(0, -0.026, -0.01);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.21), gunmetal);
    const baseBoltPos = new THREE.Vector3(0, 0.026, -0.02);
    bolt.position.copy(baseBoltPos);
    const slidePort = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.04), titanium);
    slidePort.position.set(0.002, 0.034, -0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.05), carbon);
    grip.position.set(0, -0.066, 0.055);
    grip.rotation.x = 0.24;
    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.125, 0.042), titanium);
    const baseMagPos = new THREE.Vector3(0, -0.078, 0.055);
    magazine.position.copy(baseMagPos);
    magazine.rotation.x = 0.24;
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.012), glow);
    frontSight.position.set(0, 0.048, -0.115);

    const muzzleFlash = this.createMuzzleFlash(0xfbbf24);
    muzzleFlash.scale.setScalar(0.8);
    muzzleFlash.position.set(0, 0.024, -0.2);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.024, -0.14);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.026, 0.034, 0);

    root.add(frame, triggerGuard, bolt, slidePort, grip, magazine, frontSight, muzzleFlash, muzzlePoint, ejectPoint);
    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.18, -0.19, -0.44),
      new THREE.Vector3(0, -0.048, -0.37),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.056, 0.056),
      new THREE.Euler(0.24, 0.12, -1.26),
      new THREE.Vector3(-0.024, -0.054, 0.042),
      new THREE.Euler(0.22, 0.34, 1.32)
    );
  }

  private buildUsp(
    titanium: THREE.Material,
    gunmetal: THREE.Material,
    carbon: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 0.2), carbon);
    frame.position.set(0, -0.004, -0.01);
    const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.068, 12), gunmetal);
    tacLight.rotation.x = Math.PI / 2;
    tacLight.position.set(0, -0.026, -0.075);
    const tacLens = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.005, 12), glow);
    tacLens.rotation.x = Math.PI / 2;
    tacLens.position.set(0, -0.026, -0.109);
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.048), carbon);
    triggerGuard.position.set(0, -0.028, 0.0);
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.038, 0.21), titanium);
    const baseBoltPos = new THREE.Vector3(0, 0.028, -0.02);
    bolt.position.copy(baseBoltPos);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.19, 16), gunmetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.022, -0.21);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.05), carbon);
    grip.position.set(0, -0.066, 0.055);
    grip.rotation.x = 0.22;
    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.044), gunmetal);
    const baseMagPos = new THREE.Vector3(0, -0.07, 0.055);
    magazine.position.copy(baseMagPos);
    magazine.rotation.x = 0.22;
    const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), glow);
    frontDot.position.set(0, 0.052, -0.11);

    const muzzleFlash = this.createMuzzleFlash(0x38bdf8);
    muzzleFlash.scale.setScalar(0.55);
    muzzleFlash.position.set(0, 0.024, -0.34);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0.024, -0.31);
    const ejectPoint = new THREE.Object3D();
    ejectPoint.position.set(0.026, 0.034, 0);

    root.add(
      frame,
      tacLight,
      tacLens,
      triggerGuard,
      bolt,
      suppressor,
      grip,
      magazine,
      frontDot,
      muzzleFlash,
      muzzlePoint,
      ejectPoint
    );
    return this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.18, -0.19, -0.45),
      new THREE.Vector3(0, -0.052, -0.38),
      baseMagPos,
      baseBoltPos,
      new THREE.Vector3(0.008, -0.056, 0.056),
      new THREE.Euler(0.22, 0.12, -1.26),
      new THREE.Vector3(-0.024, -0.054, 0.042),
      new THREE.Euler(0.22, 0.34, 1.32)
    );
  }

  private buildDuals(
    chrome: THREE.Material,
    gunmetal: THREE.Material,
    carbon: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const makeBeretta = () => {
      const g = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.2), gunmetal);
      frame.position.set(0, -0.004, -0.02);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 0.22), chrome);
      slide.position.set(0, 0.024, -0.02);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.105, 0.048), carbon);
      grip.position.set(0, -0.062, 0.05);
      grip.rotation.x = 0.24;
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.04), gunmetal);
      mag.position.set(0, -0.068, 0.05);
      mag.rotation.x = 0.24;
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.01), glow);
      dot.position.set(0, 0.045, -0.12);
      const flash = this.createMuzzleFlash(0xff9922);
      flash.scale.setScalar(0.8);
      flash.position.set(0, 0.024, -0.2);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.024, -0.14);
      const eject = new THREE.Object3D();
      eject.position.set(0.025, 0.032, 0);
      g.add(frame, slide, grip, mag, dot, flash, muzzle, eject);
      return { g, slide, mag, flash, muzzle, eject };
    };

    const r = makeBeretta();
    const l = makeBeretta();
    l.g.position.set(0, 0, 0);
    l.g.rotation.set(0, 0, 0);

    const parts = this.makeBasicParts(
      r.g,
      r.slide,
      r.mag,
      r.flash,
      r.muzzle,
      r.eject,
      new THREE.Vector3(0.18, -0.19, -0.45),
      new THREE.Vector3(0.12, -0.13, -0.42),
      r.mag.position.clone(),
      r.slide.position.clone(),
      new THREE.Vector3(0.008, -0.056, 0.052),
      new THREE.Euler(0.22, 0.12, -1.26),
      new THREE.Vector3(-0.008, -0.056, 0.052),
      new THREE.Euler(0.22, -0.12, 1.26)
    );
    parts.leftRoot = l.g;
    parts.leftBolt = l.slide;
    parts.leftMuzzleFlash = l.flash;
    parts.leftMuzzlePoint = l.muzzle;
    parts.leftEjectPoint = l.eject;
    parts.baseLeftBoltPos = l.slide.position.clone();
    return parts;
  }

  private buildCombatKnife(
    chrome: THREE.Material,
    titanium: THREE.Material,
    olive: THREE.Material,
    carbon: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const knifeGroup = new THREE.Group();
    knifeGroup.position.set(0.052, -0.068, 0.008);
    knifeGroup.rotation.set(-0.52, -0.18, 0.26);

    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.036), titanium);
    pommel.position.set(0, -0.085, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.13, 0.034), olive);
    grip.position.set(0, -0.01, 0);
    for (let g = 0; g < 3; g++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.012, 0.037), carbon);
      band.position.set(0, -0.045 + g * 0.035, 0);
      knifeGroup.add(band);
    }
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.068), carbon);
    guard.position.set(0, 0.062, -0.004);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.21, 0.034), chrome);
    blade.position.set(0, 0.175, -0.002);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.008), titanium);
    fuller.position.set(0, 0.165, -0.002);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.18, 0.01), titanium);
    spine.position.set(0, 0.16, 0.012);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.055, 0.02), chrome);
    tip.position.set(0, 0.295, -0.004);
    tip.rotation.x = -0.18;

    knifeGroup.add(pommel, grip, guard, blade, fuller, spine, tip);

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0xffffff);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.15, -0.3);
    const ejectPoint = new THREE.Object3D();
    root.add(knifeGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.22, -0.21, -0.41),
      new THREE.Vector3(0.02, -0.12, -0.43),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.068, -0.064, 0.027),
      new THREE.Euler(-0.48, 0.16, -1.24),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.meleePivot = knifeGroup;
    parts.baseMeleePos = knifeGroup.position.clone();
    parts.baseMeleeRot = knifeGroup.rotation.clone();
    return parts;
  }

  private buildKarambit(
    titanium: THREE.Material,
    chrome: THREE.Material,
    crimson: THREE.Material,
    carbon: THREE.Material,
    gold: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const karGroup = new THREE.Group();
    karGroup.position.set(0.05, -0.068, -0.048);
    karGroup.rotation.set(-0.96, -0.2, 0.26);

    // Independent finger-ring pivot centered inside the curled pinky so the Karambit spins cleanly on the finger
    const karRingPivot = new THREE.Group();
    const baseSpinPos = new THREE.Vector3(0, -0.058, 0);
    karRingPivot.position.copy(baseSpinPos);

    // Torus finger ring pommel (centered around pivot origin)
    const ringTorus = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.006, 10, 20), gold);
    ringTorus.rotation.y = Math.PI / 2;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.094, 10), carbon);
    handle.position.set(0, 0.054, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.072, 0.016), crimson);
    stripe.position.set(0, 0.054, 0);
    const collarPin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 12), gold);
    collarPin.position.set(0, 0.104, 0);

    // Curved talon blade + spine ridges & crimson inner edge
    const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.09, 0.034), titanium);
    seg1.position.set(0, 0.143, -0.008);
    seg1.rotation.x = -0.22;
    const seg1Edge = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.085, 0.01), crimson);
    seg1Edge.position.set(0, 0.143, -0.022);
    seg1Edge.rotation.x = -0.22;
    const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.085, 0.028), crimson);
    seg2.position.set(0, 0.213, -0.036);
    seg2.rotation.x = -0.58;
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.065, 0.018), chrome);
    claw.position.set(0, 0.258, -0.082);
    claw.rotation.x = -0.95;

    karRingPivot.add(ringTorus, handle, stripe, collarPin, seg1, seg1Edge, seg2, claw);
    karGroup.add(karRingPivot);

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0xef4444);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.15, -0.3);
    const ejectPoint = new THREE.Object3D();
    root.add(karGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.21, -0.21, -0.4),
      new THREE.Vector3(0.02, -0.12, -0.43),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.064, -0.058, 0.002),
      new THREE.Euler(-0.92, 0.16, -1.26),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.spinPivot = karRingPivot;
    parts.baseSpinPos = baseSpinPos;
    return parts;
  }

  private buildButterfly(
    titanium: THREE.Material,
    chrome: THREE.Material,
    purple: THREE.Material,
    carbon: THREE.Material,
    gold: THREE.Material,
    glow: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const bfGroup = new THREE.Group();
    // Mangos gemelos centrados dentro de la palma derecha debajo del tang
    bfGroup.position.set(0.052, -0.072, -0.012);
    bfGroup.rotation.set(-0.52, -0.22, 0.28);

    // Master wrist/tang pivot for full knife rollovers & aerial flips
    const bfBasePivot = new THREE.Group();
    const bfBasePos = new THREE.Vector3(0, 0.02, 0);
    bfBasePivot.position.copy(bfBasePos);

    // Tang collar + dual pivot horns
    const tangBlock = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.038, 0.048), titanium);
    tangBlock.position.set(0, 0.02, 0);
    const zenPin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.012), gold);
    zenPin.position.set(0, 0.04, 0);

    // Sleek Voxel Tanto/Bowie Balisong Blade (pointing +Y from tang)
    const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.18, 0.03), chrome);
    bladeBody.position.set(0, 0.128, 0);
    const bladeFuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.009), titanium);
    bladeFuller.position.set(0, 0.118, 0.002);
    const bladeSpine = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.17, 0.009), titanium);
    bladeSpine.position.set(0, 0.124, 0.013);
    const bladeEdgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.175, 0.007), glow);
    bladeEdgeGlow.position.set(0, 0.126, -0.014);
    const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.056, 0.02), chrome);
    bladeTip.position.set(0, 0.236, -0.003);
    bladeTip.rotation.x = -0.22;
    const tipEdgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 0.007), glow);
    tipEdgeGlow.position.set(0, 0.236, -0.012);
    tipEdgeGlow.rotation.x = -0.22;

    const buildHandle = (isBite: boolean) => {
      const h = new THREE.Group();
      h.position.set(0, 0.02, isBite ? 0.016 : -0.016);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.015, 0.015), gold);
      // Skeletonized twin side rails so blade visibility & handle separation pop
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.185, 0.018), carbon);
      railL.position.set(-0.007, -0.094, 0);
      const railR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.185, 0.018), carbon);
      railR.position.set(0.007, -0.094, 0);
      const spineInlay = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.135, 0.008),
        isBite ? purple : titanium
      );
      spineInlay.position.set(0, -0.094, isBite ? 0.004 : -0.004);
      const accentRing = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.018, 0.02), purple);
      accentRing.position.set(0, -0.042, 0);
      const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.02), gold);
      spacer.position.set(0, -0.182, 0);
      h.add(pin, railL, railR, spineInlay, accentRing, spacer);
      if (isBite) {
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.028), gold);
        latch.position.set(0, -0.19, -0.01);
        h.add(latch);
      }
      return h;
    };

    // Safe Handle Pivot (swings around Z = -0.016 tang pin; resting 0 = open downward)
    const bfSafeHandle = buildHandle(false);
    // Bite Handle Pivot (swings around Z = +0.016 tang pin; resting 0 = open downward)
    const bfBiteHandle = buildHandle(true);

    bfBasePivot.add(
      tangBlock,
      zenPin,
      bladeBody,
      bladeFuller,
      bladeSpine,
      bladeEdgeGlow,
      bladeTip,
      tipEdgeGlow,
      bfSafeHandle,
      bfBiteHandle
    );
    bfGroup.add(bfBasePivot);

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0xa855f7);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.15, -0.3);
    const ejectPoint = new THREE.Object3D();
    root.add(bfGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.19, -0.19, -0.37),
      new THREE.Vector3(0.02, -0.12, -0.41),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.082, -0.104, 0.032),
      new THREE.Euler(-0.48, 0.16, -1.24),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.bfBasePivot = bfBasePivot;
    parts.bfSafeHandle = bfSafeHandle;
    parts.bfBiteHandle = bfBiteHandle;
    parts.bfBasePos = bfBasePos;
    return parts;
  }

  private buildPan(
    castIron: THREE.Material,
    titanium: THREE.Material,
    amber: THREE.Material,
    carbon: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const panGroup = new THREE.Group();
    panGroup.position.set(0.058, -0.054, 0.006);
    panGroup.rotation.set(-0.52, -0.22, 0.26);

    // Handle gripped cleanly in right hand
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.22, 10), carbon);
    handle.position.set(0, 0.02, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), titanium);
    collar.position.set(0, 0.13, 0);

    // Round Cast-Iron Frying Pan Dish + Raised Circular Skillet Rim
    const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.118, 0.022, 24), castIron);
    dishBase.rotation.x = Math.PI / 2;
    dishBase.position.set(0, 0.26, 0.008);
    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.018, 10, 24), titanium);
    dishRim.position.set(0, 0.26, -0.006);

    // Underside brass heat-ring emblem
    const searRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 8, 20), amber);
    searRing.position.set(0, 0.26, 0.022);

    panGroup.add(handle, collar, dishBase, dishRim, searRing);

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0xfbbf24);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.2, -0.35);
    const ejectPoint = new THREE.Object3D();
    root.add(panGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.23, -0.22, -0.41),
      new THREE.Vector3(-0.02, -0.14, -0.4),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.069, -0.025, 0.012),
      new THREE.Euler(-0.48, 0.16, -1.22),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.meleePivot = panGroup;
    parts.baseMeleePos = panGroup.position.clone();
    parts.baseMeleeRot = panGroup.rotation.clone();
    return parts;
  }

  private buildAxe(
    wood: THREE.Material,
    titanium: THREE.Material,
    chrome: THREE.Material,
    gold: THREE.Material,
    carbon: THREE.Material
  ): WeaponModelParts {
    const root = new THREE.Group();
    const axeGroup = new THREE.Group();
    axeGroup.position.set(0.056, -0.056, 0.014);
    axeGroup.rotation.set(-0.5, -0.18, 0.24);

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.025, 12), gold);
    pommel.position.set(0, -0.1, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.42, 12), wood);
    shaft.position.set(0, 0.11, 0);
    const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 12), carbon);
    gripWrap.position.set(0, 0.0, 0);

    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.11), titanium);
    headBlock.position.set(0, 0.29, -0.02);
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.065), chrome);
    frontEdge.position.set(0, 0.28, -0.095);
    const backSpike = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.075), gold);
    backSpike.position.set(0, 0.305, 0.062);

    axeGroup.add(pommel, shaft, gripWrap, headBlock, frontEdge, backSpike);

    const bolt = new THREE.Object3D();
    const magazine = new THREE.Object3D();
    const muzzleFlash = this.createMuzzleFlash(0xf59e0b);
    const muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0.04, 0.22, -0.34);
    const ejectPoint = new THREE.Object3D();
    root.add(axeGroup, bolt, magazine, muzzleFlash, muzzlePoint, ejectPoint);

    const parts = this.makeBasicParts(
      root,
      bolt,
      magazine,
      muzzleFlash,
      muzzlePoint,
      ejectPoint,
      new THREE.Vector3(0.22, -0.22, -0.42),
      new THREE.Vector3(0.02, -0.14, -0.43),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(0.072, -0.044, 0.029),
      new THREE.Euler(-0.46, 0.14, -1.22),
      new THREE.Vector3(-0.14, -0.08, -0.04),
      new THREE.Euler(0.18, 0.28, 0.86)
    );
    parts.meleePivot = axeGroup;
    parts.baseMeleePos = axeGroup.position.clone();
    parts.baseMeleeRot = axeGroup.rotation.clone();
    return parts;
  }

  public setCosmetics(cosmetics: CosmeticLoadout): void {
    const suit = COSMETIC_SUITS[cosmetics.suit] ?? COSMETIC_SUITS.cobalt;
    const hexToNumber = (hex: string | undefined, fallback: number) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
      return m ? parseInt(m[1], 16) : fallback;
    };

    // Las mangas llevan la camiseta real: diseño y color elegidos
    const casual = cosmetics.outfit === 'casual';
    if (this.sleeveTex) {
      this.sleeveTex.dispose();
      this.sleeveTex = null;
    }
    if (casual) {
      // Brazos al aire: tono de piel y sin textura
      this.sleeveMat.map = null;
      this.sleeveMat.color.setHex(0xc98e5f);
    } else {
      this.sleeveTex = createShirtTexture(cosmetics.shirt, cosmetics.shirtColor);
      this.sleeveMat.map = this.sleeveTex;
      this.sleeveMat.color.setHex(0xffffff);
    }
    this.sleeveMat.needsUpdate = true;

    // Puño = guante; sin guantes, piel
    const gloveColor = cosmetics.gloves === 'none' ? 0xc98e5f : hexToNumber(cosmetics.glovesColor, suit.plateHex);
    this.cuffMat.color.setHex(gloveColor);
    this.wristLedMat.color.setHex(suit.trimHex);
  }

  public equipGrenade(): void {
    this.specialMode = 'grenade';
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.grenadePinTimer = 0.44;
    this.grenadeThrowTimer = 0;
    this.switchDrop = -0.26;
    this.grenadePinPivot.visible = true;
    this.grenadePinPivot.position.set(-0.022, 0.06, 0);
    this.grenadePinPivot.rotation.set(0, 0, 0);
    this.grenadeGroup.visible = true;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.safeProbeGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.medkitVialSeat.visible = true;
    this.healGroup.visible = false;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    this.leftPivotOffset.set(0, 0, 0);
    this.leftPivotEuler.set(0, 0, 0);
    this.medkitInspectTimer = 0;
    this.healActive = false;
    Object.values(this.weaponModels).forEach((m) => {
      m.root.visible = false;
      m.muzzleFlash.visible = false;
      if (m.leftRoot) m.leftRoot.visible = false;
    });
  }

  public triggerGrenadeThrow(): void {
    this.specialMode = 'grenade';
    this.grenadePinTimer = 0;
    this.grenadePinPivot.visible = false;
    this.grenadeThrowTimer = 0.36;
  }

  public setC4Mode(action: 'idle' | 'plant' | 'defuse' | null, progress = 0): void {
    if (action === null) {
      this.clearSpecialMode();
      return;
    }
    if (this.specialMode !== 'c4') {
      this.switchDrop = -0.24;
      this.c4Time = 0;
      this.leftPivotOffset.set(0, 0, 0);
      this.leftPivotEuler.set(0, 0, 0);
    }
    this.specialMode = 'c4';
    this.c4Action = action;
    this.c4ActionProgress = progress;
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.grenadeGroup.visible = false;
    this.c4Group.visible = action !== 'defuse';
    this.defusePliersGroup.visible = action === 'defuse';
    this.defuseTesterGroup.visible = action === 'defuse';
    this.safeProbeGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.medkitVialSeat.visible = true;
    this.healGroup.visible = false;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    this.medkitInspectTimer = 0;
    this.healActive = false;
    Object.values(this.weaponModels).forEach((m) => {
      m.root.visible = false;
      m.muzzleFlash.visible = false;
      if (m.leftRoot) m.leftRoot.visible = false;
    });
  }

  public equipMedkit(): void {
    this.specialMode = 'medkit';
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.medkitInspectTimer = 0;
    this.healActive = false;
    this.healProgress = 0;
    this.switchDrop = -0.24;
    this.grenadeGroup.visible = false;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.safeProbeGroup.visible = false;
    this.healGroup.visible = false;
    this.medkitGroup.visible = true;
    this.medkitVialInspectGroup.visible = false;
    this.medkitVialSeat.visible = true;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    this.leftPivotOffset.set(0, 0, 0);
    this.leftPivotEuler.set(0, 0, 0);
    this.medkitLidPivot.rotation.x = 0;
    this.medkitLatchLPivot.rotation.x = 0;
    this.medkitLatchRPivot.rotation.x = 0;
    Object.values(this.weaponModels).forEach((m) => {
      m.root.visible = false;
      m.muzzleFlash.visible = false;
      if (m.leftRoot) m.leftRoot.visible = false;
    });
  }

  public triggerMedkitInspect(): boolean {
    if (this.specialMode !== 'medkit' || this.healActive || this.medkitInspectTimer > 0) return false;
    this.medkitInspectTimer = 2.8;
    return true;
  }

  public setMedkitHealing(active: boolean, progress: number, _zone: HealBodyZone): void {
    if (this.specialMode !== 'medkit') return;
    this.healActive = active;
    this.healProgress = THREE.MathUtils.clamp(progress, 0, 1);
    this.healZone = 'left_arm';
    if (active) {
      this.medkitInspectTimer = 0;
      this.medkitVialInspectGroup.visible = false;
      this.medkitVialSeat.visible = true;
      this.healGroup.visible = true;
      this.healLimbMesh.scale.set(1, 1, 1);
      for (const r of this.healWrapRings) r.scale.set(1, 1, 1);
    } else {
      this.healGroup.visible = false;
      this.medkitGroup.visible = true;
      this.medkitVialInspectGroup.visible = false;
      this.medkitVialSeat.visible = true;
      this.medkitLidPivot.rotation.x = 0;
      this.medkitLatchLPivot.rotation.x = 0;
      this.medkitLatchRPivot.rotation.x = 0;
      this.healInjector.visible = false;
      this.healBandageRoll.visible = false;
      for (const r of this.healWrapRings) r.visible = false;
    }
  }

  public setSafeCracking(
    active: boolean,
    dialValue = 0,
    proximity = 0,
    inSweetSpot = false
  ): void {
    if (!active) {
      if (this.specialMode === 'safe_crack') {
        this.clearSpecialMode();
      }
      return;
    }
    if (this.specialMode !== 'safe_crack') {
      this.switchDrop = -0.22;
      this.c4Time = 0;
      this.safeDialSmooth = (dialValue % 100) / 100;
      this.leftPivotOffset.set(0, 0, 0);
      this.leftPivotEuler.set(0, 0, 0);
    }
    this.specialMode = 'safe_crack';
    this.safeDialNorm = (((dialValue % 100) + 100) % 100) / 100;
    this.safeProximity = THREE.MathUtils.clamp(proximity, 0, 1);
    this.safeInSweetSpot = inSweetSpot;
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.grenadeGroup.visible = false;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.healGroup.visible = false;
    this.safeProbeGroup.visible = true;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    Object.values(this.weaponModels).forEach((m) => {
      m.root.visible = false;
      m.muzzleFlash.visible = false;
      if (m.leftRoot) m.leftRoot.visible = false;
    });
  }

  public triggerSafePinPulse(success: boolean): void {
    this.safePinPulseTimer = 0.28;
    this.safePinPulseOk = success;
  }

  public clearSpecialMode(): void {
    if (this.specialMode === 'none') return;
    this.specialMode = 'none';
    this.grenadePinTimer = 0;
    this.grenadeThrowTimer = 0;
    this.medkitInspectTimer = 0;
    this.healActive = false;
    this.healProgress = 0;
    this.grenadeGroup.visible = false;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.safeProbeGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.medkitVialSeat.visible = true;
    this.healGroup.visible = false;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    this.leftPivotOffset.set(0, 0, 0);
    this.leftPivotEuler.set(0, 0, 0);
    this.switchDrop = -0.24;
    Object.entries(this.weaponModels).forEach(([k, m]) => {
      m.root.visible = k === this.activeWeapon;
      if (m.leftRoot) m.leftRoot.visible = k === this.activeWeapon;
    });
  }

  public setWeapon(id: WeaponId): void {
    const wasSpecial = this.specialMode !== 'none';
    this.specialMode = 'none';
    this.grenadePinTimer = 0;
    this.grenadeThrowTimer = 0;
    this.medkitInspectTimer = 0;
    this.healActive = false;
    this.healProgress = 0;
    this.grenadeGroup.visible = false;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.safeProbeGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.medkitVialSeat.visible = true;
    this.healGroup.visible = false;
    this.leftArm.visible = true;
    this.rightArm.visible = true;
    if (this.activeWeapon === id && !wasSpecial) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.sniperBoltCycle = 0;
    this.leftPivotOffset.set(0, 0, 0);
    this.leftPivotEuler.set(0, 0, 0);
    this.karDrawTimer = id === 'karambit' ? 0.85 : 0;
    this.bfDrawTimer = id === 'butterfly' ? 1.05 : 0;
    this.switchDrop = -0.32;
    Object.entries(this.weaponModels).forEach(([k, m]) => {
      m.root.visible = k === id;
      m.muzzleFlash.visible = false;
      if (m.spinPivot && m.baseSpinPos) {
        m.spinPivot.rotation.set(0, 0, 0);
        m.spinPivot.position.copy(m.baseSpinPos);
      }
      if (m.bfBasePivot && m.bfBasePos) {
        m.bfBasePivot.rotation.set(0, 0, 0);
        m.bfBasePivot.position.copy(m.bfBasePos);
      }
      if (m.bfSafeHandle) m.bfSafeHandle.rotation.set(0, 0, 0);
      if (m.bfBiteHandle) m.bfBiteHandle.rotation.set(0, 0, 0);
      if (m.meleePivot && m.baseMeleePos && m.baseMeleeRot) {
        m.meleePivot.position.copy(m.baseMeleePos);
        m.meleePivot.rotation.copy(m.baseMeleeRot);
      }
      if (m.leftRoot) {
        m.leftRoot.visible = k === id;
        if (m.leftMuzzleFlash) m.leftMuzzleFlash.visible = false;
      }
    });
  }

  public triggerFire(): void {
    if (isMeleeWeapon(this.activeWeapon)) {
      this.triggerMelee();
      return;
    }

    const model = this.weaponModels[this.activeWeapon];
    if (this.activeWeapon === 'duals') {
      this.dualsParity = this.dualsParity === 0 ? 1 : 0;
      this.flashTimer = 0.045;
      if (this.dualsParity === 1 && model.leftMuzzleFlash) {
        this.leftKickZ = 0.085;
        this.leftKickPitch = 0.13;
        this.leftBoltTravel = 0.06;
        model.leftMuzzleFlash.visible = true;
        model.leftMuzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      } else {
        this.recoilKickZ = 0.085;
        this.recoilKickPitch = 0.13;
        this.boltTravel = 0.06;
        model.muzzleFlash.visible = true;
        model.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      }
      return;
    }

    this.recoilKickZ =
      this.activeWeapon === 'rpg'
        ? 0.2
        : this.activeWeapon === 'sniper'
        ? 0.16
        : this.activeWeapon === 'shotgun'
        ? 0.14
        : this.activeWeapon === 'pistol'
        ? 0.09
        : 0.055;
    this.recoilKickPitch =
      this.activeWeapon === 'rpg'
        ? 0.26
        : this.activeWeapon === 'sniper'
        ? 0.22
        : this.activeWeapon === 'shotgun'
        ? 0.19
        : this.activeWeapon === 'pistol'
        ? 0.15
        : 0.065;
    this.boltTravel = 0.065;
    this.flashTimer = 0.045;
    if (this.activeWeapon === 'shotgun') {
      this.pumpProgress = 1.0;
    } else if (this.activeWeapon === 'sniper') {
      this.sniperBoltCycle = 1.0;
    } else if (this.activeWeapon === 'minigun') {
      this.minigunSpinSpeed = 28;
    } else if (this.activeWeapon === 'rpg') {
      const warhead = this.weaponModels.rpg.warhead;
      if (warhead) warhead.visible = false;
    }
    model.muzzleFlash.visible = true;
    model.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
  }

  public triggerReload(duration: number): void {
    if (duration <= 0) return;
    this.isReloading = true;
    this.reloadTimer = 0;
    this.reloadDuration = duration;
    this.inspectTimer = 0;
    this.sniperBoltCycle = 0;
    const warhead = this.weaponModels.rpg.warhead;
    if (this.activeWeapon === 'rpg' && warhead) {
      warhead.visible = true;
    }
  }

  /** Duración de la inspección según el arma (cada una de las 18 armas tiene su propia coreografía y ritmo) */
  private inspectDurationFor(id: WeaponId): number {
    switch (id) {
      case 'butterfly':
        return 3.65;
      case 'sniper':
        return 3.25;
      case 'karambit':
        return 3.15;
      case 'rpg':
        return 3.1;
      case 'minigun':
        return 3.0;
      case 'shotgun':
        return 2.95;
      case 'knife':
        return 2.95;
      case 'rifle':
      case 'p90':
      case 'axe':
        return 2.85;
      case 'm4a1':
      case 'pan':
        return 2.75;
      case 'combat_knife':
      case 'pistol':
      case 'duals':
        return 2.65;
      case 'smg':
        return 2.6;
      case 'usp':
        return 2.55;
      case 'glock':
        return 2.5;
      default:
        return 2.75;
    }
  }

  public triggerInspect(): boolean {
    if (!this.isReloading && this.inspectTimer <= 0 && this.meleeTimer <= 0) {
      if (this.specialMode === 'grenade') {
        if (this.grenadePinTimer > 0 || this.grenadeThrowTimer > 0) return false;
        this.inspectTimer = 2.3;
        return true;
      }
      if (this.specialMode === 'c4') {
        if (this.c4Action !== 'idle') return false;
        this.inspectTimer = 2.5;
        return true;
      }
      this.inspectTimer = this.inspectDurationFor(this.activeWeapon);
      this.karDrawTimer = 0;
      this.bfDrawTimer = 0;
      return true;
    }
    return false;
  }

  private solveForearmPivot(
    armPivot: THREE.Group,
    arm: THREE.Group,
    forearmPivot: THREE.Group,
    shoulderPos: THREE.Vector3,
    upVec: THREE.Vector3
  ): void {
    this.wristWorld.copy(this.wristLocal).applyQuaternion(arm.quaternion).add(arm.position);
    this.wristWorld.applyQuaternion(armPivot.quaternion).add(armPivot.position);
    this.armWorldQuat.multiplyQuaternions(armPivot.quaternion, arm.quaternion);
    this.ikMat.lookAt(shoulderPos, this.wristWorld, upVec);
    this.forearmQuat.setFromRotationMatrix(this.ikMat);
    this.forearmInvQuat.copy(this.armWorldQuat).invert();
    this.forearmQuat.premultiply(this.forearmInvQuat);
    forearmPivot.quaternion.copy(this.forearmQuat);
  }

  private applyHandFingers(
    rig: HandFingerRig,
    targetCurl: number,
    targetIndexExtend: number,
    dt: number,
    targetPinkyCurl = targetCurl,
    targetSpreadBias = 0
  ): void {
    const snap = dt >= 0.99;
    rig.curl = snap ? targetCurl : THREE.MathUtils.damp(rig.curl, targetCurl, 22, dt);
    rig.indexExtend = snap
      ? targetIndexExtend
      : THREE.MathUtils.damp(rig.indexExtend, targetIndexExtend, 24, dt);
    rig.pinkyCurl = snap
      ? targetPinkyCurl
      : THREE.MathUtils.damp(rig.pinkyCurl, targetPinkyCurl, 22, dt);
    rig.spreadBias = snap
      ? targetSpreadBias
      : THREE.MathUtils.damp(rig.spreadBias, targetSpreadBias, 18, dt);

    const c = THREE.MathUtils.clamp(rig.curl, 0, 1.05);
    const ext = THREE.MathUtils.clamp(rig.indexExtend, 0, 1);
    const pCurl = THREE.MathUtils.clamp(rig.pinkyCurl, 0, 1.05);
    const spreadBase = (1 - Math.min(1, c)) * 0.85 + 0.15 + rig.spreadBias;

    for (let i = 0; i < 4; i++) {
      const f = rig.fingers[i];
      const fCurl =
        i === 0
          ? Math.max(0.04, c - ext * 0.68)
          : i === 3
            ? pCurl
            : c;
      f.prox.rotation.x = -(0.08 + fCurl * (0.68 + i * 0.045));
      f.prox.rotation.y = -rig.side * f.baseSplay * spreadBase;
      f.dist.rotation.x = -(0.12 + fCurl * (1.04 + i * 0.045));
    }

    const tCurl = THREE.MathUtils.clamp(c * 0.86 + pCurl * 0.14 - ext * 0.14, 0.05, 1);
    rig.thumbProx.rotation.x = -(0.14 + tCurl * 0.56);
    rig.thumbProx.rotation.y = rig.side * -(0.18 + tCurl * 0.44);
    rig.thumbProx.rotation.z = rig.side * (0.28 + tCurl * 0.36);
    rig.thumbDist.rotation.x = -(0.16 + tCurl * 0.66);
  }

  public triggerJump(): void {
    this.airOffsetY = -0.055;
  }

  public triggerLanding(impactSpeed: number): void {
    this.landDipY = -Math.min(0.11, 0.03 + impactSpeed * 0.006);
  }

  public triggerMelee(): void {
    if (this.meleeTimer <= 0 && !this.isReloading && this.healTimer <= 0) {
      this.meleeCombo = (this.meleeCombo + 1) % 2;
      this.meleeTimer = isMeleeWeapon(this.activeWeapon) ? 0.36 : 0.34;
      this.inspectTimer = 0;
      this.karDrawTimer = 0;
      this.bfDrawTimer = 0;
    }
  }

  public triggerHeal(zone: HealBodyZone, duration = 2.1): void {
    this.healZone = zone;
    this.healDuration = duration;
    this.healTimer = duration;
    this.isReloading = false;
    this.inspectTimer = 0;
    this.meleeTimer = 0;
    this.healGroup.visible = true;
    for (const r of this.healWrapRings) r.visible = false;

    // Ajustar proporciones según la parte más disparada
    if (zone === 'torso') {
      this.healLimbMesh.scale.set(1.65, 1.35, 0.85);
      for (const r of this.healWrapRings) r.scale.set(1.65, 1.35, 1);
    } else if (zone === 'left_leg' || zone === 'right_leg') {
      this.healLimbMesh.scale.set(1.22, 1.22, 1.12);
      for (const r of this.healWrapRings) r.scale.set(1.22, 1.22, 1);
    } else {
      this.healLimbMesh.scale.set(1, 1, 1);
      for (const r of this.healWrapRings) r.scale.set(1, 1, 1);
    }
  }

  public isHealing(): boolean {
    return this.healTimer > 0;
  }

  public getMeleeCombo(): number {
    return this.meleeCombo;
  }

  public addLookSway(dx: number, dy: number): void {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.0015, -0.06, 0.06);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.0015, -0.05, 0.05);
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const model = this.weaponModels[this.activeWeapon];
    if (this.activeWeapon === 'duals' && this.dualsParity === 1 && model.leftMuzzlePoint) {
      model.leftMuzzlePoint.getWorldPosition(out);
      return out;
    }
    model.muzzlePoint.getWorldPosition(out);
    return out;
  }

  public getEjectWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const model = this.weaponModels[this.activeWeapon];
    if (this.activeWeapon === 'duals' && this.dualsParity === 1 && model.leftEjectPoint) {
      model.leftEjectPoint.getWorldPosition(out);
      return out;
    }
    model.ejectPoint.getWorldPosition(out);
    return out;
  }

  public update(
    dt: number,
    moveSpeed: number,
    isGrounded: boolean,
    isSprinting: boolean,
    isAds: boolean,
    isSliding = false,
    velY = 0,
    isCrouching = false
  ): void {
    const model = this.weaponModels[this.activeWeapon];

    const targetAds = isAds && !this.isReloading && !isSprinting && !isSliding ? 1 : 0;
    this.adsAlpha = THREE.MathUtils.damp(this.adsAlpha, targetAds, 14, dt);
    this.switchDrop = THREE.MathUtils.damp(this.switchDrop, 0, 12, dt);
    this.slideAlpha = THREE.MathUtils.damp(this.slideAlpha, isSliding ? 1 : 0, 14, dt);
    this.crouchAlpha = THREE.MathUtils.damp(this.crouchAlpha, isCrouching && !isSliding ? 1 : 0, 13, dt);

    const targetAirY = isGrounded ? 0 : THREE.MathUtils.clamp(-velY * 0.0055, -0.06, 0.06);
    this.airOffsetY = THREE.MathUtils.damp(this.airOffsetY, targetAirY, 10, dt);
    this.landDipY = THREE.MathUtils.damp(this.landDipY, 0, 14, dt);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        model.muzzleFlash.visible = false;
        if (model.leftMuzzleFlash) model.leftMuzzleFlash.visible = false;
      }
    }

    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, dt);
    this.swayPivot.position.set(
      this.swayX * (1 - this.adsAlpha * 0.72),
      this.swayY * (1 - this.adsAlpha * 0.72),
      0
    );
    this.swayPivot.rotation.set(this.swayY * 1.45, this.swayX * 1.55, -this.swayX * 1.85);

    const isMoving = isGrounded && moveSpeed > 0.4 && !isSliding;
    if (isMoving) {
      this.bobTimer += dt * (isSprinting ? 12.6 : isCrouching ? 6.2 : 8.4);
    } else {
      this.bobTimer += dt * 1.55;
    }
    const moveFactor = isMoving ? THREE.MathUtils.clamp(moveSpeed / (isSprinting ? 11 : 7.8), 0.35, 1.15) : 0;
    const bobScale =
      (isMoving
        ? (isSprinting ? 0.017 : isCrouching ? 0.006 : 0.0095) * moveFactor
        : 0.0024) *
      (1 - this.adsAlpha * 0.8);
    // Natural Lissajous breathing at rest + asymmetric weighted heel-strike walk sway
    const bobX = isMoving
      ? Math.cos(this.bobTimer) * bobScale
      : Math.sin(this.bobTimer * 0.7) * bobScale * 0.65;
    const bobY = isMoving
      ? (Math.sin(this.bobTimer * 2 - 0.35) * 0.5 + 0.5) * bobScale * 1.15 - bobScale * 0.35
      : (Math.sin(this.bobTimer) + Math.sin(this.bobTimer * 2) * 0.25) * bobScale * 0.85;
    const bobRoll = isMoving ? -Math.sin(this.bobTimer) * 0.022 * moveFactor * (1 - this.adsAlpha * 0.75) : Math.cos(this.bobTimer * 0.7) * 0.006;

    if (this.specialMode === 'safe_crack') {
      model.root.visible = false;
      this.grenadeGroup.visible = false;
      this.c4Group.visible = false;
      this.defusePliersGroup.visible = false;
      this.defuseTesterGroup.visible = false;
      this.medkitGroup.visible = false;
      this.medkitVialInspectGroup.visible = false;
      this.healGroup.visible = false;
      this.safeProbeGroup.visible = true;
      this.leftArm.visible = true;
      this.rightArm.visible = true;
      this.c4Time += dt;

      if (this.safePinPulseTimer > 0) {
        this.safePinPulseTimer = Math.max(0, this.safePinPulseTimer - dt);
      }
      const pulseT = this.safePinPulseTimer > 0 ? Math.sin((this.safePinPulseTimer / 0.28) * Math.PI) : 0;
      const failShake = !this.safePinPulseOk && this.safePinPulseTimer > 0 ? Math.sin(this.c4Time * 52) * pulseT * 0.02 : 0;
      const tugOk = this.safePinPulseOk ? pulseT : 0;

      // Shortest circular interpolation for smooth wrist dial turn
      let diff = this.safeDialNorm - this.safeDialSmooth;
      if (diff > 0.5) diff -= 1;
      if (diff < -0.5) diff += 1;
      this.safeDialSmooth = (this.safeDialSmooth + diff * Math.min(1, dt * 16) + 1) % 1;
      const dialRad = this.safeDialSmooth * Math.PI * 2;
      const breath = Math.sin(this.c4Time * 2.1) * 0.005;
      const fineTremor = this.safeInSweetSpot ? Math.sin(this.c4Time * 38) * 0.0028 : 0;

      // Probe LED color tracks proximity from cool cyan to amber to bright emerald in sweet spot
      this.safeProbeLedMat.color.setHex(
        this.safeInSweetSpot ? 0x22c55e : this.safeProximity > 0.65 ? 0xfbbf24 : 0x38bdf8
      );

      // Left arm palm cradles acoustic stethoscope probe squarely against safe door
      this.leftArm.position.set(0, 0, 0);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0.24, 14, dt);
      this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, -0.22, 14, dt);
      this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, 1.18, 14, dt);

      this.leftArmPivot.position.x = THREE.MathUtils.damp(this.leftArmPivot.position.x, -0.15 + breath * 0.4, 12, dt);
      this.leftArmPivot.position.y = THREE.MathUtils.damp(this.leftArmPivot.position.y, -0.18 + this.switchDrop + breath, 12, dt);
      this.leftArmPivot.position.z = THREE.MathUtils.damp(this.leftArmPivot.position.z, -0.35 + fineTremor, 12, dt);
      this.leftArmPivot.rotation.set(-0.04, 0.06, 0.04);

      // Right arm palm grips and rotates lower rotary dial + tugs handle on pin lock
      const gripRadius = 0.046;
      const rX = 0.125 + Math.sin(dialRad) * gripRadius + tugOk * 0.038 + failShake;
      const rY = -0.205 + Math.cos(dialRad) * gripRadius * 0.85 - tugOk * 0.036 + this.switchDrop + breath;
      const rZ = -0.30 - tugOk * 0.032 + (this.safePinPulseOk ? 0 : pulseT * 0.016);
      this.rightArm.position.set(0, 0, 0);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0.28 + Math.cos(dialRad) * 0.14 - tugOk * 0.24, 16, dt);
      this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, 0.16 + Math.sin(dialRad) * 0.16, 16, dt);
      this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, -1.24 - Math.sin(dialRad) * 0.56 + tugOk * 0.34, 18, dt);

      this.rightArmPivot.position.x = THREE.MathUtils.damp(this.rightArmPivot.position.x, rX, 16, dt);
      this.rightArmPivot.position.y = THREE.MathUtils.damp(this.rightArmPivot.position.y, rY, 16, dt);
      this.rightArmPivot.position.z = THREE.MathUtils.damp(this.rightArmPivot.position.z, rZ, 16, dt);
      this.rightArmPivot.rotation.set(-0.06 + Math.cos(dialRad) * 0.05, 0.04 + Math.sin(dialRad) * 0.05, -Math.sin(dialRad) * 0.12);

      this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
      this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
      this.applyHandFingers(this.leftHandRig, 0.36, 0, dt, 0.36, 0.04);
      this.applyHandFingers(
        this.rightHandRig,
        0.72 + tugOk * 0.24,
        0.22 * (1 - tugOk),
        dt,
        0.76 + tugOk * 0.2
      );
      return;
    }

    // Special Item Viewmodel Update (Grenade Pin-Pull / Throw / Inspect)
    if (this.specialMode === 'grenade') {
      model.root.visible = false;
      this.c4Group.visible = false;
      this.defusePliersGroup.visible = false;
      this.defuseTesterGroup.visible = false;
      this.medkitGroup.visible = false;
      this.medkitVialInspectGroup.visible = false;
      this.safeProbeGroup.visible = false;
      this.leftArm.visible = true;
      this.rightArm.visible = true;

      let gOffX = 0;
      let gOffY = 0;
      let gOffZ = 0;
      let gPitch = 0;
      let gYaw = 0;
      let gRoll = 0;
      let lOffX = -0.26;
      let lOffY = -0.04;
      let lOffZ = -0.02;
      let lPitch = 0.18;
      let lYaw = -0.22;
      let lRoll = 0.85;
      let gTilt = 0;
      let showGrenade = true;
      let showPin = false;

      if (this.grenadeThrowTimer > 0) {
        this.grenadeThrowTimer = Math.max(0, this.grenadeThrowTimer - dt);
        const tp = 1 - this.grenadeThrowTimer / 0.36;
        if (tp < 0.32) {
          const e = smooth01(tp / 0.32);
          gOffX = 0.095 * e;
          gOffY = 0.14 * e;
          gOffZ = 0.21 * e;
          gPitch = 0.76 * e;
          gYaw = -0.4 * e;
          gRoll = 0.16 * e;
          gTilt = 0.35 * e;
          lOffX -= 0.025 * e;
          lOffY += 0.065 * e;
          lOffZ -= 0.12 * e;
          lPitch += 0.28 * e;
        } else if (tp < 0.66) {
          const e = Math.sin(((tp - 0.32) / 0.34) * Math.PI * 0.5);
          gOffX = 0.095 - 0.25 * e;
          gOffY = 0.14 - 0.27 * e;
          gOffZ = 0.21 - 0.62 * e;
          gPitch = 0.76 - 1.68 * e;
          gYaw = -0.4 + 0.66 * e;
          gRoll = 0.16 - 0.52 * e;
          gTilt = 0.35 - 0.9 * e;
          lOffX -= 0.025 - 0.04 * e;
          lOffY += 0.065 - 0.095 * e;
          lOffZ -= 0.12 - 0.16 * e;
          showGrenade = tp < 0.51;
        } else {
          const inv = 1 - smooth01((tp - 0.66) / 0.34);
          gOffX = -0.155 * inv;
          gOffY = -0.13 * inv;
          gOffZ = -0.41 * inv;
          gPitch = -0.92 * inv;
          gYaw = 0.26 * inv;
          gRoll = -0.36 * inv;
          showGrenade = false;
        }
      } else if (this.grenadePinTimer > 0) {
        this.grenadePinTimer = Math.max(0, this.grenadePinTimer - dt);
        const pp = 1 - this.grenadePinTimer / 0.44;
        const arc = Math.sin(pp * Math.PI);
        const yank = pp > 0.45 ? Math.sin(((pp - 0.45) / 0.55) * Math.PI) : 0;
        showPin = true;
        this.grenadePinPivot.position.set(-0.022 - pp * 0.105, 0.06 + arc * 0.048, pp * 0.065);
        this.grenadePinPivot.rotation.set(pp * 1.6, 0, pp * 2.4);

        lOffX = THREE.MathUtils.lerp(-0.26, -0.055 - pp * 0.08, arc);
        lOffY = THREE.MathUtils.lerp(-0.04, 0.055 + yank * 0.02, arc);
        lOffZ = THREE.MathUtils.lerp(-0.02, 0.02 + pp * 0.04, arc);
        lPitch = 0.2 + arc * 0.18;
        lYaw = -0.22 + arc * 0.55;
        lRoll = 0.85 + arc * 0.45;
        gOffX = -0.04 * arc;
        gOffY = 0.022 * arc + yank * 0.015;
        gYaw = 0.24 * arc;
        gRoll = 0.2 * arc;
        gTilt = 0.14 * arc;
      } else if (this.inspectTimer > 0) {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
        const ip = 1 - this.inspectTimer / 2.3;
        const w = segBell(ip, 0.0, 1.0);
        const spoonCheck = segBell(ip, 0.28, 0.78);
        const ringFlick = segBell(ip, 0.52, 0.72);
        showPin = true;
        this.grenadePinPivot.position.set(-0.02, 0.06, 0);
        this.grenadePinPivot.rotation.set(ringFlick * 0.35, 0, ringFlick * 0.45);
        gOffX = -0.085 * w;
        gOffY = 0.048 * w;
        gOffZ = 0.04 * w;
        gYaw = 0.45 * segBell(ip, 0.04, 0.6) - 0.36 * segBell(ip, 0.5, 0.96);
        gRoll = 0.36 * segBell(ip, 0.04, 0.58) - 0.28 * segBell(ip, 0.48, 0.96);
        gPitch = -0.14 * w + spoonCheck * 0.22;
        lOffX = THREE.MathUtils.lerp(-0.26, -0.095, spoonCheck);
        lOffY = THREE.MathUtils.lerp(-0.04, 0.055 - ringFlick * 0.015, spoonCheck);
        lOffZ = THREE.MathUtils.lerp(-0.02, 0.018, spoonCheck);
        lYaw = -0.22 + spoonCheck * 0.48;
        lRoll = 0.85 - spoonCheck * 0.95;
      }

      this.grenadePinPivot.visible = showPin;
      const sprintAmt = isSprinting && !isSliding && this.grenadeThrowTimer <= 0 && this.inspectTimer <= 0 ? 1 : 0;
      const sprintTilt = sprintAmt * 0.16;
      this.grenadeGroup.visible = showGrenade;
      this.grenadeGroup.position.set(0.008, -0.004, -0.014);
      this.grenadeGroup.rotation.set(-0.14 + gTilt, 0.12, 0.14);

      this.rightArm.position.set(0.012, -0.01, 0.01);
      this.rightArm.rotation.set(0.24 + gTilt * 0.35, 0.12, -1.24);
      this.leftArm.position.set(0, 0, 0);
      this.leftArm.rotation.set(lPitch, lYaw, lRoll);

      const baseGX = 0.2 + bobX - this.slideAlpha * 0.055 - this.crouchAlpha * 0.015;
      const baseGY =
        -0.21 +
        bobY +
        this.switchDrop +
        this.airOffsetY +
        this.landDipY -
        this.slideAlpha * 0.045 -
        this.crouchAlpha * 0.02;
      const baseGZ = -0.41 + sprintAmt * 0.03;

      this.rightArmPivot.position.set(baseGX + gOffX, baseGY + gOffY, baseGZ + gOffZ);
      this.rightArmPivot.rotation.set(
        gPitch - sprintTilt,
        gYaw + sprintAmt * 0.14,
        gRoll + this.slideAlpha * 0.34
      );
      this.leftArmPivot.position.set(baseGX + gOffX * 0.65 + lOffX, baseGY + gOffY * 0.65 + lOffY, baseGZ + gOffZ * 0.65 + lOffZ);
      this.leftArmPivot.rotation.set(-sprintTilt * 0.4, sprintAmt * 0.1, this.slideAlpha * 0.18);

      this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
      this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
      const rGrenCurl =
        this.grenadeThrowTimer > 0 && 1 - this.grenadeThrowTimer / 0.36 > 0.48
          ? 0.24
          : 0.88;
      const lGrenCurl =
        this.grenadePinTimer > 0
          ? 0.68
          : this.inspectTimer > 0
            ? 0.44
            : 0.36;
      this.applyHandFingers(this.rightHandRig, rGrenCurl, 0, dt);
      this.applyHandFingers(this.leftHandRig, lGrenCurl, 0.35, dt);
      return;
    }

    if (this.specialMode === 'medkit') {
      model.root.visible = false;
      this.grenadeGroup.visible = false;
      this.c4Group.visible = false;
      this.defusePliersGroup.visible = false;
      this.defuseTesterGroup.visible = false;
      this.safeProbeGroup.visible = false;

      if (this.healActive) {
        this.leftArm.visible = false;
        this.rightArm.visible = false;
        this.medkitVialInspectGroup.visible = false;
        this.medkitVialSeat.visible = true;
        this.healGroup.visible = true;

        const p = this.healProgress;
        const easeInRaw = Math.min(1, p / 0.16);
        const easeIn = 1 - Math.pow(1 - easeInRaw, 3);

        // El estuche IFAK se abre suavemente y se aparta hacia abajo-derecha durante el inicio
        if (p < 0.22) {
          const boxOut = THREE.MathUtils.clamp(p / 0.22, 0, 1);
          this.medkitGroup.visible = true;
          this.medkitLatchLPivot.rotation.x = 0.85 * Math.min(1, boxOut * 2.4);
          this.medkitLatchRPivot.rotation.x = 0.85 * Math.min(1, boxOut * 2.4);
          this.medkitLidPivot.rotation.x = -1.24 * Math.min(1, boxOut * 1.8);
          this.medkitGroup.position.set(0.14 * boxOut, -0.02 - boxOut * 0.28, -0.04 + boxOut * 0.08);
          this.medkitGroup.rotation.set(-0.18 + boxOut * 0.4, -0.22 - boxOut * 0.35, 0.04 + boxOut * 0.25);
        } else {
          this.medkitGroup.visible = false;
        }

        const limbX = -0.072;
        const limbY = -0.095 - (1 - easeIn) * 0.16 + this.crouchAlpha * 0.018;
        const limbZ = -0.37;

        // Fase 1 (0.00 -> 0.34): Inyección bio-estimulante en el antebrazo
        if (p < 0.34) {
          this.healInjector.visible = true;
          this.healBandageRoll.visible = false;
          const injMove = THREE.MathUtils.clamp((p - 0.06) / 0.16, 0, 1);
          const injApproach = 1 - Math.pow(1 - injMove, 3);
          const pressP = THREE.MathUtils.clamp((p - 0.21) / 0.1, 0, 1);
          const plungerDepth = Math.sin(pressP * Math.PI * 0.5);
          const armRecoil = pressP > 0.15 ? Math.sin(((pressP - 0.15) / 0.85) * Math.PI) * 0.012 : 0;

          this.healLimbPivot.position.set(limbX, limbY - armRecoil, limbZ);
          this.healLimbPivot.rotation.set(0.16 + this.crouchAlpha * 0.06, 0.46, -0.18);

          const targetX = limbX + 0.048 - plungerDepth * 0.018 + (1 - injApproach) * 0.16;
          const targetY = limbY + 0.068 - plungerDepth * 0.036 - (1 - injApproach) * 0.08;
          const targetZ = limbZ + 0.02 + (1 - injApproach) * 0.06;
          this.healInjector.position.set(targetX, targetY, targetZ);
          this.healInjector.rotation.set(0.95, 0.32, -0.58);
          this.healInjectorPlunger.position.z = 0.056 - plungerDepth * 0.022;
          this.healInjectorSerum.scale.set(1, Math.max(0.14, 1 - plungerDepth * 0.86), 1);

          this.healRightArm.position.set(targetX + 0.05, targetY - 0.025, targetZ + 0.075);
          this.healRightArm.rotation.set(0.45, 0.36, -0.45);
          for (let i = 0; i < this.healWrapRings.length; i++) {
            this.healWrapRings[i].visible = false;
          }
          return;
        }

        // Fase 2 (0.34 -> 0.84): Vendaje en espiral con ajuste progresivo de cada vuelta
        // Fase 3 (0.84 -> 1.00): Compresión y asegurado firme con la palma
        this.healInjector.visible = false;
        const wrapP = THREE.MathUtils.clamp((p - 0.34) / 0.5, 0, 1);
        const tuckP = p > 0.84 ? THREE.MathUtils.clamp((p - 0.84) / 0.16, 0, 1) : 0;
        const pressWave = tuckP > 0 ? Math.sin(tuckP * Math.PI) : 0;

        this.healLimbPivot.position.set(limbX, limbY - pressWave * 0.01, limbZ);
        this.healLimbPivot.rotation.set(
          0.14 + this.crouchAlpha * 0.06 + Math.sin(wrapP * Math.PI * 2) * 0.03,
          0.44,
          -0.18 + Math.sin(wrapP * Math.PI * 5.2) * 0.05
        );

        if (tuckP <= 0.05) {
          this.healBandageRoll.visible = true;
          const angle = wrapP * Math.PI * 5.2;
          const orbitRx = 0.082;
          const orbitRy = 0.072;
          const travelZ = -0.095 + wrapP * 0.19;
          const rollX = limbX + Math.cos(angle) * orbitRx;
          const rollY = limbY + Math.sin(angle) * orbitRy;
          const rollZ = limbZ + travelZ;
          this.healBandageRoll.position.set(rollX, rollY, rollZ);
          this.healBandageRoll.rotation.set(Math.sin(angle) * 0.32, 0, angle + Math.PI / 2);

          this.healRightArm.position.set(rollX + 0.052, rollY - 0.032, rollZ + 0.082);
          this.healRightArm.rotation.set(
            0.22 + Math.sin(angle) * 0.2,
            0.4 + Math.cos(angle) * 0.16,
            -0.25 + Math.sin(angle) * 0.14
          );
        } else {
          this.healBandageRoll.visible = false;
          this.healRightArm.position.set(
            limbX + 0.048 - pressWave * 0.022,
            limbY + 0.052 - pressWave * 0.028,
            limbZ + 0.045
          );
          this.healRightArm.rotation.set(0.32 + pressWave * 0.12, 0.56, -0.52);
        }

        for (let i = 0; i < this.healWrapRings.length; i++) {
          const threshold = (i + 0.15) / this.healWrapRings.length;
          const localP = THREE.MathUtils.clamp((wrapP - threshold) / 0.14, 0, 1);
          const ring = this.healWrapRings[i];
          if (localP > 0) {
            ring.visible = true;
            const cinch = 1 + (1 - localP) * 0.26 - pressWave * 0.03;
            ring.scale.set(cinch, cinch, 1);
          } else {
            ring.visible = false;
          }
        }
        return;
      }

      // Modo Botiquín equipado: mano derecha sujeta estuche; izquierda desabrocha, levanta tapa y examina el vial sin saltos
      this.healGroup.visible = false;
      this.medkitGroup.visible = true;
      this.leftArm.visible = true;
      this.rightArm.visible = true;

      let inspX = 0;
      let inspY = 0;
      let inspZ = 0;
      let inspPitch = 0;
      let inspYaw = 0;
      let inspRoll = 0;
      let latchOpen = 0;
      let lidOpen = 0;
      let lLocalX = -0.135;
      let lLocalY = -0.025;
      let lLocalZ = 0.04;
      let lPitch = 0.22;
      let lYaw = -0.2;
      let lRoll = 1.15;
      let holdingVial = false;

      if (this.medkitInspectTimer > 0) {
        this.medkitInspectTimer = Math.max(0, this.medkitInspectTimer - dt);
        const ip = 1 - this.medkitInspectTimer / 2.8;
        const bell = segBell(ip, 0, 1);
        inspX = -0.095 * bell;
        inspY = 0.058 * bell;
        inspZ = 0.06 * bell;
        inspPitch = 0.34 * bell;
        inspYaw = 0.22 * bell;
        inspRoll = -0.1 * bell - segBell(ip, 0.34, 0.72) * 0.18;

        latchOpen = 0.92 * (segRamp(ip, 0.04, 0.18) * (1 - segRamp(ip, 0.84, 0.96)));
        lidOpen = -1.28 * (segRamp(ip, 0.16, 0.34) * (1 - segRamp(ip, 0.7, 0.86)));
        holdingVial = ip > 0.37 && ip < 0.7;

        const wLatch = segBell(ip, 0.02, 0.22);
        const wLid = segBell(ip, 0.16, 0.38);
        const wVial = segBell(ip, 0.34, 0.74);
        const wClose = segBell(ip, 0.7, 0.96);

        lLocalX = -0.135 * (1 - Math.min(1, wLatch + wLid + wVial + wClose));
        lLocalX += (0.015) * wLatch + (0.0) * wLid + (-0.095) * wVial + (0.01) * wClose;
        lLocalY = -0.025 * (1 - Math.min(1, wLatch + wLid + wVial + wClose));
        lLocalY += 0.028 * wLatch + 0.088 * wLid + 0.092 * wVial + 0.032 * wClose;
        lLocalZ = 0.04 * (1 - Math.min(1, wLatch + wLid + wVial + wClose));
        lLocalZ += 0.068 * wLatch + 0.025 * wLid + 0.095 * wVial + 0.068 * wClose;

        lPitch = 0.22 + wLid * 0.22 + wVial * 0.14;
        lYaw = -0.2 + (wLatch + wClose) * 0.45 + wVial * 0.62;
        lRoll = 1.15 - (wLatch + wClose) * 0.95 - wLid * 0.9 + Math.sin(ip * Math.PI * 4) * wVial * 0.55;
      }

      this.medkitVialSeat.visible = !holdingVial;
      this.medkitVialInspectGroup.visible = holdingVial;
      this.medkitLatchLPivot.rotation.x = latchOpen;
      this.medkitLatchRPivot.rotation.x = latchOpen;
      this.medkitLidPivot.rotation.x = lidOpen;
      this.medkitGroup.position.set(0.0, -0.01, -0.04);
      this.medkitGroup.rotation.set(-0.18, -0.22, 0.04);

      this.rightArm.position.set(0.095, -0.015, -0.02);
      this.rightArm.rotation.set(0.24, 0.14, -1.28);
      this.leftArm.position.set(0, 0, 0);
      this.leftArm.rotation.set(lPitch, lYaw, lRoll);

      const sprintAmt = isSprinting && !isSliding && this.medkitInspectTimer <= 0 ? 1 : 0;
      const baseMX = 0.16 + bobX - this.slideAlpha * 0.05 - this.crouchAlpha * 0.014;
      const baseMY =
        -0.16 +
        bobY +
        this.switchDrop +
        this.airOffsetY +
        this.landDipY -
        this.slideAlpha * 0.04 +
        this.crouchAlpha * 0.012;
      const baseMZ = -0.36 + sprintAmt * 0.03;

      this.rightArmPivot.position.set(baseMX + inspX, baseMY + inspY, baseMZ + inspZ);
      this.rightArmPivot.rotation.set(
        inspPitch - sprintAmt * 0.18,
        inspYaw + sprintAmt * 0.22,
        inspRoll + this.slideAlpha * 0.28 + this.crouchAlpha * 0.04
      );
      this.ikTargetLocal.set(lLocalX, lLocalY, lLocalZ);
      this.ikEuler.copy(this.rightArmPivot.rotation);
      this.ikQuat.setFromEuler(this.ikEuler);
      this.ikTargetWorld.copy(this.ikTargetLocal).applyQuaternion(this.ikQuat).add(this.rightArmPivot.position);
      this.leftArmPivot.position.copy(this.ikTargetWorld);
      this.leftArmPivot.rotation.set(
        -sprintAmt * 0.12,
        sprintAmt * 0.14,
        this.slideAlpha * 0.16
      );

      this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
      this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
      let lMedCurl = 0.36;
      if (this.medkitInspectTimer > 0) {
        const ip = 1 - this.medkitInspectTimer / 2.8;
        lMedCurl =
          ip > 0.37 && ip < 0.7
            ? 0.74
            : segBell(ip, 0.04, 0.22) > 0.25 || segBell(ip, 0.7, 0.94) > 0.25
              ? 0.64
              : 0.28;
      }
      this.applyHandFingers(this.rightHandRig, 0.9, 0, dt);
      this.applyHandFingers(this.leftHandRig, lMedCurl, 0.25, dt);
      return;
    }

    if (this.specialMode === 'c4') {
      model.root.visible = false;
      this.grenadeGroup.visible = false;
      this.medkitGroup.visible = false;
      this.medkitVialInspectGroup.visible = false;
      this.safeProbeGroup.visible = false;
      this.healGroup.visible = false;
      this.leftArm.visible = true;
      this.rightArm.visible = true;
      this.c4Time += dt;

      if (this.c4Action === 'defuse') {
        this.c4Group.visible = false;
        this.defusePliersGroup.visible = true;
        this.defuseTesterGroup.visible = true;

        const dp = THREE.MathUtils.clamp(this.c4ActionProgress, 0, 1);
        this.defuseTesterLedMat.color.setHex(
          dp > 0.78 ? 0x22c55e : dp > 0.44 ? 0x38bdf8 : 0xf59e0b
        );

        let cutOpen = 0.34;
        let reachZ = 0;
        let reachX = 0;
        let reachY = 0;
        let wristRoll = 0.28;
        let wristPitch = -1.12;
        let pullY = 0;
        let leftScanX = 0;
        let leftScanY = 0;
        let leftScanZ = 0;

        if (dp < 0.22) {
          const t = dp / 0.22;
          const s = Math.sin(t * Math.PI);
          cutOpen = 0.42;
          leftScanX = -0.025 + s * 0.04;
          leftScanY = s * 0.022;
          leftScanZ = -0.03 * t;
          reachX = 0.02 * (1 - t);
          reachZ = 0.03 * (1 - t);
        } else if (dp < 0.48) {
          const t = (dp - 0.22) / 0.26;
          const lunge = Math.sin(t * Math.PI);
          const snapClose = t > 0.48 && t < 0.78 ? 1 - Math.sin(((t - 0.48) / 0.3) * Math.PI) : 1;
          cutOpen = 0.06 + 0.36 * snapClose;
          reachZ = -0.038 * lunge;
          reachX = -0.018;
          wristRoll = 0.38 - lunge * 0.24;
          leftScanX = 0.012;
          leftScanY = 0.01 * Math.sin(this.c4Time * 7);
          leftScanZ = -0.028;
        } else if (dp < 0.76) {
          const t = (dp - 0.48) / 0.28;
          const lunge = Math.sin(t * Math.PI);
          const snapClose = t > 0.48 && t < 0.78 ? 1 - Math.sin(((t - 0.48) / 0.3) * Math.PI) : 1;
          cutOpen = 0.05 + 0.38 * snapClose;
          reachX = 0.024;
          reachY = 0.014 * lunge;
          reachZ = -0.042 * lunge;
          wristRoll = -0.18 - lunge * 0.28;
          wristPitch = -1.04 + lunge * 0.12;
          leftScanX = -0.018;
          leftScanY = -0.01;
          leftScanZ = -0.032;
        } else {
          const t = (dp - 0.76) / 0.24;
          const pull = smooth01(t);
          cutOpen = 0.05;
          reachZ = -0.035 + pull * 0.065;
          pullY = pull * 0.035;
          wristRoll = 0.14 + pull * 0.32;
          leftScanX = -0.01;
          leftScanY = pull * 0.015;
          leftScanZ = -0.02 + pull * 0.025;
        }

        const micro = Math.sin(this.c4Time * 6) * 0.003;
        this.pliersBladeA.rotation.z = cutOpen;
        this.pliersBladeB.rotation.z = -cutOpen;

        this.defusePliersGroup.position.set(0.054, -0.056, -0.048);
        this.defusePliersGroup.rotation.set(wristPitch, -0.16, wristRoll);

        this.leftArm.position.set(0, 0, 0);
        this.leftArm.rotation.set(0.28, -0.28, 1.18);
        this.rightArm.position.set(0.056, -0.068, -0.018);
        this.rightArm.rotation.set(0.38, 0.18, -1.24);

        const baseDX = 0.09 + bobX * 0.5 - this.slideAlpha * 0.04 - this.crouchAlpha * 0.015;
        const baseDY = -0.145 + bobY * 0.5 + this.switchDrop + this.airOffsetY + this.landDipY + this.crouchAlpha * 0.012;
        const baseDZ = -0.36;

        this.leftArmPivot.position.set(baseDX - 0.14 + leftScanX, baseDY - 0.035 + leftScanY + micro, baseDZ + leftScanZ);
        this.leftArmPivot.rotation.set(-0.14, 0.16, 0.08);
        this.rightArmPivot.position.set(baseDX + reachX, baseDY + reachY + pullY + micro, baseDZ + reachZ);
        this.rightArmPivot.rotation.set(-0.18 + pullY * 1.4, 0.1 + reachX * 1.6, wristRoll * 0.22);

        this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
        this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
        this.applyHandFingers(this.leftHandRig, 0.86, 0.2, dt);
        this.applyHandFingers(this.rightHandRig, 0.94, 0.15, dt);
        return;
      }

      this.defusePliersGroup.visible = false;
      this.defuseTesterGroup.visible = false;
      this.c4Group.visible = true;

      const isActive = this.c4Action === 'plant';
      const pulseHz = isActive ? 7.5 + this.c4ActionProgress * 12 : 2.2;
      const ledOn = Math.sin(this.c4Time * pulseHz * Math.PI) > 0;
      const isConfirmStep =
        isActive && this.c4ActionProgress > 0.72 && this.c4ActionProgress <= 0.84;
      this.c4LedMat.color.setHex(
        isConfirmStep ? 0x22c55e : ledOn ? 0xef4444 : 0x450a0a
      );

      const tapSpeed = isConfirmStep ? 28 : 21;
      const tapPulse = isActive ? Math.pow(Math.max(0, Math.sin(this.c4Time * tapSpeed)), 4) : 0;
      this.c4ScreenMat.color.setHex(
        isConfirmStep
          ? 0xa7f3d0
          : isActive
          ? tapPulse > 0.35
            ? 0x6ee7b7
            : 0x10b981
          : 0x047857
      );

      const digitSlot = isConfirmStep ? 5 : isActive ? Math.floor(this.c4Time * 5.6) % 6 : 0;
      const tapCol = ((digitSlot % 3) - 1) * 0.022;
      const tapRow = digitSlot < 3 ? -0.015 : 0.015;
      const dropPhase =
        this.c4Action === 'plant' && this.c4ActionProgress > 0.82
          ? (this.c4ActionProgress - 0.82) / 0.18
          : 0;

      let c4InspPitch = 0;
      let c4InspYaw = 0;
      let c4InspRoll = 0;
      let c4InspY = 0;
      let c4InspZ = 0;
      let rCheckX = 0.095;
      let rCheckY = -0.018;
      let rCheckZ = 0.02;
      let rRotZ = -1.24;

      if (!isActive && this.inspectTimer > 0) {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
        const ip = 1 - this.inspectTimer / 2.5;
        const w = segBell(ip, 0, 1);
        const wireCheck = segBell(ip, 0.2, 0.65);
        c4InspY = 0.065 * w;
        c4InspZ = 0.055 * w;
        c4InspPitch = 0.35 * w;
        c4InspYaw = 0.28 * segBell(ip, 0.04, 0.55) - 0.28 * segBell(ip, 0.48, 0.96);
        c4InspRoll = -0.26 * segBell(ip, 0.04, 0.55) + 0.22 * segBell(ip, 0.48, 0.96);
        rCheckX = THREE.MathUtils.lerp(0.095, -0.035, wireCheck);
        rCheckY = THREE.MathUtils.lerp(-0.018, 0.065, wireCheck);
        rCheckZ = THREE.MathUtils.lerp(0.02, -0.045, wireCheck);
        rRotZ = THREE.MathUtils.lerp(-1.24, -0.35, wireCheck);
      }

      this.c4Group.position.set(0, -0.025, -0.02);
      this.c4Group.rotation.set(
        (isActive ? 0.56 - dropPhase * 0.48 : 0.42) + c4InspPitch,
        0.04 + c4InspYaw,
        c4InspRoll
      );

      // Left arm palm cradles left underside of C4 satchel; Right arm grips right edge or taps keypad
      this.leftArm.position.set(-0.092, -0.028 - dropPhase * 0.02, 0.02);
      this.leftArm.rotation.set(0.24, -0.18, 1.28);
      this.rightArm.position.set(
        isActive ? 0.01 + tapCol - tapPulse * 0.018 : rCheckX,
        isActive ? 0.068 + tapPulse * 0.014 - dropPhase * 0.02 : rCheckY,
        isActive ? 0.01 + tapRow - tapPulse * 0.032 : rCheckZ
      );
      this.rightArm.rotation.set(
        isActive ? 0.42 + tapPulse * 0.26 : 0.28,
        isActive ? 0.22 - tapCol * 2.2 : -0.14,
        isActive ? -0.45 : rRotZ
      );

      const baseC4X = 0.02 + bobX * 0.65;
      const baseC4Y =
        -0.21 +
        bobY * 0.65 +
        this.switchDrop +
        this.airOffsetY +
        this.landDipY -
        dropPhase * 0.22 +
        c4InspY -
        this.crouchAlpha * 0.015;
      const baseC4Z = -0.4 - dropPhase * 0.1 + c4InspZ;

      this.leftArmPivot.position.set(baseC4X, baseC4Y, baseC4Z);
      this.leftArmPivot.rotation.set((isActive ? -0.18 : 0) - dropPhase * 0.38, 0, 0);
      this.rightArmPivot.position.set(
        baseC4X + (isActive ? tapCol * 0.35 : 0),
        baseC4Y + (isActive ? tapPulse * 0.01 : 0),
        baseC4Z - (isActive ? tapPulse * 0.015 : 0)
      );
      this.rightArmPivot.rotation.set(
        (isActive ? -0.18 : 0) + tapPulse * 0.055 - dropPhase * 0.38,
        isActive ? -tapCol * 0.6 : 0,
        0
      );

      this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
      this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
      this.applyHandFingers(this.leftHandRig, 0.84, 0, dt);
      this.applyHandFingers(
        this.rightHandRig,
        isActive ? 0.88 : this.inspectTimer > 0 ? 0.42 : 0.9,
        isActive ? 0.92 : this.inspectTimer > 0 ? 0.35 : 0.1,
        dt
      );
      return;
    }

    this.grenadeGroup.visible = false;
    this.c4Group.visible = false;
    this.defusePliersGroup.visible = false;
    this.defuseTesterGroup.visible = false;
    this.medkitGroup.visible = false;
    this.medkitVialInspectGroup.visible = false;
    this.safeProbeGroup.visible = false;
    model.root.visible = true;

    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 16, dt);
    this.recoilKickPitch = THREE.MathUtils.damp(this.recoilKickPitch, 0, 16, dt);
    this.boltTravel = THREE.MathUtils.damp(this.boltTravel, 0, 24, dt);
    this.leftKickZ = THREE.MathUtils.damp(this.leftKickZ, 0, 16, dt);
    this.leftKickPitch = THREE.MathUtils.damp(this.leftKickPitch, 0, 16, dt);
    this.leftBoltTravel = THREE.MathUtils.damp(this.leftBoltTravel, 0, 24, dt);

    // Minigun Rotary Spin
    this.minigunSpinSpeed = THREE.MathUtils.damp(this.minigunSpinSpeed, 0, 4.5, dt);
    if (model.rotaryCluster) {
      this.minigunAngle += this.minigunSpinSpeed * dt;
      model.rotaryCluster.rotation.z = this.minigunAngle;
    }

    // Reset inspect-manipulated subparts cleanly each frame before reload/inspect writes
    if (model.pump) {
      if (this.pumpProgress > 0) {
        this.pumpProgress = Math.max(0, this.pumpProgress - dt * 2.1);
        model.pump.position.z = -0.29 + Math.sin(this.pumpProgress * Math.PI) * 0.095;
      } else {
        model.pump.position.z = -0.29;
      }
    }

    // Sniper Bolt-Action Cycle
    let sniperTiltZ = 0;
    if (model.boltHandle && this.sniperBoltCycle > 0) {
      this.sniperBoltCycle = Math.max(0, this.sniperBoltCycle - dt * 1.45);
      const sp = 1 - this.sniperBoltCycle;
      sniperTiltZ = Math.sin(sp * Math.PI) * 0.22;
      const lift = Math.sin(Math.min(1, sp * 3.2) * Math.PI) * 0.6;
      const pull = sp > 0.25 && sp < 0.85 ? Math.sin(((sp - 0.25) / 0.6) * Math.PI) * 0.08 : 0;
      model.boltHandle.rotation.z = lift;
      model.boltHandle.position.z = model.baseBoltPos.z + pull;
      model.bolt.position.z = model.baseBoltPos.z + pull;
    } else if (model.boltHandle) {
      model.boltHandle.rotation.z = 0;
      model.boltHandle.position.z = model.baseBoltPos.z;
      model.bolt.position.z = model.baseBoltPos.z;
    } else {
      model.bolt.position.z = model.baseBoltPos.z + this.boltTravel;
    }

    if (model.leftBolt && model.baseLeftBoltPos) {
      model.leftBolt.position.z = model.baseLeftBoltPos.z + this.leftBoltTravel;
    }

    // UPGRADED CLASS-SPECIFIC 4-STAGE RELOAD CHOREOGRAPHY
    let reloadTiltX = 0;
    let reloadTiltY = 0;
    let reloadTiltZ = 0;
    let reloadDropY = 0;
    let magOffsetX = 0;
    let magOffsetY = 0;
    let magOffsetZ = 0;
    let magRotX = 0;
    let magRotZ = 0;
    let boltPullZ = 0;
    let leftArmOffsetX = 0;
    let leftArmOffsetY = 0;
    let leftArmOffsetZ = 0;

    if (this.isReloading) {
      this.reloadTimer += dt;
      const p = Math.min(1, this.reloadTimer / this.reloadDuration);
      if (p >= 1) {
        this.isReloading = false;
      } else if (this.activeWeapon === 'p90') {
        if (p < 0.2) {
          const t = p / 0.2;
          const e = t * t * (3 - 2 * t);
          reloadTiltZ = e * 0.44;
          reloadTiltY = e * 0.22;
          reloadTiltX = e * 0.14;
          leftArmOffsetY = e * 0.05;
          leftArmOffsetX = e * 0.03;
        } else if (p < 0.48) {
          const t = (p - 0.2) / 0.28;
          const e = Math.sin(t * Math.PI * 0.5);
          reloadTiltZ = 0.44;
          reloadTiltY = 0.22;
          reloadTiltX = 0.14;
          magOffsetY = e * 0.17;
          magOffsetX = -e * 0.095;
          magRotZ = e * 0.52;
          leftArmOffsetY = 0.05 + e * 0.14;
          leftArmOffsetX = 0.03 - e * 0.08;
        } else if (p < 0.78) {
          const t = (p - 0.48) / 0.3;
          const inv = 1 - Math.min(1, t / 0.76);
          const slap = t > 0.76 ? Math.sin(((t - 0.76) / 0.24) * Math.PI) * 0.032 : 0;
          reloadTiltZ = 0.44 - t * 0.2;
          reloadTiltY = 0.22 - t * 0.08;
          reloadTiltX = 0.14 + slap * 1.6;
          reloadDropY = -slap;
          magOffsetY = inv * 0.17;
          magOffsetX = -inv * 0.095;
          magRotZ = inv * 0.52;
          leftArmOffsetY = 0.05 + inv * 0.14 - slap * 0.4;
          leftArmOffsetX = 0.03 - inv * 0.08;
        } else {
          const t = (p - 0.78) / 0.22;
          const pull = Math.sin(t * Math.PI);
          reloadTiltZ = 0.24 * (1 - t);
          reloadTiltY = 0.14 * (1 - t);
          reloadTiltX = 0.14 * (1 - t) - pull * 0.06;
          boltPullZ = pull * 0.065;
          leftArmOffsetY = 0.02 * pull;
          leftArmOffsetZ = pull * 0.075;
        }
      } else if (this.activeWeapon === 'rpg') {
        if (p < 0.28) {
          const t = p / 0.28;
          reloadTiltX = -0.34 * t;
          reloadTiltY = 0.26 * t;
          magOffsetZ = -0.35;
          magOffsetY = -0.3 * (1 - t);
          leftArmOffsetY = -0.1 * t;
        } else if (p < 0.75) {
          const t = (p - 0.28) / 0.47;
          reloadTiltX = -0.34;
          reloadTiltY = 0.26;
          magOffsetZ = -0.35 * (1 - t);
          leftArmOffsetZ = -0.18 * (1 - t);
        } else {
          const t = (p - 0.75) / 0.25;
          const slam = Math.sin(t * Math.PI) * 0.04;
          reloadTiltX = -0.34 * (1 - t) + slam * 1.2;
          reloadTiltY = 0.26 * (1 - t);
          reloadDropY = -slam;
        }
      } else if (p < 0.22) {
        const t = p / 0.22;
        const e = t * t * (3 - 2 * t);
        reloadTiltZ = e * 0.58;
        reloadTiltY = e * 0.25;
        reloadTiltX = e * 0.16;
        leftArmOffsetY = -e * 0.06;
        leftArmOffsetX = e * 0.04;
      } else if (p < 0.5) {
        const t = (p - 0.22) / 0.28;
        const e = Math.sin(t * Math.PI * 0.5);
        reloadTiltZ = 0.58;
        reloadTiltY = 0.25;
        reloadTiltX = 0.16;
        magOffsetY = -e * 0.24;
        magOffsetX = -e * 0.08;
        magRotZ = e * 0.38;
        leftArmOffsetY = -0.06 - e * 0.16;
        leftArmOffsetX = 0.04 - e * 0.05;
      } else if (p < 0.78) {
        const t = (p - 0.5) / 0.28;
        const inv = 1 - Math.min(1, t / 0.75);
        const slam = t > 0.75 ? Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.035 : 0;
        reloadTiltZ = 0.58 - t * 0.24;
        reloadTiltY = 0.25 - t * 0.1;
        reloadTiltX = 0.16 + slam * 1.4;
        reloadDropY = slam;
        magOffsetY = -inv * 0.24;
        magOffsetX = -inv * 0.08;
        magRotZ = inv * 0.38;
        leftArmOffsetY = -0.06 - inv * 0.16;
        leftArmOffsetX = 0.04 - inv * 0.05;
      } else {
        const t = (p - 0.78) / 0.22;
        const pull = Math.sin(t * Math.PI);
        reloadTiltZ = 0.34 * (1 - t);
        reloadTiltY = 0.15 * (1 - t);
        reloadTiltX = 0.16 * (1 - t) - pull * 0.08;
        boltPullZ = pull * 0.08;
        leftArmOffsetY = 0.03 * pull;
        leftArmOffsetZ = pull * 0.08;
        if (this.activeWeapon === 'minigun') {
          this.minigunSpinSpeed = Math.max(this.minigunSpinSpeed, 14 * pull);
        }
      }
    }

    const isMelee = isMeleeWeapon(this.activeWeapon);
    const isPan = this.activeWeapon === 'pan';
    const isKarambit = this.activeWeapon === 'karambit';
    const isButterfly = this.activeWeapon === 'butterfly';
    const isDuals = this.activeWeapon === 'duals';
    const isSinglePistol =
      WEAPON_SPECS[this.activeWeapon].category === 'secondary' && !isDuals;

    let inspectYaw = 0;
    let inspectRoll = 0;
    let inspectPitch = 0;
    let inspectX = 0;
    let inspectY = 0;
    let inspectZ = 0;
    let inspectBoltPeek = 0;
    let inspectLeftBoltPeek = 0;
    let leftPivotTargetX = 0;
    let leftPivotTargetY = 0;
    let leftPivotTargetZ = 0;
    let inspectLeftPitch = 0;
    let inspectLeftYaw = 0;
    let inspectLeftRoll = 0;
    // Exact weapon-local left palm target (in rightArmPivot coordinates) for IK tracking
    let hasWeaponLocalLeftTarget = false;
    let leftLocalX = model.leftIdlePos.x;
    let leftLocalY = model.leftIdlePos.y;
    let leftLocalZ = model.leftIdlePos.z;
    let leftHandPitch = model.leftIdleRot.x;
    let leftHandYaw = model.leftIdleRot.y;
    let leftHandRoll = model.leftIdleRot.z;
    let karSpinX = 0;
    let karSpinZ = 0;
    let karLiftY = 0;
    let bfBaseRotX = 0;
    let bfBaseRotY = 0;
    let bfBaseRotZ = 0;
    let bfLiftY = 0;
    let bfSafeRotX = 0;
    let bfBiteRotX = 0;
    let meleeItemOffsetX = 0;
    let meleeItemOffsetY = 0;
    let meleeItemOffsetZ = 0;
    let meleeItemRotX = 0;
    let meleeItemRotY = 0;
    let meleeItemRotZ = 0;
    let meleeArmY = 0;
    let meleeArmPitch = 0;
    let meleeArmRoll = 0;

    // Articulated finger pose targets for current frame
    let rightFingerCurl = isMelee ? 0.98 : 0.96;
    let rightIndexExtend = isMelee ? 0 : 0.52;
    let rightPinkyCurl = rightFingerCurl;
    let rightSpreadBias = 0;
    let leftFingerCurl = isDuals ? 0.96 : isMelee ? 0.38 : 0.92;
    let leftIndexExtend = isDuals ? 0.52 : 0;
    let leftSpreadBias = isMelee ? 0.08 : 0;

    if (this.karDrawTimer > 0) {
      this.karDrawTimer = Math.max(0, this.karDrawTimer - dt);
      const dp = 1 - this.karDrawTimer / 0.85;
      const easeOut = 1 - Math.pow(1 - dp, 3);
      karSpinX = -Math.PI * 4 * (1 - easeOut) + Math.sin(dp * Math.PI * 4) * 0.14 * (1 - dp);
      karSpinZ = Math.sin(dp * Math.PI * 2) * 0.16 * (1 - dp);
      karLiftY = Math.sin(dp * Math.PI * 2) * 0.006 * (1 - dp);
      const spinWave = Math.sin(dp * Math.PI * 2) * (1 - dp);
      const catchSnap = segBell(dp, 0.8, 0.98);
      meleeArmPitch = -spinWave * 0.22 + catchSnap * 0.12;
      meleeArmRoll = Math.cos(dp * Math.PI * 4) * 0.14 * (1 - dp);
      meleeArmY = spinWave * 0.01 - catchSnap * 0.008;
      inspectPitch += -Math.sin(dp * Math.PI) * 0.12 + catchSnap * 0.08;
      inspectRoll += Math.sin(dp * Math.PI) * 0.14;
      if (dp < 0.84) {
        rightFingerCurl = 0.24;
        rightPinkyCurl = 0.9;
      }
    }

    if (this.bfDrawTimer > 0) {
      this.bfDrawTimer = Math.max(0, this.bfDrawTimer - dt);
      const dp = 1 - this.bfDrawTimer / 1.05;
      if (dp < 0.24) {
        const t = dp / 0.24;
        const e = t * t * (3 - 2 * t);
        bfSafeRotX = Math.PI * (1 - e * 0.2);
        bfBiteRotX = -Math.PI * (1 - e * 0.72);
        bfBaseRotX = -e * Math.PI * 0.55;
        bfBaseRotZ = Math.sin(t * Math.PI) * 0.34;
        meleeArmPitch = -Math.sin(t * Math.PI) * 0.18;
        meleeArmRoll = Math.sin(t * Math.PI) * 0.22;
        inspectPitch += -0.1 * Math.sin(t * Math.PI);
        rightFingerCurl = 0.34;
        rightIndexExtend = 0.42;
      } else if (dp < 0.72) {
        const t = (dp - 0.24) / 0.48;
        const e = t * t * (3 - 2 * t);
        bfSafeRotX = Math.PI * 0.8 * (1 - e);
        bfBiteRotX = -Math.PI * 0.28 - Math.sin(t * Math.PI) * 1.9;
        bfBaseRotX = -Math.PI * 0.55 - e * Math.PI * 1.45;
        bfBaseRotY = Math.sin(t * Math.PI) * 0.62;
        bfBaseRotZ = Math.sin(t * Math.PI) * 0.28;
        bfLiftY = Math.sin(t * Math.PI) * 0.024;
        meleeArmPitch = Math.sin(t * Math.PI * 2) * 0.16;
        meleeArmRoll = -Math.sin(t * Math.PI * 2) * 0.2;
        meleeArmY = Math.sin(t * Math.PI) * 0.015;
        inspectRoll += Math.sin(t * Math.PI) * 0.14;
        rightFingerCurl = 0.24;
        rightIndexExtend = 0.48;
      } else {
        const t = (dp - 0.72) / 0.28;
        const rebound = Math.sin(t * Math.PI) * (1 - t);
        bfSafeRotX = rebound * 0.35;
        bfBiteRotX = -Math.PI * 0.28 * (1 - t) - rebound * 0.55;
        bfBaseRotX = rebound * 0.2;
        meleeArmY = -rebound * 0.02;
        meleeArmPitch = rebound * 0.14;
        inspectPitch += -rebound * 0.1;
        rightFingerCurl = t < 0.25 ? 0.52 : 0.98;
      }
    }

    // Smooth C1-blended weapon-local left palm grip for firearms & reload hand tracking
    if (!isDuals && !isMelee) {
      hasWeaponLocalLeftTarget = true;
      const wId = this.activeWeapon;
      leftLocalX = model.leftIdlePos.x;
      leftLocalY = model.leftIdlePos.y;
      leftLocalZ = model.leftIdlePos.z;
      if (wId === 'shotgun' && model.pump) {
        leftLocalZ = model.pump.position.z;
      }
      leftHandPitch = model.leftIdleRot.x;
      leftHandYaw = model.leftIdleRot.y;
      leftHandRoll = model.leftIdleRot.z;

      if (this.isReloading) {
        const p = Math.min(1, this.reloadTimer / this.reloadDuration);
        const wEnter = segRamp(p, 0.04, 0.16);
        const wSwitch = segRamp(p, 0.68, 0.78);
        const wExit = segRamp(p, 0.9, 0.99);
        const wMag = wEnter * (1 - wSwitch);
        const wBolt = wSwitch * (1 - wExit);
        const wIdle = 1 - wMag - wBolt;
        const arcOut = segBell(p, 0.64, 0.82);

        let magX = model.baseMagPos.x + magOffsetX - 0.014;
        let magY = model.baseMagPos.y - 0.015 + magOffsetY;
        let magZ = model.baseMagPos.z + magOffsetZ;
        let magPitch = 0.2;
        let magYaw = 0.24;
        let magRoll = 1.48;

        let boltX = wId === 'smg' ? -0.044 : wId === 'm4a1' ? -0.004 : 0.034;
        let boltY = wId === 'm4a1' ? 0.056 : 0.038;
        let boltZ = (wId === 'm4a1' ? 0.14 : model.baseBoltPos.z) + boltPullZ;
        let boltPitch = 0.22;
        let boltYaw = wId === 'm4a1' || wId === 'smg' ? 0.16 : -0.14;
        let boltRoll = wId === 'smg' ? 0.76 : wId === 'm4a1' ? 0.06 : -0.32;
        let clearArc = -0.05 * arcOut;

        if (wId === 'p90') {
          magX = -0.02 + magOffsetX;
          magY = 0.088 + magOffsetY;
          magZ = -0.025 + magOffsetZ;
          magPitch = 0.22;
          magYaw = -0.1;
          magRoll = 0.35;
          boltX = -0.045;
          boltY = 0.032;
          boltZ = -0.17 + boltPullZ;
          boltPitch = 0.2;
          boltYaw = 0.12;
          boltRoll = 0.72;
          clearArc = -0.038 * arcOut;
        } else if (wId === 'rpg') {
          const wLoad = segRamp(p, 0.05, 0.2) * (1 - segRamp(p, 0.8, 0.96));
          const wRpgIdle = 1 - wLoad;
          leftLocalX = model.leftIdlePos.x * wRpgIdle + -0.022 * wLoad;
          leftLocalY = model.leftIdlePos.y * wRpgIdle + (0.01 + magOffsetY * 0.35) * wLoad;
          leftLocalZ = model.leftIdlePos.z * wRpgIdle + (-0.5 + magOffsetZ) * wLoad;
          leftHandPitch = model.leftIdleRot.x * wRpgIdle + 0.14 * wLoad;
          leftHandYaw = model.leftIdleRot.y * wRpgIdle + 0.24 * wLoad;
          leftHandRoll = model.leftIdleRot.z * wRpgIdle + 1.38 * wLoad;
        } else if (wId === 'shotgun') {
          magX = -0.018;
          magY = -0.048 + magOffsetY * 0.25;
          magZ = -0.025;
          magPitch = 0.18;
          magYaw = -0.18;
          magRoll = 2.15;
          boltX = model.leftIdlePos.x;
          boltY = model.leftIdlePos.y;
          boltZ = -0.29 + boltPullZ * 0.65;
          boltPitch = model.leftIdleRot.x;
          boltYaw = model.leftIdleRot.y;
          boltRoll = model.leftIdleRot.z;
          clearArc = -0.032 * arcOut;
        } else if (wId === 'minigun') {
          magX = -0.085 + magOffsetX;
          magY = -0.09 + magOffsetY;
          magZ = 0.02 + magOffsetZ;
          magPitch = 0.18;
          magYaw = 0.15;
          magRoll = 1.42;
          boltX = model.leftIdlePos.x;
          boltY = model.leftIdlePos.y;
          boltZ = model.leftIdlePos.z + boltPullZ * 0.25;
          boltPitch = model.leftIdleRot.x;
          boltYaw = model.leftIdleRot.y;
          boltRoll = model.leftIdleRot.z;
          clearArc = -0.06 * arcOut;
        } else if (isSinglePistol) {
          boltX = -0.012;
          boltY = 0.042;
          boltZ = model.baseBoltPos.z + 0.01 + boltPullZ;
          boltPitch = 0.22;
          boltYaw = 0.18;
          boltRoll = 0.12;
          clearArc = -0.036 * arcOut;
        }

        if (wId !== 'rpg') {
          leftLocalX = model.leftIdlePos.x * wIdle + magX * wMag + boltX * wBolt + clearArc;
          leftLocalY = model.leftIdlePos.y * wIdle + magY * wMag + boltY * wBolt + 0.012 * arcOut;
          leftLocalZ = model.leftIdlePos.z * wIdle + magZ * wMag + boltZ * wBolt;
          leftHandPitch = model.leftIdleRot.x * wIdle + magPitch * wMag + boltPitch * wBolt;
          leftHandYaw = model.leftIdleRot.y * wIdle + magYaw * wMag + boltYaw * wBolt;
          leftHandRoll = model.leftIdleRot.z * wIdle + magRoll * wMag + boltRoll * wBolt;
        }
      }
    }

    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      const wId = this.activeWeapon;
      const totalInspect = this.inspectDurationFor(wId);
      const ip = THREE.MathUtils.clamp(1 - this.inspectTimer / totalInspect, 0, 1);
      const w = segBell(ip, 0, 1);

      const blend2Stage = (
        p0: number,
        p1: number,
        p2: number,
        p3: number,
        ax: number,
        ay: number,
        az: number,
        arx: number,
        ary: number,
        arz: number,
        bx: number,
        by: number,
        bz: number,
        brx: number,
        bry: number,
        brz: number,
        arcSweep = -0.055
      ) => {
        const tEnter = segRamp(ip, p0, p1);
        const tSwitch = segRamp(ip, p1 + 0.06, p2);
        const tExit = segRamp(ip, p2 + 0.06, p3);
        const wA = tEnter * (1 - tSwitch);
        const wB = tSwitch * (1 - tExit);
        const wI = 1 - wA - wB;
        const arc = segBell(ip, p1, p2 + 0.04);
        hasWeaponLocalLeftTarget = true;
        leftLocalX = model.leftIdlePos.x * wI + ax * wA + bx * wB + arcSweep * arc;
        leftLocalY = model.leftIdlePos.y * wI + ay * wA + by * wB + 0.015 * arc;
        leftLocalZ = model.leftIdlePos.z * wI + az * wA + bz * wB;
        leftHandPitch = model.leftIdleRot.x * wI + arx * wA + brx * wB;
        leftHandYaw = model.leftIdleRot.y * wI + ary * wA + bry * wB;
        leftHandRoll = model.leftIdleRot.z * wI + arz * wA + brz * wB;
      };

      if (wId === 'karambit') {
        const s1 = smooth01(THREE.MathUtils.clamp(ip / 0.34, 0, 1));
        const s2 = smooth01(THREE.MathUtils.clamp((ip - 0.42) / 0.34, 0, 1));
        const s3 = smooth01(THREE.MathUtils.clamp((ip - 0.78) / 0.17, 0, 1));
        const wSpin1 = segBell(ip, 0.01, 0.34);
        const wPause = segBell(ip, 0.32, 0.45);
        const wSpin2 = segBell(ip, 0.42, 0.76);
        const wSpin3 = segBell(ip, 0.77, 0.96);
        const catchSnap = segBell(ip, 0.91, 0.99);

        inspectX = -0.092 * w;
        inspectY = 0.038 * w + (wSpin1 + wSpin2) * 0.008;
        inspectYaw = 0.32 * w + wPause * 0.24 - wSpin3 * 0.14;
        inspectPitch = -0.1 * w - wSpin1 * 0.06 + wPause * 0.08 + catchSnap * 0.08;
        inspectRoll = -0.18 * w - wPause * 0.14 + wSpin3 * 0.12;

        hasWeaponLocalLeftTarget = true;
        leftLocalX = -0.136;
        leftLocalY = -0.038 + wPause * 0.022 + Math.sin(ip * Math.PI * 2) * 0.012 * w;
        leftLocalZ = 0.042;
        leftHandPitch = 0.18;
        leftHandYaw = 0.32;
        leftHandRoll = 0.68;

        // C1 continuous ring spin phases synced with wrist flicks and pinky-ring pivot
        karSpinX = s1 * Math.PI * 4 + s2 * Math.PI * 6 - s3 * Math.PI * 2;
        karSpinZ = wSpin1 * 0.18 - wSpin2 * 0.16 + wSpin3 * 0.14;
        karLiftY = (Math.sin(s1 * Math.PI * 2) * wSpin1 + Math.sin(s2 * Math.PI * 3) * wSpin2) * 0.006;

        meleeArmPitch =
          -Math.sin(s1 * Math.PI * 4) * 0.16 * wSpin1 +
          Math.sin(s2 * Math.PI * 6) * 0.15 * wSpin2 -
          Math.sin(s3 * Math.PI * 2) * 0.16 * wSpin3 +
          catchSnap * 0.12;
        meleeArmRoll =
          Math.cos(s1 * Math.PI * 4) * 0.13 * wSpin1 -
          Math.cos(s2 * Math.PI * 6) * 0.13 * wSpin2 +
          catchSnap * 0.06;
        meleeArmY =
          Math.sin(s1 * Math.PI * 2) * 0.009 * wSpin1 +
          Math.sin(s2 * Math.PI * 3) * 0.009 * wSpin2 -
          catchSnap * 0.008;

        const isSpinning = ip < 0.33 || (ip > 0.43 && ip < 0.75) || (ip > 0.78 && ip < 0.94);
        rightFingerCurl = isSpinning ? 0.22 : 0.98;
        rightPinkyCurl = isSpinning ? 0.92 : 0.98;
        leftFingerCurl = 0.24 - wPause * 0.12;
        leftSpreadBias = 0.14;
      } else if (wId === 'butterfly') {
        const u1 = smooth01(THREE.MathUtils.clamp(ip / 0.28, 0, 1));
        const u2 = smooth01(THREE.MathUtils.clamp((ip - 0.28) / 0.36, 0, 1));
        const u3 = smooth01(THREE.MathUtils.clamp((ip - 0.66) / 0.21, 0, 1));
        const w1 = segBell(ip, 0.01, 0.29);
        const w2 = segBell(ip, 0.28, 0.64);
        const wEdge = segBell(ip, 0.56, 0.67);
        const preDip = segBell(ip, 0.58, 0.69);
        const launchSnap = segBell(ip, 0.65, 0.75);
        const tossWave = segBell(ip, 0.66, 0.88);
        const catchDip = segBell(ip, 0.83, 0.95);
        const snapClose = segBell(ip, 0.86, 0.99);

        inspectX = -0.098 * w;
        inspectY = 0.042 * w - preDip * 0.018 - tossWave * 0.032 - catchDip * 0.02;
        inspectYaw = 0.34 * w + wEdge * 0.26 - tossWave * 0.12;
        inspectPitch = -0.1 * w - preDip * 0.1 + launchSnap * 0.14 - catchDip * 0.14;
        inspectRoll = -0.2 * w - wEdge * 0.16;

        hasWeaponLocalLeftTarget = true;
        leftLocalX = -0.136;
        leftLocalY = -0.042 + tossWave * 0.048;
        leftLocalZ = 0.048;
        leftHandPitch = 0.18;
        leftHandYaw = 0.28;
        leftHandRoll = 0.68;

        // Phase-locked balisong rotations, twin-handle swing, and wrist choreography
        bfBaseRotX = u1 * Math.PI * 2 + u2 * Math.PI * 4 + u3 * Math.PI * 2;
        bfBaseRotY = w1 * 0.42 - w2 * 0.45 + wEdge * 0.55 + tossWave * 0.28;
        bfBaseRotZ =
          Math.sin(u1 * Math.PI * 2) * 0.24 * w1 +
          Math.sin(u2 * Math.PI * 4) * 0.22 * w2 -
          tossWave * 0.26;

        const fanAngle =
          Math.sin(u1 * Math.PI * 2) * 1.25 * w1 +
          Math.sin(u2 * Math.PI * 4) * 1.35 * w2 +
          Math.sin(u3 * Math.PI * 2) * 1.15 * tossWave;
        bfSafeRotX = fanAngle - snapClose * 0.28;
        bfBiteRotX = -fanAngle + snapClose * 0.32;
        bfLiftY =
          Math.abs(Math.sin(u1 * Math.PI * 2)) * 0.012 * w1 +
          Math.abs(Math.sin(u2 * Math.PI * 4)) * 0.014 * w2 +
          tossWave * 0.135;

        meleeArmPitch =
          -Math.sin(u1 * Math.PI * 2) * 0.18 * w1 +
          Math.sin(u2 * Math.PI * 4) * 0.16 * w2 -
          preDip * 0.14 +
          launchSnap * 0.22 -
          catchDip * 0.24;
        meleeArmRoll =
          Math.sin(u1 * Math.PI * 2) * 0.16 * w1 -
          Math.cos(u2 * Math.PI * 4) * 0.14 * w2;
        meleeArmY =
          Math.sin(u1 * Math.PI * 2) * 0.01 * w1 +
          Math.sin(u2 * Math.PI * 4) * 0.01 * w2 -
          preDip * 0.02 +
          launchSnap * 0.022 -
          tossWave * 0.034 -
          catchDip * 0.022;

        if (ip >= 0.65 && ip < 0.86) {
          rightFingerCurl = 0.14;
          rightPinkyCurl = 0.12;
          rightSpreadBias = 0.18;
        } else if (ip >= 0.56 && ip < 0.65) {
          rightFingerCurl = 0.86;
          rightIndexExtend = 0.12;
        } else if (ip < 0.56) {
          rightFingerCurl = 0.3;
          rightIndexExtend = 0.52;
        } else {
          rightFingerCurl = 0.98;
        }
        leftFingerCurl = 0.26 + tossWave * 0.18;
        leftSpreadBias = 0.16;
      } else if (wId === 'combat_knife') {
        const flipIn = smooth01(THREE.MathUtils.clamp(ip / 0.28, 0, 1));
        const flipOut = smooth01(THREE.MathUtils.clamp((ip - 0.66) / 0.26, 0, 1));
        const edgeSweep = segRamp(ip, 0.26, 0.66);
        const wShow = segBell(ip, 0.02, 0.7);
        inspectX = -0.095 * w;
        inspectY = 0.032 * w;
        inspectYaw = 0.42 * segBell(ip, 0.02, 0.52) - 0.44 * segBell(ip, 0.44, 0.96);
        inspectRoll = 0.32 * segBell(ip, 0.02, 0.52) - 0.36 * segBell(ip, 0.44, 0.96);
        inspectPitch = -0.1 * wShow + segBell(ip, 0.3, 0.66) * 0.16;
        meleeItemRotX = flipIn * Math.PI * 1.15 + flipOut * Math.PI * 0.85;
        meleeItemRotY = segBell(ip, 0.28, 0.64) * 0.58;
        meleeItemRotZ = segBell(ip, 0.02, 0.28) * 0.34 - segBell(ip, 0.66, 0.9) * 0.3;
        meleeItemOffsetY = (segBell(ip, 0.02, 0.28) + segBell(ip, 0.66, 0.9)) * 0.04;

        const wCheck = segBell(ip, 0.2, 0.72);
        const wRest = 1 - wCheck;
        hasWeaponLocalLeftTarget = true;
        leftLocalX = model.leftIdlePos.x * wRest + -0.036 * wCheck;
        leftLocalY =
          model.leftIdlePos.y * wRest + (0.018 + edgeSweep * 0.092) * wCheck;
        leftLocalZ =
          model.leftIdlePos.z * wRest + (-0.028 - edgeSweep * 0.088) * wCheck;
        leftHandPitch = model.leftIdleRot.x * wRest + 0.18 * wCheck;
        leftHandYaw = model.leftIdleRot.y * wRest + 0.22 * wCheck;
        leftHandRoll = model.leftIdleRot.z * wRest + 0.58 * wCheck;

        const inToss = (ip > 0.04 && ip < 0.25) || (ip > 0.67 && ip < 0.89);
        rightFingerCurl = inToss ? 0.24 : 0.98;
        rightPinkyCurl = inToss ? 0.22 : 0.98;
        leftFingerCurl = wCheck > 0.25 ? 0.1 : 0.38;
        leftSpreadBias = wCheck > 0.25 ? -0.05 : 0.08;
      } else if (wId === 'pan') {
        const spin = smooth01(THREE.MathUtils.clamp(ip / 0.3, 0, 1));
        const check = segBell(ip, 0.26, 0.78);
        const knock1 = segBell(ip, 0.34, 0.5);
        const knock2 = segBell(ip, 0.54, 0.7);
        const knock = Math.max(knock1, knock2);
        inspectX = -0.105 * w;
        inspectY = 0.04 * w;
        inspectYaw = 0.44 * segBell(ip, 0.04, 0.92) + 0.18 * check;
        inspectRoll = 0.44 * check;
        inspectPitch = -0.12 * w - knock * 0.06;
        meleeItemRotX = -spin * Math.PI * 2;
        meleeItemRotY = -0.34 * check;
        meleeItemRotZ = segBell(ip, 0.72, 0.98) * 0.48;
        meleeItemOffsetY = segBell(ip, 0.02, 0.28) * 0.075;
        meleeItemOffsetZ = -knock * 0.022;

        const wRest = 1 - check;
        hasWeaponLocalLeftTarget = true;
        leftLocalX = model.leftIdlePos.x * wRest + -0.045 * check;
        leftLocalY = model.leftIdlePos.y * wRest + 0.145 * check;
        leftLocalZ = model.leftIdlePos.z * wRest + (-0.115 - knock * 0.028) * check;
        leftHandPitch = model.leftIdleRot.x * wRest + 0.22 * check;
        leftHandYaw = model.leftIdleRot.y * wRest - 0.16 * check;
        leftHandRoll = model.leftIdleRot.z * wRest + 0.52 * check;

        rightFingerCurl = ip > 0.04 && ip < 0.27 ? 0.24 : 0.98;
        leftFingerCurl = check > 0.2 ? 0.26 + knock * 0.38 : 0.38;
        leftSpreadBias = check > 0.2 ? 0.02 : 0.08;
      } else if (wId === 'axe') {
        const check = segBell(ip, 0.16, 0.64);
        const flip = smooth01(THREE.MathUtils.clamp((ip - 0.62) / 0.28, 0, 1));
        inspectX = -0.1 * w;
        inspectY = 0.032 * w;
        inspectYaw = 0.52 * segBell(ip, 0.02, 0.5) - 0.52 * segBell(ip, 0.42, 0.94);
        inspectRoll = 0.42 * segBell(ip, 0.02, 0.5) - 0.48 * segBell(ip, 0.42, 0.94);
        inspectPitch = -0.16 * segBell(ip, 0.02, 0.5) + 0.1 * segBell(ip, 0.44, 0.92);
        meleeItemRotX = -flip * Math.PI * 2;
        meleeItemRotY = 0.34 * check;
        meleeItemOffsetY =
          segBell(ip, 0.62, 0.88) * 0.055 - segBell(ip, 0.86, 0.98) * 0.018;

        const wRest = 1 - check;
        const glide = segRamp(ip, 0.2, 0.58);
        hasWeaponLocalLeftTarget = true;
        leftLocalX = model.leftIdlePos.x * wRest + (-0.012 - glide * 0.024) * check;
        leftLocalY = model.leftIdlePos.y * wRest + (0.055 + glide * 0.085) * check;
        leftLocalZ = model.leftIdlePos.z * wRest + (-0.06 - glide * 0.065) * check;
        leftHandPitch = model.leftIdleRot.x * wRest + 0.18 * check;
        leftHandYaw = model.leftIdleRot.y * wRest + (0.18 - glide * 0.06) * check;
        leftHandRoll = model.leftIdleRot.z * wRest + (0.88 - glide * 0.36) * check;

        rightFingerCurl = ip > 0.64 && ip < 0.88 ? 0.22 : 0.98;
        leftFingerCurl = check > 0.2 ? THREE.MathUtils.lerp(0.74, 0.14, glide) : 0.38;
        leftSpreadBias = check > 0.2 ? (1 - glide) * -0.02 : 0.08;
      } else if (wId === 'knife') {
        // Katana ceremonial mune-spine inspect & chiburi snap
        const check = segBell(ip, 0.14, 0.74);
        const glide = segRamp(ip, 0.22, 0.68);
        const flick = segBell(ip, 0.7, 0.94);
        inspectX = -0.11 * w;
        inspectY = 0.028 * w;
        inspectYaw = 0.54 * segBell(ip, 0.02, 0.76) - 0.4 * flick;
        inspectRoll = 0.52 * segBell(ip, 0.02, 0.76) - 0.42 * flick;
        inspectPitch = -0.2 * segBell(ip, 0.02, 0.66) + 0.14 * flick;
        meleeItemRotY = 0.16 * check;
        meleeItemRotZ = -0.34 * flick;

        const wRest = 1 - check;
        hasWeaponLocalLeftTarget = true;
        leftLocalX = model.leftIdlePos.x * wRest + (-0.028 - glide * 0.018) * check;
        leftLocalY = model.leftIdlePos.y * wRest + (0.055 + glide * 0.155) * check;
        leftLocalZ = model.leftIdlePos.z * wRest + (-0.042 - glide * 0.125) * check;
        leftHandPitch = model.leftIdleRot.x * wRest + 0.16 * check;
        leftHandYaw = model.leftIdleRot.y * wRest + 0.22 * check;
        leftHandRoll = model.leftIdleRot.z * wRest + 0.62 * check;

        rightFingerCurl = flick > 0.4 ? 0.88 : 0.98;
        leftFingerCurl = check > 0.2 ? 0.08 : 0.38;
        leftSpreadBias = check > 0.2 ? -0.06 : 0.08;
      } else if (wId === 'duals') {
        // Symmetric akimbo inspection with staggered left/right chrome slide press-checks
        const pullCenter = segBell(ip, 0, 0.96);
        const checkL = segBell(ip, 0.16, 0.52);
        const checkR = segBell(ip, 0.42, 0.78);
        const flourish = segBell(ip, 0.72, 0.98);
        const twirl = Math.sin(segRamp(ip, 0.72, 0.98) * Math.PI * 2);

        inspectX = -0.055 * pullCenter;
        inspectY = 0.035 * pullCenter + checkR * 0.02;
        inspectZ = 0.04 * pullCenter;
        inspectYaw = 0.44 * pullCenter - checkR * 0.78 + flourish * 0.25;
        inspectPitch = -0.08 * pullCenter + checkR * 0.14 + twirl * 0.28;
        inspectRoll = -0.34 * pullCenter + checkR * 0.78 + twirl * 0.42;
        inspectBoltPeek = checkR * 0.024;

        leftPivotTargetX = 0.055 * pullCenter;
        leftPivotTargetY = 0.035 * pullCenter + checkL * 0.02;
        leftPivotTargetZ = 0.04 * pullCenter;
        inspectLeftYaw = -0.44 * pullCenter + checkL * 0.78 - flourish * 0.25;
        inspectLeftPitch = -0.08 * pullCenter + checkL * 0.14 - twirl * 0.28;
        inspectLeftRoll = 0.34 * pullCenter - checkL * 0.78 - twirl * 0.42;
        inspectLeftBoltPeek = checkL * 0.024;
      } else if (wId === 'glock') {
        const wMagPhase = segBell(ip, 0.02, 0.46);
        const wSlidePhase = segBell(ip, 0.44, 0.94);
        const drop = segBell(ip, 0.08, 0.42);
        const peek = segBell(ip, 0.52, 0.88);
        magOffsetY = -drop * 0.095;
        inspectX = -0.075 * w;
        inspectY = 0.026 * w;
        inspectYaw = 0.52 * wMagPhase - 0.38 * wSlidePhase;
        inspectRoll = 0.42 * wMagPhase - 0.38 * wSlidePhase;
        inspectPitch = -0.1 * wMagPhase + peek * 0.1;
        inspectBoltPeek = peek * 0.024;
        blend2Stage(
          0.02,
          0.16,
          0.44,
          0.95,
          -0.01,
          -0.085 + magOffsetY,
          0.055,
          0.2,
          0.22,
          1.55,
          -0.012,
          0.04,
          -0.01 + inspectBoltPeek,
          0.22,
          0.18,
          0.1,
          -0.048
        );
      } else if (wId === 'usp') {
        const wLeft = segBell(ip, 0.02, 0.55);
        const wRight = segBell(ip, 0.45, 0.96);
        const twist = Math.sin(segRamp(ip, 0.28, 0.72) * Math.PI * 2) * segBell(ip, 0.25, 0.76);
        inspectX = -0.08 * w;
        inspectY = 0.024 * w;
        inspectYaw = 0.52 * wLeft - 0.36 * wRight;
        inspectRoll = 0.38 * wLeft - 0.34 * wRight + twist * 0.06;
        inspectPitch = -0.08 * w + segBell(ip, 0.25, 0.75) * 0.1;
        blend2Stage(
          0.02,
          0.18,
          0.55,
          0.96,
          -0.01,
          0.022,
          -0.21,
          0.16,
          0.18,
          0.95 + twist * 0.48,
          -0.01,
          0.022,
          -0.21,
          0.16,
          0.18,
          0.95 + twist * 0.48,
          -0.022
        );
      } else if (wId === 'pistol') {
        const wTiltR = segBell(ip, 0.02, 0.48);
        const wTiltL = segBell(ip, 0.42, 0.94);
        const pull = segBell(ip, 0.38, 0.78);
        inspectX = -0.085 * w;
        inspectY = 0.03 * w;
        inspectYaw = 0.56 * wTiltR - 0.46 * wTiltL;
        inspectRoll = 0.46 * wTiltR - 0.46 * wTiltL;
        inspectPitch = -0.14 * wTiltR + pull * 0.18;
        inspectBoltPeek = pull * 0.044;
        blend2Stage(
          0.08,
          0.26,
          0.66,
          0.92,
          -0.014,
          0.036,
          0.035,
          0.24,
          0.16,
          0.08,
          -0.012,
          0.042,
          0.03 + inspectBoltPeek,
          0.24,
          0.16,
          0.08,
          -0.04
        );
      } else if (wId === 'rifle') {
        const wMag = segBell(ip, 0.02, 0.46);
        const wBolt = segBell(ip, 0.42, 0.94);
        const rock = segBell(ip, 0.06, 0.42);
        const pull = segBell(ip, 0.48, 0.8);
        inspectX = -0.092 * w;
        inspectY = 0.028 * w;
        inspectZ = 0.03 * w;
        inspectYaw = 0.52 * wMag - 0.38 * wBolt;
        inspectRoll = 0.42 * wMag - 0.4 * wBolt;
        inspectPitch = -0.12 * rock + pull * 0.12;
        magOffsetY = -rock * 0.11;
        magOffsetZ = -rock * 0.028;
        magRotX = -rock * 0.34;
        inspectBoltPeek = pull * 0.055;
        blend2Stage(
          0.02,
          0.16,
          0.44,
          0.95,
          -0.012,
          -0.095 + magOffsetY,
          -0.075 + magOffsetZ,
          0.18,
          0.2,
          1.48,
          0.036,
          0.034,
          -0.02 + inspectBoltPeek,
          0.2,
          -0.14,
          -0.28,
          -0.062
        );
      } else if (wId === 'm4a1') {
        const wFront = segBell(ip, 0.02, 0.46);
        const wBack = segBell(ip, 0.42, 0.94);
        const railSlide = segBell(ip, 0.08, 0.36);
        const peek = segBell(ip, 0.48, 0.8);
        inspectX = -0.088 * w;
        inspectY = 0.026 * w;
        inspectZ = 0.026 * w;
        inspectYaw = 0.54 * wFront - 0.36 * wBack;
        inspectRoll = 0.36 * wFront - 0.4 * wBack;
        inspectPitch = -0.1 * wFront + peek * 0.16;
        inspectBoltPeek = peek * 0.032;
        blend2Stage(
          0.02,
          0.16,
          0.42,
          0.94,
          -0.01,
          0.005,
          -0.28 - railSlide * 0.16,
          0.16,
          0.24,
          1.15 + Math.sin(ip * Math.PI * 2) * railSlide * 0.25,
          -0.004,
          0.058,
          0.14 + inspectBoltPeek,
          0.28,
          0.16,
          0.06,
          -0.058
        );
      } else if (wId === 'smg') {
        const wLock = segBell(ip, 0.02, 0.48);
        const wSlap = segBell(ip, 0.44, 0.94);
        const pull = segRamp(ip, 0.12, 0.38) * (1 - segRamp(ip, 0.56, 0.68));
        const slapBump = segBell(ip, 0.5, 0.72);
        const liftUp = segBell(ip, 0.44, 0.62);
        inspectX = -0.082 * w;
        inspectY = 0.024 * w - slapBump * 0.022;
        inspectZ = 0.024 * w;
        inspectYaw = -0.36 * wLock + 0.38 * wSlap;
        inspectRoll = -0.44 * wLock + 0.34 * wSlap + slapBump * 0.1;
        inspectPitch = -0.14 * wLock + slapBump * 0.14;
        inspectBoltPeek = pull * 0.048;
        blend2Stage(
          0.04,
          0.18,
          0.46,
          0.92,
          -0.042,
          0.034,
          -0.05 + inspectBoltPeek,
          0.16,
          0.22,
          0.76,
          -0.042,
          0.034 + liftUp * 0.055 - slapBump * 0.035,
          -0.05 + inspectBoltPeek,
          0.22,
          0.18,
          0.52,
          -0.032
        );
      } else if (wId === 'p90') {
        const wLeft = segBell(ip, 0.02, 0.48);
        const wRight = segBell(ip, 0.44, 0.95);
        const lift = segBell(ip, 0.22, 0.72);
        const slap = segBell(ip, 0.68, 0.84);
        inspectX = -0.1 * w;
        inspectY = 0.03 * w - slap * 0.018;
        inspectZ = 0.036 * w;
        inspectYaw = 0.46 * wLeft - 0.32 * wRight;
        inspectRoll = 0.32 * wLeft - 0.34 * wRight;
        inspectPitch = 0.12 * wLeft + slap * 0.1;
        magOffsetY = lift * 0.115;
        magOffsetX = -lift * 0.055;
        magRotZ = lift * 0.34;
        blend2Stage(
          0.04,
          0.22,
          0.68,
          0.95,
          -0.02 + magOffsetX,
          0.088 + magOffsetY,
          -0.025,
          0.22,
          -0.12,
          0.32 + lift * 0.22,
          -0.02,
          0.09 - slap * 0.02,
          -0.025,
          0.22,
          -0.12,
          0.32,
          -0.03
        );
      } else if (wId === 'shotgun') {
        const wLeft = segBell(ip, 0.02, 0.46);
        const wRight = segBell(ip, 0.42, 0.94);
        const pumpPull = segBell(ip, 0.36, 0.78);
        inspectX = -0.095 * w;
        inspectY = 0.028 * w;
        inspectZ = 0.032 * w;
        inspectYaw = 0.56 * wLeft - 0.42 * wRight;
        inspectRoll = 0.52 * wLeft - 0.46 * wRight;
        inspectPitch = -0.12 * wLeft + pumpPull * 0.16;
        if (model.pump) {
          model.pump.position.z = -0.29 + pumpPull * 0.095;
        }
        inspectBoltPeek = pumpPull * 0.055;
        leftLocalX = model.leftIdlePos.x;
        leftLocalY = model.leftIdlePos.y;
        leftLocalZ = model.pump ? model.pump.position.z : -0.29 + pumpPull * 0.095;
      } else if (wId === 'sniper') {
        const wTurret = segBell(ip, 0.02, 0.38);
        const wBolt = segBell(ip, 0.34, 0.72);
        const wWipe = segBell(ip, 0.68, 0.98);
        const wIdle = Math.max(0, 1 - wTurret - wBolt - wWipe);
        const pull = segBell(ip, 0.38, 0.68);
        const lift = segBell(ip, 0.34, 0.52) * 0.62;
        const click = Math.sin(ip * Math.PI * 10) * 0.14 * wTurret;
        const wipeZ = THREE.MathUtils.lerp(-0.06, 0.08, segRamp(ip, 0.7, 0.94));
        const arc =
          segBell(ip, 0.28, 0.44) + segBell(ip, 0.64, 0.78);

        inspectX = -0.105 * w;
        inspectY = 0.034 * w;
        inspectZ = 0.04 * w;
        inspectYaw = 0.54 * wTurret - 0.42 * (wBolt + wWipe);
        inspectRoll = 0.38 * wTurret - 0.46 * (wBolt + wWipe);
        inspectPitch = -0.12 * wTurret + pull * 0.18;
        if (model.boltHandle) {
          model.boltHandle.rotation.z = lift;
          model.boltHandle.position.z = model.baseBoltPos.z + pull * 0.072;
          model.bolt.position.z = model.baseBoltPos.z + pull * 0.072;
        }
        leftLocalX =
          model.leftIdlePos.x * wIdle +
          -0.028 * wTurret +
          0.038 * wBolt +
          -0.01 * wWipe -
          0.055 * arc;
        leftLocalY =
          model.leftIdlePos.y * wIdle +
          0.118 * wTurret +
          0.042 * wBolt +
          0.115 * wWipe +
          0.015 * arc;
        leftLocalZ =
          model.leftIdlePos.z * wIdle +
          -0.05 * wTurret +
          (model.baseBoltPos.z + pull * 0.072) * wBolt +
          wipeZ * wWipe;
        leftHandPitch =
          model.leftIdleRot.x * wIdle +
          0.18 * wTurret +
          0.2 * wBolt +
          0.2 * wWipe;
        leftHandYaw =
          model.leftIdleRot.y * wIdle +
          0.22 * wTurret -
          0.14 * wBolt +
          0.12 * wWipe;
        leftHandRoll =
          model.leftIdleRot.z * wIdle +
          (1.1 + click) * wTurret -
          0.34 * wBolt +
          0.15 * wWipe;
      } else if (wId === 'minigun') {
        const wDrum = segBell(ip, 0.02, 0.44);
        const wBarrel = segBell(ip, 0.4, 0.94);
        const spinPush = segBell(ip, 0.44, 0.8);
        inspectX = -0.09 * w;
        inspectY = 0.036 * w;
        inspectZ = 0.038 * w;
        inspectYaw = 0.38 * wDrum - 0.34 * wBarrel;
        inspectRoll = 0.44 * wDrum - 0.42 * wBarrel + Math.sin(ip * Math.PI * 12) * 0.02 * spinPush;
        inspectPitch = 0.08 * wDrum - spinPush * 0.14;
        magOffsetY = -wDrum * 0.025;
        this.minigunSpinSpeed = Math.max(this.minigunSpinSpeed, 14 * spinPush);
        blend2Stage(
          0.02,
          0.16,
          0.42,
          0.94,
          -0.085,
          -0.085 + magOffsetY,
          0.02,
          0.18,
          0.18,
          1.4,
          -0.042,
          0.024,
          -0.32,
          0.16,
          0.24,
          1.1,
          -0.075
        );
      } else {
        // 18. RPG-7
        const wForward = segBell(ip, 0.02, 0.95);
        const twist = segBell(ip, 0.22, 0.78);
        const seat = segBell(ip, 0.74, 0.94);
        inspectX = -0.105 * w;
        inspectY = 0.038 * w;
        inspectZ = 0.044 * w;
        inspectYaw = 0.52 * segBell(ip, 0.02, 0.56) - 0.32 * segBell(ip, 0.5, 0.96);
        inspectRoll = 0.28 * segBell(ip, 0.02, 0.56) - 0.32 * segBell(ip, 0.5, 0.96);
        inspectPitch = 0.18 * wForward - twist * 0.14 - seat * 0.06;
        magOffsetZ = -twist * 0.065;
        magRotZ = Math.sin(segRamp(ip, 0.22, 0.78) * Math.PI * 2) * 0.48 * twist;
        blend2Stage(
          0.04,
          0.22,
          0.74,
          0.95,
          -0.018,
          0.012,
          -0.5 + magOffsetZ,
          0.16,
          0.24,
          1.38 + magRotZ * 0.85,
          -0.018,
          0.012,
          -0.5 + magOffsetZ,
          0.16,
          0.24,
          1.38,
          -0.025
        );
      }
    }

    model.magazine.position.set(
      model.baseMagPos.x + magOffsetX,
      model.baseMagPos.y + magOffsetY,
      model.baseMagPos.z + magOffsetZ
    );
    model.magazine.rotation.set(
      model.baseMagRot.x + magRotX,
      model.baseMagRot.y,
      model.baseMagRot.z + magRotZ
    );
    if (boltPullZ > 0) {
      model.bolt.position.z = model.baseBoltPos.z + boltPullZ;
    } else if (inspectBoltPeek > 0 && !model.boltHandle) {
      model.bolt.position.z = model.baseBoltPos.z + inspectBoltPeek;
    }
    if (inspectLeftBoltPeek > 0 && model.leftBolt && model.baseLeftBoltPos) {
      model.leftBolt.position.z = model.baseLeftBoltPos.z + inspectLeftBoltPeek;
    }

    let meleeFwd = 0;
    let meleeX = 0;
    let meleeY = 0;
    let meleePitch = 0;
    let meleeYaw = 0;
    let meleeRoll = 0;
    if (this.meleeTimer > 0) {
      this.meleeTimer = Math.max(0, this.meleeTimer - dt);
      const totalDur = isMelee ? 0.36 : 0.34;
      const p = 1 - this.meleeTimer / totalDur;
      if (isMelee) {
        if (isPan) {
          // Heavy Frying Pan overhead/sideways BONK swing
          if (p < 0.28) {
            const w = p / 0.28;
            meleePitch = w * 0.45;
            meleeYaw = -w * 0.55;
            meleeRoll = -w * 0.5;
            meleeY = w * 0.1;
          } else if (p < 0.65) {
            const s = (p - 0.28) / 0.37;
            const e = Math.sin(s * Math.PI * 0.5);
            meleeFwd = -e * 0.26;
            meleeX = -e * 0.22;
            meleeY = 0.1 - e * 0.2;
            meleePitch = 0.45 - e * 1.35;
            meleeYaw = -0.55 + e * 1.45;
            meleeRoll = -0.5 + e * 1.35;
          } else {
            const r = 1 - (p - 0.65) / 0.35;
            meleeFwd = -r * 0.26;
            meleeX = -r * 0.22;
            meleeY = -r * 0.1;
            meleePitch = -r * 0.9;
            meleeYaw = r * 0.9;
            meleeRoll = r * 0.85;
          }
        } else if (this.meleeCombo === 0) {
          if (p < 0.24) {
            const w = p / 0.24;
            meleePitch = w * 0.35;
            meleeYaw = -w * 0.45;
            meleeRoll = -w * 0.4;
            meleeY = w * 0.08;
            meleeX = w * 0.05;
            if (isKarambit) karSpinX = -w * 0.38;
            if (isButterfly) bfBiteRotX = -w * 0.45;
          } else if (p < 0.62) {
            const s = (p - 0.24) / 0.38;
            const e = Math.sin(s * Math.PI * 0.5);
            meleeFwd = -e * 0.24;
            meleeX = 0.05 - e * 0.25;
            meleeY = 0.08 - e * 0.16;
            meleePitch = 0.35 - e * 1.15;
            meleeYaw = -0.45 + e * 1.55;
            meleeRoll = -0.4 + e * 1.45;
            if (isKarambit) karSpinX = -0.38 + e * 0.92;
            if (isButterfly) bfBiteRotX = -0.45 * (1 - e);
          } else {
            const rt = (p - 0.62) / 0.38;
            const r = 1 - rt;
            meleeFwd = -r * 0.24;
            meleeX = -r * 0.2;
            meleeY = -r * 0.08;
            meleePitch = -r * 0.8;
            meleeYaw = r * 1.1;
            meleeRoll = r * 1.05;
            if (isKarambit) {
              // Crisp finger-ring recovery spin synced with pinky anchor & wrist flick
              const spinEase = rt * rt * (3 - 2 * rt);
              karSpinX = 0.54 * r + spinEase * Math.PI * 2;
              karSpinZ = Math.sin(rt * Math.PI) * 0.15;
              if (rt < 0.86) {
                rightFingerCurl = 0.24;
                rightPinkyCurl = 0.9;
              }
              meleeArmPitch = -Math.sin(rt * Math.PI * 2) * 0.16;
              meleeArmRoll = Math.sin(rt * Math.PI) * 0.14;
            }
            if (isButterfly) {
              const spinEase = rt * rt * (3 - 2 * rt);
              bfBaseRotX = spinEase * Math.PI * 2;
              bfSafeRotX = Math.sin(rt * Math.PI) * 1.25;
              bfBiteRotX = -Math.sin(rt * Math.PI) * 1.25;
              if (rt < 0.86) {
                rightFingerCurl = 0.26;
                rightIndexExtend = 0.45;
              }
              meleeArmPitch = Math.sin(rt * Math.PI * 2) * 0.16;
              meleeArmRoll = Math.sin(rt * Math.PI) * 0.2;
            }
          }
        } else {
          if (p < 0.22) {
            const w = p / 0.22;
            meleeX = -w * 0.18;
            meleeYaw = w * 0.72;
            meleeRoll = w * 0.95;
            meleePitch = -w * 0.28;
            if (isKarambit) karSpinX = w * 0.42;
            if (isButterfly) bfSafeRotX = w * 0.45;
          } else if (p < 0.62) {
            const s = (p - 0.22) / 0.4;
            const e = Math.sin(s * Math.PI * 0.5);
            meleeFwd = -e * 0.26;
            meleeX = -0.18 + e * 0.36;
            meleeYaw = 0.72 - e * 1.68;
            meleeRoll = 0.95 - e * 1.85;
            meleePitch = -0.28 - e * 0.22;
            if (isKarambit) karSpinX = 0.42 - e * 0.95;
            if (isButterfly) bfSafeRotX = 0.45 * (1 - e);
          } else {
            const rt = (p - 0.62) / 0.38;
            const r = 1 - rt;
            meleeFwd = -r * 0.26;
            meleeX = r * 0.18;
            meleeYaw = -r * 0.96;
            meleeRoll = -r * 0.9;
            meleePitch = -r * 0.5;
            if (isKarambit) {
              // Reverse finger-ring spin recovery synced with pinky anchor & wrist flick
              const spinEase = rt * rt * (3 - 2 * rt);
              karSpinX = -0.53 * r - spinEase * Math.PI * 2;
              karSpinZ = -Math.sin(rt * Math.PI) * 0.15;
              if (rt < 0.86) {
                rightFingerCurl = 0.24;
                rightPinkyCurl = 0.9;
              }
              meleeArmPitch = Math.sin(rt * Math.PI * 2) * 0.16;
              meleeArmRoll = -Math.sin(rt * Math.PI) * 0.14;
            }
            if (isButterfly) {
              const spinEase = rt * rt * (3 - 2 * rt);
              bfBaseRotX = -spinEase * Math.PI * 2;
              bfSafeRotX = Math.sin(rt * Math.PI) * 1.3;
              bfBiteRotX = -Math.sin(rt * Math.PI) * 1.3;
              if (rt < 0.86) {
                rightFingerCurl = 0.26;
                rightIndexExtend = 0.45;
              }
              meleeArmPitch = -Math.sin(rt * Math.PI * 2) * 0.16;
              meleeArmRoll = -Math.sin(rt * Math.PI) * 0.2;
            }
          }
        }
      } else {
        const punch = Math.sin(p * Math.PI);
        meleeFwd = -punch * 0.25;
        meleeYaw = punch * 0.84;
        meleeRoll = punch * 0.72;
      }
    }

    // Dynamic Dual-Arm Positioning (damped so switching slots/tools blends smoothly)
    this.leftArm.visible = true;
    const dampArm = (
      arm: THREE.Group,
      px: number,
      py: number,
      pz: number,
      rx: number,
      ry: number,
      rz: number,
      rate = 20
    ) => {
      arm.position.x = THREE.MathUtils.damp(arm.position.x, px, rate, dt);
      arm.position.y = THREE.MathUtils.damp(arm.position.y, py, rate, dt);
      arm.position.z = THREE.MathUtils.damp(arm.position.z, pz, rate, dt);
      arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, rx, rate, dt);
      arm.rotation.y = THREE.MathUtils.damp(arm.rotation.y, ry, rate, dt);
      arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, rz, rate, dt);
    };

    if (isDuals) {
      dampArm(
        this.rightArm,
        model.rightGripPos.x,
        model.rightGripPos.y,
        model.rightGripPos.z,
        model.rightGripRot.x,
        model.rightGripRot.y,
        model.rightGripRot.z,
        24
      );
      dampArm(
        this.leftArm,
        model.leftIdlePos.x,
        model.leftIdlePos.y,
        model.leftIdlePos.z,
        model.leftIdleRot.x,
        model.leftIdleRot.y,
        model.leftIdleRot.z,
        24
      );
    } else if (isMelee) {
      const armRate =
        this.karDrawTimer > 0 ||
        this.bfDrawTimer > 0 ||
        this.inspectTimer > 0 ||
        this.meleeTimer > 0
          ? 34
          : 24;
      dampArm(
        this.rightArm,
        model.rightGripPos.x,
        model.rightGripPos.y + meleeArmY,
        model.rightGripPos.z,
        model.rightGripRot.x + meleeArmPitch,
        model.rightGripRot.y,
        model.rightGripRot.z + meleeArmRoll,
        armRate
      );

      dampArm(this.leftArm, 0, 0, 0, 0, 0, 0, 24);
    } else {
      dampArm(
        this.rightArm,
        model.rightGripPos.x,
        model.rightGripPos.y,
        model.rightGripPos.z,
        model.rightGripRot.x,
        model.rightGripRot.y,
        model.rightGripRot.z,
        24
      );
      dampArm(this.leftArm, 0, 0, 0, 0, 0, 0, 24);
    }

    // Melee Guard / Parry Pose when holding Right-Click (Frying Pan holds flat across chest!)
    const parryPitch = isMelee ? this.adsAlpha * (isPan ? 0.35 : 0.12) : 0;
    const parryYaw = isMelee ? this.adsAlpha * (isPan ? 0.72 : 0.44) : 0;
    const parryRoll = isMelee ? this.adsAlpha * (isPan ? 0.45 : 0.88) : 0;

    const sprintAlpha = isSprinting && !this.isReloading && !isAds && !isSliding ? 1 : 0;
    const sprintYaw = THREE.MathUtils.damp(
      this.rightArmPivot.rotation.y,
      sprintAlpha * 0.44 + inspectYaw + meleeYaw + parryYaw + reloadTiltY,
      14,
      dt
    );

    if (isKarambit && model.spinPivot && model.baseSpinPos) {
      const idlePoise =
        this.karDrawTimer <= 0 && this.inspectTimer <= 0 && this.meleeTimer <= 0
          ? Math.sin(this.bobTimer * 0.5) * 0.055 + sprintAlpha * 0.26 - this.adsAlpha * 0.22
          : 0;
      model.spinPivot.rotation.set(karSpinX + idlePoise, 0, karSpinZ);
      model.spinPivot.position.set(
        model.baseSpinPos.x,
        model.baseSpinPos.y + karLiftY,
        model.baseSpinPos.z
      );
    }

    if (isButterfly && model.bfBasePivot && model.bfBasePos && model.bfSafeHandle && model.bfBiteHandle) {
      const idleCant =
        this.bfDrawTimer <= 0 && this.inspectTimer <= 0 && this.meleeTimer <= 0
          ? Math.sin(this.bobTimer * 0.5) * 0.04 + sprintAlpha * 0.22
          : 0;
      model.bfBasePivot.rotation.set(bfBaseRotX + idleCant, bfBaseRotY, bfBaseRotZ);
      model.bfBasePivot.position.set(
        model.bfBasePos.x,
        model.bfBasePos.y + bfLiftY,
        model.bfBasePos.z
      );
      model.bfSafeHandle.rotation.x = bfSafeRotX;
      model.bfBiteHandle.rotation.x = bfBiteRotX;
    }

    if (model.meleePivot && model.baseMeleePos && model.baseMeleeRot) {
      model.meleePivot.position.set(
        model.baseMeleePos.x + meleeItemOffsetX,
        model.baseMeleePos.y + meleeItemOffsetY,
        model.baseMeleePos.z + meleeItemOffsetZ
      );
      model.meleePivot.rotation.set(
        model.baseMeleeRot.x + meleeItemRotX,
        model.baseMeleeRot.y + meleeItemRotY,
        model.baseMeleeRot.z + meleeItemRotZ
      );
    }

    let healDropY = 0;
    if (this.healTimer > 0) {
      this.healTimer = Math.max(0, this.healTimer - dt);
      const p = 1 - this.healTimer / Math.max(0.1, this.healDuration);
      const easeIn = Math.min(1, p / 0.14);
      const easeOut = p > 0.86 ? Math.max(0, 1 - (p - 0.86) / 0.14) : 1;
      const showAlpha = Math.min(easeIn, easeOut);
      healDropY = -0.34 * showAlpha;

      const sideSign =
        this.healZone === 'right_arm' || this.healZone === 'right_leg'
          ? 1
          : this.healZone === 'torso'
            ? 0
            : -1;
      const isLeg = this.healZone === 'left_leg' || this.healZone === 'right_leg';
      const limbX = sideSign * (isLeg ? 0.048 : 0.068);
      const limbY =
        (isLeg ? -0.125 : this.healZone === 'torso' ? -0.12 : -0.085) -
        (1 - showAlpha) * 0.18 +
        this.crouchAlpha * 0.018;
      const limbZ = -0.37;

      const wrapP = THREE.MathUtils.clamp((p - 0.12) / 0.72, 0, 1);
      const tuckP = p > 0.84 ? THREE.MathUtils.clamp((p - 0.84) / 0.16, 0, 1) : 0;
      const pressWave = tuckP > 0 ? Math.sin(tuckP * Math.PI) : 0;
      const pulse = Math.sin(wrapP * Math.PI * 5.2) * 0.006 - pressWave * 0.008;
      this.healLimbPivot.position.set(limbX, limbY + pulse, limbZ);
      this.healLimbPivot.rotation.set(
        (isLeg ? -0.26 : this.healZone === 'torso' ? -0.45 : 0.16) + this.crouchAlpha * 0.08,
        sideSign * -0.42,
        sideSign * 0.2 + this.crouchAlpha * 0.05
      );

      this.healInjector.visible = false;
      this.healBandageRoll.visible = tuckP <= 0.05;
      const angle = wrapP * Math.PI * 5.2;
      const orbitR = this.healZone === 'torso' ? 0.112 : isLeg ? 0.086 : 0.074;
      const travelZ = -0.1 + wrapP * 0.19;
      const rollX = limbX + Math.cos(angle) * orbitR;
      const rollY = limbY + pulse + Math.sin(angle) * orbitR;
      const rollZ = limbZ + travelZ;
      this.healBandageRoll.position.set(rollX, rollY, rollZ);
      this.healBandageRoll.rotation.set(Math.sin(angle) * 0.3, 0, angle + Math.PI / 2);

      this.healRightArm.position.set(
        tuckP > 0.05 ? limbX + 0.045 : rollX + 0.05,
        tuckP > 0.05 ? limbY + 0.045 - pressWave * 0.02 : rollY - 0.03,
        tuckP > 0.05 ? limbZ + 0.04 : rollZ + 0.08
      );
      this.healRightArm.rotation.set(0.24, 0.42, -0.35);

      const baseScaleX = this.healZone === 'torso' ? 1.65 : isLeg ? 1.22 : 1;
      const baseScaleY = this.healZone === 'torso' ? 1.35 : isLeg ? 1.22 : 1;
      for (let i = 0; i < this.healWrapRings.length; i++) {
        const threshold = (i + 0.15) / this.healWrapRings.length;
        const localP = THREE.MathUtils.clamp((wrapP - threshold) / 0.14, 0, 1);
        const ring = this.healWrapRings[i];
        if (localP > 0) {
          ring.visible = true;
          const cinch = 1 + (1 - localP) * 0.24 - pressWave * 0.03;
          ring.scale.set(baseScaleX * cinch, baseScaleY * cinch, 1);
        } else {
          ring.visible = false;
        }
      }

      if (this.healTimer <= 0) {
        this.healGroup.visible = false;
      }
    }

    this.tmpBasePos.lerpVectors(model.hipPos, model.adsPos, this.adsAlpha);
    const baseX =
      this.tmpBasePos.x +
      bobX -
      this.slideAlpha * 0.055 -
      this.crouchAlpha * 0.012 * (1 - this.adsAlpha);
    const baseY =
      this.tmpBasePos.y +
      bobY +
      this.switchDrop +
      healDropY +
      this.airOffsetY +
      this.landDipY -
      this.slideAlpha * 0.045 -
      this.crouchAlpha * 0.016 * (1 - this.adsAlpha);
    const baseZ = this.tmpBasePos.z + this.slideAlpha * 0.02;

    this.rightArmPivot.position.set(
      baseX + inspectX + meleeX,
      baseY + inspectY + meleeY + reloadDropY,
      baseZ + this.recoilKickZ + inspectZ + meleeFwd
    );

    const targetPivotRotX =
      this.recoilKickPitch +
      reloadTiltX +
      inspectPitch +
      meleePitch +
      parryPitch -
      this.slideAlpha * 0.05 -
      (isMelee ? sprintAlpha * 0.22 : 0);
    const targetPivotRotZ =
      reloadTiltZ +
      inspectRoll +
      meleeRoll +
      parryRoll +
      sniperTiltZ +
      bobRoll -
      sprintAlpha * (isMelee ? 0.38 : 0.2) +
      this.slideAlpha * 0.44 +
      this.crouchAlpha * 0.085 * (1 - this.adsAlpha);

    this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, targetPivotRotX, 22, dt);
    this.rightArmPivot.rotation.y = sprintYaw;
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, targetPivotRotZ, 20, dt);

    if (hasWeaponLocalLeftTarget) {
      // Weapon-local palm socket + palm orientation in rightArmPivot space, with hinged wrist-to-shoulder forearm
      this.ikTargetLocal.set(leftLocalX, leftLocalY, leftLocalZ);
      this.ikEuler.copy(this.rightArmPivot.rotation);
      this.ikQuat.setFromEuler(this.ikEuler);
      this.ikTargetWorld
        .copy(this.ikTargetLocal)
        .applyQuaternion(this.ikQuat)
        .add(this.rightArmPivot.position);

      this.handLocalEuler.set(leftHandPitch, leftHandYaw, leftHandRoll);
      this.handLocalQuat.setFromEuler(this.handLocalEuler);
      this.ikQuat.multiply(this.handLocalQuat);

      const ikRate = this.inspectTimer > 0 || this.isReloading ? 26 : 34;
      this.leftArmPivot.position.x = THREE.MathUtils.damp(this.leftArmPivot.position.x, this.ikTargetWorld.x, ikRate, dt);
      this.leftArmPivot.position.y = THREE.MathUtils.damp(this.leftArmPivot.position.y, this.ikTargetWorld.y, ikRate, dt);
      this.leftArmPivot.position.z = THREE.MathUtils.damp(this.leftArmPivot.position.z, this.ikTargetWorld.z, ikRate, dt);

      const slerpAlpha = 1 - Math.exp(-ikRate * dt);
      this.leftArmPivot.quaternion.slerp(this.ikQuat, slerpAlpha);
      this.ikEuler.setFromQuaternion(this.leftArmPivot.quaternion, 'XYZ');
      this.leftPivotEuler.set(this.ikEuler.x, this.ikEuler.y, this.ikEuler.z);

      this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
      this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
      if (this.isReloading) {
        leftFingerCurl = 0.58;
      } else if (!isMelee && this.inspectTimer > 0) {
        leftFingerCurl =
          this.activeWeapon === 'sniper' || this.activeWeapon === 'smg'
            ? 0.34
            : 0.62;
      }
      this.applyHandFingers(
        this.rightHandRig,
        rightFingerCurl,
        rightIndexExtend,
        dt,
        rightPinkyCurl,
        rightSpreadBias
      );
      this.applyHandFingers(
        this.leftHandRig,
        leftFingerCurl,
        leftIndexExtend,
        dt,
        leftFingerCurl,
        leftSpreadBias
      );
      return;
    }

    // Independent Left Arm Pivot update (Dual Berettas / Melee offhand guard stance)
    const parryGrip = isMelee ? this.adsAlpha : 0;
    const isTwoHandMelee =
      this.activeWeapon === 'knife' || this.activeWeapon === 'axe';
    const leftTargetX = isDuals
      ? leftPivotTargetX
      : isMelee
        ? -0.24 + parryGrip * (isTwoHandMelee ? 0.21 : 0.12)
        : 0;
    const leftTargetY = isDuals
      ? leftPivotTargetY
      : isMelee
        ? -0.055 + parryGrip * (isTwoHandMelee ? 0.015 : 0.045)
        : 0;
    const leftTargetZ = isDuals
      ? leftPivotTargetZ
      : isMelee
        ? -0.02 + parryGrip * (isTwoHandMelee ? 0.065 : 0.045)
        : 0;

    if (isMelee && this.inspectTimer <= 0 && parryGrip > 0.08) {
      leftFingerCurl = THREE.MathUtils.lerp(
        0.38,
        isTwoHandMelee ? 0.94 : 0.62,
        parryGrip
      );
      leftSpreadBias = THREE.MathUtils.lerp(0.08, 0, parryGrip);
    }

    this.leftPivotOffset.x = THREE.MathUtils.damp(this.leftPivotOffset.x, leftTargetX, 18, dt);
    this.leftPivotOffset.y = THREE.MathUtils.damp(this.leftPivotOffset.y, leftTargetY, 18, dt);
    this.leftPivotOffset.z = THREE.MathUtils.damp(this.leftPivotOffset.z, leftTargetZ, 18, dt);

    let targetLeftRotX: number;
    let targetLeftRotY: number;
    let targetLeftRotZ: number;
    let leftRotDamp = 18;
    if (this.inspectTimer > 0) {
      targetLeftRotX = inspectLeftPitch - (isMelee ? sprintAlpha * 0.1 : 0);
      targetLeftRotY = inspectLeftYaw + sprintAlpha * 0.18;
      targetLeftRotZ = inspectLeftRoll + bobRoll * 0.6;
    } else if (isDuals) {
      targetLeftRotX = this.leftKickPitch + reloadTiltX * 0.85 - this.slideAlpha * 0.05;
      targetLeftRotY = -sprintAlpha * 0.24 - reloadTiltY * 0.65;
      targetLeftRotZ = bobRoll - reloadTiltZ * 0.75 + sprintAlpha * 0.18 + this.slideAlpha * 0.36;
      leftRotDamp = 22;
    } else {
      targetLeftRotX = model.leftIdleRot.x + parryGrip * (isTwoHandMelee ? -0.36 : 0.16) - sprintAlpha * 0.14;
      targetLeftRotY = model.leftIdleRot.y - parryGrip * 0.12 + sprintAlpha * 0.24;
      targetLeftRotZ = model.leftIdleRot.z - parryGrip * (isTwoHandMelee ? -0.18 : 0.32) + bobRoll - sprintAlpha * 0.24 + this.slideAlpha * 0.32;
    }

    this.leftPivotEuler.x = THREE.MathUtils.damp(this.leftPivotEuler.x, targetLeftRotX, leftRotDamp, dt);
    this.leftPivotEuler.y = THREE.MathUtils.damp(this.leftPivotEuler.y, targetLeftRotY, leftRotDamp, dt);
    this.leftPivotEuler.z = THREE.MathUtils.damp(this.leftPivotEuler.z, targetLeftRotZ, leftRotDamp, dt);

    const dualLeftAnchorX = isDuals
      ? -this.tmpBasePos.x +
        bobX -
        this.slideAlpha * 0.055 +
        this.crouchAlpha * 0.012 * (1 - this.adsAlpha)
      : baseX;
    this.leftArmPivot.position.set(
      dualLeftAnchorX + this.leftPivotOffset.x + (isDuals ? leftArmOffsetX * 0.45 : 0),
      baseY + this.leftPivotOffset.y + (isDuals ? reloadDropY + leftArmOffsetY * 0.45 : 0),
      baseZ + this.leftPivotOffset.z + (isDuals ? this.leftKickZ + leftArmOffsetZ * 0.45 : 0)
    );
    this.leftArmPivot.rotation.set(this.leftPivotEuler.x, this.leftPivotEuler.y, this.leftPivotEuler.z);

    this.solveForearmPivot(this.leftArmPivot, this.leftArm, this.leftForearmPivot, this.ikShoulder, this.ikUp);
    this.solveForearmPivot(this.rightArmPivot, this.rightArm, this.rightForearmPivot, this.ikRightShoulder, this.ikRightUp);
    this.applyHandFingers(
      this.rightHandRig,
      rightFingerCurl,
      rightIndexExtend,
      dt,
      rightPinkyCurl,
      rightSpreadBias
    );
    this.applyHandFingers(
      this.leftHandRig,
      leftFingerCurl,
      leftIndexExtend,
      dt,
      leftFingerCurl,
      leftSpreadBias
    );
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }
}
