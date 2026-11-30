// EMBERFALL — rendering: the world, its creatures and light, and the HUD,
// all drawn in the same hand-painted canvas style so the interface reads
// as part of the world rather than pasted on top of it.
const Render = {
  canvas: null, ctx: null,
  lightCanvas: null, lightCtx: null,
  stars: [],

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = CFG.viewW; this.lightCanvas.height = CFG.viewH;
    this.lightCtx = this.lightCanvas.getContext('2d');
    const r = mulberry32(4242);
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({ x: r() * CFG.viewW, y: r() * CFG.viewH * 0.7, s: 0.6 + r() * 1.6, tw: r() * 6.28 });
    }
  },

  // ---- world ----
  drawWorld(g) {
    const ctx = this.ctx;
    const cam = g.camera;
    ctx.save();
    // Screen shake on damage.
    if (g.shake > 0.5) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    ctx.translate(-cam.x, -cam.y);
    this.drawGround(g);
    this.drawPond(g);
    for (const gr of World.grass) this.drawGrass(gr, cam);
    for (const res of World.allResources()) {
      if (res.hp <= 0) continue;
      if (res.kind === 'tree') this.drawTree(res, g.time);
      else if (res.kind === 'rock') this.drawRock(res);
      else this.drawBush(res, g.time);
    }
    for (const s of Crafting.structures) this.drawStructure(s, g.time);
    for (const w of Creatures.wolves) this.drawWolf(w, g.time);
    this.drawPlayer(g);
    this.drawParticles(g);
    this.drawFloats(g);
    ctx.restore();
    this.drawWeather(g);
    this.drawNight(g);
  },

  drawGround(g) {
    const ctx = this.ctx;
    const cam = g.camera;
    ctx.fillStyle = '#5d8a4a';
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
    // Mottled ground patches, deterministic per tile.
    const tile = 130;
    const x0 = Math.floor(cam.x / tile) * tile, y0 = Math.floor(cam.y / tile) * tile;
    for (let x = x0; x < cam.x + CFG.viewW + tile; x += tile) {
      for (let y = y0; y < cam.y + CFG.viewH + tile; y += tile) {
        const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        if (h < 0.45) {
          ctx.fillStyle = h < 0.22 ? 'rgba(70,110,52,0.5)' : 'rgba(120,150,70,0.35)';
          ctx.beginPath();
          ctx.ellipse(x + tile * 0.5, y + tile * 0.5, tile * 0.42, tile * 0.3, h * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // World edge: dark forest border.
    ctx.strokeStyle = '#3c5a2e';
    ctx.lineWidth = 26;
    ctx.strokeRect(0, 0, CFG.worldW, CFG.worldH);
  },

  drawPond(g) {
    const ctx = this.ctx;
    const p = World.pond;
    ctx.fillStyle = '#3f7fa8';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(p.x - 40, p.y - 30, p.rx * 0.55, p.ry * 0.4, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9b078';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2); ctx.stroke();
  },

  drawGrass(gr, cam) {
    if (gr.x < cam.x - 20 || gr.x > cam.x + CFG.viewW + 20 || gr.y < cam.y - 20 || gr.y > cam.y + CFG.viewH + 20) return;
    const ctx = this.ctx;
    ctx.strokeStyle = '#4c7a38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gr.x - 4, gr.y); ctx.lineTo(gr.x - 5, gr.y - gr.len);
    ctx.moveTo(gr.x, gr.y); ctx.lineTo(gr.x + 1, gr.y - gr.len - 2);
    ctx.moveTo(gr.x + 4, gr.y); ctx.lineTo(gr.x + 6, gr.y - gr.len);
    ctx.stroke();
  },

  drawTree(t, time) {
    const ctx = this.ctx;
    const sway = Math.sin(time * 1.2 + t.phase) * 2;
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(t.x - 5, t.y - 6, 10, 26);
    const dmg = 1 - t.hp / t.maxHp;
    ctx.fillStyle = dmg > 0.3 ? '#7fae4e' : '#4e8a37';
    ctx.beginPath(); ctx.arc(t.x + sway, t.y - 26 * t.size, 26 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d9c42';
    ctx.beginPath(); ctx.arc(t.x - 14 * t.size + sway, t.y - 12 * t.size, 16 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x + 15 * t.size + sway, t.y - 14 * t.size, 15 * t.size, 0, Math.PI * 2); ctx.fill();
    if (t.hp < t.maxHp) this.drawHpPips(t.x, t.y - 52 * t.size, t.hp, t.maxHp);
  },

  drawRock(r) {
    const ctx = this.ctx;
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(r.x - 20 * r.size, r.y + 8);
    ctx.lineTo(r.x - 12 * r.size, r.y - 16 * r.size);
    ctx.lineTo(r.x + 10 * r.size, r.y - 18 * r.size);
    ctx.lineTo(r.x + 22 * r.size, r.y + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(r.x - 12 * r.size, r.y - 16 * r.size);
    ctx.lineTo(r.x + 10 * r.size, r.y - 18 * r.size);
    ctx.lineTo(r.x + 4 * r.size, r.y - 4);
    ctx.lineTo(r.x - 8 * r.size, r.y - 2);
    ctx.closePath(); ctx.fill();
    if (r.hp < r.maxHp) this.drawHpPips(r.x, r.y - 30 * r.size, r.hp, r.maxHp);
  },

  drawBush(b, time) {
    const ctx = this.ctx;
    const wob = Math.sin(time * 2 + b.phase) * 1.5;
    ctx.fillStyle = '#3f7a2e';
    ctx.beginPath(); ctx.arc(b.x + wob, b.y - 8, 20 * b.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4c8f36';
    ctx.beginPath(); ctx.arc(b.x - 10 * b.size + wob, b.y - 2, 12 * b.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 11 * b.size + wob, b.y - 3, 11 * b.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e05252';
    for (const [ox, oy] of [[-8, -14], [6, -16], [0, -6], [12, -8]]) {
      ctx.beginPath(); ctx.arc(b.x + ox * b.size + wob, b.y + oy * b.size, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  },

  drawHpPips(x, y, hp, maxHp) {
    const ctx = this.ctx;
    for (let i = 0; i < maxHp; i++) {
      ctx.fillStyle = i < hp ? '#ffd27a' : 'rgba(0,0,0,0.35)';
      ctx.fillRect(x - maxHp * 7 + i * 14, y, 11, 5);
    }
  },

  drawStructure(s, time) {
    const ctx = this.ctx;
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#7a7a82';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(s.x - 14, s.y + 6); ctx.lineTo(s.x + 14, s.y - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x + 14, s.y + 6); ctx.lineTo(s.x - 14, s.y - 4); ctx.stroke();
      const fl = 1 + Math.sin(s.flicker) * 0.15;
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 10, 10 * fl, 18 * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.ellipse(s.x, s.y - 6, 5.5 * fl, 10 * fl, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(s.x - 26, s.y - 30, 52, 14);
      ctx.fillStyle = '#a1763f';
      ctx.fillRect(s.x - 26, s.y - 16, 52, 14);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(s.x - 26, s.y - 2, 52, 8);
      ctx.fillStyle = '#5d3f24';
      for (const ox of [-20, 0, 20]) ctx.fillRect(s.x + ox - 2, s.y - 32, 4, 38);
    } else if (s.kind === 'spike') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(s.x - 18, s.y - 4, 36, 10);
      ctx.fillStyle = '#d8d2c4';
      for (const ox of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.moveTo(s.x + ox - 5, s.y - 2); ctx.lineTo(s.x + ox, s.y - 22); ctx.lineTo(s.x + ox + 5, s.y - 2);
        ctx.closePath(); ctx.fill();
      }
    }
  },

  drawWolf(w, time) {
    const ctx = this.ctx;
    const bob = Math.sin(w.phase) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 12, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = w.flash > 0.3 ? '#e8e8e8' : '#5c5c66';
    ctx.beginPath(); ctx.ellipse(w.x, w.y + bob, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
    const dir = Player.x >= w.x ? 1 : -1;
    ctx.beginPath(); ctx.arc(w.x + dir * 20, w.y - 6 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 14, w.y - 13 + bob); ctx.lineTo(w.x + dir * 18, w.y - 24 + bob); ctx.lineTo(w.x + dir * 22, w.y - 12 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 24, w.y - 12 + bob); ctx.lineTo(w.x + dir * 28, w.y - 22 + bob); ctx.lineTo(w.x + dir * 30, w.y - 10 + bob);
    ctx.closePath(); ctx.fill();
    // Tail.
    ctx.strokeStyle = '#5c5c66'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w.x - dir * 22, w.y + bob); ctx.lineTo(w.x - dir * 34, w.y - 8 + bob + Math.sin(time * 3 + w.phase) * 4); ctx.stroke();
    // Eyes glow at night.
    ctx.fillStyle = World.isNight(Game.timeOfDay) ? '#ff4444' : '#ffd23e';
    ctx.beginPath(); ctx.arc(w.x + dir * 24, w.y - 8 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
    if (w.hp < w.maxHp) this.drawHpPips(w.x, w.y - 32, w.hp, w.maxHp);
  },

  drawPlayer(g) {
    const ctx = this.ctx;
    const p = Player;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(g.time * 2) * 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak body.
    ctx.fillStyle = p.hurtFlash > 0.3 ? '#ff6b5e' : '#b0723a';
    ctx.beginPath();
    ctx.moveTo(p.x - 13, p.y + 14);
    ctx.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12);
    ctx.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 14);
    ctx.closePath(); ctx.fill();
    // Hood + face.
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath(); ctx.arc(p.x, p.y - 16, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(p.x + p.facing * 4, p.y - 15, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(p.x + p.facing * 6, p.y - 16, 1.6, 0, Math.PI * 2); ctx.fill();
    // Swinging axe / spear.
    if (p.swing > 0) {
      const a = -0.6 - (1 - p.swing) * 2.2;
      ctx.save();
      ctx.translate(p.x, p.y - 6);
      ctx.rotate(p.facing === 1 ? a : Math.PI - a);
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -6); ctx.stroke();
      ctx.fillStyle = '#c9c9cf';
      ctx.beginPath(); ctx.moveTo(26, -14); ctx.lineTo(38, -6); ctx.lineTo(26, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (p.torches > 0) {
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath(); ctx.arc(p.x + p.facing * 14, p.y - 2 - bob, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (p.dead) {
      ctx.fillStyle = 'rgba(20,10,10,0.55)';
      ctx.fillRect(p.x - 40, p.y - 40, 80, 80);
    }
  },

  drawParticles(g) {
    const ctx = this.ctx;
    for (const pt of g.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  },

  drawFloats(g) {
    const ctx = this.ctx;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    for (const f of g.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  },

  // ---- light, weather, sky ----
  drawWeather(g) {
    const ctx = this.ctx;
    const light = World.lightLevel(g.timeOfDay);
    // Drifting clouds soften the daylight.
    ctx.fillStyle = `rgba(255,255,255,${0.10 + (1 - light) * 0.02})`;
    for (const c of World.clouds) {
      const sx = c.x - g.camera.x, sy = c.y - g.camera.y;
      if (sx < -260 || sx > CFG.viewW + 260 || sy < -120 || sy > CFG.viewH + 120) continue;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 120 * c.s, 34 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 60 * c.s, sy + 8, 80 * c.s, 26 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (World.rain) {
      ctx.strokeStyle = 'rgba(180,200,230,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const d of World.rainDrops) {
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + 14);
      }
      ctx.stroke();
    }
  },

  drawNight(g) {
    const ctx = this.ctx;
    const light = World.lightLevel(g.timeOfDay);
    const dark = 1 - light;
    if (dark <= 0.02) return;
    // Stars before the dark wash.
    ctx.save();
    ctx.globalAlpha = dark * 0.9;
    ctx.fillStyle = '#fff';
    for (const s of this.stars) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(g.time * 0.7 + s.tw));
      ctx.globalAlpha = dark * a;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.restore();
    // Darkness with holes punched for every light source.
    const lc = this.lightCtx;
    lc.clearRect(0, 0, CFG.viewW, CFG.viewH);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(10,14,38,${0.82 * dark})`;
    lc.fillRect(0, 0, CFG.viewW, CFG.viewH);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (sx, sy, r, strength) => {
      const grad = lc.createRadialGradient(sx, sy, 8, sx, sy, r);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = grad;
      lc.beginPath(); lc.arc(sx, sy, r, 0, Math.PI * 2); lc.fill();
    };
    const cam = g.camera;
    // Moonlight around the player, always.
    hole(Player.x - cam.x, Player.y - cam.y, 150, 0.55);
    if (Player.torches > 0) hole(Player.x - cam.x, Player.y - cam.y, 210, 0.9);
    for (const s of Crafting.structures) {
      if (s.kind === 'campfire' && s.lit) {
        const flick = 250 + Math.sin(s.flicker) * 22;
        hole(s.x - cam.x, s.y - cam.y, flick, 0.95);
      }
    }
    ctx.drawImage(this.lightCanvas, 0, 0);
    // Warm dusk tint.
    if (World.isDusk(g.timeOfDay)) {
      ctx.fillStyle = 'rgba(255,120,40,0.07)';
      ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
    }
  },

  // ---- HUD (same hand-painted style as the world) ----
  drawHUD(g) {
    const ctx = this.ctx;
    this.drawTopBar(g);
    this.drawInventory(g);
    this.drawCraftBar(g);
    this.drawToasts(g);
    if (Player.dead) this.drawDeath(g);
    if (g.showHelp) this.drawHelp(g);
  },

  panel(x, y, w, h, alpha) {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(24,20,14,${alpha || 0.72})`;
    ctx.strokeStyle = 'rgba(255,210,122,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill(); ctx.stroke();
  },

  drawTopBar(g) {
    const ctx = this.ctx;
    this.panel(14, 12, 300, 86, 0.72);
    // Health.
    ctx.fillStyle = '#ffd9d2';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('❤ Health', 26, 34);
    this.bar(96, 22, 200, 15, Player.hp / Player.maxHp, '#e05252', '#5a1f1f');
    // Hunger.
    ctx.fillStyle = '#ffe6b8';
    ctx.fillText('🍖 Hunger', 26, 60);
    this.bar(96, 48, 200, 15, Player.hunger / Player.maxHunger, '#f2a541', '#5a3d1f');
    // Day + clock.
    this.panel(330, 12, 300, 86, 0.72);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`Day ${g.day}`, 348, 36);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#d8cdb2';
    const label = World.isNight(g.timeOfDay) ? 'Night — wolves hunt' : World.isDusk(g.timeOfDay) ? 'Dusk — build a fire!' : 'Daytime — gather & build';
    ctx.fillText(label, 348, 58);
    ctx.fillText(g.objective, 348, 80);
    // Clock dial with sun/moon.
    const cx = 598, cy = 52, r = 26;
    ctx.fillStyle = '#1c2438';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const a = Math.PI * 2 * g.timeOfDay - Math.PI / 2;
    const hx = cx + Math.cos(a) * (r - 8), hy = cy + Math.sin(a) * (r - 8);
    ctx.fillStyle = World.isNight(g.timeOfDay) ? '#e8ecff' : '#ffd23e';
    ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2); ctx.fill();
  },

  bar(x, y, w, h, frac, color, bg) {
    const ctx = this.ctx;
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.stroke();
  },

  drawInventory(g) {
    const ctx = this.ctx;
    const slots = [
      { icon: '🪵', name: 'Wood', n: Player.inv.wood },
      { icon: '🪨', name: 'Stone', n: Player.inv.stone },
      { icon: '🫐', name: 'Berries', n: Player.inv.berry },
      { icon: '🔥', name: 'Torch', n: Player.torches },
      { icon: '🗡', name: 'Spear', n: Player.spear ? 1 : 0 },
    ];
    const x0 = 14, y0 = CFG.viewH - 76, size = 58, gap = 8;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    slots.forEach((s, i) => {
      const x = x0 + i * (size + gap);
      this.panel(x, y0, size, size, 0.72);
      ctx.font = '24px serif';
      ctx.fillText(s.icon, x + size / 2, y0 + 30);
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText(String(s.n), x + size / 2, y0 + 50);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d8cdb2';
    ctx.font = '12px Georgia, serif';
    ctx.fillText('Inventory — Q eats a berry', x0, y0 - 8);
  },

  drawCraftBar(g) {
    const ctx = this.ctx;
    const x0 = CFG.viewW - 330, y0 = CFG.viewH - 76;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d8cdb2';
    ctx.font = '12px Georgia, serif';
    if (!Crafting.menuOpen) ctx.fillText('Craft — press 1-5 (C for details)', x0, y0 - 8);
    CFG.recipes.forEach((r, i) => {
      const x = x0 + i * 64;
      const afford = Crafting.canAfford(r);
      this.panel(x, y0, 56, 56, afford ? 0.8 : 0.5);
      ctx.font = '20px serif';
      ctx.textAlign = 'center';
      const icons = { campfire: '🔥', torch: '🕯', wall: '🧱', spike: '⚠', spear: '🗡' };
      ctx.fillText(icons[r.id] || '✦', x + 28, y0 + 26);
      ctx.font = 'bold 11px Georgia, serif';
      ctx.fillStyle = afford ? '#ffe9b8' : '#8a7f68';
      ctx.fillText(r.key, x + 28, y0 + 46);
    });
    if (Crafting.menuOpen) this.drawCraftMenu(g);
  },

  drawCraftMenu(g) {
    const ctx = this.ctx;
    const w = 420, h = 34 + CFG.recipes.length * 44;
    const x = CFG.viewW - w - 16, y = CFG.viewH - 76 - h - 26;
    this.panel(x, y, w, h, 0.88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('Crafting — spend resources to stay alive', x + 16, y + 24);
    CFG.recipes.forEach((r, i) => {
      const ry = y + 34 + i * 44;
      const afford = Crafting.canAfford(r);
      ctx.fillStyle = afford ? '#ffe9b8' : '#8a7f68';
      ctx.font = 'bold 13px Georgia, serif';
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ') || 'free';
      ctx.fillText(`[${r.key}] ${r.name} — ${cost}`, x + 16, ry + 14);
      ctx.fillStyle = '#d8cdb2';
      ctx.font = '12px Georgia, serif';
      ctx.fillText(r.desc, x + 16, ry + 30);
    });
  },

  drawToasts(g) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px Georgia, serif';
    g.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = t.color || '#ffe9b8';
      ctx.fillText(t.text, CFG.viewW / 2, 130 + i * 24);
    });
    ctx.globalAlpha = 1;
  },

  drawDeath(g) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,5,5,0.6)';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('You did not survive the night.', CFG.viewW / 2, CFG.viewH / 2 - 10);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(`You lasted ${g.day} day${g.day === 1 ? '' : 's'}. Press R to try again.`, CFG.viewW / 2, CFG.viewH / 2 + 30);
  },

  drawHelp(g) {
    const ctx = this.ctx;
    const w = 520, h = 250, x = (CFG.viewW - w) / 2, y = (CFG.viewH - h) / 2;
    this.panel(x, y, w, h, 0.92);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('EMBERFALL — how to survive', x + 24, y + 36);
    ctx.fillStyle = '#e8dcc2';
    ctx.font = '15px Georgia, serif';
    const lines = [
      'WASD / arrows — move. Click — gather, chop, attack.',
      'Gather wood, stone and berries by day.',
      'Press 1-5 to craft: campfire, torch, wall, spike trap, spear.',
      'Q — eat a berry. C — crafting details. H — this help.',
      'Wolves hunt at night. Firelight and walls keep them back.',
      'Hunger at zero drains health. Survive as many nights as you can.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, x + 24, y + 66 + i * 26));
  },
};
