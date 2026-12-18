// Construcción de la arena, colisiones y línea de visión.
import * as THREE from 'three';
import {
  floorTexture, wallTexture, crateTexture, hazardTexture, decalTexture, signTexture
} from './textures.js';

const HALF = 20;
const WALL_H = 7;
const BOUND = HALF - 0.55;

const _ray = new THREE.Raycaster();
const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _dir = new THREE.Vector3();

export function createArena(scene) {
  const group = new THREE.Group();
  group.name = 'arena';
  scene.add(group);

  const solids = [];      // mallas para raycasts de bala / visión
  const colliders = [];   // AABB en XZ para colisión de personajes

  const cyan = 0x54e8ff;
  const amber = 0xffb257;

  /* ── Suelo ─────────────────────────────────────────────────── */
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexture(),
    color: 0xb9c9cf,
    roughness: 0.62,
    metalness: 0.45,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2, HALF * 2 + 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  solids.push(floor);

  const grid = new THREE.GridHelper(HALF * 2, HALF * 2, 0x1d5c6b, 0x0d242c);
  grid.position.y = 0.012;
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  grid.material.depthWrite = false;
  group.add(grid);

  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15),
    new THREE.MeshBasicMaterial({
      map: decalTexture(),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.02;
  group.add(decal);

  /* ── Techo y vigas ─────────────────────────────────────────── */
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x080e13, roughness: 0.95, metalness: 0.1 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2, HALF * 2 + 2), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 9;
  group.add(ceiling);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0x131d23, roughness: 0.8, metalness: 0.5 });
  for (const z of [-12, -4, 4, 12]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2, 0.24, 0.4), beamMat);
    beam.position.set(0, 8.42, z);
    group.add(beam);
  }

  const lampMat = new THREE.MeshBasicMaterial({ color: 0xbfefff, toneMapped: false });
  const lampFrameMat = new THREE.MeshStandardMaterial({ color: 0x1a252c, roughness: 0.6, metalness: 0.6 });
  for (const lx of [-8, 0, 8]) {
    for (const lz of [-8, 0, 8]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.8), lampFrameMat);
      frame.position.set(lx, 8.3, lz);
      group.add(frame);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.5), lampMat);
      lamp.position.set(lx, 8.24, lz);
      group.add(lamp);
    }
  }

  /* ── Paredes ───────────────────────────────────────────────── */
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTexture(),
    color: 0xa9bec6,
    roughness: 0.82,
    metalness: 0.22,
  });

  const walls = [
    { w: HALF * 2 + 2, h: WALL_H, d: 1, x: 0, z: -HALF - 0.5 },
    { w: HALF * 2 + 2, h: WALL_H, d: 1, x: 0, z: HALF + 0.5 },
    { w: 1, h: WALL_H, d: HALF * 2 + 2, x: -HALF - 0.5, z: 0 },
    { w: 1, h: WALL_H, d: HALF * 2 + 2, x: HALF + 0.5, z: 0 },
  ];
  for (const s of walls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
    mesh.position.set(s.x, s.h / 2, s.z);
    mesh.receiveShadow = true;
    group.add(mesh);
    solids.push(mesh);
  }

  // Zócalos y tiras de neón
  const trimCyan = new THREE.MeshBasicMaterial({ color: cyan, toneMapped: false });
  const trimAmber = new THREE.MeshBasicMaterial({ color: amber, toneMapped: false });

  const addStrip = (w, h, d, x, y, z, mat) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    strip.position.set(x, y, z);
    group.add(strip);
    return strip;
  };

  const inset = HALF - 0.03;
  // Tiras superiores
  addStrip(HALF * 2 - 2, 0.07, 0.06, 0, 5.35, -inset, trimCyan);
  addStrip(HALF * 2 - 2, 0.07, 0.06, 0, 5.35, inset, trimCyan);
  addStrip(0.06, 0.07, HALF * 2 - 2, -inset, 5.35, 0, trimCyan);
  addStrip(0.06, 0.07, HALF * 2 - 2, inset, 5.35, 0, trimCyan);
  // Zócalos ámbar
  addStrip(HALF * 2 - 1, 0.09, 0.06, 0, 0.26, -inset, trimAmber);
  addStrip(HALF * 2 - 1, 0.09, 0.06, 0, 0.26, inset, trimAmber);
  addStrip(0.06, 0.09, HALF * 2 - 1, -inset, 0.26, 0, trimAmber);
  addStrip(0.06, 0.09, HALF * 2 - 1, inset, 0.26, 0, trimAmber);

  // Postes verticales en las esquinas
  const cornerMat = new THREE.MeshStandardMaterial({ color: 0x18232a, roughness: 0.7, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, WALL_H, 0.55), cornerMat);
      col.position.set(sx * (HALF - 0.35), WALL_H / 2, sz * (HALF - 0.35));
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
      solids.push(col);

      addStrip(0.08, WALL_H - 1.6, 0.08, sx * (HALF - 0.72), WALL_H / 2, sz * (HALF - 0.72), trimCyan);
    }
  }

  // Rótulos
  const signMat = new THREE.MeshBasicMaterial({
    map: signTexture('SECTOR 07'),
    transparent: true,
    toneMapped: false,
    opacity: 0.9,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), signMat);
  sign.position.set(-8.5, 3.9, -HALF + 0.03);
  group.add(sign);

  const signMat2 = new THREE.MeshBasicMaterial({
    map: signTexture('PROTOCOLO CERO', '#ffb257'),
    transparent: true,
    toneMapped: false,
    opacity: 0.85,
  });
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), signMat2);
  sign2.position.set(8.5, 3.9, HALF - 0.03);
  sign2.rotation.y = Math.PI;
  group.add(sign2);

  /* ── Cobertura ─────────────────────────────────────────────── */

  const crateMat = new THREE.MeshStandardMaterial({
    map: crateTexture(),
    color: 0xc4d4da,
    roughness: 0.6,
    metalness: 0.3,
  });
  const edgeMat = new THREE.LineBasicMaterial({
    color: cyan,
    transparent: true,
    opacity: 0.32,
  });

  function addCollider(cx, cz, w, d) {
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  }

  function addCrate(x, z, size, y = 0, solid = true) {
    const geo = new THREE.BoxGeometry(size, size, size);
    const mesh = new THREE.Mesh(geo, crateMat);
    mesh.position.set(x, y + size / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.y = 0;
    group.add(mesh);
    solids.push(mesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    edges.position.copy(mesh.position);
    group.add(edges);

    if (solid) addCollider(x, z, size, size);
    return mesh;
  }

  // Cajas alrededor del centro
  addCrate(7.6, 5.6, 2.2);
  addCrate(-7.6, -5.6, 2.2);
  addCrate(8.2, -6.4, 1.8);
  addCrate(-8.2, 6.4, 1.8);
  addCrate(6.6, 6.9, 1.2, 2.2, false); // caja pequeña encima
  addCrate(-7.2, -4.4, 1.1, 2.2, false);

  // Cajas de esquina (apiladas)
  const corners = [
    [16.6, 16.6, 2.4],
    [-16.6, -16.6, 2.4],
    [-16.6, 16.6, 2.0],
    [16.6, -16.6, 2.0],
  ];
  for (const [x, z, s] of corners) {
    addCrate(x, z, s);
    addCrate(x + 0.1, z - 0.05, s * 0.55, s, false);
  }

  // Barreras bajas con franjas de peligro
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTexture(),
    color: 0xc9d8dc,
    roughness: 0.62,
    metalness: 0.25,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1a252b, roughness: 0.5, metalness: 0.7 });

  function addBarrier(x, z, w, d, h = 1.5) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hazardMat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    solids.push(mesh);
    addCollider(x, z, w, d);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.09, d + 0.12), capMat);
    cap.position.set(x, h + 0.04, z);
    cap.castShadow = true;
    group.add(cap);

    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, 0.025, d + 0.16),
      trimCyan
    );
    glow.position.set(x, h + 0.095, z);
    group.add(glow);
  }

  addBarrier(0, 10, 9, 1.1);
  addBarrier(0, -10, 9, 1.1);
  addBarrier(10, 0, 1.1, 9);
  addBarrier(-10, 0, 1.1, 9);

  /* ── Pilón central ─────────────────────────────────────────── */
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a4b55, roughness: 0.45, metalness: 0.4 });
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5.8, 2.8), pillarMat);
  pillar.position.set(0, 2.9, 0);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  group.add(pillar);
  solids.push(pillar);
  addCollider(0, 0, 2.8, 2.8);

  const pillarEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.8, 5.8, 2.8)),
    new THREE.LineBasicMaterial({ color: cyan, transparent: true, opacity: 0.5 })
  );
  pillarEdges.position.copy(pillar.position);
  group.add(pillarEdges);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 5.2, 0.07), trimCyan);
      strip.position.set(sx * 1.36, 3.0, sz * 1.36);
      group.add(strip);
    }
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.045, 8, 64),
    new THREE.MeshBasicMaterial({ color: amber, toneMapped: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.35;
  group.add(ring);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.03, 8, 64),
    new THREE.MeshBasicMaterial({ color: amber, toneMapped: false, transparent: true, opacity: 0.55 })
  );
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 4.9;
  group.add(ring2);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.6, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xffcf8a, toneMapped: false })
  );
  core.position.set(0, 5.95, 0);
  group.add(core);

  /* ── Luces ─────────────────────────────────────────────────── */
  const lightColors = [0x54e8ff, 0xffb257, 0x54e8ff, 0xffb257];
  let i = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const l = new THREE.PointLight(lightColors[i++], 220, 30, 2);
      l.position.set(sx * 14.5, 6.2, sz * 14.5);
      group.add(l);

      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.9, 0.16),
        new THREE.MeshBasicMaterial({ color: lightColors[i - 1], toneMapped: false })
      );
      bulb.position.set(sx * (HALF - 0.25), 4.2, sz * (HALF - 0.25));
      group.add(bulb);
    }
  }

  const centerLight = new THREE.PointLight(0x9fe8ff, 260, 34, 2);
  centerLight.position.set(0, 7.4, 0);
  group.add(centerLight);

  /* ── API ───────────────────────────────────────────────────── */

  const spawnPoints = [
    new THREE.Vector3(0, 0, 17),
    new THREE.Vector3(0, 0, -17),
    new THREE.Vector3(17, 0, 0),
    new THREE.Vector3(-17, 0, 0),
    new THREE.Vector3(13.5, 0, 13.5),
    new THREE.Vector3(-13.5, 0, -13.5),
    new THREE.Vector3(13.5, 0, -13.5),
    new THREE.Vector3(-13.5, 0, 13.5),
  ];

  function isFree(x, z, radius) {
    if (Math.abs(x) > BOUND - radius || Math.abs(z) > BOUND - radius) return false;
    for (const c of colliders) {
      if (
        x > c.minX - radius && x < c.maxX + radius &&
        z > c.minZ - radius && z < c.maxZ + radius
      ) return false;
    }
    return true;
  }

  function resolveCircle(pos, radius) {
    pos.x = THREE.MathUtils.clamp(pos.x, -BOUND, BOUND);
    pos.z = THREE.MathUtils.clamp(pos.z, -BOUND, BOUND);

    for (const c of colliders) {
      const minX = c.minX - radius, maxX = c.maxX + radius;
      const minZ = c.minZ - radius, maxZ = c.maxZ + radius;
      if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
        const dl = pos.x - minX, dr = maxX - pos.x;
        const db = pos.z - minZ, dt = maxZ - pos.z;
        const m = Math.min(dl, dr, db, dt);
        if (m === dl) pos.x = minX;
        else if (m === dr) pos.x = maxX;
        else if (m === db) pos.z = minZ;
        else pos.z = maxZ;
      }
    }
    return pos;
  }

  function hasLineOfSight(from, to) {
    _dir.subVectors(to, from);
    const dist = _dir.length();
    if (dist < 0.05) return true;
    _dir.divideScalar(dist);
    _ray.set(from, _dir);
    _ray.near = 0.05;
    _ray.far = Math.max(0.06, dist - 0.35);
    const hits = _ray.intersectObjects(solids, false);
    return hits.length === 0;
  }

  function randomSpawn(from, minDist = 9) {
    const options = spawnPoints.filter((p) => {
      if (!isFree(p.x, p.z, 0.8)) return false;
      return !from || p.distanceTo(from) >= minDist;
    });
    const pool = options.length ? options : spawnPoints.filter((p) => isFree(p.x, p.z, 0.8));
    return (pool.length ? pool[Math.floor(Math.random() * pool.length)] : spawnPoints[0]).clone();
  }

  return {
    group,
    solids,
    colliders,
    spawnPoints,
    bound: BOUND,
    hasLineOfSight,
    isFree,
    resolveCircle,
    randomSpawn,
    half: HALF,
  };
}
