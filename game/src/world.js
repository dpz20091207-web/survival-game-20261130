// EMBERFALL — the world: seeded generation, day/night clock, weather,
// and the resources the player gathers (trees, rocks, berry bushes).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const World = {
  seed: 1337,
  rng: null,
  trees: [], rocks: [], bushes: [], grass: [], clouds: [],
  pond: { x: 1950, y: 420, rx: 260, ry: 150 },
  rain: false, rainDrops: [],

  generate(seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    const r = this.rng;
    const inPond = (x, y) => {
      const dx = (x - this.pond.x) / this.pond.rx, dy = (y - this.pond.y) / this.pond.ry;
      return dx * dx + dy * dy < 1.15;
    };
    const place = () => {
      let x, y, tries = 0;
      do { x = 80 + r() * (CFG.worldW - 160); y = 80 + r() * (CFG.worldH - 160); tries++; }
      while (inPond(x, y) && tries < 20);
      return { x, y };
    };
    this.trees = []; this.rocks = []; this.bushes = []; this.grass = []; this.clouds = [];
    for (let i = 0; i < 74; i++) {
      const p = place();
      this.trees.push({ kind: 'tree', x: p.x, y: p.y, hp: 3, maxHp: 3, phase: r() * 6.28, size: 0.85 + r() * 0.4 });
    }
    for (let i = 0; i < 38; i++) {
      const p = place();
      this.rocks.push({ kind: 'rock', x: p.x, y: p.y, hp: 3, maxHp: 3, phase: r() * 6.28, size: 0.8 + r() * 0.5 });
    }
    for (let i = 0; i < 32; i++) {
      const p = place();
      this.bushes.push({ kind: 'bush', x: p.x, y: p.y, hp: 1, maxHp: 1, phase: r() * 6.28, size: 0.9 + r() * 0.35 });
    }
    for (let i = 0; i < 320; i++) {
      const p = place();
      this.grass.push({ x: p.x, y: p.y, phase: r() * 6.28, len: 5 + r() * 7 });
    }
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: r() * CFG.worldW, y: r() * 500, s: 0.7 + r() * 0.9, v: 6 + r() * 10 });
    }
    this.rain = false;
    this.rainDrops = [];
  },

  allResources() { return this.trees.concat(this.rocks, this.bushes); },

  // Nearest living resource to a point, within gather range.
  nearestResource(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const res of this.allResources()) {
      if (res.hp <= 0) continue;
      const d = Math.hypot(res.x - x, res.y - y);
      if (d < bestD) { bestD = d; best = res; }
    }
    return best;
  },

  // 0..1 clock: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
  isNight(t) { return t >= CFG.nightStart && t < CFG.dawnStart; },
  isDusk(t) { return t >= CFG.duskStart && t < CFG.nightStart; },

  // 1 = full daylight, ~0.22 = deep night. Smooth through dawn and dusk.
  lightLevel(t) {
    if (t < CFG.duskStart) return 1;
    if (t < CFG.nightStart) return 1 - (0.78 * (t - CFG.duskStart)) / (CFG.nightStart - CFG.duskStart);
    if (t < CFG.dawnStart) return 0.22;
    return 0.22 + (0.78 * (t - CFG.dawnStart)) / (1 - CFG.dawnStart);
  },

  // Sun/moon position above the horizon for the sky strip.
  sunPos(t) {
    const a = Math.PI * (1 - t); // 0 at dawn, PI at dusk
    return { x: 0.5 + 0.42 * Math.cos(a), y: 0.12 + 0.5 * Math.sin(a) };
  },

  update(dt, t, rng) {
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > CFG.worldW + 200) c.x = -200;
    }
    // Rain only at night, comes and goes.
    if (this.isNight(t) && !this.rain && rng() < dt * 0.02) this.rain = true;
    if (this.rain && rng() < dt * 0.05) this.rain = false;
    if (this.rain) {
      for (let i = 0; i < 3; i++) {
        this.rainDrops.push({ x: rng() * CFG.viewW, y: -10, v: 520 + rng() * 160 });
      }
    }
    for (const d of this.rainDrops) d.y += d.v * dt;
    this.rainDrops = this.rainDrops.filter((d) => d.y < CFG.viewH + 20);
    if (this.rainDrops.length > 220) this.rainDrops.length = 220;
  },
};
