/* Tombola del Trece - app giocatore (telefono) */
(function () {
  'use strict';
  var T = window.Tombola, A = window.App, $ = A.$;
  var room = A.getRoom();
  if (A.qs.get('room') || A.qs.get('r')) A.setRoom(room);

  var state = new A.GameState();
  var printed = [];
  var card = null, cardKey = '';
  var marks = {};
  var lastShown = 0;

  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  // ---------- scheda ----------
  function pickCard() {
    var want = parseInt(A.qs.get('card'), 10);
    var saved = store('tombola_card_' + room);
    if (want >= 1 && want <= printed.length) {
      saved = { printed: want };
      store('tombola_card_' + room, saved);
    }
    if (!saved) { saved = { seed: T.randomSeed() }; store('tombola_card_' + room, saved); }
    return saved;
  }
  function buildCard(saved) {
    if (saved.printed && printed[saved.printed - 1]) {
      var p = printed[saved.printed - 1];
      cardKey = 'p' + p.id;
      return { grid: p.grid, seed: p.seed, label: 'Scheda stampata n° ' + p.id };
    }
    var c = T.generateCard(saved.seed);
    cardKey = 's' + saved.seed;
    c.label = 'Scheda casuale ' + saved.seed.slice(0, 4).toUpperCase();
    return c;
  }
  function renderCard() {
    $('#cardTitle').textContent = card.label;
    marks = store('tombola_marks_' + room + '_' + cardKey) || {};
    var el = $('#card'); el.innerHTML = '';
    T.cardRows(card).forEach(function (row) {
      row.forEach(function (n) {
        var t = A.tile(n, { eager: true });
        if (marks[n]) t.classList.add('marked');
        t.addEventListener('click', function () {
          marks[n] = !marks[n]; if (!marks[n]) delete marks[n];
          t.classList.toggle('marked', !!marks[n]);
          store('tombola_marks_' + room + '_' + cardKey, marks);
        });
        el.appendChild(t);
      });
    });
    refresh();
  }

  // ---------- aggiornamento UI ----------
  function claimedLevel() { return store('tombola_claimed_' + room + '_' + state.g + '_' + cardKey) || 0; }
  var PRIZE_ORDER = ['ambo', 'terno', 'quaterna', 'cinquina', 'tombola'];

  function refresh() {
    var set = state.set();
    // evidenzia sulla scheda
    A.$all('#card .tile').forEach(function (t) { t.classList.toggle('drawn', set.has(+t.dataset.n)); });
    // premi
    var ev = T.evaluate(card, set);
    var box = $('#prizes'); box.innerHTML = '';
    PRIZE_ORDER.forEach(function (p, i) {
      var s = document.createElement('span');
      s.className = 'pz' + (ev.level >= i + 2 ? ' got' : '');
      s.textContent = T.PRIZE_LABEL[p] + (p === 'tombola' ? '' : '');
      box.appendChild(s);
    });
    var btn = $('#btnClaim'), cl = claimedLevel();
    if (ev.level > cl) {
      btn.disabled = false; btn.textContent = '🎉 Chiama ' + T.PRIZE_LABEL[ev.prize] + '!';
      btn.dataset.prize = ev.prize; btn.dataset.level = ev.level;
    } else {
      btn.disabled = true; btn.dataset.prize = '';
      btn.textContent = ev.total ? (ev.total + ' / 15 usciti – ' + (ev.level ? 'già chiamato ' + T.PRIZE_LABEL[T.LEVEL_NAME[cl]] : 'continua così!') ) : 'Aspetta i primi numeri…';
    }
    // ultimo estratto
    var d = state.draws, n = d[d.length - 1];
    if (n) {
      $('#lastLabel').textContent = 'Ultimo numero (' + d.length + ' / 90)';
      $('#lastNum').textContent = n;
      $('#lastName').textContent = A.item(n) ? A.item(n).name : '';
      var holder = $('#lastTile'); holder.innerHTML = '';
      var lt = A.tile(n, { eager: true, caption: false }); lt.classList.add('drawn'); holder.appendChild(lt);
      if (d.length !== lastShown && lastShown !== 0) { lt.classList.add('flash'); }
    } else {
      $('#lastLabel').textContent = 'In attesa del banco…'; $('#lastNum').textContent = '–'; $('#lastName').textContent = '';
      $('#lastTile').innerHTML = '';
    }
    var h = $('#hist'); h.innerHTML = '';
    d.slice().reverse().slice(0, 30).forEach(function (x) { var c = document.createElement('span'); c.className = 'chip'; c.textContent = x; h.appendChild(c); });
    // tabellone + elenco
    A.$all('#board .tile').forEach(function (t) { var on = set.has(+t.dataset.n); t.classList.toggle('drawn', on); t.classList.toggle('dim', !on && d.length > 0); });
    var dl = $('#drawnList'); dl.innerHTML = '';
    d.slice().reverse().forEach(function (x) { var t = A.tile(x); t.classList.add('drawn'); dl.appendChild(t); });
    $('#noDrawn').style.display = d.length ? 'none' : '';
  }

  function onNewDraw(prevCount) {
    var d = state.draws;
    if (d.length > prevCount && prevCount > 0 || (prevCount === 0 && d.length === 1 && lastShown === 0 && joinedLive)) {
      var n = d[d.length - 1];
      if (navigator.vibrate) navigator.vibrate(60);
      if (card && T.cardNumbers(card).indexOf(n) >= 0) A.toast('🎯 Ce l\'hai! N° ' + n + ' – ' + (A.item(n) ? A.item(n).name : ''), 3000);
    }
    lastShown = d.length;
  }

  // ---------- rete ----------
  var joinedLive = false;
  var conn = new A.Room(room, {
    status: function (s) {
      $('#dot').className = 'dot ' + (s === 'on' ? 'on' : 'err');
      $('#stxt').textContent = s === 'on' ? 'stanza ' + room : 'offline – riprovo…';
    },
    message: function (m) {
      var prev = state.draws.length, g0 = state.g;
      var changed = state.apply(m);
      if (!changed) return;
      if (g0 !== state.g) lastShown = 0;
      if (joinedLive) onNewDraw(prev);
      refresh();
    }
  });

  // ---------- presenza (un solo messaggio all'ingresso, niente battiti) ----------
  var pid = localStorage.getItem('tombola_pid');
  if (!pid) { pid = T.randomSeed(); localStorage.setItem('tombola_pid', pid); }
  var helloT = null, replayReady = false;
  function myName() {
    var n = (localStorage.getItem('tombola_nick') || '').trim();
    return n || ('Giocatore ' + pid.slice(0, 3).toUpperCase());
  }
  function sendHello() {
    if (!replayReady || !card) return;
    var m = { t: 'hello', pid: pid, name: myName(), card: card.label, rows: T.cardRows(card), at: Date.now() };
    var p = state.players[pid];
    if (p && p.name === m.name && p.card === m.card) return;   // gia' registrato nello storico della stanza
    state.apply(m);
    conn.publish(m);
  }
  function scheduleHello() { clearTimeout(helloT); helloT = setTimeout(sendHello, 1200); }

  // ---------- UI ----------
  function setupTabs() {
    A.$all('.tab').forEach(function (b) {
      b.addEventListener('click', function () {
        A.$all('.tab').forEach(function (x) { x.classList.toggle('on', x === b); });
        ['card', 'board', 'drawn'].forEach(function (t) { $('#tab-' + t).hidden = (t !== b.dataset.tab); });
      });
    });
  }
  function setupMenu() {
    var sel = $('#printed');
    sel.innerHTML = '<option value="">— scegli —</option>' + printed.map(function (p) { return '<option value="' + p.id + '">Scheda n° ' + p.id + '</option>'; }).join('');
    $('#nick').value = localStorage.getItem('tombola_nick') || '';
    $('#roomInfo').textContent = 'Stanza: ' + room + ' • Cambiando scheda perdi i segni fatti su quella attuale.';
    $('#btnMenu').addEventListener('click', function () { $('#menu').classList.add('on'); });
    $('#btnClose').addEventListener('click', function () {
      localStorage.setItem('tombola_nick', $('#nick').value.trim().slice(0, 20));
      $('#menu').classList.remove('on'); scheduleHello();
    });
    $('#btnNew').addEventListener('click', function () {
      if (!confirm('Vuoi una nuova scheda casuale? Quella attuale andrà persa.')) return;
      localStorage.setItem('tombola_nick', $('#nick').value.trim().slice(0, 20));
      var s = { seed: T.randomSeed() }; store('tombola_card_' + room, s); card = buildCard(s); renderCard(); $('#menu').classList.remove('on'); scheduleHello();
    });
    sel.addEventListener('change', function () {
      if (!sel.value) return;
      localStorage.setItem('tombola_nick', $('#nick').value.trim().slice(0, 20));
      var s = { printed: +sel.value }; store('tombola_card_' + room, s); card = buildCard(s); renderCard(); $('#menu').classList.remove('on'); sel.value = ''; scheduleHello();
    });
  }
  function setupClaim() {
    $('#btnClaim').addEventListener('click', function () {
      var b = $('#btnClaim'); if (b.disabled || !b.dataset.prize) return;
      var nick = (localStorage.getItem('tombola_nick') || '').trim();
      if (!nick) { nick = (prompt('Come ti chiami? (così il banco sa chi ha chiamato)') || '').trim() || 'Giocatore'; localStorage.setItem('tombola_nick', nick); $('#nick').value = nick; }
      var level = +b.dataset.level, prize = b.dataset.prize;
      var msg = { t: 'claim', g: state.g, id: T.randomSeed(), pid: pid, prize: prize, name: nick, card: card.label, rows: T.cardRows(card), at: Date.now() };
      store('tombola_claimed_' + room + '_' + state.g + '_' + cardKey, level);
      conn.publish(msg).then(function (ok) { A.toast(ok ? '📣 Hai chiamato ' + T.PRIZE_LABEL[prize] + '! Il banco controlla…' : 'Rete assente: richiamo appena torna online', 3500); });
      refresh();
    });
  }
  function buildBoard() {
    var b = $('#board'); b.innerHTML = '';
    for (var n = 1; n <= 90; n++) b.appendChild(A.tile(n));
  }

  Promise.all([A.loadNames(), A.loadCards()]).then(function (r) {
    printed = r[1];
    setupTabs(); buildBoard(); setupMenu(); setupClaim();
    card = buildCard(pickCard()); renderCard();
    conn.connect();
    // dopo il replay iniziale i nuovi numeri generano notifiche
    setTimeout(function () {
      joinedLive = true; lastShown = state.draws.length;
      replayReady = true; sendHello();
      // primo accesso senza nome: chiedilo subito (serve al banco per la lista giocatori)
      if (!(localStorage.getItem('tombola_nick') || '').trim()) { $('#menu').classList.add('on'); setTimeout(function () { $('#nick').focus(); }, 100); }
    }, 2500);
  }).catch(function (e) { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px">Errore di caricamento: ' + A.esc(e.message) + '</p>'); });
})();
