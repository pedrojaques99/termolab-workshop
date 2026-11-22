import { ProceduralSubjectId, StudioState } from '../types/studio';

/**
 * Draws sculptural, high-contrast procedural subjects directly onto a 2D canvas
 * so the user immediately has rich experimental forms to test thermal & motion blur shaders.
 */
function drawProceduralSubject(
  ctx: CanvasRenderingContext2D,
  subject: ProceduralSubjectId,
  width: number,
  height: number,
  isDarkBg: boolean,
  timePhase: number
) {
  if (subject === 'none') return;

  const fgCore = isDarkBg ? 'rgba(255,255,255,1)' : 'rgba(6,8,12,1)';
  const fgMid = isDarkBg ? 'rgba(210,220,235,0.72)' : 'rgba(22,30,44,0.78)';
  const fgEdge = isDarkBg ? 'rgba(255,255,255,0)' : 'rgba(6,8,12,0)';

  const cx = width * 0.5;
  const cy = height * 0.5;
  const minDim = Math.min(width, height);
  const breathe = Math.sin(timePhase * Math.PI * 2) * 0.025;

  ctx.save();

  if (subject === 'silhouette_figure') {
    // Expressive editorial portrait silhouette (inspired by Ref 01 & Ref 02)
    ctx.translate(cx, cy);
    ctx.scale(1 + breathe, 1 - breathe * 0.6);

    // Soft outer thermal aura
    const aura = ctx.createRadialGradient(0, -minDim * 0.14, minDim * 0.05, 0, 0, minDim * 0.52);
    aura.addColorStop(0, fgMid);
    aura.addColorStop(0.55, isDarkBg ? 'rgba(180,190,210,0.22)' : 'rgba(25,35,55,0.22)');
    aura.addColorStop(1, fgEdge);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -minDim * 0.02, minDim * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = fgCore;
    ctx.beginPath();
    ctx.ellipse(0, -minDim * 0.24, minDim * 0.155, minDim * 0.195, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Ear & jaw contour
    ctx.beginPath();
    ctx.ellipse(-minDim * 0.145, -minDim * 0.21, minDim * 0.028, minDim * 0.05, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Neck
    ctx.beginPath();
    ctx.moveTo(-minDim * 0.085, -minDim * 0.1);
    ctx.quadraticCurveTo(-minDim * 0.075, minDim * 0.01, -minDim * 0.13, minDim * 0.05);
    ctx.lineTo(minDim * 0.12, minDim * 0.05);
    ctx.quadraticCurveTo(minDim * 0.075, minDim * 0.0, minDim * 0.08, -minDim * 0.1);
    ctx.closePath();
    ctx.fill();

    // Shoulders & torso fading smoothly down
    const torsoGrad = ctx.createLinearGradient(0, minDim * 0.01, 0, height * 0.52);
    torsoGrad.addColorStop(0, fgCore);
    torsoGrad.addColorStop(0.65, fgCore);
    torsoGrad.addColorStop(1, fgEdge);
    ctx.fillStyle = torsoGrad;

    ctx.beginPath();
    ctx.moveTo(-minDim * 0.11, minDim * 0.02);
    ctx.bezierCurveTo(
      -minDim * 0.34,
      minDim * 0.06,
      -minDim * 0.38,
      minDim * 0.2,
      -minDim * 0.36,
      height * 0.52
    );
    ctx.lineTo(minDim * 0.36, height * 0.52);
    ctx.bezierCurveTo(
      minDim * 0.38,
      minDim * 0.2,
      minDim * 0.32,
      minDim * 0.06,
      minDim * 0.11,
      minDim * 0.02
    );
    ctx.closePath();
    ctx.fill();

    // Subtle internal facial depth highlight
    const faceShadow = ctx.createRadialGradient(
      minDim * 0.03,
      -minDim * 0.24,
      minDim * 0.01,
      minDim * 0.01,
      -minDim * 0.24,
      minDim * 0.16
    );
    faceShadow.addColorStop(0, isDarkBg ? 'rgba(120,130,150,0.45)' : 'rgba(85,95,115,0.28)');
    faceShadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = faceShadow;
    ctx.beginPath();
    ctx.ellipse(0, -minDim * 0.24, minDim * 0.15, minDim * 0.19, -0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (subject === 'kinetic_hand') {
    // Sweeping organic gesture / wing-like fingers (inspired by Ref 05)
    ctx.translate(cx, cy + minDim * 0.04);
    ctx.rotate(-0.18 + breathe * 1.4);

    // Palm base
    const palmGrad = ctx.createRadialGradient(
      -minDim * 0.08,
      minDim * 0.14,
      minDim * 0.04,
      -minDim * 0.02,
      minDim * 0.08,
      minDim * 0.42
    );
    palmGrad.addColorStop(0, fgCore);
    palmGrad.addColorStop(0.75, fgMid);
    palmGrad.addColorStop(1, fgEdge);

    ctx.fillStyle = palmGrad;
    ctx.beginPath();
    ctx.ellipse(-minDim * 0.12, minDim * 0.18, minDim * 0.24, minDim * 0.16, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // 5 dynamic reaching finger arcs
    const fingers = [
      { angle: -0.78, len: 0.44, width: 0.046, curve: -0.14, ox: -0.05, oy: 0.04 },
      { angle: -0.54, len: 0.52, width: 0.048, curve: -0.09, ox: 0.0, oy: 0.02 },
      { angle: -0.31, len: 0.56, width: 0.046, curve: -0.05, ox: 0.04, oy: 0.05 },
      { angle: -0.08, len: 0.48, width: 0.042, curve: 0.02, ox: 0.05, oy: 0.09 },
      { angle: 0.22, len: 0.36, width: 0.044, curve: 0.08, ox: 0.0, oy: 0.16 },
    ];

    ctx.lineCap = 'round';
    for (const f of fingers) {
      ctx.save();
      ctx.translate(minDim * f.ox, minDim * f.oy);
      ctx.rotate(f.angle);

      const g = ctx.createLinearGradient(0, 0, minDim * f.len, 0);
      g.addColorStop(0, fgCore);
      g.addColorStop(0.78, fgCore);
      g.addColorStop(1, fgMid);

      ctx.strokeStyle = g;
      ctx.lineWidth = minDim * f.width;
      ctx.beginPath();
      ctx.moveTo(-minDim * 0.08, 0);
      ctx.quadraticCurveTo(minDim * f.len * 0.55, minDim * f.curve, minDim * f.len, minDim * f.curve * 0.4);
      ctx.stroke();

      // Inner specular contour ridge
      ctx.strokeStyle = isDarkBg ? 'rgba(40,45,55,0.45)' : 'rgba(210,225,240,0.35)';
      ctx.lineWidth = minDim * 0.008;
      ctx.beginPath();
      ctx.moveTo(0, -minDim * f.width * 0.22);
      ctx.quadraticCurveTo(
        minDim * f.len * 0.5,
        minDim * f.curve - minDim * 0.01,
        minDim * f.len * 0.85,
        minDim * f.curve * 0.35
      );
      ctx.stroke();

      ctx.restore();
    }
  } else if (subject === 'specimen_form') {
    // Radiographic organic botanical / skeletal specimen (inspired by Ref 04)
    ctx.translate(cx, cy + minDim * 0.04);
    ctx.scale(1 + breathe * 0.8, 1 + breathe * 0.8);

    // Translucent outer body silhouette
    const bodyGrad = ctx.createRadialGradient(0, -minDim * 0.02, minDim * 0.04, 0, 0, minDim * 0.36);
    bodyGrad.addColorStop(0, fgMid);
    bodyGrad.addColorStop(0.65, isDarkBg ? 'rgba(200,220,230,0.32)' : 'rgba(25,55,70,0.32)');
    bodyGrad.addColorStop(1, fgEdge);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, -minDim * 0.02, minDim * 0.16, minDim * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central spine vertebrae
    ctx.fillStyle = fgCore;
    for (let i = -5; i <= 5; i++) {
      const y = i * minDim * 0.046;
      const w = minDim * (0.032 - Math.abs(i) * 0.0022);
      ctx.beginPath();
      ctx.ellipse(0, y, w, minDim * 0.016, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate ribs / fronds
      if (i > -4 && i < 3) {
        ctx.strokeStyle = fgMid;
        ctx.lineWidth = minDim * 0.009;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(minDim * 0.11, y - minDim * 0.015, minDim * 0.15, y + minDim * 0.03);
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(-minDim * 0.11, y - minDim * 0.015, -minDim * 0.15, y + minDim * 0.03);
        ctx.stroke();
      }
    }

    // Symmetrical articulated limbs
    ctx.strokeStyle = fgCore;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const dir of [-1, 1]) {
      // Upper limb
      ctx.lineWidth = minDim * 0.022;
      ctx.beginPath();
      ctx.moveTo(dir * minDim * 0.07, -minDim * 0.12);
      ctx.lineTo(dir * minDim * 0.22, -minDim * 0.22);
      ctx.lineTo(dir * minDim * 0.26, -minDim * 0.34);
      ctx.stroke();

      // Lower limb
      ctx.lineWidth = minDim * 0.026;
      ctx.beginPath();
      ctx.moveTo(dir * minDim * 0.05, minDim * 0.16);
      ctx.lineTo(dir * minDim * 0.26, minDim * 0.08);
      ctx.lineTo(dir * minDim * 0.18, minDim * 0.28);
      ctx.lineTo(dir * minDim * 0.32, minDim * 0.36);
      ctx.stroke();

      // Radiating fine digits
      ctx.lineWidth = minDim * 0.008;
      for (let d = -1; d <= 1; d++) {
        ctx.beginPath();
        ctx.moveTo(dir * minDim * 0.26, -minDim * 0.34);
        ctx.lineTo(dir * minDim * (0.29 + d * 0.04), -minDim * (0.41 + Math.abs(d) * 0.01));
        ctx.stroke();
      }
    }

    // Cranium ring
    ctx.strokeStyle = fgCore;
    ctx.lineWidth = minDim * 0.018;
    ctx.beginPath();
    ctx.ellipse(0, -minDim * 0.26, minDim * 0.095, minDim * 0.085, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (subject === 'orbital_rings') {
    // Kinetic sculptural torus / orbital rings for experimental thermal motion
    ctx.translate(cx, cy);
    const rot = timePhase * Math.PI * 2 * 0.25;

    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(rot + (i * Math.PI) / 4);
      const radiusX = minDim * (0.34 - i * 0.045);
      const radiusY = minDim * (0.14 + i * 0.03);

      ctx.strokeStyle = i % 2 === 0 ? fgCore : fgMid;
      ctx.lineWidth = minDim * (0.048 - i * 0.006);
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(0, 0, minDim * 0.01, 0, 0, minDim * 0.16);
    core.addColorStop(0, fgCore);
    core.addColorStop(0.65, fgMid);
    core.addColorStop(1, fgEdge);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, minDim * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws multi-line typography with manual letter-spacing, rotation, stroke/fill, and alignment.
 */
export function drawTypographyLayer(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  width: number,
  height: number,
  timePhase = 0
) {
  const { typography, animation } = state;
  if (!typography.enabled || !typography.text.trim()) return;

  const scaleFactor = Math.min(width, height) / 1080;
  const fontSize = Math.max(12, typography.fontSize * scaleFactor);
  const lines = (typography.uppercase ? typography.text.toUpperCase() : typography.text).split('\n');
  const lineSpacing = fontSize * typography.lineHeight;

  // Live typography-only tracking pulse animation
  let animatedTracking = typography.letterSpacing;
  if (animation.playing && typography.motionAnimMode === 'tracking_pulse') {
    const pulse = Math.sin(timePhase * Math.PI * 2 * typography.motionAnimSpeed);
    animatedTracking += pulse * 0.14 * typography.motionAnimAmplitude;
  }

  const trackingPx = animatedTracking * fontSize;

  ctx.save();
  ctx.globalAlpha = typography.opacity;
  ctx.translate(typography.x * width, typography.y * height);
  ctx.rotate((typography.rotation * Math.PI) / 180);

  const fontStyle = typography.italic ? 'italic' : 'normal';
  ctx.font = `${fontStyle} ${typography.fontWeight} ${fontSize}px "${typography.fontFamily}", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = typography.color;
  ctx.strokeStyle = typography.color;
  ctx.lineWidth = Math.max(1, typography.strokeWidth * scaleFactor);
  ctx.lineJoin = 'round';

  const totalHeight = (lines.length - 1) * lineSpacing;

  lines.forEach((line, lineIdx) => {
    const y = lineIdx * lineSpacing - totalHeight * 0.5;
    const chars = Array.from(line);
    const charWidths = chars.map((ch) => ctx.measureText(ch).width);
    const totalLineWidth =
      charWidths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * trackingPx;

    let cursorX = 0;
    if (typography.align === 'center') {
      cursorX = -totalLineWidth * 0.5;
    } else if (typography.align === 'right') {
      cursorX = -totalLineWidth;
    }

    for (let i = 0; i < chars.length; i++) {
      if (typography.strokeOnly) {
        ctx.strokeText(chars[i], cursorX, y);
      } else {
        ctx.fillText(chars[i], cursorX, y);
      }
      cursorX += charWidths[i] + trackingPx;
    }
  });

  ctx.restore();
}

/**
 * Renders ONLY the typography onto a transparent RGBA canvas for Pass A (Type FX WebGL shader).
 */
export function renderTypographySource(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: StudioState,
  timePhase: number
) {
  ctx.clearRect(0, 0, width, height);
  if (!state.typography.enabled || !state.typography.text.trim()) return;
  drawTypographyLayer(ctx, state, width, height, timePhase);
}

/**
 * Draws optional crisp Swiss/editorial registration marks & captions inspired by Refs 03, 04, 05.
 */
export function drawEditorialOverlay(
  ctx: CanvasRenderingContext2D,
  state: StudioState,
  width: number,
  height: number
) {
  const { typography } = state;
  if (!typography.editorialOverlay) return;

  const s = Math.min(width, height) / 1080;
  const accent = typography.accentColor || '#e11d48';
  const ink = state.thermal.invertMap ? 'rgba(244,244,245,0.82)' : 'rgba(14,18,24,0.82)';

  ctx.save();

  // Top & bottom subtle hairline frame + registration crosshairs
  const pad = 42 * s;
  const tick = 14 * s;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, 1.5 * s);

  const corners: [number, number][] = [
    [pad, pad],
    [width - pad, pad],
    [pad, height - pad],
    [width - pad, height - pad],
  ];

  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - tick, cy);
    ctx.lineTo(cx + tick, cy);
    ctx.moveTo(cx, cy - tick);
    ctx.lineTo(cx, cy + tick);
    ctx.stroke();
  }

  // Delicate target reticle circle (Ref 04 motif)
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.beginPath();
  ctx.arc(width * 0.66, height * 0.36, 130 * s, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle sine curve hairline
  ctx.beginPath();
  const waveY = height * 0.72;
  const waveStart = width * 0.14;
  const waveWidth = width * 0.44;
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const x = waveStart + t * waveWidth;
    const y = waveY + Math.sin(t * Math.PI * 6) * 26 * s;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Clean monospace caption strip at bottom
  if (typography.captionText.trim()) {
    ctx.fillStyle = ink;
    ctx.font = `500 ${Math.round(16 * s)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(typography.captionText.trim(), pad + 24 * s, height - pad + 4 * s);

    ctx.fillStyle = accent;
    ctx.textAlign = 'right';
    ctx.fillText(`${width}×${height}`, width - pad - 24 * s, height - pad + 4 * s);
  }

  ctx.restore();
}

/**
 * Renders the background + Media/Procedural subject onto the source 2D canvas.
 * Typography is now rendered on its own transparent layer for independent GPU Type FX.
 */
export function renderSourceComposite(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: StudioState,
  mediaElement: HTMLImageElement | HTMLVideoElement | null,
  timePhase: number
) {
  const { media } = state;
  const isDarkBg = media.backgroundTone === 'dark';

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Clean base canvas
  ctx.fillStyle = isDarkBg ? '#07080a' : '#f5f7f8';
  ctx.fillRect(0, 0, width, height);

  // Draw user media OR procedural subject with transform
  ctx.save();
  ctx.translate(width * (0.5 + media.offsetX), height * (0.5 + media.offsetY));
  ctx.rotate((media.rotation * Math.PI) / 180);
  ctx.scale(media.scale, media.scale);
  ctx.translate(-width * 0.5, -height * 0.5);

  if ((media.sourceType === 'image' || media.sourceType === 'reference') && mediaElement instanceof HTMLImageElement) {
    if (mediaElement.complete && mediaElement.naturalWidth > 0) {
      const imgAspect = mediaElement.naturalWidth / mediaElement.naturalHeight;
      const canvasAspect = width / height;
      let drawW = width;
      let drawH = height;
      if (imgAspect > canvasAspect) {
        drawH = height;
        drawW = height * imgAspect;
      } else {
        drawW = width;
        drawH = width / imgAspect;
      }
      ctx.drawImage(mediaElement, (width - drawW) * 0.5, (height - drawH) * 0.5, drawW, drawH);
    }
  } else if (media.sourceType === 'video' && mediaElement instanceof HTMLVideoElement) {
    if (mediaElement.readyState >= 2 && mediaElement.videoWidth > 0) {
      const vidAspect = mediaElement.videoWidth / mediaElement.videoHeight;
      const canvasAspect = width / height;
      let drawW = width;
      let drawH = height;
      if (vidAspect > canvasAspect) {
        drawH = height;
        drawW = height * vidAspect;
      } else {
        drawW = width;
        drawH = width / vidAspect;
      }
      ctx.drawImage(mediaElement, (width - drawW) * 0.5, (height - drawH) * 0.5, drawW, drawH);
    }
  } else {
    drawProceduralSubject(ctx, media.proceduralSubject, width, height, isDarkBg, timePhase);
  }
  ctx.restore();

  ctx.restore();
}
