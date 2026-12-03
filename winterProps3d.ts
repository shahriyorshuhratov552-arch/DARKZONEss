import * as THREE from 'three';
import type { AABBCollider } from './types';

function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.45, 'rgba(225, 242, 255, 0.85)');
  grad.addColorStop(1.0, 'rgba(200, 230, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SnowSystemOptions {
  halfW: number;
  halfD: number;
  minY: number;
  maxY: number;
  count: number;
  size: number;
  fallSpeed?: number;
  opacity?: number;
}

export class WinterSnowSystem {
  public readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;
  private readonly swayPhases: Float32Array;
  private readonly halfW: number;
  private readonly halfD: number;
  private readonly minY: number;
  private readonly maxY: number;
  private readonly count: number;

  constructor(opts: SnowSystemOptions) {
    this.halfW = opts.halfW;
    this.halfD = opts.halfD;
    this.minY = opts.minY;
    this.maxY = opts.maxY;
    this.count = opts.count;

    this.positions = new Float32Array(this.count * 3);
    this.speeds = new Float32Array(this.count);
    this.swayPhases = new Float32Array(this.count);

    const baseSpeed = opts.fallSpeed ?? 2.3;
    const spanY = Math.max(1, this.maxY - this.minY);
    for (let i = 0; i < this.count; i++) {
      // Deterministic pseudo-random distribution so snowflakes start well spread out
      const h1 = ((i * 2654435761) >>> 0) / 4294967295;
      const h2 = ((i * 2246822519) >>> 0) / 4294967295;
      const h3 = ((i * 3266489917) >>> 0) / 4294967295;
      this.positions[i * 3] = (h1 * 2 - 1) * this.halfW;
      this.positions[i * 3 + 1] = this.minY + h2 * spanY;
      this.positions[i * 3 + 2] = (h3 * 2 - 1) * this.halfD;
      this.speeds[i] = baseSpeed * (0.65 + (i % 7) * 0.11);
      this.swayPhases[i] = (i % 31) * 0.42;
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.posAttr);

    this.texture = createSnowflakeTexture();
    this.material = new THREE.PointsMaterial({
      color: 0xf4f9ff,
      map: this.texture,
      size: opts.size,
      transparent: true,
      opacity: opts.opacity ?? 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  public setEnabled(enabled: boolean): void {
    this.points.visible = enabled;
  }

  public update(dt: number, elapsed: number): void {
    if (!this.points.visible || dt <= 0) return;
    const safeDt = Math.min(dt, 0.05);
    const pos = this.positions;
    const minY = this.minY;
    const maxY = this.maxY;
    const hw = this.halfW;
    const hd = this.halfD;

    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      const phase = this.swayPhases[i];
      pos[idx] += Math.sin(elapsed * 1.15 + phase) * 0.55 * safeDt;
      pos[idx + 1] -= this.speeds[i] * safeDt;
      pos[idx + 2] += Math.cos(elapsed * 0.9 + phase * 1.3) * 0.42 * safeDt;

      if (pos[idx + 1] < minY) {
        pos[idx + 1] = maxY;
      }
      if (pos[idx] > hw) pos[idx] -= hw * 2;
      else if (pos[idx] < -hw) pos[idx] += hw * 2;
      if (pos[idx + 2] > hd) pos[idx + 2] -= hd * 2;
      else if (pos[idx + 2] < -hd) pos[idx + 2] += hd * 2;
    }
    this.posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}

export interface FestivePineHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildFestivePineTree(
  pos: THREE.Vector3,
  scale: number,
  shadowsEnabled: boolean,
  colliders?: AABBCollider[],
  raycastMeshes?: THREE.Object3D[],
  registerCollider = true,
  idPrefix = 'xmas_tree',
): FestivePineHandle {
  const group = new THREE.Group();
  group.position.copy(pos);
  group.scale.setScalar(scale);

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const matTrunk = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92, metalness: 0.04 }),
  );
  const matNeedles = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x164e32, roughness: 0.85, metalness: 0.05 }),
  );
  const matSnowCap = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.72, metalness: 0.04 }),
  );
  const matStar = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.7,
    }),
  );
  const baubleColors = [0xef4444, 0x38bdf8, 0xfacc15, 0xec4899];
  const baubleMats = baubleColors.map((hex) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.55,
      }),
    ),
  );

  // Trunk
  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 10)), matTrunk);
  trunk.position.y = 0.675;
  trunk.castShadow = shadowsEnabled;
  trunk.receiveShadow = shadowsEnabled;
  group.add(trunk);

  // 3 stacked pine foliage tiers with snow-dusted caps
  const tiers: Array<[number, number, number]> = [
    [1.65, 2.0, 1.8],
    [1.28, 1.75, 3.0],
    [0.88, 1.45, 4.05],
  ];
  tiers.forEach(([r, h, y], idx) => {
    const foliage = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(r, h, 9)), matNeedles);
    foliage.position.y = y;
    foliage.rotation.y = idx * 0.45;
    foliage.castShadow = shadowsEnabled;
    foliage.receiveShadow = shadowsEnabled;
    group.add(foliage);

    const snowTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(r * 0.64, h * 0.46, 9)), matSnowCap);
    snowTip.position.y = y + h * 0.28;
    snowTip.rotation.y = idx * 0.45;
    group.add(snowTip);
  });

  // Baubles around lower & middle tiers
  const baubleGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  for (let i = 0; i < 10; i++) {
    const tier = i < 6 ? tiers[0] : tiers[1];
    const ang = (i / (i < 6 ? 6 : 4)) * Math.PI * 2 + (i >= 6 ? 0.4 : 0);
    const radius = tier[0] * 0.78;
    const b = new THREE.Mesh(baubleGeo, baubleMats[i % baubleMats.length]);
    b.position.set(
      Math.cos(ang) * radius,
      tier[2] - tier[1] * 0.25,
      Math.sin(ang) * radius,
    );
    group.add(b);
  }

  // Glowing New Year Star at apex
  const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), matStar);
  star.position.y = 4.95;
  group.add(star);

  // Two wrapped gift boxes nestled beneath the branches
  const matRibbon = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4, metalness: 0.35 }));
  const giftSpecs: Array<{ x: number; z: number; s: number; color: number }> = [
    { x: -0.78, z: 0.56, s: 0.48, color: 0xdc2626 },
    { x: 0.72, z: 0.62, s: 0.42, color: 0x0284c7 },
  ];
  for (const g of giftSpecs) {
    const gMat = trackMat(new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.52, metalness: 0.15 }));
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(g.s, g.s, g.s)), gMat);
    box.position.set(g.x, g.s / 2, g.z);
    box.rotation.y = g.x * 0.5;
    box.castShadow = shadowsEnabled;
    group.add(box);

    const ribbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(g.s * 1.05, g.s * 0.2, g.s * 1.05)), matRibbon);
    ribbon.position.set(g.x, g.s * 0.52, g.z);
    ribbon.rotation.y = g.x * 0.5;
    group.add(ribbon);
  }

  if (raycastMeshes) {
    raycastMeshes.push(trunk);
  }
  if (registerCollider && colliders) {
    const rad = 0.62 * scale;
    colliders.push({
      id: `${idPrefix}_trunk_${colliders.length}`,
      minX: pos.x - rad,
      maxX: pos.x + rad,
      minY: pos.y,
      maxY: pos.y + 4.8 * scale,
      minZ: pos.z - rad,
      maxZ: pos.z + rad,
      blocksBullets: true,
    });
  }

  return {
    group,
    update: (elapsed: number) => {
      star.rotation.y = elapsed * 1.1;
      const pulse = 1.2 + Math.sin(elapsed * 3.1 + pos.x) * 0.45;
      matStar.emissiveIntensity = pulse;
      for (let i = 0; i < baubleMats.length; i++) {
        baubleMats[i].emissiveIntensity = 0.45 + Math.sin(elapsed * 2.4 + i * 1.5) * 0.35;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
