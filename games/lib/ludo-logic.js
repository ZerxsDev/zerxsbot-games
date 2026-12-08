/* Aturan Ludo: papan 15x15, 52 petak jalur utama, 5 petak kolom rumah, bidak butuh angka 6 untuk keluar. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Ludo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PATH = [];
  const add = (c, r) => PATH.push([c, r]);
  for (let c = 0; c <= 5; c += 1) add(c, 6);
  for (let r = 5; r >= 0; r -= 1) add(6, r);
  add(7, 0);
  for (let r = 0; r <= 5; r += 1) add(8, r);
  for (let c = 9; c <= 14; c += 1) add(c, 6);
  add(14, 7);
  for (let c = 14; c >= 9; c -= 1) add(c, 8);
  for (let r = 9; r <= 14; r += 1) add(8, r);
  add(7, 14);
  for (let r = 14; r >= 9; r -= 1) add(6, r);
  for (let c = 5; c >= 0; c -= 1) add(c, 8);
  add(0, 7);

  const START = [1, 14, 27, 40];
  const SAFE = new Set([1, 14, 27, 40, 9, 22, 35, 48]);
  const HOME = [
    [
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
      [5, 7],
    ],
    [
      [7, 1],
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5],
    ],
    [
      [13, 7],
      [12, 7],
      [11, 7],
      [10, 7],
      [9, 7],
    ],
    [
      [7, 13],
      [7, 12],
      [7, 11],
      [7, 10],
      [7, 9],
    ],
  ];
  const BASE = [
    [
      [2, 2],
      [4, 2],
      [2, 4],
      [4, 4],
    ],
    [
      [10, 2],
      [12, 2],
      [10, 4],
      [12, 4],
    ],
    [
      [10, 10],
      [12, 10],
      [10, 12],
      [12, 12],
    ],
    [
      [2, 10],
      [4, 10],
      [2, 12],
      [4, 12],
    ],
  ];
  const NAMES = ['Merah', 'Hijau', 'Kuning', 'Biru'];
  const FINISH = 56;

  const colorsFor = (n) => (n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3]);

  function create(slots) {
    const cols = colorsFor(slots.length);
    const tokens = {};
    const colorOf = {};
    slots.forEach((s, i) => {
      tokens[s] = [-1, -1, -1, -1];
      colorOf[s] = cols[i];
    });
    return {
      slots: [...slots],
      tokens,
      colorOf,
      turn: slots[0],
      phase: 'roll',
      dice: 0,
      sixes: 0,
      winner: '',
      log: 'Pemain pertama silakan lempar dadu.',
    };
  }

  const mainIndex = (color, step) => (START[color] + step) % 52;

  /** Koordinat petak [kolom, baris] sebuah bidak. */
  function cell(color, step, tokenIdx) {
    if (step < 0) return BASE[color][tokenIdx];
    if (step <= 50) return PATH[mainIndex(color, step)];
    if (step < FINISH) return HOME[color][step - 51];
    return [7, 7];
  }

  function legalTokens(state, slot = state.turn) {
    if (state.phase !== 'move' || slot !== state.turn) return [];
    const out = [];
    state.tokens[slot].forEach((step, i) => {
      if (step === FINISH) return;
      if (step < 0) {
        if (state.dice === 6) out.push(i);
      } else if (step + state.dice <= FINISH) out.push(i);
    });
    return out;
  }

  const nextSlot = (state) =>
    state.slots[(state.slots.indexOf(state.turn) + 1) % state.slots.length];
  const clone = (s) => JSON.parse(JSON.stringify(s));

  function roll(state, slot, value) {
    if (state.winner || state.turn !== slot || state.phase !== 'roll') return state;
    const s = clone(state);
    s.dice = value;
    s.sixes = value === 6 ? s.sixes + 1 : 0;
    s.phase = 'move';
    if (s.sixes >= 3) {
      s.log = `${NAMES[s.colorOf[slot]]} dapat angka 6 tiga kali berturut-turut. Giliran hangus.`;
      return pass(s);
    }
    if (!legalTokens(s, slot).length) {
      s.log = `${NAMES[s.colorOf[slot]]} dapat ${value}, tidak ada bidak yang bisa jalan.`;
      return pass(s, value === 6);
    }
    s.log = `${NAMES[s.colorOf[slot]]} dapat ${value}. Pilih bidak yang akan dijalankan.`;
    return s;
  }

  function pass(s, again = false) {
    s.phase = 'roll';
    if (!again) {
      s.turn = nextSlot(s);
      s.sixes = 0;
    }
    s.dice = again ? s.dice : 0;
    return s;
  }

  function move(state, slot, idx) {
    if (!legalTokens(state, slot).includes(idx)) return state;
    const s = clone(state);
    const color = s.colorOf[slot];
    const cur = s.tokens[slot][idx];
    const dest = cur < 0 ? 0 : cur + s.dice;
    s.tokens[slot][idx] = dest;
    let note = `${NAMES[color]} jalan ${cur < 0 ? 'keluar dari markas' : `${s.dice} langkah`}.`;
    if (dest <= 50) {
      const mi = mainIndex(color, dest);
      if (!SAFE.has(mi)) {
        for (const other of s.slots) {
          if (other === slot) continue;
          const oc = s.colorOf[other];
          s.tokens[other] = s.tokens[other].map((st) => {
            if (st >= 0 && st <= 50 && mainIndex(oc, st) === mi) {
              note = `${NAMES[color]} memakan bidak ${NAMES[oc]}!`;
              return -1;
            }
            return st;
          });
        }
      }
    }
    if (dest === FINISH) note = `Satu bidak ${NAMES[color]} sampai tujuan!`;
    s.log = note;
    if (s.tokens[slot].every((t) => t === FINISH)) {
      s.winner = slot;
      s.phase = 'over';
      s.log = `${NAMES[color]} menang!`;
      return s;
    }
    return pass(s, s.dice === 6 || dest === FINISH);
  }

  return {
    PATH,
    START,
    SAFE,
    HOME,
    BASE,
    NAMES,
    FINISH,
    colorsFor,
    create,
    cell,
    mainIndex,
    legalTokens,
    roll,
    move,
  };
});
