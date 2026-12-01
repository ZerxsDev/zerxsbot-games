/* Level Alt F4: lintasan dengan jebakan konyol. Semua jebakan bisa dilewati jika pemain terus bergerak dan melompat tepat waktu. */
(function (root) {
  'use strict';

  const G = 420;
  const level = {
    width: 4300,
    height: 480,
    spawn: { x: 60, y: G - 32 },
    checkpoints: [{ x: 60 }, { x: 1500 }, { x: 2900 }],
    goal: { x: 4180, y: G - 100, w: 40, h: 100 },
    ground: [
      [0, 700],
      [820, 1250],
      [1360, 2150],
      [2300, 2950],
      [3100, 4300],
    ],
    walls: [
      { x: 1000, y: G - 40, w: 40, h: 40 },
      { x: 1800, y: G - 80, w: 40, h: 80 },
      { x: 3500, y: G - 80, w: 40, h: 80 },
      { x: 3560, y: G - 40, w: 40, h: 40 },
    ],
    platforms: [
      { x: 2150, y: G - 40, w: 150, h: 20 },
      { x: 2950, y: G - 40, w: 150, h: 20 },
    ],
    collapse: [
      { id: 'c1', x: 700, y: G, w: 40, h: 60, delay: 22 },
      { id: 'c2', x: 740, y: G, w: 40, h: 60, delay: 22 },
      { id: 'c3', x: 780, y: G, w: 40, h: 60, delay: 22 },
    ],
    fakes: [{ x: 1250, y: G, w: 110, h: 60 }],
    hazards: [
      { x: 580, y: G - 20, w: 40, h: 20 },
      { x: 1650, y: G - 20, w: 40, h: 20 },
      { x: 2700, y: G - 20, w: 40, h: 20 },
      { x: 3300, y: G - 20, w: 40, h: 20 },
    ],
    pops: [
      { id: 'p1', trigger: 1860, x: 2000, y: G - 20, w: 40, h: 20 },
      { id: 'p2', trigger: 3620, x: 3760, y: G - 20, w: 40, h: 20 },
    ],
    falls: [
      { id: 'f1', trigger: 300, x: 470, w: 40, h: 40, landY: G - 40 },
      { id: 'f2', trigger: 2400, x: 2570, w: 40, h: 40, landY: G - 40 },
    ],
    signs: [
      { x: 160, text: 'Tekan Alt+F4 untuk lompat lebih tinggi' },
      { x: 1100, text: 'Lantai di depan aman. Percayalah.' },
      { x: 3000, text: 'Hampir sampai. Mungkin.' },
    ],
  };

  function createWorld() {
    return { collapse: {}, popped: {}, fall: {} };
  }

  function activeSolids(world) {
    const solids = [];
    level.ground.forEach(([a, b]) => solids.push({ x: a, y: G, w: b - a, h: 60 }));
    level.walls.forEach((w) => solids.push(w));
    level.platforms.forEach((w) => solids.push(w));
    level.collapse.forEach((c) => {
      if ((world.collapse[c.id] || 0) < c.delay) solids.push(c);
    });
    level.falls.forEach((f) => {
      const y = fallY(world, f);
      if (y >= f.landY) solids.push({ x: f.x, y: f.landY, w: f.w, h: f.h });
    });
    return solids;
  }

  function fallY(world, f) {
    const t = world.fall[f.id];
    if (t === undefined) return -100;
    return Math.min(f.landY, -f.h + t * 22);
  }

  function activeHazards(world) {
    const out = level.hazards.slice();
    level.pops.forEach((p) => {
      if (world.popped[p.id]) out.push(p);
    });
    level.falls.forEach((f) => {
      const y = fallY(world, f);
      if (y > -f.h && y < f.landY) out.push({ x: f.x, y, w: f.w, h: f.h });
    });
    return out;
  }

  /** Dipanggil tiap frame sebelum fisika: memicu jebakan berdasarkan posisi pemain. */
  function tick(world, p, solids) {
    level.pops.forEach((pop) => {
      if (p.x >= pop.trigger) world.popped[pop.id] = true;
    });
    level.falls.forEach((f) => {
      if (p.x >= f.trigger && world.fall[f.id] === undefined) world.fall[f.id] = 0;
      if (world.fall[f.id] !== undefined && world.fall[f.id] < 60) world.fall[f.id] += 1;
    });
    if (p.onGround) {
      level.collapse.forEach((c) => {
        const standing = p.x + p.w > c.x && p.x < c.x + c.w && Math.abs(p.y + p.h - c.y) < 2;
        if (standing || (world.collapse[c.id] || 0) > 0) world.collapse[c.id] = (world.collapse[c.id] || 0) + 1;
      });
    }
  }

  const api = { level, createWorld, activeSolids, activeHazards, tick, fallY, G };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.altf4 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
