/* Mesin catur lengkap: gerakan legal, rokade, en passant, promosi, skak, skakmat, remis. */
(function (root) {
  'use strict';

  const KNIGHT = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  const KING = [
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
  const ORTHO = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const sqName = (sq) => 'abcdefgh'[sq & 7] + (8 - (sq >> 3));
  const sqIndex = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
  const opponent = (color) => (color === 'w' ? 'b' : 'w');

  function fromFEN(fen) {
    const [rows, turn, castle, ep, half, full] = fen.split(' ');
    const b = [];
    rows.split('/').forEach((row) => {
      for (const ch of row) {
        if (/\d/.test(ch)) {
          for (let i = 0; i < Number(ch); i += 1) b.push(null);
        } else {
          b.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
        }
      }
    });
    return {
      b,
      turn,
      castle: castle === '-' ? '' : castle,
      ep: ep === '-' ? -1 : sqIndex(ep),
      half: Number(half || 0),
      full: Number(full || 1),
    };
  }

  function attacked(b, sq, by) {
    const r = sq >> 3;
    const c = sq & 7;
    const pr = by === 'w' ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) {
      for (const dc of [-1, 1]) {
        if (c + dc >= 0 && c + dc < 8 && b[pr * 8 + c + dc] === `${by}P`) return true;
      }
    }
    for (const [dr, dc] of KNIGHT) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === `${by}N`) return true;
    }
    for (const [dr, dc] of KING) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === `${by}K`) return true;
    }
    for (const [dirs, kinds] of [
      [DIAG, 'BQ'],
      [ORTHO, 'RQ'],
    ]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const piece = b[rr * 8 + cc];
          if (piece) {
            if (piece[0] === by && kinds.includes(piece[1])) return true;
            break;
          }
          rr += dr;
          cc += dc;
        }
      }
    }
    return false;
  }

  const kingSquare = (b, color) => b.indexOf(`${color}K`);

  function pseudoMoves(s) {
    const { b, turn, castle, ep } = s;
    const moves = [];
    const push = (from, to, extra) => moves.push({ from, to, ...extra });
    for (let sq = 0; sq < 64; sq += 1) {
      const piece = b[sq];
      if (!piece || piece[0] !== turn) continue;
      const r = sq >> 3;
      const c = sq & 7;
      const kind = piece[1];
      if (kind === 'P') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const lastRow = turn === 'w' ? 0 : 7;
        const one = sq + dir * 8;
        if (r + dir >= 0 && r + dir < 8 && !b[one]) {
          if (r + dir === lastRow) {
            for (const promo of 'QRBN') push(sq, one, { promo });
          } else {
            push(sq, one);
            if (r === startRow && !b[one + dir * 8]) push(sq, one + dir * 8, { double: true });
          }
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc;
          if (cc < 0 || cc > 7 || r + dir < 0 || r + dir > 7) continue;
          const to = (r + dir) * 8 + cc;
          if (b[to] && b[to][0] !== turn) {
            if (r + dir === lastRow) {
              for (const promo of 'QRBN') push(sq, to, { promo });
            } else {
              push(sq, to);
            }
          } else if (to === ep) {
            push(sq, to, { enPassant: true });
          }
        }
      } else if (kind === 'N' || kind === 'K') {
        for (const [dr, dc] of kind === 'N' ? KNIGHT : KING) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
          const to = rr * 8 + cc;
          if (!b[to] || b[to][0] !== turn) push(sq, to);
        }
        if (kind === 'K') {
          const home = turn === 'w' ? 60 : 4;
          if (sq === home && !attacked(b, home, opponent(turn))) {
            const k = turn === 'w' ? 'K' : 'k';
            const q = turn === 'w' ? 'Q' : 'q';
            if (
              castle.includes(k) &&
              !b[home + 1] &&
              !b[home + 2] &&
              b[home + 3] === `${turn}R` &&
              !attacked(b, home + 1, opponent(turn)) &&
              !attacked(b, home + 2, opponent(turn))
            ) {
              push(sq, home + 2, { castle: 'K' });
            }
            if (
              castle.includes(q) &&
              !b[home - 1] &&
              !b[home - 2] &&
              !b[home - 3] &&
              b[home - 4] === `${turn}R` &&
              !attacked(b, home - 1, opponent(turn)) &&
              !attacked(b, home - 2, opponent(turn))
            ) {
              push(sq, home - 2, { castle: 'Q' });
            }
          }
        }
      } else {
        const dirs = kind === 'B' ? DIAG : kind === 'R' ? ORTHO : [...DIAG, ...ORTHO];
        for (const [dr, dc] of dirs) {
          let rr = r + dr;
          let cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
            const to = rr * 8 + cc;
            if (b[to]) {
              if (b[to][0] !== turn) push(sq, to);
              break;
            }
            push(sq, to);
            rr += dr;
            cc += dc;
          }
        }
      }
    }
    return moves;
  }

  function apply(s, m) {
    const b = s.b.slice();
    const piece = b[m.from];
    const captured = b[m.to] || (m.enPassant ? b[m.to + (s.turn === 'w' ? 8 : -8)] : null);
    b[m.to] = m.promo ? `${s.turn}${m.promo}` : piece;
    b[m.from] = null;
    if (m.enPassant) b[m.to + (s.turn === 'w' ? 8 : -8)] = null;
    if (m.castle === 'K') {
      b[m.to - 1] = b[m.to + 1];
      b[m.to + 1] = null;
    } else if (m.castle === 'Q') {
      b[m.to + 1] = b[m.to - 2];
      b[m.to - 2] = null;
    }
    let castle = s.castle;
    const strip = (chars) => {
      castle = castle
        .split('')
        .filter((ch) => !chars.includes(ch))
        .join('');
    };
    if (piece[1] === 'K') strip(s.turn === 'w' ? 'KQ' : 'kq');
    [
      [0, 'q'],
      [7, 'k'],
      [56, 'Q'],
      [63, 'K'],
    ].forEach(([sq, ch]) => {
      if (m.from === sq || m.to === sq) strip(ch);
    });
    return {
      b,
      turn: opponent(s.turn),
      castle,
      ep: m.double ? (m.from + m.to) / 2 : -1,
      half: piece[1] === 'P' || captured ? 0 : s.half + 1,
      full: s.turn === 'b' ? s.full + 1 : s.full,
    };
  }

  function legalMoves(s) {
    return pseudoMoves(s).filter((m) => {
      const next = apply(s, m);
      return !attacked(next.b, kingSquare(next.b, s.turn), opponent(s.turn));
    });
  }

  function insufficient(b) {
    const rest = b.filter((p) => p && p[1] !== 'K');
    if (!rest.length) return true;
    return rest.length === 1 && 'BN'.includes(rest[0][1]);
  }

  /** Status posisi: play, checkmate, stalemate, draw (50 langkah atau materi kurang). */
  function evaluate(s) {
    const moves = legalMoves(s);
    const check = attacked(s.b, kingSquare(s.b, s.turn), opponent(s.turn));
    if (!moves.length) return { status: check ? 'checkmate' : 'stalemate', check, moves };
    if (s.half >= 100 || insufficient(s.b)) return { status: 'draw', check, moves };
    return { status: 'play', check, moves };
  }

  function perft(s, depth) {
    if (depth === 0) return 1;
    const moves = legalMoves(s);
    if (depth === 1) return moves.length;
    return moves.reduce((sum, m) => sum + perft(apply(s, m), depth - 1), 0);
  }

  const engine = {
    min: 2,
    max: 2,
    create(players) {
      const pos = fromFEN(START_FEN);
      return {
        ...pos,
        white: 0,
        black: 1,
        result: null,
        winner: -1,
        last: null,
        over: false,
        check: false,
        moveCount: 0,
      };
    },
    step(s, seat, a) {
      if (s.over) return s;
      if (a.t === 'resign') {
        return { ...s, over: true, result: 'resign', winner: seat === 0 ? 1 : 0 };
      }
      if (a.t !== 'move' || seat !== (s.turn === 'w' ? 0 : 1)) return s;
      const from = sqIndex(String(a.from));
      const to = sqIndex(String(a.to));
      const promo = a.promo && 'QRBN'.includes(String(a.promo).toUpperCase()) ? String(a.promo).toUpperCase() : 'Q';
      const move = legalMoves(s).find((m) => m.from === from && m.to === to && (!m.promo || m.promo === promo));
      if (!move) return s;
      const next = apply(s, move);
      const ev = evaluate(next);
      const out = { ...s, ...next, last: { from: a.from, to: a.to }, check: ev.check, moveCount: s.moveCount + 1 };
      if (ev.status === 'checkmate') return { ...out, over: true, result: 'checkmate', winner: seat };
      if (ev.status !== 'play') return { ...out, over: true, result: ev.status, winner: -1 };
      return out;
    },
    legalFrom(s, sqNameFrom) {
      return legalMoves(s)
        .filter((m) => m.from === sqIndex(sqNameFrom))
        .map((m) => ({ to: sqName(m.to), promo: m.promo }));
    },
  };

  const api = { engine, fromFEN, legalMoves, apply, perft, evaluate, sqName, sqIndex, START_FEN };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.chess = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
