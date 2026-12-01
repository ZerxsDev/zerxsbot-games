/* Mesin game giliran sederhana: Truth or Dare, Spin The Bottle, Roulette, Who The Spy. */
(function (root) {
  'use strict';

  const TRUTHS = [
    'Apa kebiasaan burukmu yang paling sulit dihentikan?',
    'Kapan terakhir kali kamu berbohong, dan soal apa?',
    'Siapa orang di grup ini yang paling sering kamu stalk di media sosial?',
    'Apa hal paling memalukan yang pernah terjadi di sekolah atau tempat kerja?',
    'Aplikasi apa yang paling banyak menghabiskan waktumu dan berapa jam sehari?',
    'Makanan apa yang diam-diam tidak kamu suka tapi pura-pura suka?',
    'Apa mimpi paling aneh yang masih kamu ingat?',
    'Kalau harus menukar hidup dengan satu orang di grup ini selama seminggu, siapa dan kenapa?',
    'Apa hal terakhir yang kamu cari di internet?',
    'Pesan siapa yang paling lama kamu biarkan belum dibalas?',
    'Apa rahasia kecil yang belum pernah kamu ceritakan ke grup ini?',
    'Apa pujian terbaik yang pernah kamu terima?',
    'Hal apa yang membuatmu menangis terakhir kali?',
    'Siapa teman pertama yang kamu hubungi saat dapat kabar bagus?',
    'Apa keputusan paling menyesal dalam setahun terakhir?',
    'Lagu apa yang kamu putar diam-diam padahal malu ketahuan?',
    'Apa julukan paling konyol yang pernah kamu punya?',
    'Kalau punya uang seratus juta hari ini, apa yang pertama kamu beli?',
    'Apa ketakutan terbesarmu yang jarang orang tahu?',
    'Siapa orang di grup ini yang menurutmu paling pandai menyimpan rahasia?',
  ];

  const DARES = [
    'Kirim voice note menyanyikan satu bait lagu yang diminta pemain lain.',
    'Ganti foto profil WhatsApp dengan foto pilihan grup selama 10 menit.',
    'Tirukan suara hewan pilihan pemain lain lewat voice note.',
    'Kirim selfie dengan ekspresi paling konyol ke grup.',
    'Ketik satu pesan ke grup memakai hidung saja, tanpa menghapus.',
    'Ceritakan lelucon, lalu minta semua pemain memberi nilai 1 sampai 10.',
    'Kirim voice note berisi pidato 20 detik tentang sendok.',
    'Tulis status WhatsApp "Aku kalah main" selama 15 menit.',
    'Balas semua pesan berikutnya di grup hanya dengan huruf kapital selama 3 menit.',
    'Kirim foto benda ketiga yang ada di dekatmu dan buat iklan 15 detik untuknya.',
    'Panggil nama pemain di sebelahmu dengan gelar kerajaan selama 5 menit.',
    'Kirim voice note membacakan pesan terakhir di ponselmu dengan gaya pembawa berita.',
    'Lakukan 15 kali squat sambil merekam suaranya, lalu kirim ke grup.',
    'Tulis puisi dua baris tentang pemain di sebelah kirimu.',
    'Kirim stiker pertama yang muncul di daftar stikermu dan jelaskan maknanya.',
    'Bicara dengan logat daerah pilihan pemain lain selama 3 menit.',
    'Kirim foto sepatu atau sandalmu dan beri nama seperti nama karakter film.',
    'Peragakan gaya berjalan peragawan lewat video singkat.',
    'Tuliskan tiga kelebihan setiap pemain lain dalam satu pesan.',
    'Kirim pesan "Aku sayang kalian" ke satu kontak acak yang dipilih pemain lain.',
  ];

  const clamp01 = (value) => Math.min(0.999999, Math.max(0, Number(value) || 0));
  const pickText = (kind, i) => {
    const list = kind === 'truth' ? TRUTHS : DARES;
    return list[Math.abs(Math.trunc(Number(i) || 0)) % list.length];
  };
  const zeros = (n) => Array.from({ length: n }, () => 0);

  const tod = {
    min: 3,
    max: 4,
    create(players) {
      return {
        n: players.length,
        turn: 0,
        phase: 'choose',
        kind: null,
        text: '',
        done: zeros(players.length),
        skipped: zeros(players.length),
        over: false,
        round: 1,
      };
    },
    step(s, seat, a) {
      if (s.over) return s;
      if (a.t === 'end') return seat === 0 ? { ...s, over: true } : s;
      if (seat !== s.turn) return s;
      if (a.t === 'choose' && s.phase === 'choose' && (a.kind === 'truth' || a.kind === 'dare')) {
        return { ...s, phase: 'task', kind: a.kind, text: pickText(a.kind, a.i) };
      }
      if ((a.t === 'done' || a.t === 'skip') && s.phase === 'task') {
        const done = s.done.slice();
        const skipped = s.skipped.slice();
        (a.t === 'done' ? done : skipped)[seat] += 1;
        const turn = (s.turn + 1) % s.n;
        return {
          ...s,
          done,
          skipped,
          phase: 'choose',
          kind: null,
          text: '',
          turn,
          round: turn === 0 ? s.round + 1 : s.round,
        };
      }
      return s;
    },
  };

  const spbottle = {
    min: 5,
    max: 6,
    create(players) {
      return {
        n: players.length,
        spinner: 0,
        target: -1,
        phase: 'spin',
        kind: null,
        text: '',
        spins: 0,
        turns: 3,
        done: zeros(players.length),
        skipped: zeros(players.length),
        over: false,
      };
    },
    step(s, seat, a) {
      if (s.over) return s;
      if (a.t === 'end') return seat === 0 ? { ...s, over: true } : s;
      if (a.t === 'spin' && s.phase === 'spin' && seat === s.spinner) {
        const others = [];
        for (let i = 0; i < s.n; i += 1) if (i !== s.spinner) others.push(i);
        const target = others[Math.floor(clamp01(a.r) * others.length)];
        return {
          ...s,
          phase: 'target',
          target,
          turns: Math.min(6, Math.max(2, Math.trunc(Number(a.k) || 3))),
          spins: s.spins + 1,
        };
      }
      if (seat !== s.target) return s;
      if (a.t === 'choose' && s.phase === 'target' && (a.kind === 'truth' || a.kind === 'dare')) {
        return { ...s, phase: 'task', kind: a.kind, text: pickText(a.kind, a.i) };
      }
      if ((a.t === 'done' || a.t === 'skip') && s.phase === 'task') {
        const done = s.done.slice();
        const skipped = s.skipped.slice();
        (a.t === 'done' ? done : skipped)[seat] += 1;
        return { ...s, done, skipped, phase: 'spin', spinner: seat, target: -1, kind: null, text: '' };
      }
      return s;
    },
  };

  const roulette = {
    min: 2,
    max: 2,
    create() {
      return { turn: 0, pulls: 0, loser: -1, wins: [0, 0], rounds: 1, phase: 'play', last: null };
    },
    step(s, seat, a) {
      if (a.t === 'again' && s.phase === 'over') {
        return { ...s, phase: 'play', pulls: 0, loser: -1, rounds: s.rounds + 1, turn: s.rounds % 2, last: null };
      }
      if (a.t !== 'pull' || s.phase !== 'play' || seat !== s.turn) return s;
      const remaining = 6 - s.pulls;
      const hit = clamp01(a.r) < 1 / remaining;
      if (hit) {
        const wins = s.wins.slice();
        wins[1 - seat] += 1;
        return { ...s, phase: 'over', loser: seat, wins, pulls: s.pulls + 1, last: 'hit' };
      }
      return { ...s, pulls: s.pulls + 1, turn: 1 - seat, last: 'safe' };
    },
  };

  const spy = {
    min: 5,
    max: 6,
    create(players) {
      return { n: players.length, phase: 'discuss', votes: {}, over: false };
    },
    step(s, seat, a) {
      if (a.t === 'startvote' && s.phase === 'discuss') return { ...s, phase: 'vote' };
      if (
        a.t === 'vote' &&
        s.phase === 'vote' &&
        Number.isInteger(a.target) &&
        a.target >= 0 &&
        a.target < s.n &&
        a.target !== seat &&
        s.votes[seat] === undefined
      ) {
        const votes = { ...s.votes, [seat]: a.target };
        return { ...s, votes, phase: Object.keys(votes).length === s.n ? 'reveal' : 'vote' };
      }
      return s;
    },
    /** Hitung suara: accused = -1 jika seri teratas (tidak ada yang dituduh). */
    tally(s) {
      const counts = zeros(s.n);
      Object.values(s.votes).forEach((t) => {
        counts[t] += 1;
      });
      const top = Math.max(...counts);
      const leaders = counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0);
      return { counts, accused: top > 0 && leaders.length === 1 ? leaders[0] : -1 };
    },
  };

  const api = { tod, spbottle, roulette, spy, TRUTHS, DARES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ZG = root.ZG || {};
    root.ZG.party = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
