/* Mesin platformer kecil untuk Alt F4 dan Pico Park: fisika, tile, jebakan, kunci, pintu, pemain saling berpijak. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Platformer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TS = 32;
  const PW = 22;
  const PH = 28;
  const G = 1800;
  const JUMP = 620;
  const SPEED = 220;
  const KILL_Y_PAD = 200;

  /** Pembuat level: grid karakter. # padat, ^ duri, T lantai jebakan, P duri tersembunyi, f dinding palsu, F tujuan, K kunci, D pintu, c checkpoint. */
  function makeLevel(w, h) {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    const L = {
      w,
      h,
      g,
      spawn: [2, h - 3],
      set: (x, y, c) => {
        if (x >= 0 && x < w && y >= 0 && y < h) g[y][x] = c;
      },
      ground(x0, x1, top) {
        for (let x = x0; x <= x1; x += 1) for (let y = top; y < h; y += 1) L.set(x, y, '#');
      },
      plat(x, y, len) {
        for (let i = 0; i < len; i += 1) L.set(x + i, y, '#');
      },
      spikes(x, y, len) {
        for (let i = 0; i < len; i += 1) L.set(x + i, y, '^');
      },
      pit(x0, x1) {
        for (let x = x0; x <= x1; x += 1)
          for (let y = 0; y < h; y += 1) if (g[y][x] === '#') g[y][x] = '.';
      },
      rows: () => g.map((r) => r.join('')),
    };
    return L;
  }

  const solidAt = (lv, tx, ty, state) => {
    if (tx < 0 || tx >= lv.w) return true;
    if (ty < 0) return false;
    if (ty >= lv.h) return false;
    const c = lv.g[ty][tx];
    if (c === '#') return true;
    if (c === 'T')
      return !(
        state.fallen &&
        state.fallen[`${tx},${ty}`] !== undefined &&
        state.fallen[`${tx},${ty}`] <= state.time
      );
    if (c === 'D') return !state.doorOpen;
    return false;
  };

  function newWorld(level) {
    return { level, time: 0, fallen: {}, popped: {}, doorOpen: false };
  }

  function newPlayer(level, idx = 0) {
    return {
      x: level.spawn[0] * TS + idx * 14,
      y: level.spawn[1] * TS,
      vx: 0,
      vy: 0,
      onGround: false,
      face: 1,
      dead: 0,
      finished: false,
      cp: [level.spawn[0] * TS + idx * 14, level.spawn[1] * TS],
      coyote: 0,
      jumpHeld: false,
      hasKey: false,
      respawn: 0,
      onPlayer: false,
    };
  }

  function overlapTiles(lv, p, fn) {
    const x0 = Math.floor(p.x / TS);
    const x1 = Math.floor((p.x + PW - 1) / TS);
    const y0 = Math.floor(p.y / TS);
    const y1 = Math.floor((p.y + PH - 1) / TS);
    for (let ty = y0; ty <= y1; ty += 1)
      for (let tx = x0; tx <= x1; tx += 1)
        if (tx >= 0 && tx < lv.w && ty >= 0 && ty < lv.h) fn(tx, ty, lv.g[ty][tx]);
  }

  /**
   * Satu langkah fisika. input: {left,right,jump}. others: [{x,y}] pemain lain (bisa dipijak bila world.solidPlayers).
   * Mengembalikan event: {died, finished, keyTaken, doorUnlocked}.
   */
  function step(world, p, input, dt, others = []) {
    const lv = world.level;
    const ev = {};
    world.time += dt;
    if (p.respawn > 0) {
      p.respawn -= dt;
      if (p.respawn <= 0) {
        p.x = p.cp[0];
        p.y = p.cp[1];
        p.vx = 0;
        p.vy = 0;
      }
      return ev;
    }
    if (p.finished) return ev;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = dir * SPEED;
    if (dir) p.face = dir;
    p.coyote = p.onGround ? 0.1 : p.coyote - dt;
    if (input.jump && !p.jumpHeld && p.coyote > 0) {
      p.vy = -JUMP;
      p.coyote = 0;
      p.onGround = false;
    }
    p.jumpHeld = !!input.jump;
    if (!input.jump && p.vy < -200) p.vy += G * dt * 1.5;
    p.vy = Math.min(p.vy + G * dt, 900);

    // horizontal
    p.x += p.vx * dt;
    let hit = false;
    overlapTiles(lv, p, (tx, ty) => {
      if (solidAt(lv, tx, ty, world)) hit = true;
    });
    if (hit) {
      p.x -= p.vx * dt;
      // geser mendekat tanpa menembus
      const sign = Math.sign(p.vx);
      for (let i = 0; i < Math.ceil(Math.abs(p.vx * dt)); i += 1) {
        p.x += sign;
        let h2 = false;
        overlapTiles(lv, p, (tx, ty) => {
          if (solidAt(lv, tx, ty, world)) h2 = true;
        });
        if (h2) {
          p.x -= sign;
          break;
        }
      }
    }
    // vertikal
    const prevBottom = p.y + PH;
    p.y += p.vy * dt;
    p.onGround = false;
    p.onPlayer = false;
    let vhit = false;
    overlapTiles(lv, p, (tx, ty) => {
      if (solidAt(lv, tx, ty, world)) vhit = true;
    });
    if (vhit) {
      const down = p.vy > 0;
      p.y -= p.vy * dt;
      const sign = down ? 1 : -1;
      for (let i = 0; i < Math.ceil(Math.abs(p.vy * dt)) + 1; i += 1) {
        p.y += sign;
        let h2 = false;
        overlapTiles(lv, p, (tx, ty) => {
          if (solidAt(lv, tx, ty, world)) h2 = true;
        });
        if (h2) {
          p.y -= sign;
          break;
        }
      }
      if (down) p.onGround = true;
      p.vy = 0;
    }
    if (world.solidPlayers && p.vy >= 0) {
      for (const o of others) {
        const overlapX = p.x + PW > o.x + 2 && p.x < o.x + PW - 2;
        if (overlapX && prevBottom <= o.y + 8 && p.y + PH >= o.y && p.y + PH <= o.y + 14) {
          p.y = o.y - PH;
          p.vy = 0;
          p.onGround = true;
          p.onPlayer = true;
        }
      }
    }

    // efek petak
    overlapTiles(lv, p, (tx, ty, c) => {
      if (c === '^') ev.died = true;
      if (c === 'P' && world.popped[`${tx},${ty}`]) ev.died = true;
      if (c === 'F') ev.finished = true;
      if (c === 'K' && !p.hasKey && !world.keyTaken) {
        p.hasKey = true;
        ev.keyTaken = true;
      }
      if (c === 'c') p.cp = [tx * TS, ty * TS - (PH - TS)];
    });
    // pintu padat: cukup menempel (jarak 3 px) sambil membawa kunci
    if (p.hasKey && !world.doorOpen) {
      const ax0 = Math.floor((p.x - 3) / TS);
      const ax1 = Math.floor((p.x + PW + 2) / TS);
      for (let ty = Math.floor(p.y / TS); ty <= Math.floor((p.y + PH - 1) / TS); ty += 1)
        for (let tx = ax0; tx <= ax1; tx += 1)
          if (tx >= 0 && tx < lv.w && ty >= 0 && ty < lv.h && lv.g[ty][tx] === 'D')
            ev.doorUnlocked = true;
    }
    // jebakan lantai: mulai runtuh 0.25 dtk setelah diinjak
    const fx0 = Math.floor(p.x / TS);
    const fx1 = Math.floor((p.x + PW - 1) / TS);
    const fy = Math.floor((p.y + PH) / TS);
    if (p.onGround)
      for (let tx = fx0; tx <= fx1; tx += 1)
        if (lv.g[fy] && lv.g[fy][tx] === 'T' && world.fallen[`${tx},${fy}`] === undefined)
          world.fallen[`${tx},${fy}`] = world.time + 0.25;
    // duri tersembunyi muncul saat pemain mendekat
    for (let ty = 0; ty < lv.h; ty += 1)
      for (let tx = Math.max(0, fx0 - 3); tx <= Math.min(lv.w - 1, fx1 + 3); tx += 1)
        if (lv.g[ty][tx] === 'P') world.popped[`${tx},${ty}`] = true;
    if (p.y > lv.h * TS + KILL_Y_PAD) ev.died = true;
    if (ev.died) {
      p.dead += 1;
      p.respawn = 0.6;
      p.hasKey = false;
      p.vx = 0;
      p.vy = 0;
    }
    if (ev.finished) {
      p.finished = true;
    }
    return ev;
  }

  return { TS, PW, PH, SPEED, JUMP, G, makeLevel, newWorld, newPlayer, step, solidAt };
});
