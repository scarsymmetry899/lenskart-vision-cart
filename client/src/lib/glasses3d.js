import * as THREE from 'three';

const COLOR_HEX = {
  Black: '#1c1c1c',
  Tortoise: '#7a4328',
  Gunmetal: '#6b7280',
  Gold: '#c6a15b',
  Navy: '#1e293b',
  Crystal: '#dbeafe',
  'Rose Gold': '#c0848c',
  Olive: '#556b2f',
  Burgundy: '#7f1d1d',
  Transparent: '#d7f3f6',
  'Jet Black': '#141414',
  'Matte Black': '#262626',
  'Dark Night': '#0f172a',
};

export function frameColorHex(name) {
  const key = String(name || '');
  return COLOR_HEX[key] || COLOR_HEX[key.replace(/\b\w/g, (c) => c.toUpperCase())] || '#1c1c1c';
}

function materialFor(product) {
  const color = new THREE.Color(frameColorHex(product.frame_color));
  const mat = String(product.frame_material || '').toLowerCase();
  const finish = String(product.frame_color || '').toLowerCase();
  const metal = /titanium|stainless|metal|steel/.test(mat) || /gunmetal|gold|rose gold/.test(finish);
  const translucent = /crystal|transparent|pastel/.test(finish);
  if (metal) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.95,
      roughness: 0.22,
      clearcoat: 0.45,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.2,
    });
  }
  if (translucent) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.04,
      roughness: 0.12,
      transmission: 0.55,
      thickness: 0.55,
      transparent: true,
      opacity: 0.9,
      clearcoat: 1,
      ior: 1.46,
    });
  }
  const tortoise = /tortoise|havana/.test(finish);
  return new THREE.MeshPhysicalMaterial({
    color: tortoise ? new THREE.Color('#8a4b2f') : color,
    metalness: 0.06,
    roughness: tortoise ? 0.34 : 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    sheen: tortoise ? 0.4 : 0.15,
    sheenColor: tortoise ? new THREE.Color('#d6a15c') : color,
  });
}

function metalMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: '#d6dbe3',
    metalness: 1,
    roughness: 0.18,
    clearcoat: 0.4,
  });
}

function lensMaterial(tint = 'clear') {
  if (tint === 'polarised' || tint === 'sun') {
    return new THREE.MeshPhysicalMaterial({
      color: '#3a3128',
      metalness: 0.05,
      roughness: 0.06,
      transmission: 0.28,
      thickness: 0.4,
      transparent: true,
      opacity: 0.78,
      ior: 1.5,
      clearcoat: 1,
      reflectivity: 0.55,
      attenuationColor: new THREE.Color('#5b4634'),
      attenuationDistance: 0.8,
    });
  }
  const icy = tint === 'blue-cut';
  return new THREE.MeshPhysicalMaterial({
    color: icy ? '#e8f7ff' : '#ffffff',
    metalness: 0,
    roughness: 0.02,
    transmission: 1,
    thickness: 0.18,
    transparent: true,
    opacity: 1,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    reflectivity: 0.9,
    depthWrite: false,
  });
}

function lensShape(shape, w, h) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const kind = String(shape || 'Rectangle');
  if (kind === 'Round') {
    s.absarc(0, 0, Math.max(hw, hh * 0.92), 0, Math.PI * 2);
  } else if (kind === 'Oval') {
    s.absellipse(0, 0, hw, hh, 0, Math.PI * 2);
  } else if (kind === 'Cat Eye') {
    s.moveTo(-hw * 0.98, -hh * 0.02);
    s.quadraticCurveTo(-hw * 0.1, hh * 1.42, hw * 1.08, hh * 0.78);
    s.quadraticCurveTo(hw * 1.16, -hh * 0.02, hw * 0.22, -hh * 1.02);
    s.quadraticCurveTo(-hw * 0.5, -hh * 1.12, -hw * 0.98, -hh * 0.02);
  } else if (kind === 'Aviator') {
    s.moveTo(-hw * 0.92, hh * 0.62);
    s.quadraticCurveTo(0, hh * 1.02, hw * 0.95, hh * 0.42);
    s.quadraticCurveTo(hw * 1.08, -hh * 0.28, hw * 0.12, -hh * 1.05);
    s.quadraticCurveTo(-hw * 0.78, -hh * 0.92, -hw * 0.92, hh * 0.62);
  } else if (kind === 'Geometric') {
    s.moveTo(-hw * 0.72, hh);
    s.lineTo(hw * 0.72, hh);
    s.lineTo(hw, 0);
    s.lineTo(hw * 0.72, -hh);
    s.lineTo(-hw * 0.72, -hh);
    s.lineTo(-hw, 0);
    s.closePath();
  } else if (kind === 'Clubmaster' || kind === 'Wayfarer' || kind === 'Square') {
    const r = kind === 'Square' ? 0.18 : 0.28;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw * 1.02, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  } else {
    const r = Math.min(hw, hh) * 0.32;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  }
  return s;
}

function rimGeometry(shapeName, w, h, thickness) {
  const outer = lensShape(shapeName, w + thickness, h + thickness);
  const hole = lensShape(shapeName, Math.max(0.4, w - thickness * 0.35), Math.max(0.4, h - thickness * 0.35));
  outer.holes.push(hole);
  return new THREE.ExtrudeGeometry(outer, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 28,
  });
}

function curvedTemple(length, material) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, 0),
    new THREE.Vector3(0.02, 0.02, -length * 0.45),
    new THREE.Vector3(0.01, -0.08, -length * 0.82),
    new THREE.Vector3(0, -0.28, -length),
  ]);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.085, 10, false), material);
}

export function buildGlasses(product = {}, lensTint = 'clear') {
  const group = new THREE.Group();
  const lensW = Math.max(4.2, Number(product.lens_width_mm || 52) / 10);
  const shapeName = String(product.frame_shape || 'Rectangle');
  const lensH = shapeName === 'Round' ? lensW * 0.98 : shapeName === 'Aviator' ? lensW * 0.82 : lensW * 0.72;
  const bridge = Math.max(1.2, Number(product.bridge_mm || 18) / 10);
  const temple = Math.max(10, Number(product.temple_length_mm || 140) / 10);
  const rim = String(product.rim_type || 'Full Rim');
  const frameMat = materialFor(product);
  const metal = metalMaterial();
  const glassMat = lensMaterial(lensTint);
  const cx = lensW / 2 + bridge / 2;
  const rimless = rim === 'Rimless';

  const makeEye = (side) => {
    const eye = new THREE.Group();
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(lensShape(shapeName, lensW, lensH), 32), glassMat);
    lens.position.z = 0.06;
    eye.add(lens);

    if (rimless) {
      const edge = new THREE.Mesh(rimGeometry(shapeName, lensW, lensH, 0.1), metal);
      edge.position.z = -0.04;
      eye.add(edge);
    }

    if (!rimless) {
      const rimMesh = new THREE.Mesh(
        rimGeometry(shapeName, lensW, lensH, rim === 'Half Rim' ? 0.28 : 0.46),
        frameMat,
      );
      rimMesh.position.z = -0.12;
      if (rim === 'Half Rim') {
        rimMesh.material = frameMat.clone();
        rimMesh.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.04)];
      }
      eye.add(rimMesh);
    }

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 12), metal);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * (lensW / 2 + 0.12), 0.1, 0.02);
    eye.add(hinge);

    const templeMesh = curvedTemple(temple, rimless ? metal : frameMat);
    templeMesh.position.set(side * (lensW / 2 + 0.16), 0.08, -0.05);
    templeMesh.scale.x = side;
    eye.add(templeMesh);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), rimless ? metal : frameMat);
    tip.position.set(side * (lensW / 2 + 0.16), -0.28, -temple);
    eye.add(tip);

    eye.position.x = side * cx;
    return eye;
  };

  group.add(makeEye(-1));
  group.add(makeEye(1));

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-bridge * 0.55, lensH * 0.08, 0.04),
    new THREE.Vector3(0, lensH * 0.28, 0.1),
    new THREE.Vector3(bridge * 0.55, lensH * 0.08, 0.04),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 16, rimless ? 0.055 : 0.09, 10, false), rimless ? metal : frameMat));

  if (shapeName === 'Aviator') {
    const top = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-bridge * 0.7, lensH * 0.38, 0.05),
      new THREE.Vector3(0, lensH * 0.5, 0.08),
      new THREE.Vector3(bridge * 0.7, lensH * 0.38, 0.05),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(top, 14, 0.05, 8, false), metal));
  }

  const padMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    transmission: 0.7,
    thickness: 0.2,
    roughness: 0.15,
    transparent: true,
    opacity: 0.7,
  });
  [-1, 1].forEach((side) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), padMat);
    pad.scale.set(0.7, 1.15, 0.45);
    pad.position.set(side * 0.28, -0.02, 0.16);
    group.add(pad);
  });

  return { group, frameMat, glassMat };
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

export function applyStudioEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  return import('three/examples/jsm/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => {
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();
    return env;
  }).catch(() => null);
}
