import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildGlasses, webglAvailable } from '../lib/glasses3d';

export default function Frame3DViewer({ product, face, lensTint = 'clear' }) {
  const mountRef = useRef(null);
  const [showDims, setShowDims] = useState(true);
  const [pins, setPins] = useState([]);
  const [fallback, setFallback] = useState(!webglAvailable());

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !product || fallback) return undefined;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 420;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070B24');
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 24);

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
    renderer.toneMappingExposure = 1.25;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(5, 7, 9);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xdbeafe, 1.1);
    fill.position.set(-4, 2, 6);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.8);
    rim.position.set(-6, 3, -7);
    scene.add(rim);
    const point = new THREE.PointLight(0x9be7ee, 2.2, 36);
    point.position.set(0, 3, 8);
    scene.add(point);
    const spot = new THREE.SpotLight(0xffffff, 2.6, 48, Math.PI / 5, 0.45);
    spot.position.set(0, 8, 10);
    spot.target.position.set(0, 0, 0);
    scene.add(spot);
    scene.add(spot.target);

    const backdrop = new THREE.Mesh(
      new THREE.CircleGeometry(9, 48),
      new THREE.MeshBasicMaterial({ color: '#1b2758' }),
    );
    backdrop.position.z = -6;
    scene.add(backdrop);

    const { group, anchors } = buildGlasses(product, lensTint);
    group.scale.setScalar(0.92);
    scene.add(group);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 48),
      new THREE.MeshPhysicalMaterial({ color: '#0f1738', roughness: 0.8, metalness: 0.1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.2;
    scene.add(floor);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let rotY = 0.35;
    let rotX = 0.12;
    let auto = true;

    const onDown = (e) => {
      dragging = true;
      auto = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.01;
      rotX += (e.clientY - lastY) * 0.008;
      rotX = Math.max(-0.7, Math.min(0.7, rotX));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const project = (vec) => {
      const p = vec.clone().applyMatrix4(group.matrixWorld).project(camera);
      return {
        x: (p.x * 0.5 + 0.5) * width,
        y: (-p.y * 0.5 + 0.5) * height,
      };
    };

    let raf;
    let frame = 0;
    const tick = () => {
      frame += 1;
      if (auto) rotY += 0.006;
      group.rotation.y = rotY;
      group.rotation.x = rotX;
      group.updateMatrixWorld();
      renderer.render(scene, camera);
      if (showDims && frame % 4 === 0) {
        const delta = face && product.frame_width_mm
          ? product.frame_width_mm - face.face_width_mm
          : null;
        setPins([
          { id: 'lens', label: `Lens ${product.lens_width_mm} mm`, ...project(anchors.lens) },
          { id: 'bridge', label: `Bridge ${product.bridge_mm} mm`, ...project(anchors.bridge) },
          { id: 'temple', label: `Temple ${product.temple_length_mm} mm`, ...project(anchors.temple) },
          {
            id: 'fit',
            label: delta == null ? `${product.frame_width_mm} mm width` : `Fit ${delta > 0 ? '+' : ''}${delta} mm`,
            ...project(anchors.fit),
          },
        ]);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      const w = mount.clientWidth || width;
      const h = mount.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    };
  }, [product?.product_id, face?.face_width_mm, lensTint, showDims, fallback]);

  if (!product) {
    return (
      <div className="flex h-full min-h-[280px] items-center justify-center bg-obsidian text-white/70">
        Select a frame to open the 3D studio
      </div>
    );
  }

  if (fallback) {
    return (
      <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-obsidian p-6 text-white">
        <img src={product.image_url} alt={product.product_name} className="h-40 object-contain" />
        <p className="mt-3 text-sm text-white/70">WebGL unavailable · showing studio fallback</p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[280px] overflow-hidden bg-obsidian">
      <div ref={mountRef} className="h-full min-h-[280px] w-full cursor-grab active:cursor-grabbing" />
      {showDims && pins.map((pin) => (
        <div
          key={pin.id}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-white/10 px-2 py-1 font-mono text-[10px] text-white backdrop-blur"
          style={{ left: pin.x, top: pin.y }}
        >
          {pin.label}
        </div>
      ))}
      <button
        type="button"
        onClick={() => setShowDims((v) => !v)}
        className="absolute bottom-3 right-3 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white backdrop-blur"
      >
        {showDims ? 'Hide dimensions' : 'Show dimensions'}
      </button>
    </div>
  );
}
