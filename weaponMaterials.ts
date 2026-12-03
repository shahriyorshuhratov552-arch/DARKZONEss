import * as THREE from 'three';
import type { AkSkinId, AwpSkinId, GloveSkinId, KnifeSkinId } from './types';

export interface WeaponMaterialPack {
  matGunmetal: THREE.MeshPhysicalMaterial;
  matDarkSteel: THREE.MeshPhysicalMaterial;
  matChromeBolt: THREE.MeshPhysicalMaterial;
  matPolymer: THREE.MeshStandardMaterial;
  matRubber: THREE.MeshStandardMaterial;
  matWood: THREE.MeshPhysicalMaterial;
  matBakelite: THREE.MeshPhysicalMaterial;
  matTan: THREE.MeshStandardMaterial;
  matAkBody: THREE.MeshPhysicalMaterial;
  matAkFurniture: THREE.MeshPhysicalMaterial;
  matAkMag: THREE.MeshPhysicalMaterial;
  matAkAccent: THREE.MeshPhysicalMaterial;
  matAwpChassis: THREE.MeshPhysicalMaterial;
  matAwpScope: THREE.MeshPhysicalMaterial;
  matAwpMag: THREE.MeshStandardMaterial;
  matBrass: THREE.MeshStandardMaterial;
  matShellRed: THREE.MeshStandardMaterial;
  matHeatShield: THREE.MeshStandardMaterial;
  matLens: THREE.MeshPhysicalMaterial;
  matOpticGlass: THREE.MeshPhysicalMaterial;
  matHoloReticle: THREE.MeshBasicMaterial;
  matTritium: THREE.MeshStandardMaterial;
  matRedDot: THREE.MeshStandardMaterial;
  matSleeve: THREE.MeshStandardMaterial;
  matGlove: THREE.MeshStandardMaterial;
  matGloveAccent: THREE.MeshStandardMaterial;
  matGlovePad: THREE.MeshPhysicalMaterial;
  matWatchDial: THREE.MeshStandardMaterial;
  matKarambitBlade: THREE.MeshPhysicalMaterial;
  matKarambitEdge: THREE.MeshPhysicalMaterial;
  setKnifeSkin: (skin: KnifeSkinId) => void;
  setGloveSkin: (skin: GloveSkinId) => void;
  setAkSkin: (skin: AkSkinId) => void;
  setAwpSkin: (skin: AwpSkinId) => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper so weapon finishes look crisp & consistent
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createKnifeSkinTexture(skin: KnifeSkinId): THREE.CanvasTexture {
  const [can, ctx] = makeCanvas(256, 256);

  if (skin === 'galaxy') {
    // Deep space indigo -> electric sapphire nebula -> warm golden starlight flare
    const base = ctx.createLinearGradient(0, 0, 256, 256);
    base.addColorStop(0.0, '#d8e4f8');
    base.addColorStop(0.22, '#3b82f6');
    base.addColorStop(0.54, '#1e2968');
    base.addColorStop(0.82, '#4c2c7a');
    base.addColorStop(1.0, '#d99a32');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    const glow1 = ctx.createRadialGradient(84, 96, 8, 84, 96, 118);
    glow1.addColorStop(0, 'rgba(96, 165, 250, 0.72)');
    glow1.addColorStop(0.55, 'rgba(59, 130, 246, 0.25)');
    glow1.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 256, 256);

    const glow2 = ctx.createRadialGradient(196, 178, 8, 196, 178, 108);
    glow2.addColorStop(0, 'rgba(251, 191, 36, 0.72)');
    glow2.addColorStop(0.55, 'rgba(217, 119, 6, 0.22)');
    glow2.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 256, 256);

    // Crisp starfield flecks + bright 4-point star glints
    for (let i = 0; i < 190; i++) {
      const sx = hash(i * 4.13) * 256;
      const sy = hash(i * 9.37) * 256;
      const r = 0.6 + hash(i * 2.71) * 1.4;
      ctx.fillStyle = hash(i * 5.9) > 0.78 ? '#fef08a' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let s = 0; s < 10; s++) {
      const fx = 24 + hash(s * 11.7) * 208;
      const fy = 24 + hash(s * 17.3) * 208;
      ctx.strokeStyle = 'rgba(255, 250, 225, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx - 7, fy);
      ctx.lineTo(fx + 7, fy);
      ctx.moveTo(fx, fy - 7);
      ctx.lineTo(fx, fy + 7);
      ctx.stroke();
    }
  } else if (skin === 'gold') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0.0, '#fef08a');
    grad.addColorStop(0.35, '#eab308');
    grad.addColorStop(0.7, '#b45309');
    grad.addColorStop(1.0, '#fde047');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const wave = Math.sin(y * 0.12) * 18;
      ctx.strokeStyle = 'rgba(92, 52, 8, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y + wave * 0.3);
      ctx.bezierCurveTo(85, y - wave, 170, y + wave, 256, y);
      ctx.stroke();
    }
  } else if (skin === 'crimson') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0.0, '#dc2626');
    grad.addColorStop(0.5, '#7f1d1d');
    grad.addColorStop(1.0, '#18181b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(10, 10, 14, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x1 = hash(i * 3.1) * 256;
      const y1 = hash(i * 7.4) * 256;
      const x2 = hash(i * 5.2 + 12) * 256;
      const y2 = hash(i * 8.9 + 7) * 256;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  } else if (skin === 'gamma_doppler') {
    // Emerald & cyan metallic Doppler phase swirls
    const base = ctx.createLinearGradient(0, 0, 256, 256);
    base.addColorStop(0.0, '#022c22');
    base.addColorStop(0.24, '#047857');
    base.addColorStop(0.52, '#10b981');
    base.addColorStop(0.76, '#14b8a6');
    base.addColorStop(1.0, '#065f46');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    const emeraldPool = ctx.createRadialGradient(88, 108, 10, 88, 108, 132);
    emeraldPool.addColorStop(0.0, 'rgba(52, 211, 153, 0.85)');
    emeraldPool.addColorStop(0.45, 'rgba(16, 185, 129, 0.42)');
    emeraldPool.addColorStop(1.0, 'rgba(2, 44, 34, 0)');
    ctx.fillStyle = emeraldPool;
    ctx.fillRect(0, 0, 256, 256);

    const cyanFlare = ctx.createRadialGradient(190, 165, 8, 190, 165, 110);
    cyanFlare.addColorStop(0.0, 'rgba(94, 234, 212, 0.8)');
    cyanFlare.addColorStop(0.55, 'rgba(20, 184, 166, 0.3)');
    cyanFlare.addColorStop(1.0, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = cyanFlare;
    ctx.fillRect(0, 0, 256, 256);

    // Liquid anodized phase waves
    for (let w = 0; w < 14; w++) {
      const yOff = w * 20 - 16;
      ctx.strokeStyle =
        w % 2 === 0 ? 'rgba(167, 243, 208, 0.24)' : 'rgba(4, 47, 46, 0.36)';
      ctx.lineWidth = 5 + (w % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(0, yOff);
      ctx.bezierCurveTo(78, yOff + 42, 164, yOff - 34, 256, yOff + 24);
      ctx.stroke();
    }
  } else {
    // Classic CS2 Fade iridescent titanium spectrum
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0.0, '#f59e0b');
    grad.addColorStop(0.32, '#db2777');
    grad.addColorStop(0.66, '#7c3aed');
    grad.addColorStop(1.0, '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  for (let i = 0; i < 256; i += 2) {
    const alpha = 0.06 + hash(i * 3.9) * 0.1;
    ctx.fillStyle = hash(i * 7.1) > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(12,14,22,${alpha})`;
    ctx.fillRect(0, i, 256, 1);
  }

  return toTex(can, true, 1, 1);
}

export function createGloveTextures(skin: GloveSkinId): {
  shellMap: THREE.CanvasTexture;
  accentMap: THREE.CanvasTexture;
  knuckleColor: number;
} {
  if (skin === 'hedge_maze') {
    // Sport Gloves | Hedge Maze: charcoal carbon shell + neon lime labyrinth + pure white trim
    const [shCan, shCtx] = makeCanvas(128, 128);
    shCtx.fillStyle = '#1b1f1d';
    shCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        shCtx.fillStyle = (x + y) % 16 === 0 ? '#242a26' : '#181c1a';
        shCtx.fillRect(x, y, 7, 7);
      }
    }
    // Neon lime finger/palm side bands & crisp white piping
    shCtx.fillStyle = '#7be831';
    shCtx.fillRect(0, 0, 128, 22);
    shCtx.fillRect(0, 106, 128, 22);
    shCtx.fillStyle = '#f8fafc';
    shCtx.fillRect(0, 22, 128, 5);
    shCtx.fillRect(0, 101, 128, 5);

    const [acCan, acCtx] = makeCanvas(128, 128);
    acCtx.fillStyle = '#6fe028';
    acCtx.fillRect(0, 0, 128, 128);
    // Maze geometric labyrinth channels
    acCtx.strokeStyle = '#3f8f11';
    acCtx.lineWidth = 4;
    for (let y = 8; y < 128; y += 24) {
      for (let x = 8; x < 128; x += 24) {
        acCtx.beginPath();
        acCtx.moveTo(x, y);
        acCtx.lineTo(x + 16, y);
        acCtx.lineTo(x + 16, y + 12);
        acCtx.lineTo(x + 6, y + 12);
        acCtx.stroke();
      }
    }
    // Crisp white sport glove piping + triangle accent motif
    acCtx.fillStyle = '#f8fafc';
    acCtx.fillRect(0, 0, 128, 10);
    acCtx.fillRect(0, 118, 128, 10);
    acCtx.strokeStyle = '#ffffff';
    acCtx.lineWidth = 3;
    acCtx.beginPath();
    acCtx.moveTo(42, 86);
    acCtx.lineTo(64, 42);
    acCtx.lineTo(86, 86);
    acCtx.closePath();
    acCtx.stroke();

    return {
      shellMap: toTex(shCan, true, 1, 1),
      accentMap: toTex(acCan, true, 1, 1),
      knuckleColor: 0x222825,
    };
  }

  if (skin === 'vice') {
    // Sport Gloves | Vice: charcoal-slate shell with cyan trim + hot magenta/cyan accent panels
    const [shCan, shCtx] = makeCanvas(128, 128);
    shCtx.fillStyle = '#1b1d26';
    shCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        shCtx.fillStyle = (x + y) % 16 === 0 ? '#262936' : '#181a22';
        shCtx.fillRect(x, y, 7, 7);
      }
    }
    shCtx.fillStyle = '#22d3ee';
    shCtx.fillRect(0, 0, 128, 18);
    shCtx.fillStyle = '#ec4899';
    shCtx.fillRect(0, 110, 128, 18);
    shCtx.fillStyle = '#f8fafc';
    shCtx.fillRect(0, 18, 128, 4);

    const [acCan, acCtx] = makeCanvas(128, 128);
    const viceGrad = acCtx.createLinearGradient(0, 0, 128, 128);
    viceGrad.addColorStop(0.0, '#ec4899');
    viceGrad.addColorStop(0.48, '#f43f8e');
    viceGrad.addColorStop(0.54, '#06b6d4');
    viceGrad.addColorStop(1.0, '#22d3ee');
    acCtx.fillStyle = viceGrad;
    acCtx.fillRect(0, 0, 128, 128);

    // Subtle sport diamond texture + white diagonal stripe
    acCtx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    for (let y = 0; y < 128; y += 14) {
      for (let x = 0; x < 128; x += 14) {
        acCtx.beginPath();
        acCtx.moveTo(x + 7, y + 2);
        acCtx.lineTo(x + 12, y + 7);
        acCtx.lineTo(x + 7, y + 12);
        acCtx.lineTo(x + 2, y + 7);
        acCtx.closePath();
        acCtx.fill();
      }
    }
    acCtx.strokeStyle = '#ffffff';
    acCtx.lineWidth = 4;
    acCtx.beginPath();
    acCtx.moveTo(0, 96);
    acCtx.lineTo(96, 0);
    acCtx.stroke();

    return {
      shellMap: toTex(shCan, true, 1, 1),
      accentMap: toTex(acCan, true, 1, 1),
      knuckleColor: 0x261d30,
    };
  }

  const palette =
    skin === 'crimson_weave'
      ? {
          base: '#18181b',
          gridA: '#222227',
          gridB: '#2a181b',
          accentBase: '#450a0a',
          accentLine: '#dc2626',
          highlight: '#f87171',
          knuckle: 0x3a1c1f,
        }
      : skin === 'cobalt_skulls'
        ? {
            base: '#161922',
            gridA: '#1e2431',
            gridB: '#182b48',
            accentBase: '#172554',
            accentLine: '#2563eb',
            highlight: '#60a5fa',
            knuckle: 0x223047,
          }
        : skin === 'omega_gold'
          ? {
              base: '#18181b',
              gridA: '#232327',
              gridB: '#2d2616',
              accentBase: '#422006',
              accentLine: '#d97706',
              highlight: '#fbbf24',
              knuckle: 0x352c1b,
            }
          : {
              base: '#1a1d22',
              gridA: '#23272e',
              gridB: '#2c323b',
              accentBase: '#1e293b',
              accentLine: '#475569',
              highlight: '#64748b',
              knuckle: 0x232830,
            };

  // Main ballistic glove shell texture (dark tactical leather & subtle micro-grain)
  const [shCan, shCtx] = makeCanvas(128, 128);
  shCtx.fillStyle = palette.base;
  shCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      shCtx.fillStyle = (x + y) % 16 === 0 ? palette.gridA : palette.gridB;
      shCtx.beginPath();
      shCtx.moveTo(x + 4, y + 0.5);
      shCtx.lineTo(x + 7.5, y + 4);
      shCtx.lineTo(x + 4, y + 7.5);
      shCtx.lineTo(x + 0.5, y + 4);
      shCtx.closePath();
      shCtx.fill();
    }
  }
  for (let i = 0; i < 400; i++) {
    const gx = hash(i * 3.7) * 128;
    const gy = hash(i * 8.1) * 128;
    shCtx.fillStyle = hash(i * 2.3) > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    shCtx.fillRect(gx, gy, 2, 2);
  }

  // Specialist-style backhand/cuff diamond-mesh accent texture
  const [acCan, acCtx] = makeCanvas(128, 128);
  acCtx.fillStyle = palette.accentBase;
  acCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      acCtx.fillStyle = palette.accentLine;
      acCtx.beginPath();
      acCtx.moveTo(x + 8, y + 2);
      acCtx.lineTo(x + 14, y + 8);
      acCtx.lineTo(x + 8, y + 14);
      acCtx.lineTo(x + 2, y + 8);
      acCtx.closePath();
      acCtx.fill();

      acCtx.strokeStyle = palette.highlight;
      acCtx.lineWidth = 0.8;
      acCtx.stroke();
    }
  }

  return {
    shellMap: toTex(shCan, true, 2, 2),
    accentMap: toTex(acCan, true, 2, 2),
    knuckleColor: palette.knuckle,
  };
}

function drawLotusFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  // Outer crimson petals
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI * 2) / 10 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(radius * 0.45, -radius * 0.38, radius, 0);
    ctx.quadraticCurveTo(radius * 0.45, radius * 0.38, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  // Inner coral-orange petals
  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(radius * 0.3, -radius * 0.24, radius * 0.62, 0);
    ctx.quadraticCurveTo(radius * 0.3, radius * 0.24, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  // Golden stamen center
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

export function createWildLotusTextures(): {
  bodyMap: THREE.CanvasTexture;
  furnitureMap: THREE.CanvasTexture;
  magMap: THREE.CanvasTexture;
} {
  const paintJadeBase = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.0, '#16874f');
    grad.addColorStop(0.45, '#24ab68');
    grad.addColorStop(1.0, '#127044');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle botanical leaf silhouettes
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(10, 54, 28, 0.48)' : 'rgba(34, 197, 94, 0.14)';
      ctx.beginPath();
      ctx.ellipse(
        hash(i * 4.1) * w,
        hash(i * 7.3) * h,
        16 + hash(i * 2.9) * 28,
        7 + hash(i * 5.7) * 14,
        hash(i) * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Golden-tan botanical vine border
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.bezierCurveTo(w * 0.28, h * 0.32, w * 0.68, h * 0.88, w, h * 0.44);
    ctx.stroke();

    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.28);
    ctx.bezierCurveTo(w * 0.35, h * 0.68, w * 0.7, h * 0.2, w, h * 0.62);
    ctx.stroke();
  };

  // Receiver & dust cover
  const [bCan, bCtx] = makeCanvas(256, 256);
  paintJadeBase(bCtx, 256, 256);
  drawLotusFlower(bCtx, 82, 132, 46);
  drawLotusFlower(bCtx, 186, 114, 34);
  drawLotusFlower(bCtx, 224, 188, 22);

  // Stock & handguard
  const [fCan, fCtx] = makeCanvas(256, 256);
  paintJadeBase(fCtx, 256, 256);
  drawLotusFlower(fCtx, 118, 128, 42);
  drawLotusFlower(fCtx, 206, 98, 28);
  drawLotusFlower(fCtx, 48, 168, 26);

  // Curved magazine with tan vertical spine & lotus blossoms
  const [mCan, mCtx] = makeCanvas(256, 256);
  paintJadeBase(mCtx, 256, 256);
  mCtx.fillStyle = '#c28840';
  mCtx.fillRect(108, 0, 22, 256);
  drawLotusFlower(mCtx, 128, 92, 34);
  drawLotusFlower(mCtx, 118, 188, 28);

  const bodyMap = toTex(bCan, true, 1, 1);
  const furnitureMap = toTex(fCan, true, 1, 1);
  const magMap = toTex(mCan, true, 1, 1);
  [bodyMap, furnitureMap, magMap].forEach((t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  });
  return { bodyMap, furnitureMap, magMap };
}

export function createAwpSkinTextures(skin: Exclude<AwpSkinId, 'default'>): {
  chassisMap: THREE.CanvasTexture;
  scopeMap: THREE.CanvasTexture;
  magMap: THREE.CanvasTexture;
} {
  if (skin === 'dragon_lore') {
    // AWP | Dragon Lore: royal amber-gold chassis, crimson dragon + Celtic trim
    const [cCan, cCtx] = makeCanvas(512, 256);
    const goldGrad = cCtx.createLinearGradient(0, 0, 512, 256);
    goldGrad.addColorStop(0.0, '#9a781c');
    goldGrad.addColorStop(0.45, '#d4a62a');
    goldGrad.addColorStop(0.85, '#b68920');
    goldGrad.addColorStop(1.0, '#785a14');
    cCtx.fillStyle = goldGrad;
    cCtx.fillRect(0, 0, 512, 256);

    // Celtic/checkered black border strip along bottom of chassis & forend
    cCtx.fillStyle = '#18181b';
    cCtx.fillRect(0, 212, 512, 44);
    for (let x = 0; x < 512; x += 24) {
      cCtx.fillStyle = '#eab308';
      cCtx.beginPath();
      cCtx.moveTo(x + 12, 218);
      cCtx.lineTo(x + 22, 234);
      cCtx.lineTo(x + 12, 250);
      cCtx.lineTo(x + 2, 234);
      cCtx.closePath();
      cCtx.fill();
    }

    // Flame breath sweeping forward toward barrel (-Z => left/right across UV)
    const fireGrad = cCtx.createLinearGradient(250, 90, 495, 110);
    fireGrad.addColorStop(0.0, 'rgba(254, 240, 138, 0.95)');
    fireGrad.addColorStop(0.4, 'rgba(249, 115, 22, 0.92)');
    fireGrad.addColorStop(1.0, 'rgba(185, 28, 28, 0.15)');
    cCtx.fillStyle = fireGrad;
    cCtx.beginPath();
    cCtx.moveTo(270, 112);
    cCtx.quadraticCurveTo(370, 55, 498, 92);
    cCtx.quadraticCurveTo(410, 132, 488, 160);
    cCtx.quadraticCurveTo(355, 152, 270, 126);
    cCtx.closePath();
    cCtx.fill();

    // Sinous crimson-scarlet Eastern Dragon across stock -> receiver
    cCtx.strokeStyle = '#991b1b';
    cCtx.lineWidth = 34;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    cCtx.moveTo(52, 168);
    cCtx.bezierCurveTo(118, 72, 178, 186, 258, 108);
    cCtx.stroke();

    cCtx.strokeStyle = '#dc2626';
    cCtx.lineWidth = 20;
    cCtx.beginPath();
    cCtx.moveTo(52, 168);
    cCtx.bezierCurveTo(118, 72, 178, 186, 258, 108);
    cCtx.stroke();

    // Dragon scales & golden dorsal ridge
    cCtx.strokeStyle = '#fde047';
    cCtx.lineWidth = 3.5;
    cCtx.beginPath();
    cCtx.moveTo(54, 154);
    cCtx.bezierCurveTo(118, 56, 178, 170, 256, 94);
    cCtx.stroke();

    // Dragon head & horns
    cCtx.fillStyle = '#b91c1c';
    cCtx.beginPath();
    cCtx.moveTo(242, 92);
    cCtx.lineTo(290, 96);
    cCtx.lineTo(274, 128);
    cCtx.lineTo(240, 120);
    cCtx.closePath();
    cCtx.fill();
    cCtx.fillStyle = '#fef08a';
    cCtx.beginPath();
    cCtx.arc(266, 104, 4, 0, Math.PI * 2);
    cCtx.fill();

    // Scope Celtic gold trim on dark steel
    const [sCan, sCtx] = makeCanvas(256, 256);
    sCtx.fillStyle = '#18181b';
    sCtx.fillRect(0, 0, 256, 256);
    sCtx.fillStyle = '#ca8a04';
    sCtx.fillRect(0, 106, 256, 44);
    for (let x = 0; x < 256; x += 24) {
      sCtx.fillStyle = '#18181b';
      sCtx.beginPath();
      sCtx.moveTo(x + 12, 112);
      sCtx.lineTo(x + 20, 128);
      sCtx.lineTo(x + 12, 144);
      sCtx.lineTo(x + 4, 128);
      sCtx.closePath();
      sCtx.fill();
    }

    const [mCan, mCtx] = makeCanvas(128, 128);
    mCtx.fillStyle = '#18181b';
    mCtx.fillRect(0, 0, 128, 128);
    mCtx.fillStyle = '#ca8a04';
    mCtx.fillRect(0, 0, 128, 28);
    mCtx.fillStyle = '#b91c1c';
    mCtx.fillRect(18, 48, 92, 14);

    const chassisMap = toTex(cCan, true, 1, 1);
    const scopeMap = toTex(sCan, true, 1, 1);
    const magMap = toTex(mCan, true, 1, 1);
    [chassisMap, scopeMap, magMap].forEach((t) => {
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
    });
    return { chassisMap, scopeMap, magMap };
  }

  // AWP | Asiimov: stark white body + matte charcoal blocks + sharp safety-orange slashes
  const [cCan, cCtx] = makeCanvas(512, 256);
  cCtx.fillStyle = '#f4f4f5';
  cCtx.fillRect(0, 0, 512, 256);

  // Clean panel lines
  cCtx.strokeStyle = '#d4d4d8';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(18, 18, 476, 220);

  // Charcoal-black geometric cutouts
  cCtx.fillStyle = '#18181b';
  cCtx.beginPath();
  cCtx.moveTo(0, 172);
  cCtx.lineTo(132, 172);
  cCtx.lineTo(176, 256);
  cCtx.lineTo(0, 256);
  cCtx.closePath();
  cCtx.fill();

  cCtx.beginPath();
  cCtx.moveTo(318, 0);
  cCtx.lineTo(426, 0);
  cCtx.lineTo(378, 114);
  cCtx.lineTo(274, 114);
  cCtx.closePath();
  cCtx.fill();

  // Sharp safety-orange Asiimov diagonal stripes
  cCtx.fillStyle = '#f97316';
  cCtx.beginPath();
  cCtx.moveTo(140, 0);
  cCtx.lineTo(246, 0);
  cCtx.lineTo(170, 256);
  cCtx.lineTo(76, 256);
  cCtx.closePath();
  cCtx.fill();

  cCtx.beginPath();
  cCtx.moveTo(278, 128);
  cCtx.lineTo(348, 128);
  cCtx.lineTo(298, 256);
  cCtx.lineTo(226, 256);
  cCtx.closePath();
  cCtx.fill();

  cCtx.fillRect(420, 128, 72, 26);

  // Subtle black technical stripes
  cCtx.fillStyle = '#18181b';
  cCtx.fillRect(198, 24, 52, 8);
  cCtx.fillRect(198, 40, 34, 6);

  // Scope Asiimov white + orange bands
  const [sCan, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#f4f4f5';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.fillStyle = '#18181b';
  sCtx.fillRect(0, 0, 256, 48);
  sCtx.fillRect(0, 208, 256, 48);
  sCtx.fillStyle = '#f97316';
  sCtx.fillRect(0, 96, 256, 52);

  // Mag Asiimov white + orange tip
  const [mCan, mCtx] = makeCanvas(128, 128);
  mCtx.fillStyle = '#f4f4f5';
  mCtx.fillRect(0, 0, 128, 128);
  mCtx.fillStyle = '#18181b';
  mCtx.fillRect(0, 0, 128, 36);
  mCtx.fillStyle = '#f97316';
  mCtx.fillRect(0, 86, 128, 42);

  const chassisMap = toTex(cCan, true, 1, 1);
  const scopeMap = toTex(sCan, true, 1, 1);
  const magMap = toTex(mCan, true, 1, 1);
  [chassisMap, scopeMap, magMap].forEach((t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  });
  return { chassisMap, scopeMap, magMap };
}

export function createWeaponMaterialPack(): WeaponMaterialPack {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  // 1. Brushed & Parkerized Gunmetal (Albedo + Roughness + Bump)
  const [gmCan, gmCtx] = makeCanvas(256, 256);
  const [gmBCan, gmBCtx] = makeCanvas(256, 256);
  gmCtx.fillStyle = '#333840';
  gmCtx.fillRect(0, 0, 256, 256);
  gmBCtx.fillStyle = '#808080';
  gmBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const streak = Math.floor((hash(y * 1.3) - 0.5) * 18);
    const v = 50 + streak;
    gmCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
    gmCtx.fillRect(0, y, 256, 1);
    const bv = 128 + streak * 2;
    gmBCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    gmBCtx.fillRect(0, y, 256, 1);
  }
  // Micro-pitting & subtle wear
  for (let i = 0; i < 1600; i++) {
    const x = hash(i * 3.1) * 256;
    const y = hash(i * 7.7) * 256;
    const bright = hash(i * 11.3) > 0.85;
    gmCtx.fillStyle = bright ? 'rgba(130,140,152,0.16)' : 'rgba(20,22,26,0.22)';
    gmCtx.fillRect(x, y, 2 + hash(i) * 8, 1);
  }
  const gmMap = toTex(gmCan, true, 2, 2);
  const gmBump = toTex(gmBCan, false, 2, 2);
  textures.push(gmMap, gmBump);

  // 2. Forged Dark Steel (subtle machined grain)
  const [dsCan, dsCtx] = makeCanvas(256, 256);
  dsCtx.fillStyle = '#1b1e23';
  dsCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const delta = Math.floor((hash(y * 4.7) - 0.5) * 12);
    dsCtx.fillStyle = `rgb(${26 + delta}, ${29 + delta}, ${34 + delta})`;
    dsCtx.fillRect(0, y, 256, 2);
  }
  const dsMap = toTex(dsCan, true, 2, 2);
  textures.push(dsMap);

  // 3. Laminated Birch/Mahogany AK Wood (rich layered streaks + pores)
  const [wdCan, wdCtx] = makeCanvas(256, 256);
  const [wdBCan, wdBCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#74391a';
  wdCtx.fillRect(0, 0, 256, 256);
  wdBCtx.fillStyle = '#808080';
  wdBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const wave = Math.sin(y * 0.14) * 14 + Math.sin(y * 0.43) * 7 + (hash(y) - 0.5) * 10;
    const r = Math.min(255, Math.max(0, Math.floor(118 + wave * 1.4)));
    const g = Math.min(255, Math.max(0, Math.floor(58 + wave * 0.75)));
    const b = Math.min(255, Math.max(0, Math.floor(26 + wave * 0.35)));
    wdCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    wdCtx.fillRect(0, y, 256, 1);

    const bv = Math.min(255, Math.max(0, Math.floor(128 + wave * 2.2)));
    wdBCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    wdBCtx.fillRect(0, y, 256, 1);
  }
  // Darker laminate ply bands & pores
  for (let i = 0; i < 420; i++) {
    const x = hash(i * 5.2) * 256;
    const y = hash(i * 9.8) * 256;
    wdCtx.fillStyle = 'rgba(42, 16, 6, 0.28)';
    wdCtx.fillRect(x, y, 14 + hash(i) * 24, 1.5);
  }
  const wdMap = toTex(wdCan, true, 2, 1);
  const wdBump = toTex(wdBCan, false, 2, 1);
  textures.push(wdMap, wdBump);

  // 4. Mottled Bakelite (AK magazine & grip)
  const [bkCan, bkCtx] = makeCanvas(128, 128);
  bkCtx.fillStyle = '#8a391b';
  bkCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    const x = hash(i * 2.1) * 128;
    const y = hash(i * 6.3) * 128;
    const w = 6 + hash(i * 3.7) * 22;
    const h = 3 + hash(i * 8.1) * 10;
    bkCtx.fillStyle = hash(i * 1.9) > 0.45 ? 'rgba(164, 72, 28, 0.35)' : 'rgba(72, 24, 12, 0.32)';
    bkCtx.fillRect(x, y, w, h);
  }
  const bkMap = toTex(bkCan, true, 1, 1);
  textures.push(bkMap);

  // 5. Stippled / Knurled Polymer (Grips, rails, stocks)
  const [stCan, stCtx] = makeCanvas(128, 128);
  const [stBCan, stBCtx] = makeCanvas(128, 128);
  stCtx.fillStyle = '#1b1d22';
  stCtx.fillRect(0, 0, 128, 128);
  stBCtx.fillStyle = '#555555';
  stBCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    for (let x = 0; x < 128; x += 6) {
      const off = (y / 6) % 2 === 0 ? 0 : 3;
      stCtx.fillStyle = '#282b32';
      stCtx.fillRect((x + off) % 128, y, 3, 3);
      stBCtx.fillStyle = '#c8c8c8';
      stBCtx.fillRect((x + off) % 128, y, 3, 3);
    }
  }
  const stMap = toTex(stCan, true, 4, 4);
  const stBump = toTex(stBCan, false, 4, 4);
  textures.push(stMap, stBump);

  // 6. Multicam / Tactical Ripstop Sleeve Fabric
  const [slCan, slCtx] = makeCanvas(256, 256);
  const [slBCan, slBCtx] = makeCanvas(256, 256);
  slCtx.fillStyle = '#4c523c';
  slCtx.fillRect(0, 0, 256, 256);
  const camoColors = ['#696249', '#3a412e', '#7c745a', '#2e3026', '#8d8469'];
  for (let i = 0; i < 65; i++) {
    slCtx.fillStyle = camoColors[i % camoColors.length];
    slCtx.beginPath();
    const cx = hash(i * 4.3) * 256;
    const cy = hash(i * 7.9) * 256;
    const rx = 14 + hash(i * 2.7) * 34;
    const ry = 8 + hash(i * 5.5) * 22;
    slCtx.ellipse(cx, cy, rx, ry, hash(i) * Math.PI, 0, Math.PI * 2);
    slCtx.fill();
  }
  // Ripstop grid weave
  slBCtx.fillStyle = '#787878';
  slBCtx.fillRect(0, 0, 256, 256);
  slCtx.strokeStyle = 'rgba(20, 24, 18, 0.16)';
  slBCtx.lineWidth = 1;
  slBCtx.strokeStyle = '#a8a8a8';
  slBCtx.lineWidth = 1;
  for (let i = 0; i < 256; i += 8) {
    slCtx.beginPath();
    slCtx.moveTo(i, 0);
    slCtx.lineTo(i, 256);
    slCtx.moveTo(0, i);
    slCtx.lineTo(256, i);
    slCtx.stroke();

    slBCtx.beginPath();
    slBCtx.moveTo(i, 0);
    slBCtx.lineTo(i, 256);
    slBCtx.moveTo(0, i);
    slBCtx.lineTo(256, i);
    slBCtx.stroke();
  }
  const slMap = toTex(slCan, true, 2, 2);
  const slBump = toTex(slBCan, false, 2, 2);
  textures.push(slMap, slBump);

  // 7. Carbon-Fiber Weave for Knuckle Armor
  const [cfCan, cfCtx] = makeCanvas(64, 64);
  cfCtx.fillStyle = '#181a1e';
  cfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cfCtx.fillStyle = (x + y) % 16 === 0 ? '#2f343d' : '#1e2127';
      cfCtx.fillRect(x, y, 7, 4);
      cfCtx.fillStyle = (x + y) % 16 === 0 ? '#23272e' : '#333842';
      cfCtx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const cfMap = toTex(cfCan, true, 3, 3);
  textures.push(cfMap);

  // 8. Perforated Heat-Shield Texture (shotgun barrel shroud)
  const [hsCan, hsCtx] = makeCanvas(128, 128);
  const [hsBCan, hsBCtx] = makeCanvas(128, 128);
  hsCtx.fillStyle = '#2d323a';
  hsCtx.fillRect(0, 0, 128, 128);
  hsBCtx.fillStyle = '#b0b0b0';
  hsBCtx.fillRect(0, 0, 128, 128);
  for (let y = 16; y < 128; y += 32) {
    for (let x = 16; x < 128; x += 32) {
      const off = (y / 32) % 2 === 0 ? 0 : 16;
      hsCtx.fillStyle = '#0c0d10';
      hsCtx.beginPath();
      hsCtx.arc((x + off) % 128, y, 8, 0, Math.PI * 2);
      hsCtx.fill();

      hsBCtx.fillStyle = '#202020';
      hsBCtx.beginPath();
      hsBCtx.arc((x + off) % 128, y, 8, 0, Math.PI * 2);
      hsBCtx.fill();
    }
  }
  const hsMap = toTex(hsCan, true, 2, 4);
  const hsBump = toTex(hsBCan, false, 2, 4);
  textures.push(hsMap, hsBump);

  // 9. EOTech 65-MOA Holographic Reticle Sprite
  const [retCan, retCtx] = makeCanvas(128, 128);
  retCtx.clearRect(0, 0, 128, 128);
  retCtx.strokeStyle = 'rgba(255, 50, 40, 0.95)';
  retCtx.lineWidth = 4;
  retCtx.beginPath();
  retCtx.arc(64, 64, 34, 0, Math.PI * 2);
  retCtx.stroke();
  // 4 cardinal hash ticks on the circle
  retCtx.fillStyle = '#ff3b30';
  retCtx.fillRect(62, 20, 4, 14);
  retCtx.fillRect(62, 94, 4, 14);
  retCtx.fillRect(20, 62, 14, 4);
  retCtx.fillRect(94, 62, 14, 4);
  // 1 MOA crisp center dot
  retCtx.beginPath();
  retCtx.arc(64, 64, 4, 0, Math.PI * 2);
  retCtx.fill();
  const retTex = new THREE.CanvasTexture(retCan);
  retTex.colorSpace = THREE.SRGBColorSpace;
  retTex.needsUpdate = true;
  textures.push(retTex);

  // 10. Tactical Wrist Watch Dial
  const [wCan, wCtx] = makeCanvas(128, 128);
  wCtx.fillStyle = '#0e1116';
  wCtx.beginPath();
  wCtx.arc(64, 64, 60, 0, Math.PI * 2);
  wCtx.fill();
  wCtx.strokeStyle = '#363b42';
  wCtx.lineWidth = 6;
  wCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    wCtx.strokeStyle = i % 3 === 0 ? '#4ade80' : '#94a3b8';
    wCtx.lineWidth = i % 3 === 0 ? 4 : 2;
    wCtx.beginPath();
    wCtx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
    wCtx.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51);
    wCtx.stroke();
  }
  wCtx.strokeStyle = '#e2e8f0';
  wCtx.lineWidth = 4;
  wCtx.beginPath();
  wCtx.moveTo(64, 64);
  wCtx.lineTo(64, 34);
  wCtx.moveTo(64, 64);
  wCtx.lineTo(90, 56);
  wCtx.stroke();
  const watchTex = new THREE.CanvasTexture(wCan);
  watchTex.colorSpace = THREE.SRGBColorSpace;
  watchTex.needsUpdate = true;
  textures.push(watchTex);

  // 11. CS2 Knife Blade Finish Map (defaults to Galaxy / Cosmic finish)
  let kbMap = createKnifeSkinTexture('galaxy');
  textures.push(kbMap);

  // 12. Tactical Glove Maps (defaults to Stealth Ops)
  let gloveTex = createGloveTextures('stealth');
  textures.push(gloveTex.shellMap, gloveTex.accentMap);

  // Instantiate calibrated PBR materials
  const matGunmetal = new THREE.MeshPhysicalMaterial({
    map: gmMap,
    bumpMap: gmBump,
    bumpScale: 0.002,
    roughness: 0.34,
    metalness: 0.88,
    anisotropy: 0.65,
  });
  const matDarkSteel = new THREE.MeshPhysicalMaterial({
    map: dsMap,
    bumpMap: gmBump,
    bumpScale: 0.0014,
    roughness: 0.27,
    metalness: 0.92,
    anisotropy: 0.55,
  });
  const matChromeBolt = new THREE.MeshPhysicalMaterial({
    color: 0xb6c0cb,
    roughness: 0.16,
    metalness: 0.96,
    anisotropy: 0.8,
  });
  const matPolymer = new THREE.MeshStandardMaterial({
    map: stMap,
    bumpMap: stBump,
    bumpScale: 0.003,
    roughness: 0.86,
    metalness: 0.05,
  });
  const matRubber = new THREE.MeshStandardMaterial({
    color: 0x121316,
    bumpMap: stBump,
    bumpScale: 0.0025,
    roughness: 0.95,
    metalness: 0.02,
  });
  const matWood = new THREE.MeshPhysicalMaterial({
    map: wdMap,
    bumpMap: wdBump,
    bumpScale: 0.003,
    roughness: 0.54,
    metalness: 0.04,
    clearcoat: 0.36,
    clearcoatRoughness: 0.3,
  });
  const matBakelite = new THREE.MeshPhysicalMaterial({
    map: bkMap,
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
  });
  const matTan = new THREE.MeshStandardMaterial({
    color: 0x9c8864,
    bumpMap: stBump,
    bumpScale: 0.0012,
    roughness: 0.72,
    metalness: 0.1,
  });

  // Dedicated skinnable materials for AK-47 (AKR) and AWM (Sniper Rifle)
  let akSkinTex: { bodyMap: THREE.CanvasTexture; furnitureMap: THREE.CanvasTexture; magMap: THREE.CanvasTexture } | null = null;
  const matAkBody = new THREE.MeshPhysicalMaterial({
    map: gmMap,
    bumpMap: gmBump,
    bumpScale: 0.002,
    roughness: 0.34,
    metalness: 0.88,
    anisotropy: 0.65,
  });
  const matAkFurniture = new THREE.MeshPhysicalMaterial({
    map: wdMap,
    bumpMap: wdBump,
    bumpScale: 0.003,
    roughness: 0.52,
    metalness: 0.06,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
  });
  const matAkMag = new THREE.MeshPhysicalMaterial({
    map: bkMap,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.32,
    clearcoatRoughness: 0.32,
  });
  const matAkAccent = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: dsMap,
    bumpMap: gmBump,
    bumpScale: 0.0014,
    roughness: 0.27,
    metalness: 0.92,
    anisotropy: 0.55,
  });

  let awpSkinTex: { chassisMap: THREE.CanvasTexture; scopeMap: THREE.CanvasTexture; magMap: THREE.CanvasTexture } | null = null;
  const matAwpChassis = new THREE.MeshPhysicalMaterial({
    color: 0x9c8864,
    bumpMap: stBump,
    bumpScale: 0.0012,
    roughness: 0.62,
    metalness: 0.14,
    clearcoat: 0.22,
  });
  const matAwpScope = new THREE.MeshPhysicalMaterial({
    map: dsMap,
    bumpMap: gmBump,
    bumpScale: 0.0014,
    roughness: 0.28,
    metalness: 0.85,
    anisotropy: 0.5,
  });
  const matAwpMag = new THREE.MeshStandardMaterial({
    map: dsMap,
    roughness: 0.45,
    metalness: 0.5,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xc9a13a,
    roughness: 0.24,
    metalness: 0.92,
  });
  const matShellRed = new THREE.MeshStandardMaterial({
    color: 0xa3211e,
    roughness: 0.52,
    metalness: 0.08,
  });
  const matHeatShield = new THREE.MeshStandardMaterial({
    map: hsMap,
    bumpMap: hsBump,
    bumpScale: 0.004,
    roughness: 0.35,
    metalness: 0.84,
  });
  const matLens = new THREE.MeshPhysicalMaterial({
    color: 0x124e6b,
    roughness: 0.04,
    metalness: 0.22,
    emissive: 0x0a2e42,
    emissiveIntensity: 0.75,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const matOpticGlass = new THREE.MeshPhysicalMaterial({
    color: 0x2a88aa,
    roughness: 0.04,
    metalness: 0.15,
    emissive: 0x0f3b4d,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const matHoloReticle = new THREE.MeshBasicMaterial({
    map: retTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const matTritium = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const matRedDot = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff2d20,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });
  const matSleeve = new THREE.MeshStandardMaterial({
    map: slMap,
    bumpMap: slBump,
    bumpScale: 0.0035,
    roughness: 0.9,
    metalness: 0.02,
  });
  const matGlove = new THREE.MeshStandardMaterial({
    map: gloveTex.shellMap,
    bumpMap: stBump,
    bumpScale: 0.0028,
    roughness: 0.68,
    metalness: 0.1,
  });
  const matGloveAccent = new THREE.MeshStandardMaterial({
    map: gloveTex.accentMap,
    bumpMap: stBump,
    bumpScale: 0.0022,
    roughness: 0.56,
    metalness: 0.16,
  });
  const matGlovePad = new THREE.MeshPhysicalMaterial({
    color: gloveTex.knuckleColor,
    map: cfMap,
    roughness: 0.34,
    metalness: 0.28,
    clearcoat: 0.42,
  });
  const matWatchDial = new THREE.MeshStandardMaterial({
    map: watchTex,
    roughness: 0.2,
    metalness: 0.15,
    emissive: 0x0b1a12,
    emissiveIntensity: 0.45,
  });
  const matKarambitBlade = new THREE.MeshPhysicalMaterial({
    map: kbMap,
    bumpMap: gmBump,
    bumpScale: 0.0009,
    roughness: 0.16,
    metalness: 0.94,
    anisotropy: 0.85,
    clearcoat: 0.45,
    clearcoatRoughness: 0.12,
  });
  const matKarambitEdge = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.09,
    metalness: 0.98,
    anisotropy: 0.9,
  });

  materials.push(
    matGunmetal,
    matDarkSteel,
    matChromeBolt,
    matPolymer,
    matRubber,
    matWood,
    matBakelite,
    matTan,
    matAkBody,
    matAkFurniture,
    matAkMag,
    matAkAccent,
    matAwpChassis,
    matAwpScope,
    matAwpMag,
    matBrass,
    matShellRed,
    matHeatShield,
    matLens,
    matOpticGlass,
    matHoloReticle,
    matTritium,
    matRedDot,
    matSleeve,
    matGlove,
    matGloveAccent,
    matGlovePad,
    matWatchDial,
    matKarambitBlade,
    matKarambitEdge,
  );

  return {
    matGunmetal,
    matDarkSteel,
    matChromeBolt,
    matPolymer,
    matRubber,
    matWood,
    matBakelite,
    matTan,
    matAkBody,
    matAkFurniture,
    matAkMag,
    matAkAccent,
    matAwpChassis,
    matAwpScope,
    matAwpMag,
    matBrass,
    matShellRed,
    matHeatShield,
    matLens,
    matOpticGlass,
    matHoloReticle,
    matTritium,
    matRedDot,
    matSleeve,
    matGlove,
    matGloveAccent,
    matGlovePad,
    matWatchDial,
    matKarambitBlade,
    matKarambitEdge,
    setKnifeSkin: (skin: KnifeSkinId) => {
      const nextMap = createKnifeSkinTexture(skin);
      kbMap.dispose();
      kbMap = nextMap;
      matKarambitBlade.map = nextMap;
      matKarambitBlade.needsUpdate = true;
    },
    setGloveSkin: (skin: GloveSkinId) => {
      const next = createGloveTextures(skin);
      gloveTex.shellMap.dispose();
      gloveTex.accentMap.dispose();
      gloveTex = next;
      matGlove.map = next.shellMap;
      matGlove.needsUpdate = true;
      matGloveAccent.map = next.accentMap;
      matGloveAccent.needsUpdate = true;
      matGlovePad.color.setHex(next.knuckleColor);
      matGlovePad.needsUpdate = true;
    },
    setAkSkin: (skin: AkSkinId) => {
      if (akSkinTex) {
        akSkinTex.bodyMap.dispose();
        akSkinTex.furnitureMap.dispose();
        akSkinTex.magMap.dispose();
        akSkinTex = null;
      }
      if (skin === 'wild_lotus') {
        const next = createWildLotusTextures();
        akSkinTex = next;
        matAkBody.map = next.bodyMap;
        matAkBody.metalness = 0.35;
        matAkBody.roughness = 0.36;
        matAkBody.clearcoat = 0.42;
        matAkFurniture.map = next.furnitureMap;
        matAkFurniture.metalness = 0.14;
        matAkFurniture.roughness = 0.42;
        matAkMag.map = next.magMap;
        matAkAccent.map = null;
        matAkAccent.color.setHex(0x219e5f);
        matAkAccent.metalness = 0.42;
        matAkAccent.roughness = 0.34;
        matAkAccent.clearcoat = 0.35;
      } else {
        matAkBody.map = gmMap;
        matAkBody.metalness = 0.88;
        matAkBody.roughness = 0.34;
        matAkBody.clearcoat = 0;
        matAkFurniture.map = wdMap;
        matAkFurniture.metalness = 0.04;
        matAkFurniture.roughness = 0.54;
        matAkMag.map = bkMap;
        matAkAccent.map = dsMap;
        matAkAccent.color.setHex(0xffffff);
        matAkAccent.metalness = 0.92;
        matAkAccent.roughness = 0.27;
        matAkAccent.clearcoat = 0;
      }
      matAkBody.needsUpdate = true;
      matAkFurniture.needsUpdate = true;
      matAkMag.needsUpdate = true;
      matAkAccent.needsUpdate = true;
    },
    setAwpSkin: (skin: AwpSkinId) => {
      if (awpSkinTex) {
        awpSkinTex.chassisMap.dispose();
        awpSkinTex.scopeMap.dispose();
        awpSkinTex.magMap.dispose();
        awpSkinTex = null;
      }
      if (skin === 'default') {
        matAwpChassis.map = null;
        matAwpChassis.color.setHex(0x9c8864);
        matAwpChassis.roughness = 0.68;
        matAwpChassis.metalness = 0.1;
        matAwpScope.map = dsMap;
        matAwpScope.metalness = 0.85;
        matAwpScope.roughness = 0.28;
        matAwpMag.map = dsMap;
      } else {
        const next = createAwpSkinTextures(skin);
        awpSkinTex = next;
        matAwpChassis.map = next.chassisMap;
        matAwpChassis.color.setHex(0xffffff);
        matAwpChassis.roughness = skin === 'dragon_lore' ? 0.36 : 0.42;
        matAwpChassis.metalness = skin === 'dragon_lore' ? 0.42 : 0.14;
        matAwpScope.map = next.scopeMap;
        matAwpScope.metalness = skin === 'dragon_lore' ? 0.55 : 0.22;
        matAwpScope.roughness = 0.34;
        matAwpMag.map = next.magMap;
      }
      matAwpChassis.needsUpdate = true;
      matAwpScope.needsUpdate = true;
      matAwpMag.needsUpdate = true;
    },
    dispose: () => {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      kbMap.dispose();
      gloveTex.shellMap.dispose();
      gloveTex.accentMap.dispose();
      if (akSkinTex) {
        akSkinTex.bodyMap.dispose();
        akSkinTex.furnitureMap.dispose();
        akSkinTex.magMap.dispose();
      }
      if (awpSkinTex) {
        awpSkinTex.chassisMap.dispose();
        awpSkinTex.scopeMap.dispose();
        awpSkinTex.magMap.dispose();
      }
    },
  };
}
