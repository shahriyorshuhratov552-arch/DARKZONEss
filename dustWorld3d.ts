import * as THREE from 'three';
import { createProceduralTextures } from './textures';
import type { AABBCollider, BombSiteDef, BombSiteId } from './types';
import type { DustWorldMeta, GameWorld, WorldPickup } from './world3d';
import { buildFestivePineTree, WinterSnowSystem, type FestivePineHandle } from './winterProps3d';

function createSandstoneCanvas(
  baseHex: string,
  grainHex: string,
  mortarHex: string,
  bricks: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle desert sand & plaster speckles
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137 + Math.floor(i / 256) * 29) % 256;
    ctx.fillStyle = i % 3 === 0 ? grainHex : mortarHex;
    ctx.globalAlpha = i % 5 === 0 ? 0.16 : 0.08;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  if (bricks) {
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.42;
    const rows = 8;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = r % 2 === 0 ? 0 : 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createSiteStencilTexture(letter: 'A' | 'B'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Caution border corners
  ctx.strokeStyle = 'rgba(217, 72, 38, 0.88)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);

  // Subtle dashed inner perimeter
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = 'rgba(245, 194, 66, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 200, 200);
  ctx.setLineDash([]);

  // Center tactical spray letter
  ctx.fillStyle = 'rgba(217, 56, 36, 0.9)';
  ctx.font = '900 148px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDustWorld(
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

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Authentic de_dust desert sandstone textures
  const sandFloorTex = trackTex(createSandstoneCanvas('#b48d56', '#9a7441', '#735329', false, maxAniso));
  sandFloorTex.repeat.set(16, 18);
  const sandstoneBrickTex = trackTex(createSandstoneCanvas('#cbb082', '#ae8f5e', '#755933', true, maxAniso));
  sandstoneBrickTex.repeat.set(3, 2);
  const sandstoneTrimTex = trackTex(createSandstoneCanvas('#a88452', '#8e6c3d', '#5c4120', true, maxAniso));
  sandstoneTrimTex.repeat.set(2, 1);

  const matDesertFloor = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xdfe9f2 : 0xffffff,
      map: sandFloorTex,
      bumpMap: textures.groundBump,
      bumpScale: 0.06,
      roughness: newYearSeason ? 0.88 : 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const matOuterSand = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xd6e4f0 : 0xc2a375,
      map: textures.groundMap,
      roughness: 0.96,
      metalness: 0.01,
    }),
  );
  const matSandWall = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xe3eaf2 : 0xffffff,
      map: sandstoneBrickTex,
      bumpMap: textures.concreteBump,
      bumpScale: 0.05,
      roughness: 0.9,
      metalness: 0.03,
    }),
  );
  const matSandTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0xdbe5ef : 0xffffff,
      map: sandstoneTrimTex,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const matWoodCrate = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8aa78,
      map: textures.crateMap,
      roughness: 0.8,
      metalness: 0.06,
    }),
  );
  const matOliveCrate = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c6848,
      map: textures.crateMap,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const matDarkWood = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x583c26,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  const matArchLantern = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffefc2,
      emissive: 0xffb347,
      emissiveIntensity: 1.3,
      roughness: 0.25,
    }),
  );
  const matDistantMesa = trackMat(
    new THREE.MeshStandardMaterial({
      color: newYearSeason ? 0x9bb0c4 : 0x9b7e58,
      roughness: 0.95,
      metalness: 0.02,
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
        id: `dust_box_${colliderIdx++}`,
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

  // 1. Extended Desert Dune Ground + Distant Casbah Towers (zero void)
  const outerDesert = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(360, 360)), matOuterSand);
  outerDesert.rotation.x = -Math.PI / 2;
  outerDesert.receiveShadow = shadowsEnabled;
  worldGroup.add(outerDesert);
  raycastMeshes.push(outerDesert);

  const horizonMesas: Array<[number, number, number, number, number]> = [
    [-75, -70, 26, 16, 22],
    [80, -76, 28, 20, 20],
    [-86, 18, 22, 14, 34],
    [88, 24, 24, 17, 28],
    [0, -96, 52, 15, 18],
    [0, 96, 48, 14, 18],
    [-64, 78, 18, 19, 18],
    [68, 78, 20, 21, 18],
  ];
  for (const [mx, mz, mw, mh, md] of horizonMesas) {
    const mesa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mw, mh, md)), matDistantMesa);
    mesa.position.set(mx, mh / 2 - 0.5, mz);
    worldGroup.add(mesa);
  }

  // 2. Playable de_dust Courtyard Sandstone Floor (80m x 88m)
  const dustFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(80, 88)), matDesertFloor);
  dustFloor.rotation.x = -Math.PI / 2;
  dustFloor.position.y = 0.025;
  dustFloor.receiveShadow = shadowsEnabled;
  worldGroup.add(dustFloor);

  // 3. Perimeter Sandstone Fortress Walls (X = ±40.6, Z = ±44.6) with Merlons
  addSolidBox(82.4, 7.0, 1.4, 0, 3.5, -44.6, matSandWall);
  addSolidBox(82.4, 7.0, 1.4, 0, 3.5, 44.6, matSandWall);
  addSolidBox(1.4, 7.0, 89.2, -40.6, 3.5, 0, matSandWall);
  addSolidBox(1.4, 7.0, 89.2, 40.6, 3.5, 0, matSandWall);

  for (let x = -36; x <= 36; x += 6) {
    addSolidBox(2.4, 1.1, 1.6, x, 7.55, -44.6, matSandTrim, false, false);
    addSolidBox(2.4, 1.1, 1.6, x, 7.55, 44.6, matSandTrim, false, false);
  }

  // 4. Central Mid Archway & Dividing Fortress Structures (Z = -4..+6)
  // West Bastion dividing Mid from B Tunnels (X = -17..-13, Z = -2..+20)
  addSolidBox(3.6, 5.8, 22, -15.2, 2.9, 9, matSandWall);
  // East Bastion dividing Mid from A Long (X = +14.5..+17.5, Z = -10..+20)
  addSolidBox(3.0, 5.8, 30, 16.0, 2.9, 5, matSandWall);

  // Mid Gatehouse Buttresses leaving a clean 12m-wide central archway (X = -6..+6)
  addSolidBox(7.4, 5.8, 3.2, -9.7, 2.9, 0, matSandWall);
  addSolidBox(7.4, 5.8, 3.2, 9.7, 2.9, 0, matSandWall);
  // Overhead Stone Arch Bridge spanning Mid (Y = 4.4..6.6)
  addSolidBox(26.8, 2.2, 3.6, 0, 5.5, 0, matSandTrim, false, true);
  // Warm arched lantern sconce under Mid Archway
  const midLantern = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.24, 0.5)), matArchLantern);
  midLantern.position.set(0, 4.3, 0);
  worldGroup.add(midLantern);

  // 5. West B Tunnels (X = -32..-18.5, Z = -4..+18) -> interior 11m wide (X = -30.5..-19.5)
  addSolidBox(2.0, 5.6, 22, -31.8, 2.8, 7, matSandWall);
  // Tunnel Roof & Arch Beams (so it feels like authentic de_dust B tunnel!)
  addSolidBox(15.2, 1.1, 22, -24.8, 5.3, 7, matSandTrim, false, true);
  // Heavy wooden support beams + tunnel lanterns
  for (const tz of [-1, 7, 15]) {
    addSolidBox(13.2, 0.45, 0.5, -24.8, 4.55, tz, matDarkWood, false, false);
    const tLamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.22, 0.35)), matArchLantern);
    tLamp.position.set(-24.8, 4.28, tz);
    worldGroup.add(tLamp);
  }
  // Tunnel cover crate on corner
  addSolidBox(1.5, 1.35, 1.5, -29.2, 0.675, 12.5, matWoodCrate);
  addSolidBox(1.4, 1.25, 1.4, -20.5, 0.625, 2.0, matOliveCrate);

  // 6. East A Long Double Doors (Z = +8, leaving 8m open arch X = +23..+31)
  addSolidBox(5.2, 5.8, 2.4, 20.1, 2.9, 8, matSandWall);
  addSolidBox(7.2, 5.8, 2.4, 34.6, 2.9, 8, matSandWall);
  addSolidBox(18.0, 1.7, 2.6, 27.5, 5.45, 8, matSandTrim, false, true);
  // Classic wooden door leaves angled open on A Long
  const doorLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.8, 2.6)), matDarkWood);
  doorLeft.position.set(22.9, 1.9, 6.7);
  doorLeft.rotation.y = 0.25;
  worldGroup.add(doorLeft);
  const doorRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.8, 2.6)), matDarkWood);
  doorRight.position.set(31.1, 1.9, 6.7);
  doorRight.rotation.y = -0.25;
  worldGroup.add(doorRight);

  // A Long tactical cover crates & car/stone block
  addSolidBox(1.8, 1.3, 2.8, 33.5, 0.65, 18.0, matOliveCrate);
  addSolidBox(1.5, 1.3, 1.5, 22.0, 0.65, 22.5, matWoodCrate);
  addSolidBox(1.6, 1.35, 1.6, 33.0, 0.675, -2.5, matWoodCrate);

  // 7. North Dividers separating CT Courtyard from Sites A & B (Z = -28, generous 10m+ openings)
  addSolidBox(4.0, 5.2, 3.0, -13.5, 2.6, -27.5, matSandWall);
  addSolidBox(4.0, 5.2, 3.0, 13.5, 2.6, -27.5, matSandWall);
  // Central CT Spawn archway buttresses
  addSolidBox(4.4, 1.35, 1.1, 0, 0.675, -29.5, matSandTrim);
  // T Spawn front peek cover blocks
  addSolidBox(4.4, 1.25, 1.1, 0, 0.625, 29.0, matSandTrim);
  addSolidBox(1.6, 1.35, 1.6, -11.0, 0.675, 28.5, matWoodCrate);
  addSolidBox(1.6, 1.35, 1.6, 11.0, 0.675, 28.5, matWoodCrate);

  // Mid tactical crates for snipers & peeks
  addSolidBox(1.5, 1.3, 1.5, -3.8, 0.65, 11.5, matWoodCrate);
  addSolidBox(1.5, 1.3, 1.5, 4.2, 0.65, -11.5, matOliveCrate);
  addSolidBox(1.4, 2.6, 1.4, -5.5, 1.3, -17.5, matSandTrim);
  addSolidBox(1.4, 2.6, 1.4, 5.5, 1.3, -17.5, matSandTrim);

  // 8. Bombsite A (East: X = +26, Z = -18) & Bombsite B (West: X = -26, Z = -18)
  const sites: BombSiteDef[] = [
    { id: 'A', x: 26, y: 0, z: -18, radius: 6.2 },
    { id: 'B', x: -26, y: 0, z: -18, radius: 6.2 },
  ];

  // Site A Painted Floor Stencil + Stacked Military Crates + Pillar
  const siteATex = trackTex(createSiteStencilTexture('A'));
  const siteAMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: siteATex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const siteADecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 7.2)), siteAMat);
  siteADecal.rotation.x = -Math.PI / 2;
  siteADecal.position.set(26, 0.045, -18);
  worldGroup.add(siteADecal);

  // Site A crate cluster around perimeter of plant zone (center clear for planting!)
  addSolidBox(2.0, 1.7, 2.0, 30.8, 0.85, -18.5, matOliveCrate);
  addSolidBox(1.5, 1.3, 1.5, 30.8, 2.35, -18.5, matWoodCrate);
  addSolidBox(1.8, 1.45, 1.8, 21.5, 0.725, -22.2, matWoodCrate);
  addSolidBox(1.5, 4.8, 1.5, 34.5, 2.4, -24.5, matSandTrim);

  // Site B Painted Floor Stencil + Stacked Military Crates + Pillar
  const siteBTex = trackTex(createSiteStencilTexture('B'));
  const siteBMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: siteBTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const siteBDecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 7.2)), siteBMat);
  siteBDecal.rotation.x = -Math.PI / 2;
  siteBDecal.position.set(-26, 0.045, -18);
  worldGroup.add(siteBDecal);

  addSolidBox(2.0, 1.7, 2.0, -31.2, 0.85, -18.5, matWoodCrate);
  addSolidBox(1.5, 1.3, 1.5, -31.2, 2.35, -18.5, matOliveCrate);
  addSolidBox(1.8, 1.45, 1.8, -21.5, 0.725, -22.2, matOliveCrate);
  addSolidBox(1.5, 4.8, 1.5, -34.5, 2.4, -24.5, matSandTrim);

  // 9. 3D Planted C4 Explosive Satchel (hidden until planted)
  const bombGroup = new THREE.Group();
  bombGroup.visible = false;
  worldGroup.add(bombGroup);

  const matC4Body = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c5b49, roughness: 0.78, metalness: 0.12 }));
  const matC4Dark = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.45, metalness: 0.5 }));
  const matC4Screen = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.65, roughness: 0.25 }),
  );
  const matC4Led = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1111, emissiveIntensity: 2.2, roughness: 0.15 }),
  );
  const matC4Wire = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 }));

  const c4Brick = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.16, 0.3)), matC4Body);
  c4Brick.position.set(0, 0.08, 0);
  const c4Keypad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.18)), matC4Dark);
  c4Keypad.position.set(-0.08, 0.17, 0);
  const c4Lcd = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.03, 0.08)), matC4Screen);
  c4Lcd.position.set(0.12, 0.17, -0.04);
  const c4Wire = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.04)), matC4Wire);
  c4Wire.position.set(0.06, 0.175, 0.06);
  const c4Led = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 10, 10)), matC4Led);
  c4Led.position.set(0.14, 0.195, 0.06);
  bombGroup.add(c4Brick, c4Keypad, c4Lcd, c4Wire, c4Led);

  const tSpawns = [
    new THREE.Vector3(0, 0, 38.5),
    new THREE.Vector3(-4.5, 0, 39.0),
    new THREE.Vector3(4.5, 0, 39.0),
    new THREE.Vector3(-8.5, 0, 36.5),
    new THREE.Vector3(8.5, 0, 36.5),
  ];

  const ctSpawns = [
    new THREE.Vector3(0, 0, -38.5),
    new THREE.Vector3(-4.5, 0, -39.0),
    new THREE.Vector3(4.5, 0, -39.0),
    new THREE.Vector3(-8.5, 0, -36.5),
    new THREE.Vector3(8.5, 0, -36.5),
  ];

  const dustMeta: DustWorldMeta = {
    sites,
    tSpawns,
    ctSpawns,
    lanes: {
      tToA: [
        new THREE.Vector3(19, 0, 30),
        new THREE.Vector3(27, 0, 14),
        new THREE.Vector3(27, 0, 2),
        new THREE.Vector3(26, 0, -18),
      ],
      tToB: [
        new THREE.Vector3(-19, 0, 30),
        new THREE.Vector3(-25, 0, 18),
        new THREE.Vector3(-25, 0, 2),
        new THREE.Vector3(-26, 0, -18),
      ],
      tMid: [
        new THREE.Vector3(0, 0, 24),
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -18),
        new THREE.Vector3(26, 0, -18),
      ],
      ctToA: [
        new THREE.Vector3(19, 0, -32),
        new THREE.Vector3(24, 0, -24),
        new THREE.Vector3(26, 0, -18),
      ],
      ctToB: [
        new THREE.Vector3(-19, 0, -32),
        new THREE.Vector3(-24, 0, -24),
        new THREE.Vector3(-26, 0, -18),
      ],
      ctMid: [
        new THREE.Vector3(0, 0, -24),
        new THREE.Vector3(0, 0, -8),
        new THREE.Vector3(0, 0, 8),
      ],
    },
    setPlantedBomb: (site: BombSiteId | null, x?: number, y?: number, z?: number) => {
      if (!site) {
        bombGroup.visible = false;
        return;
      }
      const def = sites.find((s) => s.id === site) ?? sites[0];
      bombGroup.position.set(x ?? def.x, y ?? def.y, z ?? def.z);
      bombGroup.visible = true;
    },
  };

  const festiveTrees: FestivePineHandle[] = [];
  let snowSystem: WinterSnowSystem | null = null;
  if (newYearSeason) {
    const dustTrees: Array<[number, number]> = [
      [-16, 38],
      [16, 38],
      [-16, -39],
      [16, -39],
      [36, -38],
    ];
    for (const [tx, tz] of dustTrees) {
      const tree = buildFestivePineTree(
        new THREE.Vector3(tx, 0, tz),
        1.0,
        shadowsEnabled,
        colliders,
        raycastMeshes,
        true,
        'dust_xmas',
      );
      worldGroup.add(tree.group);
      festiveTrees.push(tree);
      disposables.push(tree);
    }
    snowSystem = new WinterSnowSystem({
      halfW: 42,
      halfD: 45,
      minY: 0,
      maxY: 22,
      count: 520,
      size: 0.32,
      fallSpeed: 3.0,
      opacity: 0.85,
    });
    worldGroup.add(snowSystem.points);
    disposables.push(snowSystem);
  }

  return {
    group: worldGroup,
    mapBounds: { minX: -39.2, maxX: 39.2, minZ: -43.2, maxZ: 43.2 },
    skyColor: newYearSeason ? 0xc4d8ec : 0xd5bc92,
    fogDensity: 0.0068,
    sunColor: newYearSeason ? 0xf2f7ff : 0xffe4b0,
    sunIntensity: newYearSeason ? 1.8 : 1.65,
    hemiSky: newYearSeason ? 0xd4e8fc : 0xaad0f5,
    hemiGround: newYearSeason ? 0x8598ab : 0x7a5c38,
    hemiIntensity: newYearSeason ? 0.88 : 0.68,
    playerSpawn: tSpawns[0].clone(),
    colliders,
    raycastMeshes,
    enemySpawnPoints: ctSpawns.map((p) => p.clone()),
    patrolPoints: [
      new THREE.Vector3(26, 0, -18),
      new THREE.Vector3(-26, 0, -18),
      new THREE.Vector3(0, 0, 0),
    ],
    pickups,
    textures,
    dustMeta,
    update: (dt: number, elapsed: number, bombPlanted = false, bombFuseLeft = 35) => {
      if (bombPlanted && bombGroup.visible) {
        const freq = bombFuseLeft <= 10 ? 5.5 : bombFuseLeft <= 20 ? 3.0 : 1.35;
        const on = Math.sin(elapsed * Math.PI * 2 * freq) > 0;
        matC4Led.emissiveIntensity = on ? 3.5 : 0.15;
        matC4Led.color.setHex(on ? 0xff3b30 : 0x550c0c);
      }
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
