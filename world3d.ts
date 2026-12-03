import * as THREE from 'three';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import type { AABBCollider, BombSiteDef, BombSiteId } from './types';
import { buildFestivePineTree, WinterSnowSystem, type FestivePineHandle } from './winterProps3d';

export interface WorldPickup {
  id: string;
  kind: 'medkit' | 'ammo';
  mesh: THREE.Group;
  position: THREE.Vector3;
  active: boolean;
  respawnTimer: number;
}

export interface DustWorldMeta {
  sites: BombSiteDef[];
  tSpawns: THREE.Vector3[];
  ctSpawns: THREE.Vector3[];
  lanes: {
    tToA: THREE.Vector3[];
    tToB: THREE.Vector3[];
    tMid: THREE.Vector3[];
    ctToA: THREE.Vector3[];
    ctToB: THREE.Vector3[];
    ctMid: THREE.Vector3[];
  };
  setPlantedBomb: (site: BombSiteId | null, x?: number, y?: number, z?: number) => void;
}

export interface GameWorld {
  group: THREE.Group;
  mapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  skyColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  playerSpawn: THREE.Vector3;
  colliders: AABBCollider[];
  raycastMeshes: THREE.Object3D[];
  enemySpawnPoints: THREE.Vector3[];
  patrolPoints: THREE.Vector3[];
  pickups: WorldPickup[];
  textures: ProceduralTexturePack;
  dustMeta?: DustWorldMeta;
  update: (dt: number, elapsed: number, bombPlanted?: boolean, bombFuseLeft?: number) => void;
  dispose: () => void;
}

export type MilitaryBaseWorld = GameWorld;

export function buildMilitaryBaseWorld(
  scene: THREE.Scene,
  maxAniso: number,
  shadowsEnabled: boolean,
  newYearSeason = true,
): GameWorld {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const textures = createProceduralTextures(maxAniso);
  const colliders: AABBCollider[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const animatedRotors: THREE.Object3D[] = [];
  const pickups: WorldPickup[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Materials
  const matGround = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xe4eef7 : 0xffffff,
      map: textures.groundMap,
      bumpMap: textures.groundBump,
      bumpScale: 0.08,
      roughness: newYearSeason ? 0.88 : 0.94,
      metalness: 0.02,
    }),
  );
  const matAsphalt = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltMap,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const matConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.concreteMap,
      bumpMap: textures.concreteBump,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const matHangarMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.metalPanelMap,
      roughness: 0.52,
      metalness: 0.65,
    }),
  );
  const matCrate = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crateMap,
      roughness: 0.8,
      metalness: 0.1,
    }),
  );
  const matDarkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f35,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const matOlive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b553b,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  const matSandbag = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b8969,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const matTire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c1e,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const matGlass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c8396,
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.72,
    }),
  );
  const matBarrelRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e2b24,
      roughness: 0.48,
      metalness: 0.45,
    }),
  );
  const matRock = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0x9aaec2 : 0x7a6850,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  // Helper to add a box mesh + collider
  let colliderIdx = 0;
  const addSolidBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    yCenter: number,
    z: number,
    mat: THREE.Material,
    registerCollision = true,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, yCenter, z);
    mesh.castShadow = shadowsEnabled && castShadow;
    mesh.receiveShadow = shadowsEnabled;
    worldGroup.add(mesh);
    raycastMeshes.push(mesh);
    if (registerCollision) {
      colliders.push({
        id: `box_${colliderIdx++}`,
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: yCenter - h / 2,
        maxY: yCenter + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        blocksBullets: true,
      });
    }
    return mesh;
  };

  // 1. Extended Terrain (no boxed-in void)
  const terrain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(380, 380)), matGround);
  terrain.rotation.x = -Math.PI / 2;
  terrain.receiveShadow = shadowsEnabled;
  worldGroup.add(terrain);
  raycastMeshes.push(terrain);

  // Distant mountain ridges around perimeter (125-175m)
  const rockGeo = trackGeo(new THREE.ConeGeometry(18, 22, 6));
  const ridgeCount = 28;
  const ridgeInst = new THREE.InstancedMesh(rockGeo, matRock, ridgeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ridgeCount; i++) {
    const angle = (i / ridgeCount) * Math.PI * 2;
    const dist = 128 + (i % 3) * 18;
    const sx = 1.2 + (i % 4) * 0.45;
    const sy = 0.8 + ((i * 7) % 5) * 0.35;
    dummy.position.set(Math.cos(angle) * dist, (22 * sy) / 2 - 1, Math.sin(angle) * dist);
    dummy.rotation.y = angle * 1.7;
    dummy.scale.set(sx, sy, sx * 0.85);
    dummy.updateMatrix();
    ridgeInst.setMatrixAt(i, dummy.matrix);
  }
  ridgeInst.computeBoundingSphere();
  worldGroup.add(ridgeInst);

  // 2. Asphalt Roads (offset +0.025m above ground)
  const roadNS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10, 108)), matAsphalt);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.025, 0);
  roadNS.receiveShadow = shadowsEnabled;
  worldGroup.add(roadNS);

  const roadEWMat = trackMat(matAsphalt.clone());
  const roadEW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10, 108)), roadEWMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.rotation.z = Math.PI / 2;
  roadEW.position.set(0, 0.03, 0);
  roadEW.receiveShadow = shadowsEnabled;
  worldGroup.add(roadEW);

  // 3. Command HQ Building (West: x=-24, z=-10, 14x14m with 2 interior rooms & open doorways)
  addSolidBox(14, 0.12, 14, -24, 0.06, -10, matConcrete, false, false); // floor
  addSolidBox(14.4, 0.35, 14.4, -24, 4.25, -10, matConcrete, false, true); // roof
  // West solid wall
  addSolidBox(0.5, 4.1, 14, -30.75, 2.05, -10, matConcrete);
  // North solid wall
  addSolidBox(14, 4.1, 0.5, -24, 2.05, -16.75, matConcrete);
  // East wall with 3.4m wide doorway facing central avenue
  addSolidBox(0.5, 4.1, 5.3, -17.25, 2.05, -14.35, matConcrete);
  addSolidBox(0.5, 4.1, 5.3, -17.25, 2.05, -5.65, matConcrete);
  addSolidBox(0.5, 1.1, 3.4, -17.25, 3.55, -10, matConcrete, false); // lintel
  // South wall with 3.4m doorway
  addSolidBox(5.3, 4.1, 0.5, -28.35, 2.05, -3.25, matConcrete);
  addSolidBox(5.3, 4.1, 0.5, -19.65, 2.05, -3.25, matConcrete);
  addSolidBox(3.4, 1.1, 0.5, -24, 3.55, -3.25, matConcrete, false);
  // Interior dividing wall with doorway between Room A & Room B
  addSolidBox(4.8, 4.0, 0.4, -28.1, 2.0, -10, matConcrete);
  addSolidBox(4.8, 4.0, 0.4, -20.1, 2.0, -10, matConcrete);
  // Interior tactical table & crates
  addSolidBox(2.6, 0.9, 1.4, -25, 0.45, -13.5, matDarkSteel);
  addSolidBox(1.2, 1.1, 1.2, -28.5, 0.55, -6.0, matCrate);

  // 4. Steel Drive-Through Hangar (East: x=24, z=-12, 14x18m)
  addSolidBox(14, 0.1, 18, 24, 0.05, -12, matConcrete, false, false);
  addSolidBox(0.5, 5.2, 18, 17.25, 2.6, -12, matHangarMetal); // West hangar wall
  addSolidBox(0.5, 5.2, 18, 30.75, 2.6, -12, matHangarMetal); // East hangar wall
  // Angled metal roof panels
  const roofL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.25, 18.4)), matHangarMetal);
  roofL.position.set(20.6, 5.8, -12);
  roofL.rotation.z = 0.22;
  roofL.castShadow = shadowsEnabled;
  roofL.receiveShadow = shadowsEnabled;
  worldGroup.add(roofL);
  const roofR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.25, 18.4)), matHangarMetal);
  roofR.position.set(27.4, 5.8, -12);
  roofR.rotation.z = -0.22;
  roofR.castShadow = shadowsEnabled;
  roofR.receiveShadow = shadowsEnabled;
  worldGroup.add(roofR);
  // Hangar interior crates & barrels
  addSolidBox(1.5, 1.5, 1.5, 19.2, 0.75, -17, matCrate);
  addSolidBox(1.5, 1.5, 1.5, 19.2, 0.75, -15.3, matCrate);
  addSolidBox(1.4, 1.4, 1.4, 19.2, 2.2, -16.1, matCrate);
  addSolidBox(1.6, 1.3, 2.2, 28.6, 0.65, -8, matCrate);

  // 5. North Guard Bunker (-11, -34)
  addSolidBox(8, 0.1, 7, -11, 0.05, -34, matConcrete, false, false);
  addSolidBox(8.2, 0.3, 7.2, -11, 3.25, -34, matConcrete, false, true);
  addSolidBox(8, 3.1, 0.45, -11, 1.55, -37.25, matConcrete); // North wall
  addSolidBox(0.45, 3.1, 7, -14.75, 1.55, -34, matConcrete); // West wall
  addSolidBox(0.45, 3.1, 2.2, -7.25, 1.55, -36.4, matConcrete); // East jamb N
  addSolidBox(0.45, 3.1, 2.2, -7.25, 1.55, -31.6, matConcrete); // East jamb S
  addSolidBox(8, 1.3, 0.45, -11, 0.65, -30.75, matConcrete); // South low bunker wall (shoot over!)

  // 6. Helipad + Composite 10-part Military Helicopter (NE: x=26, z=24)
  const helipadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.helipadMap,
      roughness: 0.84,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const helipad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15, 0.1, 15)), helipadMat);
  helipad.position.set(26, 0.05, 24);
  helipad.receiveShadow = shadowsEnabled;
  worldGroup.add(helipad);

  const heliGroup = new THREE.Group();
  heliGroup.position.set(26, 0.1, 24);
  heliGroup.rotation.y = -0.55;
  // Skids
  const skidGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8));
  const skidL = new THREE.Mesh(skidGeo, matDarkSteel);
  skidL.rotation.x = Math.PI / 2;
  skidL.position.set(-1.15, 0.12, 0);
  const skidR = skidL.clone();
  skidR.position.x = 1.15;
  heliGroup.add(skidL, skidR);
  // Struts
  for (const sx of [-1.15, 1.15]) {
    for (const sz of [-1.4, 1.3]) {
      const strut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6)), matDarkSteel);
      strut.position.set(sx, 0.45, sz);
      heliGroup.add(strut);
    }
  }
  // Main fuselage
  const fuselage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.8, 5.2)), matOlive);
  fuselage.position.set(0, 1.55, 0.2);
  fuselage.castShadow = shadowsEnabled;
  heliGroup.add(fuselage);
  // Cockpit nose
  const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.3, 1.6)), matGlass);
  nose.position.set(0, 1.4, -2.9);
  nose.rotation.x = 0.25;
  heliGroup.add(nose);
  // Engine cowling
  const cowling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.8, 2.8)), matDarkSteel);
  cowling.position.set(0, 2.7, 0.3);
  heliGroup.add(cowling);
  // Tail boom + vertical fin
  const tailBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.7, 4.6)), matOlive);
  tailBoom.position.set(0, 1.8, 4.8);
  heliGroup.add(tailBoom);
  const tailFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 1.5, 1.1)), matOlive);
  tailFin.position.set(0, 2.45, 6.8);
  tailFin.rotation.x = -0.25;
  heliGroup.add(tailFin);
  // Main 4-blade rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.25, 0.2);
  const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.35, 10)), matDarkSteel);
  mainRotor.add(hub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.04, 4.4)), matDarkSteel);
    const ang = (b * Math.PI) / 2;
    blade.position.set(Math.sin(ang) * 2.3, 0.08, Math.cos(ang) * 2.3);
    blade.rotation.y = ang;
    mainRotor.add(blade);
  }
  heliGroup.add(mainRotor);
  animatedRotors.push(mainRotor);
  worldGroup.add(heliGroup);
  raycastMeshes.push(fuselage, tailBoom);
  colliders.push({
    id: 'helicopter',
    minX: 22.5,
    maxX: 29.5,
    minY: 0,
    maxY: 3.5,
    minZ: 20,
    maxZ: 28,
    blocksBullets: true,
  });

  // 7. Composite Military Vehicles (Humvee & Cargo Truck)
  const buildHumvee = (x: number, z: number, rotY: number, id: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.95, 4.6)), matOlive);
    body.position.set(0, 0.95, 0);
    body.castShadow = shadowsEnabled;
    g.add(body);
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.8, 2.3)), matOlive);
    cab.position.set(0, 1.75, 0.15);
    cab.castShadow = shadowsEnabled;
    g.add(cab);
    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.55, 0.15)), matGlass);
    windshield.position.set(0, 1.72, -1.02);
    windshield.rotation.x = -0.22;
    g.add(windshield);
    const turretRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 12)), matDarkSteel);
    turretRing.position.set(0, 2.25, 0.2);
    g.add(turretRing);
    const turretGun = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8)), matDarkSteel);
    turretGun.rotation.x = Math.PI / 2;
    turretGun.position.set(0, 2.42, -0.45);
    g.add(turretGun);
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 12));
    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-1.45, 1.45]) {
        const w = new THREE.Mesh(wheelGeo, matTire);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.48, wz);
        g.add(w);
      }
    }
    worldGroup.add(g);
    raycastMeshes.push(body, cab);
    const hw = Math.abs(Math.cos(rotY)) * 1.25 + Math.abs(Math.sin(rotY)) * 2.4;
    const hd = Math.abs(Math.sin(rotY)) * 1.25 + Math.abs(Math.cos(rotY)) * 2.4;
    colliders.push({
      id,
      minX: x - hw,
      maxX: x + hw,
      minY: 0,
      maxY: 2.4,
      minZ: z - hd,
      maxZ: z + hd,
      blocksBullets: true,
    });
  };

  buildHumvee(-11.5, 13, 0.35, 'humvee_1');
  buildHumvee(11.5, -24, -0.4, 'humvee_2');

  // Heavy Cargo Truck
  const buildTruck = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.65, 6.8)), matDarkSteel);
    chassis.position.set(0, 0.85, 0);
    g.add(chassis);
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 1.55, 2.0)), matOlive);
    cab.position.set(0, 1.85, -2.2);
    cab.castShadow = shadowsEnabled;
    g.add(cab);
    const cabGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.65, 0.12)), matGlass);
    cabGlass.position.set(0, 2.0, -3.22);
    g.add(cabGlass);
    const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 1.85, 4.3)), matSandbag);
    bed.position.set(0, 2.1, 1.15);
    bed.castShadow = shadowsEnabled;
    g.add(bed);
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12));
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-2.2, 0.7, 2.2]) {
        const w = new THREE.Mesh(wheelGeo, matTire);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.55, wz);
        g.add(w);
      }
    }
    worldGroup.add(g);
    raycastMeshes.push(cab, bed);
    colliders.push({
      id: 'cargo_truck',
      minX: x - 1.4,
      maxX: x + 1.4,
      minY: 0,
      maxY: 3.1,
      minZ: z - 3.5,
      maxZ: z + 3.5,
      blocksBullets: true,
    });
  };
  buildTruck(11.5, 12, 0);

  // 8. Two Tall Watchtowers (framing player's spawn vista!)
  const buildWatchtower = (x: number, z: number, id: string) => {
    const legGeo = trackGeo(new THREE.BoxGeometry(0.35, 6.0, 0.35));
    for (const lx of [-1.8, 1.8]) {
      for (const lz of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(legGeo, matDarkSteel);
        leg.position.set(x + lx, 3.0, z + lz);
        leg.castShadow = shadowsEnabled;
        worldGroup.add(leg);
      }
    }
    addSolidBox(4.4, 0.25, 4.4, x, 6.0, z, matConcrete, false);
    addSolidBox(4.4, 1.0, 0.2, x, 6.6, z + 2.1, matDarkSteel, false);
    addSolidBox(4.4, 1.0, 0.2, x, 6.6, z - 2.1, matDarkSteel, false);
    addSolidBox(0.2, 1.0, 4.0, x + 2.1, 6.6, z, matDarkSteel, false);
    addSolidBox(0.2, 1.0, 4.0, x - 2.1, 6.6, z, matDarkSteel, false);
    addSolidBox(4.8, 0.25, 4.8, x, 8.6, z, matHangarMetal, false);
    colliders.push({
      id,
      minX: x - 2.1,
      maxX: x + 2.1,
      minY: 0,
      maxY: 8.8,
      minZ: z - 2.1,
      maxZ: z + 2.1,
      blocksBullets: true,
    });
  };
  buildWatchtower(-42, -26, 'tower_nw');
  buildWatchtower(34, -36, 'tower_ne');

  // 9. Radar Communications Dish (North center focal landmark: x=0, z=-43)
  addSolidBox(4.6, 4.2, 4.6, 0, 2.1, -43, matConcrete);
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 3.8, 10)), matDarkSteel);
  mast.position.set(0, 6.0, -43);
  worldGroup.add(mast);
  const radarHead = new THREE.Group();
  radarHead.position.set(0, 8.1, -43);
  const dish = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.3, 0.5, 0.9, 14, 1, false)),
    matHangarMetal,
  );
  dish.rotation.x = Math.PI / 3;
  radarHead.add(dish);
  const feedHorn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8)), matDarkSteel);
  feedHorn.rotation.x = Math.PI / 3;
  feedHorn.position.set(0, 0.35, 0.65);
  radarHead.add(feedHorn);
  worldGroup.add(radarHead);
  animatedRotors.push(radarHead);

  // 10. Tactical Cover: Concrete Barriers, Sandbag Bunkers, Crates, Barrels
  const barriers: Array<[number, number, number, number]> = [
    [-7.5, 19, 3.2, 0.7],
    [7.5, 19, 3.2, 0.7],
    [0, 10, 3.4, 0.75],
    [-8, -14, 0.75, 3.4],
    [8, -14, 0.75, 3.4],
    [0, -24, 3.6, 0.75],
    [-22, 16, 3.4, 0.8],
    [22, 6, 3.4, 0.8],
  ];
  barriers.forEach(([bx, bz, bw, bd]) => {
    addSolidBox(bw, 1.15, bd, bx, 0.575, bz, matConcrete);
  });

  const sandbags: Array<[number, number, number, number]> = [
    [-6.5, 2, 3.2, 0.9],
    [6.5, -2, 3.2, 0.9],
    [-16, -24, 3.4, 0.9],
    [16, -28, 3.4, 0.9],
    [-28, 28, 4.0, 0.9],
  ];
  sandbags.forEach(([sx, sz, sw, sd]) => {
    addSolidBox(sw, 1.05, sd, sx, 0.525, sz, matSandbag);
  });

  const crateClusters: Array<[number, number, number]> = [
    [-7.5, 24, 1.3],
    [-9.0, 24.4, 1.3],
    [8.2, 23, 1.4],
    [-14.5, 4.5, 1.4],
    [14.2, -5.0, 1.4],
    [-20, -20, 1.4],
    [14, -18, 1.4],
    [-32, 6, 1.5],
  ];
  crateClusters.forEach(([cx, cz, s]) => {
    addSolidBox(s, s, s, cx, s / 2, cz, matCrate);
  });

  // Fuel barrels
  const barrelPositions: Array<[number, number]> = [
    [18.8, -4.5],
    [19.8, -4.2],
    [-15.5, -7.2],
    [13.5, 17.5],
    [-13.5, -29.5],
  ];
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 12));
  barrelPositions.forEach(([bx, bz], i) => {
    const barrel = new THREE.Mesh(barrelGeo, i % 2 === 0 ? matBarrelRed : matOlive);
    barrel.position.set(bx, 0.625, bz);
    barrel.castShadow = shadowsEnabled;
    barrel.receiveShadow = shadowsEnabled;
    worldGroup.add(barrel);
    raycastMeshes.push(barrel);
    colliders.push({
      id: `barrel_${i}`,
      minX: bx - 0.44,
      maxX: bx + 0.44,
      minY: 0,
      maxY: 1.25,
      minZ: bz - 0.44,
      maxZ: bz + 0.44,
      blocksBullets: true,
    });
  });

  // 11. Perimeter Chain-Link/Concrete Base Fence at ±52m (with gate openings)
  const fenceSpan = 52;
  addSolidBox(42, 2.8, 0.5, -31, 1.4, -fenceSpan, matConcrete);
  addSolidBox(42, 2.8, 0.5, 31, 1.4, -fenceSpan, matConcrete);
  addSolidBox(42, 2.8, 0.5, -31, 1.4, fenceSpan, matConcrete);
  addSolidBox(42, 2.8, 0.5, 31, 1.4, fenceSpan, matConcrete);
  addSolidBox(0.5, 2.8, 42, -fenceSpan, 1.4, -31, matConcrete);
  addSolidBox(0.5, 2.8, 42, -fenceSpan, 1.4, 31, matConcrete);
  addSolidBox(0.5, 2.8, 42, fenceSpan, 1.4, -31, matConcrete);
  addSolidBox(0.5, 2.8, 42, fenceSpan, 1.4, 31, matConcrete);

  // Tactical pickups removed per user request (pickups stays empty)

  // Enemy spawn points (perimeter approaches & flanks — safe distance from player spawn (0, 26))
  const enemySpawnPoints = [
    new THREE.Vector3(-42, 0, -40),
    new THREE.Vector3(0, 0, -46),
    new THREE.Vector3(42, 0, -40),
    new THREE.Vector3(-45, 0, 0),
    new THREE.Vector3(45, 0, 0),
    new THREE.Vector3(-34, 0, -18),
    new THREE.Vector3(34, 0, -18),
    new THREE.Vector3(38, 0, 32),
  ];

  const patrolPoints = [
    new THREE.Vector3(0, 0, -16),
    new THREE.Vector3(-12, 0, -2),
    new THREE.Vector3(12, 0, -2),
    new THREE.Vector3(-18, 0, 14),
    new THREE.Vector3(18, 0, 14),
    new THREE.Vector3(0, 0, 4),
  ];

  // Winter New Year seasonal trees & falling snow
  const festiveTrees: FestivePineHandle[] = [];
  let snowSystem: WinterSnowSystem | null = null;
  if (newYearSeason) {
    const treeCoords: Array<[number, number, number]> = [
      [-36, 26, 1.15],
      [36, -26, 1.15],
      [-36, -34, 1.2],
      [20, 40, 1.05],
      [-16, 40, 1.1],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const tree = buildFestivePineTree(
        new THREE.Vector3(tx, 0, tz),
        sc,
        shadowsEnabled,
        colliders,
        raycastMeshes,
        true,
        'base_xmas',
      );
      worldGroup.add(tree.group);
      festiveTrees.push(tree);
      disposables.push(tree);
    }
    snowSystem = new WinterSnowSystem({
      halfW: 54,
      halfD: 54,
      minY: 0,
      maxY: 26,
      count: 550,
      size: 0.34,
      fallSpeed: 3.2,
      opacity: 0.85,
    });
    worldGroup.add(snowSystem.points);
    disposables.push(snowSystem);
  }

  return {
    group: worldGroup,
    mapBounds: { minX: -50.5, maxX: 50.5, minZ: -50.5, maxZ: 50.5 },
    skyColor: newYearSeason ? 0xc2d5e8 : 0xc5b89e,
    fogDensity: newYearSeason ? 0.0082 : 0.0085,
    sunColor: newYearSeason ? 0xeef6ff : 0xfff0d4,
    sunIntensity: newYearSeason ? 1.95 : 2.1,
    hemiSky: newYearSeason ? 0xd0e6fb : 0x9ec4e6,
    hemiGround: newYearSeason ? 0x8ea0b2 : 0x6b5a44,
    hemiIntensity: newYearSeason ? 0.92 : 0.82,
    playerSpawn: new THREE.Vector3(0, 0, 26),
    colliders,
    raycastMeshes,
    enemySpawnPoints,
    patrolPoints,
    pickups,
    textures,
    update: (dt: number, elapsed: number) => {
      mainRotor.rotation.y += dt * 1.4; // Idle slow rotor spin on helipad
      radarHead.rotation.y += dt * 0.75; // Radar sweeps continuously
      if (snowSystem) snowSystem.update(dt, elapsed);
      for (let i = 0; i < festiveTrees.length; i++) {
        festiveTrees[i].update(elapsed);
      }
    },
    dispose: () => {
      scene.remove(worldGroup);
      textures.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
