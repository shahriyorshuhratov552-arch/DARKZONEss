import * as THREE from 'three';
import type { AkSkinId, AwpSkinId, GloveSkinId, KnifeSkinId, ShowcaseKnifeModel, WeaponId } from './types';
import { createWeaponMaterialPack } from './weaponMaterials';

interface WeaponModelRig {
  root: THREE.Group;
  slideOrBolt?: THREE.Object3D;
  magMesh?: THREE.Object3D;
  knifePivot?: THREE.Group;
  karambitGroup?: THREE.Group;
  butterflyGroup?: THREE.Group;
  karambitHandGroup?: THREE.Group;
  butterflyHandGroup?: THREE.Group;
  butterflySafeHandle?: THREE.Group;
  butterflyBiteHandle?: THREE.Group;
  idleYaw?: number;
  butterflyIdleYaw?: number;
  muzzlePoint: THREE.Vector3;
  hipPos: THREE.Vector3;
  butterflyHipPos?: THREE.Vector3;
  adsPos: THREE.Vector3;
  boltRestZ: number;
}

const BUTTERFLY_SAFE_IDLE_ROT_X = -0.05;
const BUTTERFLY_BITE_IDLE_ROT_X = 0.16;

function normalizeBladeUvs(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  if (!geo.boundingBox) return;
  const posAttr = geo.getAttribute('position');
  const uvAttr = geo.getAttribute('uv');
  const min = geo.boundingBox.min;
  const max = geo.boundingBox.max;
  const spanZ = Math.max(0.01, max.z - min.z);
  const spanY = Math.max(0.01, max.y - min.y);
  for (let i = 0; i < posAttr.count; i++) {
    const u = 1 - (posAttr.getZ(i) - min.z) / spanZ;
    const v = (posAttr.getY(i) - min.y) / spanY;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
}

function normalizeSideProfileUvs(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  if (!geo.boundingBox) return;
  const posAttr = geo.getAttribute('position');
  const uvAttr = geo.getAttribute('uv');
  const min = geo.boundingBox.min;
  const max = geo.boundingBox.max;
  const spanZ = Math.max(0.01, max.z - min.z);
  const spanY = Math.max(0.01, max.y - min.y);
  for (let i = 0; i < posAttr.count; i++) {
    // Map rear (+Z) -> u=0 and forward (-Z) -> u=1 so side-profile artwork reads rear-to-muzzle
    const u = (max.z - posAttr.getZ(i)) / spanZ;
    const v = (posAttr.getY(i) - min.y) / spanY;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
}

/**
 * Extrudes a 2D side-profile (x = forward/back along Z, y = up/down along Y)
 * into a 3D mesh centered on X, oriented with -Z forward.
 * Supports optional cutout holes (e.g., sniper thumbhole stock).
 */
function makeProfileGeo(
  pts: Array<[number, number]>,
  thickness: number,
  bevelSize = 0.003,
  holes?: Array<Array<[number, number]>>,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  if (holes) {
    for (const holePts of holes) {
      const hole = new THREE.Path();
      hole.moveTo(holePts[0][0], holePts[0][1]);
      for (let i = 1; i < holePts.length; i++) {
        hole.lineTo(holePts[i][0], holePts[i][1]);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a LatheGeometry rotated to align Lathe +Y directly with +Z
 * (so negative profile Z coordinates extend forward along -Z).
 */
function makeBarrelLathe(profile: Array<[number, number]>, segments = 18): THREE.BufferGeometry {
  const pts = profile.map(([r, z]) => new THREE.Vector2(r, z));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const _upAxis = new THREE.Vector3(0, 1, 0);

function placeAlignedLimb(
  parent: THREE.Object3D,
  fromPt: THREE.Vector3,
  toPt: THREE.Vector3,
  rFrom: number,
  rTo: number,
  sleeveMat: THREE.Material,
  cuffMat: THREE.Material,
  strapMat: THREE.Material,
  claspMat: THREE.Material,
  addWatch = false,
  watchCaseMat?: THREE.Material,
  watchDialMat?: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(toPt, fromPt);
  const len = Math.max(0.02, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTo, rFrom, len, 16), sleeveMat);
  mesh.position.copy(fromPt).add(toPt).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(_upAxis, dir.normalize());
  parent.add(mesh);

  // Rolled fabric sleeve cuff + accented gauntlet cuff + tactical Velcro wrist strap + clasp
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(rTo + 0.0025, 0.0068, 8, 16),
    sleeveMat,
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, len * 0.5 - 0.032, 0);
  mesh.add(cuff);

  const gloveCuff = new THREE.Mesh(
    new THREE.CylinderGeometry(rTo + 0.003, rTo + 0.005, 0.038, 16),
    cuffMat,
  );
  gloveCuff.position.set(0, len * 0.5 - 0.012, 0);
  mesh.add(gloveCuff);

  const strap = new THREE.Mesh(
    new THREE.CylinderGeometry(rTo + 0.0062, rTo + 0.0062, 0.012, 16),
    strapMat,
  );
  strap.position.set(0, len * 0.5 - 0.016, 0);
  mesh.add(strap);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.01, 0.007), claspMat);
  clasp.position.set(0, len * 0.5 - 0.016, rTo + 0.0065);
  mesh.add(clasp);

  if (addWatch && watchCaseMat && watchDialMat) {
    const watchGroup = new THREE.Group();
    watchGroup.position.set(-rTo * 0.72, len * 0.5 - 0.048, -rTo * 0.65);
    watchGroup.rotation.set(0.15, -0.4, Math.PI / 2 - 0.35);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.009, 14), watchCaseMat);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.0096, 14), watchDialMat);
    watchGroup.add(bezel, dial);
    mesh.add(watchGroup);
  }

  return mesh;
}

export class FirstPersonWeaponRig {
  public readonly container = new THREE.Group();
  private readonly swayGroup = new THREE.Group();
  private readonly animGroup = new THREE.Group();
  private readonly muzzleFlash: THREE.Group;
  private readonly muzzleLight: THREE.PointLight;
  private readonly mats = createWeaponMaterialPack();

  private readonly models: Record<WeaponId, WeaponModelRig>;
  private activeWeapon: WeaponId = 'ak47';
  private knifeModel: ShowcaseKnifeModel = 'butterfly';

  private recoilZ = 0;
  private recoilRotX = 0;
  private slideOffset = 0;
  private flashTimer = 0;
  private bobPhase = 0;
  private adsAlpha = 0;
  private swapDip = 0;
  private inspectTimer = 0;
  private inspectDuration = 3.0;
  private slashTimer = 0;
  private slashDuration = 0.34;
  private slashHeavy = false;

  constructor() {
    this.container.add(this.swayGroup);
    this.swayGroup.add(this.animGroup);

    this.models = {
      ak47: this.buildAK47(),
      m4a1: this.buildM4A1(),
      pistol: this.buildPistol(),
      sniper: this.buildSniper(),
      shotgun: this.buildShotgun(),
      karambit: this.buildKarambit(),
    };

    Object.values(this.models).forEach((m) => {
      m.root.visible = false;
      this.animGroup.add(m.root);
    });

    // Multi-petal star muzzle flash
    this.muzzleFlash = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd266,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), flashMat);
    this.muzzleFlash.add(core);
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 5), flashMat);
      spike.rotation.z = (i * Math.PI) / 2;
      this.muzzleFlash.add(spike);
    }
    this.muzzleFlash.visible = false;
    this.animGroup.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 8, 2);
    this.animGroup.add(this.muzzleLight);

    this.setKnifeModel('butterfly');
    this.setWeapon('ak47');
  }

  public dispose(): void {
    this.mats.dispose();
  }

  public setKnifeSkin(skin: KnifeSkinId): void {
    this.mats.setKnifeSkin(skin);
  }

  public setGloveSkin(skin: GloveSkinId): void {
    this.mats.setGloveSkin(skin);
  }

  public setAkSkin(skin: AkSkinId): void {
    this.mats.setAkSkin(skin);
  }

  public setAwpSkin(skin: AwpSkinId): void {
    this.mats.setAwpSkin(skin);
  }

  public setKnifeModel(model: ShowcaseKnifeModel): void {
    this.knifeModel = model;
    const rig = this.models.karambit;
    if (rig.karambitGroup) {
      rig.karambitGroup.visible = model === 'karambit';
    }
    if (rig.butterflyGroup) {
      rig.butterflyGroup.visible = model === 'butterfly';
    }
    if (rig.karambitHandGroup) {
      rig.karambitHandGroup.visible = model === 'karambit';
    }
    if (rig.butterflyHandGroup) {
      rig.butterflyHandGroup.visible = model === 'butterfly';
    }
    if (rig.knifePivot) {
      rig.knifePivot.rotation.set(0, 0, 0);
    }
    if (rig.butterflySafeHandle) {
      rig.butterflySafeHandle.rotation.x = BUTTERFLY_SAFE_IDLE_ROT_X;
    }
    if (rig.butterflyBiteHandle) {
      rig.butterflyBiteHandle.rotation.x = BUTTERFLY_BITE_IDLE_ROT_X;
    }
    this.inspectTimer = 0;
  }

  public isInspecting(): boolean {
    return this.inspectTimer > 0;
  }

  public triggerInspect(): void {
    this.inspectDuration = this.activeWeapon === 'karambit' ? 2.8 : 3.1;
    this.inspectTimer = this.inspectDuration;
    this.slashTimer = 0;
  }

  public triggerSlash(heavy: boolean): void {
    this.slashHeavy = heavy;
    this.slashDuration = heavy ? 0.54 : 0.34;
    this.slashTimer = this.slashDuration;
    this.inspectTimer = 0;
  }

  private addPicatinnyRail(parent: THREE.Group, y: number, zStart: number, zEnd: number, width = 0.026): void {
    const len = Math.abs(zEnd - zStart);
    const midZ = (zStart + zEnd) / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.007, len), this.mats.matDarkSteel);
    base.position.set(0, y, midZ);
    parent.add(base);

    const teethCount = Math.max(2, Math.floor(len / 0.016));
    for (let i = 0; i < teethCount; i++) {
      const tz = zStart - (i + 0.5) * (len / teethCount);
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(width * 1.1, 0.0048, 0.0075),
        this.mats.matGunmetal,
      );
      tooth.position.set(0, y + 0.005, tz);
      parent.add(tooth);
    }
  }

  private addTriggerAssembly(parent: THREE.Group, y: number, z: number): void {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, y, z - 0.026),
      new THREE.Vector3(0, y - 0.025, z - 0.012),
      new THREE.Vector3(0, y - 0.026, z + 0.015),
      new THREE.Vector3(0, y, z + 0.024),
    ]);
    const guard = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0034, 6, false), this.mats.matDarkSteel);
    parent.add(guard);

    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.019, 0.008), this.mats.matChromeBolt);
    trigger.position.set(0, y - 0.012, z + 0.004);
    trigger.rotation.x = 0.3;
    parent.add(trigger);
  }

  private addGlovedHands(
    root: THREE.Group,
    rightGrip: [number, number, number],
    leftSupport: [number, number, number] | null,
    twoHandedPistol = false,
  ): void {
    // 1. Right multicam sleeve + accented gauntlet cuff + armored tactical glove
    const rWrist = new THREE.Vector3(rightGrip[0] + 0.014, rightGrip[1] - 0.022, rightGrip[2] + 0.032);
    const rElbow = new THREE.Vector3(rightGrip[0] + 0.145, rightGrip[1] - 0.165, rightGrip[2] + 0.27);
    placeAlignedLimb(
      root,
      rElbow,
      rWrist,
      0.054,
      0.035,
      this.mats.matSleeve,
      this.mats.matGloveAccent,
      this.mats.matGlovePad,
      this.mats.matDarkSteel,
    );

    const rPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.036, 6, 12), this.mats.matGlove);
    rPalm.scale.set(0.86, 1.0, 1.08);
    rPalm.position.set(rightGrip[0] + 0.008, rightGrip[1] - 0.004, rightGrip[2] + 0.006);
    rPalm.rotation.x = 0.25;
    root.add(rPalm);

    const rBackAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.028, 6, 10), this.mats.matGloveAccent);
    rBackAccent.scale.set(0.45, 0.95, 1.0);
    rBackAccent.position.set(rightGrip[0] + 0.024, rightGrip[1] - 0.002, rightGrip[2] + 0.008);
    rBackAccent.rotation.x = 0.25;
    root.add(rBackAccent);

    // Molded carbon-fiber knuckle bridge + subtle knuckle pads
    const rKnucklePlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.04, 6, 10), this.mats.matGlovePad);
    rKnucklePlate.position.set(rightGrip[0] + 0.024, rightGrip[1] + 0.004, rightGrip[2] - 0.015);
    rKnucklePlate.rotation.set(0.25, 0, -0.18);
    root.add(rKnucklePlate);

    for (let f = 0; f < 3; f++) {
      const fy = rightGrip[1] - 0.008 - f * 0.0155;
      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0074, 0.018, 4, 8), this.mats.matGlove);
      prox.rotation.z = Math.PI / 2;
      prox.position.set(rightGrip[0] + 0.004, fy, rightGrip[2] - 0.025);
      const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0066, 0.015, 4, 8), this.mats.matGlove);
      dist.rotation.z = Math.PI / 2 + 0.45;
      dist.position.set(rightGrip[0] - 0.012, fy, rightGrip[2] - 0.022);
      root.add(prox, dist);
    }

    // Trigger finger reaching forward
    const trigFinger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0064, 0.024, 4, 8), this.mats.matGlove);
    trigFinger.rotation.x = Math.PI / 2;
    trigFinger.position.set(rightGrip[0] + 0.024, rightGrip[1] + 0.024, rightGrip[2] - 0.032);
    root.add(trigFinger);

    if (twoHandedPistol) {
      const lWrist = new THREE.Vector3(rightGrip[0] - 0.028, rightGrip[1] - 0.022, rightGrip[2] + 0.026);
      const lElbow = new THREE.Vector3(rightGrip[0] - 0.21, rightGrip[1] - 0.145, rightGrip[2] + 0.25);
      placeAlignedLimb(
        root,
        lElbow,
        lWrist,
        0.052,
        0.034,
        this.mats.matSleeve,
        this.mats.matGloveAccent,
        this.mats.matGlovePad,
        this.mats.matDarkSteel,
        true,
        this.mats.matGunmetal,
        this.mats.matWatchDial,
      );

      const lPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.032, 6, 10), this.mats.matGlove);
      lPalm.scale.set(0.65, 1.0, 1.1);
      lPalm.position.set(rightGrip[0] - 0.022, rightGrip[1] - 0.004, rightGrip[2] - 0.002);
      lPalm.rotation.x = 0.2;
      root.add(lPalm);

      const lBackAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.026, 6, 10), this.mats.matGloveAccent);
      lBackAccent.scale.set(0.35, 0.9, 1.0);
      lBackAccent.position.set(rightGrip[0] - 0.033, rightGrip[1] - 0.004, rightGrip[2] - 0.004);
      root.add(lBackAccent);

      const lKnuckles = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.034, 6, 8), this.mats.matGlovePad);
      lKnuckles.position.set(rightGrip[0] - 0.035, rightGrip[1] - 0.003, rightGrip[2] - 0.022);
      root.add(lKnuckles);

      const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0074, 0.034, 4, 8), this.mats.matGlove);
      lThumb.rotation.x = Math.PI / 2 - 0.12;
      lThumb.position.set(rightGrip[0] - 0.02, rightGrip[1] + 0.026, rightGrip[2] - 0.038);
      root.add(lThumb);

      for (let f = 0; f < 3; f++) {
        const lFing = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.022, 4, 8), this.mats.matGlove);
        lFing.rotation.z = Math.PI / 2;
        lFing.position.set(rightGrip[0] - 0.008, rightGrip[1] - 0.008 - f * 0.0155, rightGrip[2] - 0.031);
        root.add(lFing);
      }
      return;
    }

    if (leftSupport) {
      // 2. Left multicam sleeve + dive watch + armored tactical hand cupping handguard
      const lWrist = new THREE.Vector3(leftSupport[0] - 0.024, leftSupport[1] - 0.024, leftSupport[2] + 0.028);
      const lElbow = new THREE.Vector3(leftSupport[0] - 0.23, leftSupport[1] - 0.175, leftSupport[2] + 0.25);
      placeAlignedLimb(
        root,
        lElbow,
        lWrist,
        0.052,
        0.034,
        this.mats.matSleeve,
        this.mats.matGloveAccent,
        this.mats.matGlovePad,
        this.mats.matDarkSteel,
        true,
        this.mats.matGunmetal,
        this.mats.matWatchDial,
      );

      const lPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.042, 6, 10), this.mats.matGlove);
      lPalm.rotation.x = Math.PI / 2;
      lPalm.scale.set(1.05, 1.0, 0.65);
      lPalm.position.set(leftSupport[0] - 0.008, leftSupport[1] - 0.012, leftSupport[2]);
      root.add(lPalm);

      const lPalmAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.034, 6, 10), this.mats.matGloveAccent);
      lPalmAccent.rotation.x = Math.PI / 2;
      lPalmAccent.scale.set(0.95, 1.0, 0.35);
      lPalmAccent.position.set(leftSupport[0] - 0.008, leftSupport[1] - 0.02, leftSupport[2]);
      root.add(lPalmAccent);

      // Carbon knuckle strip along outer left hand
      const lArmor = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.046, 6, 8), this.mats.matGlovePad);
      lArmor.rotation.x = Math.PI / 2;
      lArmor.position.set(leftSupport[0] - 0.032, leftSupport[1] - 0.01, leftSupport[2] + 0.002);
      root.add(lArmor);

      // Articulated 2-segment thumb gripping over top edge of handguard
      const lThumbBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.02, 4, 8), this.mats.matGlove);
      lThumbBase.rotation.set(Math.PI / 2 - 0.55, 0, -0.35);
      lThumbBase.position.set(leftSupport[0] - 0.026, leftSupport[1] + 0.007, leftSupport[2] - 0.004);
      const lThumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.016, 4, 8), this.mats.matGlove);
      lThumbTip.rotation.set(Math.PI / 2 - 0.15, 0, -0.5);
      lThumbTip.position.set(leftSupport[0] - 0.02, leftSupport[1] + 0.018, leftSupport[2] - 0.02);
      root.add(lThumbBase, lThumbTip);

      // 4 articulated rounded fingers hugging right side of handguard cleanly
      for (let f = 0; f < 4; f++) {
        const fz = leftSupport[2] + 0.027 - f * 0.018;
        const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.016, 4, 8), this.mats.matGlove);
        prox.position.set(leftSupport[0] + 0.018, leftSupport[1] - 0.004, fz);
        prox.rotation.z = -0.3;
        const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0064, 0.012, 4, 8), this.mats.matGlove);
        tip.position.set(leftSupport[0] + 0.021, leftSupport[1] + 0.01, fz);
        tip.rotation.z = 0.28;
        root.add(prox, tip);
      }
    }
  }

  private buildAK47(): WeaponModelRig {
    const root = new THREE.Group();

    // Stamped steel receiver + 5 steel rivets + selector lever
    const receiverGeo = makeProfileGeo(
      [
        [-0.14, -0.028],
        [0.14, -0.028],
        [0.14, 0.026],
        [-0.14, 0.026],
      ],
      0.046,
      0.003,
    );
    normalizeSideProfileUvs(receiverGeo);
    root.add(new THREE.Mesh(receiverGeo, this.mats.matAkBody));

    for (const [rx, ry, rz] of [
      [-0.024, 0.01, -0.115],
      [-0.024, -0.01, -0.115],
      [-0.024, 0.008, 0.11],
      [0.024, 0.01, -0.115],
      [0.024, 0.008, 0.11],
    ]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 8, 6), this.mats.matDarkSteel);
      rivet.position.set(rx, ry, rz);
      root.add(rivet);
    }

    // Stamped ribbed top dust cover (3 iconic reinforcement ribs)
    const dustCoverGeo = makeProfileGeo(
      [
        [-0.13, 0.025],
        [0.135, 0.025],
        [0.125, 0.047],
        [-0.11, 0.049],
      ],
      0.042,
      0.004,
    );
    normalizeSideProfileUvs(dustCoverGeo);
    root.add(new THREE.Mesh(dustCoverGeo, this.mats.matAkBody));
    for (const rz of [-0.04, 0.015, 0.07]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.005, 0.012), this.mats.matAkBody);
      rib.position.set(0, 0.048, rz);
      root.add(rib);
    }

    // Right-side selector lever + chrome bolt carrier & hooked charging handle
    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.095), this.mats.matDarkSteel);
    selector.position.set(0.026, 0.012, -0.01);
    selector.rotation.x = -0.14;
    root.add(selector);

    const boltGroup = new THREE.Group();
    const boltBody = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.078), this.mats.matChromeBolt);
    boltBody.position.set(0.022, 0.022, -0.04);
    const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.028, 8), this.mats.matChromeBolt);
    boltHandle.rotation.z = Math.PI / 2;
    boltHandle.position.set(0.036, 0.018, -0.055);
    boltGroup.add(boltBody, boltHandle);
    root.add(boltGroup);

    // Classic angled laminated wooden AK buttstock + steel buttplate
    const stockGeo = makeProfileGeo(
      [
        [0.138, 0.018],
        [0.37, -0.018],
        [0.37, -0.105],
        [0.138, -0.025],
      ],
      0.036,
      0.004,
    );
    normalizeSideProfileUvs(stockGeo);
    root.add(new THREE.Mesh(stockGeo, this.mats.matAkFurniture));

    // Stippled/bakelite ergonomic pistol grip
    const gripGeo = makeProfileGeo(
      [
        [0.065, -0.026],
        [0.115, -0.026],
        [0.138, -0.115],
        [0.095, -0.12],
      ],
      0.032,
      0.004,
    );
    normalizeSideProfileUvs(gripGeo);
    root.add(new THREE.Mesh(gripGeo, this.mats.matAkFurniture));
    this.addTriggerAssembly(root, -0.026, 0.045);

    // Palm-swell contoured laminated wooden lower & upper handguard + steel ferrules
    const lowerHgGeo = makeProfileGeo(
      [
        [-0.33, -0.022],
        [-0.25, -0.032],
        [-0.14, -0.026],
        [-0.14, 0.016],
        [-0.33, 0.014],
      ],
      0.046,
      0.004,
    );
    normalizeSideProfileUvs(lowerHgGeo);
    root.add(new THREE.Mesh(lowerHgGeo, this.mats.matAkFurniture));

    const upperHgGeo = makeProfileGeo(
      [
        [-0.31, 0.018],
        [-0.15, 0.018],
        [-0.15, 0.046],
        [-0.31, 0.044],
      ],
      0.036,
      0.004,
    );
    normalizeSideProfileUvs(upperHgGeo);
    root.add(new THREE.Mesh(upperHgGeo, this.mats.matAkFurniture));

    const frontFerrule = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.046, 0.018), this.mats.matAkAccent);
    frontFerrule.position.set(0, 0.002, -0.332);
    root.add(frontFerrule);

    // Lathe-turned barrel + slanted AKM compensator + cleaning rod
    const barrelGeo = makeBarrelLathe([
      [0.012, -0.14],
      [0.012, -0.34],
      [0.014, -0.35],
      [0.0098, -0.36],
      [0.0098, -0.56],
      [0.0135, -0.565],
      [0.014, -0.595],
      [0.007, -0.595],
    ]);
    const barrel = new THREE.Mesh(barrelGeo, this.mats.matDarkSteel);
    barrel.position.set(0, 0.012, 0);
    root.add(barrel);

    // Slanted 45° AKM muzzle brake tip
    const slantTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0138, 0.0138, 0.024, 12), this.mats.matGunmetal);
    slantTip.rotation.x = Math.PI / 2 - 0.35;
    slantTip.position.set(0, 0.011, -0.602);
    root.add(slantTip);

    const cleaningRod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.24, 8), this.mats.matGunmetal);
    cleaningRod.rotation.x = Math.PI / 2;
    cleaningRod.position.set(0, -0.002, -0.44);
    root.add(cleaningRod);

    // Gas tube & angled gas block
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 10), this.mats.matGunmetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.035, -0.24);
    root.add(gasTube);

    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.03), this.mats.matAkAccent);
    gasBlock.position.set(0, 0.024, -0.35);
    gasBlock.rotation.x = 0.25;
    root.add(gasBlock);

    // Rear tangent sight + hooded front sight tower seated flush on barrel
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.044), this.mats.matAkAccent);
    rearSight.position.set(0, 0.054, -0.125);
    root.add(rearSight);

    const frontTowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.028), this.mats.matAkAccent);
    frontTowerBase.position.set(0, 0.023, -0.525);
    const frontEarL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.016), this.mats.matAkAccent);
    frontEarL.position.set(-0.008, 0.044, -0.525);
    const frontEarR = frontEarL.clone();
    frontEarR.position.x = 0.008;
    const frontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0022, 0.014, 6), this.mats.matTritium);
    frontPost.position.set(0, 0.043, -0.525);
    root.add(frontTowerBase, frontEarL, frontEarR, frontPost);

    // Curved iconic AK banana magazine with reinforcing spine
    const magGroup = new THREE.Group();
    const magGeo = makeProfileGeo(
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
    );
    normalizeSideProfileUvs(magGeo);
    magGroup.add(new THREE.Mesh(magGeo, this.mats.matAkMag));
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.062), this.mats.matDarkSteel);
    magPlate.position.set(0, -0.195, -0.118);
    magPlate.rotation.x = -0.35;
    magGroup.add(magPlate);
    root.add(magGroup);

    this.addGlovedHands(root, [0, -0.078, 0.1], [-0.01, -0.022, -0.24]);
    return {
      root,
      slideOrBolt: boltGroup,
      magMesh: magGroup,
      muzzlePoint: new THREE.Vector3(0, 0.014, -0.625),
      hipPos: new THREE.Vector3(0.195, -0.185, -0.355),
      adsPos: new THREE.Vector3(0, -0.114, -0.32),
      boltRestZ: 0,
    };
  }

  private buildM4A1(): WeaponModelRig {
    const root = new THREE.Group();

    // Forged AR-15 upper & lower receiver
    const recGeo = makeProfileGeo(
      [
        [-0.14, -0.028],
        [0.14, -0.028],
        [0.14, 0.038],
        [-0.14, 0.038],
      ],
      0.046,
      0.003,
    );
    root.add(new THREE.Mesh(recGeo, this.mats.matGunmetal));

    // Flared tactical magwell + forward assist plunger + brass deflector
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.082), this.mats.matDarkSteel);
    magwell.position.set(0, -0.035, -0.055);
    const forwardAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.034, 10), this.mats.matDarkSteel);
    forwardAssist.rotation.x = Math.PI / 2 - 0.15;
    forwardAssist.rotation.z = -0.25;
    forwardAssist.position.set(0.028, 0.018, 0.062);
    const brassDeflector = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.02), this.mats.matDarkSteel);
    brassDeflector.position.set(0.027, 0.022, 0.024);
    const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.068), this.mats.matChromeBolt);
    ejectionPort.position.set(0.024, 0.018, -0.024);
    const dustFlap = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.016, 0.068), this.mats.matDarkSteel);
    dustFlap.position.set(0.031, 0.004, -0.024);
    dustFlap.rotation.z = -0.5;
    root.add(magwell, forwardAssist, brassDeflector, ejectionPort, dustFlap);

    // Full-length top Picatinny rail
    this.addPicatinnyRail(root, 0.042, 0.12, -0.38, 0.026);

    // Tactical quad-rail handguard + tan angled foregrip + PEQ-15 Laser module
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.25), this.mats.matPolymer);
    shroud.position.set(0, 0.01, -0.27);
    root.add(shroud);
    const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.23), this.mats.matDarkSteel);
    sideRailL.position.set(0, 0.01, -0.27);
    root.add(sideRailL);

    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.068, 10), this.mats.matTan);
    foregrip.position.set(0, -0.045, -0.26);
    foregrip.rotation.x = -0.15;
    root.add(foregrip);

    // AN/PEQ-15 Tactical Laser Box on forward top rail
    const peqBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.068), this.mats.matTan);
    peqBody.position.set(0, 0.056, -0.33);
    const peqDial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 10), this.mats.matDarkSteel);
    peqDial.position.set(0.01, 0.068, -0.325);
    const peqEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 8), this.mats.matRedDot);
    peqEmitter.rotation.x = Math.PI / 2;
    peqEmitter.position.set(-0.011, 0.056, -0.365);
    root.add(peqBody, peqDial, peqEmitter);

    // Barrel + CNC fluted tactical M4A1-S suppressor
    const barrelGeo = makeBarrelLathe([
      [0.011, -0.14],
      [0.011, -0.42],
      [0.02, -0.425],
      [0.02, -0.455],
      [0.0185, -0.46],
      [0.0185, -0.605],
      [0.016, -0.615],
      [0.007, -0.615],
    ]);
    const barrel = new THREE.Mesh(barrelGeo, this.mats.matDarkSteel);
    barrel.position.set(0, 0.014, 0);
    root.add(barrel);

    // Open-window EOTech EXPS3 Holographic Sight with glowing 65-MOA reticle plane
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.078), this.mats.matDarkSteel);
    opticBase.position.set(0, 0.052, -0.025);
    const opticWallL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.036, 0.062), this.mats.matDarkSteel);
    opticWallL.position.set(-0.022, 0.076, -0.025);
    const opticWallR = opticWallL.clone();
    opticWallR.position.x = 0.022;
    const opticRoof = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.005, 0.062), this.mats.matDarkSteel);
    opticRoof.position.set(0, 0.094, -0.025);
    const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.03, 0.003), this.mats.matOpticGlass);
    opticLens.position.set(0, 0.075, -0.025);
    const reticlePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), this.mats.matHoloReticle);
    reticlePlane.position.set(0, 0.075, -0.022);
    root.add(opticBase, opticWallL, opticWallR, opticRoof, opticLens, reticlePlane);

    // Buffer tube + Adjustable Crane Stock
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.22, 12), this.mats.matGunmetal);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.012, 0.24);
    root.add(bufferTube);

    const stockGeo = makeProfileGeo(
      [
        [0.19, 0.028],
        [0.36, 0.028],
        [0.36, -0.088],
        [0.24, -0.065],
        [0.19, -0.012],
      ],
      0.044,
      0.004,
    );
    root.add(new THREE.Mesh(stockGeo, this.mats.matTan));

    // Ergonomic polymer grip + trigger guard
    const gripGeo = makeProfileGeo(
      [
        [0.055, -0.026],
        [0.105, -0.026],
        [0.132, -0.115],
        [0.088, -0.12],
      ],
      0.034,
      0.004,
    );
    root.add(new THREE.Mesh(gripGeo, this.mats.matPolymer));
    this.addTriggerAssembly(root, -0.026, 0.025);

    // Tan PMAG with translucent ammo window showing brass 5.56 rounds
    const magGroup = new THREE.Group();
    const magGeo = makeProfileGeo(
      [
        [-0.085, -0.03],
        [-0.025, -0.03],
        [-0.045, -0.17],
        [-0.105, -0.162],
      ],
      0.034,
      0.003,
    );
    magGroup.add(new THREE.Mesh(magGeo, this.mats.matTan));
    const magWin = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.05, 0.018), this.mats.matBrass);
    magWin.position.set(0, -0.105, -0.064);
    magWin.rotation.x = 0.14;
    magGroup.add(magWin);
    root.add(magGroup);

    // Ambidextrous charging handle
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.025), this.mats.matDarkSteel);
    bolt.position.set(0, 0.035, 0.145);
    root.add(bolt);

    this.addGlovedHands(root, [0, -0.078, 0.092], [-0.012, -0.02, -0.26]);
    return {
      root,
      slideOrBolt: bolt,
      magMesh: magGroup,
      muzzlePoint: new THREE.Vector3(0, 0.014, -0.63),
      hipPos: new THREE.Vector3(0.188, -0.175, -0.34),
      adsPos: new THREE.Vector3(0, -0.122, -0.30),
      boltRestZ: 0.145,
    };
  }

  private buildPistol(): WeaponModelRig {
    const root = new THREE.Group();

    // Sculpted stippled polymer lower frame with beavertail & flared magwell
    const frameGeo = makeProfileGeo(
      [
        [-0.125, 0.002],
        [0.074, 0.002],
        [0.09, -0.095],
        [0.044, -0.098],
        [0.025, -0.02],
        [-0.125, -0.018],
      ],
      0.032,
      0.003,
    );
    root.add(new THREE.Mesh(frameGeo, this.mats.matPolymer));
    const magwellFlare = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.052), this.mats.matDarkSteel);
    magwellFlare.position.set(0, -0.098, 0.066);
    magwellFlare.rotation.x = 0.2;
    root.add(magwellFlare);
    this.addTriggerAssembly(root, -0.016, 0.006);

    // Ambidextrous thumb safety & slide catch
    const thumbSafety = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.022), this.mats.matDarkSteel);
    thumbSafety.position.set(0, 0.002, 0.044);
    root.add(thumbSafety);

    // Machined beveled reciprocating slide with chamfered top, chamber hood & serrations
    const slideGroup = new THREE.Group();
    const slideGeo = makeProfileGeo(
      [
        [-0.124, 0.004],
        [0.068, 0.004],
        [0.068, 0.035],
        [-0.118, 0.035],
      ],
      0.032,
      0.004,
    );
    slideGroup.add(new THREE.Mesh(slideGeo, this.mats.matGunmetal));

    // Exposed brushed-steel chamber hood + skeletonized hammer
    const chamberHood = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.034), this.mats.matChromeBolt);
    chamberHood.position.set(0.002, 0.036, -0.028);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.014, 0.014), this.mats.matDarkSteel);
    hammer.position.set(0, 0.024, 0.072);
    hammer.rotation.x = -0.35;
    slideGroup.add(chamberHood, hammer);

    for (let i = 0; i < 6; i++) {
      const ser = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.022, 0.003), this.mats.matDarkSteel);
      ser.position.set(0, 0.02, 0.028 + i * 0.0062);
      slideGroup.add(ser);
    }
    for (let i = 0; i < 4; i++) {
      const fser = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.018, 0.003), this.mats.matDarkSteel);
      fser.position.set(0, 0.02, -0.095 + i * 0.0062);
      slideGroup.add(fser);
    }

    // Tritium glowing 3-dot iron sights
    const rearSightL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.012), this.mats.matDarkSteel);
    rearSightL.position.set(-0.009, 0.042, 0.056);
    const rearSightR = rearSightL.clone();
    rearSightR.position.x = 0.009;
    const dotL = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), this.mats.matTritium);
    dotL.position.set(-0.009, 0.043, 0.063);
    const dotR = dotL.clone();
    dotR.position.x = 0.009;

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.01, 0.012), this.mats.matDarkSteel);
    frontSight.position.set(0, 0.042, -0.106);
    const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.002, 6, 6), this.mats.matTritium);
    frontDot.position.set(0, 0.044, -0.101);

    slideGroup.add(rearSightL, rearSightR, dotL, dotR, frontSight, frontDot);
    root.add(slideGroup);

    // Chrome threaded barrel tip + SureFire-style under-barrel weapon light
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.045, 12), this.mats.matChromeBolt);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.125);
    root.add(barrel);

    const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.064, 12), this.mats.matDarkSteel);
    tacLight.rotation.x = Math.PI / 2;
    tacLight.position.set(0, -0.028, -0.082);
    const tacLens = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.005, 12), this.mats.matLens);
    tacLens.rotation.x = Math.PI / 2;
    tacLens.position.set(0, -0.028, -0.115);
    root.add(tacLight, tacLens);

    // Removable magazine with baseplate
    const magGroup = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.036), this.mats.matDarkSteel);
    magBody.position.set(0, -0.058, 0.058);
    magBody.rotation.x = 0.22;
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.042), this.mats.matRubber);
    magPlate.position.set(0, -0.102, 0.068);
    magPlate.rotation.x = 0.22;
    magGroup.add(magBody, magPlate);
    root.add(magGroup);

    // Authentic CS2 Two-Handed Pistol Grip
    this.addGlovedHands(root, [0, -0.055, 0.056], null, true);
    return {
      root,
      slideOrBolt: slideGroup,
      magMesh: magGroup,
      muzzlePoint: new THREE.Vector3(0, 0.022, -0.155),
      hipPos: new THREE.Vector3(0.175, -0.168, -0.34),
      adsPos: new THREE.Vector3(0, -0.116, -0.33),
      boltRestZ: 0,
    };
  }

  private buildSniper(): WeaponModelRig {
    const root = new THREE.Group();

    // Sculpted desert-tan AWP chassis with true thumbhole stock cutout
    const chassisGeo = makeProfileGeo(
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
    );
    normalizeSideProfileUvs(chassisGeo);
    root.add(new THREE.Mesh(chassisGeo, this.mats.matAwpChassis));

    // Adjustable cheek riser + thick rubber buttpad
    const cheekPad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.13), this.mats.matRubber);
    cheekPad.position.set(0, 0.03, 0.30);
    root.add(cheekPad);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.125, 0.024), this.mats.matRubber);
    buttPad.position.set(0, -0.042, 0.41);
    root.add(buttPad);

    // Upper steel action + chrome bolt sleeve visible in ejection port
    const action = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.24, 14), this.mats.matGunmetal);
    action.rotation.x = Math.PI / 2;
    action.position.set(0, 0.025, -0.02);
    const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.072, 12), this.mats.matChromeBolt);
    boltBody.rotation.x = Math.PI / 2;
    boltBody.position.set(0.012, 0.026, -0.02);
    root.add(action, boltBody);
    this.addPicatinnyRail(root, 0.048, 0.08, -0.14, 0.026);

    // Free-floating heavy fluted barrel + twin-baffle slotted rectangular muzzle brake
    const barrelGeo = makeBarrelLathe([
      [0.016, -0.14],
      [0.014, -0.45],
      [0.012, -0.76],
      [0.009, -0.77],
    ]);
    const barrel = new THREE.Mesh(barrelGeo, this.mats.matDarkSteel);
    barrel.position.set(0, 0.024, 0);
    root.add(barrel);

    const brakeCore = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.068), this.mats.matGunmetal);
    brakeCore.position.set(0, 0.024, -0.795);
    root.add(brakeCore);
    for (const bz of [-0.772, -0.796, -0.82]) {
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.008), this.mats.matDarkSteel);
      baffle.position.set(0, 0.024, bz);
      root.add(baffle);
    }

    // Magnified 3D variable optic scope (Lathe bell + throw lever + turrets + clearcoat lenses)
    const scopeGeo = makeBarrelLathe([
      [0.025, 0.09],
      [0.025, 0.02],
      [0.017, 0.0],
      [0.017, -0.12],
      [0.031, -0.17],
      [0.031, -0.24],
      [0.027, -0.24],
    ]);
    const scope = new THREE.Mesh(scopeGeo, this.mats.matAwpScope);
    scope.position.set(0, 0.086, 0);
    root.add(scope);

    const eyeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 16), this.mats.matLens);
    eyeLens.rotation.x = Math.PI / 2;
    eyeLens.position.set(0, 0.086, 0.089);
    const objLens = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.008, 16), this.mats.matLens);
    objLens.rotation.x = Math.PI / 2;
    objLens.position.set(0, 0.086, -0.238);
    const throwLever = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.024, 8), this.mats.matGunmetal);
    throwLever.position.set(-0.024, 0.102, 0.015);
    throwLever.rotation.z = 0.65;
    root.add(eyeLens, objLens, throwLever);

    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 12), this.mats.matGunmetal);
    turretTop.position.set(0, 0.11, -0.055);
    const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 12), this.mats.matGunmetal);
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(0.022, 0.086, -0.055);
    root.add(turretTop, turretSide);

    for (const rz of [0.02, -0.1]) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.022), this.mats.matGunmetal);
      ring.position.set(0, 0.068, rz);
      root.add(ring);
    }

    // Bolt handle + oversized tactical teardrop knob
    const boltGroup = new THREE.Group();
    const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.038, 8), this.mats.matChromeBolt);
    boltStem.rotation.z = Math.PI / 2;
    boltStem.position.set(0.03, 0.026, 0.04);
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 10), this.mats.matDarkSteel);
    boltKnob.position.set(0.05, 0.022, 0.04);
    boltGroup.add(boltStem, boltKnob);
    root.add(boltGroup);

    // Folded Harris bipod legs + tension springs
    for (const bx of [-0.028, 0.028]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 8), this.mats.matGunmetal);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(bx, -0.022, -0.34);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 8), this.mats.matRubber);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(bx, -0.022, -0.45);
      root.add(leg, foot);
    }

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.078, 0.086), this.mats.matAwpMag);
    mag.position.set(0, -0.058, -0.05);
    root.add(mag);
    this.addTriggerAssembly(root, -0.03, 0.075);

    this.addGlovedHands(root, [0, -0.072, 0.145], [-0.012, -0.022, -0.23]);
    return {
      root,
      slideOrBolt: boltGroup,
      magMesh: mag,
      muzzlePoint: new THREE.Vector3(0, 0.024, -0.855),
      hipPos: new THREE.Vector3(0.20, -0.19, -0.37),
      adsPos: new THREE.Vector3(0, -0.086, -0.32),
      boltRestZ: 0,
    };
  }

  private buildShotgun(): WeaponModelRig {
    const root = new THREE.Group();

    // Beveled heavy anodized tactical receiver
    const recGeo = makeProfileGeo(
      [
        [-0.13, -0.03],
        [0.125, -0.03],
        [0.125, 0.036],
        [-0.13, 0.036],
      ],
      0.048,
      0.004,
    );
    root.add(new THREE.Mesh(recGeo, this.mats.matGunmetal));

    // Chrome bolt visible in ejection port
    const portBolt = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.07), this.mats.matChromeBolt);
    portBolt.position.set(0.024, 0.014, -0.03);
    root.add(portBolt);

    this.addPicatinnyRail(root, 0.04, 0.1, -0.1, 0.026);
    const ghostRear = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 6, 12), this.mats.matDarkSteel);
    ghostRear.position.set(0, 0.054, 0.085);
    const ghostDotL = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 6, 6), this.mats.matTritium);
    ghostDotL.position.set(-0.013, 0.054, 0.087);
    const ghostDotR = ghostDotL.clone();
    ghostDotR.position.x = 0.013;
    root.add(ghostRear, ghostDotL, ghostDotR);

    // Pistol-grip tactical stock
    const stockGeo = makeProfileGeo(
      [
        [0.12, 0.015],
        [0.175, -0.02],
        [0.37, -0.035],
        [0.37, -0.125],
        [0.19, -0.072],
        [0.145, -0.115],
        [0.105, -0.11],
        [0.12, -0.025],
      ],
      0.038,
      0.004,
    );
    root.add(new THREE.Mesh(stockGeo, this.mats.matPolymer));
    this.addTriggerAssembly(root, -0.03, 0.07);

    // Heavy barrel + perforated steel heat-shield + under-barrel mag tube
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0155, 0.52, 16), this.mats.matDarkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.38);
    root.add(barrel);

    const heatShroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0178, 0.0178, 0.31, 14),
      this.mats.matHeatShield,
    );
    heatShroud.rotation.x = Math.PI / 2;
    heatShroud.position.set(0, 0.023, -0.32);
    root.add(heatShroud);

    const frontBead = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 8), this.mats.matRedDot);
    frontBead.position.set(0, 0.04, -0.62);
    root.add(frontBead);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.48, 14), this.mats.matGunmetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.008, -0.36);
    root.add(magTube);

    const barrelClamp = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.055, 0.024), this.mats.matDarkSteel);
    barrelClamp.position.set(0, 0.007, -0.54);
    root.add(barrelClamp);

    // Deep-ribbed rubberized pump-action forend
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(0, -0.01, -0.28);
    const pumpCore = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 12), this.mats.matPolymer);
    pumpCore.rotation.x = Math.PI / 2;
    pumpGroup.add(pumpCore);
    for (let r = -3; r <= 3; r++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0295, 0.01, 12), this.mats.matRubber);
      rib.rotation.x = Math.PI / 2;
      rib.position.z = r * 0.022;
      pumpGroup.add(rib);
    }
    root.add(pumpGroup);

    // Side saddle with 4 red/brass 12-gauge shells on left side of receiver
    for (let s = 0; s < 4; s++) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.042, 10), this.mats.matShellRed);
      shell.position.set(-0.029, 0.006, -0.06 + s * 0.022);
      const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.012, 10), this.mats.matBrass);
      brass.position.set(-0.029, -0.016, -0.06 + s * 0.022);
      root.add(shell, brass);
    }

    this.addGlovedHands(root, [0, -0.072, 0.118], [-0.01, -0.024, -0.28]);
    return {
      root,
      slideOrBolt: pumpGroup,
      muzzlePoint: new THREE.Vector3(0, 0.022, -0.65),
      hipPos: new THREE.Vector3(0.195, -0.185, -0.35),
      adsPos: new THREE.Vector3(0, -0.106, -0.32),
      boltRestZ: -0.28,
    };
  }

  private buildKarambit(): WeaponModelRig {
    const root = new THREE.Group();

    // Pivot centered at hand grip / ring so inspect spins cleanly
    const knifePivot = new THREE.Group();
    knifePivot.position.set(0, 0.042, 0.014);
    root.add(knifePivot);

    const karambitGroup = new THREE.Group();
    const butterflyGroup = new THREE.Group();
    knifePivot.add(karambitGroup, butterflyGroup);

    // === A) KARAMBIT ===
    // 1. Pommel finger ring (dark forged steel outer + polished titanium inner chamfer)
    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.019, 0.0052, 12, 26),
      this.mats.matDarkSteel,
    );
    ringOuter.rotation.y = Math.PI / 2;
    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.0155, 0.0024, 8, 26),
      this.mats.matKarambitEdge,
    );
    ringInner.rotation.y = Math.PI / 2;
    karambitGroup.add(ringOuter, ringInner);

    // 2. Ergonomic contoured G10 handle scales curving down from ring to bolster
    const handleGeo = makeProfileGeo(
      [
        [0.012, -0.016],
        [-0.014, -0.018],
        [-0.028, -0.056],
        [-0.036, -0.098],
        [-0.026, -0.118],
        [0.002, -0.106],
        [0.011, -0.064],
      ],
      0.017,
      0.0032,
    );
    const handleMesh = new THREE.Mesh(handleGeo, this.mats.matPolymer);
    karambitGroup.add(handleMesh);

    // Steel spine backspacer + 3 brass Torx pivot pins along handle
    const spineGeo = makeProfileGeo(
      [
        [0.013, -0.02],
        [0.006, -0.022],
        [-0.001, -0.105],
        [0.006, -0.105],
      ],
      0.008,
      0.0012,
    );
    karambitGroup.add(new THREE.Mesh(spineGeo, this.mats.matGunmetal));

    for (const [py, pz] of [
      [-0.036, -0.004],
      [-0.068, -0.011],
      [-0.098, -0.018],
    ]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.023, 10), this.mats.matBrass);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, py, pz);
      karambitGroup.add(pin);
    }

    // Steel bolster collar where blade tang meets handle
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.032), this.mats.matDarkSteel);
    bolster.position.set(0, -0.114, -0.022);
    bolster.rotation.x = 0.28;
    karambitGroup.add(bolster);

    // 3. Swept curved Hawkbill Karambit Fade Blade (primary titanium-fade body + honed silver bevel edge)
    const bladeGeo = makeProfileGeo(
      [
        [-0.014, -0.108],
        [-0.036, -0.118],
        [-0.072, -0.132],
        [-0.116, -0.126],
        [-0.156, -0.098],
        [-0.184, -0.056],
        [-0.162, -0.07],
        [-0.122, -0.092],
        [-0.078, -0.102],
        [-0.038, -0.098],
      ],
      0.0046,
      0.0014,
    );
    const bladeMesh = new THREE.Mesh(bladeGeo, this.mats.matKarambitBlade);
    // Normalize blade UVs across length/height so the full skin gradient spans bolster -> claw tip
    bladeGeo.computeBoundingBox();
    if (bladeGeo.boundingBox) {
      const posAttr = bladeGeo.getAttribute('position');
      const uvAttr = bladeGeo.getAttribute('uv');
      const min = bladeGeo.boundingBox.min;
      const max = bladeGeo.boundingBox.max;
      const spanZ = Math.max(0.01, max.z - min.z);
      const spanY = Math.max(0.01, max.y - min.y);
      for (let i = 0; i < posAttr.count; i++) {
        const u = 1 - (posAttr.getZ(i) - min.z) / spanZ;
        const v = (posAttr.getY(i) - min.y) / spanY;
        uvAttr.setXY(i, u, v);
      }
      uvAttr.needsUpdate = true;
    }
    karambitGroup.add(bladeMesh);

    // Honed inner concave cutting edge (bright reflective steel sliver)
    const edgeGeo = makeProfileGeo(
      [
        [-0.036, -0.098],
        [-0.078, -0.102],
        [-0.122, -0.092],
        [-0.162, -0.07],
        [-0.184, -0.056],
        [-0.16, -0.075],
        [-0.118, -0.099],
        [-0.074, -0.11],
        [-0.035, -0.105],
      ],
      0.0016,
      0.0005,
    );
    karambitGroup.add(new THREE.Mesh(edgeGeo, this.mats.matKarambitEdge));

    // Machined blade fuller groove
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.0068, 0.006, 0.068), this.mats.matDarkSteel);
    fuller.position.set(0, -0.118, -0.088);
    fuller.rotation.x = -0.1;
    karambitGroup.add(fuller);

    // === B) BUTTERFLY KNIFE (BALISONG) ===
    // Seated cleanly lower in the grip with sleek forward angle
    butterflyGroup.position.set(0.004, -0.048, -0.042);
    butterflyGroup.rotation.x = -0.04;
    butterflyGroup.scale.setScalar(0.94);

    // Tang + Flipper guards extending forward along -Z
    const bTangGeo = makeProfileGeo(
      [
        [-0.016, 0.018],
        [-0.044, 0.019],
        [-0.044, -0.018],
        [-0.016, -0.018],
        [-0.004, -0.028],
        [-0.012, -0.011],
      ],
      0.0085,
      0.0016,
    );
    butterflyGroup.add(new THREE.Mesh(bTangGeo, this.mats.matKarambitEdge));

    // Curved Kukri / Bowie Balisong Blade extending forward to -Z
    const bBladeGeo = makeProfileGeo(
      [
        [-0.042, 0.014],
        [-0.078, 0.019],
        [-0.128, 0.015],
        [-0.174, 0.023],
        [-0.222, 0.044],
        [-0.204, 0.01],
        [-0.164, -0.009],
        [-0.114, -0.014],
        [-0.064, -0.01],
        [-0.042, -0.013],
      ],
      0.0054,
      0.0014,
    );
    normalizeBladeUvs(bBladeGeo);
    butterflyGroup.add(new THREE.Mesh(bBladeGeo, this.mats.matKarambitBlade));

    // Bright honed bottom cutting edge (protrudes cleanly below blade bevel without burying)
    const bEdgeGeo = makeProfileGeo(
      [
        [-0.064, -0.009],
        [-0.114, -0.014],
        [-0.164, -0.009],
        [-0.204, 0.01],
        [-0.222, 0.044],
        [-0.201, 0.007],
        [-0.163, -0.013],
        [-0.114, -0.018],
        [-0.064, -0.013],
      ],
      0.0024,
      0.0007,
    );
    butterflyGroup.add(new THREE.Mesh(bEdgeGeo, this.mats.matKarambitEdge));

    const buildBalisongHandle = (yOffset: number, pitchAngle: number, withLatch: boolean) => {
      const hPivot = new THREE.Group();
      hPivot.position.set(0, yOffset, -0.022);
      hPivot.rotation.x = pitchAngle;

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0105, 0.0105, 0.016, 14),
        this.mats.matKarambitEdge,
      );
      collar.rotation.z = Math.PI / 2;
      hPivot.add(collar);

      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.019, 6),
        this.mats.matBrass,
      );
      screw.rotation.z = Math.PI / 2;
      hPivot.add(screw);

      // Curved contoured handle scale (extends back along +Z into the palm)
      const scaleGeo = makeProfileGeo(
        [
          [0.0, 0.01],
          [0.048, 0.0085],
          [0.105, 0.0025],
          [0.156, -0.01],
          [0.17, -0.018],
          [0.158, -0.026],
          [0.1, -0.014],
          [0.044, -0.0085],
          [0.0, -0.01],
        ],
        0.012,
        0.002,
      );
      normalizeBladeUvs(scaleGeo);
      hPivot.add(new THREE.Mesh(scaleGeo, this.mats.matKarambitBlade));

      // Dark inner channel spacer visible cleanly along top/bottom ridge
      const linerGeo = makeProfileGeo(
        [
          [0.012, 0.009],
          [0.154, -0.012],
          [0.151, -0.021],
          [0.012, -0.007],
        ],
        0.0068,
        0.0008,
      );
      hPivot.add(new THREE.Mesh(linerGeo, this.mats.matDarkSteel));

      // Skeletonized Dark Titanium cutout accents & brass spacer pins
      for (const [hz, hy] of [
        [0.036, -0.0005],
        [0.068, -0.003],
        [0.1, -0.007],
        [0.132, -0.013],
      ]) {
        const hole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0034, 0.0034, 0.0165, 10),
          this.mats.matDarkSteel,
        );
        hole.rotation.z = Math.PI / 2;
        hole.position.set(0, hy, hz);
        hPivot.add(hole);
      }

      for (const [pz, py] of [
        [0.052, -0.0015],
        [0.116, -0.01],
        [0.162, -0.018],
      ]) {
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0024, 0.0024, 0.017, 8),
          this.mats.matBrass,
        );
        pin.rotation.z = Math.PI / 2;
        pin.position.set(0, py, pz);
        hPivot.add(pin);
      }

      if (withLatch) {
        const latch = new THREE.Mesh(
          new THREE.BoxGeometry(0.0065, 0.0075, 0.022),
          this.mats.matKarambitEdge,
        );
        latch.position.set(0, -0.022, 0.172);
        latch.rotation.x = 0.25;
        hPivot.add(latch);
      }

      return hPivot;
    };

    const butterflySafeHandle = buildBalisongHandle(0.011, BUTTERFLY_SAFE_IDLE_ROT_X, false);
    const butterflyBiteHandle = buildBalisongHandle(-0.011, BUTTERFLY_BITE_IDLE_ROT_X, true);
    butterflyGroup.add(butterflySafeHandle, butterflyBiteHandle);
    butterflyGroup.visible = this.knifeModel === 'butterfly';
    karambitGroup.visible = this.knifeModel === 'karambit';

    const addLeftGuardGlove = (target: THREE.Group, yLift: number) => {
      const lWrist = new THREE.Vector3(-0.245, -0.105 + yLift, -0.02);
      const lElbow = new THREE.Vector3(-0.425, -0.25 + yLift, 0.21);
      placeAlignedLimb(
        target,
        lElbow,
        lWrist,
        0.05,
        0.033,
        this.mats.matSleeve,
        this.mats.matGloveAccent,
        this.mats.matGlovePad,
        this.mats.matDarkSteel,
        true,
        this.mats.matGunmetal,
        this.mats.matWatchDial,
      );

      // Relaxed CS2-style forward guard hand (sleek backhand diamond mesh + molded carbon knuckles + curled dark leather fingers)
      const lGlovePivot = new THREE.Group();
      lGlovePivot.position.set(-0.222, -0.095 + yLift, -0.052);
      lGlovePivot.rotation.set(0.58, 0.92, -0.36);

      const lPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.032, 6, 12), this.mats.matGlove);
      lPalm.scale.set(1.05, 1.0, 0.56);
      const lBackAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.025, 6, 10), this.mats.matGloveAccent);
      lBackAccent.scale.set(0.96, 0.94, 0.3);
      lBackAccent.position.set(0, -0.002, -0.009);
      const lKnuckleBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0082, 0.032, 6, 10), this.mats.matGlovePad);
      lKnuckleBridge.rotation.z = Math.PI / 2;
      lKnuckleBridge.position.set(0, 0.017, -0.008);
      lGlovePivot.add(lPalm, lBackAccent, lKnuckleBridge);

      for (let f = 0; f < 4; f++) {
        const fx = -0.0135 + f * 0.009;
        const lenScale = f === 1 || f === 2 ? 1.0 : f === 0 ? 0.9 : 0.78;
        const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.014 * lenScale, 4, 8), this.mats.matGlove);
        prox.position.set(fx, 0.024, 0.001);
        prox.rotation.x = 0.92;
        const dist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0046, 0.011 * lenScale, 4, 8), this.mats.matGlove);
        dist.position.set(fx, 0.021, 0.013);
        dist.rotation.x = 1.95;
        lGlovePivot.add(prox, dist);
      }

      const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0058, 0.018, 4, 8), this.mats.matGlove);
      lThumb.position.set(0.022, 0.008, 0.006);
      lThumb.rotation.set(0.65, 0, -0.62);
      lGlovePivot.add(lThumb);

      target.add(lGlovePivot);
    };

    // 4A. Reverse-grip Tactical Right & Left Gloves (Karambit only)
    const karambitHandGroup = new THREE.Group();
    const rWrist = new THREE.Vector3(0.028, -0.078, 0.062);
    const rElbow = new THREE.Vector3(0.16, -0.22, 0.295);
    placeAlignedLimb(
      karambitHandGroup,
      rElbow,
      rWrist,
      0.052,
      0.034,
      this.mats.matSleeve,
      this.mats.matGloveAccent,
      this.mats.matGlovePad,
      this.mats.matDarkSteel,
    );

    const rPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.023, 0.036, 6, 12), this.mats.matGlove);
    rPalm.scale.set(0.84, 1.0, 0.96);
    rPalm.position.set(0.02, -0.028, 0.018);
    rPalm.rotation.set(0.18, 0, -0.12);
    karambitHandGroup.add(rPalm);

    const rBackAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.028, 6, 10), this.mats.matGloveAccent);
    rBackAccent.scale.set(0.42, 0.96, 0.9);
    rBackAccent.position.set(0.031, -0.028, 0.018);
    rBackAccent.rotation.set(0.18, 0, -0.12);
    karambitHandGroup.add(rBackAccent);

    const rKnuckleArmor = new THREE.Mesh(new THREE.CapsuleGeometry(0.0086, 0.036, 6, 10), this.mats.matGlovePad);
    rKnuckleArmor.position.set(0.02, -0.03, -0.003);
    rKnuckleArmor.rotation.set(0.18, 0.22, -0.1);
    karambitHandGroup.add(rKnuckleArmor);

    // Index finger threaded through the Karambit pommel ring at (0, 0.042, 0.014)
    const idxThru = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.024, 4, 8), this.mats.matGlove);
    idxThru.rotation.z = Math.PI / 2;
    idxThru.position.set(0.002, 0.042, 0.014);
    const idxHook = new THREE.Mesh(new THREE.CapsuleGeometry(0.0064, 0.014, 4, 8), this.mats.matGlove);
    idxHook.rotation.x = Math.PI / 2 - 0.35;
    idxHook.position.set(-0.017, 0.036, 0.024);
    karambitHandGroup.add(idxThru, idxHook);

    // Middle, ring, pinky fingers wrapped cleanly around Karambit vertical handle
    for (let f = 0; f < 3; f++) {
      const fy = -0.004 - f * 0.022;
      const fz = -0.004 - f * 0.005;
      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.018, 4, 8), this.mats.matGlove);
      prox.rotation.z = Math.PI / 2 + 0.12;
      prox.position.set(0.004, fy, fz - 0.011);
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.012, 4, 8), this.mats.matGlove);
      tip.rotation.z = Math.PI / 2 - 0.45;
      tip.position.set(-0.012, fy, fz);
      karambitHandGroup.add(prox, tip);
    }

    const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0076, 0.026, 4, 8), this.mats.matGlove);
    rThumb.rotation.set(0.55, 0, 0.38);
    rThumb.position.set(0.023, 0.018, 0.028);
    karambitHandGroup.add(rThumb);
    addLeftGuardGlove(karambitHandGroup, 0);
    karambitHandGroup.visible = this.knifeModel === 'karambit';
    root.add(karambitHandGroup);

    // 4B. Forward-grip Tactical Right & Left Gloves (Butterfly Knife only, seated snugly around the safe handle)
    const butterflyHandGroup = new THREE.Group();
    const bWrist = new THREE.Vector3(0.032, -0.078, 0.088);
    const bElbow = new THREE.Vector3(0.165, -0.245, 0.31);
    placeAlignedLimb(
      butterflyHandGroup,
      bElbow,
      bWrist,
      0.052,
      0.034,
      this.mats.matSleeve,
      this.mats.matGloveAccent,
      this.mats.matGlovePad,
      this.mats.matDarkSteel,
    );

    // Rounded anatomical palm & diamond-mesh backhand centered right on the handle grip axis (y ≈ -0.052)
    const bPalm = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.044, 6, 12), this.mats.matGlove);
    bPalm.rotation.set(Math.PI / 2 - 0.18, 0.08, 0);
    bPalm.scale.set(0.84, 1.0, 0.94);
    bPalm.position.set(0.021, -0.052, 0.038);

    const bBackAccent = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.036, 6, 10), this.mats.matGloveAccent);
    bBackAccent.rotation.set(Math.PI / 2 - 0.18, 0.08, 0);
    bBackAccent.scale.set(0.4, 0.95, 0.9);
    bBackAccent.position.set(0.031, -0.05, 0.038);

    const bKnuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.0082, 0.044, 6, 10), this.mats.matGlovePad);
    bKnuckle.rotation.set(Math.PI / 2 - 0.14, 0.06, 0);
    bKnuckle.position.set(0.025, -0.038, 0.022);
    butterflyHandGroup.add(bPalm, bBackAccent, bKnuckle);

    // Four rounded dark-leather fingers wrapping snugly around the safe handle (x ≈ 0.004, y ≈ -0.048)
    for (let f = 0; f < 4; f++) {
      const fz = -0.006 + f * 0.0165;
      const fy = -0.039 - f * 0.0038;
      const prox = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.015, 4, 8), this.mats.matGlove);
      prox.rotation.z = Math.PI / 2 + 0.28;
      prox.position.set(0.014, fy, fz);
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0054, 0.011, 4, 8), this.mats.matGlove);
      tip.rotation.z = Math.PI / 2 - 0.85;
      tip.position.set(-0.002, fy - 0.011, fz);
      butterflyHandGroup.add(prox, tip);
    }

    // Thumb braced smoothly along the upper handle spine
    const bThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.024, 4, 8), this.mats.matGlove);
    bThumb.rotation.set(Math.PI / 2 - 0.22, 0.14, 0.12);
    bThumb.position.set(0.018, -0.03, 0.004);
    butterflyHandGroup.add(bThumb);

    addLeftGuardGlove(butterflyHandGroup, 0.042);
    butterflyHandGroup.visible = this.knifeModel === 'butterfly';
    root.add(butterflyHandGroup);

    return {
      root,
      knifePivot,
      karambitGroup,
      butterflyGroup,
      karambitHandGroup,
      butterflyHandGroup,
      butterflySafeHandle,
      butterflyBiteHandle,
      idleYaw: 0.56,
      butterflyIdleYaw: 0.44,
      muzzlePoint: new THREE.Vector3(0, -0.05, -0.18),
      hipPos: new THREE.Vector3(0.125, -0.118, -0.31),
      butterflyHipPos: new THREE.Vector3(0.155, -0.172, -0.33),
      adsPos: new THREE.Vector3(0.125, -0.118, -0.31),
      boltRestZ: 0,
    };
  }

  public setWeapon(id: WeaponId): void {
    this.models[this.activeWeapon].root.visible = false;
    this.activeWeapon = id;
    const rig = this.models[id];
    rig.root.visible = true;
    if (rig.knifePivot) {
      rig.knifePivot.rotation.set(0, 0, 0);
    }
    this.swapDip = 0.14;
    this.inspectTimer = 0;
    this.slashTimer = 0;
  }

  public triggerFire(kick: number): void {
    this.recoilZ = Math.min(0.16, this.recoilZ + kick);
    this.recoilRotX = Math.min(0.28, this.recoilRotX + kick * 1.45);
    this.slideOffset = 0.055;
    this.flashTimer = 0.045;
    this.inspectTimer = 0;

    const rig = this.models[this.activeWeapon];
    this.muzzleFlash.position.copy(rig.muzzlePoint);
    this.muzzleFlash.rotation.set(0, 0, Math.random() * Math.PI);
    this.muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.55);
    this.muzzleFlash.visible = true;

    this.muzzleLight.position.copy(rig.muzzlePoint);
    this.muzzleLight.intensity = 4.5;
  }

  public update(
    dt: number,
    moveSpeed: number,
    isSprinting: boolean,
    isAiming: boolean,
    isReloading: boolean,
    reloadProgress: number,
    isGrounded: boolean,
    isSniperScopeActive: boolean,
  ): void {
    const rig = this.models[this.activeWeapon];
    const isKnife = this.activeWeapon === 'karambit';
    rig.root.visible = !isSniperScopeActive;

    if ((isAiming && !isKnife) || isSprinting || isReloading) {
      this.inspectTimer = 0;
    } else if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    }

    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
    }

    const targetAds = isAiming && !isKnife && !isReloading && !isSprinting ? 1 : 0;
    this.adsAlpha = THREE.MathUtils.damp(this.adsAlpha, targetAds, 14, dt);

    const activeHip =
      isKnife && this.knifeModel === 'butterfly' && rig.butterflyHipPos
        ? rig.butterflyHipPos
        : rig.hipPos;

    const bx = THREE.MathUtils.lerp(activeHip.x, rig.adsPos.x, this.adsAlpha);
    const by = THREE.MathUtils.lerp(activeHip.y, rig.adsPos.y, this.adsAlpha);
    const bz = THREE.MathUtils.lerp(activeHip.z, rig.adsPos.z, this.adsAlpha);

    if (isGrounded && moveSpeed > 0.3) {
      this.bobPhase += dt * (isSprinting ? 12.5 : 8.5) * Math.min(1.2, moveSpeed / 6);
    } else {
      this.bobPhase += dt * 1.8;
    }

    const bobAmp =
      isGrounded && moveSpeed > 0.3
        ? (isSprinting ? 0.018 : 0.009) * (1 - this.adsAlpha * 0.72)
        : 0.0022 * (1 - this.adsAlpha * 0.5);

    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * 1.15;

    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 16, dt);
    this.recoilRotX = THREE.MathUtils.damp(this.recoilRotX, 0, 14, dt);
    this.slideOffset = THREE.MathUtils.damp(this.slideOffset, 0, 22, dt);
    this.swapDip = THREE.MathUtils.damp(this.swapDip, 0, 14, dt);

    let reloadDrop = 0;
    let reloadRoll = 0;
    let reloadPitch = 0;
    if (isReloading) {
      const wave = Math.sin(reloadProgress * Math.PI);
      reloadDrop = wave * 0.14;
      reloadRoll = wave * 0.42;
      reloadPitch = -wave * 0.32;
      if (rig.magMesh) {
        rig.magMesh.position.y = -wave * 0.14;
      }
    } else if (rig.magMesh) {
      rig.magMesh.position.y = THREE.MathUtils.damp(rig.magMesh.position.y, 0, 18, dt);
    }

    const sprintRoll = isSprinting && !isReloading ? 0.24 : 0;
    const sprintYaw = isSprinting && !isReloading ? 0.28 : 0;
    const baseYaw =
      isKnife && this.knifeModel === 'butterfly' && rig.butterflyIdleYaw !== undefined
        ? rig.butterflyIdleYaw
        : rig.idleYaw ?? 0.08;
    const hipCantYaw = baseYaw * (1 - this.adsAlpha);

    // CS2 weapon & Karambit inspect animation (Key F / Key I)
    let inspectYaw = 0;
    let inspectRoll = 0;
    let inspectPitch = 0;
    let inspectShiftX = 0;
    let inspectShiftY = 0;
    let inspectShiftZ = 0;

    if (this.inspectTimer > 0) {
      const u = 1 - this.inspectTimer / this.inspectDuration; // 0..1
      const env = Math.sin(u * Math.PI);

      if (isKnife && rig.knifePivot) {
        if (this.knifeModel === 'butterfly' && rig.butterflySafeHandle && rig.butterflyBiteHandle) {
          // Smooth CS2 Balisong flip & fan inspect kept nicely below crosshair with broad blade profile visible
          inspectShiftX = -env * 0.085;
          inspectShiftY = env * 0.022;
          inspectShiftZ = env * 0.036;
          inspectYaw = -env * 0.16;
          inspectRoll = env * 0.22;
          inspectPitch = env * 0.06;

          if (u < 0.62) {
            const flipNorm = u / 0.62;
            const eased = 1 - Math.pow(1 - flipNorm, 2.1);
            const fanEnv = Math.sin(flipNorm * Math.PI);
            const fan = Math.sin(flipNorm * Math.PI * 2.5) * 0.68 * fanEnv;
            rig.knifePivot.rotation.z = eased * Math.PI * 2;
            rig.knifePivot.rotation.y = Math.sin(flipNorm * Math.PI * 2) * 0.22;
            rig.knifePivot.rotation.x = Math.sin(flipNorm * Math.PI) * 0.18;
            rig.butterflySafeHandle.rotation.x = BUTTERFLY_SAFE_IDLE_ROT_X - Math.abs(fan) * 0.65 - fan * 0.25;
            rig.butterflyBiteHandle.rotation.x = BUTTERFLY_BITE_IDLE_ROT_X + Math.abs(fan) * 0.78 + fan * 0.25;
          } else {
            const holdNorm = (u - 0.62) / 0.38;
            const holdEnv = Math.sin(holdNorm * Math.PI);
            rig.knifePivot.rotation.z = Math.PI * 2;
            rig.knifePivot.rotation.y = holdEnv * 0.14;
            rig.knifePivot.rotation.x = holdEnv * 0.14;
            rig.butterflySafeHandle.rotation.x = BUTTERFLY_SAFE_IDLE_ROT_X;
            rig.butterflyBiteHandle.rotation.x = BUTTERFLY_BITE_IDLE_ROT_X;
          }
        } else {
          // CS2 Karambit finger-ring spin (2 full spins during u = 0..0.56, then centered showcase tilt)
          inspectShiftX = -env * 0.14;
          inspectShiftY = env * 0.042;
          inspectShiftZ = env * 0.042;
          inspectYaw = env * 0.72;
          inspectRoll = -env * 0.16;
          inspectPitch = env * 0.12;

          if (u < 0.56) {
            const spinNorm = u / 0.56;
            const eased = 1 - Math.pow(1 - spinNorm, 2.2);
            rig.knifePivot.rotation.x = eased * Math.PI * 4;
            rig.knifePivot.rotation.y = Math.sin(spinNorm * Math.PI) * 0.34;
            rig.knifePivot.rotation.z = Math.sin(spinNorm * Math.PI) * 0.18;
          } else {
            const holdNorm = (u - 0.56) / 0.44;
            const holdEnv = Math.sin(holdNorm * Math.PI);
            rig.knifePivot.rotation.x = Math.PI * 4;
            rig.knifePivot.rotation.y = holdEnv * 0.56;
            rig.knifePivot.rotation.z = holdEnv * 0.24;
          }
        }
      } else {
        // Two-sided CS2 firearm inspect: left side (0..0.48) -> right ejection port (0.48..0.88) -> rest
        inspectShiftX = -env * 0.058;
        inspectShiftY = env * 0.025;
        inspectShiftZ = env * 0.03;
        if (u < 0.48) {
          const w = Math.sin((u / 0.48) * Math.PI);
          inspectYaw = w * 0.62;
          inspectRoll = -w * 0.42;
          inspectPitch = w * 0.1;
        } else {
          const w = Math.sin(((u - 0.48) / 0.52) * Math.PI);
          inspectYaw = -w * 0.46;
          inspectRoll = w * 0.38;
          inspectPitch = w * 0.08;
        }
      }
    } else if (rig.knifePivot) {
      rig.knifePivot.rotation.x = THREE.MathUtils.damp(rig.knifePivot.rotation.x % (Math.PI * 2), 0, 14, dt);
      rig.knifePivot.rotation.y = THREE.MathUtils.damp(rig.knifePivot.rotation.y, 0, 14, dt);
      rig.knifePivot.rotation.z = THREE.MathUtils.damp(rig.knifePivot.rotation.z % (Math.PI * 2), 0, 14, dt);
      if (rig.butterflySafeHandle && rig.butterflyBiteHandle) {
        rig.butterflySafeHandle.rotation.x = THREE.MathUtils.damp(
          rig.butterflySafeHandle.rotation.x,
          BUTTERFLY_SAFE_IDLE_ROT_X,
          14,
          dt,
        );
        rig.butterflyBiteHandle.rotation.x = THREE.MathUtils.damp(
          rig.butterflyBiteHandle.rotation.x,
          BUTTERFLY_BITE_IDLE_ROT_X,
          14,
          dt,
        );
      }
    }

    // Melee slash / heavy stab arc for Karambit
    let slashX = 0;
    let slashY = 0;
    let slashZ = 0;
    let slashPitch = 0;
    let slashYaw = 0;
    let slashRoll = 0;
    if (this.slashTimer > 0) {
      const s = 1 - this.slashTimer / this.slashDuration;
      if (this.slashHeavy) {
        // Wind-up back (0..0.28) -> fast downward lunge stab (0.28..0.65) -> return
        if (s < 0.28) {
          const k = s / 0.28;
          slashX = k * 0.05;
          slashY = k * 0.04;
          slashZ = k * 0.07;
          slashPitch = k * 0.35;
          slashRoll = -k * 0.35;
        } else {
          const k = Math.sin(((s - 0.28) / 0.72) * Math.PI);
          slashX = -k * 0.14;
          slashY = -k * 0.06;
          slashZ = -k * 0.2;
          slashPitch = -k * 0.65;
          slashYaw = k * 0.45;
          slashRoll = k * 0.52;
        }
      } else {
        // Quick diagonal right-to-left slash
        const swing = Math.sin(s * Math.PI);
        slashX = -swing * 0.22;
        slashY = Math.sin(s * Math.PI * 2) * 0.045;
        slashZ = -swing * 0.12;
        slashPitch = -swing * 0.4;
        slashYaw = swing * 0.95;
        slashRoll = swing * 0.78;
      }
    }

    this.animGroup.position.set(
      bx + bobX + inspectShiftX + slashX,
      by - bobY - this.swapDip - reloadDrop + inspectShiftY + slashY,
      bz + this.recoilZ + inspectShiftZ + slashZ,
    );
    this.animGroup.rotation.set(
      this.recoilRotX + reloadPitch + inspectPitch + slashPitch,
      THREE.MathUtils.damp(this.animGroup.rotation.y, hipCantYaw + sprintYaw + inspectYaw + slashYaw, 12, dt),
      THREE.MathUtils.damp(this.animGroup.rotation.z, sprintRoll + reloadRoll + inspectRoll + slashRoll, 12, dt),
    );

    if (rig.slideOrBolt) {
      rig.slideOrBolt.position.z = rig.boltRestZ + this.slideOffset;
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
  }
}
