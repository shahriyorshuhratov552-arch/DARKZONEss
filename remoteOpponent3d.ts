import * as THREE from 'three';
import type { LanPlayerLoadout } from './lanProtocol';
import type { WeaponId } from './types';

export class RemoteOpponentRig {
  public readonly group = new THREE.Group();
  public readonly torsoHit: THREE.Mesh;
  public readonly headHit: THREE.Mesh;

  private readonly scene: THREE.Scene;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly headGroup = new THREE.Group();
  private readonly weaponMesh: THREE.Mesh;
  private readonly muzzleFlash: THREE.Mesh;

  private readonly matUniform = new THREE.MeshStandardMaterial({
    color: 0x2d3748,
    roughness: 0.82,
    metalness: 0.08,
  });
  private readonly matVest = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.25,
  });
  private readonly matVisor = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.4,
  });
  private readonly matSkin = new THREE.MeshStandardMaterial({
    color: 0xb98b6c,
    roughness: 0.78,
  });
  private readonly matGun = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.35,
    metalness: 0.75,
  });
  private readonly matHitHidden = new THREE.MeshBasicMaterial({ visible: false });
  private readonly matFlash = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  private readonly matContactShadow: THREE.MeshBasicMaterial;

  private readonly bodyParts: THREE.Mesh[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  private targetPos = new THREE.Vector3(0, 0, -21.5);
  private targetYaw = Math.PI;
  private targetPitch = 0;
  private activeWeapon: WeaponId = 'ak47';
  private loadout: LanPlayerLoadout | null = null;
  private hitFlashTimer = 0;
  private muzzleFlashTimer = 0;
  private dead = false;
  private koTimer = 0;
  private walkPhase = 0;
  private active = false;

  constructor(scene: THREE.Scene, shadowsEnabled: boolean, contactShadowMap: THREE.Texture) {
    this.scene = scene;
    this.matContactShadow = new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    const addPart = (mesh: THREE.Mesh, shadow = true) => {
      mesh.castShadow = shadowsEnabled && shadow;
      mesh.receiveShadow = shadowsEnabled;
      this.bodyParts.push(mesh);
      return mesh;
    };

    const shadowDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.55, 14)), this.matContactShadow);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    this.group.add(shadowDisc);

    const geoLeg = track(new THREE.BoxGeometry(0.18, 0.62, 0.2));
    const geoBoot = track(new THREE.BoxGeometry(0.16, 0.14, 0.28));

    this.leftLeg = addPart(new THREE.Mesh(geoLeg, this.matUniform));
    this.leftLeg.position.set(-0.14, 0.42, 0);
    const lBoot = new THREE.Mesh(geoBoot, this.matGun);
    lBoot.position.set(0, -0.32, -0.04);
    this.leftLeg.add(lBoot);
    this.group.add(this.leftLeg);

    this.rightLeg = addPart(new THREE.Mesh(geoLeg, this.matUniform));
    this.rightLeg.position.set(0.14, 0.42, 0);
    const rBoot = new THREE.Mesh(geoBoot, this.matGun);
    rBoot.position.set(0, -0.32, -0.04);
    this.rightLeg.add(rBoot);
    this.group.add(this.rightLeg);

    const torso = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.68, 0.3)), this.matUniform));
    torso.position.set(0, 1.08, 0);
    const vest = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.52, 0.34)), this.matVest));
    vest.position.set(0, 1.12, 0);
    this.group.add(torso, vest);

    // Head group (-Z is player's forward look direction when yaw === 0)
    this.headGroup.position.set(0, 1.56, 0);
    const head = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.28, 0.28)), this.matSkin));
    const helmet = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.18, 0.34)), this.matVest));
    helmet.position.set(0, 0.1, 0);
    const visor = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, 0.06)), this.matVisor), false);
    visor.position.set(0, 0.01, -0.14);
    this.headGroup.add(head, helmet, visor);
    this.group.add(this.headGroup);

    const geoArm = track(new THREE.BoxGeometry(0.15, 0.52, 0.16));
    const armL = addPart(new THREE.Mesh(geoArm, this.matUniform));
    armL.position.set(-0.33, 1.14, -0.16);
    armL.rotation.x = Math.PI / 3;
    const armR = addPart(new THREE.Mesh(geoArm, this.matUniform));
    armR.position.set(0.31, 1.14, -0.18);
    armR.rotation.x = Math.PI / 2.6;
    this.group.add(armL, armR);

    this.weaponMesh = addPart(new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.1, 0.72)), this.matGun));
    this.weaponMesh.position.set(0.18, 1.15, -0.42);
    this.group.add(this.weaponMesh);

    this.muzzleFlash = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.12, 0)), this.matFlash);
    this.muzzleFlash.position.set(0.18, 1.15, -0.85);
    this.muzzleFlash.visible = false;
    this.group.add(this.muzzleFlash);

    this.torsoHit = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 1.35, 0.55)), this.matHitHidden);
    this.torsoHit.position.set(0, 0.78, 0);
    this.torsoHit.userData = { remoteOpponent: true, headshot: false };
    this.group.add(this.torsoHit);

    this.headHit = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.44, 0.44)), this.matHitHidden);
    this.headHit.position.set(0, 1.58, 0);
    this.headHit.userData = { remoteOpponent: true, headshot: true };
    this.group.add(this.headHit);

    this.group.visible = false;
    this.scene.add(this.group);
  }

  public spawnAt(x: number, y: number, z: number, yaw: number, loadout: LanPlayerLoadout): void {
    this.active = true;
    this.dead = false;
    this.koTimer = 0;
    this.hitFlashTimer = 0;
    this.muzzleFlashTimer = 0;
    this.muzzleFlash.visible = false;
    this.targetPos.set(x, y, z);
    this.targetYaw = yaw;
    this.targetPitch = 0;
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, yaw, 0);
    this.group.visible = true;
    this.setLoadout(loadout);
  }

  public hide(): void {
    this.active = false;
    this.group.visible = false;
  }

  public setContactShadowMap(contactShadowMap: THREE.Texture): void {
    this.matContactShadow.map = contactShadowMap;
    this.matContactShadow.needsUpdate = true;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getHitBoxes(): THREE.Object3D[] {
    if (!this.active || this.dead) return [];
    return [this.torsoHit, this.headHit];
  }

  public setTargetState(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    weapon: WeaponId,
    firing: boolean,
  ): void {
    this.targetPos.set(x, y, z);
    this.targetYaw = yaw;
    this.targetPitch = pitch;
    if (this.activeWeapon !== weapon) {
      this.activeWeapon = weapon;
      this.refreshWeaponVisual();
    }
    if (firing && !this.dead) {
      this.muzzleFlashTimer = 0.06;
    }
  }

  public setLoadout(loadout: LanPlayerLoadout): void {
    this.loadout = loadout;
    this.activeWeapon = loadout.weapon;
    this.refreshWeaponVisual();
  }

  private refreshWeaponVisual(): void {
    const w = this.activeWeapon;
    if (w === 'sniper') {
      this.weaponMesh.scale.set(1.0, 1.1, 1.35);
      const awp = this.loadout?.awpSkin;
      this.matGun.color.setHex(
        awp === 'dragon_lore' ? 0xd4a62a : awp === 'asiimov' ? 0xf97316 : 0x9c8864,
      );
    } else if (w === 'karambit') {
      this.weaponMesh.scale.set(0.6, 0.7, 0.42);
      const ks = this.loadout?.knifeSkin;
      this.matGun.color.setHex(
        ks === 'gamma_doppler'
          ? 0x10b981
          : ks === 'gold'
            ? 0xeab308
            : ks === 'crimson'
              ? 0xdc2626
              : ks === 'fade'
                ? 0xdb2777
                : 0x3b82f6,
      );
    } else if (w === 'pistol') {
      this.weaponMesh.scale.set(0.7, 0.85, 0.48);
      this.matGun.color.setHex(0x272a30);
    } else if (w === 'ak47') {
      this.weaponMesh.scale.set(1.0, 1.0, 1.0);
      this.matGun.color.setHex(this.loadout?.akSkin === 'wild_lotus' ? 0x1ea35c : 0x74391a);
    } else {
      this.weaponMesh.scale.set(1.0, 1.0, 1.0);
      this.matGun.color.setHex(0x1e2024);
    }
  }

  public triggerHitFlash(killed: boolean): void {
    this.hitFlashTimer = 0.14;
    if (killed) {
      this.dead = true;
      this.koTimer = 0.35;
    }
  }

  public triggerMuzzleFlash(): void {
    this.muzzleFlashTimer = 0.06;
  }

  public getPosition(): THREE.Vector3 {
    return this.group.position;
  }

  public update(dt: number): void {
    if (!this.active) return;

    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    const lerpAlpha = Math.min(1, dt * 18);
    this.group.position.lerp(this.targetPos, lerpAlpha);

    // Shortest-angle yaw interpolation
    let yawDiff = this.targetYaw - this.group.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.group.rotation.y += yawDiff * Math.min(1, dt * 18);
    this.headGroup.rotation.x = THREE.MathUtils.clamp(this.targetPitch * 0.65, -0.5, 0.5);

    const moved = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ);
    if (moved > 0.002 && !this.dead) {
      this.walkPhase += moved * 6.5;
      const swing = Math.sin(this.walkPhase) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.muzzleFlash.visible = true;
      this.muzzleFlash.rotation.z += dt * 32;
    } else {
      this.muzzleFlash.visible = false;
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.matUniform.emissive.setHex(0x661818);
      this.matVest.emissive.setHex(0x661818);
    } else {
      this.matUniform.emissive.setHex(0x000000);
      this.matVest.emissive.setHex(0x000000);
    }

    if (this.dead) {
      this.koTimer = Math.max(0, this.koTimer - dt);
      this.group.rotation.x = THREE.MathUtils.damp(this.group.rotation.x, Math.PI / 2, 10, dt);
      this.group.position.y = Math.max(-0.15, this.group.position.y - dt * 1.4);
    } else {
      this.group.rotation.x = 0;
    }
  }

  public dispose(): void {
    this.scene.remove(this.group);
    this.geometries.forEach((g) => g.dispose());
    this.matUniform.dispose();
    this.matVest.dispose();
    this.matVisor.dispose();
    this.matSkin.dispose();
    this.matGun.dispose();
    this.matHitHidden.dispose();
    this.matFlash.dispose();
    this.matContactShadow.dispose();
  }
}
