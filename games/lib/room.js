/* Penghubung game multiplayer ke Firebase Realtime Database (SDK compat dari CDN gstatic). */
(function (root) {
  'use strict';

  const params = new URLSearchParams(location.search);
  const roomId = (params.get('room') || '').replace(/[^a-f0-9]/gi, '');
  const me = (params.get('p') || '').replace(/\D/g, '');
  const token = (params.get('t') || '').replace(/[^a-f0-9]/gi, '');

  const Room = { roomId, me, players: [], meta: null, offset: 0 };
  Room.now = () => Date.now() + Room.offset;

  Room.connect = async function connect() {
    const cfg = root.ZERXS_FIREBASE || {};
    if (!roomId || !me || !token) {
      throw new Error('Link game tidak lengkap. Buka game dari link yang dikirim bot di grup.');
    }
    if (!cfg.databaseURL || !cfg.apiKey) {
      throw new Error('Firebase belum dikonfigurasi. Isi games/firebase-config.js.');
    }
    root.firebase.initializeApp(cfg);
    let uid;
    try {
      uid = (await root.firebase.auth().signInAnonymously()).user.uid;
    } catch (error) {
      throw new Error('Login anonim Firebase gagal. Aktifkan Authentication > Anonymous di Firebase Console.');
    }
    const db = root.firebase.database();
    db.ref('.info/serverTimeOffset').on('value', (snap) => {
      Room.offset = snap.val() || 0;
    });
    const base = db.ref(`rooms/${roomId}`);
    try {
      await db.ref(`claimReq/${roomId}/${me}`).set({ uid, t: token });
      await base.child(`claims/${me}`).set(uid);
      await base.child(`uids/${uid}`).set(me);
    } catch (error) {
      throw new Error('Link tidak valid atau room sudah kedaluwarsa. Minta bot membuat room baru.');
    }
    const snap = await base.once('value');
    if (!snap.exists()) {
      throw new Error('Room tidak ditemukan atau sudah kedaluwarsa.');
    }
    const meta = snap.val();
    Room.db = db;
    Room.base = base;
    Room.uid = uid;
    Room.meta = meta;
    Room.players = Object.entries(meta.players || {})
      .map(([num, p]) => ({ num, name: p.name, seat: p.seat }))
      .sort((a, b) => a.seat - b.seat);
    Room.mySeat = Room.players.findIndex((p) => p.num === me);
    if (Room.mySeat < 0) {
      throw new Error('Nomor kamu tidak terdaftar di room ini.');
    }
    return Room;
  };

  const stamp = () => root.firebase.database.ServerValue.TIMESTAMP;

  /** Daftar aksi terurut berdasarkan kunci push, dikirim penuh tiap ada perubahan agar semua klien menghitung hasil yang sama. */
  Room.onLog = (callback) => {
    Room.base
      .child('log')
      .orderByKey()
      .on('value', (snap) => {
        const list = [];
        snap.forEach((child) => {
          list.push({ id: child.key, ...child.val() });
        });
        callback(list);
      });
  };
  Room.send = (action) => Room.base.child('log').push({ p: me, a: action, ts: stamp() });

  let lastPresence = 0;
  Room.setPresence = (data, force) => {
    const now = Date.now();
    if (!force && now - lastPresence < 90) {
      return;
    }
    lastPresence = now;
    Room.base.child(`presence/${me}`).set({ ...data, ts: stamp() });
  };
  Room.onPresence = (callback) => Room.base.child('presence').on('value', (snap) => callback(snap.val() || {}));
  Room.onShared = (callback) => Room.base.child('shared').on('value', (snap) => callback(snap.val() || {}));
  Room.transaction = (path, update) => Room.base.child(`shared/${path}`).transaction(update);
  Room.setShared = (path, value) => Room.base.child(`shared/${path}`).set(value);
  Room.onStatus = (callback) => Room.base.child('status').on('value', (snap) => callback(snap.val()));
  Room.setStatus = (value) => Room.base.child('status').set(value);
  Room.getPrivate = async () => (await Room.db.ref(`private/${roomId}/${me}`).once('value')).val();
  Room.getReveal = async () => (await Room.db.ref(`reveal/${roomId}`).once('value')).val();

  Room.showError = (message) => {
    const el = document.getElementById('roomError');
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  };

  root.Room = Room;
})(typeof window !== 'undefined' ? window : globalThis);
