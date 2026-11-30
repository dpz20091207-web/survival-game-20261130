// EMBERFALL — tuning and content constants. One place for every number
// the rest of the game balances on: world size, day length, costs, speeds.
const CFG = {
  viewW: 1280,
  viewH: 800,
  worldW: 2600,
  worldH: 1900,
  dayLength: 150, // seconds for one full day/night cycle
  playerSpeed: 215,
  playerRadius: 16,
  gatherRange: 120,
  attackRange: 100,
  spearRange: 150,
  wolfSpeed: 128,
  wolfRadius: 15,
  maxWolves: 6,
  hungerDrain: 100 / 240, // hunger points lost per second (empty in 4 min)
  starveDrain: 2.5, // health lost per second while hunger is 0
  berryHeal: 26, // hunger restored by eating one berry
  wolfDamage: 12,
  wolfAttackCd: 1.2,
  // Day fraction bands: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
  duskStart: 0.5,
  nightStart: 0.58,
  dawnStart: 0.95,
  recipes: [
    { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light that scares wolves' },
    { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2 }, desc: 'Portable light (carry it)' },
    { key: '3', id: 'wall', name: 'Wood Wall', cost: { wood: 4 }, desc: 'Blocks wolves' },
    { key: '4', id: 'spike', name: 'Spike Trap', cost: { wood: 3, stone: 1 }, desc: 'Wounds wolves that step on it' },
    { key: '5', id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'Longer reach, double damage' },
  ],
};
