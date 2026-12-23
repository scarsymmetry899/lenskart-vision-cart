import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { applyStudioEnvironment, buildGlasses, webglAvailable } from '../lib/glasses3d';

export default function Frame3DViewer({
  product,
  lensTint = 'clear',
  onTint,
  fitBadge,
  fitTone = 'pending',
}) {
  const mountRef = useRef(null);
  const resetRef = useRef(null);
  const [showDims, setShowDims] = useState(true);
  const [fallback, setFallback] = useState(!webglAvailable());

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !product || fallback) return undefined;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 420;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.fog = new THREE.Fog('#0b1020', 18, 36);
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);
    camera.position.set(0.2, 0.55, width < 480 ? 20.5 : 16.5);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setFallback(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    mount.appendChild(renderer.domElement);
    applyStudioEnvironment(renderer, scene);

    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.DirectionalLight(0xfff6ea, 2.1);
    key.position.set(6, 8, 7);
    key.castShadow = true;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffd7b0, 0.85);
    fill.position.set(-5, 2, 5);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0x9ad7ff, 1.6);
    rim.position.set(-3, 4, -8);
    scene.add(rim);

    const { group } = buildGlasses(product, lensTint);
    group.scale.setScalar(0.78);
    scene.add(group);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(8, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#151c2c',
        roughness: 0.28,
        metalness: 0.2,
        clearcoat: 0.4,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.4;
    floor.scale.setScalar(0.72);
    floor.receiveShadow = true;
    scene.add(floor);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let rotY = 0.42;
    let rotX = 0.08;
    let auto = true;
    const defaults = { rotY: 0.42, rotX: 0.08 };

    resetRef.current = () => {
      rotY = defaults.rotY;
      rotX = defaults.rotX;
      auto = true;
    };

    const onDown = (e) => {
      dragging = true;
      auto = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.01;
      rotX = Math.max(-0.55, Math.min(0.55, rotX + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf;
    const tick = () => {
      if (auto) rotY += 0.005;
      group.rotation.y = rotY;
      group.rotation.x = rotX;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      const w = mount.clientWidth || width;
      const h = mount.clientHeight || height;
      camera.aspect = w / h;
      camera.position.z = w < 480 ? 20.5 : 16.5;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
    observer?.observe(mount);

    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    };
  }, [product?.product_id, lensTint, fallback]);

  if (!product) {
    return (
      <div className="flex h-full items-center justify-center bg-obsidian text-white/70">
        Loading the 3D studio…
      </div>
    );
  }

  if (fallback) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-obsidian p-6 text-white">
        <img src={product.image_url} alt={product.product_name} className="h-36 object-contain" />
        <p className="mt-3 text-sm text-white/70">WebGL unavailable · showing studio fallback</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-obsidian">
      <div className="relative min-h-0 flex-1">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        {showDims && (
          <div className="pointer-events-none absolute left-3 right-3 top-3 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-center font-mono text-[11px] text-white backdrop-blur">
            Lens {product.lens_width_mm}mm · Bridge {product.bridge_mm}mm · Temple {product.temple_length_mm}mm
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-obsidian px-3 py-3">
        {fitBadge && (
          <span className={`rounded-full px-3 py-2 text-xs font-semibold ${fitTone === 'outside' ? 'bg-amber-100 text-amber-900' : fitTone === 'window' ? 'bg-cyan text-obsidian' : 'bg-emerald-100 text-emerald-800'}`}>{fitBadge}</span>
        )}
        {['clear', 'blue-cut', 'polarised'].map((tint) => (
          <button
            key={tint}
            type="button"
            onClick={() => onTint?.(tint)}
            className={`rounded-full px-3 py-2 text-xs font-semibold ${lensTint === tint ? 'bg-cyan text-obsidian' : 'bg-white/15 text-white'}`}
          >
            {tint === 'blue-cut' ? 'Blue-Cut' : tint === 'polarised' ? 'Polarised' : 'Clear'}
          </button>
        ))}
        <button type="button" onClick={() => setShowDims((v) => !v)} className="rounded-full bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          {showDims ? 'Dimensions' : 'Show specs'}
        </button>
        <button type="button" onClick={() => resetRef.current?.()} className="rounded-full bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          Reset View
        </button>
      </div>
    </div>
  );
}
