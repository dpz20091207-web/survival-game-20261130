// EMBERFALL — wolves: the night threat. They spawn at dusk and night,
// circle a lit campfire instead of charging through it, chase the player,
// and attack up close. Walls block them; spikes wound them.
const Creatures = {
  wolves: [],
  spawnTimer: 0,

  reset() { this.wolves = []; this.spawnTimer = 0; },

  spawnWolf(x, y) {
    this.wolves.push({ x, y, hp: 3, maxHp: 3, attackCd: 0, flash: 0, phase: Math.random() * 6.28, growlCd: 2 + Math.random() * 4 });
  },

  nearestWolf(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  },

  // How many wolves the night should hold: grows with the day count.
  wantedCount(day) { return Math.min(CFG.maxWolves, 1 + day); },

  update(dt, t, day) {
    const night = World.isNight(t) || World.isDusk(t);
    if (night) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.wolves.length < this.wantedCount(day)) {
        this.spawnTimer = 6 + Math.random() * 6;
        const a = Math.random() * Math.PI * 2;
        const r = 520 + Math.random() * 220;
        this.spawnWolf(
          Math.max(40, Math.min(CFG.worldW - 40, Player.x + Math.cos(a) * r)),
          Math.max(40, Math.min(CFG.worldH - 40, Player.y + Math.sin(a) * r)),
        );
      }
    }
    for (const w of this.wolves) {
      if (w.flash > 0) w.flash -= dt * 5;
      if (w.attackCd > 0) w.attackCd -= dt;
      if (w.growlCd > 0) w.growlCd -= dt;
      const dPlayer = Math.hypot(Player.x - w.x, Player.y - w.y);
      // A lit campfire holds wolves at bay unless the player is close to it.
      const fire = Crafting.nearestLitFire(w.x, w.y, 300);
      let tx = Player.x, ty = Player.y, speed = CFG.wolfSpeed;
      if (fire && dPlayer > 130) {
        // Circle the firelight at a wary distance.
        const a = Math.atan2(w.y - fire.y, w.x - fire.x);
        const want = 285;
        const d = Math.hypot(w.x - fire.x, w.y - fire.y);
        tx = fire.x + Math.cos(a + 0.35) * want;
        ty = fire.y + Math.sin(a + 0.35) * want;
        speed = CFG.wolfSpeed * 0.55;
        if (d < want - 10) { tx = fire.x + Math.cos(a) * (want + 40); ty = fire.y + Math.sin(a) * (want + 40); }
      }
      const dx = tx - w.x, dy = ty - w.y, len = Math.hypot(dx, dy) || 1;
      let nx = w.x + (dx / len) * speed * dt;
      let ny = w.y + (dy / len) * speed * dt;
      // Walls block wolves: push them out of wall circles.
      for (const s of Crafting.structures) {
        if (s.kind !== 'wall') continue;
        const dd = Math.hypot(nx - s.x, ny - s.y);
        if (dd < 34 + CFG.wolfRadius) {
          const push = (34 + CFG.wolfRadius - dd) || 1;
          nx += ((nx - s.x) / (dd || 1)) * push;
          ny += ((ny - s.y) / (dd || 1)) * push;
        }
      }
      // Spikes wound wolves that step on them.
      for (const s of Crafting.structures) {
        if (s.kind !== 'spike') continue;
        if (Math.hypot(w.x - s.x, w.y - s.y) < 30) {
          w.hp -= 1.2 * dt;
          w.flash = Math.max(w.flash, 0.4);
        }
      }
      w.x = Math.max(20, Math.min(CFG.worldW - 20, nx));
      w.y = Math.max(20, Math.min(CFG.worldH - 20, ny));
      w.phase += dt * 9;
      if (dPlayer < 36 && w.attackCd <= 0 && !Player.dead) {
        w.attackCd = CFG.wolfAttackCd;
        Player.damage(CFG.wolfDamage);
        Game.onPlayerHurt();
      }
    }
    // Dead wolves burst into embers and vanish.
    const before = this.wolves.length;
    this.wolves = this.wolves.filter((w) => {
      if (w.hp > 0) return true;
      Game.burst(w.x, w.y, 14, '#ffb347');
      Game.floatText(w.x, w.y - 20, 'Wolf driven off!', '#ffd27a');
      return false;
    });
    if (this.wolves.length < before) Audio.wolfDie();
  },
};
