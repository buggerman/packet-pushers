// Packet Pushers UI. All rules live in rules.js (PP); this file only draws the Dope Wars 2.x style window and its dialogs.
(function () {
'use strict';

var VERSION = '2.5.1';
var game = null, busy = false, startTime = 0, selM = -1, selC = -1;
var $ = function (id) { return document.getElementById(id); };
var fmt = PP.fmt;
var money = function (n) { return (n < 0 ? '-$' : '$') + fmt(Math.abs(n)); };
var tryLS = function (f) { try { return f(); } catch (e) { return null; } };

/* ---------- sound ---------- */
var SND = {
  cashreg: 'cashreg', actionfail: 'actionfail', siren: 'Siren', gamenotification: 'gamenotification', headlines: 'headlines',
  firstwarn: 'sharks/firstwarn', secwarn: 'sharks/secwarn', lastday: 'lastday', mugged: 'mugged', policedog: 'policedog',
  doctor: 'doctor', window: 'sharks/window', stairs: 'sharks/stairs', chainsaw: 'sharks/chainsaw', borrow: 'sharks/borrow',
  whew: 'copchase/whew', jaildoor: 'copchase/jaildoor', copmiss: 'copchase/copmiss', youhit: 'copchase/youhit', blank: 'copchase/blank',
  dump: 'copchase/dump', dead: 'dead', wasted: 'wasted', airport: 'airport', touchsound: 'touchsound'
};
['handbag', 'peashoot', 'pistol', 'monkey', 'catapult', 'chicken'].forEach(function (w) { SND[w] = 'copchase/' + w; SND[w + 'hit'] = 'copchase/' + w + 'hit'; });
var audio = {};
function play(name) {
  if (!name || !SND[name]) return;
  try {
    if (!audio[name]) { audio[name] = new Audio('sound/' + SND[name] + '.wav'); audio[name].volume = 0.3; }
    audio[name].currentTime = 0;
    var p = audio[name].play(); if (p && p.catch) p.catch(function () {});
  } catch (e) {}
}

/* ---------- DOM helpers ---------- */
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(label, fn, cls) { var b = el('button', 'btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.onclick = fn; return b; }
function row(a, b, cls) { var r = el('div', 'row' + (cls ? ' ' + cls : '')); r.appendChild(el('span', null, a)); r.appendChild(el('span', null, b)); return r; }
function seg(text) {   // exact digits on a 7-segment font
  return String(text).split('').map(function (c) { return /\d/.test(c) ? '<i>' + c + '</i>' : '<b>' + c + '</b>'; }).join('');
}

/* ---------- themes and pixel portraits ---------- */
var NAMES = { cop: 'hardass', lady: 'oldlady', doctor: 'doctor', kidney: 'kidney', shark0: 'harry', shark1: 'sandy', shark2: 'tank', shark3: 'bertha', shark4: 'mickey' };
function themeColors() {
  var cs = getComputedStyle(document.documentElement);
  return ['--pap', '--sur', '--lin', '--ink'].map(function (v) {
    var h = cs.getPropertyValue(v).trim().replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  });
}
function drawPortrait(c, name, frame) {
  var d = window.PORTRAITS && window.PORTRAITS[name]; if (!d) return;
  var rows = d[frame || 0], pal = themeColors(), ctx = c.getContext('2d'), im = ctx.createImageData(32, 48), i = 0;
  for (var y = 0; y < 48; y++) for (var x = 0; x < 32; x++) {
    var p = pal[rows[y].charCodeAt(x) - 48]; im.data[i++] = p[0]; im.data[i++] = p[1]; im.data[i++] = p[2]; im.data[i++] = 255;
  }
  ctx.putImageData(im, 0, 0);
}
function redrawPortraits() { Array.prototype.forEach.call(document.querySelectorAll('canvas[data-por]'), function (c) { drawPortrait(c, c.getAttribute('data-por'), 0); }); }
var THEMES = { gbc: 'GBC', dmg: 'DMG', apple2: 'APPLE II' };
function setTheme(t) {
  if (!THEMES[t]) t = 'gbc';
  document.documentElement.setAttribute('data-theme', t);
  tryLS(function () { localStorage.setItem('packetPushersTheme', t); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-set]'), function (b) {
    var on = b.getAttribute('data-theme-set') === t; b.textContent = (on ? '● ' : '○ ') + THEMES[b.getAttribute('data-theme-set')];
  });
  redrawPortraits();
}
var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
setInterval(function () {   // idle blink
  if (reduceMotion && reduceMotion.matches) return;
  var cs = Array.prototype.slice.call(document.querySelectorAll('canvas[data-por]'));
  cs.forEach(function (c) { if (c.className.indexOf('kid') < 0) drawPortrait(c, c.getAttribute('data-por'), 1); });
  setTimeout(function () { cs.forEach(function (c) { if (c.className.indexOf('kid') < 0) drawPortrait(c, c.getAttribute('data-por'), 0); }); }, 140);
}, 3500);
function portrait(por) {
  var c = el('canvas'); c.width = 32; c.height = 48;
  c.setAttribute('data-por', NAMES[por] || 'doctor'); drawPortrait(c, NAMES[por] || 'doctor', 0); return c;
}

/* ---------- dialogs (stackable) ---------- */
var stack = [];
// o: title, body (node or string), buttons [{label, fn, primary}], closable, big, shake, onCancel
function dialog(o) {
  var back = el('div', 'backdrop'), d = el('div', 'dlg' + (o.big ? ' big' : '') + (o.shake ? ' shake' : ''));
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  var tb = el('div', 'titlebar'); tb.appendChild(el('span', null, o.title || ''));
  var api = { el: d, close: function () { var i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); back.remove(); } };
  api.cancel = function () { api.close(); if (o.onCancel) o.onCancel(); };
  if (o.closable !== false) { var x = el('button', 'x', 'X'); x.type = 'button'; x.onclick = api.cancel; tb.appendChild(x); }
  d.appendChild(tb);
  var body = el('div', 'dlg-body'); body.appendChild(typeof o.body === 'string' ? el('div', null, o.body) : o.body); d.appendChild(body);
  var bs = el('div', 'dlg-btns'), first = null;
  (o.buttons || []).forEach(function (b) {
    var e = btn(b.label, function () { play('touchsound'); b.fn(api); }, b.primary ? 'primary' : '');
    if (b.primary && !first) first = e; bs.appendChild(e);
  });
  d.appendChild(bs); back.appendChild(d); $('dialogs').appendChild(back);
  api.cancelable = o.closable !== false; api.primary = first; api.body = body; api.btns = bs;
  stack.push(api);
  var f = d.querySelector('input,select') || first; if (f) { f.focus(); if (f.select) f.select(); }
  return api;
}
document.addEventListener('keydown', function (e) {
  var top = stack[stack.length - 1]; if (!top) return;
  if (e.key === 'Escape' && top.cancelable) top.cancel();
  else if (e.key === 'Enter' && top.primary && e.target.tagName !== 'BUTTON') { e.preventDefault(); top.primary.click(); }
});

function msgBox(text, title, tone) {
  return new Promise(function (res) {
    dialog({ title: title || 'Packet Pushers', body: el('div', 'msg ' + (tone || ''), text), closable: false, buttons: [{ label: 'OK', primary: true, fn: function (d) { d.close(); res(); } }] });
  });
}
function yesNo(title, text, por, sfx) {
  play(sfx);
  return new Promise(function (res) {
    var done = function (v) { return function (d) { d.close(); res(v); }; };
    dialog({ title: title, body: por ? artBody(por, text) : text, closable: false, buttons: [{ label: 'Yes', primary: true, fn: done(true) }, { label: 'No', fn: done(false) }] });
  });
}
function artBody(por, text, extra) {
  var w = el('div'), a = el('div', 'art');
  a.appendChild(portrait(por)); var b = el('div', 'bubble', text); a.appendChild(b); w.appendChild(a);
  if (extra) w.appendChild(extra);
  return w;
}
// A message from the rules: with a character it is a speech bubble, else a message box.
function showCard(c) {
  play(c.sfx); news(c.text, c.tone);
  if (c.title === 'Cops!') return Promise.resolve();   // the chase dialog says it
  return new Promise(function (res) {
    dialog({ title: c.title, body: c.por ? artBody(c.por, c.text) : el('div', 'msg ' + c.tone, c.text), closable: false, shake: !!c.shake,
      buttons: [{ label: 'OK', primary: true, fn: function (d) { d.close(); res(); } }] });
  });
}

/* ---------- number prompt ---------- */
// o: title, prompt, max, price (per unit, 0 = none), mult, lines [[a,b]], sell {total,n}, art (por), bubble
function numBox(o) {
  return new Promise(function (res) {
    var mult = o.mult || 1, max = o.max;
    var input = el('input'); input.type = 'number'; input.min = 0; input.max = max; input.step = 1; input.value = max; input.inputMode = 'numeric';
    var info = el('div', 'info');
    var v = function () { var n = Math.floor(Number(input.value)); return isNaN(n) ? 0 : Math.max(0, Math.min(max, n)); };
    function upd() {
      var n = v(), t = n * mult * (o.price || 0); info.innerHTML = '';
      (o.lines || []).forEach(function (l) { info.appendChild(row(l[0], l[1])); });
      if (o.price) info.appendChild(row(o.sell ? 'Value' : 'Total cost', money(t)));
      if (o.sell) {
        info.appendChild(row('Average cost', money(o.sell.n ? Math.floor(o.sell.total / o.sell.n) : 0)));
        var pl = t - Math.floor(o.sell.total * n / o.sell.n);
        info.appendChild(row(pl < 0 ? 'Loss' : pl > 0 ? 'Profit' : 'Profit / loss', (pl < 0 ? '-$' : '$') + fmt(Math.abs(pl)), pl < 0 ? 'bad' : pl > 0 ? 'good' : ''));
      }
    }
    input.oninput = upd;
    var ask = el('div', 'askrow'); ask.appendChild(el('span', 'cap', o.prompt)); ask.appendChild(input);
    var body = el('div');
    if (o.art) { body.appendChild(artBody(o.art, o.bubble)); }
    body.appendChild(ask); body.appendChild(info);
    var close = function (n) { return function (d) { d.close(); res(n); }; };
    dialog({ title: o.title, body: body, onCancel: function () { res(0); }, buttons: [
      { label: 'OK', primary: true, fn: function (d) { var n = v(); d.close(); res(n); } },
      { label: 'Max', fn: function () { input.value = max; upd(); } },
      { label: 'Cancel', fn: close(0) }] });
    upd();
  });
}

/* ---------- the main window ---------- */
function news(text, tone) {
  var n = $('news'); if (!n) return;
  n.appendChild(el('div', tone === 'bad' ? 'bad' : tone === 'good' ? 'good' : '', text)); n.scrollTop = n.scrollHeight;
}
function lastWords(w) { return w.name; }

function render() {
  var g = game; if (!g) return;
  var C = g.city_();
  $('vDay').innerHTML = seg(g.day + '/' + g.maxDays);
  $('vCash').innerHTML = seg(fmt(g.cash)); $('vBank').innerHTML = seg(fmt(g.bank)); $('vDebt').innerHTML = seg(fmt(g.debt()));
  var rack = []; for (var w = 0; w < 6; w++) if (g.own[w]) rack.push(PP.WEAPONS[w].name + (PP.WEAPONS[w].use ? ' ' + fmt(g.ammo[w]) : ''));
  $('vRack').textContent = 'WEAPON RACK: ' + (rack.length ? rack.join(', ') : 'EMPTY');
  $('vHealth').textContent = g.hp + '%'; $('vHealthFill').style.width = g.hp + '%';
  $('kid1').className = 'kid' + (g.kidneys < 1 ? ' gone' : ''); $('kid2').className = 'kid' + (g.kidneys < 2 ? ' gone' : '');
  $('vCity').textContent = C.name + ', ' + C.country;
  $('vFrom').textContent = C.transit + ' from ' + g.place() + ':';
  var last = g.day >= g.maxDays, grid = $('locGrid'); grid.innerHTML = '';
  if (last) {
    grid.style.display = 'block'; grid.appendChild(btn('Finish', ui.travelFinish, 'wide primary'));
  } else {
    grid.style.display = '';
    C.loc.forEach(function (n, i) { var b = btn(n, function () { goTo({ loc: i }); }); if (i === g.loc) b.disabled = true; grid.appendChild(b); });
  }
  var ab = $('airportBtn'); ab.textContent = C.airport + ' Airport'; ab.disabled = last || busy; ab.onclick = airportDialog;

  var m = $('market'); m.innerHTML = '';
  for (var d = 0; d < PP.NDRUG; d++) if (g.price[d]) (function (d) {
    var p = g.price[d], tr = el('tr', d === selM ? 'sel' : ''), ar = el('td', 'ar');
    var cls = !g.last[d] ? '' : p > g.last[d] ? 'up' : p < g.last[d] ? 'dn' : 'eq';
    var sp = el('span', cls, !g.last[d] ? '' : p > g.last[d] ? '▲' : p < g.last[d] ? '▼' : '↔'); ar.appendChild(sp);
    tr.appendChild(ar); tr.appendChild(el('td', null, PP.DRUGS[d])); tr.appendChild(el('td', 'num', fmt(p)));
    tr.setAttribute('data-d', d); tr.onclick = function () { selM = d; selC = -1; render(); };
    tr.ondblclick = function () { selM = d; buyDrug(); };
    m.appendChild(tr);
  })(d);
  var cb = $('coat'); cb.innerHTML = '';
  for (d = 0; d < PP.NDRUG; d++) if (g.held[d]) (function (d) {
    var tr = el('tr', d === selC ? 'sel' : '');
    tr.appendChild(el('td', null, PP.DRUGS[d])); tr.appendChild(el('td', 'num', fmt(g.held[d]))); tr.appendChild(el('td', 'num', fmt(g.avgCost(d))));
    tr.setAttribute('data-d', d); tr.onclick = function () { selC = d; selM = -1; render(); };
    tr.ondblclick = function () { selC = d; sellDrug(); };
    cb.appendChild(tr);
  })(d);
  $('vSpace').textContent = g.used() + '/' + g.space;
  if (selM >= 0 && !g.price[selM]) selM = -1;
  if (selC >= 0 && !g.held[selC]) selC = -1;
  var on = !!game && !game.over && !busy;
  $('bBuy').disabled = !(on && selM >= 0); $('bSell').disabled = !(on && selC >= 0); $('bDump').disabled = !(on && selC >= 0);
  $('bHist').disabled = !on; $('bFin').disabled = !on; $('bStore').disabled = !on; $('bHosp').disabled = !(on && g.hp < 100); $('bNew').disabled = busy;
}
// Arrow keys move the selection in a focused drug list; Enter buys or sells.
function listKeys(e, market) {
  if (!guard()) return;
  var ds = Array.prototype.map.call($(market ? 'market' : 'coat').children, function (r) { return +r.getAttribute('data-d'); });
  if (!ds.length) return;
  var cur = market ? selM : selC, i = ds.indexOf(cur);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); i = e.key === 'ArrowDown' ? Math.min(ds.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
    if (market) { selM = ds[i]; selC = -1; } else { selC = ds[i]; selM = -1; }
    render(); var r = $(market ? 'market' : 'coat').children[i]; if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); (market ? buyDrug : sellDrug)(); }
}
function guard() { return game && !game.over && !busy; }
function report(r) { if (r.text) news(r.text, r.ok ? 'good' : 'bad'); play(r.ok ? r.sfx : 'actionfail'); render(); }

/* ---------- trade ---------- */
function buyDrug() {
  if (!guard() || selM < 0) return;
  var g = game, d = selM, max = g.maxBuy(d), afford = Math.floor(g.cash / g.price[d]);
  if (!max) return msgBox(g.free() ? 'You cannot afford that item.' : 'Erm, your pockets are full, dude.', 'Buy Drugs', 'bad').then(function () { play('actionfail'); });
  numBox({ title: 'Buy ' + PP.DRUGS[d], prompt: 'How many do you wish to buy?', max: max, price: g.price[d],
    lines: [['Price each', money(g.price[d])], ['You can afford', fmt(afford) + ' unit(s)'], ['Room in coat', fmt(g.free()) + ' unit(s)']] })
    .then(function (q) { if (q) report(g.buy(d, q)); });
}
function sellDrug() {
  if (!guard() || selC < 0) return;
  var g = game, d = selC;
  if (!g.price[d]) return msgBox('Hello? Do you see ' + PP.DRUGS[d] + ' on the market here?', 'Sell Drugs', 'bad');
  numBox({ title: 'Sell ' + PP.DRUGS[d], prompt: 'How many do you wish to sell?', max: g.held[d], price: g.price[d], sell: { total: g.cost[d], n: g.held[d] },
    lines: [['Price each', money(g.price[d])], ['You have', fmt(g.held[d])]] })
    .then(function (q) { if (q) report(g.sell(d, q)); });
}
function dumpDrug() {
  if (!guard() || selC < 0) return;
  var g = game, d = selC;
  numBox({ title: 'Dump ' + PP.DRUGS[d], prompt: 'How many do you wish to dump?', max: g.held[d] }).then(function (q) { if (q) report(g.dump(d, q)); });
}

/* ---------- travel ---------- */
function airportDialog() {
  if (!guard()) return;
  var g = game, pick = -1, tb = el('tbody'), t = el('table', 'table');
  var h = el('thead'), hr = el('tr'); ['Airport', 'City'].forEach(function (x) { hr.appendChild(el('th', null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
  var go;
  PP.CITIES.forEach(function (c, i) {
    if (i === g.city) return;
    var tr = el('tr'); tr.appendChild(el('td', null, c.airport)); tr.appendChild(el('td', null, c.name));
    tr.onclick = function () { pick = i; Array.prototype.forEach.call(tb.children, function (r) { r.className = ''; }); tr.className = 'sel'; go.disabled = false; };
    tr.ondblclick = function () { tr.onclick(); go.click(); };
    tb.appendChild(tr);
  });
  var sc = el('div', 'scroll'); sc.appendChild(t);
  var body = el('div'); body.appendChild(el('div', 'info', 'Fly from ' + g.city_().airport + ' Airport. Choose your destination:')); body.appendChild(sc);
  var dl = dialog({ title: 'Airport', body: body, big: true, buttons: [
    { label: 'Fly', primary: true, fn: function (d) { if (pick < 0) return; d.close(); play('airport'); goTo({ city: pick }); } },
    { label: 'Cancel', fn: function (d) { d.close(); } }] });
  go = dl.primary; go.disabled = true;
}
function goTo(dest) { if (guard()) runTrip(dest); }

async function runTrip(dest) {
  busy = true; render();
  $('news').innerHTML = '';
  if (dest.city != null) news('You fly to ' + PP.CITIES[dest.city].name + '.');
  var it = game.travel(dest), r = it.next(), ans;
  try {
    while (!r.done) {
      var s = r.value; ans = undefined;
      if (s.kind === 'card') await showCard(s);
      else if (s.kind === 'ask') { news(s.text); ans = await yesNo(s.title, s.text, null, s.sfx); }
      else if (s.kind === 'fight') await runFight(s.fight, 'cop');
      render();
      r = it.next(ans);
    }
  } finally { busy = false; }
  selM = selC = -1; render();
  if (game.over) endGame();
}
ui_finish = function () {
  if (!guard()) return;
  yesNo('Finish', 'It is the last day. End the game now?').then(function (y) { if (y) { game.finish(); render(); endGame(); } });
};
var ui_finish;

/* ---------- cops ---------- */
function runFight(f) {
  return new Promise(function (resolve) {
    var g = game, lg = el('div', 'log'), dlg, intro = 'Officer Hardass and ' + (f.n) + ' of his deputies are chasing you!';
    var cap = el('div', 'bubble'), hp = el('div', 'info');
    function text() { return f.n > 0 ? 'Officer Hardass and ' + f.n + ' of his deputies are chasing you!' : 'Officer Hardass is still chasing you!'; }
    var body = el('div'), a = el('div', 'art'); a.appendChild(portrait('cop')); a.appendChild(cap); body.appendChild(a); body.appendChild(hp); body.appendChild(lg);
    function status() { cap.textContent = text(); hp.innerHTML = ''; hp.appendChild(row('Cops', fmt(f.n + 1))); hp.appendChild(row('Your health', g.hp + '%')); }
    function apply(r) {
      r.msgs.forEach(function (m) { lg.appendChild(el('div', m.tone === 'bad' ? 'bad' : m.tone === 'good' ? 'good' : '', m.text)); news(m.text, m.tone); });
      lg.scrollTop = lg.scrollHeight;
      var seq = r.msgs.filter(function (m) { return m.sfx; }), i = 0;
      (function next() { if (i < seq.length) { play(seq[i++].sfx); setTimeout(next, 450); } })();
      render(); status();
      if (r.done) buttons(true);
    }
    function weaponPick() {
      var ws = f.weapons();
      if (!ws.length) { play('actionfail'); lg.appendChild(el('div', 'bad', 'You have nothing to fight with!')); return; }
      var tb = el('tbody'), t = el('table', 'table'), pick = ws[0];
      var h = el('thead'), hr = el('tr'); ['Weapon', 'Power', 'Ammo'].forEach(function (x) { hr.appendChild(el('th', null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
      ws.forEach(function (w, i) {
        var W = PP.WEAPONS[w], tr = el('tr', i === 0 ? 'sel' : '');
        tr.appendChild(el('td', null, W.name)); tr.appendChild(el('td', 'num', String(W.power))); tr.appendChild(el('td', 'num', W.use ? fmt(g.ammo[w]) : '-'));
        tr.onclick = function () { pick = w; Array.prototype.forEach.call(tb.children, function (r) { r.className = ''; }); tr.className = 'sel'; };
        tr.ondblclick = function () { tr.onclick(); d2.primary.click(); };
        tb.appendChild(tr);
      });
      var sc = el('div', 'scroll'); sc.appendChild(t);
      var d2 = dialog({ title: 'Fight', body: sc, buttons: [{ label: 'Fire', primary: true, fn: function (d) { d.close(); apply(f.fight(pick)); } }, { label: 'Cancel', fn: function (d) { d.close(); } }] });
    }
    function buttons(over) {
      dlg.btns.innerHTML = '';
      var add = function (l, fn, p) { var b = btn(l, function () { play('touchsound'); fn(); }, p ? 'primary' : ''); dlg.btns.appendChild(b); return b; };
      if (over) { var ok = add('OK', function () { dlg.close(); resolve(); }, true); dlg.primary = ok; ok.focus(); return; }
      add('Run', function () { apply(f.run()); });
      add('Fight', weaponPick);
      add('Stay and face the music', function () { apply(f.face()); });
      add('Dump drugs', function () {
        if (!g.used()) return apply(f.dump());
        yesNo('Dump', 'Are you sure you want to dump all your drugs?').then(function (y) { if (y) apply(f.dump()); });
      });
    }
    dlg = dialog({ title: 'Officer Hardass', body: body, big: true, closable: false, shake: true, buttons: [] });
    status(); lg.appendChild(el('div', 'bad', intro)); buttons(false);
  });
}

/* ---------- finances ---------- */
function finances() {
  if (!guard()) return;
  var g = game, pickO = -1, pickL = -1, status = el('div', 'log'), dl;
  var body = el('div');
  function say(r) { if (r.text) { status.appendChild(el('div', r.ok ? 'good' : 'bad', r.text)); status.scrollTop = status.scrollHeight; } play(r.ok ? r.sfx : 'actionfail'); render(); draw(); }
  function table(heads, rows, sel, onsel) {
    var t = el('table', 'table'), h = el('thead'), hr = el('tr'), tb = el('tbody');
    heads.forEach(function (x, i) { hr.appendChild(el('th', i ? 'num' : null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
    rows.forEach(function (cells, i) {
      var tr = el('tr', i === sel ? 'sel' : ''); cells.forEach(function (c, j) { tr.appendChild(el('td', j ? 'num' : null, c)); });
      tr.onclick = function () { onsel(i); }; tb.appendChild(tr);
    });
    if (!rows.length) { var e = el('tr'); var td = el('td', null, 'none'); td.colSpan = heads.length; e.appendChild(td); tb.appendChild(e); }
    return t;
  }
  function draw() {
    body.innerHTML = '';
    var bank = el('div', 'grp'); bank.appendChild(el('div', 'gt', 'Savings & Loan (5% daily interest)'));
    bank.appendChild(row('Cash', money(g.cash))); bank.appendChild(row('Bank', money(g.bank)));
    var amt = el('input'); amt.type = 'number'; amt.min = 0; amt.placeholder = 'Amount'; amt.id = 'bankAmt';
    var ar = el('div', 'askrow'); ar.appendChild(amt);
    var val = function () { var n = Math.floor(Number(amt.value)); return isNaN(n) ? 0 : n; };
    ar.appendChild(btn('Deposit', function () { say(g.deposit(val())); }));
    ar.appendChild(btn('Withdraw', function () { say(g.withdraw(val())); }));
    bank.appendChild(ar);
    var ar2 = el('div', 'askrow');
    ar2.appendChild(btn('Deposit all', function () { say(g.deposit(g.cash)); })); ar2.appendChild(btn('Withdraw all', function () { say(g.withdraw(g.bank)); }));
    bank.appendChild(ar2); body.appendChild(bank);

    var sh = el('div', 'grp'); sh.appendChild(el('div', 'gt', 'Loan sharks')); sh.appendChild(row('Total debt', money(g.debt()), 'bad'));
    var open = g.openSharks();
    sh.appendChild(el('div', 'info', 'Offerings:'));
    var sc1 = el('div', 'scroll'); sc1.appendChild(table(['Shark', 'Rate', 'Term', 'Up to'], open.map(function (s) { var S = PP.SHARKS[s]; return [S.name, S.rate + '%', S.term + 'd', money(g.borrowLimit(s))]; }), pickO, function (i) { pickO = i; pickL = -1; draw(); }));
    sh.appendChild(sc1);
    var bamt = el('input'); bamt.type = 'number'; bamt.min = 0; bamt.placeholder = 'Amount';
    var br = el('div', 'askrow'); br.appendChild(bamt);
    br.appendChild(btn('Borrow', function () {
      if (pickO < 0) return say({ ok: false, text: 'Select a loan shark first.' });
      var s = open[pickO]; if (g.debt() >= PP.DEBT_CAP) return say({ ok: false, text: 'Note: your maximum TOTAL debt cannot exceed $1000000' });
      var n = Math.floor(Number(bamt.value)); if (isNaN(n)) n = 0; pickO = -1; say(g.borrow(s, n));
    }));
    sh.appendChild(br);
    sh.appendChild(el('div', 'info', 'Your loans:'));
    var sc2 = el('div', 'scroll');
    sc2.appendChild(table(['Shark', 'Owe', 'Due', 'Pay off'], g.loans.map(function (l, i) { return [PP.SHARKS[l.shark].name, fmt(l.bal), l.left > 0 ? l.left + 'd' : l.left === 0 ? 'today' : (-l.left) + 'd late', fmt(g.payoff(i))]; }), pickL, function (i) { pickL = i; pickO = -1; draw(); }));
    sh.appendChild(sc2);
    var rr = el('div', 'askrow'); rr.appendChild(btn('Repay selected', function () {
      if (pickL < 0) return say({ ok: false, text: 'Select a loan first.' });
      var s = g.loans[pickL].shark; pickL = -1; say(g.repay(s));
    })); sh.appendChild(rr);
    body.appendChild(sh); body.appendChild(status);
  }
  dl = dialog({ title: 'Finances', body: body, big: true, buttons: [{ label: 'Close', primary: true, fn: function (d) { d.close(); render(); } }] });
  draw();
}

/* ---------- store ---------- */
function store() {
  if (!guard()) return;
  var g = game, pick = 0, dl, body = el('div'), status = el('div', 'log');
  function say(r) { if (r.text) status.appendChild(el('div', r.ok ? 'good' : 'bad', r.text)); status.scrollTop = status.scrollHeight; play(r.ok ? r.sfx : 'actionfail'); render(); draw(); }
  function draw() {
    body.innerHTML = '';
    body.appendChild(row('Cash', money(g.cash)));
    body.appendChild(el('div', 'info', 'Weapons and ammo (packs of 10):'));
    var t = el('table', 'table'), h = el('thead'), hr = el('tr'), tb = el('tbody');
    ['Item', 'Price', 'Power', 'Have'].forEach(function (x, i) { hr.appendChild(el('th', i ? 'num' : null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
    var items = [];
    PP.WEAPONS.forEach(function (W, w) { items.push({ w: w, ammo: false, c: [W.name, fmt(g.storePrice(w)), String(W.power), g.own[w] ? 'owned' : ''] }); });
    PP.WEAPONS.forEach(function (W, w) { if (W.use) items.push({ w: w, ammo: true, c: [W.ammoName, fmt(g.ammoPrice(w)) + ' ea', '', fmt(g.ammo[w])] }); });
    items.forEach(function (it, i) {
      var tr = el('tr', i === pick ? 'sel' : ''); it.c.forEach(function (x, j) { tr.appendChild(el('td', j ? 'num' : null, x)); });
      tr.onclick = function () { pick = i; draw(); }; tr.ondblclick = buy; tb.appendChild(tr);
    });
    var sc = el('div', 'scroll'); sc.style.maxHeight = '260px'; sc.appendChild(t); body.appendChild(sc); body.appendChild(status);
    return items;
  }
  function buy() {
    var it = draw && itemsNow()[pick]; if (!it) return;
    if (!it.ammo) { var r = g.buyWeapon(it.w); say(r); if (r.ok && PP.WEAPONS[it.w].use) ammo(it.w); return; }
    ammo(it.w);
  }
  function itemsNow() { var a = []; PP.WEAPONS.forEach(function (W, w) { a.push({ w: w, ammo: false }); }); PP.WEAPONS.forEach(function (W, w) { if (W.use) a.push({ w: w, ammo: true }); }); return a; }
  function ammo(w) {
    var W = PP.WEAPONS[w], max = Math.floor(g.maxAmmo(w) / 10);
    if (!max) return say({ ok: false, text: 'You cannot afford that item.' });
    numBox({ title: W.ammoName, prompt: 'How many packs of 10 do you wish to buy?', max: max, mult: 10, price: g.ammoPrice(w), lines: [['Price per pack', money(g.ammoPrice(w) * 10)], ['Power', String(W.power)]] })
      .then(function (q) { if (q) say(g.buyAmmo(w, q * 10)); });
  }
  dl = dialog({ title: 'Store', body: body, big: true, buttons: [{ label: 'Buy', primary: true, fn: buy }, { label: 'Close', fn: function (d) { d.close(); render(); } }] });
  draw();
}

/* ---------- hospital ---------- */
function hospital() {
  if (!guard()) return;
  var g = game, info = g.hospitalInfo();
  if (!info.ok) { play('actionfail'); return msgBox(info.text, 'Visit Hospital', 'bad'); }
  play('doctor');
  numBox({ title: 'Visit Hospital', prompt: 'How many do you wish to buy?', max: info.max, art: 'doctor',
    bubble: 'Welcome to my surgery! Not feeling well, huh? I can fix you up for a mere $' + fmt(info.price) + ' per health point. You can afford ' + fmt(info.max) + ' health points.',
    price: info.price, lines: [['Health now', g.hp + '%']] }).then(async function (q) {
    if (!q) return;
    var r = g.heal(q); busy = true; render();
    try {
      if (r.text) report(r);
      for (var i = 0; i < r.cards.length; i++) await showCard(r.cards[i]);
    } finally { busy = false; }
    render();
  });
}

/* ---------- price history, finances overview ---------- */
function history() {
  if (!guard()) return;
  var g = game, sel = el('select'), box = el('div');
  PP.DRUGS.forEach(function (n, d) { var o = el('option', null, n); o.value = d; sel.appendChild(o); });
  sel.value = selM >= 0 ? selM : selC >= 0 ? selC : 0;
  function draw() {
    var d = Number(sel.value), h = g.hist[d], mx = Math.max.apply(null, h.concat([1])), ch = el('div', 'chart');
    h.forEach(function (p) { var b = el('div', 'b' + (p ? '' : ' none')); b.style.height = (p ? Math.max(4, Math.round(p / mx * 100)) : 4) + '%'; b.appendChild(el('span', null, p ? fmt(p) : '-')); ch.appendChild(b); });
    box.innerHTML = ''; box.appendChild(ch);
    box.appendChild(row('Price now', g.price[d] ? money(g.price[d]) : 'not on sale'));
    box.appendChild(row('Last ' + h.length + ' days', 'oldest to newest'));
  }
  sel.onchange = draw;
  var body = el('div'); body.appendChild(sel); body.appendChild(box);
  dialog({ title: 'Price History', body: body, buttons: [{ label: 'Close', primary: true, fn: function (d) { d.close(); } }] });
  draw();
}

/* ---------- high scores and game over ---------- */
function loadScores(len) { return tryLS(function () { return JSON.parse(localStorage.getItem('packetPushersHS' + len)); }) || []; }
function saveScores(len, list) { tryLS(function () { localStorage.setItem('packetPushersHS' + len, JSON.stringify(list)); }); }
function scoresDialog(len, hl, after) {
  len = len || (game ? game.maxDays : 30);
  var tabs = el('div', 'tabs'), body = el('div'), dlg;
  PP.LENGTHS.forEach(function (l) { var b = btn(l + ' days', function () { dlg.close(); scoresDialog(l, l === len ? hl : -1, after); }, l === len ? 'on' : ''); tabs.appendChild(b); });
  body.appendChild(tabs);
  var list = loadScores(len), t = el('table', 'table'), tb = el('tbody'), h = el('thead'), hr = el('tr');
  ['#', 'Name', 'Score'].forEach(function (x, i) { hr.appendChild(el('th', i === 2 ? 'num' : null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
  list.forEach(function (e, i) { var tr = el('tr', i === hl ? 'sel' : ''); tr.appendChild(el('td', null, String(i + 1))); tr.appendChild(el('td', null, e.name)); tr.appendChild(el('td', 'num', money(e.score))); tb.appendChild(tr); });
  if (!list.length) { var e = el('tr'), td = el('td', null, 'No scores yet for ' + len + ' days.'); td.colSpan = 3; e.appendChild(td); tb.appendChild(e); }
  var sc = el('div', 'scroll'); sc.style.maxHeight = '300px'; sc.appendChild(t); body.appendChild(sc);
  dlg = dialog({ title: 'High Scores', body: body, onCancel: after, buttons: [{ label: 'Close', primary: true, fn: function (d) { d.close(); if (after) after(); } }] });
}

function endGame() {
  var g = game; busy = true; render();
  play(g.over > 1 ? (g.over === 2 || g.over === 3 ? 'wasted' : 'dead') : 'lastday');
  var score = g.score(), body = el('div');
  var list = loadScores(g.maxDays), qualifies = PP.addScore(list.slice(), g.name, score) >= 0;
  var intro = el('div', 'msg ' + (g.over > 1 ? 'bad' : 'good'), g.gameOverText()); body.appendChild(intro);
  if (g.over > 1) body.appendChild(el('div', 'msg bad', 'YOU ARE DEAD'));
  var tally = el('div', 'info'); tally.appendChild(row('Cash', money(g.cash))); tally.appendChild(row('Bank', money(g.bank))); tally.appendChild(row('Debt', money(g.debt())));
  tally.appendChild(row('Score', money(score), 'good')); body.appendChild(tally);
  var nm = el('input'); nm.type = 'text'; nm.maxLength = 12; nm.value = g.name;
  if (qualifies) { var ar = el('div', 'askrow'); ar.appendChild(el('span', 'cap', 'Enter your name:')); ar.appendChild(nm); body.appendChild(ar); }
  else body.appendChild(el('div', 'info', 'Your score of ' + money(score) + ' was not good enough to get on your high score list.'));
  var done = false, status = el('div', 'info'); body.appendChild(status);
  dialog({ title: 'Game Over', body: body, closable: false, big: true, buttons: [
    { label: 'OK', primary: true, fn: function (d) {
      var rank = -1;
      if (qualifies && !done) { done = true; rank = PP.addScore(list, nm.value.trim() || g.name, score); saveScores(g.maxDays, list); }
      d.close(); busy = false; scoresDialog(g.maxDays, rank, function () { newGame(); });
    } },
    { label: 'Submit online', fn: function (d) { submitGlobal(qualifies ? nm.value.trim() || g.name : g.name, g, status, d.btns.children[1]); } }] });
}

/* ---------- global leaderboard (api/leaderboard) ---------- */
/* The API runs on Vercel; other hosts (GitHub Pages: local.packetpushers.app) call it there (CORS is open for /api). */
var API = /(^|\.)packetpushers\.app$/.test(location.hostname) && location.hostname !== 'local.packetpushers.app' || /\.vercel\.app$/.test(location.hostname) ? '' : 'https://www.packetpushers.app';
function submitGlobal(name, g, status, b) {
  var end = Date.now(), net = g.cash + g.bank - g.debt();
  status.className = 'info'; status.textContent = 'Submitting…'; if (b) b.disabled = true;
  return fetch(API + '/api/leaderboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
    playerName: String(name).slice(0, 50) || 'Dealer',
    gameData: { score: net, day: g.day, gameLength: g.maxDays, startTime: startTime, endTime: end, version: VERSION, playerStats: { cash: g.cash, bank: g.bank, debt: g.debt() } } }) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j.success !== false, j: j }; }); })
    .then(function (o) {
      if (o.ok) { var rk = o.j.ranking; rk = rk && typeof rk === 'object' ? (rk.rank || rk.position) : rk; status.className = 'info good'; status.textContent = 'Submitted!' + (rk ? ' Rank #' + rk : ''); }
      else { status.className = 'info bad'; status.textContent = o.j.reason || o.j.error || 'Could not submit.'; if (b) b.disabled = false; }
    }, function () { status.className = 'info bad'; status.textContent = 'Could not submit.'; if (b) b.disabled = false; });
}
function globalDialog(len) {
  len = len || (game ? game.maxDays : 30);
  var body = el('div'), tabs = el('div', 'tabs'), out = el('div'), tb = [];
  PP.LENGTHS.forEach(function (l) { var b = btn(l + ' days', function () { tb.forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); load(l); }, l === len ? 'on' : ''); tb.push(b); tabs.appendChild(b); });
  body.appendChild(tabs); body.appendChild(out);
  var cur = 0;
  function load(l) {
    var mine = ++cur; out.innerHTML = ''; out.appendChild(el('div', 'info', 'Loading…'));
    fetch(API + '/api/leaderboard?length=' + l + '&limit=10').then(function (r) { return r.json(); }).then(function (j) {
      if (mine !== cur) return; out.innerHTML = '';
      var list = j && j.success && j.leaderboard;
      if (!list) throw 0;
      if (!list.length) { out.appendChild(el('div', 'info', 'No scores yet.')); return; }
      var t = el('table', 'table'), h = el('thead'), hr = el('tr'), b = el('tbody');
      ['#', 'Name', 'Score'].forEach(function (x, i) { hr.appendChild(el('th', i === 2 ? 'num' : null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(b);
      list.forEach(function (e, i) { var tr = el('tr'); tr.appendChild(el('td', null, String(i + 1))); tr.appendChild(el('td', null, e.player_name)); tr.appendChild(el('td', 'num', money(e.score))); b.appendChild(tr); });
      var sc = el('div', 'scroll'); sc.style.maxHeight = '300px'; sc.appendChild(t); out.appendChild(sc);
    }).catch(function () { if (mine === cur) { out.innerHTML = ''; out.appendChild(el('div', 'info bad', 'Could not load the leaderboard.')); } });
  }
  dialog({ title: 'Global Leaderboard', body: body, buttons: [{ label: 'Close', primary: true, fn: function (d) { d.close(); } }] });
  load(len);
}

/* ---------- new game, menus ---------- */
function newGame(first) {
  if (busy) return;
  var saved = tryLS(function () { return localStorage.getItem('packetPushersPlayerName'); }) || '';
  var nm = el('input'); nm.type = 'text'; nm.maxLength = 12; nm.placeholder = 'Dealer'; nm.value = saved;
  var len = 30, tabs = el('div', 'tabs'), bs = [], body = el('div');
  PP.LENGTHS.forEach(function (l) { var b = btn(l + ' days', function () { len = l; bs.forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }, l === len ? 'on' : ''); bs.push(b); tabs.appendChild(b); });
  var r1 = el('div', 'askrow'); r1.appendChild(el('span', 'cap', 'Your name:')); r1.appendChild(nm);
  var cs = el('select'); PP.CITIES.forEach(function (c, i) { var o = el('option', null, c.name); o.value = i; cs.appendChild(o); });
  var r2 = el('div', 'askrow'); r2.appendChild(el('span', 'cap', 'City:')); r2.appendChild(cs);
  var r3 = el('div', 'askrow'); r3.appendChild(el('span', 'cap', 'Theme:'));   /* reachable before any game: the menu bar sits behind this dialog */
  Object.keys(THEMES).forEach(function (k) { var b = btn((document.documentElement.getAttribute('data-theme') || 'gbc') === k ? '● ' + THEMES[k] : '○ ' + THEMES[k], function () { setTheme(k); }); b.setAttribute('data-theme-set', k); r3.appendChild(b); });
  body.appendChild(el('div', 'info', 'You owe $5,500 to Honest Harry and have $2,000 in cash. How long do you want to play?')); body.appendChild(r1); body.appendChild(el('div', 'info', 'Game length:')); body.appendChild(tabs); body.appendChild(r2); body.appendChild(r3);
  dialog({ title: 'New Game', body: body, closable: !!game && !game.over, buttons: [
    { label: 'Start', primary: true, fn: function (d) { var name = nm.value.trim() || 'Dealer'; tryLS(function () { localStorage.setItem('packetPushersPlayerName', name); }); d.close(); startGame(name, len, +cs.value); } },
    { label: 'High Scores', fn: function () { scoresDialog(len, -1); } }] });
}
async function startGame(name, days, city) {
  game = PP.newGame({ name: name, days: days, city: city || 0 }); startTime = Date.now(); busy = true; selM = selC = -1;
  $('news').innerHTML = '';
  news('Welcome ' + name + '! You start in ' + game.city_().name + ': ' + game.place() + '.');
  render();
  try { var c = game.arriveEnd(); for (var i = 0; i < c.length; i++) await showCard(c[i]); } finally { busy = false; }
  render();
}

var HOWTO = 'Buy drugs where they are cheap and sell where they are dear. Click a drug in Available drugs and press Buy, or select one in your trenchcoat and press Sell. '
  + 'Travel to a new location each day. Loan sharks and the bank are under Finances. Beware Officer Hardass, the old lady knows things, and prices can spike or crash. '
  + 'Your score is cash plus bank minus debt when the days run out.';
window.ui = {
  newGame: function () { newGame(); }, global: function () { globalDialog(); }, scores: function () { scoresDialog(game ? game.maxDays : 30, -1); },
  history: history, theme: setTheme, travelFinish: function () { ui_finish(); },
  howto: function () { msgBox(HOWTO, 'How to play'); }, about: function () { msgBox('Packet Pushers v' + VERSION + '. A Dope Wars remake after Beermat 2.x.', 'About'); },
  exit: function () { if (busy) return; yesNo('Exit', 'Quit this game?').then(function (y) { if (y) { game = null; render0(); newGame(); } }); }
};
function render0() { ['vDay', 'vCash', 'vBank', 'vDebt'].forEach(function (id) { $(id).innerHTML = seg(0); }); $('market').innerHTML = ''; $('coat').innerHTML = ''; $('locGrid').innerHTML = ''; $('news').innerHTML = ''; ['bBuy', 'bSell', 'bDump', 'bHist', 'bFin', 'bStore', 'bHosp'].forEach(function (id) { $(id).disabled = true; }); }

document.addEventListener('DOMContentLoaded', function () {
  setTheme(document.documentElement.getAttribute('data-theme'));
  $('bDump').onclick = dumpDrug; $('bBuy').onclick = buyDrug; $('bSell').onclick = sellDrug; $('bHist').onclick = history;
  $('market').parentNode.parentNode.setAttribute('tabindex', '0'); $('coat').parentNode.parentNode.setAttribute('tabindex', '0');
  $('market').parentNode.parentNode.onkeydown = function (e) { listKeys(e, true); };
  $('coat').parentNode.parentNode.onkeydown = function (e) { listKeys(e, false); };
  $('bFin').onclick = finances; $('bStore').onclick = store; $('bHosp').onclick = hospital; $('bNew').onclick = function () { newGame(); };
  Array.prototype.forEach.call(document.querySelectorAll('.menu'), function (m) {
    m.querySelector('.menu-head').onclick = function (e) { e.stopPropagation(); var o = m.classList.contains('open'); closeMenus(false); if (!o) m.classList.add('open'); };
    m.querySelector('.menu-items').onclick = function () { setTimeout(closeMenus, 0); };
  });
  function closeMenus(all) {
    Array.prototype.forEach.call(document.querySelectorAll('.menu.open'), function (m) { m.classList.remove('open'); });
    if (all !== false) { $('menubar').classList.remove('bopen'); $('menuBurger').setAttribute('aria-expanded', 'false'); }
  }
  $('menuBurger').onclick = function (e) { e.stopPropagation(); var o = $('menubar').classList.toggle('bopen'); this.setAttribute('aria-expanded', o ? 'true' : 'false'); };
  document.addEventListener('click', closeMenus);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
  redrawPortraits(); render0();
  setTimeout(function () { var l = $('loadingScreen'); if (l) l.style.display = 'none'; newGame(true); }, 250);
});
})();
