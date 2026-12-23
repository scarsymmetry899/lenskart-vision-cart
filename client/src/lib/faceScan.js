const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let videoLandmarkerPromise = null;
let imageLandmarkerPromise = null;

async function createLandmarker(runningMode) {
  const vision = await import('@mediapipe/tasks-vision');
  const fileset = await vision.FilesetResolver.forVisionTasks(WASM);
  return vision.FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
    runningMode,
    numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: true,
  });
}

export async function getLandmarker() {
  if (!videoLandmarkerPromise) {
    videoLandmarkerPromise = createLandmarker('VIDEO').catch((err) => {
      videoLandmarkerPromise = null;
      throw err;
    });
  }
  return videoLandmarkerPromise;
}

export async function getImageLandmarker() {
  if (!imageLandmarkerPromise) {
    imageLandmarkerPromise = createLandmarker('IMAGE').catch((err) => {
      imageLandmarkerPromise = null;
      throw err;
    });
  }
  return imageLandmarkerPromise;
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function measureFace(landmarks) {
  if (!landmarks?.length) return null;
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const leftIris = landmarks[468] || landmarks[33];
  const rightIris = landmarks[473] || landmarks[263];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const nose = landmarks[1];
  const jawL = landmarks[172];
  const jawR = landmarks[397];

  const irisPx = Math.max(dist(landmarks[469] || leftIris, landmarks[471] || leftIris), 0.008);
  const mmPerNorm = 11.7 / irisPx;
  const faceWidthMm = Math.round(dist(leftCheek, rightCheek) * mmPerNorm);
  const pdMm = Math.round(dist(leftIris, rightIris) * mmPerNorm);
  const lengthToWidth = dist(forehead, chin) / Math.max(dist(leftCheek, rightCheek), 0.001);
  const jawToForehead = dist(jawL, jawR) / Math.max(dist(landmarks[127], landmarks[356]), 0.001);

  let faceShape = 'Oval';
  if (lengthToWidth >= 1.48) faceShape = 'Oblong';
  else if (jawToForehead < 0.88) faceShape = 'Heart';
  else if (lengthToWidth <= 1.16 && jawToForehead >= 0.96) faceShape = 'Square';
  else if (lengthToWidth <= 1.22) faceShape = 'Round';

  const eyeMid = { x: (leftEye.x + rightEye.x) / 2, y: (leftEye.y + rightEye.y) / 2 };
  const roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const yaw = (nose.x - eyeMid.x) * 2.4;
  const pitch = (nose.y - eyeMid.y - 0.08) * 2.2;

  return {
    face_shape: faceShape,
    face_width_mm: Math.min(155, Math.max(118, faceWidthMm || 135)),
    pd_mm: Math.min(74, Math.max(52, pdMm || 62)),
    length_to_width: lengthToWidth,
    jaw_to_forehead: jawToForehead,
    landmarks: {
      leftEye,
      rightEye,
      nose,
      leftCheek,
      rightCheek,
      eyeMid,
      roll,
      yaw,
      pitch,
      faceWidthNorm: dist(leftCheek, rightCheek),
    },
    source: 'webcam',
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function fallbackMeasureFromImage(img) {
  const canvas = document.createElement('canvas');
  const w = 320;
  const h = Math.round((img.height / Math.max(img.width, 1)) * w) || 320;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let count = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const skin = r > 80 && g > 40 && b > 20 && r > g && r > b && (r - g) > 12;
      if (!skin) continue;
      count += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const facePx = Math.max(40, maxX - minX);
  const faceHeight = Math.max(40, maxY - minY);
  const ratio = faceHeight / facePx;
  let faceShape = 'Oval';
  if (ratio >= 1.48) faceShape = 'Oblong';
  else if (ratio <= 1.16) faceShape = 'Square';
  else if (ratio <= 1.22) faceShape = 'Round';
  const faceWidthMm = Math.min(155, Math.max(118, Math.round(118 + (facePx / w) * 40)));
  return {
    face_shape: faceShape,
    face_width_mm: faceWidthMm,
    pd_mm: Math.round(faceWidthMm * 0.46),
    source: 'upload',
    fallback: true,
    landmarks: {
      leftEye: { x: 0.38, y: 0.42 },
      rightEye: { x: 0.62, y: 0.42 },
      nose: { x: 0.5, y: 0.52 },
      eyeMid: { x: 0.5, y: 0.42 },
    roll: 0,
    yaw: 0,
    pitch: 0,
    faceWidthNorm: facePx / w,
    },
    analyzed_pixels: count,
  };
}

export async function analyzeUploadedPhoto(src) {
  const img = await loadImage(src);
  try {
    const landmarker = await getImageLandmarker();
    const result = landmarker.detect(img);
    const measured = measureFace(result.faceLandmarks?.[0]);
    if (measured) {
      measured.source = 'upload';
      return measured;
    }
  } catch {
    // Fall through to pixel analysis when FaceLandmarker is offline.
  }
  return fallbackMeasureFromImage(img);
}

export function drawFallbackFace(canvas, portrait = 'medium-oval') {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#eef3f8';
  ctx.fillRect(0, 0, w, h);
  const shapes = {
    'wide-square': { rx: 118, ry: 128, jaw: 1 },
    'medium-oval': { rx: 100, ry: 128, jaw: 0.92 },
    'narrow-heart': { rx: 86, ry: 124, jaw: 0.78 },
    oblong: { rx: 92, ry: 146, jaw: 0.9 },
  };
  const s = shapes[portrait] || shapes['medium-oval'];
  ctx.fillStyle = '#f1d2b6';
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + 6, s.rx, s.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000042';
  ctx.beginPath();
  ctx.ellipse(w / 2 - 36, h / 2 - 10, 10, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(w / 2 + 36, h / 2 - 10, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c08457';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2, h / 2 + 8);
  ctx.lineTo(w / 2, h / 2 + 28);
  ctx.stroke();
  return {
    leftEye: { x: 0.5 - 36 / w, y: (h / 2 - 10) / h },
    rightEye: { x: 0.5 + 36 / w, y: (h / 2 - 10) / h },
    nose: { x: 0.5, y: (h / 2 + 18) / h },
    eyeMid: { x: 0.5, y: (h / 2 - 10) / h },
    roll: 0,
    yaw: 0,
    pitch: 0,
    faceWidthNorm: (s.rx * 2) / w,
  };
}
