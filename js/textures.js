// Texturas procedurales: todo se genera en canvas, sin recursos externos.
import * as THREE from 'three';

function makeCanvas(size, h = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  return [c, c.getContext('2d')];
}

function rnd(a, b) { return a + Math.random() * (b - a); }

function finish(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* Suelo: placas metálicas oscuras con juntas, tornillos y arañazos. */
export function floorTexture() {
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#0a1116';
  g.fillRect(0, 0, S, S);

  const cell = 64;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const v = Math.random();
      const shade = 13 + Math.floor(v * 10);
      g.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 9})`;
      g.fillRect(x + 1, y + 1, cell - 2, cell - 2);

      // Bisel superior
      g.strokeStyle = 'rgba(150, 220, 235, 0.055)';
      g.lineWidth = 1;
      g.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);

      // Tornillos
      g.fillStyle = 'rgba(120, 160, 170, 0.22)';
      for (const [bx, by] of [[x + 7, y + 7], [x + cell - 7, y + 7], [x + 7, y + cell - 7], [x + cell - 7, y + cell - 7]]) {
        g.beginPath();
        g.arc(bx, by, 1.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // Juntas
  g.strokeStyle = 'rgba(2, 5, 7, 0.9)';
  g.lineWidth = 2;
  for (let i = 0; i <= S; i += cell) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }

  // Desgaste y manchas
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${Math.random() > 0.7 ? '120, 220, 235' : '190, 210, 215'}, ${rnd(0.015, 0.05)})`;
    g.lineWidth = rnd(0.5, 1.6);
    const x = rnd(0, S), y = rnd(0, S);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd(-40, 40), y + rnd(-8, 8));
    g.stroke();
  }
  for (let i = 0; i < 24; i++) {
    g.fillStyle = `rgba(20, 90, 105, ${rnd(0.02, 0.06)})`;
    g.beginPath();
    g.ellipse(rnd(0, S), rnd(0, S), rnd(10, 46), rnd(6, 24), rnd(0, 3), 0, Math.PI * 2);
    g.fill();
  }

  return finish(c, 9, 9);
}

/* Paredes: paneles verticales con rejillas de ventilación. */
export function wallTexture() {
  const S = 512;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#0a1116';
  g.fillRect(0, 0, S, S);

  const pw = 128;
  for (let x = 0; x < S; x += pw) {
    const shade = 15 + Math.floor(Math.random() * 8);
    const grad = g.createLinearGradient(x, 0, x + pw, 0);
    grad.addColorStop(0, `rgb(${shade - 4}, ${shade + 2}, ${shade + 5})`);
    grad.addColorStop(0.5, `rgb(${shade + 3}, ${shade + 9}, ${shade + 12})`);
    grad.addColorStop(1, `rgb(${shade - 4}, ${shade + 2}, ${shade + 5})`);
    g.fillStyle = grad;
    g.fillRect(x + 2, 0, pw - 4, S);

    // Remaches verticales
    g.fillStyle = 'rgba(140, 185, 195, 0.15)';
    for (let y = 24; y < S; y += 48) {
      g.beginPath(); g.arc(x + 12, y, 1.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + pw - 12, y, 1.6, 0, Math.PI * 2); g.fill();
    }

    // Rejillas
    if (Math.random() > 0.45) {
      const ry = Math.floor(rnd(60, 380));
      g.fillStyle = 'rgba(2, 6, 8, 0.85)';
      g.fillRect(x + 28, ry, pw - 56, 44);
      g.strokeStyle = 'rgba(100, 150, 165, 0.18)';
      g.lineWidth = 1;
      for (let k = 6; k < 44; k += 6) {
        g.beginPath(); g.moveTo(x + 32, ry + k); g.lineTo(x + pw - 32, ry + k); g.stroke();
      }
    }
  }

  // Junta horizontal y banda de suciedad
  g.fillStyle = 'rgba(2, 5, 7, 0.8)';
  g.fillRect(0, 0, S, 3);
  g.fillRect(0, S - 3, S, 3);
  g.fillStyle = 'rgba(2, 5, 7, 0.55)';
  g.fillRect(0, S * 0.62, S, 2);

  const dirt = g.createLinearGradient(0, S * 0.6, 0, S);
  dirt.addColorStop(0, 'rgba(0, 0, 0, 0)');
  dirt.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  g.fillStyle = dirt;
  g.fillRect(0, S * 0.6, S, S * 0.4);

  return finish(c, 5, 1.6);
}

/* Cajas de suministros con aspa de refuerzo y texto. */
export function crateTexture() {
  const S = 256;
  const [c, g] = makeCanvas(S);
  g.fillStyle = '#141d22';
  g.fillRect(0, 0, S, S);

  // Marco
  g.fillStyle = '#1d2a31';
  g.fillRect(0, 0, S, 22);
  g.fillRect(0, S - 22, S, 22);
  g.fillRect(0, 0, 22, S);
  g.fillRect(S - 22, 0, 22, S);

  // Aspa
  g.strokeStyle = 'rgba(120, 160, 170, 0.22)';
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(22, 22); g.lineTo(S - 22, S - 22); g.stroke();
  g.beginPath(); g.moveTo(S - 22, 22); g.lineTo(22, S - 22); g.stroke();

  // Franja de peligro
  g.save();
  g.beginPath();
  g.rect(26, S - 58, S - 52, 24);
  g.clip();
  for (let x = -40; x < S + 40; x += 24) {
    g.fillStyle = '#e8a24a';
    g.beginPath();
    g.moveTo(x, S - 34);
    g.lineTo(x + 12, S - 58);
    g.lineTo(x + 24, S - 58);
    g.lineTo(x + 12, S - 34);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Tornillos
  g.fillStyle = 'rgba(150, 190, 200, 0.28)';
  for (const [x, y] of [[32, 32], [S - 32, 32], [32, S - 32], [S - 32, S - 32]]) {
    g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
  }

  // Etiqueta
  g.fillStyle = 'rgba(84, 232, 255, 0.55)';
  g.font = '700 30px monospace';
  g.textAlign = 'center';
  g.fillText('C-07', S / 2, S / 2 + 10);
  g.font = '600 11px monospace';
  g.fillStyle = 'rgba(150, 220, 235, 0.3)';
  g.fillText('SUMINISTROS', S / 2, S / 2 + 30);

  // Desgaste
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(0, 0, 0, ${rnd(0.05, 0.2)})`;
    g.lineWidth = rnd(0.5, 2);
    const x = rnd(0, S), y = rnd(0, S);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-16, 16), y + rnd(-3, 3)); g.stroke();
  }

  return finish(c, 1, 1);
}

/* Franjas de peligro para barreras. */
export function hazardTexture() {
  const S = 256;
  const [c, g] = makeCanvas(S, 128);
  g.fillStyle = '#11171a';
  g.fillRect(0, 0, S, 128);
  for (let x = -128; x < S + 128; x += 56) {
    g.fillStyle = '#c98b3d';
    g.beginPath();
    g.moveTo(x, 128);
    g.lineTo(x + 28, 0);
    g.lineTo(x + 56, 0);
    g.lineTo(x + 28, 128);
    g.closePath();
    g.fill();
  }
  // Oscurecer y ensuciar
  g.fillStyle = 'rgba(3, 7, 9, 0.38)';
  g.fillRect(0, 0, S, 128);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(0, 0, 0, ${rnd(0.05, 0.25)})`;
    g.fillRect(rnd(0, S), rnd(0, 128), rnd(2, 14), rnd(1, 4));
  }
  return finish(c, 2, 1);
}

/* Halo radial para destellos, chispas y láseres. */
export function glowTexture() {
  const S = 128;
  const [c, g] = makeCanvas(S);
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.32)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* Calcomanía circular del suelo. */
export function decalTexture() {
  const S = 1024;
  const [c, g] = makeCanvas(S);
  const cx = S / 2, cy = S / 2;

  g.strokeStyle = 'rgba(84, 232, 255, 0.55)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, 420, 0, Math.PI * 2); g.stroke();

  g.strokeStyle = 'rgba(84, 232, 255, 0.22)';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, 388, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, 250, 0, Math.PI * 2); g.stroke();

  // Marcas radiales
  g.strokeStyle = 'rgba(84, 232, 255, 0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r1 = i % 4 === 0 ? 396 : 408;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420);
    g.stroke();
  }

  // Cuadrantes
  g.strokeStyle = 'rgba(255, 178, 87, 0.35)';
  g.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2 + 0.12;
    g.beginPath();
    g.arc(cx, cy, 330, a0, a0 + 0.5);
    g.stroke();
  }

  g.fillStyle = 'rgba(84, 232, 255, 0.4)';
  g.font = '700 58px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('A R E N A', cx, cy - 34);
  g.fillStyle = 'rgba(255, 178, 87, 0.5)';
  g.font = '700 46px monospace';
  g.fillText('C E R O', cx, cy + 30);
  g.fillStyle = 'rgba(84, 232, 255, 0.28)';
  g.font = '600 20px monospace';
  g.fillText('SECTOR 07 // PROTOCOLO DE COMBATE', cx, cy + 92);

  return finish(c, 1, 1);
}

/* Rótulo emisivo para paneles de pared. */
export function signTexture(text, color = '#54e8ff') {
  const [c, g] = makeCanvas(512, 128);
  g.fillStyle = 'rgba(3, 8, 11, 0.92)';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.strokeRect(6, 6, 500, 116);
  g.fillStyle = color;
  g.font = '700 44px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
