import * as THREE from 'three';

const COLOR_HEX = {
  Black: '#1a1a1a',
  Tortoise: '#8a4b2f',
  Gunmetal: '#5b6470',
  Gold: '#c6a15b',
  Navy: '#14213d',
  Crystal: '#dbeafe',
  'Rose Gold': '#b76e79',
  Olive: '#556b2f',
  Burgundy: '#7f1d1d',
  Transparent: '#c7f0f5',
  'Jet Black': '#111111',
  'Matte Black': '#222222',
  'Dark Night': '#0f172a',
};

export function frameColorHex(name) {
  return COLOR_HEX[name] || COLOR_HEX[String(name || '').replace(/\b\w/g, (c) => c.toUpperCase())] || '#1a1a1a';
}

function materialFor(product) {
  const color = new THREE.Color(frameColorHex(product.frame_color));
  const mat = String(product.frame_material || '').toLowerCase();
  const translucent = /crystal|transparent|pastel/.test(String(product.frame_color || '').toLowerCase())
    || /tr90/.test(mat);
  if (/titanium|stainless|metal|steel/.test(mat)) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.92,
      roughness: 0.28,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
  }
  if (translucent) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.05,
      roughness: 0.18,
      transmission: 0.45,
      thickness: 0.4,
      transparent: true,
      opacity: 0.88,
      clearcoat: 0.8,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.08,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
}

function lensMaterial(tint = 'clear') {
  const colors = {
    clear: '#d7f6f8',
    'blue-cut': '#cfe8ff',
    polarised: '#9aa7b2',
    sun: '#6b7280',
  };
  return new THREE.MeshPhysicalMaterial({
    color: colors[tint] || colors.clear,
    metalness: 0,
    roughness: 0.04,
    transmission: tint === 'polarised' || tint === 'sun' ? 0.35 : 0.86,
    thickness: 0.35,
    transparent: true,
    opacity: 0.72,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    reflectivity: 0.6,
  });
}

function lensShape(shape, w, h) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const kind = String(shape || 'Rectangle');
  if (kind === 'Round') {
    s.absellipse(0, 0, hw, hw * 0.96, 0, Math.PI * 2);
  } else if (kind === 'Oval') {
    s.absellipse(0, 0, hw, hh, 0, Math.PI * 2);
  } else if (kind === 'Cat Eye') {
    s.moveTo(-hw, -hh * 0.15);
    s.quadraticCurveTo(-hw * 0.2, hh * 1.15, hw * 0.95, hh * 0.55);
    s.quadraticCurveTo(hw * 1.05, -hh * 0.1, hw * 0.35, -hh);
    s.quadraticCurveTo(-hw * 0.4, -hh * 1.05, -hw, -hh * 0.15);
  } else if (kind === 'Aviator') {
    s.moveTo(-hw * 0.85, hh * 0.55);
    s.quadraticCurveTo(0, hh * 0.95, hw * 0.9, hh * 0.35);
    s.quadraticCurveTo(hw * 1.05, -hh * 0.35, hw * 0.15, -hh);
    s.quadraticCurveTo(-hw * 0.7, -hh * 0.85, -hw * 0.85, hh * 0.55);
  } else if (kind === 'Geometric') {
    s.moveTo(-hw * 0.7, hh);
    s.lineTo(hw * 0.7, hh);
    s.lineTo(hw, 0);
    s.lineTo(hw * 0.7, -hh);
    s.lineTo(-hw * 0.7, -hh);
    s.lineTo(-hw, 0);
    s.closePath();
  } else if (kind === 'Clubmaster' || kind === 'Wayfarer') {
    s.moveTo(-hw, hh * 0.55);
    s.lineTo(hw, hh * 0.7);
    s.lineTo(hw * 0.92, -hh);
    s.lineTo(-hw * 0.92, -hh);
    s.closePath();
  } else if (kind === 'Square') {
    s.moveTo(-hw, -hh);
    s.lineTo(hw, -hh);
    s.lineTo(hw, hh);
    s.lineTo(-hw, hh);
    s.closePath();
  } else {
    const r = Math.min(hw, hh) * 0.28;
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

function rimFromShape(shape, depth, bevel) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 24,
  });
}

export function buildGlasses(product = {}, lensTint = 'clear') {
  const group = new THREE.Group();
  const lensW = Math.max(4.2, Number(product.lens_width_mm || 52) / 10);
  const lensH = product.frame_shape === 'Round' ? lensW * 0.96 : lensW * 0.74;
  const bridge = Math.max(1.2, Number(product.bridge_mm || 18) / 10);
  const temple = Math.max(10, Number(product.temple_length_mm || 140) / 10);
  const rim = String(product.rim_type || 'Full Rim');
  const frameMat = materialFor(product);
  const glassMat = lensMaterial(lensTint);
  const shape = lensShape(product.frame_shape, lensW, lensH);
  const cx = lensW / 2 + bridge / 2;

  const makeEye = (side) => {
    const eye = new THREE.Group();
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), glassMat);
    lens.position.z = 0.04;
    eye.add(lens);

    if (rim !== 'Rimless') {
      const outer = lensShape(product.frame_shape, lensW + 0.38, lensH + 0.38);
      const hole = lensShape(product.frame_shape, lensW - 0.08, lensH - 0.08);
      outer.holes.push(hole);
      const rimMesh = new THREE.Mesh(rimFromShape(outer, rim === 'Half Rim' ? 0.16 : 0.28, 0.04), frameMat);
      rimMesh.position.z = -0.08;
      if (rim === 'Half Rim') {
        rimMesh.scale.y = 0.55;
        rimMesh.position.y = lensH * 0.22;
      }
      eye.add(rimMesh);
    } else {
      const edge = new THREE.Mesh(
        new THREE.ExtrudeGeometry(lensShape(product.frame_shape, lensW + 0.08, lensH + 0.08), {
          depth: 0.05, bevelEnabled: false, curveSegments: 20,
        }),
        frameMat,
      );
      edge.position.z = -0.02;
      eye.add(edge);
    }

    const templeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, temple, 10),
      frameMat,
    );
    templeMesh.rotation.x = Math.PI / 2;
    templeMesh.position.set(side * (lensW / 2 + 0.15), 0.05, -temple / 2);
    eye.add(templeMesh);
    eye.position.x = side * cx;
    return eye;
  };

  group.add(makeEye(-1));
  group.add(makeEye(1));

  const bridgeMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, bridge + 0.3, 10),
    frameMat,
  );
  bridgeMesh.rotation.z = Math.PI / 2;
  bridgeMesh.position.set(0, lensH * 0.12, 0.02);
  group.add(bridgeMesh);

  const anchors = {
    lens: new THREE.Vector3(-cx, lensH * 0.55, 0.2),
    bridge: new THREE.Vector3(0, lensH * 0.35, 0.25),
    temple: new THREE.Vector3(cx + 0.2, 0.1, -temple * 0.45),
    fit: new THREE.Vector3(0, -lensH * 0.85, 0.2),
  };

  return { group, anchors, frameMat, glassMat };
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}
