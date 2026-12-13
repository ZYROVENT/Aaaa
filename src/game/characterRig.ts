import * as THREE from 'three';
import {
  COSMETIC_SUITS,
  CosmeticLoadout,
  CriminalPhase,
  DEFAULT_COSMETICS,
  EnemyArchetype,
  BeardId,
  FaceId,
  GlassesId,
  HairId,
  HelmetCosmeticId,
  MaskId,
  PantsCosmeticId,
  ShirtCosmeticId,
  TeamId,
} from './types';
import { TextureBank } from './textures';

export type RigAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'strafe'
  | 'crouch'
  | 'crouch_walk'
  | 'slide'
  | 'jump'
  | 'aim_fire'
  | 'reload'
  | 'inspect'
  | 'melee_swing'
  | 'medkit_heal'
  | 'windup'
  | 'throw_grenade'
  | 'plant'
  | 'defuse'
  | 'safe_crack'
  | 'moto_mount'
  | 'moto_ride'
  | 'moto_dismount'
  | 'moto_passenger'
  | 'moto_driveby'
  | 'car_mount'
  | 'car_ride'
  | 'car_dismount'
  | 'car_passenger'
  | 'car_driveby'
  | 'plane_mount'
  | 'plane_ride'
  | 'plane_dismount'
  | 'ragdoll'
  | 'dead';

export interface VehicleRigPose {
  progress: number;
  steer: number;
  pitch: number;
  speedRatio: number;
  side: -1 | 1;
  dialAngle?: number;
  seatIndex?: number;
  aimYawOffset?: number;
}

export type BotWeaponSlot = 'primary' | 'secondary' | 'melee';

export type DeathVariant =
  | 'headshot_back'
  | 'crumple_knees'
  | 'spin_collapse'
  | 'launch_ragdoll'
  | 'tnt_ragdoll';

export interface CharacterBones {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  weaponMount: THREE.Group;
  muzzleFlash: THREE.Mesh;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  muzzlePoint: THREE.Object3D;
  visorMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
}

function cssHexToNumber(value: string | undefined, fallback: number): number {
  if (typeof value !== 'string') return fallback;
  const clean = value.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return parseInt(clean, 16);
}

function shadeHex(hex: string, amount: number): string {
  const base = cssHexToNumber(hex, 0x38bdf8);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((base >> 16) & 255) * (1 + amount));
  const g = clamp(((base >> 8) & 255) * (1 + amount));
  const b = clamp((base & 255) * (1 + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Textura de la camiseta: aquí vive el diseño (lisa, rayas, camuflaje, etc.) */
function createPantsTexture(pants: PantsCosmeticId, color: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const dark = shadeHex(color, -0.32);
  const light = shadeHex(color, 0.28);

  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);

    if (pants === 'cargo') {
      // Bolsillos cargo y refuerzo de rodilla
      ctx.fillStyle = dark;
      ctx.fillRect(12, 58, 34, 46);
      ctx.fillRect(82, 58, 34, 46);
      ctx.fillStyle = light;
      ctx.fillRect(12, 58, 34, 5);
      ctx.fillRect(82, 58, 34, 5);
      ctx.fillStyle = dark;
      ctx.fillRect(0, 108, size, 14);
    } else if (pants === 'jeans') {
      // Denim: trama y costuras
      for (let i = 0; i < 220; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? dark : light;
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
      ctx.fillStyle = light;
      ctx.fillRect(62, 0, 3, size);
      ctx.fillRect(0, 20, size, 2);
    } else if (pants === 'sweatpants') {
      // Franja lateral y puños
      ctx.fillStyle = light;
      ctx.fillRect(8, 0, 10, size);
      ctx.fillRect(size - 18, 0, 10, size);
      ctx.fillStyle = dark;
      ctx.fillRect(0, 112, size, 16);
    } else {
      // Táctico: costuras y refuerzo
      ctx.fillStyle = dark;
      ctx.fillRect(0, 96, size, 8);
      ctx.fillStyle = light;
      ctx.fillRect(0, 100, size, 2);
      ctx.fillRect(60, 0, 2, size);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createShirtTexture(shirt: ShirtCosmeticId, color: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const dark = shadeHex(color, -0.45);
  const light = shadeHex(color, 0.38);
  const ink = '#0f1724';

  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);

    switch (shirt) {
      case 'stripes':
        ctx.fillStyle = dark;
        for (let y = 0; y < size; y += 24) ctx.fillRect(0, y, size, 12);
        break;
      case 'camo':
        for (let i = 0; i < 34; i += 1) {
          ctx.fillStyle = i % 3 === 0 ? dark : i % 3 === 1 ? light : shadeHex(color, -0.2);
          const x = (i * 37) % size;
          const y = (i * 53) % size;
          ctx.beginPath();
          ctx.ellipse(x, y, 9 + (i % 5), 6 + (i % 4), (i % 7) * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'punk':
        ctx.fillStyle = ink;
        for (let i = 0; i < 6; i += 1) {
          ctx.fillRect(10 + i * 20, 18, 10, 10);
          ctx.fillRect(20 + i * 15, 92, 8, 8);
        }
        ctx.strokeStyle = light;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 62);
        ctx.lineTo(size, 74);
        ctx.stroke();
        break;
      case 'number':
        ctx.fillStyle = light;
        ctx.font = 'bold 54px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('07', size / 2, size / 2);
        break;
      case 'checker':
        for (let y = 0; y < size; y += 32) {
          for (let x = 0; x < size; x += 32) {
            ctx.fillStyle = ((x / 32 + y / 32) | 0) % 2 === 0 ? dark : light;
            ctx.fillRect(x, y, 32, 32);
          }
        }
        break;
      case 'plaid':
        ctx.fillStyle = dark;
        for (let x = 0; x < size; x += 32) ctx.fillRect(x, 0, 16, size);
        for (let y = 0; y < size; y += 32) ctx.fillRect(0, y, size, 16);
        ctx.strokeStyle = light;
        ctx.lineWidth = 2;
        for (let i = 0; i <= size; i += 32) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, size);
          ctx.moveTo(0, i);
          ctx.lineTo(size, i);
          ctx.stroke();
        }
        break;
      case 'hazard':
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, size, size);
        ctx.save();
        ctx.translate(0, 0);
        ctx.rotate(-0.6);
        ctx.fillStyle = '#111827';
        for (let i = -size; i < size * 2; i += 32) ctx.fillRect(i, -size, 16, size * 3);
        ctx.restore();
        break;
      case 'tie':
        ctx.fillStyle = light;
        ctx.fillRect(56, 0, 16, 18);
        ctx.beginPath();
        ctx.moveTo(56, 18);
        ctx.lineTo(72, 18);
        ctx.lineTo(80, 96);
        ctx.lineTo(64, 118);
        ctx.lineTo(48, 96);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.fillRect(56, 40, 16, 8);
        break;
      case 'skull':
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(size / 2, size / 2 - 6, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(size / 2 - 16, size / 2 + 18, 32, 14);
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(size / 2 - 9, size / 2 - 8, 6, 0, Math.PI * 2);
        ctx.arc(size / 2 + 9, size / 2 - 8, 6, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'gradient':
        ctx.clearRect(0, 0, size, size);
        const grad = ctx.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, light);
        grad.addColorStop(0.55, color);
        grad.addColorStop(1, dark);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        break;
      case 'jungle':
        ctx.fillStyle = '#2f4f2a';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 42; i += 1) {
          ctx.fillStyle = ['#1f3d1c', '#4b6b2f', '#6b8e3a', '#3a5226'][i % 4];
          ctx.beginPath();
          ctx.ellipse((i * 61) % size, (i * 29) % size, 11, 5, i * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'retro':
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, size, 22);
        ctx.fillRect(0, size - 22, size, 22);
        ctx.fillStyle = light;
        ctx.fillRect(0, 30, size, 6);
        ctx.fillRect(0, size - 36, size, 6);
        break;
      default:
        ctx.fillStyle = shadeHex(color, -0.08);
        for (let i = 0; i < 220; i += 1) {
          ctx.fillRect((i * 13) % size, (i * 47) % size, 2, 2);
        }
        break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class CharacterRig {
  public readonly group: THREE.Group;
  public readonly bones: CharacterBones;
  public readonly hitMeshes: THREE.Mesh[] = [];
  public readonly archetype: EnemyArchetype;
  public readonly team: TeamId;
  public readonly scaleFactor: number;

  private readonly botId: number;
  private readonly castShadows: boolean;
  private animTime = Math.random() * 10;
  private staggerPitch = 0;
  private staggerYaw = 0;
  private headSnap = 0;
  private fireRecoil = 0;
  private flashTimer = 0;
  private landingSquash = 0;
  private reloadTimer = 0;
  private meleeSwingTimer = 0;
  private inspectTimer = 0;
  private inspectVariant: 'karambit' | 'butterfly' | 'knife' | 'rifle' = 'rifle';
  private grenadeThrowTimer = 0;
  private deathTimer = 0;
  private deathVariant: DeathVariant = 'crumple_knees';
  private deathRollDir = Math.random() > 0.5 ? 1 : -1;
  private deathSpinRateX = 7.5;
  private deathSpinRateZ = 5.2;
  private deathLimbSeed = Math.random();
  private hitFlashTimer = 0;

  private armorMat: THREE.MeshStandardMaterial;
  private vestMat: THREE.MeshStandardMaterial;
  private shirtMat: THREE.MeshStandardMaterial;
  private shirtTex: THREE.CanvasTexture | null = null;
  private pantsTex: THREE.CanvasTexture | null = null;
  private glassesGroup = new THREE.Group();
  private lensMat: THREE.MeshStandardMaterial;
  private frameMat: THREE.MeshStandardMaterial;
  private blackMat: THREE.MeshStandardMaterial;
  private abdomenMesh: THREE.Mesh | null = null;
  private faceCanvas!: HTMLCanvasElement;
  private faceTex!: THREE.CanvasTexture;
  private faceMesh!: THREE.Mesh;
  private faceMat!: THREE.MeshBasicMaterial;
  private faceId: FaceId = 'classic';
  private faceExpr = 'idle';
  private blinkTimer = 3.4;
  private blinkHold = 0;
  private hurtTimer = 0;
  private fireTimer = 0;
  private deadFace = false;
  private maskId: MaskId = 'none';
  private beardId: BeardId = 'none';
  private pantsMat: THREE.MeshStandardMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private skinMat: THREE.MeshStandardMaterial;
  private handMeshes: THREE.Mesh[] = [];
  private gearMeshes: THREE.Object3D[] = [];
  /** Piezas que se ponen la piel al llevar ropa casual (antebrazo, muslo, espinilla) */
  private skinBodyMeshes: THREE.Mesh[] = [];
  private beltMeshes: THREE.Mesh[] = [];
  private shoulderCapMeshes: THREE.Mesh[] = [];
  private torsoBaseMesh: THREE.Mesh | null = null;
  private pelvisBaseMesh: THREE.Mesh | null = null;
  /** Prendas que solo existen en el cuerpo casual (short y bíceps al aire) */
  private casualOnlyMeshes: THREE.Mesh[] = [];
  private plateMat: THREE.MeshStandardMaterial;
  private undersuitMat: THREE.MeshStandardMaterial;
  private trimMat: THREE.MeshStandardMaterial;
  private headgearGroup = new THREE.Group();
  private hairGroup = new THREE.Group();
  private hairMat: THREE.MeshStandardMaterial;
  private currentHelmet: HelmetCosmeticId = 'tactical';
  private currentHair: HairId = 'none';
  private weaponMag: THREE.Mesh;
  private primaryGroup: THREE.Group;
  private slungPrimaryMount: THREE.Group;
  private pistolGroup: THREE.Group;
  private hipHolsterMount: THREE.Group;
  private meleeGroup: THREE.Group;
  private sheathMount: THREE.Group;
  private rightHandMount: THREE.Group;
  private handGrenadeGroup: THREE.Group;
  private leftHandProbeGroup: THREE.Group;
  private rightDefusePliersGroup: THREE.Group;
  private medkitGroup: THREE.Group;
  private pistolMuzzlePoint: THREE.Object3D;
  private pistolMuzzleFlash: THREE.Mesh;
  private activeSlot: BotWeaponSlot = 'primary';
  private carriedFlagGroup: THREE.Group;
  private carriedFlagBanner: THREE.Group;
  private carriedFlagClothMat: THREE.MeshStandardMaterial;
  private carriedC4Group: THREE.Group;
  private c4LedMat: THREE.MeshBasicMaterial;
  private c4ScreenMat: THREE.MeshBasicMaterial;
  private baseVisorHex: number;

  constructor(
    botId: number,
    archetype: EnemyArchetype,
    team: TeamId,
    textures: TextureBank,
    castShadows: boolean,
    cosmetics?: CosmeticLoadout
  ) {
    this.botId = botId;
    this.archetype = archetype;
    this.team = team;
    this.castShadows = castShadows;
    this.scaleFactor = archetype === 'juggernaut' ? 1.16 : 1.04;

    // El traje se aplica a los dos bandos: sirve tanto para los cosméticos
    // exclusivos de policía como para los exclusivos de malandros.
    const suitCosmetic =
      COSMETIC_SUITS[(cosmetics ?? DEFAULT_COSMETICS).suit] ?? COSMETIC_SUITS[DEFAULT_COSMETICS.suit];
    const palette = {
      armor: suitCosmetic.armorHex,
      vest: suitCosmetic.vestHex,
      plate: suitCosmetic.plateHex,
      trim: suitCosmetic.trimHex,
      visor: suitCosmetic.visorHex,
      undersuit: 0x1c1917,
      skin: team === 'ct' ? 0xd9a882 : 0xd4a07a,
    };

    this.baseVisorHex = palette.visor;

    this.armorMat = new THREE.MeshStandardMaterial({
      color: palette.armor,
      map: textures.voxelArmorAlbedo,
      metalness: 0.35,
      roughness: 0.55,
    });

    this.vestMat = new THREE.MeshStandardMaterial({
      color: palette.vest,
      map: textures.voxelClothAlbedo,
      metalness: 0.22,
      roughness: 0.72,
    });
    // La camiseta pinta el torso del personaje con el color elegido
    this.vestMat.color.setHex(
      cssHexToNumber((cosmetics ?? DEFAULT_COSMETICS).shirtColor, palette.vest)
    );
    const vestMat = this.vestMat;

    // Camiseta: material propio con la textura del diseño elegido
    this.shirtTex = createShirtTexture(
      (cosmetics ?? DEFAULT_COSMETICS).shirt,
      (cosmetics ?? DEFAULT_COSMETICS).shirtColor
    );
    this.shirtMat = new THREE.MeshStandardMaterial({
      map: this.shirtTex,
      color: 0xffffff,
      metalness: 0.05,
      roughness: 0.88,
    });
    const shirtMat = this.shirtMat;

    this.plateMat = new THREE.MeshStandardMaterial({
      color: palette.plate,
      map: textures.voxelArmorAlbedo,
      metalness: 0.45,
      roughness: 0.46,
    });
    const plateMat = this.plateMat;

    this.undersuitMat = new THREE.MeshStandardMaterial({
      color: palette.undersuit,
      map: textures.voxelClothAlbedo,
      metalness: 0.1,
      roughness: 0.85,
    });
    const undersuitMat = this.undersuitMat;

    const skinMat = new THREE.MeshStandardMaterial({
      color: palette.skin,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.skinMat = skinMat;

    // Pantalón y guantes del inventario
    this.pantsMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      map: textures.voxelClothAlbedo,
      metalness: 0.08,
      roughness: 0.9,
    });
    const pantsMat = this.pantsMat;

    this.gloveMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.15,
      roughness: 0.7,
    });
    const gloveMat = this.gloveMat;

    this.hairMat = new THREE.MeshStandardMaterial({
      color: cssHexToNumber((cosmetics ?? DEFAULT_COSMETICS).hairColor, 0x2b2118),
      metalness: 0.05,
      roughness: 0.85,
    });

    // Negro plano para la barriga/caderas del cuerpo casual
    this.blackMat = new THREE.MeshStandardMaterial({
      color: 0x0a0c10,
      metalness: 0.05,
      roughness: 0.92,
    });

    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x232a34,
      metalness: 0.82,
      roughness: 0.28,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodGrain,
      roughness: 0.65,
      metalness: 0.06,
    });

    this.trimMat = new THREE.MeshStandardMaterial({
      color: palette.trim,
      metalness: 0.38,
      roughness: 0.4,
    });
    const trimMat = this.trimMat;

    const visorMat = new THREE.MeshStandardMaterial({
      color: palette.visor,
      emissive: palette.visor,
      emissiveIntensity: 1.85,
      metalness: 0.2,
      roughness: 0.16,
    });

    const coreMat = new THREE.MeshStandardMaterial({
      color: palette.visor,
      emissive: palette.visor,
      emissiveIntensity: 1.3,
      metalness: 0.25,
      roughness: 0.2,
    });

    const root = new THREE.Group();
    root.scale.setScalar(this.scaleFactor);

    const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    root.add(contactShadow);

    const registerHit = (mesh: THREE.Mesh, zone: 'head' | 'body') => {
      mesh.userData.botId = botId;
      mesh.userData.hitZone = zone;
      mesh.castShadow = castShadows;
      mesh.receiveShadow = true;
      this.hitMeshes.push(mesh);
      return mesh;
    };

    // CUBIC PELVIS
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.94, 0);
    root.add(pelvis);

    this.pelvisBaseMesh = registerHit(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.26), undersuitMat),
      'body'
    );
    pelvis.add(this.pelvisBaseMesh);
    const beltPlate = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.29), this.armorMat), 'body');
    beltPlate.position.y = 0.04;
    pelvis.add(beltPlate);
    this.beltMeshes.push(beltPlate);

    [-1, 1].forEach((side) => {
      const pouch = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), trimMat), 'body');
      pouch.position.set(side * 0.25, -0.01, 0);
      pelvis.add(pouch);
      this.beltMeshes.push(pouch);
    });

    // SPINE -> CUBIC TORSO / CHEST
    const spine = new THREE.Group();
    spine.position.set(0, 0.1, 0);
    pelvis.add(spine);

    const abdomen = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.24), undersuitMat), 'body');
    abdomen.position.y = 0.1;
    spine.add(abdomen);
    this.abdomenMesh = abdomen;

    const chest = new THREE.Group();
    chest.position.set(0, 0.2, 0);
    spine.add(chest);

    // Base Shirt / Combat Torso underneath the Tactical Vest
    const torsoBase = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.37, 0.25), this.armorMat), 'body');
    torsoBase.position.set(0, 0.185, 0);
    chest.add(torsoBase);
    this.torsoBaseMesh = torsoBase;

    // Prominent 3D Kevlar Ballistic Plate Carrier Vest ("Chaleco Antibalas")
    const vestShell = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.33, 0.32), vestMat), 'body');
    vestShell.position.set(0, 0.17, 0);
    chest.add(vestShell);

    // Front & Rear Raised SAPI Ballistic Armor Plates
    const frontPlate = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.055), plateMat), 'body');
    frontPlate.position.set(0, 0.18, 0.165);
    const backPlate = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.055), plateMat), 'body');
    backPlate.position.set(0, 0.18, -0.165);
    chest.add(frontPlate, backPlate);

    // Camiseta visible: cuello y franja inferior por fuera del chaleco
    const shirtCollar = registerHit(
      new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.3), shirtMat),
      'body'
    );
    shirtCollar.position.set(0, 0.365, 0);
    chest.add(shirtCollar);

    const shirtHem = registerHit(
      new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.28), shirtMat),
      'body'
    );
    shirtHem.position.set(0, 0.012, 0);
    chest.add(shirtHem);

    // Vest Shoulder Straps + Ballistic Collar Guard
    [-1, 1].forEach((side) => {
      const strap = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.32), vestMat), 'body');
      strap.position.set(side * 0.15, 0.355, 0);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.04), trimMat);
      buckle.position.set(side * 0.15, 0.325, 0.165);
      const cummerbund = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.24), plateMat), 'body');
      cummerbund.position.set(side * 0.265, 0.13, 0);
      chest.add(strap, buckle, cummerbund);
    });

    const collarBack = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.09), vestMat), 'body');
    collarBack.position.set(0, 0.39, -0.11);
    const collarLeft = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), vestMat), 'body');
    collarLeft.position.set(-0.14, 0.385, -0.02);
    const collarRight = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), vestMat), 'body');
    collarRight.position.set(0.14, 0.385, -0.02);
    chest.add(collarBack, collarLeft, collarRight);

    if (archetype === 'juggernaut') {
      // Extra Heavy Ballistic Throat & Rib Guard for Juggernauts
      const throatPlate = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.06), plateMat), 'body');
      throatPlate.position.set(0, 0.365, 0.14);
      chest.add(throatPlate);
    }

    // 3 Front MOLLE Rifle Mag Pouches + Velcro Trim
    [-0.12, 0, 0.12].forEach((px) => {
      const magPouch = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.135, 0.065), vestMat), 'body');
      magPouch.position.set(px, 0.08, 0.195);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.072), trimMat);
      flap.position.set(px, 0.125, 0.195);
      chest.add(magPouch, flap);
    });

    // Chest Tactical Radio + Whip Antenna + Team Emblem Patch
    const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.05), gunmetalMat);
    radioBox.position.set(-0.17, 0.26, 0.185);
    const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.15, 0.015), gunmetalMat);
    antenna.position.set(-0.19, 0.38, 0.185);
    const vestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.025), trimMat);
    vestStripe.position.set(0, 0.28, 0.192);
    const chestBadge = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), coreMat), 'body');
    chestBadge.position.set(0.06, 0.22, 0.192);

    // Tactical Rear Hydration / Field Pack
    const pack = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.29, 0.12), vestMat), 'body');
    pack.position.set(0, 0.19, -0.22);
    const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.02), trimMat);
    packTrim.position.set(0, 0.27, -0.285);
    chest.add(radioBox, antenna, vestStripe, chestBadge, pack, packTrim);

    // Carried CTF Flag Mount on Back (Hidden unless carrying enemy flag!)
    this.carriedFlagClothMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.1,
      roughness: 0.4,
    });
    this.carriedFlagGroup = new THREE.Group();
    this.carriedFlagGroup.position.set(0, 0.3, -0.24);
    this.carriedFlagGroup.rotation.x = -0.22;
    this.carriedFlagGroup.visible = false;

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.55, 0.05), gunmetalMat);
    pole.position.y = 0.72;
    this.carriedFlagBanner = new THREE.Group();
    this.carriedFlagBanner.position.set(0, 1.24, -0.03);
    const bannerA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.48), this.carriedFlagClothMat);
    bannerA.position.z = -0.24;
    const bannerB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.32), this.carriedFlagClothMat);
    bannerB.position.set(0.03, -0.03, -0.58);
    this.carriedFlagBanner.add(bannerA, bannerB);
    this.carriedFlagGroup.add(pole, this.carriedFlagBanner);
    chest.add(this.carriedFlagGroup);

    // Carried C4 Explosive Pack on Back (Bomb Mode T Carrier)
    this.carriedC4Group = new THREE.Group();
    this.carriedC4Group.position.set(0, 0.2, -0.31);
    this.carriedC4Group.visible = false;
    const c4Body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.1), gunmetalMat);
    const c4Pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.115), undersuitMat);
    c4Pack.position.set(0, -0.06, 0);
    this.c4ScreenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const c4Screen = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.025), this.c4ScreenMat);
    c4Screen.position.set(-0.02, 0.065, -0.05);
    this.c4LedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const c4Led = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), this.c4LedMat);
    c4Led.position.set(0.075, 0.08, -0.05);
    this.carriedC4Group.add(c4Body, c4Pack, c4Screen, c4Led);
    chest.add(this.carriedC4Group);

    // NECK & CUBIC VOXEL HEAD
    const neck = new THREE.Group();
    neck.position.set(0, 0.38, 0);
    chest.add(neck);

    const neckBlock = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), skinMat), 'head');
    neckBlock.position.y = 0.03;
    neck.add(neckBlock);

    const head = new THREE.Group();
    head.position.set(0, 0.07, 0);
    neck.add(head);

    const headCube = registerHit(
      new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skinMat),
      'head'
    );
    headCube.position.y = 0.18;
    head.add(headCube);

    // Lentes (se pueden quitar o cambiar de modelo)
    this.lensMat = visorMat;
    this.frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b222c,
      metalness: 0.6,
      roughness: 0.35,
    });
    head.add(this.glassesGroup);
    this.buildGlasses((cosmetics ?? DEFAULT_COSMETICS).glasses);

    // Rostro animado (expresiones + parpadeo)
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 192;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.faceTex,
      transparent: true,
      depthWrite: false,
    });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.345, 0.26), this.faceMat);
    // Delante del pasamontañas del casco, detras de los lentes
    this.faceMesh.position.set(0, 0.185, 0.207);
    this.faceMesh.visible = true;
    head.add(this.faceMesh);
    this.faceId = (cosmetics ?? DEFAULT_COSMETICS).face;
    this.paintFace();

    this.maskId = (cosmetics ?? DEFAULT_COSMETICS).mask ?? 'none';
    this.beardId = (cosmetics ?? DEFAULT_COSMETICS).beard ?? 'none';
    head.add(this.hairGroup);
    head.add(this.headgearGroup);
    this.buildHeadgear((cosmetics ?? DEFAULT_COSMETICS).helmet);
    this.buildHair((cosmetics ?? DEFAULT_COSMETICS).hair, (cosmetics ?? DEFAULT_COSMETICS).hairColor);

    // Piezas de equipo que se quitan con el chaleco (hombreras y protecciones)
    const gearParts: THREE.Object3D[] = [];

    // CUBIC ARTICULATED ARMS
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.33, 0.31, 0);
      chest.add(shoulder);

      const pauldron = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.2), this.armorMat), 'body');
      pauldron.position.set(side * 0.01, -0.02, 0);
      shoulder.add(pauldron);
      gearParts.push(pauldron);

      // Manga de la camiseta (aquí se ve el diseño y el color elegidos)
      const upperArm = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.25, 0.155), shirtMat), 'body');
      upperArm.position.y = -0.14;
      shoulder.add(upperArm);

      const sleeveCap = registerHit(
        new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.22), shirtMat),
        'body'
      );
      sleeveCap.position.set(side * 0.01, 0.07, 0);
      shoulder.add(sleeveCap);
      this.shoulderCapMeshes.push(sleeveCap);

      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      shoulder.add(elbow);

      // Brazo base: sigue existiendo aunque se quite la protección
      const forearmBase = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.23, 0.13), undersuitMat);
      forearmBase.position.y = -0.12;
      forearmBase.userData.clothedMat = undersuitMat;
      elbow.add(forearmBase);
      this.skinBodyMeshes.push(forearmBase);

      const forearm = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.15), this.armorMat), 'body');
      forearm.position.y = -0.12;
      elbow.add(forearm);
      gearParts.push(forearm);

      // Bíceps al aire en el cuerpo casual (debajo de la manga de la camiseta)
      const bicepSkin = new THREE.Mesh(new THREE.BoxGeometry(0.163, 0.15, 0.163), skinMat);
      bicepSkin.position.y = -0.2;
      bicepSkin.visible = false;
      shoulder.add(bicepSkin);
      this.casualOnlyMeshes.push(bicepSkin);

      // Guante (cambia de color o se quita para llevar la mano descubierta)
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.15), gloveMat);
      hand.position.set(0, -0.26, 0.01);
      elbow.add(hand);
      this.handMeshes.push(hand);

      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Hand mount on Right Forearm for Sidearm / Melee / Frag Grenade
    const rightHandMount = new THREE.Group();
    rightHandMount.position.set(0, -0.28, 0.06);
    rightArm.elbow.add(rightHandMount);
    this.rightHandMount = rightHandMount;

    // Frag Grenade in Right Hand (visible during throw_grenade animation)
    this.handGrenadeGroup = new THREE.Group();
    const fragBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.105, 0.085),
      new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.55, metalness: 0.25 })
    );
    const fragBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.024, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
    );
    fragBand.position.y = 0.018;
    const fragHead = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.055), gunmetalMat);
    fragHead.position.y = 0.068;
    this.handGrenadeGroup.add(fragBody, fragBand, fragHead);
    this.handGrenadeGroup.visible = false;
    rightHandMount.add(this.handGrenadeGroup);

    // Acoustic Stethoscope Probe in Left Hand (visible during safe_crack & defuse)
    this.leftHandProbeGroup = new THREE.Group();
    const probePuck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.072, 0.05, 12),
      gunmetalMat
    );
    probePuck.rotation.x = Math.PI / 2;
    const probeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.036, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    probeGlow.position.z = -0.025;
    this.leftHandProbeGroup.add(probePuck, probeGlow);
    this.leftHandProbeGroup.position.set(0, -0.28, 0.09);
    this.leftHandProbeGroup.visible = false;
    leftArm.elbow.add(this.leftHandProbeGroup);

    // EOD Wire Cutters in Right Hand (visible during defuse)
    this.rightDefusePliersGroup = new THREE.Group();
    const pGripA = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.025, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
    );
    pGripA.position.set(-0.014, 0, -0.02);
    pGripA.rotation.y = 0.14;
    const pGripB = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.025, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
    );
    pGripB.position.set(0.014, 0, -0.02);
    pGripB.rotation.y = -0.14;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.09), gunmetalMat);
    pHead.position.set(0, 0, 0.085);
    this.rightDefusePliersGroup.add(pGripA, pGripB, pHead);
    this.rightDefusePliersGroup.visible = false;
    rightHandMount.add(this.rightDefusePliersGroup);

    // Tactical Medkit Case in Left Hand (visible during medkit_heal)
    this.medkitGroup = new THREE.Group();
    const medBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.1 })
    );
    const medCrossMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const medCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.086), medCrossMat);
    const medCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.086), medCrossMat);
    this.medkitGroup.add(medBox, medCrossH, medCrossV);
    this.medkitGroup.position.set(0.02, -0.26, 0.12);
    this.medkitGroup.visible = false;
    leftArm.elbow.add(this.medkitGroup);

    // Back Sling Mount for Primary when bot swaps to Secondary or Melee
    this.slungPrimaryMount = new THREE.Group();
    this.slungPrimaryMount.position.set(0.04, 0.2, -0.26);
    this.slungPrimaryMount.rotation.set(0.28, 0.12, -0.68);
    chest.add(this.slungPrimaryMount);

    // FORWARD-MOUNTED CUBIC WEAPON ON CHEST
    const weaponMount = new THREE.Group();
    weaponMount.position.set(0.16, 0.17, 0.28);
    chest.add(weaponMount);

    const primaryGroup = new THREE.Group();
    weaponMount.add(primaryGroup);
    this.primaryGroup = primaryGroup;

    const muzzlePoint = new THREE.Object3D();
    const muzzleFlashGeo = new THREE.BoxGeometry(0.16, 0.16, 0.28);
    const muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffb733,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const muzzleFlash = new THREE.Mesh(muzzleFlashGeo, muzzleFlashMat);
    muzzleFlash.visible = false;

    let weaponMag: THREE.Mesh;
    if (archetype === 'juggernaut') {
      // Cubic Heavy AWP / LMG
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.7), trimMat);
      chassis.position.set(0, 0, 0.14);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.62), gunmetalMat);
      barrel.position.set(0, 0.03, 0.68);
      const scope = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.3), gunmetalMat);
      scope.position.set(0, 0.11, 0.18);
      weaponMag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.11), gunmetalMat);
      weaponMag.position.set(0, -0.11, 0.22);
      primaryGroup.add(chassis, barrel, scope, weaponMag);
      muzzlePoint.position.set(0, 0.03, 1.02);
      muzzleFlash.position.set(0, 0.03, 1.16);
    } else if (archetype === 'rusher') {
      // Cubic Vector-9 Tactical SMG
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.12, 0.34), gunmetalMat);
      receiver.position.set(0, 0, 0.14);
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.18), trimMat);
      shroud.position.set(0, 0.01, 0.36);
      const suppressor = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.18), gunmetalMat);
      suppressor.position.set(0, 0.015, 0.52);
      const holo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.048, 0.08), trimMat);
      holo.position.set(0, 0.082, 0.14);
      weaponMag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.22, 0.064), gunmetalMat);
      weaponMag.position.set(0, -0.14, 0.22);
      weaponMag.rotation.x = -0.12;
      primaryGroup.add(receiver, shroud, suppressor, holo, weaponMag);
      muzzlePoint.position.set(0, 0.015, 0.63);
      muzzleFlash.position.set(0, 0.015, 0.76);
    } else if (team === 't') {
      // Cubic CV-47 Voxel Rifle
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.125, 0.48), gunmetalMat);
      receiver.position.set(0, 0, 0.18);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), woodMat);
      stock.position.set(0, -0.02, -0.17);
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.095, 0.26), woodMat);
      handguard.position.set(0, 0.005, 0.45);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.42), gunmetalMat);
      barrel.position.set(0, 0.022, 0.68);
      weaponMag = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.19, 0.085), trimMat);
      weaponMag.position.set(0, -0.12, 0.28);
      weaponMag.rotation.x = 0.25;
      primaryGroup.add(receiver, stock, handguard, barrel, weaponMag);
      muzzlePoint.position.set(0, 0.022, 0.9);
      muzzleFlash.position.set(0, 0.022, 1.04);
    } else {
      // Cubic M4A1 Carbine
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.125, 0.46), gunmetalMat);
      receiver.position.set(0, 0, 0.16);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.125, 0.24), undersuitMat);
      stock.position.set(0, -0.015, -0.16);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.09, 0.28), gunmetalMat);
      rail.position.set(0, 0.01, 0.44);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.36), gunmetalMat);
      barrel.position.set(0, 0.02, 0.68);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.12), trimMat);
      optic.position.set(0, 0.09, 0.15);
      weaponMag = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.17, 0.08), gunmetalMat);
      weaponMag.position.set(0, -0.11, 0.24);
      weaponMag.rotation.x = 0.15;
      primaryGroup.add(receiver, stock, rail, barrel, optic, weaponMag);
      muzzlePoint.position.set(0, 0.02, 0.88);
      muzzleFlash.position.set(0, 0.02, 1.02);
    }
    primaryGroup.add(muzzlePoint, muzzleFlash);
    this.weaponMag = weaponMag;

    // Secondary Sidearm Pistol + Right Hip Holster
    this.hipHolsterMount = new THREE.Group();
    this.hipHolsterMount.position.set(0.24, -0.06, 0.02);
    this.hipHolsterMount.rotation.set(Math.PI * 0.45, 0, -0.14);
    pelvis.add(this.hipHolsterMount);

    this.pistolGroup = new THREE.Group();
    const pistolSlide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.055, 0.24), gunmetalMat);
    pistolSlide.position.set(0, 0.03, 0.09);
    const pistolFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.2), trimMat);
    pistolFrame.position.set(0, -0.005, 0.075);
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.06), undersuitMat);
    pistolGrip.position.set(0, -0.065, 0.01);
    pistolGrip.rotation.x = -0.18;
    this.pistolMuzzlePoint = new THREE.Object3D();
    this.pistolMuzzlePoint.position.set(0, 0.03, 0.23);
    this.pistolMuzzleFlash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.16), muzzleFlashMat);
    this.pistolMuzzleFlash.position.set(0, 0.03, 0.29);
    this.pistolMuzzleFlash.visible = false;
    this.pistolGroup.add(pistolSlide, pistolFrame, pistolGrip, this.pistolMuzzlePoint, this.pistolMuzzleFlash);
    this.hipHolsterMount.add(this.pistolGroup);

    // Melee Tactical Blade + Left Hip Sheath
    this.sheathMount = new THREE.Group();
    this.sheathMount.position.set(-0.24, -0.04, 0.06);
    this.sheathMount.rotation.set(Math.PI * 0.42, 0.18, 0.18);
    pelvis.add(this.sheathMount);

    this.meleeGroup = new THREE.Group();
    const bladeSteelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.18,
    });
    const meleeGrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.13), undersuitMat);
    const meleeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.07, 0.02), trimMat);
    meleeGuard.position.z = 0.07;
    const meleeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.23), bladeSteelMat);
    meleeBlade.position.set(0, 0.008, 0.19);
    this.meleeGroup.add(meleeGrip, meleeGuard, meleeBlade);
    this.sheathMount.add(this.meleeGroup);

    // CUBIC ARTICULATED LEGS
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.125, -0.05, 0);
      pelvis.add(hip);

      const thigh = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.18), pantsMat), 'body');
      thigh.position.y = -0.21;
      thigh.userData.clothedMat = pantsMat;
      hip.add(thigh);
      this.skinBodyMeshes.push(thigh);

      // Short del cuerpo casual (se oculta con el uniforme)
      const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), pantsMat);
      shorts.position.y = -0.16;
      shorts.visible = false;
      hip.add(shorts);
      this.casualOnlyMeshes.push(shorts);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);

      const kneePad = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.2), trimMat), 'body');
      kneePad.position.set(0, 0, 0.02);
      knee.add(kneePad);
      gearParts.push(kneePad);

      const shin = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), pantsMat), 'body');
      shin.position.y = -0.19;
      shin.userData.clothedMat = pantsMat;
      knee.add(shin);
      this.skinBodyMeshes.push(shin);

      const ankle = new THREE.Group();
      ankle.position.y = -0.39;
      knee.add(ankle);

      const bootBody = registerHit(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.25), undersuitMat), 'body');
      bootBody.position.set(0, -0.04, 0.03);
      ankle.add(bootBody);

      return { hip, knee, ankle };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.gearMeshes = gearParts;

    this.group = root;
    this.bones = {
      root,
      pelvis,
      spine,
      chest,
      neck,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      weaponMount,
      muzzleFlash,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: leftLeg.ankle,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: rightLeg.ankle,
      muzzlePoint,
      visorMat,
      coreMat,
      contactShadow,
    };
  }

  private buildHeadgear(helmetId: HelmetCosmeticId): void {
    this.currentHelmet = helmetId;
    // Clean up old headgear meshes & hit registrations
    while (this.headgearGroup.children.length > 0) {
      const child = this.headgearGroup.children[0] as THREE.Mesh;
      this.headgearGroup.remove(child);
      const idx = this.hitMeshes.indexOf(child);
      if (idx >= 0) this.hitMeshes.splice(idx, 1);
      if (child.geometry) child.geometry.dispose();
    }

    const addPart = (geo: THREE.BoxGeometry, mat: THREE.Material, x: number, y: number, z: number, rotZ = 0) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.z = rotZ;
      mesh.userData.botId = this.botId;
      mesh.userData.hitZone = 'head';
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.hitMeshes.push(mesh);
      this.headgearGroup.add(mesh);
      return mesh;
    };

    const isT = this.team === 't';

    // Ladrón con pasamontañas: piezas de tela alrededor de la cara
    if (isT && this.maskId === 'balaclava') {
      addPart(new THREE.BoxGeometry(0.38, 0.1, 0.38), this.undersuitMat, 0, 0.34, 0);
      addPart(new THREE.BoxGeometry(0.38, 0.1, 0.38), this.undersuitMat, 0, 0.06, 0);
      addPart(new THREE.BoxGeometry(0.05, 0.3, 0.38), this.undersuitMat, -0.19, 0.2, 0);
      addPart(new THREE.BoxGeometry(0.05, 0.3, 0.38), this.undersuitMat, 0.19, 0.2, 0);
    }

    if (helmetId === 'none') {
      // Sin gorro: se ve el pelo y los lentes
    } else if (helmetId === 'cap') {
      // Gorra de plato policial
      addPart(new THREE.BoxGeometry(0.4, 0.12, 0.4), this.armorMat, 0, 0.33, -0.01);
      addPart(new THREE.BoxGeometry(0.42, 0.035, 0.2), this.trimMat, 0, 0.3, 0.23);
      addPart(new THREE.BoxGeometry(0.07, 0.06, 0.03), this.bones.coreMat, 0, 0.34, 0.2);
    } else if (helmetId === 'beanie') {
      // Gorro de lana con dobladillo
      addPart(new THREE.BoxGeometry(0.4, 0.17, 0.4), this.trimMat, 0, 0.33, -0.01);
      addPart(new THREE.BoxGeometry(0.415, 0.055, 0.415), this.vestMat, 0, 0.26, -0.01);
    } else if (helmetId === 'bandana') {
      // Bandana anudada atrás
      addPart(new THREE.BoxGeometry(0.4, 0.09, 0.4), this.trimMat, 0, 0.31, 0);
      addPart(new THREE.BoxGeometry(0.1, 0.1, 0.08), this.trimMat, 0, 0.28, -0.22);
      addPart(new THREE.BoxGeometry(0.06, 0.17, 0.05), this.trimMat, 0.06, 0.17, -0.23);
    } else if (isT) {
      // Atracador con pasamontañas: gorro de lana encima
      addPart(new THREE.BoxGeometry(0.39, 0.1, 0.39), this.armorMat, 0, 0.35, -0.01);
      addPart(new THREE.BoxGeometry(0.4, 0.04, 0.4), this.trimMat, 0, 0.3, 0);
    } else if (helmetId === 'specops') {
      // Sleek Recon Hood + Dual Cyber Lenses
      addPart(new THREE.BoxGeometry(0.39, 0.16, 0.4), this.vestMat, 0, 0.31, -0.01);
      addPart(new THREE.BoxGeometry(0.07, 0.16, 0.16), this.plateMat, -0.2, 0.2, 0);
      addPart(new THREE.BoxGeometry(0.07, 0.16, 0.16), this.plateMat, 0.2, 0.2, 0);
      addPart(new THREE.BoxGeometry(0.11, 0.09, 0.08), this.bones.visorMat, -0.09, 0.22, 0.2);
      addPart(new THREE.BoxGeometry(0.11, 0.09, 0.08), this.bones.visorMat, 0.09, 0.22, 0.2);
      addPart(new THREE.BoxGeometry(0.37, 0.13, 0.2), this.undersuitMat, 0, 0.08, 0.1);
    } else if (helmetId === 'exo') {
      // Heavy Armored Exo-Crown + Mandible Guard
      addPart(new THREE.BoxGeometry(0.43, 0.2, 0.43), this.plateMat, 0, 0.31, -0.01);
      addPart(new THREE.BoxGeometry(0.14, 0.08, 0.45), this.trimMat, 0, 0.41, -0.01);
      addPart(new THREE.BoxGeometry(0.4, 0.14, 0.24), this.armorMat, 0, 0.08, 0.1);
      addPart(new THREE.BoxGeometry(0.16, 0.08, 0.07), this.trimMat, 0, 0.07, 0.21);
    } else if (helmetId === 'beret') {
      // Slanted Military Beret + Tactical Balaclava
      addPart(new THREE.BoxGeometry(0.41, 0.12, 0.4), this.trimMat, 0.03, 0.34, -0.01, -0.14);
      addPart(new THREE.BoxGeometry(0.09, 0.07, 0.04), this.bones.coreMat, -0.08, 0.34, 0.19);
      addPart(new THREE.BoxGeometry(0.37, 0.15, 0.37), this.undersuitMat, 0, 0.09, 0);
    } else {
      // Classic Tactical Ballistic Helmet + NVG Mount
      addPart(new THREE.BoxGeometry(0.41, 0.18, 0.41), this.armorMat, 0, 0.3, -0.01);
      addPart(new THREE.BoxGeometry(0.12, 0.07, 0.08), this.trimMat, 0, 0.31, 0.21);
      addPart(new THREE.BoxGeometry(0.37, 0.13, 0.18), this.undersuitMat, 0, 0.08, 0.11);
    }
    this.updateHairVisibility();
  }

  private buildGlasses(glasses: GlassesId): void {
    while (this.glassesGroup.children.length > 0) {
      const child = this.glassesGroup.children[0] as THREE.Mesh;
      this.glassesGroup.remove(child);
      const idx = this.hitMeshes.indexOf(child);
      if (idx >= 0) this.hitMeshes.splice(idx, 1);
      if (child.geometry) child.geometry.dispose();
    }
    if (glasses === 'none') return;

    const add = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.userData.botId = this.botId;
      mesh.userData.hitZone = 'head';
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.hitMeshes.push(mesh);
      this.glassesGroup.add(mesh);
    };

    if (glasses === 'goggles') {
      add(0.34, 0.1, 0.08, 0, 0.2, 0.17, this.lensMat);
      add(0.36, 0.035, 0.05, 0, 0.255, 0.155, this.frameMat);
      add(0.42, 0.045, 0.42, 0, 0.215, -0.01, this.frameMat);
    } else if (glasses === 'shades') {
      add(0.37, 0.085, 0.06, 0, 0.19, 0.185, this.lensMat);
      add(0.03, 0.03, 0.16, -0.19, 0.19, 0.11, this.frameMat);
      add(0.03, 0.03, 0.16, 0.19, 0.19, 0.11, this.frameMat);
    } else if (glasses === 'round') {
      add(0.12, 0.11, 0.06, -0.095, 0.19, 0.18, this.lensMat);
      add(0.12, 0.11, 0.06, 0.095, 0.19, 0.18, this.lensMat);
      add(0.07, 0.025, 0.04, 0, 0.19, 0.19, this.frameMat);
      add(0.02, 0.02, 0.16, -0.19, 0.19, 0.11, this.frameMat);
      add(0.02, 0.02, 0.16, 0.19, 0.19, 0.11, this.frameMat);
    }
  }

  private buildHair(hair: HairId, color: string): void {
    this.currentHair = hair;
    while (this.hairGroup.children.length > 0) {
      const child = this.hairGroup.children[0] as THREE.Mesh;
      this.hairGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
    this.hairMat.color.setHex(cssHexToNumber(color, 0x2b2118));
    this.hairMat.needsUpdate = true;

    const add = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.hairMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.hairGroup.add(mesh);
    };

    if (hair === 'buzz') {
      add(0.4, 0.045, 0.4, 0, 0.348, -0.005);
      add(0.42, 0.1, 0.03, 0, 0.3, -0.205);
      add(0.03, 0.09, 0.2, -0.203, 0.27, 0.02);
      add(0.03, 0.09, 0.2, 0.203, 0.27, 0.02);
    } else if (hair === 'short') {
      add(0.41, 0.1, 0.41, 0, 0.352, -0.01);
      add(0.41, 0.16, 0.07, 0, 0.28, -0.205);
      add(0.045, 0.14, 0.22, -0.198, 0.27, 0.01);
      add(0.045, 0.14, 0.22, 0.198, 0.27, 0.01);
      add(0.36, 0.05, 0.1, 0, 0.345, 0.16);
    } else if (hair === 'fade') {
      add(0.4, 0.09, 0.4, 0, 0.355, -0.01);
      add(0.405, 0.03, 0.4, 0, 0.3, -0.01);
      add(0.41, 0.14, 0.06, 0, 0.29, -0.2);
      add(0.02, 0.1, 0.18, -0.202, 0.25, 0.03);
      add(0.02, 0.1, 0.18, 0.202, 0.25, 0.03);
    } else if (hair === 'long') {
      add(0.41, 0.1, 0.41, 0, 0.352, -0.01);
      add(0.43, 0.36, 0.09, 0, 0.16, -0.205);
      add(0.08, 0.3, 0.22, -0.205, 0.2, 0.01);
      add(0.08, 0.3, 0.22, 0.205, 0.2, 0.01);
      add(0.36, 0.06, 0.1, 0, 0.35, 0.17);
    } else if (hair === 'mohawk') {
      add(0.09, 0.1, 0.3, 0, 0.4, -0.04);
      add(0.08, 0.14, 0.14, 0, 0.42, 0.0);
      add(0.07, 0.12, 0.12, 0, 0.41, 0.13);
    } else if (hair === 'bun') {
      add(0.4, 0.07, 0.4, 0, 0.362, -0.01);
      add(0.16, 0.16, 0.16, 0, 0.45, -0.09);
      add(0.19, 0.04, 0.05, 0, 0.39, -0.17);
      add(0.41, 0.12, 0.05, 0, 0.3, -0.2);
    } else if (hair === 'afro') {
      add(0.5, 0.24, 0.5, 0, 0.36, -0.01);
      add(0.46, 0.12, 0.46, 0, 0.47, -0.01);
      add(0.12, 0.2, 0.3, -0.24, 0.33, 0);
      add(0.12, 0.2, 0.3, 0.24, 0.33, 0);
      add(0.36, 0.16, 0.1, 0, 0.33, -0.24);
    } else if (hair === 'ponytail') {
      add(0.4, 0.09, 0.4, 0, 0.355, -0.01);
      add(0.41, 0.14, 0.06, 0, 0.29, -0.2);
      add(0.15, 0.1, 0.06, 0, 0.24, -0.22);
      add(0.13, 0.12, 0.3, 0, 0.12, -0.28);
      add(0.1, 0.1, 0.12, 0, 0.05, -0.3);
    }

    this.updateHairVisibility();
  }

  private updateHairVisibility(): void {
    const fullHelmet =
      this.currentHelmet === 'tactical' ||
      this.currentHelmet === 'specops' ||
      this.currentHelmet === 'exo';
    const coveredByMask = this.maskId === 'balaclava';
    this.hairGroup.visible = this.currentHair !== 'none' && !fullHelmet && !coveredByMask;
  }

  /** Dibuja el rostro segun el estilo elegido y la expresion actual */
  private paintFace(): void {
    const canvas = this.faceCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const ink = '#151b24';
    const brow = '#2f2118';
    const expr = this.faceExpr;
    const eyeY = H * 0.44;
    const eyeW = W * 0.16;
    const eyeH = expr === 'aim' || expr === 'fire' ? H * 0.07 : H * 0.15;
    const lx = W * 0.31;
    const rx = W * 0.69;

    const drawEye = (cx: number, closed: boolean, cross: boolean) => {
      if (cross) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 0.65, eyeY - eyeH * 0.55);
        ctx.lineTo(cx + eyeW * 0.65, eyeY + eyeH * 0.55);
        ctx.moveTo(cx + eyeW * 0.65, eyeY - eyeH * 0.55);
        ctx.lineTo(cx - eyeW * 0.65, eyeY + eyeH * 0.55);
        ctx.stroke();
        return;
      }
      if (closed) {
        ctx.fillStyle = ink;
        ctx.fillRect(cx - eyeW / 2, eyeY - 2, eyeW, 4);
        return;
      }
      ctx.fillStyle = '#f3f4f6';
      ctx.fillRect(cx - eyeW / 2, eyeY - eyeH / 2, eyeW, eyeH);
      ctx.fillStyle = ink;
      const pupilW = eyeW * 0.36;
      const pupilH = eyeH * 0.62;
      ctx.fillRect(cx - pupilW / 2, eyeY - pupilH / 2, pupilW, pupilH);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - pupilW / 2 + 2, eyeY - pupilH / 2 + 2, 4, 4);
    };

    const crossEyes = expr === 'dead' || expr === 'hurt';
    const closed = expr === 'blink';
    drawEye(lx, closed, crossEyes);
    drawEye(rx, closed, crossEyes);

    // Cejas segun la expresion
    const browY = eyeY - eyeH * 1.5;
    ctx.fillStyle = brow;
    if (expr === 'aim' || expr === 'fire' || this.faceId === 'stern') {
      const angle = expr === 'aim' || expr === 'fire' ? 0.22 : 0.12;
      ctx.save();
      ctx.translate(lx, browY);
      ctx.rotate(angle);
      ctx.fillRect(-eyeW * 0.6, -4, eyeW * 1.2, 8);
      ctx.restore();
      ctx.save();
      ctx.translate(rx, browY);
      ctx.rotate(-angle);
      ctx.fillRect(-eyeW * 0.6, -4, eyeW * 1.2, 8);
      ctx.restore();
    } else if (expr === 'hurt') {
      ctx.save();
      ctx.translate(lx, browY - 4);
      ctx.rotate(-0.28);
      ctx.fillRect(-eyeW * 0.6, -4, eyeW * 1.2, 8);
      ctx.restore();
      ctx.save();
      ctx.translate(rx, browY - 4);
      ctx.rotate(0.28);
      ctx.fillRect(-eyeW * 0.6, -4, eyeW * 1.2, 8);
      ctx.restore();
    } else {
      ctx.fillRect(lx - eyeW * 0.55, browY, eyeW * 1.1, 7);
      ctx.fillRect(rx - eyeW * 0.55, browY, eyeW * 1.1, 7);
    }

    // Boca
    const mouthY = H * 0.74;
    const mouthW = W * 0.2;
    ctx.fillStyle = ink;
    if (expr === 'fire' || expr === 'hurt' || expr === 'dead') {
      ctx.fillRect(W / 2 - mouthW / 2, mouthY - 12, mouthW, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(W / 2 - mouthW / 2 + 4, mouthY - 7, mouthW - 8, 7);
    } else if (expr === 'aim') {
      ctx.fillRect(W / 2 - mouthW / 2, mouthY, mouthW, 5);
    } else {
      ctx.fillRect(W / 2 - mouthW / 2, mouthY, mouthW, 5);
      ctx.fillRect(W / 2 - mouthW / 2, mouthY + 4, 6, 6);
      ctx.fillRect(W / 2 + mouthW / 2 - 6, mouthY + 4, 6, 6);
    }

    // Detalles del estilo de rostro
    if (this.faceId === 'scar') {
      ctx.strokeStyle = '#9f3b3b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(rx - eyeW * 0.3, eyeY - eyeH * 1.2);
      ctx.lineTo(rx + eyeW * 0.35, eyeY + eyeH * 1.3);
      ctx.stroke();
    } else if (this.faceId === 'freckles') {
      ctx.fillStyle = 'rgba(120,72,45,0.7)';
      [
        [lx - eyeW * 0.2, eyeY + eyeH],
        [lx + eyeW * 0.15, eyeY + eyeH * 1.3],
        [lx - eyeW * 0.45, eyeY + eyeH * 1.4],
        [rx + eyeW * 0.2, eyeY + eyeH],
        [rx - eyeW * 0.15, eyeY + eyeH * 1.3],
        [rx + eyeW * 0.45, eyeY + eyeH * 1.4],
      ].forEach(([x, y]) => ctx.fillRect(x, y, 5, 5));
    }

    // Barba
    if (this.beardId !== 'none' && this.maskId === 'none') {
      ctx.fillStyle = 'rgba(28,20,14,0.9)';
      if (this.beardId === 'stubble') {
        ctx.globalAlpha = 0.45;
        ctx.fillRect(W * 0.2, eyeY + eyeH * 1.25, W * 0.6, H * 0.36);
        ctx.globalAlpha = 1;
      } else if (this.beardId === 'goatee') {
        ctx.fillRect(W * 0.42, mouthY - 8, W * 0.16, H * 0.24);
        ctx.fillRect(W * 0.44, mouthY + 4, W * 0.12, 6);
      } else {
        ctx.fillRect(W * 0.17, eyeY + eyeH * 0.95, W * 0.66, H * 0.46);
        ctx.fillRect(W * 0.2, eyeY + eyeH * 0.55, W * 0.07, H * 0.3);
        ctx.fillRect(W * 0.73, eyeY + eyeH * 0.55, W * 0.07, H * 0.3);
      }
    }

    // Capucha: pasamontañas (solo ojos) o media máscara (nariz y boca)
    if (this.maskId === 'balaclava') {
      ctx.fillStyle = '#12161c';
      ctx.fillRect(0, 0, W, H);
      drawEye(lx, closed, crossEyes);
      drawEye(rx, closed, crossEyes);
    } else if (this.maskId === 'halfmask') {
      ctx.fillStyle = '#12161c';
      ctx.fillRect(0, eyeY + eyeH * 0.95, W, H);
    }

    this.faceTex.needsUpdate = true;
  }

  /** Elige la expresion segun lo que este haciendo el personaje */
  private updateFace(dt: number, state: RigAnimState): void {
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkHold = 0.12;
      this.blinkTimer = 2.2 + Math.random() * 3.6;
    }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.fireTimer > 0) this.fireTimer -= dt;

    const aiming = state.indexOf('aim') === 0 || state === 'windup';
    let expr = 'idle';
    if (this.deadFace) expr = 'dead';
    else if (this.hurtTimer > 0) expr = 'hurt';
    else if (this.fireTimer > 0) expr = 'fire';
    else if (aiming) expr = 'aim';
    else if (this.blinkHold > 0) expr = 'blink';

    if (expr !== this.faceExpr) {
      this.faceExpr = expr;
      this.paintFace();
    }
  }

  public setCosmetics(cosmetics: CosmeticLoadout): void {
    const suit = COSMETIC_SUITS[cosmetics.suit] ?? COSMETIC_SUITS[DEFAULT_COSMETICS.suit];
    this.baseVisorHex = suit.visorHex;
    this.armorMat.color.setHex(suit.armorHex);
    this.vestMat.color.setHex(cssHexToNumber(cosmetics.shirtColor, suit.vestHex));

    // Regenera la textura de la camiseta con el diseño/color nuevos
    if (this.shirtTex) this.shirtTex.dispose();
    this.shirtTex = createShirtTexture(cosmetics.shirt, cosmetics.shirtColor);
    this.shirtMat.map = this.shirtTex;
    this.shirtMat.needsUpdate = true;
    this.plateMat.color.setHex(suit.plateHex);
    this.trimMat.color.setHex(suit.trimHex);
    this.bones.visorMat.color.setHex(suit.visorHex);
    this.bones.visorMat.emissive.setHex(suit.visorHex);
    this.bones.coreMat.color.setHex(suit.visorHex);
    this.bones.coreMat.emissive.setHex(suit.visorHex);
    this.maskId = cosmetics.mask ?? 'none';
    this.beardId = cosmetics.beard ?? 'none';
    this.buildHeadgear(cosmetics.helmet);
    this.buildGlasses(cosmetics.glasses);
    this.buildHair(cosmetics.hair, cosmetics.hairColor);
    this.faceId = cosmetics.face ?? 'classic';
    this.paintFace();

    // Pantalon y guantes
    if (this.pantsTex) this.pantsTex.dispose();
    this.pantsTex = createPantsTexture(cosmetics.pants, cosmetics.pantsColor);
    this.pantsMat.map = this.pantsTex;
    this.pantsMat.color.setHex(0xffffff);
    this.pantsMat.needsUpdate = true;
    this.gloveMat.color.setHex(cssHexToNumber(cosmetics.glovesColor, 0x111827));
    const handMaterial = cosmetics.gloves === 'none' ? this.skinMat : this.gloveMat;
    this.handMeshes.forEach((hand) => {
      hand.material = handMaterial;
    });

    // Cuerpo casual: camiseta + short, brazos y piernas al aire
    const casual = cosmetics.outfit === 'casual';
    this.skinBodyMeshes.forEach((mesh) => {
      mesh.material = casual
        ? this.skinMat
        : ((mesh.userData.clothedMat as THREE.Material) ?? this.undersuitMat);
    });
    this.casualOnlyMeshes.forEach((mesh) => {
      mesh.visible = casual;
    });
    this.applyCasual(casual);
    this.beltMeshes.forEach((mesh) => {
      mesh.visible = !casual;
    });
    this.shoulderCapMeshes.forEach((mesh) => {
      mesh.visible = !casual;
    });
    // Al final: con el chaleco puesto se ve el equipo, sin chaleco no
    this.setVestVisible(!casual && cosmetics.vest !== false);
  }

  /** Quita o pone el chaleco antibalas y las placas (skin de solo camiseta) */
  public setVestVisible(visible: boolean): void {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (mat === this.vestMat || mat === this.plateMat) {
        mesh.visible = visible;
      }
    });
    // Hombreras, antebrazos blindados y rodilleras tambien salen con el chaleco
    this.gearMeshes.forEach((part) => {
      part.visible = visible;
    });
  }

  /** Cuerpo casual: torso = camiseta, barriga y caderas en negro plano, sin equipo */
  private applyCasual(casual: boolean): void {
    if (this.torsoBaseMesh) {
      this.torsoBaseMesh.material = casual ? this.shirtMat : this.armorMat;
    }
    if (this.pelvisBaseMesh) {
      this.pelvisBaseMesh.material = casual ? this.blackMat : this.undersuitMat;
    }
    if (this.abdomenMesh) {
      this.abdomenMesh.material = casual ? this.blackMat : this.undersuitMat;
    }
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (this.isHeadAccessory(mesh)) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (
        mat === this.armorMat ||
        mat === this.trimMat ||
        mat === this.vestMat ||
        mat === this.plateMat
      ) {
        mesh.visible = !casual;
      }
    });
  }

  /** Accesorios de cabeza y armas: no se tocan al quitar el equipo */
  private isHeadAccessory(mesh: THREE.Object3D): boolean {
    const keep: THREE.Object3D[] = [
      this.headgearGroup,
      this.glassesGroup,
      this.hairGroup,
      this.primaryGroup,
      this.slungPrimaryMount,
      this.pistolGroup,
      this.hipHolsterMount,
      this.meleeGroup,
      this.sheathMount,
      this.rightHandMount,
      this.handGrenadeGroup,
      this.carriedC4Group,
      this.carriedFlagGroup,
    ];
    let node: THREE.Object3D | null = mesh;
    while (node) {
      if (keep.includes(node)) return true;
      node = node.parent;
    }
    return false;
  }

  /** Modo escaparate del visor: sin armas ni accesorios de combate */
  public setPreviewMode(enabled: boolean): void {
    this.primaryGroup.visible = !enabled;
    this.slungPrimaryMount.visible = !enabled;
    this.pistolGroup.visible = !enabled;
    this.meleeGroup.visible = !enabled;
    this.carriedC4Group.visible = !enabled;
    this.carriedFlagGroup.visible = !enabled;
    this.handGrenadeGroup.visible = !enabled;
  }

  public setCarryingBomb(carrying: boolean): void {
    this.carriedC4Group.visible = carrying;
  }

  public setCriminalPhase(phase: CriminalPhase): void {
    if (this.team !== 't') return;
    const isCivilian = phase === 'civilian';
    this.primaryGroup.visible = !isCivilian;
    this.pistolGroup.visible = !isCivilian;
    this.meleeGroup.visible = !isCivilian;
    if (isCivilian) {
      this.armorMat.color.setHex(0xe2e8f0);
      this.trimMat.color.setHex(0x94a3b8);
      this.baseVisorHex = 0xf8fafc;
      this.bones.visorMat.color.setHex(0xf8fafc);
      this.bones.visorMat.emissive.setHex(0x94a3b8);
      this.bones.coreMat.color.setHex(0xf8fafc);
      this.bones.coreMat.emissive.setHex(0x94a3b8);
    } else {
      this.armorMat.color.setHex(0xc81e1e);
      this.trimMat.color.setHex(0xf97316);
      this.baseVisorHex = 0xfbbf24;
      this.bones.visorMat.color.setHex(0xfbbf24);
      this.bones.visorMat.emissive.setHex(0xfbbf24);
      this.bones.coreMat.color.setHex(0xfbbf24);
      this.bones.coreMat.emissive.setHex(0xfbbf24);
    }
  }

  public applyHitImpulse(isHeadshot: boolean): void {
    this.hurtTimer = 0.7;
    this.hitFlashTimer = 0.09;
    this.armorMat.emissive.setHex(isHeadshot ? 0xfbbf24 : 0xffffff);
    this.armorMat.emissiveIntensity = isHeadshot ? 0.95 : 0.48;
    if (isHeadshot) {
      this.headSnap = -0.72;
      this.staggerPitch = -0.38;
    } else {
      this.staggerPitch = -0.26;
      this.staggerYaw = (Math.random() - 0.5) * 0.45;
    }
  }

  public setActiveWeaponSlot(slot: BotWeaponSlot): void {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.bones.muzzleFlash.visible = false;
    this.pistolMuzzleFlash.visible = false;

    if (slot === 'primary') {
      this.bones.weaponMount.add(this.primaryGroup);
      this.primaryGroup.position.set(0, 0, 0);
      this.primaryGroup.rotation.set(0, 0, 0);
      this.hipHolsterMount.add(this.pistolGroup);
      this.pistolGroup.position.set(0, 0, 0);
      this.pistolGroup.rotation.set(0, 0, 0);
      this.sheathMount.add(this.meleeGroup);
      this.meleeGroup.position.set(0, 0, 0);
      this.meleeGroup.rotation.set(0, 0, 0);
    } else if (slot === 'secondary') {
      this.slungPrimaryMount.add(this.primaryGroup);
      this.primaryGroup.position.set(0, 0, -0.16);
      this.primaryGroup.rotation.set(0, 0, 0);
      this.bones.weaponMount.add(this.pistolGroup);
      this.pistolGroup.position.set(0.03, 0.04, 0.08);
      this.pistolGroup.rotation.set(0, 0, 0);
      this.sheathMount.add(this.meleeGroup);
      this.meleeGroup.position.set(0, 0, 0);
      this.meleeGroup.rotation.set(0, 0, 0);
    } else {
      this.slungPrimaryMount.add(this.primaryGroup);
      this.primaryGroup.position.set(0, 0, -0.16);
      this.primaryGroup.rotation.set(0, 0, 0);
      this.hipHolsterMount.add(this.pistolGroup);
      this.pistolGroup.position.set(0, 0, 0);
      this.pistolGroup.rotation.set(0, 0, 0);
      this.rightHandMount.add(this.meleeGroup);
      this.meleeGroup.position.set(0, -0.02, 0.05);
      this.meleeGroup.rotation.set(Math.PI * 0.45, 0, 0);
    }
  }

  public getActiveMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    if (this.activeSlot === 'secondary') {
      return this.pistolMuzzlePoint.getWorldPosition(out);
    }
    return this.bones.muzzlePoint.getWorldPosition(out);
  }

  public triggerLandingSquash(strength = 1): void {
    this.landingSquash = Math.min(1, Math.max(this.landingSquash, strength));
  }

  public triggerFireAnim(): void {
    this.fireTimer = 0.13;
    this.fireRecoil = 1.0;
    this.flashTimer = 0.055;
    if (this.activeSlot === 'secondary') {
      this.pistolMuzzleFlash.visible = true;
      this.pistolMuzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      this.bones.muzzleFlash.visible = false;
    } else {
      this.bones.muzzleFlash.visible = true;
      this.bones.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      this.pistolMuzzleFlash.visible = false;
    }
  }

  public triggerMeleeAnim(): void {
    this.meleeSwingTimer = 0.34;
  }

  public triggerInspectAnim(weaponId?: string): void {
    this.inspectTimer = 2.6;
    if (weaponId === 'karambit') {
      this.inspectVariant = 'karambit';
    } else if (weaponId === 'butterfly') {
      this.inspectVariant = 'butterfly';
    } else if (
      weaponId === 'knife' ||
      weaponId === 'm9_bayonet' ||
      weaponId === 'katana' ||
      weaponId === 'tactical_axe' ||
      weaponId === 'frying_pan' ||
      this.activeSlot === 'melee'
    ) {
      this.inspectVariant = 'knife';
    } else {
      this.inspectVariant = 'rifle';
    }
  }

  public triggerGrenadeThrowAnim(): void {
    this.grenadeThrowTimer = 0.56;
  }

  public triggerReloadAnim(): void {
    this.reloadTimer = 1.5;
  }

  public triggerDeath(isHeadshot: boolean, heavyKill = false, explosiveKill = false): void {
    this.deadFace = true;
    this.faceExpr = 'dead';
    this.paintFace();
    this.deathTimer = 0;
    this.bones.muzzleFlash.visible = false;
    this.pistolMuzzleFlash.visible = false;
    this.handGrenadeGroup.visible = false;
    this.leftHandProbeGroup.visible = false;
    this.rightDefusePliersGroup.visible = false;
    this.medkitGroup.visible = false;
    this.carriedC4Group.visible = false;
    this.deathRollDir = Math.random() > 0.5 ? 1 : -1;
    this.deathSpinRateX = (6.5 + Math.random() * 4.5) * this.deathRollDir;
    this.deathSpinRateZ = (4.5 + Math.random() * 4.2) * -this.deathRollDir;
    this.deathLimbSeed = Math.random();
    if (explosiveKill) {
      this.deathVariant = 'tnt_ragdoll';
    } else if (heavyKill) {
      this.deathVariant = 'launch_ragdoll';
    } else if (isHeadshot) {
      this.deathVariant = 'headshot_back';
    } else {
      this.deathVariant = Math.random() > 0.5 ? 'crumple_knees' : 'spin_collapse';
    }
  }

  public setLowHealthVisual(isLow: boolean): void {
    this.bones.visorMat.emissive.setHex(
      isLow ? 0xef4444 : this.baseVisorHex
    );
  }

  public setCarryingFlag(flagTeam: 'ct' | 't' | null): void {
    if (!flagTeam) {
      this.carriedFlagGroup.visible = false;
      return;
    }
    const hex = flagTeam === 'ct' ? 0x38bdf8 : 0xef4444;
    this.carriedFlagClothMat.color.setHex(hex);
    this.carriedFlagClothMat.emissive.setHex(hex);
    this.carriedFlagGroup.visible = true;
  }

  public updateAnimation(
    dt: number,
    state: RigAnimState,
    moveSpeedRatio: number,
    aimPitch: number,
    strafeAmount = 0,
    isAirborneRagdoll = false,
    vehiclePose?: VehicleRigPose
  ): void {
    this.animTime += dt;
    this.updateFace(dt, state);

    if (this.carriedFlagGroup.visible) {
      this.carriedFlagBanner.rotation.y = Math.sin(this.animTime * 7.5) * 0.22;
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.armorMat.emissive.setHex(0x000000);
        this.armorMat.emissiveIntensity = 0;
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.bones.muzzleFlash.visible = false;
        this.pistolMuzzleFlash.visible = false;
      }
    }
    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    }
    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    }
    if (this.grenadeThrowTimer > 0) {
      this.grenadeThrowTimer = Math.max(0, this.grenadeThrowTimer - dt);
    }

    this.staggerPitch = THREE.MathUtils.damp(this.staggerPitch, 0, 12, dt);
    this.staggerYaw = THREE.MathUtils.damp(this.staggerYaw, 0, 12, dt);
    this.headSnap = THREE.MathUtils.damp(this.headSnap, 0, 14, dt);
    this.fireRecoil = THREE.MathUtils.damp(this.fireRecoil, 0, 18, dt);
    this.landingSquash = THREE.MathUtils.damp(this.landingSquash, 0, 11, dt);

    const b = this.bones;
    this.handGrenadeGroup.visible = false;
    this.leftHandProbeGroup.visible = false;
    this.rightDefusePliersGroup.visible = false;
    this.medkitGroup.visible = false;

    if (
      state === 'car_passenger' ||
      state === 'car_driveby' ||
      state === 'moto_passenger' ||
      state === 'moto_driveby'
    ) {
      b.contactShadow.visible = false;
      this.carriedC4Group.position.set(0, 0.2, -0.31);
      this.carriedC4Group.rotation.set(0, 0, 0);
      b.visorMat.emissiveIntensity = 1.9;

      const steer = THREE.MathUtils.clamp(vehiclePose?.steer ?? 0, -1, 1);
      const spd = THREE.MathUtils.clamp(vehiclePose?.speedRatio ?? 0, 0, 1.3);
      const side: -1 | 1 = vehiclePose?.side ?? -1; // +1 = left window (+X), -1 = right window (-X)
      const seatIdx = vehiclePose?.seatIndex ?? (side > 0 ? 2 : 1);
      const isRearSeat = seatIdx >= 2;
      const isMotoPass = state === 'moto_passenger' || state === 'moto_driveby';
      const isDriveBy = state === 'car_driveby' || state === 'moto_driveby';
      const roadVib =
        Math.sin(this.animTime * 21 + seatIdx * 1.7) * 0.0055 * Math.min(1, spd + 0.14) +
        Math.sin(this.animTime * 9.5 + seatIdx * 0.9) * 0.007 * spd;
      const breath = Math.sin(this.animTime * 1.85 + seatIdx * 1.4);
      const aimOff = THREE.MathUtils.clamp(vehiclePose?.aimYawOffset ?? 0, -2.6, 2.6);
      const recoilKick = this.fireRecoil;
      const isPistol = this.activeSlot === 'secondary';
      const isMelee = this.activeSlot === 'melee';
      const windSway = Math.sin(this.animTime * 13 + seatIdx) * 0.022 * spd;

      if (isMotoPass) {
        // Motorcycle pillion rider (Seat 1 behind driver): leans smoothly into turns & shifts out to aim/fire
        const leanSide = isDriveBy ? (Math.abs(aimOff) > 0.18 ? (aimOff >= 0 ? 1 : -1) : side) : 0;
        const gLean = -steer * (0.22 + spd * 0.12);
        b.pelvis.position.x = THREE.MathUtils.damp(
          b.pelvis.position.x,
          leanSide * 0.15 - steer * 0.06,
          14,
          dt
        );
        b.pelvis.position.y = THREE.MathUtils.damp(
          b.pelvis.position.y,
          0.04 - spd * 0.035 + roadVib,
          14,
          dt
        );
        b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, -0.04, 14, dt);
        b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.16 + spd * 0.08, 14, dt);
        b.pelvis.rotation.y = THREE.MathUtils.damp(
          b.pelvis.rotation.y,
          isDriveBy ? THREE.MathUtils.clamp(aimOff * 0.32, -0.7, 0.7) : 0,
          14,
          dt
        );
        b.pelvis.rotation.z = THREE.MathUtils.damp(
          b.pelvis.rotation.z,
          gLean - leanSide * 0.14,
          14,
          dt
        );

        b.leftHip.rotation.set(-1.02, 0.15, 0.32);
        b.rightHip.rotation.set(-1.02, -0.15, -0.32);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.58, 14, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.58, 14, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.26, 14, dt);
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.26, 14, dt);

        if (isDriveBy) {
          const torsoYaw = THREE.MathUtils.clamp(aimOff * 0.78, -1.55, 1.55);
          const headYaw = THREE.MathUtils.clamp(aimOff - torsoYaw, -0.68, 0.68);
          b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.16 + this.staggerPitch, 15, dt);
          b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, torsoYaw + this.staggerYaw, 17, dt);
          b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -leanSide * 0.24 + gLean * 0.45, 14, dt);

          b.head.rotation.x = THREE.MathUtils.damp(
            b.head.rotation.x,
            THREE.MathUtils.clamp(-aimPitch * 0.55, -0.4, 0.4) + this.headSnap,
            16,
            dt
          );
          b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, headYaw, 16, dt);
          b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, leanSide * 0.12, 14, dt);

          b.weaponMount.position.x = THREE.MathUtils.damp(
            b.weaponMount.position.x,
            leanSide * (isPistol ? 0.26 : 0.22),
            18,
            dt
          );
          b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.23, 18, dt);
          b.weaponMount.position.z = THREE.MathUtils.damp(
            b.weaponMount.position.z,
            0.38 - recoilKick * 0.1,
            20,
            dt
          );
          b.weaponMount.rotation.x = THREE.MathUtils.damp(
            b.weaponMount.rotation.x,
            THREE.MathUtils.clamp(-aimPitch * 0.78, -0.52, 0.52) - recoilKick * (isPistol ? 0.28 : 0.2),
            20,
            dt
          );
          b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, headYaw * 0.4, 18, dt);
          b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, windSway, 16, dt);

          b.rightShoulder.rotation.x = THREE.MathUtils.damp(
            b.rightShoulder.rotation.x,
            (isPistol ? -1.36 : -1.18) - recoilKick * 0.24,
            20,
            dt
          );
          b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.12, 16, dt);
          b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -leanSide * 0.16, 16, dt);
          b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, isPistol ? -0.28 : -0.56, 18, dt);

          if (isPistol) {
            // Left hand grips pillion grab rail / driver waist for balance
            b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.68, 16, dt);
            b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.24, 16, dt);
            b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.16, 16, dt);
            b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.94, 16, dt);
          } else {
            b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -1.0 - recoilKick * 0.14, 18, dt);
            b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.44, 16, dt);
            b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.08, 16, dt);
            b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.74, 16, dt);
          }
        } else {
          // Cruising on pillion: aerodynamic tuck at speed + natural look tracking
          const lookYaw = Math.abs(aimOff) > 0.04 ? THREE.MathUtils.clamp(aimOff * 0.55, -0.85, 0.85) : steer * 0.26;
          b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.3 + spd * 0.22 + breath * 0.02, 12, dt);
          b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, steer * 0.12 + lookYaw * 0.24, 12, dt);
          b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, gLean * 0.8, 12, dt);
          b.head.rotation.x = THREE.MathUtils.damp(
            b.head.rotation.x,
            -0.16 + THREE.MathUtils.clamp(-aimPitch * 0.35, -0.26, 0.26),
            12,
            dt
          );
          b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, lookYaw * 0.72, 12, dt);
          b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, -gLean * 0.35, 12, dt);
          b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.04, 14, dt);
          b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.16, 14, dt);
          b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, -0.26, 14, dt);
          b.weaponMount.rotation.set(0.28, 0.12, -0.68);
          b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.78 - spd * 0.08, 14, dt);
          b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.26, 14, dt);
          b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.04, 14, dt);
          b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.82, 14, dt);
          b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.78 - spd * 0.08, 14, dt);
          b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.26, 14, dt);
          b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.04, 14, dt);
          b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.82, 14, dt);
        }
      } else if (isDriveBy) {
        // 3-SEAT WINDOW DRIVE-BY ANIMATION:
        // Seat 1 (Front-Right, side=-1), Seat 2 (Rear-Left, side=+1), Seat 3 (Rear-Right, side=-1)
        // Passenger slides up onto the window sill, leans torso cleanly out their door window and tracks target!
        const leanX = side * (isRearSeat ? 0.4 : 0.38);
        const leanY = (seatIdx === 3 ? 0.08 : seatIdx === 2 ? 0.06 : 0.02) + roadVib;
        const leanZ = isRearSeat ? 0.15 : 0.1;
        const windowBaseYaw = side * (isRearSeat ? 1.05 : 0.85);
        const targetTorsoYaw = THREE.MathUtils.clamp(
          aimOff !== 0 ? aimOff * 0.74 : windowBaseYaw,
          -1.65,
          1.65
        );
        const targetHeadYaw = THREE.MathUtils.clamp(
          aimOff !== 0 ? aimOff - targetTorsoYaw : side * 0.35,
          -0.68,
          0.68
        );
        const gSway = -steer * spd * 0.08;

        b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, leanX, 16, dt);
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, leanY, 16, dt);
        b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, leanZ, 16, dt);
        b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.1, 14, dt);
        b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, side * 0.26, 14, dt);
        b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, -side * 0.24 + gSway, 14, dt);

        // Braced legs anchored inside the seat well while upper body leans out
        b.leftHip.rotation.set(isRearSeat ? -1.16 : -1.3, 0.08, side > 0 ? 0.26 : 0.06);
        b.rightHip.rotation.set(isRearSeat ? -1.16 : -1.3, -0.08, side < 0 ? -0.26 : -0.06);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, isRearSeat ? 1.5 : 1.28, 14, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, isRearSeat ? 1.5 : 1.28, 14, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.18, 14, dt);
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.18, 14, dt);

        // Upper torso leans boldly out past door sill and pivots smoothly with aim
        b.spine.rotation.x = THREE.MathUtils.damp(
          b.spine.rotation.x,
          0.18 + this.staggerPitch - recoilKick * 0.08,
          16,
          dt
        );
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, targetTorsoYaw + this.staggerYaw, 18, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -side * 0.36 + gSway + windSway, 16, dt);

        b.head.rotation.x = THREE.MathUtils.damp(
          b.head.rotation.x,
          THREE.MathUtils.clamp(-aimPitch * 0.58, -0.42, 0.42) + this.headSnap,
          17,
          dt
        );
        b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, targetHeadYaw, 17, dt);
        b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, side * 0.2, 15, dt);

        // Weapon braced cleanly outside window sill
        b.weaponMount.position.x = THREE.MathUtils.damp(
          b.weaponMount.position.x,
          side * 0.24 + (isPistol ? 0.06 : 0.11),
          18,
          dt
        );
        b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.25, 18, dt);
        b.weaponMount.position.z = THREE.MathUtils.damp(
          b.weaponMount.position.z,
          (isPistol ? 0.48 : 0.44) - recoilKick * 0.1,
          20,
          dt
        );
        b.weaponMount.rotation.x = THREE.MathUtils.damp(
          b.weaponMount.rotation.x,
          THREE.MathUtils.clamp(-aimPitch * 0.78, -0.52, 0.52) - recoilKick * (isPistol ? 0.3 : 0.22),
          20,
          dt
        );
        b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, targetHeadYaw * 0.42, 18, dt);
        b.weaponMount.rotation.z = THREE.MathUtils.damp(
          b.weaponMount.rotation.z,
          -side * (isPistol ? 0.22 : 0.12) + windSway,
          16,
          dt
        );

        // Shooting arm extends cleanly outside window; support hand grips handguard (rifle) or braces window sill (pistol)
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(
          b.rightShoulder.rotation.x,
          (isPistol ? -1.44 : -1.32) - recoilKick * 0.26,
          20,
          dt
        );
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, side > 0 ? 0.34 : -0.26, 18, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -side * 0.18, 18, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(
          b.rightElbow.rotation.x,
          (isPistol ? -0.22 : -0.58) - recoilKick * 0.14,
          18,
          dt
        );

        if (isPistol) {
          // Support arm braces firmly on the door/window ledge for one-handed drive-by silhouette
          b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.62, 16, dt);
          b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, side > 0 ? -0.25 : 0.35, 16, dt);
          b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, side * 0.32, 16, dt);
          b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.82, 16, dt);
        } else {
          b.leftShoulder.rotation.x = THREE.MathUtils.damp(
            b.leftShoulder.rotation.x,
            -1.16 - recoilKick * 0.16,
            18,
            dt
          );
          b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, side > 0 ? 0.16 : 0.64, 18, dt);
          b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, side * 0.12, 18, dt);
          b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.74, 18, dt);
        }
      } else {
        // 'car_passenger' — Seated inside passenger cabin (Seats 1, 2, 3) with natural G-force sway & live look tracking
        const gLat = -steer * (0.04 + spd * 0.12);
        b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, -steer * 0.028, 14, dt);
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, -0.17 + roadVib + breath * 0.008, 14, dt);
        b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, isRearSeat ? 0.02 : 0.04, 14, dt);
        b.pelvis.rotation.set(-0.06, 0, gLat * 0.35);

        b.leftHip.rotation.set(-1.42, 0.04, 0.08);
        b.rightHip.rotation.set(-1.42, -0.04, -0.08);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, isRearSeat ? 1.24 : 1.15, 14, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, isRearSeat ? 1.24 : 1.15, 14, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.2, 14, dt);
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.2, 14, dt);

        const idleTorsoYaw =
          Math.abs(aimOff) > 0.05
            ? THREE.MathUtils.clamp(aimOff * 0.25, -0.38, 0.38)
            : side * 0.14;
        b.spine.rotation.x = THREE.MathUtils.damp(
          b.spine.rotation.x,
          -0.04 - spd * 0.04 + breath * 0.02,
          12,
          dt
        );
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, idleTorsoYaw, 12, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, gLat, 12, dt);

        const scanYaw = Math.sin(this.animTime * 0.85 + seatIdx * 2.1) * 0.26 + side * 0.3;
        const headTrackYaw =
          Math.abs(aimOff) > 0.05 ? THREE.MathUtils.clamp(aimOff * 0.58, -0.82, 0.82) : scanYaw;
        b.head.rotation.x = THREE.MathUtils.damp(
          b.head.rotation.x,
          THREE.MathUtils.clamp(-aimPitch * 0.42, -0.3, 0.3) - 0.02,
          12,
          dt
        );
        b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, headTrackYaw, 12, dt);
        b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, -gLat * 0.35, 12, dt);

        // Hold weapon ready across chest/lap inside cabin
        b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.14, 14, dt);
        b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.13 + breath * 0.008, 14, dt);
        b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.28, 14, dt);
        b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, 0.24, 14, dt);
        b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.42, 14, dt);
        b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.25, 14, dt);

        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.66 + breath * 0.02, 14, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.18, 14, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.04, 14, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.04, 14, dt);

        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.74 + breath * 0.02, 14, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.58, 14, dt);
        b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.06, 14, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.96, 14, dt);
      }

      // Upper-body action overlays while riding as passenger (Reload, Grenade Throw, Melee Slash, Inspect)
      if (this.grenadeThrowTimer > 0) {
        const p = 1 - this.grenadeThrowTimer / 0.56;
        this.handGrenadeGroup.visible = p < 0.52;
        if (p < 0.42) {
          const e = p / 0.42;
          b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -2.35 * e, 22, dt);
          b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.32 * e, 22, dt);
          b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.75 * e, 22, dt);
        } else {
          const whip = Math.sin(Math.min(1, ((p - 0.42) / 0.58) * 1.45) * Math.PI * 0.5);
          b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, THREE.MathUtils.lerp(-2.35, -0.3, whip), 24, dt);
          b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, THREE.MathUtils.lerp(-0.75, -0.2, whip), 24, dt);
        }
      } else if (this.meleeSwingTimer > 0 || (isMelee && isDriveBy)) {
        const mp = this.meleeSwingTimer > 0 ? 1 - this.meleeSwingTimer / 0.34 : 0.25;
        const slash = Math.sin(mp * Math.PI);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -1.6 + slash * 1.35, 24, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.55 - mp * 1.25, 24, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.5 - slash * 0.45, 24, dt);
      } else if (this.reloadTimer > 0) {
        this.reloadTimer = Math.max(0, this.reloadTimer - dt);
        const p = 1 - this.reloadTimer / 1.5;
        const tilt = Math.sin(p * Math.PI);
        const magPull = p < 0.5 ? Math.sin(p * Math.PI) : 1 - (p - 0.5) * 2;
        this.weaponMag.position.y = -0.11 - Math.max(0, magPull) * 0.24;
        b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.55 * tilt, 16, dt);
        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.24 * tilt, 14, dt);
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.55 - tilt * 0.42 + magPull * 0.28, 16, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -1.25 + magPull * 0.55, 16, dt);
      } else if (this.inspectTimer > 0) {
        const p = 1 - this.inspectTimer / 2.6;
        const rollWave = Math.sin(p * Math.PI * 2);
        b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, rollWave * 0.65, 14, dt);
        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.22 * Math.sin(p * Math.PI), 12, dt);
      } else {
        this.weaponMag.position.y = -0.11;
      }
      return;
    }

    if (
      state === 'moto_mount' ||
      state === 'moto_ride' ||
      state === 'moto_dismount' ||
      state === 'car_mount' ||
      state === 'car_ride' ||
      state === 'car_dismount' ||
      state === 'plane_mount' ||
      state === 'plane_ride' ||
      state === 'plane_dismount'
    ) {
      b.contactShadow.visible = false;
      this.carriedC4Group.position.set(0, 0.2, -0.31);
      this.carriedC4Group.rotation.set(0, 0, 0);
      // Sling weapon safely onto back while riding/piloting
      b.weaponMount.position.set(0.04, 0.16, -0.26);
      b.weaponMount.rotation.set(0.28, 0.12, -0.68);
      b.visorMat.emissiveIntensity = 1.85;

      const steer = THREE.MathUtils.clamp(vehiclePose?.steer ?? 0, -1, 1);
      const pitch = THREE.MathUtils.clamp(vehiclePose?.pitch ?? 0, -1, 1);
      const spd = THREE.MathUtils.clamp(vehiclePose?.speedRatio ?? moveSpeedRatio, 0, 1.3);
      const side: -1 | 1 = vehiclePose?.side ?? 1;

      if (state === 'moto_mount' || state === 'moto_dismount') {
        const rawP = THREE.MathUtils.clamp(vehiclePose?.progress ?? 0, 0, 1);
        const p = state === 'moto_dismount' ? 1 - rawP : rawP;
        const smooth = (t: number) => t * t * (3 - 2 * t);

        if (p < 0.34) {
          const t = smooth(p / 0.34);
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 0.72, side * 0.44, t), THREE.MathUtils.lerp(0.06, 0.14, t), -0.02);
          b.pelvis.rotation.set(THREE.MathUtils.lerp(0, 0.14, t), -side * 0.55 * (1 - t * 0.35), side * 0.08 * t);
          b.spine.rotation.set(THREE.MathUtils.lerp(0.08, 0.32, t), side * 0.18, 0);
          b.head.rotation.set(-0.12 * t, side * 0.25 * (1 - t * 0.5), 0);

          b.leftHip.rotation.set(-0.35 * t, 0, side > 0 ? 0.14 * t : -0.1 * t);
          b.leftKnee.rotation.set(0.55 * t, 0, 0);
          b.leftAnkle.rotation.set(-0.15 * t, 0, 0);
          b.rightHip.rotation.set(-0.35 * t, 0, side > 0 ? -0.1 * t : 0.14 * t);
          b.rightKnee.rotation.set(0.55 * t, 0, 0);
          b.rightAnkle.rotation.set(-0.15 * t, 0, 0);

          b.leftShoulder.rotation.set(-0.78 * t, 0.16 * t, 0.1 * t);
          b.leftElbow.rotation.set(-0.62 * t, 0, 0);
          b.rightShoulder.rotation.set(-0.78 * t, -0.16 * t, -0.1 * t);
          b.rightElbow.rotation.set(-0.62 * t, 0, 0);
        } else if (p < 0.76) {
          const t = smooth((p - 0.34) / 0.42);
          const arc = Math.sin(t * Math.PI);
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 0.44, 0.04 * side, t), 0.14 + arc * 0.16, -0.04);
          b.pelvis.rotation.set(0.18, -side * 0.36 * (1 - t), side * 0.14 * (1 - t));
          b.spine.rotation.set(0.36, side * 0.18 * (1 - t), -side * 0.1 * arc);
          b.head.rotation.set(-0.18, 0, 0);

          if (side > 0) {
            // Mounting from right side (+X): swing right leg high over saddle while left leg braces
            b.leftHip.rotation.set(THREE.MathUtils.lerp(-0.35, -0.88, t), 0.08, THREE.MathUtils.lerp(0.14, 0.28, t));
            b.leftKnee.rotation.set(THREE.MathUtils.lerp(0.55, 1.4, t), 0, 0);
            b.rightHip.rotation.set(-0.65 - arc * 0.65, -0.12, -0.32 - arc * 0.78);
            b.rightKnee.rotation.set(0.95 + arc * 0.65, 0, 0);
          } else {
            // Mounting from left side (-X): swing left leg high over saddle
            b.rightHip.rotation.set(THREE.MathUtils.lerp(-0.35, -0.88, t), -0.08, THREE.MathUtils.lerp(-0.14, -0.28, t));
            b.rightKnee.rotation.set(THREE.MathUtils.lerp(0.55, 1.4, t), 0, 0);
            b.leftHip.rotation.set(-0.65 - arc * 0.65, 0.12, 0.32 + arc * 0.78);
            b.leftKnee.rotation.set(0.95 + arc * 0.65, 0, 0);
          }
          b.leftAnkle.rotation.set(-0.28, 0, 0);
          b.rightAnkle.rotation.set(-0.28, 0, 0);

          b.leftShoulder.rotation.set(-0.92, 0.12, 0.08);
          b.leftElbow.rotation.set(-0.56, 0, 0);
          b.rightShoulder.rotation.set(-0.92, -0.12, -0.08);
          b.rightElbow.rotation.set(-0.56, 0, 0);
        } else {
          const t = smooth((p - 0.76) / 0.24);
          const settleSquat = Math.sin(t * Math.PI) * 0.04;
          b.pelvis.position.set(THREE.MathUtils.lerp(0.04 * side, 0, t), THREE.MathUtils.lerp(0.14, -0.02, t) - settleSquat, -0.02);
          b.pelvis.rotation.set(THREE.MathUtils.lerp(0.18, 0.16, t), 0, 0);
          b.spine.rotation.set(THREE.MathUtils.lerp(0.36, 0.42, t), 0, 0);
          b.head.rotation.set(THREE.MathUtils.lerp(-0.18, -0.28, t), 0, 0);

          b.leftHip.rotation.set(-0.94, 0.12, 0.28);
          b.rightHip.rotation.set(-0.94, -0.12, -0.28);
          b.leftKnee.rotation.set(1.52, 0, 0);
          b.rightKnee.rotation.set(1.52, 0, 0);
          b.leftAnkle.rotation.set(-0.34, 0, 0);
          b.rightAnkle.rotation.set(-0.34, 0, 0);

          b.leftShoulder.rotation.set(-0.96, 0.1, 0.08);
          b.leftElbow.rotation.set(-0.48, 0, 0);
          b.rightShoulder.rotation.set(-0.96, -0.1, -0.08);
          b.rightElbow.rotation.set(-0.48, 0, 0);
        }
        return;
      }

      if (state === 'moto_ride') {
        const vib = Math.sin(this.animTime * 28) * 0.007 * Math.min(1, spd + 0.2);
        b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, -steer * 0.06, 12, dt);
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, -0.02 - spd * 0.045 + vib, 14, dt);
        b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, -0.02, 14, dt);
        b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.16 + spd * 0.1, 12, dt);
        b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, steer * 0.1, 12, dt);
        b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, -steer * 0.16, 12, dt);

        b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -0.94, 14, dt);
        b.leftHip.rotation.y = THREE.MathUtils.damp(b.leftHip.rotation.y, 0.12, 14, dt);
        b.leftHip.rotation.z = THREE.MathUtils.damp(b.leftHip.rotation.z, 0.28 + Math.max(0, steer) * 0.12, 12, dt);
        b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -0.94, 14, dt);
        b.rightHip.rotation.y = THREE.MathUtils.damp(b.rightHip.rotation.y, -0.12, 14, dt);
        b.rightHip.rotation.z = THREE.MathUtils.damp(b.rightHip.rotation.z, -0.28 - Math.max(0, -steer) * 0.12, 12, dt);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.52, 14, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.52, 14, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.34, 14, dt);
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.34, 14, dt);

        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.4 + spd * 0.26, 12, dt);
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, steer * 0.14, 12, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -steer * 0.24, 12, dt);

        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, -0.26 - spd * 0.15, 12, dt);
        b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, steer * 0.34, 12, dt);
        b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, steer * 0.16, 12, dt);

        // Arms reach forward and follow handlebar steering rotation (+Y steer pushes left -X grip forward +Z)
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.98 - spd * 0.12 - steer * 0.18, 14, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.1 + steer * 0.16, 14, dt);
        b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.08, 14, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.45 + steer * 0.18, 14, dt);

        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.98 - spd * 0.12 + steer * 0.18, 14, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.1 + steer * 0.16, 14, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.08, 14, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.45 - steer * 0.18, 14, dt);
        return;
      }

      if (state === 'car_mount' || state === 'car_dismount') {
        const rawP = THREE.MathUtils.clamp(vehiclePose?.progress ?? 0, 0, 1);
        const p = state === 'car_dismount' ? 1 - rawP : rawP;
        const smooth = (t: number) => t * t * (3 - 2 * t);

        if (p < 0.42) {
          const t = smooth(p / 0.42);
          // Step alongside door sill, turn sideways and duck slightly to enter cabin
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 0.85, side * 0.36, t), THREE.MathUtils.lerp(-0.1, -0.06, t), 0.05);
          b.pelvis.rotation.set(0.08 * t, -side * 0.72 * (1 - t * 0.3), 0);
          b.spine.rotation.set(0.24 * t, side * 0.15, 0);
          b.head.rotation.set(-0.08 * t, side * 0.18 * (1 - t * 0.5), 0);

          const stepHip = side > 0 ? b.rightHip : b.leftHip;
          const stepKnee = side > 0 ? b.rightKnee : b.leftKnee;
          const plantHip = side > 0 ? b.leftHip : b.rightHip;
          const plantKnee = side > 0 ? b.leftKnee : b.rightKnee;
          stepHip.rotation.set(-1.18 * t, 0, side * 0.16);
          stepKnee.rotation.set(1.38 * t, 0, 0);
          plantHip.rotation.set(-0.36 * t, 0, 0);
          plantKnee.rotation.set(0.55 * t, 0, 0);
          b.leftAnkle.rotation.set(0.12 * t, 0, 0);
          b.rightAnkle.rotation.set(0.12 * t, 0, 0);

          b.leftShoulder.rotation.set(-0.82 * t, 0.2 * t, 0.08 * t);
          b.leftElbow.rotation.set(-0.74 * t, 0, 0);
          b.rightShoulder.rotation.set(-0.82 * t, -0.2 * t, -0.08 * t);
          b.rightElbow.rotation.set(-0.74 * t, 0, 0);
        } else {
          const t = smooth((p - 0.42) / 0.58);
          // Swing legs inside footwell, settle onto bucket seat and grip steering wheel
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 0.36, 0, t), THREE.MathUtils.lerp(-0.06, -0.18, t), 0.04);
          b.pelvis.rotation.set(-0.06 * t, -side * 0.5 * (1 - t), 0);
          b.spine.rotation.set(THREE.MathUtils.lerp(0.24, -0.06, t), 0, 0);
          b.head.rotation.set(-0.04, 0, 0);

          b.leftHip.rotation.set(THREE.MathUtils.lerp(-0.88, -1.42, t), 0.04, 0.1);
          b.rightHip.rotation.set(THREE.MathUtils.lerp(-0.88, -1.42, t), -0.04, -0.1);
          b.leftKnee.rotation.set(THREE.MathUtils.lerp(1.25, 1.15, t), 0, 0);
          b.rightKnee.rotation.set(THREE.MathUtils.lerp(1.25, 1.15, t), 0, 0);
          b.leftAnkle.rotation.set(0.22, 0, 0);
          b.rightAnkle.rotation.set(0.22, 0, 0);

          b.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.82, -0.94, t), 0.22, 0.06);
          b.leftElbow.rotation.set(-0.66, 0, 0);
          b.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.82, -0.94, t), -0.22, -0.06);
          b.rightElbow.rotation.set(-0.66, 0, 0);
        }
        return;
      }

      if (state === 'car_ride') {
        const vib = Math.sin(this.animTime * 24) * 0.004 * Math.min(1, spd + 0.15);
        b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, -steer * 0.025, 14, dt);
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, -0.18 + vib, 14, dt);
        b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, 0.04, 14, dt);
        b.pelvis.rotation.set(-0.06, 0, -steer * 0.04);

        b.leftHip.rotation.set(-1.42, 0.04, 0.1);
        b.rightHip.rotation.set(-1.42, -0.04, -0.1);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.15, 14, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.15, 14, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.22, 14, dt);
        // Right pedal foot presses throttle based on speedRatio
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.22 + spd * 0.16, 14, dt);

        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, -0.06 - spd * 0.04, 12, dt);
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, steer * 0.1, 12, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -steer * 0.14, 12, dt);

        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, -0.03, 12, dt);
        b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, steer * 0.34, 12, dt);
        b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, steer * 0.08, 12, dt);

        // Two-handed steering wheel rotation in sync with steer angle
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.94 - steer * 0.22, 14, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.22 + steer * 0.24, 14, dt);
        b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.06 + steer * 0.12, 14, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.64 + steer * 0.14, 14, dt);

        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.94 + steer * 0.22, 14, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.22 + steer * 0.24, 14, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.06 + steer * 0.12, 14, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.64 - steer * 0.14, 14, dt);
        return;
      }

      if (state === 'plane_mount' || state === 'plane_dismount') {
        const rawP = THREE.MathUtils.clamp(vehiclePose?.progress ?? 0, 0, 1);
        const p = state === 'plane_dismount' ? 1 - rawP : rawP;
        const smooth = (t: number) => t * t * (3 - 2 * t);

        if (p < 0.36) {
          const t = smooth(p / 0.36);
          // Step up onto aircraft wing root & grab cockpit rim
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 1.02, side * 0.54, t), THREE.MathUtils.lerp(-0.18, 0.38, t), 0.08);
          b.pelvis.rotation.set(0.08 * t, -side * 0.9 * (1 - t * 0.35), 0);
          b.spine.rotation.set(0.22 * t, side * 0.12, 0);
          b.head.rotation.set(-0.08 * t, side * 0.2 * (1 - t * 0.5), 0);

          const stepHip = side > 0 ? b.rightHip : b.leftHip;
          const stepKnee = side > 0 ? b.rightKnee : b.leftKnee;
          const plantHip = side > 0 ? b.leftHip : b.rightHip;
          const plantKnee = side > 0 ? b.leftKnee : b.rightKnee;
          stepHip.rotation.set(-1.12 * t, 0, side * 0.15);
          stepKnee.rotation.set(1.55 * t, 0, 0);
          plantHip.rotation.set(-0.28 * t, 0, 0);
          plantKnee.rotation.set(0.45 * t, 0, 0);
          b.leftAnkle.rotation.set(-0.2, 0, 0);
          b.rightAnkle.rotation.set(-0.2, 0, 0);

          b.leftShoulder.rotation.set(-0.95 * t, 0.2 * t, 0.1 * t);
          b.leftElbow.rotation.set(-0.65 * t, 0, 0);
          b.rightShoulder.rotation.set(-0.95 * t, -0.2 * t, -0.1 * t);
          b.rightElbow.rotation.set(-0.65 * t, 0, 0);
        } else if (p < 0.74) {
          const t = smooth((p - 0.36) / 0.38);
          const arc = Math.sin(t * Math.PI);
          // Climb over fuselage coaming wall and lower into cockpit bucket
          b.pelvis.position.set(THREE.MathUtils.lerp(side * 0.54, 0, t), 0.38 - t * 0.32 + arc * 0.18, THREE.MathUtils.lerp(0.08, 0.04, t));
          b.pelvis.rotation.set(0.08 - t * 0.14, -side * 0.58 * (1 - t), 0);
          b.spine.rotation.set(0.26 * (1 - t * 0.6), 0, 0);
          b.head.rotation.set(0.06, 0, 0);

          b.leftHip.rotation.set(-1.28, 0.05, 0.18 * (1 - t * 0.4));
          b.rightHip.rotation.set(-1.28, -0.05, -0.18 * (1 - t * 0.4));
          b.leftKnee.rotation.set(THREE.MathUtils.lerp(1.42, 0.92, t), 0, 0);
          b.rightKnee.rotation.set(THREE.MathUtils.lerp(1.42, 0.92, t), 0, 0);
          b.leftAnkle.rotation.set(0.15, 0, 0);
          b.rightAnkle.rotation.set(0.15, 0, 0);

          b.leftShoulder.rotation.set(-0.92, 0.16, 0.12);
          b.leftElbow.rotation.set(-0.8, 0, 0);
          b.rightShoulder.rotation.set(-0.92, -0.16, -0.12);
          b.rightElbow.rotation.set(-0.8, 0, 0);
        } else {
          const t = smooth((p - 0.74) / 0.26);
          // Drop into pilot seat and take stick & throttle as canopy closes
          b.pelvis.position.set(0, THREE.MathUtils.lerp(0.06, -0.18, t), THREE.MathUtils.lerp(0.04, 0.06, t));
          b.pelvis.rotation.set(-0.08, 0, 0);
          b.spine.rotation.set(THREE.MathUtils.lerp(0.1, -0.08, t), 0, 0);
          b.head.rotation.set(THREE.MathUtils.lerp(0.08, -0.04, t), 0, 0);

          b.leftHip.rotation.set(-1.42, 0.04, 0.12);
          b.rightHip.rotation.set(-1.42, -0.04, -0.12);
          b.leftKnee.rotation.set(THREE.MathUtils.lerp(0.92, 0.76, t), 0, 0);
          b.rightKnee.rotation.set(THREE.MathUtils.lerp(0.92, 0.76, t), 0, 0);
          b.leftAnkle.rotation.set(0.24, 0, 0);
          b.rightAnkle.rotation.set(0.24, 0, 0);

          b.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.92, -0.78, t), 0.18, 0.08);
          b.leftElbow.rotation.set(-0.78, 0, 0);
          b.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.92, -0.84, t), -0.26, 0.02);
          b.rightElbow.rotation.set(-0.88, 0, 0);
        }
        return;
      }

      // 'plane_ride' — active cockpit pilot pose with throttle & flight stick motion
      const vib = Math.sin(this.animTime * 22) * 0.005;
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, 0, 14, dt);
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, -0.18 + vib, 14, dt);
      b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, 0.06, 14, dt);
      b.pelvis.rotation.set(-0.08, 0, 0);

      b.leftHip.rotation.set(-1.42, 0.04, 0.12);
      b.rightHip.rotation.set(-1.42, -0.04, -0.12);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 0.76, 14, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 0.76, 14, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.24 - steer * 0.14, 14, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.24 + steer * 0.14, 14, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, -0.08 + pitch * 0.12, 12, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, 0, 12, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -steer * 0.14, 12, dt);

      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, -0.04 - pitch * 0.24, 12, dt);
      b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, steer * 0.28, 12, dt);
      b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, -steer * 0.12, 12, dt);

      // Left hand on throttle, Right hand on center flight stick
      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.76 - spd * 0.2, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.18, 14, dt);
      b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.08, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.78, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.84 - pitch * 0.34, 14, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.26, 14, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, steer * 0.22, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.88, 14, dt);
      return;
    }

    b.contactShadow.visible = true;
    b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, 0, 14, dt);
    b.leftHip.rotation.y = THREE.MathUtils.damp(b.leftHip.rotation.y, 0, 14, dt);
    b.leftHip.rotation.z = THREE.MathUtils.damp(b.leftHip.rotation.z, 0, 14, dt);
    b.rightHip.rotation.y = THREE.MathUtils.damp(b.rightHip.rotation.y, 0, 14, dt);
    b.rightHip.rotation.z = THREE.MathUtils.damp(b.rightHip.rotation.z, 0, 14, dt);
    const seedPhase = this.deathLimbSeed * Math.PI * 2;
    const targetHeadYaw =
      state === 'idle'
        ? Math.sin(this.animTime * 0.72 + seedPhase) * 0.13 + Math.sin(this.animTime * 1.45 + seedPhase) * 0.04
        : state === 'walk' || state === 'strafe'
        ? Math.sin(this.animTime * 1.1 + seedPhase) * 0.06
        : 0;
    b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, targetHeadYaw, 8, dt);

    if (state === 'ragdoll') {
      const speedNorm = Math.min(1.5, Math.max(0, moveSpeedRatio));
      const flail = this.animTime * 9.5;
      b.contactShadow.scale.setScalar(isAirborneRagdoll ? 0.72 : 1.5);
      if (isAirborneRagdoll) {
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.78, 12, dt);
        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, Math.sin(flail) * 0.35, 10, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, Math.cos(flail * 0.8) * 0.28, 10, dt);
        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, -0.4 + Math.sin(flail * 1.4) * 0.3, 12, dt);
        b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, -1.65 - Math.sin(flail) * 0.55, 12, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 1.65 + Math.cos(flail) * 0.55, 12, dt);
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.7 + Math.cos(flail) * 0.65, 12, dt);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.7 - Math.sin(flail) * 0.65, 12, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.55 - Math.abs(Math.sin(flail)) * 0.5, 12, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.55 - Math.abs(Math.cos(flail)) * 0.5, 12, dt);
        b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, Math.sin(flail * 1.3) * 0.85, 12, dt);
        b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -Math.sin(flail * 1.3) * 0.85, 12, dt);
        b.leftHip.rotation.z = THREE.MathUtils.damp(b.leftHip.rotation.z, -0.22, 10, dt);
        b.rightHip.rotation.z = THREE.MathUtils.damp(b.rightHip.rotation.z, 0.22, 10, dt);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 0.65 + Math.abs(Math.cos(flail)) * 0.6, 12, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 0.65 + Math.abs(Math.sin(flail)) * 0.6, 12, dt);
      } else {
        // Ground skid / sprawl settling with limp limbs
        const skid = Math.min(1, speedNorm);
        b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.22, 14, dt);
        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.14 + Math.sin(flail) * 0.12 * skid, 10, dt);
        b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, 0.18, 8, dt);
        b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.34, 9, dt);
        b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, -0.28, 9, dt);
        b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, -1.35, 9, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 1.28, 9, dt);
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.35 + Math.sin(flail) * 0.35 * skid, 9, dt);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, 0.22 - Math.sin(flail) * 0.35 * skid, 9, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.62, 10, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.45, 10, dt);
        b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -0.26, 9, dt);
        b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, 0.22, 9, dt);
        b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 0.58, 9, dt);
        b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 0.34, 9, dt);
        b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.32, 9, dt);
        b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.26, 9, dt);
      }
      return;
    }

    if (state === 'dead') {
      this.deathTimer += dt;
      if (this.deathVariant === 'tnt_ragdoll') {
        if (isAirborneRagdoll) {
          b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.78, 12, dt);
          b.pelvis.rotation.x += this.deathSpinRateX * dt;
          b.pelvis.rotation.z += this.deathSpinRateZ * dt;
          b.pelvis.rotation.y += this.deathRollDir * 3.8 * dt;
          b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, -1.8, 10, dt);
          b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 1.8, 10, dt);
          b.leftElbow.rotation.x = -0.35;
          b.rightElbow.rotation.x = -0.35;
          b.leftHip.rotation.x = Math.sin(this.deathTimer * 18) * 0.85;
          b.rightHip.rotation.x = -Math.sin(this.deathTimer * 18) * 0.85;
          b.leftKnee.rotation.x = 0.65;
          b.rightKnee.rotation.x = 0.75;
          b.contactShadow.scale.setScalar(0.8);
        } else {
          const settle = Math.min(1, this.deathTimer / 0.85);
          b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.19, 14, dt);
          const targetPitch = this.deathLimbSeed > 0.5 ? -Math.PI * 0.5 : Math.PI * 0.5;
          b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, targetPitch, 11, dt);
          b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, this.deathRollDir * 0.42, 10, dt);
          b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.08, 10, dt);
          b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.35, 10, dt);
          b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, -1.42, 10, dt);
          b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 1.38, 10, dt);
          b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.4, 10, dt);
          b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.45, 10, dt);
          b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -0.35, 10, dt);
          b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, 0.25, 10, dt);
          b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 0.55, 10, dt);
          b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 0.35, 10, dt);
          b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.35, 10, dt);
          b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.28, 10, dt);
          b.visorMat.emissiveIntensity = Math.max(0, 1.85 * (1 - settle));
          b.contactShadow.scale.setScalar(1.55);
        }
      } else if (this.deathVariant === 'launch_ragdoll') {
        const t = Math.min(1, this.deathTimer / 0.62);
        const ease = 1 - Math.pow(1 - t, 3);
        if (isAirborneRagdoll) {
          b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.76, 12, dt);
          b.pelvis.rotation.x -= 6.5 * dt;
          b.pelvis.rotation.z += this.deathRollDir * 2.4 * dt;
        } else {
          b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.2, 14, dt);
          b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, -Math.PI * 0.51, 12, dt);
          b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, this.deathRollDir * 0.35, 10, dt);
        }
        b.leftHip.rotation.x = -0.55 * ease;
        b.rightHip.rotation.x = -0.35 * ease;
        b.leftKnee.rotation.x = 0.45 * ease;
        b.rightKnee.rotation.x = 0.28 * ease;
        b.leftShoulder.rotation.z = -1.25 * ease;
        b.rightShoulder.rotation.z = 1.2 * ease;
        b.head.rotation.x = -0.35 * ease;
        b.visorMat.emissiveIntensity = Math.max(0, 1.85 * (1 - ease));
        b.contactShadow.scale.setScalar(1 + ease * 0.55);
      } else if (this.deathVariant === 'headshot_back') {
        const t = Math.min(1, this.deathTimer / 0.52);
        const ease = 1 - Math.pow(1 - t, 3);
        const bounce = t > 0.7 ? Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.04 : 0;
        b.pelvis.position.y = THREE.MathUtils.lerp(0.94, 0.2, ease) + bounce;
        b.pelvis.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.49, ease);
        b.pelvis.rotation.z = THREE.MathUtils.lerp(0, this.deathRollDir * 0.26, ease);
        b.head.rotation.x = THREE.MathUtils.lerp(b.head.rotation.x, -0.78, ease);
        b.leftKnee.rotation.x = THREE.MathUtils.lerp(b.leftKnee.rotation.x, 0.58, ease);
        b.rightKnee.rotation.x = THREE.MathUtils.lerp(b.rightKnee.rotation.x, 0.28, ease);
        b.leftAnkle.rotation.x = 0.32 * ease;
        b.rightAnkle.rotation.x = 0.22 * ease;
        b.leftShoulder.rotation.z = THREE.MathUtils.lerp(b.leftShoulder.rotation.z, -1.24, ease);
        b.rightShoulder.rotation.z = THREE.MathUtils.lerp(b.rightShoulder.rotation.z, 1.16, ease);
        b.leftElbow.rotation.x = -0.5 * ease;
        b.rightElbow.rotation.x = -0.45 * ease;
        b.visorMat.emissiveIntensity = Math.max(0, 1.85 * (1 - ease));
        b.contactShadow.scale.setScalar(1 + ease * 0.48);
      } else if (this.deathVariant === 'crumple_knees') {
        const stage1 = Math.min(1, this.deathTimer / 0.28);
        const stage2 = Math.max(0, Math.min(1, (this.deathTimer - 0.28) / 0.42));
        const e1 = 1 - Math.pow(1 - stage1, 2);
        const e2 = 1 - Math.pow(1 - stage2, 3);
        b.pelvis.position.y = 0.94 - e1 * 0.41 - e2 * 0.33;
        b.pelvis.rotation.x = e1 * 0.26 + e2 * 1.24;
        b.pelvis.rotation.z = e2 * this.deathRollDir * 0.34;
        b.leftKnee.rotation.x = e1 * 1.65;
        b.rightKnee.rotation.x = e1 * 1.52;
        b.leftHip.rotation.x = -e1 * 0.85 + e2 * 0.35;
        b.rightHip.rotation.x = -e1 * 0.78 + e2 * 0.3;
        b.spine.rotation.x = e1 * 0.48 + e2 * 0.28;
        b.head.rotation.x = 0.42 * e1 + 0.2 * e2;
        b.leftShoulder.rotation.x = -0.4 * e2;
        b.rightShoulder.rotation.x = -0.5 * e2;
        b.leftShoulder.rotation.z = -0.6 * e2;
        b.rightShoulder.rotation.z = 0.7 * e2;
        b.visorMat.emissiveIntensity = Math.max(0, 1.85 * (1 - e2));
        b.contactShadow.scale.setScalar(1 + e2 * 0.45);
      } else {
        const t = Math.min(1, this.deathTimer / 0.56);
        const ease = 1 - Math.pow(1 - t, 3);
        b.pelvis.position.y = THREE.MathUtils.lerp(0.94, 0.2, ease);
        b.pelvis.rotation.y = THREE.MathUtils.lerp(0, this.deathRollDir * 1.4, ease);
        b.pelvis.rotation.z = THREE.MathUtils.lerp(0, this.deathRollDir * 1.45, ease);
        b.spine.rotation.y = this.deathRollDir * 0.52 * ease;
        b.head.rotation.z = -this.deathRollDir * 0.4 * ease;
        b.leftKnee.rotation.x = 0.88 * ease;
        b.rightKnee.rotation.x = 0.45 * ease;
        b.leftShoulder.rotation.z = -1.05 * ease;
        b.rightShoulder.rotation.z = 0.95 * ease;
        b.visorMat.emissiveIntensity = Math.max(0, 1.85 * (1 - ease));
        b.contactShadow.scale.setScalar(1 + ease * 0.45);
      }
      return;
    }

    if (state === 'plant') {
      b.contactShadow.scale.setScalar(1.2);
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.54, 14, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, 0, 14, dt);
      b.pelvis.rotation.set(0, 0, 0);

      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -1.1, 14, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -0.72, 14, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.62, 14, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.42, 14, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.38, 14, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.48, 14, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.48 + this.staggerPitch, 14, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, this.staggerYaw, 14, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, 0, 14, dt);

      const tapPulse = Math.pow(Math.max(0, Math.sin(this.animTime * 22)), 4);
      const digitJitter = Math.sin(this.animTime * 9) * 0.1;
      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.44 + tapPulse * 0.05 + this.headSnap, 14, dt);

      // Hold C4 out in front between hands while actively typing code
      this.carriedC4Group.visible = true;
      this.carriedC4Group.position.set(0, -0.02, 0.43);
      this.carriedC4Group.rotation.set(-Math.PI * 0.44, 0, 0);
      this.c4LedMat.color.setHex(Math.sin(this.animTime * 18) > 0 ? 0xef4444 : 0x450a0a);
      this.c4ScreenMat.color.setHex(tapPulse > 0.3 ? 0x6ee7b7 : 0x10b981);

      b.weaponMount.position.set(0.28, 0.08, -0.2);
      b.weaponMount.rotation.set(0.65, -0.75, 0.35);

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.96, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.48, 14, dt);
      b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.08, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.84, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.9 - tapPulse * 0.16, 20, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.44 + digitJitter, 18, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.08, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.98 - tapPulse * 0.22, 20, dt);
      b.visorMat.emissiveIntensity = 1.6 + tapPulse * 1.1;
      return;
    }

    if (state === 'defuse') {
      const snipWave = Math.sin(this.animTime * 9.5);
      const snipSnap = Math.pow(Math.max(0, snipWave), 3);
      const breath = Math.sin(this.animTime * 2.4 + seedPhase) * 0.012;
      b.contactShadow.scale.setScalar(1.22);
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.52 + breath, 12, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, 0, 12, dt);
      b.pelvis.rotation.set(0.14, 0.06, 0);

      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -1.16, 12, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -0.76, 12, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.66, 12, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.48, 12, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.4, 12, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.48, 12, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.56 + this.staggerPitch, 12, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, 0.08 + this.staggerYaw, 12, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -0.06, 12, dt);

      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.42 + snipSnap * 0.06 + this.headSnap, 12, dt);
      b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, Math.sin(this.animTime * 2.2) * 0.14, 10, dt);

      // Sling rifle behind back so both hands operate wire cutters & continuity probe
      b.weaponMount.position.set(0.04, 0.16, -0.26);
      b.weaponMount.rotation.set(0.35, 0.15, -0.72);
      this.leftHandProbeGroup.visible = true;
      this.rightDefusePliersGroup.visible = true;

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -1.04, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.34, 14, dt);
      b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.08, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.82, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.98 - snipSnap * 0.14, 16, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.22 + Math.sin(this.animTime * 3.1) * 0.14, 14, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.06 + snipSnap * 0.12, 16, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.88 - snipSnap * 0.24, 18, dt);
      b.visorMat.emissiveIntensity = 1.65 + snipSnap * 0.85;
      return;
    }

    if (state === 'safe_crack') {
      const dialRad = vehiclePose?.dialAngle ?? this.animTime * 2.2;
      const breath = Math.sin(this.animTime * 2.1 + seedPhase) * 0.012;
      b.contactShadow.scale.setScalar(1.2);
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.62 + breath, 12, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, -0.04, 12, dt);
      b.pelvis.position.z = THREE.MathUtils.damp(b.pelvis.position.z, 0.06, 12, dt);
      b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.16, 12, dt);
      b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, -0.16, 12, dt);
      b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, 0.05, 12, dt);

      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -1.0, 12, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -0.62, 12, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.48, 12, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.12, 12, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.46, 12, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.48, 12, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.34 + breath * 0.8 + this.staggerPitch, 12, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, 0.12 + this.staggerYaw, 12, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -0.06, 12, dt);

      // Leans ear toward safe door with left-hand acoustic probe while right hand cranks the dial & handle
      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.2 + this.headSnap, 12, dt);
      b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, 0.26, 10, dt);
      b.head.rotation.z = THREE.MathUtils.damp(b.head.rotation.z, -0.16, 10, dt);

      // Sling weapon onto back while hands work the safe dial & locking wheel
      b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.04, 12, dt);
      b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.16, 12, dt);
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, -0.26, 12, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, 0.35, 12, dt);
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.15, 12, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.72, 12, dt);

      this.leftHandProbeGroup.visible = true;
      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -1.14 + breath, 12, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.38, 12, dt);
      b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.1, 12, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.58, 12, dt);

      const dSin = Math.sin(dialRad);
      const dCos = Math.cos(dialRad);
      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -1.16 + dCos * 0.2, 18, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.22 + dSin * 0.24, 18, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.04 + dSin * 0.22, 18, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.54 - dCos * 0.22, 18, dt);
      b.visorMat.emissiveIntensity = THREE.MathUtils.damp(b.visorMat.emissiveIntensity, 2.0, 10, dt);
      return;
    }

    // Restore carried C4 mount back to backpack when not planting
    this.carriedC4Group.position.set(0, 0.2, -0.31);
    this.carriedC4Group.rotation.set(0, 0, 0);
    b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.22, 14, dt);
    b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.2, 14, dt);

    if (state === 'slide') {
      // Dynamic Low-Profile Tactical Baseball Slide
      b.contactShadow.scale.setScalar(1.38);
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.31, 18, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, 0, 16, dt);
      b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, -0.44, 16, dt);
      b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, 0.22, 16, dt);
      b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, -0.18, 16, dt);

      // Lead left leg extended forward, trailing right knee tucked underneath
      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -1.24, 18, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 0.16, 18, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.32, 18, dt);

      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, 0.36, 18, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.68, 18, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.25, 18, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.14 + this.staggerPitch, 16, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, -0.16 + this.staggerYaw, 16, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, 0.12, 16, dt);
    } else if (state === 'crouch' || state === 'crouch_walk') {
      b.contactShadow.scale.setScalar(1.12);
      const isSneaking = state === 'crouch_walk';
      const phase = this.animTime * 6.0 + seedPhase;
      const sneakAmp = isSneaking ? 0.38 * Math.min(1.2, moveSpeedRatio) : 0;
      const breath = Math.sin(this.animTime * 1.9 + seedPhase);
      const crouchBob = isSneaking
        ? (Math.cos(phase * 2) * -0.5 + 0.5) * 0.028
        : breath * 0.011;

      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.56 + crouchBob, 14, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, isSneaking ? Math.cos(phase) * 0.024 : breath * 0.012, 12, dt);
      b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.11, 14, dt);
      b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, isSneaking ? Math.sin(phase) * 0.1 : 0, 12, dt);
      b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, (isSneaking ? Math.cos(phase) * 0.04 : 0) - strafeAmount * 0.08, 12, dt);

      const lStep = (Math.sin(phase) + 0.14 * Math.sin(phase * 2)) * sneakAmp;
      const rStep = (Math.sin(phase + Math.PI) + 0.14 * Math.sin((phase + Math.PI) * 2)) * sneakAmp;
      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -1.04 - lStep, 14, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -0.84 - rStep, 14, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.46 + Math.max(0, lStep) * 0.36, 14, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 1.3 + Math.max(0, rStep) * 0.36, 14, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, -0.42 + Math.sin(phase - 0.5) * sneakAmp * 0.35, 14, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, -0.46 + Math.sin(phase + Math.PI - 0.5) * sneakAmp * 0.35, 14, dt);

      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.23 + breath * 0.018 + this.staggerPitch, 12, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, (isSneaking ? -Math.sin(phase) * 0.08 : 0) + this.staggerYaw, 12, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -strafeAmount * 0.08, 12, dt);
    } else if (state === 'jump') {
      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 1.0, 14, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(b.pelvis.position.x, 0, 14, dt);
      b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, 0.08, 12, dt);
      b.pelvis.rotation.y = THREE.MathUtils.damp(b.pelvis.rotation.y, 0, 12, dt);
      b.pelvis.rotation.z = THREE.MathUtils.damp(b.pelvis.rotation.z, -strafeAmount * 0.08, 12, dt);
      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -0.96, 16, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, 1.38, 16, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, 0.2, 14, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, 0.45, 16, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, 0.62, 16, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, 0.3, 14, dt);
      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.22 + this.staggerPitch, 14, dt);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, this.staggerYaw, 14, dt);
      b.spine.rotation.z = THREE.MathUtils.damp(b.spine.rotation.z, -strafeAmount * 0.1, 14, dt);
      b.contactShadow.scale.setScalar(0.75);
    } else {
      b.contactShadow.scale.setScalar(1.0);
      const isRun = state === 'run';
      const isStrafe = state === 'strafe';
      const isMoving = state === 'walk' || isRun || isStrafe;
      const gaitFreq = isRun ? 11.8 : isStrafe ? 8.2 : 7.2;
      const strideAmp = isMoving
        ? (isRun ? 0.94 : isStrafe ? 0.54 : 0.66) * Math.min(1.24, Math.max(0.45, moveSpeedRatio))
        : 0;
      const phase = this.animTime * gaitFreq + seedPhase;
      const idleBreath = Math.sin(this.animTime * 1.7 + seedPhase);
      const idleShift = Math.sin(this.animTime * 0.78 + seedPhase);

      // Athletic biomechanic gait: quick forward drive, crisp heel-strike, natural weight transfer
      const lSwing = isMoving ? (Math.sin(phase) + 0.18 * Math.sin(phase * 2)) * strideAmp : 0;
      const rSwing = isMoving ? (Math.sin(phase + Math.PI) + 0.18 * Math.sin((phase + Math.PI) * 2)) * strideAmp : 0;
      const lKneeFlex = isMoving
        ? Math.max(0.06, Math.sin(phase + 0.78) * (isRun ? 1.38 : 0.84) + Math.max(0, -Math.sin(phase)) * 0.16)
        : 0.12 + idleBreath * 0.025;
      const rKneeFlex = isMoving
        ? Math.max(0.06, Math.sin(phase + Math.PI + 0.78) * (isRun ? 1.38 : 0.84) + Math.max(0, -Math.sin(phase + Math.PI)) * 0.16)
        : 0.12 - idleBreath * 0.015;

      // Pronounced heel-strike & toe-off ankle roll
      const lAnklePitch = isMoving
        ? Math.sin(phase - 0.66) * (isRun ? 0.52 : 0.38) + 0.2 * Math.sin(phase * 2) * (isRun ? 0.42 : 0.28)
        : -0.04;
      const rAnklePitch = isMoving
        ? Math.sin(phase + Math.PI - 0.66) * (isRun ? 0.52 : 0.38) + 0.2 * Math.sin((phase + Math.PI) * 2) * (isRun ? 0.42 : 0.28)
        : -0.04;

      const squashDip = this.landingSquash * 0.26;
      const doubleBounce = 0.5 - 0.5 * Math.cos(phase * 2 - 0.38);
      const bobY = isMoving
        ? doubleBounce * (isRun ? 0.11 : 0.056) - (isRun ? 0.038 : 0.01)
        : idleBreath * 0.02;

      b.pelvis.position.y = THREE.MathUtils.damp(b.pelvis.position.y, 0.94 + bobY - squashDip, 15, dt);
      b.pelvis.position.x = THREE.MathUtils.damp(
        b.pelvis.position.x,
        isMoving ? Math.cos(phase) * (isRun ? 0.05 : 0.038) : idleShift * 0.026,
        13,
        dt
      );
      b.pelvis.rotation.x = THREE.MathUtils.damp(b.pelvis.rotation.x, isRun ? 0.14 : 0.025, 13, dt);
      b.pelvis.rotation.y = THREE.MathUtils.damp(
        b.pelvis.rotation.y,
        isMoving ? Math.sin(phase) * (isRun ? 0.22 : 0.15) : idleShift * 0.05,
        13,
        dt
      );
      b.pelvis.rotation.z = THREE.MathUtils.damp(
        b.pelvis.rotation.z,
        (isMoving ? Math.cos(phase) * 0.072 : idleShift * 0.03) - strafeAmount * 0.16,
        12,
        dt
      );

      b.leftHip.rotation.x = THREE.MathUtils.damp(b.leftHip.rotation.x, -lSwing - this.landingSquash * 0.36 - (isMoving ? 0 : 0.04), 15, dt);
      b.rightHip.rotation.x = THREE.MathUtils.damp(b.rightHip.rotation.x, -rSwing - this.landingSquash * 0.36 + (isMoving ? 0 : 0.02), 15, dt);
      b.leftKnee.rotation.x = THREE.MathUtils.damp(b.leftKnee.rotation.x, lKneeFlex + this.landingSquash * 0.72, 15, dt);
      b.rightKnee.rotation.x = THREE.MathUtils.damp(b.rightKnee.rotation.x, rKneeFlex + this.landingSquash * 0.72, 15, dt);
      b.leftAnkle.rotation.x = THREE.MathUtils.damp(b.leftAnkle.rotation.x, lAnklePitch - this.landingSquash * 0.26, 15, dt);
      b.rightAnkle.rotation.x = THREE.MathUtils.damp(b.rightAnkle.rotation.x, rAnklePitch - this.landingSquash * 0.26, 15, dt);

      const targetLean = isRun ? 0.32 : isMoving ? 0.12 : 0.045 + idleBreath * 0.026;
      b.spine.rotation.x = THREE.MathUtils.damp(
        b.spine.rotation.x,
        targetLean + this.staggerPitch + this.landingSquash * 0.24 - this.fireRecoil * 0.07,
        13,
        dt
      );
      b.spine.rotation.y = THREE.MathUtils.damp(
        b.spine.rotation.y,
        (isMoving ? -Math.sin(phase) * (isRun ? 0.2 : 0.13) : -idleShift * 0.045) + this.staggerYaw,
        13,
        dt
      );
      b.spine.rotation.z = THREE.MathUtils.damp(
        b.spine.rotation.z,
        (isMoving ? -Math.cos(phase) * 0.045 : -idleShift * 0.022) - strafeAmount * 0.14,
        12,
        dt
      );
    }

    // Natural head stabilization & idle patrol scanning
    const idleHeadScan = state === 'idle' ? Math.sin(this.animTime * 0.65 + seedPhase) * 0.22 : 0;
    b.head.rotation.x = THREE.MathUtils.damp(
      b.head.rotation.x,
      THREE.MathUtils.clamp(-aimPitch * 0.48, -0.38, 0.38) +
        (state === 'idle' ? Math.sin(this.animTime * 1.7 + seedPhase) * 0.026 : 0) +
        this.headSnap,
      13,
      dt
    );
    b.head.rotation.y = THREE.MathUtils.damp(
      b.head.rotation.y,
      idleHeadScan + (state === 'run' ? Math.sin(this.animTime * 11.8 + seedPhase) * 0.06 : 0),
      10,
      dt
    );
    b.head.rotation.z = THREE.MathUtils.damp(
      b.head.rotation.z,
      state === 'idle' ? Math.sin(this.animTime * 0.78 + seedPhase) * 0.032 : -strafeAmount * 0.07,
      10,
      dt
    );

    // 3rd-Person Upper Body: Damped transitions across Grenade Throw, Melee Slash, Reload, Sprint Carry, or Aim Fire
    const idleArmBreath = state === 'idle' ? Math.sin(this.animTime * 1.7 + seedPhase) * 0.036 : 0;
    const walkArmSway =
      state === 'walk' || state === 'strafe'
        ? Math.sin(this.animTime * (state === 'strafe' ? 8.4 : 7.4) + seedPhase) * 0.065
        : 0;

    if (this.grenadeThrowTimer > 0 || state === 'throw_grenade') {
      const p = this.grenadeThrowTimer > 0 ? 1 - this.grenadeThrowTimer / 0.56 : 0.5;
      this.handGrenadeGroup.visible = p < 0.52;
      b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.18, 16, dt);
      b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.14, 16, dt);
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.22, 16, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, 0.35, 16, dt);
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.5, 16, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.35, 16, dt);

      if (p < 0.42) {
        const t = p / 0.42;
        const e = t * t * (3 - 2 * t);
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, -0.45 * e, 16, dt);
        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, -0.15 * e, 16, dt);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -2.45 * e, 22, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.35 * e, 22, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.28 * e, 22, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.75 * e, 22, dt);
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -1.25 * e, 20, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.25 * e, 20, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.35 * e, 20, dt);
      } else {
        const t = (p - 0.42) / 0.58;
        const whip = Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5);
        b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, 0.34 * whip, 20, dt);
        b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.24 * whip, 20, dt);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, THREE.MathUtils.lerp(-2.45, -0.35, whip), 24, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, THREE.MathUtils.lerp(-0.35, 0.28, whip), 24, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, THREE.MathUtils.lerp(0.28, -0.18, whip), 24, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, THREE.MathUtils.lerp(-0.75, -0.2, whip), 24, dt);
        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.55, 18, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.75, 18, dt);
      }
    } else if (this.meleeSwingTimer > 0 || state === 'melee_swing') {
      const mp = this.meleeSwingTimer > 0 ? 1 - this.meleeSwingTimer / 0.34 : (this.animTime * 2.9) % 1;
      const slash = Math.sin(mp * Math.PI);
      b.spine.rotation.y = THREE.MathUtils.damp(b.spine.rotation.y, (mp < 0.45 ? -0.38 : 0.48) * slash, 20, dt);
      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -1.68 + slash * 1.42, 24, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.68 - mp * 1.32, 24, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.38 + mp * 0.9, 24, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.52 - slash * 0.48, 24, dt);
      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.62, 18, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.32, 18, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.86, 18, dt);
    } else if (state === 'medkit_heal') {
      // Third-person healing animation: left hand holds medkit case, right hand wraps bandage across arm/chest
      this.medkitGroup.visible = true;
      const wrapWave = Math.sin(this.animTime * 8.5);
      const wrapLift = Math.cos(this.animTime * 8.5);
      b.weaponMount.position.set(0.04, 0.16, -0.26);
      b.weaponMount.rotation.set(0.35, 0.15, -0.72);
      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.34, 12, dt);
      b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, 0.12, 12, dt);
      b.spine.rotation.x = THREE.MathUtils.damp(b.spine.rotation.x, 0.18 + this.staggerPitch, 12, dt);

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.96, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.56, 14, dt);
      b.leftShoulder.rotation.z = THREE.MathUtils.damp(b.leftShoulder.rotation.z, 0.14, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -1.16, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.92 + wrapLift * 0.18, 18, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.46 + wrapWave * 0.24, 18, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, -0.14 + wrapWave * 0.16, 18, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.24 - wrapLift * 0.22, 18, dt);
    } else if (this.reloadTimer > 0 || state === 'reload') {
      if (this.reloadTimer > 0) this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      const p = this.reloadTimer > 0 ? 1 - this.reloadTimer / 1.5 : (this.animTime * 0.72) % 1;
      const tilt = Math.sin(p * Math.PI);
      b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.16, 14, dt);
      b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.18, 14, dt);
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.3, 14, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, 0.42 * tilt, 16, dt);
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.56 * tilt, 16, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.6 * tilt, 16, dt);
      const magPull = p < 0.5 ? Math.sin(p * 2 * Math.PI * 0.5) : 1 - (p - 0.5) * 2;
      this.weaponMag.position.y = -0.11 - Math.max(0, magPull) * 0.26;
      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.22 * tilt, 12, dt);
      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.52 - tilt * 0.44 + magPull * 0.28, 16, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.52, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -1.28 + magPull * 0.56, 16, dt);
      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.74 + tilt * 0.18, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -0.96, 14, dt);
    } else if (this.inspectTimer > 0 || state === 'inspect') {
      // Third-person weapon inspection synced for everyone to see!
      const p = this.inspectTimer > 0 ? 1 - this.inspectTimer / 2.6 : (this.animTime * 0.42) % 1;
      const env = Math.sin(p * Math.PI);
      const isMeleeInspect = this.activeSlot === 'melee' || this.inspectVariant !== 'rifle';
      b.head.rotation.x = THREE.MathUtils.damp(b.head.rotation.x, 0.24 * env, 12, dt);
      b.head.rotation.y = THREE.MathUtils.damp(b.head.rotation.y, Math.sin(p * Math.PI * 2) * 0.22, 12, dt);
      if (isMeleeInspect) {
        // Karambit ring spin / Butterfly balisong flip / Knife flourish in raised right hand!
        const spinWave =
          this.inspectVariant === 'karambit'
            ? Math.sin(p * Math.PI * 6)
            : this.inspectVariant === 'butterfly'
            ? Math.sin(p * Math.PI * 8)
            : Math.sin(p * Math.PI * 3);
        const flipAngle =
          this.inspectVariant === 'karambit'
            ? p * Math.PI * 6
            : this.inspectVariant === 'butterfly'
            ? Math.sin(p * Math.PI * 8) * 1.4
            : Math.sin(p * Math.PI * 2) * 0.9;
        this.meleeGroup.rotation.set(Math.PI * 0.45 + flipAngle, spinWave * 0.55, spinWave * 0.4);
        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -1.22 - env * 0.16 + spinWave * 0.12, 18, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.28 + Math.sin(p * Math.PI * 2) * 0.32, 18, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.22 + spinWave * 0.24, 18, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.12 - env * 0.24, 18, dt);

        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.78 - env * 0.14, 14, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.44, 14, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -1.02, 14, dt);
      } else {
        // Firearm inspection: raise gun up across chest, roll left & right to examine receiver & mag
        const rollWave = Math.sin(p * Math.PI * 2);
        b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.08, 14, dt);
        b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.24, 14, dt);
        b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.34, 14, dt);
        b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, -0.22 * env, 14, dt);
        b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.58 * env + rollWave * 0.25, 14, dt);
        b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, rollWave * 0.65, 14, dt);

        b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -1.04 + rollWave * 0.14, 14, dt);
        b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.22, 14, dt);
        b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, rollWave * 0.18, 14, dt);
        b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.16, 14, dt);

        b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -1.08 - rollWave * 0.16, 14, dt);
        b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.64, 14, dt);
        b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -1.12, 14, dt);
      }
    } else if (state === 'run' && this.fireRecoil < 0.05) {
      // Tactical Sprint Carry across chest + rhythmic natural arm swing
      this.weaponMag.position.y = -0.11;
      const runPhase = this.animTime * 12.2 + seedPhase;
      const armPump = Math.sin(runPhase) * 0.24;
      b.weaponMount.position.x = THREE.MathUtils.damp(b.weaponMount.position.x, 0.14, 14, dt);
      b.weaponMount.position.y = THREE.MathUtils.damp(b.weaponMount.position.y, 0.14, 14, dt);
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.25, 14, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, 0.18 + Math.cos(runPhase) * 0.05, 14, dt);
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0.46, 14, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, -0.22, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.78 + armPump * 0.42, 14, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, 0.22, 14, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.04, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.08 + armPump * 0.15, 14, dt);

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.82 - armPump * 0.55, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.65, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.96 - armPump * 0.15, 14, dt);
    } else if (this.activeSlot === 'melee') {
      // Ready Melee Combat Stance with subtle breathing/stride sway
      this.weaponMag.position.y = -0.11;
      this.meleeGroup.rotation.set(Math.PI * 0.45, 0, 0);
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, 0.26, 14, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(b.weaponMount.rotation.x, idleArmBreath * 0.5, 14, dt);
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, 0, 14, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, 0, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, -0.68 + idleArmBreath + walkArmSway, 14, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, -0.14, 14, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0.14, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, -1.05 - idleArmBreath * 0.5, 14, dt);

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, -0.58 + idleArmBreath - walkArmSway, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, 0.32, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, -0.95 + idleArmBreath * 0.5, 14, dt);
    } else {
      this.weaponMag.position.y = -0.11;
      const recoilKick = this.fireRecoil;
      const isPistol = this.activeSlot === 'secondary';
      b.weaponMount.position.z = THREE.MathUtils.damp(b.weaponMount.position.z, (isPistol ? 0.34 : 0.28) - recoilKick * 0.08, 18, dt);
      b.weaponMount.rotation.x = THREE.MathUtils.damp(
        b.weaponMount.rotation.x,
        THREE.MathUtils.clamp(-aimPitch * 0.7, -0.45, 0.45) - recoilKick * (isPistol ? 0.24 : 0.16) + idleArmBreath * 0.45,
        18,
        dt
      );
      b.weaponMount.rotation.y = THREE.MathUtils.damp(b.weaponMount.rotation.y, walkArmSway * 0.35, 14, dt);
      b.weaponMount.rotation.z = THREE.MathUtils.damp(b.weaponMount.rotation.z, 0, 14, dt);

      b.rightShoulder.rotation.x = THREE.MathUtils.damp(b.rightShoulder.rotation.x, (isPistol ? -1.18 : -0.78) - recoilKick * 0.18 + idleArmBreath + walkArmSway * 0.45, 14, dt);
      b.rightShoulder.rotation.y = THREE.MathUtils.damp(b.rightShoulder.rotation.y, isPistol ? 0.12 : -0.18, 14, dt);
      b.rightShoulder.rotation.z = THREE.MathUtils.damp(b.rightShoulder.rotation.z, 0, 14, dt);
      b.rightElbow.rotation.x = THREE.MathUtils.damp(b.rightElbow.rotation.x, (isPistol ? -0.42 : -0.95) - idleArmBreath * 0.5, 14, dt);

      b.leftShoulder.rotation.x = THREE.MathUtils.damp(b.leftShoulder.rotation.x, (isPistol ? -1.12 : -0.92) - recoilKick * 0.14 + idleArmBreath - walkArmSway * 0.45, 14, dt);
      b.leftShoulder.rotation.y = THREE.MathUtils.damp(b.leftShoulder.rotation.y, isPistol ? 0.48 : 0.58, 14, dt);
      b.leftElbow.rotation.x = THREE.MathUtils.damp(b.leftElbow.rotation.x, (isPistol ? -0.46 : -0.92) + idleArmBreath * 0.5, 14, dt);
    }

    if (state === 'windup') {
      b.visorMat.emissiveIntensity = 2.5 + Math.sin(this.animTime * 28) * 1.3;
    } else {
      b.visorMat.emissiveIntensity = THREE.MathUtils.damp(b.visorMat.emissiveIntensity, 1.85, 10, dt);
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }
}
