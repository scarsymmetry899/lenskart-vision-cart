import { useEffect, useRef, useState } from 'react';
import { analyzeUploadedPhoto, drawFallbackFace, getLandmarker, measureFace } from '../lib/faceScan';
import MannequinTryOn from './MannequinTryOn';

function colorHex(name) {
  const map = {
    Black: '#1a1a1a', Tortoise: '#8a4b2f', Gunmetal: '#4b5563', Gold: '#c6a15b',
    Navy: '#14213d', Crystal: '#93c5fd', 'Rose Gold': '#b76e79', Olive: '#556b2f',
    Burgundy: '#7f1d1d', Transparent: '#7dd3fc', 'Jet Black': '#111111',
  };
  return map[name] || '#1a1a1a';
}

function drawScanRing(ctx, canvas, face, product, t) {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const radius = 118 + Math.sin(t / 400) * 6;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,194,209,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 16, t / 600, t / 600 + Math.PI * 1.4);
  ctx.stroke();
  ctx.setLineDash([]);
  if (face?.face_width_mm) {
    const left = cx - radius;
    const right = cx + radius;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(left, cy + radius + 18);
    ctx.lineTo(right, cy + radius + 18);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText(`${face.face_width_mm} mm face`, cx - 42, cy + radius + 34);
    if (product?.frame_width_mm) {
      const delta = product.frame_width_mm - face.face_width_mm;
      ctx.fillStyle = Math.abs(delta) <= 5 ? '#34d399' : '#f87171';
      ctx.fillText(`${product.frame_width_mm} mm frame · ${delta > 0 ? '+' : ''}${delta} mm`, cx - 70, cy + radius + 50);
    }
  }
  ctx.restore();
}

function drawFrames(ctx, product, pose, canvas) {
  if (!product || !pose) return;
  const w = canvas.width;
  const h = canvas.height;
  const left = { x: pose.leftEye.x * w, y: pose.leftEye.y * h };
  const right = { x: pose.rightEye.x * w, y: pose.rightEye.y * h };
  const midX = (left.x + right.x) / 2;
  const midY = (left.y + right.y) / 2;
  const eyeDist = Math.hypot(right.x - left.x, right.y - left.y);
  const facePx = (pose.faceWidthNorm || 0.42) * w;
  const scale = product.frame_width_mm && pose.face_width_mm
    ? (product.frame_width_mm / pose.face_width_mm) * facePx
    : eyeDist * 2.15;
  const yaw = pose.yaw || 0;
  const pitch = pose.pitch || 0;
  ctx.save();
  ctx.translate(midX + yaw * 18, midY + pitch * 10);
  ctx.rotate(pose.roll || 0);
  ctx.transform(1 - Math.abs(yaw) * 0.18, pitch * 0.08, yaw * 0.12, 1 - Math.abs(pitch) * 0.08, 0, 0);
  const lensW = scale * 0.38;
  const lensH = product.frame_shape === 'Round' ? lensW : lensW * 0.72;
  const stroke = colorHex(product.frame_color);
  ctx.shadowColor = 'rgba(7,11,36,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  ctx.lineWidth = product.rim_type === 'Rimless' ? 1.6 : 5;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = 'rgba(0,194,209,0.12)';
  const drawLens = (cx) => {
    ctx.beginPath();
    if (product.frame_shape === 'Round' || product.frame_shape === 'Oval') {
      ctx.ellipse(cx, 0, lensW / 2, lensH / 2, 0, 0, Math.PI * 2);
    } else if (product.frame_shape === 'Cat Eye') {
      ctx.moveTo(cx - lensW / 2, 4);
      ctx.quadraticCurveTo(cx, -lensH / 1.4, cx + lensW / 2, -6);
      ctx.quadraticCurveTo(cx + lensW / 3, lensH / 2, cx - lensW / 2, 4);
    } else {
      ctx.roundRect(cx - lensW / 2, -lensH / 2, lensW, lensH, 8);
    }
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - lensW * 0.22, -lensH * 0.18);
    ctx.lineTo(cx - lensW * 0.02, -lensH * 0.28);
    ctx.stroke();
    ctx.restore();
  };
  drawLens(-eyeDist / 2);
  drawLens(eyeDist / 2);
  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.moveTo(-eyeDist / 2 + lensW / 2, 0);
  ctx.lineTo(eyeDist / 2 - lensW / 2, 0);
  ctx.stroke();
  ctx.restore();
}

export default function TryOnStage({
  cameraOn,
  portrait,
  product,
  face,
  uploadedImage,
  onMeasured,
  scanning = false,
  lensTint = 'clear',
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const [status, setStatus] = useState('Preset try-on ready');
  const poseRef = useRef(null);

  const useMannequin = !cameraOn && !uploadedImage;

  useEffect(() => {
    if (useMannequin) return undefined;
    let stream;
    let raf;
    let cancelled = false;

    async function start() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = 720;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');

      if (cameraOn) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
          if (cancelled) return;
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setStatus('Live camera · MediaPipe FaceMesh');
        } catch {
          setStatus('Camera unavailable · canvas fallback');
        }
      }

      let landmarker = null;
      try {
        landmarker = await getLandmarker();
      } catch {
        setStatus((s) => `${s} · FaceLandmarker offline, using canvas fallback`);
      }

      const tick = (now) => {
        if (cancelled) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let pose = poseRef.current;
        if (cameraOn && videoRef.current?.readyState >= 2) {
          ctx.save();
          ctx.scale(-1, 1);
          ctx.drawImage(videoRef.current, -canvas.width, 0, canvas.width, canvas.height);
          ctx.restore();
          if (landmarker) {
            const result = landmarker.detectForVideo(videoRef.current, performance.now());
            const measured = measureFace(result.faceLandmarks?.[0]);
            if (measured) {
              measured.landmarks.leftEye = { x: 1 - measured.landmarks.leftEye.x, y: measured.landmarks.leftEye.y };
              measured.landmarks.rightEye = { x: 1 - measured.landmarks.rightEye.x, y: measured.landmarks.rightEye.y };
              pose = { ...measured.landmarks, face_width_mm: measured.face_width_mm };
              poseRef.current = pose;
              onMeasured?.(measured);
            }
          }
        } else if (uploadedImage && imgRef.current) {
          ctx.drawImage(imgRef.current, 0, 0, canvas.width, canvas.height);
          pose = pose || drawFallbackFace(document.createElement('canvas'), portrait);
        } else {
          const fallback = drawFallbackFace(canvas, portrait);
          pose = { ...fallback, face_width_mm: face?.face_width_mm };
        }
        if (!pose) {
          const fallback = drawFallbackFace(canvas, portrait);
          pose = { ...fallback, face_width_mm: face?.face_width_mm };
        }
        if (scanning || cameraOn) drawScanRing(ctx, canvas, face || pose, product, now || 0);
        drawFrames(ctx, product, pose, canvas);
        raf = requestAnimationFrame(tick);
      };
      tick(0);
    }

    start();
    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraOn, portrait, product, uploadedImage, face?.face_width_mm, scanning, useMannequin]);

  useEffect(() => {
    if (!uploadedImage) return undefined;
    let cancelled = false;
    const img = new Image();
    img.onload = async () => {
      if (cancelled) return;
      imgRef.current = img;
      setStatus('Photo uploaded · analysing face');
      try {
        const measured = await analyzeUploadedPhoto(uploadedImage);
        if (!cancelled && measured) {
          poseRef.current = { ...measured.landmarks, face_width_mm: measured.face_width_mm };
          onMeasured?.(measured);
          setStatus(measured.fallback ? 'Photo uploaded · fallback measurements' : 'Photo uploaded · FaceLandmarker');
        }
      } catch {
        if (!cancelled) setStatus('Photo uploaded · using portrait fallback');
      }
    };
    img.src = uploadedImage;
    return () => {
      cancelled = true;
    };
  }, [uploadedImage]);

  return (
    <div className="relative h-full min-h-[280px] overflow-hidden bg-obsidian">
      {useMannequin ? (
        <MannequinTryOn product={product} face={face} lensTint={lensTint} />
      ) : (
        <>
          <video ref={videoRef} className="hidden" playsInline muted />
          <canvas ref={canvasRef} className="h-full w-full object-cover" />
        </>
      )}
      <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-obsidian">
        {useMannequin ? 'Studio mannequin · drag to turn' : status}
      </div>
    </div>
  );
}
