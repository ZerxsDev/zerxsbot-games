/* Pembantu bersama: menghitung state game dari log aksi terurut (semua klien memperoleh hasil yang sama). */
(function (root) {
  'use strict';

  /** Setiap engine punya create(players) dan step(state, seat, action). Aksi tidak sah diabaikan. */
  function run(engine, players, log) {
    let state = engine.create(players);
    for (const entry of log) {
      const seat = players.findIndex((p) => p.num === entry.p);
      if (seat < 0 || !entry.a || typeof entry.a !== 'object') {
        continue;
      }
      try {
        state = engine.step(state, seat, entry.a);
      } catch (error) {
        /* aksi rusak diabaikan */
      }
    }
    return state;
  }

  const api = { run };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.core = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
