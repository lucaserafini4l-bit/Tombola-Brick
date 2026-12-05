/* Tombola del Trece - banco: estrae i numeri e li trasmette ai telefoni */
(function () {
  'use strict';
  var T = window.Tombola, A = window.App, $ = A.$;
  var room = A.getRoom();
  A.setRoom(room);

  var state = new A.GameState();
  var seq = null;          // ordine di estrazione della partita corrente (derivato da g)
  var timer = null;
  var conn = null;
  var replayDone = false;
  var announced = 0;

  function seqFor(g) { return T.shuffle(Array.apply(null, Array(90)).map(function (_, i) { return i + 1; }), T.rngFromSeed('seq-' + g)); }
  function newGame() { return T.randomSeed(); }

  function startRoom() {
    state = new A.GameState(); replayDone = false; announced = 0;
    if (conn && conn.es) conn.es.close();
    conn = new A.Room(room, {
      status: function (s) {
        $('#dot').className = 'dot ' + (s === 'on' ? 'on' : 'err');
        $('#stxt').textContent = s === 'on' ? 'stanza ' + room : 'offline – riprovo…';
      },
      message: function (m) {
        var prev = state.draws.length;
        if (state.apply(m)) {
          if (replayDone && m.t === 'draw' && state.draws.length > prev) speak(m.n);
          render();
        }
      }
    });
    conn.connect();
    // dopo il replay iniziale: se non esiste una partita, creane una
    setTimeout(function () {
      replayDone = true;
      if (!state.g) { var g = newGame(); conn.publish({ t: 'reset', g: g }); state.apply({ t: 'reset', g: g }); }
      seq = seqFor(state.g);
      render();
    }, 2200);
    drawQr();
  }

  function remaining() { return seq ? seq.filter(function (n) { return state.draws.indexOf(n) < 0; }) : []; }

  function draw() {
    if (!replayDone || !state.g) { A.toast('Aspetta un attimo, mi collego alla stanza…'); return; }
    if (!seq) seq = seqFor(state.g);
    var left = remaining();
    if (!left.length) { A.toast('Sono usciti tutti i 90 numeri!'); stopAuto(); return; }
    var n = left[0];
    var m = { t: 'draw', g: state.g, n: n, i: state.draws.length + 1 };
    state.apply(m); speak(n); render();
    conn.publish(m);
  }

  function speak(n) {
    if (!$('#chkVoice').checked || !('speechSynthesis' in window)) return;
    var it = A.item(n); var txt = 'Numero ' + n + (it ? ': ' + it.name.replace(/&/g, 'e') : '');
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt); u.lang = 'it-IT'; u.rate = 0.95;
      speechSynthesis.speak(u);
    } catch (e) { /* niente voce */ }
  }

  function startAuto() { stopAuto(); var s = +$('#selSec').value * 1000; timer = setInterval(draw, s); }
  function stopAuto() { if (timer) clearInterval(timer); timer = null; }

  function render() {
    var d = state.draws, n = d[d.length - 1], set = state.set();
    $('#count').textContent = d.length ? ('Estratti ' + d.length + ' / 90 • ultimo numero') : 'Nessun numero estratto';
    $('#lastNum').textContent = n || '–';
    $('#lastName').textContent = n && A.item(n) ? A.item(n).name : '';
    var h = $('#lastTile'); h.innerHTML = '';
    if (n) { var t = A.tile(n, { eager: true }); t.classList.add('drawn', 'flash'); h.appendChild(t); }
    var hist = $('#hist'); hist.innerHTML = '';
    d.slice().reverse().slice(0, 40).forEach(function (x) { var c = document.createElement('span'); c.className = 'chip'; c.textContent = x; hist.appendChild(c); });
    A.$all('#board .tile').forEach(function (t) { var on = set.has(+t.dataset.n); t.classList.toggle('drawn', on); t.classList.toggle('dim', !on && d.length > 0); });
    renderClaims(set);
    $('#btnDraw').disabled = d.length >= 90;
  }

  function renderClaims(set) {
    var box = $('#claims'); box.innerHTML = '';
    if (!state.claims.length) { box.innerHTML = '<span class="muted small">Nessuna chiamata finora.</span>'; return; }
    state.claims.slice().reverse().forEach(function (c) {
      var ev = T.evaluate({ grid: c.rows }, set);
      var need = { ambo: 2, terno: 3, quaterna: 4, cinquina: 5, tombola: 6 }[c.prize] || 99;
      var ok = ev.level >= need;
      var div = document.createElement('div'); div.className = 'claim ' + (ok ? 'ok' : 'ko');
      div.innerHTML = '<b>' + A.esc(c.name || 'Giocatore') + '</b> chiama <b>' + A.esc((T.PRIZE_LABEL[c.prize] || c.prize)) + '</b> – ' + A.esc(c.card || '') +
        ' → ' + (ok ? '✅ VALIDO' : '❌ non valido (con i numeri usciti non c\'è)');
      box.appendChild(div);
    });
  }

  function drawQr() {
    var url = A.baseUrl() + 'index.html?room=' + room;
    $('#joinUrl').textContent = url;
    $('#lnkProj').href = 'tabellone.html?room=' + room;
    try {
      var qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { $('#qr').textContent = 'QR non disponibile'; }
    $('#room').value = room;
  }

  function reset() {
    if (!confirm('Iniziare una NUOVA partita? I numeri estratti finora verranno azzerati su tutti i telefoni.')) return;
    stopAuto(); $('#chkAuto').checked = false;
    var g = newGame(); var m = { t: 'reset', g: g };
    state.apply(m); seq = seqFor(g); conn.publish(m); render();
  }

  // ---- init ----
  A.loadNames().then(function () {
    var b = $('#board'); for (var n = 1; n <= 90; n++) b.appendChild(A.tile(n));
    $('#btnDraw').addEventListener('click', draw);
    $('#btnReset').addEventListener('click', reset);
    $('#chkAuto').addEventListener('change', function () { this.checked ? startAuto() : stopAuto(); });
    $('#selSec').addEventListener('change', function () { if ($('#chkAuto').checked) startAuto(); });
    $('#btnRoom').addEventListener('click', function () {
      var r = A.cleanRoom($('#room').value); if (!r) return;
      room = r; A.setRoom(r); stopAuto(); $('#chkAuto').checked = false;
      history.replaceState(null, '', 'host.html?room=' + r); startRoom();
    });
    startRoom();
  });
})();
