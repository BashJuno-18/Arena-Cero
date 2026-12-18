// Modelo del arma en primera persona, renderizado en una escena aparte.
import * as THREE from 'three';
import { glowTexture } from './textures.js';

const _v = new THREE.Vector3();

export class Weapon {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.01, 6);
    this.scene.add(this.camera);

    this.scene.add(new THREE.AmbientLight(0xa8c8d8, 0.95));

    const key = new THREE.DirectionalLight(0xeaf8ff, 1.9);
    key.position.set(1.4, 2.2, 1.6);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x54e8ff, 0.75);
    rim.position.set(-2, 0.4, -1.4);
    this.scene.add(rim);

    const warm = new THREE.PointLight(0xffb257, 1.4, 4, 2);
    warm.position.set(0.8, -0.5, -0.2);
    this.scene.add(warm);

    this.group = new THREE.Group();
    this.camera.add(this.group);

    this.basePos = new THREE.Vector3(0.3, -0.295, -0.84);
    this.baseRot = new THREE.Euler(0.012, -0.055, 0);
    this.group.position.copy(this.basePos);
    this.group.rotation.copy(this.baseRot);
    this.group.scale.setScalar(0.56);

    this.recoil = 0;
    this.flashTimer = 0;
    this.reloadTime = 0;
    this.reloadDuration = 0;
    this.reloading = false;
    this.bob = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.visible = false;

    this._build();
  }

  _build() {
    const g = this.group;

    const metal = new THREE.MeshStandardMaterial({ color: 0x62737f, metalness: 0.45, roughness: 0.4 });
    const metalDark = new THREE.MeshStandardMaterial({ color: 0x2a363e, metalness: 0.42, roughness: 0.5 });
    const polymer = new THREE.MeshStandardMaterial({ color: 0x1b2429, metalness: 0.2, roughness: 0.72 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x39484f, metalness: 0.2, roughness: 0.68 });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x06222a,
      emissive: 0x45dcf5,
      emissiveIntensity: 1.15,
      metalness: 0.4,
      roughness: 0.4,
    });
    const accentAmber = new THREE.MeshStandardMaterial({
      color: 0x2a1a08,
      emissive: 0xffb257,
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.4,
    });

    const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };

    // Receptor y culata
    box(0.14, 0.16, 0.42, metal, 0, 0, 0);
    box(0.13, 0.05, 0.36, metalDark, 0, 0.1, -0.06);
    box(0.05, 0.026, 0.34, metalDark, 0, 0.128, -0.06);
    box(0.1, 0.13, 0.26, polymer, 0, -0.012, 0.33);
    box(0.115, 0.17, 0.045, metalDark, 0, -0.02, 0.465);
    box(0.06, 0.05, 0.18, metalDark, 0, 0.085, 0.3);

    // Guardamanos y cañón
    box(0.12, 0.11, 0.3, metalDark, 0, 0.012, -0.36);
    box(0.1, 0.045, 0.26, polymer, 0, -0.062, -0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 10), metalDark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.62);
    g.add(barrel);
    box(0.072, 0.072, 0.11, metal, 0, 0.022, -0.75);
    box(0.05, 0.05, 0.05, metalDark, 0, 0.022, -0.82);

    // Cargador y empuñadura
    box(0.075, 0.21, 0.11, polymer, 0, -0.145, 0.015, 0.16, 0, 0);
    box(0.08, 0.18, 0.09, polymer, 0, -0.135, 0.165, -0.24, 0, 0);

    // Módulo de energía (línea emisiva fina)
    box(0.072, 0.062, 0.17, metalDark, 0, 0.112, 0.19);
    box(0.077, 0.018, 0.12, accent, 0, 0.112, 0.19);
    box(0.012, 0.018, 0.26, accent, 0.073, 0.004, -0.36);
    box(0.012, 0.018, 0.26, accent, -0.073, 0.004, -0.36);
    box(0.012, 0.05, 0.016, accentAmber, 0.072, 0.0, 0.12);
    box(0.012, 0.05, 0.016, accentAmber, -0.072, 0.0, 0.12);

    // Miras
    box(0.016, 0.05, 0.016, metalDark, 0, 0.163, -0.48);
    box(0.034, 0.01, 0.01, accent, 0, 0.185, -0.48);
    box(0.045, 0.032, 0.03, metalDark, 0, 0.152, 0.08);
    box(0.018, 0.018, 0.006, accent, 0, 0.152, 0.064);

    // Guantes
    box(0.1, 0.12, 0.12, glove, 0.005, -0.185, 0.165, -0.2, 0.1, 0);
    box(0.1, 0.095, 0.14, glove, -0.005, -0.105, -0.31, 0.12, -0.05, 0);
    box(0.025, 0.04, 0.025, accent, 0.055, -0.19, 0.17);

    // Punto de salida
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0.022, -0.86);
    g.add(this.muzzle);

    // Destello de boca
    this.flashMat = new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xbcffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    this.flash = new THREE.Sprite(this.flashMat);
    this.flash.position.set(0, 0.022, -0.9);
    this.flash.scale.setScalar(0.62);
    this.flash.visible = false;
    g.add(this.flash);

    this.flashLight = new THREE.PointLight(0xaef6ff, 0, 2.4, 2);
    this.flashLight.position.set(0, 0.02, -0.8);
    g.add(this.flashLight);
  }

  setVisible(v) {
    this.visible = v;
    this.group.visible = v;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  fire() {
    this.recoil = Math.min(1.5, this.recoil + 0.55);
    this.flashTimer = 0.045;
    this.flash.visible = true;
    this.flashMat.opacity = 1;
    this.flash.material.rotation = Math.random() * Math.PI * 2;
    this.flash.scale.setScalar(0.5 + Math.random() * 0.3);
    this.flashLight.intensity = 6;
  }

  startReload(duration = 1.4) {
    this.reloading = true;
    this.reloadTime = 0;
    this.reloadDuration = duration;
  }

  endReload() {
    this.reloading = false;
    this.reloadTime = 0;
  }

  update(dt, { speed = 0, lookX = 0, lookY = 0 } = {}) {
    this.recoil = Math.max(0, this.recoil - this.recoil * 13 * dt - dt * 0.6);

    if (this.reloading) {
      this.reloadTime += dt;
      if (this.reloadTime >= this.reloadDuration) {
        this.reloading = false;
        this.reloadTime = 0;
      }
    }

    const move = Math.min(1, speed / 6.5);
    this.bob += dt * (2.4 + move * 8.5);
    this.swayX += (-lookX * 0.02 - this.swayX) * Math.min(1, dt * 9);
    this.swayY += (-lookY * 0.02 - this.swayY) * Math.min(1, dt * 9);

    const bobX = Math.sin(this.bob) * 0.01 * move;
    const bobY = Math.abs(Math.cos(this.bob)) * 0.008 * move;

    const rp = this.reloading ? this.reloadTime / this.reloadDuration : 0;
    const rw = Math.sin(Math.min(1, rp) * Math.PI);

    this.group.position.set(
      this.basePos.x + bobX + this.swayX,
      this.basePos.y + bobY + this.swayY - rw * 0.13,
      this.basePos.z + this.recoil * 0.06
    );
    this.group.rotation.set(
      this.baseRot.x + this.recoil * 0.2 - rw * 0.85,
      this.baseRot.y + this.swayX * 0.6 + rw * 0.22,
      this.baseRot.z - this.recoil * 0.045 + rw * 0.42
    );

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flash.visible = false;
        this.flashMat.opacity = 0;
        this.flashLight.intensity = 0;
      } else {
        this.flashLight.intensity = 6 * (this.flashTimer / 0.045);
      }
    }
  }

  /** Posición del cañón en coordenadas de mundo de la escena principal. */
  getMuzzleWorld(camera, target = new THREE.Vector3()) {
    this.muzzle.getWorldPosition(_v);
    return target.copy(_v).applyQuaternion(camera.quaternion).add(camera.position);
  }

  render(renderer) {
    if (!this.visible) return;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
