import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CharacterRig } from '../game/characterRig';
import { createTextureBank, TextureBank } from '../game/textures';
import { CosmeticLoadout } from '../game/types';

interface CharacterPreviewProps {
  cosmetics: CosmeticLoadout;
  team: 'ct' | 't';
  className?: string;
}

/**
 * Visor 3D del personaje con su skin actual. Reutiliza el mismo CharacterRig
 * del juego, así que lo que se ve aquí es exactamente lo que ven los demás.
 */
export function CharacterPreview({ cosmetics, team, className }: CharacterPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const texturesRef = useRef<TextureBank | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const spinRef = useRef(0);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  // Montaje del renderer, cámara e iluminación (una sola vez)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 320, mount.clientHeight || 380);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 1.45, 3.6);
    camera.lookAt(0, 1.1, 0);

    scene.add(new THREE.HemisphereLight(0x9dd7ff, 0x14181f, 1.15));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(2.4, 4.2, 3.2);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x38bdf8, 2.2, 12);
    rimLight.position.set(-2.4, 2.2, -1.8);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xf59e0b, 1.1, 10);
    fillLight.position.set(2.2, 1.4, -2.2);
    scene.add(fillLight);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.06, 48),
      new THREE.MeshStandardMaterial({ color: 0x121821, metalness: 0.5, roughness: 0.55 })
    );
    floor.position.y = -0.03;
    floor.receiveShadow = true;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.012, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    texturesRef.current = createTextureBank(renderer);
    rendererRef.current = renderer;
    sceneRef.current = scene;

    const resize = () => {
      const width = mount.clientWidth || 320;
      const height = mount.clientHeight || 380;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let frame = 0;
    let lastFrameAt = performance.now();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const rig = rigRef.current;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastFrameAt) / 1000, 0.05);
      lastFrameAt = nowMs;
      if (rig) {
        // Pose de reposo real (antes se quedaba en la pose de construcción)
        rig.updateAnimation(dt, 'idle', 0, 0);
        if (!dragRef.current.active) {
          spinRef.current += 0.35 * 0.016;
        }
        rig.group.rotation.y = spinRef.current;
      }
      renderer.render(scene, camera);
    };
    animate();

    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = { active: true, lastX: e.clientX };
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      spinRef.current += (e.clientX - dragRef.current.lastX) * 0.012;
      dragRef.current.lastX = e.clientX;
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      rigRef.current?.dispose();
      rigRef.current = null;
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  // Reconstruye el personaje cuando cambia el bando
  useEffect(() => {
    const scene = sceneRef.current;
    const textures = texturesRef.current;
    if (!scene || !textures) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.group);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    const rig = new CharacterRig(0, 'trooper', team, textures, true, cosmetics);
    rig.group.position.set(0, 0, 0);
    rig.group.rotation.y = spinRef.current;
    // Escaparate: sin arma en las manos ni colgada, solo el personaje
    rig.setPreviewMode(true);
    rig.setCosmetics(cosmetics);
    scene.add(rig.group);
    rigRef.current = rig;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team]);

  // Cambios de skin en caliente (incluye quitar/poner el chaleco)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.setCosmetics(cosmetics);
    rig.setVestVisible(cosmetics.vest !== false);
  }, [cosmetics]);

  return (
    <div
      ref={mountRef}
      className={className ?? 'w-full h-full'}
      style={{ touchAction: 'none', cursor: 'grab' }}
    />
  );
}
