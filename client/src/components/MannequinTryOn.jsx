import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { applyStudioEnvironment, buildGlasses, webglAvailable } from '../lib/glasses3d';

export default function MannequinTryOn({ product, face, lensTint = 'clear' }) {
  const mountRef = useRef(null);
  const [fallback, setFallback] = useState(!webglAvailable());

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || fallback) return undefined;
    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 420;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101624');
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 16);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setFallback(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);
    applyStudioEnvironment(renderer, scene);

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const key = new THREE.DirectionalLight(0xfff4e8, 1.8);
    key.position.set(4, 6, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ad7ff, 1.1);
    rim.position.set(-5, 3, -6);
    scene.add(rim);

    const head = new THREE.Group();
    const skin = new THREE.MeshPhysicalMaterial({
      color: '#e8c2a8',
      roughness: 0.48,
      clearcoat: 0.2,
      sheen: 0.3,
    });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(2.15, 32, 24), skin);
    skull.scale.set(0.92, 1.12, 0.95);
    head.add(skull);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 18), skin);
    jaw.position.set(0, -1.15, 0.35);
    jaw.scale.set(0.95, 0.7, 0.8);
    head.add(jaw);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.3, 16), skin);
    neck.position.set(0, -2.5, -0.1);
    head.add(neck);
    scene.add(head);

    if (product) {
      const { group } = buildGlasses(product, lensTint);
      group.scale.setScalar(0.42);
      group.position.set(0, 0.28, 1.85);
      head.add(group);
    }

    let dragging = false;
    let lastX = 0;
    let rotY = 0.15;
    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf;
    const tick = () => {
      head.rotation.y = rotY;
      renderer.render(scene, camera);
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
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, [product?.product_id, lensTint, fallback, face?.face_width_mm]);

  if (fallback) {
    return <div className="flex h-full items-center justify-center text-white/70">3D preview unavailable</div>;
  }

  return <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />;
}
