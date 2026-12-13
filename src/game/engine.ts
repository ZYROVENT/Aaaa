import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ActiveWeatherKind,
  ALL_WEAPONS,
  AMMO_PRICE,
  ARMOR_PRICE,
  COSMETIC_KILL_EFFECTS,
  CosmeticLoadout,
  createInitialWeaponStates,
  CriminalPhase,
  CtfFlagStatus,
  DEFAULT_COSMETICS,
  DEFAULT_LOADOUT,
  DIFFICULTY_CONFIG,
  DifficultyId,
  EnemyArchetype,
  FuelType,
  GAME_MODE_CONFIG,
  GameModeId,
  GamePhase,
  HudSnapshot,
  isMeleeWeapon,
  isTeamGameMode,
  KillFeedEntry,
  LoadoutSelection,
  MAP_CONFIG,
  MapId,
  RadarBlip,
  RoomChatMessage,
  ScoreboardEntry,
  TeamId,
  TimeOfDayPreset,
  WEAPON_SPECS,
  WeaponId,
  WeaponRuntimeState,
  WeatherPreset,
  WorldMapBlip,
} from './types';
import { SoundEngine } from './audio';
import { createTextureBank, TextureBank } from './textures';
import { ArenaWorld, BuildingElevator } from './arena';
import { HeistSpot } from './cityBuilder';
import { BOT_CT_CLAN_TAGS, BOT_T_CLAN_TAGS } from './clans';
import {
  buildVehicleEntity,
  VEHICLE_SPECS,
  VehicleEntity,
  VehicleSpec,
} from './vehicles';
import { CustomMapBlueprint, loadSavedCustomMap } from './mapBlueprints';
import { BotWeaponSlot, CharacterRig, RigAnimState } from './characterRig';
import { HealBodyZone, ViewmodelRig } from './weapons';
import { ParticlePool } from './particles';
import {
  MultiplayerSession,
  RemotePlayerPayload,
  RemoteVehiclePayload,
  ServerWsEvent,
} from './multiplayerClient';
import {
  createRemoteNameplateSprite,
  disposeRemotePlayer,
  RemotePlayerEntity,
  sanitizeCosmeticLoadout,
  stampRemoteClientHitMeshes,
  weaponIdToRigSlot,
} from './remotePlayer';

/** Surtidores repartidos por la ciudad: cada uno acepta sus combustibles */
const REFUEL_STATIONS: Array<{
  x: number;
  z: number;
  radius: number;
  name: string;
  fuels: FuelType[];
}> = [
  { x: -112, z: -82, radius: 19, name: 'Gasolinera V8 Norte', fuels: ['gas', 'diesel', 'electric'] },
  { x: 108, z: 82, radius: 19, name: 'Gasolinera Aeropuerto Sur', fuels: ['gas', 'diesel', 'electric'] },
  { x: 39, z: -158, radius: 15, name: 'Electrolinera Comisaria', fuels: ['electric'] },
];

const IGNITION_ZONE_START = 0.62;
const IGNITION_ZONE_END = 0.84;

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(target, current + maxDelta);
  if (current > target) return Math.max(target, current - maxDelta);
  return target;
}

interface RocketProjectile {
  mesh: THREE.Group;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  smokeTimer: number;
}

interface GrenadeProjectile {
  mesh: THREE.Group;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuseTimer: number;
  bounces: number;
  ownerKind: 'player' | 'bot';
  ownerName: string;
  ownerTeam: TeamId;
  ownerBot?: BotEntity;
}

interface BotEntity {
  id: number;
  name: string;
  clanTag: string;
  team: TeamId;
  archetype: EnemyArchetype;
  weaponKind: 'rifle' | 'smg' | 'sniper';
  weaponLabel: string;
  activeSlot: BotWeaponSlot;
  rig: CharacterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'alive' | 'dead';
  animState: RigAnimState;
  mag: number;
  maxMag: number;
  secondaryMag: number;
  secondaryMaxMag: number;
  reloadTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstTick: number;
  strafeDir: number;
  strafeTimer: number;
  jumpCooldown: number;
  isGrounded: boolean;
  slideTimer: number;
  slideCooldown: number;
  slideDir: THREE.Vector3;
  crouchTimer: number;
  crouchCooldown: number;
  slideDustTimer: number;
  grenades: number;
  grenadeCooldown: number;
  grenadeThrowTimer: number;
  grenadeThrowTarget: THREE.Vector3;
  grenadeThrowReleased: boolean;
  meleeCooldown: number;
  waypointTarget: THREE.Vector3;
  waypointTimer: number;
  lastKnownPos: THREE.Vector3;
  memoryTimer: number;
  reactionTimer: number;
  wasTrackingLos: boolean;
  stuckTimer: number;
  lastCheckPos: THREE.Vector3;
  avoidDir: number;
  avoidTimer: number;
  respawnTimer: number;
  ragdollTimer: number;
  isExplosiveDeath: boolean;
  deathCleanupDone: boolean;
  kills: number;
  deaths: number;
  criminalPhase: CriminalPhase;
  robberCooldown: number;
  robberDecisionTimer: number;
  aiScanTimer: number;
  cachedTargetKind: 'player' | 'bot' | null;
  cachedTargetBotId: number | null;
  cachedHasLos: boolean;
  ridingVehicleId: number | null;
  ridingSeatIndex: number;
  driveByTimer: number;
  dismountVehicleId: number | null;
  dismountProgress: number;
  driveStuckTimer: number;
  driveReverseTimer: number;
  driveAvoidSign: -1 | 1;
  driveRecoveryCount: number;
  driveLastPos: THREE.Vector3;
}

interface TargetActor {
  kind: 'player' | 'bot';
  bot?: BotEntity;
  pos: THREE.Vector3;
  team: TeamId;
}

interface FlagState {
  team: 'ct' | 't';
  status: CtfFlagStatus;
  pos: THREE.Vector3;
  dropTimer: number;
  carrierKind: 'player' | 'bot' | null;
  carrierBotId: number | null;
}

const CT_BOT_NAMES = [
  'Sgto. Vega',
  'SWAT Miller',
  'Oficial Cruz',
  'Cap. Kane',
  'Tte. Frost',
  'Agente Silva',
  'SWAT Díaz',
  'Cmdte. Vance',
];
const T_BOT_NAMES = [
  'El Jefe',
  'Sombra',
  'Cobra',
  'Chacal',
  'Cuervo',
  'Navaja',
  'Fénix',
  'Víbora',
];

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _rayDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _envSkyCol = new THREE.Color();
const _envFogCol = new THREE.Color();
const _envHemiSkyCol = new THREE.Color();
const _envHemiGroundCol = new THREE.Color();
const _envKeyCol = new THREE.Color();
const _envRimCol = new THREE.Color();
const _envCloudCol = new THREE.Color();
const _envTmpColA = new THREE.Color();
const _envTmpColB = new THREE.Color();

const BEST_SCORE_KEY = 'kestrel_protocol_best_score';

export class FpsGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private isLowSpecMobile: boolean;
  private shadowsEnabled: boolean;
  private shadowFrameCounter = 0;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureBank;
  private arena: ArenaWorld;
  private particles: ParticlePool;
  private viewmodel: ViewmodelRig;
  private audio = new SoundEngine();

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;
  private explosionLight: THREE.PointLight;
  private muzzleLightTimer = 0;
  private explosionLightTimer = 0;

  private raycaster = new THREE.Raycaster();
  private lastFrameAt = 0;
  private elapsedSinceStart = 0;
  private frameId = 0;
  private disposed = false;

  // Game Loop, Map, Cosmetics & Mode State
  private phase: GamePhase = 'title';
  private mapId: MapId = 'justice_city';
  private customBlueprint: CustomMapBlueprint | null = loadSavedCustomMap();
  private renderingSuspended = false;
  private mode: GameModeId = 'ciudad';
  private difficulty: DifficultyId = 'veteran';
  private roomName = 'Sala #01 · Ciudad Central (16J)';
  private maxPlayers = 16;
  private playerClanTag: string | null = 'SWAT';
  private playerClanColor: string | null = '#38BDF8';
  private heistBankTotal = 0;
  private activeHeistTarget: HeistSpot | null = null;
  private nearbyElevatorState: { elevator: BuildingElevator; inside: boolean; playerFloor: number } | null = null;
  private heistTickTimer = 0;
  private playerCriminalPhase: CriminalPhase = 'civilian';
  private wantedCooldown = 0;
  private cosmetics: CosmeticLoadout = { ...DEFAULT_COSMETICS };
  private pointerLocked = false;
  private pointerLockFailed = false;
  private sensitivity = 1.0;
  private adsSensitivity = 0.75;
  private invertY = false;
  private viewDistanceOverride: number | null = null;

  // Dynamic Weather & Time-of-Day System (20 min full day + ~1 rainy day in 4)
  private weatherPreset: WeatherPreset = 'auto';
  private activeWeatherKind: ActiveWeatherKind = 'clear';
  private timeOfDayPreset: TimeOfDayPreset = 'dynamic';
  private currentClockHour = 9.0;
  private worldDay = 1;
  private autoDayFallbackTimer = 0;
  private rainDayDeck: Array<'clear' | 'rain' | 'storm'> = [];
  private todayWeatherKind: 'clear' | 'rain' | 'storm' = 'clear';
  private rainWindowStart = 11;
  private rainWindowEnd = 19;
  private weatherFogFactor = 0;
  private weatherRainFactor = 0;
  private weatherStormFactor = 0;
  private lightningTimer = 6.5;
  private lightningFlash = 0;
  private sunShadowAngleKey = -999;
  private hasJoinedMatchOnce = false;
  private frameCounter = 0;

  private celestialGroup = new THREE.Group();
  private skyDomeMesh: THREE.Mesh | null = null;
  private skyDomeUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunGlowColor: { value: THREE.Color };
    uSunGlowStrength: { value: number };
  } | null = null;
  private sunMesh: THREE.Mesh | null = null;
  private sunHaloMesh: THREE.Mesh | null = null;
  private moonMesh: THREE.Mesh | null = null;
  private starPoints: THREE.Points | null = null;
  private starMat: THREE.PointsMaterial | null = null;
  private weatherTextures: THREE.Texture[] = [];
  private rainLines: THREE.LineSegments | null = null;
  private rainMat: THREE.LineBasicMaterial | null = null;
  private rainPositions = new Float32Array(0);
  private rainDropsX = new Float32Array(0);
  private rainDropsY = new Float32Array(0);
  private rainDropsZ = new Float32Array(0);
  private rainDropsSpeed = new Float32Array(0);
  private rainDropCount = 0;
  private splashLines: THREE.LineSegments | null = null;
  private splashMat: THREE.LineBasicMaterial | null = null;
  private splashPositions = new Float32Array(0);
  private splashLife = new Float32Array(0);
  private splashX = new Float32Array(0);
  private splashY = new Float32Array(0);
  private splashZ = new Float32Array(0);
  private splashCount = 0;
  private weatherGeometries: THREE.BufferGeometry[] = [];
  private weatherMaterials: THREE.Material[] = [];

  // Player Physics & Combat
  private playerPos = new THREE.Vector3(0, 0, -35);
  private playerVel = new THREE.Vector3();
  private playerAlive = true;
  private yaw = Math.PI;
  private pitch = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private footstepTimer = 0;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDir = new THREE.Vector3();
  private crouchToggle = false;
  private cKeyDownTime = 0;
  private cSlideTriggered = false;
  private slideBufferTimer = 0;
  private bhopWindowTimer = 0;
  private slideDustTimer = 0;
  private meleeCooldown = 0;
  private vaultCooldown = 0;
  private cameraHeightOffset = 0;
  private cameraRoll = 0;
  private landDipY = 0;
  private stepSmoothY = 0;

  private health = 100;
  private maxHealth = 100;
  private zoneDamage: Record<HealBodyZone, number> = {
    left_arm: 0,
    right_arm: 0,
    torso: 0,
    left_leg: 0,
    right_leg: 0,
  };
  private armor = 100;
  private maxArmor = 100;
  private money = 1600;

  // Match & Round Scoring
  private score = 0;
  private bestScore = 0;
  private round = 1;
  private readonly maxRounds = 5;
  private ctScore = 0;
  private tScore = 0;
  private playerTeamChoice: 'ct' | 't' = 'ct';
  private roundEndingTimer = 0;
  private roundEndResolved = false;
  private playerDeadSpectateTimer = 0;
  private roundBanner: string | null = null;
  private roundSubBanner: string | null = null;
  private roundBannerTimer = 0;

  // CTF Match & Loot Bag State
  private ctfCtCaptures = 0;
  private ctfTCaptures = 0;
  private readonly ctfMaxCaptures = 3;
  private ctFlag!: FlagState;
  private tFlag!: FlagState;

  // Heist Vault C4 Mode State
  private bombState = {
    status: 'carrying' as 'carrying' | 'dropped' | 'planted' | 'defused' | 'exploded',
    site: null as 'A' | 'B' | null,
    targetSite: 'A' as 'A' | 'B',
    pos: new THREE.Vector3(),
    carrierKind: 'bot' as 'player' | 'bot' | null,
    carrierBotId: null as number | null,
    plantProgress: 0,
    timer: 40,
    maxTimer: 40,
    defuseProgress: 0,
    beepTimer: 0,
    defuseTickTimer: 0,
  };
  private c4Equipped = false;
  private c4BeepTimer = 0;
  private c4BeepStep = 0;
  private wasDefusingC4 = false;
  private defuseWireTarget: 0 | 1 | 2 = 0;
  private defuseWireBoosted = false;

  private killCallout: HudSnapshot['killCallout'] = null;
  private killCalloutTimer = 0;

  private combo = 0;
  private comboTimer = 0;
  private kills = 0;
  private deaths = 0;
  private headshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;

  // Weapons, Loadout & Shop
  private loadout: LoadoutSelection = { ...DEFAULT_LOADOUT };
  private ownedWeapons = new Set<WeaponId>([
    DEFAULT_LOADOUT.primary,
    DEFAULT_LOADOUT.secondary,
    DEFAULT_LOADOUT.melee,
  ]);
  private shopOpen = false;
  private activeWeapon: WeaponId = DEFAULT_LOADOUT.primary;
  private weaponStates: Record<WeaponId, WeaponRuntimeState> = createInitialWeaponStates();
  private rockets: RocketProjectile[] = [];
  private rocketGeometries: THREE.BufferGeometry[] = [];
  private rocketMaterials: THREE.Material[] = [];
  private grenades = 1;
  private readonly maxGrenades = 2;
  private grenadeEquipped = false;
  private grenadeThrowTimer = 0;
  private grenadeThrowReleased = false;
  private medkits = 1;
  private readonly maxMedkits = 3;
  private medkitEquipped = false;
  private medkitHealProgress = 0;
  private preSpecialWeapon: WeaponId = DEFAULT_LOADOUT.primary;
  private grenadePool: GrenadeProjectile[] = [];
  private grenadeGeometries: THREE.BufferGeometry[] = [];
  private grenadeMaterials: THREE.Material[] = [];
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.85;
  private recoilPitchOffset = 0;
  private recoilYawOffset = 0;

  // Game Feel: Hitstop, Shake, Indicators
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private hitMarkerType: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private damageIndicatorAngle: number | null = null;
  private damageIndicatorTimer = 0;
  private killFeed: KillFeedEntry[] = [];
  private nextKillFeedId = 1;

  // Input Tracking
  private keys = new Set<string>();
  private mouseFireHeld = false;
  private mouseFireJustPressed = false;
  private mouseAdsHeld = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private showScoreboard = false;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualThrottle = 0;
  private virtualSprint = false;
  private virtualCrouch = false;
  private virtualAds = false;
  private virtualDefuse = false;
  private virtualAscend = false;
  private virtualDescend = false;
  private virtualIgnition = false;
  private virtualRefuel = false;
  private refuelPuffTimer = 0;

  // Lobby Safe-Cracking Minigame
  private safeCrack = {
    active: false,
    heistId: '',
    title: '',
    reward: 3400,
    targets: [22, 58, 84] as number[],
    unlockedPins: [] as number[],
    stage: 0,
    dialValue: 0,
    lastTickStep: 0,
    feedback: 'searching' as 'searching' | 'near' | 'sweet' | 'miss' | 'pin_locked',
    feedbackTimer: 0,
  };

  // Vehicles & Aircraft
  private vehicles: VehicleEntity[] = [];
  private vehicleGeometries: THREE.BufferGeometry[] = [];
  private vehicleMaterials: THREE.Material[] = [];
  private nextVehicleId = 1;
  private activeVehicleId: number | null = null;
  private activeVehicleSeat = 0;
  private nearbyVehicleId: number | null = null;
  private localInspectTimer = 0;
  private localMeleeAnimTimer = 0;
  private localFireAnimTimer = 0;
  private localThrowAnimTimer = 0;
  private chaseCamPos = new THREE.Vector3();
  private chaseCamLook = new THREE.Vector3();
  private playerVehicleRig: CharacterRig | null = null;
  private playerVehicleRigTeam: TeamId | null = null;
  private vehicleTransition = {
    active: false,
    mode: 'entering' as 'entering' | 'exiting',
    vehicleId: null as number | null,
    progress: 0,
    duration: 0.56,
    side: 1 as -1 | 1,
    startCamPos: new THREE.Vector3(),
    startCamLook: new THREE.Vector3(),
    exitPos: new THREE.Vector3(),
    exitYaw: 0,
  };
  private playerRagdoll = {
    active: false,
    timer: 0,
    duration: 2.25,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    angVelX: 0,
    angVelY: 0,
    angVelZ: 0,
    grounded: false,
    bounces: 0,
  };

  // Bots & Showcase
  private bots: BotEntity[] = [];
  private titleShowcaseRigs: CharacterRig[] = [];
  private nextBotId = 1;
  private spectateBotId: number | null = null;
  private hudSyncTimer = 0;

  // Real-time Render Multiplayer
  private mpSession: MultiplayerSession | null = null;
  private mpUnsubscribe: (() => void) | null = null;
  private isMultiplayer = false;
  private localClientId: string | null = null;
  private localPlayerName = 'Operador';
  private mpStateSendTimer = 0;
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private remoteDriverVehicleIdMap = new Map<number, string>();
  private remoteVehicleTargets = new Map<number, RemoteVehiclePayload>();
  private chatMessages: RoomChatMessage[] = [];
  private nextChatMsgId = 1;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    try {
      this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    } catch {
      this.bestScore = 0;
    }

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isCoarseTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    this.isLowSpecMobile = isCoarseTouch;
    this.shadowsEnabled = !this.isSoftwareGl && !this.isLowSpecMobile;

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.shadowsEnabled,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = this.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Sunlit Dust-7 Desert Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfb68e);
    this.scene.fog = new THREE.FogExp2(0xd6c4a4, 0.0068);

    // Mandatory Studio IBL Environment on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.08, 380);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // 3-Point Adaptive Atmosphere Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x8c704d, 0.98);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.45);
    this.keyLight.position.set(38, 68, 30);
    this.keyLight.castShadow = this.shadowsEnabled;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 148;
    const d = 44;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0006;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8bb8ff, 0.65);
    this.rimLight.position.set(-34, 26, -32);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight(0xffaa33, 0, 12, 2);
    this.camera.add(this.muzzleLight);
    this.muzzleLight.position.set(0.25, -0.15, -0.8);

    this.explosionLight = new THREE.PointLight(0xff7722, 0, 26, 1.8);
    this.scene.add(this.explosionLight);

    // Subsystems
    this.textures = createTextureBank(this.renderer);
    this.arena = new ArenaWorld(
      this.scene,
      this.textures,
      this.shadowsEnabled,
      this.mapId,
      this.customBlueprint
    );
    this.applyMapAtmosphere(this.mapId);
    this.initWeatherSystem();
    this.updateAtmosphereAndWeather(0.016, 0);
    this.particles = new ParticlePool(this.scene);
    this.viewmodel = new ViewmodelRig(this.textures);
    this.viewmodel.setCosmetics(this.cosmetics);
    this.camera.add(this.viewmodel.root);
    this.viewmodel.root.visible = false;

    this.initRocketPool();
    this.initGrenadePool();
    this.initTitleShowcaseRigs();
    this.resetCtfFlags();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastFrameAt = performance.now();
    if ((import.meta as any).env?.DEV) (window as any).__jrGame = this;
    this.scheduleNextFrame();
  }

  private initRocketPool(): void {
    const bodyGeo = new THREE.BoxGeometry(0.11, 0.11, 0.42);
    const tipGeo = new THREE.BoxGeometry(0.14, 0.14, 0.16);
    const finGeo = new THREE.BoxGeometry(0.24, 0.03, 0.12);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x45583a, metalness: 0.3, roughness: 0.55 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.3, roughness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });
    this.rocketGeometries.push(bodyGeo, tipGeo, finGeo);
    this.rocketMaterials.push(bodyMat, tipMat, glowMat);

    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.z = -0.26;
      const finH = new THREE.Mesh(finGeo, bodyMat);
      finH.position.z = 0.16;
      const finV = new THREE.Mesh(finGeo, bodyMat);
      finV.position.z = 0.16;
      finV.rotation.z = Math.PI * 0.5;
      const flame = new THREE.Mesh(tipGeo, glowMat);
      flame.scale.set(0.65, 0.65, 0.9);
      flame.position.z = 0.28;
      group.add(body, tip, finH, finV, flame);
      group.visible = false;
      this.scene.add(group);
      this.rockets.push({
        mesh: group,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        smokeTimer: 0,
      });
    }
  }

  private clearRockets(): void {
    for (let i = 0; i < this.rockets.length; i++) {
      this.rockets[i].active = false;
      this.rockets[i].mesh.visible = false;
    }
  }

  private initGrenadePool(): void {
    const bodyGeo = new THREE.BoxGeometry(0.14, 0.18, 0.14);
    const bandGeo = new THREE.BoxGeometry(0.15, 0.035, 0.15);
    const capGeo = new THREE.BoxGeometry(0.08, 0.05, 0.08);
    const spoonGeo = new THREE.BoxGeometry(0.03, 0.11, 0.04);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.6, metalness: 0.2 });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.75, roughness: 0.3 });

    this.grenadeGeometries.push(bodyGeo, bandGeo, capGeo, spoonGeo);
    this.grenadeMaterials.push(bodyMat, bandMat, metalMat);

    for (let i = 0; i < 10; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.position.y = 0.035;
      const cap = new THREE.Mesh(capGeo, metalMat);
      cap.position.y = 0.115;
      const spoon = new THREE.Mesh(spoonGeo, metalMat);
      spoon.position.set(0.08, 0.04, 0);
      grp.add(body, band, cap, spoon);
      grp.visible = false;
      this.scene.add(grp);
      this.grenadePool.push({
        mesh: grp,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        fuseTimer: 0,
        bounces: 0,
        ownerKind: 'player',
        ownerName: 'Tú',
        ownerTeam: 'ct',
      });
    }
  }

  private clearGrenades(): void {
    for (let i = 0; i < this.grenadePool.length; i++) {
      this.grenadePool[i].active = false;
      this.grenadePool[i].mesh.visible = false;
    }
  }

  private initTitleShowcaseRigs(): void {
    const configs: Array<{ arch: EnemyArchetype; team: TeamId; x: number; z: number; rot: number }> = [
      { arch: 'trooper', team: 'ct', x: -3.2, z: -5.5, rot: 0.25 },
      { arch: 'juggernaut', team: 'ct', x: 3.4, z: -6.2, rot: -0.3 },
      { arch: 'trooper', team: 't', x: -2.8, z: 5.5, rot: Math.PI - 0.2 },
      { arch: 'rusher', team: 't', x: 3.2, z: 6.0, rot: Math.PI + 0.25 },
    ];
    configs.forEach((c, idx) => {
      const rig = new CharacterRig(
        900 + idx,
        c.arch,
        c.team,
        this.textures,
        this.shadowsEnabled,
        this.cosmetics
      );
      const y = this.arena.groundHeightAt(c.x, c.z);
      rig.group.position.set(c.x, y, c.z);
      rig.group.rotation.y = c.rot;
      this.scene.add(rig.group);
      this.titleShowcaseRigs.push(rig);
    });
  }

  private setTitleShowcaseVisible(visible: boolean): void {
    this.titleShowcaseRigs.forEach((r) => {
      r.group.visible = visible;
    });
  }

  private isCyberMap(): boolean {
    return (
      this.mapId === 'cyber_nexus' ||
      (this.mapId === 'custom' && this.customBlueprint?.theme === 'cyber')
    );
  }

  private applyMapAtmosphere(mapId: MapId): void {
    const isCyber =
      mapId === 'cyber_nexus' ||
      (mapId === 'custom' && this.customBlueprint?.theme === 'cyber');
    const customLarge = mapId === 'custom' && (this.customBlueprint?.arenaBounds ?? 56) >= 110;
    const isBigWorld = mapId === 'justice_city' || customLarge;

    if (isCyber) {
      this.camera.far = isBigWorld ? 820 : 320;
      this.camera.updateProjectionMatrix();
      this.scene.background = new THREE.Color(0x081222);
      this.scene.fog = new THREE.Fog(0x0c1b33, isBigWorld ? 45 : 28, isBigWorld ? 210 : 165);
    } else if (isBigWorld) {
      this.camera.far = 820;
      this.camera.updateProjectionMatrix();
      this.scene.background = new THREE.Color(0x87cefa);
      this.scene.fog = new THREE.Fog(0xbbe1fa, 55, this.isLowSpecMobile ? 185 : 215);
    } else {
      this.camera.far = 320;
      this.camera.updateProjectionMatrix();
      this.scene.background = new THREE.Color(0xcfb68e);
      this.scene.fog = new THREE.Fog(0xd6c4a4, 35, 165);
    }
    this.sunShadowAngleKey = -999;
    this.updateAtmosphereAndWeather(0.016, this.elapsedSinceStart);
  }

  private initWeatherSystem(): void {
    // Camera-centered dynamic atmospheric Sky Dome + layered celestial bodies (zero far-plane clip, zero Z-fighting)
    this.celestialGroup.name = 'WeatherCelestialGroup';

    const skyDomeGeo = new THREE.SphereGeometry(298, 28, 18);
    this.skyDomeUniforms = {
      uTopColor: { value: new THREE.Color(0x38bdf8) },
      uHorizonColor: { value: new THREE.Color(0xd6c4a4) },
      uBottomColor: { value: new THREE.Color(0x9a896c) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
      uSunGlowColor: { value: new THREE.Color(0xfef3c7) },
      uSunGlowStrength: { value: 0.65 },
    };
    const skyDomeMat = new THREE.ShaderMaterial({
      uniforms: this.skyDomeUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -1.0, 1.0);
          vec3 col;
          if (h >= 0.0) {
            col = mix(uHorizonColor, uTopColor, pow(h, 0.56));
          } else {
            col = mix(uHorizonColor, uBottomColor, smoothstep(0.0, -0.35, h));
          }
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float sunHalo = pow(sunDot, 10.0) * 0.36 + pow(sunDot, 64.0) * 0.52;
          col += uSunGlowColor * sunHalo * uSunGlowStrength * smoothstep(-0.14, 0.14, h);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    });
    this.skyDomeMesh = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    this.skyDomeMesh.renderOrder = -100;
    this.skyDomeMesh.frustumCulled = false;
    this.celestialGroup.add(this.skyDomeMesh);

    // Soft radial glow texture for the sun halo (eliminates hard boxy edges & Z-fighting)
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 64;
    haloCanvas.height = 64;
    const hCtx = haloCanvas.getContext('2d');
    if (hCtx) {
      const grad = hCtx.createRadialGradient(32, 32, 3, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 250, 220, 0.92)');
      grad.addColorStop(0.32, 'rgba(254, 226, 130, 0.45)');
      grad.addColorStop(0.7, 'rgba(251, 146, 60, 0.12)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0.0)');
      hCtx.fillStyle = grad;
      hCtx.fillRect(0, 0, 64, 64);
    }
    const sunHaloTex = new THREE.CanvasTexture(haloCanvas);
    this.weatherTextures.push(sunHaloTex);

    const sunGeo = new THREE.CircleGeometry(10.5, 24);
    const sunHaloGeo = new THREE.CircleGeometry(32, 24);
    const moonGeo = new THREE.CircleGeometry(8.2, 22);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.96,
    });
    const sunHaloMat = new THREE.MeshBasicMaterial({
      map: sunHaloTex,
      color: 0xfde047,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
    });
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    });

    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.sunMesh.renderOrder = -89;
    this.sunMesh.frustumCulled = false;

    this.sunHaloMesh = new THREE.Mesh(sunHaloGeo, sunHaloMat);
    this.sunHaloMesh.renderOrder = -90;
    this.sunHaloMesh.frustumCulled = false;

    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.renderOrder = -89;
    this.moonMesh.frustumCulled = false;

    this.celestialGroup.add(this.sunHaloMesh, this.sunMesh, this.moonMesh);

    const starCount = this.isSoftwareGl || this.isLowSpecMobile ? 140 : 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const r = 288;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 2.0,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.starPoints.renderOrder = -95;
    this.starPoints.frustumCulled = false;
    this.celestialGroup.add(this.starPoints);
    this.scene.add(this.celestialGroup);
    this.weatherGeometries.push(skyDomeGeo);
    this.weatherMaterials.push(skyDomeMat);

    // 3D Heavy Rain volume anchored around camera XZ
    this.rainDropCount = this.isSoftwareGl || this.isLowSpecMobile ? 210 : 480;
    this.rainPositions = new Float32Array(this.rainDropCount * 6);
    this.rainDropsX = new Float32Array(this.rainDropCount);
    this.rainDropsY = new Float32Array(this.rainDropCount);
    this.rainDropsZ = new Float32Array(this.rainDropCount);
    this.rainDropsSpeed = new Float32Array(this.rainDropCount);

    for (let i = 0; i < this.rainDropCount; i++) {
      this.rainDropsX[i] = (Math.random() - 0.5) * 44;
      this.rainDropsY[i] = Math.random() * 24 - 2;
      this.rainDropsZ[i] = (Math.random() - 0.5) * 44;
      this.rainDropsSpeed[i] = 26 + Math.random() * 12;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Ground splash crowns around the player
    this.splashCount = this.isSoftwareGl || this.isLowSpecMobile ? 42 : 96;
    this.splashPositions = new Float32Array(this.splashCount * 6);
    this.splashLife = new Float32Array(this.splashCount);
    this.splashX = new Float32Array(this.splashCount);
    this.splashY = new Float32Array(this.splashCount);
    this.splashZ = new Float32Array(this.splashCount);
    for (let i = 0; i < this.splashCount; i++) {
      this.splashLife[i] = Math.random();
      this.splashX[i] = (Math.random() - 0.5) * 28;
      this.splashZ[i] = (Math.random() - 0.5) * 28;
      this.splashY[i] = 0;
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPositions, 3));
    this.splashMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.splashLines = new THREE.LineSegments(splashGeo, this.splashMat);
    this.splashLines.frustumCulled = false;
    this.splashLines.visible = false;
    this.scene.add(this.splashLines);

    this.weatherGeometries.push(sunGeo, sunHaloGeo, moonGeo, starGeo, rainGeo, splashGeo);
    this.weatherMaterials.push(sunMat, sunHaloMat, moonMat, this.starMat, this.rainMat, this.splashMat);
  }

  private getPresetTargetHour(preset: TimeOfDayPreset): number {
    switch (preset) {
      case 'dawn':
        return 6.2;
      case 'day':
        return 13.0;
      case 'sunset':
        return 18.4;
      case 'night':
        return 23.4;
      default:
        return this.currentClockHour;
    }
  }

  private refillRainDayDeck(): void {
    // 1 día lluvioso por cada 4 días (3 despejados + 1 lluvia/tormenta), en orden aleatorio
    const rainyKind: 'rain' | 'storm' = Math.random() < 0.35 ? 'storm' : 'rain';
    const block: Array<'clear' | 'rain' | 'storm'> = ['clear', 'clear', 'clear', rainyKind];
    for (let i = block.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = block[i];
      block[i] = block[j];
      block[j] = tmp;
    }
    this.rainDayDeck = block;
  }

  private rollDayWeather(forceClear = false): void {
    if (forceClear) {
      this.todayWeatherKind = 'clear';
      return;
    }
    if (this.rainDayDeck.length === 0) {
      this.refillRainDayDeck();
    }
    this.todayWeatherKind = this.rainDayDeck.shift() ?? 'clear';
    if (this.todayWeatherKind !== 'clear') {
      // Ventana aleatoria de lluvia durante ese día (6 a 11 horas dentro del ciclo de 24h)
      const start = 4 + Math.random() * 12;
      const dur = 6 + Math.random() * 5;
      this.rainWindowStart = start;
      this.rainWindowEnd = Math.min(23.5, start + dur);
    }
  }

  public setWeatherPreset(preset: WeatherPreset): void {
    if (this.weatherPreset === preset) return;
    this.weatherPreset = preset;
    if (preset !== 'auto') {
      this.activeWeatherKind = preset;
    } else {
      this.resolveAutoWeatherForCurrentHour();
    }
    this.emitHud();
  }

  private resolveAutoWeatherForCurrentHour(): void {
    if (this.todayWeatherKind === 'clear') {
      this.activeWeatherKind = 'clear';
      return;
    }
    const h = this.currentClockHour;
    if (h >= this.rainWindowStart && h <= this.rainWindowEnd) {
      this.activeWeatherKind = this.todayWeatherKind;
    } else if (
      (h >= this.rainWindowStart - 1.2 && h < this.rainWindowStart) ||
      (h > this.rainWindowEnd && h <= this.rainWindowEnd + 1.0)
    ) {
      this.activeWeatherKind = 'fog';
    } else {
      this.activeWeatherKind = 'clear';
    }
  }

  public setTimeOfDayPreset(preset: TimeOfDayPreset): void {
    if (this.timeOfDayPreset === preset) return;
    this.timeOfDayPreset = preset;
    if (preset !== 'dynamic') {
      this.currentClockHour = this.getPresetTargetHour(preset);
    }
    this.sunShadowAngleKey = -999;
    this.updateAtmosphereAndWeather(0.016, this.elapsedSinceStart);
    this.emitHud();
  }

  private updateAtmosphereAndWeather(dt: number, _elapsed: number): void {
    if (!this.hemiLight || !this.keyLight || !this.rimLight) return;

    const customLarge =
      this.mapId === 'custom' && (this.customBlueprint?.arenaBounds ?? 56) >= 110;
    const isBigWorld = this.mapId === 'justice_city' || customLarge;
    const isCyber = this.isCyberMap();

    // 1. Advance Time-of-Day clock smoothly:
    // 10 min día -> noche (12h = 600s) + 10 min noche -> día (12h = 600s) = 1200s por día completo (24h)
    if (this.timeOfDayPreset === 'dynamic') {
      const nextHour = this.currentClockHour + dt * (24 / 1200);
      if (nextHour >= 24) {
        this.currentClockHour = nextHour % 24;
        this.worldDay += 1;
        this.rollDayWeather(false);
      } else {
        this.currentClockHour = nextHour;
      }
    } else {
      const targetHour = this.getPresetTargetHour(this.timeOfDayPreset);
      let diff = targetHour - this.currentClockHour;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      if (Math.abs(diff) < 0.02) {
        this.currentClockHour = targetHour;
      } else {
        this.currentClockHour = (this.currentClockHour + diff * Math.min(1, dt * 6) + 24) % 24;
      }
      // Aun con hora fija, los días avanzan al ritmo real de 20 min para el clima aleatorio
      this.autoDayFallbackTimer += dt;
      if (this.autoDayFallbackTimer >= 1200) {
        this.autoDayFallbackTimer -= 1200;
        this.worldDay += 1;
        this.rollDayWeather(false);
      }
    }

    // 2. Resolve Weather state (~1 rainy day out of every 4 days in 'auto' mode)
    if (this.weatherPreset === 'auto') {
      if (this.rainDayDeck.length === 0 && this.worldDay === 1 && this.todayWeatherKind === 'clear') {
        this.refillRainDayDeck();
        // Día 1 siempre inicia despejado (consume un 'clear' del primer bloque de 4 días)
        const clearIdx = this.rainDayDeck.indexOf('clear');
        if (clearIdx >= 0) this.rainDayDeck.splice(clearIdx, 1);
      }
      if (this.timeOfDayPreset === 'dynamic') {
        this.resolveAutoWeatherForCurrentHour();
      } else {
        this.activeWeatherKind = this.todayWeatherKind;
      }
    } else {
      this.activeWeatherKind = this.weatherPreset;
    }

    const targetFog =
      this.activeWeatherKind === 'fog'
        ? 1.0
        : this.activeWeatherKind === 'storm'
        ? 0.82
        : this.activeWeatherKind === 'rain'
        ? 0.52
        : 0;
    const targetRain =
      this.activeWeatherKind === 'storm'
        ? 1.0
        : this.activeWeatherKind === 'rain'
        ? 0.84
        : 0;
    const targetStorm =
      this.activeWeatherKind === 'storm'
        ? 1.0
        : this.activeWeatherKind === 'rain'
        ? 0.14
        : 0;

    this.weatherFogFactor = THREE.MathUtils.damp(this.weatherFogFactor, targetFog, 1.8, dt);
    this.weatherRainFactor = THREE.MathUtils.damp(this.weatherRainFactor, targetRain, 2.2, dt);
    this.weatherStormFactor = THREE.MathUtils.damp(this.weatherStormFactor, targetStorm, 2.0, dt);

    // 3. Lightning bolts during storms / heavy showers
    if (this.weatherStormFactor > 0.35 && !this.renderingSuspended) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer =
          this.activeWeatherKind === 'storm'
            ? 4.2 + Math.random() * 6.5
            : 9.0 + Math.random() * 10.0;
        if (this.phase === 'playing') {
          this.audio.playThunder(0.55 + Math.random() * 0.55);
        }
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.4);
    const boltBoost =
      this.lightningFlash > 0.55
        ? 1.0
        : this.lightningFlash > 0.28
        ? 0.45
        : this.lightningFlash * 0.65;

    // 4. Evaluate Time-of-Day lighting palette across 24h keyframes
    const h = this.currentClockHour;
    const daySky = isCyber ? 0x162b44 : isBigWorld ? 0x87cefa : 0xcfb68e;
    const dayFog = isCyber ? 0x1e3857 : isBigWorld ? 0xbbe1fa : 0xd6c4a4;
    const dayHemiSky = isCyber ? 0x93c5fd : isBigWorld ? 0xe0f2fe : 0xdbeafe;
    const dayHemiGround = isCyber ? 0x1e293b : isBigWorld ? 0x64748b : 0x8c704d;
    const dayKeyCol = isCyber ? 0xe0f2fe : isBigWorld ? 0xfffbeb : 0xfff1d6;
    const dayRimCol = isCyber ? 0x22d3ee : isBigWorld ? 0x93c5fd : 0x8bb8ff;
    const dayKeyInt = isCyber ? 2.25 : isBigWorld ? 2.55 : 2.45;
    const dayHemiInt = isCyber ? 1.05 : isBigWorld ? 1.12 : 0.98;
    const dayRimInt = isCyber ? 0.95 : isBigWorld ? 0.72 : 0.65;

    interface LightKeyframe {
      hour: number;
      sky: number;
      fog: number;
      hemiSky: number;
      hemiGround: number;
      hemiInt: number;
      keyCol: number;
      keyInt: number;
      rimCol: number;
      rimInt: number;
      starVis: number;
    }

    const keyframes: LightKeyframe[] = [
      {
        hour: 0,
        sky: 0x050b18,
        fog: 0x0b162a,
        hemiSky: 0x3b4f73,
        hemiGround: 0x0f172a,
        hemiInt: isCyber ? 0.68 : 0.58,
        keyCol: 0x93c5fd,
        keyInt: isCyber ? 0.95 : 0.85,
        rimCol: isCyber ? 0x22d3ee : 0x38bdf8,
        rimInt: isCyber ? 1.05 : 0.62,
        starVis: 0.95,
      },
      {
        hour: 5.0,
        sky: 0x17254a,
        fog: 0x2b3659,
        hemiSky: 0x64748b,
        hemiGround: 0x1e293b,
        hemiInt: 0.68,
        keyCol: 0xbfdbfe,
        keyInt: 1.05,
        rimCol: isCyber ? 0x22d3ee : 0x818cf8,
        rimInt: 0.65,
        starVis: 0.55,
      },
      {
        hour: 6.3,
        sky: isCyber ? 0x384569 : 0xe6a882,
        fog: isCyber ? 0x48567a : 0xd4a48a,
        hemiSky: 0xfed7aa,
        hemiGround: 0x475569,
        hemiInt: 0.88,
        keyCol: 0xfdba74,
        keyInt: 1.9,
        rimCol: isCyber ? 0x22d3ee : 0x93c5fd,
        rimInt: 0.68,
        starVis: 0.05,
      },
      {
        hour: 9.5,
        sky: daySky,
        fog: dayFog,
        hemiSky: dayHemiSky,
        hemiGround: dayHemiGround,
        hemiInt: dayHemiInt,
        keyCol: dayKeyCol,
        keyInt: dayKeyInt * 0.94,
        rimCol: dayRimCol,
        rimInt: dayRimInt,
        starVis: 0,
      },
      {
        hour: 13.5,
        sky: daySky,
        fog: dayFog,
        hemiSky: dayHemiSky,
        hemiGround: dayHemiGround,
        hemiInt: dayHemiInt,
        keyCol: dayKeyCol,
        keyInt: dayKeyInt,
        rimCol: dayRimCol,
        rimInt: dayRimInt,
        starVis: 0,
      },
      {
        hour: 17.4,
        sky: isCyber ? 0x2d3f66 : 0xe5b07d,
        fog: isCyber ? 0x394b72 : 0xd6ae89,
        hemiSky: 0xfde68a,
        hemiGround: 0x574336,
        hemiInt: 0.95,
        keyCol: 0xfbbf24,
        keyInt: 2.1,
        rimCol: isCyber ? 0x22d3ee : 0x93c5fd,
        rimInt: 0.7,
        starVis: 0,
      },
      {
        hour: 18.6,
        sky: isCyber ? 0x222c4a : 0xd97757,
        fog: isCyber ? 0x2e3b5c : 0xbc6d5a,
        hemiSky: 0xfdba74,
        hemiGround: 0x3b2d26,
        hemiInt: 0.82,
        keyCol: 0xf97316,
        keyInt: 1.72,
        rimCol: isCyber ? 0x22d3ee : 0x60a5fa,
        rimInt: 0.76,
        starVis: 0.25,
      },
      {
        hour: 20.5,
        sky: 0x0c162e,
        fog: 0x13203d,
        hemiSky: 0x475569,
        hemiGround: 0x0f172a,
        hemiInt: isCyber ? 0.72 : 0.62,
        keyCol: 0x93c5fd,
        keyInt: isCyber ? 1.02 : 0.92,
        rimCol: isCyber ? 0x22d3ee : 0x38bdf8,
        rimInt: isCyber ? 1.02 : 0.64,
        starVis: 0.82,
      },
      {
        hour: 24.0,
        sky: 0x050b18,
        fog: 0x0b162a,
        hemiSky: 0x3b4f73,
        hemiGround: 0x0f172a,
        hemiInt: isCyber ? 0.68 : 0.58,
        keyCol: 0x93c5fd,
        keyInt: isCyber ? 0.95 : 0.85,
        rimCol: isCyber ? 0x22d3ee : 0x38bdf8,
        rimInt: isCyber ? 1.05 : 0.62,
        starVis: 0.95,
      },
    ];

    let k0 = keyframes[0];
    let k1 = keyframes[1];
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (h >= keyframes[i].hour && h <= keyframes[i + 1].hour) {
        k0 = keyframes[i];
        k1 = keyframes[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const t = THREE.MathUtils.clamp((h - k0.hour) / span, 0, 1);

    const lerpHex = (out: THREE.Color, hexA: number, hexB: number, alpha: number) => {
      _envTmpColA.setHex(hexA);
      _envTmpColB.setHex(hexB);
      out.copy(_envTmpColA).lerp(_envTmpColB, alpha);
    };

    lerpHex(_envSkyCol, k0.sky, k1.sky, t);
    lerpHex(_envFogCol, k0.fog, k1.fog, t);
    lerpHex(_envHemiSkyCol, k0.hemiSky, k1.hemiSky, t);
    lerpHex(_envHemiGroundCol, k0.hemiGround, k1.hemiGround, t);
    lerpHex(_envKeyCol, k0.keyCol, k1.keyCol, t);
    lerpHex(_envRimCol, k0.rimCol, k1.rimCol, t);

    let hemiInt = THREE.MathUtils.lerp(k0.hemiInt, k1.hemiInt, t);
    let keyInt = THREE.MathUtils.lerp(k0.keyInt, k1.keyInt, t);
    const rimInt = THREE.MathUtils.lerp(k0.rimInt, k1.rimInt, t);
    const starVis = THREE.MathUtils.lerp(k0.starVis, k1.starVis, t);

    // 5. Layer Weather overcast, mist tint, and lightning flashes cleanly on top
    const overcast = Math.max(this.weatherFogFactor * 0.58, this.weatherRainFactor * 0.85);
    const daylightness = THREE.MathUtils.clamp(
      Math.sin(((h - 5.5) / 13.5) * Math.PI),
      0,
      1
    );
    _envTmpColA.setHex(0x162235);
    _envTmpColB.setHex(0x64788c);
    _envCloudCol.copy(_envTmpColA).lerp(_envTmpColB, daylightness);

    if (overcast > 0.01) {
      _envSkyCol.lerp(_envCloudCol, overcast * 0.78);
      _envFogCol.lerp(_envCloudCol, Math.max(this.weatherFogFactor * 0.82, overcast * 0.72));
      _envHemiSkyCol.lerp(_envCloudCol, overcast * 0.55);
      _envKeyCol.lerp(_envCloudCol, overcast * 0.5);
      keyInt *= 1 - overcast * 0.48;
      hemiInt = THREE.MathUtils.lerp(hemiInt, 0.55 + daylightness * 0.28, overcast * 0.65);
    }

    if (boltBoost > 0.01) {
      _envTmpColA.setHex(0xdbeafe);
      _envSkyCol.lerp(_envTmpColA, boltBoost * 0.45);
      _envFogCol.lerp(_envTmpColA, boltBoost * 0.35);
      hemiInt += boltBoost * 1.75;
      keyInt += boltBoost * 2.5;
    }

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_envSkyCol);
    }
    this.hemiLight.color.copy(_envHemiSkyCol);
    this.hemiLight.groundColor.copy(_envHemiGroundCol);
    this.hemiLight.intensity = hemiInt;
    this.keyLight.color.copy(_envKeyCol);
    this.keyLight.intensity = keyInt;
    this.rimLight.color.copy(_envRimCol);
    this.rimLight.intensity = rimInt;

    // 6. Fog distance scaling from viewDistanceOverride & fog/storm intensity
    if (this.scene.fog && (this.scene.fog as THREE.Fog).isFog) {
      const fog = this.scene.fog as THREE.Fog;
      fog.color.copy(_envFogCol);
      const baseFar =
        this.viewDistanceOverride ??
        (isBigWorld ? (this.isLowSpecMobile ? 185 : 215) : 165);
      const baseNear = isBigWorld ? 52 : isCyber ? 28 : 35;
      const weatherMinFar =
        this.activeWeatherKind === 'fog'
          ? 64
          : this.activeWeatherKind === 'storm'
          ? 78
          : 108;
      const targetFogFar = THREE.MathUtils.lerp(baseFar, weatherMinFar, this.weatherFogFactor);
      const targetFogNear = THREE.MathUtils.lerp(baseNear, 6, this.weatherFogFactor);
      fog.near = targetFogNear;
      fog.far = targetFogFar;
    }

    // 7. Sun / Moon directional arc + Star visibility + Arena cloud tint
    const isDayArc = h >= 5.5 && h <= 19.2;
    let sunDirX: number;
    let sunDirY: number;
    let sunDirZ: number;
    if (isDayArc) {
      const arc = ((h - 5.5) / 13.7) * Math.PI;
      sunDirX = Math.cos(arc) * 0.86;
      sunDirY = Math.max(0.24, Math.sin(arc) * 0.92);
      sunDirZ = 0.42;
    } else {
      const nightProgress = h > 19.2 ? (h - 19.2) / 10.3 : (h + 4.8) / 10.3;
      const moonArc = THREE.MathUtils.clamp(nightProgress, 0, 1) * Math.PI;
      sunDirX = -Math.cos(moonArc) * 0.72;
      sunDirY = Math.max(0.32, Math.sin(moonArc) * 0.82);
      sunDirZ = -0.38;
    }
    const len = Math.hypot(sunDirX, sunDirY, sunDirZ) || 1;
    sunDirX /= len;
    sunDirY /= len;
    sunDirZ /= len;

    const anchorX = this.phase === 'playing' ? Math.round(this.playerPos.x * 0.25) * 4 : 0;
    const anchorZ = this.phase === 'playing' ? Math.round(this.playerPos.z * 0.25) * 4 : 0;
    this.keyLight.position.set(
      anchorX + sunDirX * 78,
      sunDirY * 84,
      anchorZ + sunDirZ * 78
    );
    this.keyLight.target.position.set(anchorX, 0, anchorZ);

    const angleKey = Math.round(this.currentClockHour * 12);
    if (this.shadowsEnabled && angleKey !== this.sunShadowAngleKey) {
      this.sunShadowAngleKey = angleKey;
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Dynamic Sky Dome & layered celestial bodies follow camera cleanly (zero clip, zero Z-fight)
    this.celestialGroup.position.copy(this.camera.position);
    this.celestialGroup.updateMatrixWorld();

    const clearSkyMult = THREE.MathUtils.clamp(1 - overcast * 1.12, 0, 1);
    const sunArc = ((h - 5.5) / 13.7) * Math.PI;
    const visSunX = Math.cos(sunArc) * 0.86;
    const visSunY = Math.sin(sunArc) * 0.92;
    const visSunZ = 0.42;
    const visSunLen = Math.hypot(visSunX, visSunY, visSunZ) || 1;
    const nsX = visSunX / visSunLen;
    const nsY = visSunY / visSunLen;
    const nsZ = visSunZ / visSunLen;

    if (this.skyDomeUniforms) {
      // Richer zenith color vs fog-matched horizon for seamless atmospheric blend
      _envTmpColA.copy(_envSkyCol);
      if (daylightness > 0.35 && overcast < 0.65 && !isCyber) {
        _envTmpColB.setHex(0x1d4ed8);
        _envTmpColA.lerp(_envTmpColB, (1 - overcast) * 0.24 * daylightness);
      }
      this.skyDomeUniforms.uTopColor.value.copy(_envTmpColA);
      this.skyDomeUniforms.uHorizonColor.value.copy(_envFogCol);
      this.skyDomeUniforms.uBottomColor.value.copy(_envHemiGroundCol).lerp(_envFogCol, 0.55);

      if (isDayArc) {
        this.skyDomeUniforms.uSunDir.value.set(nsX, nsY, nsZ);
        const sunLow = 1 - THREE.MathUtils.clamp(nsY / 0.72, 0, 1);
        _envTmpColA.setHex(0xfef3c7);
        _envTmpColB.setHex(0xfb923c);
        this.skyDomeUniforms.uSunGlowColor.value.copy(_envTmpColA).lerp(_envTmpColB, sunLow);
        this.skyDomeUniforms.uSunGlowStrength.value =
          clearSkyMult * THREE.MathUtils.lerp(0.55, 0.95, sunLow);
      } else {
        this.skyDomeUniforms.uSunDir.value.set(sunDirX, sunDirY, sunDirZ);
        this.skyDomeUniforms.uSunGlowColor.value.setHex(0x93c5fd);
        this.skyDomeUniforms.uSunGlowStrength.value = clearSkyMult * 0.16;
      }
    }

    if (this.sunMesh && this.sunHaloMesh && this.moonMesh && this.starMat) {
      this.sunMesh.visible = isDayArc && nsY > -0.05 && clearSkyMult > 0.08;
      this.sunHaloMesh.visible = this.sunMesh.visible;
      if (this.sunMesh.visible) {
        // Distinct radii (274m disc vs 280m halo) beyond max 250m view distance & inside 298m sky dome
        this.sunMesh.position.set(nsX * 274, nsY * 274, nsZ * 274);
        this.sunMesh.lookAt(this.camera.position);
        this.sunHaloMesh.position.set(nsX * 280, nsY * 280, nsZ * 280);
        this.sunHaloMesh.lookAt(this.camera.position);
        const sunLow = 1 - THREE.MathUtils.clamp(nsY / 0.72, 0, 1);
        _envTmpColA.setHex(0xfef08a);
        _envTmpColB.setHex(0xfb923c);
        (this.sunMesh.material as THREE.MeshBasicMaterial).color
          .copy(_envTmpColA)
          .lerp(_envTmpColB, sunLow);
        (this.sunMesh.material as THREE.MeshBasicMaterial).opacity = clearSkyMult * 0.96;
        (this.sunHaloMesh.material as THREE.MeshBasicMaterial).color
          .copy(_envTmpColA)
          .lerp(_envTmpColB, sunLow * 0.8);
        (this.sunHaloMesh.material as THREE.MeshBasicMaterial).opacity = clearSkyMult * 0.62;
      }

      this.moonMesh.visible = !isDayArc && clearSkyMult > 0.1;
      if (this.moonMesh.visible) {
        this.moonMesh.position.set(sunDirX * 274, sunDirY * 274, sunDirZ * 274);
        this.moonMesh.lookAt(this.camera.position);
        (this.moonMesh.material as THREE.MeshBasicMaterial).opacity = clearSkyMult * 0.92;
      }

      this.starMat.opacity = starVis * clearSkyMult;
      if (this.starPoints) {
        this.starPoints.visible = this.starMat.opacity > 0.03;
      }
    }

    // Tint voxel clouds for night/sunset/storm
    _envTmpColA.setHex(0xf8fafc);
    _envTmpColB.setHex(0x475569);
    _envTmpColA.lerp(_envTmpColB, overcast * 0.8);
    if (daylightness < 0.5) {
      _envTmpColB.setHex(0x1e293b);
      _envTmpColA.lerp(_envTmpColB, (1 - daylightness * 2) * 0.72);
    }
    this.arena.setSkyTint(_envTmpColA, THREE.MathUtils.lerp(0.86, 0.94, overcast));

    // 8. Update 3D Rain streaks & Ground Splashes (zero GC!)
    const showRain = this.weatherRainFactor > 0.03 && this.rainLines && this.rainMat;
    if (this.rainLines && this.rainMat) {
      this.rainLines.visible = Boolean(showRain);
      if (showRain) {
        const cx = this.camera.position.x;
        const cy = this.camera.position.y;
        const cz = this.camera.position.z;
        const windX = 2.6 + this.weatherStormFactor * 3.8;
        const windZ = 1.4 + this.weatherStormFactor * 2.2;
        const posArr = this.rainPositions;
        const streakScale = 0.034 + this.weatherStormFactor * 0.016;

        for (let i = 0; i < this.rainDropCount; i++) {
          const spd = this.rainDropsSpeed[i] * (0.9 + this.weatherStormFactor * 0.35);
          let rx = this.rainDropsX[i] + windX * dt;
          let ry = this.rainDropsY[i] - spd * dt;
          let rz = this.rainDropsZ[i] + windZ * dt;

          if (ry < -3.5) {
            ry += 24;
            rx = (Math.random() - 0.5) * 44;
            rz = (Math.random() - 0.5) * 44;
          }
          if (rx > 22) rx -= 44;
          else if (rx < -22) rx += 44;
          if (rz > 22) rz -= 44;
          else if (rz < -22) rz += 44;

          this.rainDropsX[i] = rx;
          this.rainDropsY[i] = ry;
          this.rainDropsZ[i] = rz;

          const wx = cx + rx;
          const wy = cy + ry;
          const wz = cz + rz;
          const base = i * 6;
          posArr[base] = wx;
          posArr[base + 1] = wy;
          posArr[base + 2] = wz;
          posArr[base + 3] = wx - windX * streakScale;
          posArr[base + 4] = wy + spd * streakScale;
          posArr[base + 5] = wz - windZ * streakScale;
        }
        (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        _envTmpColA.setHex(daylightness > 0.3 ? 0xcbd5e1 : 0x7dd3fc);
        if (boltBoost > 0.05) {
          _envTmpColB.setHex(0xffffff);
          _envTmpColA.lerp(_envTmpColB, boltBoost * 0.7);
        }
        this.rainMat.color.copy(_envTmpColA);
        this.rainMat.opacity = this.weatherRainFactor * (0.38 + boltBoost * 0.28);
      }
    }

    if (this.splashLines && this.splashMat) {
      const showSplashes =
        this.weatherRainFactor > 0.12 && this.camera.position.y < 18 && !this.isSoftwareGl;
      this.splashLines.visible = showSplashes;
      if (showSplashes) {
        const px = this.phase === 'playing' ? this.playerPos.x : this.camera.position.x * 0.3;
        const pz = this.phase === 'playing' ? this.playerPos.z : this.camera.position.z * 0.3;
        const sArr = this.splashPositions;

        const fastFlatGround = this.mapId === 'justice_city' && Math.abs(this.playerPos.y) < 0.35;
        for (let i = 0; i < this.splashCount; i++) {
          this.splashLife[i] += dt * (3.6 + this.weatherStormFactor * 1.4);
          if (this.splashLife[i] >= 1) {
            this.splashLife[i] = Math.random() * 0.15;
            const sx = px + (Math.random() - 0.5) * 24;
            const sz = pz + (Math.random() - 0.5) * 24;
            this.splashX[i] = sx;
            this.splashZ[i] = sz;
            this.splashY[i] = (fastFlatGround ? 0 : this.arena.groundHeightAt(sx, sz, 1)) + 0.03;
          }
          const tLife = this.splashLife[i];
          const hSpike = Math.sin(tLife * Math.PI) * (0.24 + this.weatherStormFactor * 0.12);
          const spread = 0.05 + tLife * 0.18;
          const sx = this.splashX[i];
          const sy = this.splashY[i];
          const sz = this.splashZ[i];
          const base = i * 6;
          sArr[base] = sx;
          sArr[base + 1] = sy;
          sArr[base + 2] = sz;
          sArr[base + 3] = sx + (i % 2 === 0 ? spread : -spread);
          sArr[base + 4] = sy + hSpike;
          sArr[base + 5] = sz + (i % 3 === 0 ? spread : -spread);
        }
        (this.splashLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        this.splashMat.opacity = this.weatherRainFactor * 0.45;
      }
    }

    // 9. Ambient Rainfall Sound (active during live combat only)
    const audioRainIntensity = this.phase === 'playing' && !this.renderingSuspended
      ? this.weatherRainFactor
      : 0;
    this.audio.setRainAmbience(audioRainIntensity);
  }

  // --- Public UI Controls ---

  public setRenderingSuspended(suspended: boolean): void {
    if (this.renderingSuspended === suspended) return;
    this.renderingSuspended = suspended;
    if (suspended) {
      this.audio.setRainAmbience(0);
    } else if (!this.disposed) {
      this.lastFrameAt = performance.now();
      this.scheduleNextFrame();
    }
  }

  public setCustomMap(blueprint: CustomMapBlueprint): void {
    this.customBlueprint = blueprint;
    this.mapId = 'custom';
    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = new ArenaWorld(
      this.scene,
      this.textures,
      this.shadowsEnabled,
      'custom',
      this.customBlueprint
    );
    this.applyMapAtmosphere('custom');
    this.titleShowcaseRigs.forEach((rig) => {
      rig.group.position.y = this.arena.groundHeightAt(rig.group.position.x, rig.group.position.z);
    });
    this.resetCtfFlags();
    this.emitHud();
  }

  public setMap(mapId: MapId): void {
    if (this.mapId === mapId && mapId !== 'custom') return;
    this.mapId = mapId;
    if (mapId === 'custom') {
      this.customBlueprint = loadSavedCustomMap() ?? this.customBlueprint;
    }
    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = new ArenaWorld(
      this.scene,
      this.textures,
      this.shadowsEnabled,
      mapId,
      this.customBlueprint
    );
    this.applyMapAtmosphere(mapId);
    this.titleShowcaseRigs.forEach((rig) => {
      rig.group.position.y = this.arena.groundHeightAt(rig.group.position.x, rig.group.position.z);
    });
    this.resetCtfFlags();
    this.emitHud();
  }

  public setCosmetics(cosmetics: CosmeticLoadout): void {
    this.cosmetics = { ...cosmetics };
    this.viewmodel.setCosmetics(this.cosmetics);
    this.titleShowcaseRigs.forEach((rig) => rig.setCosmetics(this.cosmetics));
    this.playerVehicleRig?.setCosmetics(this.cosmetics);
    this.bots.forEach((bot) => {
      if (bot.team === 'ct') {
        bot.rig.setCosmetics(this.cosmetics);
      }
    });
    this.emitHud();
  }

  public startNewGame(
    mode: GameModeId,
    difficulty: DifficultyId,
    loadout?: LoadoutSelection,
    mapId?: MapId,
    cosmetics?: CosmeticLoadout,
    customBlueprint?: CustomMapBlueprint,
    playerTeamChoice: 'ct' | 't' = 'ct',
    maxPlayers = 16,
    roomName?: string,
    clanTag?: string | null,
    clanColor?: string | null,
    multiplayer?: {
      session: MultiplayerSession;
      joined: Extract<ServerWsEvent, { type: 'room_joined' }>;
      playerName: string;
    },
    playerName?: string
  ): void {
    this.audio.unlock();
    this.disconnectMultiplayerSession();

    const effectiveBlueprint = multiplayer?.joined.customBlueprint ?? customBlueprint;
    const effectiveMapId = multiplayer?.joined.room.mapId ?? mapId;
    const effectiveMode = multiplayer?.joined.room.mode ?? mode;

    if (effectiveBlueprint) {
      this.setCustomMap(effectiveBlueprint);
    } else if (effectiveMapId && (effectiveMapId !== this.mapId || effectiveMapId === 'custom')) {
      this.setMap(effectiveMapId);
    }
    if (cosmetics) {
      this.setCosmetics(cosmetics);
    }

    this.mode = effectiveMode;
    this.difficulty = difficulty;
    this.maxPlayers = Math.max(
      4,
      Math.min(16, Math.round(multiplayer?.joined.room.maxPlayers ?? maxPlayers))
    );
    this.roomName = multiplayer?.joined.room.name || roomName || `Sala Ciudad (${this.maxPlayers}J)`;
    this.playerClanTag = clanTag ?? null;
    this.playerClanColor = clanColor ?? null;
    this.playerTeamChoice = multiplayer ? multiplayer.joined.self.team : playerTeamChoice;

    if (multiplayer) {
      this.isMultiplayer = true;
      this.mpSession = multiplayer.session;
      this.localClientId = multiplayer.joined.clientId;
      this.localPlayerName = multiplayer.joined.self.name || multiplayer.playerName;
      this.mpStateSendTimer = 0;
      this.chatMessages = [];
      this.mpUnsubscribe = multiplayer.session.subscribe((ev) => this.handleServerEvent(ev));
    } else {
      this.isMultiplayer = false;
      this.mpSession = null;
      this.localClientId = null;
      this.localPlayerName = playerName?.trim() || 'Operador';
      this.chatMessages = [];
    }

    if (loadout) {
      this.loadout = { ...loadout };
    }
    this.ownedWeapons = new Set<WeaponId>([
      this.loadout.primary,
      this.loadout.secondary,
      this.loadout.melee,
    ]);
    this.money = 1850;
    this.heistBankTotal = 0;
    this.activeHeistTarget = null;
    this.nearbyElevatorState = null;
    this.heistTickTimer = 0;
    this.activeVehicleId = null;
    this.activeVehicleSeat = 0;
    this.nearbyVehicleId = null;
    this.vehicleTransition.active = false;
    this.vehicleTransition.vehicleId = null;
    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.removeFromParent();
      this.playerVehicleRig.group.visible = false;
    }
    this.shopOpen = false;
    this.phase = 'playing';
    this.setTitleShowcaseVisible(false);
    this.viewmodel.root.visible = true;

    this.score = 0;
    this.round = 1;
    this.ctScore = multiplayer?.joined.room.ctScore ?? 0;
    this.tScore = multiplayer?.joined.room.tScore ?? 0;
    this.ctfCtCaptures = 0;
    this.ctfTCaptures = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.killCallout = null;
    this.killCalloutTimer = 0;
    this.kills = 0;
    this.deaths = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.grenades = 1;
    this.killFeed = [];
    this.showScoreboard = false;

    this.arena.resetDestructibleProps();
    this.arena.setCtfVisible(this.mode === 'botin');
    this.resetCtfFlags();
    this.resetBombState();
    this.resetWeapons();
    this.spawnArenaVehicles();
    this.hasJoinedMatchOnce = true;

    if (multiplayer) {
      for (let i = 0; i < multiplayer.joined.players.length; i++) {
        const rp = multiplayer.joined.players[i];
        if (rp.clientId !== this.localClientId) {
          this.upsertRemotePlayer(rp);
        }
      }
      this.applyRemoteVehiclesSnapshot(multiplayer.joined.vehicles);
    }

    this.startRound(1);
    this.requestLock();
    this.emitHud();
  }

  /** Entra a la sala mostrando el selector de bando Policía / Ladrón con la lista viva */
  public enterRoomTeamSelect(
    mode: GameModeId,
    difficulty: DifficultyId,
    loadout?: LoadoutSelection,
    mapId?: MapId,
    cosmetics?: CosmeticLoadout,
    customBlueprint?: CustomMapBlueprint,
    maxPlayers = 16,
    roomName?: string,
    clanTag?: string | null,
    clanColor?: string | null,
    multiplayer?: {
      session: MultiplayerSession;
      joined: Extract<ServerWsEvent, { type: 'room_joined' }>;
      playerName: string;
    },
    playerName?: string
  ): void {
    this.audio.unlock();
    this.disconnectMultiplayerSession();

    const effectiveBlueprint = multiplayer?.joined.customBlueprint ?? customBlueprint;
    const effectiveMapId = multiplayer?.joined.room.mapId ?? mapId;
    const effectiveMode = multiplayer?.joined.room.mode ?? mode;

    if (effectiveBlueprint) {
      this.setCustomMap(effectiveBlueprint);
    } else if (effectiveMapId && (effectiveMapId !== this.mapId || effectiveMapId === 'custom')) {
      this.setMap(effectiveMapId);
    }
    if (cosmetics) {
      this.setCosmetics(cosmetics);
    }

    this.mode = effectiveMode;
    this.difficulty = difficulty;
    this.maxPlayers = Math.max(
      4,
      Math.min(16, Math.round(multiplayer?.joined.room.maxPlayers ?? maxPlayers))
    );
    this.roomName = multiplayer?.joined.room.name || roomName || `Sala Ciudad (${this.maxPlayers}J)`;
    this.playerClanTag = clanTag ?? null;
    this.playerClanColor = clanColor ?? null;
    this.hasJoinedMatchOnce = false;

    if (multiplayer) {
      this.isMultiplayer = true;
      this.mpSession = multiplayer.session;
      this.localClientId = multiplayer.joined.clientId;
      this.localPlayerName = multiplayer.joined.self.name || multiplayer.playerName;
      this.mpStateSendTimer = 0;
      this.chatMessages = [];
      this.mpUnsubscribe = multiplayer.session.subscribe((ev) => this.handleServerEvent(ev));
    } else {
      this.isMultiplayer = false;
      this.mpSession = null;
      this.localClientId = null;
      this.localPlayerName = playerName?.trim() || 'Operador';
      this.chatMessages = [];
    }

    if (loadout) {
      this.loadout = { ...loadout };
    }
    this.ownedWeapons = new Set<WeaponId>([
      this.loadout.primary,
      this.loadout.secondary,
      this.loadout.melee,
    ]);
    this.money = 1850;
    this.heistBankTotal = 0;
    this.activeHeistTarget = null;
    this.nearbyElevatorState = null;
    this.heistTickTimer = 0;
    this.activeVehicleId = null;
    this.activeVehicleSeat = 0;
    this.nearbyVehicleId = null;
    this.vehicleTransition.active = false;
    this.vehicleTransition.vehicleId = null;
    this.playerRagdoll.active = false;
    this.playerRagdoll.timer = 0;
    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.removeFromParent();
      this.playerVehicleRig.group.visible = false;
    }
    this.shopOpen = false;
    this.showScoreboard = false;
    this.phase = 'team_select';
    this.setTitleShowcaseVisible(false);
    this.viewmodel.root.visible = false;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.score = 0;
    this.round = 1;
    this.ctScore = multiplayer?.joined.room.ctScore ?? 0;
    this.tScore = multiplayer?.joined.room.tScore ?? 0;
    this.ctfCtCaptures = 0;
    this.ctfTCaptures = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.killCallout = null;
    this.killCalloutTimer = 0;
    this.kills = 0;
    this.deaths = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.grenades = 1;
    this.killFeed = [];

    this.arena.resetDestructibleProps();
    this.arena.setCtfVisible(this.mode === 'botin');
    this.resetCtfFlags();
    this.resetBombState();
    this.resetWeapons();
    this.spawnArenaVehicles();
    this.clearBots();

    if (multiplayer) {
      for (let i = 0; i < multiplayer.joined.players.length; i++) {
        const rp = multiplayer.joined.players[i];
        if (rp.clientId !== this.localClientId) {
          this.upsertRemotePlayer(rp);
        }
      }
      this.applyRemoteVehiclesSnapshot(multiplayer.joined.vehicles);
    } else {
      // Pre-poblar la sala con bots equilibrados para que el jugador vea quién es Policía y quién es Ladrón
      const perSide = Math.max(1, Math.floor((this.maxPlayers - 1) / 2));
      const ctArchPool: EnemyArchetype[] = ['trooper', 'rusher', 'trooper', 'juggernaut'];
      const tArchPool: EnemyArchetype[] = ['trooper', 'rusher', 'juggernaut', 'trooper', 'rusher'];
      for (let idx = 0; idx < perSide; idx++) {
        const spCt = this.arena.ctSpawns[(idx + 1) % this.arena.ctSpawns.length];
        this.spawnBot(
          CT_BOT_NAMES[idx % CT_BOT_NAMES.length],
          'ct',
          ctArchPool[idx % ctArchPool.length],
          spCt,
          idx
        );
        const spT = this.arena.tSpawns[(idx + 1) % this.arena.tSpawns.length];
        this.spawnBot(
          T_BOT_NAMES[idx % T_BOT_NAMES.length],
          't',
          tArchPool[idx % tArchPool.length],
          spT,
          idx
        );
      }
    }

    this.emitHud();
  }

  /** Confirma el bando elegido (Policía o Ladrón) y entra/reaparece en combate */
  public confirmTeamSelection(
    team: 'ct' | 't',
    cosmetics?: CosmeticLoadout,
    reconnectedMp?: {
      session: MultiplayerSession;
      joined: Extract<ServerWsEvent, { type: 'room_joined' }>;
      playerName: string;
    }
  ): void {
    this.audio.unlock();
    if (cosmetics) {
      this.setCosmetics(cosmetics);
    }
    if (reconnectedMp) {
      this.disconnectMultiplayerSession();
      this.isMultiplayer = true;
      this.mpSession = reconnectedMp.session;
      this.localClientId = reconnectedMp.joined.clientId;
      this.localPlayerName = reconnectedMp.joined.self.name || reconnectedMp.playerName;
      this.mpStateSendTimer = 0;
      this.mpUnsubscribe = reconnectedMp.session.subscribe((ev) => this.handleServerEvent(ev));
      for (let i = 0; i < reconnectedMp.joined.players.length; i++) {
        const rp = reconnectedMp.joined.players[i];
        if (rp.clientId !== this.localClientId) {
          this.upsertRemotePlayer(rp);
        }
      }
      this.applyRemoteVehiclesSnapshot(reconnectedMp.joined.vehicles);
    }

    this.playerTeamChoice = reconnectedMp ? reconnectedMp.joined.self.team : team;
    this.phase = 'playing';
    this.viewmodel.root.visible = true;

    if (!this.hasJoinedMatchOnce) {
      this.hasJoinedMatchOnce = true;
      this.startRound(1);
    } else {
      // Cambio de bando en medio de la partida: reposiciona jugador y reequilibra bots locales
      if (this.activeVehicleId !== null) {
        this.exitActiveVehicle(true);
      }
      const pTeam = this.getPlayerTeam();
      if (pTeam === 't') {
        const sp = this.arena.tSpawns[0] ?? this.arena.ctSpawns[0];
        this.playerPos.set(sp.x, this.arena.groundHeightAt(sp.x, sp.z, 2), sp.z);
        this.yaw = 0;
      } else {
        const sp = this.arena.ctSpawns[0];
        this.playerPos.set(sp.x, this.arena.groundHeightAt(sp.x, sp.z, 2), sp.z);
        this.yaw = Math.PI;
      }
      this.playerVel.set(0, 0, 0);
      this.pitch = 0;
      this.playerAlive = true;
      this.health = this.maxHealth;
      this.armor = this.maxArmor;
      this.playerCriminalPhase = this.getInitialCriminalPhase(pTeam);
      this.wantedCooldown = 0;
      this.viewmodel.setWeapon(this.activeWeapon);

      if (!this.isMultiplayer) {
        const totalBots = Math.max(2, Math.min(15, this.maxPlayers - 1));
        const half = Math.ceil(totalBots / 2);
        const targetCt = pTeam === 'ct' ? Math.max(0, totalBots - half) : half;
        const targetT = Math.max(0, totalBots - targetCt);
        let curCt = this.bots.filter((b) => b.team === 'ct').length;
        let curT = this.bots.filter((b) => b.team === 't').length;
        while (curCt > targetCt) {
          const idx = this.bots.findIndex((b) => b.team === 'ct');
          if (idx < 0) break;
          const [rem] = this.bots.splice(idx, 1);
          this.scene.remove(rem.rig.group);
          curCt--;
        }
        while (curT > targetT) {
          const idx = this.bots.findIndex((b) => b.team === 't');
          if (idx < 0) break;
          const [rem] = this.bots.splice(idx, 1);
          this.scene.remove(rem.rig.group);
          curT--;
        }
        while (curCt < targetCt) {
          const sp = this.arena.ctSpawns[(curCt + 1) % this.arena.ctSpawns.length];
          this.spawnBot(CT_BOT_NAMES[curCt % CT_BOT_NAMES.length], 'ct', 'trooper', sp, curCt);
          curCt++;
        }
        while (curT < targetT) {
          const sp = this.arena.tSpawns[(curT + 1) % this.arena.tSpawns.length];
          this.spawnBot(T_BOT_NAMES[curT % T_BOT_NAMES.length], 't', 'trooper', sp, curT);
          curT++;
        }
      }
      this.roundBanner = pTeam === 'ct' ? 'TE UNISTE A LA POLICÍA' : 'TE UNISTE A LOS LADRONES';
      this.roundSubBanner =
        pTeam === 'ct'
          ? 'Patrulla la ciudad y detén los atracos'
          : 'Actúa como civil o roba los bancos y comercios';
      this.roundBannerTimer = 3.0;
    }

    this.requestLock();
    this.emitHud();
  }

  /** Abre el selector de bando desde dentro de la partida (ej. desde el modal Mapa/Menú) */
  public openTeamSelectFromMatch(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    if (this.safeCrack.active) this.closeSafeCrack(false);
    if (this.activeVehicleId !== null) {
      this.exitActiveVehicle(true);
    }
    this.shopOpen = false;
    this.showScoreboard = false;
    this.phase = 'team_select';
    this.viewmodel.root.visible = false;
    this.audio.setRainAmbience(0);
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private getPlayerTeam(): TeamId {
    return this.playerTeamChoice;
  }

  private getInitialCriminalPhase(team: TeamId): CriminalPhase {
    return this.mode === 'ciudad' && team === 't' ? 'civilian' : 'robber';
  }

  private triggerPlayerWanted(reason?: string): void {
    if (this.mode !== 'ciudad' || this.getPlayerTeam() !== 't') return;
    this.wantedCooldown = 28;
    if (this.playerCriminalPhase !== 'robber') {
      this.playerCriminalPhase = 'robber';
      this.audio.playWantedAlert();
      if (this.roundBannerTimer <= 0.6) {
        this.roundBanner = '¡ESTADO: LADRÓN (SE BUSCA)!';
        this.roundSubBanner =
          reason ?? 'Ahora eres rojo en el radar · La Policía te perseguirá';
        this.roundBannerTimer = 3.2;
      }
      this.emitHud();
    }
  }

  private promoteBotToRobber(bot: BotEntity, duration = 28): void {
    if (bot.team !== 't') return;
    bot.robberCooldown = Math.max(bot.robberCooldown, duration);
    if (bot.criminalPhase !== 'robber') {
      bot.criminalPhase = 'robber';
      bot.rig.setCriminalPhase('robber');
    }
  }

  private isBotHostileToActor(
    observer: BotEntity,
    targetKind: 'player' | 'bot',
    targetTeam: TeamId,
    targetBot?: BotEntity
  ): boolean {
    const teamMode = isTeamGameMode(this.mode);
    if (teamMode && observer.team === targetTeam) return false;
    if (this.mode === 'ciudad') {
      if (observer.team === 'ct' && targetTeam === 't') {
        const phase =
          targetKind === 'player'
            ? this.playerCriminalPhase
            : targetBot?.criminalPhase ?? 'robber';
        return phase === 'robber';
      }
      if (observer.team === 't' && observer.criminalPhase === 'civilian') {
        return false;
      }
    }
    return true;
  }

  private resetCtfFlags(): void {
    this.ctFlag = {
      team: 'ct',
      status: 'base',
      pos: this.arena.ctFlagBase.clone(),
      dropTimer: 0,
      carrierKind: null,
      carrierBotId: null,
    };
    this.tFlag = {
      team: 't',
      status: 'base',
      pos: this.arena.tFlagBase.clone(),
      dropTimer: 0,
      carrierKind: null,
      carrierBotId: null,
    };
    this.arena.updateFlagVisual('ct', this.ctFlag.pos, this.mode === 'botin');
    this.arena.updateFlagVisual('t', this.tFlag.pos, this.mode === 'botin');
  }

  private resetWeapons(): void {
    this.weaponStates = createInitialWeaponStates();
    this.activeWeapon = this.loadout.primary;
    this.preSpecialWeapon = this.loadout.primary;
    this.grenadeEquipped = false;
    this.grenadeThrowTimer = 0;
    this.grenadeThrowReleased = false;
    this.c4Equipped = false;
    this.viewmodel.setWeapon(this.loadout.primary);
    this.viewmodel.root.visible = true;
    this.isReloading = false;
    this.fireCooldown = 0;
  }

  public toggleShop(force?: boolean): void {
    if (this.phase !== 'playing') return;
    const next = typeof force === 'boolean' ? force : !this.shopOpen;
    if (next === this.shopOpen) return;
    this.shopOpen = next;
    this.clearInputs();
    if (next) {
      if (this.safeCrack.active) this.closeSafeCrack(false);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else {
      this.requestLock();
    }
    this.emitHud();
  }

  public buyWeapon(id: WeaponId): boolean {
    if (this.phase !== 'playing') return false;
    const spec = WEAPON_SPECS[id];
    const alreadyOwned = this.ownedWeapons.has(id);
    if (!alreadyOwned) {
      if (this.money < spec.price) return false;
      this.money -= spec.price;
      this.ownedWeapons.add(id);
      this.weaponStates[id] = { mag: spec.magSize, reserve: spec.reserveMax };
    }
    this.loadout[spec.category] = id;
    this.audio.playBuy();
    this.switchWeapon(id);
    this.emitHud();
    return true;
  }

  public buyArmor(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.money < ARMOR_PRICE || this.armor >= this.maxArmor) return false;
    this.money -= ARMOR_PRICE;
    this.armor = this.maxArmor;
    this.audio.playBuy();
    this.emitHud();
    return true;
  }

  public buyAmmo(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.money < AMMO_PRICE) return false;
    const priSpec = WEAPON_SPECS[this.loadout.primary];
    const secSpec = WEAPON_SPECS[this.loadout.secondary];
    const priSt = this.weaponStates[this.loadout.primary];
    const secSt = this.weaponStates[this.loadout.secondary];
    const needsAmmo =
      priSt.mag < priSpec.magSize ||
      priSt.reserve < priSpec.reserveMax ||
      secSt.mag < secSpec.magSize ||
      secSt.reserve < secSpec.reserveMax ||
      this.grenades < this.maxGrenades;
    if (!needsAmmo) return false;

    this.money -= AMMO_PRICE;
    priSt.mag = priSpec.magSize;
    priSt.reserve = priSpec.reserveMax;
    secSt.mag = secSpec.magSize;
    secSt.reserve = secSpec.reserveMax;
    this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
    this.audio.playBuy();
    this.emitHud();
    return true;
  }

  private startRound(roundNum: number): void {
    this.clearBots();
    this.clearRockets();
    this.clearGrenades();
    if (this.activeVehicleId !== null) {
      this.exitActiveVehicle(true);
    }
    this.round = roundNum;
    this.roundEndingTimer = 0;
    this.roundEndResolved = false;
    this.playerDeadSpectateTimer = 0;
    this.spectateBotId = null;
    this.playerAlive = true;

    const pTeam = this.getPlayerTeam();
    if (pTeam === 't') {
      const sp = this.arena.tSpawns[0] ?? this.arena.ctSpawns[0];
      this.playerPos.set(sp.x, this.arena.groundHeightAt(sp.x, sp.z, 2), sp.z);
      this.yaw = 0;
    } else {
      const sp = this.arena.ctSpawns[0];
      this.playerPos.set(sp.x, this.arena.groundHeightAt(sp.x, sp.z, 2), sp.z);
      this.yaw = Math.PI;
    }

    this.playerVel.set(0, 0, 0);
    this.pitch = 0;
    this.recoilPitchOffset = 0;
    this.recoilYawOffset = 0;
    this.health = this.maxHealth;
    this.armor = this.maxArmor;
    this.grenades = Math.max(this.grenades, 1);
    this.grenadeEquipped = false;
    this.grenadeThrowTimer = 0;
    this.grenadeThrowReleased = false;
    this.c4Equipped = false;
    this.wasDefusingC4 = false;
    this.c4BeepTimer = 0;
    this.vaultCooldown = 0;
    this.damageFlash = 0;
    this.damageIndicatorAngle = null;
    this.hitMarkerType = 'none';
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.crouchToggle = false;
    this.cSlideTriggered = false;
    this.slideBufferTimer = 0;
    this.bhopWindowTimer = 0;
    this.slideDustTimer = 0;
    this.viewmodel.setWeapon(this.activeWeapon);
    this.viewmodel.root.visible = true;

    ALL_WEAPONS.forEach((wid) => {
      const spec = WEAPON_SPECS[wid];
      if (!isMeleeWeapon(wid)) {
        this.weaponStates[wid].mag = spec.magSize;
        this.weaponStates[wid].reserve = Math.max(
          this.weaponStates[wid].reserve,
          Math.round(spec.reserveMax * 0.75)
        );
      }
    });
    this.isReloading = false;

    this.resetBombState();
    const modeMeta = GAME_MODE_CONFIG[this.mode];
    // En salas online solo juegan personas reales: nunca se rellenan los huecos con bots.
    const totalBots = this.isMultiplayer ? 0 : Math.max(2, Math.min(15, this.maxPlayers - 1));
    const half = Math.ceil(totalBots / 2);
    const ctCount = pTeam === 'ct' ? Math.max(0, totalBots - half) : half;
    const tCount = Math.max(0, totalBots - ctCount);

    const ctArchPool: EnemyArchetype[] = ['trooper', 'rusher', 'trooper', 'juggernaut'];
    for (let idx = 0; idx < ctCount; idx++) {
      const sp = this.arena.ctSpawns[(idx + (pTeam === 'ct' ? 1 : 0)) % this.arena.ctSpawns.length];
      this.spawnBot(
        CT_BOT_NAMES[idx % CT_BOT_NAMES.length],
        'ct',
        ctArchPool[idx % ctArchPool.length],
        sp,
        idx
      );
    }

    const tArchPool: EnemyArchetype[] = ['trooper', 'rusher', 'juggernaut', 'trooper', 'rusher'];
    const spawnedTBots: BotEntity[] = [];
    for (let idx = 0; idx < tCount; idx++) {
      const sp = this.arena.tSpawns[(idx + (pTeam === 't' ? 1 : 0)) % this.arena.tSpawns.length];
      spawnedTBots.push(
        this.spawnBot(
          T_BOT_NAMES[idx % T_BOT_NAMES.length],
          't',
          tArchPool[idx % tArchPool.length],
          sp,
          idx
        )
      );
    }

    this.playerCriminalPhase = this.getInitialCriminalPhase(pTeam);
    this.wantedCooldown = 0;

    if (modeMeta.isBomb) {
      const mapMeta = MAP_CONFIG[this.mapId];
      if (pTeam === 't') {
        const giveToBot = spawnedTBots.length > 0 && (roundNum % 2 === 0 || Math.random() < 0.5);
        if (giveToBot) {
          const carrier = spawnedTBots[Math.floor(Math.random() * spawnedTBots.length)];
          carrier.rig.setCarryingBomb(true);
          this.bombState.carrierKind = 'bot';
          this.bombState.carrierBotId = carrier.id;
          this.bombState.pos.copy(carrier.pos);
          this.roundBanner =
            this.isCyberMap()
              ? `RONDA ${roundNum} · HACKEAR SERVIDORES (LADRONES)`
              : `RONDA ${roundNum} · ATRACO C4 (LADRONES)`;
          this.roundSubBanner = `${carrier.name} lleva la C4 · Escóltalo a ${mapMeta.siteALabel} o ${mapMeta.siteBLabel}`;
          this.roundBannerTimer = 3.6;
        } else {
          this.bombState.carrierKind = 'player';
          this.bombState.carrierBotId = null;
          this.bombState.pos.copy(this.playerPos);
          this.roundBanner =
            this.isCyberMap()
              ? `RONDA ${roundNum} · HACKEAR SERVIDORES (LADRONES)`
              : `RONDA ${roundNum} · ATRACO C4 (LADRONES)`;
          this.roundSubBanner = `Ve a ${mapMeta.siteALabel} o ${mapMeta.siteBLabel} · Mantén [E] o [5]+Clic para volar la bóveda`;
          this.roundBannerTimer = 3.6;
        }
      } else if (spawnedTBots.length > 0) {
        const carrier = spawnedTBots[Math.min(1, spawnedTBots.length - 1)];
        carrier.rig.setCarryingBomb(true);
        this.bombState.carrierKind = 'bot';
        this.bombState.carrierBotId = carrier.id;
        this.bombState.pos.copy(carrier.pos);
        this.roundBanner =
          this.isCyberMap()
            ? `RONDA ${roundNum} · PROTEGER SERVIDORES (POLICÍAS)`
            : `RONDA ${roundNum} · DEFENSA POLICIAL (SWAT)`;
        this.roundSubBanner = `Impide el atraco en ${mapMeta.siteALabel} y ${mapMeta.siteBLabel} · Desactiva con [E]`;
        this.roundBannerTimer = 3.2;
      }
    } else if (modeMeta.isCtf) {
      this.resetCtfFlags();
      this.roundBanner = `ROBO DE BOTÍN · ${pTeam === 't' ? 'LADRONES' : 'POLICÍAS'}`;
      this.roundSubBanner = `Captura 3 botines enemigos y llévalos a tu base al ${pTeam === 't' ? 'Sur' : 'Norte'}`;
      this.roundBannerTimer = 3.2;
    } else {
      this.roundBanner = `CIUDAD JUSTICIA · SALA ${this.maxPlayers}J`;
      this.roundSubBanner =
        pTeam === 't'
          ? 'Inicias como CIVIL (blanco en mapa) · Roba o dispara para ser LADRÓN (rojo)'
          : 'Patrulla Ciudad Justicia [F] · Blanco = Civil inocente · Rojo = Ladrón';
      this.roundBannerTimer = 4.4;
    }
  }

  private spawnBot(
    name: string,
    team: TeamId,
    archetype: EnemyArchetype,
    spawnPoint: THREE.Vector3,
    clanIndex = 0
  ): BotEntity {
    const id = this.nextBotId++;
    const rig = new CharacterRig(
      id,
      archetype,
      team,
      this.textures,
      this.shadowsEnabled,
      this.cosmetics
    );
    const pos = spawnPoint.clone();
    pos.x += (Math.random() - 0.5) * 2.4;
    pos.z += (Math.random() - 0.5) * 2.4;
    pos.y = this.arena.groundHeightAt(pos.x, pos.z);
    this.arena.resolveHorizontalCollision(pos, 0.55 * rig.scaleFactor, pos.y);
    rig.group.position.copy(pos);
    this.scene.add(rig.group);

    const maxHp = archetype === 'juggernaut' ? 165 : archetype === 'rusher' ? 95 : 115;
    const speed = archetype === 'juggernaut' ? 4.4 : archetype === 'rusher' ? 7.2 : 5.6;
    const maxMag = archetype === 'juggernaut' ? 10 : archetype === 'rusher' ? 36 : 30;
    const weaponKind: 'rifle' | 'smg' | 'sniper' =
      archetype === 'juggernaut' ? 'sniper' : archetype === 'rusher' ? 'smg' : 'rifle';
    const weaponLabel =
      archetype === 'juggernaut' ? 'AWP' : archetype === 'rusher' ? 'SMG-9' : team === 'ct' ? 'M4A1' : 'CV-47';
    const clanTag =
      team === 'ct'
        ? BOT_CT_CLAN_TAGS[clanIndex % BOT_CT_CLAN_TAGS.length]
        : BOT_T_CLAN_TAGS[clanIndex % BOT_T_CLAN_TAGS.length];

    const wp = this.pickContestedWaypoint(pos);
    const initialPhase = this.getInitialCriminalPhase(team);
    rig.setCriminalPhase(initialPhase);

    const bot: BotEntity = {
      id,
      name,
      clanTag,
      team,
      archetype,
      weaponKind,
      weaponLabel,
      activeSlot: 'primary',
      rig,
      pos,
      vel: new THREE.Vector3(),
      yaw: team === 'ct' ? Math.PI : 0,
      hp: maxHp,
      maxHp,
      speed,
      state: 'alive',
      animState: 'walk',
      mag: maxMag,
      maxMag,
      secondaryMag: 12,
      secondaryMaxMag: 12,
      reloadTimer: 0,
      fireCooldown: 0.65 + Math.random() * 0.75,
      burstRemaining: 0,
      burstTick: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.1 + Math.random() * 1.4,
      jumpCooldown: 2.5 + Math.random() * 3.5,
      isGrounded: true,
      slideTimer: 0,
      slideCooldown: 1.4 + Math.random() * 2.4,
      slideDir: new THREE.Vector3(),
      crouchTimer: 0,
      crouchCooldown: 1.2 + Math.random() * 2.0,
      slideDustTimer: 0,
      grenades: 1,
      grenadeCooldown: 3.5 + Math.random() * 4.5,
      grenadeThrowTimer: 0,
      grenadeThrowTarget: new THREE.Vector3(),
      grenadeThrowReleased: false,
      meleeCooldown: 0,
      waypointTarget: wp,
      waypointTimer: 4 + Math.random() * 2.5,
      lastKnownPos: pos.clone(),
      memoryTimer: 0,
      reactionTimer: 0,
      wasTrackingLos: false,
      stuckTimer: 0,
      lastCheckPos: pos.clone(),
      avoidDir: Math.random() > 0.5 ? 1 : -1,
      avoidTimer: 0,
      respawnTimer: 0,
      ragdollTimer: 0,
      isExplosiveDeath: false,
      deathCleanupDone: false,
      kills: 0,
      deaths: 0,
      criminalPhase: initialPhase,
      robberCooldown: 0,
      robberDecisionTimer: 2.5 + Math.random() * 5.0,
      aiScanTimer: (id % 6) * 0.025,
      cachedTargetKind: null,
      cachedTargetBotId: null,
      cachedHasLos: false,
      ridingVehicleId: null,
      ridingSeatIndex: 0,
      driveByTimer: 0,
      dismountVehicleId: null,
      dismountProgress: 0,
      driveStuckTimer: 0,
      driveReverseTimer: 0,
      driveAvoidSign: id % 2 === 0 ? 1 : -1,
      driveRecoveryCount: 0,
      driveLastPos: pos.clone(),
    };

    this.bots.push(bot);
    return bot;
  }

  private pickContestedWaypoint(avoidNear: THREE.Vector3): THREE.Vector3 {
    const wps = this.arena.waypoints;
    if (wps.length === 0) return avoidNear.clone();

    if (this.mode === 'ciudad' && wps.length > 16) {
      // 70% choose a smooth connected patrol hop (24m..175m) so bots roam naturally down avenues
      // 30% pick any city district waypoint so bots spread across the whole map
      const preferNearby = Math.random() < 0.7;
      for (let i = 0; i < 12; i++) {
        const cand = wps[Math.floor(Math.random() * wps.length)];
        const d = Math.hypot(cand.x - avoidNear.x, cand.z - avoidNear.z);
        if (preferNearby) {
          if (d >= 24 && d <= 175) return cand.clone();
        } else if (d >= 45) {
          return cand.clone();
        }
      }
    }

    // Prefer central & contested points 75% of the time in smaller arenas
    const preferredCount = Math.min(14, wps.length);
    for (let i = 0; i < 8; i++) {
      const poolSize = Math.random() < 0.75 ? preferredCount : wps.length;
      const cand = wps[Math.floor(Math.random() * poolSize)];
      if (cand.distanceTo(avoidNear) > 10) return cand.clone();
    }
    return wps[Math.floor(Math.random() * wps.length)].clone();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.requestLock();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    if (this.safeCrack.active) this.closeSafeCrack(false);
    this.phase = 'paused';
    this.shopOpen = false;
    this.showScoreboard = false;
    this.audio.setRainAmbience(0);
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public sendChatMessage(text: string): void {
    const clean = text.trim().slice(0, 140);
    if (!clean) return;
    if (this.isMultiplayer && this.mpSession) {
      this.mpSession.send({ type: 'chat', text: clean });
    } else {
      this.chatMessages = [
        ...this.chatMessages.slice(-19),
        {
          id: this.nextChatMsgId++,
          clientId: 'local',
          name: this.localPlayerName,
          team: this.getPlayerTeam(),
          clanTag: this.playerClanTag,
          text: clean,
        },
      ];
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.disconnectMultiplayerSession();
    if (this.safeCrack.active) this.closeSafeCrack(false);
    this.phase = 'title';
    this.audio.setRainAmbience(0);
    this.shopOpen = false;
    this.showScoreboard = false;
    this.killCallout = null;
    this.killCalloutTimer = 0;
    this.activeVehicleId = null;
    this.activeVehicleSeat = 0;
    this.nearbyVehicleId = null;
    this.vehicleTransition.active = false;
    this.vehicleTransition.vehicleId = null;
    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.removeFromParent();
      this.playerVehicleRig.group.visible = false;
    }
    this.activeHeistTarget = null;
    this.nearbyElevatorState = null;
    this.clearVehicles();
    this.clearBots();
    this.clearRockets();
    this.clearGrenades();
    this.arena.setCtfVisible(false);
    this.arena.updateBombVisual(false, null, null, false, 0);
    this.setTitleShowcaseVisible(true);
    this.viewmodel.root.visible = false;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public setSensitivity(val: number): void {
    this.sensitivity = THREE.MathUtils.clamp(val, 0.2, 3.0);
    this.emitHud();
  }

  public applyGameSettings(cfg: {
    sensitivity: number;
    adsSensitivity: number;
    invertY: boolean;
    masterVolume: number;
    muted: boolean;
    shadows: boolean;
    renderScale: number;
    viewDistance: number;
    weather?: WeatherPreset;
    timeOfDay?: TimeOfDayPreset;
  }): void {
    this.sensitivity = THREE.MathUtils.clamp(cfg.sensitivity, 0.2, 3.0);
    this.adsSensitivity = THREE.MathUtils.clamp(cfg.adsSensitivity, 0.3, 1.2);
    this.invertY = cfg.invertY;
    this.audio.setMasterVolume(cfg.masterVolume);
    this.audio.setMuted(cfg.muted);
    this.viewDistanceOverride = THREE.MathUtils.clamp(cfg.viewDistance, 140, 250);
    if (cfg.weather) {
      this.setWeatherPreset(cfg.weather);
    }
    if (cfg.timeOfDay) {
      this.setTimeOfDayPreset(cfg.timeOfDay);
    }
    if (this.scene.fog && (this.scene.fog as THREE.Fog).isFog) {
      (this.scene.fog as THREE.Fog).far = this.viewDistanceOverride;
    }
    const nextShadows = cfg.shadows && !this.isSoftwareGl;
    if (this.shadowsEnabled !== nextShadows) {
      this.shadowsEnabled = nextShadows;
      this.renderer.shadowMap.enabled = nextShadows;
      this.keyLight.castShadow = nextShadows;
      this.renderer.shadowMap.needsUpdate = true;
    }
    const nativeDpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const targetDpr = Math.min(2, nativeDpr * THREE.MathUtils.clamp(cfg.renderScale, 1.0, 2.0));
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
      false
    );
    this.updateAtmosphereAndWeather(0.016, this.elapsedSinceStart);
    this.emitHud();
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || this.safeCrack.active) return;
    if (this.activeVehicleId !== null && this.activeVehicleSeat === 0) {
      const v = this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed);
      if (v) {
        const vScale = 0.0064 * this.sensitivity;
        v.camOrbitYaw -= dx * vScale;
        v.camOrbitPitch = THREE.MathUtils.clamp(v.camOrbitPitch + dy * vScale, -0.35, 0.52);
        v.camIdleTimer = 0;
      }
      return;
    }
    const scale =
      0.0062 *
      this.sensitivity *
      (this.isScopedNow() ? 0.36 : this.isAds() ? this.adsSensitivity : 1.0);
    const dySigned = this.invertY ? -dy : dy;
    this.yaw -= dx * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dySigned * scale, -Math.PI * 0.46, Math.PI * 0.46);
    this.viewmodel.addLookSway(dx * 1.4, dy * 1.4);
  }

  public setVirtualMove(x: number, z: number, sprint = false): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveZ = THREE.MathUtils.clamp(z, -1, 1);
    this.virtualSprint = sprint;
  }

  public setVirtualThrottle(val: number): void {
    this.virtualThrottle = THREE.MathUtils.clamp(val, -1, 1);
  }

  public setVirtualFire(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.mouseFireHeld = false;
      return;
    }
    this.audio.unlock();
    if (held && !this.mouseFireHeld) {
      this.mouseFireJustPressed = true;
    }
    this.mouseFireHeld = held;
  }

  public setVirtualAds(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.virtualAds = false;
      return;
    }
    this.virtualAds = held;
  }

  public toggleVirtualCrouch(): boolean {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return false;
    this.audio.unlock();
    this.virtualCrouch = !this.virtualCrouch;
    this.audio.playCrouch(this.virtualCrouch);
    this.emitHud();
    return this.virtualCrouch;
  }

  public setVirtualDefuse(held: boolean): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) {
      this.virtualDefuse = false;
      return;
    }
    if (
      held &&
      !this.safeCrack.active &&
      this.activeVehicleId === null &&
      this.getPlayerTeam() === 't' &&
      this.activeHeistTarget?.id === 'banco_hall' &&
      this.activeHeistTarget.cooldown <= 0
    ) {
      this.virtualDefuse = false;
      this.openSafeCrackForSpot(this.activeHeistTarget);
      return;
    }
    this.virtualDefuse = held;
  }

  private circularDialDistance(a: number, b: number): number {
    const d = (((a - b) % 100) + 100) % 100;
    return Math.min(d, 100 - d);
  }

  private getSafeMetrics(): { dist: number; proximity: number; inSweetSpot: boolean } {
    const target = this.safeCrack.targets[this.safeCrack.stage] ?? 50;
    const dist = this.circularDialDistance(this.safeCrack.dialValue, target);
    const proximity = THREE.MathUtils.clamp(1 - dist / 20, 0, 1);
    const inSweetSpot = dist <= 3.6;
    return { dist, proximity, inSweetSpot };
  }

  private openSafeCrackForSpot(hs: HeistSpot): void {
    if (
      this.phase !== 'playing' ||
      !this.playerAlive ||
      this.activeVehicleId !== null ||
      this.getPlayerTeam() !== 't' ||
      hs.cooldown > 0
    ) {
      return;
    }
    const pins: number[] = [];
    while (pins.length < 3) {
      const cand = Math.floor(Math.random() * 100);
      if (pins.every((p) => this.circularDialDistance(p, cand) >= 18)) {
        pins.push(cand);
      }
    }
    let startDial = Math.floor(Math.random() * 100);
    while (this.circularDialDistance(startDial, pins[0]) < 15) {
      startDial = (startDial + 23) % 100;
    }

    this.safeCrack.active = true;
    this.safeCrack.heistId = hs.id;
    this.safeCrack.title = hs.name;
    this.safeCrack.reward = hs.reward;
    this.safeCrack.targets = pins;
    this.safeCrack.unlockedPins = [];
    this.safeCrack.stage = 0;
    this.safeCrack.dialValue = startDial;
    this.safeCrack.lastTickStep = Math.floor(startDial);
    this.safeCrack.feedback = 'searching';
    this.safeCrack.feedbackTimer = 0;

    this.clearInputs();
    this.playerVel.x = 0;
    this.playerVel.z = 0;
    this.isReloading = false;
    this.grenadeEquipped = false;
    this.c4Equipped = false;
    this.medkitEquipped = false;

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    const metrics = this.getSafeMetrics();
    this.viewmodel.setSafeCracking(true, this.safeCrack.dialValue, metrics.proximity, metrics.inSweetSpot);
    this.arena.setLobbySafeDialAngle((this.safeCrack.dialValue / 100) * Math.PI * 2, 0, false);
    this.audio.unlock();
    this.audio.playSafeDialClick(metrics.proximity, metrics.inSweetSpot);
    this.emitHud();
  }

  private closeSafeCrack(requestLockAfter: boolean): void {
    if (!this.safeCrack.active) return;
    this.safeCrack.active = false;
    this.safeCrack.feedbackTimer = 0;
    this.viewmodel.setSafeCracking(false);
    if (this.playerAlive) {
      this.viewmodel.setWeapon(this.activeWeapon);
    }
    if (requestLockAfter && this.phase === 'playing' && !this.shopOpen && !this.pointerLockFailed) {
      this.requestLock();
    }
    this.emitHud();
  }

  public cancelSafeCrack(): void {
    this.closeSafeCrack(true);
  }

  public turnSafeDial(deltaSteps: number): void {
    if (!this.safeCrack.active || this.phase !== 'playing' || !this.playerAlive) return;
    this.audio.unlock();
    const nextVal = (((this.safeCrack.dialValue + deltaSteps) % 100) + 100) % 100;
    this.safeCrack.dialValue = nextVal;
    const metrics = this.getSafeMetrics();
    const step = Math.floor(nextVal);
    if (step !== this.safeCrack.lastTickStep) {
      this.safeCrack.lastTickStep = step;
      this.audio.playSafeDialClick(metrics.proximity, metrics.inSweetSpot);
    }
    if (this.safeCrack.feedbackTimer <= 0) {
      this.safeCrack.feedback = metrics.inSweetSpot
        ? 'sweet'
        : metrics.proximity > 0.55
        ? 'near'
        : 'searching';
    }
    this.viewmodel.setSafeCracking(true, nextVal, metrics.proximity, metrics.inSweetSpot);
    this.arena.setLobbySafeDialAngle((nextVal / 100) * Math.PI * 2, this.safeCrack.stage, false);
    this.emitHud();
  }

  public attemptSafePin(): void {
    if (!this.safeCrack.active || this.phase !== 'playing' || !this.playerAlive) return;
    this.audio.unlock();
    const metrics = this.getSafeMetrics();
    const hs = this.arena.heistSpots.find((s) => s.id === this.safeCrack.heistId);

    if (metrics.inSweetSpot) {
      const targetVal = this.safeCrack.targets[this.safeCrack.stage];
      this.safeCrack.unlockedPins = [...this.safeCrack.unlockedPins, targetVal];
      this.safeCrack.stage += 1;
      this.viewmodel.triggerSafePinPulse(true);
      this.triggerPlayerWanted(`Atraco en ${this.safeCrack.title}`);
      if (hs) hs.alertTimer = Math.max(hs.alertTimer, 18);

      if (this.safeCrack.stage >= this.safeCrack.targets.length) {
        if (hs) {
          hs.progress = 0;
          hs.cooldown = 180;
          hs.alertTimer = 180;
        }
        this.wantedCooldown = Math.max(this.wantedCooldown, 180);
        this.money += this.safeCrack.reward;
        this.heistBankTotal += this.safeCrack.reward;
        this.score += 380;
        this.audio.playSafeOpen();
        this.roundBanner = `¡CAJA FUERTE ABIERTA! · +$${this.safeCrack.reward}`;
        this.roundSubBanner = '¡Huye del Banco Central antes de que llegue el refuerzo policial!';
        this.roundBannerTimer = 3.8;
        if (this.isMultiplayer && this.mpSession && hs) {
          this.mpSession.send({
            type: 'heist_complete',
            heistId: hs.id,
            reward: hs.reward,
          });
        }
        this.closeSafeCrack(true);
        return;
      }

      this.audio.playSafePinLock();
      this.safeCrack.feedback = 'pin_locked';
      this.safeCrack.feedbackTimer = 0.5;
    } else {
      this.audio.playSafeMiss();
      this.viewmodel.triggerSafePinPulse(false);
      const bump = Math.random() > 0.5 ? 5 : -5;
      this.safeCrack.dialValue = (((this.safeCrack.dialValue + bump) % 100) + 100) % 100;
      this.safeCrack.lastTickStep = Math.floor(this.safeCrack.dialValue);
      this.safeCrack.feedback = 'miss';
      this.safeCrack.feedbackTimer = 0.5;
    }

    const updated = this.getSafeMetrics();
    this.viewmodel.setSafeCracking(true, this.safeCrack.dialValue, updated.proximity, updated.inSweetSpot);
    this.arena.setLobbySafeDialAngle(
      (this.safeCrack.dialValue / 100) * Math.PI * 2,
      this.safeCrack.stage,
      metrics.inSweetSpot
    );
    this.emitHud();
  }

  public setVirtualAscend(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.virtualAscend = false;
      return;
    }
    this.virtualAscend = held;
  }

  public setVirtualDescend(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.virtualDescend = false;
      return;
    }
    this.virtualDescend = held;
  }

  /** Botón móvil de arranque: mantener pulsado y soltar en la zona verde */
  public setVirtualIgnition(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.virtualIgnition = false;
      return;
    }
    this.audio.unlock();
    this.virtualIgnition = held;
  }

  public setVirtualRefuel(held: boolean): void {
    if (this.phase !== 'playing' || this.shopOpen) {
      this.virtualRefuel = false;
      return;
    }
    this.virtualRefuel = held;
  }

  public triggerVirtualVehicleInteract(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return;
    this.audio.unlock();
    if (this.activeVehicleId !== null) {
      this.exitActiveVehicle(false);
    } else if (this.nearbyVehicleId !== null) {
      const v = this.vehicles.find((item) => item.id === this.nearbyVehicleId && !item.destroyed);
      if (v) this.enterVehicle(v);
    }
  }

  public triggerVirtualJump(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return;
    this.audio.unlock();
    if (this.activeVehicleId !== null) return;
    this.handleJumpInput();
  }

  public triggerVehicleSiren(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return;
    this.audio.unlock();
    if (this.activeVehicleId !== null) {
      const v = this.vehicles.find((item) => item.id === this.activeVehicleId);
      if (v && (v.kind === 'police_car' || v.kind === 'swat_van' || v.kind === 'police_heli')) {
        v.sirenActive = !v.sirenActive;
        this.emitHud();
      }
    }
  }

  public triggerHorn(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return;
    this.audio.unlock();
    if (this.activeVehicleId !== null) {
      this.audio.playHorn();
    }
  }

  public triggerVirtualSlide(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || this.activeVehicleId !== null) return;
    this.audio.unlock();
    if (!this.tryStartSlide(true) && !this.isGrounded) {
      this.slideBufferTimer = 0.3;
    }
  }

  public triggerVirtualReload(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || (this.activeVehicleId !== null && this.activeVehicleSeat === 0)) return;
    this.audio.unlock();
    this.startReload();
  }

  public triggerVirtualGrenade(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || (this.activeVehicleId !== null && this.activeVehicleSeat === 0)) return;
    this.audio.unlock();
    this.equipGrenade();
  }

  public triggerVirtualMelee(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || (this.activeVehicleId !== null && this.activeVehicleSeat === 0)) return;
    this.audio.unlock();
    this.tryMeleeStrike(false);
  }

  public triggerVirtualInspect(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || (this.activeVehicleId !== null && this.activeVehicleSeat === 0)) return;
    this.audio.unlock();
    this.triggerInspect();
  }

  public switchWeaponSlot(slot: 1 | 2 | 3 | 4 | 5): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || (this.activeVehicleId !== null && this.activeVehicleSeat === 0)) return;
    this.audio.unlock();
    if (slot === 1) this.switchWeapon(this.loadout.primary);
    else if (slot === 2) this.switchWeapon(this.loadout.secondary);
    else if (slot === 3) this.switchWeapon(this.loadout.melee);
    else if (slot === 4) this.equipGrenade();
    else this.toggleC4Equip();
  }

  public setScoreboardVisible(show: boolean): void {
    if (this.phase !== 'playing') return;
    this.showScoreboard = show;
    this.emitHud();
  }

  public requestLock(): void {
    try {
      const p = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this.pointerLockFailed = true;
          this.emitHud();
        });
      }
    } catch {
      this.pointerLockFailed = true;
      this.emitHud();
    }
  }

  private clearBots(): void {
    this.bots.forEach((b) => {
      this.scene.remove(b.rig.group);
      b.rig.dispose();
    });
    this.bots = [];
  }

  private clearInputs(): void {
    this.keys.clear();
    this.mouseFireHeld = false;
    this.mouseFireJustPressed = false;
    this.mouseAdsHeld = false;
    this.isDraggingLook = false;
    this.showScoreboard = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualThrottle = 0;
    this.virtualSprint = false;
    this.virtualCrouch = false;
    this.crouchToggle = false;
    this.cSlideTriggered = false;
    this.slideBufferTimer = 0;
    this.bhopWindowTimer = 0;
    this.virtualAds = false;
    this.virtualDefuse = false;
    this.virtualAscend = false;
    this.virtualDescend = false;
    this.virtualIgnition = false;
    this.virtualRefuel = false;
  }

  // --- Events ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') {
        if (this.safeCrack.active && e.code === 'Escape') {
          this.cancelSafeCrack();
        } else if (this.shopOpen) {
          this.toggleShop(false);
        } else {
          this.pauseGame();
        }
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (e.code === 'KeyM') {
      if (this.phase === 'playing') {
        if (this.safeCrack.active) {
          this.cancelSafeCrack();
        } else if (this.shopOpen) {
          this.toggleShop(false);
        } else {
          this.pauseGame();
        }
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'KeyB') {
      this.toggleShop();
      return;
    }

    if (this.shopOpen) return;

    if (e.code === 'Tab') {
      e.preventDefault();
      this.showScoreboard = true;
      this.emitHud();
      return;
    }

    this.keys.add(e.code);
    if (!this.playerAlive) return;

    if (this.safeCrack.active) {
      if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && !e.repeat) {
        e.preventDefault();
        this.attemptSafePin();
      }
      return;
    }

    if (e.code === 'KeyE' && !e.repeat) {
      if (
        this.activeVehicleId === null &&
        this.getPlayerTeam() === 't' &&
        this.activeHeistTarget?.id === 'banco_hall' &&
        this.activeHeistTarget.cooldown <= 0 &&
        !this.isNearPlantedBomb()
      ) {
        this.openSafeCrackForSpot(this.activeHeistTarget);
        return;
      }
      if (
        this.activeVehicleId === null &&
        this.nearbyElevatorState &&
        !this.activeHeistTarget &&
        !this.isNearPlantedBomb()
      ) {
        const { elevator, inside, playerFloor } = this.nearbyElevatorState;
        if (!inside) {
          this.selectElevatorFloor(elevator.id, playerFloor);
        } else {
          const nextFl = Math.min(elevator.floors.length - 1, elevator.targetFloor + 1);
          this.selectElevatorFloor(elevator.id, nextFl);
        }
        return;
      }
    }

    if (e.code === 'KeyF') {
      if (!e.repeat) {
        if (this.activeVehicleId !== null) {
          this.exitActiveVehicle(false);
        } else if (this.nearbyVehicleId !== null) {
          const v = this.vehicles.find((item) => item.id === this.nearbyVehicleId && !item.destroyed);
          if (v) this.enterVehicle(v);
        } else {
          this.tryMeleeStrike(false);
        }
      }
      return;
    }

    if (this.activeVehicleId !== null && this.activeVehicleSeat === 0) {
      if (e.code === 'KeyE' && !e.repeat) {
        const v = this.vehicles.find((item) => item.id === this.activeVehicleId);
        if (v && (v.kind === 'police_car' || v.kind === 'swat_van' || v.kind === 'police_heli')) {
          v.sirenActive = !v.sirenActive;
          this.emitHud();
        }
      } else if (e.code === 'KeyH' && !e.repeat) {
        this.audio.playHorn();
      }
      return;
    }

    if (this.activeVehicleId !== null && this.activeVehicleSeat > 0 && e.code === 'KeyC' && !e.repeat) {
      // Allow passenger to slide into empty driver seat with [C]
      const v = this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed);
      if (v && this.findFreeSeatInVehicle(v, true) === 0) {
        this.switchPlayerToDriverSeat(v);
        return;
      }
    }

    if (e.code === 'Space') {
      if (!e.repeat) this.handleJumpInput();
    } else if (e.code === 'KeyR') {
      if (!e.repeat) this.startReload();
    } else if (e.code === 'KeyG' || e.code === 'Digit4') {
      if (!e.repeat) this.equipGrenade();
    } else if (e.code === 'Digit1') {
      if (this.wasDefusingC4) {
        if (!e.repeat) this.cutDefuseWire(0);
      } else if (!e.repeat) this.switchWeapon(this.loadout.primary);
    } else if (e.code === 'Digit2') {
      if (this.wasDefusingC4) {
        if (!e.repeat) this.cutDefuseWire(1);
      } else if (!e.repeat) this.switchWeapon(this.loadout.secondary);
    } else if (e.code === 'Digit3') {
      if (this.wasDefusingC4) {
        if (!e.repeat) this.cutDefuseWire(2);
      } else if (!e.repeat) this.switchWeapon(this.loadout.melee);
    } else if (e.code === 'Digit5') {
      if (!e.repeat) this.toggleC4Equip();
    } else if (e.code === 'Digit6' || e.code === 'KeyH') {
      if (!e.repeat) this.toggleMedkitEquip();
    } else if (e.code === 'KeyQ') {
      if (!e.repeat) {
        if (this.activeVehicleId === null && this.nearbyElevatorState?.inside) {
          const { elevator } = this.nearbyElevatorState;
          const prevFl = Math.max(0, elevator.targetFloor - 1);
          this.selectElevatorFloor(elevator.id, prevFl);
        } else {
          this.triggerInspect();
        }
      }
    } else if (e.code === 'KeyC') {
      if (!e.repeat) {
        this.cKeyDownTime = performance.now();
        this.cSlideTriggered = false;
        const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
        if (this.isGrounded && horizSpeed >= 4.2 && this.slideCooldown <= 0) {
          this.cSlideTriggered = this.tryStartSlide(false);
        } else if (!this.isGrounded && horizSpeed >= 4.2) {
          this.slideBufferTimer = 0.28;
        } else {
          this.crouchToggle = !this.crouchToggle;
          this.audio.playCrouch(this.crouchToggle);
        }
      }
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      const { moveZ } = this.getMoveAxes();
      if (moveZ > 0.15) {
        this.crouchToggle = false;
      }
    }
  };

  private handleJumpInput(): void {
    this.crouchToggle = false;
    if (this.tryVault()) return;

    // Slide-Hop: jumping out of a slide converts slide energy into a crisp forward jump boost
    if (this.slideTimer > 0) {
      this.playerVel.y = 8.45;
      const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
      const hopSpeed = Math.min(16.0, Math.max(curHoriz + 2.2, 12.2));
      this.playerVel.x = this.slideDir.x * hopSpeed;
      this.playerVel.z = this.slideDir.z * hopSpeed;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.slideTimer = 0;
      this.audio.playJump(false);
      this.viewmodel.triggerJump();
      return;
    }

    if (this.isGrounded || this.coyoteTimer > 0) {
      this.jumpBufferTimer = 0.14;
    }
  }

  private triggerInspect(): void {
    if (this.medkitEquipped) {
      if (this.viewmodel.triggerMedkitInspect()) {
        this.localInspectTimer = 2.4;
        this.audio.playWeaponInspect('medkit');
      }
      return;
    }
    if (this.viewmodel.triggerInspect()) {
      this.localInspectTimer = 2.6;
      if (this.activeVehicleId !== null && this.activeVehicleSeat > 0) {
        this.playerVehicleRig?.triggerInspectAnim(this.activeWeapon);
      }
      if (isMeleeWeapon(this.activeWeapon)) {
        this.audio.playMeleeInspect(this.activeWeapon);
      } else {
        const inspectId = this.c4Equipped
          ? 'c4'
          : this.grenadeEquipped
          ? 'grenade'
          : this.activeWeapon;
        this.audio.playWeaponInspect(inspectId);
      }
    }
  }

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'Tab') {
      this.showScoreboard = false;
      this.emitHud();
      return;
    }
    this.keys.delete(e.code);
    if (e.code === 'KeyC') {
      const heldMs = performance.now() - this.cKeyDownTime;
      if (heldMs >= 220 && !this.cSlideTriggered) {
        if (this.crouchToggle) {
          this.crouchToggle = false;
          this.audio.playCrouch(false);
        } else if (this.slideTimer <= 0 && this.playerAlive && this.phase === 'playing') {
          this.audio.playCrouch(false);
        }
      }
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.shopOpen || this.safeCrack.active) return;
    this.audio.unlock();

    if (!this.pointerLocked && !this.pointerLockFailed && e.target === this.renderer.domElement) {
      this.requestLock();
    }

    if (e.button === 0) {
      if (!this.playerAlive) {
        this.cycleSpectatorTarget();
        return;
      }
      this.mouseFireHeld = true;
      this.mouseFireJustPressed = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseAdsHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseFireHeld = false;
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.mouseAdsHeld = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen || this.safeCrack.active) return;

    let dx = 0;
    let dy = 0;

    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.pointerLockFailed || this.isDraggingLook) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    if (this.activeVehicleId !== null && this.activeVehicleSeat === 0) {
      const v = this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed);
      if (v) {
        const vScale = 0.0028 * this.sensitivity;
        v.camOrbitYaw -= dx * vScale;
        v.camOrbitPitch = THREE.MathUtils.clamp(v.camOrbitPitch + dy * vScale, -0.35, 0.52);
        v.camIdleTimer = 0;
      }
      return;
    }

    const scale =
      0.0021 *
      this.sensitivity *
      (this.isScopedNow() ? 0.34 : this.isAds() ? this.adsSensitivity : 1.0);
    const dySigned = this.invertY ? -dy : dy;
    this.yaw -= dx * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dySigned * scale, -Math.PI * 0.46, Math.PI * 0.46);
    this.viewmodel.addLookSway(dx, dy);
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || !this.playerAlive || this.shopOpen) return;
    if (this.safeCrack.active) {
      this.turnSafeDial(e.deltaY > 0 ? 1.5 : -1.5);
      return;
    }
    const slots: WeaponId[] = [this.loadout.primary, this.loadout.secondary, this.loadout.melee];
    const idx = Math.max(0, slots.indexOf(this.activeWeapon));
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = slots[(idx + dir + slots.length) % slots.length];
    this.switchWeapon(next);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (!locked && this.phase === 'playing' && !this.pointerLockFailed) {
      this.clearInputs();
    }
    this.emitHud();
  };

  private onPointerLockError = () => {
    this.pointerLockFailed = true;
    this.pointerLocked = false;
    this.emitHud();
  };

  private onWindowBlur = () => {
    this.clearInputs();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
  }

  // --- Weapons & Shooting ---

  private getMoveAxes(): { moveX: number; moveZ: number } {
    const keyZ =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keyX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    return {
      moveZ: THREE.MathUtils.clamp(keyZ + this.virtualMoveZ, -1, 1),
      moveX: THREE.MathUtils.clamp(keyX + this.virtualMoveX, -1, 1),
    };
  }

  private isAds(): boolean {
    return this.mouseAdsHeld || this.keys.has('KeyV') || this.virtualAds;
  }

  private isCrouching(): boolean {
    return (
      this.slideTimer <= 0 &&
      (this.keys.has('KeyC') ||
        this.crouchToggle ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight') ||
        this.keys.has('KeyZ') ||
        this.virtualCrouch)
    );
  }

  private isScopedNow(): boolean {
    const isSliding = this.slideTimer > 0;
    const crouching = this.isCrouching();
    const { moveZ } = this.getMoveAxes();
    const sprinting =
      !isSliding &&
      !crouching &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint) &&
      moveZ > 0.15 &&
      !this.isAds() &&
      !this.isReloading;
    return (
      this.phase === 'playing' &&
      this.playerAlive &&
      !this.grenadeEquipped &&
      !this.c4Equipped &&
      this.activeWeapon === 'sniper' &&
      this.isAds() &&
      !this.isReloading &&
      !isSliding &&
      !sprinting
    );
  }

  private equipGrenade(): void {
    if (
      this.phase !== 'playing' ||
      !this.playerAlive ||
      this.shopOpen ||
      this.grenades <= 0 ||
      this.grenadeThrowTimer > 0
    ) {
      return;
    }
    if (this.grenadeEquipped) {
      this.startGrenadeThrow();
      return;
    }
    this.preSpecialWeapon = this.activeWeapon;
    this.grenadeEquipped = true;
    this.c4Equipped = false;
    this.medkitEquipped = false;
    this.medkitHealProgress = 0;
    this.isReloading = false;
    this.fireCooldown = 0.16;
    this.viewmodel.equipGrenade();
    this.viewmodel.root.visible = this.playerAlive;
    this.audio.playGrenadePinPull();
    this.emitHud();
  }

  private startGrenadeThrow(): void {
    if (!this.grenadeEquipped || this.grenadeThrowTimer > 0 || this.grenades <= 0) return;
    this.grenadeThrowTimer = 0.36;
    this.localThrowAnimTimer = 0.56;
    this.grenadeThrowReleased = false;
    this.viewmodel.triggerGrenadeThrow();
    if (this.activeVehicleId !== null && this.activeVehicleSeat > 0) {
      this.playerVehicleRig?.triggerGrenadeThrowAnim();
    }
    this.triggerPlayerWanted('Usaste explosivos en Ciudad Justicia');
    this.emitHud();
  }

  private toggleC4Equip(): void {
    if (!this.isPlayerCarryingBomb() || !this.playerAlive || this.shopOpen) return;
    if (this.c4Equipped) {
      this.c4Equipped = false;
      this.viewmodel.setWeapon(this.activeWeapon);
      this.audio.playSwitchWeapon();
      this.emitHud();
      return;
    }
    this.preSpecialWeapon = this.activeWeapon;
    this.c4Equipped = true;
    this.grenadeEquipped = false;
    this.medkitEquipped = false;
    this.medkitHealProgress = 0;
    this.grenadeThrowTimer = 0;
    this.isReloading = false;
    this.viewmodel.setC4Mode('idle', 0);
    this.audio.playSwitchWeapon();
    this.emitHud();
  }

  public toggleMedkitEquip(): void {
    if (!this.playerAlive || this.shopOpen || this.phase !== 'playing') return;
    if (this.medkitEquipped) {
      this.medkitEquipped = false;
      this.medkitHealProgress = 0;
      this.viewmodel.setWeapon(this.activeWeapon);
      this.audio.playSwitchWeapon();
      this.emitHud();
      return;
    }
    if (this.medkits <= 0) {
      this.roundBanner = 'SIN BOTIQUINES';
      this.roundSubBanner = 'Recoge un botiquín verde del suelo para guardarlo';
      this.roundBannerTimer = 2.0;
      return;
    }
    this.preSpecialWeapon = this.activeWeapon;
    this.medkitEquipped = true;
    this.medkitHealProgress = 0;
    this.grenadeEquipped = false;
    this.c4Equipped = false;
    this.grenadeThrowTimer = 0;
    this.isReloading = false;
    this.viewmodel.equipMedkit();
    this.viewmodel.root.visible = this.playerAlive;
    this.audio.playSwitchWeapon();
    this.emitHud();
  }

  private switchWeapon(id: WeaponId): void {
    const wasSpecial = this.grenadeEquipped || this.c4Equipped || this.medkitEquipped;
    if (this.grenadeThrowTimer > 0) return;
    this.grenadeEquipped = false;
    this.c4Equipped = false;
    this.medkitEquipped = false;
    this.medkitHealProgress = 0;
    if (this.activeWeapon === id && !wasSpecial) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.fireCooldown = 0.22;
    this.viewmodel.setWeapon(id);
    this.viewmodel.root.visible = this.playerAlive;
    if (id === 'karambit') {
      this.audio.playKarambitSpin('draw');
    } else if (id === 'butterfly') {
      this.audio.playButterflyFlip('draw');
    } else {
      this.audio.playSwitchWeapon();
    }
    this.emitHud();
  }

  private startReload(): void {
    if (this.playerRagdoll.active || this.isReloading || this.grenadeEquipped || this.c4Equipped || this.medkitEquipped) return;
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (spec.reloadTime <= 0) {
      this.triggerInspect();
      return;
    }
    const st = this.weaponStates[this.activeWeapon];
    if (st.mag >= spec.magSize || st.reserve <= 0) return;

    this.isReloading = true;
    this.reloadTimer = 0;
    this.reloadDuration = spec.reloadTime;
    this.viewmodel.triggerReload(spec.reloadTime);
    if (this.activeVehicleId !== null && this.activeVehicleSeat > 0) {
      this.playerVehicleRig?.triggerReloadAnim();
    }
    this.audio.playReload(spec.reloadTime, this.activeWeapon);
    this.emitHud();
  }

  private finishReload(): void {
    const spec = WEAPON_SPECS[this.activeWeapon];
    const st = this.weaponStates[this.activeWeapon];
    const needed = spec.magSize - st.mag;
    const take = Math.min(needed, st.reserve);
    st.mag += take;
    st.reserve -= take;
    this.isReloading = false;
    this.emitHud();
  }

  private isEnemyBot(bot: BotEntity): boolean {
    return bot.team !== this.getPlayerTeam();
  }

  private tryFireWeapon(moveSpeed: number): void {
    if (this.playerRagdoll.active || this.c4Equipped) return;
    if (this.grenadeEquipped) {
      this.startGrenadeThrow();
      return;
    }
    if (isMeleeWeapon(this.activeWeapon)) {
      if (this.fireCooldown > 0 || this.isReloading) return;
      this.fireCooldown = 1 / WEAPON_SPECS[this.activeWeapon].fireRate;
      this.tryMeleeStrike(true);
      return;
    }

    const spec = WEAPON_SPECS[this.activeWeapon];
    const st = this.weaponStates[this.activeWeapon];

    if (this.isReloading || this.fireCooldown > 0) return;
    if (st.mag <= 0) {
      this.startReload();
      return;
    }

    st.mag -= 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.localFireAnimTimer = 0.42;
    this.shotsFired += 1;
    this.triggerPlayerWanted('Disparaste un arma en público · ¡Huye de la Policía!');

    this.viewmodel.triggerFire();
    if (this.activeVehicleId !== null && this.activeVehicleSeat > 0 && this.playerVehicleRig) {
      this.playerVehicleRig.triggerFireAnim();
    }
    this.audio.playWeaponFire(this.activeWeapon);
    this.muzzleLight.color.setHex(spec.muzzleColor);
    this.muzzleLight.intensity = 6.5;
    this.muzzleLightTimer = 0.045;

    const crouchRecoilMult = this.isCrouching() ? 0.72 : 1.0;
    const adsFactor = (this.isAds() ? 0.65 : 1.0) * crouchRecoilMult;
    this.recoilPitchOffset += spec.recoilPitch * adsFactor;
    this.recoilYawOffset += (Math.random() - 0.5) * spec.recoilYaw * adsFactor;
    this.shakeIntensity = Math.max(
      this.shakeIntensity,
      this.activeWeapon === 'rpg'
        ? 0.06
        : this.activeWeapon === 'sniper'
        ? 0.045
        : this.activeWeapon === 'shotgun'
        ? 0.04
        : this.activeWeapon === 'pistol'
        ? 0.022
        : this.activeWeapon === 'minigun'
        ? 0.015
        : 0.012
    );

    if (this.viewmodel.root.visible) {
      this.viewmodel.getMuzzleWorldPosition(_vecC);
    } else if (
      this.activeVehicleId !== null &&
      this.activeVehicleSeat > 0 &&
      this.playerVehicleRig &&
      this.playerVehicleRig.group.visible
    ) {
      this.playerVehicleRig.getActiveMuzzleWorldPosition(_vecC);
    } else {
      _vecC.copy(this.camera.position).addScaledVector(_up, -0.14);
    }

    if (spec.isProjectile) {
      this.spawnRocket(_vecC);
      if (st.mag === 0 && st.reserve > 0) {
        this.startReload();
      }
      return;
    }

    this.viewmodel.getEjectWorldPosition(_vecA);
    _right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    _vecB.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    this.particles.spawnShellCasing(_vecA, _right, _vecB);

    const spreadBase = this.isAds() ? spec.spreadAds : spec.spreadHip;
    const movePenalty = moveSpeed * 0.0024 * (this.isAds() ? 0.35 : 1);
    const totalSpread = (spreadBase + movePenalty) * (this.isCrouching() ? 0.68 : 1.0);

    const targets: THREE.Object3D[] = [...this.arena.raycastMeshes];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state === 'alive' && this.isEnemyBot(b)) {
        targets.push(...b.rig.hitMeshes);
      }
    }
    if (this.isMultiplayer) {
      this.remotePlayers.forEach((rp) => {
        if (rp.alive && this.isEnemyRemotePlayer(rp)) {
          targets.push(...rp.rig.hitMeshes);
        }
      });
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.destroyed && !v.occupiedByPlayer && v.id !== this.activeVehicleId) {
        targets.push(...v.hitMeshes);
      }
    }

    if (this.isMultiplayer && this.mpSession) {
      _vecB.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      this.mpSession.send({
        type: 'shoot',
        origin: [
          Number(_vecC.x.toFixed(2)),
          Number(_vecC.y.toFixed(2)),
          Number(_vecC.z.toFixed(2)),
        ],
        dir: [
          Number(_vecB.x.toFixed(3)),
          Number(_vecB.y.toFixed(3)),
          Number(_vecB.z.toFixed(3)),
        ],
      });
    }

    let anyHit = false;
    let bestHitType: 'none' | 'body' | 'head' | 'kill' = 'none';

    for (let p = 0; p < spec.pellets; p++) {
      _rayDir.set(0, 0, -1);
      _rayDir.x += (Math.random() - 0.5) * totalSpread * 2;
      _rayDir.y += (Math.random() - 0.5) * totalSpread * 2;
      _rayDir.normalize().applyQuaternion(this.camera.quaternion);

      this.raycaster.set(this.camera.position, _rayDir);
      this.raycaster.near = 0.1;
      this.raycaster.far = 170;

      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        this.particles.spawnTracer(
          _vecC,
          hit.point,
          spec.tracerColor,
          this.activeWeapon === 'sniper' ? 1.85 : 1.0,
          this.activeWeapon === 'sniper' ? 0.13 : 0.075
        );

        const ud = hit.object.userData;
        if (ud && typeof ud.remoteClientId === 'string') {
          const rp = this.remotePlayers.get(ud.remoteClientId);
          if (rp && rp.alive && this.isEnemyRemotePlayer(rp)) {
            anyHit = true;
            const isHead = ud.hitZone === 'head';
            const dmg = Math.round(spec.damage * (isHead ? spec.headshotMult : 1));
            rp.rig.applyHitImpulse(isHead);
            this.mpSession?.send({
              type: 'hit_player',
              targetId: rp.clientId,
              weapon: this.activeWeapon,
              damage: dmg,
              isHeadshot: isHead,
            });
            const norm = hit.face
              ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
              : _up;
            this.particles.spawnImpactSparks(
              hit.point,
              norm,
              isHead ? 0xfbbf24 : 0x38bdf8,
              9,
              isHead ? 1.35 : 1.05
            );
            if (isHead && bestHitType !== 'kill') bestHitType = 'head';
            else if (bestHitType === 'none') bestHitType = 'body';
          }
        } else if (ud && typeof ud.botId === 'number') {
          const bot = this.bots.find((b) => b.id === ud.botId && b.state === 'alive');
          if (bot && this.isEnemyBot(bot)) {
            anyHit = true;
            const isHead = ud.hitZone === 'head';
            const dmg = Math.round(spec.damage * (isHead ? spec.headshotMult : 1));
            const killed = this.damageBot(
              bot,
              dmg,
              isHead,
              'Tú',
              this.getPlayerTeam(),
              spec.shortName,
              true,
              undefined,
              this.activeWeapon === 'sniper' || this.activeWeapon === 'shotgun',
              this.activeWeapon,
              this.playerPos,
              false
            );
            const norm = hit.face
              ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
              : _up;
            this.particles.spawnImpactSparks(
              hit.point,
              norm,
              isHead ? 0xfbbf24 : 0x38bdf8,
              8,
              isHead ? 1.3 : 1.0
            );

            if (killed) bestHitType = 'kill';
            else if (isHead && bestHitType !== 'kill') bestHitType = 'head';
            else if (bestHitType === 'none') bestHitType = 'body';
          }
        } else if (ud && typeof ud.jewelryCaseId === 'number') {
          anyHit = true;
          this.breakJewelryCase(ud.jewelryCaseId, hit.point);
          if (p === 0) this.audio.playBulletImpact('glass', hit.distance);
          if (bestHitType === 'none') bestHitType = 'body';
        } else if (ud && typeof ud.breakableWindowId === 'number') {
          anyHit = true;
          this.breakWindowAt(ud.breakableWindowId, hit.point, p === 0 ? hit.distance : -1);
        } else if (ud && typeof ud.barrelId === 'number') {
          anyHit = true;
          const barrel = this.arena.barrels.find((b) => b.id === ud.barrelId && !b.exploded);
          if (barrel) {
            barrel.hp -= spec.damage;
            this.particles.spawnImpactSparks(hit.point, _up, 0xf97316, 8, 1.1);
            if (p === 0) this.audio.playBulletImpact('metal', hit.distance);
            if (barrel.hp <= 0) {
              this.detonateBarrel(barrel, 'Tú', this.getPlayerTeam());
            }
          }
        } else if (ud && typeof ud.destructiblePropId === 'number') {
          anyHit = true;
          this.damageDestructibleProp(
            ud.destructiblePropId,
            spec.damage,
            hit.point,
            _rayDir,
            p === 0 ? hit.distance : -1
          );
        } else if (ud && typeof ud.vehicleId === 'number') {
          const v = this.vehicles.find((item) => item.id === ud.vehicleId && !item.destroyed);
          if (v) {
            anyHit = true;
            this.damageVehicle(v, spec.damage, hit.point);
            if (p === 0) this.audio.playBulletImpact('metal', hit.distance);
            if (bestHitType === 'none') bestHitType = 'body';
          }
        } else {
          const norm = hit.face
            ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
            : _up;
          this.particles.spawnImpactSparks(hit.point, norm, 0xfde68a, 6, 0.8);
          if (p === 0) {
            const mat = hit.object instanceof THREE.Mesh ? hit.object.material : null;
            const matName =
              mat && !Array.isArray(mat) && typeof mat.name === 'string' ? mat.name.toLowerCase() : '';
            const surf = matName.includes('glass')
              ? 'glass'
              : matName.includes('metal') || matName.includes('steel')
              ? 'metal'
              : matName.includes('wood')
              ? 'wood'
              : 'concrete';
            this.audio.playBulletImpact(surf, hit.distance);
          }
        }
      } else {
        _vecA.copy(this.camera.position).addScaledVector(_rayDir, 95);
        this.particles.spawnTracer(
          _vecC,
          _vecA,
          spec.tracerColor,
          this.activeWeapon === 'sniper' ? 1.7 : 0.9,
          0.075
        );
      }
    }

    if (anyHit) {
      this.shotsHit += 1;
      this.hitMarkerType = bestHitType;
      this.hitMarkerTimer = 0.18;
      this.audio.playHitMarker(
        bestHitType === 'head' || bestHitType === 'kill',
        bestHitType === 'kill'
      );
    }

    if (st.mag === 0 && st.reserve > 0) {
      this.startReload();
    }
  }

  private spawnRocket(muzzlePos: THREE.Vector3): void {
    const r = this.rockets.find((item) => !item.active);
    if (!r) return;
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    r.active = true;
    r.life = 0;
    r.smokeTimer = 0;
    r.pos.copy(this.camera.position).addScaledVector(_rayDir, 0.75);
    r.vel.copy(_rayDir).multiplyScalar(44);
    r.mesh.position.copy(muzzlePos);
    r.mesh.quaternion.copy(this.camera.quaternion);
    r.mesh.visible = true;
  }

  private updateRockets(dt: number): void {
    const targets: THREE.Object3D[] = [...this.arena.raycastMeshes];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state === 'alive' && this.isEnemyBot(b)) {
        targets.push(...b.rig.hitMeshes);
      }
    }

    for (let i = 0; i < this.rockets.length; i++) {
      const r = this.rockets[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life > 3.8) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }

      _vecA.copy(r.pos);
      const stepDist = r.vel.length() * dt;
      _rayDir.copy(r.vel).normalize();
      this.raycaster.set(_vecA, _rayDir);
      this.raycaster.near = 0;
      this.raycaster.far = stepDist + 0.35;

      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        r.active = false;
        r.mesh.visible = false;
        this.detonateRocket(hits[0].point);
        continue;
      }

      // Subtle realistic gravity arc & thruster corkscrew spin on long-range RPGs
      r.vel.y -= 2.35 * dt;
      r.pos.addScaledVector(r.vel, dt);
      r.mesh.position.lerp(r.pos, 0.8);
      _vecB.copy(r.pos).add(r.vel);
      r.mesh.lookAt(_vecB);
      r.mesh.rotateZ(r.life * 14);
      r.smokeTimer -= dt;
      if (r.smokeTimer <= 0) {
        r.smokeTimer = 0.022;
        this.particles.spawnImpactSparks(r.pos, _up, 0xf97316, 2, 0.72);
      }
    }
  }

  private detonateRocket(pos: THREE.Vector3): void {
    this.particles.spawnExplosion(pos);
    this.audio.playExplosion();
    this.explosionLight.position.copy(pos).addScaledVector(_up, 0.8);
    this.explosionLight.intensity = 18;
    this.explosionLightTimer = 0.25;
    this.hitstopTimer = 0.045;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.095);

    const blastRadius = 7.4;
    let bestHit: 'none' | 'body' | 'kill' = 'none';
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state !== 'alive' || !this.isEnemyBot(b)) continue;
      const dist = b.pos.distanceTo(pos);
      if (dist < blastRadius) {
        const dmg = Math.round(185 * (1 - (dist / blastRadius) * 0.75));
        const killed = this.damageBot(
          b,
          dmg,
          false,
          'Tú',
          this.getPlayerTeam(),
          'RPG-7',
          true,
          undefined,
          true,
          'rpg',
          pos,
          true
        );
        if (killed) bestHit = 'kill';
        else if (bestHit === 'none') bestHit = 'body';
      }
    }

    if (this.isMultiplayer && this.mpSession) {
      this.remotePlayers.forEach((rp) => {
        if (!rp.alive || !this.isEnemyRemotePlayer(rp)) return;
        const dist = rp.pos.distanceTo(pos);
        if (dist < blastRadius) {
          const dmg = Math.round(185 * (1 - (dist / blastRadius) * 0.75));
          rp.rig.applyHitImpulse(false);
          this.mpSession?.send({
            type: 'hit_player',
            targetId: rp.clientId,
            weapon: 'rpg',
            damage: dmg,
            isHeadshot: false,
          });
          if (bestHit === 'none') bestHit = 'body';
        }
      });
    }

    for (let i = 0; i < this.arena.barrels.length; i++) {
      const barrel = this.arena.barrels[i];
      if (!barrel.exploded && barrel.pos.distanceTo(pos) < 6.0) {
        this.detonateBarrel(barrel, 'Tú', this.getPlayerTeam());
      }
    }
    this.blastDestructibleProps(pos, 8.5, 180);

    if (bestHit !== 'none') {
      this.shotsHit += 1;
      this.hitMarkerType = bestHit;
      this.hitMarkerTimer = 0.22;
      this.audio.playHitMarker(true, bestHit === 'kill');
    }

    // Rocket-jump knockback & mild self-damage
    if (this.playerAlive) {
      const pDist = this.playerPos.distanceTo(pos);
      if (pDist < 5.6) {
        const falloff = 1 - pDist / 5.6;
        _vecB.subVectors(this.playerPos, pos).setY(0);
        if (_vecB.lengthSq() > 0.001) _vecB.normalize();
        this.playerVel.x += _vecB.x * (10 * falloff);
        this.playerVel.z += _vecB.z * (10 * falloff);
        this.playerVel.y = Math.max(this.playerVel.y, 11.5 * Math.max(0.55, falloff));
        this.isGrounded = false;
        const selfDmg = Math.min(22, Math.round(24 * falloff));
        if (selfDmg > 0 && this.health > selfDmg + 6) {
          this.applyPlayerDamage(
            selfDmg,
            pos,
            'RPG-7',
            this.getPlayerTeam(),
            'RPG-7',
            undefined,
            'rpg'
          );
        }
      }
    }
  }

  private spawnThrownGrenade(): void {
    if (this.grenades <= 0) return;
    const g = this.grenadePool.find((item) => !item.active);
    if (!g) return;

    this.grenades -= 1;
    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    _right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    g.active = true;
    g.fuseTimer = 1.55;
    g.bounces = 0;
    g.ownerKind = 'player';
    g.ownerName = 'Tú';
    g.ownerTeam = this.getPlayerTeam();
    g.ownerBot = undefined;
    g.pos
      .copy(this.camera.position)
      .addScaledVector(_rayDir, 0.72)
      .addScaledVector(_right, 0.14)
      .addScaledVector(_up, -0.1);
    g.vel
      .copy(_rayDir)
      .multiplyScalar(20.0)
      .addScaledVector(_up, 4.3)
      .addScaledVector(this.playerVel, 0.25);
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.set(0, 0, 0);
    g.mesh.visible = true;

    this.audio.playGrenadeThrow();
    this.emitHud();
  }

  private spawnBotGrenade(bot: BotEntity, targetPos: THREE.Vector3): void {
    const g = this.grenadePool.find((item) => !item.active);
    if (!g) return;

    _vecA.set(bot.pos.x, bot.pos.y + 1.55, bot.pos.z);
    _vecB.set(targetPos.x, targetPos.y + 0.5, targetPos.z);
    _rayDir.subVectors(_vecB, _vecA);
    const dist = Math.max(2, _rayDir.length());
    _rayDir.y = 0;
    if (_rayDir.lengthSq() > 0.001) _rayDir.normalize();
    else _rayDir.set(Math.sin(bot.yaw), 0, Math.cos(bot.yaw));

    const horizSpeed = THREE.MathUtils.clamp(dist * 1.15, 9.5, 20.5);
    const dy = _vecB.y - _vecA.y;
    const upVel = THREE.MathUtils.clamp(5.2 + dist * 0.18 + dy * 0.45, 4.0, 10.5);

    g.active = true;
    g.fuseTimer = 1.65;
    g.bounces = 0;
    g.ownerKind = 'bot';
    g.ownerName = bot.name;
    g.ownerTeam = bot.team;
    g.ownerBot = bot;
    g.pos.copy(_vecA).addScaledVector(_rayDir, 0.65);
    g.vel.set(_rayDir.x * horizSpeed, upVel, _rayDir.z * horizSpeed);
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.set(0, 0, 0);
    g.mesh.visible = true;

    if (bot.pos.distanceTo(this.playerPos) < 42) {
      this.audio.playGrenadeThrow();
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = 0; i < this.grenadePool.length; i++) {
      const g = this.grenadePool[i];
      if (!g.active) continue;

      g.fuseTimer -= dt;
      if (g.fuseTimer <= 0) {
        g.active = false;
        g.mesh.visible = false;
        this.detonateGrenade(g);
        continue;
      }

      g.vel.y -= 20.4 * dt;
      // Subtle aerodynamic drag keeps grenade trajectories authentic
      const airDrag = Math.max(0, 1 - 0.14 * dt);
      g.vel.x *= airDrag;
      g.vel.z *= airDrag;
      _vecA.copy(g.vel).multiplyScalar(dt);
      const stepDist = _vecA.length();

      if (stepDist > 0.001) {
        _rayDir.copy(_vecA).divideScalar(stepDist);
        this.raycaster.set(g.pos, _rayDir);
        this.raycaster.near = 0;
        this.raycaster.far = stepDist + 0.14;
        const hits = this.raycaster.intersectObjects(this.arena.raycastMeshes, false);

        if (hits.length > 0) {
          const hit = hits[0];
          if (hit.face) {
            _vecB.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
          } else {
            _vecB.copy(_up);
          }
          g.pos.copy(hit.point).addScaledVector(_vecB, 0.11);
          const vn = g.vel.dot(_vecB);
          if (vn < 0) {
            g.vel.addScaledVector(_vecB, -1.46 * vn);
            g.vel.multiplyScalar(0.75);
          }
          g.bounces += 1;
          if (g.vel.length() > 1.8) {
            this.audio.playGrenadeBounce();
          }
        } else {
          g.pos.add(_vecA);
        }
      }

      const floorY = this.arena.groundHeightAt(g.pos.x, g.pos.z, g.pos.y) + 0.11;
      if (g.pos.y <= floorY) {
        g.pos.y = floorY;
        if (g.vel.y < -1.2) {
          g.vel.y = Math.abs(g.vel.y) * 0.45;
          g.vel.x *= 0.78;
          g.vel.z *= 0.78;
          g.bounces += 1;
          this.audio.playGrenadeBounce();
        } else {
          g.vel.y = 0;
          const groundFriction = Math.max(0, 1 - 4.2 * dt);
          g.vel.x *= groundFriction;
          g.vel.z *= groundFriction;
        }
      }

      g.mesh.position.copy(g.pos);
      const speed = g.vel.length();
      if (speed > 0.4) {
        g.mesh.rotation.x += dt * (3.0 + speed * 0.72);
        g.mesh.rotation.z += dt * (1.8 + speed * 0.42);
      }
    }
  }

  private detonateGrenade(g: GrenadeProjectile): void {
    const pos = g.pos;
    this.particles.spawnExplosion(pos);
    this.audio.playExplosion();
    this.explosionLight.position.copy(pos).addScaledVector(_up, 0.8);
    this.explosionLight.intensity = 16;
    this.explosionLightTimer = 0.24;
    this.hitstopTimer = g.ownerKind === 'player' ? 0.04 : Math.max(this.hitstopTimer, 0.018);
    this.shakeIntensity = Math.max(
      this.shakeIntensity,
      pos.distanceTo(this.playerPos) < 16 ? 0.085 : 0.03
    );

    const blastRadius = 8.4;
    const teamMode = isTeamGameMode(this.mode);
    const byPlayer = g.ownerKind === 'player';
    let bestHit: 'none' | 'body' | 'kill' = 'none';

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state !== 'alive') continue;
      if (teamMode && b.team === g.ownerTeam) continue;
      const dist = b.pos.distanceTo(pos);
      if (dist < blastRadius) {
        const baseBlastDmg = byPlayer ? 165 : 120;
        const dmg = Math.round(baseBlastDmg * (1 - (dist / blastRadius) * 0.72));
        const killed = this.damageBot(
          b,
          dmg,
          false,
          g.ownerName,
          g.ownerTeam,
          'Frag HE',
          byPlayer,
          g.ownerBot,
          true,
          'grenade',
          pos,
          true
        );
        if (killed) bestHit = 'kill';
        else if (bestHit === 'none') bestHit = 'body';
      }
    }

    if (byPlayer && this.isMultiplayer && this.mpSession) {
      this.remotePlayers.forEach((rp) => {
        if (!rp.alive || !this.isEnemyRemotePlayer(rp)) return;
        const dist = rp.pos.distanceTo(pos);
        if (dist < blastRadius) {
          const dmg = Math.round(165 * (1 - (dist / blastRadius) * 0.72));
          rp.rig.applyHitImpulse(false);
          this.mpSession?.send({
            type: 'hit_player',
            targetId: rp.clientId,
            weapon: 'grenade',
            damage: dmg,
            isHeadshot: false,
          });
          if (bestHit === 'none') bestHit = 'body';
        }
      });
    }

    for (let i = 0; i < this.arena.barrels.length; i++) {
      const barrel = this.arena.barrels[i];
      if (!barrel.exploded && barrel.pos.distanceTo(pos) < 6.4) {
        this.detonateBarrel(barrel, g.ownerName, g.ownerTeam);
      }
    }
    this.blastDestructibleProps(pos, 8.0, 150);

    if (byPlayer && bestHit !== 'none') {
      this.shotsHit += 1;
      this.hitMarkerType = bestHit;
      this.hitMarkerTimer = 0.22;
      this.audio.playHitMarker(true, bestHit === 'kill');
    }

    if (this.playerAlive) {
      const pTeam = this.getPlayerTeam();
      const isHostile = !teamMode || g.ownerTeam !== pTeam;
      const pDist = this.playerPos.distanceTo(pos);
      if (byPlayer && pDist < 5.2) {
        const falloff = 1 - pDist / 5.2;
        _vecB.subVectors(this.playerPos, pos).setY(0);
        if (_vecB.lengthSq() > 0.001) _vecB.normalize();
        this.playerVel.x += _vecB.x * (6.5 * falloff);
        this.playerVel.z += _vecB.z * (6.5 * falloff);
        const selfDmg = Math.min(28, Math.round(32 * falloff));
        if (selfDmg > 0) {
          this.applyPlayerDamage(
            selfDmg,
            pos,
            'Frag HE',
            pTeam,
            'Frag HE',
            undefined,
            'grenade'
          );
        }
      } else if (!byPlayer && isHostile && pDist < blastRadius) {
        const falloff = 1 - (pDist / blastRadius) * 0.75;
        _vecB.subVectors(this.playerPos, pos).setY(0);
        if (_vecB.lengthSq() > 0.001) _vecB.normalize();
        this.playerVel.x += _vecB.x * (7.5 * falloff);
        this.playerVel.z += _vecB.z * (7.5 * falloff);
        const enemyDmg = Math.max(8, Math.round(78 * falloff));
        this.applyPlayerDamage(
          enemyDmg,
          pos,
          g.ownerName,
          g.ownerTeam,
          'Frag HE',
          g.ownerBot,
          'grenade'
        );
      }
    }
  }

  private damageBot(
    bot: BotEntity,
    dmg: number,
    isHead: boolean,
    killerName: string,
    killerTeam: TeamId,
    weaponShortName: string,
    byPlayer: boolean,
    killerBot?: BotEntity,
    heavyKill = false,
    weaponId?: WeaponId | 'grenade' | 'c4',
    hitOrigin?: THREE.Vector3,
    explosiveKill = false
  ): boolean {
    if (bot.state !== 'alive') return false;
    bot.hp -= dmg;
    bot.rig.applyHitImpulse(isHead);
    bot.rig.setLowHealthVisual(bot.hp > 0 && bot.hp < bot.maxHp * 0.35);

    if (
      this.mode === 'ciudad' &&
      killerTeam === 'ct' &&
      bot.team === 't' &&
      bot.criminalPhase === 'civilian'
    ) {
      if (byPlayer) {
        this.money = Math.max(0, this.money - 150);
        this.killCallout = {
          title: '¡CIVIL INOCENTE!',
          sub: `${bot.name} no estaba en fase de robo · -$150`,
          tone: 'tnt',
        };
        this.killCalloutTimer = 2.1;
      }
      if (bot.hp > 0) {
        this.promoteBotToRobber(bot, 26);
      }
    }

    if (bot.hp > 0) {
      // Alert damaged bot toward attacker's direction immediately
      if (byPlayer && this.playerAlive) {
        bot.lastKnownPos.copy(this.playerPos);
        bot.memoryTimer = 4.2;
      } else if (killerBot && killerBot.state === 'alive') {
        bot.lastKnownPos.copy(killerBot.pos);
        bot.memoryTimer = 4.2;
      }
      // Reactive Tactical Evasion (Dodge Slide on hit)
      if (this.difficulty !== 'recruit') {
        const origin = hitOrigin ?? (byPlayer ? this.playerPos : killerBot?.pos);
        if (
          origin &&
          bot.slideCooldown <= 0 &&
          bot.isGrounded &&
          bot.crouchTimer <= 0 &&
          Math.random() < 0.36
        ) {
          _vecA.subVectors(bot.pos, origin).setY(0);
          if (_vecA.lengthSq() > 0.001) _vecA.normalize();
          const side = Math.random() > 0.5 ? 1 : -1;
          bot.slideDir.set(-_vecA.z * side + _vecA.x * 0.3, 0, _vecA.x * side + _vecA.z * 0.3).normalize();
          bot.slideTimer = 0.46;
          bot.slideCooldown = 3.8;
          this.particles.spawnSlideDust(bot.pos, bot.slideDir, 2);
        }
      }
    }

    if (bot.hp <= 0) {
      if (bot.ridingVehicleId !== null || bot.dismountVehicleId !== null) {
        const rvId = bot.ridingVehicleId ?? bot.dismountVehicleId;
        const rv = this.vehicles.find((item) => item.id === rvId);
        this.detachBotFromVehicle(bot, rv, true);
      }
      bot.state = 'dead';
      bot.animState = 'dead';
      bot.deaths += 1;
      bot.respawnTimer = this.mode === 'ciudad' ? 4.2 : this.mode === 'botin' ? 4.0 : 0;

      // Drop C4 if this bot was the Bomb Carrier
      if (
        this.mode === 'atraco' &&
        this.bombState.status === 'carrying' &&
        this.bombState.carrierBotId === bot.id
      ) {
        const dropLimit = Math.max(40, this.arena.arenaBounds - 6);
        this.bombState.status = 'dropped';
        this.bombState.carrierBotId = null;
        this.bombState.plantProgress = 0;
        this.bombState.pos.set(
          THREE.MathUtils.clamp(bot.pos.x, -dropLimit, dropLimit),
          this.arena.groundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y + 1),
          THREE.MathUtils.clamp(bot.pos.z, -dropLimit, dropLimit)
        );
        bot.rig.setCarryingBomb(false);
        this.audio.playFlagEvent('drop');
        this.roundBanner = '¡PORTADOR DE C4 ABATIDO!';
        this.roundSubBanner = 'La bomba cayó — vigila la zona';
        this.roundBannerTimer = 2.6;
      }

      // Physical Airborne Ragdoll Velocity Impulse
      if (hitOrigin) {
        _vecA.subVectors(bot.pos, hitOrigin).setY(0);
      } else if (killerBot) {
        _vecA.subVectors(bot.pos, killerBot.pos).setY(0);
      } else {
        _vecA.subVectors(bot.pos, this.playerPos).setY(0);
      }
      if (_vecA.lengthSq() < 0.001) {
        _vecA.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      }
      _vecA.normalize();

      if (explosiveKill) {
        bot.isExplosiveDeath = true;
        bot.ragdollTimer = 1.65;
        bot.isGrounded = false;
        const launchHoriz = 10.5 + Math.random() * 5.0;
        bot.vel.set(_vecA.x * launchHoriz, 8.8 + Math.random() * 4.5, _vecA.z * launchHoriz);
      } else if (heavyKill) {
        bot.isExplosiveDeath = false;
        bot.ragdollTimer = 1.15;
        bot.isGrounded = false;
        bot.vel.set(_vecA.x * 6.8, 4.6, _vecA.z * 6.8);
      } else {
        bot.isExplosiveDeath = false;
        bot.ragdollTimer = 0.72;
        bot.vel.set(_vecA.x * 2.8, 1.5, _vecA.z * 2.8);
      }

      bot.rig.triggerDeath(isHead, heavyKill, explosiveKill);
      bot.rig.setCarryingFlag(null);
      if (this.mode === 'botin') {
        this.dropFlagIfCarriedBy('bot', bot.id, bot.pos);
      }

      const killPalette = byPlayer
        ? COSMETIC_KILL_EFFECTS[this.cosmetics.killEffect].colors
        : undefined;
      const burstColor =
        bot.team === 'ct' ? 0x38bdf8 : bot.team === 't' ? 0xf59e0b : 0xef4444;
      if (explosiveKill) {
        this.particles.spawnExplosionGibs(bot.pos, killPalette, 28);
      } else {
        this.particles.spawnVoxelBurst(
          bot.pos,
          burstColor,
          isHead || heavyKill ? 24 : 15,
          killPalette
        );
      }

      if (byPlayer) {
        this.kills += 1;
        if (isHead) this.headshots += 1;
        this.combo += 1;
        this.comboTimer = 5.0;
        this.money += isHead ? 550 : explosiveKill ? 500 : 400;
        const diffMult = DIFFICULTY_CONFIG[this.difficulty].scoreMult;
        const basePts = bot.archetype === 'juggernaut' ? 220 : 120;
        const headBonus = isHead ? 80 : 0;
        const explosiveBonus = explosiveKill ? 60 : 0;
        const pts = Math.round(
          (basePts + headBonus + explosiveBonus) *
            Math.min(2.5, 1 + (this.combo - 1) * 0.2) *
            diffMult
        );
        this.score += pts;
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          try {
            localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
          } catch {
            // ignore storage quota
          }
        }
        this.hitstopTimer = explosiveKill
          ? 0.052
          : isHead || bot.archetype === 'juggernaut'
          ? 0.042
          : 0.028;

        // Impactful Kill Callout Banner + Multi-Kill Audio
        if (this.combo >= 2) {
          this.audio.playMultiKill(this.combo);
        }
        if (explosiveKill && weaponShortName === 'TNT') {
          this.killCallout = {
            title: '¡BAJA POR TNT!',
            sub: `${bot.name} salió volando · +${pts} pts`,
            tone: 'tnt',
          };
        } else if (this.combo >= 4) {
          this.killCallout = {
            title: `¡IMPARABLE x${this.combo}!`,
            sub: `${bot.name} eliminado · +${pts} pts`,
            tone: 'streak',
          };
        } else if (this.combo === 3) {
          this.killCallout = {
            title: 'TRIPLE BAJA',
            sub: `${bot.name} eliminado · +${pts} pts`,
            tone: 'streak',
          };
        } else if (this.combo === 2) {
          this.killCallout = {
            title: 'DOBLE BAJA',
            sub: `${bot.name} eliminado · +${pts} pts`,
            tone: 'streak',
          };
        } else if (isHead) {
          this.killCallout = {
            title: '¡HEADSHOT LETAL!',
            sub: `${bot.name} · +${pts} pts`,
            tone: 'head',
          };
        } else if (weaponId && weaponId !== 'grenade' && weaponId !== 'c4' && isMeleeWeapon(weaponId)) {
          this.killCallout = {
            title: '¡BAJA CUERPO A CUERPO!',
            sub: `${bot.name} · +${pts} pts`,
            tone: 'melee',
          };
        } else if (explosiveKill) {
          this.killCallout = {
            title: '¡BAJA EXPLOSIVA!',
            sub: `${bot.name} · +${pts} pts`,
            tone: 'tnt',
          };
        }
        this.killCalloutTimer = 2.1;
      } else if (killerBot) {
        killerBot.kills += 1;
      }

      this.pushKillFeed(
        killerName,
        killerTeam,
        bot.name,
        bot.team,
        weaponShortName,
        isHead,
        weaponId,
        byPlayer ? this.playerClanTag ?? undefined : killerBot?.clanTag,
        bot.clanTag
      );
      return true;
    }
    return false;
  }

  private detonateBarrel(
    barrel: { pos: THREE.Vector3; group: THREE.Group; exploded: boolean; respawnTimer: number },
    killerName: string,
    killerTeam: TeamId
  ): void {
    barrel.exploded = true;
    barrel.respawnTimer = 24;
    barrel.group.visible = false;

    this.particles.spawnExplosion(barrel.pos);
    this.particles.spawnExplosionGibs(barrel.pos, [0xef4444, 0xf97316, 0xfacc15], 24);
    this.audio.playExplosion();
    this.explosionLight.position.copy(barrel.pos).addScaledVector(_up, 1.2);
    this.explosionLight.intensity = 18;
    this.explosionLightTimer = 0.28;
    this.hitstopTimer = 0.05;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.1);

    const blastRadius = 10.2;
    let bestHit: 'none' | 'kill' = 'none';
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state !== 'alive') continue;
      const dist = b.pos.distanceTo(barrel.pos);
      if (dist < blastRadius) {
        const dmg = Math.round(240 * (1 - (dist / blastRadius) * 0.7));
        const killed = this.damageBot(
          b,
          dmg,
          false,
          killerName,
          killerTeam,
          'TNT',
          killerName === 'Tú',
          undefined,
          true,
          'grenade',
          barrel.pos,
          true
        );
        if (killed) bestHit = 'kill';
      }
    }

    if (killerName === 'Tú' && bestHit === 'kill') {
      this.hitMarkerType = 'kill';
      this.hitMarkerTimer = 0.25;
      this.audio.playHitMarker(true, true);
    }

    if (this.playerAlive) {
      const pDist = this.playerPos.distanceTo(barrel.pos);
      if (pDist < blastRadius * 0.65) {
        const falloff = 1 - pDist / (blastRadius * 0.65);
        _vecB.subVectors(this.playerPos, barrel.pos).setY(0);
        if (_vecB.lengthSq() > 0.001) _vecB.normalize();
        this.playerVel.x += _vecB.x * (8.5 * falloff);
        this.playerVel.z += _vecB.z * (8.5 * falloff);
        this.playerVel.y = Math.max(this.playerVel.y, 7.5 * falloff);
        this.isGrounded = false;
        this.applyPlayerDamage(
          Math.round(35 * falloff),
          barrel.pos,
          'TNT',
          't',
          'TNT',
          undefined,
          'grenade'
        );
      }
    }
    this.blastDestructibleProps(barrel.pos, 7.5, 150);
  }

  private checkVehicleDestructibleHits(
    v: VehicleEntity,
    spec: VehicleSpec,
    isPlayer: boolean
  ): void {
    const props = this.arena.queryDestructibles(v.pos.x, v.pos.z, spec.radius + 1.8);
    if (props.length === 0) return;

    const speed = Math.hypot(v.vel.x, v.vel.z);
    if (speed < 2.2) return;

    const dirX = v.vel.x / speed;
    const dirZ = v.vel.z / speed;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.broken) continue;
      if (v.pos.y > p.pos.y + p.height + 0.8 || v.pos.y + 2.4 < p.pos.y) continue;

      const dx = p.pos.x - v.pos.x;
      const dz = p.pos.z - v.pos.z;
      const hitDist = spec.radius + p.radius + 0.16;
      if (dx * dx + dz * dz > hitDist * hitDist) continue;

      const massScale = 1 / Math.max(0.55, Math.sqrt(p.mass));
      const launchSpeed = THREE.MathUtils.clamp(speed * 0.92 * massScale, 5.5, 22);
      const sideJitter = (Math.random() - 0.5) * 3.8;
      const impX = dirX * launchSpeed - dirZ * sideJitter;
      const impZ = dirZ * launchSpeed + dirX * sideJitter;
      const impY = THREE.MathUtils.clamp(2.4 + speed * 0.24 * massScale, 2.5, 9.5);

      this.arena.breakDestructibleProp(p, impX, impY, impZ);

      // Slow vehicle slightly proportional to prop weight and apply chassis jolt
      const dragFrac = THREE.MathUtils.clamp(p.mass * (spec.isMoto ? 0.095 : 0.052), 0.02, 0.16);
      v.forwardSpeed *= 1 - dragFrac;
      v.vel.x *= 1 - dragFrac;
      v.vel.z *= 1 - dragFrac;
      v.suspensionVel -= THREE.MathUtils.clamp(0.45 + p.mass * 0.28, 0.45, 1.5);

      const isGlassProp =
        p.kind === 'street_lamp' ||
        p.kind === 'park_lamp' ||
        p.kind === 'traffic_light' ||
        p.kind === 'bus_shelter';
      const isHydrant = p.kind === 'hydrant';
      const sparkColor = isHydrant
        ? 0x7dd3fc
        : isGlassProp
        ? 0xfef08a
        : p.kind === 'park_bench'
        ? 0xd97706
        : 0xfbbf24;

      _vecC.set(p.originPos.x, p.originPos.y + Math.min(1.4, p.height * 0.5), p.originPos.z);
      this.particles.spawnImpactSparks(_vecC, _up, sparkColor, isHydrant ? 10 : 7, isHydrant ? 1.35 : 1.0);

      if (isPlayer || v.pos.distanceTo(this.playerPos) < 42) {
        if (isPlayer) {
          this.shakeIntensity = Math.max(
            this.shakeIntensity,
            THREE.MathUtils.clamp(0.012 + speed * 0.0012 * Math.min(1.5, p.mass), 0.012, 0.042)
          );
        }
        this.audio.playVehicleCollision(THREE.MathUtils.clamp((speed / 24) * Math.min(1.2, p.mass * 0.7), 0.16, 0.72));
        if (isGlassProp) {
          this.audio.playBulletImpact('glass', isPlayer ? 2.5 : v.pos.distanceTo(this.playerPos));
        }
      }
    }

    // Shatter breakable storefront/guardhouse windows if vehicle rams through them at speed
    if (speed >= 3.8 && this.arena.breakableWindows.length > 0) {
      for (let i = 0; i < this.arena.breakableWindows.length; i++) {
        const w = this.arena.breakableWindows[i];
        if (w.broken) continue;
        if (v.pos.y > w.pos.y + w.height * 0.65 || v.pos.y + 2.4 < w.pos.y - w.height * 0.6) continue;
        const dx = w.pos.x - v.pos.x;
        const dz = w.pos.z - v.pos.z;
        const hitR = spec.radius + Math.min(3.2, w.width * 0.45) + 0.35;
        if (dx * dx + dz * dz <= hitR * hitR) {
          const soundDist = isPlayer ? 2.0 : v.pos.distanceTo(this.playerPos);
          this.breakWindowAt(w.id, w.pos, soundDist < 52 ? soundDist : -1);
          v.forwardSpeed *= 0.92;
          if (isPlayer) {
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.025);
          }
        }
      }
    }
  }

  private damageDestructibleProp(
    propId: number,
    damage: number,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
    soundDist: number
  ): void {
    const p = this.arena.destructibleProps.find((item) => item.id === propId);
    if (!p || p.broken) return;

    const isGlassProp =
      p.kind === 'street_lamp' ||
      p.kind === 'park_lamp' ||
      p.kind === 'traffic_light' ||
      p.kind === 'bus_shelter';
    const isWoodProp = p.kind === 'park_bench';
    const isHydrant = p.kind === 'hydrant';
    const sparkColor = isHydrant
      ? 0x7dd3fc
      : isGlassProp
      ? 0xfef08a
      : isWoodProp
      ? 0xd97706
      : 0xfbbf24;

    this.particles.spawnImpactSparks(hitPoint, _up, sparkColor, 6, 0.9);
    if (soundDist >= 0) {
      this.audio.playBulletImpact(isGlassProp ? 'glass' : isWoodProp ? 'wood' : 'metal', soundDist);
    }

    p.hp -= damage;
    if (p.hp <= 0) {
      const impulse = THREE.MathUtils.clamp(6.5 / Math.max(0.6, Math.sqrt(p.mass)), 4.5, 11.5);
      this.arena.breakDestructibleProp(
        p,
        dir.x * impulse + (Math.random() - 0.5) * 2.2,
        2.6 + Math.random() * 1.4,
        dir.z * impulse + (Math.random() - 0.5) * 2.2
      );
      this.particles.spawnImpactSparks(
        hitPoint,
        _up,
        isHydrant ? 0x38bdf8 : sparkColor,
        isHydrant ? 12 : 9,
        1.25
      );
      if (soundDist >= 0 && isGlassProp) {
        this.audio.playBulletImpact('glass', soundDist);
      }
    }
  }

  private blastDestructibleProps(pos: THREE.Vector3, radius: number, power: number): void {
    const props = this.arena.queryDestructibles(pos.x, pos.z, radius);
    if (props.length === 0) return;

    const rSq = radius * radius;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.broken) continue;
      const dx = p.pos.x - pos.x;
      const dz = p.pos.z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > rSq) continue;

      const dist = Math.max(0.35, Math.sqrt(dSq));
      const falloff = 1 - dist / radius;
      const dmg = power * (0.45 + 0.55 * falloff);
      p.hp -= dmg;
      if (p.hp <= 0) {
        const launch = THREE.MathUtils.clamp((9 + 11 * falloff) / Math.max(0.6, Math.sqrt(p.mass)), 5, 20);
        this.arena.breakDestructibleProp(
          p,
          (dx / dist) * launch,
          3.5 + 5.5 * falloff,
          (dz / dist) * launch
        );
      }
    }
    this.blastBreakableWindows(pos, radius);
  }

  private breakWindowAt(windowId: number, hitPoint?: THREE.Vector3, soundDist = 2.0): void {
    const win = this.arena.breakWindow(windowId);
    if (!win) return;
    const pt = hitPoint ?? win.pos;
    this.particles.spawnImpactSparks(pt, _up, 0xbae6fd, 16, 1.35);
    _vecC.set(pt.x, pt.y + 0.35, pt.z);
    this.particles.spawnImpactSparks(_vecC, _up, 0xe0f2fe, 10, 1.15);
    if (soundDist >= 0) {
      this.audio.playBulletImpact('glass', soundDist);
    }
  }

  private blastBreakableWindows(pos: THREE.Vector3, radius: number): void {
    const pDist = pos.distanceTo(this.playerPos);
    for (let i = 0; i < this.arena.breakableWindows.length; i++) {
      const w = this.arena.breakableWindows[i];
      if (w.broken) continue;
      const dist = Math.hypot(w.pos.x - pos.x, w.pos.z - pos.z);
      if (dist <= radius + w.width * 0.45 && Math.abs(w.pos.y - pos.y) <= radius + 2.5) {
        this.breakWindowAt(w.id, w.pos, pDist < 65 ? pDist : -1);
      }
    }
    // Explosions also shatter nearby jewelry/museum display vitrines
    for (let i = 0; i < this.arena.jewelryCases.length; i++) {
      const jc = this.arena.jewelryCases[i];
      if (jc.glassBroken) continue;
      if (Math.hypot(jc.pos.x - pos.x, jc.pos.z - pos.z) <= radius + 1.2) {
        this.breakJewelryCase(jc.id, jc.pos);
      }
    }
  }

  private updateDestructibleEffects(dt: number): void {
    const props = this.arena.activeBrokenProps;
    if (props.length === 0) return;
    const spawnChance = Math.min(1, dt * 20);
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.kind !== 'hydrant' || p.sprayTimer <= 0) continue;
      if (Math.random() > spawnChance) continue;
      const dx = p.originPos.x - this.playerPos.x;
      const dz = p.originPos.z - this.playerPos.z;
      if (dx * dx + dz * dz > 95 * 95) continue;
      _vecC.set(p.originPos.x, p.originPos.y + 0.55, p.originPos.z);
      this.particles.spawnImpactSparks(_vecC, _up, 0x7dd3fc, 2, 1.5);
    }
  }

  private pushKillFeed(
    killer: string,
    killerTeam: TeamId,
    victim: string,
    victimTeam: TeamId,
    weapon: string,
    isHeadshot: boolean,
    weaponId?: WeaponId | 'grenade' | 'c4',
    killerClan?: string,
    victimClan?: string
  ): void {
    this.killFeed.unshift({
      id: this.nextKillFeedId++,
      killer,
      killerTeam,
      killerClan,
      victim,
      victimTeam,
      victimClan,
      weapon,
      weaponId,
      isHeadshot,
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private applyPlayerDamage(
    amount: number,
    sourcePos: THREE.Vector3,
    killerName: string,
    killerTeam: TeamId,
    weaponShortName: string,
    killerBot?: BotEntity,
    weaponId?: WeaponId | 'grenade' | 'c4'
  ): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;

    // Vehicle cabin armor absorbs incoming fire proportional to vehicle armor
    if (this.activeVehicleId !== null) {
      const v = this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed);
      if (v) {
        const vSpec = VEHICLE_SPECS[v.kind];
        const vehDmgMult = vSpec.isMoto ? 0.55 : vSpec.isAircraft ? 0.88 : 0.85;
        const riderThroughMult = vSpec.isMoto
          ? 0.6
          : v.kind === 'swat_van' || v.kind === 'suv'
          ? 0.15
          : vSpec.isAircraft
          ? 0.26
          : 0.26;
        this.damageVehicle(v, Math.max(4, Math.round(amount * vehDmgMult)), v.pos);
        amount = Math.max(1, Math.round(amount * riderThroughMult));
      }
    }

    _vecA.subVectors(sourcePos, this.playerPos);
    const worldAngle = Math.atan2(_vecA.x, _vecA.z);
    let relAngle = worldAngle - (this.yaw + Math.PI);
    while (relAngle > Math.PI) relAngle -= Math.PI * 2;
    while (relAngle < -Math.PI) relAngle += Math.PI * 2;

    // Melee Guard / Parry stance reduces frontal damage & deflects sparks!
    let finalAmount = amount;
    const activeSpec = WEAPON_SPECS[this.activeWeapon];
    const isParrying =
      isMeleeWeapon(this.activeWeapon) &&
      this.isAds() &&
      !this.isReloading &&
      Math.abs(relAngle) < 1.3;
    if (isParrying) {
      const reduction = activeSpec.parryReduction ?? 0.5;
      finalAmount = Math.max(1, Math.round(amount * (1 - reduction)));
      _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _vecB.copy(this.camera.position).addScaledVector(_forward, 0.9);
      this.particles.spawnImpactSparks(
        _vecB,
        _forward,
        this.activeWeapon === 'pan' ? 0xfbbf24 : 0x22d3ee,
        9,
        1.05
      );
      if (this.activeWeapon === 'pan') {
        this.audio.playPanClang(true);
      } else {
        this.audio.playHitMarker(true, false);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.024);
    } else {
      this.audio.playPlayerHurt();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.036);
    }

    this.damageFlash = isParrying ? 0.35 : 0.85;
    this.damageIndicatorAngle = relAngle;
    this.damageIndicatorTimer = 0.85;

    let healthDmg = finalAmount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.round(finalAmount * 0.52));
      this.armor -= absorbed;
      healthDmg = Math.max(1, finalAmount - absorbed);
    }
    this.health = Math.max(0, this.health - healthDmg);

    // Registrar zona corporal más disparada según dirección del impacto
    const sinRel = Math.sin(relAngle);
    let hitZone: HealBodyZone = 'torso';
    if (sinRel < -0.35) hitZone = Math.random() < 0.65 ? 'left_arm' : 'left_leg';
    else if (sinRel > 0.35) hitZone = Math.random() < 0.65 ? 'right_arm' : 'right_leg';
    else hitZone = Math.random() < 0.65 ? 'torso' : Math.random() < 0.5 ? 'left_leg' : 'right_leg';
    this.zoneDamage[hitZone] += healthDmg;

    if (this.health <= 0) {
      if (this.safeCrack.active) {
        this.closeSafeCrack(false);
      }
      if (this.activeVehicleId !== null) {
        this.exitActiveVehicle(true);
      }
      if (this.playerRagdoll.active) {
        this.clearPlayerRagdoll();
      }
      this.playerAlive = false;
      this.deaths += 1;
      this.grenadeEquipped = false;
      this.grenadeThrowTimer = 0;
      this.c4Equipped = false;
      this.medkitEquipped = false;
      this.medkitHealProgress = 0;
      this.viewmodel.setMedkitHealing(false, 0, 'left_arm');
      this.viewmodel.root.visible = false;
      if (killerBot) killerBot.kills += 1;
      if (this.mode === 'botin') {
        this.dropFlagIfCarriedBy('player', null, this.playerPos);
      }
      if (
        this.mode === 'atraco' &&
        this.bombState.status === 'carrying' &&
        this.bombState.carrierKind === 'player'
      ) {
        const dropLimit = Math.max(40, this.arena.arenaBounds - 6);
        this.bombState.status = 'dropped';
        this.bombState.carrierKind = null;
        this.bombState.carrierBotId = null;
        this.bombState.plantProgress = 0;
        this.bombState.pos.set(
          THREE.MathUtils.clamp(this.playerPos.x, -dropLimit, dropLimit),
          this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y + 1),
          THREE.MathUtils.clamp(this.playerPos.z, -dropLimit, dropLimit)
        );
        this.audio.playFlagEvent('drop');
        this.roundBanner = '¡HAS SOLTADO LA C4!';
        this.roundSubBanner = 'Tus aliados pueden recoger la bomba';
        this.roundBannerTimer = 2.4;
      }
      this.pushKillFeed(
        killerName,
        killerTeam,
        'Tú',
        this.getPlayerTeam(),
        weaponShortName,
        false,
        weaponId,
        killerBot?.clanTag,
        this.playerClanTag ?? undefined
      );

      if (this.mode === 'ciudad') {
        const pTeam = this.getPlayerTeam();
        this.playerDeadSpectateTimer = 3.5;
        this.roundBanner = 'ABATIDO EN CIUDAD JUSTICIA';
        this.roundSubBanner =
          pTeam === 't'
            ? 'Reapareciendo en la guarida en 3.5s...'
            : 'Reapareciendo en Comisaría en 3.5s...';
        this.roundBannerTimer = 3.5;
      } else if (this.mode === 'botin') {
        const pTeam = this.getPlayerTeam();
        this.playerDeadSpectateTimer = 3.5;
        this.roundBanner = 'ELIMINADO EN ACCIÓN';
        this.roundSubBanner =
          pTeam === 't'
            ? 'Reapareciendo en la guarida de Ladrones...'
            : 'Reapareciendo en la base Policial...';
        this.roundBannerTimer = 3.5;
      } else {
        this.playerDeadSpectateTimer = 2.8;
        this.roundBanner = 'HAS SIDO ELIMINADO';
        this.roundSubBanner = 'Observando escuadra · Esperando fin de ronda';
        this.roundBannerTimer = 2.8;
      }
      this.emitHud();
    }
  }

  private finishMatch(result: 'gameover' | 'victory'): void {
    this.phase = result;
    this.audio.setRainAmbience(0);
    this.showScoreboard = false;
    this.viewmodel.root.visible = false;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  // --- Simulation Step ---

  private updateTitleShowcase(dt: number, elapsed: number): void {
    const angle = elapsed * 0.14;
    const rad = 22;
    this.camera.position.set(
      Math.sin(angle) * rad,
      8.5 + Math.sin(elapsed * 0.4) * 1.2,
      Math.cos(angle) * rad
    );
    this.camera.lookAt(0, 2.2, 0);

    this.titleShowcaseRigs.forEach((rig, idx) => {
      rig.updateAnimation(dt, idx % 2 === 0 ? 'aim_fire' : 'windup', 0, 0);
    });
    this.arena.update(dt, elapsed);
    this.updateAtmosphereAndWeather(dt, elapsed);
  }

  private updateTeamSelectCamera(dt: number, elapsed: number): void {
    const angle = elapsed * 0.09;
    const rad = this.arena.arenaBounds >= 200 ? 96 : 36;
    const h = this.arena.arenaBounds >= 200 ? 44 : 16;
    this.camera.position.set(
      Math.sin(angle) * rad,
      h + Math.sin(elapsed * 0.25) * 3.5,
      Math.cos(angle) * rad
    );
    this.camera.lookAt(0, 4, 0);
    this.arena.update(dt, elapsed);
    this.updateAtmosphereAndWeather(dt, elapsed);
  }

  private updatePlaying(dt: number, elapsed: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.meleeCooldown > 0) this.meleeCooldown -= dt;
    if (this.vaultCooldown > 0) this.vaultCooldown -= dt;
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarkerType = 'none';
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.damageIndicatorTimer > 0) {
      this.damageIndicatorTimer -= dt;
      if (this.damageIndicatorTimer <= 0) this.damageIndicatorAngle = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.killCalloutTimer > 0) {
      this.killCalloutTimer -= dt;
      if (this.killCalloutTimer <= 0) this.killCallout = null;
    }
    if (this.roundBannerTimer > 0) {
      this.roundBannerTimer -= dt;
      if (this.roundBannerTimer <= 0) {
        this.roundBanner = null;
        this.roundSubBanner = null;
      }
    }
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      if (this.explosionLightTimer <= 0) this.explosionLight.intensity = 0;
    }

    if (this.grenadeThrowTimer > 0) {
      this.grenadeThrowTimer -= dt;
      const elapsedThrow = 0.36 - this.grenadeThrowTimer;
      if (elapsedThrow >= 0.14 && !this.grenadeThrowReleased) {
        this.grenadeThrowReleased = true;
        this.spawnThrownGrenade();
      }
      if (this.grenadeThrowTimer <= 0) {
        this.grenadeThrowTimer = 0;
        this.grenadeEquipped = false;
        this.viewmodel.setWeapon(this.activeWeapon);
        this.emitHud();
      }
    }

    if (this.playerAlive) {
      if (this.mode === 'ciudad' && this.getPlayerTeam() === 't' && this.playerCriminalPhase === 'robber') {
        const atHideout = this.playerPos.z > 136 && Math.abs(this.playerPos.x + 39) < 34;
        const activelyRobbing = Boolean(
          this.activeHeistTarget && (this.keys.has('KeyE') || this.virtualDefuse)
        );
        if (!activelyRobbing) {
          this.wantedCooldown = Math.max(0, this.wantedCooldown - dt * (atHideout ? 2.8 : 1.0));
          if (this.wantedCooldown <= 0) {
            this.playerCriminalPhase = 'civilian';
            this.roundBanner = 'MODO CIVIL (ENCUBIERTO)';
            this.roundSubBanner = 'Enfriamiento completado · En el mapa apareces en blanco';
            this.roundBannerTimer = 2.6;
          }
        }
      }

      if (this.localInspectTimer > 0) this.localInspectTimer = Math.max(0, this.localInspectTimer - dt);
      if (this.localMeleeAnimTimer > 0) this.localMeleeAnimTimer = Math.max(0, this.localMeleeAnimTimer - dt);
      if (this.localFireAnimTimer > 0) this.localFireAnimTimer = Math.max(0, this.localFireAnimTimer - dt);
      if (this.localThrowAnimTimer > 0) this.localThrowAnimTimer = Math.max(0, this.localThrowAnimTimer - dt);

      if (this.playerRagdoll.active) {
        this.updatePlayerRagdoll(dt);
      } else if (this.activeVehicleId !== null) {
        this.updateActiveVehicleControl(dt);
      } else {
        this.updatePlayerMovementAndCamera(dt);
      }
    } else {
      this.updateSpectatorCamera(dt, elapsed);
      this.playerDeadSpectateTimer -= dt;
      if (!this.isMultiplayer && (this.mode === 'botin' || this.mode === 'ciudad') && this.playerDeadSpectateTimer <= 0) {
        this.respawnPlayerAtTeamHq();
      }
    }

    this.updateVehicles(dt, elapsed);
    this.updateRemotePlayers(dt);
    this.sendMultiplayerState(dt);
    this.updateHeistSpots(dt);
    this.updateRockets(dt);
    this.updateGrenades(dt);
    this.updateBots(dt);
    if (this.mode === 'botin') {
      this.updateCtf(dt);
    } else if (this.mode === 'atraco') {
      this.updateBomb(dt, elapsed);
      this.updateRoundProgression(dt);
    }
    this.arena.update(dt, elapsed);
    this.updateElevators();
    this.updateDestructibleEffects(dt);
    this.particles.update(dt, (x, z) => this.arena.groundHeightAt(x, z, 1));
    this.updateAtmosphereAndWeather(dt, elapsed);
  }

  private tryVault(): boolean {
    if (!this.playerAlive || this.vaultCooldown > 0) return false;
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const ledgeY = this.arena.findVaultLedge(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y,
      _forward.x,
      _forward.z
    );
    if (ledgeY === null) return false;

    const rise = Math.max(0.4, ledgeY - this.playerPos.y);
    this.playerVel.y = Math.max(this.playerVel.y, 7.2 + rise * 1.45);
    this.playerVel.x += _forward.x * 2.2;
    this.playerVel.z += _forward.z * 2.2;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideTimer = 0;
    this.vaultCooldown = 0.42;
    this.audio.playVault();
    this.viewmodel.triggerJump();
    return true;
  }

  private updateSafeCrack(dt: number): void {
    if (!this.safeCrack.active) return;
    const hs = this.arena.heistSpots.find((s) => s.id === this.safeCrack.heistId);
    if (
      !this.playerAlive ||
      this.activeVehicleId !== null ||
      !hs ||
      hs.cooldown > 0 ||
      Math.hypot(this.playerPos.x - hs.pos.x, this.playerPos.z - hs.pos.z) > hs.radius + 1.8
    ) {
      this.closeSafeCrack(false);
      return;
    }

    if (this.safeCrack.feedbackTimer > 0) {
      this.safeCrack.feedbackTimer = Math.max(0, this.safeCrack.feedbackTimer - dt);
    }

    const turnLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const turnRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const speedMult = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 14 : 26;
    if (turnLeft && !turnRight) {
      this.turnSafeDial(-speedMult * dt);
    } else if (turnRight && !turnLeft) {
      this.turnSafeDial(speedMult * dt);
    } else if (this.safeCrack.feedbackTimer <= 0) {
      const m = this.getSafeMetrics();
      const nextFb = m.inSweetSpot ? 'sweet' : m.proximity > 0.55 ? 'near' : 'searching';
      if (nextFb !== this.safeCrack.feedback) {
        this.safeCrack.feedback = nextFb;
      }
    }

    // Gently frame camera & step into sweet-spot stance facing the basement safe (-46.45, -32.8)
    const safeX = -46.45;
    const safeZ = -32.8;
    const targetYaw = Math.atan2(-(safeX - this.playerPos.x), -(safeZ - this.playerPos.z));
    let dYaw = targetYaw - this.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    this.yaw += dYaw * Math.min(1, dt * 8.5);
    this.pitch = THREE.MathUtils.damp(this.pitch, -0.2, 8.5, dt);

    const m = this.getSafeMetrics();
    this.viewmodel.setSafeCracking(true, this.safeCrack.dialValue, m.proximity, m.inSweetSpot);
    this.arena.setLobbySafeDialAngle((this.safeCrack.dialValue / 100) * Math.PI * 2, this.safeCrack.stage, false);
  }

  private updatePlayerMovementAndCamera(dt: number): void {
    if (this.safeCrack.active) {
      this.updateSafeCrack(dt);
    }
    if (this.isReloading) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= this.reloadDuration) {
        this.finishReload();
      }
    }

    if (this.slideBufferTimer > 0) this.slideBufferTimer = Math.max(0, this.slideBufferTimer - dt);
    if (this.bhopWindowTimer > 0) this.bhopWindowTimer = Math.max(0, this.bhopWindowTimer - dt);
    if (this.slideDustTimer > 0) this.slideDustTimer = Math.max(0, this.slideDustTimer - dt);

    const { moveX, moveZ } = this.safeCrack.active ? { moveX: 0, moveZ: 0 } : this.getMoveAxes();

    const spec = WEAPON_SPECS[this.activeWeapon];
    const adsActive = this.safeCrack.active ? false : this.isAds();
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;
    if (shiftHeld && moveZ > 0.15 && this.crouchToggle) {
      this.crouchToggle = false;
    }

    const isSliding = !this.safeCrack.active && this.slideTimer > 0;
    const crouching = !this.safeCrack.active && this.isCrouching();
    const sprinting =
      !isSliding &&
      !crouching &&
      shiftHeld &&
      moveZ > 0.15 &&
      !adsActive &&
      !this.isReloading;

    const baseSpeed = sprinting ? 11.4 : crouching ? 4.6 : adsActive ? 4.4 : 7.9;
    const maxSpeed = baseSpeed * spec.moveSpeedMult;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _vecA.set(0, 0, 0).addScaledVector(_forward, moveZ).addScaledVector(_right, moveX);
    if (_vecA.lengthSq() > 0.001) _vecA.normalize();

    if (isSliding) {
      // Steerable & slope-responsive slide
      if (Math.abs(moveX) > 0.05) {
        this.slideDir.addScaledVector(_right, moveX * dt * 1.15).normalize();
      }
      const aheadY = this.arena.groundHeightAt(
        this.playerPos.x + this.slideDir.x * 0.55,
        this.playerPos.z + this.slideDir.z * 0.55,
        this.playerPos.y
      );
      const slopeDrop = this.playerPos.y - aheadY;
      if (slopeDrop > 0.03) {
        this.slideTimer = Math.min(0.68, this.slideTimer + dt * 0.32);
      } else if (slopeDrop < -0.05) {
        this.slideTimer -= dt * 1.35;
      } else {
        this.slideTimer -= dt;
      }

      const curSlideHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
      const baseSlideSpd = 14.8 * Math.max(0.42, this.slideTimer / 0.55);
      const slopeBoost = slopeDrop > 0.03 ? Math.min(4.2, slopeDrop * 12) : 0;
      const slideSpd = Math.min(17.5, Math.max(baseSlideSpd, curSlideHoriz * 0.985) + slopeBoost * dt * 10);
      this.playerVel.x = this.slideDir.x * slideSpd;
      this.playerVel.z = this.slideDir.z * slideSpd;

      if (this.isGrounded && this.slideDustTimer <= 0) {
        this.particles.spawnSlideDust(this.playerPos, this.slideDir, 3);
        this.slideDustTimer = 0.055;
      }
    } else if (this.isGrounded) {
      // Responsive ground acceleration with crisp stop so player never slides down stairs
      const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
      const noInput = _vecA.lengthSq() < 0.001;
      const accel = noInput ? 24 : this.bhopWindowTimer > 0 && curHoriz > maxSpeed ? 3.2 : 18;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vecA.x * maxSpeed, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vecA.z * maxSpeed, accel, dt);
      if (noInput && Math.hypot(this.playerVel.x, this.playerVel.z) < 0.18) {
        this.playerVel.x = 0;
        this.playerVel.z = 0;
      }
    } else {
      // CS-style Air Strafing: sharp directional carving without killing bhop forward speed
      const wishLenSq = _vecA.lengthSq();
      if (wishLenSq > 0.001) {
        const curSpeedAlongWish = this.playerVel.x * _vecA.x + this.playerVel.z * _vecA.z;
        const airCap = 3.8;
        const addSpeed = airCap - curSpeedAlongWish;
        if (addSpeed > 0) {
          const accelSpeed = Math.min(addSpeed, 15.5 * maxSpeed * dt);
          this.playerVel.x += _vecA.x * accelSpeed;
          this.playerVel.z += _vecA.z * accelSpeed;
        }
        const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
        if (curHoriz < maxSpeed * 0.85) {
          this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vecA.x * maxSpeed, 6.2, dt);
          this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vecA.z * maxSpeed, 6.2, dt);
        }
      }
    }

    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      if (this.slideTimer > 0) {
        this.playerVel.y = 8.45;
        const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
        const hopSpeed = Math.min(16.0, Math.max(curHoriz + 2.2, 12.2));
        this.playerVel.x = this.slideDir.x * hopSpeed;
        this.playerVel.z = this.slideDir.z * hopSpeed;
      } else {
        this.playerVel.y = 8.1;
      }
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.slideTimer = 0;
      this.crouchToggle = false;
      this.audio.playJump(false);
      this.viewmodel.triggerJump();
    } else if (
      !this.isGrounded &&
      this.keys.has('Space') &&
      moveZ > 0 &&
      this.playerVel.y > -3.0 &&
      this.vaultCooldown <= 0
    ) {
      this.tryVault();
    }

    // Arena Jump Pads
    for (let i = 0; i < this.arena.jumpPads.length; i++) {
      const jp = this.arena.jumpPads[i];
      const dx = this.playerPos.x - jp.pos.x;
      const dz = this.playerPos.z - jp.pos.z;
      if (
        dx * dx + dz * dz <= jp.radius * jp.radius &&
        Math.abs(this.playerPos.y - jp.pos.y) <= 0.75 &&
        this.playerVel.y < jp.boostY * 0.65
      ) {
        this.playerVel.y = jp.boostY;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.slideTimer = 0;
        this.audio.playJumpPad();
        this.viewmodel.triggerJump();
        break;
      }
    }

    const prevVelY = this.playerVel.y;
    const prevPlayerY = this.playerPos.y;
    const wasGrounded = this.isGrounded;
    this.playerVel.y -= 21 * dt;
    this.playerPos.addScaledVector(this.playerVel, dt);

    const aheadGroundY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y + 0.18);
    const collisionFeetY =
      wasGrounded && aheadGroundY > this.playerPos.y && aheadGroundY - this.playerPos.y <= 0.72
        ? aheadGroundY
        : this.playerPos.y;
    this.arena.resolveHorizontalCollision(this.playerPos, 0.55, collisionFeetY);
    const groundY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y + 0.16);
    const onSlope = this.arena.isOnRampOrStairs(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    const stickToSlopeMax = onSlope ? 0.92 : 0.54;
    const stickToSlope =
      wasGrounded &&
      prevVelY <= 0.1 &&
      this.playerPos.y > groundY &&
      this.playerPos.y - groundY <= stickToSlopeMax;
    if (this.playerPos.y <= groundY || stickToSlope) {
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.isGrounded = true;
      const stepDelta = this.playerPos.y - prevPlayerY;
      if (wasGrounded && Math.abs(stepDelta) > 0.035 && Math.abs(stepDelta) < 0.75) {
        this.stepSmoothY = THREE.MathUtils.clamp(this.stepSmoothY - stepDelta, -0.52, 0.52);
      }
      if (!wasGrounded) {
        this.bhopWindowTimer = 0.15;
        if (prevVelY < -3.5) {
          const impact = Math.min(2.2, Math.abs(prevVelY) / 7);
          this.landDipY = -0.14 * impact;
          this.audio.playLanding(impact);
          this.viewmodel.triggerLanding(Math.abs(prevVelY));
        }
        const landHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
        if (
          (this.slideBufferTimer > 0 || this.keys.has('KeyC')) &&
          landHoriz >= 4.2 &&
          this.slideCooldown <= 0
        ) {
          this.slideBufferTimer = 0;
          this.cSlideTriggered = this.tryStartSlide(true);
        }
      }
    } else {
      this.isGrounded = false;
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.isGrounded && horizSpeed > 1.2 && !isSliding) {
      this.footstepTimer -= dt * (sprinting ? 1.45 : crouching ? 0.65 : 1.0);
      if (this.footstepTimer <= 0) {
        if (!crouching) {
          this.audio.playFootstep(sprinting, onSlope ? 'wood' : 'concrete');
        }
        this.footstepTimer = 0.42;
      }
    }

    if (this.medkitEquipped && this.medkits > 0) {
      const holdingHeal = this.mouseFireHeld;
      if (holdingHeal && (this.health < this.maxHealth || this.armor < this.maxArmor)) {
        const healZone = this.getMostDamagedZone();
        this.medkitHealProgress = Math.min(1, this.medkitHealProgress + dt / 2.1);
        this.viewmodel.setMedkitHealing(true, this.medkitHealProgress, healZone);
        if (this.medkitHealProgress >= 1) {
          this.medkits = Math.max(0, this.medkits - 1);
          this.medkitHealProgress = 0;
          this.health = Math.min(this.maxHealth, this.health + 50);
          this.armor = Math.min(this.maxArmor, this.armor + 35);
          this.zoneDamage.left_arm = 0;
          this.zoneDamage.right_arm = 0;
          this.zoneDamage.torso = 0;
          this.zoneDamage.left_leg = 0;
          this.zoneDamage.right_leg = 0;
          this.audio.playPickup();
          this.roundBanner = `¡CURADO (${this.formatHealZone(healZone)})!`;
          this.roundSubBanner = `Botiquines restantes: ${this.medkits}/${this.maxMedkits}`;
          this.roundBannerTimer = 2.2;
          this.medkitEquipped = false;
          this.viewmodel.setWeapon(this.preSpecialWeapon);
          this.activeWeapon = this.preSpecialWeapon;
          this.emitHud();
        }
      } else if (this.medkitHealProgress > 0) {
        this.medkitHealProgress = 0;
        this.viewmodel.setMedkitHealing(false, 0, 'left_arm');
      }
      this.mouseFireJustPressed = false;
    } else {
      const canAutoFire = !this.grenadeEquipped && !this.c4Equipped && spec.automatic;
      if (canAutoFire ? this.mouseFireHeld : this.mouseFireJustPressed) {
        this.tryFireWeapon(horizSpeed);
      }
      this.mouseFireJustPressed = false;
    }

    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 11, dt);
    this.recoilYawOffset = THREE.MathUtils.damp(this.recoilYawOffset, 0, 11, dt);
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    this.landDipY = THREE.MathUtils.damp(this.landDipY, 0, 14, dt);
    this.cameraHeightOffset = THREE.MathUtils.damp(
      this.cameraHeightOffset,
      this.safeCrack.active
        ? -0.44
        : isSliding
        ? -0.72
        : crouching
        ? this.isGrounded
          ? -0.58
          : -0.34
        : 0,
      14,
      dt
    );
    this.cameraRoll = THREE.MathUtils.damp(
      this.cameraRoll,
      isSliding ? -0.105 : -moveX * 0.018,
      12,
      dt
    );

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    const scoped = this.isScopedNow();
    this.viewmodel.root.visible = !scoped;

    const targetFov = scoped
      ? spec.adsFov
      : adsActive
      ? spec.adsFov
      : isSliding
      ? 86
      : sprinting
      ? 82
      : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, scoped ? 18 : 14, dt);
      this.camera.updateProjectionMatrix();
    }

    this.stepSmoothY = THREE.MathUtils.damp(this.stepSmoothY, 0, 18, dt);

    this.camera.position.set(
      this.playerPos.x,
      this.playerPos.y + 1.66 + this.cameraHeightOffset + this.landDipY + this.stepSmoothY,
      this.playerPos.z
    );
    _euler.set(
      THREE.MathUtils.clamp(
        this.pitch + this.recoilPitchOffset + shakeY,
        -Math.PI * 0.48,
        Math.PI * 0.48
      ),
      this.yaw + this.recoilYawOffset + shakeX,
      this.cameraRoll,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(_euler);

    this.viewmodel.update(
      dt,
      horizSpeed,
      this.isGrounded,
      sprinting,
      adsActive,
      isSliding,
      this.playerVel.y,
      crouching
    );

    // Pickups collection
    for (let i = 0; i < this.arena.pickups.length; i++) {
      const p = this.arena.pickups[i];
      if (!p.active) continue;
      if (this.playerPos.distanceTo(p.pos) < 2.0) {
        if (p.type === 'health' && this.medkits < this.maxMedkits) {
          this.medkits += 1;
          p.active = false;
          p.group.visible = false;
          p.respawnTimer = 18;
          this.audio.playPickup();
          this.roundBanner = `BOTIQUÍN GUARDADO (${this.medkits}/${this.maxMedkits})`;
          this.roundSubBanner = 'Pulsa [H] o [6] para equipar · Mantén clic izq. para curar · [Q] inspeccionar';
          this.roundBannerTimer = 2.6;
        } else if (p.type === 'ammo') {
          let refilled = false;
          ALL_WEAPONS.forEach((wid) => {
            const wSpec = WEAPON_SPECS[wid];
            if (isMeleeWeapon(wid)) return;
            const wSt = this.weaponStates[wid];
            if (wSt.reserve < wSpec.reserveMax) {
              wSt.reserve = Math.min(wSpec.reserveMax, wSt.reserve + wSpec.magSize * 2);
              refilled = true;
            }
          });
          if (this.grenades < this.maxGrenades) {
            this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
            refilled = true;
          }
          if (refilled) {
            p.active = false;
            p.group.visible = false;
            p.respawnTimer = 16;
            this.audio.playPickup();
          }
        }
      }
    }
  }

  private respawnPlayerAtTeamHq(): void {
    const pTeam = this.getPlayerTeam();
    const pool = pTeam === 't' ? this.arena.tSpawns : this.arena.ctSpawns;
    // La policía reaparece en la comisaría más cercana al punto donde cayó.
    let sp = pool[Math.floor(Math.random() * Math.min(4, pool.length))] ?? this.arena.ctSpawns[0];
    if (pTeam === 'ct' && pool.length > 0) {
      let bestDist = Infinity;
      for (const candidate of pool) {
        const d = candidate.distanceToSquared(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          sp = candidate;
        }
      }
    }
    this.playerPos.set(sp.x, this.arena.groundHeightAt(sp.x, sp.z, 2), sp.z);
    this.playerVel.set(0, 0, 0);
    this.yaw = pTeam === 't' ? 0 : Math.PI;
    this.pitch = 0;
    this.health = this.maxHealth;
    this.armor = this.maxArmor;
    this.grenades = Math.max(this.grenades, 1);
    this.vaultCooldown = 0;
    this.slideTimer = 0;
    this.crouchToggle = false;
    this.playerAlive = true;
    this.playerCriminalPhase = this.getInitialCriminalPhase(pTeam);
    this.wantedCooldown = 0;
    this.spectateBotId = null;
    this.isReloading = false;
    this.viewmodel.setWeapon(this.activeWeapon);
    this.viewmodel.root.visible = true;
    ALL_WEAPONS.forEach((wid) => {
      const spec = WEAPON_SPECS[wid];
      if (!isMeleeWeapon(wid)) {
        this.weaponStates[wid].mag = spec.magSize;
        this.weaponStates[wid].reserve = Math.max(
          this.weaponStates[wid].reserve,
          Math.round(spec.reserveMax * 0.75)
        );
      }
    });
    this.roundBanner = null;
    this.roundSubBanner = null;
    this.audio.playPickup();
    this.emitHud();
  }

  private cycleSpectatorTarget(): void {
    const pTeam = this.getPlayerTeam();
    const teamMode = isTeamGameMode(this.mode);
    const allies = teamMode
      ? this.bots.filter((b) => b.state === 'alive' && b.team === pTeam)
      : [];
    const pool = allies.length > 0 ? allies : this.bots.filter((b) => b.state === 'alive');
    if (pool.length === 0) {
      this.spectateBotId = null;
      return;
    }
    const idx = pool.findIndex((b) => b.id === this.spectateBotId);
    const next = pool[(idx + 1) % pool.length];
    this.spectateBotId = next.id;
    if (!this.roundEndResolved) {
      this.roundBanner = `ESPECTANDO · ${next.name.toUpperCase()}`;
      this.roundSubBanner =
        this.mode === 'ciudad' || this.mode === 'botin'
          ? `Reapareciendo en ${Math.max(0.1, this.playerDeadSpectateTimer).toFixed(1)}s...`
          : 'Clic izquierdo para cambiar cámara · Esperando fin de ronda';
      this.roundBannerTimer = 2.0;
    }
  }

  private updateSpectatorCamera(dt: number, elapsed: number): void {
    const pTeam = this.getPlayerTeam();
    const teamMode = isTeamGameMode(this.mode);
    const allies = teamMode
      ? this.bots.filter((b) => b.state === 'alive' && b.team === pTeam)
      : [];
    const pool = allies.length > 0 ? allies : this.bots.filter((b) => b.state === 'alive');

    let specBot: BotEntity | undefined;
    if (pool.length > 0) {
      specBot = pool.find((b) => b.id === this.spectateBotId) ?? pool[0];
      this.spectateBotId = specBot.id;
    } else {
      this.spectateBotId = null;
    }

    if (specBot) {
      const lookBackX = -Math.sin(specBot.yaw);
      const lookBackZ = -Math.cos(specBot.yaw);
      const sideX = Math.cos(specBot.yaw);
      const sideZ = -Math.sin(specBot.yaw);
      _vecA.set(
        specBot.pos.x + lookBackX * 3.4 + sideX * 0.75,
        specBot.pos.y + 2.35,
        specBot.pos.z + lookBackZ * 3.4 + sideZ * 0.75
      );
      const floorH = this.arena.groundHeightAt(_vecA.x, _vecA.z, _vecA.y + 1.5) + 0.65;
      if (_vecA.y < floorH) _vecA.y = floorH;
      this.camera.position.lerp(_vecA, Math.min(1, dt * 8));
      _vecB.set(specBot.pos.x, specBot.pos.y + 1.45, specBot.pos.z);
      this.camera.lookAt(_vecB);

      if (this.mode === 'ciudad') {
        this.roundBanner = 'ABATIDO EN CIUDAD JUSTICIA';
        this.roundSubBanner = `Reapareciendo en ${Math.max(0.1, this.playerDeadSpectateTimer).toFixed(1)}s · Espectando a ${specBot.name}`;
        this.roundBannerTimer = 0.25;
      } else if (this.mode === 'atraco' && !this.roundEndResolved && this.roundBannerTimer <= 0) {
        this.roundBanner = `ESPECTANDO · ${specBot.name.toUpperCase()}`;
        this.roundSubBanner = 'Clic izquierdo para cambiar cámara · Esperando fin de ronda';
        this.roundBannerTimer = 0.25;
      }
    } else {
      const focus =
        this.mode === 'atraco' && this.bombState.status === 'planted'
          ? this.bombState.pos
          : this.playerPos;
      _vecA.set(
        focus.x + Math.sin(elapsed * 0.55) * 5.0,
        focus.y + 5.2,
        focus.z + Math.cos(elapsed * 0.55) * 5.0
      );
      this.camera.position.lerp(_vecA, Math.min(1, dt * 5));
      this.camera.lookAt(focus.x, focus.y + 1.2, focus.z);
    }
  }

  private dropFlagIfCarriedBy(
    kind: 'player' | 'bot',
    botId: number | null,
    atPos: THREE.Vector3
  ): void {
    const flags = [this.ctFlag, this.tFlag];
    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      if (
        f.status === 'carried' &&
        f.carrierKind === kind &&
        (kind === 'player' || f.carrierBotId === botId)
      ) {
        f.status = 'dropped';
        f.carrierKind = null;
        f.carrierBotId = null;
        f.dropTimer = 15;
        const flagLimit = Math.max(36, this.arena.arenaBounds - 8);
        f.pos.set(
          THREE.MathUtils.clamp(atPos.x, -flagLimit, flagLimit),
          this.arena.groundHeightAt(atPos.x, atPos.z, 3),
          THREE.MathUtils.clamp(atPos.z, -flagLimit, flagLimit)
        );
        this.arena.updateFlagVisual(f.team, f.pos, true);
        this.audio.playFlagEvent('drop');
        this.roundBanner =
          f.team === 't' ? 'BOTÍN DE LADRONES CAÍDO' : 'BOTÍN POLICIAL CAÍDO';
        this.roundSubBanner = 'Tócalo para recogerlo o devolverlo';
        this.roundBannerTimer = 2.4;
      }
    }
  }

  private updateCtf(dt: number): void {
    if (this.phase !== 'playing') return;
    const pTeam = this.getPlayerTeam();
    const playerHomeBase = pTeam === 't' ? this.arena.tFlagBase : this.arena.ctFlagBase;

    const processFlag = (flag: FlagState, enemyFlag: FlagState, homeBase: THREE.Vector3) => {
      if (flag.status === 'dropped') {
        flag.dropTimer -= dt;
        if (flag.dropTimer <= 0) {
          flag.status = 'base';
          flag.pos.copy(homeBase);
          this.arena.updateFlagVisual(flag.team, flag.pos, true);
          this.audio.playFlagEvent('return');
          this.roundBanner =
            flag.team === 'ct' ? 'BOTÍN POLICIAL DEVUELTO' : 'BOTÍN DE LADRONES DEVUELTO';
          this.roundSubBanner = 'Regresó automáticamente a su base';
          this.roundBannerTimer = 2.2;
        }
      }

      if (flag.status === 'carried') {
        if (flag.carrierKind === 'player') {
          if (!this.playerAlive) {
            this.dropFlagIfCarriedBy('player', null, this.playerPos);
            return;
          }
          flag.pos.copy(this.playerPos);
          // Player captures enemy flag at their own team's home base!
          if (
            flag.team !== pTeam &&
            enemyFlag.status === 'base' &&
            this.playerPos.distanceTo(playerHomeBase) < 2.5
          ) {
            this.scoreFlagCapture(pTeam === 't' ? 't' : 'ct', 'Tú', true);
          }
        } else if (flag.carrierKind === 'bot' && flag.carrierBotId !== null) {
          const carrier = this.bots.find((b) => b.id === flag.carrierBotId);
          if (!carrier || carrier.state !== 'alive') {
            this.dropFlagIfCarriedBy('bot', flag.carrierBotId, flag.pos);
            return;
          }
          flag.pos.copy(carrier.pos);
          const carrierHome =
            carrier.team === 'ct' ? this.arena.ctFlagBase : this.arena.tFlagBase;
          if (enemyFlag.status === 'base' && carrier.pos.distanceTo(carrierHome) < 2.5) {
            this.scoreFlagCapture(carrier.team as 'ct' | 't', carrier.name, false);
          }
        }
        return;
      }

      // Flag is at 'base' or 'dropped': check pickup/return by player
      if (this.playerAlive && this.playerPos.distanceTo(flag.pos) < 2.25) {
        if (flag.team !== pTeam) {
          flag.status = 'carried';
          flag.carrierKind = 'player';
          flag.carrierBotId = null;
          this.arena.updateFlagVisual(flag.team, flag.pos, false);
          this.audio.playFlagEvent('pickup');
          this.roundBanner = '¡TIENES EL BOTÍN ENEMIGO!';
          this.roundSubBanner =
            pTeam === 't'
              ? 'Escapa con él a tu guarida al Sur'
              : 'Llévalo a la base Policial al Norte';
          this.roundBannerTimer = 3.0;
          return;
        } else if (flag.status === 'dropped') {
          flag.status = 'base';
          flag.pos.copy(homeBase);
          this.arena.updateFlagVisual(flag.team, flag.pos, true);
          this.money += 150;
          this.score += 100;
          this.audio.playFlagEvent('return');
          this.roundBanner = '¡BOTÍN RECUPERADO! · +$150';
          this.roundSubBanner = 'Regresó a tu base';
          this.roundBannerTimer = 2.2;
          return;
        }
      }

      // Check pickup/return by alive bots
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (b.state !== 'alive') continue;
        if (b.pos.distanceTo(flag.pos) < 2.15) {
          if (b.team !== flag.team) {
            flag.status = 'carried';
            flag.carrierKind = 'bot';
            flag.carrierBotId = b.id;
            b.rig.setCarryingFlag(flag.team);
            this.arena.updateFlagVisual(flag.team, flag.pos, false);
            this.audio.playFlagEvent('pickup');
            this.roundBanner = `${b.name.toUpperCase()} ROBÓ EL BOTÍN ${
              flag.team === 'ct' ? 'POLICIAL' : 'DE LADRONES'
            }`;
            this.roundSubBanner =
              b.team !== pTeam
                ? `¡Detenlo antes de que llegue al ${b.team === 't' ? 'Sur' : 'Norte'}!`
                : `Cúbrelo hasta la base al ${b.team === 't' ? 'Sur' : 'Norte'}`;
            this.roundBannerTimer = 2.6;
            return;
          } else if (flag.status === 'dropped') {
            flag.status = 'base';
            flag.pos.copy(homeBase);
            this.arena.updateFlagVisual(flag.team, flag.pos, true);
            this.audio.playFlagEvent('return');
            this.roundBanner = `${b.name.toUpperCase()} DEVOLVIÓ SU BOTÍN`;
            this.roundSubBanner = null;
            this.roundBannerTimer = 2.0;
            return;
          }
        }
      }
    };

    processFlag(this.tFlag, this.ctFlag, this.arena.tFlagBase);
    processFlag(this.ctFlag, this.tFlag, this.arena.ctFlagBase);
  }

  private scoreFlagCapture(
    scoringTeam: 'ct' | 't',
    carrierName: string,
    byPlayer: boolean
  ): void {
    const pTeam = this.getPlayerTeam();
    const isPlayerTeam = scoringTeam === pTeam;
    const capturedFlag = scoringTeam === 'ct' ? this.tFlag : this.ctFlag;
    if (capturedFlag.carrierKind === 'bot' && capturedFlag.carrierBotId !== null) {
      const bot = this.bots.find((b) => b.id === capturedFlag.carrierBotId);
      bot?.rig.setCarryingFlag(null);
    }
    capturedFlag.status = 'base';
    capturedFlag.carrierKind = null;
    capturedFlag.carrierBotId = null;
    capturedFlag.pos.copy(
      capturedFlag.team === 'ct' ? this.arena.ctFlagBase : this.arena.tFlagBase
    );
    this.arena.updateFlagVisual(capturedFlag.team, capturedFlag.pos, true);

    if (scoringTeam === 'ct') {
      this.ctfCtCaptures += 1;
    } else {
      this.ctfTCaptures += 1;
    }

    if (isPlayerTeam) {
      this.money += byPlayer ? 900 : 450;
      this.score += byPlayer ? 450 : 150;
      this.audio.playFlagEvent('capture');
      this.roundBanner = `¡BOTÍN ASEGURADO POR ${carrierName.toUpperCase()}!`;
    } else {
      this.audio.playFlagEvent('drop');
      this.roundBanner =
        scoringTeam === 'ct'
          ? 'LA POLICÍA RECUPERÓ EL BOTÍN'
          : 'LOS LADRONES ESCAPARON CON EL BOTÍN';
    }
    this.roundSubBanner = `Botín: POL ${this.ctfCtCaptures} - ${this.ctfTCaptures} LAD (Meta ${this.ctfMaxCaptures})`;
    this.roundBannerTimer = 3.0;

    if (this.ctfCtCaptures >= this.ctfMaxCaptures) {
      this.finishMatch(pTeam === 'ct' ? 'victory' : 'gameover');
    } else if (this.ctfTCaptures >= this.ctfMaxCaptures) {
      this.finishMatch(pTeam === 't' ? 'victory' : 'gameover');
    }
  }

  private resetBombState(): void {
    this.bombState = {
      status: 'carrying',
      site: null,
      targetSite: Math.random() > 0.5 ? 'A' : 'B',
      pos: this.arena.tSpawns[0] ? this.arena.tSpawns[0].clone() : new THREE.Vector3(0, 0, 48),
      carrierKind: 'bot',
      carrierBotId: null,
      plantProgress: 0,
      timer: 40,
      maxTimer: 40,
      defuseProgress: 0,
      beepTimer: 0,
      defuseTickTimer: 0,
    };
    this.arena.updateBombVisual(false, null, null, false, 0);
  }

  private isPlayerCarryingBomb(): boolean {
    return (
      this.mode === 'atraco' &&
      this.playerAlive &&
      this.bombState.status === 'carrying' &&
      this.bombState.carrierKind === 'player'
    );
  }

  private isPlayerInPlantZone(): 'A' | 'B' | null {
    if (!this.isPlayerCarryingBomb()) return null;
    if (this.playerPos.distanceTo(this.arena.siteAPos) <= 4.2) return 'A';
    if (this.playerPos.distanceTo(this.arena.siteBPos) <= 4.2) return 'B';
    return null;
  }

  private canPlayerPlantNow(): boolean {
    return this.isPlayerInPlantZone() !== null;
  }

  private isNearPlantedBomb(): boolean {
    return (
      this.mode === 'atraco' &&
      this.playerAlive &&
      this.getPlayerTeam() === 'ct' &&
      this.bombState.status === 'planted' &&
      this.playerPos.distanceTo(this.bombState.pos) <= 3.7
    );
  }

  private updateBomb(dt: number, elapsed: number): void {
    if (this.phase !== 'playing') return;
    const bs = this.bombState;
    const mapMeta = MAP_CONFIG[this.mapId];
    const pTeam = this.getPlayerTeam();

    if (bs.status === 'carrying') {
      if (bs.carrierKind === 'player') {
        if (this.playerAlive) {
          bs.pos.copy(this.playerPos);
          const siteChoice = this.isPlayerInPlantZone();
          const holdingPlantInput =
            siteChoice !== null &&
            (this.keys.has('KeyE') ||
              this.virtualDefuse ||
              (this.c4Equipped && this.mouseFireHeld));

          if (holdingPlantInput && siteChoice && !this.roundEndResolved) {
            if (!this.c4Equipped) {
              this.c4Equipped = true;
              this.grenadeEquipped = false;
            }
            bs.plantProgress = Math.min(1, bs.plantProgress + dt / 2.2);
            this.viewmodel.setC4Mode('plant', bs.plantProgress);
            this.c4BeepTimer -= dt;
            if (this.c4BeepTimer <= 0) {
              this.audio.playC4ButtonBeep(this.c4BeepStep++);
              this.c4BeepTimer = 0.27;
            }

            if (bs.plantProgress >= 1) {
              const targetPos = siteChoice === 'A' ? this.arena.siteAPos : this.arena.siteBPos;
              bs.status = 'planted';
              bs.site = siteChoice;
              bs.timer = bs.maxTimer;
              bs.defuseProgress = 0;
              bs.pos.copy(targetPos);
              bs.pos.y = this.arena.groundHeightAt(targetPos.x, targetPos.z, targetPos.y + 1);
              bs.carrierKind = null;
              bs.carrierBotId = null;
              this.c4Equipped = false;
              this.viewmodel.setWeapon(this.activeWeapon);
              this.money += 350;
              this.score += 180;
              this.audio.playBombPlant();
              const siteLabel = bs.site === 'A' ? mapMeta.siteALabel : mapMeta.siteBLabel;
              this.roundBanner = `¡C4 PLANTADA EN ${siteLabel}! · +$350`;
              this.roundSubBanner = 'Defiende la bomba hasta que detone (40s)';
              this.roundBannerTimer = 3.6;
            }
          } else {
            bs.plantProgress = Math.max(0, bs.plantProgress - dt * 1.4);
            this.c4BeepTimer = 0;
            if (this.c4Equipped) {
              this.viewmodel.setC4Mode('idle', 0);
            }
          }
        }
      } else if (bs.carrierBotId !== null) {
        const carrier = this.bots.find((b) => b.id === bs.carrierBotId && b.state === 'alive');
        if (carrier) {
          bs.pos.copy(carrier.pos);
          const targetPos = bs.targetSite === 'A' ? this.arena.siteAPos : this.arena.siteBPos;
          if (carrier.pos.distanceTo(targetPos) < 3.0) {
            bs.plantProgress = Math.min(1, bs.plantProgress + dt / 1.8);
            if (bs.plantProgress >= 1 && !this.roundEndResolved) {
              bs.status = 'planted';
              bs.site = bs.targetSite;
              bs.timer = bs.maxTimer;
              bs.defuseProgress = 0;
              bs.pos.copy(targetPos);
              bs.pos.y = this.arena.groundHeightAt(targetPos.x, targetPos.z, targetPos.y + 1);
              carrier.rig.setCarryingBomb(false);
              bs.carrierKind = null;
              bs.carrierBotId = null;
              this.audio.playBombPlant();
              const siteLabel = bs.site === 'A' ? mapMeta.siteALabel : mapMeta.siteBLabel;
              this.roundBanner = `¡C4 PLANTADA EN ${siteLabel}!`;
              this.roundSubBanner =
                pTeam === 'ct'
                  ? 'Mantén [E] junto a la bomba para desactivar (40s)'
                  : 'C4 armada — impide que la Policía desactive (40s)';
              this.roundBannerTimer = 3.6;
            }
          } else {
            bs.plantProgress = Math.max(0, bs.plantProgress - dt * 0.4);
          }
        }
      }
    } else if (bs.status === 'dropped') {
      if (pTeam === 't' && this.playerAlive && this.playerPos.distanceTo(bs.pos) < 2.35) {
        bs.status = 'carrying';
        bs.carrierKind = 'player';
        bs.carrierBotId = null;
        bs.plantProgress = 0;
        this.audio.playPickup();
        this.roundBanner = '¡RECOGESTE LA C4!';
        this.roundSubBanner = 'Llévala a la Bóveda A o B y mantén [E] para plantar';
        this.roundBannerTimer = 2.4;
      } else {
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.team === 't' && b.state === 'alive' && b.pos.distanceTo(bs.pos) < 2.4) {
            bs.status = 'carrying';
            bs.carrierKind = 'bot';
            bs.carrierBotId = b.id;
            bs.plantProgress = 0;
            b.rig.setCarryingBomb(true);
            this.roundBanner = 'LOS LADRONES RECUPERARON LA C4';
            this.roundSubBanner = null;
            this.roundBannerTimer = 2.0;
            break;
          }
        }
      }
    } else if (bs.status === 'planted' && !this.roundEndResolved) {
      bs.timer = Math.max(0, bs.timer - dt);
      bs.beepTimer -= dt;
      if (bs.beepTimer <= 0) {
        this.audio.playBombBeep(bs.timer < 10);
        bs.beepTimer = Math.max(0.16, 0.14 + (bs.timer / bs.maxTimer) * 0.85);
      }

      const playerDefusing =
        this.playerAlive &&
        pTeam === 'ct' &&
        (this.keys.has('KeyE') || this.virtualDefuse) &&
        this.playerPos.distanceTo(bs.pos) <= 3.7;
      const ctBotDefusing =
        (pTeam === 't' || !this.playerAlive) &&
        this.bots.some(
          (b) => b.team === 'ct' && b.state === 'alive' && b.pos.distanceTo(bs.pos) <= 2.8
        );

      if (playerDefusing) {
        if (!this.wasDefusingC4) {
          this.defuseWireTarget = Math.floor(Math.random() * 3) as 0 | 1 | 2;
          this.defuseWireBoosted = false;
        }
        bs.defuseProgress = Math.min(1, bs.defuseProgress + dt / 3.5);
        this.wasDefusingC4 = true;
        this.viewmodel.setC4Mode('defuse', bs.defuseProgress);
        bs.defuseTickTimer -= dt;
        if (bs.defuseTickTimer <= 0) {
          this.audio.playBombDefuseTick();
          bs.defuseTickTimer = 0.45;
        }
      } else if (ctBotDefusing) {
        if (this.wasDefusingC4) {
          this.wasDefusingC4 = false;
          this.viewmodel.clearSpecialMode();
        }
        bs.defuseProgress = Math.min(1, bs.defuseProgress + dt / 5.2);
        bs.defuseTickTimer -= dt;
        if (bs.defuseTickTimer <= 0) {
          this.audio.playBombDefuseTick();
          bs.defuseTickTimer = 0.55;
        }
      } else {
        if (this.wasDefusingC4) {
          this.wasDefusingC4 = false;
          this.viewmodel.clearSpecialMode();
        }
        bs.defuseProgress = 0;
        bs.defuseTickTimer = 0;
      }

      if (bs.defuseProgress >= 1) {
        bs.status = 'defused';
        if (this.wasDefusingC4) {
          this.wasDefusingC4 = false;
          this.viewmodel.clearSpecialMode();
        }
        this.roundEndResolved = true;
        this.ctScore += 1;
        this.money += pTeam === 'ct' ? 2200 : 800;
        if (pTeam === 'ct') this.score += 500;
        this.roundEndingTimer = 2.8;
        this.audio.playBombDefused();
        this.audio.playRoundEnd(pTeam === 'ct');
        this.roundBanner =
          this.isCyberMap()
            ? '¡SERVIDOR SALVADO! · RONDA POLICÍAS'
            : '¡BÓVEDA SALVADA! · RONDA POLICÍAS';
        this.roundSubBanner = `Marcador: POL ${this.ctScore} - ${this.tScore} LAD`;
        this.roundBannerTimer = 2.8;
      } else if (bs.timer <= 0) {
        bs.status = 'exploded';
        if (this.wasDefusingC4) {
          this.wasDefusingC4 = false;
          this.viewmodel.clearSpecialMode();
        }
        this.roundEndResolved = true;
        this.tScore += 1;
        this.money += pTeam === 't' ? 2200 : 1000;
        if (pTeam === 't') this.score += 500;
        this.roundEndingTimer = 3.0;

        this.particles.spawnExplosion(bs.pos);
        this.particles.spawnExplosionGibs(bs.pos, [0xef4444, 0xf97316, 0xfacc15], 34);
        this.audio.playExplosion();
        this.explosionLight.position.copy(bs.pos).addScaledVector(_up, 2.2);
        this.explosionLight.intensity = 24;
        this.explosionLightTimer = 0.45;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);

        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.state !== 'alive') continue;
          const d = b.pos.distanceTo(bs.pos);
          if (d < 26) {
            this.damageBot(
              b,
              Math.round(350 * (1 - d / 28)),
              false,
              'Bomba C4',
              't',
              'C4',
              false,
              undefined,
              true,
              'c4',
              bs.pos,
              true
            );
          }
        }
        if (this.playerAlive) {
          const pd = this.playerPos.distanceTo(bs.pos);
          if (pd < 24) {
            this.applyPlayerDamage(
              Math.round(220 * (1 - pd / 26)),
              bs.pos,
              'Bomba C4',
              't',
              'C4',
              undefined,
              'c4'
            );
          }
        }

        this.audio.playRoundEnd(pTeam === 't');
        this.roundBanner =
          this.isCyberMap()
            ? '¡SERVIDOR ROBADO! · RONDA LADRONES'
            : '¡BÓVEDA VOLADA! · RONDA LADRONES';
        this.roundSubBanner = `Marcador: POL ${this.ctScore} - ${this.tScore} LAD`;
        this.roundBannerTimer = 3.0;
      }
    }

    const showBomb = bs.status === 'dropped' || bs.status === 'planted' || bs.status === 'defused';
    const armedSite = bs.status === 'planted' ? bs.site : null;
    this.arena.updateBombVisual(showBomb, bs.pos, armedSite, bs.status === 'defused', elapsed);
  }

  private updateRoundProgression(dt: number): void {
    if (this.isMultiplayer) return;
    const modeMeta = GAME_MODE_CONFIG[this.mode];
    if (!modeMeta.isRoundBased) return;

    const pTeam = this.getPlayerTeam();
    const ctBotsAlive = this.bots.filter((b) => b.team === 'ct' && b.state === 'alive').length;
    const tBotsAlive = this.bots.filter((b) => b.team === 't' && b.state === 'alive').length;
    const totalCtAlive = ctBotsAlive + (this.playerAlive && pTeam === 'ct' ? 1 : 0);
    const totalTAlive = tBotsAlive + (this.playerAlive && pTeam === 't' ? 1 : 0);
    const bombPlanted = this.mode === 'atraco' && this.bombState.status === 'planted';

    if (!this.roundEndResolved) {
      if (bombPlanted) {
        if (totalCtAlive === 0) {
          this.roundEndResolved = true;
          this.tScore += 1;
          this.money += pTeam === 't' ? 1800 : 900;
          this.roundBanner = 'LOS LADRONES ASEGURARON EL ATRACO';
          this.roundSubBanner = `Marcador: POL ${this.ctScore} - ${this.tScore} LAD`;
          this.roundBannerTimer = 2.6;
          this.roundEndingTimer = 2.6;
          this.audio.playRoundEnd(pTeam === 't');
        } else if (totalTAlive === 0 && !this.roundBanner) {
          this.roundBanner = '¡TODA LA BANDA DE LADRONES ABATIDA!';
          this.roundSubBanner =
            pTeam === 'ct' ? 'Corre a la C4 y mantén [E] para desactivar' : 'La C4 sigue contando...';
          this.roundBannerTimer = 2.4;
        }
      } else if (totalTAlive === 0) {
        this.roundEndResolved = true;
        this.ctScore += 1;
        this.money += pTeam === 'ct' ? 1800 : 900;
        this.roundEndingTimer = 2.6;
        this.roundBanner = pTeam === 'ct' ? 'RONDA POLICÍAS · +$1.800' : 'RONDA PERDIDA · +$900';
        this.roundSubBanner = `Marcador: POL ${this.ctScore} - ${this.tScore} LAD`;
        this.roundBannerTimer = 2.6;
        this.audio.playRoundEnd(pTeam === 'ct');
      } else if (totalCtAlive === 0) {
        this.roundEndResolved = true;
        this.tScore += 1;
        this.money += pTeam === 't' ? 1800 : 900;
        this.roundBanner = pTeam === 't' ? 'RONDA LADRONES · +$1.800' : 'RONDA PERDIDA · +$900';
        this.audio.playRoundEnd(pTeam === 't');
        this.roundSubBanner = `Marcador: POL ${this.ctScore} - ${this.tScore} LAD`;
        this.roundBannerTimer = 2.6;
        this.roundEndingTimer = 2.6;
      }
    } else {
      this.roundEndingTimer -= dt;
      if (this.roundEndingTimer <= 0) {
        const playerScore = pTeam === 't' ? this.tScore : this.ctScore;
        const oppScore = pTeam === 't' ? this.ctScore : this.tScore;
        if (playerScore >= this.maxRounds) {
          this.finishMatch('victory');
        } else if (oppScore >= this.maxRounds) {
          this.finishMatch('gameover');
        } else {
          this.startRound(this.round + 1);
        }
      }
    }
  }

  // --- Bot-vs-Bot & Bot-vs-Player Tactical AI ---

  private updateBots(dt: number): void {
    const diff = DIFFICULTY_CONFIG[this.difficulty];

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];

      if (b.state === 'dead') {
        if (b.ragdollTimer > 0) {
          b.ragdollTimer -= dt;
          b.vel.y -= 21 * dt;
          b.pos.addScaledVector(b.vel, dt);
          this.arena.resolveHorizontalCollision(b.pos, 0.5 * b.rig.scaleFactor, b.pos.y);
          const gY = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
          if (b.pos.y <= gY) {
            b.pos.y = gY;
            if (b.vel.y < -2.2) {
              b.vel.y = Math.abs(b.vel.y) * 0.36;
              b.vel.x *= 0.56;
              b.vel.z *= 0.56;
              b.isGrounded = false;
            } else {
              b.vel.set(0, 0, 0);
              b.isGrounded = true;
            }
          } else {
            b.isGrounded = false;
          }
          b.rig.group.position.copy(b.pos);
        }
        b.rig.updateAnimation(dt, 'dead', 0, 0, 0, !b.isGrounded);
        if (this.mode === 'ciudad' || this.mode === 'botin') {
          b.respawnTimer -= dt;
          if (b.respawnTimer <= 0) {
            this.respawnBot(b);
          }
        }
        continue;
      }

      if (b.reloadTimer > 0) {
        b.reloadTimer -= dt;
        if (b.reloadTimer <= 0) {
          b.mag = b.maxMag;
          b.secondaryMag = b.secondaryMaxMag;
        }
      }

      // Movement & tactical ability timers
      if (b.slideCooldown > 0) b.slideCooldown -= dt;
      if (b.crouchCooldown > 0) b.crouchCooldown -= dt;
      if (b.slideDustTimer > 0) b.slideDustTimer -= dt;
      if (b.grenadeCooldown > 0) b.grenadeCooldown -= dt;
      if (b.meleeCooldown > 0) b.meleeCooldown -= dt;
      if (b.crouchTimer > 0) {
        b.crouchTimer -= dt;
        if (b.crouchTimer <= 0) b.crouchCooldown = 2.6 + Math.random() * 2.2;
      }

      // Justice Rivals 3: 2-phase Criminal Bots (civilian white -> robber red)
      if (this.mode === 'ciudad' && b.team === 't') {
        if (b.criminalPhase === 'civilian') {
          b.robberDecisionTimer -= dt;
          const nearSpot = this.arena.heistSpots.find(
            (hs) => hs.cooldown <= 0 && b.pos.distanceTo(hs.pos) < hs.radius + 2.2
          );
          if (nearSpot) {
            this.promoteBotToRobber(b, 30);
            nearSpot.alertTimer = Math.max(nearSpot.alertTimer, 16);
          } else if (b.robberDecisionTimer <= 0) {
            b.robberDecisionTimer = 4.0 + Math.random() * 5.0;
            if (b.id % 2 === 1 && Math.random() < 0.35) {
              this.promoteBotToRobber(b, 26);
            }
          }
        } else {
          const inHideout = b.pos.z > 165;
          b.robberCooldown -= dt * (inHideout ? 2.5 : 1.0);
          if (b.robberCooldown <= 0 && !b.wasTrackingLos) {
            b.criminalPhase = 'civilian';
            b.rig.setCriminalPhase('civilian');
            b.burstRemaining = 0;
          }
        }
      }

      // Bot Animated Vehicle Dismount Transition
      if (b.dismountVehicleId !== null) {
        const dv = this.vehicles.find((item) => item.id === b.dismountVehicleId && !item.destroyed);
        if (!dv) {
          this.detachBotFromVehicle(b, dv, true);
        } else {
          const spec = VEHICLE_SPECS[dv.kind];
          dv.mountTarget = 0;
          dv.forwardSpeed = THREE.MathUtils.damp(dv.forwardSpeed, 0, 6.5, dt);
          dv.steerAngle = THREE.MathUtils.damp(dv.steerAngle, 0, 10, dt);
          dv.roll = THREE.MathUtils.damp(dv.roll, 0, 10, dt);
          dv.pitch = THREE.MathUtils.damp(dv.pitch, 0, 10, dt);
          b.dismountProgress = Math.min(1, b.dismountProgress + dt / (spec.isMoto ? 0.36 : 0.32));
          dv.mountProgress = 1 - b.dismountProgress;
          if (b.rig.group.parent !== dv.riderMount) {
            b.rig.group.position.set(0, 0, 0);
            b.rig.group.rotation.set(0, 0, 0);
            dv.riderMount.add(b.rig.group);
          }
          dv.riderMount.getWorldPosition(b.pos);
          b.yaw = dv.yaw;
          const steerNorm = THREE.MathUtils.clamp(dv.steerAngle / 0.44, -1, 1);
          b.rig.updateAnimation(
            dt,
            spec.isMoto ? 'moto_dismount' : 'car_dismount',
            0,
            0,
            0,
            false,
            {
              progress: b.dismountProgress,
              steer: steerNorm,
              pitch: dv.pitch,
              speedRatio: 0,
              side: dv.boardingSide,
            }
          );
          if (b.dismountProgress >= 1) {
            this.detachBotFromVehicle(b, dv, false);
          } else {
            continue;
          }
        }
      }

      // Bot Motorcycle & Car Driving + 3-Seat Passenger Window Drive-By AI
      if (b.ridingVehicleId !== null) {
        const v = this.vehicles.find((item) => item.id === b.ridingVehicleId && !item.destroyed);
        if (!v || v.destroyed) {
          this.detachBotFromVehicle(b, v, true);
        } else if (b.ridingSeatIndex > 0) {
          // PASSENGER BOT (Seat 1 Front-Right, Seat 2 Rear-Left, Seat 3 Rear-Right):
          // Rides inside seatMount[seatIndex] and leans OUT the window to shoot nearby enemies!
          const spec = VEHICLE_SPECS[v.kind];
          const seatIdx = Math.min(v.seatMounts.length - 1, Math.max(1, b.ridingSeatIndex));
          const seatMount = v.seatMounts[seatIdx] ?? v.riderMount;
          const seatSide: -1 | 1 = v.seatSides[seatIdx] ?? (seatIdx === 2 ? 1 : -1);

          if (b.rig.group.parent !== seatMount) {
            b.rig.group.position.set(0, 0, 0);
            b.rig.group.rotation.set(0, 0, 0);
            b.rig.bones.root.rotation.set(0, 0, 0);
            seatMount.add(b.rig.group);
          }

          seatMount.getWorldPosition(b.pos);
          b.yaw = v.yaw;
          if (b.driveByTimer > 0) b.driveByTimer = Math.max(0, b.driveByTimer - dt);
          if (b.fireCooldown > 0) b.fireCooldown = Math.max(0, b.fireCooldown - dt);
          if (b.reloadTimer > 0) {
            b.reloadTimer = Math.max(0, b.reloadTimer - dt);
            if (b.reloadTimer <= 0) {
              b.mag = b.maxMag;
            }
          }

          // Check if driver still exists; if driver exited and car slowed down, dismount to fight on foot
          const hasDriver =
            v.occupiedByPlayer ||
            v.occupiedByBotId !== null ||
            this.remoteDriverVehicleIdMap.has(v.id);
          if (!hasDriver && Math.abs(v.forwardSpeed) < 4.5) {
            this.detachBotFromVehicle(b, v, false);
            continue;
          }

          // Scan for enemies to shoot from the car window
          b.aiScanTimer -= dt;
          let passTarget: TargetActor | null = null;
          let passHasLos = false;
          let passDist = Infinity;
          if (b.aiScanTimer <= 0) {
            b.aiScanTimer = 0.16 + Math.random() * 0.05;
            const found = this.findNearestTarget(b);
            if (found) {
              passDist = b.pos.distanceTo(found.pos);
              passHasLos = passDist < 58 && this.checkActorLos(b.pos, found.pos);
            }
            passTarget = found;
            b.cachedTargetKind = found ? found.kind : null;
            b.cachedTargetBotId = found?.kind === 'bot' ? found.bot?.id ?? null : null;
            b.cachedHasLos = passHasLos;
          } else if (b.cachedTargetKind === 'player' && this.playerAlive && this.isEnemyBot(b)) {
            passTarget = { kind: 'player', pos: this.playerPos, team: this.getPlayerTeam() };
            passDist = b.pos.distanceTo(passTarget.pos);
            passHasLos = b.cachedHasLos && passDist < 58;
          } else if (b.cachedTargetKind === 'bot' && b.cachedTargetBotId !== null) {
            const tb = this.bots.find((x) => x.id === b.cachedTargetBotId && x.state === 'alive');
            if (tb) {
              passTarget = { kind: 'bot', bot: tb, pos: tb.pos, team: tb.team };
              passDist = b.pos.distanceTo(tb.pos);
              passHasLos = b.cachedHasLos && passDist < 58;
            }
          }

          let aimYawOffset = 0;
          let aimPitch = 0;
          if (passTarget && passHasLos && b.reloadTimer <= 0) {
            const targetWorldYaw = Math.atan2(
              passTarget.pos.x - b.pos.x,
              passTarget.pos.z - b.pos.z
            );
            aimYawOffset =
              THREE.MathUtils.euclideanModulo(targetWorldYaw - v.yaw + Math.PI, Math.PI * 2) -
              Math.PI;
            aimPitch = Math.atan2(
              passTarget.pos.y + 1.25 - (b.pos.y + 0.55),
              Math.max(1, passDist)
            );
            b.driveByTimer = 0.85;
            b.activeSlot = 'primary';
            b.rig.setActiveWeaponSlot('primary');
            if (b.burstRemaining > 0) {
              b.burstTick -= dt;
              if (b.burstTick <= 0) {
                this.fireBotWeapon(b, passTarget, diff.botAccuracy * 0.82);
                b.burstRemaining -= 1;
                b.burstTick = b.archetype === 'rusher' ? 0.085 : 0.14;
                if (b.burstRemaining <= 0) {
                  b.fireCooldown = 0.95 * diff.botReactionMult;
                }
              }
            } else if (b.fireCooldown <= 0) {
              b.burstRemaining = b.archetype === 'rusher' ? 4 : 3;
              b.burstTick = 0.08;
            }
          }

          const spdRatio = THREE.MathUtils.clamp(
            Math.abs(v.forwardSpeed) / Math.max(1, spec.maxSpeed),
            0,
            1.2
          );
          const steerNorm = THREE.MathUtils.clamp(v.steerAngle / 0.44, -1, 1);
          const isShootingOutWindow = b.driveByTimer > 0;
          const pAnim: RigAnimState = spec.isMoto
            ? isShootingOutWindow
              ? 'moto_driveby'
              : 'moto_passenger'
            : isShootingOutWindow
            ? 'car_driveby'
            : 'car_passenger';

          b.rig.updateAnimation(dt, pAnim, spdRatio, aimPitch, 0, false, {
            progress: 1,
            steer: steerNorm,
            pitch: v.pitch,
            speedRatio: spdRatio,
            side: seatSide,
            seatIndex: seatIdx,
            aimYawOffset,
          });
          continue;
        } else {
          const spec = VEHICLE_SPECS[v.kind];
          if (b.rig.group.parent !== v.riderMount) {
            b.rig.group.position.set(0, 0, 0);
            b.rig.group.rotation.set(0, 0, 0);
            v.riderMount.add(b.rig.group);
          }

          v.mountTarget = 1;
          const prevProg = v.mountProgress;
          v.mountProgress = Math.min(1, prevProg + dt / (spec.isMoto ? 0.56 : 0.38));
          if (spec.isMoto && prevProg < 0.76 && v.mountProgress >= 0.76) {
            v.suspensionDip = -0.12;
          }
          const isMounting = v.mountProgress < 0.94;

          // Determine navigation destination for driver/rider
          let rawGoal = b.waypointTarget;
          const cityGoal = this.getCiudadBotGoal(b);
          const ctfGoal = this.getCtfBotGoal(b);
          const bombGoal = this.getBombBotGoal(b);
          if (cityGoal) rawGoal = cityGoal;
          else if (ctfGoal) rawGoal = ctfGoal;
          else if (bombGoal) rawGoal = bombGoal;
          else if (b.memoryTimer > 0) rawGoal = b.lastKnownPos;

          const distToFinal = Math.hypot(rawGoal.x - v.pos.x, rawGoal.z - v.pos.z);

          // Check stuck & reverse timers
          if (b.driveReverseTimer > 0) {
            b.driveReverseTimer = Math.max(0, b.driveReverseTimer - dt);
          }
          if (!isMounting && b.driveReverseTimer <= 0) {
            b.driveStuckTimer += dt;
            if (b.driveStuckTimer >= 0.55) {
              const moved = Math.hypot(v.pos.x - b.driveLastPos.x, v.pos.z - b.driveLastPos.z);
              b.driveLastPos.copy(v.pos);
              b.driveStuckTimer = 0;
              if (moved < 0.75) {
                b.driveRecoveryCount += 1;
                b.driveAvoidSign = b.driveAvoidSign > 0 ? -1 : 1;
                b.driveReverseTimer = 0.85;
              } else if (moved > 3.0) {
                b.driveRecoveryCount = 0;
              }
            }
          } else {
            b.driveLastPos.copy(v.pos);
            b.driveStuckTimer = 0;
          }

          // Pick clear sub-goal (street waypoints around tall buildings with forward alignment)
          const subGoal = this.pickDrivingSubGoal(v.pos, rawGoal, v.yaw);
          const toGoalX = subGoal.x - v.pos.x;
          const toGoalZ = subGoal.z - v.pos.z;
          const desiredGoalYaw = Math.atan2(toGoalX, toGoalZ);

          // Multi-whisker obstacle probes ahead of bumper + angled left/right avenues
          const lookDist = THREE.MathUtils.clamp(9.5 + Math.abs(v.forwardSpeed) * 0.52, 10, 23);
          const fwdHit = this.probeBotDriveClearance(v, 0, lookDist, spec.radius);
          let steerYaw = desiredGoalYaw;

          if (fwdHit > 0) {
            const leftNarrow = this.probeBotDriveClearance(v, 0.52, lookDist * 0.94, spec.radius * 0.86);
            const rightNarrow = this.probeBotDriveClearance(v, -0.52, lookDist * 0.94, spec.radius * 0.86);
            const leftWide = this.probeBotDriveClearance(v, 1.06, lookDist * 0.78, spec.radius * 0.8);
            const rightWide = this.probeBotDriveClearance(v, -1.06, lookDist * 0.78, spec.radius * 0.8);

            const lScore = (leftNarrow === 0 ? lookDist : leftNarrow) + (leftWide === 0 ? lookDist * 0.85 : leftWide * 0.7);
            const rScore = (rightNarrow === 0 ? lookDist : rightNarrow) + (rightWide === 0 ? lookDist * 0.85 : rightWide * 0.7);

            if (lScore > rScore + 2.2) b.driveAvoidSign = 1;
            else if (rScore > lScore + 2.2) b.driveAvoidSign = -1;

            const urgency = THREE.MathUtils.clamp(1 - fwdHit / lookDist, 0.28, 1);
            steerYaw = v.yaw + b.driveAvoidSign * (0.55 + urgency * 0.95);

            // Too close to front wall to clear moving forward -> reverse & counter-steer
            if (!isMounting && fwdHit < spec.radius + 1.5 && b.driveReverseTimer <= 0) {
              b.driveReverseTimer = 0.75;
              b.driveRecoveryCount += 1;
            }
          }

          let angleDiff = THREE.MathUtils.euclideanModulo(steerYaw - v.yaw + Math.PI, Math.PI * 2) - Math.PI;
          const isReversing = !isMounting && b.driveReverseTimer > 0;
          if (isReversing) {
            // Swing nose toward chosen clear avoid side while backing out
            angleDiff = b.driveAvoidSign * 0.95;
          }

          // Align sign with player: negative turnCmd turns LEFT (+yaw), steerAngle = -turnCmd * 0.44
          const turnCmd = isMounting ? 0 : THREE.MathUtils.clamp(-angleDiff * 1.95, -1, 1);
          const turnSign = v.forwardSpeed >= -0.5 ? 1 : -1;
          const steerTarget = -turnCmd * 0.44;
          v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerTarget, 12, dt);

          const speedFactor = Math.min(1, Math.max(0.28, Math.abs(v.forwardSpeed) / 4.2));
          v.yaw -= turnCmd * spec.turnSpeed * speedFactor * turnSign * dt;

          // Throttle with cornering & obstacle braking so bots take turns cleanly without ramming walls
          let targetSpeed = 0;
          if (isMounting) {
            targetSpeed = 1.8;
          } else if (isReversing) {
            targetSpeed = -Math.min(11, spec.maxSpeed * 0.38);
          } else {
            const sharpBrake = 1 - Math.min(0.62, (Math.abs(angleDiff) / Math.PI) * 0.78);
            const wallBrake =
              fwdHit > 0 ? THREE.MathUtils.clamp((fwdHit - spec.radius) / Math.max(4, lookDist * 0.65), 0.24, 1) : 1;
            const arriveCap = distToFinal < 22 ? Math.max(9, distToFinal * 0.75) : spec.maxSpeed * 0.9;
            targetSpeed = Math.min(spec.maxSpeed * 0.9, arriveCap) * sharpBrake * wallBrake;
          }
          v.forwardSpeed = THREE.MathUtils.damp(v.forwardSpeed, targetSpeed, isReversing ? 5.5 : 4.2, dt);

          _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
          v.vel.x = _forward.x * v.forwardSpeed;
          v.vel.z = _forward.z * v.forwardSpeed;
          const prevX = v.pos.x;
          const prevZ = v.pos.z;
          const prevY = v.pos.y;
          v.pos.x += v.vel.x * dt;
          v.pos.z += v.vel.z * dt;

          // Smash destructible props on impact before static wall-sliding collision
          this.checkVehicleDestructibleHits(v, spec, false);
          const beforeX = v.pos.x;
          const beforeZ = v.pos.z;
          this.arena.resolveHorizontalCollision(
            v.pos,
            spec.radius,
            v.pos.y,
            Math.abs(v.forwardSpeed) > 2.2
          );
          const pushX = v.pos.x - beforeX;
          const pushZ = v.pos.z - beforeZ;
          const pushLen = Math.hypot(pushX, pushZ);
          if (pushLen > 0.004) {
            const nx = pushX / pushLen;
            const nz = pushZ / pushLen;
            const vn = v.vel.x * nx + v.vel.z * nz;
            if (vn < 0) {
              v.vel.x -= nx * vn;
              v.vel.z -= nz * vn;
              v.forwardSpeed = (v.vel.x * _forward.x + v.vel.z * _forward.z) * 0.85;
            }
          }

          // Vehicle-to-vehicle bump separation so bot drivers don't fuse into cars
          for (let j = 0; j < this.vehicles.length; j++) {
            const ov = this.vehicles[j];
            if (ov.id === v.id || ov.destroyed) continue;
            const minDist = spec.radius + VEHICLE_SPECS[ov.kind].radius;
            const bdx = v.pos.x - ov.pos.x;
            const bdz = v.pos.z - ov.pos.z;
            const dist = Math.hypot(bdx, bdz);
            if (dist < minDist && dist > 0.001 && Math.abs(v.pos.y - ov.pos.y) < 3.0) {
              const overlap = minDist - dist;
              const bnx = bdx / dist;
              const bnz = bdz / dist;
              v.pos.x += bnx * overlap * 0.65;
              v.pos.z += bnz * overlap * 0.65;
              ov.resting = false;
              v.forwardSpeed *= 0.8;
            }
          }

          const botGrounded = this.stepGroundVehicleVertical(v, spec, prevX, prevZ, prevY, dt, false);

          // Lean inward on turns; pitch follows vertical arc while airborne
          const rollScale = spec.isMoto ? 0.42 : 0.065;
          v.roll = THREE.MathUtils.damp(
            v.roll,
            botGrounded ? turnCmd * speedFactor * rollScale : 0,
            botGrounded ? (spec.isMoto ? 10 : 8) : 3.5,
            dt
          );
          const botTargetPitch = botGrounded
            ? THREE.MathUtils.clamp(-v.forwardSpeed / spec.maxSpeed, -1, 1) * 0.032
            : THREE.MathUtils.clamp(-Math.atan2(v.vel.y, Math.max(7, Math.abs(v.forwardSpeed))) * 0.52, -0.42, 0.42);
          v.pitch = THREE.MathUtils.damp(v.pitch, botTargetPitch, botGrounded ? 8 : 4.8, dt);

          // Sync bot world position & run moto/car animations inside riderMount
          v.riderMount.getWorldPosition(b.pos);
          b.yaw = v.yaw;
          const botSteerNorm = THREE.MathUtils.clamp(v.steerAngle / 0.44, -1, 1);
          const spdRatio = THREE.MathUtils.clamp(Math.abs(v.forwardSpeed) / spec.maxSpeed, 0, 1.2);
          b.rig.updateAnimation(
            dt,
            spec.isMoto
              ? isMounting
                ? 'moto_mount'
                : 'moto_ride'
              : isMounting
              ? 'car_mount'
              : 'car_ride',
            spdRatio,
            0,
            0,
            false,
            {
              progress: v.mountProgress,
              steer: botSteerNorm,
              pitch: v.pitch,
              speedRatio: spdRatio,
              side: v.boardingSide,
            }
          );

          // Dismount cleanly with animation when arriving near goal/indoor target, engaging enemy, or repeatedly blocked
          const nearEnemy = b.cachedHasLos && this.findNearestTarget(b) !== null;
          const reachedEdgeOfInterior = distToFinal < 22 && this.arena.checkLineOfSightBlocked(v.pos.x, v.pos.y + 1.2, v.pos.z, rawGoal.x, rawGoal.y + 1.2, rawGoal.z);
          if (
            !isMounting &&
            (distToFinal < 13 || nearEnemy || reachedEdgeOfInterior || b.driveRecoveryCount >= 3)
          ) {
            if (b.driveRecoveryCount >= 3) {
              b.waypointTarget = this.pickContestedWaypoint(b.pos);
            }
            b.ridingVehicleId = null;
            b.dismountVehicleId = v.id;
            b.dismountProgress = 0;
            v.mountTarget = 0;
          }
          continue;
        }
      }

      // Find nearest visible opposing actor (staggered 0.15s scan + cached target between scans)
      b.aiScanTimer -= dt;
      let activeTarget: TargetActor | null = null;
      let hasLos = false;
      let targetDist = Infinity;

      if (b.aiScanTimer <= 0) {
        b.aiScanTimer = 0.14 + Math.random() * 0.04;
        const target = this.findNearestTarget(b);
        if (target) {
          targetDist = b.pos.distanceTo(target.pos);
          hasLos = targetDist < 68 && this.checkActorLos(b.pos, target.pos);
        }
        activeTarget = target;
        if (target && !hasLos) {
          const visibleAlt = this.findNearestVisibleTarget(b);
          if (visibleAlt) {
            activeTarget = visibleAlt;
            targetDist = b.pos.distanceTo(visibleAlt.pos);
            hasLos = true;
          }
        }
        b.cachedTargetKind = activeTarget ? activeTarget.kind : null;
        b.cachedTargetBotId = activeTarget?.bot ? activeTarget.bot.id : null;
        b.cachedHasLos = hasLos;
      } else if (b.cachedTargetKind === 'player') {
        const pTeam = this.getPlayerTeam();
        if (this.playerAlive && this.isBotHostileToActor(b, 'player', pTeam)) {
          activeTarget = { kind: 'player', pos: this.playerPos, team: pTeam };
          targetDist = b.pos.distanceTo(this.playerPos);
          hasLos = b.cachedHasLos;
        }
      } else if (b.cachedTargetKind === 'bot' && b.cachedTargetBotId !== null) {
        const cachedBot = this.bots.find((other) => other.id === b.cachedTargetBotId);
        if (cachedBot && cachedBot.state === 'alive' && this.isBotHostileToActor(b, 'bot', cachedBot.team, cachedBot)) {
          activeTarget = { kind: 'bot', bot: cachedBot, pos: cachedBot.pos, team: cachedBot.team };
          targetDist = b.pos.distanceTo(cachedBot.pos);
          hasLos = b.cachedHasLos;
        }
      }

      if (b.memoryTimer > 0) b.memoryTimer -= dt;
      if (b.reactionTimer > 0) b.reactionTimer -= dt;
      if (b.avoidTimer > 0) b.avoidTimer -= dt;

      // Low-HP Medkit Seeking & Pickup Collection
      let seekingHealthPos: THREE.Vector3 | null = null;
      const isLowHp = b.hp < b.maxHp * 0.42;
      if (isLowHp) {
        let bestPickupDist = 24;
        for (let pIdx = 0; pIdx < this.arena.pickups.length; pIdx++) {
          const pk = this.arena.pickups[pIdx];
          if (!pk.active || pk.type !== 'health') continue;
          const pd = b.pos.distanceTo(pk.pos);
          if (pd < 2.0) {
            b.hp = Math.min(b.maxHp, b.hp + 45);
            b.rig.setLowHealthVisual(b.hp < b.maxHp * 0.35);
            pk.active = false;
            pk.group.visible = false;
            pk.respawnTimer = 18;
            break;
          }
          if (pd < bestPickupDist) {
            bestPickupDist = pd;
            seekingHealthPos = pk.pos;
          }
        }
      }

      let moveFwd = 0;
      let moveStrafe = 0;
      let desiredYaw = b.yaw;
      let plantingHere = false;
      let shouldSprint = false;
      const wasTrackingPrev = b.wasTrackingLos;

      if (activeTarget && hasLos) {
        b.lastKnownPos.copy(activeTarget.pos);
        b.memoryTimer = 3.8;
        if (!b.wasTrackingLos) {
          b.reactionTimer = 0.16 * diff.botReactionMult;
        }
        b.wasTrackingLos = true;

        const dx = activeTarget.pos.x - b.pos.x;
        const dz = activeTarget.pos.z - b.pos.z;
        desiredYaw = Math.atan2(dx, dz);

        b.strafeTimer -= dt;
        if (b.strafeTimer <= 0) {
          b.strafeDir = Math.random() > 0.5 ? 1 : -1;
          b.strafeTimer = (b.archetype === 'rusher' ? 0.7 : 1.05) + Math.random() * 1.1;
        }

        const meleeCommit = targetDist < 3.6 || (b.mag <= 0 && b.secondaryMag <= 0 && targetDist < 7.5);
        const prefMin = meleeCommit
          ? 0.9
          : b.archetype === 'juggernaut'
          ? 15
          : b.archetype === 'rusher'
          ? 3.5
          : 9;
        const prefMax = meleeCommit
          ? 1.6
          : b.archetype === 'juggernaut'
          ? 28
          : b.archetype === 'rusher'
          ? 8.5
          : 16;

        if (isLowHp && seekingHealthPos && targetDist > 7) {
          // Strafe toward medkit while keeping eyes on enemy
          moveFwd = -0.35;
          moveStrafe = b.strafeDir * 0.9;
        } else if (targetDist > prefMax) {
          moveFwd = 1;
          moveStrafe = meleeCommit ? 0 : b.strafeDir * 0.48;
          if (targetDist > prefMax + 2.5 && b.crouchTimer <= 0 && b.reloadTimer <= 0) {
            shouldSprint = true;
          }
        } else if (targetDist < prefMin) {
          moveFwd = -0.65;
          moveStrafe = b.strafeDir * 0.85;
        } else {
          moveStrafe = b.strafeDir * 0.85;
        }

        // Tactical Crouch Shoot in Mid/Long Range Duels
        if (
          !meleeCommit &&
          b.isGrounded &&
          b.slideTimer <= 0 &&
          b.crouchTimer <= 0 &&
          b.crouchCooldown <= 0 &&
          targetDist >= 9 &&
          targetDist <= 32 &&
          Math.random() < 0.038
        ) {
          b.crouchTimer = 1.15 + Math.random() * 1.1;
        }

        // Tactical jump evasion
        b.jumpCooldown -= dt;
        if (
          b.jumpCooldown <= 0 &&
          b.isGrounded &&
          b.slideTimer <= 0 &&
          b.crouchTimer <= 0 &&
          targetDist < 18 &&
          Math.random() < 0.32
        ) {
          b.vel.y = 7.0;
          b.isGrounded = false;
          b.jumpCooldown = (b.archetype === 'rusher' ? 2.4 : 4.0) + Math.random() * 3.8;
        }
      } else {
        b.wasTrackingLos = false;

        // Choose Navigation Goal: Heist / Botin / Atraco Objective -> Medkit -> Last Known Enemy -> Waypoint
        let navGoal = b.waypointTarget;
        const ctfGoal = this.getCtfBotGoal(b);
        const bombGoal = this.getBombBotGoal(b);
        const cityGoal = this.getCiudadBotGoal(b);
        if (isLowHp && seekingHealthPos) {
          navGoal = seekingHealthPos;
        } else if (ctfGoal) {
          navGoal = ctfGoal;
        } else if (bombGoal) {
          navGoal = bombGoal;
        } else if (cityGoal) {
          navGoal = cityGoal;
        } else if (b.memoryTimer > 0 && b.pos.distanceTo(b.lastKnownPos) > 2.2) {
          navGoal = b.lastKnownPos;
        } else {
          b.waypointTimer -= dt;
          const wpDist = Math.hypot(b.waypointTarget.x - b.pos.x, b.waypointTarget.z - b.pos.z);
          if (wpDist < 2.6 || b.waypointTimer <= 0) {
            b.waypointTarget = this.pickContestedWaypoint(b.pos);
            b.waypointTimer = 4.2 + Math.random() * 3.0;
          }
          navGoal = b.waypointTarget;
        }

        if ((this.mode === 'ciudad' || this.vehicles.length > 0) && navGoal) {
          const goalDist = b.pos.distanceTo(navGoal);
          let bestVeh: VehicleEntity | null = null;
          let bestVehSeat = -1;
          let bestVehDist = 34;
          let bestPriority = 99; // 0 = board allied occupied car as passenger, 1 = drive empty car

          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const veh = this.vehicles[vi];
            if (veh.destroyed) continue;
            const vSpec = VEHICLE_SPECS[veh.kind];
            if (vSpec.isAircraft) continue;
            if (b.team === 'ct' && (veh.kind === 'sports_car' || veh.kind === 'muscle_car')) continue;

            const vd = Math.hypot(veh.pos.x - b.pos.x, veh.pos.z - b.pos.z);
            if (vd >= bestVehDist) continue;

            const driverTeam = this.getVehicleDriverTeam(veh);
            if (driverTeam !== null) {
              // Vehicle already has a driver: board as PASSENGER if allied driver & free seat!
              if (driverTeam !== b.team) continue;
              if (Math.abs(veh.forwardSpeed) > 13.5) continue;
              const passSeat = this.findFreeSeatInVehicle(veh, false);
              if (passSeat < 1) continue;
              const allyRange = veh.occupiedByPlayer ? 32 : 24;
              if (vd < allyRange && (vd < 4.0 || this.checkActorLos(b.pos, veh.pos))) {
                if (bestPriority > 0 || vd < bestVehDist) {
                  bestPriority = 0;
                  bestVehDist = vd;
                  bestVeh = veh;
                  bestVehSeat = passSeat;
                }
              }
            } else if (!hasLos && goalDist > 30 && bestPriority >= 1) {
              // Empty vehicle: board as DRIVER (seat 0)
              if (vd < 26 && (vd < 3.2 || this.checkActorLos(b.pos, veh.pos))) {
                bestPriority = 1;
                bestVehDist = vd;
                bestVeh = veh;
                bestVehSeat = 0;
              }
            }
          }

          if (bestVeh && bestVehSeat >= 0) {
            const boardThreshold = bestVehSeat > 0 ? 4.1 : 3.2;
            if (bestVehDist < boardThreshold) {
              this.mountBotToVehicle(b, bestVeh, bestVehSeat);
              continue;
            } else {
              navGoal = bestVeh.pos;
            }
          }
        }

        // Route on-foot bots through clear street/plaza waypoints around buildings
        const stepGoal = this.pickFootSubGoal(b.pos, navGoal);
        const dx = stepGoal.x - b.pos.x;
        const dz = stepGoal.z - b.pos.z;
        desiredYaw = Math.atan2(dx, dz);
        plantingHere =
          this.mode === 'atraco' &&
          this.bombState.status === 'carrying' &&
          this.bombState.carrierKind === 'bot' &&
          this.bombState.carrierBotId === b.id &&
          Math.hypot(navGoal.x - b.pos.x, navGoal.z - b.pos.z) < 2.6;
        moveFwd = plantingHere ? 0 : 1;
        if (!plantingHere && b.crouchTimer <= 0 && b.reloadTimer <= 0) {
          shouldSprint = true;
        }

        // Forward Obstacle Whisker Avoidance
        if (!plantingHere && b.avoidTimer <= 0) {
          const hitDist = this.checkBotForwardObstacle(b.pos, desiredYaw, 2.3);
          if (hitDist > 0) {
            const leftFree = this.checkBotForwardObstacle(b.pos, desiredYaw + 0.72, 2.7) === 0;
            const rightFree = this.checkBotForwardObstacle(b.pos, desiredYaw - 0.72, 2.7) === 0;
            if (leftFree && !rightFree) b.avoidDir = 1;
            else if (rightFree && !leftFree) b.avoidDir = -1;
            else b.avoidDir = Math.random() > 0.5 ? 1 : -1;
            b.avoidTimer = 0.65;
            if (b.isGrounded && hitDist < 1.8 && Math.random() < 0.5) {
              b.vel.y = 7.1;
              b.isGrounded = false;
            }
          }
        }
        if (!plantingHere && b.avoidTimer > 0) {
          desiredYaw += b.avoidDir * 0.95;
          moveStrafe = b.avoidDir * 0.55;
        }
      }

      // Tactical Frag Grenade Throw at Last Known Enemy Position when occluded
      if (
        !hasLos &&
        !plantingHere &&
        b.grenadeThrowTimer <= 0 &&
        b.slideTimer <= 0 &&
        b.memoryTimer > 0.8 &&
        b.grenades > 0 &&
        b.grenadeCooldown <= 0
      ) {
        const memDist = b.pos.distanceTo(b.lastKnownPos);
        if (memDist >= 7.0 && memDist <= 23.0) {
          let allyNear = false;
          if (isTeamGameMode(this.mode)) {
            if (this.playerAlive && this.getPlayerTeam() === b.team && this.playerPos.distanceTo(b.lastKnownPos) < 4.8) {
              allyNear = true;
            }
            for (let k = 0; k < this.bots.length && !allyNear; k++) {
              const ally = this.bots[k];
              if (ally.id !== b.id && ally.state === 'alive' && ally.team === b.team && ally.pos.distanceTo(b.lastKnownPos) < 4.8) {
                allyNear = true;
              }
            }
          }
          if (!allyNear && Math.random() < 0.045) {
            b.grenades -= 1;
            b.grenadeCooldown = 8.5;
            b.grenadeThrowTimer = 0.56;
            b.grenadeThrowReleased = false;
            b.grenadeThrowTarget.copy(b.lastKnownPos);
            b.crouchTimer = 0;
            b.burstRemaining = 0;
            b.rig.triggerGrenadeThrowAnim();
          }
        }
      }

      if (b.grenadeThrowTimer > 0) {
        b.grenadeThrowTimer -= dt;
        const elapsedThrow = 0.56 - b.grenadeThrowTimer;
        desiredYaw = Math.atan2(
          b.grenadeThrowTarget.x - b.pos.x,
          b.grenadeThrowTarget.z - b.pos.z
        );
        if (elapsedThrow >= 0.28 && !b.grenadeThrowReleased) {
          b.grenadeThrowReleased = true;
          this.spawnBotGrenade(b, b.grenadeThrowTarget);
        }
        if (b.grenadeThrowTimer <= 0) {
          b.grenadeThrowTimer = 0;
        }
      }

      // 3-Weapon Slot Selection: Primary / Secondary Pistol / Melee Blade
      let desiredSlot: BotWeaponSlot = 'primary';
      if (activeTarget && hasLos && (targetDist < 2.75 || (b.mag <= 0 && b.secondaryMag <= 0 && targetDist < 6.5))) {
        desiredSlot = 'melee';
      } else if (
        b.mag <= 0 &&
        b.secondaryMag > 0 &&
        ((activeTarget && hasLos && targetDist < 25) || b.reloadTimer <= 0)
      ) {
        desiredSlot = 'secondary';
      }
      if (b.activeSlot !== desiredSlot) {
        b.activeSlot = desiredSlot;
        b.rig.setActiveWeaponSlot(desiredSlot);
      }

      // Smooth yaw rotation
      let yawDiff = desiredYaw - b.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      b.yaw += yawDiff * Math.min(1, dt * (hasLos ? 12 : 7.5));
      b.rig.group.rotation.y = b.yaw;

      // Compute movement vector + Slide / Dash / Crouch / Sprint modifiers
      const dirX = Math.sin(b.yaw) * moveFwd + Math.cos(b.yaw) * moveStrafe;
      const dirZ = Math.cos(b.yaw) * moveFwd - Math.sin(b.yaw) * moveStrafe;
      const len = Math.hypot(dirX, dirZ);

      // Initiate Tactical Slide on enemy peek or rusher corner push
      if (
        !plantingHere &&
        b.grenadeThrowTimer <= 0 &&
        b.isGrounded &&
        b.slideTimer <= 0 &&
        b.slideCooldown <= 0 &&
        b.crouchTimer <= 0 &&
        len > 0.2
      ) {
        const triggerCombatSlide =
          !wasTrackingPrev &&
          hasLos &&
          targetDist > 5.0 &&
          targetDist < 19.0 &&
          Math.random() < (b.archetype === 'rusher' ? 0.65 : 0.35);
        const triggerRushSlide =
          !hasLos &&
          shouldSprint &&
          Math.random() < (b.archetype === 'rusher' ? 0.014 : 0.005);
        if (triggerCombatSlide || triggerRushSlide) {
          b.slideDir.set(dirX / len, 0, dirZ / len);
          b.slideTimer = 0.48;
          b.slideCooldown = 3.2 + Math.random() * 2.4;
          this.particles.spawnSlideDust(b.pos, b.slideDir, 2);
        }
      }

      if (b.slideTimer > 0) {
        b.slideTimer -= dt;
        const tNorm = Math.max(0, b.slideTimer / 0.48);
        const slideSpeed = 8.4 + tNorm * 5.2;
        b.vel.x = b.slideDir.x * slideSpeed;
        b.vel.z = b.slideDir.z * slideSpeed;
        if (b.slideDustTimer <= 0 && b.isGrounded) {
          this.particles.spawnSlideDust(b.pos, b.slideDir, 1);
          b.slideDustTimer = 0.075;
        }
        if (b.slideTimer <= 0 && b.isGrounded && Math.random() < 0.28) {
          // Slide-hop momentum boost
          b.vel.y = 7.4;
          b.isGrounded = false;
        }
      } else if (!plantingHere && len > 0.01) {
        const slotMult = b.activeSlot === 'melee' ? 1.18 : 1.0;
        const stanceMult =
          b.grenadeThrowTimer > 0
            ? 0.45
            : b.crouchTimer > 0
            ? 0.62
            : b.reloadTimer > 0
            ? 0.72
            : shouldSprint
            ? 1.32
            : 1.0;
        b.vel.x = (dirX / len) * b.speed * slotMult * stanceMult;
        b.vel.z = (dirZ / len) * b.speed * slotMult * stanceMult;
      } else {
        b.vel.x = 0;
        b.vel.z = 0;
      }

      // Anti-stuck safeguard
      b.stuckTimer += dt;
      if (b.stuckTimer >= 0.75) {
        const movedDist = b.pos.distanceTo(b.lastCheckPos);
        if (len > 0.25 && movedDist < 0.55) {
          b.avoidDir *= -1;
          b.avoidTimer = 0.85;
          b.memoryTimer = 0;
          b.waypointTarget = this.pickContestedWaypoint(b.pos);
          if (b.isGrounded) {
            b.vel.y = 7.2;
            b.isGrounded = false;
          }
        }
        b.lastCheckPos.copy(b.pos);
        b.stuckTimer = 0;
      }

      // Soft bot-vs-bot separation so squads don't overlap
      for (let j = 0; j < this.bots.length; j++) {
        if (i === j) continue;
        const other = this.bots[j];
        if (other.state !== 'alive') continue;
        const sdx = b.pos.x - other.pos.x;
        const sdz = b.pos.z - other.pos.z;
        const dSq = sdx * sdx + sdz * sdz;
        if (dSq < 1.35 && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          b.pos.x += (sdx / d) * (1.16 - d) * 0.45;
          b.pos.z += (sdz / d) * (1.16 - d) * 0.45;
        }
      }

      // Bot Jump Pads
      for (let jpIdx = 0; jpIdx < this.arena.jumpPads.length; jpIdx++) {
        const jp = this.arena.jumpPads[jpIdx];
        const jdx = b.pos.x - jp.pos.x;
        const jdz = b.pos.z - jp.pos.z;
        if (
          jdx * jdx + jdz * jdz <= jp.radius * jp.radius &&
          Math.abs(b.pos.y - jp.pos.y) <= 0.75 &&
          b.vel.y < jp.boostY * 0.5
        ) {
          b.vel.y = jp.boostY * 0.88;
          b.isGrounded = false;
          break;
        }
      }

      const prevBotVelY = b.vel.y;
      const wasBotGrounded = b.isGrounded;
      b.vel.y -= 20 * dt;
      b.pos.addScaledVector(b.vel, dt);
      const botAheadY = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y + 0.15);
      const botCollisionFeetY =
        wasBotGrounded && botAheadY > b.pos.y && botAheadY - b.pos.y <= 0.65
          ? botAheadY
          : b.pos.y;
      this.arena.resolveHorizontalCollision(b.pos, 0.55 * b.rig.scaleFactor, botCollisionFeetY);

      const gY = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y + 0.12);
      const botStickMax = this.arena.isOnRampOrStairs(b.pos.x, b.pos.z, b.pos.y) ? 0.72 : 0.45;
      const botStickToSlope =
        wasBotGrounded &&
        prevBotVelY <= 0.1 &&
        b.pos.y > gY &&
        b.pos.y - gY <= botStickMax;
      if (b.pos.y <= gY || botStickToSlope) {
        b.pos.y = gY;
        b.vel.y = 0;
        b.isGrounded = true;
        if (!wasBotGrounded && prevBotVelY < -3.0) {
          b.rig.triggerLandingSquash(Math.min(1, Math.abs(prevBotVelY) / 7));
        }
      } else {
        b.isGrounded = false;
      }
      b.rig.group.position.copy(b.pos);

      const actualMoveSpeed = Math.hypot(b.vel.x, b.vel.z);

      const defusingHere =
        this.mode === 'atraco' &&
        this.bombState.status === 'planted' &&
        b.team === 'ct' &&
        b.pos.distanceTo(this.bombState.pos) <= 2.8;

      // Combat Firing, Melee, Grenade & Reload State Machine
      if (plantingHere) {
        b.animState = 'plant';
      } else if (defusingHere) {
        b.animState = 'defuse';
      } else if (b.grenadeThrowTimer > 0) {
        b.animState = 'throw_grenade';
      } else if (b.slideTimer > 0) {
        b.animState = 'slide';
      } else if (!b.isGrounded) {
        b.animState = 'jump';
      } else if (b.reloadTimer > 0 && b.activeSlot !== 'secondary') {
        b.animState = b.crouchTimer > 0 ? 'crouch' : 'reload';
      } else if (b.activeSlot === 'melee') {
        if (activeTarget && hasLos && targetDist < 2.55 && b.meleeCooldown <= 0 && b.reactionTimer <= 0) {
          b.rig.triggerMeleeAnim();
          b.meleeCooldown = 0.72;
          if (b.pos.distanceTo(this.playerPos) < 28) {
            this.audio.playWeaponFire('knife');
          }
          if (activeTarget.kind === 'player' && this.playerAlive) {
            this.applyPlayerDamage(32, b.pos, b.name, b.team, 'Cuchillo', b, 'knife');
          } else if (activeTarget.kind === 'bot' && activeTarget.bot && activeTarget.bot.state === 'alive') {
            this.damageBot(
              activeTarget.bot,
              34,
              false,
              b.name,
              b.team,
              'Cuchillo',
              false,
              b,
              false,
              'knife',
              b.pos,
              false
            );
          }
        }
        b.animState = actualMoveSpeed > 0.6 ? (shouldSprint ? 'run' : 'walk') : 'aim_fire';
      } else if (b.burstRemaining > 0 && activeTarget && hasLos) {
        b.animState =
          b.crouchTimer > 0
            ? actualMoveSpeed > 0.45
              ? 'crouch_walk'
              : 'crouch'
            : 'aim_fire';
        b.burstTick -= dt;
        if (b.burstTick <= 0) {
          this.fireBotWeapon(b, activeTarget, diff.botAccuracy);
          b.burstRemaining -= 1;
          b.burstTick =
            b.activeSlot === 'secondary'
              ? 0.21
              : b.archetype === 'rusher'
              ? 0.075
              : 0.13;
          if (b.burstRemaining <= 0) {
            b.fireCooldown =
              (b.activeSlot === 'secondary'
                ? 0.62
                : b.archetype === 'juggernaut'
                ? 1.45
                : b.archetype === 'rusher'
                ? 0.72
                : 1.05) * diff.botReactionMult;
          }
        }
      } else {
        b.fireCooldown -= dt;
        if (
          b.fireCooldown <= 0 &&
          b.reactionTimer <= 0 &&
          activeTarget &&
          hasLos &&
          targetDist < 56
        ) {
          b.burstRemaining =
            b.activeSlot === 'secondary'
              ? 2
              : b.archetype === 'juggernaut'
              ? 1
              : b.archetype === 'rusher'
              ? 5
              : 3;
          b.burstTick = 0.06;
          b.animState = b.crouchTimer > 0 ? 'crouch' : 'windup';
        } else if (b.crouchTimer > 0) {
          b.animState = actualMoveSpeed > 0.45 ? 'crouch_walk' : 'crouch';
        } else if (actualMoveSpeed > 0.6) {
          b.animState =
            shouldSprint || actualMoveSpeed > b.speed * 1.12 || b.archetype === 'rusher'
              ? 'run'
              : Math.abs(moveStrafe) > Math.abs(moveFwd)
              ? 'strafe'
              : 'walk';
        } else {
          b.animState = 'aim_fire';
        }
      }

      if (b.rig.group.visible) {
        const bdx = b.pos.x - this.camera.position.x;
        const bdz = b.pos.z - this.camera.position.z;
        const farBot = bdx * bdx + bdz * bdz > 52 * 52;
        if (!farBot || ((this.frameCounter + b.id) & 1) === 0) {
          const aimPitch = activeTarget
            ? Math.atan2(activeTarget.pos.y + 1.3 - (b.pos.y + 1.4), Math.max(1, targetDist))
            : 0;
          b.rig.updateAnimation(
            farBot ? dt * 2 : dt,
            b.animState,
            actualMoveSpeed / Math.max(1, b.speed),
            aimPitch,
            moveStrafe
          );
        }
      }
    }
  }

  private mountBotToVehicle(b: BotEntity, v: VehicleEntity, seatIndex = 0): void {
    const clampedSeat = Math.max(0, Math.min(v.seatMounts.length - 1, seatIndex));
    if (v.seatOccupants[clampedSeat] !== null) return;

    this.assignVehicleSeat(v, clampedSeat, 'bot', b.id);
    b.ridingVehicleId = v.id;
    b.ridingSeatIndex = clampedSeat;
    b.driveByTimer = 0;
    b.dismountVehicleId = null;
    b.dismountProgress = 0;
    b.driveStuckTimer = 0;
    b.driveReverseTimer = 0;
    b.driveRecoveryCount = 0;
    b.driveLastPos.copy(v.pos);

    if (clampedSeat === 0) {
      _vecA.subVectors(b.pos, v.pos);
      const rightDot = _vecA.x * Math.cos(v.yaw) - _vecA.z * Math.sin(v.yaw);
      v.boardingSide = rightDot >= 0 ? 1 : -1;
      v.occupiedByBotId = b.id;
      v.resting = false;
      v.mountProgress = 0;
      v.mountTarget = 1;
      v.latSpeed = 0;
      if (b.team === 'ct' && (v.kind === 'police_car' || v.kind === 'swat_van' || v.kind === 'moto_police')) {
        v.sirenActive = true;
      }
    }

    const mount = v.seatMounts[clampedSeat] ?? v.riderMount;
    b.rig.group.position.set(0, 0, 0);
    b.rig.group.rotation.set(0, 0, 0);
    b.rig.bones.root.rotation.set(0, 0, 0);
    mount.add(b.rig.group);
  }

  private detachBotFromVehicle(b: BotEntity, v: VehicleEntity | undefined, forced: boolean): void {
    const prevSeat = b.ridingSeatIndex;
    b.ridingVehicleId = null;
    b.ridingSeatIndex = 0;
    b.driveByTimer = 0;
    b.dismountVehicleId = null;
    b.dismountProgress = 0;
    b.driveStuckTimer = 0;
    b.driveReverseTimer = 0;
    b.driveRecoveryCount = 0;

    if (b.rig.group.parent !== this.scene) {
      b.rig.group.removeFromParent();
      this.scene.add(b.rig.group);
    }
    b.rig.bones.root.rotation.set(0, 0, 0);

    if (v) {
      this.releaseVehicleSeat(v, 'bot', b.id);
      const wasDriver = v.occupiedByBotId === b.id;
      if (wasDriver) {
        v.occupiedByBotId = null;
        v.mountTarget = 0;
        v.mountProgress = 0;
      }
      v.resting = false;
      const exitSide: -1 | 1 =
        prevSeat > 0 ? v.seatSides[prevSeat] ?? -1 : v.boardingSide || 1;
      this.computeVehicleExitSpot(v, exitSide, b.pos);
      if (forced) {
        b.vel.set(0, 0, 0);
      }
      b.yaw = v.yaw;
    }
    b.pos.y = this.arena.groundHeightAt(b.pos.x, b.pos.z, b.pos.y + 0.5);
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.set(0, b.yaw, 0);
    b.lastCheckPos.copy(b.pos);
  }

  private probeBotDriveClearance(v: VehicleEntity, angleOffset: number, range: number, radius: number): number {
    const rayYaw = v.yaw + angleOffset;
    const dx = Math.sin(rayYaw);
    const dz = Math.cos(rayYaw);
    const rx = Math.cos(rayYaw);
    const rz = -Math.sin(rayYaw);
    const latOffset = Math.max(0.45, radius * 0.68);
    let minHit = 0;

    for (let s = -1; s <= 1; s++) {
      const ox = v.pos.x + rx * s * latOffset;
      const oz = v.pos.z + rz * s * latOffset;
      const hit = this.arena.raycastForwardObstacle(ox, v.pos.y + 0.9, oz, dx, dz, range);
      if (hit > 0 && (minHit === 0 || hit < minHit)) {
        minHit = hit;
      }
    }

    // Perimeter boundary anticipation
    const limit = Math.max(24, this.arena.arenaBounds - 4.5);
    if (Math.abs(dx) > 0.01) {
      const tBoundX = ((dx > 0 ? limit : -limit) - v.pos.x) / dx;
      if (tBoundX > 0.2 && tBoundX < range && (minHit === 0 || tBoundX < minHit)) {
        minHit = tBoundX;
      }
    }
    if (Math.abs(dz) > 0.01) {
      const tBoundZ = ((dz > 0 ? limit : -limit) - v.pos.z) / dz;
      if (tBoundZ > 0.2 && tBoundZ < range && (minHit === 0 || tBoundZ < minHit)) {
        minHit = tBoundZ;
      }
    }

    // Other parked or moving vehicles ahead
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      if (ov.id === v.id || ov.destroyed) continue;
      const vx = ov.pos.x - v.pos.x;
      const vz = ov.pos.z - v.pos.z;
      const proj = vx * dx + vz * dz;
      if (proj < 0.5 || proj > range) continue;
      const perp = Math.abs(vx * rx + vz * rz);
      const safeWidth = radius + VEHICLE_SPECS[ov.kind].radius + 0.45;
      if (perp < safeWidth && (minHit === 0 || proj < minHit)) {
        minHit = Math.max(0.4, proj - VEHICLE_SPECS[ov.kind].radius);
      }
    }

    return minHit;
  }

  private pickDrivingSubGoal(
    vPos: THREE.Vector3,
    finalGoal: THREE.Vector3,
    vYaw?: number
  ): THREE.Vector3 {
    const directDist = Math.hypot(finalGoal.x - vPos.x, finalGoal.z - vPos.z);
    if (
      directDist < 48 &&
      !this.arena.checkLineOfSightBlocked(
        vPos.x,
        vPos.y + 1.2,
        vPos.z,
        finalGoal.x,
        finalGoal.y + 1.2,
        finalGoal.z
      )
    ) {
      return finalGoal;
    }

    const wps = this.arena.waypoints;
    const hasHeading = typeof vYaw === 'number';
    const fwdX = hasHeading ? Math.sin(vYaw) : 0;
    const fwdZ = hasHeading ? Math.cos(vYaw) : 1;

    let bestWp: THREE.Vector3 | null = null;
    let bestScore = Infinity;
    let escapeWp: THREE.Vector3 | null = null;
    let escapeScore = Infinity;

    for (let i = 0; i < wps.length; i++) {
      const wp = wps[i];
      const dx = wp.x - vPos.x;
      const dz = wp.z - vPos.z;
      const dToWp = Math.hypot(dx, dz);
      if (dToWp < 12 || dToWp > 145) continue;
      if (
        this.arena.checkLineOfSightBlocked(
          vPos.x,
          vPos.y + 1.2,
          vPos.z,
          wp.x,
          wp.y + 1.2,
          wp.z
        )
      ) {
        continue;
      }

      const dRem = Math.hypot(finalGoal.x - wp.x, finalGoal.z - wp.z);
      // Slight penalty for sharp U-turn waypoints so cars flow smoothly down avenues
      let turnPenalty = 0;
      if (hasHeading) {
        const dot = (dx * fwdX + dz * fwdZ) / dToWp;
        if (dot < -0.25) turnPenalty = 24;
        else if (dot < 0.2) turnPenalty = 8;
      }

      if (dRem < directDist + 12) {
        const score = dRem + dToWp * 0.36 + turnPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestWp = wp;
        }
      } else if (dToWp <= 90) {
        // Fallback: exit enclosed courtyard / parking apron onto nearest clear road node
        const esc = dToWp * 0.75 + dRem * 0.45 + turnPenalty;
        if (esc < escapeScore) {
          escapeScore = esc;
          escapeWp = wp;
        }
      }
    }
    return bestWp ?? escapeWp ?? finalGoal;
  }

  private pickFootSubGoal(pos: THREE.Vector3, finalGoal: THREE.Vector3): THREE.Vector3 {
    const directDist = Math.hypot(finalGoal.x - pos.x, finalGoal.z - pos.z);
    if (
      directDist <= 16 ||
      !this.arena.checkLineOfSightBlocked(
        pos.x,
        pos.y + 1.2,
        pos.z,
        finalGoal.x,
        finalGoal.y + 1.2,
        finalGoal.z
      )
    ) {
      return finalGoal;
    }

    const wps = this.arena.waypoints;
    let bestWp: THREE.Vector3 | null = null;
    let bestScore = Infinity;
    let escapeWp: THREE.Vector3 | null = null;
    let escapeScore = Infinity;

    for (let i = 0; i < wps.length; i++) {
      const wp = wps[i];
      const dToWp = Math.hypot(wp.x - pos.x, wp.z - pos.z);
      if (dToWp < 6 || dToWp > 110) continue;
      if (
        this.arena.checkLineOfSightBlocked(
          pos.x,
          pos.y + 1.2,
          pos.z,
          wp.x,
          wp.y + 1.2,
          wp.z
        )
      ) {
        continue;
      }
      const dRem = Math.hypot(finalGoal.x - wp.x, finalGoal.z - wp.z);
      if (dRem < directDist + 6) {
        const score = dRem + dToWp * 0.42;
        if (score < bestScore) {
          bestScore = score;
          bestWp = wp;
        }
      } else if (dToWp <= 68) {
        const esc = dToWp + dRem * 0.45;
        if (esc < escapeScore) {
          escapeScore = esc;
          escapeWp = wp;
        }
      }
    }
    return bestWp ?? escapeWp ?? finalGoal;
  }

  private checkBotForwardObstacle(pos: THREE.Vector3, yaw: number, range: number): number {
    return this.arena.raycastForwardObstacle(
      pos.x,
      pos.y + 0.9,
      pos.z,
      Math.sin(yaw),
      Math.cos(yaw),
      range
    );
  }

  private getCtfBotGoal(b: BotEntity): THREE.Vector3 | null {
    if (this.mode !== 'botin') return null;
    const ownFlag = b.team === 'ct' ? this.ctFlag : this.tFlag;
    const enemyFlag = b.team === 'ct' ? this.tFlag : this.ctFlag;
    const ownBase = b.team === 'ct' ? this.arena.ctFlagBase : this.arena.tFlagBase;

    if (
      enemyFlag.status === 'carried' &&
      enemyFlag.carrierKind === 'bot' &&
      enemyFlag.carrierBotId === b.id
    ) {
      return ownBase;
    }
    if (ownFlag.status === 'dropped') {
      return ownFlag.pos;
    }
    if (b.id % 3 !== 0) {
      return enemyFlag.pos;
    }
    if (ownFlag.status === 'carried') {
      return ownFlag.pos;
    }
    return null;
  }

  private getBombBotGoal(b: BotEntity): THREE.Vector3 | null {
    if (this.mode !== 'atraco') return null;
    const bs = this.bombState;
    const sitePos = bs.targetSite === 'A' ? this.arena.siteAPos : this.arena.siteBPos;

    if (b.team === 't') {
      if (bs.status === 'dropped') return bs.pos;
      if (bs.status === 'carrying') {
        if (bs.carrierBotId === b.id || b.id % 2 === 0) return sitePos;
        return bs.pos;
      }
      if (bs.status === 'planted') return bs.pos;
    } else if (b.team === 'ct') {
      if (bs.status === 'planted') return bs.pos;
      if (bs.status === 'dropped') return bs.pos;
      if (b.id % 2 === 0) return this.arena.siteAPos;
      return this.arena.siteBPos;
    }
    return null;
  }

  private getCiudadBotGoal(b: BotEntity): THREE.Vector3 | null {
    if (this.mode !== 'ciudad' || this.arena.heistSpots.length === 0) return null;
    const spots = this.arena.heistSpots.filter(
      (s) => s.pos.y < 1.0 && s.category !== 'house' && s.category !== 'office'
    );
    if (spots.length === 0) return null;
    if (b.team === 'ct') {
      const alerted = spots.find((s) => s.alertTimer > 0);
      if (alerted) return alerted.pos;
      if (
        this.playerAlive &&
        this.getPlayerTeam() === 't' &&
        this.playerCriminalPhase === 'robber' &&
        b.pos.distanceTo(this.playerPos) < 64
      ) {
        return this.playerPos;
      }
      const wantedBot = this.bots.find(
        (other) =>
          other.state === 'alive' &&
          other.team === 't' &&
          other.criminalPhase === 'robber' &&
          b.pos.distanceTo(other.pos) < 58
      );
      if (wantedBot) return wantedBot.pos;
      if (b.id % 2 === 0) {
        return spots[b.id % spots.length].pos;
      }
      return null;
    } else {
      if (b.criminalPhase === 'civilian' && b.id % 2 === 0) {
        return null;
      }
      const targetSpot = spots[b.id % spots.length];
      if (targetSpot && targetSpot.cooldown <= 0) {
        return targetSpot.pos;
      }
      return null;
    }
  }

  private respawnBot(b: BotEntity): void {
    if (b.ridingVehicleId !== null || b.dismountVehicleId !== null) {
      const rvId = b.ridingVehicleId ?? b.dismountVehicleId;
      const rv = this.vehicles.find((item) => item.id === rvId);
      this.detachBotFromVehicle(b, rv, true);
    }
    const pool = b.team === 'ct' ? this.arena.ctSpawns : this.arena.tSpawns;
    const best = pool[Math.floor(Math.random() * pool.length)] ?? this.arena.ctSpawns[0];
    this.scene.remove(b.rig.group);
    b.rig.dispose();

    const rig = new CharacterRig(
      b.id,
      b.archetype,
      b.team,
      this.textures,
      this.shadowsEnabled,
      this.cosmetics
    );
    b.rig = rig;
    b.pos.copy(best);
    b.pos.y = this.arena.groundHeightAt(b.pos.x, b.pos.z, 2);
    rig.group.position.copy(b.pos);
    this.scene.add(rig.group);

    const initialPhase = this.getInitialCriminalPhase(b.team);
    b.criminalPhase = initialPhase;
    b.robberCooldown = 0;
    b.robberDecisionTimer = 3.0 + Math.random() * 4.5;
    b.aiScanTimer = (b.id % 6) * 0.025;
    b.cachedTargetKind = null;
    b.cachedTargetBotId = null;
    b.cachedHasLos = false;
    rig.setCriminalPhase(initialPhase);

    b.activeSlot = 'primary';
    b.hp = b.maxHp;
    b.mag = b.maxMag;
    b.secondaryMag = b.secondaryMaxMag;
    b.reloadTimer = 0;
    b.ragdollTimer = 0;
    b.isExplosiveDeath = false;
    b.slideTimer = 0;
    b.crouchTimer = 0;
    b.grenades = 1;
    b.grenadeThrowTimer = 0;
    b.grenadeThrowReleased = false;
    b.ridingSeatIndex = 0;
    b.driveByTimer = 0;
    b.meleeCooldown = 0;
    b.memoryTimer = 0;
    b.avoidTimer = 0;
    b.stuckTimer = 0;
    b.wasTrackingLos = false;
    b.lastCheckPos.copy(b.pos);
    b.state = 'alive';
    b.animState = 'walk';
    b.fireCooldown = 1.0;
    b.burstRemaining = 0;
    b.waypointTarget = this.pickContestedWaypoint(b.pos);
  }

  private findNearestTarget(bot: BotEntity): TargetActor | null {
    let best: TargetActor | null = null;
    let bestDist = Infinity;
    const pTeam = this.getPlayerTeam();

    if (this.playerAlive && this.isBotHostileToActor(bot, 'player', pTeam)) {
      const d = bot.pos.distanceTo(this.playerPos);
      bestDist = d;
      best = {
        kind: 'player',
        pos: this.playerPos,
        team: pTeam,
      };
    }

    for (let i = 0; i < this.bots.length; i++) {
      const other = this.bots[i];
      if (other.id === bot.id || other.state !== 'alive') continue;
      if (!this.isBotHostileToActor(bot, 'bot', other.team, other)) continue;
      const d = bot.pos.distanceTo(other.pos);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'bot', bot: other, pos: other.pos, team: other.team };
      }
    }
    return best;
  }

  private findNearestVisibleTarget(bot: BotEntity): TargetActor | null {
    let best: TargetActor | null = null;
    let bestDist = Infinity;
    const pTeam = this.getPlayerTeam();

    if (this.playerAlive && this.isBotHostileToActor(bot, 'player', pTeam)) {
      const d = bot.pos.distanceTo(this.playerPos);
      if (d < 54 && this.checkActorLos(bot.pos, this.playerPos)) {
        bestDist = d;
        best = {
          kind: 'player',
          pos: this.playerPos,
          team: pTeam,
        };
      }
    }

    for (let i = 0; i < this.bots.length; i++) {
      const other = this.bots[i];
      if (other.id === bot.id || other.state !== 'alive') continue;
      if (!this.isBotHostileToActor(bot, 'bot', other.team, other)) continue;
      const d = bot.pos.distanceTo(other.pos);
      if (d < bestDist && d < 54 && this.checkActorLos(bot.pos, other.pos)) {
        bestDist = d;
        best = { kind: 'bot', bot: other, pos: other.pos, team: other.team };
      }
    }
    return best;
  }

  private checkActorLos(fromPos: THREE.Vector3, toPos: THREE.Vector3): boolean {
    return !this.arena.checkLineOfSightBlocked(
      fromPos.x,
      fromPos.y + 1.45,
      fromPos.z,
      toPos.x,
      toPos.y + 1.35,
      toPos.z
    );
  }

  private fireBotWeapon(bot: BotEntity, target: TargetActor, accuracy: number): void {
    const isSecondary = bot.activeSlot === 'secondary';
    if (isSecondary) {
      if (bot.secondaryMag <= 0) {
        bot.reloadTimer = 1.45;
        bot.burstRemaining = 0;
        bot.rig.triggerReloadAnim();
        return;
      }
      bot.secondaryMag -= 1;
      if (bot.secondaryMag <= 0 && bot.mag <= 0) {
        bot.reloadTimer = 1.45;
        bot.burstRemaining = 0;
        bot.rig.triggerReloadAnim();
      }
    } else {
      if (bot.mag <= 0) {
        if (bot.secondaryMag > 0 && bot.pos.distanceTo(target.pos) < 24) {
          bot.activeSlot = 'secondary';
          bot.rig.setActiveWeaponSlot('secondary');
          this.fireBotWeapon(bot, target, accuracy);
          return;
        }
        bot.reloadTimer = 1.5;
        bot.burstRemaining = 0;
        bot.rig.triggerReloadAnim();
        return;
      }
      bot.mag -= 1;
      if (bot.mag <= 0 && bot.secondaryMag <= 0) {
        bot.reloadTimer = 1.5;
        bot.burstRemaining = 0;
        bot.rig.triggerReloadAnim();
      }
    }

    bot.rig.getActiveMuzzleWorldPosition(_vecB);
    _vecC.set(target.pos.x, target.pos.y + 1.25, target.pos.z);
    _rayDir.subVectors(_vecC, _vecB);
    const dist = _rayDir.length();
    if (dist < 0.01) return;
    _rayDir.divideScalar(dist);

    // Friendly Line-of-Fire Guard: allied bots avoid shooting through the player
    if (isTeamGameMode(this.mode) && bot.team === this.getPlayerTeam() && this.playerAlive && target.kind === 'bot') {
      _vecA.subVectors(this.playerPos, bot.pos);
      const pDist = _vecA.length();
      if (pDist < dist && pDist > 0.5) {
        _vecA.divideScalar(pDist);
        if (_vecA.dot(_rayDir) > 0.94) {
          return;
        }
      }
    }

    bot.rig.triggerFireAnim();

    const baseSpread = isSecondary
      ? 0.044
      : bot.archetype === 'juggernaut'
      ? 0.028
      : bot.archetype === 'rusher'
      ? 0.068
      : 0.052;
    const crouchAccuracyMult = bot.crouchTimer > 0 ? 0.72 : bot.slideTimer > 0 ? 1.15 : 1.0;
    const spread = (baseSpread * crouchAccuracyMult) / Math.max(0.4, accuracy);
    _rayDir.x += (Math.random() - 0.5) * spread;
    _rayDir.y += (Math.random() - 0.5) * spread * 0.65;
    _rayDir.z += (Math.random() - 0.5) * spread;
    _rayDir.normalize();

    const distToPlayer = bot.pos.distanceTo(this.playerPos);
    if (distToPlayer < 52) {
      this.audio.playBotShot(distToPlayer);
    }

    // Check wall occlusion first
    this.raycaster.set(_vecB, _rayDir);
    this.raycaster.near = 0.2;
    this.raycaster.far = 75;
    const wallHits = this.raycaster.intersectObjects(this.arena.raycastMeshes, false);
    const wallDist = wallHits.length > 0 ? wallHits[0].distance : 75;

    let hitPoint: THREE.Vector3 | null = null;
    const weaponLabel = isSecondary ? 'USP-45' : bot.weaponLabel;
    const weaponTypeId: WeaponId = isSecondary ? 'pistol' : bot.weaponKind;
    const tracerColor = isSecondary
      ? 0xfef08a
      : bot.archetype === 'juggernaut'
      ? 0x22d3ee
      : bot.archetype === 'rusher'
      ? 0x38bdf8
      : bot.team === 'ct'
      ? 0x60a5fa
      : 0xf97316;

    if (target.kind === 'player' && this.playerAlive && dist < wallDist) {
      const dot = _vecA.subVectors(_vecC, _vecB).dot(_rayDir);
      if (dot > 0) {
        const closest = _vecB.clone().addScaledVector(_rayDir, dot);
        const off = closest.distanceTo(_vecC);
        if (off < 0.55) {
          hitPoint = closest;
          const dmg = isSecondary
            ? 14
            : bot.archetype === 'juggernaut'
            ? 22
            : bot.archetype === 'rusher'
            ? 10
            : 13;
          this.applyPlayerDamage(
            dmg,
            bot.pos,
            bot.name,
            bot.team,
            weaponLabel,
            bot,
            weaponTypeId
          );
        }
      }
    } else if (target.kind === 'bot' && target.bot && target.bot.state === 'alive' && dist < wallDist) {
      const targetBot = target.bot;
      const botHits = this.raycaster.intersectObjects(targetBot.rig.hitMeshes, false);
      if (botHits.length > 0 && botHits[0].distance < wallDist) {
        const h = botHits[0];
        hitPoint = h.point;
        const isHead = h.object.userData.hitZone === 'head';
        const baseDmg = isSecondary ? 22 : bot.archetype === 'juggernaut' ? 48 : 19;
        const dmg = Math.round(baseDmg * (isHead ? 1.8 : 1));
        this.damageBot(
          targetBot,
          dmg,
          isHead,
          bot.name,
          bot.team,
          weaponLabel,
          false,
          bot,
          false,
          weaponTypeId,
          bot.pos,
          false
        );
        this.particles.spawnImpactSparks(h.point, _up, isHead ? 0xfbbf24 : 0x38bdf8, 5, 0.8);
      }
    }

    if (!hitPoint) {
      if (wallHits.length > 0) {
        hitPoint = wallHits[0].point;
        this.particles.spawnImpactSparks(hitPoint, _up, 0xfde68a, 4, 0.65);
      } else {
        hitPoint = _vecB.clone().addScaledVector(_rayDir, 60);
      }
    }

    this.particles.spawnTracer(
      _vecB,
      hitPoint,
      tracerColor,
      isSecondary ? 0.65 : bot.archetype === 'juggernaut' ? 1.5 : 0.85,
      0.08
    );
  }

  private tryStartSlide(forceMinSpeed = false): boolean {
    if (!this.isGrounded || this.slideTimer > 0 || this.slideCooldown > 0) return false;
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed < (forceMinSpeed ? 2.2 : 4.2)) return false;

    if (horizSpeed >= 2.2) {
      this.slideDir.set(this.playerVel.x, 0, this.playerVel.z).normalize();
    } else {
      this.slideDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    }
    this.crouchToggle = false;
    this.slideTimer = 0.54;
    this.slideCooldown = 0.85;
    this.slideDustTimer = 0;
    this.particles.spawnSlideDust(this.playerPos, this.slideDir, 5);
    this.audio.playSlide();
    return true;
  }

  private tryMeleeStrike(usingMeleeSlot = false): void {
    if (this.playerRagdoll.active) return;
    if (!usingMeleeSlot && (this.meleeCooldown > 0 || this.isReloading)) return;
    if (!usingMeleeSlot) this.meleeCooldown = 0.55;

    const meleeId = usingMeleeSlot && isMeleeWeapon(this.activeWeapon)
      ? this.activeWeapon
      : this.loadout.melee;
    const meleeSpec = WEAPON_SPECS[meleeId];
    const isPan = meleeId === 'pan';
    const hasCleave = meleeId === 'knife' || meleeId === 'axe' || isPan;

    this.localMeleeAnimTimer = 0.36;
    this.viewmodel.triggerMelee();
    if (this.activeVehicleId !== null && this.activeVehicleSeat > 0) {
      this.playerVehicleRig?.triggerMeleeAnim();
    }
    this.audio.playMelee();
    this.shakeIntensity = Math.max(this.shakeIntensity, isPan ? 0.032 : 0.022);

    _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    // Melee Micro-Lunge toward close-range enemy inside crosshair cone
    if (usingMeleeSlot && this.isGrounded) {
      let bestDist = 3.9;
      let lungeTarget = false;
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (b.state !== 'alive' || !this.isEnemyBot(b)) continue;
        _vecA.set(b.pos.x, b.pos.y + 1.15, b.pos.z).sub(this.camera.position);
        const dist = _vecA.length();
        if (dist >= 1.4 && dist <= bestDist) {
          _vecA.divideScalar(dist);
          if (_vecA.dot(_rayDir) > 0.86 && this.checkActorLos(this.playerPos, b.pos)) {
            bestDist = dist;
            lungeTarget = true;
          }
        }
      }
      if (lungeTarget) {
        _vecA.set(_rayDir.x, 0, _rayDir.z);
        if (_vecA.lengthSq() > 0.001) {
          _vecA.normalize();
          this.playerVel.x += _vecA.x * 7.5;
          this.playerVel.z += _vecA.z * 7.5;
        }
      }
    }

    if (usingMeleeSlot && hasCleave) {
      _right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      _vecB.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.particles.spawnSlashArc(
        this.camera.position,
        _rayDir,
        _right,
        _vecB,
        this.viewmodel.getMeleeCombo()
      );
    }

    this.raycaster.set(this.camera.position, _rayDir);
    this.raycaster.near = 0.1;
    const reach = meleeSpec.reach ?? 2.85;
    this.raycaster.far = usingMeleeSlot ? reach : Math.min(reach, 2.9);

    const targets: THREE.Object3D[] = [...this.arena.raycastMeshes];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state === 'alive' && this.isEnemyBot(b)) {
        targets.push(...b.rig.hitMeshes);
      }
    }
    if (this.isMultiplayer) {
      this.remotePlayers.forEach((rp) => {
        if (rp.alive && this.isEnemyRemotePlayer(rp)) {
          targets.push(...rp.rig.hitMeshes);
        }
      });
    }

    let hitAnyBot = false;
    let hitSurface = false;
    let bestHitType: 'none' | 'body' | 'head' | 'kill' = 'none';
    const hitBotIds = new Set<number>();

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const ud = hit.object.userData;
      if (ud && typeof ud.remoteClientId === 'string') {
        const rp = this.remotePlayers.get(ud.remoteClientId);
        if (rp && rp.alive && this.isEnemyRemotePlayer(rp)) {
          hitAnyBot = true;
          const isHead = ud.hitZone === 'head';
          const baseDmg = usingMeleeSlot ? meleeSpec.damage : Math.round(meleeSpec.damage * 0.85);
          const dmg = Math.round(baseDmg * (isHead ? meleeSpec.headshotMult : 1));
          rp.rig.applyHitImpulse(isHead);
          this.mpSession?.send({
            type: 'hit_player',
            targetId: rp.clientId,
            weapon: meleeId,
            damage: dmg,
            isHeadshot: isHead,
          });
          this.particles.spawnImpactSparks(
            hit.point,
            _up,
            isHead || isPan ? 0xfbbf24 : meleeSpec.tracerColor,
            10,
            1.15
          );
          bestHitType = isHead ? 'head' : 'body';
        }
      } else if (ud && typeof ud.botId === 'number') {
        const bot = this.bots.find((b) => b.id === ud.botId && b.state === 'alive');
        if (bot && this.isEnemyBot(bot)) {
          hitAnyBot = true;
          hitBotIds.add(bot.id);
          const isHead = ud.hitZone === 'head';
          const baseDmg = usingMeleeSlot ? meleeSpec.damage : Math.round(meleeSpec.damage * 0.85);
          const dmg = Math.round(baseDmg * (isHead ? meleeSpec.headshotMult : 1));
          const killed = this.damageBot(
            bot,
            dmg,
            isHead,
            'Tú',
            this.getPlayerTeam(),
            meleeSpec.shortName,
            true,
            undefined,
            isPan || meleeId === 'axe',
            meleeId,
            this.playerPos,
            false
          );
          const kb = meleeSpec.knockback ?? 1.2;
          bot.pos.addScaledVector(_rayDir, kb);
          this.arena.resolveHorizontalCollision(bot.pos, 0.55 * bot.rig.scaleFactor, bot.pos.y);
          this.particles.spawnImpactSparks(
            hit.point,
            _up,
            isHead || isPan ? 0xfbbf24 : meleeSpec.tracerColor,
            10,
            1.15
          );
          bestHitType = killed ? 'kill' : isHead ? 'head' : 'body';
        }
      } else if (ud && typeof ud.jewelryCaseId === 'number') {
        hitSurface = true;
        this.breakJewelryCase(ud.jewelryCaseId, hit.point);
        this.audio.playBulletImpact('glass', hit.distance);
      } else if (ud && typeof ud.breakableWindowId === 'number') {
        hitSurface = true;
        this.breakWindowAt(ud.breakableWindowId, hit.point, hit.distance);
      } else if (ud && typeof ud.destructiblePropId === 'number') {
        hitSurface = true;
        this.damageDestructibleProp(
          ud.destructiblePropId,
          Math.max(45, meleeSpec.damage),
          hit.point,
          _rayDir,
          hit.distance
        );
      } else {
        hitSurface = true;
        this.particles.spawnImpactSparks(hit.point, _up, 0xfde68a, 7, 0.9);
      }
    }

    // Cleave Cone for Katana, Tactical Axe & Frying Pan
    if (usingMeleeSlot && hasCleave) {
      for (let i = 0; i < this.bots.length; i++) {
        const bot = this.bots[i];
        if (bot.state !== 'alive' || !this.isEnemyBot(bot) || hitBotIds.has(bot.id)) continue;
        _vecA.set(bot.pos.x, bot.pos.y + 1.15, bot.pos.z).sub(this.camera.position);
        const dist = _vecA.length();
        if (dist <= reach * 0.95 && dist > 0.1) {
          _vecA.divideScalar(dist);
          if (_vecA.dot(_rayDir) > 0.72 && this.checkActorLos(this.playerPos, bot.pos)) {
            hitAnyBot = true;
            const killed = this.damageBot(
              bot,
              meleeSpec.damage,
              false,
              'Tú',
              this.getPlayerTeam(),
              meleeSpec.shortName,
              true,
              undefined,
              isPan,
              meleeId,
              this.playerPos,
              false
            );
            bot.pos.addScaledVector(_vecA, meleeSpec.knockback ?? 1.2);
            this.arena.resolveHorizontalCollision(bot.pos, 0.55 * bot.rig.scaleFactor, bot.pos.y);
            _vecB.copy(bot.pos).addScaledVector(_up, 1.1);
            this.particles.spawnImpactSparks(_vecB, _up, meleeSpec.tracerColor, 8, 1.0);
            if (killed) bestHitType = 'kill';
            else if (bestHitType === 'none') bestHitType = 'body';
          }
        }
      }
    }

    if (isPan && (hitAnyBot || hitSurface)) {
      this.audio.playPanClang(false);
    }

    if (hitAnyBot) {
      this.hitMarkerType = bestHitType;
      this.hitMarkerTimer = 0.2;
      this.audio.playHitMarker(bestHitType !== 'body', bestHitType === 'kill');
      this.hitstopTimer = isPan ? 0.055 : 0.04;
      this.triggerPlayerWanted('Agresión en la ciudad');
    }
  }

  // --- Loop & Software-WebGL Pacing ---

  private tick = () => {
    if (this.disposed || this.renderingSuspended) return;

    const nowMs = performance.now();
    const rawDt = this.lastFrameAt > 0 ? Math.max(0, (nowMs - this.lastFrameAt) / 1000) : 0;
    this.lastFrameAt = nowMs;
    this.elapsedSinceStart += rawDt;
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.elapsedSinceStart;

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt, elapsed);
    } else if (this.phase === 'team_select') {
      this.updateTeamSelectCamera(dt, elapsed);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt, elapsed);
    }

    this.frameCounter = (this.frameCounter + 1) & 0x3fffffff;

    const baseCullDist =
      this.viewDistanceOverride ??
      (this.arena.arenaBounds >= 100 ? (this.isLowSpecMobile ? 168 : 210) : 165);
    const activeFogFar =
      this.scene.fog && (this.scene.fog as THREE.Fog).isFog
        ? (this.scene.fog as THREE.Fog).far + 24
        : baseCullDist;
    const cullDist = Math.min(baseCullDist, activeFogFar);
    this.arena.updateFrustumCulling(this.camera, cullDist);

    // Frustum + distance cull bots, remote players, and vehicles right before draw (zero pop!)
    const botCullDist = Math.min(cullDist, this.isLowSpecMobile ? 128 : 168);
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.ridingVehicleId !== null || b.dismountVehicleId !== null) {
        if (!b.rig.group.visible) b.rig.group.visible = true;
        continue;
      }
      const vis = this.arena.isSphereVisible(b.pos.x, b.pos.y + 1.0, b.pos.z, 2.4, botCullDist);
      if (b.rig.group.visible !== vis) b.rig.group.visible = vis;
    }
    if (this.isMultiplayer && this.remotePlayers.size > 0) {
      this.remotePlayers.forEach((rp) => {
        if (rp.mountedVehicleId !== null) {
          if (!rp.rig.group.visible) rp.rig.group.visible = true;
          return;
        }
        const vis = this.arena.isSphereVisible(rp.pos.x, rp.pos.y + 1.0, rp.pos.z, 2.4, botCullDist);
        if (rp.rig.group.visible !== vis) rp.rig.group.visible = vis;
      });
    }
    const vehCullDist = Math.min(cullDist + 16, this.isLowSpecMobile ? 165 : 215);
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.occupiedByPlayer) {
        if (!v.group.visible) v.group.visible = true;
        continue;
      }
      const spec = VEHICLE_SPECS[v.kind];
      const vis = this.arena.isSphereVisible(
        v.pos.x,
        v.pos.y + 1.2,
        v.pos.z,
        spec.radius + 3.2,
        vehCullDist
      );
      if (v.group.visible !== vis) v.group.visible = vis;
    }

    // Keep sky dome & celestial bodies locked to exact camera position right before draw
    this.celestialGroup.position.copy(this.camera.position);

    this.shadowFrameCounter = (this.shadowFrameCounter + 1) % 5;
    if (this.shadowsEnabled && this.shadowFrameCounter === 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);

    this.hudSyncTimer += rawDt;
    const hudInterval = this.isLowSpecMobile ? 0.12 : 0.09;
    if (this.hudSyncTimer >= hudInterval) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed || this.renderingSuspended) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  // --- Vehicles, Police Aircraft & Open-World Heist Spots ---

  private ensurePlayerVehicleRig(): CharacterRig {
    const team = this.getPlayerTeam();
    if (!this.playerVehicleRig || this.playerVehicleRigTeam !== team) {
      if (this.playerVehicleRig) {
        this.playerVehicleRig.group.removeFromParent();
        this.playerVehicleRig.dispose();
      }
      this.playerVehicleRigTeam = team;
      this.playerVehicleRig = new CharacterRig(
        -999,
        'trooper',
        team,
        this.textures,
        this.shadowsEnabled,
        this.cosmetics
      );
      if (team === 't') {
        this.playerVehicleRig.setCriminalPhase('robber');
      }
      this.playerVehicleRig.group.visible = false;
    } else {
      this.playerVehicleRig.setCosmetics(this.cosmetics);
    }
    return this.playerVehicleRig;
  }

  private clearVehicles(): void {
    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.removeFromParent();
      this.playerVehicleRig.group.visible = false;
    }
    this.vehicleTransition.active = false;
    this.vehicleTransition.vehicleId = null;
    for (let i = 0; i < this.vehicles.length; i++) {
      this.scene.remove(this.vehicles[i].group);
    }
    this.vehicles = [];
    this.vehicleGeometries.forEach((g) => g.dispose());
    this.vehicleGeometries = [];
    this.vehicleMaterials.forEach((m) => m.dispose());
    this.vehicleMaterials = [];
    this.activeVehicleId = null;
    this.activeVehicleSeat = 0;
    this.nearbyVehicleId = null;
  }

  private spawnArenaVehicles(): void {
    this.clearVehicles();
    if (!this.arena.vehicleSpawns.length) return;
    for (let i = 0; i < this.arena.vehicleSpawns.length; i++) {
      const def = this.arena.vehicleSpawns[i];
      const groundY = this.arena.groundHeightAt(def.x, def.z, 6);
      const ent = buildVehicleEntity(
        this.nextVehicleId++,
        def,
        groundY,
        this.shadowsEnabled,
        this.vehicleGeometries,
        this.vehicleMaterials
      );
      this.scene.add(ent.group);
      this.vehicles.push(ent);
    }
  }

  private getVehicleOccupiedCount(v: VehicleEntity): number {
    let count = 0;
    for (let i = 0; i < v.seatOccupants.length; i++) {
      if (v.seatOccupants[i] !== null) count++;
    }
    if (count === 0 && (v.occupiedByPlayer || v.occupiedByBotId !== null || this.remoteDriverVehicleIdMap.has(v.id))) {
      count = 1;
    }
    return count;
  }

  private getVehicleDriverTeam(v: VehicleEntity): TeamId | null {
    if (v.occupiedByPlayer) return this.getPlayerTeam();
    if (v.occupiedByBotId !== null) {
      const driverBot = this.bots.find((b) => b.id === v.occupiedByBotId && b.state === 'alive');
      if (driverBot) return driverBot.team;
    }
    const remoteDriverId = this.remoteDriverVehicleIdMap.get(v.id);
    if (remoteDriverId) {
      const rp = this.remotePlayers.get(remoteDriverId);
      if (rp && rp.alive) return rp.team;
    }
    return null;
  }

  private findFreeSeatInVehicle(v: VehicleEntity, allowDriver: boolean): number {
    const startIdx = allowDriver ? 0 : 1;
    for (let i = startIdx; i < v.seatOccupants.length; i++) {
      if (i === 0) {
        if (
          v.seatOccupants[0] === null &&
          !v.occupiedByPlayer &&
          v.occupiedByBotId === null &&
          !this.remoteDriverVehicleIdMap.has(v.id)
        ) {
          return 0;
        }
      } else if (v.seatOccupants[i] === null) {
        return i;
      }
    }
    return -1;
  }

  private assignVehicleSeat(
    v: VehicleEntity,
    seatIndex: number,
    kind: 'player' | 'bot' | 'remote',
    id: string | number
  ): void {
    for (let i = 0; i < v.seatOccupants.length; i++) {
      const occ = v.seatOccupants[i];
      if (occ && occ.kind === kind && occ.id === id) {
        v.seatOccupants[i] = null;
      }
    }
    if (seatIndex >= 0 && seatIndex < v.seatOccupants.length) {
      v.seatOccupants[seatIndex] = { kind, id };
    }
  }

  private releaseVehicleSeat(
    v: VehicleEntity | undefined,
    kind: 'player' | 'bot' | 'remote',
    id: string | number
  ): void {
    if (!v) return;
    for (let i = 0; i < v.seatOccupants.length; i++) {
      const occ = v.seatOccupants[i];
      if (occ && occ.kind === kind && occ.id === id) {
        v.seatOccupants[i] = null;
      }
    }
  }

  private switchPlayerToDriverSeat(v: VehicleEntity): void {
    if (this.activeVehicleId !== v.id || this.activeVehicleSeat === 0) return;
    const spec = VEHICLE_SPECS[v.kind];
    const playerKey = this.localClientId || 'local';
    this.assignVehicleSeat(v, 0, 'player', playerKey);
    this.activeVehicleSeat = 0;
    v.occupiedByPlayer = true;
    v.resting = false;
    v.mountProgress = 1;
    v.mountTarget = 1;
    if (spec.isAircraft) v.engineOn = true;

    this.viewmodel.root.visible = false;
    const rig = this.ensurePlayerVehicleRig();
    rig.group.removeFromParent();
    rig.group.position.set(0, 0, 0);
    rig.group.rotation.set(0, 0, 0);
    rig.group.visible = true;
    v.riderMount.add(rig.group);

    this.chaseCamPos.copy(this.camera.position);
    this.chaseCamLook.copy(v.pos);
    if (this.isMultiplayer && this.mpSession) {
      this.mpSession.send({
        type: 'vehicle_enter',
        vehicleId: v.id,
        seatIndex: 0,
        kind: v.kind,
        x: Number(v.pos.x.toFixed(2)),
        y: Number(v.pos.y.toFixed(2)),
        z: Number(v.pos.z.toFixed(2)),
        yaw: Number(v.yaw.toFixed(3)),
      });
    }
    this.audio.playSwitchWeapon();
    this.emitHud();
  }

  private enterVehicle(v: VehicleEntity): void {
    if (v.destroyed || !this.playerAlive || this.vehicleTransition.active || this.playerRagdoll.active) return;

    const assignedSeat = this.findFreeSeatInVehicle(v, true);
    if (assignedSeat < 0) {
      this.roundBanner = 'VEHÍCULO LLENO';
      this.roundSubBanner = `Todos los asientos están ocupados (${v.seatOccupants.length}/${v.seatOccupants.length})`;
      this.roundBannerTimer = 2.0;
      this.emitHud();
      return;
    }

    const spec = VEHICLE_SPECS[v.kind];
    const isDriver = assignedSeat === 0;
    const playerKey = this.localClientId || 'local';
    this.assignVehicleSeat(v, assignedSeat, 'player', playerKey);

    // Determine which side of the vehicle the player is approaching from
    _vecA.subVectors(this.playerPos, v.pos);
    const rightDot = _vecA.x * Math.cos(v.yaw) - _vecA.z * Math.sin(v.yaw);
    const side: -1 | 1 = isDriver ? (rightDot >= 0 ? 1 : -1) : v.seatSides[assignedSeat] ?? -1;

    this.activeVehicleId = v.id;
    this.activeVehicleSeat = assignedSeat;
    this.virtualThrottle = 0;
    v.resting = false;

    if (isDriver) {
      if (spec.isAircraft) v.engineOn = true;
      v.occupiedByPlayer = true;
      v.latSpeed = 0;
      v.camOrbitYaw = 0;
      v.camOrbitPitch = 0;
      v.camIdleTimer = 0;
      v.boardingSide = side;
      v.mountProgress = 0;
      v.mountTarget = 1;
      v.suspensionDip = 0;
      v.suspensionVel = 0;
    }

    if (this.isMultiplayer && this.mpSession) {
      this.mpSession.send({
        type: 'vehicle_enter',
        vehicleId: v.id,
        seatIndex: assignedSeat,
        kind: v.kind,
        x: Number(v.pos.x.toFixed(2)),
        y: Number(v.pos.y.toFixed(2)),
        z: Number(v.pos.z.toFixed(2)),
        yaw: Number(v.yaw.toFixed(3)),
      });
    }

    this.crouchToggle = false;
    this.slideTimer = 0;

    if (isDriver) {
      this.isReloading = false;
      this.grenadeEquipped = false;
      this.c4Equipped = false;
      this.viewmodel.root.visible = false;

      const rig = this.ensurePlayerVehicleRig();
      rig.group.removeFromParent();
      rig.group.position.set(0, 0, 0);
      rig.group.rotation.set(0, 0, 0);
      rig.group.visible = true;
      v.riderMount.add(rig.group);

      this.vehicleTransition.active = true;
      this.vehicleTransition.mode = 'entering';
      this.vehicleTransition.vehicleId = v.id;
      this.vehicleTransition.progress = 0;
      this.vehicleTransition.duration = spec.isPlane ? 0.72 : spec.isMoto ? 0.56 : 0.34;
      this.vehicleTransition.side = side;
      this.vehicleTransition.startCamPos.copy(this.camera.position);
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.vehicleTransition.startCamLook.copy(this.camera.position).addScaledVector(_rayDir, 6);

      this.chaseCamPos.copy(this.camera.position);
      this.chaseCamLook.copy(this.vehicleTransition.startCamLook);

      this.playerPos.copy(v.pos);
      this.yaw = v.yaw;
      this.pitch = -0.1;
    } else {
      // PASSENGER SEAT (1, 2, or 3): Smooth 3rd-person over-the-shoulder & drive-by camera with full animated rig!
      this.viewmodel.setWeapon(this.activeWeapon);
      this.viewmodel.root.visible = false;
      this.vehicleTransition.active = false;
      const seatMount = v.seatMounts[assignedSeat] ?? v.riderMount;
      const rig = this.ensurePlayerVehicleRig();
      rig.group.removeFromParent();
      rig.group.position.set(0, 0, 0);
      rig.group.rotation.set(0, 0, 0);
      rig.group.visible = true;
      rig.setActiveWeaponSlot(
        isMeleeWeapon(this.activeWeapon)
          ? 'melee'
          : this.activeWeapon === this.loadout.secondary
          ? 'secondary'
          : 'primary'
      );
      seatMount.add(rig.group);

      seatMount.getWorldPosition(this.playerPos);
      this.chaseCamPos.copy(this.camera.position);
      this.chaseCamLook.copy(this.playerPos);
      this.yaw = v.yaw + Math.PI;
      this.pitch = -0.08;
      this.roundBanner = `ASIENTO PASAJERO #${assignedSeat + 1}`;
      this.roundSubBanner = 'Cámara 3ª persona · Apunta para sacar el cuerpo · [F] Bajar';
      this.roundBannerTimer = 2.2;
    }

    if (
      isDriver &&
      this.mode === 'ciudad' &&
      this.getPlayerTeam() === 't' &&
      (v.kind === 'police_car' ||
        v.kind === 'swat_van' ||
        v.kind === 'police_heli' ||
        v.kind === 'police_plane')
    ) {
      this.triggerPlayerWanted('¡Robaste un vehículo policial!');
    }

    this.audio.playSwitchWeapon();
    this.emitHud();
  }

  private computeVehicleExitSpot(v: VehicleEntity, side: -1 | 1, out: THREE.Vector3): void {
    const spec = VEHICLE_SPECS[v.kind];
    const sideX = Math.cos(v.yaw) * side;
    const sideZ = -Math.sin(v.yaw) * side;
    const limit = Math.max(20, this.arena.arenaBounds - 2);
    out.set(
      THREE.MathUtils.clamp(v.pos.x + sideX * (spec.radius + 1.25), -limit, limit),
      v.pos.y + 0.3,
      THREE.MathUtils.clamp(v.pos.z + sideZ * (spec.radius + 1.25), -limit, limit)
    );
    this.arena.resolveHorizontalCollision(out, 0.55, out.y);
    const gY = this.arena.groundHeightAt(out.x, out.z, out.y);
    if (out.y - gY < 1.8) {
      out.y = gY;
    }
  }

  private finishVehicleExit(v: VehicleEntity | undefined, forced: boolean): void {
    const prevSeat = this.activeVehicleSeat;
    const hadVehicle = this.activeVehicleId !== null || Boolean(v?.occupiedByPlayer);
    this.activeVehicleId = null;
    this.activeVehicleSeat = 0;
    this.virtualThrottle = 0;
    this.vehicleTransition.active = false;
    this.vehicleTransition.vehicleId = null;

    if (hadVehicle && this.isMultiplayer && this.mpSession) {
      this.mpSession.send({ type: 'vehicle_exit' });
    }

    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.visible = false;
      this.playerVehicleRig.group.removeFromParent();
    }

    if (v) {
      this.releaseVehicleSeat(v, 'player', this.localClientId || 'local');
      if (prevSeat === 0) {
        v.occupiedByPlayer = false;
        v.mountTarget = 0;
        v.mountProgress = 0;
      }
      v.resting = false;
      const exitSide: -1 | 1 = prevSeat > 0 ? v.seatSides[prevSeat] ?? -1 : v.boardingSide || 1;
      if (forced || prevSeat > 0 || !this.vehicleTransition.exitPos.lengthSq()) {
        this.computeVehicleExitSpot(v, exitSide, this.playerPos);
      } else {
        this.playerPos.copy(this.vehicleTransition.exitPos);
      }
      const gY = this.arena.groundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.playerPos.y - gY < 1.8) {
        this.playerPos.y = gY;
        this.isGrounded = true;
        this.playerVel.set(0, 0, 0);
      } else {
        this.isGrounded = false;
        this.playerVel.set(v.vel.x * 0.25, 1.5, v.vel.z * 0.25);
      }
      if (prevSeat === 0) {
        this.yaw = v.yaw + Math.PI;
      }
    }
    this.pitch = 0;
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();
    this.viewmodel.setWeapon(this.activeWeapon);
    this.viewmodel.root.visible = !forced && this.playerAlive;
    if (!forced) {
      this.audio.playSwitchWeapon();
    }
    this.emitHud();
  }

  private exitActiveVehicle(forced = false): void {
    const v = this.vehicles.find((item) => item.id === this.activeVehicleId);
    if (!v || forced || this.activeVehicleSeat > 0) {
      this.finishVehicleExit(v, forced);
      return;
    }
    if (this.vehicleTransition.active && this.vehicleTransition.mode === 'exiting') {
      return;
    }

    const spec = VEHICLE_SPECS[v.kind];
    this.computeVehicleExitSpot(v, v.boardingSide || 1, this.vehicleTransition.exitPos);
    this.vehicleTransition.exitYaw = v.yaw + Math.PI;

    if (spec.isMoto || spec.isPlane || !spec.isAircraft) {
      v.mountTarget = 0;
      this.vehicleTransition.active = true;
      this.vehicleTransition.mode = 'exiting';
      this.vehicleTransition.vehicleId = v.id;
      this.vehicleTransition.progress = 0;
      this.vehicleTransition.duration = spec.isPlane ? 0.56 : spec.isMoto ? 0.42 : 0.3;
      this.vehicleTransition.side = v.boardingSide || 1;
      this.vehicleTransition.startCamPos.copy(this.camera.position);
      this.vehicleTransition.startCamLook.copy(this.chaseCamLook);
      this.audio.playSwitchWeapon();
      return;
    }

    this.finishVehicleExit(v, false);
  }

  private refuelStationFor(pos: THREE.Vector3) {
    for (let i = 0; i < REFUEL_STATIONS.length; i++) {
      const s = REFUEL_STATIONS[i];
      if (Math.hypot(pos.x - s.x, pos.z - s.z) <= s.radius) return s;
    }
    return null;
  }

  /** Minijuego de encendido: mantener la llave, soltar dentro de la zona verde */
  private updateVehicleEngineControls(
    v: VehicleEntity,
    spec: VehicleSpec,
    dt: number
  ): void {
    if (v.destroyed) return;
    if (v.ignitionResultTimer > 0) v.ignitionResultTimer -= dt;
    const held = this.keys.has('KeyI') || this.virtualIgnition;

    if (v.engineOn) {
      v.ignitionCranking = false;
      v.ignitionNeedle = 1;
      const load = 0.3 + Math.min(1.4, Math.abs(v.forwardSpeed) / Math.max(1, spec.maxSpeed));
      const before = v.fuel;
      v.fuel = Math.max(0, v.fuel - spec.fuelBurn * load * dt);
      if (before > 0 && v.fuel <= 0) {
        v.engineOn = false;
        this.audio.playIgnitionFail();
        this.roundBanner = 'SE QUEDÓ SIN ENERGÍA';
        this.roundSubBanner =
          spec.fuelType === 'electric'
            ? 'Batería agotada · busca el cargador de la gasolinera'
            : 'Depósito vacío · reposta en una gasolinera';
        this.roundBannerTimer = 2.8;
        this.emitHud();
      }
      return;
    }

    if (held && v.fuel > 0.4 && v.ignitionResultTimer <= 0) {
      if (!v.ignitionCranking) {
        v.ignitionCranking = true;
        v.ignitionNeedle = 0;
        v.ignitionCrankTime = 0;
        v.ignitionLastResult = 'idle';
        this.audio.playIgnitionCrank();
      }
      v.ignitionCrankTime += dt;
      v.ignitionNeedle = (v.ignitionNeedle + dt * 1.55) % 1;
      const crankTicks = Math.floor(v.ignitionCrankTime / 0.22);
      if (crankTicks !== Math.floor((v.ignitionCrankTime - dt) / 0.22)) {
        this.audio.playIgnitionCrank();
      }
      v.suspensionDip = Math.sin(v.ignitionCrankTime * 42) * 0.012;
      if (v.ignitionCrankTime > 2.7) {
        v.ignitionCranking = false;
        v.ignitionLastResult = 'flooded';
        v.ignitionResultTimer = 1.7;
        this.audio.playIgnitionFail();
        this.particles.spawnSmokePuff(
          _vecC.set(v.pos.x, v.pos.y + 0.4, v.pos.z),
          true,
          3
        );
      }
    } else if (v.ignitionCranking) {
      v.ignitionCranking = false;
      if (v.fuel <= 0.4) {
        v.ignitionLastResult = 'no_fuel';
        v.ignitionResultTimer = 1.4;
        this.audio.playIgnitionFail();
      } else if (v.ignitionNeedle >= IGNITION_ZONE_START && v.ignitionNeedle <= IGNITION_ZONE_END) {
        v.engineOn = true;
        v.ignitionLastResult = 'success';
        v.ignitionResultTimer = 1.6;
        v.ignitionNeedle = 1;
        v.ignitionCrankTime = 0;
        v.suspensionDip = -0.05;
        this.audio.playIgnitionSuccess();
        this.particles.spawnSmokePuff(_vecC.set(v.pos.x, v.pos.y + 0.35, v.pos.z), true, 2);
      } else {
        v.ignitionLastResult = 'stall';
        v.ignitionResultTimer = 1.1;
        this.audio.playIgnitionFail();
      }
      this.emitHud();
    } else if (held && v.fuel <= 0.4 && v.ignitionResultTimer <= 0) {
      v.ignitionLastResult = 'no_fuel';
      v.ignitionResultTimer = 1.4;
      this.audio.playIgnitionFail();
    }
  }

  /** Repostar / cargar batería en los surtidores de las gasolineras */
  private updateVehicleRefuel(
    v: VehicleEntity,
    spec: VehicleSpec,
    dt: number
  ): void {
    v.charging = false;
    const station = this.refuelStationFor(v.pos);
    if (!station || !station.fuels.includes(spec.fuelType)) return;
    if (Math.abs(v.forwardSpeed) > 1.4) return;
    if (v.fuel >= spec.fuelCapacity - 0.05) return;
    if (!(this.keys.has('KeyG') || this.virtualRefuel)) return;

    v.charging = true;
    const rate = spec.fuelType === 'electric' ? 0.3 : 0.24;
    const before = v.fuel;
    v.fuel = Math.min(spec.fuelCapacity, v.fuel + spec.fuelCapacity * rate * dt);
    this.refuelPuffTimer -= dt;
    if (this.refuelPuffTimer <= 0) {
      this.refuelPuffTimer = 0.34;
      this.audio.playRefuelTick();
      this.particles.spawnSmokePuff(
        _vecC.set(
          v.pos.x - Math.sin(v.yaw) * 1.3,
          v.pos.y + 0.65,
          v.pos.z - Math.cos(v.yaw) * 1.3
        ),
        false,
        1
      );
    }
    if (v.fuel >= spec.fuelCapacity - 0.05 && before < spec.fuelCapacity - 0.05) {
      this.audio.playRefuelDone();
      this.roundBanner = spec.fuelType === 'electric' ? 'BATERÍA COMPLETA' : 'DEPÓSITO LLENO';
      this.roundSubBanner = station.name;
      this.roundBannerTimer = 2.2;
      this.emitHud();
    }
  }

  private updateActiveVehicleControl(dt: number): void {
    const v = this.vehicles.find((item) => item.id === this.activeVehicleId);
    if (!v || v.destroyed) {
      this.finishVehicleExit(v, true);
      return;
    }

    const spec = VEHICLE_SPECS[v.kind];

    // PASSENGER MODE (Seats 1, 2, 3): 3rd-person orbit & tactical over-the-shoulder drive-by camera!
    if (this.activeVehicleSeat > 0) {
      const seatIdx = Math.min(v.seatMounts.length - 1, Math.max(1, this.activeVehicleSeat));
      const seatMount = v.seatMounts[seatIdx] ?? v.riderMount;
      const seatSide: -1 | 1 = v.seatSides[seatIdx] ?? -1;
      const wSpec = WEAPON_SPECS[this.activeWeapon];
      const adsActive = this.isAds();
      const leaningOut =
        adsActive ||
        this.localFireAnimTimer > 0 ||
        this.mouseFireHeld ||
        this.grenadeThrowTimer > 0 ||
        this.localMeleeAnimTimer > 0;

      // Weapon cooldowns, reload, grenade release, medkit heal & shooting from window
      if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
      if (this.isReloading) {
        this.reloadTimer += dt;
        if (this.reloadTimer >= this.reloadDuration) {
          this.finishReload();
        }
      }
      if (this.grenadeThrowTimer > 0) {
        this.grenadeThrowTimer = Math.max(0, this.grenadeThrowTimer - dt);
        if (!this.grenadeThrowReleased && this.grenadeThrowTimer <= 0.16) {
          this.grenadeThrowReleased = true;
          this.spawnThrownGrenade();
        }
      }

      if (this.medkitEquipped && this.medkits > 0) {
        if (this.mouseFireHeld && (this.health < this.maxHealth || this.armor < this.maxArmor)) {
          const healZone = this.getMostDamagedZone();
          this.medkitHealProgress = Math.min(1, this.medkitHealProgress + dt / 2.1);
          this.viewmodel.setMedkitHealing(true, this.medkitHealProgress, healZone);
          if (this.medkitHealProgress >= 1) {
            this.medkits = Math.max(0, this.medkits - 1);
            this.medkitHealProgress = 0;
            this.health = Math.min(this.maxHealth, this.health + 50);
            this.armor = Math.min(this.maxArmor, this.armor + 35);
            this.audio.playPickup();
            this.medkitEquipped = false;
            this.viewmodel.setWeapon(this.preSpecialWeapon);
            this.activeWeapon = this.preSpecialWeapon;
            this.emitHud();
          }
        } else if (this.medkitHealProgress > 0) {
          this.medkitHealProgress = 0;
          this.viewmodel.setMedkitHealing(false, 0, 'left_arm');
        }
        this.mouseFireJustPressed = false;
      } else {
        const canAutoFire = !this.grenadeEquipped && !this.c4Equipped && wSpec.automatic;
        if (canAutoFire ? this.mouseFireHeld : this.mouseFireJustPressed) {
          this.tryFireWeapon(Math.abs(v.forwardSpeed) * 0.35);
        }
        this.mouseFireJustPressed = false;
      }

      this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 11, dt);
      this.recoilYawOffset = THREE.MathUtils.damp(this.recoilYawOffset, 0, 11, dt);
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);

      // Keep local player's 3rd-person character rig mounted on their exact passenger seat and animated live!
      const rig = this.ensurePlayerVehicleRig();
      if (rig.group.parent !== seatMount) {
        rig.group.removeFromParent();
        rig.group.position.set(0, 0, 0);
        rig.group.rotation.set(0, 0, 0);
        seatMount.add(rig.group);
      }
      rig.setActiveWeaponSlot(
        isMeleeWeapon(this.activeWeapon)
          ? 'melee'
          : this.activeWeapon === this.loadout.secondary
          ? 'secondary'
          : 'primary'
      );

      // Compute aim yaw relative to vehicle heading so torso, head & weapon track the crosshair smoothly
      const aimWorldYaw = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
      const aimYawOffset =
        THREE.MathUtils.euclideanModulo(aimWorldYaw - v.yaw + Math.PI, Math.PI * 2) - Math.PI;
      const steerNorm = THREE.MathUtils.clamp(v.steerAngle / 0.44, -1, 1);
      const spdRatio = THREE.MathUtils.clamp(Math.abs(v.forwardSpeed) / Math.max(8, spec.maxSpeed), 0, 1.2);
      const passState = spec.isMoto
        ? leaningOut
          ? ('moto_driveby' as const)
          : ('moto_passenger' as const)
        : leaningOut
        ? ('car_driveby' as const)
        : ('car_passenger' as const);
      rig.updateAnimation(dt, passState, spdRatio, this.pitch, 0, false, {
        progress: 1,
        steer: steerNorm,
        pitch: v.pitch,
        speedRatio: spdRatio,
        side: seatSide,
        seatIndex: seatIdx,
        aimYawOffset,
      });

      seatMount.getWorldPosition(_vecA);
      this.playerPos.set(_vecA.x, Math.max(0, _vecA.y - 0.5), _vecA.z);
      this.playerVel.copy(v.vel);

      const clampedPitch = THREE.MathUtils.clamp(
        this.pitch + this.recoilPitchOffset,
        -Math.PI * 0.4,
        Math.PI * 0.4
      );
      const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      const camYaw = this.yaw + this.recoilYawOffset;
      const scoped = this.isScopedNow();
      const sideX = Math.cos(v.yaw) * seatSide;
      const sideZ = -Math.sin(v.yaw) * seatSide;

      this.viewmodel.root.visible = false;

      if (scoped) {
        // Sniper scope overlay: eye-level unobstructed window lens view
        rig.group.visible = false;
        this.camera.position.set(
          _vecA.x + sideX * (spec.isMoto ? 0.16 : 0.62),
          _vecA.y + (spec.isMoto ? 1.18 : 0.98),
          _vecA.z + sideZ * (spec.isMoto ? 0.16 : 0.62)
        );
        this.chaseCamPos.copy(this.camera.position);
      } else {
        // Smooth 3rd-person orbit camera (pulls in over-the-shoulder when aiming/firing out the window!)
        rig.group.visible = true;
        const pivotX = _vecA.x + sideX * (spec.isMoto ? 0.08 : leaningOut ? 0.52 : 0.24);
        const pivotY = _vecA.y + (spec.isMoto ? 1.05 : leaningOut ? 0.96 : 0.92);
        const pivotZ = _vecA.z + sideZ * (spec.isMoto ? 0.08 : leaningOut ? 0.52 : 0.24);

        const cosP = Math.cos(clampedPitch);
        _forward.set(
          -Math.sin(camYaw) * cosP,
          Math.sin(clampedPitch),
          -Math.cos(camYaw) * cosP
        );
        _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));

        const targetDist = spec.isMoto
          ? adsActive
            ? 2.05
            : leaningOut
            ? 2.55
            : 3.65
          : adsActive
          ? 2.25
          : leaningOut
          ? 2.95
          : 4.55;
        const shoulderOffset = adsActive ? 0.66 : leaningOut ? 0.6 : 0.44;
        const liftOffset = adsActive ? 0.34 : leaningOut ? 0.52 : 0.92;

        _vecB.set(
          pivotX - _forward.x * targetDist + _right.x * shoulderOffset,
          pivotY - _forward.y * targetDist + liftOffset,
          pivotZ - _forward.z * targetDist + _right.z * shoulderOffset
        );

        // Wall & building collision pullback so the 3rd-person camera never clips inside structures
        const offX = _vecB.x - pivotX;
        const offZ = _vecB.z - pivotZ;
        const horizLen = Math.hypot(offX, offZ);
        if (horizLen > 0.25) {
          const hitDist = this.arena.raycastForwardObstacle(
            pivotX,
            pivotY,
            pivotZ,
            offX / horizLen,
            offZ / horizLen,
            horizLen + 0.45
          );
          if (hitDist > 0 && hitDist < horizLen + 0.4) {
            const frac = THREE.MathUtils.clamp((hitDist - 0.45) / horizLen, 0.25, 1);
            _vecB.x = pivotX + offX * frac;
            _vecB.z = pivotZ + offZ * frac;
            _vecB.y = THREE.MathUtils.lerp(pivotY + 0.25, _vecB.y, frac);
          }
        }

        // Keep camera cleanly above road/terrain surface
        const camFloor = this.arena.groundHeightAt(_vecB.x, _vecB.z, _vecB.y + 1.4) + 0.5;
        if (_vecB.y < camFloor) _vecB.y = camFloor;

        const smooth = 1 - Math.exp(-(adsActive ? 22 : 16) * dt);
        this.chaseCamPos.lerp(_vecB, smooth);
        this.camera.position.copy(this.chaseCamPos);
      }

      _euler.set(
        THREE.MathUtils.clamp(clampedPitch + shakeY, -Math.PI * 0.42, Math.PI * 0.42),
        camYaw + shakeX,
        leaningOut && !scoped ? -seatSide * 0.032 : 0,
        'YXZ'
      );
      this.camera.quaternion.setFromEuler(_euler);

      const targetFov = scoped
        ? wSpec.adsFov
        : adsActive
        ? Math.max(48, wSpec.adsFov + 8)
        : 78 + Math.min(8, Math.abs(v.forwardSpeed) * 0.16);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 13, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // Update animated boarding / dismounting transition
    const isExiting = this.vehicleTransition.active && this.vehicleTransition.mode === 'exiting';
    const isEntering = this.vehicleTransition.active && this.vehicleTransition.mode === 'entering';
    if (this.vehicleTransition.active) {
      const prevProg = this.vehicleTransition.progress;
      this.vehicleTransition.progress = Math.min(
        1,
        prevProg + dt / Math.max(0.15, this.vehicleTransition.duration)
      );
      if (isEntering) {
        v.mountProgress = this.vehicleTransition.progress;
        if (spec.isMoto && prevProg < 0.76 && this.vehicleTransition.progress >= 0.76) {
          v.suspensionDip = -0.13;
        }
        if (this.vehicleTransition.progress >= 1) {
          this.vehicleTransition.active = false;
          v.mountProgress = 1;
        }
      } else {
        v.mountProgress = 1 - this.vehicleTransition.progress;
        this.computeVehicleExitSpot(v, this.vehicleTransition.side, this.vehicleTransition.exitPos);
        if (this.vehicleTransition.progress >= 1) {
          this.finishVehicleExit(v, false);
          return;
        }
      }
    } else {
      v.mountProgress = 1;
    }

    const mountControlScale = isExiting ? 0 : isEntering ? Math.max(0.25, v.mountProgress) : 1;
    const { moveX: rawMoveX, moveZ: rawMoveZ } = this.getMoveAxes();
    const moveX = rawMoveX * mountControlScale;
    const moveZ = THREE.MathUtils.clamp(rawMoveZ + this.virtualThrottle, -1, 1) * mountControlScale;
    const ascend = !isExiting && (this.keys.has('Space') || this.virtualAscend);
    const descend =
      !isExiting &&
      (this.keys.has('KeyC') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight') ||
        this.virtualDescend);
    const boost =
      !isExiting &&
      (this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.virtualSprint ||
        (!spec.isAircraft && this.virtualDescend));

    if (spec.isHeli) {
      // Helicopter flight model: rebalanced realistic patrol speed & climb rate
      v.yaw -= moveX * spec.turnSpeed * dt;
      const targetSpd = moveZ * spec.maxSpeed * (boost ? 1.08 : 1.0);
      v.forwardSpeed = THREE.MathUtils.damp(v.forwardSpeed, targetSpd, 4.0, dt);
      v.pitch = THREE.MathUtils.damp(v.pitch, moveZ * 0.2, 5.5, dt);
      v.roll = THREE.MathUtils.damp(v.roll, -moveX * 0.24, 5.5, dt);

      const climbRate = (ascend ? 10.5 : 0) - (descend ? 9.5 : 0);
      const groundY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
      v.vel.y = THREE.MathUtils.damp(v.vel.y, climbRate, 5.5, dt);

      _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
      v.vel.x = _forward.x * v.forwardSpeed;
      v.vel.z = _forward.z * v.forwardSpeed;
      v.pos.addScaledVector(v.vel, dt);

      const flyLimit = this.arena.arenaBounds + 24;
      v.pos.x = THREE.MathUtils.clamp(v.pos.x, -flyLimit, flyLimit);
      v.pos.z = THREE.MathUtils.clamp(v.pos.z, -flyLimit, flyLimit);
      v.pos.y = THREE.MathUtils.clamp(v.pos.y, groundY, 62);
      if (v.pos.y <= groundY + 0.05) {
        v.pos.y = groundY;
        v.vel.y = Math.max(0, v.vel.y);
        v.pitch *= 0.7;
        v.roll *= 0.7;
      }
    } else if (spec.isPlane) {
      // Police Patrol Prop Plane: controllable realistic light-aircraft cruise
      const groundY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
      const onGround = v.pos.y <= groundY + 0.28;
      const minCruise = onGround ? 0 : 14;
      const targetSpd = isExiting
        ? onGround
          ? 0
          : Math.max(minCruise, v.forwardSpeed * 0.85)
        : moveZ > 0.1
        ? spec.maxSpeed * (boost ? 1.08 : 1.0)
        : moveZ < -0.1
        ? Math.max(onGround ? -7 : minCruise, v.forwardSpeed - spec.accel * dt)
        : onGround
        ? v.forwardSpeed * (1 - dt * 1.5)
        : Math.max(16, v.forwardSpeed);
      v.forwardSpeed = THREE.MathUtils.damp(v.forwardSpeed, targetSpd, moveZ > 0 ? 2.4 : 1.8, dt);

      v.yaw -= moveX * spec.turnSpeed * (onGround ? Math.min(1, Math.abs(v.forwardSpeed) / 10) : 1) * dt;
      v.roll = THREE.MathUtils.damp(v.roll, onGround ? 0 : -moveX * 0.52, 5.2, dt);
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, -moveX, 10, dt);

      let targetPitch = 0;
      if (ascend && Math.abs(v.forwardSpeed) > 13) targetPitch = -0.32;
      else if (descend && !onGround) targetPitch = 0.32;
      v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 5.2, dt);

      const vertSpeed = -Math.sin(v.pitch) * Math.max(0, v.forwardSpeed) * 0.55;
      _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
      v.vel.x = _forward.x * v.forwardSpeed;
      v.vel.z = _forward.z * v.forwardSpeed;
      v.vel.y = onGround && !ascend ? 0 : vertSpeed;

      v.pos.addScaledVector(v.vel, dt);
      const flyLimit = this.arena.arenaBounds + 36;
      if (Math.abs(v.pos.x) > flyLimit || Math.abs(v.pos.z) > flyLimit) {
        v.pos.x = THREE.MathUtils.clamp(v.pos.x, -flyLimit, flyLimit);
        v.pos.z = THREE.MathUtils.clamp(v.pos.z, -flyLimit, flyLimit);
        v.yaw += Math.PI * 0.65 * dt * 2.4;
      }
      const newGroundY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
      v.pos.y = THREE.MathUtils.clamp(v.pos.y, newGroundY, 68);
    } else {
      // Ground Vehicles: aceleración progresiva realista, freno, inercia y desgaste
      if (!isExiting) {
        this.updateVehicleEngineControls(v, spec, dt);
        this.updateVehicleRefuel(v, spec, dt);
      }
      const preGroundY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
      const onGroundNow = v.pos.y <= preGroundY + 0.22;
      const handbrake = ascend && !isExiting;
      const engineUsable = v.engineOn && v.fuel > 0.01 && !isExiting;
      const maxSpd = spec.maxSpeed * (boost && engineUsable ? 1.18 : 1.0);
      const accelBase = spec.accel * 0.42;

      if (!onGroundNow) {
        // En el aire conserva su impulso horizontal con mínima resistencia aerodinámica
        v.forwardSpeed = approach(v.forwardSpeed, 0, (0.14 + Math.abs(v.forwardSpeed) * 0.008) * dt);
      } else if (isExiting) {
        // El jugador se tira en marcha: el vehículo queda al ralentí y rueda por inercia
        v.forwardSpeed = approach(v.forwardSpeed, 0, 0.85 * dt);
      } else if (handbrake) {
        v.forwardSpeed = approach(v.forwardSpeed, 0, spec.brake * 1.35 * dt);
      } else if (!engineUsable) {
        const drag = 0.7 + Math.abs(v.forwardSpeed) * 0.04;
        v.forwardSpeed = approach(v.forwardSpeed, 0, drag * dt);
      } else if (moveZ > 0.05) {
        if (v.forwardSpeed < -0.3) {
          v.forwardSpeed = Math.min(0, v.forwardSpeed + spec.brake * dt);
        } else {
          const ratio = THREE.MathUtils.clamp(v.forwardSpeed / maxSpd, 0, 1);
          const a = accelBase * (1 - ratio * 0.72) * (0.55 + 0.45 * moveZ);
          v.forwardSpeed = Math.min(maxSpd, v.forwardSpeed + a * dt);
        }
      } else if (moveZ < -0.05) {
        if (v.forwardSpeed > 0.4) {
          v.forwardSpeed = Math.max(0, v.forwardSpeed - spec.brake * 0.9 * dt);
        } else {
          const revMax = maxSpd * 0.32;
          const ratio = THREE.MathUtils.clamp(Math.abs(v.forwardSpeed) / revMax, 0, 1);
          v.forwardSpeed = Math.max(
            -revMax,
            v.forwardSpeed - accelBase * 0.62 * (1 - ratio * 0.6) * dt
          );
        }
      } else {
        const drag = 0.55 + Math.abs(v.forwardSpeed) * 0.035;
        v.forwardSpeed = approach(v.forwardSpeed, 0, drag * dt);
      }

      const isDrifting = onGroundNow && handbrake && !isExiting && Math.abs(v.forwardSpeed) > 6.5;
      const steerTarget = -moveX * (isDrifting ? 0.56 : 0.44);
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerTarget, 12, dt);

      const turnSign = v.forwardSpeed >= -0.6 ? 1 : -1;
      const speedFactor = Math.min(1, Math.abs(v.forwardSpeed) / 5.5);
      const driftTurnMult = isDrifting ? 1.62 : 1.0;
      const airTurnScale = onGroundNow ? 1.0 : 0.16;
      v.yaw -= moveX * spec.turnSpeed * driftTurnMult * speedFactor * turnSign * airTurnScale * dt;

      if (isDrifting && Math.abs(moveX) > 0.15) {
        const targetLat = moveX * Math.min(18, Math.abs(v.forwardSpeed) * 0.42);
        v.latSpeed = THREE.MathUtils.damp(v.latSpeed, targetLat, 7.5, dt);
        if (Math.random() < 0.48) {
          _vecC.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
          this.particles.spawnSlideDust(v.pos, _vecC, 1);
        }
        this.audio.playTireScreech(THREE.MathUtils.clamp(Math.abs(v.latSpeed) / 10, 0.2, 0.95));
      } else {
        v.latSpeed = THREE.MathUtils.damp(v.latSpeed, 0, onGroundNow ? 8.8 : 1.8, dt);
      }

      if (onGroundNow && boost && Math.abs(v.forwardSpeed) > 12 && Math.random() < 0.35) {
        _vecC.set(v.pos.x - Math.sin(v.yaw) * 2.2, v.pos.y + 0.35, v.pos.z - Math.cos(v.yaw) * 2.2);
        this.particles.spawnImpactSparks(_vecC, _up, 0x38bdf8, 2, 0.7);
      }

      _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
      _right.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
      v.vel.x = _forward.x * v.forwardSpeed + _right.x * v.latSpeed;
      v.vel.z = _forward.z * v.forwardSpeed + _right.z * v.latSpeed;

      const prevX = v.pos.x;
      const prevZ = v.pos.z;
      const prevY = v.pos.y;
      v.pos.x += v.vel.x * dt;
      v.pos.z += v.vel.z * dt;

      // Smash destructible street props before static wall-sliding collision
      this.checkVehicleDestructibleHits(v, spec, true);
      const beforeX = v.pos.x;
      const beforeZ = v.pos.z;
      this.arena.resolveHorizontalCollision(
        v.pos,
        spec.radius,
        v.pos.y,
        Math.abs(v.forwardSpeed) > 2.2
      );
      const pushX = v.pos.x - beforeX;
      const pushZ = v.pos.z - beforeZ;
      const pushLen = Math.hypot(pushX, pushZ);
      if (pushLen > 0.003) {
        const nx = pushX / pushLen;
        const nz = pushZ / pushLen;
        const vn = v.vel.x * nx + v.vel.z * nz;
        if (vn < 0) {
          const impactSpd = -vn;
          v.vel.x -= nx * vn * 1.12;
          v.vel.z -= nz * vn * 1.12;
          v.forwardSpeed = (v.vel.x * _forward.x + v.vel.z * _forward.z) * 0.88;
          v.latSpeed *= 0.6;
          if (impactSpd > 6.0) {
            v.suspensionVel -= THREE.MathUtils.clamp(impactSpd * 0.14, 0.4, 2.2);
            this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.055, impactSpd * 0.0022));
            this.audio.playVehicleCollision(THREE.MathUtils.clamp(impactSpd / 20, 0.2, 1.1));
            _vecC.set(v.pos.x - nx * spec.radius * 0.85, v.pos.y + 0.65, v.pos.z - nz * spec.radius * 0.85);
            this.particles.spawnImpactSparks(_vecC, _up, 0xfbbf24, 5, 0.9);
            if (impactSpd > 15) {
              this.damageVehicle(v, Math.round((impactSpd - 13) * 0.8), _vecC);
            }
            // Hard motorcycle wall collision -> launch player into full tumbling ragdoll!
            if (spec.isMoto && impactSpd >= 11.5 && !isExiting && this.activeVehicleSeat === 0) {
              this.triggerPlayerMotoRagdoll(v, nx, nz, impactSpd);
              return;
            }
          }
        }
      }

      // Vehicle-to-vehicle bump separation + elastic momentum exchange
      for (let j = 0; j < this.vehicles.length; j++) {
        const ov = this.vehicles[j];
        if (ov.id === v.id || ov.destroyed) continue;
        const minDist = spec.radius + VEHICLE_SPECS[ov.kind].radius;
        const bdx = v.pos.x - ov.pos.x;
        const bdz = v.pos.z - ov.pos.z;
        const dist = Math.hypot(bdx, bdz);
        if (dist < minDist && dist > 0.001 && Math.abs(v.pos.y - ov.pos.y) < 3.0) {
          const overlap = minDist - dist;
          const bnx = bdx / dist;
          const bnz = bdz / dist;
          v.pos.x += bnx * overlap * 0.58;
          v.pos.z += bnz * overlap * 0.58;
          ov.pos.x -= bnx * overlap * 0.42;
          ov.pos.z -= bnz * overlap * 0.42;
          ov.resting = false;

          const relVn = (v.vel.x - ov.vel.x) * bnx + (v.vel.z - ov.vel.z) * bnz;
          if (relVn < 0) {
            const jImp = -relVn * 0.62;
            const ovFwdX = Math.sin(ov.yaw);
            const ovFwdZ = Math.cos(ov.yaw);
            ov.vel.x -= bnx * jImp;
            ov.vel.z -= bnz * jImp;
            ov.forwardSpeed += -(bnx * ovFwdX + bnz * ovFwdZ) * jImp * 0.85;
            v.forwardSpeed *= 0.84;
            if (-relVn > 5.0) {
              v.suspensionVel -= 0.9;
              ov.suspensionVel -= 1.1;
              this.audio.playVehicleCollision(THREE.MathUtils.clamp(-relVn / 18, 0.25, 1.0));
              _vecC.set((v.pos.x + ov.pos.x) * 0.5, v.pos.y + 0.7, (v.pos.z + ov.pos.z) * 0.5);
              this.particles.spawnImpactSparks(_vecC, _up, 0xfde68a, 6, 0.95);
              if (spec.isMoto && -relVn >= 14.5 && !isExiting && this.activeVehicleSeat === 0) {
                this.triggerPlayerMotoRagdoll(v, bnx, bnz, -relVn);
                return;
              }
            }
          }
        }
      }

      const landedOrGrounded = this.stepGroundVehicleVertical(v, spec, prevX, prevZ, prevY, dt, true);
      if (landedOrGrounded) {
        const slopeAtt = this.computeVehicleTerrainAttitude(v, spec);
        const accelDive = -moveZ * (spec.isMoto ? 0.055 : 0.036) + (handbrake ? 0.042 : 0);
        const cornerRoll = moveX * speedFactor * (spec.isMoto ? 0.42 : isDrifting ? 0.13 : 0.08);
        v.pitch = THREE.MathUtils.damp(v.pitch, slopeAtt.pitch + accelDive, 9, dt);
        v.roll = THREE.MathUtils.damp(v.roll, slopeAtt.roll + cornerRoll, spec.isMoto ? 10 : 8.5, dt);
      } else {
        const airPitch = THREE.MathUtils.clamp(
          -Math.atan2(v.vel.y, Math.max(7, Math.abs(v.forwardSpeed))) * 0.55,
          -0.46,
          0.46
        );
        v.pitch = THREE.MathUtils.damp(v.pitch, airPitch, 5.2, dt);
        v.roll = THREE.MathUtils.damp(v.roll, moveX * (spec.isMoto ? 0.16 : 0.06), 3.4, dt);
      }

      // Ram enemy bots at high speed with fair per-bot cooldown & chassis wear
      const absSpeed = Math.abs(v.forwardSpeed);
      if (absSpeed > 8.0 && !isExiting) {
        for (let i = 0; i < this.bots.length; i++) {
          const b = this.bots[i];
          if (b.state !== 'alive' || !this.isEnemyBot(b)) continue;
          if ((v.ramCooldowns.get(b.id) ?? 0) > 0) continue;
          const dist = Math.hypot(b.pos.x - v.pos.x, b.pos.z - v.pos.z);
          if (dist < spec.radius + 0.75 && Math.abs(b.pos.y - v.pos.y) < 2.2) {
            v.ramCooldowns.set(b.id, 0.6);
            const dmg = Math.min(115, Math.round(absSpeed * 2.9));
            const killed = this.damageBot(
              b,
              dmg,
              false,
              'Tú',
              this.getPlayerTeam(),
              spec.name,
              true,
              undefined,
              true,
              undefined,
              v.pos,
              false
            );
            this.damageVehicle(v, spec.isMoto ? 8 : 4, b.pos);
            v.forwardSpeed *= spec.isMoto ? 0.76 : 0.88;
            this.hitMarkerType = killed ? 'kill' : 'body';
            this.hitMarkerTimer = 0.2;
            this.audio.playHitMarker(killed, killed);
            b.pos.addScaledVector(_forward, 2.4);
          }
        }
      }
    }

    // Update visible 3rd-person player rider/driver/pilot rig animation
    if (this.playerVehicleRig && this.playerVehicleRig.group.visible) {
      const steerNorm = spec.isPlane
        ? THREE.MathUtils.clamp(v.steerAngle, -1, 1)
        : THREE.MathUtils.clamp(v.steerAngle / 0.44, -1, 1);
      const speedRatio = THREE.MathUtils.clamp(Math.abs(v.forwardSpeed) / spec.maxSpeed, 0, 1.2);
      const animState: RigAnimState = spec.isMoto
        ? isExiting
          ? 'moto_dismount'
          : isEntering
          ? 'moto_mount'
          : 'moto_ride'
        : spec.isAircraft
        ? isExiting
          ? 'plane_dismount'
          : isEntering
          ? 'plane_mount'
          : 'plane_ride'
        : isExiting
        ? 'car_dismount'
        : isEntering
        ? 'car_mount'
        : 'car_ride';
      this.playerVehicleRig.updateAnimation(dt, animState, speedRatio, 0, 0, false, {
        progress: this.vehicleTransition.progress,
        steer: steerNorm,
        pitch: THREE.MathUtils.clamp(v.pitch / 0.36, -1, 1),
        speedRatio,
        side: this.vehicleTransition.side,
      });
    }

    // Fire mounted aircraft twin cannons with Left Mouse
    if (v.fireCooldown > 0) v.fireCooldown -= dt;
    if (spec.hasWeapon && !this.vehicleTransition.active && (this.mouseFireHeld || this.mouseFireJustPressed) && v.fireCooldown <= 0) {
      this.fireVehicleWeapon(v);
    }
    this.mouseFireJustPressed = false;

    this.playerPos.copy(v.pos);
    this.playerVel.copy(v.vel);
    this.yaw = v.yaw + Math.PI;

    // Gentle auto-recenter for chase camera orbit while driving
    v.camIdleTimer += dt;
    if (v.camIdleTimer > 1.65 && Math.abs(v.forwardSpeed) > 2.2) {
      v.camOrbitYaw = THREE.MathUtils.damp(v.camOrbitYaw, 0, 2.4, dt);
      v.camOrbitPitch = THREE.MathUtils.damp(v.camOrbitPitch, 0, 2.4, dt);
    }

    if (isExiting) {
      const t = this.vehicleTransition.progress;
      const ease = t * t * (3 - 2 * t);
      _vecA.set(
        this.vehicleTransition.exitPos.x,
        this.vehicleTransition.exitPos.y + 1.62,
        this.vehicleTransition.exitPos.z
      );
      this.camera.position.lerpVectors(this.vehicleTransition.startCamPos, _vecA, ease);
      _forward.set(-Math.sin(this.vehicleTransition.exitYaw), 0, -Math.cos(this.vehicleTransition.exitYaw));
      _vecB.copy(_vecA).addScaledVector(_forward, 6);
      this.chaseCamLook.lerpVectors(this.vehicleTransition.startCamLook, _vecB, ease);
      this.camera.lookAt(this.chaseCamLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 75, 10, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Smooth 3rd-person orbit chase camera (sweeps smoothly out from eye view during entry)
    const camYaw = v.yaw + v.camOrbitYaw;
    _forward.set(Math.sin(camYaw), 0, Math.cos(camYaw));
    _vecA
      .copy(v.pos)
      .addScaledVector(_forward, -spec.camDist)
      .addScaledVector(_up, spec.camHeight + v.camOrbitPitch * 5.2);
    if (!spec.isAircraft) {
      const camGround = this.arena.groundHeightAt(_vecA.x, _vecA.z, _vecA.y + 1.5) + 0.9;
      if (_vecA.y < camGround) _vecA.y = camGround;
    }

    _vecB
      .copy(v.pos)
      .addScaledVector(_forward, spec.isAircraft ? 12 : 6.5)
      .addScaledVector(_up, spec.isAircraft ? 1.2 - v.pitch * 8 : 1.35);

    if (isEntering) {
      const t = this.vehicleTransition.progress;
      const ease = 1 - Math.pow(1 - t, 3);
      this.chaseCamPos.lerpVectors(this.vehicleTransition.startCamPos, _vecA, ease);
      this.chaseCamLook.lerpVectors(this.vehicleTransition.startCamLook, _vecB, ease);
    } else {
      this.chaseCamPos.lerp(_vecA, Math.min(1, dt * 9.5));
      this.chaseCamLook.lerp(_vecB, Math.min(1, dt * 12));
    }

    this.camera.position.copy(this.chaseCamPos);
    this.camera.lookAt(this.chaseCamLook);
    const targetFov = spec.isAircraft ? 84 : 78 + Math.min(12, Math.abs(v.forwardSpeed) * 0.24);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private fireVehicleWeapon(v: VehicleEntity): void {
    const spec = VEHICLE_SPECS[v.kind];
    // Rebalanceado para que helicóptero y avioneta no sean demasiado chetados
    v.fireCooldown = 0.24;
    this.shotsFired += 1;
    this.audio.playWeaponFire(spec.isPlane ? 'minigun' : 'p90');
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.015);

    _forward.set(Math.sin(v.yaw), -Math.sin(v.pitch) * 0.85, Math.cos(v.yaw)).normalize();
    _right.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw));

    const sideOffset = this.shotsFired % 2 === 0 ? 1.8 : -1.8;
    _vecC
      .copy(v.pos)
      .addScaledVector(_up, 1.25)
      .addScaledVector(_right, sideOffset)
      .addScaledVector(_forward, 2.5);

    _rayDir.copy(_forward);
    _rayDir.x += (Math.random() - 0.5) * 0.046;
    _rayDir.y += (Math.random() - 0.5) * 0.046;
    _rayDir.z += (Math.random() - 0.5) * 0.046;
    _rayDir.normalize();

    const targets: THREE.Object3D[] = [...this.arena.raycastMeshes];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state === 'alive' && this.isEnemyBot(b)) {
        targets.push(...b.rig.hitMeshes);
      }
    }
    if (this.isMultiplayer) {
      this.remotePlayers.forEach((rp) => {
        if (rp.alive && this.isEnemyRemotePlayer(rp)) {
          targets.push(...rp.rig.hitMeshes);
        }
      });
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      if (!ov.destroyed && ov.id !== v.id) {
        targets.push(...ov.hitMeshes);
      }
    }

    if (this.isMultiplayer && this.mpSession) {
      this.mpSession.send({
        type: 'shoot',
        origin: [Number(_vecC.x.toFixed(2)), Number(_vecC.y.toFixed(2)), Number(_vecC.z.toFixed(2))],
        dir: [Number(_rayDir.x.toFixed(3)), Number(_rayDir.y.toFixed(3)), Number(_rayDir.z.toFixed(3))],
      });
    }

    this.raycaster.set(_vecC, _rayDir);
    this.raycaster.near = 0.5;
    this.raycaster.far = 190;
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const hit = hits[0];
      this.particles.spawnTracer(_vecC, hit.point, 0x38bdf8, 1.45, 0.11);
      const ud = hit.object.userData;
      if (ud && typeof ud.remoteClientId === 'string') {
        const rp = this.remotePlayers.get(ud.remoteClientId);
        if (rp && rp.alive && this.isEnemyRemotePlayer(rp)) {
          this.shotsHit += 1;
          const isHead = ud.hitZone === 'head';
          rp.rig.applyHitImpulse(isHead);
          this.mpSession?.send({
            type: 'hit_player',
            targetId: rp.clientId,
            weapon: 'minigun',
            damage: spec.isPlane ? 18 : 16,
            isHeadshot: isHead,
          });
          this.hitMarkerType = isHead ? 'head' : 'body';
          this.hitMarkerTimer = 0.18;
          this.audio.playHitMarker(isHead, false);
          this.particles.spawnImpactSparks(hit.point, _up, 0x38bdf8, 8, 1.1);
        }
      } else if (ud && typeof ud.botId === 'number') {
        const bot = this.bots.find((b) => b.id === ud.botId && b.state === 'alive');
        if (bot && this.isEnemyBot(bot)) {
          this.shotsHit += 1;
          const killed = this.damageBot(
            bot,
            spec.isPlane ? 18 : 16,
            ud.hitZone === 'head',
            'Tú',
            this.getPlayerTeam(),
            spec.isPlane ? 'Cañón Aéreo' : 'Minigun Heli',
            true,
            undefined,
            true,
            'minigun',
            v.pos,
            false
          );
          this.hitMarkerType = killed ? 'kill' : 'body';
          this.hitMarkerTimer = 0.18;
          this.audio.playHitMarker(killed, killed);
          this.particles.spawnImpactSparks(hit.point, _up, 0x38bdf8, 8, 1.1);
        }
      } else if (ud && typeof ud.vehicleId === 'number') {
        const targetVeh = this.vehicles.find((item) => item.id === ud.vehicleId && !item.destroyed);
        if (targetVeh) {
          this.shotsHit += 1;
          this.damageVehicle(targetVeh, spec.isPlane ? 16 : 14, hit.point);
        }
      } else {
        this.particles.spawnImpactSparks(hit.point, _up, 0xfacc15, 7, 1.0);
      }
    } else {
      _vecA.copy(_vecC).addScaledVector(_rayDir, 140);
      this.particles.spawnTracer(_vecC, _vecA, 0x38bdf8, 1.4, 0.1);
    }
  }

  /** Convierte el vehículo en chatarra calcinada o restaura su pintura original */
  private setVehicleCharred(v: VehicleEntity, charred: boolean): void {
    for (let i = 0; i < v.materialSnapshots.length; i++) {
      const s = v.materialSnapshots[i];
      if (charred) {
        s.mat.color.setHex(0x0b0b0e);
        s.mat.emissive.setHex(0x1a0a00);
        s.mat.emissiveIntensity = 0.18;
        s.mat.roughness = 0.96;
        s.mat.metalness = 0.25;
        s.mat.transparent = false;
        s.mat.opacity = 1;
      } else {
        s.mat.color.setHex(s.color);
        s.mat.emissive.setHex(s.emissive);
        s.mat.emissiveIntensity = s.emissiveIntensity;
        s.mat.roughness = s.roughness;
        s.mat.metalness = s.metalness;
        s.mat.transparent = s.transparent;
        s.mat.opacity = s.opacity;
      }
    }
  }

  /** Humo y fuego visibles en el morro según la salud del motor (sin barra de vida) */
  private updateVehicleDamageFx(v: VehicleEntity, spec: VehicleSpec, dt: number): void {
    const ratio = v.hp / v.maxHp;
    v.damageStage = ratio <= 0.24 ? 2 : ratio <= 0.6 ? 1 : 0;
    if (v.damageStage === 0) return;

    _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
    const forwardOffset = spec.isMoto ? 0.35 : spec.isAircraft ? 0.9 : 1.75;
    _vecC.copy(v.pos).addScaledVector(_forward, forwardOffset);
    _vecC.y += spec.isMoto ? 0.82 : 1.02;

    const burning = v.damageStage >= 2;
    v.smokeTimer -= dt;
    if (v.smokeTimer <= 0) {
      v.smokeTimer = burning ? 0.11 : 0.21;
      this.particles.spawnSmokePuff(_vecC, burning, burning ? 2 : 1);
    }
    if (burning) {
      v.fireTimer -= dt;
      if (v.fireTimer <= 0) {
        v.fireTimer = 0.09;
        this.particles.spawnFireBurst(_vecC, 1, 0.9);
      }
      if (v.occupiedByPlayer) {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.0045);
      }
    }
  }

  private damageVehicle(v: VehicleEntity, dmg: number, hitPoint: THREE.Vector3): void {
    if (v.destroyed) return;
    v.resting = false;
    v.hp = Math.max(0, v.hp - dmg);
    this.particles.spawnImpactSparks(hitPoint, _up, 0xf97316, 6, 0.9);
    if (v.hp > 0) return;

    // EXPLOSIÓN: el vehículo queda calcinado, ardiendo y daña todo lo que hay alrededor
    v.destroyed = true;
    v.respawnTimer = 42;
    v.burnTimer = 26;
    v.damageStage = 3;
    v.engineOn = false;
    v.ignitionCranking = false;
    v.charging = false;
    v.forwardSpeed = 0;
    v.latSpeed = 0;
    this.setVehicleCharred(v, true);

    this.particles.spawnExplosion(v.pos);
    this.particles.spawnExplosionGibs(v.pos, [0xef4444, 0xf97316, 0x111827], 30);
    this.audio.playExplosion();
    const distToPlayer = this.playerPos.distanceTo(v.pos);
    this.shakeIntensity = Math.max(
      this.shakeIntensity,
      THREE.MathUtils.clamp(0.16 - distToPlayer * 0.008, 0.02, 0.16)
    );

    if (v.occupiedByPlayer || this.activeVehicleId === v.id) {
      this.finishVehicleExit(v, true);
    }
    for (let bi = 0; bi < this.bots.length; bi++) {
      const rider = this.bots[bi];
      if (rider.state !== 'alive') continue;
      if (rider.ridingVehicleId === v.id || v.occupiedByBotId === rider.id) {
        this.detachBotFromVehicle(rider, v, true);
        this.damageBot(
          rider,
          110,
          false,
          'Explosión Vehículo',
          rider.team === 'ct' ? 't' : 'ct',
          'Explosión',
          false,
          undefined,
          true,
          undefined,
          v.pos,
          true
        );
      }
    }
    v.occupiedByBotId = null;
    v.seatOccupants.fill(null);

    // Onda expansiva sobre bots cercanos
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state !== 'alive') continue;
      const dist = Math.hypot(b.pos.x - v.pos.x, b.pos.z - v.pos.z);
      if (dist > 11 || Math.abs(b.pos.y - v.pos.y) > 5) continue;
      const falloff = 1 - dist / 11;
      const blast = Math.round(85 * falloff);
      if (blast <= 2) continue;
      this.damageBot(
        b,
        blast,
        false,
        'Explosión Vehículo',
        this.getPlayerTeam(),
        'Explosión',
        false,
        undefined,
        true,
        undefined,
        v.pos,
        true
      );
    }

    // Onda expansiva sobre otros vehículos
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      if (ov.id === v.id || ov.destroyed) continue;
      const dist = Math.hypot(ov.pos.x - v.pos.x, ov.pos.z - v.pos.z);
      if (dist > 9.5 || Math.abs(ov.pos.y - v.pos.y) > 4) continue;
      const blast = Math.round(95 * (1 - dist / 9.5));
      if (blast > 4) this.damageVehicle(ov, blast, ov.pos);
    }

    // Jugador a pie (o recién expulsado del vehículo)
    if (this.playerAlive && distToPlayer <= 11) {
      const falloff = 1 - distToPlayer / 11;
      const blast = Math.round(72 * falloff);
      if (blast > 2) {
        this.applyPlayerDamage(blast, v.pos, 'Explosión Vehículo', 't', 'Explosión');
      }
    }
  }

  private computeVehicleTerrainAttitude(
    v: VehicleEntity,
    spec: VehicleSpec
  ): { pitch: number; roll: number } {
    const halfWb = spec.isMoto ? 0.92 : 1.55;
    const halfTr = spec.isMoto ? 0.34 : 0.88;
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    const rx = cosY;
    const rz = -sinY;
    const refY = v.pos.y + 0.45;
    const hFront = this.arena.groundHeightAt(v.pos.x + sinY * halfWb, v.pos.z + cosY * halfWb, refY);
    const hRear = this.arena.groundHeightAt(v.pos.x - sinY * halfWb, v.pos.z - cosY * halfWb, refY);
    const hRight = this.arena.groundHeightAt(v.pos.x + rx * halfTr, v.pos.z + rz * halfTr, refY);
    const hLeft = this.arena.groundHeightAt(v.pos.x - rx * halfTr, v.pos.z - rz * halfTr, refY);

    // Guard against sharp vertical building steps creating crazy spikes
    const pitchDiff = Math.abs(hFront - hRear) < 1.65 ? hFront - hRear : 0;
    const rollDiff = spec.isMoto || Math.abs(hRight - hLeft) >= 1.1 ? 0 : hRight - hLeft;
    return {
      pitch: THREE.MathUtils.clamp(-Math.atan2(pitchDiff, halfWb * 2), -0.46, 0.46),
      roll: THREE.MathUtils.clamp(Math.atan2(rollDiff, halfTr * 2), -0.34, 0.34),
    };
  }

  private stepGroundVehicleVertical(
    v: VehicleEntity,
    spec: VehicleSpec,
    prevX: number,
    prevZ: number,
    prevY: number,
    dt: number,
    playAudio: boolean
  ): boolean {
    const prevGroundY = this.arena.groundHeightAt(prevX, prevZ, prevY);
    const groundY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
    const wasGrounded = prevY <= prevGroundY + 0.16 && v.vel.y <= 0.4;

    // Launch off upper edge of ramps preserving slope velocity
    if (wasGrounded && groundY < prevY - 0.24) {
      const hDx = v.pos.x - prevX;
      const hDz = v.pos.z - prevZ;
      const hStep = Math.hypot(hDx, hDz);
      if (hStep > 0.02) {
        const inv = 1 / hStep;
        const backDist = 1.1;
        const behindY = this.arena.groundHeightAt(
          prevX - hDx * inv * backDist,
          prevZ - hDz * inv * backDist,
          prevY + 0.3
        );
        const slope = (prevGroundY - behindY) / backDist;
        if (slope > 0.04) {
          const horizSpd = Math.hypot(v.vel.x, v.vel.z);
          const launchVy = THREE.MathUtils.clamp(slope * horizSpd * 0.9, 0, 12.8);
          v.vel.y = Math.max(v.vel.y, launchVy);
        }
      }
    }

    const prevVelY = v.vel.y;
    const gravity = 20.2;
    const substeps = dt > 0.022 || Math.abs(v.vel.y) > 9.5 ? 2 : 1;
    const subDt = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      v.vel.y -= gravity * subDt;
      v.pos.y += v.vel.y * subDt;
      if (v.pos.y <= groundY) break;
    }

    const stickGentleSlope =
      wasGrounded &&
      prevVelY <= 0.18 &&
      v.pos.y > groundY &&
      v.pos.y - groundY <= 0.28 &&
      prevY - groundY <= 0.28;

    if (v.pos.y <= groundY || stickGentleSlope) {
      const impact = -v.vel.y;
      v.pos.y = groundY;
      if (!wasGrounded && impact > 2.2) {
        const comp = THREE.MathUtils.clamp(impact * 0.021, 0.05, spec.isMoto ? 0.24 : 0.32);
        v.suspensionDip = Math.min(v.suspensionDip, -comp);
        v.suspensionVel -= THREE.MathUtils.clamp(impact * 0.42, 0.5, 3.8);
        v.pitch = THREE.MathUtils.clamp(v.pitch + impact * 0.0085, -0.45, 0.3);
        _vecC.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
        this.particles.spawnSlideDust(v.pos, _vecC, impact > 7 ? 5 : 2);
        if (playAudio) {
          this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(0.05, impact * 0.0022));
        }
        if (playAudio || v.pos.distanceToSquared(this.playerPos) < 900) {
          this.audio.playLanding(THREE.MathUtils.clamp(impact / 8.5, 0.35, 1.65));
        }
        v.vel.y = impact > 11.5 ? Math.min(2.6, impact * 0.15) : 0;
      } else {
        v.vel.y = 0;
      }
      return true;
    }
    return false;
  }

  private updateVehicles(dt: number, elapsed: number): void {
    let closestId: number | null = null;
    let closestDist = 5.4;
    const baseCullDist =
      this.viewDistanceOverride ??
      (this.arena.arenaBounds >= 100 ? (this.isLowSpecMobile ? 195 : 225) : 175);
    const activeFogFar =
      this.scene.fog && (this.scene.fog as THREE.Fog).isFog
        ? (this.scene.fog as THREE.Fog).far + 28
        : baseCullDist + 28;
    const vehCullDist = Math.min(baseCullDist + 28, activeFogFar);
    const vehCullDistSq = vehCullDist * vehCullDist;
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const spec = VEHICLE_SPECS[v.kind];
      const vdx = v.pos.x - camX;
      const vdz = v.pos.z - camZ;
      const camDistSq = vdx * vdx + vdz * vdz;

      if (v.destroyed) {
        const shouldVis = camDistSq <= vehCullDistSq;
        if (v.group.visible !== shouldVis) v.group.visible = shouldVis;
        v.respawnTimer -= dt;
        v.burnTimer = Math.max(0, v.burnTimer - dt);
        // Un coche calcinado sigue echando fuego y humo hasta que se remolca
        if (v.burnTimer > 0 && shouldVis) {
          v.fireTimer -= dt;
          if (v.fireTimer <= 0) {
            v.fireTimer = 0.085;
            _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
            _vecC
              .copy(v.pos)
              .addScaledVector(_forward, (Math.random() - 0.5) * 2.4)
              .setY(v.pos.y + 0.6 + Math.random() * 0.5);
            this.particles.spawnFireBurst(_vecC, 1, 1.1);
            if (Math.random() < 0.55) {
              this.particles.spawnSmokePuff(_vecC, true, 1);
            }
          }
        }
        if (v.respawnTimer <= 0) {
          v.destroyed = false;
          v.resting = false;
          v.hp = v.maxHp;
          v.pos.copy(v.spawnPos);
          v.vel.set(0, 0, 0);
          v.yaw = v.spawnYaw;
          v.pitch = 0;
          v.roll = 0;
          v.forwardSpeed = 0;
          v.latSpeed = 0;
          v.mountProgress = 0;
          v.mountTarget = 0;
          v.suspensionDip = 0;
          v.suspensionVel = 0;
          v.ramCooldowns.clear();
          v.seatOccupants.fill(null);
          v.occupiedByPlayer = false;
          v.occupiedByBotId = null;
          v.engineOn = false;
          v.fuel = spec.fuelCapacity * (0.6 + Math.random() * 0.4);
          v.damageStage = 0;
          v.burnTimer = 0;
          v.smokeTimer = 0;
          v.ignitionCranking = false;
          v.ignitionLastResult = 'idle';
          v.ignitionResultTimer = 0;
          this.setVehicleCharred(v, false);
          v.group.visible = true;
          v.group.position.copy(v.pos);
          v.group.rotation.y = v.yaw;
        }
        continue;
      }

      const remoteVehTarget = this.remoteDriverVehicleIdMap.has(v.id)
        ? this.remoteVehicleTargets.get(v.id)
        : undefined;
      const isVehicleOccupied =
        v.occupiedByPlayer ||
        v.occupiedByBotId !== null ||
        Boolean(remoteVehTarget) ||
        this.getVehicleOccupiedCount(v) > 0;

      // Distance culling for far vehicles outside fog / view distance
      const shouldBeVisible = isVehicleOccupied || camDistSq <= vehCullDistSq;
      if (v.group.visible !== shouldBeVisible) {
        v.group.visible = shouldBeVisible;
      }

      if (shouldBeVisible || v.damageStage > 0) {
        this.updateVehicleDamageFx(v, spec, dt);
      }

      if (v.ramCooldowns.size > 0) {
        v.ramCooldowns.forEach((rem, key) => {
          const next = rem - dt;
          if (next <= 0) v.ramCooldowns.delete(key);
          else v.ramCooldowns.set(key, next);
        });
      }

      // Fast path for stationary grounded parked vehicles (skips 5 terrain raycasts per car per frame)
      if (
        !isVehicleOccupied &&
        v.resting &&
        Math.abs(v.forwardSpeed) <= 0.08 &&
        Math.abs(v.vel.y) <= 0.05 &&
        Math.abs(v.suspensionDip) <= 0.004 &&
        Math.abs(v.suspensionVel) <= 0.02 &&
        v.mountProgress < 0.01 &&
        !v.engineOn &&
        !spec.isAircraft
      ) {
        if (this.playerAlive && this.activeVehicleId === null) {
          const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.z - this.playerPos.z);
          if (d < closestDist && Math.abs(v.pos.y - this.playerPos.y) < 4.5) {
            closestDist = d;
            closestId = v.id;
          }
        }
        if (shouldBeVisible && v.sirenRedMat && v.sirenBlueMat && v.sirenActive) {
          const phase = Math.sin(elapsed * 14) > 0;
          v.sirenRedMat.emissiveIntensity = phase ? 3.0 : 0.25;
          v.sirenBlueMat.emissiveIntensity = phase ? 0.25 : 3.0;
        }
        continue;
      }

      const suspForce = -115 * v.suspensionDip - 13 * v.suspensionVel;
      v.suspensionVel += suspForce * dt;
      v.suspensionDip = THREE.MathUtils.clamp(v.suspensionDip + v.suspensionVel * dt, -0.34, 0.22);

      if (remoteVehTarget) {
        v.resting = false;
        const k = Math.min(1, dt * 14);
        v.pos.lerp(_vecA.set(remoteVehTarget.x, remoteVehTarget.y, remoteVehTarget.z), k);
        let dYaw = remoteVehTarget.yaw - v.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        v.yaw += dYaw * k;
        v.pitch = THREE.MathUtils.damp(v.pitch, remoteVehTarget.pitch || 0, 10, dt);
        v.roll = THREE.MathUtils.damp(v.roll, remoteVehTarget.roll || 0, 10, dt);
        v.forwardSpeed = THREE.MathUtils.damp(v.forwardSpeed, remoteVehTarget.speed || 0, 10, dt);
        v.sirenActive = Boolean(remoteVehTarget.sirenActive);
        v.mountTarget = 1;
        v.mountProgress = THREE.MathUtils.damp(v.mountProgress, 1, 9, dt);
      } else if (!v.occupiedByPlayer && v.occupiedByBotId === null) {
        v.mountTarget = 0;
        v.mountProgress = THREE.MathUtils.damp(v.mountProgress, 0, 8, dt);
        const prevX = v.pos.x;
        const prevZ = v.pos.z;
        const prevY = v.pos.y;
        // Inercia: si el jugador se tiró en marcha, el vehículo sigue rodando y frena poco a poco
        if (Math.abs(v.forwardSpeed) > 0.08) {
          v.resting = false;
          _forward.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));
          v.vel.x = _forward.x * v.forwardSpeed;
          v.vel.z = _forward.z * v.forwardSpeed;
          v.pos.x += v.vel.x * dt;
          v.pos.z += v.vel.z * dt;
          this.checkVehicleDestructibleHits(v, spec, false);
          this.arena.resolveHorizontalCollision(
            v.pos,
            spec.radius,
            v.pos.y + 0.6,
            Math.abs(v.forwardSpeed) > 2.2
          );
          const freeGroundNow = v.pos.y <= this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y) + 0.22;
          const decel = freeGroundNow
            ? (v.engineOn ? 0.55 : 1.25) + Math.abs(v.forwardSpeed) * 0.03
            : 0.14 + Math.abs(v.forwardSpeed) * 0.008;
          v.forwardSpeed = approach(v.forwardSpeed, 0, decel * dt);
          if (freeGroundNow && Math.abs(v.forwardSpeed) < 0.4) {
            v.forwardSpeed = 0;
            v.vel.x = 0;
            v.vel.z = 0;
            v.engineOn = false;
          }
        } else {
          v.forwardSpeed = 0;
          if (!v.charging) v.engineOn = false;
        }
        if (v.engineOn) {
          v.fuel = Math.max(0, v.fuel - spec.fuelBurn * 0.35 * dt);
          if (v.fuel <= 0) v.engineOn = false;
        }
        const freeGrounded = this.stepGroundVehicleVertical(v, spec, prevX, prevZ, prevY, dt, false);
        let freeTargetPitch = 0;
        let freeTargetRoll = 0;
        if (freeGrounded) {
          const slopeAtt = this.computeVehicleTerrainAttitude(v, spec);
          freeTargetPitch = slopeAtt.pitch;
          freeTargetRoll = slopeAtt.roll;
        } else {
          freeTargetPitch = THREE.MathUtils.clamp(
            -Math.atan2(v.vel.y, Math.max(7, Math.abs(v.forwardSpeed))) * 0.52,
            -0.44,
            0.44
          );
        }
        v.pitch = THREE.MathUtils.damp(v.pitch, freeTargetPitch, freeGrounded ? 7 : 4.5, dt);
        v.roll = THREE.MathUtils.damp(v.roll, freeTargetRoll, 7, dt);
        v.steerAngle = THREE.MathUtils.damp(v.steerAngle, 0, 6, dt);

        if (
          !spec.isAircraft &&
          freeGrounded &&
          Math.abs(v.forwardSpeed) <= 0.05 &&
          Math.abs(v.vel.y) <= 0.04 &&
          Math.abs(v.suspensionDip) <= 0.004 &&
          Math.abs(v.suspensionVel) <= 0.02 &&
          v.mountProgress < 0.01 &&
          !v.engineOn &&
          Math.abs(v.pitch - freeTargetPitch) < 0.005 &&
          Math.abs(v.roll - freeTargetRoll) < 0.005 &&
          Math.abs(v.steerAngle) < 0.005
        ) {
          v.resting = true;
        }

        if (this.playerAlive && this.activeVehicleId === null && this.findFreeSeatInVehicle(v, true) >= 0) {
          const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.z - this.playerPos.z);
          if (d < closestDist && Math.abs(v.pos.y - this.playerPos.y) < 4.5) {
            closestDist = d;
            closestId = v.id;
          }
        }
      } else {
        v.resting = false;
        // Also detect occupied vehicles (driven by bots or online players) that still have FREE passenger seats!
        if (this.playerAlive && this.activeVehicleId === null && this.findFreeSeatInVehicle(v, true) >= 0) {
          const d = Math.hypot(v.pos.x - this.playerPos.x, v.pos.z - this.playerPos.z);
          const maxGrabDist = Math.max(closestDist, 5.4);
          if (d < maxGrabDist && d < closestDist + 0.8 && Math.abs(v.pos.y - this.playerPos.y) < 4.5) {
            closestDist = d;
            closestId = v.id;
          }
        }
      }

      // Sync visual transform & articulated parts
      v.group.position.copy(v.pos);
      v.group.rotation.y = v.yaw;
      v.bodyPivot.position.y = v.suspensionDip;
      v.bodyPivot.rotation.x = v.pitch;
      v.bodyPivot.rotation.z = v.roll;

      if (!shouldBeVisible) continue;

      const wheelSpin = v.forwardSpeed * dt * 2.2;
      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x += wheelSpin;
      }
      for (let s = 0; s < v.frontWheelSteerPivots.length; s++) {
        v.frontWheelSteerPivots[s].rotation.y = v.steerAngle;
      }
      if (v.handlebarPivot) {
        v.handlebarPivot.rotation.y = v.steerAngle;
      }
      if (v.steeringWheelPivot) {
        v.steeringWheelPivot.rotation.z = -v.steerAngle * 2.4;
      }
      if (v.kickstandPivot) {
        v.kickstandPivot.rotation.z = THREE.MathUtils.lerp(0.42, 0.0, Math.min(1, v.mountProgress * 1.4));
      }
      if (v.canopyPivot) {
        // Canopy stays open during early boarding/parked, and closes smoothly as pilot sits down
        const closeRatio = THREE.MathUtils.clamp((v.mountProgress - 0.55) / 0.45, 0, 1);
        const targetAngle = THREE.MathUtils.lerp(-0.78, 0, closeRatio);
        v.canopyPivot.rotation.x = THREE.MathUtils.damp(v.canopyPivot.rotation.x, targetAngle, 10, dt);
      }
      if (v.aileronLeft && v.aileronRight) {
        const aileronAngle = THREE.MathUtils.clamp(v.roll * 0.65, -0.45, 0.45);
        v.aileronLeft.rotation.x = aileronAngle;
        v.aileronRight.rotation.x = -aileronAngle;
      }
      if (v.elevatorPivot) {
        v.elevatorPivot.rotation.x = THREE.MathUtils.clamp(v.pitch * 0.9, -0.4, 0.4);
      }
      if (v.rudderPivot) {
        v.rudderPivot.rotation.y = THREE.MathUtils.clamp(v.steerAngle * 0.35, -0.4, 0.4);
      }
      if (v.gearGroup) {
        const gY = this.arena.groundHeightAt(v.pos.x, v.pos.z, v.pos.y);
        const alt = v.pos.y - gY;
        const targetScaleY = alt > 4.2 ? 0.08 : 1.0;
        v.gearGroup.scale.y = THREE.MathUtils.damp(v.gearGroup.scale.y, targetScaleY, 6, dt);
        v.gearGroup.visible = v.gearGroup.scale.y > 0.12;
      }
      if (v.mainRotor) {
        v.mainRotor.rotation.y += dt * (isVehicleOccupied ? 22 : 1.5);
      }
      if (v.tailRotor) {
        v.tailRotor.rotation.x += dt * (isVehicleOccupied ? 26 : 1.8);
      }
      if (v.propeller) {
        v.propeller.rotation.z += dt * (isVehicleOccupied ? 24 + Math.abs(v.forwardSpeed) * 0.45 : 2.0);
      }
      if (v.sirenRedMat && v.sirenBlueMat) {
        if (v.sirenActive) {
          const phase = Math.sin(elapsed * 14) > 0;
          v.sirenRedMat.emissiveIntensity = phase ? 3.0 : 0.25;
          v.sirenBlueMat.emissiveIntensity = phase ? 0.25 : 3.0;
        } else {
          v.sirenRedMat.emissiveIntensity = 0.2;
          v.sirenBlueMat.emissiveIntensity = 0.2;
        }
      }
    }

    this.nearbyVehicleId = this.activeVehicleId === null ? closestId : null;
  }

  private updateHeistSpots(dt: number): void {
    const spots = this.arena.heistSpots;
    if (spots.length === 0) {
      this.activeHeistTarget = null;
      return;
    }

    const pTeam = this.getPlayerTeam();
    const holdingAction = this.keys.has('KeyE') || this.virtualDefuse;
    let nearest: HeistSpot | null = null;
    let nearestDist = Infinity;

    for (let i = 0; i < spots.length; i++) {
      const hs = spots[i];
      if (hs.cooldown > 0) hs.cooldown = Math.max(0, hs.cooldown - dt);
      if (hs.alertTimer > 0) hs.alertTimer = Math.max(0, hs.alertTimer - dt);

      // Bots trigger robbery alerts and turn robber when standing in spot
      if (this.mode === 'ciudad' && hs.cooldown <= 0 && hs.alertTimer <= 0) {
        for (let b = 0; b < this.bots.length; b++) {
          const bot = this.bots[b];
          if (bot.state === 'alive' && bot.team === 't' && bot.pos.distanceTo(hs.pos) < hs.radius) {
            this.promoteBotToRobber(bot, 28);
            hs.alertTimer = 14;
            break;
          }
        }
      }

      if (this.playerAlive && this.activeVehicleId === null) {
        if (hs.isStealableItem && hs.cooldown > 0 && !(pTeam === 'ct' && hs.alertTimer > 0)) {
          hs.progress = 0;
          continue;
        }
        const d = Math.hypot(this.playerPos.x - hs.pos.x, this.playerPos.z - hs.pos.z);
        const reach = hs.isStealableItem ? hs.radius : hs.radius + 1.4;
        const maxDy = hs.isStealableItem ? 1.9 : 2.15;
        if (d <= reach && Math.abs(this.playerPos.y - hs.pos.y) < maxDy && d < nearestDist) {
          nearestDist = d;
          nearest = hs;
        }
      }

      if (hs !== nearest) {
        hs.progress = Math.max(0, hs.progress - dt * 0.45);
      }
    }

    this.activeHeistTarget = nearest;

    if (nearest) {
      if (pTeam === 't' && nearest.cooldown <= 0) {
        if (nearest.id === 'banco_hall') {
          if (this.safeCrack.active) {
            this.triggerPlayerWanted(`Atraco en ${nearest.name}`);
            nearest.alertTimer = Math.max(nearest.alertTimer, 14);
          }
        } else if (holdingAction) {
          this.triggerPlayerWanted(
            nearest.isStealableItem ? `Robo de ${nearest.name}` : `Atraco en ${nearest.name}`
          );
          nearest.alertTimer = Math.max(nearest.alertTimer, 14);
          nearest.progress = Math.min(1, nearest.progress + dt / nearest.robDuration);
          this.heistTickTimer -= dt;
          if (this.heistTickTimer <= 0) {
            this.audio.playC4ButtonBeep(Math.floor(nearest.progress * 6));
            this.heistTickTimer = nearest.isStealableItem ? 0.34 : 0.42;
          }
          if (nearest.progress >= 1) {
            nearest.progress = 0;
            this.money += nearest.reward;
            this.heistBankTotal += nearest.reward;
            if (nearest.isStealableItem) {
              nearest.cooldown = 120;
              nearest.alertTimer = 45;
              if (nearest.lootGroup) nearest.lootGroup.visible = false;
              nearest.ringMesh.visible = false;
              this.wantedCooldown = Math.max(this.wantedCooldown, 90);
              this.score += 180;
              this.audio.playBombPlant();
              this.roundBanner = `¡ROBASTE ${nearest.name.toUpperCase()}! · +$${nearest.reward}`;
              this.roundSubBanner = '¡Sigue robando objetos valiosos o escapa de la policía!';
              this.roundBannerTimer = 2.8;
            } else {
              nearest.cooldown = 180; // 3 minutos de robo/alerta
              nearest.alertTimer = 180;
              this.wantedCooldown = Math.max(this.wantedCooldown, 180);
              this.score += 320;
              this.audio.playBombPlant();
              this.roundBanner = `¡ATRACO EN ${nearest.name.toUpperCase()}! · +$${nearest.reward}`;
              this.roundSubBanner = '¡Tienes 3:00 de robo/huida antes de que termine la alerta!';
              this.roundBannerTimer = 3.6;
            }
            if (this.isMultiplayer && this.mpSession) {
              this.mpSession.send({
                type: 'heist_complete',
                heistId: nearest.id,
                reward: nearest.reward,
              });
            }
          }
        } else {
          nearest.progress = Math.max(0, nearest.progress - dt * 0.5);
        }
      } else if (pTeam === 'ct' && nearest.alertTimer > 0) {
        if (holdingAction) {
          nearest.progress = Math.min(1, nearest.progress + dt / 2.6);
          if (nearest.progress >= 1) {
            nearest.progress = 0;
            nearest.alertTimer = 0;
            this.money += 500;
            this.score += 240;
            this.audio.playBombDefused();
            this.roundBanner = `¡${nearest.name.toUpperCase()} ASEGURADO! · +$500`;
            this.roundSubBanner = 'Amenaza contenida por la Policía';
            this.roundBannerTimer = 2.6;
          }
        } else {
          nearest.progress = Math.max(0, nearest.progress - dt * 0.5);
        }
      }
    }

    if (pTeam === 't' && this.playerAlive) {
      this.updateJewelryCases(dt);
    } else {
      this.tickJewelryCaseRespawns(dt);
    }
  }

  public selectElevatorFloor(elevatorId: string, floorIndex: number): void {
    const ev = this.arena.elevators.find((e) => e.id === elevatorId);
    if (!ev) return;
    if (this.arena.commandElevator(ev, floorIndex)) {
      this.audio.playElevatorDoor();
      this.emitHud();
    }
  }

  public callNearbyElevator(): void {
    if (!this.nearbyElevatorState) return;
    const { elevator, inside, playerFloor } = this.nearbyElevatorState;
    if (!inside) {
      this.selectElevatorFloor(elevator.id, playerFloor);
    } else {
      const nextFl = (elevator.targetFloor + 1) % elevator.floors.length;
      this.selectElevatorFloor(elevator.id, nextFl);
    }
  }

  private updateElevators(): void {
    const elevators = this.arena.elevators;
    if (elevators.length === 0) {
      this.nearbyElevatorState = null;
      return;
    }

    let best: { elevator: BuildingElevator; inside: boolean; playerFloor: number } | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < elevators.length; i++) {
      const ev = elevators[i];
      const dx = this.playerPos.x - ev.x;
      const dz = this.playerPos.z - ev.z;
      const horizDist = Math.hypot(dx, dz);

      if (ev.justArrived) {
        ev.justArrived = false;
        if (horizDist < 22) {
          this.audio.playElevatorDing();
        }
      }
      if (ev.justDoorMoved) {
        ev.justDoorMoved = false;
        if (horizDist < 16) {
          this.audio.playElevatorDoor();
        }
      }

      if (!this.playerAlive || this.activeVehicleId !== null || horizDist > 5.0) continue;

      const inside =
        Math.abs(dx) <= ev.width * 0.5 &&
        Math.abs(dz) <= ev.depth * 0.5 &&
        Math.abs(this.playerPos.y - ev.currentY) <= 1.55;

      if (inside) {
        // Lock player smoothly to the moving elevator cabin floor (zero bounce or fall-through!)
        if (ev.state === 'moving' || ev.state === 'closing') {
          this.playerPos.y = ev.currentY + 0.08;
          this.playerVel.y = 0;
          this.isGrounded = true;
        } else if (ev.state === 'idle' && ev.doorOpen > 0.6) {
          ev.autoCloseTimer = Math.max(ev.autoCloseTimer, 1.8);
        }
        best = { elevator: ev, inside: true, playerFloor: ev.currentFloor };
        bestDist = 0;
        continue;
      }

      const nearFrontDoor =
        Math.abs(dx) <= 2.35 &&
        this.playerPos.z >= ev.doorZ - 0.15 &&
        this.playerPos.z <= ev.doorZ + 2.75;

      if (nearFrontDoor && horizDist < bestDist) {
        let playerFloor = -1;
        let minFloorDiff = 1.9;
        for (let f = 0; f < ev.floors.length; f++) {
          const diff = Math.abs(ev.floors[f].y - this.playerPos.y);
          if (diff < minFloorDiff) {
            minFloorDiff = diff;
            playerFloor = f;
          }
        }
        if (playerFloor >= 0) {
          // Auto-open doors seamlessly when walking up to an idle elevator already on your floor
          if (ev.state === 'idle' && ev.currentFloor === playerFloor) {
            if (ev.doorOpen < 0.95) {
              ev.state = 'opening';
              ev.justDoorMoved = true;
            }
            ev.autoCloseTimer = Math.max(ev.autoCloseTimer, 4.0);
          }
          bestDist = horizDist;
          best = { elevator: ev, inside: false, playerFloor };
        }
      }
    }

    this.nearbyElevatorState = best;
  }

  private getMostDamagedZone(): HealBodyZone {
    return 'left_arm';
  }

  private formatHealZone(_z: HealBodyZone): string {
    return 'Brazo';
  }

  private clearPlayerRagdoll(): void {
    this.playerRagdoll.active = false;
    this.playerRagdoll.timer = 0;
    if (this.playerVehicleRig && this.activeVehicleId === null) {
      this.playerVehicleRig.group.visible = false;
      this.playerVehicleRig.group.removeFromParent();
      this.playerVehicleRig.group.rotation.set(0, 0, 0);
    }
  }

  private triggerPlayerMotoRagdoll(
    v: VehicleEntity,
    nx: number,
    nz: number,
    impactSpd: number
  ): void {
    if (this.playerRagdoll.active || !this.playerAlive) return;
    const launchOriginX = v.pos.x + nx * 0.55;
    const launchOriginY = v.pos.y + 1.05;
    const launchOriginZ = v.pos.z + nz * 0.55;
    const bikeYaw = v.yaw;
    const tangX = v.vel.x - nx * (v.vel.x * nx + v.vel.z * nz);
    const tangZ = v.vel.z - nz * (v.vel.x * nx + v.vel.z * nz);

    // Eject cleanly from the motorcycle and tip/skid the bike aside
    this.finishVehicleExit(v, true);
    v.roll = (Math.random() < 0.5 ? -1 : 1) * 1.18;
    v.forwardSpeed *= 0.22;
    v.vel.x = nx * Math.min(7, impactSpd * 0.28) + tangX * 0.35;
    v.vel.z = nz * Math.min(7, impactSpd * 0.28) + tangZ * 0.35;
    v.resting = false;

    const r = this.playerRagdoll;
    r.active = true;
    r.timer = 0;
    r.duration = THREE.MathUtils.clamp(1.85 + impactSpd * 0.032, 1.95, 2.75);
    r.pos.set(launchOriginX, launchOriginY, launchOriginZ);
    const rebound = THREE.MathUtils.clamp(impactSpd * 0.48, 5.2, 12.5);
    r.vel.set(
      nx * rebound + tangX * 0.45 + (Math.random() - 0.5) * 1.8,
      THREE.MathUtils.clamp(4.8 + impactSpd * 0.24, 5.4, 10.6),
      nz * rebound + tangZ * 0.45 + (Math.random() - 0.5) * 1.8
    );
    r.rotX = 0.28;
    r.rotY = bikeYaw;
    r.rotZ = (Math.random() < 0.5 ? -1 : 1) * 0.45;
    const spinScale = THREE.MathUtils.clamp(impactSpd * 0.36, 4.5, 11.5);
    r.angVelX = (Math.random() < 0.5 ? -1 : 1) * spinScale;
    r.angVelY = (Math.random() - 0.5) * spinScale * 1.3;
    r.angVelZ = (Math.random() < 0.5 ? -1 : 1) * spinScale * 0.85;
    r.grounded = false;
    r.bounces = 0;

    // Show full articulated 3rd-person character rig flying through the air
    const rig = this.ensurePlayerVehicleRig();
    if (rig.group.parent !== this.scene) {
      this.scene.add(rig.group);
    }
    rig.group.visible = true;
    rig.group.position.copy(r.pos);
    rig.group.rotation.set(r.rotX, r.rotY, r.rotZ);
    this.viewmodel.root.visible = false;

    // Dramatic crash feedback + fair damage (never unfairly instakills healthy riders)
    this.audio.playVehicleCollision(1.1);
    this.audio.playPlayerHurt();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.088);
    this.damageFlash = Math.max(this.damageFlash, 0.65);
    const crashDmg = Math.round(THREE.MathUtils.clamp((impactSpd - 10.0) * 1.55, 10, 32));
    if (this.health > 15) {
      this.health = Math.max(12, this.health - crashDmg);
    } else {
      this.health = Math.max(1, this.health - Math.min(8, crashDmg));
    }
    this.playerPos.copy(r.pos);
    this.chaseCamPos.set(
      r.pos.x - nx * 4.4,
      r.pos.y + 2.6,
      r.pos.z - nz * 4.4
    );
    this.chaseCamLook.copy(r.pos);

    this.roundBanner = '¡IMPACTO BRUTAL EN MOTO!';
    this.roundSubBanner = 'Saliste disparado · Recuperándote del golpe...';
    this.roundBannerTimer = 2.1;
    this.emitHud();
  }

  private updatePlayerRagdoll(dt: number): void {
    const r = this.playerRagdoll;
    if (!r.active) return;

    r.timer += dt;
    const standUpStart = r.duration - 0.44;
    const standingUp = r.timer >= standUpStart;

    if (!standingUp) {
      r.vel.y -= 24.5 * dt;
      r.pos.addScaledVector(r.vel, dt);

      // Wall bounce during ragdoll flight/skid
      const bx = r.pos.x;
      const bz = r.pos.z;
      this.arena.resolveHorizontalCollision(r.pos, 0.48, r.pos.y, true);
      const px = r.pos.x - bx;
      const pz = r.pos.z - bz;
      const pLen = Math.hypot(px, pz);
      if (pLen > 0.004) {
        const wnx = px / pLen;
        const wnz = pz / pLen;
        const vn = r.vel.x * wnx + r.vel.z * wnz;
        if (vn < 0) {
          r.vel.x = (r.vel.x - 1.48 * vn * wnx) * 0.62;
          r.vel.z = (r.vel.z - 1.48 * vn * wnz) * 0.62;
          r.angVelY += (Math.random() - 0.5) * 6.0;
          r.angVelX *= -0.7;
          if (-vn > 3.5) {
            this.audio.playVehicleCollision(THREE.MathUtils.clamp(-vn * 0.055, 0.2, 0.65));
            this.particles.spawnImpactSparks(r.pos, _up, 0xd6d3d1, 6, 0.85);
          }
        }
      }

      // Ground bounce + asphalt skid friction
      const gY = this.arena.groundHeightAt(r.pos.x, r.pos.z, r.pos.y + 1.0);
      const bodyFloorY = gY + 0.26;
      if (r.pos.y <= bodyFloorY) {
        r.pos.y = bodyFloorY;
        if (r.vel.y < -3.0 && r.bounces < 3) {
          r.vel.y = -r.vel.y * 0.34;
          r.vel.x *= 0.72;
          r.vel.z *= 0.72;
          r.angVelX *= 0.62;
          r.angVelZ *= 0.62;
          r.bounces += 1;
          r.grounded = false;
          this.audio.playVehicleCollision(THREE.MathUtils.clamp(Math.abs(r.vel.y) * 0.1, 0.18, 0.55));
          this.particles.spawnImpactSparks(r.pos, _up, 0xd6d3d1, 6, 0.75);
        } else {
          r.vel.y = 0;
          r.grounded = true;
          const skidDamp = Math.exp(-5.4 * dt);
          r.vel.x *= skidDamp;
          r.vel.z *= skidDamp;
          const spinDamp = Math.exp(-6.8 * dt);
          r.angVelX *= spinDamp;
          r.angVelY *= spinDamp;
          r.angVelZ *= spinDamp;
        }
      } else {
        r.grounded = false;
      }

      r.rotX += r.angVelX * dt;
      r.rotY += r.angVelY * dt;
      r.rotZ += r.angVelZ * dt;

      // Once sliding/resting on asphalt, settle body flat on the road
      if (r.grounded) {
        r.rotX = THREE.MathUtils.damp(r.rotX, Math.PI * 0.47, 5.5, dt);
        r.rotZ = THREE.MathUtils.damp(r.rotZ, Math.round(r.rotZ / Math.PI) * Math.PI, 4.5, dt);
      }
    } else {
      // Smoothly stand back up on feet
      const gY = this.arena.groundHeightAt(r.pos.x, r.pos.z, r.pos.y + 1.2);
      r.pos.y = THREE.MathUtils.damp(r.pos.y, gY, 10, dt);
      r.rotX = THREE.MathUtils.damp(r.rotX, 0, 11, dt);
      r.rotZ = THREE.MathUtils.damp(r.rotZ, 0, 11, dt);
      r.vel.set(0, 0, 0);
      r.grounded = true;
    }

    const gYNow = this.arena.groundHeightAt(r.pos.x, r.pos.z, r.pos.y + 1.2);
    this.playerPos.set(r.pos.x, Math.max(gYNow, r.pos.y - 0.26), r.pos.z);

    if (this.playerVehicleRig) {
      this.playerVehicleRig.group.visible = true;
      this.playerVehicleRig.group.position.copy(r.pos);
      this.playerVehicleRig.group.rotation.set(r.rotX, r.rotY, r.rotZ);
      const speedMag = Math.hypot(r.vel.x, r.vel.y, r.vel.z);
      this.playerVehicleRig.updateAnimation(
        dt,
        standingUp ? 'idle' : 'ragdoll',
        THREE.MathUtils.clamp(speedMag / 12, 0, 1.5),
        0,
        0,
        !r.grounded
      );
    }

    // 3rd-person ragdoll chase camera (collision-clamped so it never clips through walls)
    const camBackX = Math.sin(this.yaw) * 4.4;
    const camBackZ = Math.cos(this.yaw) * 4.4;
    _vecA.set(r.pos.x + camBackX, Math.max(gYNow + 1.5, r.pos.y + 2.35), r.pos.z + camBackZ);
    this.arena.resolveHorizontalCollision(_vecA, 0.5, _vecA.y, false);
    this.chaseCamPos.lerp(_vecA, 1 - Math.exp(-8.5 * dt));
    _vecB.set(r.pos.x, r.pos.y + 0.55, r.pos.z);
    this.chaseCamLook.lerp(_vecB, 1 - Math.exp(-12 * dt));
    this.camera.position.copy(this.chaseCamPos);
    if (this.shakeIntensity > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-9 * dt);
    }
    this.camera.lookAt(this.chaseCamLook);

    if (r.timer >= r.duration) {
      this.clearPlayerRagdoll();
      this.playerPos.set(r.pos.x, gYNow, r.pos.z);
      this.arena.resolveHorizontalCollision(this.playerPos, 0.55, this.playerPos.y, false);
      this.playerVel.set(0, 0, 0);
      this.isGrounded = true;
      this.pitch = 0;
      this.camera.fov = 75;
      this.camera.updateProjectionMatrix();
      this.viewmodel.setWeapon(this.activeWeapon);
      this.viewmodel.root.visible = this.playerAlive;
      this.emitHud();
    }
  }

  private breakJewelryCase(caseId: number, hitPoint: THREE.Vector3): void {
    const jc = this.arena.jewelryCases.find((c) => c.id === caseId);
    if (!jc || jc.glassBroken) return;
    jc.glassBroken = true;
    jc.glassMesh.visible = false;
    jc.respawnTimer = 180;
    const loc = jc.locationName ?? 'Joyería Diamond';
    this.particles.spawnImpactSparks(hitPoint, _up, 0x93c5fd, 18, 1.35);
    _vecC.set(hitPoint.x, hitPoint.y + 0.25, hitPoint.z);
    this.particles.spawnImpactSparks(_vecC, _up, 0xe0f2fe, 10, 1.1);
    this.audio.playBulletImpact('glass', 1.5);
    this.triggerPlayerWanted(`¡Vitrina rota en ${loc}!`);
    this.wantedCooldown = Math.max(this.wantedCooldown, 180);
    this.roundBanner = '¡CRISTAL DE VITRINA ROTO!';
    this.roundSubBanner = `${loc} · Acércate para agarrar el botín (+$${jc.reward})`;
    this.roundBannerTimer = 2.6;
  }

  private tickJewelryCaseRespawns(dt: number): void {
    for (let i = 0; i < this.arena.jewelryCases.length; i++) {
      const jc = this.arena.jewelryCases[i];
      if (!jc.looted) jc.jewelMesh.rotation.y += dt * 1.8;
      if (jc.glassBroken || jc.looted) {
        jc.respawnTimer -= dt;
        if (jc.respawnTimer <= 0) {
          jc.glassBroken = false;
          jc.looted = false;
          jc.glassMesh.visible = true;
          jc.jewelMesh.visible = true;
        }
      }
    }
  }

  private updateJewelryCases(dt: number): void {
    this.tickJewelryCaseRespawns(dt);
    if (this.activeVehicleId !== null || this.playerRagdoll.active) return;
    for (let i = 0; i < this.arena.jewelryCases.length; i++) {
      const jc = this.arena.jewelryCases[i];
      if (!jc.glassBroken || jc.looted) continue;
      const d = Math.hypot(this.playerPos.x - jc.pos.x, this.playerPos.z - jc.pos.z);
      if (d <= 2.65 && Math.abs(this.playerPos.y - jc.pos.y) < 3.0) {
        jc.looted = true;
        jc.jewelMesh.visible = false;
        jc.respawnTimer = 180;
        const loc = jc.locationName ?? 'Joyería Diamond';
        this.money += jc.reward;
        this.heistBankTotal += jc.reward;
        this.score += 120;
        this.wantedCooldown = Math.max(this.wantedCooldown, 180);
        this.triggerPlayerWanted(`¡Botín robado en ${loc}!`);
        this.audio.playPickup();
        this.roundBanner = `¡BOTÍN AGARRADO! +$${jc.reward}`;
        this.roundSubBanner = `${loc} · 3:00 de huida · ¡Cuidado con la Policía!`;
        this.roundBannerTimer = 2.8;
      }
    }
  }

  public cutDefuseWire(wireIndex: 0 | 1 | 2): void {
    if (!this.wasDefusingC4 || this.defuseWireBoosted || this.bombState.status !== 'planted') return;
    if (wireIndex === this.defuseWireTarget) {
      this.bombState.defuseProgress = Math.min(1, this.bombState.defuseProgress + 0.35);
      this.defuseWireBoosted = true;
      this.audio.playPickup();
    } else {
      this.bombState.defuseProgress = Math.max(0, this.bombState.defuseProgress - 0.15);
      this.defuseWireTarget = Math.floor(Math.random() * 3) as 0 | 1 | 2;
      this.audio.playPlayerHurt();
    }
    this.emitHud();
  }

  private emitHud(): void {
    const spec = WEAPON_SPECS[this.activeWeapon];
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const ads = this.isAds();
    const scoped = this.isScopedNow();
    const isSliding = this.slideTimer > 0;
    const crouching = this.isCrouching();
    const spreadPx = Math.round(
      ((ads ? 4 : 10) + spec.spreadHip * 180 + horizSpeed * 0.9 + this.recoilPitchOffset * 260) *
        (crouching ? 0.72 : 1)
    );

    const radarBlips: RadarBlip[] = [];
    const worldMapBlips: WorldMapBlip[] = [];

    const playerTeam: TeamId = this.getPlayerTeam();
    let ctAlive = this.playerAlive && playerTeam === 'ct' ? 1 : 0;
    let tAlive = this.playerAlive && playerTeam === 't' ? 1 : 0;

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.state !== 'alive') continue;
      if (b.team === 'ct') ctAlive++;
      else tAlive++;

      const blipTeam: RadarBlip['team'] =
        this.mode === 'ciudad' && b.team === 't' && b.criminalPhase === 'civilian'
          ? 'civilian'
          : b.team;
      worldMapBlips.push({
        x: b.pos.x,
        z: b.pos.z,
        team: blipTeam,
        label: b.name,
      });
    }

    if (this.isMultiplayer) {
      this.remotePlayers.forEach((rp) => {
        if (!rp.alive) return;
        if (rp.team === 'ct') ctAlive++;
        else tAlive++;

        const blipTeam: RadarBlip['team'] =
          this.mode === 'ciudad' && rp.team === 't' && rp.criminalPhase === 'civilian'
            ? 'civilian'
            : rp.team;
        worldMapBlips.push({
          x: rp.pos.x,
          z: rp.pos.z,
          team: blipTeam,
          label: rp.name,
        });
      });
    }

    const pushMarker = (pos: THREE.Vector3, team: RadarBlip['team'], label?: string) => {
      worldMapBlips.push({
        x: pos.x,
        z: pos.z,
        team,
        label,
      });
    };

    if (this.mode === 'botin') {
      pushMarker(this.ctFlag.pos, 'flag_ct', 'Botín POL');
      pushMarker(this.tFlag.pos, 'flag_t', 'Botín LAD');
    } else if (this.mode === 'atraco') {
      pushMarker(this.arena.siteAPos, 'site_a', 'Bóveda A');
      pushMarker(this.arena.siteBPos, 'site_b', 'Bóveda B');
      if (this.bombState.status === 'dropped' || this.bombState.status === 'planted') {
        pushMarker(this.bombState.pos, 'bomb', 'C4');
      }
    }

    for (let i = 0; i < this.arena.heistSpots.length; i++) {
      const hs = this.arena.heistSpots[i];
      if (hs.cooldown <= 0 || hs.alertTimer > 0) {
        if (hs.isStealableItem) {
          if (hs.alertTimer <= 0) {
            const dist = Math.hypot(hs.pos.x - this.playerPos.x, hs.pos.z - this.playerPos.z);
            if (dist > 34 || Math.abs(hs.pos.y - this.playerPos.y) > 4.2) continue;
          } else if (hs.cooldown > 0) {
            // Item already stolen — only show active alert blip for police
            if (playerTeam !== 'ct') continue;
          }
        } else {
          const isIndoor = hs.category === 'house' || hs.category === 'office';
          if (isIndoor && hs.alertTimer <= 0) {
            const dist = Math.hypot(hs.pos.x - this.playerPos.x, hs.pos.z - this.playerPos.z);
            if (dist > 95) continue;
          }
        }
        worldMapBlips.push({
          x: hs.pos.x,
          z: hs.pos.z,
          team: 'heist',
          heistIcon: hs.category,
          isAlerted: hs.alertTimer > 0,
          label: hs.name,
        });
      }
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.destroyed && !v.occupiedByPlayer && !this.remoteDriverVehicleIdMap.has(v.id)) {
        const specV = VEHICLE_SPECS[v.kind];
        pushMarker(
          v.pos,
          specV.isAircraft ? 'vehicle_air' : specV.isMoto ? 'vehicle_moto' : 'vehicle_car',
          specV.name
        );
      }
    }

    const remoteEntries: ScoreboardEntry[] = [];
    if (this.isMultiplayer) {
      this.remotePlayers.forEach((rp) => {
        remoteEntries.push({
          id: rp.clientId,
          name: `${rp.name} (Online)`,
          clanTag: rp.clanTag ?? undefined,
          team: rp.team,
          criminalPhase:
            this.mode === 'ciudad' && rp.team === 't' ? rp.criminalPhase : undefined,
          isPlayer: false,
          kills: rp.kills,
          deaths: rp.deaths,
          alive: rp.alive,
        });
      });
    }

    const localScoreEntry: ScoreboardEntry[] =
      this.phase === 'team_select'
        ? []
        : [
            {
              id: 'player',
              name:
                this.localPlayerName || (playerTeam === 'ct' ? 'Operador (POL)' : 'Operador (LAD)'),
              clanTag: this.playerClanTag ?? undefined,
              team: playerTeam,
              criminalPhase:
                this.mode === 'ciudad' && playerTeam === 't' ? this.playerCriminalPhase : undefined,
              isPlayer: true,
              kills: this.kills,
              deaths: this.deaths,
              alive: this.playerAlive,
            },
          ];

    const scoreboard: ScoreboardEntry[] = [
      ...localScoreEntry,
      ...remoteEntries,
      ...this.bots.map((b) => ({
        id: `bot-${b.id}`,
        name: b.name,
        clanTag: b.clanTag,
        team: b.team,
        criminalPhase:
          this.mode === 'ciudad' && b.team === 't' ? b.criminalPhase : undefined,
        isPlayer: false,
        kills: b.kills,
        deaths: b.deaths,
        alive: b.state === 'alive',
      })),
    ].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

    const weaponsSnapshot = {} as Record<WeaponId, WeaponRuntimeState>;
    ALL_WEAPONS.forEach((wid) => {
      weaponsSnapshot[wid] = { ...this.weaponStates[wid] };
    });

    const getHolderName = (flag: FlagState): string | null => {
      if (flag.status !== 'carried') return null;
      if (flag.carrierKind === 'player') return 'Tú';
      if (flag.carrierBotId !== null) {
        return this.bots.find((b) => b.id === flag.carrierBotId)?.name ?? null;
      }
      return null;
    };

    const bombCarrierName =
      this.mode === 'atraco' && this.bombState.status === 'carrying'
        ? this.bombState.carrierKind === 'player'
          ? 'Tú'
          : this.bombState.carrierBotId !== null
          ? this.bots.find((b) => b.id === this.bombState.carrierBotId)?.name ?? null
          : null
        : null;
    const mapMeta = MAP_CONFIG[this.mapId];
    const carryingBomb = this.isPlayerCarryingBomb();
    const canPlantHere = this.canPlayerPlantNow();

    const activeVeh =
      this.activeVehicleId !== null
        ? this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed) ?? null
        : null;
    const nearbyVeh =
      this.nearbyVehicleId !== null && this.activeVehicleId === null
        ? this.vehicles.find((item) => item.id === this.nearbyVehicleId && !item.destroyed) ?? null
        : null;
    const activeVehSpec = activeVeh ? VEHICLE_SPECS[activeVeh.kind] : null;
    const nearbyVehSpec = nearbyVeh ? VEHICLE_SPECS[nearbyVeh.kind] : null;
    const activeRefuelStation = activeVeh ? this.refuelStationFor(activeVeh.pos) : null;
    const hs = this.activeHeistTarget;
    const holdingAction = this.keys.has('KeyE') || this.virtualDefuse;

    this.onHudUpdate({
      phase: this.phase,
      mapId: this.mapId,
      mode: this.mode,
      difficulty: this.difficulty,
      roomName: this.roomName,
      maxPlayers: this.maxPlayers,
      clanTag: this.playerClanTag,
      clanColor: this.playerClanColor,
      playerTeam,
      playerCriminalPhase: this.playerCriminalPhase,
      wantedCooldown: Math.max(0, this.wantedCooldown),
      cosmetics: { ...this.cosmetics },
      pointerLocked: this.pointerLocked,
      pointerLockFailed: this.pointerLockFailed,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      armor: Math.ceil(this.armor),
      maxArmor: this.maxArmor,
      money: this.money,
      score: this.score,
      bestScore: this.bestScore,
      round: this.round,
      maxRounds: this.maxRounds,
      ctScore: this.ctScore,
      tScore: this.tScore,
      ctAlive,
      tAlive,
      combo: this.combo,
      kills: this.kills,
      deaths: this.deaths,
      headshots: this.headshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      activeWeapon: this.activeWeapon,
      grenadeEquipped: this.grenadeEquipped,
      c4Equipped: this.c4Equipped,
      loadout: { ...this.loadout },
      ownedWeapons: Array.from(this.ownedWeapons),
      shopOpen: this.shopOpen,
      weapons: weaponsSnapshot,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? Math.min(1, this.reloadTimer / Math.max(0.1, this.reloadDuration))
        : 0,
      isAds: ads,
      isScoped: scoped,
      isSprinting:
        !isSliding &&
        !crouching &&
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint) &&
        this.getMoveAxes().moveZ > 0.15 &&
        !ads &&
        !this.isReloading,
      isSliding,
      isCrouching: crouching,
      grenades: this.grenades,
      maxGrenades: this.maxGrenades,
      medkits: this.medkits,
      maxMedkits: this.maxMedkits,
      medkitEquipped: this.medkitEquipped,
      medkitHealProgress: this.medkitHealProgress,
      showScoreboard: this.showScoreboard,
      crosshairSpread: spreadPx,
      hitMarkerType: this.hitMarkerType,
      damageIndicatorAngle: this.damageIndicatorAngle,
      damageFlash: this.damageFlash,
      roundBanner: this.roundBanner,
      roundSubBanner: this.roundSubBanner,
      killCallout: this.killCallout,
      radarBlips,
      killFeed: [...this.killFeed],
      scoreboard,
      ctf:
        this.mode === 'botin'
          ? {
              ctCaptures: this.ctfCtCaptures,
              tCaptures: this.ctfTCaptures,
              maxCaptures: this.ctfMaxCaptures,
              ctFlagStatus: this.ctFlag.status,
              tFlagStatus: this.tFlag.status,
              playerCarryingFlag:
                (this.tFlag.status === 'carried' && this.tFlag.carrierKind === 'player') ||
                (this.ctFlag.status === 'carried' && this.ctFlag.carrierKind === 'player'),
              ctFlagHolder: getHolderName(this.ctFlag),
              tFlagHolder: getHolderName(this.tFlag),
              respawnTimer: this.playerAlive ? 0 : Math.max(0, this.playerDeadSpectateTimer),
            }
          : undefined,
      bomb:
        this.mode === 'atraco'
          ? {
              status: this.bombState.status,
              site: this.bombState.site,
              timer: this.bombState.timer,
              maxTimer: this.bombState.maxTimer,
              defuseProgress: this.bombState.defuseProgress,
              canDefuse: this.isNearPlantedBomb(),
              isDefusing:
                this.isNearPlantedBomb() &&
                (this.keys.has('KeyE') || this.virtualDefuse) &&
                this.bombState.defuseProgress > 0,
              playerCarryingBomb: carryingBomb,
              canPlant: canPlantHere,
              isPlanting: canPlantHere && this.bombState.plantProgress > 0,
              plantProgress: this.bombState.plantProgress,
              carrierName: bombCarrierName,
              siteALabel: mapMeta.siteALabel,
              siteBLabel: mapMeta.siteBLabel,
              defuseWireTarget: this.defuseWireTarget,
              defuseWireBoosted: this.defuseWireBoosted,
            }
          : undefined,
      nearbyVehiclePrompt:
        nearbyVeh && nearbyVehSpec
          ? {
              label: nearbyVehSpec.name,
              kind: nearbyVeh.kind,
              asPassenger: this.findFreeSeatInVehicle(nearbyVeh, true) > 0,
              occupiedSeats: this.getVehicleOccupiedCount(nearbyVeh),
              maxSeats: nearbyVeh.seatOccupants.length,
            }
          : null,
      activeVehicle:
        activeVeh && activeVehSpec
          ? {
              id: activeVeh.id,
              kind: activeVeh.kind,
              name: activeVehSpec.name,
              isAircraft: activeVehSpec.isAircraft,
              isHeli: activeVehSpec.isHeli,
              isPlane: activeVehSpec.isPlane,
              isMoto: activeVehSpec.isMoto,
              hasWeapon: activeVehSpec.hasWeapon,
              speedKmh: Math.round(Math.abs(activeVeh.forwardSpeed) * 3.6),
              altitude: Math.max(0, Math.round(activeVeh.pos.y)),
              sirenActive: activeVeh.sirenActive,
              damageStage:
                activeVeh.damageStage === 3
                  ? 'burnt'
                  : activeVeh.damageStage === 2
                  ? 'fire'
                  : activeVeh.damageStage === 1
                  ? 'smoke'
                  : 'ok',
              fuelType: activeVehSpec.fuelType,
              fuelPct: Math.round((activeVeh.fuel / activeVehSpec.fuelCapacity) * 100),
              seats: activeVeh.seatOccupants.length,
              seatIndex: this.activeVehicleSeat,
              isDriver: this.activeVehicleSeat === 0,
              occupiedSeats: this.getVehicleOccupiedCount(activeVeh),
              canDriveBy: this.activeVehicleSeat > 0,
              refuel: activeRefuelStation
                ? {
                    canRefuel: Math.abs(activeVeh.forwardSpeed) < 1.4,
                    stationName: activeRefuelStation.name,
                    progress: activeVeh.fuel / activeVehSpec.fuelCapacity,
                    compatible: activeRefuelStation.fuels.includes(activeVehSpec.fuelType),
                  }
                : null,
              ignition: {
                engineOn: activeVeh.engineOn,
                cranking: activeVeh.ignitionCranking,
                needle: activeVeh.ignitionNeedle,
                zoneStart: IGNITION_ZONE_START,
                zoneEnd: IGNITION_ZONE_END,
                lastResult: activeVeh.ignitionLastResult,
              },
            }
          : null,
      nearbyHeist: hs
        ? {
            id: hs.id,
            name: hs.name,
            category: hs.category,
            reward: hs.reward,
            progress: hs.progress,
            cooldown: hs.cooldown,
            canRob: playerTeam === 't' && hs.cooldown <= 0,
            isRobbing:
              playerTeam === 't' &&
              hs.cooldown <= 0 &&
              (hs.id === 'banco_hall' ? this.safeCrack.active : holdingAction && hs.progress > 0),
            isRobbedAlert: hs.alertTimer > 0,
            canSecure: playerTeam === 'ct' && hs.alertTimer > 0,
          }
        : null,
      nearbyElevator: this.nearbyElevatorState
        ? {
            elevatorId: this.nearbyElevatorState.elevator.id,
            buildingName: this.nearbyElevatorState.elevator.buildingName,
            inside: this.nearbyElevatorState.inside,
            playerFloor: this.nearbyElevatorState.playerFloor,
            currentFloor: this.nearbyElevatorState.elevator.currentFloor,
            targetFloor: this.nearbyElevatorState.elevator.targetFloor,
            moving:
              this.nearbyElevatorState.elevator.state === 'moving' ||
              this.nearbyElevatorState.elevator.state === 'closing',
            floors: this.nearbyElevatorState.elevator.floors.map((fl, fIdx) => {
              const hasHeist = Boolean(
                fl.heistSpotIds?.some((sid) => {
                  const spot = this.arena.heistSpots.find((s) => s.id === sid);
                  return spot && spot.cooldown <= 0;
                })
              );
              return {
                index: fIdx,
                label: fl.label,
                hasHeist,
              };
            }),
          }
        : null,
      safeCrack: this.safeCrack.active
        ? (() => {
            const m = this.getSafeMetrics();
            return {
              active: true,
              heistId: this.safeCrack.heistId,
              title: this.safeCrack.title,
              stage: this.safeCrack.stage,
              totalStages: this.safeCrack.targets.length,
              dialValue: Math.round(this.safeCrack.dialValue) % 100,
              proximity: m.proximity,
              inSweetSpot: m.inSweetSpot,
              reward: this.safeCrack.reward,
              unlockedPins: [...this.safeCrack.unlockedPins],
              feedback: this.safeCrack.feedback,
            };
          })()
        : null,
      heistBankTotal: this.heistBankTotal,
      openWorldRespawnTimer:
        this.mode === 'ciudad' && !this.playerAlive ? Math.max(0, this.playerDeadSpectateTimer) : 0,
      muted: this.audio.isMuted(),
      sensitivity: this.sensitivity,
      isSoftwareGl: this.isSoftwareGl,
      isMultiplayer: this.isMultiplayer,
      onlinePlayersCount: this.isMultiplayer ? this.remotePlayers.size + 1 : 1,
      playerDisplayName: this.localPlayerName,
      chatMessages: this.isMultiplayer ? [...this.chatMessages] : undefined,
      weather: this.weatherPreset,
      activeWeather: this.activeWeatherKind,
      timeOfDay: this.timeOfDayPreset,
      clockHour: this.currentClockHour,
      worldDay: this.worldDay,
      playerWorldPos: { x: this.playerPos.x, z: this.playerPos.z },
      playerYaw: this.yaw,
      arenaBounds: this.arena.arenaBounds,
      worldMapBlips,
      totalPlayers: scoreboard.length,
    });
  }

  private disconnectMultiplayerSession(): void {
    if (this.mpUnsubscribe) {
      this.mpUnsubscribe();
      this.mpUnsubscribe = null;
    }
    if (this.mpSession) {
      this.mpSession.disconnect();
      this.mpSession = null;
    }
    this.isMultiplayer = false;
    this.localClientId = null;
    this.clearRemotePlayers();
  }

  private clearRemotePlayers(): void {
    this.remotePlayers.forEach((rp) => {
      disposeRemotePlayer(rp);
    });
    this.remotePlayers.clear();
    this.remoteDriverVehicleIdMap.clear();
    this.remoteVehicleTargets.clear();
  }

  private isEnemyRemotePlayer(rp: RemotePlayerEntity): boolean {
    if (rp.team === this.getPlayerTeam()) return false;
    if (this.mode === 'ciudad' && this.getPlayerTeam() === 'ct' && rp.team === 't') {
      return rp.criminalPhase === 'robber';
    }
    return true;
  }

  private upsertRemotePlayer(data: RemotePlayerPayload): void {
    if (!data.clientId || data.clientId === this.localClientId) return;
    let rp = this.remotePlayers.get(data.clientId);
    const cosmetics = sanitizeCosmeticLoadout(data.cosmetics);

    if (!rp) {
      const rig = new CharacterRig(
        0,
        'trooper',
        data.team,
        this.textures,
        this.shadowsEnabled,
        cosmetics
      );
      stampRemoteClientHitMeshes(rig, data.clientId);
      if (data.team === 't') {
        rig.setCriminalPhase(data.criminalPhase ?? 'robber');
      }
      rig.setActiveWeaponSlot(weaponIdToRigSlot(data.weapon || 'rifle'));
      const gY = this.arena.groundHeightAt(data.x || 0, data.z || 0, (data.y || 0) + 2);
      const startY = Number.isFinite(data.y) ? data.y : gY;
      rig.group.position.set(data.x || 0, startY, data.z || 0);
      rig.group.rotation.y = data.yaw || 0;
      const nameSprite = createRemoteNameplateSprite(
        data.name || 'Operador',
        data.clanTag ?? null,
        data.team
      );
      rig.group.add(nameSprite);
      this.scene.add(rig.group);

      rp = {
        clientId: data.clientId,
        name: data.name || 'Operador',
        clanTag: data.clanTag ?? null,
        team: data.team,
        criminalPhase: data.criminalPhase ?? (data.team === 't' && this.mode === 'ciudad' ? 'civilian' : 'robber'),
        weapon: data.weapon || 'rifle',
        hp: Number.isFinite(data.hp) ? data.hp : 100,
        maxHp: data.maxHp || 100,
        armor: data.armor ?? 50,
        alive: data.alive !== false,
        kills: data.kills ?? 0,
        deaths: data.deaths ?? 0,
        score: data.score ?? 0,
        vehicleId: data.vehicleId ?? null,
        seatIndex: typeof data.seatIndex === 'number' ? data.seatIndex : 0,
        pos: new THREE.Vector3(data.x || 0, startY, data.z || 0),
        targetPos: new THREE.Vector3(data.x || 0, startY, data.z || 0),
        yaw: data.yaw || 0,
        targetYaw: data.yaw || 0,
        pitch: data.pitch || 0,
        targetPitch: data.pitch || 0,
        anim: data.anim || 'idle',
        lastAnim: data.anim || 'idle',
        driveByTimer: 0,
        rig,
        nameSprite,
        cosmetics,
        mountedVehicleId: null,
        mountedSeatIndex: 0,
      };
      this.remotePlayers.set(data.clientId, rp);
      return;
    }

    rp.targetPos.set(
      Number.isFinite(data.x) ? data.x : rp.targetPos.x,
      Number.isFinite(data.y) ? data.y : rp.targetPos.y,
      Number.isFinite(data.z) ? data.z : rp.targetPos.z
    );
    if (Number.isFinite(data.yaw)) rp.targetYaw = data.yaw;
    if (Number.isFinite(data.pitch)) rp.targetPitch = data.pitch;
    if (data.anim) rp.anim = data.anim;
    // La skin del remoto se refresca si cambia y viene en el paquete
    if (data.cosmetics && JSON.stringify(cosmetics) !== JSON.stringify(rp.cosmetics)) {
      rp.cosmetics = cosmetics;
      rp.rig.setCosmetics(cosmetics);
    }
    if (data.weapon && data.weapon !== rp.weapon) {
      rp.weapon = data.weapon;
      rp.rig.setActiveWeaponSlot(weaponIdToRigSlot(data.weapon));
    }
    if (data.criminalPhase && data.criminalPhase !== rp.criminalPhase) {
      rp.criminalPhase = data.criminalPhase;
      rp.rig.setCriminalPhase(data.criminalPhase);
    }
    if (typeof data.hp === 'number') rp.hp = data.hp;
    if (typeof data.kills === 'number') rp.kills = data.kills;
    if (typeof data.deaths === 'number') rp.deaths = data.deaths;
    if (typeof data.score === 'number') rp.score = data.score;
    rp.vehicleId = typeof data.vehicleId === 'number' && data.vehicleId >= 0 ? data.vehicleId : null;
    if (typeof data.seatIndex === 'number' && Number.isInteger(data.seatIndex)) {
      rp.seatIndex = Math.max(0, Math.min(3, data.seatIndex));
    } else if (rp.vehicleId === null) {
      rp.seatIndex = 0;
    }
    if (typeof data.alive === 'boolean' && data.alive !== rp.alive) {
      rp.alive = data.alive;
      rp.rig.group.visible = rp.alive;
    }
  }

  private removeRemotePlayer(clientId: string): void {
    const rp = this.remotePlayers.get(clientId);
    if (!rp) return;
    if (rp.mountedVehicleId !== null) {
      const mv = this.vehicles.find((item) => item.id === rp.mountedVehicleId);
      this.releaseVehicleSeat(mv, 'remote', clientId);
      if (this.remoteDriverVehicleIdMap.get(rp.mountedVehicleId) === clientId) {
        this.remoteDriverVehicleIdMap.delete(rp.mountedVehicleId);
        this.remoteVehicleTargets.delete(rp.mountedVehicleId);
      }
    }
    disposeRemotePlayer(rp);
    this.remotePlayers.delete(clientId);
  }

  private applyRemoteVehiclesSnapshot(vehicles: RemoteVehiclePayload[]): void {
    if (!Array.isArray(vehicles)) return;
    const seenDriven = new Set<number>();
    for (let i = 0; i < vehicles.length; i++) {
      const rv = vehicles[i];
      if (!rv || typeof rv.id !== 'number') continue;
      if (rv.driverId && rv.driverId !== this.localClientId) {
        seenDriven.add(rv.id);
        this.remoteDriverVehicleIdMap.set(rv.id, rv.driverId);
        this.remoteVehicleTargets.set(rv.id, rv);
      } else {
        this.remoteDriverVehicleIdMap.delete(rv.id);
        this.remoteVehicleTargets.delete(rv.id);
      }
    }
    Array.from(this.remoteDriverVehicleIdMap.keys()).forEach((vid) => {
      if (!seenDriven.has(vid)) {
        this.remoteDriverVehicleIdMap.delete(vid);
        this.remoteVehicleTargets.delete(vid);
      }
    });
  }

  private handleServerEvent(ev: ServerWsEvent): void {
    if (this.disposed || !this.isMultiplayer) return;

    switch (ev.type) {
      case 'player_joined': {
        this.upsertRemotePlayer(ev.player);
        this.emitHud();
        break;
      }
      case 'player_left': {
        this.removeRemotePlayer(ev.clientId);
        this.emitHud();
        break;
      }
      case 'world_tick': {
        const activeIds = new Set<string>();
        for (let i = 0; i < ev.players.length; i++) {
          const p = ev.players[i];
          if (p.clientId === this.localClientId) continue;
          activeIds.add(p.clientId);
          this.upsertRemotePlayer(p);
        }
        Array.from(this.remotePlayers.keys()).forEach((cid) => {
          if (!activeIds.has(cid)) {
            this.removeRemotePlayer(cid);
          }
        });
        this.applyRemoteVehiclesSnapshot(ev.vehicles);
        break;
      }
      case 'remote_shot': {
        const rp = this.remotePlayers.get(ev.clientId);
        if (!rp || !rp.alive) break;
        rp.rig.triggerFireAnim();
        if (rp.vehicleId !== null && rp.seatIndex > 0) {
          rp.driveByTimer = 0.85;
        }
        const origin =
          Array.isArray(ev.origin) && ev.origin.length === 3
            ? _vecA.set(ev.origin[0], ev.origin[1], ev.origin[2])
            : rp.rig.getActiveMuzzleWorldPosition(_vecA);
        const dir =
          Array.isArray(ev.dir) && ev.dir.length === 3
            ? _vecB.set(ev.dir[0], ev.dir[1], ev.dir[2]).normalize()
            : _vecB.set(-Math.sin(rp.yaw), 0, -Math.cos(rp.yaw)).normalize();
        const end = _vecC.copy(origin).addScaledVector(dir, 78);
        const spec = WEAPON_SPECS[rp.weapon] || WEAPON_SPECS.rifle;
        this.particles.spawnTracer(origin, end, spec.tracerColor, 0.9, 0.075);
        const dist = origin.distanceTo(this.playerPos);
        if (dist < 48) {
          this.audio.playWeaponFire(rp.weapon || 'rifle');
        }
        break;
      }
      case 'player_damaged': {
        if (ev.targetId === this.localClientId) {
          const attacker = this.remotePlayers.get(ev.attackerId);
          this.health = Math.max(0, ev.hp);
          this.armor = Math.max(0, ev.armor);
          this.audio.playPlayerHurt();
          this.damageFlash = 0.85;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.036);
          if (attacker) {
            _vecA.subVectors(attacker.pos, this.playerPos);
            let relAngle = Math.atan2(_vecA.x, _vecA.z) - (this.yaw + Math.PI);
            while (relAngle > Math.PI) relAngle -= Math.PI * 2;
            while (relAngle < -Math.PI) relAngle += Math.PI * 2;
            this.damageIndicatorAngle = relAngle;
            this.damageIndicatorTimer = 0.85;
          }
          this.emitHud();
        } else {
          const target = this.remotePlayers.get(ev.targetId);
          if (target) {
            target.hp = ev.hp;
            target.armor = ev.armor;
            target.rig.applyHitImpulse(ev.isHeadshot);
          }
        }
        break;
      }
      case 'player_killed': {
        this.ctScore = ev.ctScore;
        this.tScore = ev.tScore;
        const spec = WEAPON_SPECS[ev.weapon as WeaponId];
        const weaponLabel =
          ev.weapon === 'grenade'
            ? 'Frag HE'
            : ev.weapon === 'c4'
            ? 'C4'
            : spec?.shortName ?? String(ev.weapon).toUpperCase();
        const killerLabel = ev.killerId === this.localClientId ? 'Tú' : ev.killerName;
        const victimLabel = ev.victimId === this.localClientId ? 'Tú' : ev.victimName;

        this.pushKillFeed(
          killerLabel,
          ev.killerTeam,
          victimLabel,
          ev.victimTeam,
          weaponLabel,
          ev.isHeadshot,
          ev.weapon,
          ev.killerClan ?? undefined,
          ev.victimClan ?? undefined
        );

        if (ev.killerId === this.localClientId) {
          this.kills += 1;
          if (ev.isHeadshot) this.headshots += 1;
          this.score += ev.isHeadshot ? 160 : 100;
          this.money += 350;
          this.hitMarkerType = 'kill';
          this.hitMarkerTimer = 0.25;
          this.audio.playHitMarker(true, true);
          if (ev.isHeadshot) {
            this.killCallout = { title: 'TIRO EN LA CABEZA', sub: `${ev.victimName} · +160 pts`, tone: 'head' };
            this.killCalloutTimer = 1.8;
          }
        } else {
          const killerRp = this.remotePlayers.get(ev.killerId);
          if (killerRp) killerRp.kills += 1;
        }

        if (ev.victimId === this.localClientId) {
          if (this.activeVehicleId !== null) {
            this.exitActiveVehicle(true);
          }
          this.health = 0;
          this.playerAlive = false;
          this.deaths += 1;
          this.grenadeEquipped = false;
          this.c4Equipped = false;
          this.viewmodel.root.visible = false;
          this.playerDeadSpectateTimer = 4.5;
          this.roundBanner = 'ELIMINADO EN MULTIJUGADOR';
          this.roundSubBanner = `Abatido por ${ev.killerName} · Reapareciendo en 4.5s...`;
          this.roundBannerTimer = 4.2;
        } else {
          const victimRp = this.remotePlayers.get(ev.victimId);
          if (victimRp) {
            victimRp.alive = false;
            victimRp.deaths += 1;
            if (victimRp.mountedVehicleId !== null) {
              this.remoteDriverVehicleIdMap.delete(victimRp.mountedVehicleId);
              victimRp.mountedVehicleId = null;
              this.scene.add(victimRp.rig.group);
              victimRp.rig.group.position.copy(victimRp.pos);
            }
            victimRp.rig.triggerDeath(ev.isHeadshot, false, ev.weapon === 'rpg' || ev.weapon === 'grenade');
          }
        }
        this.emitHud();
        break;
      }
      case 'player_respawned': {
        if (ev.player.clientId === this.localClientId) {
          this.respawnPlayerAtTeamHq();
          if (Number.isFinite(ev.player.x) && Number.isFinite(ev.player.z)) {
            this.playerPos.set(
              ev.player.x,
              this.arena.groundHeightAt(ev.player.x, ev.player.z, 2),
              ev.player.z
            );
          }
          this.emitHud();
        } else {
          const rp = this.remotePlayers.get(ev.player.clientId);
          if (rp) {
            rp.alive = true;
            rp.hp = ev.player.hp;
            rp.armor = ev.player.armor ?? 50;
            rp.pos.set(ev.player.x, ev.player.y, ev.player.z);
            rp.targetPos.copy(rp.pos);
            rp.rig.group.visible = true;
          } else {
            this.upsertRemotePlayer(ev.player);
          }
        }
        break;
      }
      case 'vehicle_denied': {
        const active = this.vehicles.find((v) => v.id === ev.vehicleId);
        // If we are riding as passenger on an older server build that only tracks driverId, keep passenger seat smoothly
        if (this.activeVehicleId === ev.vehicleId && this.activeVehicleSeat > 0) {
          break;
        }
        if (this.activeVehicleId === ev.vehicleId && active) {
          const fallbackSeat = this.findFreeSeatInVehicle(active, false);
          if (fallbackSeat > 0) {
            this.finishVehicleExit(active, true);
            this.enterVehicle(active);
            break;
          }
          this.finishVehicleExit(active, true);
        }
        this.roundBanner = 'ASIENTO OCUPADO';
        this.roundSubBanner = ev.reason || 'Otro jugador conduce ese vehículo';
        this.roundBannerTimer = 2.0;
        this.emitHud();
        break;
      }
      case 'vehicle_seat': {
        if (ev.driverId && ev.driverId !== this.localClientId) {
          this.remoteDriverVehicleIdMap.set(ev.vehicleId, ev.driverId);
          if (ev.vehicle) {
            this.remoteVehicleTargets.set(ev.vehicleId, ev.vehicle);
          }
          // Only eject local player if they were trying to drive seat 0; keep passengers seated!
          if (this.activeVehicleId === ev.vehicleId && this.activeVehicleSeat === 0) {
            const active = this.vehicles.find((v) => v.id === ev.vehicleId);
            if (active) this.finishVehicleExit(active, true);
          }
        } else if (!ev.driverId) {
          this.remoteDriverVehicleIdMap.delete(ev.vehicleId);
          this.remoteVehicleTargets.delete(ev.vehicleId);
        }
        if (Array.isArray(ev.seats)) {
          const targetVeh = this.vehicles.find((v) => v.id === ev.vehicleId);
          if (targetVeh) {
            for (let si = 0; si < targetVeh.seatOccupants.length; si++) {
              const sid = ev.seats[si] ?? null;
              if (sid && sid === this.localClientId) {
                targetVeh.seatOccupants[si] = { kind: 'player', id: sid };
              } else if (typeof sid === 'string') {
                targetVeh.seatOccupants[si] = { kind: 'remote', id: sid };
              } else if (targetVeh.seatOccupants[si]?.kind === 'remote') {
                targetVeh.seatOccupants[si] = null;
              }
            }
          }
        }
        break;
      }
      case 'heist_completed': {
        const spot = this.arena.heistSpots.find((s) => s.id === ev.heistId);
        if (spot) {
          spot.cooldown = ev.cooldownSec || (spot.isStealableItem ? 120 : 45);
          spot.alertTimer = spot.isStealableItem ? 30 : 16;
          spot.progress = 0;
          if (spot.isStealableItem) {
            if (spot.lootGroup) spot.lootGroup.visible = false;
            spot.ringMesh.visible = false;
          }
        }
        if (ev.byId !== this.localClientId) {
          this.roundBanner = spot?.isStealableItem
            ? `¡ROBO: ${spot.name.toUpperCase()}!`
            : `¡ATRACO EN ${spot ? spot.name.toUpperCase() : ev.heistId.toUpperCase()}!`;
          this.roundSubBanner = `${ev.byName} robó +$${ev.reward} · ¡Alerta policial!`;
          this.roundBannerTimer = 3.0;
        }
        break;
      }
      case 'chat': {
        this.chatMessages = [
          ...this.chatMessages.slice(-19),
          {
            id: this.nextChatMsgId++,
            clientId: ev.clientId,
            name: ev.name,
            team: ev.team,
            clanTag: ev.clanTag,
            text: ev.text,
          },
        ];
        this.emitHud();
        break;
      }
      case 'error': {
        this.roundBanner = 'AVISO DE SALA';
        this.roundSubBanner = ev.message;
        this.roundBannerTimer = 2.5;
        this.emitHud();
        break;
      }
    }
  }

  private sendMultiplayerState(dt: number): void {
    if (!this.isMultiplayer || !this.mpSession || !this.mpSession.connected) return;
    this.mpStateSendTimer += dt;
    if (this.mpStateSendTimer < 0.05) return; // 20 Hz
    this.mpStateSendTimer = 0;

    const activeVeh =
      this.activeVehicleId !== null
        ? this.vehicles.find((item) => item.id === this.activeVehicleId && !item.destroyed) ?? null
        : null;
    const isDriver = Boolean(activeVeh && this.activeVehicleSeat === 0);
    const isPassenger = Boolean(activeVeh && this.activeVehicleSeat > 0);

    let animState: string = 'idle';
    if (!this.playerAlive) {
      animState = 'dead';
    } else if (this.playerRagdoll.active) {
      animState = 'ragdoll';
    } else if (isPassenger && activeVeh) {
      const vSpec = VEHICLE_SPECS[activeVeh.kind];
      const leaningDriveBy = this.localFireAnimTimer > 0 || this.isAds() || this.mouseFireHeld;
      animState = vSpec.isMoto
        ? leaningDriveBy
          ? 'moto_driveby'
          : 'moto_passenger'
        : leaningDriveBy
        ? 'car_driveby'
        : 'car_passenger';
    } else if (isDriver && activeVeh) {
      const vSpec = VEHICLE_SPECS[activeVeh.kind];
      animState = vSpec.isAircraft ? 'plane_ride' : vSpec.isMoto ? 'moto_ride' : 'car_ride';
    } else if (this.safeCrack.active) {
      animState = 'safe_crack';
    } else if (this.wasDefusingC4) {
      animState = 'defuse';
    } else if (this.bombState.status === 'carrying' && this.bombState.plantProgress > 0) {
      animState = 'plant';
    } else if (this.medkitEquipped && this.medkitHealProgress > 0) {
      animState = 'medkit_heal';
    } else if (this.localThrowAnimTimer > 0 || this.grenadeThrowTimer > 0) {
      animState = 'throw_grenade';
    } else if (this.localMeleeAnimTimer > 0) {
      animState = 'melee_swing';
    } else if (this.isReloading) {
      animState = 'reload';
    } else if (this.localInspectTimer > 0) {
      animState = 'inspect';
    } else if (this.localFireAnimTimer > 0) {
      animState = 'aim_fire';
    } else if (this.slideTimer > 0) {
      animState = 'slide';
    } else if (!this.isGrounded) {
      animState = 'jump';
    } else if (this.isCrouching()) {
      const spd = Math.hypot(this.playerVel.x, this.playerVel.z);
      animState = spd > 0.7 ? 'crouch_walk' : 'crouch';
    } else {
      const spd = Math.hypot(this.playerVel.x, this.playerVel.z);
      animState = spd > 9.0 ? 'run' : spd > 0.7 ? 'walk' : 'idle';
    }

    const posSource = isDriver && activeVeh ? activeVeh.pos : this.playerPos;
    const sendYaw = isDriver && activeVeh ? activeVeh.yaw : this.yaw + Math.PI;
    const payload: Record<string, unknown> = {
      type: 'state',
      x: Number(posSource.x.toFixed(2)),
      y: Number(posSource.y.toFixed(2)),
      z: Number(posSource.z.toFixed(2)),
      yaw: Number(sendYaw.toFixed(3)),
      pitch: Number(this.pitch.toFixed(3)),
      anim: animState,
      weapon: this.activeWeapon,
      seatIndex: activeVeh ? this.activeVehicleSeat : 0,
      criminalPhase: this.playerCriminalPhase,
    };

    payload.vehicleId = activeVeh ? activeVeh.id : -1;

    if (isDriver && activeVeh) {
      payload.vehicle = {
        kind: activeVeh.kind,
        x: Number(activeVeh.pos.x.toFixed(2)),
        y: Number(activeVeh.pos.y.toFixed(2)),
        z: Number(activeVeh.pos.z.toFixed(2)),
        yaw: Number(activeVeh.yaw.toFixed(3)),
        pitch: Number(activeVeh.pitch.toFixed(3)),
        roll: Number(activeVeh.roll.toFixed(3)),
        speed: Number(activeVeh.forwardSpeed.toFixed(2)),
        sirenActive: activeVeh.sirenActive,
      };
    }

    this.mpSession.send(payload);
  }

  private updateRemotePlayers(dt: number): void {
    if (!this.isMultiplayer || this.remotePlayers.size === 0) return;

    this.remotePlayers.forEach((rp) => {
      if (!rp.alive) {
        rp.rig.updateAnimation(dt, 'dead', 0, 0);
        return;
      }

      if (rp.driveByTimer > 0) {
        rp.driveByTimer = Math.max(0, rp.driveByTimer - dt);
      }

      // Trigger one-shot third-person hand animations immediately when remote player enters that state
      if (rp.anim !== rp.lastAnim) {
        if (rp.anim === 'inspect') {
          rp.rig.triggerInspectAnim(rp.weapon);
        } else if (rp.anim === 'reload') {
          rp.rig.triggerReloadAnim();
        } else if (rp.anim === 'melee_swing') {
          rp.rig.triggerMeleeAnim();
        } else if (rp.anim === 'throw_grenade') {
          rp.rig.triggerGrenadeThrowAnim();
        }
        rp.lastAnim = rp.anim;
      }

      const ridingVehicle =
        rp.vehicleId !== null
          ? this.vehicles.find((v) => v.id === rp.vehicleId && !v.destroyed) ?? null
          : null;

      if (ridingVehicle) {
        const seatIdx = Math.max(
          0,
          Math.min(ridingVehicle.seatMounts.length - 1, rp.seatIndex || 0)
        );
        const targetMount = ridingVehicle.seatMounts[seatIdx] ?? ridingVehicle.riderMount;

        if (rp.mountedVehicleId !== ridingVehicle.id || rp.mountedSeatIndex !== seatIdx) {
          if (rp.mountedVehicleId !== null && rp.mountedVehicleId !== ridingVehicle.id) {
            const oldVeh = this.vehicles.find((v) => v.id === rp.mountedVehicleId);
            this.releaseVehicleSeat(oldVeh, 'remote', rp.clientId);
          }
          rp.mountedVehicleId = ridingVehicle.id;
          rp.mountedSeatIndex = seatIdx;
          this.assignVehicleSeat(ridingVehicle, seatIdx, 'remote', rp.clientId);
          rp.rig.group.removeFromParent();
          rp.rig.group.position.set(0, 0, 0);
          rp.rig.group.rotation.set(0, 0, 0);
          targetMount.add(rp.rig.group);
        }

        targetMount.getWorldPosition(rp.pos);
        let dYaw = rp.targetYaw - rp.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        rp.yaw += dYaw * Math.min(1, dt * 14);
        rp.pitch = THREE.MathUtils.damp(rp.pitch, rp.targetPitch, 12, dt);

        const vSpec = VEHICLE_SPECS[ridingVehicle.kind];
        const spdRatio = Math.min(1.2, Math.abs(ridingVehicle.forwardSpeed) / Math.max(1, vSpec.maxSpeed));
        const seatSide: -1 | 1 = ridingVehicle.seatSides[seatIdx] ?? (seatIdx === 2 ? 1 : -1);

        if (seatIdx > 0) {
          const isDriveBy =
            rp.anim === 'car_driveby' || rp.anim === 'moto_driveby' || rp.driveByTimer > 0;
          const aimYawOffset =
            THREE.MathUtils.euclideanModulo(rp.yaw - ridingVehicle.yaw + Math.PI, Math.PI * 2) -
            Math.PI;
          const rigState: RigAnimState = vSpec.isMoto
            ? isDriveBy
              ? 'moto_driveby'
              : 'moto_passenger'
            : isDriveBy
            ? 'car_driveby'
            : 'car_passenger';
          rp.rig.updateAnimation(dt, rigState, spdRatio, rp.pitch, 0, false, {
            progress: 1,
            steer: ridingVehicle.steerAngle,
            pitch: ridingVehicle.pitch,
            speedRatio: spdRatio,
            side: seatSide,
            seatIndex: seatIdx,
            aimYawOffset,
          });
        } else {
          const rigState: RigAnimState = vSpec.isAircraft
            ? 'plane_ride'
            : vSpec.isMoto
            ? 'moto_ride'
            : 'car_ride';
          rp.rig.updateAnimation(dt, rigState, spdRatio, 0, 0, false, {
            progress: 1,
            steer: ridingVehicle.steerAngle,
            pitch: ridingVehicle.pitch,
            speedRatio: spdRatio,
            side: 1,
          });
        }
        return;
      }

      if (rp.mountedVehicleId !== null) {
        const oldVeh = this.vehicles.find((v) => v.id === rp.mountedVehicleId);
        this.releaseVehicleSeat(oldVeh, 'remote', rp.clientId);
        rp.mountedVehicleId = null;
        rp.mountedSeatIndex = 0;
        rp.rig.group.removeFromParent();
        this.scene.add(rp.rig.group);
      }

      const prevX = rp.pos.x;
      const prevZ = rp.pos.z;
      const lerpFactor = Math.min(1, dt * 14);
      rp.pos.lerp(rp.targetPos, lerpFactor);

      let dYaw = rp.targetYaw - rp.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      rp.yaw += dYaw * lerpFactor;
      rp.pitch = THREE.MathUtils.damp(rp.pitch, rp.targetPitch, 12, dt);

      rp.rig.group.position.copy(rp.pos);
      rp.rig.group.rotation.y = rp.yaw;

      const moveSpeedRatio = Math.min(
        1,
        Math.hypot(rp.pos.x - prevX, rp.pos.z - prevZ) / Math.max(0.001, dt * 10)
      );
      const validAnim: RigAnimState =
        rp.anim === 'run' ||
        rp.anim === 'walk' ||
        rp.anim === 'crouch' ||
        rp.anim === 'crouch_walk' ||
        rp.anim === 'slide' ||
        rp.anim === 'jump' ||
        rp.anim === 'safe_crack' ||
        rp.anim === 'defuse' ||
        rp.anim === 'plant' ||
        rp.anim === 'reload' ||
        rp.anim === 'inspect' ||
        rp.anim === 'melee_swing' ||
        rp.anim === 'medkit_heal' ||
        rp.anim === 'throw_grenade' ||
        rp.anim === 'aim_fire'
          ? (rp.anim as RigAnimState)
          : moveSpeedRatio > 0.65
          ? 'run'
          : moveSpeedRatio > 0.1
          ? 'walk'
          : 'idle';
      rp.rig.updateAnimation(dt, validAnim, moveSpeedRatio, rp.pitch);
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unbindEvents();
    this.disconnectMultiplayerSession();
    this.audio.stopAllLoops();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.clearVehicles();
    this.playerVehicleRig?.dispose();
    this.playerVehicleRig = null;
    this.clearBots();
    this.clearRockets();
    this.clearGrenades();
    this.rocketGeometries.forEach((g) => g.dispose());
    this.rocketMaterials.forEach((m) => m.dispose());
    this.grenadeGeometries.forEach((g) => g.dispose());
    this.grenadeMaterials.forEach((m) => m.dispose());
    this.weatherGeometries.forEach((g) => g.dispose());
    this.weatherMaterials.forEach((m) => m.dispose());
    this.weatherTextures.forEach((t) => t.dispose());
    this.titleShowcaseRigs.forEach((r) => r.dispose());
    this.arena.dispose();
    this.particles.dispose();
    this.viewmodel.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
