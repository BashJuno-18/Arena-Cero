// Capa de interfaz: barras, munición, avisos, daño y pantallas.
const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.hud = $('hud');
    this.hpBar = $('hp-bar');
    this.hpValue = $('hp-value');
    this.vitals = this.hpBar.closest('.vitals');

    this.enemyPanel = $('enemy-panel');
    this.enemyBar = $('enemy-bar');
    this.enemyHp = $('enemy-hp-value');
    this.enemyState = $('enemy-state');

    this.roundValue = $('round-value');
    this.scoreValue = $('score-value');

    this.ammoValue = $('ammo-value');
    this.ammoHint = $('ammo-hint');
    this.reloadFill = $('reload-fill');

    this.crosshair = $('crosshair');
    this.hitmarkerEl = $('hitmarker');
    this.damageFlash = $('damage-flash');
    this.damageDir = $('damage-dir');
    this.announceEl = $('announce');

    this.menu = $('menu');
    this.pause = $('pause');
    this.over = $('over');
    this.bestValue = $('best-value');

    this.announceTimer = 0;
    this._cache = { hp: null, enemy: null, ammo: null, round: null, score: null, locked: null, spread: null, reload: null };
  }

  showHud(show) {
    this.hud.classList.toggle('hidden', !show);
  }

  setHealth(hp, max) {
    const ratio = Math.max(0, Math.min(1, hp / max));
    const shown = Math.max(0, Math.ceil(hp));
    const key = `${shown}|${ratio.toFixed(3)}`;
    if (this._cache.hp === key) return;
    this._cache.hp = key;
    this.hpBar.style.width = `${(ratio * 100).toFixed(1)}%`;
    this.hpValue.textContent = shown;
    this.vitals.classList.toggle('low', ratio <= 0.34);
  }

  setEnemy(hp, max, visible, status = '') {
    const key = `${visible}|${Math.ceil(hp)}|${max}|${status}`;
    if (this._cache.enemy === key) return;
    this._cache.enemy = key;
    this.enemyPanel.classList.toggle('hidden', !visible);
    if (!visible) return;
    const ratio = Math.max(0, Math.min(1, hp / max));
    this.enemyBar.style.width = `${(ratio * 100).toFixed(1)}%`;
    this.enemyHp.textContent = Math.max(0, Math.ceil(hp));
    if (status) this.enemyState.textContent = status;
  }

  setRound(n) {
    if (this._cache.round === n) return;
    this._cache.round = n;
    this.roundValue.textContent = String(n).padStart(2, '0');
  }

  setScore(n) {
    if (this._cache.score === n) return;
    this._cache.score = n;
    this.scoreValue.textContent = String(n).padStart(5, '0');
  }

  setAmmo(ammo, mag, reloading = false) {
    const key = `${ammo}|${mag}|${reloading}`;
    if (this._cache.ammo === key) return;
    this._cache.ammo = key;
    this.ammoValue.textContent = ammo;
    this.ammoValue.classList.toggle('low', !reloading && ammo > 0 && ammo <= 8);
    this.ammoValue.classList.toggle('empty', ammo === 0 && !reloading);
    this.ammoHint.classList.toggle('reloading', reloading);
    if (reloading) {
      this.ammoHint.textContent = 'RECARGANDO';
    } else if (ammo === 0) {
      this.ammoHint.textContent = 'SIN MUNICIÓN · PULSA R';
    } else {
      this.ammoHint.textContent = 'ESPACIO — FUEGO';
    }
  }

  setReloadProgress(p) {
    const v = Math.round(Math.max(0, Math.min(1, p)) * 200) / 2;
    if (this._cache.reload === v) return;
    this._cache.reload = v;
    this.reloadFill.style.width = `${v}%`;
  }

  setLocked(locked) {
    if (this._cache.locked === locked) return;
    this._cache.locked = locked;
    this.crosshair.classList.toggle('locked', locked);
  }

  setSpread(px) {
    const v = Math.round(px * 2) / 2;
    if (this._cache.spread === v) return;
    this._cache.spread = v;
    this.crosshair.style.setProperty('--spread', `${v}px`);
  }

  hitmarker(headshot = false) {
    const el = this.hitmarkerEl;
    el.classList.remove('show', 'head');
    void el.offsetWidth;
    if (headshot) el.classList.add('head');
    el.classList.add('show');
  }

  damage(angleRad = 0) {
    const flash = this.damageFlash;
    flash.classList.remove('active');
    void flash.offsetWidth;
    flash.classList.add('active');

    const dir = this.damageDir;
    dir.style.transform = `rotate(${angleRad}rad)`;
    dir.classList.remove('active');
    void dir.offsetWidth;
    dir.classList.add('active');
  }

  announce(text, kind = 'info', duration = 1800) {
    const el = this.announceEl;
    clearTimeout(this.announceTimer);
    el.className = 'announce';
    void el.offsetWidth;
    el.textContent = text;
    if (kind !== 'info') el.classList.add(kind);
    el.classList.add('show');
    this.announceTimer = setTimeout(() => {
      el.classList.remove('show');
    }, duration);
  }

  setBest(n) {
    this.bestValue.textContent = String(n).padStart(5, '0');
  }

  showMenu(show) {
    this.menu.classList.toggle('hidden', !show);
  }

  showPause(show) {
    this.pause.classList.toggle('hidden', !show);
  }

  showGameOver(show) {
    this.over.classList.toggle('hidden', !show);
  }

  setGameOverStats({ round, kills, score, best, isRecord }) {
    $('over-round').textContent = String(round).padStart(2, '0');
    $('over-kills').textContent = String(kills);
    $('over-score').textContent = String(score);
    const bestEl = $('over-best');
    bestEl.textContent = isRecord ? '¡NUEVO RÉCORD PERSONAL!' : `RÉCORD PERSONAL · ${String(best).padStart(5, '0')}`;
    bestEl.classList.toggle('new', isRecord);
  }
}
