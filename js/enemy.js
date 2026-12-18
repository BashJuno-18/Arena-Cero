// CENTINELA-07: modelo, animación y comportamiento del oponente.
import * as THREE from 'three';
import { glowTexture } from './textures.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _chest = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _muzzle = new THREE.Vector3();

const clamp = THREE.MathUtils.clamp;

export class Enemy {
  constructor(scene, arena, effects, audio) {
    this.scene = scene;
    this.arena = arena;
    this.effects = effects;
    this.audio = audio;

    this.root = new THREE.Group();
    this.root.visible = false;
    this.rig = new THREE.Group();
    this.root.add(this.rig);
    scene.add(this.root);

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.alive = false;
    this.hp = 100;
    this.maxHp = 100;
    this.round = 1;
    this.speed = 3.2;
    this.damage = 7;
    this.accuracy = 0.45;
    this.burstSize = 3;

    this.strafeDir = 1;
    this.think = 0;
    this.shootCd = 1.4;
    this.telegraph = 0;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.spawnTimer = 0;
    this.deathTimer = 0;
    this.walkPhase = 0;
    this.hitFlash = 0;
    this.muzzleTimer = 0;
    this.canSee = false;
    this.status = 'EN ESPERA';
    this.onPlayerHit = null;
    this.lastSeen = 0;

    this._build();
  }

  /* ── Modelo ────────────────────────────────────────────────── */
  _build() {
    const armor = new THREE.MeshStandardMaterial({ color: 0x7a8b96, metalness: 0.38, roughness: 0.42 });
    const armorDark = new THREE.MeshStandardMaterial({ color: 0x33424b, metalness: 0.42, roughness: 0.5 });
    const joint = new THREE.MeshStandardMaterial({ color: 0x1a2328, metalness: 0.25, roughness: 0.72 });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x5c0d17,
      emissive: 0xff2540,
      emissiveIntensity: 3.0,
      metalness: 0.15,
      roughness: 0.4,
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xff3a52, toneMapped: false });

    this.bodyMats = [armor, armorDark, joint];

    const g = this.rig;
    const box = (w, h, d, mat, x, y, z, parent = g) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // Torso
    box(0.95, 0.95, 0.55, armor, 0, 1.52, 0);
    box(0.7, 0.5, 0.1, armorDark, 0, 1.63, 0.3);
    box(0.42, 0.06, 0.04, accent, 0, 1.68, 0.36);
    box(0.62, 0.3, 0.4, joint, 0, 1.0, 0);
    box(0.9, 0.12, 0.5, armorDark, 0, 1.06, 0);
    box(0.34, 0.4, 0.16, armorDark, 0, 1.42, -0.32);

    // Cabeza
    this.head = new THREE.Group();
    this.head.position.set(0, 2.14, 0);
    g.add(this.head);
    box(0.44, 0.38, 0.44, armor, 0, 0, 0, this.head);
    box(0.5, 0.08, 0.46, armorDark, 0, 0.21, 0, this.head);
    box(0.38, 0.11, 0.035, visorMat, 0, 0.02, 0.228, this.head);
    box(0.08, 0.16, 0.1, armorDark, 0.26, -0.02, 0, this.head);
    box(0.08, 0.16, 0.1, armorDark, -0.26, -0.02, 0, this.head);
    box(0.02, 0.26, 0.02, armorDark, 0.12, 0.36, 0, this.head);
    box(0.05, 0.05, 0.05, accent, 0.12, 0.5, 0, this.head);

    const visorGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xff3b52,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    visorGlow.position.set(0, 0.02, 0.3);
    visorGlow.scale.setScalar(0.75);
    this.head.add(visorGlow);
    this.visorGlow = visorGlow;

    // Hombros y brazos
    box(0.3, 0.32, 0.46, armor, 0.63, 1.8, 0);
    box(0.3, 0.32, 0.46, armor, -0.63, 1.8, 0);
    box(0.22, 0.06, 0.5, accent, 0.63, 1.92, 0);
    box(0.22, 0.06, 0.5, accent, -0.63, 1.92, 0);

    const mkArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.66, 1.76, 0);
      shoulder.rotation.set(-0.32, 0, side * 0.06);
      g.add(shoulder);
      box(0.17, 0.46, 0.18, armorDark, 0, -0.23, 0, shoulder);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.46, 0);
      elbow.rotation.x = -0.95;
      shoulder.add(elbow);
      box(0.15, 0.42, 0.16, armor, 0, -0.21, 0, elbow);
      box(0.12, 0.12, 0.14, joint, 0, -0.44, 0, elbow);
      return elbow;
    };
    this.armL = mkArm(-1);
    this.armR = mkArm(1);

    // Arma
    this.gun = new THREE.Group();
    this.gun.position.set(0.38, 1.3, 0.14);
    this.gun.rotation.y = Math.PI;
    this.gun.scale.setScalar(0.86);
    g.add(this.gun);
    box(0.14, 0.16, 0.78, armorDark, 0, 0, -0.1, this.gun);
    box(0.07, 0.07, 0.34, armor, 0, 0.02, -0.62, this.gun);
    box(0.05, 0.05, 0.12, joint, 0, 0.02, -0.82, this.gun);
    box(0.16, 0.05, 0.2, accent, 0, 0.1, -0.02, this.gun);
    box(0.1, 0.22, 0.12, joint, 0, -0.16, 0.1, this.gun);

    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -0.9);
    this.gun.add(this.muzzle);

    const muzzleGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xffc08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    muzzleGlow.position.set(0, 0.02, -0.92);
    muzzleGlow.scale.setScalar(0.8);
    this.gun.add(muzzleGlow);
    this.muzzleGlow = muzzleGlow;

    this.muzzleLight = new THREE.PointLight(0xffa06a, 0, 5, 2);
    this.muzzleLight.position.set(0.38, 1.32, 0.9);
    g.add(this.muzzleLight);

    // Piernas
    const mkLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.24, 0.98, 0);
      g.add(hip);
      box(0.24, 0.52, 0.26, armor, 0, -0.26, 0, hip);
      const knee = new THREE.Group();
      knee.position.set(0, -0.52, 0);
      hip.add(knee);
      box(0.2, 0.5, 0.22, armorDark, 0, -0.25, 0, knee);
      box(0.24, 0.16, 0.36, joint, 0, -0.52, 0.06, knee);
      box(0.06, 0.1, 0.05, accent, 0, -0.3, 0.13, knee);
      return { hip, knee };
    };
    this.legL = mkLeg(-1);
    this.legR = mkLeg(1);

    // Hitboxes invisibles
    const hitMat = new THREE.MeshBasicMaterial();
    const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 0.62), hitMat);
    bodyHit.position.set(0, 1.45, 0);
    bodyHit.visible = false;
    bodyHit.userData.enemy = true;
    bodyHit.userData.part = 'body';
    this.rig.add(bodyHit);

    const headHit = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.52), hitMat);
    headHit.position.set(0, 2.14, 0);
    headHit.visible = false;
    headHit.userData.enemy = true;
    headHit.userData.part = 'head';
    this.rig.add(headHit);

    this.hitboxes = [bodyHit, headHit];

    // Barra de vida flotante (en la escena, no en el rig)
    this.healthBar = new THREE.Group();
    const barBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x020507, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false, toneMapped: false })
    );
    barBg.renderOrder = 20;
    this.healthBar.add(barBg);

    const fillGeo = new THREE.PlaneGeometry(1, 1);
    this.barFill = new THREE.Mesh(
      fillGeo,
      new THREE.MeshBasicMaterial({ color: 0xff4d63, depthTest: false, depthWrite: false, toneMapped: false })
    );
    this.barFill.scale.set(0.9, 0.062, 1);
    this.barFill.position.set(0, 0, 0.001);
    this.barFill.renderOrder = 21;
    this.healthBar.add(this.barFill);

    const barFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x54e8ff, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
    );
    barFrame.position.z = -0.002;
    barFrame.renderOrder = 19;
    this.healthBar.add(barFrame);

    this.healthBar.visible = false;
    this.scene.add(this.healthBar);

    // Láser de aviso
    const laserGeo = new THREE.CylinderGeometry(0.009, 0.009, 1, 6, 1, true);
    laserGeo.translate(0, 0.5, 0);
    this.laser = new THREE.Mesh(
      laserGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff3b52,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.laser.visible = false;
    this.laser.frustumCulled = false;
    this.scene.add(this.laser);

    this.laserDot = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xff3b52,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
    this.laserDot.scale.setScalar(0.35);
    this.laserDot.visible = false;
    this.scene.add(this.laserDot);
  }

  /* ── Ciclo de vida ─────────────────────────────────────────── */
  spawn(position, round) {
    this.round = round;
    this.maxHp = 100 + (round - 1) * 30;
    this.hp = this.maxHp;
    this.speed = Math.min(4.5, 3.0 + round * 0.14);
    this.damage = 6.5 + round * 0.8;
    this.accuracy = Math.min(0.7, 0.42 + round * 0.02);
    this.burstSize = round >= 4 ? 4 : 3;

    this.pos.copy(position);
    this.vel.set(0, 0, 0);
    this.root.position.copy(position);
    this.root.rotation.set(0, Math.PI, 0);
    this.root.visible = true;
    this.rig.rotation.set(0, 0, 0);
    this.rig.position.set(0, 0, 0);
    this.rig.scale.set(1, 0.01, 1);

    this.alive = true;
    this.spawnTimer = 0.85;
    this.deathTimer = 0;
    this.shootCd = 1.3 + Math.random() * 0.9;
    this.telegraph = 0;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.hitFlash = 0;
    this.walkPhase = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.think = 1.5;
    this.canSee = false;
    this.status = 'DESPLEGANDO';

    this.healthBar.visible = true;
    this.laser.visible = false;
    this.laserDot.visible = false;
    this.barFill.scale.x = 0.9;
    this.barFill.material.color.setHex(0xff4d63);

    this.effects.pulse(position, 0x54e8ff, 8, 0.7);
    this.effects.sparks(_v.set(position.x, 1.2, position.z), 0x54e8ff, 30, 6);
    this.effects.flash(_v.set(position.x, 1.5, position.z), 0x54e8ff, 3.2, 0.35);
  }

  takeDamage(amount, point, part = 'body') {
    if (!this.alive || this.spawnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.09;

    this.effects.sparks(point, part === 'head' ? 0xffc46b : 0xff5a6a, part === 'head' ? 16 : 9, 4.5);
    this.effects.flash(point, 0xff7a6a, 0.55, 0.08);

    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.alive = false;
    this.deathTimer = 0;
    this.telegraph = 0;
    this.burstLeft = 0;
    this.laser.visible = false;
    this.laserDot.visible = false;
    this.healthBar.visible = false;
    this.status = 'ELIMINADO';

    this.effects.explosion(_v.set(this.pos.x, 1.45, this.pos.z));
    this.effects.sparks(_v.set(this.pos.x, 1.7, this.pos.z), 0xff5a4a, 40, 8);
  }

  /* ── Consultas ─────────────────────────────────────────────── */
  getChest(target = new THREE.Vector3()) {
    return target.set(this.pos.x, 1.38, this.pos.z);
  }

  getAimPoint(target = new THREE.Vector3()) {
    return target.set(this.pos.x, 1.56, this.pos.z);
  }

  getHeadPoint(target = new THREE.Vector3()) {
    return target.set(this.pos.x, 2.12, this.pos.z);
  }

  getMuzzleWorld(target = new THREE.Vector3()) {
    this.muzzle.getWorldPosition(target);
    return target;
  }

  /* ── IA y animación ────────────────────────────────────────── */
  update(dt, player, camera) {
    this._updateCommon(dt, camera);

    if (!this.alive) {
      this._deathAnim(dt);
      return;
    }

    if (this.spawnTimer > 0) {
      this.spawnTimer -= dt;
      const k = clamp(1 - this.spawnTimer / 0.85, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      this.rig.scale.y = 0.01 + e * 0.99;
      this.rig.position.y = (1 - e) * -0.3;
      if (this.spawnTimer <= 0) {
        this.rig.scale.y = 1;
        this.rig.position.y = 0;
        this.status = 'RASTREANDO';
      }
      return;
    }

    const dx = player.pos.x - this.pos.x;
    const dz = player.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;

    _eye.set(this.pos.x, 1.95, this.pos.z);
    _chest.set(player.pos.x, 1.35, player.pos.z);
    const canSee = this.arena.hasLineOfSight(_eye, _chest);
    this.canSee = canSee;

    // Orientación hacia el jugador
    const targetYaw = Math.atan2(dx, dz);
    let delta = ((targetYaw - this.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.root.rotation.y += delta * Math.min(1, dt * 7);

    // Cambios de decisión
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 1.3 + Math.random() * 1.6;
      if (Math.random() < 0.55) this.strafeDir *= -1;
    }

    // Dirección deseada
    let mx = 0, mz = 0;
    if (!canSee) {
      mx = nx;
      mz = nz;
      this.lastSeen += dt;
    } else {
      this.lastSeen = 0;
      if (dist > 14) {
        mx += nx;
        mz += nz;
      } else if (dist < 7.5) {
        mx -= nx;
        mz -= nz;
      }
      const strafeWeight = dist < 5 ? 1.25 : 0.9;
      mx += -nz * this.strafeDir * strafeWeight;
      mz += nx * this.strafeDir * strafeWeight;
    }

    const mlen = Math.hypot(mx, mz);
    if (mlen > 0.01) {
      mx /= mlen;
      mz /= mlen;

      let cx = mx, cz = mz;
      let ok = false;
      for (const a of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3]) {
        const ca = Math.cos(a), sa = Math.sin(a);
        const rx = mx * ca - mz * sa;
        const rz = mx * sa + mz * ca;
        if (this.arena.isFree(this.pos.x + rx * 1.5, this.pos.z + rz * 1.5, 0.62)) {
          cx = rx; cz = rz; ok = true;
          break;
        }
      }
      if (!ok) { cx = -mx; cz = -mz; }

      const k = 1 - Math.exp(-7 * dt);
      this.vel.x += (cx * this.speed - this.vel.x) * k;
      this.vel.z += (cz * this.speed - this.vel.z) * k;
    } else {
      const k = Math.max(0, 1 - 9 * dt);
      this.vel.x *= k;
      this.vel.z *= k;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.arena.resolveCircle(this.pos, 0.5);
    this.root.position.set(this.pos.x, 0, this.pos.z);

    // Animación de caminata
    const moveSpeed = Math.hypot(this.vel.x, this.vel.z);
    const moveAmt = clamp(moveSpeed / Math.max(0.1, this.speed), 0, 1);
    this.walkPhase += dt * (3.2 + moveAmt * 6.5);
    const swing = Math.sin(this.walkPhase) * 0.55 * moveAmt;
    this.legL.hip.rotation.x = swing;
    this.legR.hip.rotation.x = -swing;
    this.legL.knee.rotation.x = Math.max(0, -Math.sin(this.walkPhase)) * 0.75 * moveAmt;
    this.legR.knee.rotation.x = Math.max(0, Math.sin(this.walkPhase)) * 0.75 * moveAmt;
    this.rig.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.045 * moveAmt;
    this.rig.rotation.z = Math.sin(this.walkPhase) * 0.018 * moveAmt;
    this.head.rotation.y = Math.sin(this.walkPhase * 0.5) * 0.05;

    // Disparo
    this._updateCombat(dt, player, dist, canSee);

    // Estado para el HUD
    if (this.telegraph > 0 || this.burstLeft > 0) this.status = 'FUEGO';
    else if (canSee) this.status = 'RASTREANDO';
    else this.status = 'REPOSICIONANDO';
  }

  _updateCombat(dt, player, dist, canSee) {
    if (this.telegraph > 0) {
      this.telegraph -= dt;
      if (!canSee) {
        this.telegraph = 0;
        this.laser.visible = false;
        this.laserDot.visible = false;
        this.shootCd = 0.5;
        return;
      }
      this._updateLaser(player);
      if (this.telegraph <= 0) {
        this.laser.visible = false;
        this.laserDot.visible = false;
        this.burstLeft = this.burstSize;
        this.burstTimer = 0;
      }
      return;
    }

    if (this.burstLeft > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this._fireOne(player);
        this.burstLeft--;
        this.burstTimer = 0.115;
        if (this.burstLeft <= 0) {
          this.shootCd = Math.max(0.72, 1.55 - this.round * 0.045) + Math.random() * 0.5;
        }
      }
      return;
    }

    this.shootCd -= dt;
    if (this.shootCd <= 0 && canSee && dist < 32) {
      this.telegraph = 0.44;
      this.laser.visible = true;
      this.laserDot.visible = true;
      this._updateLaser(player);
    }
  }

  _updateLaser(player) {
    this.getMuzzleWorld(_muzzle);
    _v.set(player.pos.x, 1.32, player.pos.z);
    _v2.subVectors(_v, _muzzle);
    const len = _v2.length();
    if (len < 0.3) return;
    _v2.divideScalar(len);

    // El haz se corta antes de llegar a la cámara para que se lea como un punto de mira
    const visualLen = Math.max(0.3, len - 1.45);
    this.laser.position.copy(_muzzle);
    this.laser.quaternion.setFromUnitVectors(_up, _v2);
    this.laser.scale.set(1, visualLen, 1);
    this.laser.material.opacity = 0.4 + Math.sin(performance.now() * 0.04) * 0.16;
    this.laserDot.position.copy(_muzzle).addScaledVector(_v2, visualLen);
  }

  _fireOne(player) {
    this.getMuzzleWorld(_muzzle);

    const chestY = 1.3;
    const target = _v.set(player.pos.x, chestY, player.pos.z);
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const playerSpeed = Math.hypot(player.vel.x, player.vel.z);
    const chance = clamp(this.accuracy - dist * 0.007 - playerSpeed * 0.012, 0.12, 0.72);
    const hit = Math.random() < chance;

    if (!hit) {
      target.x += (Math.random() - 0.5) * 2.1;
      target.y += (Math.random() - 0.5) * 1.3;
      target.z += (Math.random() - 0.5) * 2.1;
    }

    // Trazadora visual: termina antes de cruzar el plano de cámara
    _v2.subVectors(target, _muzzle);
    const shotDist = _v2.length() || 1;
    _v2.divideScalar(shotDist);
    const visualLen = Math.max(0.5, shotDist - 1.6);
    _v.copy(_muzzle).addScaledVector(_v2, visualLen);

    this.effects.tracer(_muzzle, _v, 0xff6b7a, 0.017, 0.1);
    this.effects.flash(_muzzle, 0xffb08a, 1.5, 0.09);
    this.effects.sparks(_muzzle, 0xffc46b, 4, 3.5);

    this.muzzleTimer = 0.06;
    this.muzzleGlow.material.opacity = 1;
    this.muzzleGlow.scale.setScalar(0.6 + Math.random() * 0.4);
    this.muzzleLight.intensity = 10;

    this.gun.position.z = 0.08;
    this.audio.enemyShot();

    if (hit) {
      this.onPlayerHit?.(this.damage, _muzzle);
    }
  }

  _updateCommon(dt, camera) {
    // Destello de daño
    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      const on = this.hitFlash > 0;
      for (const m of this.bodyMats) {
        m.emissive.setHex(on ? 0xb01a28 : 0x000000);
        m.emissiveIntensity = on ? 0.55 : 1;
      }
    }

    // Retroceso del arma
    this.gun.position.z += (0.14 - this.gun.position.z) * Math.min(1, dt * 12);

    // Destello de boca
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.muzzleGlow.material.opacity = Math.max(0, this.muzzleTimer / 0.06);
      this.muzzleLight.intensity = Math.max(0, (this.muzzleTimer / 0.06) * 10);
    } else {
      this.muzzleGlow.material.opacity = 0;
      this.muzzleLight.intensity = 0;
    }

    // Barra de vida
    if (this.healthBar.visible) {
      this.healthBar.position.set(this.pos.x, 2.82, this.pos.z);
      this.healthBar.quaternion.copy(camera.quaternion);
      const ratio = clamp(this.hp / this.maxHp, 0, 1);
      this.barFill.scale.x = 0.9 * ratio;
      this.barFill.position.x = -0.45 + 0.45 * ratio;
      this.barFill.material.color.setHSL(0.33 * ratio, 0.85, 0.55);
    }

    // Pulso del visor
    if (this.visorGlow) {
      const p = 0.7 + Math.sin(performance.now() * 0.006) * 0.2;
      this.visorGlow.material.opacity = p;
      this.visorGlow.scale.setScalar(0.68 + p * 0.12);
    }
  }

  _deathAnim(dt) {
    this.deathTimer += dt;
    const k = clamp(this.deathTimer / 0.9, 0, 1);
    const e = 1 - Math.pow(1 - k, 3);
    this.rig.rotation.x = -1.42 * e;
    this.rig.position.y = -0.35 * e;
    this.rig.rotation.z = 0.25 * e;
    this.laser.visible = false;
    this.laserDot.visible = false;

    if (this.deathTimer > 1.7) {
      this.root.visible = false;
      this.healthBar.visible = false;
    }
  }

  /** Reposo para la pantalla de menú. */
  idle(dt, camera) {
    this._updateCommon(dt, camera);
    if (!this.alive) return;
    this.spawnTimer = Math.max(0, this.spawnTimer - dt);
    if (this.spawnTimer > 0) {
      const k = clamp(1 - this.spawnTimer / 0.85, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      this.rig.scale.y = 0.01 + e * 0.99;
      return;
    }
    this.rig.scale.y = 1;

    const dx = camera.position.x - this.pos.x;
    const dz = camera.position.z - this.pos.z;
    this.root.rotation.y = Math.atan2(dx, dz);

    this.walkPhase += dt * 2.2;
    const s = Math.sin(this.walkPhase) * 0.08;
    this.legL.hip.rotation.x = s;
    this.legR.hip.rotation.x = -s;
    this.rig.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.02;
    this.head.rotation.y = Math.sin(this.walkPhase * 0.5) * 0.16;

    this.healthBar.position.set(this.pos.x, 2.82, this.pos.z);
    this.healthBar.quaternion.copy(camera.quaternion);
    this.status = 'EN ESPERA';
  }
}
