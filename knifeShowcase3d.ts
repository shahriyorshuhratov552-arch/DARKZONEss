import * as THREE from 'three';
import type {
  AkSkinId,
  AwpSkinId,
  GloveSkinId,
  KnifeSkinId,
  ShowcaseKnifeModel,
  ShowcaseMode,
} from './types';
import {
  createGloveTextures,
  createKnifeSkinTexture,
  createWeaponMaterialPack,
  type WeaponMaterialPack,
} from './weaponMaterials';
import { WinterSnowSystem } from './winterProps3d';

function normalizePlanarUvs(geo: THREE.BufferGeometry, flipX = false): void {
  geo.computeBoundingBox();
  if (!geo.boundingBox) return;
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const min = geo.boundingBox.min;
  const max = geo.boundingBox.max;
  const spanX = Math.max(0.01, max.x - min.x);
  const spanY = Math.max(0.01, max.y - min.y);
  for (let i = 0; i < pos.count; i++) {
    const rawU = (pos.getX(i) - min.x) / spanX;
    uv.setXY(
      i,
      flipX ? 1 - rawU : rawU,
      (pos.getY(i) - min.y) / spanY,
    );
  }
  uv.needsUpdate = true;
}

function makeKnifeShapeGeo(
  pts: Array<[number, number]>,
  thickness: number,
  bevel = 0.01,
  holes?: Array<Array<[number, number]>>,
  circleHoles?: Array<{ x: number; y: number; r: number }>,
  flipX = false,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  if (holes) {
    for (const hPts of holes) {
      const hole = new THREE.Path();
      hole.moveTo(hPts[0][0], hPts[0][1]);
      for (let i = 1; i < hPts.length; i++) {
        hole.lineTo(hPts[i][0], hPts[i][1]);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  if (circleHoles) {
    for (const c of circleHoles) {
      const path = new THREE.Path();
      path.absarc(c.x, c.y, c.r, 0, Math.PI * 2, true);
      shape.holes.push(path);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  normalizePlanarUvs(geo, flipX);
  return geo;
}

function createStudioHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(235, 168, 52, 0.24)');
  grad.addColorStop(0.38, 'rgba(72, 98, 178, 0.10)');
  grad.addColorStop(0.72, 'rgba(20, 22, 32, 0.03)');
  grad.addColorStop(1.0, 'rgba(6, 7, 9, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class KnifeShowcaseStage {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;

  private readonly stageRoot = new THREE.Group();
  private readonly spinPivot = new THREE.Group();
  private readonly butterflyGroup = new THREE.Group();
  private readonly karambitGroup = new THREE.Group();
  private readonly glovesGroup = new THREE.Group();
  private readonly akGroup = new THREE.Group();
  private readonly awpGroup = new THREE.Group();
  private readonly weaponMats: WeaponMaterialPack;

  private readonly matSkinBlade: THREE.MeshPhysicalMaterial;
  private readonly matSkinHandle: THREE.MeshPhysicalMaterial;
  private readonly matHonedEdge: THREE.MeshPhysicalMaterial;
  private readonly matDarkTi: THREE.MeshPhysicalMaterial;
  private readonly matGoldPin: THREE.MeshPhysicalMaterial;
  private readonly matGloveShell: THREE.MeshStandardMaterial;
  private readonly matGloveAccent: THREE.MeshStandardMaterial;
  private readonly matGloveKnuckle: THREE.MeshPhysicalMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly haloTex: THREE.CanvasTexture;
  private skinTex: THREE.CanvasTexture;
  private gloveShellTex: THREE.CanvasTexture;
  private gloveAccentTex: THREE.CanvasTexture;

  private activeModel: ShowcaseKnifeModel = 'butterfly';
  private activeSkin: KnifeSkinId = 'galaxy';
  private activeGloveSkin: GloveSkinId = 'stealth';
  private activeAkSkin: AkSkinId = 'default';
  private activeAwpSkin: AwpSkinId = 'default';
  private showcaseMode: ShowcaseMode = 'knife';
  private spinYaw = 0.28;
  private spinPitch = 0.12;
  private dragVelX = 0;
  private dragVelY = 0;

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly snow: WinterSnowSystem;
  private newYearSeason = true;

  constructor(aspect: number, envMap: THREE.Texture | null) {
    this.scene.background = new THREE.Color(0x060709);
    this.scene.environment = envMap;

    this.snow = new WinterSnowSystem({
      halfW: 3.4,
      halfD: 1.8,
      minY: -1.6,
      maxY: 1.8,
      count: 140,
      size: 0.055,
      fallSpeed: 0.72,
      opacity: 0.78,
    });
    this.scene.add(this.snow.points);

    this.camera = new THREE.PerspectiveCamera(36, Math.max(0.5, aspect), 0.1, 40);
    this.camera.position.set(0, 0.04, 3.35);
    this.camera.lookAt(0, 0, 0);

    // Three-point luxury exhibition lighting
    const hemi = new THREE.HemisphereLight(0xaac8f0, 0x261d12, 0.95);
    const keyLight = new THREE.DirectionalLight(0xffe6bd, 2.75);
    keyLight.position.set(-2.4, 2.8, 3.2);
    const rimLight = new THREE.DirectionalLight(0x70b8ff, 2.1);
    rimLight.position.set(2.8, 1.4, -2.5);
    const glintLight = new THREE.PointLight(0xffcf7a, 3.4, 12, 1.5);
    glintLight.position.set(1.2, 1.1, 2.4);
    this.scene.add(hemi, keyLight, rimLight, glintLight);

    // Subtle warm studio radial halo behind the floating knife
    this.haloTex = createStudioHaloTexture();
    this.haloMat = new THREE.MeshBasicMaterial({
      map: this.haloTex,
      transparent: true,
      depthWrite: false,
    });
    const haloGeo = new THREE.PlaneGeometry(4.2, 4.2);
    this.disposableGeos.push(haloGeo);
    const haloMesh = new THREE.Mesh(haloGeo, this.haloMat);
    haloMesh.position.set(0.36, 0.0, -1.35);
    this.scene.add(haloMesh);

    // Materials
    this.skinTex = createKnifeSkinTexture('galaxy');
    this.matSkinBlade = new THREE.MeshPhysicalMaterial({
      map: this.skinTex,
      metalness: 0.9,
      roughness: 0.18,
      anisotropy: 0.85,
      clearcoat: 0.68,
      clearcoatRoughness: 0.12,
    });
    this.matSkinHandle = new THREE.MeshPhysicalMaterial({
      map: this.skinTex,
      metalness: 0.82,
      roughness: 0.24,
      anisotropy: 0.6,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });
    this.matHonedEdge = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf5,
      metalness: 0.98,
      roughness: 0.08,
      anisotropy: 0.92,
    });
    this.matDarkTi = new THREE.MeshPhysicalMaterial({
      color: 0x1a1d24,
      metalness: 0.86,
      roughness: 0.32,
    });
    this.matGoldPin = new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      metalness: 0.95,
      roughness: 0.18,
    });

    const gloveInit = createGloveTextures('stealth');
    this.gloveShellTex = gloveInit.shellMap;
    this.gloveAccentTex = gloveInit.accentMap;
    this.matGloveShell = new THREE.MeshStandardMaterial({
      map: this.gloveShellTex,
      roughness: 0.62,
      metalness: 0.12,
    });
    this.matGloveAccent = new THREE.MeshStandardMaterial({
      map: this.gloveAccentTex,
      roughness: 0.5,
      metalness: 0.18,
    });
    this.matGloveKnuckle = new THREE.MeshPhysicalMaterial({
      color: gloveInit.knuckleColor,
      roughness: 0.3,
      metalness: 0.35,
      clearcoat: 0.5,
    });

    this.weaponMats = createWeaponMaterialPack();

    this.stageRoot.position.set(0.36, -0.02, 0);
    this.stageRoot.add(this.spinPivot);
    this.scene.add(this.stageRoot);

    this.buildButterflyKnife();
    this.buildKarambitKnife();
    this.buildShowcaseGloves();
    this.buildShowcaseAk47();
    this.buildShowcaseAwp();
    this.spinPivot.add(
      this.butterflyGroup,
      this.karambitGroup,
      this.glovesGroup,
      this.akGroup,
      this.awpGroup,
    );
    this.setLoadout('butterfly', 'galaxy');
    this.setGloveSkin('stealth');
    this.setAkSkin('default');
    this.setAwpSkin('default');
    this.setShowcaseMode('knife');
    this.setNewYearSeason(true);
    this.resize(aspect);
  }

  private track<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeos.push(geo);
    return geo;
  }

  private buildButterflyKnife(): void {
    // Center knife horizontally so pivot of rotation passes cleanly through the bolster/hinge area
    const root = new THREE.Group();
    root.position.set(-0.08, 0.05, 0);

    // 1. Curved Bowie / Kukri-inspired Balisong Blade extending toward -X (pointing toward menu)
    const bladeGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.08, 0.06],
          [-0.24, 0.075],
          [-0.46, 0.065],
          [-0.68, 0.092],
          [-0.92, 0.165],
          [-0.84, 0.045],
          [-0.66, -0.025],
          [-0.42, -0.045],
          [-0.18, -0.035],
          [-0.08, -0.048],
        ],
        0.024,
        0.008,
      ),
    );
    root.add(new THREE.Mesh(bladeGeo, this.matSkinBlade));

    // Honed bright steel cutting edge along bottom curve of blade
    const edgeGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.2, -0.028],
          [-0.42, -0.045],
          [-0.66, -0.025],
          [-0.84, 0.045],
          [-0.92, 0.165],
          [-0.81, 0.052],
          [-0.64, -0.012],
          [-0.42, -0.03],
          [-0.2, -0.018],
        ],
        0.008,
        0.003,
      ),
    );
    root.add(new THREE.Mesh(edgeGeo, this.matHonedEdge));

    // Tang + Flipper guards & pivot collars
    const tangGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.1, 0.078],
          [0.06, 0.078],
          [0.06, -0.068],
          [-0.1, -0.068],
          [-0.145, -0.115],
          [-0.115, -0.05],
        ],
        0.028,
        0.006,
      ),
    );
    root.add(new THREE.Mesh(tangGeo, this.matHonedEdge));

    // Dual fanned curved Balisong handles extending to +X
    const buildHandle = (yPivot: number, angleRad: number, addLatch: boolean) => {
      const hGroup = new THREE.Group();
      hGroup.position.set(0.03, yPivot, 0);
      hGroup.rotation.z = angleRad;

      // Gold/Chrome pivot bearing ring + Torx screw
      const collarGeo = this.track(new THREE.CylinderGeometry(0.052, 0.052, 0.054, 20));
      collarGeo.rotateX(Math.PI / 2);
      hGroup.add(new THREE.Mesh(collarGeo, this.matHonedEdge));

      const screwGeo = this.track(new THREE.CylinderGeometry(0.024, 0.024, 0.062, 6));
      screwGeo.rotateX(Math.PI / 2);
      hGroup.add(new THREE.Mesh(screwGeo, this.matGoldPin));

      // Curved contoured handle scale with 5 machined skeletonized cutout holes
      const scaleGeo = this.track(
        makeKnifeShapeGeo(
          [
            [0.0, 0.044],
            [0.24, 0.038],
            [0.52, 0.01],
            [0.82, -0.055],
            [0.88, -0.085],
            [0.83, -0.125],
            [0.5, -0.068],
            [0.22, -0.038],
            [0.0, -0.042],
          ],
          0.044,
          0.008,
          undefined,
          [
            { x: 0.2, y: -0.001, r: 0.015 },
            { x: 0.34, y: -0.012, r: 0.016 },
            { x: 0.48, y: -0.028, r: 0.017 },
            { x: 0.62, y: -0.052, r: 0.016 },
            { x: 0.75, y: -0.082, r: 0.015 },
          ],
        ),
      );
      hGroup.add(new THREE.Mesh(scaleGeo, this.matSkinHandle));

      // Dark inner channel spacer liner
      const linerGeo = this.track(
        makeKnifeShapeGeo(
          [
            [0.04, 0.032],
            [0.82, -0.07],
            [0.81, -0.105],
            [0.04, -0.028],
          ],
          0.022,
          0.002,
        ),
      );
      hGroup.add(new THREE.Mesh(linerGeo, this.matDarkTi));

      // Gold spacer pins along handle spine
      for (const [px, py] of [
        [0.27, -0.006],
        [0.55, -0.039],
        [0.82, -0.09],
      ]) {
        const pinGeo = this.track(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 10));
        pinGeo.rotateX(Math.PI / 2);
        const pin = new THREE.Mesh(pinGeo, this.matGoldPin);
        pin.position.set(px, py, 0);
        hGroup.add(pin);
      }

      if (addLatch) {
        const latchGeo = this.track(new THREE.BoxGeometry(0.095, 0.028, 0.022));
        const latch = new THREE.Mesh(latchGeo, this.matHonedEdge);
        latch.position.set(0.89, -0.105, 0);
        latch.rotation.z = -0.35;
        hGroup.add(latch);
      }

      return hGroup;
    };

    root.add(buildHandle(0.036, -0.09, false));
    root.add(buildHandle(-0.042, -0.33, true));

    this.butterflyGroup.add(root);
  }

  private buildKarambitKnife(): void {
    const root = new THREE.Group();
    root.position.set(0.05, 0.04, 0);

    // 1. Pommel finger ring on right
    const ringOuterGeo = this.track(new THREE.TorusGeometry(0.145, 0.038, 16, 36));
    const ringOuter = new THREE.Mesh(ringOuterGeo, this.matDarkTi);
    ringOuter.position.set(0.62, -0.08, 0);
    const ringInnerGeo = this.track(new THREE.TorusGeometry(0.118, 0.016, 10, 36));
    const ringInner = new THREE.Mesh(ringInnerGeo, this.matGoldPin);
    ringInner.position.copy(ringOuter.position);
    root.add(ringOuter, ringInner);

    // 2. Ergonomic curved handle
    const handleGeo = this.track(
      makeKnifeShapeGeo(
        [
          [0.52, -0.02],
          [0.34, 0.06],
          [0.12, 0.09],
          [-0.04, 0.06],
          [-0.06, -0.06],
          [0.14, -0.05],
          [0.38, -0.09],
          [0.52, -0.13],
        ],
        0.068,
        0.012,
      ),
    );
    root.add(new THREE.Mesh(handleGeo, this.matSkinHandle));

    for (const [px, py] of [
      [0.4, -0.02],
      [0.2, 0.02],
      [0.04, 0.0],
    ]) {
      const pinGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 12));
      pinGeo.rotateX(Math.PI / 2);
      const pin = new THREE.Mesh(pinGeo, this.matGoldPin);
      pin.position.set(px, py, 0);
      root.add(pin);
    }

    // 3. Swept curved Hawkbill Karambit blade
    const bladeGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.04, 0.065],
          [-0.24, 0.088],
          [-0.48, 0.062],
          [-0.7, -0.028],
          [-0.86, -0.185],
          [-0.71, -0.115],
          [-0.5, -0.042],
          [-0.26, -0.016],
          [-0.05, -0.045],
        ],
        0.026,
        0.008,
      ),
    );
    root.add(new THREE.Mesh(bladeGeo, this.matSkinBlade));

    const edgeGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.06, -0.032],
          [-0.26, -0.016],
          [-0.5, -0.042],
          [-0.71, -0.115],
          [-0.86, -0.185],
          [-0.69, -0.102],
          [-0.48, -0.028],
          [-0.26, -0.004],
          [-0.06, -0.018],
        ],
        0.009,
        0.003,
      ),
    );
    root.add(new THREE.Mesh(edgeGeo, this.matHonedEdge));

    this.karambitGroup.add(root);
  }

  private buildShowcaseGloves(): void {
    const buildSingleGlove = (side: -1 | 1) => {
      const g = new THREE.Group();

      // Anatomical elliptical wrist gauntlet cuff + Velcro strap + metallic buckle
      const cuffGeo = this.track(new THREE.CylinderGeometry(0.132, 0.148, 0.21, 20));
      const cuff = new THREE.Mesh(cuffGeo, this.matGloveAccent);
      cuff.scale.set(1.04, 1.0, 0.64);
      cuff.position.set(0, -0.275, 0);
      g.add(cuff);

      const strapGeo = this.track(new THREE.CylinderGeometry(0.145, 0.147, 0.068, 20));
      const strap = new THREE.Mesh(strapGeo, this.matGloveKnuckle);
      strap.scale.set(1.04, 1.0, 0.66);
      strap.position.set(0, -0.255, 0);
      g.add(strap);

      const claspGeo = this.track(new THREE.BoxGeometry(0.072, 0.052, 0.032));
      const clasp = new THREE.Mesh(claspGeo, this.matHonedEdge);
      clasp.position.set(0, -0.255, 0.098);
      g.add(clasp);

      // Sculpted rounded palm + diamond-mesh backhand panel
      const palmGeo = this.track(new THREE.CapsuleGeometry(0.155, 0.16, 8, 16));
      const palm = new THREE.Mesh(palmGeo, this.matGloveShell);
      palm.scale.set(1.12, 1.0, 0.62);
      palm.position.set(0, -0.02, 0);
      g.add(palm);

      const backMeshGeo = this.track(new THREE.CapsuleGeometry(0.125, 0.12, 8, 14));
      const backMesh = new THREE.Mesh(backMeshGeo, this.matGloveAccent);
      backMesh.scale.set(1.04, 1.0, 0.3);
      backMesh.position.set(0, -0.015, 0.064);
      g.add(backMesh);

      // Molded carbon knuckle guard bridge
      const guardGeo = this.track(new THREE.CapsuleGeometry(0.048, 0.25, 8, 12));
      guardGeo.rotateZ(Math.PI / 2);
      const guard = new THREE.Mesh(guardGeo, this.matGloveKnuckle);
      guard.position.set(0, 0.125, 0.058);
      g.add(guard);

      // 4 raised knuckle pads + articulated 2-joint rounded leather fingers
      for (let f = 0; f < 4; f++) {
        const fx = (-0.11 + f * 0.073) * side;
        const heightScale = f === 1 || f === 2 ? 1.0 : f === 0 ? 0.9 : 0.76;

        const domeGeo = this.track(new THREE.SphereGeometry(0.032, 12, 10));
        const dome = new THREE.Mesh(domeGeo, this.matGloveKnuckle);
        dome.position.set(fx, 0.145, 0.078);
        g.add(dome);

        const proxGeo = this.track(new THREE.CapsuleGeometry(0.032, 0.115 * heightScale, 6, 12));
        const prox = new THREE.Mesh(proxGeo, this.matGloveShell);
        prox.position.set(fx, 0.235, 0.032);
        prox.rotation.x = 0.28;
        g.add(prox);

        const distGeo = this.track(new THREE.CapsuleGeometry(0.028, 0.095 * heightScale, 6, 12));
        const dist = new THREE.Mesh(distGeo, this.matGloveShell);
        dist.position.set(fx, 0.34, -0.018);
        dist.rotation.x = 0.72;
        g.add(dist);
      }

      // Articulated thumb
      const thumbBaseGeo = this.track(new THREE.CapsuleGeometry(0.036, 0.105, 6, 12));
      const thumbBase = new THREE.Mesh(thumbBaseGeo, this.matGloveShell);
      thumbBase.position.set(0.185 * side, -0.035, -0.01);
      thumbBase.rotation.set(0.24, 0, -0.58 * side);
      const thumbTipGeo = this.track(new THREE.CapsuleGeometry(0.031, 0.085, 6, 12));
      const thumbTip = new THREE.Mesh(thumbTipGeo, this.matGloveShell);
      thumbTip.position.set(0.245 * side, 0.075, -0.055);
      thumbTip.rotation.set(0.55, 0, -0.25 * side);
      g.add(thumbBase, thumbTip);

      return g;
    };

    const leftGlove = buildSingleGlove(1);
    leftGlove.position.set(-0.36, -0.02, 0.06);
    leftGlove.rotation.set(0.2, 0.32, 0.1);

    const rightGlove = buildSingleGlove(-1);
    rightGlove.position.set(0.36, -0.02, -0.06);
    rightGlove.rotation.set(0.2, -0.32, -0.1);

    this.glovesGroup.add(leftGlove, rightGlove);
    this.glovesGroup.scale.setScalar(1.1);
    this.glovesGroup.visible = false;
  }

  private buildShowcaseAk47(): void {
    const root = new THREE.Group();
    root.position.set(0.08, 0.04, 0);
    root.scale.setScalar(1.85);

    // Receiver + ribbed dust cover (-X = barrel, +X = buttstock)
    const receiverGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.14, -0.028],
          [0.14, -0.028],
          [0.14, 0.026],
          [-0.14, 0.026],
        ],
        0.046,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(receiverGeo, this.weaponMats.matAkBody));

    const dustCoverGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.13, 0.025],
          [0.135, 0.025],
          [0.125, 0.047],
          [-0.11, 0.049],
        ],
        0.042,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(dustCoverGeo, this.weaponMats.matAkBody));

    // Charging handle & bolt
    const boltGeo = this.track(new THREE.BoxGeometry(0.075, 0.017, 0.012));
    const bolt = new THREE.Mesh(boltGeo, this.weaponMats.matChromeBolt);
    bolt.position.set(-0.04, 0.022, 0.024);
    root.add(bolt);

    // Buttstock (+X)
    const stockGeo = this.track(
      makeKnifeShapeGeo(
        [
          [0.138, 0.018],
          [0.37, -0.018],
          [0.37, -0.105],
          [0.138, -0.025],
        ],
        0.036,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(stockGeo, this.weaponMats.matAkFurniture));

    // Pistol grip
    const gripGeo = this.track(
      makeKnifeShapeGeo(
        [
          [0.065, -0.026],
          [0.115, -0.026],
          [0.138, -0.115],
          [0.095, -0.12],
        ],
        0.032,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(gripGeo, this.weaponMats.matAkFurniture));

    // Handguards (-X)
    const lowerHgGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.33, -0.022],
          [-0.25, -0.032],
          [-0.14, -0.026],
          [-0.14, 0.016],
          [-0.33, 0.014],
        ],
        0.046,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(lowerHgGeo, this.weaponMats.matAkFurniture));

    const upperHgGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.31, 0.018],
          [-0.15, 0.018],
          [-0.15, 0.046],
          [-0.31, 0.044],
        ],
        0.036,
        0.004,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(upperHgGeo, this.weaponMats.matAkFurniture));

    // Curved banana magazine
    const magGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.075, -0.024],
          [-0.01, -0.024],
          [-0.042, -0.13],
          [-0.092, -0.205],
          [-0.148, -0.185],
          [-0.105, -0.115],
        ],
        0.032,
        0.003,
        undefined,
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(magGeo, this.weaponMats.matAkMag));

    // Barrel + front sight tower + gas tube
    const barrelGeo = this.track(new THREE.CylinderGeometry(0.011, 0.013, 0.45, 14));
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, this.weaponMats.matDarkSteel);
    barrel.position.set(-0.37, 0.012, 0);
    root.add(barrel);

    const muzzleGeo = this.track(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 12));
    muzzleGeo.rotateZ(Math.PI / 2);
    const muzzle = new THREE.Mesh(muzzleGeo, this.weaponMats.matGunmetal);
    muzzle.position.set(-0.6, 0.012, 0);
    root.add(muzzle);

    const frontTowerGeo = this.track(new THREE.BoxGeometry(0.03, 0.045, 0.02));
    const frontTower = new THREE.Mesh(frontTowerGeo, this.weaponMats.matAkAccent);
    frontTower.position.set(-0.525, 0.03, 0);
    root.add(frontTower);

    const gasBlockGeo = this.track(new THREE.BoxGeometry(0.032, 0.034, 0.024));
    const gasBlock = new THREE.Mesh(gasBlockGeo, this.weaponMats.matAkAccent);
    gasBlock.position.set(-0.35, 0.024, 0);
    root.add(gasBlock);

    this.akGroup.add(root);
    this.akGroup.visible = false;
  }

  private buildShowcaseAwp(): void {
    const root = new THREE.Group();
    root.position.set(0.14, -0.02, 0);
    root.scale.setScalar(1.52);

    // Chassis with thumbhole cutout (-X = barrel, +X = buttstock)
    const chassisGeo = this.track(
      makeKnifeShapeGeo(
        [
          [-0.24, -0.032],
          [0.14, -0.032],
          [0.18, -0.105],
          [0.40, -0.105],
          [0.40, 0.02],
          [0.24, 0.024],
          [0.15, 0.018],
          [-0.24, 0.018],
        ],
        0.046,
        0.004,
        [
          [
            [0.195, -0.072],
            [0.275, -0.072],
            [0.275, -0.012],
            [0.195, -0.012],
          ],
        ],
        undefined,
        true,
      ),
    );
    root.add(new THREE.Mesh(chassisGeo, this.weaponMats.matAwpChassis));

    const cheekPadGeo = this.track(new THREE.BoxGeometry(0.13, 0.022, 0.044));
    const cheekPad = new THREE.Mesh(cheekPadGeo, this.weaponMats.matRubber);
    cheekPad.position.set(0.3, 0.03, 0);
    const buttPadGeo = this.track(new THREE.BoxGeometry(0.024, 0.125, 0.048));
    const buttPad = new THREE.Mesh(buttPadGeo, this.weaponMats.matRubber);
    buttPad.position.set(0.41, -0.042, 0);
    root.add(cheekPad, buttPad);

    // Upper action + heavy barrel + muzzle brake
    const actionGeo = this.track(new THREE.CylinderGeometry(0.021, 0.021, 0.24, 14));
    actionGeo.rotateZ(Math.PI / 2);
    const action = new THREE.Mesh(actionGeo, this.weaponMats.matGunmetal);
    action.position.set(-0.02, 0.025, 0);
    root.add(action);

    const barrelGeo = this.track(new THREE.CylinderGeometry(0.012, 0.016, 0.64, 14));
    barrelGeo.rotateZ(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, this.weaponMats.matDarkSteel);
    barrel.position.set(-0.45, 0.024, 0);
    root.add(barrel);

    const brakeGeo = this.track(new THREE.BoxGeometry(0.068, 0.026, 0.034));
    const brake = new THREE.Mesh(brakeGeo, this.weaponMats.matGunmetal);
    brake.position.set(-0.79, 0.024, 0);
    root.add(brake);

    // Variable optic scope oriented along X (-X front objective bell, +X eyepiece)
    const scopePts = [
      [0.025, -0.09],
      [0.025, -0.02],
      [0.017, 0.0],
      [0.017, 0.12],
      [0.031, 0.17],
      [0.031, 0.24],
      [0.027, 0.24],
    ].map(([r, x]) => new THREE.Vector2(r, x));
    const scopeGeo = this.track(new THREE.LatheGeometry(scopePts, 18));
    scopeGeo.rotateZ(Math.PI / 2);
    scopeGeo.computeVertexNormals();
    const scope = new THREE.Mesh(scopeGeo, this.weaponMats.matAwpScope);
    scope.position.set(0, 0.086, 0);
    root.add(scope);

    const objLensGeo = this.track(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 16));
    objLensGeo.rotateZ(Math.PI / 2);
    const objLens = new THREE.Mesh(objLensGeo, this.weaponMats.matLens);
    objLens.position.set(-0.238, 0.086, 0);
    root.add(objLens);

    for (const rx of [-0.1, 0.02]) {
      const ringGeo = this.track(new THREE.BoxGeometry(0.022, 0.036, 0.038));
      const ring = new THREE.Mesh(ringGeo, this.weaponMats.matGunmetal);
      ring.position.set(rx, 0.068, 0);
      root.add(ring);
    }

    // Magazine
    const magGeo = this.track(new THREE.BoxGeometry(0.086, 0.078, 0.034));
    const mag = new THREE.Mesh(magGeo, this.weaponMats.matAwpMag);
    mag.position.set(-0.05, -0.058, 0);
    root.add(mag);

    // Bipod legs
    for (const bz of [-0.028, 0.028]) {
      const legGeo = this.track(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 8));
      legGeo.rotateZ(Math.PI / 2);
      const leg = new THREE.Mesh(legGeo, this.weaponMats.matGunmetal);
      leg.position.set(-0.34, -0.022, bz);
      root.add(leg);
    }

    this.awpGroup.add(root);
    this.awpGroup.visible = false;
  }

  public setLoadout(model: ShowcaseKnifeModel, skin: KnifeSkinId): void {
    this.activeModel = model;
    this.activeSkin = skin;
    this.butterflyGroup.visible = this.showcaseMode === 'knife' && model === 'butterfly';
    this.karambitGroup.visible = this.showcaseMode === 'knife' && model === 'karambit';

    const nextTex = createKnifeSkinTexture(skin);
    this.skinTex.dispose();
    this.skinTex = nextTex;
    this.matSkinBlade.map = nextTex;
    this.matSkinBlade.needsUpdate = true;
    this.matSkinHandle.map = nextTex;
    this.matSkinHandle.needsUpdate = true;

    this.matGoldPin.color.setHex(
      skin === 'crimson'
        ? 0xef4444
        : skin === 'fade'
          ? 0xe2e8f0
          : skin === 'gamma_doppler'
            ? 0x34d399
            : 0xeab308,
    );
  }

  public setGloveSkin(skin: GloveSkinId): void {
    this.activeGloveSkin = skin;
    const next = createGloveTextures(skin);
    this.gloveShellTex.dispose();
    this.gloveAccentTex.dispose();
    this.gloveShellTex = next.shellMap;
    this.gloveAccentTex = next.accentMap;
    this.matGloveShell.map = next.shellMap;
    this.matGloveShell.needsUpdate = true;
    this.matGloveAccent.map = next.accentMap;
    this.matGloveAccent.needsUpdate = true;
    this.matGloveKnuckle.color.setHex(next.knuckleColor);
    this.matGloveKnuckle.needsUpdate = true;
  }

  public setAkSkin(skin: AkSkinId): void {
    this.activeAkSkin = skin;
    this.weaponMats.setAkSkin(skin);
  }

  public setAwpSkin(skin: AwpSkinId): void {
    this.activeAwpSkin = skin;
    this.weaponMats.setAwpSkin(skin);
  }

  public setShowcaseMode(mode: ShowcaseMode): void {
    this.showcaseMode = mode;
    this.butterflyGroup.visible = mode === 'knife' && this.activeModel === 'butterfly';
    this.karambitGroup.visible = mode === 'knife' && this.activeModel === 'karambit';
    this.glovesGroup.visible = mode === 'gloves';
    this.akGroup.visible = mode === 'ak47';
    this.awpGroup.visible = mode === 'sniper';
  }

  public setNewYearSeason(enabled: boolean): void {
    this.newYearSeason = enabled;
    this.snow.setEnabled(enabled);
    (this.scene.background as THREE.Color).setHex(enabled ? 0x070d18 : 0x060709);
  }

  public getLoadout(): {
    model: ShowcaseKnifeModel;
    skin: KnifeSkinId;
    gloveSkin: GloveSkinId;
    akSkin: AkSkinId;
    awpSkin: AwpSkinId;
  } {
    return {
      model: this.activeModel,
      skin: this.activeSkin,
      gloveSkin: this.activeGloveSkin,
      akSkin: this.activeAkSkin,
      awpSkin: this.activeAwpSkin,
    };
  }

  public addDragImpulse(dx: number, dy: number): void {
    this.dragVelY += dx * 0.009;
    this.dragVelX += dy * 0.006;
  }

  public resize(aspect: number): void {
    this.camera.aspect = Math.max(0.42, aspect);
    this.camera.updateProjectionMatrix();
    if (aspect < 0.92) {
      // Narrow portrait / split-pane layout: lift knife above bottom menu block
      this.stageRoot.position.set(0, 0.34, 0);
      this.camera.position.set(0, 0.04, 4.15);
    } else if (aspect < 1.15) {
      this.stageRoot.position.set(0.24, 0, 0);
      this.camera.position.set(0, 0.04, 3.65);
    } else {
      this.stageRoot.position.set(0.36, 0, 0);
      this.camera.position.set(0, 0.04, 3.35);
    }
  }

  public update(dt: number, elapsed: number): void {
    this.dragVelY = THREE.MathUtils.damp(this.dragVelY, 0, 5.5, dt);
    this.dragVelX = THREE.MathUtils.damp(this.dragVelX, 0, 5.5, dt);

    // Continuous smooth exhibition turntable spin + interactive drag spin
    this.spinYaw += dt * 0.78 + this.dragVelY;
    this.spinPitch = THREE.MathUtils.clamp(
      this.spinPitch + this.dragVelX,
      -0.65,
      0.65,
    );
    this.spinPitch = THREE.MathUtils.damp(
      this.spinPitch,
      Math.sin(elapsed * 0.95) * 0.16,
      1.8,
      dt,
    );

    this.spinPivot.rotation.set(
      this.spinPitch,
      this.spinYaw,
      Math.sin(elapsed * 0.7) * 0.08,
    );
    this.spinPivot.position.y = Math.sin(elapsed * 1.45) * 0.035;
    if (this.newYearSeason && dt > 0) {
      this.snow.update(dt, elapsed);
    }
  }

  public dispose(): void {
    this.snow.dispose();
    this.disposableGeos.forEach((g) => g.dispose());
    this.matSkinBlade.dispose();
    this.matSkinHandle.dispose();
    this.matHonedEdge.dispose();
    this.matDarkTi.dispose();
    this.matGoldPin.dispose();
    this.matGloveShell.dispose();
    this.matGloveAccent.dispose();
    this.matGloveKnuckle.dispose();
    this.haloMat.dispose();
    this.haloTex.dispose();
    this.skinTex.dispose();
    this.gloveShellTex.dispose();
    this.gloveAccentTex.dispose();
    this.weaponMats.dispose();
  }
}
