// Reedbed Hollow, drawn from above: boardwalks and mossy islands over dark water, built from the
// pond's own painted art and lit by the same sky. Rules live in exploration.js; this file only shows them.
import { HOLLOW, FOG, NET, isHollowWalkable, moveHollowPlayer, nearbyHollowDiscovery, routeTo, clearMist, explored, netFish, swingNet, segmentDistance } from './exploration.js';
import { BAITS, GOOPS } from './game.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function seeded(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PLANT = { sugar: '#ff8fc8', mud: '#c79a63', ember: '#ff8a3a', frost: '#a6ecff', glow: '#7dffce' };
const SQ = 0.78; // how flat a circle looks from this height

export class HollowView {
  constructor({ el, game, scene, sfx, onExit, onNote, onWalk }) {
    Object.assign(this, { game, scene, sfx, onExit, onNote, onWalk });
    this.active = false; this.t = 0; this.stick = { x: 0, y: 0 }; this.keys = new Set(); this.route = [];
    this.face = 1; this.up = false; this.step = 0; this.trail = []; this.fx = []; this.net = null; this.cam = null; this.look = { x: 0, y: 0 };
    const o = this.root = document.createElement('div');
    o.id = 'hollowOverlay'; o.hidden = true;
    o.innerHTML = `<canvas tabindex="0" aria-label="Reedbed Hollow. Drag or use the arrow keys to walk, tap to go somewhere, press E to look."></canvas>
      <button type="button" class="hl-exit" data-hl="exit">↩ POND</button>
      <div class="hl-head"><b>REEDBED HOLLOW</b><div class="hl-chips"><span id="hollowCount" title="Places noted"></span><span id="hollowKeeps" title="Nell’s lost things"></span><span id="hollowMist" title="Marsh explored"></span></div></div>
      <div class="hl-note" id="hollowNote" role="status" aria-live="polite" hidden></div>
      <button type="button" class="hl-act slime-btn" id="hollowInteract" data-hl="act" hidden></button>`;
    el.appendChild(o);
    this.canvas = o.querySelector('canvas'); this.g = this.canvas.getContext('2d');
    o.querySelector('[data-hl=exit]').addEventListener('click', () => this.leave());
    o.querySelector('[data-hl=act]').addEventListener('click', () => this.act());
    o.querySelector('#hollowNote').addEventListener('click', () => this.say(''));
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'touchstart']) o.addEventListener(type, (e) => e.stopPropagation());
    this.canvas.addEventListener('pointerdown', (e) => { this.sfx.unlock(); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: false }; this.canvas.setPointerCapture?.(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y, len = Math.hypot(dx, dy);
      if (len > 12) d.moved = true;
      if (d.moved && !this.net) { this.route = []; const k = Math.min(1, len / 55) / (len || 1); this.stick = { x: dx * k, y: dy * k }; d.px = e.clientX; d.py = e.clientY; }
    });
    const end = (e) => {
      const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null; this.stick = { x: 0, y: 0 };
      if (e.type === 'pointerup' && !d.moved && performance.now() - d.at < 450) this.tap(e.clientX, e.clientY);
    };
    this.canvas.addEventListener('pointerup', end); this.canvas.addEventListener('pointercancel', end);
  }

  get save() { return this.game.state.hollow; }

  enter() {
    if (!this.art) this.build();
    this.game.hollowDay();
    this.pos = { ...this.save.position }; this.seen = new Set(this.save.seen);
    this.mist = Float32Array.from({ length: FOG.cols * FOG.rows }, (_, k) => (this.seen.has(k) ? 0 : 1));
    clearMist(this.seen, this.pos.x, this.pos.y);
    this.active = true; this.root.hidden = false; this.cam = null; this.route = []; this.net = null; this.stick = { x: 0, y: 0 }; this.keys.clear(); this.trail = [];
    this.counts(); this.resize();
    this.say(this.save.seen.length ? '' : 'The mist is thick back here. Drag to walk, or tap where you want to go.');
    this.canvas.focus({ preventScroll: true });
    this.root.closest('.stage, .view')?.classList.add('in-hollow');
  }

  leave() {
    if (!this.active) return;
    this.store(); this.active = false; this.root.hidden = true; this.net = null; this.root.closest('.in-hollow')?.classList.remove('in-hollow'); this.onExit();
  }

  store() {
    this.save.position = { x: Math.round(this.pos.x), y: Math.round(this.pos.y) }; this.save.seen = [...this.seen];
    this.game.saveStore.save(this.game.state); this.stored = { ...this.pos };
  }

  counts() {
    const q = (id, text) => { const n = this.root.querySelector(id); if (n.textContent !== text) n.textContent = text; };
    q('#hollowCount', `🔎 ${this.save.discovered.length}/${HOLLOW.discoveries.length}`);
    q('#hollowKeeps', `🎁 ${this.save.keepsakes.length}/${HOLLOW.keepsakes.length}`);
    q('#hollowMist', `🗺️ ${Math.round(explored(this.seen) * 100)}%`);
  }

  say(text, title = '') {
    const n = this.root.querySelector('#hollowNote'); clearTimeout(this.quiet);
    n.hidden = !text; n.innerHTML = ''; if (!text) return;
    if (title) { const b = document.createElement('b'); b.textContent = title; n.append(b); }
    n.append(text); this.quiet = setTimeout(() => { n.hidden = true; }, 3500 + text.length * 45);
  }

  // ---------- input ----------
  key(e, down) {
    const dir = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code];
    if (dir) { if (down) { this.keys.add(dir); this.route = []; } else this.keys.delete(dir); e.preventDefault(); return; }
    if (!down || e.repeat || e.target.closest?.('button')) return;
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) { this.act(); e.preventDefault(); } else if (e.code === 'Escape') { if (this.net) this.net = null; else this.leave(); e.preventDefault(); }
  }

  tap(cx, cy) {
    if (this.net) { this.act(); return; }
    const r = this.canvas.getBoundingClientRect(), p = { x: this.cam.x + (cx - r.left - r.width / 2) / this.zoom, y: this.cam.y + (cy - r.top - r.height / 2) / this.zoom };
    if (this.prompt && Math.hypot(p.x - this.pos.x, p.y - this.pos.y) < 45) { this.act(); return; }
    this.route = routeTo(this.pos, p); if (this.route.length) this.ping = { ...this.route.at(-1), t: 0 };
  }

  /** The one thing the button does right now. */
  findPrompt() {
    const p = this.pos, near = (x, y, r) => Math.hypot(p.x - x, p.y - y) < r;
    if (this.game.phase === 'caught' || this.net?.done) return null;
    if (this.net) return { kind: 'swing', label: 'SCOOP!' } ;
    const keep = HOLLOW.keepsakes.find((k) => !this.save.keepsakes.includes(k.id) && near(k.x, k.y, 62)); if (keep) return { kind: 'keep', item: keep, label: '✨ PICK UP' };
    const pool = HOLLOW.pools.find((w) => near(...w.stand, 85)); if (pool) return this.game.canNet(pool.id) ? { kind: 'net', item: pool, label: 'HAND NET' } : { kind: 'rest', item: pool, label: '🌙 RESTING' };
    const d = nearbyHollowDiscovery(p); if (d) return { kind: 'note', item: d, label: this.save.discovered.includes(d.id) ? '📖 READ' : '🔎 LOOK' };
    return near(HOLLOW.start.x, HOLLOW.start.y, 60) ? { kind: 'exit', label: '↩ TO THE POND' } : null;
  }

  act() {
    const p = this.prompt; if (!p) return;
    this.route = []; this.sfx.unlock();
    if (p.kind === 'exit') this.leave();
    else if (p.kind === 'note') {
      const fresh = !this.save.discovered.includes(p.item.id);
      if (fresh) { this.save.discovered.push(p.item.id); this.game.recordExplorationNote(p.item); this.onNote(); this.sfx.discover(); this.burst(p.item.x, p.item.y - 40, '#fff27a', 16); if (p.item.id === 'lookout') this.lookOut(); this.store(); this.counts(); } else this.sfx.note();
      this.say(p.item.note, p.item.title);
    } else if (p.kind === 'keep') {
      const got = this.game.findKeepsake(p.item.id); if (!got) return;
      this.sfx.secret(); this.burst(p.item.x, p.item.y, '#ffe9a8', 26); this.counts();
      this.say(got.all ? `${p.item.note} That’s all of them. Her paint, “Gloopy Gale”, is yours, and 400 Essence.` : p.item.note, p.item.name);
    } else if (p.kind === 'rest') this.say('Leave them be for today. They’ll be back tomorrow.', p.item.name);
    else if (p.kind === 'net') {
      const n = this.game.startNetting(p.item.id); if (!n) return;
      this.net = Object.assign(n, { w: p.item, end: 0, swing: 0 }); this.sfx.note(); this.say('Scoop when a shadow crosses the ring.');
    } else if (p.kind === 'swing') this.swing();
  }

  /** From the Lookout you can see where everything lies. */
  lookOut() { for (const [x, y] of HOLLOW.islands) clearMist(this.seen, x, y, 150); }

  swing() {
    const n = this.net, r = swingNet(n); if (!r) return;
    n.swing = 1; this.sfx.splash(!!r.hit); const nx = n.w.x + NET.x * n.w.rx, ny = n.w.y - n.w.ry * NET.y * n.flip;
    this.burst(nx, ny, '#dffbff', r.hit ? 26 : 12);
    if (r.hit) { n.end = 0.7; n.win = r; this.say(''); } else if (n.done) { n.end = 1; this.say('Gone! They’ll be back tomorrow.', n.w.name); } else this.say('Missed. One more try.');
  }

  burst(x, y, color, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, t: 0, max: 0.6 + Math.random() * 0.6, color, r: 2 + Math.random() * 3 }); } }

  // ---------- each frame ----------
  update(dt) {
    if (!this.active) return;
    this.t += dt; dt = Math.min(dt, 0.05);
    if (this.net) this.updateNet(dt); else this.walk(dt);
    // Mist rolls back where you have been.
    if (clearMist(this.seen, this.pos.x, this.pos.y)) this.counts();
    for (const k of this.seen) if (this.mist[k] > 0) this.mist[k] = Math.max(0, this.mist[k] - dt * 0.9);
    for (const i of this.game.hollowPlants()) {
      const [x, y, bait] = HOLLOW.forage[i];
      if (Math.hypot(this.pos.x - x, this.pos.y - y) < 46 && this.game.pickPlant(i)) { this.sfx.coin(); this.burst(x, y - 14, PLANT[bait], 14); this.fx.push({ x, y: y - 40, vx: 0, vy: -34, t: 0, max: 1.3, text: `+1 ${BAITS[bait].icon} ${BAITS[bait].name}`, color: '#fff' }); }
    }
    if (!this.stored || Math.hypot(this.pos.x - this.stored.x, this.pos.y - this.stored.y) > 260) this.store();
    this.prompt = this.findPrompt();
    const b = this.root.querySelector('#hollowInteract'); b.hidden = !this.prompt; if (this.prompt && b.textContent !== this.prompt.label) b.textContent = this.prompt.label;
    this.draw(dt);
  }

  walk(dt) {
    let v = { x: (this.keys.has('r') ? 1 : 0) - (this.keys.has('l') ? 1 : 0), y: (this.keys.has('d') ? 1 : 0) - (this.keys.has('u') ? 1 : 0) };
    if (!v.x && !v.y) v = this.stick;
    if (!v.x && !v.y && this.route.length) {
      const w = this.route[0], d = Math.hypot(w.x - this.pos.x, w.y - this.pos.y);
      if (d < 9) this.route.shift(); else v = { x: (w.x - this.pos.x) / d, y: (w.y - this.pos.y) / d };
    }
    const was = this.pos; this.pos = moveHollowPlayer(this.pos, v, dt); this.moving = this.pos.moving;
    if (this.route.length && !this.moving && (v.x || v.y)) this.route = [];
    if (!this.moving) return;
    this.onWalk(); // walking on lets a netted Goop go
    const dx = this.pos.x - was.x, dy = this.pos.y - was.y; if (Math.abs(dx) > Math.abs(dy) * 0.35) this.face = Math.sign(dx) || this.face; this.up = dy < -Math.abs(dx) * 0.8;
    const before = this.step; this.step += Math.hypot(dx, dy) / 34; if (Math.floor(before) !== Math.floor(this.step)) this.sfx.step();
    this.trail.push({ x: this.pos.x, y: this.pos.y, f: this.face }); if (this.trail.length > 60) this.trail.shift();
  }

  updateNet(dt) {
    const n = this.net; n.t += dt; n.swing = Math.max(0, n.swing - dt * 2.6);
    if (!n.done) return;
    n.end -= dt; if (n.end > 0) return;
    this.net = null; if (n.win) this.game.netCatch(n.win.hit, n.win.score);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w > 0 && (this.canvas.width !== w || this.canvas.height !== h)) { this.canvas.width = w; this.canvas.height = h; this.shade = canvas(w / 6, h / 6); }
    this.cw = r.width; this.ch = r.height; this.dpr = dpr;
  }

  // ---------- building the marsh (once) ----------
  build() {
    const a = this.scene.a, rnd = seeded(77);
    /** Cut a piece out of a painting and feather its edges so it can stand alone. */
    const cut = (img, fx, fy, fw, fh, h, { l = 0.1, r = 0.1, t = 0.04, b = 0.12 } = {}) => {
      if (!img) return canvas(1, 1);
      const sw = img.width * fw, sh = img.height * fh, c = canvas(h * sw / sh, h), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(img, img.width * fx, img.height * fy, sw, sh, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in';
      for (const [x0, y0, x1, y1, p0, p1] of [[0, 0, c.width, 0, l, r], [0, 0, 0, c.height, t, b]]) { const m = g.createLinearGradient(x0, y0, x1, y1); m.addColorStop(0, p0 ? '#0000' : '#000'); m.addColorStop(Math.max(0.001, p0), '#000'); m.addColorStop(1 - Math.max(0.001, p1), '#000'); m.addColorStop(1, p1 ? '#0000' : '#000'); g.fillStyle = m; g.fillRect(0, 0, c.width, c.height); }
      return c;
    };
    this.art = {
      reedA: cut(a.reedsL, 0, 0, 0.42, 0.72, 235, { l: 0.02, r: 0.3, b: 0.16 }), reedB: cut(a.reedsR, 0.6, 0, 0.4, 0.84, 235, { l: 0.3, r: 0.02, b: 0.16 }),
      grass: cut(a.reedsL, 0.36, 0.52, 0.42, 0.44, 95, { l: 0.2, r: 0.2, t: 0.16, b: 0.14 }), lotus: cut(a.reedsR, 0.42, 0.68, 0.32, 0.32, 78, { l: 0.18, r: 0.2, t: 0.2, b: 0.06 }),
      rockA: cut(a.boulderA, 0, 0, 1, 1, 150, { l: 0.05, r: 0.05, b: 0.05 }), rockB: cut(a.boulderB, 0, 0, 1, 1, 160, { l: 0.05, r: 0.05, b: 0.05 }),
      shroomA: cut(a.frameL, 0.02, 0.62, 0.42, 0.34, 130, { l: 0.06, r: 0.24, t: 0.14, b: 0.12 }), shroomB: cut(a.frameR, 0.6, 0.62, 0.4, 0.36, 135, { l: 0.24, r: 0.04, t: 0.14, b: 0.12 }),
      lamp: cut(a.dock, 0.17, 0, 0.19, 0.55, 185, { l: 0.12, r: 0.06, t: 0, b: 0.14 }), padA: a.lilyA, padB: a.lilyB,
    };
    this.glowDot = canvas(128, 128); { const g = this.glowDot.getContext('2d'), m = g.createRadialGradient(64, 64, 0, 64, 64, 64); m.addColorStop(0, '#ffff'); m.addColorStop(0.35, 'rgba(255,255,255,.45)'); m.addColorStop(1, '#fff0'); g.fillStyle = m; g.fillRect(0, 0, 128, 128); }
    this.tints = new Map();
    this.paintGround(rnd); this.plantSprites(rnd);
    this.fog = canvas(FOG.cols + 2, FOG.rows + 2);
    this.flies = Array.from({ length: 70 }, () => ({ x: rnd() * HOLLOW.width, y: rnd() * HOLLOW.height, p: rnd() * TAU, s: 0.4 + rnd() }));
    this.wisps = Array.from({ length: 16 }, () => ({ x: rnd() * HOLLOW.width, y: rnd() * HOLLOW.height, r: 200 + rnd() * 260, v: 6 + rnd() * 12 }));
    this.glints = []; while (this.glints.length < 260) { const x = rnd() * HOLLOW.width, y = rnd() * HOLLOW.height; if (!this.solid(x, y, 20)) this.glints.push({ x, y, p: rnd() * TAU, w: 14 + rnd() * 34 }); }
  }

  solid(x, y, extra = 0) { return isHollowWalkable(x, y, HOLLOW.corridor) || HOLLOW.islands.some(([ix, iy, r]) => Math.hypot(x - ix, (y - iy) / SQ) < r + 16 + extra) || HOLLOW.paths.some((p) => p.slice(1).some((b, i) => segmentDistance(x, y, p[i], b) < HOLLOW.corridor + extra)); }
  pooled(x, y, k = 1.12) { return HOLLOW.pools.some((w) => Math.hypot((x - w.x) / (w.rx * k), (y - w.y) / (w.ry * k)) < 1); }

  paintGround(rnd) {
    const G = this.ground = canvas(HOLLOW.width, HOLLOW.height), g = G.getContext('2d'), water = this.scene.a.water;
    g.fillStyle = '#0b3338'; g.fillRect(0, 0, G.width, G.height);
    if (water) for (let y = 0, j = 0; y < G.height; y += 560, j++) for (let x = 0, i = 0; x < G.width; x += 1222, i++) { g.save(); g.translate(x + (i % 2 ? 1222 : 0), y + (j % 2 ? 560 : 0)); g.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1); g.drawImage(water, 0, water.height * 0.2, water.width, water.height * 0.8, 0, 0, 1223, 561); g.restore(); }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#6f9d86'; g.fillRect(0, 0, G.width, G.height); g.globalCompositeOperation = 'source-over';
    // Murk and weed under the surface.
    for (let i = 0; i < 420; i++) { const x = rnd() * G.width, y = rnd() * G.height, r = 40 + rnd() * 130; const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, rnd() < 0.5 ? 'rgba(20,62,40,.34)' : 'rgba(3,22,26,.34)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.save(); g.translate(0, y * (1 - SQ)); g.scale(1, SQ); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
    for (const w of HOLLOW.pools) this.paintPool(g, w, rnd);
    for (const isle of HOLLOW.islands) this.paintIsland(g, isle, rnd);
    for (const p of HOLLOW.paths) this.paintBoards(g, p, rnd);
  }

  paintPool(g, w, rnd) {
    g.save(); g.translate(w.x, w.y); g.scale(1, w.ry / w.rx);
    const m = g.createRadialGradient(0, 0, w.rx * 0.1, 0, 0, w.rx * 1.25), c = w.night ? ['rgba(150,170,255,.75)', 'rgba(60,80,190,.5)'] : ['rgba(120,255,226,.62)', 'rgba(20,140,140,.5)'];
    m.addColorStop(0, c[0]); m.addColorStop(0.6, c[1]); m.addColorStop(1, 'rgba(0,30,40,0)'); g.fillStyle = m; g.beginPath(); g.arc(0, 0, w.rx * 1.25, 0, TAU); g.fill(); g.restore();
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rnd() * 0.12, x = w.x + Math.cos(a) * w.rx * 1.12, y = w.y + Math.sin(a) * w.ry * 1.14; if (!this.solid(x, y, -8)) this.stone(g, x, y, 11 + rnd() * 13, rnd); }
  }

  stone(g, x, y, r, rnd) {
    g.fillStyle = 'rgba(0,12,14,.5)'; g.beginPath(); g.ellipse(x + 2, y + r * 0.45, r * 1.1, r * 0.55, 0, 0, TAU); g.fill();
    const m = g.createLinearGradient(x, y - r, x, y + r); m.addColorStop(0, '#8b9c8a'); m.addColorStop(0.5, '#4d5f57'); m.addColorStop(1, '#22332f'); g.fillStyle = m; g.beginPath(); g.ellipse(x, y, r, r * 0.72, rnd() * 0.5 - 0.25, 0, TAU); g.fill();
    if (rnd() < 0.55) { g.fillStyle = 'rgba(112,170,62,.75)'; g.beginPath(); g.ellipse(x - r * 0.1, y - r * 0.36, r * 0.7, r * 0.3, 0, 0, TAU); g.fill(); }
  }

  paintIsland(g, [x, y, r], rnd) {
    const n = 30, wob = Array.from({ length: n }, () => 0.93 + rnd() * 0.14);
    const blob = (k, dy = 0) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = r * k * (wob[i % n] + wob[(i + 1) % n]) / 2, px = x + Math.cos(a) * q, py = y + dy + Math.sin(a) * q * SQ; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); };
    g.save(); g.shadowColor = 'rgba(0,10,14,.8)'; g.shadowBlur = 34; g.shadowOffsetY = 16; g.fillStyle = '#11201a'; blob(1.12, 9); g.fill(); g.restore();
    g.fillStyle = 'rgba(190,240,220,.13)'; blob(1.19, 7); g.fill();
    g.fillStyle = '#2b2417'; blob(1.13, 11); g.fill(); g.fillStyle = '#43391f'; blob(1.1, 3); g.fill();
    const m = g.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r * 1.12); m.addColorStop(0, '#6fa03c'); m.addColorStop(0.55, '#3f7430'); m.addColorStop(1, '#234a28'); g.fillStyle = m; blob(1.07, -3); g.fill();
    g.save(); blob(1.06, -3); g.clip(); // moss, blades and fallen petals
    for (let i = 0; i < r * 7; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r * 1.05, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q * SQ, s = 4 + rnd() * 9; g.strokeStyle = ['rgba(150,205,84,.5)', 'rgba(30,76,38,.55)', 'rgba(96,150,58,.55)', 'rgba(200,230,120,.28)'][Math.floor(rnd() * 4)]; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + rnd() * 4 - 2, py - s * 0.6, px + rnd() * 9 - 4.5, py - s); g.stroke(); }
    for (let i = 0; i < r / 9; i++) { const a = rnd() * TAU, q = rnd() * r * 0.95; g.fillStyle = ['#ffc6e6', '#fff4b8', '#c9b6ff'][Math.floor(rnd() * 3)]; g.globalAlpha = 0.85; g.beginPath(); g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q * SQ, 1.6 + rnd() * 1.6, 0, TAU); g.fill(); }
    g.restore();
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, px = x + Math.cos(a) * r * 1.09, py = y + Math.sin(a) * r * 1.09 * SQ + 5; if (!isHollowWalkable(px, py, HOLLOW.corridor + 14)) this.stone(g, px, py, 7 + rnd() * 10, rnd); }
  }

  paintBoards(g, path, rnd) {
    const wide = HOLLOW.corridor * 0.86, inland = (x, y) => HOLLOW.islands.some(([ix, iy, r]) => Math.hypot(x - ix, (y - iy) / SQ) < r * 0.86);
    const planks = [];
    path.slice(1).forEach((b, i) => { const a = path[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let d = 0; d < len; d += 17.5) { const x = a[0] + (b[0] - a[0]) * d / len, y = a[1] + (b[1] - a[1]) * d / len; if (!inland(x, y)) planks.push([x, y, ang]); } });
    for (const [x, y, ang] of planks) { g.save(); g.translate(x + 4, y + 17); g.rotate(ang); g.fillStyle = 'rgba(0,12,16,.42)'; g.fillRect(-12, -wide, 24, wide * 2); g.restore(); }
    planks.forEach(([x, y, ang], i) => { if (i % 6) return; for (const s of [-1, 1]) { const px = x - Math.sin(ang) * wide * s, py = y + Math.cos(ang) * wide * s; g.fillStyle = '#1d130b'; g.fillRect(px - 6, py - 4, 12, 24); g.fillStyle = 'rgba(180,235,225,.22)'; g.beginPath(); g.ellipse(px, py + 20, 13, 4.5, 0, 0, TAU); g.fill(); } });
    for (const [x, y, ang] of planks) {
      g.save(); g.translate(x + rnd() * 2 - 1, y + rnd() * 2 - 1); g.rotate(ang + (rnd() - 0.5) * 0.05);
      const h = wide + rnd() * 7 - 3, tone = rnd(), base = [lerp(94, 142, tone), lerp(64, 100, tone), lerp(38, 62, tone)].map(Math.round);
      const m = g.createLinearGradient(-9, 0, 9, 0); m.addColorStop(0, `rgb(${base.map((v) => Math.round(v * 1.22))})`); m.addColorStop(0.5, `rgb(${base})`); m.addColorStop(1, `rgb(${base.map((v) => Math.round(v * 0.55))})`);
      g.fillStyle = '#160e08'; g.fillRect(-9.2, -h - 1, 18.6, h * 2 + 3); g.fillStyle = m; g.fillRect(-8.2, -h, 15.8, h * 2);
      g.strokeStyle = 'rgba(38,22,10,.4)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { const gx = -6 + rnd() * 12; g.beginPath(); g.moveTo(gx, -h + 2); g.bezierCurveTo(gx + rnd() * 5 - 2.5, -h / 3, gx + rnd() * 5 - 2.5, h / 3, gx, h - 2); g.stroke(); }
      if (rnd() < 0.24) { g.fillStyle = 'rgba(110,165,58,.6)'; const my = (rnd() < 0.5 ? -1 : 1) * (h - 7 - rnd() * 16); g.beginPath(); g.ellipse(0, my, 9, 5 + rnd() * 9, 0, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(20,14,10,.75)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(0, s * (h - 8), 1.7, 0, TAU); g.fill(); }
      g.restore();
    }
  }

  plantSprites(rnd) {
    const S = this.sprites = [], art = this.art, add = (img, x, y, s = 1, o = {}) => S.push({ img, x, y, w: img.width * s, h: img.height * s, flip: rnd() < 0.5 ? -1 : 1, p: rnd() * TAU, ...o });
    const free = (x, y, gap) => x > -60 && y > 30 && x < HOLLOW.width + 60 && y < HOLLOW.height + 80 && !this.solid(x, y, gap) && !this.pooled(x, y) && !HOLLOW.pools.some((w) => y > w.y && y < w.y + w.ry + 215 && Math.abs(x - w.x) < w.rx * 0.95);
    const busy = (x, y, r) => S.some((s) => Math.hypot(s.x - x, (s.y - y) * 1.5) < r);
    // Walls of cattails, thickest away from the trail, so the boardwalk feels like a way through.
    for (let i = 0; i < 2600 && S.length < 330; i++) { const x = rnd() * (HOLLOW.width + 100) - 50, y = rnd() * (HOLLOW.height + 60) + 20; if (free(x, y, 34) && !busy(x, y, 62)) add(rnd() < 0.5 ? art.reedA : art.reedB, x, y, 0.68 + rnd() * 0.5, { sway: 1, tall: 1 }); }
    for (let i = 0; i < 900; i++) { const x = rnd() * HOLLOW.width, y = rnd() * HOLLOW.height; if (!free(x, y, 16) || busy(x, y, 46)) continue; const k = rnd(); if (k < 0.42) add(art.grass, x, y, 0.6 + rnd() * 0.5, { sway: 0.6 }); else if (k < 0.56) add(art.lotus, x, y, 0.7 + rnd() * 0.4, { flat: 1 }); else if (k < 0.8 && art.padA) add(rnd() < 0.5 ? art.padA : art.padB, x, y, 0.26 + rnd() * 0.12, { flat: 1 }); else if (k < 0.88) add(rnd() < 0.5 ? art.rockA : art.rockB, x, y, 0.6 + rnd() * 0.3); else if (k < 0.95) add(rnd() < 0.5 ? art.shroomA : art.shroomB, x, y, 0.6 + rnd() * 0.3, { light: '#5ff2ff', lr: 120 }); }
    // Lamps and landmarks on the islands themselves, set to the back so they frame rather than block.
    HOLLOW.islands.forEach(([x, y, r], i) => {
      if (i % 3 !== 2) add(art.lamp, x + (i % 2 ? 1 : -1) * r * 0.66, y - r * SQ * 0.62, 0.82, { flip: i % 2 ? -1 : 1, light: '#ffb45a', lr: 250, ly: -108, lamp: 1 });
      add(i % 2 ? art.rockA : art.rockB, x - (i % 2 ? 1 : -1) * r * 0.86, y - r * SQ * 0.5, 0.72); add(i % 2 ? art.shroomB : art.shroomA, x + (i % 2 ? -1 : 1) * r * 1.02, y + r * SQ * 0.42, 0.55, { light: '#5ff2ff', lr: 110 });
    });
    S.sort((p, q) => p.y - q.y);
  }

  tint(color) { let c = this.tints.get(color); if (!c) { c = canvas(128, 128); const g = c.getContext('2d'); g.drawImage(this.glowDot, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, 128, 128); this.tints.set(color, c); } return c; }

  // ---------- painting a frame ----------
  draw(dt) {
    this.resize();
    const g = this.g, t = this.t, sky = this.scene.sky, { cw, ch } = this; if (!cw) return;
    const goal = this.net ? { x: this.net.w.x, y: lerp(this.net.w.y, this.pos.y, 0.34) } : { x: this.pos.x + (this.moving ? this.face * 30 : 0), y: this.pos.y - 24 };
    const zoom = clamp(cw / 940, 0.66, 1.3) * (this.net ? 1.3 : 1); this.zoom = this.zoom ? lerp(this.zoom, zoom, 1 - Math.exp(-dt * 4)) : zoom;
    const hw = cw / 2 / this.zoom, hh = ch / 2 / this.zoom, fit = (v, h, max) => (h * 2 > max ? max / 2 : clamp(v, h, max - h));
    const c = { x: fit(goal.x, hw, HOLLOW.width), y: fit(goal.y, hh, HOLLOW.height) }, e = this.cam ? 1 - Math.exp(-dt * 5) : 1;
    this.cam = { x: lerp(this.cam?.x ?? c.x, c.x, e), y: lerp(this.cam?.y ?? c.y, c.y, e) };
    const z = this.zoom * this.dpr, cam = this.cam, x0 = cam.x - hw, y0 = cam.y - hh, seeX = (x, m) => x > x0 - m && x < x0 + hw * 2 + m, see = (x, y, m) => seeX(x, m) && y > y0 - m && y < y0 + hh * 2 + m;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#06191b'; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(z, 0, 0, z, this.canvas.width / 2 - cam.x * z, this.canvas.height / 2 - cam.y * z);
    { const sx = Math.max(0, x0), sy = Math.max(0, y0), sw = Math.min(HOLLOW.width - sx, hw * 2), sh = Math.min(HOLLOW.height - sy, hh * 2); g.drawImage(this.ground, sx, sy, sw, sh, sx, sy, sw, sh); }
    // light moving on the water
    g.globalCompositeOperation = 'lighter'; const gl = this.tint(sky.night > 0.5 ? '#9cc4ff' : '#d8fff0');
    for (const q of this.glints) if (see(q.x, q.y, 60)) { g.globalAlpha = Math.max(0, Math.sin(t * 0.9 + q.p)) ** 2 * 0.3; g.drawImage(gl, q.x - q.w + Math.sin(t * 0.5 + q.p) * 9, q.y - 3, q.w * 2, 6); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    this.lights = [{ x: this.pos.x + this.face * 15, y: this.pos.y - 34, r: 250, color: '#ffd08a', k: 1 }];
    for (const w of HOLLOW.pools) if (see(w.x, w.y, 260)) this.drawPool(g, w, t);
    // everything that stands up, back to front
    const things = [{ y: this.pos.y, draw: () => this.drawPlayer(g) }], buddy = this.game.state.buddy, b = this.trail[Math.max(0, this.trail.length - 17)];
    if (buddy && b) things.push({ y: b.y - 1, draw: () => this.drawBuddy(g, buddy, b) });
    for (const d of HOLLOW.discoveries) if (see(d.x, d.y, 120)) things.push({ y: d.y - 12, draw: () => this.drawPlace(g, d, t) });
    for (const i of this.game.hollowPlants()) { const [x, y, bait] = HOLLOW.forage[i]; if (see(x, y, 60)) { things.push({ y, draw: () => this.drawPlant(g, x, y, bait, t + i) }); this.lights.push({ x, y: y - 14, r: 70, color: PLANT[bait], k: 0.8 }); } }
    for (const w of HOLLOW.pools) if (see(...w.stand, 80)) things.push({ y: w.stand[1] - 30, draw: () => this.drawNetPost(g, w) });
    for (const s of this.sprites) if (see(s.x, s.y - s.h / 2, s.h)) { things.push({ y: s.flat ? s.y - 200 : s.y, draw: () => this.drawSprite(g, s, t) }); if (s.light) this.lights.push({ x: s.x, y: s.y + (s.ly ?? -s.h * 0.35), r: s.lr, color: s.light, k: s.lamp ? 0.9 + Math.sin(t * 7 + s.p) * 0.05 : 0.75 + Math.sin(t * 1.3 + s.p) * 0.2 }); }
    things.sort((p, q) => p.y - q.y); for (const q of things) q.draw();
    for (const k of HOLLOW.keepsakes) if (!this.save.keepsakes.includes(k.id) && see(k.x, k.y, 40)) this.drawGlint(g, k, t);
    this.drawFx(g, dt); if (this.net) this.drawNet(g, t);
    this.drawLight(g, sky, z, t); this.drawAir(g, sky, t, see, dt); this.drawMist(g, sky, t);
    if (this.drag?.moved && !this.net) this.drawStick(g);
  }

  drawSprite(g, s, t) {
    // Reeds between you and the camera turn glassy so you never lose sight of yourself.
    const cover = !s.flat && s.y > this.pos.y && s.y - s.h < this.pos.y - 10 && Math.abs(s.x - this.pos.x) < s.w * 0.55 + 12;
    s.fade = lerp(s.fade ?? 1, cover ? 0.32 : 1, 0.12); if (s.fade < 0.99) g.globalAlpha = s.fade;
    const lean = s.sway ? Math.sin(t * 0.9 + s.p + s.x * 0.004) * 0.028 * s.sway * (1 + this.scene.sky.storm * 1.6) : 0;
    g.save(); g.translate(s.x, s.y); if (lean) g.transform(1, 0, lean, 1, 0, 0); g.scale(s.flip, 1); g.drawImage(s.img, -s.w / 2, s.flat ? -s.h / 2 : -s.h * 0.94, s.w, s.h); g.restore(); g.globalAlpha = 1;
  }

  drawPlayer(g) {
    const { x, y } = this.pos, w = this.moving ? Math.sin(this.step * Math.PI) : 0, bob = this.moving ? Math.abs(Math.cos(this.step * Math.PI)) * 3 : Math.sin(this.t * 2) * 0.8, up = this.up;
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(0,14,12,.45)'; g.beginPath(); g.ellipse(0, 2, 20, 8, 0, 0, TAU); g.fill(); g.scale(this.face, 1);
    g.fillStyle = '#4a2f1c'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 6 - 5 + w * s * 5, -10 - Math.max(0, w * s) * 3, 11, 12, 4); g.fill(); }
    g.translate(0, -bob);
    const coat = g.createLinearGradient(-16, -44, 16, -6); coat.addColorStop(0, '#a5e04c'); coat.addColorStop(0.6, '#4f9a35'); coat.addColorStop(1, '#2b6230'); g.fillStyle = coat; g.strokeStyle = '#173a20'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-10, -42); g.quadraticCurveTo(-19, -22, -17, -7); g.quadraticCurveTo(0, -1, 17, -7); g.quadraticCurveTo(19, -22, 10, -42); g.closePath(); g.fill(); g.stroke();
    if (!up) { g.fillStyle = '#ffe28a'; for (const k of [-30, -20]) { g.beginPath(); g.arc(3, k, 1.9, 0, TAU); g.fill(); } } else { g.fillStyle = '#8a5a32'; g.beginPath(); g.roundRect(-9, -35, 18, 20, 5); g.fill(); g.stroke(); }
    g.fillStyle = '#f3c79c'; g.beginPath(); g.arc(1, -49, 11, 0, TAU); g.fill(); g.stroke();
    if (!up) { g.fillStyle = '#22160e'; g.beginPath(); g.arc(3.5, -46, 1.9, 0, TAU); g.arc(9, -46, 1.9, 0, TAU); g.fill(); g.fillStyle = 'rgba(240,120,110,.5)'; g.beginPath(); g.arc(1, -42, 2.6, 0, TAU); g.fill(); }
    g.translate(-0.5, -4.5); g.fillStyle = '#e8c56a'; g.beginPath(); g.ellipse(1, -55, 21, 7, -0.05, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#f5da8a'; g.beginPath(); g.ellipse(1, -60, 12, 10, 0, Math.PI, TAU); g.lineTo(13, -56); g.quadraticCurveTo(1, -52, -11, -56); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#c2475a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-11, -57.5); g.quadraticCurveTo(1, -53.5, 13, -57.5); g.stroke();
    g.translate(0.5, 4.5);
    // the lantern
    const s = Math.sin(this.t * 3 + this.step * 3) * 0.12; g.strokeStyle = '#f3c79c'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(10, -30); g.lineTo(19, -31); g.stroke();
    g.save(); g.translate(20, -30); g.rotate(s); g.strokeStyle = '#2a2016'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 6); g.stroke(); g.fillStyle = '#fff0b0'; g.beginPath(); g.roundRect(-5, 6, 10, 12, 3); g.fill(); g.stroke(); g.restore();
    g.restore();
  }

  drawBuddy(g, id, b) {
    const shiny = this.game.state.dex[id]?.shiny, art = shiny ? this.scene.shinyArt(id) : this.scene.a[`goop:${id}`]; if (!art) return;
    const hop = Math.abs(Math.sin(this.t * (this.moving ? 9 : 2.6))) * (this.moving ? 15 : 4), w = 58, h = w * art.height / art.width;
    g.fillStyle = 'rgba(0,14,12,.4)'; g.beginPath(); g.ellipse(b.x, b.y + 1, 19 - hop * 0.3, 6, 0, 0, TAU); g.fill();
    g.save(); g.translate(b.x, b.y - hop); g.scale(b.f, 1); g.drawImage(art, -w / 2, -h, w, h); g.restore();
    this.lights.push({ x: b.x, y: b.y - 20, r: 90, color: GOOPS.find((q) => q.id === id)?.color || '#8df28a', k: 0.6 });
  }

  drawPlace(g, d, t) {
    const seen = this.save.discovered.includes(d.id), box = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill(); g.stroke(); };
    g.save(); g.translate(d.x, d.y - 26); g.strokeStyle = '#1d120a'; g.lineWidth = 2.5; g.fillStyle = 'rgba(0,14,12,.4)'; g.beginPath(); g.ellipse(0, 4, 26, 8, 0, 0, TAU); g.fill();
    if (d.icon === 'sign') { box(-4, -58, 9, 62, '#7a5230'); g.save(); g.rotate(-0.06); box(-34, -58, 62, 19, '#a87848'); g.restore(); g.save(); g.rotate(0.07); box(-24, -36, 56, 17, '#96683c'); g.restore(); g.fillStyle = '#f5e2b8'; g.font = '700 12px "Lilita One", system-ui'; g.textAlign = 'center'; g.fillText('POND ←', -4, -44); g.fillText('?', 5, -23); }
    else if (d.icon === 'satchel') { box(-3, -62, 7, 66, '#6b4a2c'); box(-3, -62, 30, 6, '#6b4a2c'); g.beginPath(); g.moveTo(12, -58); g.lineTo(24, -36); g.moveTo(24, -58); g.lineTo(24, -36); g.stroke(); box(6, -38, 36, 27, '#b3773c'); box(6, -38, 36, 13, '#8f5a2a'); box(20, -28, 8, 8, '#e8c56a'); }
    else if (d.icon === 'stone') { for (const [x, y, r] of [[0, -4, 22], [-2, -22, 16], [2, -37, 11], [0, -49, 7]]) { g.fillStyle = r % 2 ? '#93a392' : '#73867b'; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill(); g.stroke(); } }
    else if (d.icon === 'camp') { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.fillStyle = '#7d8c84'; g.beginPath(); g.ellipse(-26 + Math.cos(a) * 24, Math.sin(a) * 12, 7, 5, 0, 0, TAU); g.fill(); g.stroke(); } g.fillStyle = '#2a1c14'; g.beginPath(); g.ellipse(-26, 0, 15, 7, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(255,120,50,${0.5 + Math.sin(t * 5) * 0.2})`; g.beginPath(); g.ellipse(-26, 0, 7, 3, 0, 0, TAU); g.fill(); this.lights.push({ x: d.x - 26, y: d.y - 28, r: 150, color: '#ff8a4a', k: 0.8 }); box(26, -44, 6, 46, '#8a6038'); box(50, -44, 6, 46, '#8a6038'); box(26, -42, 30, 15, '#c25b4a'); box(23, -18, 36, 8, '#c25b4a'); }
    else { g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#6b4a2c'; g.beginPath(); g.moveTo(-16, 2); g.lineTo(0, -34); g.lineTo(16, 2); g.moveTo(0, -34); g.lineTo(2, 5); g.stroke(); g.save(); g.translate(0, -40); g.rotate(-0.35); g.strokeStyle = '#1d120a'; g.lineWidth = 2.5; box(-26, -7, 34, 14, '#c9973f'); box(6, -9, 24, 18, '#a87530'); g.restore(); }
    g.restore();
    if (!seen) this.mark(g, d.x, d.y - 106 + Math.sin(t * 3) * 5);
  }

  mark(g, x, y) { this.lights.push({ x, y: y - 12, r: 46, color: '#fff27a', k: 0.9 }); g.fillStyle = '#fff27a'; g.strokeStyle = '#2a1c08'; g.lineWidth = 5; g.lineJoin = 'round'; g.font = '900 34px "Lilita One", system-ui'; g.textAlign = 'center'; g.strokeText('!', x, y); g.fillText('!', x, y); }

  drawPlant(g, x, y, bait, t) {
    const c = PLANT[bait], s = Math.sin(t * 1.6) * 0.07; g.save(); g.translate(x, y); g.rotate(s); g.lineCap = 'round';
    for (const [a, l] of [[-0.5, 22], [0, 30], [0.5, 22]]) {
      const px = Math.sin(a) * l, py = -Math.cos(a) * l; g.strokeStyle = '#2f6b2c'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(px * 0.2, py * 0.6, px, py); g.stroke();
      g.fillStyle = c; g.strokeStyle = 'rgba(20,20,20,.65)'; g.lineWidth = 1.6; g.beginPath();
      if (bait === 'frost') { for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; g.moveTo(px, py); g.lineTo(px + Math.cos(q) * 9, py + Math.sin(q) * 9); } g.strokeStyle = c; g.lineWidth = 3; g.stroke(); continue; }
      if (bait === 'glow') { g.ellipse(px, py, 10, 8, 0, Math.PI, TAU); g.closePath(); } else if (bait === 'ember') { g.moveTo(px, py - 11); g.quadraticCurveTo(px + 11, py + 2, px, py + 7); g.quadraticCurveTo(px - 11, py + 2, px, py - 11); } else g.arc(px, py, bait === 'mud' ? 8 : 7.5, 0, TAU);
      g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(px - 2.5, py - 3, 2, 0, TAU); g.fill();
    }
    g.restore();
  }

  drawGlint(g, k, t) {
    const near = clamp(1 - (Math.hypot(k.x - this.pos.x, k.y - this.pos.y) - 40) / 210, 0, 1); if (near <= 0) return;
    const s = (8 + near * 10) * (0.7 + Math.sin(t * 4 + k.x) * 0.3); g.save(); g.translate(k.x, k.y - 6); g.rotate(t * 0.6); g.globalAlpha = near; g.globalCompositeOperation = 'lighter'; g.drawImage(this.tint('#ffe9a8'), -s * 2, -s * 2, s * 4, s * 4); g.fillStyle = '#fffbe6';
    for (let i = 0; i < 2; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.12, s, 0); g.quadraticCurveTo(0, s * 0.12, -s, 0); g.fill(); } g.restore();
  }

  drawPool(g, w, t) {
    const open = this.game.canNet(w.id) || this.net?.w === w; this.lights.push({ x: w.x, y: w.y, r: w.rx * 1.5, color: w.night ? '#a9b8ff' : '#7dffe0', k: 0.8 });
    g.save(); g.strokeStyle = 'rgba(225,255,248,.5)'; for (let i = 0; i < 3; i++) { const p = (t * 0.22 + i / 3) % 1; g.globalAlpha = (1 - p) * 0.4; g.lineWidth = 2; g.beginPath(); g.ellipse(w.x, w.y, w.rx * p, w.ry * p, 0, 0, TAU); g.stroke(); } g.restore();
    if (!open || this.net) return;
    // idle shadows so you know someone is home
    g.save(); g.globalAlpha = 0.42; g.fillStyle = '#02222a'; for (let i = 0; i < 3; i++) { const a = t * (0.35 + i * 0.1) * (i % 2 ? -1 : 1) + i * 2, x = w.x + Math.cos(a) * w.rx * 0.58, y = w.y + Math.sin(a) * w.ry * 0.58; g.beginPath(); g.ellipse(x, y, 21 + i * 4, 8 + i, 0, 0, TAU); g.fill(); } g.restore();
  }

  drawNetPost(g, w) {
    const x = w.stand[0] + 52, y = w.stand[1] - 26, ready = this.game.canNet(w.id); if (this.net?.w === w) return;
    g.save(); g.translate(x, y); g.strokeStyle = '#6b4a2c'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(4, -56); g.stroke(); g.strokeStyle = '#d9c08a'; g.lineWidth = 3; g.beginPath(); g.ellipse(6, -66, 15, 12, 0, 0, TAU); g.stroke(); g.lineWidth = 1; g.globalAlpha = 0.8; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(6 + i * 6, -60); g.quadraticCurveTo(8 + i * 2, -44, 10, -38); g.stroke(); } g.restore();
    if (ready) this.mark(g, x + 6, y - 90 + Math.sin(this.t * 3) * 4);
  }

  drawNet(g, t) {
    const n = this.net, w = n.w; n.flip = w.y < this.pos.y ? -1 : 1; // the net waits on your side of the pool
    const at = (p) => [w.x + p.x * w.rx, w.y - p.y * w.ry * n.flip], [nx, ny] = at(NET);
    for (const f of n.fish) {
      if (n.win?.hit === f.goop && n.end < 0.6) continue;
      const p = netFish(f, n.t), q = netFish(f, n.t + 0.04), [x, y] = at(p), [qx, qy] = at(q), art = this.scene.silhouette(f.goop); if (!art) continue;
      const s = 62 * f.size / art.width; g.save(); g.globalAlpha = 0.72; g.translate(x, y); g.transform(1, 0, clamp((qy - y) * 0.12, -0.35, 0.35), 0.62, 0, 0); g.scale(Math.sign(qx - x) * s || s, s); g.drawImage(art, -art.width / 2, -art.height / 2); g.restore();
      if (f.rank >= 2 && Math.sin(t * 5 + f.wobble) > 0.6) { g.fillStyle = f.rank >= 3 ? '#e2b6ff' : '#9fd8ff'; g.beginPath(); g.arc(x + Math.sin(t * 9) * 14, y - 6, 2.6, 0, TAU); g.fill(); }
    }
    const hot = n.fish.some((f) => { const p = netFish(f, n.t); return Math.hypot(p.x - NET.x, p.y - NET.y) < NET.reach; }), k = 1 - n.swing * 0.25;
    g.save(); g.translate(nx, ny); g.strokeStyle = '#7a5230'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo((this.pos.x - nx) * 0.75, (this.pos.y - 34 - ny) * 0.75); g.stroke();
    g.scale(k, k); const rx = NET.reach * w.rx, ry = NET.reach * w.ry; g.fillStyle = hot ? 'rgba(255,242,122,.22)' : 'rgba(255,255,255,.1)'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = hot ? '#fff27a' : '#f0e2bc'; g.lineWidth = hot ? 6 : 4; g.stroke(); g.lineWidth = 1; g.globalAlpha = 0.6; for (let i = -3; i <= 3; i++) { const q = i / 4, h = Math.sqrt(1 - q * q); g.beginPath(); g.moveTo(q * rx, -h * ry); g.lineTo(q * rx, h * ry); g.moveTo(-h * rx, q * ry); g.lineTo(h * rx, q * ry); g.stroke(); } g.restore();
    if (n.win && n.end < 0.6) { const art = this.scene.a[`goop:${n.win.hit}`]; if (art) { const p = 1 - n.end / 0.6, s = 95 / art.width; g.save(); g.translate(nx, ny - Math.sin(p * Math.PI * 0.6) * 90); g.rotate(Math.sin(t * 14) * 0.2); g.drawImage(art, -art.width * s / 2, -art.height * s / 2, art.width * s, art.height * s); g.restore(); } }
    for (let i = 0; i < 2; i++) { g.globalAlpha = 0.95; g.fillStyle = i < n.tries ? '#fff27a' : 'rgba(255,255,255,.18)'; g.strokeStyle = '#17302a'; g.lineWidth = 2.5; g.beginPath(); g.arc(nx + NET.reach * w.rx + 22, ny - 9 + i * 19, 6.5, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1;
  }

  drawFx(g, dt) {
    if (this.ping) { this.ping.t += dt * 1.6; const p = this.ping.t; if (p >= 1) this.ping = null; else { g.globalAlpha = 1 - p; g.strokeStyle = '#eaffb0'; g.lineWidth = 3; g.beginPath(); g.ellipse(this.ping.x, this.ping.y, 10 + p * 22, (10 + p * 22) * 0.6, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; } }
    this.fx = this.fx.filter((p) => { p.t += dt; if (p.t >= p.max) return false; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = Math.min(1, (1 - p.t / p.max) * 1.6); if (p.text) { g.font = '900 17px Nunito, system-ui'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,20,16,.85)'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); } else { p.vy += 240 * dt; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); } g.globalAlpha = 1; return true; });
  }

  /** Dark falls over the marsh as it does on the pond; lamps, mushrooms, pools and your lantern push it back. */
  drawLight(g, sky, z, t) {
    const S = this.shade, s = S.getContext('2d'), k = z / 6, ox = S.width / 2 - this.cam.x * k, oy = S.height / 2 - this.cam.y * k;
    const warm = (n) => (sky.from === n ? 1 - sky.k : 0) + (sky.to === n ? sky.k : 0), dusk = warm('Dusk'), dawn = warm('Dawn');
    const dark = clamp(0.14 + sky.night * 0.62 + dusk * 0.36 + dawn * 0.24 + sky.storm * 0.28 + sky.rain * 0.12, 0, 0.84), col = [lerp(6, 44, dusk * 0.8 + dawn * 0.5), lerp(20, 12, dusk), lerp(30, 40, sky.night)].map(Math.round);
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1; s.clearRect(0, 0, S.width, S.height); s.fillStyle = `rgba(${col},${dark})`; s.fillRect(0, 0, S.width, S.height);
    s.globalCompositeOperation = 'destination-out'; for (const l of this.lights) { const r = l.r * k; s.globalAlpha = clamp(l.k, 0, 1); s.drawImage(this.glowDot, l.x * k + ox - r, l.y * k + oy - r * 0.85, r * 2, r * 1.7); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(S, 0, 0, this.canvas.width, this.canvas.height); g.restore();
    g.globalCompositeOperation = 'lighter'; for (const l of this.lights) { g.globalAlpha = clamp(l.k * (0.07 + dark * 0.34), 0, 0.4); const r = l.r * 0.8; g.drawImage(this.tint(l.color), l.x - r, l.y - r * 0.85, r * 2, r * 1.7); } g.globalAlpha = 1;
    if (sky.day > 0.3 && sky.cloudy < 0.4) { g.globalAlpha = 0.07 * sky.day; g.fillStyle = '#fff2b0'; for (let i = 0; i < 7; i++) { const x = ((i * 430 + t * 5) % (HOLLOW.width + 600)) - 300; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 90 + i * 12, 0); g.lineTo(x - 420 + i * 12, HOLLOW.height); g.lineTo(x - 570, HOLLOW.height); g.fill(); } g.globalAlpha = 1; }
    g.globalCompositeOperation = 'source-over';
  }

  drawAir(g, sky, t, see, dt) {
    const fly = clamp(sky.night + (sky.day < 0.5 ? 0.4 : 0), 0, 1) * (1 - sky.storm) * (1 - sky.rain * 0.6);
    if (fly > 0.02) { g.globalCompositeOperation = 'lighter'; const c = this.tint('#d6ff6a'); for (const f of this.flies) { const x = f.x + Math.sin(t * 0.4 * f.s + f.p) * 60, y = f.y + Math.cos(t * 0.5 * f.s + f.p) * 40; if (!see(x, y, 20)) continue; g.globalAlpha = fly * Math.max(0, Math.sin(t * 1.7 * f.s + f.p)) ** 2; g.drawImage(c, x - 11, y - 11, 22, 22); } g.globalCompositeOperation = 'source-over'; }
    const white = this.tint('#dff0ea'); for (const w of this.wisps) { w.x += w.v * dt; if (w.x > HOLLOW.width + w.r) w.x = -w.r; if (see(w.x, w.y, w.r)) { g.globalAlpha = 0.07 + sky.fog * 0.16; g.drawImage(white, w.x - w.r, w.y - w.r * 0.35, w.r * 2, w.r * 0.7); } } g.globalAlpha = 1;
    if (sky.pour > 0.02) { g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.strokeStyle = 'rgba(205,230,255,.38)'; g.lineWidth = 1.3; g.beginPath(); const n = Math.round(110 * sky.pour); for (let i = 0; i < n; i++) { const v = 620 + (i % 7) * 60, x = (i * 97.3 + t * -90) % this.cw, y = (i * 53.7 + t * v) % (this.ch + 40) - 20, px = (x + this.cw) % this.cw; g.moveTo(px, y); g.lineTo(px - 3, y + 15); } g.stroke(); g.restore(); }
  }

  drawMist(g, sky, t) {
    const F = this.fog, f = F.getContext('2d'), im = this.fogData ||= f.createImageData(F.width, F.height), d = im.data, lum = 0.32 + sky.day * 0.55 + (1 - sky.night) * 0.12;
    for (let r = 0; r < F.height; r++) for (let c = 0; c < F.width; c++) { const cc = clamp(c - 1, 0, FOG.cols - 1), rr = clamp(r - 1, 0, FOG.rows - 1), i = (r * F.width + c) * 4; d[i] = 150 * lum; d[i + 1] = 186 * lum; d[i + 2] = 180 * lum; d[i + 3] = this.mist[rr * FOG.cols + cc] * 250; }
    f.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; const C = FOG.cell;
    for (const [a, k] of [[0.9, 1], [0.6, -1]]) { g.globalAlpha = a; g.drawImage(F, -C + Math.sin(t * 0.23 * k) * 16, -C + Math.cos(t * 0.19) * 13 * k, F.width * C, F.height * C); }
    g.globalAlpha = 1;
  }

  drawStick(g) {
    const r = this.canvas.getBoundingClientRect(), d = this.drag, x = d.x - r.left, y = d.y - r.top; g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalAlpha = 0.55; g.strokeStyle = '#eaffb0'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 44, 0, TAU); g.stroke(); g.fillStyle = 'rgba(234,255,176,.75)'; g.beginPath(); g.arc(x + this.stick.x * 44, y + this.stick.y * 44, 18, 0, TAU); g.fill(); g.restore();
  }
}
