import * as THREE from 'three';
import { createProceduralTextures } from './textures';
import type { AABBCollider } from './types';
import type { GameWorld, WorldPickup } from './world3d';
import { buildFestivePineTree, WinterSnowSystem, type FestivePineHandle } from './winterProps3d';

export function buildDuelArenaWorld(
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
  const pickups: WorldPickup[] = [];
  const beacons: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Distinct cool slate industrial dusk (or crisp frosted winter) materials
  const matOuterGround = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xcad8e8 : 0x56606b,
      map: textures.concreteMap,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  const matArenaFloor = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xdbe6f2 : 0xb8c0ca,
      map: textures.asphaltMap,
      roughness: 0.86,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const matWallConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xb2c0cf : 0x9aa4b0,
      map: textures.concreteMap,
      bumpMap: textures.concreteBump,
      bumpScale: 0.05,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );
  const matDarkSteel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x242a33,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const matContainerBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d587c,
      map: textures.metalPanelMap,
      roughness: 0.56,
      metalness: 0.52,
    }),
  );
  const matContainerRust = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f4134,
      map: textures.metalPanelMap,
      roughness: 0.62,
      metalness: 0.45,
    }),
  );
  const matCrate = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6c3a5,
      map: textures.crateMap,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );
  const matHazardAmber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe39b24,
      roughness: 0.55,
      metalness: 0.15,
    }),
  );
  const matLampGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd28a,
      emissiveIntensity: 1.45,
      roughness: 0.25,
    }),
  );
  const matDistantSilhouette = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4654,
      roughness: 0.92,
      metalness: 0.12,
    }),
  );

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
        id: `duel_box_${colliderIdx++}`,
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

  // 1. Extended outer industrial compound ground (no void edges)
  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(320, 320)), matOuterGround);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.receiveShadow = shadowsEnabled;
  worldGroup.add(outerGround);
  raycastMeshes.push(outerGround);

  // Distant industrial skyline blocks & silos outside the arena
  const skylineDefs: Array<[number, number, number, number, number]> = [
    [-86, -68, 24, 20, 18],
    [88, -72, 28, 24, 20],
    [-95, 22, 20, 16, 30],
    [92, 26, 22, 18, 26],
    [0, -98, 44, 18, 16],
    [0, 98, 40, 16, 16],
    [-76, 82, 18, 24, 18],
    [78, 82, 20, 22, 18],
  ];
  for (const [sx, sz, sw, sh, sd] of skylineDefs) {
    const bldg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw, sh, sd)), matDistantSilhouette);
    bldg.position.set(sx, sh / 2 - 0.5, sz);
    worldGroup.add(bldg);
  }

  // 2. Arena Floor & Lane Markings (36m x 54m)
  const arenaFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(36, 54)), matArenaFloor);
  arenaFloor.rotation.x = -Math.PI / 2;
  arenaFloor.position.y = 0.02;
  arenaFloor.receiveShadow = shadowsEnabled;
  worldGroup.add(arenaFloor);

  // Center duel divider line & spawn pads
  const midLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 0.28)), matHazardAmber);
  midLine.rotation.x = -Math.PI / 2;
  midLine.position.set(0, 0.035, 0);
  worldGroup.add(midLine);

  const matSpawnPad = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4450,
      map: textures.asphaltMap,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );

  for (const sz of [21.5, -21.5]) {
    const pad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 3.6)), matSpawnPad);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.028, sz);
    worldGroup.add(pad);

    const trim = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.14)), matHazardAmber);
    trim.rotation.x = -Math.PI / 2;
    trim.position.set(0, 0.032, sz > 0 ? sz - 1.8 : sz + 1.8);
    worldGroup.add(trim);
  }

  // 3. Perimeter Reinforced Walls (X = ±18.2, Z = ±27.2)
  addSolidBox(37.4, 4.4, 0.8, 0, 2.2, -27.2, matWallConcrete);
  addSolidBox(37.4, 4.4, 0.8, 0, 2.2, 27.2, matWallConcrete);
  addSolidBox(0.8, 4.4, 54.4, -18.2, 2.2, 0, matWallConcrete);
  addSolidBox(0.8, 4.4, 54.4, 18.2, 2.2, 0, matWallConcrete);

  // Yellow hazard wall base trim
  addSolidBox(36.2, 0.28, 0.12, 0, 0.14, -26.74, matHazardAmber, false, false);
  addSolidBox(36.2, 0.28, 0.12, 0, 0.14, 26.74, matHazardAmber, false, false);

  // 4. Overhead Steel Gantry Bridge & 4 Corner Stadium Floodlight Masts
  const gantryY = 6.6;
  addSolidBox(0.45, 6.8, 0.45, -17.4, 3.4, 0, matDarkSteel, true);
  addSolidBox(0.45, 6.8, 0.45, 17.4, 3.4, 0, matDarkSteel, true);
  addSolidBox(35.4, 0.5, 0.75, 0, gantryY, 0, matDarkSteel, false, true);
  for (const lx of [-10, 0, 10]) {
    const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.22, 0.45)), matLampGlow);
    lamp.position.set(lx, gantryY - 0.3, 0);
    worldGroup.add(lamp);
    beacons.push(lamp);
  }

  for (const cx of [-16.6, 16.6]) {
    for (const cz of [-25.6, 25.6]) {
      addSolidBox(0.45, 8.2, 0.45, cx, 4.1, cz, matDarkSteel, true);
      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.45, 0.9)), matDarkSteel);
      hood.position.set(cx, 8.3, cz);
      hood.lookAt(0, 0, 0);
      worldGroup.add(hood);
      const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.24, 0.25)), matLampGlow);
      bulb.position.set(cx * 0.96, 8.15, cz * 0.96);
      bulb.lookAt(0, 0, 0);
      worldGroup.add(bulb);
    }
  }

  // 5. Symmetric 1v1 Cover Geometry (Clean >= 3.2m corridors, waist-high peeks & containers)
  // Spawn front peek barriers (South & North)
  addSolidBox(3.4, 1.12, 0.65, 0, 0.56, 17.0, matWallConcrete);
  addSolidBox(3.4, 1.12, 0.65, 0, 0.56, -17.0, matWallConcrete);

  // Spawn flank cover crates
  addSolidBox(1.5, 1.35, 1.5, -7.8, 0.675, 16.5, matCrate);
  addSolidBox(1.5, 1.35, 1.5, 7.8, 0.675, 16.5, matCrate);
  addSolidBox(1.5, 1.35, 1.5, -7.8, 0.675, -16.5, matCrate);
  addSolidBox(1.5, 1.35, 1.5, 7.8, 0.675, -16.5, matCrate);

  // Four Side-Lane Industrial Shipping Containers (2.8m W x 2.8m H x 6.0m D)
  addSolidBox(2.8, 2.8, 6.0, -11.6, 1.4, 7.4, matContainerBlue);
  addSolidBox(2.8, 2.8, 6.0, 11.6, 1.4, 7.4, matContainerRust);
  addSolidBox(2.8, 2.8, 6.0, -11.6, 1.4, -7.4, matContainerRust);
  addSolidBox(2.8, 2.8, 6.0, 11.6, 1.4, -7.4, matContainerBlue);

  // Outer wing cover crates at z = 0
  addSolidBox(1.4, 1.4, 1.4, -14.8, 0.7, 0, matCrate);
  addSolidBox(1.4, 1.4, 1.4, 14.8, 0.7, 0, matCrate);

  // Mid-lane tactical headshot crates (symmetric staggered diagonal peeks)
  addSolidBox(1.35, 1.28, 1.35, -5.2, 0.64, 5.2, matCrate);
  addSolidBox(1.35, 1.28, 1.35, 5.2, 0.64, -5.2, matCrate);
  addSolidBox(1.2, 1.05, 1.2, 5.2, 0.525, 5.2, matWallConcrete);
  addSolidBox(1.2, 1.05, 1.2, -5.2, 0.525, -5.2, matWallConcrete);

  // Central Platform + Center Cover Block (steppable base + chest-high center cover)
  addSolidBox(4.4, 0.36, 4.4, 0, 0.18, 0, matDarkSteel);
  addSolidBox(1.75, 1.28, 1.75, 0, 0.36 + 0.64, 0, matCrate);

  const enemySpawnPoints = [
    new THREE.Vector3(0, 0, -21.5),
    new THREE.Vector3(-6.5, 0, -21.0),
    new THREE.Vector3(6.5, 0, -21.0),
  ];

  const patrolPoints = [
    new THREE.Vector3(-7.5, 0, -9),
    new THREE.Vector3(7.5, 0, -9),
    new THREE.Vector3(-3.5, 0, 0),
    new THREE.Vector3(3.5, 0, 0),
  ];

  const festiveTrees: FestivePineHandle[] = [];
  let snowSystem: WinterSnowSystem | null = null;
  if (newYearSeason) {
    const cornerTrees: Array<[number, number]> = [
      [-14.2, 23.0],
      [14.2, 23.0],
      [-14.2, -23.0],
      [14.2, -23.0],
    ];
    for (const [tx, tz] of cornerTrees) {
      const tree = buildFestivePineTree(
        new THREE.Vector3(tx, 0, tz),
        0.92,
        shadowsEnabled,
        colliders,
        raycastMeshes,
        true,
        'duel_xmas',
      );
      worldGroup.add(tree.group);
      festiveTrees.push(tree);
      disposables.push(tree);
    }
    snowSystem = new WinterSnowSystem({
      halfW: 24,
      halfD: 30,
      minY: 0,
      maxY: 18,
      count: 380,
      size: 0.28,
      fallSpeed: 2.8,
      opacity: 0.84,
    });
    worldGroup.add(snowSystem.points);
    disposables.push(snowSystem);
  }

  return {
    group: worldGroup,
    mapBounds: { minX: -17.0, maxX: 17.0, minZ: -26.0, maxZ: 26.0 },
    skyColor: newYearSeason ? 0x526b88 : 0x5c6e85,
    fogDensity: newYearSeason ? 0.0105 : 0.0115,
    sunColor: newYearSeason ? 0xebf4ff : 0xffdbb0,
    sunIntensity: newYearSeason ? 1.9 : 1.95,
    hemiSky: newYearSeason ? 0xbfe0ff : 0x9ec4ea,
    hemiGround: newYearSeason ? 0x4b5c70 : 0x2f3640,
    hemiIntensity: newYearSeason ? 0.98 : 0.9,
    playerSpawn: new THREE.Vector3(0, 0, 21.5),
    colliders,
    raycastMeshes,
    enemySpawnPoints,
    patrolPoints,
    pickups,
    textures,
    update: (dt: number, elapsed: number) => {
      const pulse = 1.35 + Math.sin(elapsed * 2.2) * 0.12;
      matLampGlow.emissiveIntensity = pulse;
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
