import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Code2,
  Compass,
  Copy,
  Crosshair,
  Download,
  Layers,
  Maximize2,
  Menu,
  Minus,
  MousePointer,
  Move,
  Navigation,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RotateCw,
  Scaling,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  cloneBlueprint,
  createMapObjectId,
  CustomMapBlueprint,
  CYBER_METROPOLIS_BLUEPRINT,
  CYBER_NEXUS_BLUEPRINT,
  DUST_CITADEL_BLUEPRINT,
  generateKestrelArenaCode,
  generateThreeJsCode,
  JUSTICE_CITY_800_BLUEPRINT,
  JUSTICE_CITY_BLUEPRINT,
  MAP_MATERIAL_LABELS,
  MAP_MATERIAL_SWATCHES,
  MAP_OBJECT_CATALOG,
  MapCatalogCategory,
  MapCatalogItem,
  MapMaterialStyle,
  MapObjectKind,
  MapObjectSpec,
  MapThemeId,
  saveCustomMap,
  STARTER_ARENA_BLUEPRINT,
} from '../game/mapBlueprints';
import {
  buildMapObjectGroup,
  createMapMaterialBank,
  MapMaterialBank,
} from '../game/mapPrefabs';
import { createTextureBank, TextureBank } from '../game/textures';

interface MapEditorProps {
  initialBlueprint?: CustomMapBlueprint | null;
  onClose: () => void;
  onSaveAndPlay: (blueprint: CustomMapBlueprint) => void;
}

type TransformMode = 'translate' | 'rotate' | 'scale';
type ExportTab = 'threejs' | 'kestrel' | 'json';
type PaletteTab = 'objects' | 'textures';

const CATEGORY_LABELS: Record<MapCatalogCategory, string> = {
  structures: 'Estructuras',
  cover: 'Cobertura',
  action: 'Acción',
  logic: 'Lógica CS',
};

const MATERIAL_KINDS = new Set<MapObjectKind>([
  'wall',
  'solid_box',
  'archway',
  'double_door',
  'pillar',
  'stairs',
  'bunker',
  'sniper_nest',
  'crate',
  'container',
  'sandbag',
  'barrier',
  'barrel',
  'vent',
  'generator',
  'platform',
  'ramp',
  'guardrail',
  'watchtower',
  'security_gate',
  'light_pole',
  'neon_sign',
]);

const SECONDARY_MATERIAL_KINDS = new Set<MapObjectKind>([
  'double_door',
  'platform',
  'watchtower',
  'stairs',
  'bunker',
  'sniper_nest',
  'generator',
  'security_gate',
  'light_pole',
  'neon_sign',
]);

const TRIM_MATERIAL_KINDS = new Set<MapObjectKind>([
  'double_door',
  'platform',
  'ramp',
  'watchtower',
  'jump_pad',
  'stairs',
  'bunker',
  'sniper_nest',
  'barrier',
  'generator',
  'security_gate',
  'light_pole',
  'neon_sign',
]);

const ALL_MATERIAL_KEYS = Object.keys(MAP_MATERIAL_LABELS) as MapMaterialStyle[];

function getSwatchStyle(style: MapMaterialStyle): React.CSSProperties {
  const sw = MAP_MATERIAL_SWATCHES[style];
  if (sw.pattern === 'brick') {
    return {
      backgroundColor: sw.primary,
      backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 6px, ${sw.secondary} 6px, ${sw.secondary} 7px), repeating-linear-gradient(90deg, transparent, transparent 9px, ${sw.secondary} 9px, ${sw.secondary} 10px)`,
    };
  }
  if (sw.pattern === 'grid') {
    return {
      backgroundColor: sw.primary,
      backgroundImage: `linear-gradient(${sw.secondary}66 1px, transparent 1px), linear-gradient(90deg, ${sw.secondary}66 1px, transparent 1px)`,
      backgroundSize: '8px 8px',
    };
  }
  if (sw.pattern === 'plank') {
    return {
      backgroundColor: sw.primary,
      backgroundImage: `repeating-linear-gradient(90deg, ${sw.primary} 0px, ${sw.primary} 5px, ${sw.secondary} 5px, ${sw.secondary} 7px)`,
    };
  }
  if (sw.pattern === 'stripe') {
    return {
      backgroundColor: sw.primary,
      backgroundImage: `repeating-linear-gradient(135deg, ${sw.primary} 0px, ${sw.primary} 5px, ${sw.secondary} 5px, ${sw.secondary} 9px)`,
    };
  }
  if (sw.pattern === 'glow') {
    return {
      background: `radial-gradient(circle at center, ${sw.primary} 25%, ${sw.secondary} 100%)`,
      boxShadow: `inset 0 0 8px ${sw.primary}`,
    };
  }
  return {
    background: `linear-gradient(135deg, ${sw.primary} 0%, ${sw.secondary} 100%)`,
  };
}

interface MaterialSwatchGridProps {
  value: MapMaterialStyle | 'auto';
  onChange: (style: MapMaterialStyle) => void;
  allowAuto?: boolean;
  onSelectAuto?: () => void;
  swatchHeightClass?: string;
}

const MaterialSwatchGrid: React.FC<MaterialSwatchGridProps> = ({
  value,
  onChange,
  allowAuto = false,
  onSelectAuto,
  swatchHeightClass = 'h-7 md:h-6',
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-[11px] md:text-[10px] text-slate-300 font-semibold">
      <span>{value === 'auto' ? 'Automático por pieza' : MAP_MATERIAL_LABELS[value]}</span>
      {allowAuto && onSelectAuto && (
        <button
          type="button"
          onClick={onSelectAuto}
          className={`px-2 py-1 md:px-1.5 md:py-0.5 rounded-xs text-[11px] md:text-[10px] font-bold border cursor-pointer ${
            value === 'auto'
              ? 'bg-sky-400 text-slate-950 border-sky-300'
              : 'bg-white/5 text-slate-300 border-white/15 hover:text-white'
          }`}
        >
          Auto
        </button>
      )}
    </div>
    <div className="grid grid-cols-6 gap-1.5 md:gap-1">
      {ALL_MATERIAL_KEYS.map((matKey) => {
        const selected = value === matKey;
        return (
          <button
            key={matKey}
            type="button"
            title={MAP_MATERIAL_LABELS[matKey]}
            aria-label={MAP_MATERIAL_LABELS[matKey]}
            onClick={() => onChange(matKey)}
            className={`${swatchHeightClass} rounded-xs border transition-transform cursor-pointer ${
              selected
                ? 'border-white ring-2 ring-amber-400 scale-105 z-10'
                : 'border-white/25 hover:border-white/70'
            }`}
            style={getSwatchStyle(matKey)}
          />
        );
      })}
    </div>
  </div>
);

function roundVal(n: number, step = 0.05): number {
  return Math.round(n / step) * step;
}

function snapCoord(n: number, snap: number): number {
  if (snap <= 0) return Number(n.toFixed(2));
  return Number((Math.round(n / snap) * snap).toFixed(2));
}

function isSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
    }
  } catch {
    // ignore
  }
  return false;
}

export const MapEditor: React.FC<MapEditorProps> = ({
  initialBlueprint,
  onClose,
  onSaveAndPlay,
}) => {
  const [blueprint, setBlueprint] = useState<CustomMapBlueprint>(() =>
    cloneBlueprint(initialBlueprint ?? JUSTICE_CITY_BLUEPRINT)
  );
  const [undoStack, setUndoStack] = useState<CustomMapBlueprint[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingItem, setPlacingItem] = useState<MapCatalogItem | null>(null);
  const [activeCategory, setActiveCategory] = useState<MapCatalogCategory>('structures');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [scaleMode, setScaleMode] = useState<'single' | 'center'>('single');
  const [snapStep, setSnapStep] = useState<number>(0.5);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [paletteTab, setPaletteTab] = useState<PaletteTab>('objects');
  const [mobileSheet, setMobileSheet] = useState<'none' | 'palette' | 'inspector' | 'menu'>('none');
  const [touchNavMode, setTouchNavMode] = useState<'orbit' | 'fly'>('orbit');
  const [placementMaterial, setPlacementMaterial] = useState<MapMaterialStyle | 'auto'>('auto');
  const [paintBrushActive, setPaintBrushActive] = useState<boolean>(false);
  const [liveDimsBanner, setLiveDimsBanner] = useState<{ w: number; h: number; d: number } | null>(null);
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [exportTab, setExportTab] = useState<ExportTab>('threejs');
  const [copied, setCopied] = useState<boolean>(false);
  const [jsonDraft, setJsonDraft] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const flyKeysRef = useRef<Set<string>>(new Set());
  const shiftHeldRef = useRef<boolean>(false);

  // Refs synced to Three.js loop
  const blueprintRef = useRef(blueprint);
  blueprintRef.current = blueprint;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const placingItemRef = useRef(placingItem);
  placingItemRef.current = placingItem;
  const placementMaterialRef = useRef(placementMaterial);
  placementMaterialRef.current = placementMaterial;
  const paintBrushActiveRef = useRef(paintBrushActive);
  paintBrushActiveRef.current = paintBrushActive;
  const snapStepRef = useRef(snapStep);
  snapStepRef.current = snapStep;
  const transformModeRef = useRef(transformMode);
  transformModeRef.current = transformMode;
  const scaleModeRef = useRef(scaleMode);
  scaleModeRef.current = scaleMode;
  const touchNavModeRef = useRef(touchNavMode);
  touchNavModeRef.current = touchNavMode;

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    orbit: OrbitControls;
    transform: TransformControls;
    textures: TextureBank;
    bank: MapMaterialBank;
    currentTheme: MapThemeId;
    objectsRoot: THREE.Group;
    objectGroups: Map<string, THREE.Group>;
    floorMesh: THREE.Mesh;
    clonedFloorTex: THREE.Texture | null;
    grid: THREE.GridHelper;
    currentGridBounds: number;
    boundsLine: THREE.LineLoop;
    selectionHelper: THREE.BoxHelper;
    sideHandlesRoot: THREE.Group;
    syncSideHandles: (spec: MapObjectSpec | null) => void;
    rebuildSingleObject: (spec: MapObjectSpec) => void;
    ghostMesh: THREE.Mesh;
    dirLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    isSoftwareGl: boolean;
    requestRender: () => void;
  } | null>(null);

  const pushUndo = useCallback((prev: CustomMapBlueprint) => {
    setUndoStack((stack) => [...stack.slice(-24), cloneBlueprint(prev)]);
  }, []);

  const updateBlueprint = useCallback(
    (updater: (prev: CustomMapBlueprint) => CustomMapBlueprint, recordUndo = true) => {
      setBlueprint((prev) => {
        if (recordUndo) {
          pushUndo(prev);
        }
        return updater(prev);
      });
    },
    [pushUndo]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setBlueprint(previous);
      setSelectedId((curr) =>
        curr && previous.objects.some((o) => o.id === curr) ? curr : null
      );
      return stack.slice(0, -1);
    });
  }, []);

  const handleDeleteSelected = useCallback(() => {
    const id = selectedIdRef.current;
    if (!id) return;
    updateBlueprint((prev) => ({
      ...prev,
      objects: prev.objects.filter((o) => o.id !== id),
    }));
    setSelectedId(null);
  }, [updateBlueprint]);

  const handleDuplicateSelected = useCallback(() => {
    const id = selectedIdRef.current;
    if (!id) return;
    const found = blueprintRef.current.objects.find((o) => o.id === id);
    if (!found) return;
    const copy: MapObjectSpec = {
      ...found,
      id: createMapObjectId(found.kind),
      x: Number((found.x + 2).toFixed(2)),
      z: Number((found.z + 2).toFixed(2)),
    };
    updateBlueprint((prev) => ({
      ...prev,
      objects: [...prev.objects, copy],
    }));
    setSelectedId(copy.id);
    setPlacingItem(null);
  }, [updateBlueprint]);

  const selectedObj = useMemo(
    () => blueprint.objects.find((o) => o.id === selectedId) ?? null,
    [blueprint.objects, selectedId]
  );

  const catalogInCategory = useMemo(
    () => MAP_OBJECT_CATALOG.filter((c) => c.category === activeCategory),
    [activeCategory]
  );

  const exportCode = useMemo(() => {
    if (!exportOpen) return '';
    if (exportTab === 'threejs') return generateThreeJsCode(blueprint);
    if (exportTab === 'kestrel') return generateKestrelArenaCode(blueprint);
    return JSON.stringify(blueprint, null, 2);
  }, [exportOpen, exportTab, blueprint]);

  // Initialize isolated Three.js editor viewport
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const probeRenderer = new THREE.WebGLRenderer({ antialias: false });
    const isSoftwareGl = isSoftwareWebGL(probeRenderer);
    probeRenderer.dispose();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const isTouchDevice =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches) ||
      navigator.maxTouchPoints > 0;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const b = blueprintRef.current.arenaBounds;
    const camera = new THREE.PerspectiveCamera(54, width / height, 0.25, 1150);
    camera.position.set(b * 0.56, Math.max(28, b * 0.44), b * 0.72);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minPolarAngle = 0.04;
    orbit.maxPolarAngle = Math.PI - 0.04;
    orbit.minDistance = 2;
    orbit.maxDistance = Math.max(150, b * 1.9);
    orbit.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    orbit.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    orbit.target.set(0, 1.5, 0);

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(isTouchDevice ? 1.28 : 0.85);
    const transformHelper = transform.getHelper();
    scene.add(transformHelper);

    const textures = createTextureBank(renderer);
    const initialTheme = blueprintRef.current.theme;
    const bank = createMapMaterialBank(textures, initialTheme);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x5c4b37, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    dirLight.position.set(b * 0.6, Math.max(52, b * 0.8), b * 0.4);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = Math.max(180, b * 2.5);
    const d = Math.min(265, Math.max(62, b * 1.08));
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // Floor + Grid + Arena Bounds Outline
    const floorGeo = new THREE.PlaneGeometry(132, 132);
    const floorMat = new THREE.MeshStandardMaterial({
      map: initialTheme === 'cyber' ? textures.techFloorAlbedo : textures.voxelFloorAlbedo,
      roughness: initialTheme === 'cyber' ? 0.56 : 0.88,
      metalness: initialTheme === 'cyber' ? 0.35 : 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.scale.setScalar((b * 2 + 40) / 132);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridSpan = Math.max(120, b * 2 + 16);
    const gridDivs = Math.min(100, Math.max(40, Math.round((b * 2) / 5)));
    const grid = new THREE.GridHelper(gridSpan, gridDivs, 0x38bdf8, 0x334155);
    grid.position.y = 0.015;
    (grid.material as THREE.Material).opacity = 0.42;
    (grid.material as THREE.Material).transparent = true;
    scene.add(grid);

    const boundsGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-b, 0.06, -b),
      new THREE.Vector3(b, 0.06, -b),
      new THREE.Vector3(b, 0.06, b),
      new THREE.Vector3(-b, 0.06, b),
    ]);
    const boundsMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
    const boundsLine = new THREE.LineLoop(boundsGeo, boundsMat);
    scene.add(boundsLine);

    const objectsRoot = new THREE.Group();
    scene.add(objectsRoot);

    const dummyMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    const selectionHelper = new THREE.BoxHelper(dummyMesh, 0x38bdf8);
    selectionHelper.visible = false;
    scene.add(selectionHelper);

    // 6-Face Single-Sided Stretch Handles (Valve Hammer / Studio style)
    const sideHandlesRoot = new THREE.Group();
    sideHandlesRoot.visible = false;
    scene.add(sideHandlesRoot);

    const sideHandleGeo = new THREE.BoxGeometry(0.48, 0.48, 0.48);
    const sideHandleSpecs: Array<{
      key: 'px' | 'nx' | 'pz' | 'nz' | 'py' | 'ny';
      axis: 'x' | 'y' | 'z';
      dir: 1 | -1;
      color: number;
    }> = [
      { key: 'px', axis: 'x', dir: 1, color: 0xf87171 },
      { key: 'nx', axis: 'x', dir: -1, color: 0xf87171 },
      { key: 'pz', axis: 'z', dir: 1, color: 0x38bdf8 },
      { key: 'nz', axis: 'z', dir: -1, color: 0x38bdf8 },
      { key: 'py', axis: 'y', dir: 1, color: 0x4ade80 },
      { key: 'ny', axis: 'y', dir: -1, color: 0x4ade80 },
    ];
    const sideHandleMeshes: THREE.Mesh[] = [];
    const sideHandleMap = new Map<string, THREE.Mesh>();
    const sideHandleMats: THREE.MeshBasicMaterial[] = [];

    const baseSideHandleScale = isTouchDevice ? 1.45 : 1.0;
    for (const h of sideHandleSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: h.color,
        transparent: true,
        opacity: 0.94,
        depthTest: false,
      });
      sideHandleMats.push(mat);
      const mesh = new THREE.Mesh(sideHandleGeo, mat);
      mesh.scale.setScalar(baseSideHandleScale);
      mesh.renderOrder = 999;
      mesh.userData.sideHandle = { axis: h.axis, dir: h.dir, key: h.key };
      sideHandlesRoot.add(mesh);
      sideHandleMeshes.push(mesh);
      sideHandleMap.set(h.key, mesh);
    }

    const syncSideHandles = (spec: MapObjectSpec | null) => {
      if (
        !spec ||
        transformModeRef.current !== 'scale' ||
        scaleModeRef.current !== 'single'
      ) {
        sideHandlesRoot.visible = false;
        return;
      }
      sideHandlesRoot.visible = true;
      sideHandlesRoot.position.set(spec.x, spec.y, spec.z);
      sideHandlesRoot.rotation.y = spec.rotY ?? 0;

      const pad = isTouchDevice ? 0.56 : 0.42;
      const midY = spec.h / 2;
      sideHandleMap.get('px')?.position.set(spec.w / 2 + pad, midY, 0);
      sideHandleMap.get('nx')?.position.set(-spec.w / 2 - pad, midY, 0);
      sideHandleMap.get('pz')?.position.set(0, midY, spec.d / 2 + pad);
      sideHandleMap.get('nz')?.position.set(0, midY, -spec.d / 2 - pad);
      sideHandleMap.get('py')?.position.set(0, spec.h + pad, 0);
      sideHandleMap.get('ny')?.position.set(0, isTouchDevice ? -0.45 : -0.34, 0);
    };

    const ghostGeo = new THREE.BoxGeometry(1, 1, 1);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    ghostMesh.visible = false;
    scene.add(ghostMesh);

    let rafId = 0;
    let renderRequested = true;
    let isInsideRender = false;
    let afterDrawId = 0;
    let disposed = false;
    let lastFrameMs = performance.now();
    const camFwd = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    const flyDelta = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

    const scheduleRender = () => {
      renderRequested = true;
      if (isInsideRender || rafId || afterDrawId || disposed) return;
      rafId = requestAnimationFrame(renderFrame);
    };

    const renderFrame = (now = performance.now()) => {
      rafId = 0;
      if (disposed) return;

      isInsideRender = true;
      renderRequested = false;

      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      // WASD + Arrow + Q/E smooth camera flying
      const fly = flyKeysRef.current;
      let isFlying = false;
      if (fly.size > 0) {
        const moveZ =
          (fly.has('KeyW') || fly.has('ArrowUp') ? 1 : 0) -
          (fly.has('KeyS') || fly.has('ArrowDown') ? 1 : 0);
        const moveX =
          (fly.has('KeyD') || fly.has('ArrowRight') ? 1 : 0) -
          (fly.has('KeyA') || fly.has('ArrowLeft') ? 1 : 0);
        const moveY = (fly.has('KeyE') ? 1 : 0) - (fly.has('KeyQ') ? 1 : 0);

        if (moveX !== 0 || moveZ !== 0 || moveY !== 0) {
          isFlying = true;
          camera.getWorldDirection(camFwd);
          camFwd.y = 0;
          if (camFwd.lengthSq() < 0.0001) camFwd.set(0, 0, -1);
          camFwd.normalize();
          camRight.crossVectors(camFwd, worldUp).normalize();

          const flyScale = Math.max(1, blueprintRef.current.arenaBounds / 68);
          const flySpeed = (shiftHeldRef.current ? 56 : 28) * flyScale;
          flyDelta
            .set(0, 0, 0)
            .addScaledVector(camFwd, moveZ)
            .addScaledVector(camRight, moveX);
          if (flyDelta.lengthSq() > 0.0001) {
            flyDelta.normalize().multiplyScalar(flySpeed * dt);
            camera.position.add(flyDelta);
            orbit.target.add(flyDelta);
          }
          if (moveY !== 0) {
            const maxFlyY = Math.max(92, blueprintRef.current.arenaBounds * 0.82);
            const dy = moveY * 18 * Math.min(2.4, flyScale) * dt;
            const nextCamY = THREE.MathUtils.clamp(camera.position.y + dy, 1.5, maxFlyY);
            const appliedDy = nextCamY - camera.position.y;
            camera.position.y = nextCamY;
            orbit.target.y = THREE.MathUtils.clamp(orbit.target.y + appliedDy, 0, maxFlyY - 10);
          }
        }
      }

      if (!isFlying && !fpsDraggingRef) {
        orbit.update();
      }
      renderer.render(scene, camera);
      isInsideRender = false;

      if (isFlying || renderRequested) {
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(renderFrame);
        } else {
          afterDrawId = window.setTimeout(() => {
            afterDrawId = 0;
            if (!disposed) scheduleRender();
          }, 16);
        }
      }
    };

    const onOrbitChange = () => scheduleRender();
    orbit.addEventListener('change', onOrbitChange);

    // TransformControls events
    let dragStartBlueprint: CustomMapBlueprint | null = null;
    const onDraggingChanged = (event: { value: unknown }) => {
      const dragging = Boolean(event.value);
      orbit.enabled = !dragging;
      if (dragging) {
        dragStartBlueprint = cloneBlueprint(blueprintRef.current);
      } else {
        const ctx = sceneCtxRef.current;
        const selId = selectedIdRef.current;
        if (ctx && selId) {
          const grp = ctx.objectGroups.get(selId);
          if (grp) {
            const snap = snapStepRef.current;
            const nx = snap > 0 ? snapCoord(grp.position.x, snap) : Number(grp.position.x.toFixed(2));
            const ny = Math.max(0, snap > 0 ? snapCoord(grp.position.y, snap) : Number(grp.position.y.toFixed(2)));
            const nz = snap > 0 ? snapCoord(grp.position.z, snap) : Number(grp.position.z.toFixed(2));
            const nRotY = Number(grp.rotation.y.toFixed(3));
            const sx = grp.scale.x;
            const sy = grp.scale.y;
            const sz = grp.scale.z;
            grp.scale.set(1, 1, 1);

            if (dragStartBlueprint) {
              pushUndo(dragStartBlueprint);
              dragStartBlueprint = null;
            }
            setBlueprint((prev) => ({
              ...prev,
              objects: prev.objects.map((o) => {
                if (o.id !== selId) return o;
                const nextW = Math.max(0.3, roundVal(o.w * sx, 0.05));
                const nextH = Math.max(0.2, roundVal(o.h * sy, 0.05));
                const nextD = Math.max(0.3, roundVal(o.d * sz, 0.05));
                return {
                  ...o,
                  x: nx,
                  y: ny,
                  z: nz,
                  rotY: nRotY,
                  w: Number(nextW.toFixed(2)),
                  h: Number(nextH.toFixed(2)),
                  d: Number(nextD.toFixed(2)),
                };
              }),
            }));
          }
        }
      }
      scheduleRender();
    };

    const onObjectChange = () => {
      if (selectionHelper.visible) {
        selectionHelper.update();
      }
      scheduleRender();
    };

    transform.addEventListener('dragging-changed', onDraggingChanged);
    transform.addEventListener('objectChange', onObjectChange);

    // Raycasting for Side Handles, Click-to-Place / Select / Paint + First-Person Left-Drag Freelook
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();
    const fpsOffset = new THREE.Vector3();
    const fpsLookDir = new THREE.Vector3();

    // Single-sided drag state
    let activeSideHandle: { axis: 'x' | 'y' | 'z'; dir: 1 | -1; key: string } | null = null;
    let sideDragStartSpec: MapObjectSpec | null = null;
    let sideDragLatestSpec: MapObjectSpec | null = null;
    let sideDragStartBp: CustomMapBlueprint | null = null;
    let sidePointerId: number | null = null;
    const sideWorldAxis = new THREE.Vector3();
    const sideDragPlane = new THREE.Plane();
    const sideStartHit = new THREE.Vector3();
    const sideCurHit = new THREE.Vector3();
    const camDirTmp = new THREE.Vector3();
    const perpTmp = new THREE.Vector3();
    const normTmp = new THREE.Vector3();

    let downX = 0;
    let downY = 0;
    let fpsCandidate = false;
    let fpsDraggingRef = false;
    let fpsPointerId: number | null = null;
    let fpsLastX = 0;
    let fpsLastY = 0;
    let fpsYaw = 0;
    let fpsPitch = 0;
    let fpsLookDist = 24;
    const activeTouchIds = new Set<number>();
    let multiTouchGesture = false;

    const getPointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const stopFpsLook = () => {
      fpsCandidate = false;
      fpsDraggingRef = false;
      fpsPointerId = null;
      if (!activeSideHandle) {
        renderer.domElement.style.cursor = '';
      }
    };

    const computeSingleSidedSpec = (
      orig: MapObjectSpec,
      axis: 'x' | 'y' | 'z',
      dir: 1 | -1,
      delta: number
    ): MapObjectSpec => {
      const rot = orig.rotY ?? 0;
      const c = Math.cos(rot);
      const s = Math.sin(rot);

      if (axis === 'x') {
        const nextW = Math.max(0.4, Number((orig.w + delta).toFixed(2)));
        const dW = nextW - orig.w;
        const shift = (dir * dW) / 2;
        return {
          ...orig,
          w: nextW,
          x: Number((orig.x + shift * c).toFixed(2)),
          z: Number((orig.z - shift * s).toFixed(2)),
        };
      }
      if (axis === 'z') {
        const nextD = Math.max(0.4, Number((orig.d + delta).toFixed(2)));
        const dD = nextD - orig.d;
        const shift = (dir * dD) / 2;
        return {
          ...orig,
          d: nextD,
          x: Number((orig.x + shift * s).toFixed(2)),
          z: Number((orig.z + shift * c).toFixed(2)),
        };
      }

      // Vertical axis Y
      if (dir === 1) {
        const nextH = Math.max(0.2, Number((orig.h + delta).toFixed(2)));
        const patch: Partial<MapObjectSpec> = { h: nextH };
        if (orig.kind === 'ramp' || orig.kind === 'stairs') {
          if (Math.abs((orig.startY ?? orig.h) - orig.h) < 0.05 && (orig.endY ?? 0) === 0) {
            patch.startY = nextH;
          } else if (Math.abs((orig.endY ?? 0) - orig.h) < 0.05 && (orig.startY ?? 0) === 0) {
            patch.endY = nextH;
          }
        }
        return { ...orig, ...patch };
      }

      const topY = orig.y + orig.h;
      const clampedY = THREE.MathUtils.clamp(
        Number((orig.y - delta).toFixed(2)),
        0,
        Math.max(0, topY - 0.2)
      );
      const nextH = Math.max(0.2, Number((topY - clampedY).toFixed(2)));
      return {
        ...orig,
        y: clampedY,
        h: nextH,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch';
      if (isTouch && activeTouchIds.size > 1) {
        return;
      }

      if (activeSideHandle && sideDragStartSpec) {
        getPointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(sideDragPlane, sideCurHit)) {
          const rawDelta = sideCurHit.clone().sub(sideStartHit).dot(sideWorldAxis);
          const snap = snapStepRef.current;
          const delta = snap > 0 ? snapCoord(rawDelta, snap) : Number(rawDelta.toFixed(2));
          const liveSpec = computeSingleSidedSpec(
            sideDragStartSpec,
            activeSideHandle.axis,
            activeSideHandle.dir,
            delta
          );
          sideDragLatestSpec = liveSpec;
          sceneCtxRef.current?.rebuildSingleObject(liveSpec);
          setLiveDimsBanner({ w: liveSpec.w, h: liveSpec.h, d: liveSpec.d });
          scheduleRender();
        }
        return;
      }

      const canFpsMove = isTouch
        ? touchNavModeRef.current === 'fly' && activeTouchIds.size === 1
        : (e.buttons & 1) === 1;
      if (fpsCandidate && canFpsMove && !transform.dragging) {
        const dx = e.clientX - fpsLastX;
        const dy = e.clientY - fpsLastY;
        const moveThresh = isTouch ? 8 : 5;
        if (!fpsDraggingRef && Math.hypot(e.clientX - downX, e.clientY - downY) > moveThresh) {
          fpsDraggingRef = true;
          ghostMesh.visible = false;
          renderer.domElement.style.cursor = 'grabbing';
          if (fpsPointerId === null) {
            fpsPointerId = e.pointerId;
            try {
              renderer.domElement.setPointerCapture(e.pointerId);
            } catch {
              // ignore if capture fails
            }
          }
        }
        if (fpsDraggingRef) {
          fpsLastX = e.clientX;
          fpsLastY = e.clientY;
          const lookSens = isTouch ? 0.0052 : 0.0044;
          fpsYaw -= dx * lookSens;
          fpsPitch = THREE.MathUtils.clamp(fpsPitch - dy * lookSens, -1.46, 1.46);
          const cosP = Math.cos(fpsPitch);
          fpsLookDir.set(
            -Math.sin(fpsYaw) * cosP,
            Math.sin(fpsPitch),
            -Math.cos(fpsYaw) * cosP
          );
          orbit.target.copy(camera.position).addScaledVector(fpsLookDir, fpsLookDist);
          camera.lookAt(orbit.target);
          scheduleRender();
          return;
        }
      } else if (fpsCandidate || fpsDraggingRef) {
        stopFpsLook();
      }

      if (isTouch) {
        return;
      }

      // Side-handle hover feedback (mouse/pen only)
      if (sideHandlesRoot.visible && !transform.dragging) {
        getPointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hoverHits = raycaster.intersectObjects(sideHandleMeshes, false);
        const hoveredMesh = hoverHits.length > 0 ? hoverHits[0].object : null;
        let changed = false;
        for (const m of sideHandleMeshes) {
          const targetScale = m === hoveredMesh ? baseSideHandleScale * 1.32 : baseSideHandleScale;
          if (Math.abs(m.scale.x - targetScale) > 0.01) {
            m.scale.setScalar(targetScale);
            changed = true;
          }
        }
        renderer.domElement.style.cursor = hoveredMesh ? 'grab' : '';
        if (changed) scheduleRender();
        if (hoveredMesh) return;
      }

      const item = placingItemRef.current;
      if (!item) {
        if (ghostMesh.visible) {
          ghostMesh.visible = false;
          scheduleRender();
        }
        return;
      }
      getPointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const snap = snapStepRef.current;
        const gx = snapCoord(hitPoint.x, snap);
        const gz = snapCoord(hitPoint.z, snap);
        const w = item.defaults.w;
        const h = item.defaults.h;
        const dVal = item.defaults.d;
        ghostMesh.scale.set(w, h, dVal);
        ghostMesh.position.set(gx, h / 2, gz);
        ghostMesh.visible = true;
        scheduleRender();
      }
    };

    const finishSideDrag = () => {
      if (sidePointerId !== null) {
        try {
          renderer.domElement.releasePointerCapture(sidePointerId);
        } catch {
          // ignore
        }
      }
      const committed = sideDragLatestSpec;
      const prevBp = sideDragStartBp;
      activeSideHandle = null;
      sideDragStartSpec = null;
      sideDragLatestSpec = null;
      sideDragStartBp = null;
      sidePointerId = null;
      orbit.enabled = true;
      renderer.domElement.style.cursor = '';
      setLiveDimsBanner(null);

      if (committed) {
        if (prevBp) pushUndo(prevBp);
        setBlueprint((prev) => ({
          ...prev,
          objects: prev.objects.map((o) => (o.id === committed.id ? committed : o)),
        }));
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch';
      if (isTouch) {
        activeTouchIds.add(e.pointerId);
        if (activeTouchIds.size > 1) {
          multiTouchGesture = true;
          stopFpsLook();
          if (activeSideHandle) {
            finishSideDrag();
          }
          orbit.enabled = true;
          return;
        }
      }

      downX = e.clientX;
      downY = e.clientY;

      const isPrimaryDown = isTouch || e.button === 0;
      if (isPrimaryDown && sideHandlesRoot.visible && selectedIdRef.current && !transform.dragging) {
        getPointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(sideHandleMeshes, false);
        if (hits.length > 0) {
          const meta = hits[0].object.userData.sideHandle as {
            axis: 'x' | 'y' | 'z';
            dir: 1 | -1;
            key: string;
          };
          const curSpec = blueprintRef.current.objects.find((o) => o.id === selectedIdRef.current);
          if (curSpec && meta) {
            activeSideHandle = meta;
            sideDragStartSpec = { ...curSpec };
            sideDragLatestSpec = { ...curSpec };
            sideDragStartBp = cloneBlueprint(blueprintRef.current);
            sidePointerId = e.pointerId;
            const rot = curSpec.rotY ?? 0;
            const c = Math.cos(rot);
            const s = Math.sin(rot);
            if (meta.axis === 'x') {
              sideWorldAxis.set(c * meta.dir, 0, -s * meta.dir).normalize();
            } else if (meta.axis === 'z') {
              sideWorldAxis.set(s * meta.dir, 0, c * meta.dir).normalize();
            } else {
              sideWorldAxis.set(0, meta.dir, 0);
            }

            camera.getWorldDirection(camDirTmp);
            perpTmp.crossVectors(camDirTmp, sideWorldAxis);
            if (perpTmp.lengthSq() < 0.0001) {
              normTmp.set(0, 1, 0);
            } else {
              normTmp.crossVectors(sideWorldAxis, perpTmp).normalize();
            }
            sideDragPlane.setFromNormalAndCoplanarPoint(normTmp, hits[0].point);
            raycaster.ray.intersectPlane(sideDragPlane, sideStartHit);

            orbit.enabled = false;
            renderer.domElement.style.cursor = 'grabbing';
            setLiveDimsBanner({ w: curSpec.w, h: curSpec.h, d: curSpec.d });
            try {
              renderer.domElement.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            return;
          }
        }
      }

      const allowFpsCandidate =
        !transform.dragging &&
        !transform.axis &&
        (isTouch ? touchNavModeRef.current === 'fly' && activeTouchIds.size === 1 : e.button === 0);

      if (allowFpsCandidate) {
        fpsCandidate = true;
        fpsDraggingRef = false;
        fpsLastX = e.clientX;
        fpsLastY = e.clientY;
        fpsOffset.subVectors(orbit.target, camera.position);
        fpsLookDist = Math.max(4, Math.min(80, fpsOffset.length() || 24));
        fpsOffset.normalize();
        fpsPitch = Math.asin(THREE.MathUtils.clamp(fpsOffset.y, -0.98, 0.98));
        fpsYaw = Math.atan2(-fpsOffset.x, -fpsOffset.z);
      } else {
        stopFpsLook();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch';
      if (isTouch) {
        activeTouchIds.delete(e.pointerId);
      }

      if (activeSideHandle) {
        finishSideDrag();
        if (isTouch && activeTouchIds.size === 0) multiTouchGesture = false;
        return;
      }

      const wasFpsDragging = fpsDraggingRef;
      if (fpsPointerId === e.pointerId) {
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      stopFpsLook();

      if (isTouch) {
        const wasMulti = multiTouchGesture;
        if (activeTouchIds.size === 0) {
          multiTouchGesture = false;
        }
        if (wasMulti || activeTouchIds.size > 0) {
          return;
        }
      }

      if (!isTouch && e.button === 2 && placingItemRef.current) {
        setPlacingItem(null);
        ghostMesh.visible = false;
        scheduleRender();
        return;
      }
      if ((!isTouch && e.button !== 0) || wasFpsDragging) return;
      const tapThreshold = isTouch ? 14 : 6;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > tapThreshold) return;
      if (transform.dragging) return;
      if (isTouch && transform.axis) return;

      getPointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);

      const item = placingItemRef.current;
      if (item) {
        // Optional stacking on Shift + top of existing mesh
        let placeY = 0;
        let px = 0;
        let pz = 0;
        const snap = snapStepRef.current;

        if (e.shiftKey) {
          const hits = raycaster.intersectObjects(objectsRoot.children, true);
          if (hits.length > 0) {
            px = snapCoord(hits[0].point.x, snap);
            pz = snapCoord(hits[0].point.z, snap);
            placeY = Math.max(0, snapCoord(hits[0].point.y, 0.25));
          } else if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
            px = snapCoord(hitPoint.x, snap);
            pz = snapCoord(hitPoint.z, snap);
          }
        } else if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
          px = snapCoord(hitPoint.x, snap);
          pz = snapCoord(hitPoint.z, snap);
        }

        const overrideMat = placementMaterialRef.current;
        const newSpec: MapObjectSpec = {
          id: createMapObjectId(item.kind),
          ...item.defaults,
          ...(overrideMat !== 'auto' && MATERIAL_KINDS.has(item.kind)
            ? { material: overrideMat }
            : {}),
          x: px,
          y: placeY,
          z: pz,
        };
        updateBlueprint((prev) => ({
          ...prev,
          objects: [...prev.objects, newSpec],
        }));
        setSelectedId(newSpec.id);
        return;
      }

      // Paint Brush or Select mode
      const hits = raycaster.intersectObjects(objectsRoot.children, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        let foundId: string | null = null;
        while (obj) {
          if (typeof obj.userData?.mapObjId === 'string') {
            foundId = obj.userData.mapObjId;
            break;
          }
          obj = obj.parent;
        }
        if (foundId) {
          if (paintBrushActiveRef.current && placementMaterialRef.current !== 'auto') {
            const target = blueprintRef.current.objects.find((o) => o.id === foundId);
            if (target && MATERIAL_KINDS.has(target.kind)) {
              const mat = placementMaterialRef.current;
              updateBlueprint((prev) => ({
                ...prev,
                objects: prev.objects.map((o) =>
                  o.id === foundId ? { ...o, material: mat } : o
                ),
              }));
            }
          }
          setSelectedId(foundId);
        }
      } else {
        if (paintBrushActiveRef.current && placementMaterialRef.current !== 'auto') {
          const floorStyle = placementMaterialRef.current;
          updateBlueprint((prev) => ({ ...prev, floorMaterial: floorStyle }));
          return;
        }
        setSelectedId(null);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouchIds.delete(e.pointerId);
        if (activeTouchIds.size === 0) multiTouchGesture = false;
      }
      if (activeSideHandle) finishSideDrag();
      stopFpsLook();
    };

    const onContextMenu = (e: MouseEvent) => {
      if (placingItemRef.current) {
        e.preventDefault();
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduleRender();
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(mount);

    const objectGroups = new Map<string, THREE.Group>();

    const rebuildSingleObject = (spec: MapObjectSpec) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;
      const oldGrp = objectGroups.get(spec.id);
      if (oldGrp) {
        objectsRoot.remove(oldGrp);
      }
      const nextGrp = buildMapObjectGroup(spec, ctx.bank, !isSoftwareGl, true);
      nextGrp.userData.mapObjId = spec.id;
      nextGrp.traverse((child) => {
        child.userData.mapObjId = spec.id;
      });
      objectsRoot.add(nextGrp);
      objectGroups.set(spec.id, nextGrp);
      if (selectedIdRef.current === spec.id) {
        selectionHelper.setFromObject(nextGrp);
        selectionHelper.visible = true;
        syncSideHandles(spec);
      }
      renderer.shadowMap.needsUpdate = true;
    };

    sceneCtxRef.current = {
      scene,
      camera,
      renderer,
      orbit,
      transform,
      textures,
      bank,
      currentTheme: initialTheme,
      objectsRoot,
      objectGroups,
      floorMesh,
      clonedFloorTex: null,
      grid,
      currentGridBounds: b,
      boundsLine,
      selectionHelper,
      sideHandlesRoot,
      syncSideHandles,
      rebuildSingleObject,
      ghostMesh,
      dirLight,
      hemiLight,
      isSoftwareGl,
      requestRender: scheduleRender,
    };

    scheduleRender();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (afterDrawId) clearTimeout(afterDrawId);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      orbit.removeEventListener('change', onOrbitChange);
      transform.removeEventListener('dragging-changed', onDraggingChanged);
      transform.removeEventListener('objectChange', onObjectChange);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);

      transform.detach();
      transform.dispose();
      orbit.dispose();
      sceneCtxRef.current?.clonedFloorTex?.dispose();
      sceneCtxRef.current?.bank.dispose();
      if (sceneCtxRef.current?.grid) {
        sceneCtxRef.current.grid.geometry.dispose();
        const gm = sceneCtxRef.current.grid.material;
        if (Array.isArray(gm)) gm.forEach((m) => m.dispose());
        else gm.dispose();
      }
      textures.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      boundsGeo.dispose();
      boundsMat.dispose();
      dummyMesh.geometry.dispose();
      selectionHelper.dispose();
      sideHandleGeo.dispose();
      sideHandleMats.forEach((m) => m.dispose());
      ghostGeo.dispose();
      ghostMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
  }, [pushUndo, updateBlueprint]);

  // Sync theme, arenaBounds, and all blueprint objects into the 3D scene
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    // Theme update
    if (ctx.currentTheme !== blueprint.theme) {
      ctx.bank.dispose();
      ctx.bank = createMapMaterialBank(ctx.textures, blueprint.theme);
      ctx.currentTheme = blueprint.theme;
    }

    const isCyber = blueprint.theme === 'cyber';
    const b = blueprint.arenaBounds;
    ctx.scene.background = new THREE.Color(isCyber ? 0x0b1220 : 0xbad7ed);
    const fogDens = (isCyber ? 0.0065 : 0.0042) * Math.min(1, 75 / Math.max(56, b));
    ctx.scene.fog = new THREE.FogExp2(isCyber ? 0x0b1220 : 0xd9cdb8, fogDens);

    const floorRepeat = Math.max(16, Math.round(b / 3.5));
    const floorMat = ctx.floorMesh.material as THREE.MeshStandardMaterial;
    if (ctx.clonedFloorTex) {
      ctx.clonedFloorTex.dispose();
      ctx.clonedFloorTex = null;
    }
    if (blueprint.floorMaterial && ctx.bank.byStyle[blueprint.floorMaterial]) {
      const styleMat = ctx.bank.byStyle[blueprint.floorMaterial];
      floorMat.color.copy(styleMat.color);
      floorMat.emissive.copy(styleMat.emissive);
      floorMat.emissiveIntensity = styleMat.emissiveIntensity;
      floorMat.roughness = styleMat.roughness;
      floorMat.metalness = styleMat.metalness;
      if (styleMat.map) {
        const cloned = styleMat.map.clone();
        cloned.repeat.set(floorRepeat, floorRepeat);
        cloned.needsUpdate = true;
        floorMat.map = cloned;
        ctx.clonedFloorTex = cloned;
      } else {
        floorMat.map = null;
      }
    } else {
      floorMat.color.setHex(0xffffff);
      floorMat.emissive.setHex(0x000000);
      floorMat.emissiveIntensity = 0;
      const baseTex = isCyber ? ctx.textures.techFloorAlbedo : ctx.textures.voxelFloorAlbedo;
      const clonedDefault = baseTex.clone();
      clonedDefault.repeat.set(floorRepeat, floorRepeat);
      clonedDefault.needsUpdate = true;
      floorMat.map = clonedDefault;
      ctx.clonedFloorTex = clonedDefault;
      floorMat.roughness = isCyber ? 0.56 : 0.88;
      floorMat.metalness = isCyber ? 0.35 : 0.02;
    }
    floorMat.needsUpdate = true;
    ctx.floorMesh.scale.setScalar((b * 2 + 40) / 132);

    ctx.dirLight.color.setHex(isCyber ? 0xc7d2fe : 0xfff1d6);
    ctx.dirLight.intensity = isCyber ? 1.75 : 2.15;
    ctx.dirLight.position.set(b * 0.6, Math.max(52, b * 0.8), b * 0.4);
    const sd = Math.min(265, Math.max(62, b * 1.08));
    ctx.dirLight.shadow.camera.left = -sd;
    ctx.dirLight.shadow.camera.right = sd;
    ctx.dirLight.shadow.camera.top = sd;
    ctx.dirLight.shadow.camera.bottom = -sd;
    ctx.dirLight.shadow.camera.far = Math.max(180, b * 2.5);
    ctx.dirLight.shadow.camera.updateProjectionMatrix();
    ctx.hemiLight.color.setHex(isCyber ? 0x38bdf8 : 0xdbeafe);
    ctx.hemiLight.groundColor.setHex(isCyber ? 0x0f172a : 0x7a654a);
    ctx.orbit.maxDistance = Math.max(150, b * 1.9);

    if (ctx.currentGridBounds !== b) {
      ctx.scene.remove(ctx.grid);
      ctx.grid.geometry.dispose();
      const gm = ctx.grid.material;
      if (Array.isArray(gm)) gm.forEach((m) => m.dispose());
      else gm.dispose();
      const nextGrid = new THREE.GridHelper(
        Math.max(120, b * 2 + 16),
        Math.min(100, Math.max(40, Math.round((b * 2) / 5))),
        0x38bdf8,
        0x334155
      );
      nextGrid.position.y = 0.015;
      (nextGrid.material as THREE.Material).opacity = 0.42;
      (nextGrid.material as THREE.Material).transparent = true;
      ctx.scene.add(nextGrid);
      ctx.grid = nextGrid;
      ctx.currentGridBounds = b;
    }

    // Update arena bounds line
    const pts = [
      new THREE.Vector3(-b, 0.06, -b),
      new THREE.Vector3(b, 0.06, -b),
      new THREE.Vector3(b, 0.06, b),
      new THREE.Vector3(-b, 0.06, b),
    ];
    ctx.boundsLine.geometry.setFromPoints(pts);

    // Clear and rebuild objectsRoot (reusing bank materials and disposing prior geometries)
    ctx.transform.detach();
    ctx.selectionHelper.visible = false;
    while (ctx.objectsRoot.children.length > 0) {
      ctx.objectsRoot.remove(ctx.objectsRoot.children[0]);
    }
    ctx.bank.geometries.forEach((g) => g.dispose());
    ctx.bank.geometries.length = 0;
    ctx.objectGroups.clear();

    for (const spec of blueprint.objects) {
      const grp = buildMapObjectGroup(spec, ctx.bank, !ctx.isSoftwareGl, true);
      grp.userData.mapObjId = spec.id;
      grp.traverse((child) => {
        child.userData.mapObjId = spec.id;
      });
      ctx.objectsRoot.add(grp);
      ctx.objectGroups.set(spec.id, grp);
    }

    const activeSelId = selectedIdRef.current;
    const activeSelSpec = activeSelId
      ? blueprint.objects.find((o) => o.id === activeSelId) ?? null
      : null;
    if (activeSelSpec) {
      const selGrp = ctx.objectGroups.get(activeSelSpec.id);
      if (selGrp) {
        ctx.selectionHelper.setFromObject(selGrp);
        ctx.selectionHelper.visible = true;
        if (transformModeRef.current === 'scale' && scaleModeRef.current === 'single') {
          ctx.syncSideHandles(activeSelSpec);
        } else {
          ctx.syncSideHandles(null);
          ctx.transform.attach(selGrp);
        }
      }
    } else {
      ctx.syncSideHandles(null);
    }

    ctx.renderer.shadowMap.needsUpdate = true;
    ctx.requestRender();
  }, [blueprint]);

  // Fast O(1) selection / mode sync without rebuilding scene geometry
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.transform.detach();
    ctx.selectionHelper.visible = false;
    ctx.syncSideHandles(null);
    ctx.transform.setMode(transformMode);
    ctx.transform.setTranslationSnap(snapStep > 0 ? snapStep : null);
    ctx.transform.setRotationSnap(snapStep > 0 ? Math.PI / 12 : null);
    ctx.transform.setScaleSnap(snapStep > 0 ? 0.25 : null);
    if (!placingItem) {
      ctx.ghostMesh.visible = false;
    }

    if (selectedId) {
      const selGrp = ctx.objectGroups.get(selectedId);
      const spec = blueprintRef.current.objects.find((o) => o.id === selectedId) ?? null;
      if (selGrp && spec) {
        ctx.selectionHelper.setFromObject(selGrp);
        ctx.selectionHelper.visible = true;
        if (transformMode === 'scale' && scaleMode === 'single') {
          ctx.syncSideHandles(spec);
        } else {
          ctx.transform.attach(selGrp);
        }
      }
    }
    ctx.requestRender();
  }, [selectedId, transformMode, scaleMode, snapStep, placingItem]);

  // Keyboard shortcuts + WASD/QE Camera Flying
  useEffect(() => {
    const FLY_CODES = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyQ',
      'KeyE',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      shiftHeldRef.current = e.shiftKey;
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'd') {
        if (selectedIdRef.current) {
          e.preventDefault();
          handleDuplicateSelected();
        }
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && FLY_CODES.has(e.code)) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        if (!flyKeysRef.current.has(e.code)) {
          flyKeysRef.current.add(e.code);
          sceneCtxRef.current?.requestRender();
        }
        return;
      }

      switch (lower) {
        case 'escape':
          if (placingItemRef.current) setPlacingItem(null);
          else if (paintBrushActiveRef.current) setPaintBrushActive(false);
          else if (exportOpen) setExportOpen(false);
          else setSelectedId(null);
          break;
        case '1':
        case 't':
          setTransformMode('translate');
          break;
        case '2':
        case 'r':
          setTransformMode('rotate');
          break;
        case '3':
        case 'f':
          setTransformMode('scale');
          break;
        case 'x':
          setScaleMode((m) => (m === 'single' ? 'center' : 'single'));
          break;
        case 'c':
          handleFocusSelected();
          break;
        case 'g':
          handleDropToGround();
          break;
        case 'v':
          setPlacingItem(null);
          setPaintBrushActive(false);
          break;
        case 'h':
          setPaletteOpen((v) => !v);
          break;
        case 'y':
          if (selectedIdRef.current) {
            e.preventDefault();
            handleDuplicateSelected();
          }
          break;
        case 'delete':
        case 'backspace':
          if (selectedIdRef.current) {
            e.preventDefault();
            handleDeleteSelected();
          }
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      shiftHeldRef.current = e.shiftKey;
      flyKeysRef.current.delete(e.code);
    };
    const onBlur = () => {
      shiftHeldRef.current = false;
      flyKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      shiftHeldRef.current = false;
      flyKeysRef.current.clear();
    };
  }, [exportOpen, handleDeleteSelected, handleDuplicateSelected, handleUndo]);

  const handleFocusSelected = () => {
    const ctx = sceneCtxRef.current;
    const id = selectedIdRef.current;
    if (!ctx || !id) return;
    const obj = blueprintRef.current.objects.find((o) => o.id === id);
    if (!obj) return;
    const target = new THREE.Vector3(obj.x, obj.y + obj.h * 0.5, obj.z);
    const dir = ctx.camera.position.clone().sub(ctx.orbit.target);
    if (dir.lengthSq() < 0.1) dir.set(1, 0.8, 1);
    dir.normalize();
    const dist = Math.max(9, Math.max(obj.w, obj.h, obj.d) * 1.75);
    ctx.orbit.target.copy(target);
    ctx.camera.position.copy(target).addScaledVector(dir, dist);
    ctx.camera.lookAt(target);
    ctx.requestRender();
  };

  const frameCameraForBounds = (b: number) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.orbit.target.set(0, 1.5, 0);
    ctx.camera.position.set(b * 0.56, Math.max(28, b * 0.44), b * 0.72);
    ctx.camera.lookAt(0, 1.5, 0);
    ctx.requestRender();
  };

  const handleResetCamera = () => {
    frameCameraForBounds(blueprintRef.current.arenaBounds);
  };

  const handleDropToGround = () => {
    const id = selectedIdRef.current;
    if (!id) return;
    const target = blueprintRef.current.objects.find((o) => o.id === id);
    if (!target) return;
    let landingY = 0;
    for (const other of blueprintRef.current.objects) {
      if (other.id === target.id) continue;
      const top = other.y + other.h;
      if (top > target.y + 0.15) continue;
      if (
        Math.abs(other.x - target.x) < (other.w + target.w) * 0.45 &&
        Math.abs(other.z - target.z) < (other.d + target.d) * 0.45
      ) {
        if (top > landingY) landingY = top;
      }
    }
    updateBlueprint((prev) => ({
      ...prev,
      objects: prev.objects.map((o) => (o.id === id ? { ...o, y: Number(landingY.toFixed(2)) } : o)),
    }));
  };

  const updateSelectedProp = (patch: Partial<MapObjectSpec>) => {
    if (!selectedId) return;
    updateBlueprint((prev) => ({
      ...prev,
      objects: prev.objects.map((o) => (o.id === selectedId ? { ...o, ...patch } : o)),
    }));
  };

  const handleLoadPreset = (preset: 'justice' | 'justice800' | 'cyber_mega' | 'empty' | 'starter' | 'dust' | 'cyber') => {
    setSelectedId(null);
    setPlacingItem(null);
    if (preset === 'justice800') {
      const next = cloneBlueprint(JUSTICE_CITY_800_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    } else if (preset === 'justice') {
      const next = cloneBlueprint(JUSTICE_CITY_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    } else if (preset === 'cyber_mega') {
      const next = cloneBlueprint(CYBER_METROPOLIS_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    } else if (preset === 'empty') {
      updateBlueprint((prev) => ({
        ...prev,
        name: 'Arena Vacía',
        objects: [
          { id: createMapObjectId('spawn_ct'), kind: 'spawn_ct', x: 0, y: 0, z: -40, w: 1.6, h: 2, d: 1.6 },
          { id: createMapObjectId('spawn_t'), kind: 'spawn_t', x: 0, y: 0, z: 40, w: 1.6, h: 2, d: 1.6 },
          { id: createMapObjectId('site_a'), kind: 'site_a', x: 20, y: 0.02, z: 0, w: 4.8, h: 0.2, d: 4.8 },
          { id: createMapObjectId('site_b'), kind: 'site_b', x: -20, y: 0.02, z: 0, w: 4.8, h: 0.2, d: 4.8 },
        ],
      }));
    } else if (preset === 'starter') {
      const next = cloneBlueprint(STARTER_ARENA_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    } else if (preset === 'dust') {
      const next = cloneBlueprint(DUST_CITADEL_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    } else {
      const next = cloneBlueprint(CYBER_NEXUS_BLUEPRINT);
      updateBlueprint(() => next);
      frameCameraForBounds(next.arenaBounds);
    }
  };

  const handleCopyCode = async () => {
    const text = exportTab === 'json' ? jsonDraft : exportCode;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft) as CustomMapBlueprint;
      if (!parsed || !Array.isArray(parsed.objects)) {
        setJsonError('El JSON debe contener "objects" como arreglo.');
        return;
      }
      const normalized: CustomMapBlueprint = {
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Mapa Importado',
        theme: parsed.theme === 'cyber' ? 'cyber' : 'dust',
        floorMaterial: parsed.floorMaterial,
        arenaBounds: Number(parsed.arenaBounds) || 56,
        objects: parsed.objects,
      };
      updateBlueprint(() => normalized);
      setJsonError(null);
      setSelectedId(null);
      setExportOpen(false);
    } catch {
      setJsonError('JSON inválido. Revisa la sintaxis.');
    }
  };

  const handleSaveOnly = () => {
    saveCustomMap(blueprint);
    setSavedNotice('Mapa guardado');
    window.setTimeout(() => setSavedNotice(null), 1600);
  };

  const handlePlay = () => {
    saveCustomMap(blueprint);
    onSaveAndPlay(blueprint);
  };

  useEffect(() => {
    if (!selectedId && mobileSheet === 'inspector') {
      setMobileSheet('none');
    }
  }, [selectedId, mobileSheet]);

  const setMobileFlyKey = useCallback((code: string, active: boolean) => {
    if (active) {
      flyKeysRef.current.add(code);
      sceneCtxRef.current?.requestRender();
    } else {
      flyKeysRef.current.delete(code);
    }
  }, []);

  const nudgeSelectedProp = (key: 'x' | 'y' | 'z' | 'w' | 'h' | 'd', delta: number) => {
    if (!selectedObj) return;
    const next = Number((selectedObj[key] + delta).toFixed(2));
    if (key === 'y') {
      updateSelectedProp({ y: Math.max(0, next) });
    } else if (key === 'w' || key === 'h' || key === 'd') {
      updateSelectedProp({ [key]: Math.max(0.2, next) });
    } else {
      updateSelectedProp({ [key]: next });
    }
  };

  const nudgeSelectedRotDeg = (deltaDeg: number) => {
    if (!selectedObj) return;
    const curDeg = Math.round(((selectedObj.rotY ?? 0) * 180) / Math.PI);
    const nextDeg = (curDeg + deltaDeg + 360) % 360;
    updateSelectedProp({ rotY: Number(((nextDeg * Math.PI) / 180).toFixed(3)) });
  };

  const renderInspectorFields = (isMobileSheet: boolean) => {
    if (!selectedObj) return null;
    const posStep = snapStep > 0 ? snapStep : 0.5;
    const dimStep = snapStep > 0 ? Math.max(0.2, snapStep) : 0.5;
    const swatchCls = isMobileSheet ? 'h-9' : 'h-6';

    return (
      <div className="flex-1 overflow-y-auto p-3 md:p-2.5 space-y-3 md:space-y-2.5 text-xs">
        <div>
          <label className="block text-[10px] uppercase text-slate-400 mb-1">Etiqueta</label>
          <input
            type="text"
            value={selectedObj.label ?? ''}
            placeholder="Opcional..."
            onChange={(e) => updateSelectedProp({ label: e.target.value })}
            className="w-full px-2.5 py-2 md:px-2 md:py-1 text-xs bg-[#06090f] border border-white/15 rounded-xs text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        <div className={isMobileSheet ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-3 gap-1.5'}>
          {(['x', 'y', 'z'] as const).map((axis) => (
            <div key={axis}>
              <label className="block text-[10px] uppercase text-slate-400 mb-0.5">
                {axis.toUpperCase()} {isMobileSheet ? `(paso ${posStep}m)` : ''}
              </label>
              {isMobileSheet ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => nudgeSelectedProp(axis, -posStep)}
                    className="w-10 h-9 flex items-center justify-center bg-white/10 active:bg-white/20 border border-white/15 rounded-xs text-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    step={0.5}
                    value={selectedObj[axis]}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        updateSelectedProp({ [axis]: axis === 'y' ? Math.max(0, v) : v });
                      }
                    }}
                    className="flex-1 min-w-0 h-9 px-2 text-center font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => nudgeSelectedProp(axis, posStep)}
                    className="w-10 h-9 flex items-center justify-center bg-white/10 active:bg-white/20 border border-white/15 rounded-xs text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <input
                  type="number"
                  step={0.5}
                  value={selectedObj[axis]}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) {
                      updateSelectedProp({ [axis]: axis === 'y' ? Math.max(0, v) : v });
                    }
                  }}
                  className="w-full px-1.5 py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                />
              )}
            </div>
          ))}
        </div>

        <div className={isMobileSheet ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-3 gap-1.5'}>
          {(['w', 'h', 'd'] as const).map((dim) => (
            <div key={dim}>
              <label className="block text-[10px] uppercase text-slate-400 mb-0.5">
                {dim === 'w' ? 'Ancho' : dim === 'h' ? 'Alto' : 'Prof.'}
              </label>
              {isMobileSheet ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => nudgeSelectedProp(dim, -dimStep)}
                    className="w-10 h-9 flex items-center justify-center bg-white/10 active:bg-white/20 border border-white/15 rounded-xs text-white cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    step={0.2}
                    min={0.2}
                    value={selectedObj[dim]}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        updateSelectedProp({ [dim]: Math.max(0.2, v) });
                      }
                    }}
                    className="flex-1 min-w-0 h-9 px-2 text-center font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => nudgeSelectedProp(dim, dimStep)}
                    className="w-10 h-9 flex items-center justify-center bg-white/10 active:bg-white/20 border border-white/15 rounded-xs text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <input
                  type="number"
                  step={0.2}
                  min={0.2}
                  value={selectedObj[dim]}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) {
                      updateSelectedProp({ [dim]: Math.max(0.2, v) });
                    }
                  }}
                  className="w-full px-1.5 py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                />
              )}
            </div>
          ))}
        </div>

        <div>
          <label className="block text-[10px] uppercase text-slate-400 mb-0.5">Rotación Y (grados)</label>
          <div className="flex items-center gap-1.5">
            {isMobileSheet && (
              <button
                type="button"
                onClick={() => nudgeSelectedRotDeg(-15)}
                className="px-2.5 h-9 text-xs font-bold bg-white/10 active:bg-white/20 border border-white/15 rounded-xs cursor-pointer"
              >
                -15°
              </button>
            )}
            <input
              type="number"
              step={15}
              value={Math.round(((selectedObj.rotY ?? 0) * 180) / Math.PI)}
              onChange={(e) => {
                const deg = parseFloat(e.target.value);
                if (!Number.isNaN(deg)) {
                  updateSelectedProp({ rotY: Number(((deg * Math.PI) / 180).toFixed(3)) });
                }
              }}
              className="flex-1 min-w-0 h-9 md:h-auto px-2 py-1 text-center md:text-left font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
            />
            {isMobileSheet && (
              <button
                type="button"
                onClick={() => nudgeSelectedRotDeg(15)}
                className="px-2.5 h-9 text-xs font-bold bg-white/10 active:bg-white/20 border border-white/15 rounded-xs cursor-pointer"
              >
                +15°
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                updateSelectedProp({
                  rotY: Number((((selectedObj.rotY ?? 0) + Math.PI / 2) % (Math.PI * 2)).toFixed(3)),
                })
              }
              className="px-3 md:px-2 h-9 md:h-auto py-1 text-[11px] font-bold bg-white/10 md:bg-white/5 hover:bg-white/12 border border-white/15 rounded-xs cursor-pointer"
            >
              +90°
            </button>
          </div>
        </div>

        {MATERIAL_KINDS.has(selectedObj.kind) && (
          <div className="pt-1 border-t border-white/10">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Material Principal</label>
            <MaterialSwatchGrid
              value={selectedObj.material ?? 'wall'}
              swatchHeightClass={swatchCls}
              onChange={(mat) => updateSelectedProp({ material: mat })}
            />
          </div>
        )}

        {SECONDARY_MATERIAL_KINDS.has(selectedObj.kind) && (
          <div className="pt-1 border-t border-white/10">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Material Secundario / Marco</label>
            <MaterialSwatchGrid
              value={selectedObj.secondaryMaterial ?? 'dark_metal'}
              swatchHeightClass={swatchCls}
              onChange={(mat) => updateSelectedProp({ secondaryMaterial: mat })}
            />
          </div>
        )}

        {TRIM_MATERIAL_KINDS.has(selectedObj.kind) && (
          <div className="pt-1 border-t border-white/10">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Borde / Detalle</label>
            <MaterialSwatchGrid
              value={selectedObj.trimMaterial ?? 'hazard'}
              swatchHeightClass={swatchCls}
              onChange={(mat) => updateSelectedProp({ trimMaterial: mat })}
            />
          </div>
        )}

        {selectedObj.kind === 'platform' && (
          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedObj.solidBase !== false}
              onChange={(e) => updateSelectedProp({ solidBase: e.target.checked })}
              className="accent-amber-400 w-4 h-4"
            />
            <span className="text-xs text-slate-200">Base sólida (desmarcar = puente)</span>
          </label>
        )}

        {(selectedObj.kind === 'gas_station' || selectedObj.kind === 'heist_spot') && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">Categoría de Robo</label>
              <select
                value={selectedObj.heistCategory ?? (selectedObj.kind === 'gas_station' ? 'gas_station' : 'bank')}
                onChange={(e) => updateSelectedProp({ heistCategory: e.target.value as any })}
                className="w-full px-2 py-2 md:py-1 text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
              >
                <option value="bank">Banco ($)</option>
                <option value="gas_station">Gasolinera (G)</option>
                <option value="casino">Casino (◆)</option>
                <option value="jewelry">Joyería (💎)</option>
                <option value="market">Supermercado (M)</option>
                <option value="warehouse">Almacén (W)</option>
                <option value="port">Puerto (⚓)</option>
                <option value="military">Base Militar (B)</option>
                <option value="atm">Cajero ATM (A)</option>
                <option value="convoy">Convoy Blindado (C)</option>
                <option value="tech_store">Cyber Tech &amp; Farmacia (T)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-0.5">Recompensa ($)</label>
              <input
                type="number"
                step={100}
                min={200}
                value={selectedObj.heistReward ?? 2000}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) updateSelectedProp({ heistReward: Math.max(100, v) });
                }}
                className="w-full px-2 py-2 md:px-1.5 md:py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
              />
            </div>
          </div>
        )}

        {selectedObj.kind === 'vehicle_spawn' && (
          <div className="pt-2 border-t border-white/10">
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Modelo de Vehículo / Moto / Aeronave</label>
            <select
              value={selectedObj.vehicleKind ?? 'moto_sport'}
              onChange={(e) => updateSelectedProp({ vehicleKind: e.target.value as any })}
              className="w-full px-2 py-2 md:py-1 text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
            >
              <option value="moto_sport">Moto Deportiva Ninja</option>
              <option value="moto_police">Moto Policía</option>
              <option value="moto_chopper">Chopper Custom</option>
              <option value="moto_dirt">Moto de Cross 450</option>
              <option value="moto_cruiser">Cruiser Nocturna</option>
              <option value="police_plane">Avión Policía</option>
              <option value="police_heli">Helicóptero Policía</option>
              <option value="cybertruck">Cybertruck Acero</option>
              <option value="tesla_sedan">Tesla Model S</option>
              <option value="tesla_suv">Tesla Model X</option>
              <option value="lambo">Lamborghini Aventador</option>
              <option value="ferrari">Ferrari 488</option>
              <option value="gtr">Nissan GT-R</option>
              <option value="muscle_car">Muscle Car V8</option>
              <option value="pickup_4x4">Pickup 4x4</option>
              <option value="sports_car">Deportivo Clásico</option>
              <option value="police_car">Patrulla Policía</option>
              <option value="swat_van">Blindado SWAT</option>
              <option value="taxi">Taxi Urbano</option>
              <option value="suv">SUV Táctico</option>
              <option value="ambulance">Ambulancia</option>
              <option value="bus_city">Autobús Urbano</option>
              <option value="truck_cargo">Camión de Carga</option>
            </select>
          </div>
        )}

        {(selectedObj.kind === 'ramp' || selectedObj.kind === 'stairs') && (
          <div className="space-y-2 pt-1 border-t border-white/10">
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[10px] text-slate-400">Altura Inicio</label>
                <input
                  type="number"
                  step={0.5}
                  value={selectedObj.startY ?? 2}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateSelectedProp({ startY: Math.max(0, v) });
                  }}
                  className="w-full px-2 py-2 md:px-1.5 md:py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400">Altura Fin</label>
                <input
                  type="number"
                  step={0.5}
                  value={selectedObj.endY ?? 0}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) updateSelectedProp({ endY: Math.max(0, v) });
                  }}
                  className="w-full px-2 py-2 md:px-1.5 md:py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Eje de Rampa</label>
              <div className="grid grid-cols-2 gap-1">
                {(['z', 'x'] as const).map((ax) => (
                  <button
                    key={ax}
                    type="button"
                    onClick={() => updateSelectedProp({ axis: ax })}
                    className={`py-2 md:py-1 text-xs font-bold rounded-xs border cursor-pointer ${
                      (selectedObj.axis ?? 'z') === ax
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-[#06090f] text-slate-300 border-white/15'
                    }`}
                  >
                    Eje {ax.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedObj.kind === 'jump_pad' && (
          <div>
            <label className="block text-[10px] text-slate-400 mb-0.5">Impulso Vertical</label>
            <input
              type="number"
              step={0.5}
              min={6}
              max={26}
              value={selectedObj.boostY ?? 14}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!Number.isNaN(v)) updateSelectedProp({ boostY: v });
              }}
              className="w-full px-2 py-2 md:py-1 font-mono-tabular text-xs bg-[#06090f] border border-white/15 rounded-xs text-white"
            />
          </div>
        )}

        {selectedObj.kind === 'server_rack' && (
          <div>
            <label className="block text-[10px] text-slate-400 mb-1">Zona Servidor</label>
            <div className="grid grid-cols-2 gap-1">
              {(['A', 'B'] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => updateSelectedProp({ siteTag: tag })}
                  className={`py-2 md:py-1 text-xs font-bold rounded-xs border cursor-pointer ${
                    (selectedObj.siteTag ?? 'A') === tag
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-[#06090f] text-slate-300 border-white/15'
                  }`}
                >
                  Servidor {tag}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#080c14] text-slate-100 select-none">
      {/* 3D Editor Canvas */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Mobile Compact Single-Row Top Bar */}
      <div className="flex md:hidden fixed top-2 left-2 right-2 z-50 items-center justify-between gap-1.5 px-2 py-1.5 bg-[#0a0f18]/95 border border-white/15 rounded-sm shadow-xl">
        <button
          type="button"
          onClick={() => {
            saveCustomMap(blueprint);
            onClose();
          }}
          aria-label="Salir"
          className="min-h-[42px] px-2.5 flex items-center gap-1 text-xs font-semibold text-slate-200 bg-white/5 active:bg-white/15 border border-white/15 rounded-sm cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden xs:inline">Salir</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'menu' ? 'none' : 'menu'))}
          className="flex-1 min-w-0 min-h-[42px] px-2.5 flex items-center justify-between gap-1.5 bg-[#06090f] border border-white/15 rounded-sm text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{blueprint.name}</div>
            <div className="text-[10px] text-slate-400 font-mono-tabular">
              {blueprint.theme === 'cyber' ? 'Cyber' : 'Desierto'} · {snapStep === 0 ? 'Libre' : `${snapStep}m`}
            </div>
          </div>
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleUndo}
          disabled={undoStack.length === 0}
          aria-label="Deshacer"
          className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-white/5 active:bg-white/15 disabled:opacity-35 border border-white/15 rounded-sm cursor-pointer shrink-0"
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'menu' ? 'none' : 'menu'))}
          aria-label="Menú y exportar"
          className={`min-w-[42px] min-h-[42px] flex items-center justify-center border rounded-sm cursor-pointer shrink-0 ${
            mobileSheet === 'menu'
              ? 'bg-sky-400 text-slate-950 border-sky-300'
              : 'bg-white/5 text-slate-200 border-white/15'
          }`}
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handlePlay}
          className="min-h-[42px] px-3 flex items-center gap-1 text-xs font-bold text-slate-950 bg-amber-400 active:bg-amber-300 rounded-sm shadow cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Probar</span>
        </button>
      </div>

      {/* Desktop Top Toolbar */}
      <div className="hidden md:flex fixed top-2.5 left-2.5 right-2.5 z-50 flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0a0f18]/95 border border-white/15 rounded-sm shadow-xl">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              saveCustomMap(blueprint);
              onClose();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/12 border border-white/15 rounded-sm cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>

          <input
            type="text"
            value={blueprint.name}
            onChange={(e) => updateBlueprint((p) => ({ ...p, name: e.target.value }), false)}
            aria-label="Nombre del mapa"
            className="w-40 lg:w-48 px-2.5 py-1.5 text-xs font-bold text-white bg-[#06090f] border border-white/15 rounded-sm focus:outline-none focus:border-amber-400"
          />

          {/* Theme */}
          <div className="inline-flex p-0.5 bg-[#06090f] border border-white/15 rounded-sm">
            {(['dust', 'cyber'] as MapThemeId[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => updateBlueprint((p) => ({ ...p, theme: t }))}
                className={`px-2 py-1 text-[11px] font-bold rounded-xs cursor-pointer ${
                  blueprint.theme === t
                    ? t === 'cyber'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t === 'dust' ? 'Desierto' : 'Cyber'}
              </button>
            ))}
          </div>

          {/* Presets (PC & Laptop) */}
          <div className="hidden md:inline-flex items-center gap-1 pl-1 border-l border-white/15">
            <span className="hidden xl:inline text-[10px] uppercase tracking-wider text-slate-400 mr-0.5">Mapa:</span>
            <button
              type="button"
              onClick={() => handleLoadPreset('justice800')}
              className="px-2 py-1 text-[11px] font-bold bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/50 rounded-xs cursor-pointer"
            >
              Ciudad Justicia 800m (nueva)
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset('justice')}
              className="px-2 py-1 text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/50 rounded-xs cursor-pointer"
            >
              Justicia 500m
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset('cyber_mega')}
              className="px-2 py-1 text-[11px] font-bold bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/50 rounded-xs cursor-pointer"
            >
              Cyber Mega 320m
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset('dust')}
              className="hidden xl:inline-block px-2 py-1 text-[11px] font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-200/90 border border-amber-400/25 rounded-xs cursor-pointer"
            >
              Dust
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset('cyber')}
              className="hidden xl:inline-block px-2 py-1 text-[11px] font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200/90 border border-cyan-400/25 rounded-xs cursor-pointer"
            >
              Cyber N.
            </button>
            <button
              type="button"
              onClick={() => handleLoadPreset('empty')}
              className="px-2 py-1 text-[11px] font-medium bg-white/5 hover:bg-white/12 border border-white/10 rounded-xs cursor-pointer"
            >
              Vacío
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Snap */}
          <div className="inline-flex p-0.5 bg-[#06090f] border border-white/15 rounded-sm">
            {[1, 0.5, 0].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSnapStep(s)}
                className={`px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded-xs cursor-pointer ${
                  snapStep === s ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {s === 0 ? 'Libre' : `${s}m`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white/5 hover:bg-white/12 disabled:opacity-40 border border-white/15 rounded-sm cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Deshacer</span>
          </button>

          <button
            type="button"
            onClick={handleResetCamera}
            title="Centrar vista panorámica"
            className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold bg-white/5 hover:bg-white/12 border border-white/15 rounded-sm cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-sky-400" />
            <span>Vista</span>
          </button>

          <button
            type="button"
            onClick={handleSaveOnly}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white/5 hover:bg-white/12 border border-white/15 rounded-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>{savedNotice ?? 'Guardar'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExportTab('threejs');
              setJsonDraft(JSON.stringify(blueprint, null, 2));
              setJsonError(null);
              setExportOpen(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-cyan-200 bg-cyan-500/18 hover:bg-cyan-500/28 border border-cyan-400/50 rounded-sm cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Exportar JS Three.js</span>
          </button>

          <button
            type="button"
            onClick={handlePlay}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-sm shadow cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Probar Mapa</span>
          </button>
        </div>
      </div>

      {/* Desktop Left Prefab Palette */}
      <div className="hidden md:flex fixed top-[68px] left-2.5 bottom-10 z-40 flex-col pointer-events-none">
        {!paletteOpen ? (
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 text-xs font-bold bg-[#0a0f18]/95 border border-white/15 rounded-sm hover:border-amber-400/50 cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4 text-amber-400" />
            <span>Objetos ({blueprint.objects.length})</span>
          </button>
        ) : (
          <div className="pointer-events-auto w-64 max-h-full flex flex-col bg-[#0a0f18]/95 border border-white/15 rounded-sm shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-2.5 py-2 border-b border-white/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPaletteTab('objects')}
                  className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-xs cursor-pointer ${
                    paletteTab === 'objects'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white bg-white/5'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Piezas ({blueprint.objects.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteTab('textures')}
                  className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-xs cursor-pointer ${
                    paletteTab === 'textures'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white bg-white/5'
                  }`}
                >
                  <Paintbrush className="w-3 h-3" />
                  <span>Texturas</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                aria-label="Ocultar paleta"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>

            {paletteTab === 'objects' ? (
              <>
                {/* Select vs Place cursor button */}
                <div className="p-2 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setPlacingItem(null)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-bold rounded-sm border cursor-pointer ${
                      placingItem === null
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <MousePointer className="w-3.5 h-3.5" />
                      <span>Modo Seleccionar / Mover</span>
                    </span>
                    <span className="text-[10px] font-mono-tabular opacity-75">V</span>
                  </button>
                </div>

                {/* Category Tabs */}
                <div className="grid grid-cols-2 gap-1 p-2 border-b border-white/10 bg-[#06090f]">
                  {(['structures', 'cover', 'action', 'logic'] as MapCatalogCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-2 py-1 text-[11px] font-bold rounded-xs cursor-pointer ${
                        activeCategory === cat
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                {/* Catalog Items */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                  {catalogInCategory.map((item) => {
                    const active = placingItem?.kind === item.kind;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => {
                          setPlacingItem(active ? null : item);
                          setSelectedId(null);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-sm border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-white/[0.03] border-white/10 text-slate-200 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{item.name}</span>
                          <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                            {item.defaults.w}×{item.defaults.h}×{item.defaults.d}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.shortDesc}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold mb-1.5">
                    Textura del Suelo
                  </div>
                  <MaterialSwatchGrid
                    value={blueprint.floorMaterial ?? 'auto'}
                    allowAuto
                    swatchHeightClass="h-6"
                    onSelectAuto={() =>
                      updateBlueprint((p) => ({ ...p, floorMaterial: undefined }))
                    }
                    onChange={(mat) =>
                      updateBlueprint((p) => ({ ...p, floorMaterial: mat }))
                    }
                  />
                </div>

                <div className="pt-2.5 border-t border-white/10">
                  <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1.5">
                    Textura de Piezas / Brocha
                  </div>
                  <MaterialSwatchGrid
                    value={placementMaterial}
                    allowAuto
                    swatchHeightClass="h-6"
                    onSelectAuto={() => {
                      setPlacementMaterial('auto');
                      setPaintBrushActive(false);
                    }}
                    onChange={(mat) => setPlacementMaterial(mat)}
                  />
                  <button
                    type="button"
                    disabled={placementMaterial === 'auto'}
                    onClick={() => {
                      setPlacingItem(null);
                      setPaintBrushActive((v) => !v);
                    }}
                    className={`mt-2 w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded-sm border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      paintBrushActive && placementMaterial !== 'auto'
                        ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                        : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    <span>
                      {paintBrushActive && placementMaterial !== 'auto'
                        ? 'Brocha Activa (Clic en piezas)'
                        : 'Pintar Piezas con Clic'}
                    </span>
                  </button>
                  <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                    Elige una textura arriba para colocar piezas con ella o activar la brocha al hacer clic.
                  </p>
                </div>

                <div className="pt-2.5 border-t border-white/10">
                  <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    Tamaño de Arena ({blueprint.arenaBounds}m)
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[56, 84, 140, 200, 250].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateBlueprint((p) => ({ ...p, arenaBounds: sz }))}
                        className={`py-1 text-[10px] font-mono-tabular font-bold rounded-xs border cursor-pointer ${
                          blueprint.arenaBounds === sz
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-white/5 text-slate-300 border-white/15 hover:text-white'
                        }`}
                      >
                        {sz}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Presets Footer inside Left Panel */}
            <div className="xl:hidden p-2 border-t border-white/10 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleLoadPreset('justice800')}
                className="px-2 py-1 text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 rounded-xs cursor-pointer"
              >
                Justicia 800m nueva
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('justice')}
                className="px-2 py-1 text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40 rounded-xs cursor-pointer"
              >
                Justicia 500m
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('cyber_mega')}
                className="px-2 py-1 text-[10px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 rounded-xs cursor-pointer"
              >
                Cyber 320m
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('dust')}
                className="px-2 py-1 text-[10px] font-bold bg-white/5 text-amber-200 border border-amber-400/25 rounded-xs cursor-pointer"
              >
                Dust
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('cyber')}
                className="px-2 py-1 text-[10px] font-bold bg-white/5 text-cyan-200 border border-cyan-400/25 rounded-xs cursor-pointer"
              >
                Cyber N.
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Placement Mode Banner */}
      {placingItem && (
        <div className="fixed top-[64px] md:top-[68px] left-1/2 -translate-x-1/2 z-40 max-w-[94vw] px-3 py-1.5 bg-[#0a0f18]/95 border border-amber-400/70 rounded-sm shadow-lg text-xs font-semibold text-amber-200 flex items-center gap-2">
          <span className="truncate">
            Colocando: <strong className="text-white">{placingItem.name}</strong>
            <span className="hidden md:inline"> · Clic en el mapa (Shift para apilar) · Clic derecho/Esc cancelar</span>
            <span className="md:hidden"> · Toca el suelo para poner</span>
          </span>
          <button
            type="button"
            onClick={() => setPlacingItem(null)}
            className="md:hidden px-2 py-1 text-[11px] font-bold bg-amber-400 text-slate-950 rounded-xs shrink-0 cursor-pointer"
          >
            Listo
          </button>
        </div>
      )}

      {/* Live Single-Sided Scale Dimension Banner */}
      {liveDimsBanner && (
        <div className="fixed top-[64px] md:top-[68px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 bg-[#0a0f18]/96 border border-emerald-400/80 rounded-sm shadow-xl font-mono-tabular text-xs font-bold text-emerald-300">
          Tamaño: {liveDimsBanner.w} × {liveDimsBanner.h} × {liveDimsBanner.d} m
        </div>
      )}

      {/* Paint Brush Banner */}
      {!placingItem && !liveDimsBanner && paintBrushActive && placementMaterial !== 'auto' && (
        <div className="fixed top-[64px] md:top-[68px] left-1/2 -translate-x-1/2 z-40 max-w-[94vw] px-3 py-1.5 bg-[#0a0f18]/95 border border-emerald-400/75 rounded-sm shadow-lg text-xs font-semibold text-emerald-200 flex items-center gap-2">
          <Paintbrush className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            Brocha: <strong className="text-white">{MAP_MATERIAL_LABELS[placementMaterial]}</strong>
            <span className="hidden md:inline"> · Clic en pieza o suelo · Esc salir</span>
            <span className="md:hidden"> · Toca pieza o suelo</span>
          </span>
          <button
            type="button"
            onClick={() => setPaintBrushActive(false)}
            className="md:hidden px-2 py-1 text-[11px] font-bold bg-emerald-400 text-slate-950 rounded-xs shrink-0 cursor-pointer"
          >
            Salir
          </button>
        </div>
      )}

      {/* Desktop Right Slim Property Inspector */}
      {selectedObj && (
        <div className="hidden md:flex fixed top-[68px] right-2.5 bottom-10 z-40 w-64 flex-col bg-[#0a0f18]/95 border border-white/15 rounded-sm shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                {selectedObj.kind}
              </div>
              <div className="text-xs font-bold text-white truncate">
                {selectedObj.label || MAP_OBJECT_CATALOG.find((c) => c.kind === selectedObj.kind)?.name || selectedObj.id}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleFocusSelected}
                title="Enfocar cámara (C)"
                className="p-1.5 text-sky-300 hover:text-white bg-white/5 hover:bg-white/12 border border-white/10 rounded-xs cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDropToGround}
                title="Apoyar al suelo / superficie (G)"
                className="p-1.5 text-emerald-300 hover:text-white bg-white/5 hover:bg-white/12 border border-white/10 rounded-xs cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelected}
                title="Duplicar (Y o Ctrl+D)"
                className="p-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-white/12 border border-white/10 rounded-xs cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                title="Eliminar (Supr)"
                className="p-1.5 text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 rounded-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Gizmo Modes */}
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-white/10 bg-[#06090f]">
            <button
              type="button"
              onClick={() => setTransformMode('translate')}
              className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                transformMode === 'translate' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Move className="w-3 h-3" />
              <span>Mover</span>
            </button>
            <button
              type="button"
              onClick={() => setTransformMode('rotate')}
              className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                transformMode === 'rotate' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <RotateCw className="w-3 h-3" />
              <span>Rotar</span>
            </button>
            <button
              type="button"
              onClick={() => setTransformMode('scale')}
              className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                transformMode === 'scale' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Scaling className="w-3 h-3" />
              <span>Tamaño</span>
            </button>
          </div>

          {transformMode === 'scale' && (
            <div className="px-2 py-1.5 border-b border-white/10 bg-[#080d16] flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-semibold text-slate-300 flex items-center gap-1">
                <Maximize2 className="w-3 h-3 text-emerald-400" />
                <span>Escala [X]:</span>
              </span>
              <div className="inline-flex p-0.5 bg-[#05080e] border border-white/15 rounded-xs gap-0.5">
                <button
                  type="button"
                  onClick={() => setScaleMode('single')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                    scaleMode === 'single' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  1 Lado (Libre)
                </button>
                <button
                  type="button"
                  onClick={() => setScaleMode('center')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                    scaleMode === 'center' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Centro
                </button>
              </div>
            </div>
          )}

          {renderInspectorFields(false)}
        </div>
      )}

      {/* Mobile Touch Fly Pad (only visible on phones in Vuelo FPS mode) */}
      {touchNavMode === 'fly' && mobileSheet === 'none' && (
        <div className="md:hidden fixed bottom-[82px] right-2.5 z-40 flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5 bg-[#0a0f18]/92 border border-white/15 p-1.5 rounded-sm shadow-lg">
            <button
              type="button"
              aria-label="Subir cámara"
              onPointerDown={() => setMobileFlyKey('KeyE', true)}
              onPointerUp={() => setMobileFlyKey('KeyE', false)}
              onPointerCancel={() => setMobileFlyKey('KeyE', false)}
              onPointerLeave={() => setMobileFlyKey('KeyE', false)}
              className="w-11 h-11 flex items-center justify-center bg-sky-500/20 active:bg-sky-400 active:text-slate-950 border border-sky-400/40 rounded-xs text-xs font-bold"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Bajar cámara"
              onPointerDown={() => setMobileFlyKey('KeyQ', true)}
              onPointerUp={() => setMobileFlyKey('KeyQ', false)}
              onPointerCancel={() => setMobileFlyKey('KeyQ', false)}
              onPointerLeave={() => setMobileFlyKey('KeyQ', false)}
              className="w-11 h-11 flex items-center justify-center bg-sky-500/20 active:bg-sky-400 active:text-slate-950 border border-sky-400/40 rounded-xs text-xs font-bold"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Avanzar"
              onPointerDown={() => setMobileFlyKey('KeyW', true)}
              onPointerUp={() => setMobileFlyKey('KeyW', false)}
              onPointerCancel={() => setMobileFlyKey('KeyW', false)}
              onPointerLeave={() => setMobileFlyKey('KeyW', false)}
              className="w-11 h-11 flex items-center justify-center bg-amber-500/20 active:bg-amber-400 active:text-slate-950 border border-amber-400/40 rounded-xs text-[11px] font-bold"
            >
              Adel.
            </button>
            <button
              type="button"
              aria-label="Retroceder"
              onPointerDown={() => setMobileFlyKey('KeyS', true)}
              onPointerUp={() => setMobileFlyKey('KeyS', false)}
              onPointerCancel={() => setMobileFlyKey('KeyS', false)}
              onPointerLeave={() => setMobileFlyKey('KeyS', false)}
              className="w-11 h-11 flex items-center justify-center bg-amber-500/20 active:bg-amber-400 active:text-slate-950 border border-amber-400/40 rounded-xs text-[11px] font-bold"
            >
              Atrás
            </button>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Sheet: Palette (Piezas & Texturas) */}
      {mobileSheet === 'palette' && (
        <div className="md:hidden fixed bottom-[72px] left-2 right-2 z-50 max-h-[60vh] flex flex-col bg-[#0a0f18]/98 border border-white/20 rounded-sm shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-2.5 py-2 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaletteTab('objects')}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 text-xs font-bold rounded-xs cursor-pointer ${
                  paletteTab === 'objects'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 bg-white/5'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Piezas ({blueprint.objects.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPaletteTab('textures')}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 text-xs font-bold rounded-xs cursor-pointer ${
                  paletteTab === 'textures'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 bg-white/5'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>Texturas</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileSheet('none')}
              aria-label="Cerrar paleta"
              className="w-10 h-10 flex items-center justify-center text-slate-300 bg-white/5 border border-white/10 rounded-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {paletteTab === 'objects' ? (
            <>
              <div className="flex items-center gap-1.5 p-2 border-b border-white/10 bg-[#06090f] overflow-x-auto">
                {(['structures', 'cover', 'action', 'logic'] as MapCatalogCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`min-h-[38px] px-3 text-xs font-bold rounded-xs whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 bg-white/5'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {catalogInCategory.map((item) => {
                  const active = placingItem?.kind === item.kind;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => {
                        setPlacingItem(active ? null : item);
                        setPaintBrushActive(false);
                        setSelectedId(null);
                        setMobileSheet('none');
                      }}
                      className={`min-h-[50px] text-left px-3 py-2 rounded-sm border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-white/[0.04] border-white/10 text-slate-200 active:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">{item.name}</span>
                        <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                          {item.defaults.w}×{item.defaults.h}×{item.defaults.d}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">{item.shortDesc}</div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-cyan-300 font-bold mb-1.5">
                  Textura del Suelo
                </div>
                <MaterialSwatchGrid
                  value={blueprint.floorMaterial ?? 'auto'}
                  allowAuto
                  swatchHeightClass="h-9"
                  onSelectAuto={() =>
                    updateBlueprint((p) => ({ ...p, floorMaterial: undefined }))
                  }
                  onChange={(mat) =>
                    updateBlueprint((p) => ({ ...p, floorMaterial: mat }))
                  }
                />
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-amber-300 font-bold mb-1.5">
                  Textura de Piezas / Brocha
                </div>
                <MaterialSwatchGrid
                  value={placementMaterial}
                  allowAuto
                  swatchHeightClass="h-9"
                  onSelectAuto={() => {
                    setPlacementMaterial('auto');
                    setPaintBrushActive(false);
                  }}
                  onChange={(mat) => setPlacementMaterial(mat)}
                />
                <button
                  type="button"
                  disabled={placementMaterial === 'auto'}
                  onClick={() => {
                    setPlacingItem(null);
                    setPaintBrushActive((v) => !v);
                    setMobileSheet('none');
                  }}
                  className={`mt-2.5 w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded-sm border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    paintBrushActive && placementMaterial !== 'auto'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-white/8 text-slate-100 border-white/15'
                  }`}
                >
                  <Paintbrush className="w-4 h-4" />
                  <span>
                    {paintBrushActive && placementMaterial !== 'auto'
                      ? 'Brocha Activa (Toca piezas en el mapa)'
                      : 'Activar Brocha de Pintura'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Slide-Up Sheet: Object Inspector */}
      {mobileSheet === 'inspector' && selectedObj && (
        <div className="md:hidden fixed bottom-[72px] left-2 right-2 z-50 max-h-[60vh] flex flex-col bg-[#0a0f18]/98 border border-white/20 rounded-sm shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                {selectedObj.kind}
              </div>
              <div className="text-xs font-bold text-white truncate">
                {selectedObj.label || MAP_OBJECT_CATALOG.find((c) => c.kind === selectedObj.kind)?.name || selectedObj.id}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleFocusSelected}
                aria-label="Enfocar cámara"
                className="w-10 h-10 flex items-center justify-center text-sky-300 bg-white/5 border border-white/15 rounded-xs cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDropToGround}
                aria-label="Apoyar al suelo"
                className="w-10 h-10 flex items-center justify-center text-emerald-300 bg-white/5 border border-white/15 rounded-xs cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMobileSheet('none')}
                aria-label="Cerrar inspector"
                className="w-10 h-10 flex items-center justify-center text-slate-300 bg-white/10 border border-white/15 rounded-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {transformMode === 'scale' && (
            <div className="px-3 py-2 border-b border-white/10 bg-[#080d16] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Modo Tamaño:</span>
              </span>
              <div className="inline-flex p-0.5 bg-[#05080e] border border-white/15 rounded-xs gap-1">
                <button
                  type="button"
                  onClick={() => setScaleMode('single')}
                  className={`px-2.5 py-1.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                    scaleMode === 'single' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  1 Lado
                </button>
                <button
                  type="button"
                  onClick={() => setScaleMode('center')}
                  className={`px-2.5 py-1.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                    scaleMode === 'center' ? 'bg-sky-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Centro
                </button>
              </div>
            </div>
          )}

          {renderInspectorFields(true)}
        </div>
      )}

      {/* Mobile Slide-Up Sheet: Settings, Presets & Export Menu */}
      {mobileSheet === 'menu' && (
        <div className="md:hidden fixed top-[62px] left-2 right-2 z-50 max-h-[72vh] flex flex-col bg-[#0a0f18]/98 border border-white/20 rounded-sm shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Ajustes del Mapa ({blueprint.objects.length} piezas)
            </span>
            <button
              type="button"
              onClick={() => setMobileSheet('none')}
              aria-label="Cerrar menú"
              className="w-10 h-10 flex items-center justify-center text-slate-300 bg-white/5 border border-white/10 rounded-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">Nombre del Mapa</label>
              <input
                type="text"
                value={blueprint.name}
                onChange={(e) => updateBlueprint((p) => ({ ...p, name: e.target.value }), false)}
                className="w-full h-10 px-3 text-sm font-bold text-white bg-[#06090f] border border-white/15 rounded-xs focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Tema Visual</label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#06090f] border border-white/15 rounded-xs">
                  {(['dust', 'cyber'] as MapThemeId[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => updateBlueprint((p) => ({ ...p, theme: t }))}
                      className={`h-9 text-xs font-bold rounded-xs cursor-pointer ${
                        blueprint.theme === t
                          ? t === 'cyber'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                          : 'text-slate-300'
                      }`}
                    >
                      {t === 'dust' ? 'Desierto' : 'Cyber'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase text-slate-400 mb-1">Ajuste (Snap)</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#06090f] border border-white/15 rounded-xs">
                  {[1, 0.5, 0].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSnapStep(s)}
                      className={`h-9 text-[11px] font-mono-tabular font-bold rounded-xs cursor-pointer ${
                        snapStep === s ? 'bg-sky-400 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      {s === 0 ? 'Libre' : `${s}m`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-amber-300 font-bold mb-1.5">
                Mapas Grandes y Bases
              </label>
              <div className="grid grid-cols-2 gap-1.5 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('justice800');
                    setMobileSheet('none');
                  }}
                  className="min-h-[44px] px-2 text-xs font-bold bg-emerald-500/22 text-emerald-100 border border-emerald-400/60 rounded-xs cursor-pointer"
                >
                  Ciudad Justicia (800m nueva)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('justice');
                    setMobileSheet('none');
                  }}
                  className="min-h-[44px] px-2 text-xs font-bold bg-amber-500/22 text-amber-100 border border-amber-400/60 rounded-xs cursor-pointer"
                >
                  Ciudad Justicia (500m)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('cyber_mega');
                    setMobileSheet('none');
                  }}
                  className="min-h-[44px] px-2 text-xs font-bold bg-cyan-500/22 text-cyan-100 border border-cyan-400/60 rounded-xs cursor-pointer"
                >
                  Cyber Metrópolis (320m)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('dust');
                    setMobileSheet('none');
                  }}
                  className="h-10 text-xs font-bold bg-amber-500/12 text-amber-200 border border-amber-400/30 rounded-xs cursor-pointer"
                >
                  Dust Citadel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('cyber');
                    setMobileSheet('none');
                  }}
                  className="h-10 text-xs font-bold bg-cyan-500/12 text-cyan-200 border border-cyan-400/30 rounded-xs cursor-pointer"
                >
                  Cyber Nexus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('starter');
                    setMobileSheet('none');
                  }}
                  className="h-10 text-xs font-bold bg-white/5 border border-white/15 rounded-xs cursor-pointer"
                >
                  Inicial
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLoadPreset('empty');
                    setMobileSheet('none');
                  }}
                  className="h-10 text-xs font-bold bg-white/5 border border-white/15 rounded-xs cursor-pointer"
                >
                  Arena Vacía
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-slate-400 mb-1">
                Tamaño de Arena ({blueprint.arenaBounds}m)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[56, 84, 140, 200, 250].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateBlueprint((p) => ({ ...p, arenaBounds: sz }))}
                    className={`h-10 text-[11px] font-mono-tabular font-bold rounded-xs border cursor-pointer ${
                      blueprint.arenaBounds === sz
                        ? 'bg-sky-400 text-slate-950 border-sky-300'
                        : 'bg-white/5 text-slate-300 border-white/15'
                    }`}
                  >
                    {sz}m
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleSaveOnly}
                className="h-11 flex items-center justify-center gap-1.5 text-xs font-bold bg-emerald-500/15 text-emerald-200 border border-emerald-400/40 rounded-xs cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{savedNotice ?? 'Guardar Mapa'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileSheet('none');
                  setExportTab('threejs');
                  setJsonDraft(JSON.stringify(blueprint, null, 2));
                  setJsonError(null);
                  setExportOpen(true);
                }}
                className="h-11 flex items-center justify-center gap-1.5 text-xs font-bold bg-cyan-500/18 text-cyan-200 border border-cyan-400/50 rounded-xs cursor-pointer"
              >
                <Code2 className="w-4 h-4" />
                <span>Exportar / JSON</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Thumb Dock */}
      <div className="md:hidden fixed bottom-2 left-2 right-2 z-40 bg-[#0a0f18]/96 border border-white/15 rounded-sm shadow-2xl p-1.5">
        {selectedObj && !placingItem ? (
          <div className="space-y-1.5">
            {/* Quick action row for selected object */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {transformMode === 'scale' && (
                <button
                  type="button"
                  onClick={() => setScaleMode((m) => (m === 'single' ? 'center' : 'single'))}
                  className={`h-9 px-2.5 text-[11px] font-bold rounded-xs border shrink-0 cursor-pointer ${
                    scaleMode === 'single'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : 'bg-sky-400 text-slate-950 border-sky-300'
                  }`}
                >
                  {scaleMode === 'single' ? '1 Lado' : 'Centro'}
                </button>
              )}
              <button
                type="button"
                onClick={() => nudgeSelectedRotDeg(90)}
                className="h-9 px-2.5 text-[11px] font-bold bg-white/8 border border-white/15 rounded-xs shrink-0 cursor-pointer"
              >
                +90°
              </button>
              <button
                type="button"
                onClick={handleDropToGround}
                className="h-9 px-2.5 flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-white/8 border border-white/15 rounded-xs shrink-0 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Suelo</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelected}
                className="h-9 px-2.5 flex items-center gap-1 text-[11px] font-bold text-slate-200 bg-white/8 border border-white/15 rounded-xs shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="h-9 px-2.5 flex items-center gap-1 text-[11px] font-bold text-rose-300 bg-rose-500/15 border border-rose-400/35 rounded-xs shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setMobileSheet('none');
                }}
                className="h-9 px-2.5 ml-auto text-[11px] font-bold text-slate-300 bg-white/5 border border-white/15 rounded-xs shrink-0 cursor-pointer"
              >
                Listo
              </button>
            </div>

            {/* Primary gizmo & inspector tabs */}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => setTransformMode('translate')}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                  transformMode === 'translate' ? 'bg-sky-400 text-slate-950' : 'bg-white/5 text-slate-200'
                }`}
              >
                <Move className="w-4 h-4" />
                <span>Mover</span>
              </button>
              <button
                type="button"
                onClick={() => setTransformMode('rotate')}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                  transformMode === 'rotate' ? 'bg-sky-400 text-slate-950' : 'bg-white/5 text-slate-200'
                }`}
              >
                <RotateCw className="w-4 h-4" />
                <span>Rotar</span>
              </button>
              <button
                type="button"
                onClick={() => setTransformMode('scale')}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                  transformMode === 'scale' ? 'bg-sky-400 text-slate-950' : 'bg-white/5 text-slate-200'
                }`}
              >
                <Scaling className="w-4 h-4" />
                <span>Tamaño</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileSheet((s) => (s === 'inspector' ? 'none' : 'inspector'))}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold rounded-xs cursor-pointer ${
                  mobileSheet === 'inspector'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/8 text-amber-300 border border-amber-400/35'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Editar</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1">
            <button
              type="button"
              onClick={() => {
                setPaletteTab('objects');
                setMobileSheet((s) => (s === 'palette' && paletteTab === 'objects' ? 'none' : 'palette'));
              }}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                mobileSheet === 'palette' && paletteTab === 'objects'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Piezas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaletteTab('textures');
                setMobileSheet((s) => (s === 'palette' && paletteTab === 'textures' ? 'none' : 'palette'));
              }}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                (mobileSheet === 'palette' && paletteTab === 'textures') || paintBrushActive
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/5 text-slate-200'
              }`}
            >
              <Paintbrush className="w-4 h-4" />
              <span>Texturas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlacingItem(null);
                setPaintBrushActive(false);
                setMobileSheet('none');
              }}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                !placingItem && !paintBrushActive
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                  : 'bg-white/5 text-slate-200'
              }`}
            >
              <MousePointer className="w-4 h-4" />
              <span>Elegir</span>
            </button>

            <button
              type="button"
              onClick={handleResetCamera}
              className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold rounded-xs bg-white/5 text-slate-200 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-sky-400" />
              <span>Vista</span>
            </button>

            <button
              type="button"
              onClick={() => setTouchNavMode((m) => (m === 'orbit' ? 'fly' : 'orbit'))}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold rounded-xs cursor-pointer ${
                touchNavMode === 'fly'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-white/5 text-slate-200'
              }`}
            >
              {touchNavMode === 'fly' ? <Navigation className="w-4 h-4" /> : <Compass className="w-4 h-4" />}
              <span>{touchNavMode === 'fly' ? 'Vuelo' : 'Órbita'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Desktop Bottom Shortcut Strip */}
      <div className="hidden md:block fixed bottom-2 left-1/2 -translate-x-1/2 z-40 px-3 py-1 bg-[#0a0f18]/92 border border-white/12 rounded-sm text-[11px] text-slate-300 whitespace-nowrap max-w-[96vw] overflow-hidden text-ellipsis">
        Clic izq + Ratón: Vista FPS · WASD/Q·E (+Shift turbo): Volar · 1 Mover · 2 Rotar · 3 Tamaño (1 Lado / X) · C Enfocar · G Suelo · Supr Borrar
      </div>

      {/* Export Three.js / Kestrel / JSON Modal */}
      {exportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75">
          <div className="w-full max-w-3xl max-h-[90vh] sm:max-h-[86vh] flex flex-col bg-[#0b111b] border border-white/20 rounded-sm shadow-2xl overflow-hidden">
            <div className="flex items-start sm:items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/10">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  Código Exportado · {blueprint.name}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  Copia el código JS de Three.js para compartir o mejorar el mapa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="min-h-[36px] px-3 py-1 text-xs font-bold text-slate-300 hover:text-white bg-white/5 border border-white/15 rounded-xs shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#070b12] border-b border-white/10">
              <div className="inline-flex gap-1 overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'threejs', label: 'Three.js (JS)' },
                    { id: 'kestrel', label: 'Arena 3D' },
                    { id: 'json', label: 'JSON' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setExportTab(tab.id);
                      if (tab.id === 'json') {
                        setJsonDraft(JSON.stringify(blueprint, null, 2));
                        setJsonError(null);
                      }
                    }}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-xs whitespace-nowrap cursor-pointer ${
                      exportTab === tab.id
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300 hover:text-white bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {exportTab === 'json' && (
                  <button
                    type="button"
                    onClick={handleImportJson}
                    className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xs cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {jsonError && (
              <div className="px-4 py-2 bg-rose-500/20 border-b border-rose-400/40 text-xs text-rose-200">
                {jsonError}
              </div>
            )}

            <div className="flex-1 p-2.5 sm:p-3 overflow-hidden flex flex-col">
              {exportTab === 'json' ? (
                <textarea
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  spellCheck={false}
                  className="w-full h-[48vh] sm:h-[52vh] p-2.5 sm:p-3 font-mono-tabular text-xs text-emerald-200 bg-[#05080e] border border-white/15 rounded-xs resize-none focus:outline-none focus:border-cyan-400"
                />
              ) : (
                <textarea
                  readOnly
                  value={exportCode}
                  spellCheck={false}
                  className="w-full h-[48vh] sm:h-[52vh] p-2.5 sm:p-3 font-mono-tabular text-xs text-cyan-100 bg-[#05080e] border border-white/15 rounded-xs resize-none focus:outline-none"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
