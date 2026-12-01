/* Mesin Ludo 2-4 pemain. rel -1 = di markas, 0..50 = jalur utama, 51..55 = lorong rumah, 56 = selesai. */
(function (root) {
  'use strict';

  const COLORS = ['red', 'green', 'yellow', 'blue'];
  const TRACK = [];
  const add = (list) => list.forEach((cell) => TRACK.push(cell));
  const seq = (a, b, fixed, axis) => {
    const out = [];
    const step = a <= b ? 1 : -1;
    for (let v = a; v !== b + step; v += step) out.push(axis === 'x' ? [v, fixed] : [fixed, v]);
    return out;
  };
  add(seq(1, 5, 6, 'x'));
  add(seq(5, 0, 6, 'y'));
  add([
    [7, 0],
    [8, 0],
  ]);
  add(seq(1, 5, 8, 'y'));
  add(seq(9, 14, 6, 'x'));
  add([
    [14, 7],
    [14, 8],
  ]);
  add(seq(13, 9, 8, 'x'));
  add(seq(9, 14, 8, 'y'));
  add([
    [7, 14],
    [6, 14],
  ]);
  add(seq(13, 9, 6, 'y'));
  add(seq(5, 0, 8, 'x'));
  add([
    [0, 7],
    [0, 6],
  ]);

  const HOME_LANE = {
    red: [
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
      [5, 7],
    ],
    green: [
      [7, 1],
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5],
    ],
    yellow: [
      [13, 7],
      [12, 7],
      [11, 7],
      [10, 7],
      [9, 7],
    ],
    blue: [
      [7, 13],
      [7, 12],
      [7, 11],
      [7, 10],
      [7, 9],
    ],
  };
  const BASE = {
    red: [
      [1, 1],
      [4, 1],
      [1, 4],
      [4, 4],
    ],
    green: [
      [10, 1],
      [13, 1],
      [10, 4],
      [13, 4],
    ],
    yellow: [
      [10, 10],
      [13, 10],
      [10, 13],
      [13, 13],
    ],
    blue: [
      [1, 10],
      [4, 10],
      [1, 13],
      [4, 13],
    ],
  };
  const FINISH = { red: [6, 7], green: [7, 6], yellow: [8, 7], blue: [7, 8] };

  const absIndex = (color, rel) => (13 * color + rel) % 52;
  const isSafe = (abs) => abs % 13 === 0 || abs % 13 === 8;

  function cellOf(color, rel, tokenIndex) {
    if (rel < 0) return BASE[COLORS[color]][tokenIndex];
    if (rel <= 50) return TRACK[absIndex(color, rel)];
    if (rel <= 55) return HOME_LANE[COLORS[color]][rel - 51];
    return FINISH[COLORS[color]];
  }

  function movable(s, seat, d) {
    const out = [];
    s.tokens[seat].forEach((rel, k) => {
      if (rel === -1 ? d === 6 : rel + d <= 56) out.push(k);
    });
    return out;
  }

  const nextSeat = (s) => (s.turn + 1) % s.n;

  const engine = {
    min: 2,
    max: 4,
    create(players) {
      const n = players.length;
      const colors = n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
      return {
        n,
        colors,
        tokens: colors.map(() => [-1, -1, -1, -1]),
        turn: 0,
        dice: null,
        sixes: 0,
        phase: 'roll',
        movable: [],
        winner: -1,
        note: '',
        moves: 0,
      };
    },
    step(s, seat, a) {
      if (s.phase === 'over' || seat !== s.turn) return s;
      if (a.t === 'roll' && s.phase === 'roll') {
        const d = Math.trunc(Number(a.v));
        if (!(d >= 1 && d <= 6)) return s;
        const sixes = d === 6 ? s.sixes + 1 : 0;
        if (sixes >= 3) {
          return {
            ...s,
            dice: d,
            sixes: 0,
            turn: nextSeat(s),
            movable: [],
            note: 'Tiga angka 6 berturut-turut, giliran hangus.',
          };
        }
        const options = movable(s, seat, d);
        if (!options.length) {
          return { ...s, dice: d, sixes: 0, turn: nextSeat(s), movable: [], note: 'Tidak ada bidak yang bisa jalan.' };
        }
        return { ...s, dice: d, sixes, phase: 'move', movable: options, note: '' };
      }
      if (a.t === 'move' && s.phase === 'move' && s.movable.includes(a.k)) {
        const d = s.dice;
        const tokens = s.tokens.map((row) => row.slice());
        const rel = tokens[seat][a.k];
        const next = rel === -1 ? 0 : rel + d;
        tokens[seat][a.k] = next;
        let captured = 0;
        const color = s.colors[seat];
        if (next <= 50 && !isSafe(absIndex(color, next))) {
          const target = absIndex(color, next);
          s.colors.forEach((c, other) => {
            if (other === seat) return;
            tokens[other].forEach((r, k) => {
              if (r >= 0 && r <= 50 && absIndex(c, r) === target) {
                tokens[other][k] = -1;
                captured += 1;
              }
            });
          });
        }
        const finished = next === 56;
        if (tokens[seat].every((r) => r === 56)) {
          return { ...s, tokens, phase: 'over', winner: seat, movable: [], moves: s.moves + 1, note: '' };
        }
        const extra = d === 6 || captured > 0 || finished;
        return {
          ...s,
          tokens,
          phase: 'roll',
          movable: [],
          turn: extra ? seat : nextSeat(s),
          sixes: extra && d === 6 ? s.sixes : 0,
          moves: s.moves + 1,
          note: captured
            ? 'Menangkap bidak lawan, main lagi.'
            : finished
              ? 'Bidak sampai rumah, main lagi.'
              : d === 6
                ? 'Angka 6, main lagi.'
                : '',
        };
      }
      return s;
    },
  };

  const api = { engine, TRACK, HOME_LANE, BASE, FINISH, COLORS, cellOf, absIndex, isSafe, movable };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.ludo = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
