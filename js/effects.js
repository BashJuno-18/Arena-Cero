// Sistema de efectos visuales: trazadoras, chispas, impactos, explosiones y polvo.
import * as THREE from 'three';
import { glowTexture } from './textures.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _z = new THREE.Vector3(0, 0, 1);

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.glow = glowTexture();

    this._initTracers(40);
    this._initSparks(700);
    this._initImpacts(18);
    this._initFlashes(14);
    this._initPulses(6);
    this._initDust(240);
    this.lights = [];
  }

  /* ── Trazadoras ────────────────────────────────────────────── */
  _initTracers(n) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.tracerPool = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9ff6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.tracerPool.push({ mesh, life: 0, max: 0.08, active: false });
    }
    this.tracerCursor = 0;
  }

  tracer(from, to, color = 0x9ff6ff, thickness = 0.02, life = 0.075) {
    const t = this.tracerPool[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracerPool.length;

    _v1.subVectors(to, from);
    const len = _v1.length();
    if (len < 0.01) return;
    _v1.divideScalar(len);

    t.mesh.position.copy(from).addScaledVector(_v1, len / 2);
    t.mesh.quaternion.setFromUnitVectors(_z, _v1);
    t.mesh.scale.set(thickness, thickness, len);
    t.mesh.material.color.setHex(color);
    t.mesh.material.opacity = 0.95;
    t.mesh.visible = true;
    t.active = true;
    t.life = life;
    t.max = life;
  }

  /* ── Chispas ───────────────────────────────────────────────── */
  _initSparks(n) {
    this.sparkCount = n;
    this.sparkPos = new Float32Array(n * 3);
    this.sparkCol = new Float32Array(n * 3);
    this.sparkVel = new Float32Array(n * 3);
    this.sparkLife = new Float32Array(n);
    this.sparkMax = new Float32Array(n);
    this.sparkBase = new Float32Array(n * 3);
    this.sparkCursor = 0;

    for (let i = 0; i < n; i++) {
      this.sparkPos[i * 3 + 1] = -999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.1,
      map: this.glow,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    this.sparkPoints = new THREE.Points(geo, mat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
  }

  sparks(pos, color = 0xffc46b, count = 12, speed = 5, dir = null, gravity = 7) {
    const c = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      const i = this.sparkCursor;
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;

      const i3 = i * 3;
      this.sparkPos[i3] = pos.x;
      this.sparkPos[i3 + 1] = pos.y;
      this.sparkPos[i3 + 2] = pos.z;

      let vx = (Math.random() - 0.5) * 2;
      let vy = (Math.random() - 0.5) * 2;
      let vz = (Math.random() - 0.5) * 2;
      if (dir) {
        vx = vx * 0.7 + dir.x * 1.6;
        vy = vy * 0.7 + dir.y * 1.6;
        vz = vz * 0.7 + dir.z * 1.6;
      }
      const s = speed * (0.35 + Math.random() * 0.85);
      const l = Math.hypot(vx, vy, vz) || 1;
      this.sparkVel[i3] = (vx / l) * s;
      this.sparkVel[i3 + 1] = (vy / l) * s + Math.random() * 1.5;
      this.sparkVel[i3 + 2] = (vz / l) * s;

      const life = 0.25 + Math.random() * 0.5;
      this.sparkLife[i] = life;
      this.sparkMax[i] = life;
      this.sparkGravity = gravity;

      const tint = 0.7 + Math.random() * 0.3;
      this.sparkBase[i3] = c.r * tint;
      this.sparkBase[i3 + 1] = c.g * tint;
      this.sparkBase[i3 + 2] = c.b * tint;
      this.sparkCol[i3] = c.r * tint;
      this.sparkCol[i3 + 1] = c.g * tint;
      this.sparkCol[i3 + 2] = c.b * tint;
    }
    this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    this.sparkPoints.geometry.attributes.color.needsUpdate = true;
  }

  /* ── Impactos ──────────────────────────────────────────────── */
  _initImpacts(n) {
    this.impactPool = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.glow,
        color: 0x9ff6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.impactPool.push({ mesh, life: 0, max: 0.3, size: 1 });
    }
    this.impactCursor = 0;
  }

  impact(point, normal = null, color = 0x8ff4ff) {
    const it = this.impactPool[this.impactCursor];
    this.impactCursor = (this.impactCursor + 1) % this.impactPool.length;

    it.mesh.position.copy(point);
    if (normal) {
      _v1.copy(point).add(normal);
      it.mesh.lookAt(_v1);
    } else {
      it.mesh.quaternion.identity();
    }
    it.mesh.material.color.setHex(color);
    it.mesh.material.opacity = 0.9;
    it.mesh.scale.setScalar(0.35);
    it.mesh.visible = true;
    it.life = 0.26;
    it.max = 0.26;
    it.size = 0.9;
  }

  /* ── Destellos ─────────────────────────────────────────────── */
  _initFlashes(n) {
    this.flashPool = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glow,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      this.scene.add(sprite);
      this.flashPool.push({ sprite, life: 0, max: 0.2, size: 1 });
    }
    this.flashCursor = 0;
  }

  flash(pos, color = 0xffffff, size = 2, life = 0.18) {
    const f = this.flashPool[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.flashPool.length;
    f.sprite.position.copy(pos);
    f.sprite.material.color.setHex(color);
    f.sprite.material.opacity = 1;
    f.sprite.scale.setScalar(size);
    f.sprite.visible = true;
    f.life = life;
    f.max = life;
    f.size = size;
  }

  /* ── Ondas expansivas ──────────────────────────────────────── */
  _initPulses(n) {
    this.pulsePool = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb257,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pulsePool.push({ mesh, life: 0, max: 0.5, size: 1 });
    }
    this.pulseCursor = 0;
  }

  pulse(pos, color = 0xffb257, size = 6, life = 0.45) {
    const p = this.pulsePool[this.pulseCursor];
    this.pulseCursor = (this.pulseCursor + 1) % this.pulsePool.length;
    p.mesh.position.set(pos.x, 0.06, pos.z);
    p.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI);
    p.mesh.material.color.setHex(color);
    p.mesh.material.opacity = 0.5;
    p.mesh.scale.setScalar(0.4);
    p.mesh.visible = true;
    p.life = life;
    p.max = life;
    p.size = size;
  }

  /* ── Explosión del centinela ───────────────────────────────── */
  explosion(pos) {
    this.sparks(pos, 0xffb257, 70, 10);
    this.sparks(pos, 0xff5a4a, 50, 7);
    this.sparks(pos, 0x9ff6ff, 30, 6);
    this.flash(pos, 0xffc27a, 7, 0.4);
    this.flash(pos, 0x9ff6ff, 4, 0.25);
    this.pulse(pos, 0xffb257, 4.2, 0.5);
    this.pulse(pos, 0x54e8ff, 6.0, 0.65);

    const light = new THREE.PointLight(0xff9a4d, 1400, 26, 2);
    light.position.copy(pos);
    this.scene.add(light);
    this.lights.push({ light, life: 0.45, max: 0.45, intensity: 1400 });
  }

  /* ── Polvo ambiental ───────────────────────────────────────── */
  _initDust(n) {
    const pos = new Float32Array(n * 3);
    this.dustPhase = new Float32Array(n);
    this.dustSpeed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 38;
      pos[i * 3 + 1] = 0.4 + Math.random() * 7.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 38;
      this.dustPhase[i] = Math.random() * Math.PI * 2;
      this.dustSpeed[i] = 0.15 + Math.random() * 0.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.055,
      color: 0x8fd8e8,
      map: this.glow,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    this.dust = new THREE.Points(geo, mat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  /* ── Actualización ─────────────────────────────────────────── */
  update(dt) {
    this.time += dt;

    // Trazadoras
    for (const t of this.tracerPool) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
        continue;
      }
      t.mesh.material.opacity = (t.life / t.max) * 0.95;
    }

    // Chispas
    let sparkDirty = false;
    const g = this.sparkGravity || 7;
    for (let i = 0; i < this.sparkCount; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkLife[i] -= dt;
      const i3 = i * 3;
      if (this.sparkLife[i] <= 0) {
        this.sparkPos[i3 + 1] = -999;
        this.sparkCol[i3] = this.sparkCol[i3 + 1] = this.sparkCol[i3 + 2] = 0;
        sparkDirty = true;
        continue;
      }
      this.sparkVel[i3 + 1] -= g * dt;
      this.sparkPos[i3] += this.sparkVel[i3] * dt;
      this.sparkPos[i3 + 1] += this.sparkVel[i3 + 1] * dt;
      this.sparkPos[i3 + 2] += this.sparkVel[i3 + 2] * dt;
      if (this.sparkPos[i3 + 1] < 0.03) {
        this.sparkPos[i3 + 1] = 0.03;
        this.sparkVel[i3 + 1] *= -0.35;
      }
      const k = this.sparkLife[i] / this.sparkMax[i];
      this.sparkCol[i3] = this.sparkBase[i3] * k;
      this.sparkCol[i3 + 1] = this.sparkBase[i3 + 1] * k;
      this.sparkCol[i3 + 2] = this.sparkBase[i3 + 2] * k;
      sparkDirty = true;
    }
    if (sparkDirty) {
      this.sparkPoints.geometry.attributes.position.needsUpdate = true;
      this.sparkPoints.geometry.attributes.color.needsUpdate = true;
    }

    // Impactos
    for (const it of this.impactPool) {
      if (it.life <= 0) continue;
      it.life -= dt;
      if (it.life <= 0) { it.mesh.visible = false; continue; }
      const k = it.life / it.max;
      it.mesh.material.opacity = k * 0.9;
      it.mesh.scale.setScalar(0.35 + (1 - k) * it.size);
    }

    // Destellos
    for (const f of this.flashPool) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) { f.sprite.visible = false; continue; }
      const k = f.life / f.max;
      f.sprite.material.opacity = k;
      f.sprite.scale.setScalar(f.size * (0.6 + (1 - k) * 0.7));
    }

    // Ondas
    for (const p of this.pulsePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      const k = 1 - p.life / p.max;
      p.mesh.material.opacity = (1 - k) * 0.5;
      p.mesh.scale.setScalar(0.4 + k * p.size);
    }

    // Luces
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.light);
        l.light.dispose();
        this.lights.splice(i, 1);
      } else {
        l.light.intensity = l.intensity * (l.life / l.max);
      }
    }

    // Polvo
    if (this.dust) {
      const arr = this.dust.geometry.attributes.position.array;
      for (let i = 0; i < this.dustPhase.length; i++) {
        const i3 = i * 3;
        arr[i3 + 1] += Math.sin(this.time * this.dustSpeed[i] + this.dustPhase[i]) * dt * 0.06;
        arr[i3] += Math.cos(this.time * 0.12 + this.dustPhase[i]) * dt * 0.05;
      }
      this.dust.geometry.attributes.position.needsUpdate = true;
    }
  }
}
