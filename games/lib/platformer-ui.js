/* Antarmuka platformer: kanvas, kontrol keyboard/sentuh, kamera, sinkronisasi posisi lewat callback. */
(function () {
  'use strict';
  const { TS, PW, PH } = window.Platformer;

  window.PlatformerUI = function PlatformerUI({
    root,
    world,
    ctx,
    onEvent,
    colors,
    label,
    hudText,
  }) {
    const { el, icon } = ZG;
    const canvas = el('canvas', {
      width: 640,
      height: 360,
      role: 'img',
      'aria-label': 'Arena permainan',
    });
    const g = canvas.getContext('2d');
    const input = { left: false, right: false, jump: false };
    const hud = el('div', { class: 'status', role: 'status' });
    const me = window.Platformer.newPlayer(world.level, Number(ctx.slot.slice(1)) - 1);
    const remote = {};

    const hold = (name, node) => {
      const on = (e) => {
        e.preventDefault();
        input[name] = true;
      };
      const off = (e) => {
        e.preventDefault();
        input[name] = false;
      };
      node.addEventListener('pointerdown', on);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => node.addEventListener(t, off));
      return node;
    };
    const keys = {
      ArrowLeft: 'left',
      a: 'left',
      ArrowRight: 'right',
      d: 'right',
      ArrowUp: 'jump',
      w: 'jump',
      ' ': 'jump',
    };
    window.addEventListener('keydown', (e) => {
      if (keys[e.key]) {
        input[keys[e.key]] = true;
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (keys[e.key]) {
        input[keys[e.key]] = false;
      }
    });
    const pad = el(
      'div',
      { class: 'pad' },
      hold(
        'left',
        el(
          'button',
          { class: 'btn big', type: 'button', 'aria-label': 'Kiri' },
          icon('arrow-left'),
        ),
      ),
      hold(
        'jump',
        el(
          'button',
          { class: 'btn big primary', type: 'button', 'aria-label': 'Lompat' },
          icon('arrow-up'),
          'Lompat',
        ),
      ),
      hold(
        'right',
        el(
          'button',
          { class: 'btn big', type: 'button', 'aria-label': 'Kanan' },
          icon('arrow-right'),
        ),
      ),
    );
    ZG.clear(root).append(
      el(
        'div',
        { class: 'wrap' },
        el('div', { class: 'card' }, canvas),
        hud,
        pad,
        el('div', { class: 'card' }, ZG.players(ctx)),
      ),
    );

    ctx.ref.child('data/players').on('value', (snap) => {
      const v = snap.val() || {};
      for (const k of Object.keys(v)) {
        if (k === ctx.slot) continue;
        const r = remote[k] || (remote[k] = { x: v[k].x, y: v[k].y });
        r.tx = v[k].x;
        r.ty = v[k].y;
        r.face = v[k].f;
        r.dead = v[k].d;
        r.finished = v[k].fin;
        r.key = v[k].k;
      }
    });
    ctx.ref.child('data/shared').on('value', (snap) => {
      const v = snap.val() || {};
      world.doorOpen = !!v.doorOpen;
      world.keyTaken = !!v.keyBy;
      world.sharedKeyBy = v.keyBy || '';
      world.winner = v.winner || '';
      world.won = !!v.won;
    });

    let last = performance.now();
    let acc = 0;
    let syncAt = 0;
    function frame(now) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      for (const r of Object.values(remote)) {
        r.x += (r.tx - r.x) * Math.min(1, dt * 12);
        r.y += (r.ty - r.y) * Math.min(1, dt * 12);
      }
      acc += dt;
      const others = Object.values(remote).filter((r) => r.x !== undefined);
      const ev = window.Platformer.step(world, me, input, dt, others);
      if (ev.died || ev.finished || ev.keyTaken || ev.doorUnlocked) onEvent(ev, me);
      if (now - syncAt > 80) {
        syncAt = now;
        ctx.ref.child(`data/players/${ctx.slot}`).set({
          x: Math.round(me.x),
          y: Math.round(me.y),
          f: me.face,
          d: me.dead,
          fin: me.finished,
          k: me.hasKey,
        });
      }
      draw();
      hud.textContent = hudText(me, remote, world);
      requestAnimationFrame(frame);
    }

    function draw() {
      const lv = world.level;
      const camX = Math.max(0, Math.min(lv.w * TS - canvas.width, me.x - canvas.width / 2));
      g.fillStyle = '#fbfaf7';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#ffe9e6';
      for (let x = -((camX * 0.4) % 40); x < canvas.width; x += 40)
        for (let y = 0; y < canvas.height; y += 40) {
          g.beginPath();
          g.arc(x + 20, y + 20, 2, 0, 7);
          g.fill();
        }
      const x0 = Math.floor(camX / TS);
      for (let ty = 0; ty < lv.h; ty += 1)
        for (let tx = x0; tx < x0 + 22 && tx < lv.w; tx += 1) {
          const c = lv.g[ty][tx];
          const px = tx * TS - camX;
          const py = ty * TS;
          if (c === '.' || c === 'S') continue;
          if (c === '#' || c === 'f') {
            g.fillStyle = c === 'f' ? '#2b2b34' : '#1b1b22';
            g.fillRect(px, py, TS, TS);
            g.fillStyle = '#ff5a4f';
            g.fillRect(px, py, TS, 5);
          } else if (c === 'T') {
            if (window.Platformer.solidAt(lv, tx, ty, world)) {
              g.fillStyle = '#1b1b22';
              g.fillRect(px, py, TS, TS);
              g.fillStyle = '#ff5a4f';
              g.fillRect(px, py, TS, 5);
            }
          } else if (c === '^' || (c === 'P' && world.popped[`${tx},${ty}`])) {
            g.fillStyle = '#b42318';
            g.beginPath();
            g.moveTo(px, py + TS);
            g.lineTo(px + TS / 2, py + 4);
            g.lineTo(px + TS, py + TS);
            g.fill();
          } else if (c === 'F') {
            g.fillStyle = '#1b1b22';
            g.fillRect(px + 12, py - TS * 2, 4, TS * 3);
            g.fillStyle = '#1fae8e';
            g.fillRect(px + 16, py - TS * 2, 22, 16);
          } else if (c === 'K' && !world.keyTaken) {
            g.fillStyle = '#f5b301';
            g.beginPath();
            g.arc(px + 16, py + 12, 8, 0, 7);
            g.fill();
            g.fillRect(px + 14, py + 18, 4, 12);
          } else if (c === 'D' && !world.doorOpen) {
            g.fillStyle = '#f5b301';
            g.fillRect(px, py, TS, TS);
            g.strokeStyle = '#1b1b22';
            g.lineWidth = 2;
            g.strokeRect(px + 1, py + 1, TS - 2, TS - 2);
          } else if (c === 'c') {
            g.fillStyle = '#1d7fd6';
            g.fillRect(px + 14, py + 4, 3, TS - 4);
            g.fillRect(px + 14, py + 4, 14, 9);
          }
        }
      const drawP = (p, color, name, ghost) => {
        if (p.respawn > 0) return;
        g.globalAlpha = ghost ? 0.9 : 1;
        g.fillStyle = color;
        g.strokeStyle = '#1b1b22';
        g.lineWidth = 2;
        g.fillRect(p.x - camX, p.y, PW, PH);
        g.strokeRect(p.x - camX, p.y, PW, PH);
        g.fillStyle = '#fff';
        const ex = p.x - camX + (p.face > 0 ? 12 : 3);
        g.fillRect(ex, p.y + 7, 6, 6);
        g.fillStyle = '#1b1b22';
        g.fillRect(ex + (p.face > 0 ? 3 : 0), p.y + 9, 3, 3);
        g.fillStyle = '#1b1b22';
        g.font = '700 11px Poppins, sans-serif';
        g.textAlign = 'center';
        g.fillText(name, p.x - camX + PW / 2, p.y - 6);
        if (p.hasKey || p.key) {
          g.fillStyle = '#f5b301';
          g.beginPath();
          g.arc(p.x - camX + PW / 2, p.y - 16, 6, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
      };
      for (const [k, r] of Object.entries(remote))
        drawP({ x: r.x, y: r.y, face: r.face || 1, key: r.key }, colors[k], k.slice(1), true);
      drawP(me, colors[ctx.slot], ctx.slot.slice(1), false);
    }
    requestAnimationFrame(frame);
    return { me, world, input, remote };
  };
})();
