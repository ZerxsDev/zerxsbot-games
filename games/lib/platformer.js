/* Fisika platformer sederhana (60 fps, satuan piksel) dipakai Alt F4 dan Pico Park. */
(function (root) {
  'use strict';

  const P = { w: 24, h: 32, speed: 3.6, gravity: 0.55, jump: 11.2, maxFall: 14, coyote: 6 };

  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function makePlayer(x, y) {
    return { x, y, w: P.w, h: P.h, vx: 0, vy: 0, onGround: false, coyote: 99, jumpHeld: false, face: 1, dead: false };
  }

  /**
   * Solid bertanda oneway (dipakai untuk pemain lain) hanya bisa dipijak dari atas:
   * pemain boleh saling melewati secara horizontal, tapi bisa berdiri di kepala pemain lain.
   */
  function step(p, input, solids) {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = dir * P.speed;
    if (dir) p.face = dir;
    if (input.jump && !p.jumpHeld && p.coyote < P.coyote) {
      p.vy = -P.jump;
      p.coyote = 99;
    }
    p.jumpHeld = Boolean(input.jump);
    p.vy = Math.min(P.maxFall, p.vy + P.gravity);

    p.x += p.vx;
    for (const s of solids) {
      if (!s.oneway && overlap(p, s)) p.x = p.vx > 0 ? s.x - p.w : p.vx < 0 ? s.x + s.w : p.x;
    }
    const prevBottom = p.y + p.h;
    p.y += p.vy;
    p.onGround = false;
    for (const s of solids) {
      if (!overlap(p, s)) continue;
      if (s.oneway) {
        if (p.vy > 0 && prevBottom <= s.y + 1) {
          p.y = s.y - p.h;
          p.onGround = true;
          p.vy = 0;
        }
      } else if (p.vy > 0) {
        p.y = s.y - p.h;
        p.onGround = true;
        p.vy = 0;
      } else if (p.vy < 0) {
        p.y = s.y + s.h;
        p.vy = 0;
      }
    }
    p.coyote = p.onGround ? 0 : p.coyote + 1;
    return p;
  }

  const api = { P, overlap, makePlayer, step };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.platformer = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
