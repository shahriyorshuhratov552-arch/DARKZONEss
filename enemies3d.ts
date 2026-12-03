import * as THREE from 'three';
import {
  BOMB_DEFUSE_SECONDS,
  BOMB_PLANT_SECONDS,
  computeBotSteerDirection,
  computeSupportingFloorY,
  getBombPlantSite,
  getBotCallsign,
  getPlayerCombatTargetY,
  resolveHorizontalCollision,
} from './rules';
import type {
  AABBCollider,
  BombSide,
  BombSiteDef,
  BombSiteId,
  DifficultyConfig,
  EnemyArchetype,
} from './types';

export type BotTeam = 'enemy' | 'ally';
export type BotVisualTeam = 'default' | 't' | 'ct';

export interface SpawnEnemyOptions {
  team?: BotTeam;
  visualTeam?: BotVisualTeam;
  waypoints?: THREE.Vector3[];
  hasBomb?: boolean;
  displayName?: string;
}

export interface BombAiContext {
  playerSide: BombSide;
  bombPlanted: boolean;
  bombPos: THREE.Vector3 | null;
  sites: BombSiteDef[];
  onBotPlant: (site: BombSiteId, x: number, z: number) => void;
  onBotDefuse: () => void;
  onBotActionTick?: (active: boolean) => void;
}

export interface EnemyUpdateOptions {
  playerAlive?: boolean;
  playerCrouching?: boolean;
  onBotTracer?: (from: THREE.Vector3, to: THREE.Vector3) => void;
  onBotKill?: (killer: EnemySoldier, victim: EnemySoldier, headshot: boolean) => void;
  bombContext?: BombAiContext;
}

export interface EnemySoldier {
  id: number;
  displayName: string;
  archetype: EnemyArchetype;
  team: BotTeam;
  visualTeam: BotVisualTeam;
  group: THREE.Group;
  bodyParts: THREE.Mesh[];
  hitBoxes: THREE.Mesh[]; // 0 = torso, 1 = head
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line | null;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireCooldown: number;
  baseFireInterval: number;
  burstRemaining: number;
  burstDelay: number;
  telegraphTimer: number;
  strafeSign: number;
  strafeTimer: number;
  hitFlashTimer: number;
  koTimer: number; // > 0 when dying
  dead: boolean;
  muzzleFlashTimer: number;
  passive: boolean;
  slotIndex?: number;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  hasBomb: boolean;
  bombActionTimer: number;
  stuckTimer: number;
  stuckSign: number;
  detourTimer: number;
}

const _toTarget = new THREE.Vector3();
const _moveGoal = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _knockDir = new THREE.Vector3();

export class EnemyManager {
  public readonly enemies: EnemySoldier[] = [];
  private nextId = 1;
  private readonly scene: THREE.Scene;
  private readonly raycaster = new THREE.Raycaster();
  private readonly shadowsEnabled: boolean;
  private readonly contactShadowMap: THREE.Texture;

  // Shared geometries
  private readonly geoBoot = new THREE.BoxGeometry(0.16, 0.14, 0.28);
  private readonly geoLeg = new THREE.BoxGeometry(0.18, 0.62, 0.2);
  private readonly geoTorso = new THREE.BoxGeometry(0.52, 0.68, 0.3);
  private readonly geoVest = new THREE.BoxGeometry(0.56, 0.52, 0.34);
  private readonly geoHead = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private readonly geoHelmet = new THREE.BoxGeometry(0.34, 0.18, 0.34);
  private readonly geoVisor = new THREE.BoxGeometry(0.28, 0.08, 0.06);
  private readonly geoArm = new THREE.BoxGeometry(0.15, 0.52, 0.16);
  private readonly geoRifle = new THREE.BoxGeometry(0.06, 0.09, 0.72);
  private readonly geoFlash = new THREE.OctahedronGeometry(0.12, 0);
  private readonly geoShadow = new THREE.CircleGeometry(0.55, 14);
  private readonly geoTorsoHit = new THREE.BoxGeometry(0.75, 1.35, 0.55);
  private readonly geoHeadHit = new THREE.BoxGeometry(0.44, 0.44, 0.44);

  private readonly matFlash = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  private readonly matHitHidden = new THREE.MeshBasicMaterial({ visible: false });
  private readonly matContactShadow: THREE.MeshBasicMaterial;
  private readonly matGun = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.38,
    metalness: 0.8,
  });

  constructor(scene: THREE.Scene, shadowsEnabled: boolean, contactShadowMap: THREE.Texture) {
    this.scene = scene;
    this.shadowsEnabled = shadowsEnabled;
    this.contactShadowMap = contactShadowMap;
    this.matContactShadow = new THREE.MeshBasicMaterial({
      map: this.contactShadowMap,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
  }

  public setContactShadowMap(tex: THREE.Texture): void {
    this.matContactShadow.map = tex;
    this.matContactShadow.needsUpdate = true;
  }

  public spawnEnemy(
    archetype: EnemyArchetype,
    pos: THREE.Vector3,
    diff: DifficultyConfig,
    passive = false,
    slotIndex?: number,
    options?: SpawnEnemyOptions,
  ): EnemySoldier {
    const id = this.nextId++;
    const team: BotTeam = options?.team ?? 'enemy';
    const visualTeam: BotVisualTeam = options?.visualTeam ?? 'default';

    const group = new THREE.Group();
    group.position.copy(pos);

    const scale = archetype === 'heavy' ? 1.15 : archetype === 'sniper' ? 0.96 : 1.0;
    group.scale.setScalar(scale);

    // Distinct visual uniforms for CT (navy/cyan) vs T (desert tan/amber) vs classic arena
    let uniformColor =
      archetype === 'heavy' ? 0x35393e : archetype === 'sniper' ? 0x3c4a3e : 0x5c533c;
    let vestColor =
      archetype === 'heavy' ? 0x222428 : archetype === 'sniper' ? 0x2f3a2e : 0x414834;
    let visorColor =
      archetype === 'heavy' ? 0xe03e36 : archetype === 'sniper' ? 0x38bdf8 : 0xd97706;

    if (visualTeam === 'ct') {
      uniformColor = archetype === 'heavy' ? 0x1f3042 : 0x2a4059;
      vestColor = 0x14202e;
      visorColor = 0x38bdf8;
    } else if (visualTeam === 't') {
      uniformColor = archetype === 'heavy' ? 0x6b533b : 0x876f4e;
      vestColor = 0x3b2d20;
      visorColor = 0xf59e0b;
    }

    const matUniform = new THREE.MeshStandardMaterial({
      color: uniformColor,
      roughness: 0.85,
      metalness: 0.05,
    });
    const matVest = new THREE.MeshStandardMaterial({
      color: vestColor,
      roughness: 0.65,
      metalness: 0.2,
    });
    const matSkin = new THREE.MeshStandardMaterial({
      color: 0xb98b6c,
      roughness: 0.78,
      metalness: 0.0,
    });
    const matVisor = new THREE.MeshStandardMaterial({
      color: visorColor,
      emissive: visorColor,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.35,
    });

    const bodyParts: THREE.Mesh[] = [];
    const registerPart = (mesh: THREE.Mesh, shadow = true) => {
      mesh.castShadow = this.shadowsEnabled && shadow;
      mesh.receiveShadow = this.shadowsEnabled;
      group.add(mesh);
      bodyParts.push(mesh);
      return mesh;
    };

    // Contact shadow disc
    const contact = new THREE.Mesh(this.geoShadow, this.matContactShadow);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.03;
    group.add(contact);

    // Legs & Boots
    const leftLeg = registerPart(new THREE.Mesh(this.geoLeg, matUniform));
    leftLeg.position.set(-0.14, 0.42, 0);
    const leftBoot = new THREE.Mesh(this.geoBoot, this.matGun);
    leftBoot.position.set(0, -0.32, 0.04);
    leftLeg.add(leftBoot);

    const rightLeg = registerPart(new THREE.Mesh(this.geoLeg, matUniform));
    rightLeg.position.set(0.14, 0.42, 0);
    const rightBoot = new THREE.Mesh(this.geoBoot, this.matGun);
    rightBoot.position.set(0, -0.32, 0.04);
    rightLeg.add(rightBoot);

    // Torso + Armor Vest
    const torso = registerPart(new THREE.Mesh(this.geoTorso, matUniform));
    torso.position.set(0, 1.08, 0);
    const vest = registerPart(new THREE.Mesh(this.geoVest, matVest));
    vest.position.set(0, 1.12, 0);

    // Head + Helmet + Goggle Visor
    const head = registerPart(new THREE.Mesh(this.geoHead, matSkin));
    head.position.set(0, 1.56, 0);
    const helmet = registerPart(new THREE.Mesh(this.geoHelmet, matVest));
    helmet.position.set(0, 1.66, 0);
    const visor = registerPart(new THREE.Mesh(this.geoVisor, matVisor), false);
    visor.position.set(0, 1.57, 0.14);

    // Arms + Rifle
    const armL = registerPart(new THREE.Mesh(this.geoArm, matUniform));
    armL.position.set(-0.33, 1.14, 0.16);
    armL.rotation.x = -Math.PI / 3;
    const armR = registerPart(new THREE.Mesh(this.geoArm, matUniform));
    armR.position.set(0.31, 1.14, 0.18);
    armR.rotation.x = -Math.PI / 2.6;

    const rifle = registerPart(new THREE.Mesh(this.geoRifle, this.matGun));
    rifle.position.set(0.18, 1.15, 0.42);

    const muzzleFlash = new THREE.Mesh(this.geoFlash, this.matFlash);
    muzzleFlash.position.set(0.18, 1.15, 0.85);
    muzzleFlash.visible = false;
    group.add(muzzleFlash);

    // Sniper red laser telegraph line
    let laserLine: THREE.Line | null = null;
    if (archetype === 'sniper') {
      const lGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 1),
      ]);
      const lMat = new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.78 });
      laserLine = new THREE.Line(lGeo, lMat);
      laserLine.visible = false;
      this.scene.add(laserLine);
    }

    // Dedicated simplified raycast hitboxes (torso + headshot)
    const torsoHit = new THREE.Mesh(this.geoTorsoHit, this.matHitHidden);
    torsoHit.position.set(0, 0.78, 0);
    torsoHit.userData = { enemyId: id, headshot: false, team };
    group.add(torsoHit);

    const headHit = new THREE.Mesh(this.geoHeadHit, this.matHitHidden);
    headHit.position.set(0, 1.58, 0);
    headHit.userData = { enemyId: id, headshot: true, team };
    group.add(headHit);

    this.scene.add(group);

    const baseHp = archetype === 'heavy' ? 190 : archetype === 'sniper' ? 85 : 100;
    const baseSpeed = archetype === 'heavy' ? 2.8 : archetype === 'sniper' ? 3.8 : 4.6;
    const baseDamage = archetype === 'heavy' ? 14 : archetype === 'sniper' ? 28 : 10;
    const baseFireInterval = archetype === 'heavy' ? 1.55 : archetype === 'sniper' ? 2.8 : 1.35;

    const displayName =
      options?.displayName ?? getBotCallsign(visualTeam, slotIndex, id);

    const soldier: EnemySoldier = {
      id,
      displayName,
      archetype,
      team,
      visualTeam,
      group,
      bodyParts,
      hitBoxes: [torsoHit, headHit],
      leftLeg,
      rightLeg,
      muzzleFlash,
      laserLine,
      position: group.position,
      velocity: new THREE.Vector3(),
      hp: Math.round(baseHp * diff.enemyHpMult),
      maxHp: Math.round(baseHp * diff.enemyHpMult),
      speed: baseSpeed * diff.enemySpeedMult,
      damage: Math.round(baseDamage * diff.enemyDamageMult),
      fireCooldown: 0.7 + Math.random() * 1.1,
      baseFireInterval: baseFireInterval / diff.enemyFireRateMult,
      burstRemaining: 0,
      burstDelay: 0,
      telegraphTimer: 0,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5 + Math.random() * 2,
      hitFlashTimer: 0,
      koTimer: 0,
      dead: false,
      muzzleFlashTimer: 0,
      passive,
      slotIndex,
      waypoints: (options?.waypoints ?? []).map((w) => w.clone()),
      waypointIndex: 0,
      hasBomb: Boolean(options?.hasBomb),
      bombActionTimer: 0,
      stuckTimer: 0,
      stuckSign: id % 2 === 0 ? 1 : -1,
      detourTimer: 0,
    };

    this.enemies.push(soldier);
    return soldier;
  }

  public getAllHitBoxes(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.team === 'enemy' && !e.dead && e.koTimer <= 0) {
        out.push(e.hitBoxes[0], e.hitBoxes[1]);
      }
    }
    return out;
  }

  public applyDamageToEnemy(
    enemyId: number,
    dmg: number,
    knockDir: THREE.Vector3,
  ): {
    hit: boolean;
    killed: boolean;
    archetype: EnemyArchetype | null;
    slotIndex?: number;
    team?: BotTeam;
    visualTeam?: BotVisualTeam;
    displayName?: string;
  } {
    const e = this.enemies.find((x) => x.id === enemyId);
    if (!e || e.dead || e.koTimer > 0) {
      return { hit: false, killed: false, archetype: null };
    }
    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlashTimer = 0.06;
    e.bodyParts.forEach((part) => {
      const mat = part.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.85;
      }
    });

    if (!e.passive) {
      e.velocity.addScaledVector(knockDir, e.archetype === 'heavy' ? 1.5 : 3.2);
    }

    if (e.hp <= 0) {
      e.koTimer = 0.42;
      if (e.laserLine) e.laserLine.visible = false;
      return {
        hit: true,
        killed: true,
        archetype: e.archetype,
        slotIndex: e.slotIndex,
        team: e.team,
        visualTeam: e.visualTeam,
        displayName: e.displayName,
      };
    }
    return {
      hit: true,
      killed: false,
      archetype: e.archetype,
      slotIndex: e.slotIndex,
      team: e.team,
      visualTeam: e.visualTeam,
      displayName: e.displayName,
    };
  }

  private hasLineOfSight(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    worldMeshes: THREE.Object3D[],
  ): boolean {
    _rayOrigin.set(fromX, fromY, fromZ);
    _rayDir.set(toX - fromX, toY - fromY, toZ - fromZ);
    const rayLen = _rayDir.length();
    if (rayLen < 0.05) return true;
    _rayDir.divideScalar(rayLen);
    this.raycaster.set(_rayOrigin, _rayDir);
    this.raycaster.far = rayLen;
    return this.raycaster.intersectObjects(worldMeshes, false).length === 0;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    colliders: readonly AABBCollider[],
    worldMeshes: THREE.Object3D[],
    onPlayerHit: (damage: number, fromPos: THREE.Vector3, attacker?: EnemySoldier) => void,
    onEnemyShoot: (dist: number) => void,
    mapBounds: { minX: number; maxX: number; minZ: number; maxZ: number } = {
      minX: -50,
      maxX: 50,
      minZ: -50,
      maxZ: 50,
    },
    suppressAttacks = false,
    options?: EnemyUpdateOptions,
  ): void {
    const playerAlive = options?.playerAlive !== false;
    const playerCrouching = Boolean(options?.playerCrouching);
    const bombCtx = options?.bombContext;
    let activeAttackers = 0;
    let anyBotBombAction = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // Hit flash decay
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.bodyParts.forEach((part) => {
            const mat = part.material as THREE.MeshStandardMaterial;
            if (mat && mat.emissive) {
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
            }
          });
        }
      }

      if (e.muzzleFlashTimer > 0) {
        e.muzzleFlashTimer -= dt;
        if (e.muzzleFlashTimer <= 0) {
          e.muzzleFlash.visible = false;
        }
      }

      // KO topple transition
      if (e.koTimer > 0) {
        e.koTimer -= dt;
        const progress = 1 - Math.max(0, e.koTimer / 0.42);
        e.group.rotation.x = -progress * (Math.PI / 2);
        e.position.y = -progress * 0.25;
        if (e.koTimer <= 0) {
          e.dead = true;
          this.removeEnemyAt(i);
        }
        continue;
      }

      // Passive training bots never move and never shoot
      if (e.passive) {
        if (e.laserLine) e.laserLine.visible = false;
        e.leftLeg.rotation.x = 0;
        e.rightLeg.rotation.x = 0;
        e.group.rotation.y = 0;
        continue;
      }

      // 1. Target Acquisition (multi-team support with true crouch/head LOS heights)
      const eyeY = e.position.y + 1.48;
      const pChestY = getPlayerCombatTargetY(playerPos.y, playerCrouching, false);
      const pHeadY = getPlayerCombatTargetY(playerPos.y, playerCrouching, true);

      let targetIsPlayer = false;
      let targetSoldier: EnemySoldier | null = null;
      let targetX = playerPos.x;
      let targetY = pChestY;
      let targetZ = playerPos.z;
      let bestVisibleDist = Infinity;
      let bestAnyDist = Infinity;
      let bestAnyIsPlayer = false;
      let bestAnySoldier: EnemySoldier | null = null;
      let targetVisible = false;

      if (e.team === 'enemy' && playerAlive) {
        const dPlayer = Math.hypot(playerPos.x - e.position.x, playerPos.z - e.position.z);
        bestAnyDist = dPlayer;
        bestAnyIsPlayer = true;
        if (dPlayer < 65) {
          const chestVisible = this.hasLineOfSight(
            e.position.x,
            eyeY,
            e.position.z,
            playerPos.x,
            pChestY,
            playerPos.z,
            worldMeshes,
          );
          const headVisible =
            chestVisible ||
            this.hasLineOfSight(
              e.position.x,
              eyeY,
              e.position.z,
              playerPos.x,
              pHeadY,
              playerPos.z,
              worldMeshes,
            );
          if (chestVisible || headVisible) {
            bestVisibleDist = dPlayer;
            targetIsPlayer = true;
            targetX = playerPos.x;
            targetY = chestVisible ? pChestY : pHeadY;
            targetZ = playerPos.z;
            targetVisible = true;
          }
        }
      }

      for (let j = 0; j < this.enemies.length; j++) {
        const other = this.enemies[j];
        if (other === e || other.dead || other.koTimer > 0 || other.team === e.team) continue;
        const dBot = Math.hypot(other.position.x - e.position.x, other.position.z - e.position.z);
        if (dBot < bestAnyDist) {
          bestAnyDist = dBot;
          bestAnyIsPlayer = false;
          bestAnySoldier = other;
        }
        const otherY = other.position.y + 1.32;
        if (
          dBot < bestVisibleDist &&
          dBot < 65 &&
          this.hasLineOfSight(e.position.x, eyeY, e.position.z, other.position.x, otherY, other.position.z, worldMeshes)
        ) {
          bestVisibleDist = dBot;
          targetIsPlayer = false;
          targetSoldier = other;
          targetX = other.position.x;
          targetY = otherY;
          targetZ = other.position.z;
          targetVisible = true;
        }
      }

      if (!targetVisible) {
        if (bestAnyIsPlayer) {
          targetIsPlayer = true;
          targetX = playerPos.x;
          targetY = pChestY;
          targetZ = playerPos.z;
        } else if (bestAnySoldier) {
          targetIsPlayer = false;
          targetSoldier = bestAnySoldier;
          targetX = bestAnySoldier.position.x;
          targetY = bestAnySoldier.position.y + 1.32;
          targetZ = bestAnySoldier.position.z;
        }
      }

      const hasCombatTarget = targetIsPlayer || targetSoldier !== null;

      // 2. Bomb Objective Handling (CT bot defusing OR T carrier planting)
      let performingBombTask = false;
      if (!suppressAttacks && bombCtx) {
        if (
          e.visualTeam === 'ct' &&
          bombCtx.bombPlanted &&
          bombCtx.bombPos &&
          (!targetVisible || bestVisibleDist > 9)
        ) {
          const distToBomb = Math.hypot(
            bombCtx.bombPos.x - e.position.x,
            bombCtx.bombPos.z - e.position.z,
          );
          if (distToBomb <= 2.4) {
            performingBombTask = true;
            anyBotBombAction = true;
            e.bombActionTimer += dt;
            if (e.bombActionTimer >= BOMB_DEFUSE_SECONDS) {
              e.bombActionTimer = 0;
              bombCtx.onBotDefuse();
            }
          } else {
            e.bombActionTimer = 0;
          }
        } else if (
          e.visualTeam === 't' &&
          e.hasBomb &&
          !bombCtx.bombPlanted &&
          (!targetVisible || bestVisibleDist > 9)
        ) {
          const inSite = getBombPlantSite(e.position.x, e.position.z, bombCtx.sites);
          if (inSite) {
            performingBombTask = true;
            anyBotBombAction = true;
            e.bombActionTimer += dt;
            if (e.bombActionTimer >= BOMB_PLANT_SECONDS) {
              e.bombActionTimer = 0;
              e.hasBomb = false;
              bombCtx.onBotPlant(inSite, e.position.x, e.position.z);
            }
          } else {
            e.bombActionTimer = 0;
          }
        } else {
          e.bombActionTimer = 0;
        }
      }

      // 3. Movement Goal: Bomb Objective, Lane Waypoints, or Combat Target
      while (e.waypointIndex < e.waypoints.length) {
        const wp = e.waypoints[e.waypointIndex];
        if (Math.hypot(wp.x - e.position.x, wp.z - e.position.z) < 2.8) {
          e.waypointIndex++;
        } else {
          break;
        }
      }

      let useGoalX = targetX;
      let useGoalZ = targetZ;
      if (bombCtx && bombCtx.bombPlanted && bombCtx.bombPos && e.visualTeam === 'ct') {
        useGoalX = bombCtx.bombPos.x;
        useGoalZ = bombCtx.bombPos.z;
      } else if (
        bombCtx &&
        e.visualTeam === 't' &&
        e.hasBomb &&
        !bombCtx.bombPlanted &&
        (!targetVisible || bestVisibleDist > 9)
      ) {
        if (e.waypointIndex < e.waypoints.length) {
          useGoalX = e.waypoints[e.waypointIndex].x;
          useGoalZ = e.waypoints[e.waypointIndex].z;
        } else if (bombCtx.sites.length > 0) {
          let bestSite = bombCtx.sites[0];
          let bestSiteDist = Math.hypot(bestSite.x - e.position.x, bestSite.z - e.position.z);
          for (let s = 1; s < bombCtx.sites.length; s++) {
            const dSite = Math.hypot(bombCtx.sites[s].x - e.position.x, bombCtx.sites[s].z - e.position.z);
            if (dSite < bestSiteDist) {
              bestSite = bombCtx.sites[s];
              bestSiteDist = dSite;
            }
          }
          useGoalX = bestSite.x;
          useGoalZ = bestSite.z;
        }
      } else if (!targetVisible && e.waypointIndex < e.waypoints.length) {
        useGoalX = e.waypoints[e.waypointIndex].x;
        useGoalZ = e.waypoints[e.waypointIndex].z;
      }

      const goalDist = Math.hypot(useGoalX - e.position.x, useGoalZ - e.position.z);
      e.detourTimer = Math.max(0, e.detourTimer - dt);
      if (!targetVisible || goalDist > 3.5) {
        const steer = computeBotSteerDirection(
          e.position.x,
          e.position.z,
          e.position.y,
          useGoalX,
          useGoalZ,
          0.5,
          colliders,
          e.stuckSign,
          e.detourTimer > 0,
        );
        _moveGoal.set(steer.dirX, 0, steer.dirZ);
      } else if (goalDist > 0.001) {
        _moveGoal.set((useGoalX - e.position.x) / goalDist, 0, (useGoalZ - e.position.z) / goalDist);
      } else {
        _moveGoal.set(0, 0, 0);
      }

      _toTarget.set(targetX - e.position.x, 0, targetZ - e.position.z);
      const targetDist = _toTarget.length();
      if (targetDist > 0.001) {
        _toTarget.divideScalar(targetDist);
      }

      // Face visible enemy if one exists, otherwise face movement direction
      const lookDirX = targetVisible ? _toTarget.x : _moveGoal.x;
      const lookDirZ = targetVisible ? _toTarget.z : _moveGoal.z;
      if (Math.abs(lookDirX) > 0.001 || Math.abs(lookDirZ) > 0.001) {
        const targetYaw = Math.atan2(lookDirX, lookDirZ);
        let yawDiff = targetYaw - e.group.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        e.group.rotation.y += yawDiff * Math.min(1, dt * 8);
      }

      // Archetype movement policies
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeSign *= -1;
        e.strafeTimer = 1.4 + Math.random() * 1.8;
      }
      _side.set(-_moveGoal.z * e.strafeSign, 0, _moveGoal.x * e.strafeSign);

      let moveX = 0;
      let moveZ = 0;
      if (!performingBombTask && (hasCombatTarget || e.waypointIndex < e.waypoints.length || (bombCtx?.bombPlanted && e.visualTeam === 'ct'))) {
        if (bombCtx?.bombPlanted && e.visualTeam === 'ct' && (!targetVisible || bestVisibleDist > 9)) {
          // Urgent rush toward planted C4
          if (goalDist > 1.8) {
            moveX += _moveGoal.x * e.speed * 1.05;
            moveZ += _moveGoal.z * e.speed * 1.05;
          }
        } else if (!targetVisible) {
          // Follow lane waypoint / target cleanly
          moveX += _moveGoal.x * e.speed;
          moveZ += _moveGoal.z * e.speed;
          moveX += _side.x * e.speed * 0.16;
          moveZ += _side.z * e.speed * 0.16;
        } else if (e.archetype === 'assault') {
          if (targetDist > 14) {
            moveX += _toTarget.x * e.speed;
            moveZ += _toTarget.z * e.speed;
          } else if (targetDist < 8) {
            moveX -= _toTarget.x * e.speed * 0.5;
            moveZ -= _toTarget.z * e.speed * 0.5;
          }
          moveX += _side.x * e.speed * 0.6;
          moveZ += _side.z * e.speed * 0.6;
        } else if (e.archetype === 'heavy') {
          if (targetDist > 8) {
            moveX += _toTarget.x * e.speed;
            moveZ += _toTarget.z * e.speed;
          }
          moveX += _side.x * e.speed * 0.25;
          moveZ += _side.z * e.speed * 0.25;
        } else {
          if (targetDist > 34) {
            moveX += _toTarget.x * e.speed;
            moveZ += _toTarget.z * e.speed;
          } else if (targetDist < 20) {
            moveX -= _toTarget.x * e.speed * 0.85;
            moveZ -= _toTarget.z * e.speed * 0.85;
          }
          if (e.telegraphTimer <= 0) {
            moveX += _side.x * e.speed * 0.45;
            moveZ += _side.z * e.speed * 0.45;
          }
        }
      }

      // Soft separation from teammate/other bots so 5v5 squads spread naturally
      for (let j = 0; j < this.enemies.length; j++) {
        const other = this.enemies[j];
        if (other === e || other.dead || other.koTimer > 0) continue;
        const sdx = e.position.x - other.position.x;
        const sdz = e.position.z - other.position.z;
        const sdSq = sdx * sdx + sdz * sdz;
        if (sdSq > 0.001 && sdSq < 1.35 * 1.35) {
          const sd = Math.sqrt(sdSq);
          const push = (1.35 - sd) * 2.5;
          moveX += (sdx / sd) * push;
          moveZ += (sdz / sd) * push;
        }
      }

      // Apply knockback decay + movement
      e.velocity.multiplyScalar(Math.exp(-8 * dt));
      const nextX = THREE.MathUtils.clamp(
        e.position.x + (moveX + e.velocity.x) * dt,
        mapBounds.minX,
        mapBounds.maxX,
      );
      const nextZ = THREE.MathUtils.clamp(
        e.position.z + (moveZ + e.velocity.z) * dt,
        mapBounds.minZ,
        mapBounds.maxZ,
      );

      const resolved = resolveHorizontalCollision(nextX, nextZ, e.position.y, 1.8, 0.48, colliders);
      const movedDist = Math.hypot(resolved.x - e.position.x, resolved.z - e.position.z);
      e.position.x = resolved.x;
      e.position.z = resolved.z;

      const supportY = computeSupportingFloorY(e.position.x, e.position.z, e.position.y, 0.4, colliders);
      e.position.y = THREE.MathUtils.damp(e.position.y, supportY, 14, dt);

      const intendedSpeed = Math.hypot(moveX, moveZ);
      if (!performingBombTask && intendedSpeed > 0.8 && movedDist < intendedSpeed * dt * 0.22) {
        e.stuckTimer += dt;
        if (e.stuckTimer >= 0.42) {
          e.stuckSign *= -1;
          e.detourTimer = 1.1;
          e.stuckTimer = 0;
          if (!targetVisible && e.waypointIndex < e.waypoints.length) {
            const wp = e.waypoints[e.waypointIndex];
            if (Math.hypot(wp.x - e.position.x, wp.z - e.position.z) < 5.5) {
              e.waypointIndex++;
            }
          }
        }
      } else {
        e.stuckTimer = Math.max(0, e.stuckTimer - dt * 2);
      }

      // Gait-synced leg swing
      if (movedDist > 0.002) {
        const phase = performance.now() * 0.008 * (e.speed / 4);
        e.leftLeg.rotation.x = Math.sin(phase) * 0.55;
        e.rightLeg.rotation.x = -Math.sin(phase) * 0.55;
      } else {
        e.leftLeg.rotation.x = THREE.MathUtils.damp(e.leftLeg.rotation.x, 0, 10, dt);
        e.rightLeg.rotation.x = THREE.MathUtils.damp(e.rightLeg.rotation.x, 0, 10, dt);
      }

      // Attack / Telegraph logic
      const playerDist = Math.hypot(playerPos.x - e.position.x, playerPos.z - e.position.z);
      if (!suppressAttacks && !performingBombTask && hasCombatTarget && targetVisible && targetDist < 58 && activeAttackers < 6) {
        activeAttackers++;

        const deliverHit = (hitProb: number) => {
          const shootDistFromPlayer = playerDist;
          onEnemyShoot(shootDistFromPlayer);
          const yaw = e.group.rotation.y;
          _muzzleWorld.set(
            e.position.x + Math.sin(yaw) * 0.58,
            e.position.y + 1.24,
            e.position.z + Math.cos(yaw) * 0.58,
          );
          _targetWorld.set(targetX, targetY, targetZ);
          options?.onBotTracer?.(_muzzleWorld, _targetWorld);

          const effectiveProb = targetIsPlayer && playerCrouching ? hitProb * 0.82 : hitProb;
          if (Math.random() < effectiveProb) {
            if (targetIsPlayer) {
              onPlayerHit(e.damage, e.position, e);
            } else if (targetSoldier) {
              _knockDir.set(targetX - e.position.x, 0, targetZ - e.position.z).normalize();
              const botHeadshot = Math.random() < (e.archetype === 'sniper' ? 0.35 : 0.16);
              const hitDmg = botHeadshot ? Math.round(e.damage * 1.45) : e.damage;
              const botHit = this.applyDamageToEnemy(targetSoldier.id, hitDmg, _knockDir);
              if (botHit.killed) {
                options?.onBotKill?.(e, targetSoldier, botHeadshot);
              }
            }
          }
        };

        if (e.archetype === 'sniper') {
          if (e.telegraphTimer > 0) {
            e.telegraphTimer -= dt;
            if (e.laserLine) {
              e.laserLine.visible = true;
              const posAttr = e.laserLine.geometry.getAttribute('position') as THREE.BufferAttribute;
              posAttr.setXYZ(0, e.position.x, e.position.y + 1.32, e.position.z);
              posAttr.setXYZ(1, targetX, targetY, targetZ);
              posAttr.needsUpdate = true;
            }
            if (e.telegraphTimer <= 0) {
              if (e.laserLine) e.laserLine.visible = false;
              e.muzzleFlash.visible = true;
              e.muzzleFlashTimer = 0.08;
              const hitChance = Math.max(0.42, 0.82 - targetDist * 0.006);
              deliverHit(hitChance);
              e.fireCooldown = e.baseFireInterval;
            }
          } else {
            e.fireCooldown -= dt;
            if (e.fireCooldown <= 0) {
              e.telegraphTimer = 0.65;
            }
          }
        } else {
          if (e.burstRemaining > 0) {
            e.burstDelay -= dt;
            if (e.burstDelay <= 0) {
              e.burstRemaining--;
              e.burstDelay = e.archetype === 'heavy' ? 0.14 : 0.16;
              e.muzzleFlash.visible = true;
              e.muzzleFlashTimer = 0.06;
              const hitChance = Math.max(0.2, 0.62 - targetDist * 0.011);
              deliverHit(hitChance);
              if (e.burstRemaining <= 0) {
                e.fireCooldown = e.baseFireInterval * (0.85 + Math.random() * 0.3);
              }
            }
          } else {
            e.fireCooldown -= dt;
            if (e.fireCooldown <= 0) {
              e.burstRemaining = e.archetype === 'heavy' ? 4 : 3;
              e.burstDelay = 0.05;
            }
          }
        }
      } else {
        if (e.laserLine) e.laserLine.visible = false;
        e.telegraphTimer = 0;
        e.burstRemaining = 0;
      }
    }

    bombCtx?.onBotActionTick?.(anyBotBombAction);
  }

  private removeEnemyAt(idx: number): void {
    const e = this.enemies[idx];
    this.scene.remove(e.group);
    if (e.laserLine) {
      this.scene.remove(e.laserLine);
      e.laserLine.geometry.dispose();
      (e.laserLine.material as THREE.Material).dispose();
    }
    e.bodyParts.forEach((p) => {
      const m = p.material as THREE.Material;
      if (m !== this.matGun) m.dispose();
    });
    this.enemies.splice(idx, 1);
  }

  public clearAll(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      this.removeEnemyAt(i);
    }
  }

  public dispose(): void {
    this.clearAll();
    this.geoBoot.dispose();
    this.geoLeg.dispose();
    this.geoTorso.dispose();
    this.geoVest.dispose();
    this.geoHead.dispose();
    this.geoHelmet.dispose();
    this.geoVisor.dispose();
    this.geoArm.dispose();
    this.geoRifle.dispose();
    this.geoFlash.dispose();
    this.geoShadow.dispose();
    this.geoTorsoHit.dispose();
    this.geoHeadHit.dispose();
    this.matFlash.dispose();
    this.matHitHidden.dispose();
    this.matContactShadow.dispose();
    this.matGun.dispose();
  }
}
