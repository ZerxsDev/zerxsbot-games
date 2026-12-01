/* Level Pico Park: kerja sama wajib. Jembatan sementara, kunci di ledge tinggi, gerbang dua pelat, pintu untuk semua. */
(function (root) {
  'use strict';

  const G = 420;
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  const level = {
    width: 3000,
    height: 480,
    killY: 500,
    spawns: [{ x: 60 }, { x: 100 }, { x: 140 }, { x: 180 }],
    checkpointX: 1020,
    ground: [
      [0, 700],
      [1000, 3000],
    ],
    bridge: { x: 700, y: G, w: 300, h: 20, openMs: 7000 },
    button: { x: 540, y: G - 12, w: 80, h: 12 },
    ledge: { x: 1500, y: 290, w: 140, h: 20 },
    key: { x: 1562, y: 258, w: 16, h: 16 },
    plateA: { x: 2000, y: G - 12, w: 80, h: 12 },
    plateB: { x: 2300, y: G - 12, w: 80, h: 12 },
    gate: { x: 2200, y: 240, w: 20, h: 180 },
    hazards: [
      { x: 1800, y: G - 20, w: 60, h: 20 },
      { x: 2600, y: G - 20, w: 40, h: 20 },
    ],
    door: { x: 2860, y: G - 90, w: 60, h: 90 },
    signs: [
      { x: 330, text: 'Injak tombol agar jembatan muncul 7 detik' },
      { x: 1330, text: 'Kunci ada di ledge. Saling tumpuk.' },
      { x: 1900, text: 'Satu orang tahan pelat agar gerbang terbuka' },
    ],
  };

  const pressed = (rect, bodies) => bodies.some((b) => overlap(b, rect));
  const gateOpen = (bodies) => pressed(level.plateA, bodies) || pressed(level.plateB, bodies);
  const bridgeOpen = (nowMs, bridgeAt) =>
    Boolean(bridgeAt) && nowMs - bridgeAt >= 0 && nowMs - bridgeAt < level.bridge.openMs;

  function solids(bodies, nowMs, bridgeAt) {
    const list = level.ground.map(([a, b]) => ({ x: a, y: G, w: b - a, h: 60 }));
    list.push(level.ledge);
    if (bridgeOpen(nowMs, bridgeAt)) list.push(level.bridge);
    if (!gateOpen(bodies)) list.push(level.gate);
    return list;
  }

  const hazardHit = (p) => p.y > level.killY || level.hazards.some((h) => overlap(p, h));

  const api = { level, overlap, pressed, gateOpen, bridgeOpen, solids, hazardHit, G };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.pico = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
