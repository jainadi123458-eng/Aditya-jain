import * as THREE from 'three';

export interface ProceduralTexturePack {
  snowAlbedo: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  sidewalkAlbedo: THREE.CanvasTexture;
  bladeHazard: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  cottageWindows: THREE.CanvasTexture;
  iceSurface: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 8));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Crisp alpine powder snow albedo with soft micro-sparkle grain
  const [snowC, snowCtx] = makeCanvas(256, 256);
  snowCtx.fillStyle = '#eef4fb';
  snowCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 2.4;
    const shade = Math.random();
    if (shade > 0.88) {
      snowCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    } else if (shade > 0.45) {
      snowCtx.fillStyle = 'rgba(222, 234, 248, 0.35)';
    } else {
      snowCtx.fillStyle = 'rgba(196, 214, 236, 0.25)';
    }
    snowCtx.beginPath();
    snowCtx.arc(x, y, r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  const snowAlbedo = finalizeTexture(snowC, true, maxAnisotropy, 6, 6);

  // 2. Snow roughness map (linear)
  const [sRoughC, sRoughCtx] = makeCanvas(128, 128);
  sRoughCtx.fillStyle = '#d4d4d4';
  sRoughCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const v = Math.random() > 0.85 ? 85 : 185 + Math.floor(Math.random() * 55);
    sRoughCtx.fillStyle = `rgb(${v},${v},${v})`;
    sRoughCtx.fillRect(x, y, 2, 2);
  }
  const snowRoughness = finalizeTexture(sRoughC, false, maxAnisotropy, 6, 6);

  // 3. Cozy alpine town cobblestone / winter asphalt road
  const [roadC, roadCtx] = makeCanvas(256, 256);
  roadCtx.fillStyle = '#39424f';
  roadCtx.fillRect(0, 0, 256, 256);
  // Subtle cobblestone paving blocks
  const rows = 16;
  const cols = 8;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const lum = 52 + Math.floor(Math.random() * 18);
      const blueTint = 10 + Math.floor(Math.random() * 8);
      roadCtx.fillStyle = `rgb(${lum}, ${lum + 6}, ${lum + blueTint})`;
      roadCtx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    }
  }
  // Fine grit & wet salt specks
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    roadCtx.fillStyle =
      Math.random() > 0.7 ? 'rgba(215, 228, 242, 0.14)' : 'rgba(22, 28, 36, 0.25)';
    roadCtx.fillRect(x, y, 2, 2);
  }
  const roadAlbedo = finalizeTexture(roadC, true, maxAnisotropy, 10, 10);

  // 4. Road roughness map (slight damp sheen in crevices)
  const [rRoughC, rRoughCtx] = makeCanvas(128, 128);
  rRoughCtx.fillStyle = '#b8b8b8';
  rRoughCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    const v = 130 + Math.floor(Math.random() * 90);
    rRoughCtx.fillStyle = `rgb(${v},${v},${v})`;
    rRoughCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 3);
  }
  const roadRoughness = finalizeTexture(rRoughC, false, maxAnisotropy, 10, 10);

  // 5. Warm stone sidewalk / town plaza curb
  const [sideC, sideCtx] = makeCanvas(256, 256);
  sideCtx.fillStyle = '#8b939e';
  sideCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const base = 136 + Math.floor(Math.random() * 22);
      sideCtx.fillStyle = `rgb(${base + 4}, ${base + 2}, ${base})`;
      sideCtx.fillRect(c * 32 + 2, r * 32 + 2, 28, 28);
    }
  }
  // Light frost dusting along sidewalk edges
  for (let i = 0; i < 900; i++) {
    sideCtx.fillStyle = 'rgba(235, 243, 252, 0.26)';
    sideCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const sidewalkAlbedo = finalizeTexture(sideC, true, maxAnisotropy, 8, 8);

  // 6. Plow blade safety hazard diagonal stripes (warm amber & charcoal steel)
  const [bladeC, bladeCtx] = makeCanvas(256, 128);
  bladeCtx.fillStyle = '#e89d22';
  bladeCtx.fillRect(0, 0, 256, 128);
  // Top warning stripe band
  bladeCtx.fillStyle = '#252a32';
  for (let x = -128; x < 384; x += 36) {
    bladeCtx.beginPath();
    bladeCtx.moveTo(x, 0);
    bladeCtx.lineTo(x + 18, 0);
    bladeCtx.lineTo(x + 42, 34);
    bladeCtx.lineTo(x + 24, 34);
    bladeCtx.closePath();
    bladeCtx.fill();
  }
  // Brushed horizontal steel scratches on lower scoop
  for (let i = 0; i < 240; i++) {
    const y = 38 + Math.random() * 88;
    bladeCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255, 240, 200, 0.14)' : 'rgba(60, 42, 16, 0.12)';
    bladeCtx.fillRect(Math.random() * 200, y, 24 + Math.random() * 55, 1.5);
  }
  // Worn steel scraping edge at very bottom
  bladeCtx.fillStyle = '#b8c0cc';
  bladeCtx.fillRect(0, 114, 256, 14);
  const bladeHazard = finalizeTexture(bladeC, true, maxAnisotropy, 1, 1);

  // 7. Soft radial contact shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 38, 0.58)');
  grad.addColorStop(0.55, 'rgba(15, 23, 38, 0.28)');
  grad.addColorStop(1, 'rgba(15, 23, 38, 0.0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shadC, true, 1, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Warm glowing cottage window texture (with wood frame & cross mullions)
  const [winC, winCtx] = makeCanvas(128, 128);
  const wGrad = winCtx.createRadialGradient(64, 72, 8, 64, 64, 76);
  wGrad.addColorStop(0, '#fff4cf');
  wGrad.addColorStop(0.55, '#ffbe55');
  wGrad.addColorStop(1, '#d97a26');
  winCtx.fillStyle = wGrad;
  winCtx.fillRect(0, 0, 128, 128);
  // Warm wooden frame & muntins
  winCtx.strokeStyle = '#3b281c';
  winCtx.lineWidth = 12;
  winCtx.strokeRect(6, 6, 116, 116);
  winCtx.fillStyle = '#3b281c';
  winCtx.fillRect(59, 6, 10, 116);
  winCtx.fillRect(6, 59, 116, 10);
  // Subtle frost corners
  winCtx.fillStyle = 'rgba(235, 245, 255, 0.35)';
  winCtx.beginPath();
  winCtx.moveTo(12, 116);
  winCtx.lineTo(36, 116);
  winCtx.lineTo(12, 92);
  winCtx.closePath();
  winCtx.fill();
  const cottageWindows = finalizeTexture(winC, true, maxAnisotropy, 1, 1);
  cottageWindows.wrapS = THREE.ClampToEdgeWrapping;
  cottageWindows.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Shimmering black-ice patch texture
  const [iceC, iceCtx] = makeCanvas(256, 256);
  const iceGrad = iceCtx.createRadialGradient(128, 128, 24, 128, 128, 122);
  iceGrad.addColorStop(0, 'rgba(155, 218, 245, 0.85)');
  iceGrad.addColorStop(0.68, 'rgba(130, 198, 235, 0.65)');
  iceGrad.addColorStop(1, 'rgba(130, 198, 235, 0.0)');
  iceCtx.fillStyle = iceGrad;
  iceCtx.fillRect(0, 0, 256, 256);
  iceCtx.strokeStyle = 'rgba(235, 248, 255, 0.55)';
  iceCtx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const sx = 45 + Math.random() * 165;
    const sy = 45 + Math.random() * 165;
    iceCtx.beginPath();
    iceCtx.moveTo(sx, sy);
    iceCtx.lineTo(sx + (Math.random() - 0.5) * 48, sy + (Math.random() - 0.5) * 48);
    iceCtx.stroke();
  }
  const iceSurface = finalizeTexture(iceC, true, maxAnisotropy, 1, 1);
  iceSurface.wrapS = THREE.ClampToEdgeWrapping;
  iceSurface.wrapT = THREE.ClampToEdgeWrapping;

  return {
    snowAlbedo,
    snowRoughness,
    roadAlbedo,
    roadRoughness,
    sidewalkAlbedo,
    bladeHazard,
    contactShadow,
    cottageWindows,
    iceSurface,
    dispose: () => {
      snowAlbedo.dispose();
      snowRoughness.dispose();
      roadAlbedo.dispose();
      roadRoughness.dispose();
      sidewalkAlbedo.dispose();
      bladeHazard.dispose();
      contactShadow.dispose();
      cottageWindows.dispose();
      iceSurface.dispose();
    },
  };
}
