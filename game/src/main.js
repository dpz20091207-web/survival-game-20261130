// EMBERFALL — the game loop: clock, camera, particles, staged screenshots,
// and the automated self-test. One place owns the frame; the other files
// own their own jobs and are called from here.
const Game = {
  canvas: null,
  time: 0, // seconds since load (drives sway, flicker, stars)
  timeOfDay: 0.18, // 0..1 clock, 0 dawn / 0.25 noon / 0.5 dusk / 0.75 midnight
  day: 1,
  camera: { x: 0, y: 0 },
  particles: [],
  floats: [],
  toasts: [],
  shake: 0,
  showHelp: false,
  objective: 'Gather wood — build a campfire',
  shot: null,
  selftest: false,
  lastTs: 0,
  rngState: 987654321,

  rng() {
    // Tiny deterministic PRNG for spawn jitter the screenshots rely on.
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  },

  init() {
    const params = new URLSearchParams(location.search);
    this.shot = params.get('shot');
    this.selftest = params.get('selftest') === '1';
    this.canvas = document.getElementById('game');
    this.canvas.width = CFG.viewW;
    this.canvas.height = CFG.viewH;
    Input.init(this.canvas);
    Render.init(this.canvas);
    World.generate(1337);
    Player.reset(1300, 950);
    Creatures.reset();
    Crafting.reset();
    this.particles = []; this.floats = []; this.toasts = [];
    this.camera.x = Player.x - CFG.viewW / 2;
    this.camera.y = Player.y - CFG.viewH / 2;
    if (this.shot) this.stageShot(this.shot);
    if (this.selftest) {
      const result = this.runSelfTest();
      document.title = result.ok ? 'SELFTEST PASS' : 'SELFTEST FAIL: ' + result.reason;
      document.body.setAttribute('data-selftest', result.ok ? 'PASS' : 'FAIL');
    }
    this.render();
    this.lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  update(dt) {
    // Staged screenshots stay exactly as staged: no clock drift, no decay.
    if (this.shot) { Input.endFrame(); return; }
    this.time += dt;
    const prev = this.timeOfDay;
    this.timeOfDay = (this.timeOfDay + dt / CFG.dayLength) % 1;
    if (prev > this.timeOfDay) {
      // A new day dawned.
      this.day += 1;
      this.toast(`☀ Day ${this.day} — the wolves retreat... for now`, '#ffd27a');
      Audio.dawn();
      this.objective = 'Gather wood — build a campfire';
    }
    if (prev < CFG.duskStart && this.timeOfDay >= CFG.duskStart) {
      this.toast('🌆 Dusk falls — wolves will hunt tonight', '#ff9a7a');
      this.objective = 'Night is coming — light a fire!';
    }
    if (prev < CFG.nightStart && this.timeOfDay >= CFG.nightStart) {
      this.toast('🌙 Night — stay in the firelight!', '#c9b8ff');
      Audio.wolfGrowl();
    }
    World.update(dt, this.timeOfDay, () => this.rng());
    Player.update(dt);
    Creatures.update(dt, this.timeOfDay, this.day);
    Crafting.update(dt);
    this.updateParticles(dt);
    this.updateFloats(dt);
    this.updateToasts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    // Camera follows the player, clamped to the world.
    const tx = Player.x - CFG.viewW / 2, ty = Player.y - CFG.viewH / 2;
    this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 6);
    this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 6);
    this.camera.x = Math.max(-40, Math.min(CFG.worldW - CFG.viewW + 40, this.camera.x));
    this.camera.y = Math.max(-40, Math.min(CFG.worldH - CFG.viewH + 40, this.camera.y));
    // Keys.
    if (Input.wasPressed('c')) Crafting.menuOpen = !Crafting.menuOpen;
    if (Input.wasPressed('h')) this.showHelp = !this.showHelp;
    if (Input.wasPressed('r') && Player.dead) this.restart();
    for (const recipe of CFG.recipes) {
      if (Input.wasPressed(recipe.key)) this.tryCraft(recipe.id);
    }
    // Clicks: world-space gather/attack, or HUD clicks (inventory eat).
    if (Input.click) {
      Audio.ensure();
      const c = Input.click;
      if (this.clickInventory(c.x, c.y)) { /* eaten via HUD */ }
      else {
        const wx = c.x + this.camera.x, wy = c.y + this.camera.y;
        const result = Player.actAt(wx, wy);
        this.applyAction(result);
      }
    }
    if (Input.mouse.down) Audio.ensure();
    Input.endFrame();
  },

  // Clicking the berry inventory slot eats a berry.
  clickInventory(sx, sy) {
    const y0 = CFG.viewH - 76, size = 58, gap = 8, x0 = 14;
    const i = 2; // berry slot
    const x = x0 + i * (size + gap);
    if (sx >= x && sx <= x + size && sy >= y0 && sy <= y0 + size) {
      if (Player.eatBerry()) {
        Audio.eat();
        this.floatText(Player.x, Player.y - 30, '+26 Hunger', '#ffd27a');
        this.toast('Ate a berry (+26 hunger)', '#ffd27a');
      }
      return true;
    }
    return false;
  },

  tryCraft(id) {
    const spot = Crafting.placeSpot();
    const result = Crafting.craft(id, spot.x, spot.y);
    if (!result.ok) { this.toast(result.reason, '#ff9a7a'); return; }
    Audio.craft();
    if (result.kind === 'campfire') {
      this.burst(spot.x, spot.y, 18, '#ffb347');
      this.toast('🔥 Campfire built — its light scares wolves', '#ffd27a');
      this.objective = 'You have fire — hold the night!';
    } else if (result.kind === 'torch') {
      this.toast('🕯 Torch crafted — carry light with you', '#ffd27a');
    } else if (result.kind === 'spear') {
      this.toast('🗡 Spear crafted — longer reach, double damage', '#ffd27a');
    } else if (result.kind === 'wall') {
      this.toast('🧱 Wall raised — wolves cannot pass', '#ffd27a');
    } else if (result.kind === 'spike') {
      this.toast('⚠ Spike trap set — wolves will regret it', '#ffd27a');
    }
  },

  applyAction(result) {
    if (!result) return;
    if (result.kind === 'chop') {
      Audio.chop();
      this.burst(result.x, result.y - 10, 6, '#c9a86a');
    } else if (result.kind === 'gather') {
      Audio.pickup();
      this.burst(result.x, result.y - 10, 12, result.item === 'wood' ? '#c9a86a' : result.item === 'stone' ? '#a9a9b0' : '#e05252');
      this.floatText(result.x, result.y - 40, result.text, '#ffe9b8');
    } else if (result.kind === 'hit') {
      Audio.hit();
      this.burst(result.x, result.y - 8, 10, '#ff6b5e');
      this.floatText(result.x, result.y - 30, `-${result.dmg}`, '#ff8a7a');
    }
  },

  onPlayerHurt() {
    this.shake = 14;
    Audio.hurt();
    this.toast('🐺 A wolf bit you! Get to the fire!', '#ff8a7a');
  },

  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 3 + Math.random() * 4, color });
    }
  },

  floatText(x, y, text, color) {
    this.floats.push({ x, y, text, color: color || '#ffe9b8', life: 1.2, maxLife: 1.2 });
  },

  toast(text, color) {
    this.toasts.push({ text, color: color || '#ffe9b8', life: 3.5 });
    if (this.toasts.length > 3) this.toasts.shift();
  },

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  },

  updateFloats(dt) {
    for (const f of this.floats) { f.y -= 34 * dt; f.life -= dt; }
    this.floats = this.floats.filter((f) => f.life > 0);
  },

  updateToasts(dt) {
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  },

  restart() {
    World.generate(1337 + this.day * 7);
    Player.reset(1300, 950);
    Creatures.reset();
    Crafting.reset();
    this.timeOfDay = 0.18;
    this.day = 1;
    this.objective = 'Gather wood — build a campfire';
    this.toast('A new dawn. Survive.', '#ffd27a');
  },

  render() {
    Render.drawWorld(this);
    Render.drawHUD(this);
  },

  // ---- staged scenes for screenshots (deterministic, same every run) ----
  stageShot(name) {
    const P = Player;
    if (name === 'day') {
      this.timeOfDay = 0.28; this.day = 1;
      P.x = 1300; P.y = 950;
      P.inv = { wood: 6, stone: 4, berry: 3 };
      P.hunger = 82; P.hp = 100;
      // A tree right beside the player, half-chopped, mid-gather.
      const tree = World.trees[0];
      tree.x = P.x + 70; tree.y = P.y - 30; tree.hp = 1;
      const bush = World.bushes[0];
      bush.x = P.x - 120; bush.y = P.y + 60;
      const rock = World.rocks[0];
      rock.x = P.x + 150; rock.y = P.y + 90;
      P.swing = 0.6;
      this.burst(tree.x, tree.y - 10, 8, '#c9a86a');
      this.floatText(tree.x, tree.y - 60, '+3 Wood', '#ffe9b8');
      this.toast('Gathered wood — keep going!', '#ffd27a');
      this.objective = 'Gather wood — build a campfire';
    } else if (name === 'night') {
      this.timeOfDay = 0.72; this.day = 1;
      P.x = 1300; P.y = 950;
      P.inv = { wood: 4, stone: 2, berry: 1 };
      P.torches = 1;
      P.hunger = 64; P.hp = 88;
      Crafting.structures.push({ kind: 'campfire', x: P.x + 60, y: P.y + 40, hp: 3, lit: true, flicker: 1.2 });
      Crafting.structures.push({ kind: 'wall', x: P.x - 90, y: P.y - 60, hp: 5, lit: false, flicker: 0 });
      Crafting.structures.push({ kind: 'wall', x: P.x + 150, y: P.y - 70, hp: 5, lit: false, flicker: 0 });
      Crafting.structures.push({ kind: 'spike', x: P.x - 40, y: P.y + 110, hp: 3, lit: false, flicker: 0 });
      Creatures.spawnWolf(P.x - 260, P.y - 180);
      Creatures.spawnWolf(P.x + 300, P.y + 120);
      Creatures.spawnWolf(P.x + 180, P.y - 260);
      World.rain = false;
      this.toast('🌙 Night — stay in the firelight!', '#c9b8ff');
      this.objective = 'Hold the firelight — survive!';
    } else if (name === 'build') {
      this.timeOfDay = 0.53; this.day = 1;
      P.x = 1300; P.y = 950;
      P.inv = { wood: 9, stone: 6, berry: 5 };
      P.hunger = 78; P.hp = 100;
      Crafting.structures.push({ kind: 'campfire', x: P.x + 70, y: P.y + 30, hp: 3, lit: true, flicker: 0.6 });
      Crafting.structures.push({ kind: 'wall', x: P.x - 100, y: P.y - 50, hp: 5, lit: false, flicker: 0 });
      Crafting.structures.push({ kind: 'wall', x: P.x + 160, y: P.y - 60, hp: 5, lit: false, flicker: 0 });
      Crafting.structures.push({ kind: 'wall', x: P.x - 100, y: P.y + 90, hp: 5, lit: false, flicker: 0 });
      Crafting.structures.push({ kind: 'spike', x: P.x + 40, y: P.y + 120, hp: 3, lit: false, flicker: 0 });
      Crafting.menuOpen = true;
      Creatures.spawnWolf(P.x + 320, P.y - 200);
      this.toast('🔥 Campfire built — its light scares wolves', '#ffd27a');
      this.objective = 'Base built — night is coming!';
    } else if (name === 'crafting') {
      this.timeOfDay = 0.32; this.day = 2;
      P.x = 1300; P.y = 950;
      P.inv = { wood: 12, stone: 8, berry: 6 };
      P.spear = true;
      P.hunger = 90; P.hp = 100;
      Crafting.structures.push({ kind: 'campfire', x: P.x + 80, y: P.y + 50, hp: 3, lit: true, flicker: 2.1 });
      Crafting.menuOpen = true;
      const tree = World.trees[1];
      tree.x = P.x - 140; tree.y = P.y - 80;
      const bush = World.bushes[1];
      bush.x = P.x + 180; bush.y = P.y + 100;
      this.toast('Day 2 — craft a spear and fortify', '#ffd27a');
      this.objective = 'Day 2 — craft and fortify';
    }
    this.camera.x = P.x - CFG.viewW / 2;
    this.camera.y = P.y - CFG.viewH / 2;
    this.camera.x = Math.max(-40, Math.min(CFG.worldW - CFG.viewW + 40, this.camera.x));
    this.camera.y = Math.max(-40, Math.min(CFG.worldH - CFG.viewH + 40, this.camera.y));
  },

  // ---- automated self-test (?selftest=1) ----
  runSelfTest() {
    try {
      // Move the player.
      const sx = Player.x, sy = Player.y;
      Input.keys.d = true;
      Player.update(0.5);
      Input.keys.d = false;
      if (Player.x <= sx) return { ok: false, reason: 'player did not move' };
      // Gather a tree to zero and check the inventory grows.
      const tree = World.trees.find((t) => t.hp > 0);
      if (!tree) return { ok: false, reason: 'no tree to gather' };
      Player.x = tree.x - 40; Player.y = tree.y;
      const woodBefore = Player.inv.wood;
      for (let i = 0; i < 3; i++) Player.actAt(tree.x, tree.y);
      if (Player.inv.wood !== woodBefore + 3) return { ok: false, reason: 'gather did not yield wood' };
      // Craft a campfire with the gathered wood plus a top-up (a campfire
      // costs 5 wood + 3 stone; one tree yields 3 wood).
      Player.inv.wood += 2;
      Player.inv.stone += 5;
      const crafted = Crafting.craft('campfire', Player.x + 60, Player.y + 30);
      if (!crafted.ok) return { ok: false, reason: 'craft campfire failed' };
      if (!Crafting.nearestLitFire(Player.x, Player.y, 300)) return { ok: false, reason: 'campfire not lit' };
      // Spawn a wolf and run 600 ticks of the full loop.
      Creatures.spawnWolf(Player.x + 200, Player.y);
      for (let i = 0; i < 600; i++) this.update(1 / 60);
      if (Number.isNaN(Player.x) || Number.isNaN(Player.hp)) return { ok: false, reason: 'NaN in player state' };
      if (Player.hp < 0 || Player.hp > 100) return { ok: false, reason: 'hp out of range' };
      if (Player.hunger < 0 || Player.hunger > 100) return { ok: false, reason: 'hunger out of range' };
      if (Creatures.wolves.length > CFG.maxWolves) return { ok: false, reason: 'too many wolves' };
      this.render();
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: String(e && e.message || e) };
    }
  },
};

window.addEventListener('DOMContentLoaded', () => Game.init());
