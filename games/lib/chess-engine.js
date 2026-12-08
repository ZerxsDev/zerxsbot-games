/* Mesin catur lengkap: langkah legal, skak, skakmat, stalemate, rokade, en passant, promosi. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Chess = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const isWhite = (p) => p && p === p.toUpperCase();
  const colorOf = (p) => (p ? (isWhite(p) ? 'w' : 'b') : null);
  const sqName = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
  const sqIndex = (s) => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0]);

  function fromFen(fen = START_FEN) {
    const [place, turn, castling, ep, half, full] = fen.split(' ');
    const board = [];
    for (const ch of place.replace(/\//g, '')) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i += 1) board.push(null);
      else board.push(ch);
    }
    return {
      board,
      turn,
      castling: castling === '-' ? '' : castling,
      ep: ep === '-' ? -1 : sqIndex(ep),
      half: Number(half || 0),
      full: Number(full || 1),
    };
  }

  function toFen(s) {
    let out = '';
    for (let r = 0; r < 8; r += 1) {
      let empty = 0;
      for (let f = 0; f < 8; f += 1) {
        const p = s.board[r * 8 + f];
        if (!p) empty += 1;
        else {
          if (empty) out += empty;
          empty = 0;
          out += p;
        }
      }
      if (empty) out += empty;
      if (r < 7) out += '/';
    }
    return `${out} ${s.turn} ${s.castling || '-'} ${s.ep < 0 ? '-' : sqName(s.ep)} ${s.half} ${s.full}`;
  }

  const KN = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  const KG = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ];
  const DIAG = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  const ORTH = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  function attacked(board, sq, by) {
    const r = Math.floor(sq / 8);
    const f = sq % 8;
    const at = (rr, ff) =>
      rr >= 0 && rr < 8 && ff >= 0 && ff < 8 ? board[rr * 8 + ff] : undefined;
    const mine = (p, t) => p && p.toUpperCase() === t && colorOf(p) === by;
    const pr = by === 'w' ? r + 1 : r - 1;
    if (mine(at(pr, f - 1), 'P') || mine(at(pr, f + 1), 'P')) return true;
    for (const [dr, df] of KN) if (mine(at(r + dr, f + df), 'N')) return true;
    for (const [dr, df] of KG) if (mine(at(r + dr, f + df), 'K')) return true;
    const ray = (dirs, types) => {
      for (const [dr, df] of dirs) {
        let rr = r + dr;
        let ff = f + df;
        while (at(rr, ff) !== undefined) {
          const p = at(rr, ff);
          if (p) {
            if (colorOf(p) === by && types.includes(p.toUpperCase())) return true;
            break;
          }
          rr += dr;
          ff += df;
        }
      }
      return false;
    };
    return ray(DIAG, 'BQ') || ray(ORTH, 'RQ');
  }

  const kingSq = (board, c) => board.indexOf(c === 'w' ? 'K' : 'k');
  const inCheck = (s, c = s.turn) => attacked(s.board, kingSq(s.board, c), c === 'w' ? 'b' : 'w');

  function pseudo(s) {
    const { board, turn } = s;
    const moves = [];
    const push = (from, to, extra = {}) => moves.push({ from, to, ...extra });
    for (let i = 0; i < 64; i += 1) {
      const p = board[i];
      if (!p || colorOf(p) !== turn) continue;
      const r = Math.floor(i / 8);
      const f = i % 8;
      const t = p.toUpperCase();
      if (t === 'P') {
        const dir = turn === 'w' ? -1 : 1;
        const start = turn === 'w' ? 6 : 1;
        const last = turn === 'w' ? 0 : 7;
        const one = i + dir * 8;
        const addPawn = (to, extra) => {
          if (Math.floor(to / 8) === last)
            for (const promo of 'QRBN') push(i, to, { ...extra, promo });
          else push(i, to, extra);
        };
        if (!board[one]) {
          addPawn(one);
          if (r === start && !board[one + dir * 8]) push(i, one + dir * 8, { double: true });
        }
        for (const df of [-1, 1]) {
          const ff = f + df;
          if (ff < 0 || ff > 7) continue;
          const to = one + df;
          if (board[to] && colorOf(board[to]) !== turn) addPawn(to, { capture: true });
          else if (to === s.ep) push(i, to, { ep: true, capture: true });
        }
      } else if (t === 'N' || t === 'K') {
        for (const [dr, df] of t === 'N' ? KN : KG) {
          const rr = r + dr;
          const ff = f + df;
          if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
          const to = rr * 8 + ff;
          if (!board[to] || colorOf(board[to]) !== turn) push(i, to, { capture: !!board[to] });
        }
        if (t === 'K') {
          const enemy = turn === 'w' ? 'b' : 'w';
          const row = turn === 'w' ? 7 : 0;
          if (i === row * 8 + 4 && !attacked(board, i, enemy)) {
            const k = turn === 'w' ? 'K' : 'k';
            const q = turn === 'w' ? 'Q' : 'q';
            const rook = turn === 'w' ? 'R' : 'r';
            if (
              s.castling.includes(k) &&
              board[row * 8 + 7] === rook &&
              !board[row * 8 + 5] &&
              !board[row * 8 + 6] &&
              !attacked(board, row * 8 + 5, enemy) &&
              !attacked(board, row * 8 + 6, enemy)
            )
              push(i, row * 8 + 6, { castle: 'k' });
            if (
              s.castling.includes(q) &&
              board[row * 8] === rook &&
              !board[row * 8 + 1] &&
              !board[row * 8 + 2] &&
              !board[row * 8 + 3] &&
              !attacked(board, row * 8 + 3, enemy) &&
              !attacked(board, row * 8 + 2, enemy)
            )
              push(i, row * 8 + 2, { castle: 'q' });
          }
        }
      } else {
        const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : [...DIAG, ...ORTH];
        for (const [dr, df] of dirs) {
          let rr = r + dr;
          let ff = f + df;
          while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
            const to = rr * 8 + ff;
            if (board[to]) {
              if (colorOf(board[to]) !== turn) push(i, to, { capture: true });
              break;
            }
            push(i, to);
            rr += dr;
            ff += df;
          }
        }
      }
    }
    return moves;
  }

  function apply(s, m) {
    const board = s.board.slice();
    const p = board[m.from];
    const enemy = s.turn === 'w' ? 'b' : 'w';
    board[m.to] = m.promo ? (s.turn === 'w' ? m.promo : m.promo.toLowerCase()) : p;
    board[m.from] = null;
    if (m.ep) board[m.to + (s.turn === 'w' ? 8 : -8)] = null;
    if (m.castle) {
      const row = s.turn === 'w' ? 7 : 0;
      if (m.castle === 'k') {
        board[row * 8 + 5] = board[row * 8 + 7];
        board[row * 8 + 7] = null;
      } else {
        board[row * 8 + 3] = board[row * 8];
        board[row * 8] = null;
      }
    }
    let castling = s.castling;
    const strip = (chars) => {
      for (const c of chars) castling = castling.replace(c, '');
    };
    if (p === 'K') strip('KQ');
    if (p === 'k') strip('kq');
    for (const [sq, ch] of [
      [63, 'K'],
      [56, 'Q'],
      [7, 'k'],
      [0, 'q'],
    ])
      if (m.from === sq || m.to === sq) strip(ch);
    return {
      board,
      turn: enemy,
      castling,
      ep: m.double ? (m.from + m.to) / 2 : -1,
      half: p.toUpperCase() === 'P' || m.capture ? 0 : s.half + 1,
      full: s.full + (s.turn === 'b' ? 1 : 0),
    };
  }

  function legalMoves(s) {
    return pseudo(s).filter((m) => !inCheck(apply(s, m), s.turn));
  }

  function insufficient(board) {
    const rest = board.filter((p) => p && p.toUpperCase() !== 'K');
    if (!rest.length) return true;
    if (rest.length === 1 && 'NB'.includes(rest[0].toUpperCase())) return true;
    return false;
  }

  /** status: 'ok' | 'check' | 'checkmate' | 'stalemate' | 'draw' */
  function status(s) {
    const moves = legalMoves(s);
    const chk = inCheck(s);
    if (!moves.length) return chk ? 'checkmate' : 'stalemate';
    if (s.half >= 100 || insufficient(s.board)) return 'draw';
    return chk ? 'check' : 'ok';
  }

  function perft(s, depth) {
    if (depth === 0) return 1;
    let n = 0;
    for (const m of legalMoves(s)) n += depth === 1 ? 1 : perft(apply(s, m), depth - 1);
    return n;
  }

  return {
    START_FEN,
    fromFen,
    toFen,
    legalMoves,
    apply,
    inCheck,
    status,
    perft,
    sqName,
    sqIndex,
    colorOf,
  };
});
