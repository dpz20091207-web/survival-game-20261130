// EMBERFALL — crafting: spend one resource to save another. Recipes cost
// wood and stone; campfires light the night and scare wolves, walls block
// them, spikes wound them, a torch is portable light, a spear hits harder.
const Crafting = {
  structures: [], // {kind:'campfire'|'wall'|'spike', x, y, hp, lit, flicker}
  menuOpen: false,
  selected: 0,

  reset() { this.structures = []; this.menuOpen = false; this.selected = 0; },

  recipe(id) { return CFG.recipes.find((r) => r.id === id); },

  canAfford(recipe) {
    for (const [k, v] of Object.entries(recipe.cost)) {
      if ((Player.inv[k] || 0) < v) return false;
    }
    return true;
  },

  pay(recipe) {
    for (const [k, v] of Object.entries(recipe.cost)) Player.inv[k] -= v;
  },

  // Craft at a spot just in front of the player. Returns a result tag.
  craft(id, x, y) {
    const recipe = this.recipe(id);
    if (!recipe || !this.canAfford(recipe)) return { ok: false, reason: 'Need more resources' };
    this.pay(recipe);
    if (id === 'torch') { Player.torches += 1; return { ok: true, kind: 'torch' }; }
    if (id === 'spear') { Player.spear = true; return { ok: true, kind: 'spear' }; }
    const s = { kind: id, x, y, hp: id === 'wall' ? 5 : 3, lit: id === 'campfire', flicker: Math.random() * 6.28 };
    this.structures.push(s);
    return { ok: true, kind: id, structure: s };
  },

  // Place position: a ring in front of the player, snapped to avoid overlap.
  placeSpot() {
    const a = Player.facing === 1 ? 0 : Math.PI;
    return { x: Player.x + Math.cos(a) * 64, y: Player.y + 30 };
  },

  nearestLitFire(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of this.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  },

  fireAt(x, y, maxDist) { return this.nearestLitFire(x, y, maxDist); },

  update(dt) {
    for (const s of this.structures) s.flicker += dt * 7;
  },
};
