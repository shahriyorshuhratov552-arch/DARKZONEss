import * as THREE from 'three';

export interface ProceduralTexturePack {
  groundMap: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  metalPanelMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  helipadMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTexturePack {
  const all: THREE.Texture[] = [];

  // 1. Arid military ground (sand/gravel) + bump
  const [gCan, gCtx] = makeCanvas(256, 256);
  const [gbCan, gbCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#8b7b62';
  gCtx.fillRect(0, 0, 256, 256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 1 + Math.random() * 3;
    const shade = Math.floor(110 + Math.random() * 55);
    gCtx.fillStyle = `rgb(${shade + 18}, ${shade + 4}, ${shade - 16})`;
    gCtx.fillRect(x, y, s, s);
    const bVal = Math.floor(95 + Math.random() * 75);
    gbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    gbCtx.fillRect(x, y, s, s);
  }
  const groundMap = configureTex(gCan, true, 36, 36, maxAniso);
  const groundBump = configureTex(gbCan, false, 36, 36, maxAniso);
  all.push(groundMap, groundBump);

  // 2. Asphalt road with center dashed line
  const [aCan, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#2d3138';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 36 + Math.floor(Math.random() * 24);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Edge lines
  aCtx.fillStyle = '#a3a39a';
  aCtx.fillRect(10, 0, 5, 256);
  aCtx.fillRect(241, 0, 5, 256);
  // Center yellow dashes
  aCtx.fillStyle = '#d4a338';
  aCtx.fillRect(125, 20, 6, 86);
  aCtx.fillRect(125, 148, 6, 86);
  const asphaltMap = configureTex(aCan, true, 1, 10, maxAniso);
  all.push(asphaltMap);

  // 3. Concrete wall panels + bump
  const [cCan, cCtx] = makeCanvas(256, 256);
  const [cbCan, cbCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#7e7d77';
  cCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#8a8a8a';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 108 + Math.floor(Math.random() * 34);
    cCtx.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  cCtx.strokeStyle = '#585752';
  cCtx.lineWidth = 3;
  cbCtx.strokeStyle = '#404040';
  cbCtx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(256, y);
    cCtx.stroke();
    cbCtx.beginPath();
    cbCtx.moveTo(0, y);
    cbCtx.lineTo(256, y);
    cbCtx.stroke();
  }
  for (let x = 0; x <= 256; x += 128) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, 256);
    cCtx.stroke();
    cbCtx.beginPath();
    cbCtx.moveTo(x, 0);
    cbCtx.lineTo(x, 256);
    cbCtx.stroke();
  }
  const concreteMap = configureTex(cCan, true, 2, 2, maxAniso);
  const concreteBump = configureTex(cbCan, false, 2, 2, maxAniso);
  all.push(concreteMap, concreteBump);

  // 4. Corrugated hangar metal
  const [mCan, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#4d5852';
  mCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    mCtx.fillStyle = '#3b453f';
    mCtx.fillRect(x, 0, 6, 256);
    mCtx.fillStyle = '#5e6a63';
    mCtx.fillRect(x + 6, 0, 4, 256);
  }
  mCtx.fillStyle = 'rgba(20, 22, 20, 0.25)';
  mCtx.fillRect(0, 126, 256, 4);
  const metalPanelMap = configureTex(mCan, true, 3, 2, maxAniso);
  all.push(metalPanelMap);

  // 5. Military Supply Crate
  const [crCan, crCtx] = makeCanvas(256, 256);
  crCtx.fillStyle = '#525d3f';
  crCtx.fillRect(0, 0, 256, 256);
  crCtx.strokeStyle = '#353d28';
  crCtx.lineWidth = 18;
  crCtx.strokeRect(9, 9, 238, 238);
  crCtx.lineWidth = 10;
  crCtx.beginPath();
  crCtx.moveTo(18, 18);
  crCtx.lineTo(238, 238);
  crCtx.moveTo(238, 18);
  crCtx.lineTo(18, 238);
  crCtx.stroke();
  crCtx.fillStyle = '#d4aa3b';
  crCtx.fillRect(96, 114, 64, 28);
  const crateMap = configureTex(crCan, true, 1, 1, maxAniso);
  all.push(crateMap);

  // 6. Helipad Decal
  const [hCan, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#363b40';
  hCtx.fillRect(0, 0, 512, 512);
  hCtx.strokeStyle = '#d6a438';
  hCtx.lineWidth = 22;
  hCtx.beginPath();
  hCtx.arc(256, 256, 210, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.fillStyle = '#e5e3dc';
  hCtx.fillRect(156, 136, 44, 240);
  hCtx.fillRect(312, 136, 44, 240);
  hCtx.fillRect(190, 234, 132, 44);
  const helipadMap = configureTex(hCan, true, 1, 1, maxAniso);
  helipadMap.wrapS = THREE.ClampToEdgeWrapping;
  helipadMap.wrapT = THREE.ClampToEdgeWrapping;
  all.push(helipadMap);

  // 7. Radial Contact Shadow
  const [sCan, sCtx] = makeCanvas(128, 128);
  const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(sCan);
  contactShadowMap.needsUpdate = true;
  all.push(contactShadowMap);

  return {
    groundMap,
    groundBump,
    asphaltMap,
    concreteMap,
    concreteBump,
    metalPanelMap,
    crateMap,
    helipadMap,
    contactShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
