import * as THREE from 'three';

export interface PajeroTexturePack {
  flamingSunSideRight: THREE.CanvasTexture;
  flamingSunSideLeft: THREE.CanvasTexture;
  flamingSunHood: THREE.CanvasTexture;
  pajeroSideStripLeft: THREE.CanvasTexture;
  pajeroSideStripRight: THREE.CanvasTexture;
  spareTireFace: THREE.CanvasTexture;
  spareTireBump: THREE.CanvasTexture;
  redHandprint: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  rearBadge: THREE.CanvasTexture;
  tireTreadColor: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  tireSidewall: THREE.CanvasTexture;
  dashboardGauges: THREE.CanvasTexture;
  leatherColor: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  headlightLens: THREE.CanvasTexture;
  taillightLens: THREE.CanvasTexture;
  grilleMesh: THREE.CanvasTexture;
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  all: THREE.Texture[];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a detailed crossed axes (kulhadi) emblem centered at (cx, cy).
 */
function drawCrossedAxes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  strokeColor = '#1c1814',
  bladeColor = '#2b241d',
  handleColor = '#3a2d21'
) {
  ctx.save();
  ctx.translate(cx, cy);

  const drawOneAxe = (angle: number) => {
    ctx.save();
    ctx.rotate(angle);

    // Wooden handle shaft
    ctx.fillStyle = handleColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(2, radius * 0.045);
    ctx.beginPath();
    ctx.roundRect(-radius * 0.065, -radius * 0.72, radius * 0.13, radius * 1.48, radius * 0.05);
    ctx.fill();
    ctx.stroke();

    // Grip pommel cap
    ctx.fillStyle = '#1b1612';
    ctx.beginPath();
    ctx.roundRect(-radius * 0.09, radius * 0.68, radius * 0.18, radius * 0.1, radius * 0.04);
    ctx.fill();

    // Curved battle/woodcutter axe head
    ctx.fillStyle = bladeColor;
    ctx.beginPath();
    ctx.moveTo(radius * 0.04, -radius * 0.56);
    ctx.quadraticCurveTo(radius * 0.34, -radius * 0.62, radius * 0.52, -radius * 0.76);
    ctx.quadraticCurveTo(radius * 0.62, -radius * 0.42, radius * 0.49, -radius * 0.12);
    ctx.quadraticCurveTo(radius * 0.28, -radius * 0.28, radius * 0.04, -radius * 0.30);
    ctx.lineTo(-radius * 0.14, -radius * 0.33);
    ctx.quadraticCurveTo(-radius * 0.21, -radius * 0.44, -radius * 0.14, -radius * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp metallic bevel glint on edge
    ctx.strokeStyle = 'rgba(225, 200, 145, 0.48)';
    ctx.lineWidth = Math.max(1.5, radius * 0.03);
    ctx.beginPath();
    ctx.moveTo(radius * 0.48, -radius * 0.69);
    ctx.quadraticCurveTo(radius * 0.56, -radius * 0.42, radius * 0.45, -radius * 0.19);
    ctx.stroke();

    ctx.restore();
  };

  drawOneAxe(-0.56);
  drawOneAxe(0.56);

  ctx.restore();
}

/**
 * Draws the iconic Pushpa 2 blazing sun with trailing flames & crossed-axes emblem.
 * direction = 1 trails flames to the RIGHT (+X), -1 trails flames to the LEFT (-X).
 */
function createFlamingSunCanvas(direction: 1 | -1, isHood = false): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);

  ctx.save();
  if (direction === -1) {
    ctx.translate(1024, 0);
    ctx.scale(-1, 1);
  }

  const cx = isHood ? 512 : 340;
  const cy = 256;
  const R = isHood ? 105 : 92;

  // Outer sweeping flame tongues (dark outline + warm gold-cream gradient)
  const flameGrad = ctx.createLinearGradient(cx - 180, cy, cx + (isHood ? 320 : 580), cy);
  flameGrad.addColorStop(0, '#c89b4b');
  flameGrad.addColorStop(0.28, '#e8cf8e');
  flameGrad.addColorStop(0.62, '#d8b468');
  flameGrad.addColorStop(1, '#9c7838');

  ctx.save();
  ctx.fillStyle = flameGrad;
  ctx.strokeStyle = '#1b1410';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';

  // Primary sweeping flame wreath
  const drawFlameLick = (
    x0: number,
    y0: number,
    cx1: number,
    cy1: number,
    tx: number,
    ty: number,
    cx2: number,
    cy2: number,
    x1: number,
    y1: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, tx, ty);
    ctx.quadraticCurveTo(cx2, cy2, x1, y1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  if (isHood) {
    // Symmetric fierce radial sun burst for hood
    const spikes = 16;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes;
      const isOuter = i % 2 === 0;
      const sway = isOuter ? Math.sin(i * 1.7) * 0.14 : 0;
      const rad = isOuter ? R * (2.05 + (i % 4 === 0 ? 0.35 : 0)) : R * 1.18;
      const px = cx + Math.cos(a + sway) * rad * 1.12;
      const py = cy + Math.sin(a + sway) * rad * 0.96;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner brighter flare rays
    ctx.fillStyle = '#f3e1a6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes + 0.1;
      const isOuter = i % 2 === 0;
      const rad = isOuter ? R * 1.6 : R * 1.05;
      const px = cx + Math.cos(a) * rad * 1.08;
      const py = cy + Math.sin(a) * rad * 0.95;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Trailing flames streaming dramatically toward the rear (right side)
    // Back upper long tongues
    drawFlameLick(cx + 20, cy - 110, cx + 220, cy - 175, cx + 455, cy - 140, cx + 240, cy - 90, cx + 95, cy - 45);
    drawFlameLick(cx + 45, cy - 75, cx + 310, cy - 125, cx + 565, cy - 72, cx + 320, cy - 30, cx + 110, cy - 10);
    drawFlameLick(cx + 60, cy - 15, cx + 360, cy - 42, cx + 615, cy + 5, cx + 350, cy + 35, cx + 100, cy + 38);
    drawFlameLick(cx + 40, cy + 35, cx + 295, cy + 92, cx + 545, cy + 88, cx + 290, cy + 120, cx + 75, cy + 95);
    drawFlameLick(cx + 15, cy + 80, cx + 210, cy + 165, cx + 435, cy + 152, cx + 210, cy + 118, cx + 50, cy + 102);

    // Front blazing sun rays curving clockwise around leading edge
    const rays = 14;
    for (let i = 0; i < rays; i++) {
      const a = -Math.PI * 0.95 + (i / (rays - 1)) * Math.PI * 1.9;
      if (Math.cos(a) > 0.65) continue; // keep trailing side open for big flames
      const len = R * (i % 2 === 0 ? 2.02 : 1.62);
      const a1 = a - 0.16;
      const a2 = a + 0.16;
      drawFlameLick(
        cx + Math.cos(a1) * R * 0.96,
        cy + Math.sin(a1) * R * 0.96,
        cx + Math.cos(a - 0.08) * (len * 0.85),
        cy + Math.sin(a - 0.08) * (len * 0.85),
        cx + Math.cos(a + 0.05) * len,
        cy + Math.sin(a + 0.05) * len,
        cx + Math.cos(a + 0.1) * (len * 0.82),
        cy + Math.sin(a + 0.1) * (len * 0.82),
        cx + Math.cos(a2) * R * 0.96,
        cy + Math.sin(a2) * R * 0.96
      );
    }
  }
  ctx.restore();

  // Inner red flame cutouts for aggressive tribal contrast
  if (!isHood) {
    ctx.save();
    ctx.fillStyle = '#9c1717';
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(cx + 125, cy - 55);
    ctx.quadraticCurveTo(cx + 285, cy - 82, cx + 410, cy - 58);
    ctx.quadraticCurveTo(cx + 260, cy - 38, cx + 135, cy - 28);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 130, cy + 12);
    ctx.quadraticCurveTo(cx + 310, cy + 18, cx + 450, cy + 10);
    ctx.quadraticCurveTo(cx + 305, cy + 40, cx + 130, cy + 42);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 110, cy + 68);
    ctx.quadraticCurveTo(cx + 245, cy + 102, cx + 360, cy + 88);
    ctx.quadraticCurveTo(cx + 235, cy + 72, cx + 118, cy + 48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sun core medallion disc
  const discGrad = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, R);
  discGrad.addColorStop(0, '#f3dfa1');
  discGrad.addColorStop(0.55, '#c9a152');
  discGrad.addColorStop(1, '#7e602c');

  ctx.fillStyle = discGrad;
  ctx.strokeStyle = '#1b1410';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner embossed ring
  ctx.strokeStyle = '#2d2215';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Un-flip axes so they remain symmetric
  ctx.restore();
  drawCrossedAxes(ctx, direction === -1 ? 1024 - cx : cx, cy + 6, R * 0.72, '#15100c', '#2b221a', '#3c2c1f');

  return c;
}

/**
 * Draws the giant metallic side "PAJERO" graphic spanning the lower doors.
 */
function createPajeroSideStrip(isLeft: boolean): THREE.CanvasTexture | HTMLCanvasElement {
  const [c, ctx] = makeCanvas(1024, 220);

  // Subtle brushed red upper fade + metallic charcoal outline text over transparent bg
  ctx.clearRect(0, 0, 1024, 220);

  // Top dark accent pinstripe matching turnaround
  ctx.fillStyle = 'rgba(20, 20, 22, 0.85)';
  ctx.fillRect(0, 10, 1024, 14);
  ctx.fillStyle = 'rgba(210, 214, 218, 0.9)';
  ctx.fillRect(0, 24, 1024, 5);

  // Bold italicized athletic PAJERO typography
  ctx.save();
  ctx.translate(512, 126);
  ctx.transform(1, 0, isLeft ? -0.14 : -0.14, 1, 0, 0);
  ctx.font = '900 162px "Barlow Condensed", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Outer shadow border
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(18, 18, 22, 0.88)';
  ctx.strokeText('PAJERO', 0, 0);

  // Silver highlight bevel outline
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#c8cdd2';
  ctx.strokeText('PAJERO', 0, 0);

  // Metallic dark gunmetal interior fill
  const fillGrad = ctx.createLinearGradient(0, -70, 0, 70);
  fillGrad.addColorStop(0, '#464a50');
  fillGrad.addColorStop(0.45, '#6a7078');
  fillGrad.addColorStop(0.5, '#2b2e33');
  fillGrad.addColorStop(1, '#4c5158');
  ctx.fillStyle = fillGrad;
  ctx.fillText('PAJERO', 0, 0);
  ctx.restore();

  return c;
}

/**
 * Draws the antique brushed gold/bronze spare tire cover disc with crossed axes.
 */
function createSpareTireCoverTextures(maxAnisotropy: number) {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [bc, bctx] = makeCanvas(1024, 1024);

  const cx = 512;
  const cy = 512;

  // Metallic bronze radial base
  const grad = ctx.createRadialGradient(cx - 120, cy - 140, 40, cx, cy, 512);
  grad.addColorStop(0, '#c7ab66');
  grad.addColorStop(0.48, '#9b8144');
  grad.addColorStop(0.84, '#6d582b');
  grad.addColorStop(1, '#3e3116');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle brushed radial lathe lines
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 420; i++) {
    const r = 40 + (i / 420) * 468;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,240,195,0.045)' : 'rgba(20,14,6,0.055)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Concentric embossed dark rim ring
  ctx.strokeStyle = '#241c12';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(cx, cy, 420, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 208, 138, 0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 403, 0, Math.PI * 2);
  ctx.stroke();

  // Crossed axes center icon
  drawCrossedAxes(ctx, cx, cy + 18, 345, '#19130d', '#34291d', '#2b2016');

  // Bump map
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 1024);
  bctx.strokeStyle = '#404040';
  bctx.lineWidth = 30;
  bctx.beginPath();
  bctx.arc(cx, cy, 420, 0, Math.PI * 2);
  bctx.stroke();
  drawCrossedAxes(bctx, cx, cy + 18, 345, '#252525', '#dcdcdc', '#c2c2c2');

  return {
    color: configureTexture(c, true, maxAnisotropy),
    bump: configureTexture(bc, false, maxAnisotropy),
  };
}

/**
 * Draws a crisp procedural fallback red handprint (fingers pointing UP)
 * matching the turnaround sheet, and seamlessly upgrades using the exact
 * user-attached image `/assets/aistudio/cf5b1f90a748baae43977ce040a43195_1dc90833.jpg`
 * with its black background keyed to alpha and flipped upright.
 */
function createRedHandprintTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  const drawFallbackHand = () => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = '#e01b1b';
    ctx.save();
    ctx.translate(256, 285);
    ctx.rotate(-0.12);

    // Palm
    ctx.beginPath();
    ctx.ellipse(0, 15, 86, 98, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fingers pointing up
    const fingers = [
      { x: -70, y: -90, rx: 20, ry: 74, a: -0.32 },
      { x: -24, y: -128, rx: 20, ry: 88, a: -0.09 },
      { x: 26, y: -122, rx: 20, ry: 84, a: 0.1 },
      { x: 70, y: -88, rx: 18, ry: 68, a: 0.34 },
      { x: -112, y: 12, rx: 21, ry: 60, a: -0.92 },
    ];
    for (const f of fingers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      ctx.beginPath();
      ctx.ellipse(0, 0, f.rx, f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  drawFallbackHand();
  const tex = configureTexture(c, true, maxAnisotropy);

  // Load the exact user-attached red handprint image & key out black background
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const [tmp, tctx] = makeCanvas(512, 512);
    // Flip vertically so fingers point UP matching the Pushpa 2 turnaround rear window
    tctx.save();
    tctx.translate(256, 256);
    tctx.scale(1, -1);
    tctx.drawImage(img, -220, -220, 440, 440);
    tctx.restore();

    const imgData = tctx.getImageData(0, 0, 512, 512);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Extract clean red paint mask from black background
      const redStrength = Math.max(0, r - Math.max(g, b) * 0.55);
      const alpha = THREE.MathUtils.clamp((redStrength - 28) * 3.2, 0, 255);
      d[i] = Math.min(255, Math.round(r * 1.15));
      d[i + 1] = Math.round(g * 0.6);
      d[i + 2] = Math.round(b * 0.6);
      d[i + 3] = alpha;
    }
    ctx.clearRect(0, 0, 512, 512);
    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    // Fallback procedural handprint already drawn
  };
  img.src = '/assets/aistudio/cf5b1f90a748baae43977ce040a43195_1dc90833.jpg';

  return tex;
}

/**
 * Draws the Andhra Pradesh AP 07 license plate from the turnaround sheet.
 */
function createLicensePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 256);

  // Embossed silver border
  ctx.strokeStyle = '#c8cbd0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 228, 16);
  ctx.stroke();

  // Mounting rivets
  ctx.fillStyle = '#8b9098';
  ctx.beginPath();
  ctx.arc(54, 46, 8, 0, Math.PI * 2);
  ctx.arc(458, 46, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e8e5df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 84px "JetBrains Mono", monospace';
  ctx.fillText('AP 07', 256, 94);

  ctx.font = '700 78px "JetBrains Mono", monospace';
  ctx.fillText('19 6665', 256, 178);

  return configureTexture(c, true, maxAnisotropy);
}

function createRearBadgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#a2a7ad';
  ctx.fillRect(0, 0, 512, 96);

  // Chrome recess border
  ctx.strokeStyle = '#484d52';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = '#202226';
  ctx.font = '700 50px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MITSUBISHI  PAJERO', 256, 50);

  return configureTexture(c, true, maxAnisotropy);
}

function createTireTextures(maxAnisotropy: number) {
  const [tc, tctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  tctx.fillStyle = '#18191c';
  tctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, 512, 512);

  // Deep chunky All-Terrain tread blocks
  const rows = 14;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 0 ? 10 : -10;

    // 4 lug columns across tire width
    const cols = [
      { x: 18, w: 94 },
      { x: 132, w: 108 },
      { x: 266, w: 108 },
      { x: 394, w: 98 },
    ];
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const by = (y + offset * (i === 1 || i === 2 ? 0.5 : -0.4) + 512) % 512;

      tctx.fillStyle = '#25272b';
      tctx.beginPath();
      tctx.roundRect(col.x, by + 3, col.w, rowH - 8, 6);
      tctx.fill();

      // Subtle dusty edge inside tread channels
      tctx.strokeStyle = '#312f2d';
      tctx.lineWidth = 2;
      tctx.stroke();

      // Raised tread block on bump map
      bctx.fillStyle = '#e4e4e4';
      bctx.beginPath();
      bctx.roundRect(col.x, by + 3, col.w, rowH - 8, 6);
      bctx.fill();
    }
  }

  // Sidewall graphic texture
  const [sc, sctx] = makeCanvas(512, 512);
  sctx.fillStyle = '#1b1c1f';
  sctx.fillRect(0, 0, 512, 512);
  sctx.translate(256, 256);

  // Outer shoulder lugs
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    sctx.save();
    sctx.rotate(a);
    sctx.fillStyle = '#27292e';
    sctx.fillRect(-10, -252, 20, 32);
    sctx.restore();
  }

  // Subtle concentric rings
  sctx.strokeStyle = '#2c2f34';
  sctx.lineWidth = 4;
  sctx.beginPath();
  sctx.arc(0, 0, 205, 0, Math.PI * 2);
  sctx.stroke();
  sctx.beginPath();
  sctx.arc(0, 0, 152, 0, Math.PI * 2);
  sctx.stroke();

  // White-outlined A/T tire lettering
  const drawArcText = (text: string, startAngle: number, radius: number) => {
    sctx.save();
    sctx.font = '700 26px "Barlow Condensed", sans-serif';
    sctx.fillStyle = 'rgba(205, 208, 212, 0.58)';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    const step = 0.105;
    for (let i = 0; i < text.length; i++) {
      const a = startAngle + i * step;
      sctx.save();
      sctx.rotate(a);
      sctx.translate(0, -radius);
      sctx.fillText(text[i], 0, 0);
      sctx.restore();
    }
    sctx.restore();
  };
  drawArcText('ALL-TERRAIN  A/T', -0.8, 178);
  drawArcText('PAJERO  4WD', Math.PI - 0.55, 178);

  return {
    treadColor: configureTexture(tc, true, maxAnisotropy, THREE.RepeatWrapping),
    treadBump: configureTexture(bc, false, maxAnisotropy, THREE.RepeatWrapping),
    sidewall: configureTexture(sc, true, maxAnisotropy),
  };
}

function createDashboardGaugesTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = '#0e1014';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle recessed bezel
  ctx.strokeStyle = '#262a31';
  ctx.lineWidth = 8;
  ctx.roundRect(6, 6, 500, 180, 22);
  ctx.stroke();

  const drawDial = (cx: number, cy: number, r: number, label: string, redStart = 0.78) => {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    grad.addColorStop(0, '#1e2229');
    grad.addColorStop(1, '#090a0d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3a4048';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Ticks
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = Math.PI * 0.78 + t * Math.PI * 1.44;
      const inner = i % 2 === 0 ? r * 0.7 : r * 0.78;
      ctx.strokeStyle = t >= redStart ? '#e03131' : '#f1ebe1';
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r * 0.9), cy + Math.sin(a) * (r * 0.9));
      ctx.stroke();
    }

    // Amber illuminated needle
    const na = Math.PI * 0.78 + 0.36 * Math.PI * 1.44;
    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r * 0.72), cy + Math.sin(na) * (r * 0.72));
    ctx.stroke();

    ctx.fillStyle = '#d4d8de';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.48);

    ctx.fillStyle = '#2c3138';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  };

  drawDial(168, 98, 66, 'RPM x1000', 0.75);
  drawDial(344, 98, 66, 'KM/H', 0.92);
  drawDial(66, 108, 36, 'FUEL', 1.1);
  drawDial(446, 108, 36, 'TEMP', 0.8);

  // Super Select 4WD indicator mini-icon
  ctx.fillStyle = '#2ec4b6';
  ctx.fillRect(244, 134, 8, 12);
  ctx.fillRect(260, 134, 8, 12);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(252, 124, 8, 8);
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#8d96a0';
  ctx.textAlign = 'center';
  ctx.fillText('4WD', 256, 162);

  return configureTexture(c, true, maxAnisotropy);
}

function createLeatherTextures(maxAnisotropy: number) {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#8e5834';
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Organic pebble leather micro-grain
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 6000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1.5 + rand() * 3.5;
    const shade = Math.floor(rand() * 24 - 12);
    ctx.fillStyle = `rgb(${142 + shade}, ${88 + shade * 0.65}, ${52 + shade * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = 128 + shade * 2.5;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  // Subtle horizontal bolster pleat seams
  ctx.strokeStyle = 'rgba(54, 30, 14, 0.45)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 5;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y);
    bctx.stroke();
  }

  return {
    color: configureTexture(c, true, maxAnisotropy, THREE.RepeatWrapping),
    bump: configureTexture(bc, false, maxAnisotropy, THREE.RepeatWrapping),
  };
}

function createHeadlightLensTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const grad = ctx.createRadialGradient(128, 64, 12, 128, 64, 120);
  grad.addColorStop(0, '#fffdf4');
  grad.addColorStop(0.55, '#d8dde3');
  grad.addColorStop(1, '#8c949c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Classic fluted vertical glass refractor ribs
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(60,70,82,0.16)';
    ctx.fillRect(x, 0, 4, 128);
  }
  ctx.strokeStyle = '#5a6068';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  return configureTexture(c, true, maxAnisotropy);
}

function createTaillightLensTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  // Top: Clear/Amber turn signal
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 128, 86);
  // Middle: Red brake/tail
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 86, 128, 108);
  // Bottom: Clear reverse lamp
  ctx.fillStyle = '#d8dce0';
  ctx.fillRect(0, 194, 128, 62);

  // Fluted lens grooves
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, y, 128, 4);
  }
  // Black divider bars
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 82, 128, 8);
  ctx.fillRect(0, 190, 128, 8);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 248);

  return configureTexture(c, true, maxAnisotropy);
}

function createGrilleMeshTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#2c2f36';
  ctx.lineWidth = 4;
  for (let y = 8; y < 128; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 16; x < 256; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  return configureTexture(c, true, maxAnisotropy, THREE.RepeatWrapping);
}

function createFloorTextures(maxAnisotropy: number) {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#23262c';
  ctx.fillRect(0, 0, 512, 512);

  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle architectural asphalt/concrete polish grain
  let s = 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < 8000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1 + rand() * 2.5;
    const v = 32 + Math.floor(rand() * 18);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, sz, sz);

    const rv = 130 + Math.floor(rand() * 80);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, sz, sz);
  }

  // Faint architectural expansion seam grid
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);

  return {
    color: configureTexture(c, true, maxAnisotropy, THREE.RepeatWrapping),
    roughness: configureTexture(rc, false, maxAnisotropy, THREE.RepeatWrapping),
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 250);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createPajeroTextures(maxAnisotropy: number): PajeroTexturePack {
  // Left side (+X): front (+Z) points LEFT in profile -> flames trail RIGHT (+1)
  const sunLeft = configureTexture(createFlamingSunCanvas(1, false), true, maxAnisotropy);
  // Right side (-X): front (+Z) points RIGHT in profile -> flames trail LEFT (-1)
  const sunRight = configureTexture(createFlamingSunCanvas(-1, false), true, maxAnisotropy);
  const sunHood = configureTexture(createFlamingSunCanvas(1, true), true, maxAnisotropy);

  const pajeroLeft = configureTexture(createPajeroSideStrip(true) as HTMLCanvasElement, true, maxAnisotropy);
  const pajeroRight = configureTexture(createPajeroSideStrip(false) as HTMLCanvasElement, true, maxAnisotropy);

  const spare = createSpareTireCoverTextures(maxAnisotropy);
  const redHandprint = createRedHandprintTexture(maxAnisotropy);
  const licensePlate = createLicensePlateTexture(maxAnisotropy);
  const rearBadge = createRearBadgeTexture(maxAnisotropy);
  const tire = createTireTextures(maxAnisotropy);
  tire.treadColor.repeat.set(1, 3.5);
  tire.treadBump.repeat.set(1, 3.5);

  const dashboardGauges = createDashboardGaugesTexture(maxAnisotropy);
  const leather = createLeatherTextures(maxAnisotropy);
  leather.color.repeat.set(2, 2);
  leather.bump.repeat.set(2, 2);

  const headlightLens = createHeadlightLensTexture(maxAnisotropy);
  const taillightLens = createTaillightLensTexture(maxAnisotropy);
  const grilleMesh = createGrilleMeshTexture(maxAnisotropy);
  grilleMesh.repeat.set(2.5, 1);

  const floor = createFloorTextures(maxAnisotropy);
  floor.color.repeat.set(8, 8);
  floor.roughness.repeat.set(8, 8);

  const contactShadow = createContactShadowTexture();

  const all: THREE.Texture[] = [
    sunLeft,
    sunRight,
    sunHood,
    pajeroLeft,
    pajeroRight,
    spare.color,
    spare.bump,
    redHandprint,
    licensePlate,
    rearBadge,
    tire.treadColor,
    tire.treadBump,
    tire.sidewall,
    dashboardGauges,
    leather.color,
    leather.bump,
    headlightLens,
    taillightLens,
    grilleMesh,
    floor.color,
    floor.roughness,
    contactShadow,
  ];

  return {
    flamingSunSideLeft: sunLeft,
    flamingSunSideRight: sunRight,
    flamingSunHood: sunHood,
    pajeroSideStripLeft: pajeroLeft,
    pajeroSideStripRight: pajeroRight,
    spareTireFace: spare.color,
    spareTireBump: spare.bump,
    redHandprint,
    licensePlate,
    rearBadge,
    tireTreadColor: tire.treadColor,
    tireTreadBump: tire.treadBump,
    tireSidewall: tire.sidewall,
    dashboardGauges,
    leatherColor: leather.color,
    leatherBump: leather.bump,
    headlightLens,
    taillightLens,
    grilleMesh,
    floorColor: floor.color,
    floorRoughness: floor.roughness,
    contactShadow,
    all,
  };
}
