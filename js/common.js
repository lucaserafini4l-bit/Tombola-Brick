/* Tombola del Trece - utilita' comuni: dati, tile, stanza realtime (ntfy.sh) */
(function (root) {
  'use strict';
  var NTFY = 'https://ntfy.sh';
  var qs = new URLSearchParams(location.search);

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function cleanRoom(r) { return String(r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16); }
  function getRoom() {
    var r = cleanRoom(qs.get('room') || qs.get('r'));
    if (!r) r = cleanRoom(localStorage.getItem('tombola_room'));
    return r || 'TRECE30';
  }
  function setRoom(r) { localStorage.setItem('tombola_room', cleanRoom(r)); }
  function topicOf(room) { return 'tombola-trece-' + room.toLowerCase(); }

  var NAMES = null, BYN = {};
  function loadNames() {
    return fetch('data/names.json').then(function (r) { return r.json(); }).then(function (a) {
      NAMES = a; a.forEach(function (x) { BYN[x.n] = x; }); return a;
    });
  }
  function loadCards() { return fetch('data/cards.json').then(function (r) { return r.json(); }); }
  function item(n) { return BYN[n]; }

  function colors(n) {
    var h = (n * 47) % 360;
    return ['hsl(' + h + ' 70% 45%)', 'hsl(' + ((h + 70) % 360) + ' 75% 50%)'];
  }
  /** crea l'elemento figura: immagine + numero in alto a destra + nome */
  function tile(n, opts) {
    opts = opts || {};
    var it = BYN[n] || { n: n, name: '#' + n, emoji: '🎲', file: 'images/' + String(n).padStart(2, '0') + '.jpg' };
    var d = document.createElement('div');
    d.className = 'tile';
    d.dataset.n = n;
    var c = colors(n);
    d.style.setProperty('--c1', c[0]); d.style.setProperty('--c2', c[1]);
    var ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = it.emoji || '🎲';
    var img = document.createElement('img');
    img.alt = it.name; img.decoding = 'async';
    if (opts.eager) img.loading = 'eager'; else img.loading = 'lazy';
    img.onerror = function () { d.classList.add('noimg'); };
    img.src = it.file;
    var num = document.createElement('span'); num.className = 'num'; num.textContent = n;
    var cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = it.name;
    d.appendChild(ph); d.appendChild(img); d.appendChild(num);
    if (opts.caption !== false) d.appendChild(cap);
    return d;
  }

  var toastEl, toastT;
  function toast(msg, ms) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 2600);
  }

  /** Stato di gioco derivato dai messaggi della stanza. */
  function GameState() { this.g = null; this.draws = []; this.claims = []; this.claimIds = {}; this.players = {}; }
  /** Giocatori entrati nella stanza (restano anche dopo una "nuova partita"), dal piu' recente. */
  GameState.prototype.playerList = function () {
    var o = this.players;
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.at - a.at; });
  };
  GameState.prototype.apply = function (m) {
    if (!m || typeof m !== 'object') return false;
    if (m.t === 'hello') {
      // presenza: un solo messaggio all'ingresso (e al cambio nome/scheda), niente battiti continui
      if (!m.pid || typeof m.pid !== 'string' || !Array.isArray(m.rows) || m.rows.length !== 3) return false;
      var okRows = m.rows.every(function (r) { return Array.isArray(r) && r.length === 5 && r.every(function (n) { return n >= 1 && n <= 90; }); });
      if (!okRows) return false;
      var old = this.players[m.pid];
      if (!old && Object.keys(this.players).length >= 300) return false;
      var p = {
        pid: m.pid.slice(0, 24),
        name: String(m.name || 'Giocatore').slice(0, 20),
        card: String(m.card || '').slice(0, 40),
        rows: m.rows,
        at: +m.at || Date.now(),
        first: old ? old.first : (+m.at || Date.now())
      };
      if (old && old.name === p.name && old.card === p.card && old.at >= p.at) return false;
      this.players[p.pid] = p;
      return true;
    }
    if (m.t === 'reset') {
      if (m.g !== this.g) { this.g = m.g; this.draws = []; this.claims = []; this.claimIds = {}; return true; }
      return false;
    }
    if (m.g && this.g === null) { this.g = m.g; }
    if (m.g !== this.g) return false;
    if (m.t === 'draw') {
      if (m.n >= 1 && m.n <= 90 && this.draws.indexOf(m.n) < 0) { this.draws.push(m.n); return true; }
      return false;
    }
    if (m.t === 'claim') {
      if (m.id && !this.claimIds[m.id]) { this.claimIds[m.id] = 1; this.claims.push(m); return true; }
      return false;
    }
    return false;
  };
  GameState.prototype.set = function () { return new Set(this.draws); };

  /** Connessione alla stanza: SSE in lettura, POST in scrittura. */
  function Room(room, handlers) {
    this.room = room; this.topic = topicOf(room); this.h = handlers || {}; this.es = null; this.queue = [];
  }
  Room.prototype.connect = function () {
    var self = this;
    if (self.es) self.es.close();
    var url = NTFY + '/' + self.topic + '/sse?since=all';
    var es = new EventSource(url);
    self.es = es;
    es.onopen = function () { self.h.status && self.h.status('on'); self.flush(); };
    es.onerror = function () { self.h.status && self.h.status('err'); };
    es.onmessage = function (e) {
      try {
        var d = JSON.parse(e.data);
        if (d.event !== 'message') return;
        var m = JSON.parse(d.message);
        self.h.message && self.h.message(m, d);
      } catch (x) { /* ignora messaggi non nostri */ }
    };
    // dopo un periodo lungo in background alcuni browser chiudono l'SSE: riconnetti al ritorno
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && (!self.es || self.es.readyState === 2)) self.connect();
    });
  };
  Room.prototype.publish = function (obj) {
    var self = this;
    return fetch(NTFY + '/' + self.topic, { method: 'POST', body: JSON.stringify(obj) })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return true; })
      .catch(function (e) { self.queue.push(obj); self.h.status && self.h.status('err'); return false; });
  };
  Room.prototype.flush = function () {
    var q = this.queue; this.queue = [];
    for (var i = 0; i < q.length; i++) this.publish(q[i]);
  };

  function baseUrl() { return location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''); }

  root.App = {
    $: $, $all: $all, esc: esc, qs: qs, getRoom: getRoom, setRoom: setRoom, cleanRoom: cleanRoom, topicOf: topicOf,
    loadNames: loadNames, loadCards: loadCards, item: item, tile: tile, toast: toast, GameState: GameState, Room: Room, baseUrl: baseUrl,
    get names() { return NAMES; }
  };
})(window);
