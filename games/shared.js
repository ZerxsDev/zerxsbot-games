/* Pustaka bersama game multiplayer ZerxsBot (Firebase Realtime Database). */
(function () {
  'use strict';

  const ZG = (window.ZG = {});
  ZG.q = new URLSearchParams(location.search);
  ZG.$ = (s, r = document) => r.querySelector(s);

  ZG.el = function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'disabled') e.disabled = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else e.append(c.nodeType ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return e;
  };
  ZG.icon = (n) => ZG.el('i', { class: `fa-solid fa-${n}`, 'aria-hidden': 'true' });
  ZG.clear = (e) => {
    while (e.firstChild) e.removeChild(e.firstChild);
    return e;
  };
  ZG.toast = (m) => {
    const t = ZG.el('div', { class: 'toast', role: 'status', text: m });
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  };
  ZG.pick = (a) => a[Math.floor(Math.random() * a.length)];
  ZG.shuffle = (a) => {
    const r = [...a];
    for (let i = r.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  };

  ZG.TRUTHS = [
    'Apa hal paling memalukan yang pernah kamu alami di depan umum?',
    'Siapa orang terakhir yang kamu stalking di media sosial?',
    'Apa kebohongan terbesar yang pernah kamu ceritakan ke orang tua?',
    'Kebiasaan aneh apa yang kamu lakukan saat sendirian?',
    'Siapa teman di grup ini yang menurutmu paling lucu, dan kenapa?',
    'Apa makanan yang kamu pura-pura suka padahal tidak?',
    'Pernahkah kamu menyesal membalas chat seseorang? Ceritakan.',
    'Apa mimpi teraneh yang masih kamu ingat?',
    'Apa hal yang paling kamu takuti sekarang?',
    'Apa rahasia kecil yang belum pernah kamu ceritakan di grup ini?',
    'Lagu apa yang paling sering kamu putar diam-diam?',
    'Apa pekerjaan impianmu waktu kecil?',
    'Hal apa yang ingin kamu ubah dari dirimu sendiri?',
    'Apa barang termahal yang pernah kamu hilangkan?',
    'Siapa yang terakhir kali membuatmu tertawa terbahak-bahak?',
    'Apa aplikasi yang paling lama kamu pakai dalam sehari?',
    'Pernah pura-pura sakit supaya tidak masuk? Kapan?',
    'Apa sifat temanmu yang paling sering membuatmu kesal?',
    'Apa pencapaian yang paling kamu banggakan?',
    'Kalau bisa pindah ke kota lain, kamu pilih kota mana?',
  ];
  ZG.DARES = [
    'Kirim pesan suara menyanyikan satu bait lagu favoritmu.',
    'Ganti foto profil WhatsApp dengan foto lucu pilihan grup selama 10 menit.',
    'Tirukan suara hewan pilihan grup lewat voice note.',
    'Ketik pesan berikutnya di grup hanya memakai huruf kapital selama 5 menit.',
    'Ceritakan lelucon dan buat satu orang tertawa.',
    'Kirim selfie dengan ekspresi paling konyol.',
    'Panggil nama teman di grup dengan gaya presenter berita.',
    'Kirim voice note berisi tiga fakta unik tentang dirimu.',
    'Tulis puisi dua baris untuk pemain di sebelahmu.',
    'Berbicara dengan aksen daerah pilihan grup di voice note berikutnya.',
    'Kirim stiker paling aneh yang kamu punya.',
    'Tebak lagu dari 3 kata yang diberikan pemain lain.',
    'Lakukan 10 kali push-up lalu kirim buktinya.',
    'Jelaskan film favoritmu tanpa menyebut judulnya.',
    'Puji semua pemain di grup dengan satu kalimat tulus.',
    'Kirim voice note tertawa selama 5 detik tanpa berhenti.',
  ];

  function fail(root, msg) {
    ZG.clear(root).append(
      ZG.el(
        'div',
        { class: 'wrap' },
        ZG.el(
          'div',
          { class: 'card' },
          ZG.el('h2', { text: 'ZerxsBot' }),
          ZG.el('p', { class: 'status err', role: 'alert', text: msg }),
        ),
      ),
    );
  }

  const label = (s) =>
    `Pemain ${s.slot.slice(1)} (+${String(s.number).slice(0, 2)}...${String(s.number).slice(-4)})`;
  ZG.label = label;

  /**
   * Siklus hidup room: koneksi, lobby, lalu render game.
   * opts: { game, title, icon, min, max, init(room) -> data awal, render(ctx), realtime }
   */
  ZG.start = async function start(opts) {
    const root = document.getElementById('app');
    const cfg = window.ZERXS_FIREBASE;
    const roomId = ZG.q.get('room') || '';
    const slot = ZG.q.get('slot') || '';
    if (!window.firebase)
      return fail(
        root,
        'Pustaka Firebase gagal dimuat. Periksa koneksi internetmu lalu muat ulang.',
      );
    if (!cfg || /ISI_/.test(cfg.databaseURL))
      return fail(root, 'Firebase belum dikonfigurasi di firebase-config.js.');
    if (!/^[a-z0-9]{12,20}$/.test(roomId) || !/^p[1-6]$/.test(slot))
      return fail(root, 'Link game tidak valid. Mulai game lewat perintah di grup WhatsApp.');

    firebase.initializeApp(cfg);
    const ref = firebase.database().ref(`rooms/${roomId}`);
    let first;
    try {
      first = await ref.once('value');
    } catch {
      return fail(root, 'Tidak bisa terhubung ke server game. Coba lagi sebentar lagi.');
    }
    const room0 = first.val();
    if (!room0 || room0.game !== opts.game || !room0.slots || !room0.slots[slot])
      return fail(root, 'Room tidak ditemukan atau sudah kedaluwarsa.');

    const joined = ref.child(`slots/${slot}/joined`);
    joined.onDisconnect().set(false);
    joined.set(true);

    const dataRef = ref.child('data');
    const ctxBase = {
      ref,
      dataRef,
      slot,
      root,
      opts,
      roomId,
      set: (path, v) => dataRef.child(path).set(v),
      update: (o) => dataRef.update(o),
      tx: (path, fn) => dataRef.child(path).transaction(fn),
      txAll: (fn) => dataRef.transaction(fn),
      label,
    };
    let rendered = false;

    ref.on('value', (snap) => {
      const room = snap.val();
      if (!room) return fail(root, 'Room dihapus.');
      const slots = Object.keys(room.slots)
        .sort()
        .map((k) => ({ slot: k, ...room.slots[k] }));
      const ctx = {
        ...ctxBase,
        room,
        data: room.data || {},
        slots,
        isHost: slot === 'p1',
        me: room.slots[slot],
      };
      if (room.state === 'lobby') {
        rendered = false;
        return renderLobby(ctx);
      }
      if (opts.realtime) {
        if (!rendered) {
          rendered = true;
          opts.render(ctx);
        }
        return undefined;
      }
      rendered = true;
      return opts.render(ctx);
    });

    function renderLobby(ctx) {
      const { room, slots } = ctx;
      const ready = slots.filter((s) => s.joined).length;
      const list = slots.map((s) =>
        ZG.el(
          'div',
          { class: `player${s.slot === slot ? ' me' : ''}` },
          ZG.el('span', { class: `dot c${s.color}` }),
          ZG.el('span', { text: label(s) + (s.slot === 'p1' ? ' - pemandu' : '') }),
          ZG.el('span', {
            class: `badge ${s.joined ? 'ok' : 'off'}`,
            style: 'margin-left:auto',
            text: s.joined ? 'Siap' : 'Menunggu',
          }),
        ),
      );
      const start = ZG.el(
        'button',
        {
          class: 'btn primary big',
          type: 'button',
          disabled: !(ctx.isHost && ready === slots.length),
        },
        ZG.icon('play'),
        'Mulai game',
      );
      start.onclick = () =>
        ref.update({
          state: 'playing',
          data: opts.init ? opts.init(room, slots) : {},
          startedAt: firebase.database.ServerValue.TIMESTAMP,
        });
      ZG.clear(root).append(
        ZG.el(
          'div',
          { class: 'wrap' },
          ZG.el(
            'div',
            { class: 'card' },
            ZG.el(
              'div',
              { class: 'row between' },
              ZG.el('h1', { text: opts.title }),
              ZG.el('span', { class: 'badge' }, `${ready}/${slots.length} siap`),
            ),
            ZG.el('p', {
              class: 'muted',
              text: 'Tunggu semua pemain membuka link masing-masing. Pemain 1 menekan Mulai.',
            }),
          ),
          ZG.el('div', { class: 'card players' }, list),
          ctx.isHost
            ? start
            : ZG.el('p', { class: 'status', text: 'Menunggu pemain 1 memulai game...' }),
        ),
      );
    }
  };

  ZG.players = (ctx) =>
    ZG.el(
      'div',
      { class: 'players' },
      ctx.slots.map((s) =>
        ZG.el(
          'div',
          { class: `player${s.slot === ctx.slot ? ' me' : ''}` },
          ZG.el('span', { class: `dot c${s.color}` }),
          ZG.el('span', { text: label(s) }),
          ZG.el('span', {
            class: `badge ${s.joined ? 'ok' : 'off'}`,
            style: 'margin-left:auto',
            text: s.joined ? 'Online' : 'Keluar',
          }),
        ),
      ),
    );

  ZG.head = (title, extra) =>
    ZG.el(
      'div',
      { class: 'card' },
      ZG.el('div', { class: 'row between' }, ZG.el('h1', { text: title }), extra || null),
    );
})();
