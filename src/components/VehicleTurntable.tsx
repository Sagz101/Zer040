import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BoostFxId, Language, LiveryId, PlateStyleId, PlayerCarId } from '../types/game';
import {
  applyCarCosmetics,
  createPlayerCar,
  PlayerCarRig,
  SHARED_VEHICLE_MATERIALS,
} from '../game/models';
import { COSMETIC_LIVERIES, getPlayerCarSpec } from '../game/progressionData';
import {
  createProceduralTextures,
  disposeProceduralTextures,
  ProceduralTextureSet,
} from '../game/textures';

interface VehicleTurntableProps {
  carId: PlayerCarId;
  livery: LiveryId;
  boostFx: BoostFxId;
  plateStyle: PlateStyleId;
  language?: Language;
  className?: string;
}

export function VehicleTurntable({
  carId,
  livery,
  boostFx,
  plateStyle,
  language = 'en',
  className = '',
}: VehicleTurntableProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<PlayerCarRig | null>(null);
  const yawRef = useRef<number>(0.62);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const [webglReady, setWebglReady] = useState(false);

  const carSpec = getPlayerCarSpec(carId);
  const liverySpec = COSMETIC_LIVERIES.find((item) => item.id === livery) ?? COSMETIC_LIVERIES[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    let renderer: THREE.WebGLRenderer | null = null;
    let textures: ProceduralTextureSet | null = null;
    let rafId = 0;
    let cancelled = false;
    const scene = new THREE.Scene();

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = Math.max(240, canvas.clientWidth || 380);
    const height = Math.max(160, canvas.clientHeight || 200);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene.background = new THREE.Color(0x080f14);
    scene.fog = new THREE.Fog(0x080f14, 10, 24);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 40);
    camera.position.set(0, 1.85, 5.4);
    camera.lookAt(0, 0.62, 0);

    // Warm sunset orange key light + Lake Malawi teal rim light
    const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x0b1215, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffc46b, 2.5);
    keyLight.position.set(4.5, 5.2, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x0d9488, 1.75);
    rimLight.position.set(-4.8, 3.2, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfef3c7, 0.95);
    fillLight.position.set(0.5, 2.4, 5.0);
    scene.add(fillLight);

    // Subtle dark tarmac plinth + sunset ring accent
    const plinthGeo = new THREE.CylinderGeometry(2.85, 3.05, 0.14, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x131d22,
      roughness: 0.72,
      metalness: 0.22,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.07;
    plinth.receiveShadow = true;
    scene.add(plinth);

    // Low-gloss studio floor gives the turntable a grounded, premium showroom finish.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x080f14, roughness: 0.48, metalness: 0.24 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.145;
    floor.receiveShadow = true;
    scene.add(floor);

    const ringGeo = new THREE.RingGeometry(2.74, 2.81, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf2b544,
      transparent: true,
      opacity: 0.72,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.004;
    scene.add(ring);

    // Showroom bay recessed LED floor strips flanking the plinth
    const stripGeo = new THREE.PlaneGeometry(0.11, 5.8);
    stripGeo.rotateX(-Math.PI / 2);
    const stripMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.85,
    });
    const stripL = new THREE.Mesh(stripGeo, stripMat);
    stripL.position.set(-1.95, -0.135, 0);
    const stripR = new THREE.Mesh(stripGeo, stripMat);
    stripR.position.set(1.95, -0.135, 0);
    const stripRearGeo = new THREE.PlaneGeometry(3.9, 0.11);
    stripRearGeo.rotateX(-Math.PI / 2);
    const stripRear = new THREE.Mesh(stripRearGeo, stripMat);
    stripRear.position.set(0, -0.135, -2.9);
    scene.add(stripL, stripR, stripRear);

    textures = createProceduralTextures(renderer);
    const carRig = createPlayerCar(textures, carSpec.defaultHex, false);
    const scaleFactor = Math.max(0.76, Math.min(1.06, 4.72 / Math.max(3.8, carSpec.targetHorizM)));
    carRig.root.scale.setScalar(scaleFactor);
    carRig.root.rotation.y = yawRef.current;
    applyCarCosmetics(carRig, livery, boostFx, plateStyle);
    carRig.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    scene.add(carRig.root);
    rigRef.current = carRig;
    setWebglReady(true);

    let lastTs = performance.now();
    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, (now - lastTs) * 0.001);
      lastTs = now;
      if (!draggingRef.current.active) {
        yawRef.current += dt * 0.38;
      }
      if (rigRef.current) {
        rigRef.current.root.rotation.y = yawRef.current;
      }
      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const handleResize = () => {
      if (!canvas || !renderer) return;
      const w = Math.max(240, canvas.clientWidth || 380);
      const h = Math.max(160, canvas.clientHeight || 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
    };
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', handleResize);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      rigRef.current = null;
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.geometry && !mesh.userData.sharedGeo) {
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (mat && !SHARED_VEHICLE_MATERIALS.has(mat)) {
            mat.dispose();
          }
        }
      });
      if (textures) {
        disposeProceduralTextures(textures);
      }
      renderer?.dispose();
    };
  }, [carId, carSpec.defaultHex, carSpec.targetHorizM, boostFx, livery, plateStyle]);

  useEffect(() => {
    if (!rigRef.current) return;
    applyCarCosmetics(rigRef.current, livery, boostFx, plateStyle);
  }, [livery, boostFx, plateStyle]);

  return (
    <div
      data-testid="vehicle-turntable"
      className={`relative overflow-hidden rounded-xl border border-amber-400/25 bg-[#0b1215] h-44 sm:h-52 select-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          draggingRef.current = { active: true, lastX: e.clientX };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current.active) return;
          const dx = e.clientX - draggingRef.current.lastX;
          draggingRef.current.lastX = e.clientX;
          yawRef.current += dx * 0.014;
        }}
        onPointerUp={() => {
          draggingRef.current.active = false;
        }}
        onPointerCancel={() => {
          draggingRef.current.active = false;
        }}
        className={`w-full h-full block cursor-grab active:cursor-grabbing ${webglReady ? 'opacity-100' : 'opacity-0'}`}
      />

      {!webglReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#132026] via-[#0b1215] to-[#080d10] px-4 text-center">
          <div className="flex items-center gap-2">
            <span
              className="w-4 h-4 rounded-sm border border-white/30"
              style={{ backgroundColor: liverySpec.previewHex }}
            />
            <span className="font-display text-sm font-bold text-amber-300 tracking-wide">
              {language === 'en' ? carSpec.nameEn : carSpec.nameNy}
            </span>
          </div>
          <p className="text-[11px] text-stone-300 max-w-xs">
            {language === 'en'
              ? (carSpec.handlingIdentityEn ?? carSpec.classEn)
              : (carSpec.handlingIdentityNy ?? carSpec.classNy)}
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <div className="rounded bg-[#0b1215]/85 border border-white/10 px-2.5 py-1">
          <div className="font-display text-xs font-bold text-amber-300 truncate">
            {language === 'en' ? carSpec.nameEn : carSpec.nameNy}
          </div>
          <div className="text-[10px] text-stone-400 truncate">
            {language === 'en' ? carSpec.classEn : carSpec.classNy}
          </div>
        </div>
        <span className="rounded bg-[#0b1215]/85 border border-teal-400/25 px-2 py-0.5 font-mono-tabular text-[10px] text-teal-300">
          {language === 'en' ? 'Drag to Rotate' : 'Tembenuzani'}
        </span>
      </div>
    </div>
  );
}
