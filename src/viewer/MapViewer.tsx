import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ArenaWorld } from '../game/arena';
import { createTextureBank } from '../game/textures';
import type { TextureBank } from '../game/textures';
import type { MapId } from '../game/types';

const MAP_OPTIONS: Array<{ id: MapId; label: string }> = [
  { id: 'justice_city', label: 'Ciudad Justicia (800 m)' },
  { id: 'dust_citadel', label: 'Dust Citadel' },
  { id: 'cyber_nexus', label: 'Cyber Nexus' },
];

const panelStyle: CSSProperties = {
  background: 'rgba(8, 14, 22, 0.88)',
  border: '2px solid #1e293b',
  color: '#dbe7f3',
  font: '12px/1.5 ui-monospace, monospace',
  padding: '10px 12px',
  borderRadius: 6,
};

export function MapViewer() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef<HTMLSpanElement | null>(null);
  const [mapId, setMapId] = useState<MapId>('justice_city');
  const [showGrid, setShowGrid] = useState(true);
  const [ready, setReady] = useState(false);

  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.OrthographicCamera;
    controls: OrbitControls;
    textures: TextureBank;
    grid: THREE.GridHelper;
    resetView: () => void;
  } | null>(null);
  const arenaRef = useRef<ArenaWorld | null>(null);

  // Renderer / escena / cámara (solo una vez)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x6b7280, 1.15);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(120, 260, 80);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8bb8ff, 0.5);
    fill.position.set(-90, 120, -70);
    scene.add(fill);

    const camera = new THREE.OrthographicCamera(-400, 400, 400, -400, 1, 4000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minZoom = 0.4;
    controls.maxZoom = 26;
    controls.screenSpacePanning = false;

    const textures = createTextureBank(renderer);
    const grid = new THREE.GridHelper(900, 45, 0x38bdf8, 0x334155);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.45;
    grid.position.y = 0.05;
    scene.add(grid);

    const resetView = () => {
      camera.position.set(0, 900, 0.001);
      camera.up.set(0, 0, -1);
      controls.target.set(0, 0, 0);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      controls.update();
    };
    resetView();

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      const half = 420;
      const aspect = w / Math.max(1, h);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
    };
    onResize();
    window.addEventListener('resize', onResize);

    let last = performance.now();
    let accum = 0;
    let frames = 0;
    let statsTimer = 0;
    let frameId = 0;
    const loop = () => {
      frameId = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = now - last;
      last = now;
      accum += dt;
      frames++;
      controls.update();
      renderer.render(scene, camera);
      statsTimer += dt;
      if (statsTimer > 400 && statsRef.current) {
        statsTimer = 0;
        const info = renderer.info.render;
        const fps = frames / (accum / 1000);
        accum = 0;
        frames = 0;
        statsRef.current.textContent = `${fps.toFixed(0)} FPS · ${info.calls} draw calls · ${(info.triangles / 1000).toFixed(1)}k triángulos`;
      }
    };
    loop();

    stateRef.current = { renderer, scene, camera, controls, textures, grid, resetView };
    setReady(true);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      stateRef.current = null;
    };
  }, []);

  // Construcción del mapa seleccionado
  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;

    const arena = new ArenaWorld(state.scene, state.textures, false, mapId);
    arenaRef.current = arena;

    const bounds = arena.arenaBounds;
    const gridSize = Math.max(120, bounds * 2 + 40);
    state.grid.scale.setScalar(gridSize / 900);
    state.resetView();

    return () => {
      arenaRef.current = null;
      state.scene.remove(arena.group);
      arena.group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
      });
    };
  }, [mapId, ready]);

  useEffect(() => {
    if (stateRef.current) stateRef.current.grid.visible = showGrid;
  }, [showGrid]);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0b1220' }}>
      <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />

      <div style={{ position: 'absolute', top: 14, left: 14, display: 'grid', gap: 8, ...panelStyle }}>
        <strong style={{ letterSpacing: 1 }}>VISUALIZADOR DE MAPA · 2D CENITAL</strong>
        <label style={{ display: 'grid', gap: 4 }}>
          Mapa
          <select
            value={mapId}
            onChange={(e) => setMapId(e.target.value as MapId)}
            style={{ background: '#111c2b', color: '#e2e8f0', border: '1px solid #334155', padding: '4px 6px' }}
          >
            {MAP_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
          Cuadrícula 20 m
        </label>
        <button
          type="button"
          onClick={() => stateRef.current?.resetView()}
          style={{ background: '#1d4ed8', color: '#fff', border: 0, padding: '6px 8px', cursor: 'pointer' }}
        >
          Reset vista
        </button>
        <span ref={statsRef} style={{ color: '#7dd3fc' }}>
          cargando…
        </span>
      </div>

      <div style={{ position: 'absolute', bottom: 14, left: 14, ...panelStyle }}>
        Arrastrar = mover · Rueda = zoom · Botón derecho = inclinar
      </div>

      {!ready && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#94a3b8' }}>
          Cargando mapa…
        </div>
      )}
    </div>
  );
}

