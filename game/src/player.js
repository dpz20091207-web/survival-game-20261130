// EMBERFALL — the survivor: movement, health, hunger, inventory,
// gathering hits, eating, and melee attacks.
const Player = {
  x: 1300, y: 950, vx: 0, vy: 0, facing: 1, // 1 right, -1 left
  hp: 100, maxHp: 100,
  hunger: 100, maxHunger: 100,
  inv: { wood: 0, stone: 0, berry: 0 },
  torches: 0, spear: false,
  hurtFlash: 0, swing: 0, walkPhase: 0, moving: false,
  dead: false,

  reset(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.hp = 100; this.hunger = 100;
    this.inv = { wood: 0, stone: 0, berry: 0 };
    this.torches = 0; this.spear = false;
    this.hurtFlash = 0; this.swing = 0; this.dead = false;
  },

  update(dt) {
    if (this.dead) return;
    let mx = 0, my = 0;
    if (Input.down('w') || Input.down('ArrowUp')) my -= 1;
    if (Input.down('s') || Input.down('ArrowDown')) my += 1;
    if (Input.down('a') || Input.down('ArrowLeft')) mx -= 1;
    if (Input.down('d') || Input.down('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, my);
    this.moving = len > 0;
    if (len > 0) {
      mx /= len; my /= len;
      this.x += mx * CFG.playerSpeed * dt;
      this.y += my * CFG.playerSpeed * dt;
      if (mx !== 0) this.facing = mx > 0 ? 1 : -1;
      this.walkPhase += dt * 10;
    }
    this.x = Math.max(24, Math.min(CFG.worldW - 24, this.x));
    this.y = Math.max(24, Math.min(CFG.worldH - 24, this.y));
    // Hunger always drains; starving drains health.
    this.hunger = Math.max(0, this.hunger - CFG.hungerDrain * dt);
    if (this.hunger <= 0) this.hp = Math.max(0, this.hp - CFG.starveDrain * dt);
    if (this.hp <= 0) this.dead = true;
    if (this.hurtFlash > 0) this.hurtFlash -= dt * 4;
    if (this.swing > 0) this.swing -= dt * 5;
    if (Input.wasPressed('q')) this.eatBerry();
  },

  eatBerry() {
    if (this.inv.berry <= 0 || this.hunger >= this.maxHunger) return false;
    this.inv.berry -= 1;
    this.hunger = Math.min(this.maxHunger, this.hunger + CFG.berryHeal);
    return true;
  },

  // A click: gather a nearby resource, or swing at a nearby wolf.
  // Returns a tag the game loop turns into particles, text and sound.
  actAt(wx, wy) {
    if (this.dead) return null;
    const wolf = Creatures.nearestWolf(wx, wy, this.spear ? CFG.spearRange : CFG.attackRange + 30);
    const res = World.nearestResource(this.x, this.y, CFG.gatherRange);
    const dWolf = wolf ? Math.hypot(wolf.x - this.x, wolf.y - this.y) : 1e9;
    const dRes = res ? Math.hypot(res.x - this.x, res.y - this.y) : 1e9;
    const reach = this.spear ? CFG.spearRange : CFG.attackRange;
    if (wolf && dWolf <= reach + 30 && dWolf <= dRes + 40) {
      this.swing = 1;
      const dmg = this.spear ? 2 : 1;
      wolf.hp -= dmg;
      wolf.flash = 1;
      wolf.x += (wolf.x - this.x) / (dWolf || 1) * 26;
      wolf.y += (wolf.y - this.y) / (dWolf || 1) * 26;
      return { kind: 'hit', x: wolf.x, y: wolf.y, dmg };
    }
    if (res && dRes <= CFG.gatherRange) {
      this.swing = 1;
      res.hp -= 1;
      const done = res.hp <= 0;
      if (done) {
        if (res.kind === 'tree') { this.inv.wood += 3; return { kind: 'gather', x: res.x, y: res.y, text: '+3 Wood', item: 'wood' }; }
        if (res.kind === 'rock') { this.inv.stone += 2; return { kind: 'gather', x: res.x, y: res.y, text: '+2 Stone', item: 'stone' }; }
        this.inv.berry += 2; return { kind: 'gather', x: res.x, y: res.y, text: '+2 Berries', item: 'berry' };
      }
      return { kind: 'chop', x: res.x, y: res.y, res };
    }
    return { kind: 'miss', x: wx, y: wy };
  },

  damage(amount) {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 1;
    if (this.hp <= 0) this.dead = true;
  },
};
