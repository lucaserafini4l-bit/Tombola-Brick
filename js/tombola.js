/* Tombola del Trece - libreria condivisa (browser + node)
 * Generazione schede (3 righe x 9 colonne, 15 numeri), PRNG con seed, premi.
 */
(function (root) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFromSeed(seed) { return mulberry32(hashStr(String(seed))); }
  function shuffle(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function randomSeed() {
    var s = '';
    var abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    var buf = new Uint32Array(8);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(buf);
    else for (var i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 4294967296);
    for (var k = 0; k < 8; k++) s += abc[buf[k] % abc.length];
    return s;
  }

  // numeri della colonna c: 1-9, 10-19, ..., 80-90
  function colRange(c) {
    if (c === 0) return [1, 9];
    if (c === 8) return [80, 90];
    return [c * 10, c * 10 + 9];
  }

  var SUBSETS = {
    1: [[0], [1], [2]],
    2: [[0, 1], [0, 2], [1, 2]],
    3: [[0, 1, 2]]
  };

  function placeColumns(counts, order, rnd) {
    var fill = [0, 0, 0];
    var rows = [];
    function rec(i) {
      if (i === order.length) return fill[0] === 5 && fill[1] === 5 && fill[2] === 5;
      var c = order[i];
      var opts = shuffle(SUBSETS[counts[c]], rnd);
      for (var o = 0; o < opts.length; o++) {
        var sub = opts[o], ok = true;
        for (var s = 0; s < sub.length; s++) if (fill[sub[s]] >= 5) { ok = false; break; }
        if (!ok) continue;
        for (var s2 = 0; s2 < sub.length; s2++) fill[sub[s2]]++;
        rows[c] = sub;
        if (rec(i + 1)) return true;
        for (var s3 = 0; s3 < sub.length; s3++) fill[sub[s3]]--;
      }
      return false;
    }
    return rec(0) ? rows : null;
  }

  /** Genera una scheda valida: grid[3][9] con 0 = casella vuota. */
  function generateCard(seed) {
    var rnd = rngFromSeed(seed);
    for (;;) {
      var counts = [1, 1, 1, 1, 1, 1, 1, 1, 1], extra = 6;
      while (extra > 0) {
        var c = Math.floor(rnd() * 9);
        if (counts[c] < 3) { counts[c]++; extra--; }
      }
      var order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rnd)
        .sort(function (a, b) { return counts[b] - counts[a]; });
      var rows = placeColumns(counts, order, rnd);
      if (!rows) continue;
      var grid = [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0]];
      for (var col = 0; col < 9; col++) {
        var r = colRange(col), pool = [];
        for (var n = r[0]; n <= r[1]; n++) pool.push(n);
        var picked = shuffle(pool, rnd).slice(0, counts[col]).sort(function (a, b) { return a - b; });
        var rs = rows[col].slice().sort(function (a, b) { return a - b; });
        for (var k = 0; k < rs.length; k++) grid[rs[k]][col] = picked[k];
      }
      return { seed: String(seed), grid: grid };
    }
  }

  /** Righe come liste di 5 numeri (ordine crescente). */
  function cardRows(card) {
    return card.grid.map(function (row) { return row.filter(function (n) { return n > 0; }); });
  }
  function cardNumbers(card) {
    return [].concat.apply([], cardRows(card));
  }

  function validateCard(card) {
    var g = card.grid, all = [];
    if (g.length !== 3) return false;
    for (var r = 0; r < 3; r++) {
      if (g[r].length !== 9) return false;
      if (g[r].filter(function (n) { return n > 0; }).length !== 5) return false;
    }
    for (var c = 0; c < 9; c++) {
      var col = [g[0][c], g[1][c], g[2][c]].filter(function (n) { return n > 0; });
      if (col.length < 1) return false;
      var rg = colRange(c);
      for (var i = 0; i < col.length; i++) {
        if (col[i] < rg[0] || col[i] > rg[1]) return false;
        if (i > 0 && col[i] <= col[i - 1]) return false;
      }
    }
    all = cardNumbers(card);
    return all.length === 15 && new Set(all).size === 15;
  }

  var PRIZES = ['', '', 'ambo', 'terno', 'quaterna', 'cinquina'];
  /** Miglior premio raggiunto dalla scheda con i numeri usciti.
   *  Ritorna { prize: 'ambo'|...|'tombola'|null, level: 0..6, rowCounts: [..], total } */
  function evaluate(card, drawnSet) {
    var rows = cardRows(card);
    var rc = rows.map(function (row) { return row.filter(function (n) { return drawnSet.has(n); }).length; });
    var total = rc[0] + rc[1] + rc[2];
    var best = Math.max(rc[0], rc[1], rc[2]);
    var level = total === 15 ? 6 : (best >= 2 ? best : 0);
    return { prize: level === 6 ? 'tombola' : (level ? PRIZES[level] : null), level: level, rowCounts: rc, total: total };
  }
  var PRIZE_LABEL = { ambo: 'AMBO', terno: 'TERNO', quaterna: 'QUATERNA', cinquina: 'CINQUINA', tombola: 'TOMBOLA!' };
  var LEVEL_NAME = { 2: 'ambo', 3: 'terno', 4: 'quaterna', 5: 'cinquina', 6: 'tombola' };

  var api = {
    mulberry32: mulberry32, hashStr: hashStr, rngFromSeed: rngFromSeed, shuffle: shuffle,
    randomSeed: randomSeed, colRange: colRange, generateCard: generateCard,
    cardRows: cardRows, cardNumbers: cardNumbers, validateCard: validateCard,
    evaluate: evaluate, PRIZE_LABEL: PRIZE_LABEL, LEVEL_NAME: LEVEL_NAME
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tombola = api;
})(typeof window !== 'undefined' ? window : globalThis);
