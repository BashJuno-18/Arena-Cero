// ARENA CERO — bucle principal, controles y lógica de combate.
import * as THREE from 'three';
import { createArena } from './arena.js';
import { Effects } from './effects.js';
import { Enemy } from './enemy.js';
import { Weapon } from './weapon.js';
import { AudioEngine } from './audio.js';
import { Hud } from './hud.js';

/* ── Render ──────────────────────────────────────────────────── */
const canvas = document.getElementById('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
} catch (err) {
  document.getElementById('webgl-error').classList.remove('hidden');
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050a0e);
scene.fog = new THREE.Fog(0x050a0e, 18, 62);

const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.05, 120);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* ── Luces globales ──────────────────────────────────────────── */
scene.add(new THREE.HemisphereLight(0x6e9fb5, 0x090d10, 0.95));

const sun = new THREE.DirectionalLight(0xd6f2ff, 2.8);
sun.position.set(13, 22, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26;
sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26;
sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(0xff9a5a, 0.9);
fill.position.set(-14, 10, -16);
scene.add(fill);

/* ── Mundo y sistemas ────────────────────────────────────────── */
const arena = createArena(scene);
const effects = new Effects(scene);
const audio = new AudioEngine();
const hud = new Hud();
const weapon = new Weapon();
const enemy = new Enemy(scene, arena, effects, audio);

weapon.resize(window.innerWidth / window.innerHeight);

/* ── Estado ──────────────────────────────────────────────────── */
const EYE = 1.7;
const PLAYER_RADIUS = 0.42;
const MAG_SIZE = 30;
const RELOAD_TIME = 1.35;
const MOUSE_SENS = 0.0022;
const PITCH_MIN = -1.05;
const PITCH_MAX = 0.95;

const player = {
  pos: new THREE.Vector3(0, 0, 16.5),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  roll: 0,
  hp: 100,
  maxHp: 100,
  ammo: MAG_SIZE,
  magSize: MAG_SIZE,
  fireCd: 0,
  recoil: 0,
  reloading: false,
  reloadTime: 0,
  alive: true,
  bob: 0,
  speed: 0,
  stepAccum: 0,
};

const game = {
  mode: 'menu',
  round: 1,
  score: 0,
  kills: 0,
  best: 0,
  respawnTimer: 0,
  time: 0,
  shake: 0,
  locked: false,
  wasLocked: false,
  lockTime: 0,
  lastLockError: 0,
  mouseDX: 0,
  mouseDY: 0,
};

try {
  game.best = Number(localStorage.getItem('arenaCero.best') || 0) || 0;
} catch { /* almacenamiento no disponible */ }
hud.setBest(game.best);

const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  strafeL: false,
  strafeR: false,
  fire: false,
  sprint: false,
};
let mouseDown = false;

const raycaster = new THREE.Raycaster();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _toAim = new THREE.Vector3();
const _endpoint = new THREE.Vector3();
const _normal = new THREE.Vector3();

const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);

/* ── Utilidades de estado ────────────────────────────────────── */
function fadeTransition() {
  const el = document.getElementById('fade');
  el.classList.remove('active');
  void el.offsetWidth;
  el.classList.add('active');
}

function resetPlayer() {
  player.pos.set(0, 0, 16.5);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.roll = 0;
  player.hp = player.maxHp;
  player.ammo = MAG_SIZE;
  player.fireCd = 0;
  player.recoil = 0;
  player.reloading = false;
  player.reloadTime = 0;
  player.alive = true;
  player.bob = 0;
  player.speed = 0;
  player.stepAccum = 0;
  weapon.endReload();
  weapon.recoil = 0;
}

function spawnEnemy() {
  const pos = arena.randomSpawn(player.pos, 11);
  enemy.spawn(pos, game.round);
  hud.setRound(game.round);
  hud.setEnemy(enemy.hp, enemy.maxHp, true, enemy.status);
  hud.announce(`RONDA ${String(game.round).padStart(2, '0')}`, 'info', 1500);
  audio.roundStart();
}

function requestLock() {
  if (document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch { /* sin bloqueo de ratón: se juega con teclado */ }
}

function blurFocus() {
  if (document.activeElement && document.activeElement !== document.body) {
    document.activeElement.blur();
  }
}

function startGame() {
  audio.init();
  audio.ui();
  blurFocus();

  game.mode = 'playing';
  game.round = 1;
  game.score = 0;
  game.kills = 0;
  game.respawnTimer = 0.9;
  game.shake = 0;
  game.locked = false;
  game.mouseDX = 0;
  game.mouseDY = 0;

  resetPlayer();
  weapon.setVisible(true);
  enemy.alive = false;
  enemy.root.visible = false;
  enemy.healthBar.visible = false;
  enemy.laser.visible = false;
  enemy.laserDot.visible = false;

  hud.showMenu(false);
  hud.showPause(false);
  hud.showGameOver(false);
  hud.showHud(true);
  hud.setHealth(player.hp, player.maxHp);
  hud.setAmmo(player.ammo, player.magSize, false);
  hud.setReloadProgress(0);
  hud.setRound(1);
  hud.setScore(0);
  hud.setEnemy(0, 1, false);
  hud.setLocked(false);
  hud.announce('SIMULACIÓN INICIADA', 'info', 1300);

  camera.fov = 78;
  camera.updateProjectionMatrix();
  camera.position.set(player.pos.x, EYE, player.pos.z);
  camera.rotation.set(0, 0, 0);

  canvas.style.cursor = 'crosshair';
  fadeTransition();
  requestLock();
}

function pauseGame() {
  if (game.mode !== 'playing') return;
  game.mode = 'paused';
  keys.fire = false;
  keys.up = keys.down = keys.left = keys.right = false;
  keys.strafeL = keys.strafeR = keys.sprint = false;
  mouseDown = false;
  canvas.style.cursor = '';
  hud.showPause(true);
  if (document.pointerLockElement) document.exitPointerLock();
}

function resumeGame() {
  if (game.mode !== 'paused') return;
  game.mode = 'playing';
  blurFocus();
  canvas.style.cursor = 'crosshair';
  hud.showPause(false);
  hud.announce('COMBATE REANUDADO', 'info', 1000);
  audio.ui();
  requestLock();
}

function toMenu() {
  blurFocus();
  game.mode = 'menu';
  game.locked = false;
  keys.fire = false;
  mouseDown = false;
  canvas.style.cursor = '';
  hud.showHud(false);
  hud.showPause(false);
  hud.showGameOver(false);
  hud.showMenu(true);
  hud.setBest(game.best);
  weapon.setVisible(false);
  enemy.laser.visible = false;
  enemy.laserDot.visible = false;
  enemy.root.visible = false;
  enemy.alive = false;
  enemy.healthBar.visible = false;
  if (document.pointerLockElement) document.exitPointerLock();

  // Reposicionar al centinela como figurante del menú
  enemy.spawn(new THREE.Vector3(0, 0, -2.5), 1);
  camera.fov = 66;
  camera.updateProjectionMatrix();
}

function endGame() {
  if (game.mode === 'over') return;
  blurFocus();
  game.mode = 'over';
  player.alive = false;
  game.locked = false;
  keys.fire = false;
  mouseDown = false;
  canvas.style.cursor = '';

  const prevBest = game.best;
  const isRecord = game.score > prevBest;
  if (isRecord) {
    game.best = game.score;
    try { localStorage.setItem('arenaCero.best', String(game.best)); } catch { /* ignorar */ }
  }

  hud.setGameOverStats({
    round: game.round,
    kills: game.kills,
    score: game.score,
    best: game.best,
    isRecord,
  });
  hud.setBest(game.best);
  hud.showHud(false);
  hud.showGameOver(true);
  hud.showPause(false);
  weapon.setVisible(false);
  enemy.laser.visible = false;
  enemy.laserDot.visible = false;
  audio.gameOver();

  if (document.pointerLockElement) document.exitPointerLock();
}

/* ── Daño ────────────────────────────────────────────────────── */
function damagePlayer(amount, source) {
  if (game.mode !== 'playing' || !player.alive) return;

  player.hp = Math.max(0, player.hp - amount);
  hud.setHealth(player.hp, player.maxHp);

  const dx = source.x - player.pos.x;
  const dz = source.z - player.pos.z;
  _fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  _right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const f = dx * _fwd.x + dz * _fwd.z;
  const r = dx * _right.x + dz * _right.z;
  hud.damage(Math.atan2(r, f));

  game.shake = Math.min(0.05, game.shake + 0.022);
  audio.hurt();

  if (player.hp <= 0) {
    endGame();
  }
}

enemy.onPlayerHit = (amount, source) => damagePlayer(amount, source);

function onEnemyKilled() {
  game.kills++;
  game.score += 100 + (game.round - 1) * 50;
  game.round++;

  player.hp = Math.min(player.maxHp, player.hp + 22);
  player.ammo = player.magSize;
  player.reloading = false;
  player.reloadTime = 0;
  weapon.endReload();
  hud.setReloadProgress(0);

  hud.setHealth(player.hp, player.maxHp);
  hud.setAmmo(player.ammo, player.magSize, false);
  hud.setScore(game.score);
  hud.setRound(game.round);
  hud.setEnemy(0, 1, false);
  hud.announce('OBJETIVO NEUTRALIZADO', 'good', 1600);
  hud.setLocked(false);

  game.shake = 0.05;
  game.respawnTimer = 2.4;
  audio.kill();
}

/* ── Disparo ─────────────────────────────────────────────────── */
// Solución de puntería asistida: pecho si está a la vista; si no, cabeza expuesta.
function computeAim() {
  const res = { locked: false, point: _aim, part: 'body' };
  if (!enemy.alive || enemy.spawnTimer > 0) return res;

  enemy.getAimPoint(_aim);
  let part = 'body';
  if (!arena.hasLineOfSight(camera.position, _aim)) {
    enemy.getHeadPoint(_aim);
    part = 'head';
    if (!arena.hasLineOfSight(camera.position, _aim)) return res;
  }

  _toAim.subVectors(_aim, camera.position);
  if (_toAim.lengthSq() < 0.25) return res;
  camera.getWorldDirection(_fwd);
  if (_fwd.dot(_toAim.normalize()) > Math.cos(THREE.MathUtils.degToRad(11))) {
    res.locked = true;
    res.part = part;
  }
  return res;
}

function startReload() {
  if (player.reloading || player.ammo >= player.magSize || !player.alive) return;
  player.reloading = true;
  player.reloadTime = 0;
  weapon.startReload(RELOAD_TIME);
  audio.reload();
  hud.setAmmo(player.ammo, player.magSize, true);
  hud.announce('RECARGANDO', 'info', 750);
}

function finishReload() {
  player.reloading = false;
  player.reloadTime = 0;
  player.ammo = player.magSize;
  weapon.endReload();
  hud.setAmmo(player.ammo, player.magSize, false);
  hud.setReloadProgress(0);
}

function shoot() {
  if (player.reloading || player.fireCd > 0 || !player.alive) return;

  if (player.ammo <= 0) {
    audio.empty();
    startReload();
    return;
  }

  player.ammo--;
  player.fireCd = 0.105;
  player.recoil = Math.min(1.6, player.recoil + 0.5);
  game.shake = Math.min(0.03, game.shake + 0.0045);

  audio.shot();
  weapon.fire();
  hud.setAmmo(player.ammo, player.magSize, false);

  weapon.getMuzzleWorld(camera, _muzzle);
  camera.getWorldDirection(_fwd);

  const speedNorm = Math.min(1, player.speed / 6.4);
  let hitEnemy = false;
  let part = 'body';

  // Asistencia de puntería para juego con teclado
  const aimSol = computeAim();
  const assisted = aimSol.locked;

  if (assisted) {
    _endpoint.copy(aimSol.point);
    _endpoint.x += rand(-0.14, 0.14);
    _endpoint.y += rand(-0.1, 0.1);
    _endpoint.z += rand(-0.14, 0.14);
    hitEnemy = true;
    part = aimSol.part;
  } else {
    _dir.copy(_fwd);
    const spread = 0.004 + speedNorm * 0.011 + (keys.sprint ? 0.006 : 0);
    _dir.x += rand(-spread, spread);
    _dir.y += rand(-spread, spread);
    _dir.z += rand(-spread, spread);
    _dir.normalize();

    const targets = enemy.alive && enemy.spawnTimer <= 0
      ? arena.solids.concat(enemy.hitboxes)
      : arena.solids;

    raycaster.set(camera.position, _dir);
    raycaster.near = 0;
    raycaster.far = 100;
    const hits = raycaster.intersectObjects(targets, false);

    if (hits.length) {
      const hit = hits[0];
      _endpoint.copy(hit.point);
      if (hit.object.userData.enemy) {
        hitEnemy = true;
        part = hit.object.userData.part || 'body';
      } else {
        if (hit.face) {
          _normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        } else {
          _normal.copy(_dir).negate();
        }
        effects.impact(hit.point, _normal, 0x9ff6ff);
        effects.sparks(hit.point, 0x9ff6ff, 5, 3.5, _normal);
      }
    } else {
      _endpoint.copy(camera.position).addScaledVector(_dir, 70);
    }
  }

  effects.tracer(_muzzle, _endpoint, 0x9ff6ff, 0.018, 0.065);

  if (hitEnemy && enemy.alive) {
    const damage = part === 'head' ? 34 : 17;
    const killed = enemy.takeDamage(damage, _endpoint, part);
    hud.hitmarker(part === 'head');
    if (part === 'head') audio.headshot(); else audio.hit();
    if (killed) onEnemyKilled();
  }

  if (player.ammo === 0 && !player.reloading) {
    hud.announce('CARGADOR VACÍO — PULSA R', 'warn', 1200);
  }
}

/* ── Actualización del jugador ───────────────────────────────── */
function updatePlayer(dt) {
  const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  player.yaw += turn * 2.7 * dt;

  const forwardInput = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const strafeInput = (keys.strafeR ? 1 : 0) - (keys.strafeL ? 1 : 0);

  _fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  _right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  let wishX = _fwd.x * forwardInput + _right.x * strafeInput;
  let wishZ = _fwd.z * forwardInput + _right.z * strafeInput;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 0.001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const sprinting = keys.sprint && forwardInput > 0;
  const maxSpeed = 6.4 * (sprinting ? 1.4 : 1);
  const ax = wishX * maxSpeed;
  const az = wishZ * maxSpeed;
  const k = 1 - Math.exp(-(wishLen > 0 ? 13 : 16) * dt);
  player.vel.x += (ax - player.vel.x) * k;
  player.vel.z += (az - player.vel.z) * k;

  if (Math.hypot(player.vel.x, player.vel.z) < 0.02) {
    player.vel.x = 0;
    player.vel.z = 0;
  }

  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  arena.resolveCircle(player.pos, PLAYER_RADIUS);

  player.speed = Math.hypot(player.vel.x, player.vel.z);

  // Pasos
  player.stepAccum += player.speed * dt;
  if (player.stepAccum > 2.35) {
    player.stepAccum = 0;
    audio.step();
  }

  // Balanceo de cámara
  const speedNorm = Math.min(1, player.speed / 6.4);
  player.bob += dt * (2.6 + speedNorm * 9.5);
  const targetRoll = -strafeInput * 0.014 + Math.sin(player.bob) * 0.0035 * speedNorm;
  player.roll += (targetRoll - player.roll) * Math.min(1, dt * 8);

  const bobY = Math.sin(player.bob * 2) * 0.03 * speedNorm;
  const bobX = Math.cos(player.bob) * 0.02 * speedNorm;

  camera.position.set(
    player.pos.x + _right.x * bobX,
    EYE + bobY,
    player.pos.z + _right.z * bobX
  );

  game.shake *= Math.exp(-8.5 * dt);
  const sx = (Math.random() - 0.5) * game.shake;
  const sy = (Math.random() - 0.5) * game.shake;
  camera.rotation.set(player.pitch + sy, player.yaw + sx, player.roll);

  const targetFov = 78 + (sprinting ? 3 : 0) + speedNorm * 1.2;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
  camera.updateProjectionMatrix();

  // Arma
  weapon.update(dt, {
    speed: player.speed,
    lookX: game.mouseDX * 0.5 + turn * 1.2,
    lookY: game.mouseDY * 0.5,
  });
  game.mouseDX = 0;
  game.mouseDY = 0;

  // Recarga
  if (player.reloading) {
    player.reloadTime += dt;
    hud.setReloadProgress(player.reloadTime / RELOAD_TIME);
    if (player.reloadTime >= RELOAD_TIME) finishReload();
  }

  // Cadencia
  player.fireCd = Math.max(0, player.fireCd - dt);
  player.recoil = Math.max(0, player.recoil - player.recoil * 11 * dt - dt * 0.5);

  if ((keys.fire || mouseDown) && player.fireCd <= 0) shoot();
}

/* ── Puntería asistida y HUD dinámico ────────────────────────── */
function updateAimAndHud() {
  const locked = computeAim().locked;
  game.locked = locked;
  hud.setLocked(locked);

  hud.setHealth(player.hp, player.maxHp);
  hud.setEnemy(enemy.hp, enemy.maxHp, enemy.alive, enemy.status);
  hud.setAmmo(player.ammo, player.magSize, player.reloading);
  hud.setRound(game.round);
  hud.setScore(game.score);

  if (!player.reloading) hud.setReloadProgress(0);

  const speedNorm = Math.min(1, player.speed / 6.4);
  const spread = 7 + speedNorm * 10 + player.recoil * 9 + (keys.sprint && player.speed > 1 ? 3 : 0);
  hud.setSpread(spread);
}

/* ── Menú ────────────────────────────────────────────────────── */
function updateMenuCamera() {
  const a = game.time * 0.16;
  const r = 14.5;
  camera.position.set(
    Math.sin(a) * r,
    5.4 + Math.sin(a * 0.8) * 0.6,
    Math.cos(a) * r
  );
  camera.lookAt(0, 1.5, 0);
  camera.fov = 66;
  camera.updateProjectionMatrix();
}

/* ── Entrada ─────────────────────────────────────────────────── */
const preventKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

window.addEventListener('keydown', (e) => {
  if (preventKeys.has(e.code)) e.preventDefault();

  switch (e.code) {
    case 'ArrowUp': case 'KeyW': keys.up = true; break;
    case 'ArrowDown': case 'KeyS': keys.down = true; break;
    case 'ArrowLeft': keys.left = true; break;
    case 'ArrowRight': keys.right = true; break;
    case 'KeyA': keys.strafeL = true; break;
    case 'KeyD': keys.strafeR = true; break;
    case 'ShiftLeft': case 'ShiftRight': keys.sprint = true; break;
    case 'Space':
      if (game.mode === 'playing') keys.fire = true;
      break;
    case 'KeyR':
      if (!e.repeat && game.mode === 'playing') startReload();
      break;
    case 'KeyM':
      if (!e.repeat) {
        const muted = audio.toggleMute();
        if (game.mode === 'playing') hud.announce(muted ? 'SONIDO SILENCIADO' : 'SONIDO ACTIVADO', 'info', 1000);
      }
      break;
    case 'Escape':
      if (game.mode === 'playing') pauseGame();
      else if (game.mode === 'paused') resumeGame();
      break;
    case 'Enter':
      if (game.mode === 'menu') startGame();
      else if (game.mode === 'over') startGame();
      else if (game.mode === 'paused') resumeGame();
      break;
    default: break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowUp': case 'KeyW': keys.up = false; break;
    case 'ArrowDown': case 'KeyS': keys.down = false; break;
    case 'ArrowLeft': keys.left = false; break;
    case 'ArrowRight': keys.right = false; break;
    case 'KeyA': keys.strafeL = false; break;
    case 'KeyD': keys.strafeR = false; break;
    case 'ShiftLeft': case 'ShiftRight': keys.sprint = false; break;
    case 'Space': keys.fire = false; break;
    default: break;
  }
});

// La cámara sigue al ratón SIEMPRE que se esté jugando:
//  · con el cursor capturado (pointer lock), usando el movimiento relativo;
//  · sin capturar (navegador sin pointer lock o antes de capturarlo), moviendo el ratón
//    sobre la arena. Un clic en la arena intenta capturar el cursor; si falla, se sigue
//    pudiendo mirar y disparar igualmente.
window.addEventListener('mousemove', (e) => {
  if (game.mode !== 'playing') return;
  const locked = document.pointerLockElement === canvas;
  if (!locked && e.target !== canvas) return;

  // Ignorar el primer movimiento tras capturar el cursor (suele traer saltos falsos)
  if (locked && performance.now() - game.lockTime < 260) return;

  const dx = e.movementX || 0;
  const dy = e.movementY || 0;
  if (dx === 0 && dy === 0) return;
  if (Math.abs(dx) > 260 || Math.abs(dy) > 260) return;

  player.yaw -= dx * MOUSE_SENS;
  player.pitch = clamp(player.pitch - dy * MOUSE_SENS, PITCH_MIN, PITCH_MAX);
  game.mouseDX += dx;
  game.mouseDY += dy;
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || game.mode !== 'playing') return;
  mouseDown = true;
  // Disparo inmediato: un clic rápido responde aunque el render vaya justo de tiempo
  if (player.fireCd <= 0) shoot();
  e.preventDefault();
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
});

canvas.addEventListener('click', () => {
  if (game.mode === 'playing') requestLock();
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (locked) {
    game.wasLocked = true;
    game.lockTime = performance.now();
    if (game.mode === 'playing') hud.announce('RATÓN CAPTURADO · ESC PARA PAUSA', 'info', 1100);
  } else {
    if (game.mode === 'playing' && game.wasLocked) pauseGame();
    game.wasLocked = false;
    mouseDown = false;
  }
});

document.addEventListener('pointerlockerror', () => {
  const now = performance.now();
  const first = now - game.lastLockError > 2500;
  game.lastLockError = now;
  if (first && game.mode === 'playing') {
    hud.announce('MODO RATÓN LIBRE · MUEVE EL RATÓN PARA MIRAR', 'info', 2000);
  }
});

window.addEventListener('blur', () => {
  keys.up = keys.down = keys.left = keys.right = false;
  keys.fire = false;
  keys.strafeL = keys.strafeR = keys.sprint = false;
  mouseDown = false;
  if (game.mode === 'playing') pauseGame();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'playing') pauseGame();
});

/* ── Botones ─────────────────────────────────────────────────── */
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('retry-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', resumeGame);
document.getElementById('pause-restart-btn').addEventListener('click', startGame);
document.getElementById('pause-menu-btn').addEventListener('click', toMenu);
document.getElementById('over-menu-btn').addEventListener('click', toMenu);

/* ── Redimensionado ──────────────────────────────────────────── */
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  weapon.resize(w / h);
}
window.addEventListener('resize', onResize);

/* ── Bucle principal ─────────────────────────────────────────── */
const clock = new THREE.Clock();

function render() {
  renderer.clear();
  renderer.render(scene, camera);
  weapon.render(renderer);
}

function loop() {
  requestAnimationFrame(loop);

  const dt = Math.min(clock.getDelta(), 0.05);
  game.time += dt;

  if (game.mode === 'menu') {
    updateMenuCamera();
    enemy.idle(dt, camera);
    effects.update(dt);
    render();
    return;
  }

  if (game.mode === 'playing') {
    updatePlayer(dt);
    updateAimAndHud();
    enemy.update(dt, player, camera);
    effects.update(dt);

    if (game.respawnTimer > 0) {
      game.respawnTimer -= dt;
      if (game.respawnTimer <= 0 && enemy.alive === false) spawnEnemy();
    }
  }

  render();
}

/* ── Arranque ────────────────────────────────────────────────── */
resetPlayer();
enemy.spawn(new THREE.Vector3(0, 0, -2.5), 1);
updateMenuCamera();
hud.showHud(false);
hud.showMenu(true);
hud.setBest(game.best);

// Acceso de depuración (consola del navegador)
window.arenaCero = { game, player, enemy, arena, camera, scene, effects, weapon, THREE };

loop();
