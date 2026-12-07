// Packet Pushers UI. All rules live in rules.js (PP); this file only draws the Dope Wars 2.x style window and its dialogs.
(function () {
'use strict';

var VERSION = '2.5.1';
var game = null, busy = false, token = null, seed = 0, startCity = 0, selM = -1, selC = -1;
var $ = function (id) { return document.getElementById(id); };
var fmt = PP.fmt;
var money = function (n) { return (n < 0 ? '-$' : '$') + fmt(Math.abs(n)); };
var tryLS = function (f) { try { return f(); } catch (e) { return null; } };

/* ---------- sound ---------- */
/* The 38 original Beermat Dope Wars 2.x sounds, by file name (sound/<name>.wav). */
var SND = {};
["airport", "blank", "borrow", "cashreg", "catapult", "catapulthit", "chainsaw", "charge", "cheer", "chicken", "chickenhit", "copchase", "copmiss", "dead", "dump", "firstwarn", "handbag", "handbaghit", "headlines", "hospital", "jaildoor", "lastday", "money", "monkey", "monkeyhit", "mugged", "peashoot", "peashoothit", "pistol", "pistolhit", "policedog", "secwarn", "stairs", "store", "thankyou", "whew", "window", "youhit"].forEach(function (n) { SND[n] = n; });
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
var RACK = ['Handbag', 'P-Shoot', 'W-Pistol', 'Monkey', 'Catapult', 'Chicken'];   /* 2.x short names: Handbag and P-Shoot confirmed */
var THEMES = { gbc: 'GBC', dmg: 'DMG', apple2: 'APPLE II', palm: 'PALM', osx: 'MAC OS X', win98: 'WINDOWS 98', xp: 'WINDOWS XP', vista: 'WINDOWS VISTA' };
function setTheme(t) {
  if (!THEMES[t]) t = 'gbc';
  document.documentElement.setAttribute('data-theme', t);
  if ($('themeSel')) $('themeSel').value = t;
  tryLS(function () { localStorage.setItem('packetPushersTheme', t); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-set]'), function (b) {
    var on = b.getAttribute('data-theme-set') === t; b.textContent = (on ? '● ' : '○ ') + THEMES[b.getAttribute('data-theme-set')];
  });
  redrawPortraits(); if (POP) setTimeout(fitPop, 50);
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
  var back = el('div', 'backdrop'), d = el('div', 'dlg' + (o.big ? ' big' : '') + (o.cls ? ' ' + o.cls : '') + (o.shake ? ' shake' : ''));
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  var tb = el('div', 'titlebar'); tb.appendChild(el('span', null, o.title || ''));
  var api = { el: d, close: function () { var i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); back.remove(); } };
  api.cancel = function () { api.close(); if (o.onCancel) o.onCancel(); };
  if (o.closable !== false) { var x = el('button', 'x', 'X'); x.type = 'button'; x.onclick = api.cancel; tb.appendChild(x); }
  d.appendChild(tb);
  var body = el('div', 'dlg-body'); body.appendChild(typeof o.body === 'string' ? el('div', null, o.body) : o.body); d.appendChild(body);
  var bs = el('div', 'dlg-btns'), first = null;
  (o.buttons || []).forEach(function (b) {
    var e = btn(b.label, function () { b.fn(api); }, b.primary ? 'primary' : ''); if (b.disabled) e.disabled = true;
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
/* 2.x: plain news and events go to the headlines box only; characters (cops, old lady, sharks, doctor) get their own dialog. */
/* 2.x loan shark visit: "<SHARK> AND HER BOYS ARE HERE.", due date, loan, owed, cash, health, the message, Pay Now / Pay Later. */
function sharkVisit(v) {
  play(v.sfx);
  return new Promise(function (res) {
    var body = el('div', 'art'), col = el('div', 'bubble'), info = el('div', 'info');
    col.appendChild(el('div', 'vhead', (v.name + ' and ' + v.pron + ' boys are here.').toUpperCase()));
    [['Due date:', v.due], ['Loan:', money(v.loan)], ['You owe:', money(v.owe)], ['Cash:', money(v.cash)]].forEach(function (r) { info.appendChild(row(r[0], r[1])); });
    var hb = el('div', 'hbar'), hf = el('div', 'hfill'), hr = row('Health:', ''); hf.style.width = v.hp + '%'; hb.appendChild(hf); hb.appendChild(el('span', null, v.hp + '%')); hr.lastChild.appendChild(hb); info.appendChild(hr);
    col.appendChild(info); col.appendChild(el('div', 'vmsg', v.text.toUpperCase())); col.appendChild(el('div', 'vcount', 'Shark ' + v.n + ' of ' + v.of));
    body.appendChild(col); body.appendChild(portrait('shark' + v.shark));
    dialog({ title: 'Loan Shark', body: body, closable: false, shake: !!v.shake, big: true, buttons: [
      { label: 'Pay Now', primary: true, disabled: !v.canPay, fn: function (d) { d.close(); res(true); } },
      { label: 'Pay Later', fn: function (d) { d.close(); res(false); } }] });
  });
}
function showCard(c) {
  play(c.sfx);
  if (c.title === 'Cops!') return Promise.resolve();   // the chase dialog says it
  if (!c.por) { news(c.text, c.tone); return Promise.resolve(); }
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
    var body = el('div', o.caps ? 'caps' : '');
    if (o.art) { body.appendChild(artBody(o.art, o.bubble)); }
    body.appendChild(ask); body.appendChild(info);
    var close = function (n) { return function (d) { d.close(); res(n); }; };
    dialog({ title: o.title, body: body, onCancel: function () { res(0); }, buttons: [
      { label: 'OK', primary: true, fn: function (d) { var n = v(); d.close(); res(n); } },
      o.caps ? null : { label: 'Max', fn: function () { input.value = max; upd(); } },
      { label: 'Cancel', fn: close(0) }].filter(Boolean) });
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
  if (POP) setTimeout(fitPop, 0);
  if (!busy) handoff();   /* autosave after every finished action: a refresh resumes the game */
  var g = game; if (!g) return;
  var C = g.city_();
  $('vDay').innerHTML = seg(g.day + '/' + g.maxDays);
  $('vCash').innerHTML = seg(fmt(g.cash)); $('vBank').innerHTML = seg(fmt(g.bank)); $('vDebt').innerHTML = seg(fmt(g.debt()));
  /* 2.x rack: "Handbag: <>", "P-Shoot: 0" (short name, ammo count, <> when it takes none), two columns */
  var rk = $('vRack'), any = false; rk.innerHTML = '';
  var grid = el('div', 'rackgrid');
  for (var w = 0; w < 6; w++) if (g.own[w]) { any = true; var it = el('span'); it.appendChild(el('b', null, RACK[w] + ':')); it.appendChild(el('i', null, PP.WEAPONS[w].use ? fmt(g.ammo[w]) : '<>')); grid.appendChild(it); }
  if (any) rk.appendChild(grid); else rk.textContent = 'WEAPON RACK: EMPTY';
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
    var cls = g.mk[d] ? 'ev' : !g.last[d] ? '' : p > g.last[d] ? 'up' : p < g.last[d] ? 'dn' : 'eq';   /* 2.x: "!" marks today's bust/addict spike or crash */
    var sp = el('span', cls, g.mk[d] ? '!' : !g.last[d] ? '' : p > g.last[d] ? '▲' : p < g.last[d] ? '▼' : '↔'); ar.appendChild(sp);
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
function report(r) { if (r.ok) play(r.sfx); else if (r.text) msgBox(r.text, 'Packet Pushers', 'bad'); render(); }   /* 2.x: results show in the lists; refusals in a message box */

/* ---------- trade ---------- */
function buyDrug() {
  if (!guard() || selM < 0) return;
  var g = game, d = selM, max = g.maxBuy(d), afford = Math.floor(g.cash / g.price[d]);
  if (!max) return msgBox(g.free() ? 'You cannot afford that item.' : 'Erm, your pockets are full, dude.', 'Buy Drugs', 'bad').then(function () { });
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
  var g = game, pick = -1, tb = el('tbody'), t = el('table', 'lt');   /* compact list like 2.x: all ten destinations, no scrollbar */
  var h = el('thead'), hr = el('tr'); ['Airport', 'City'].forEach(function (x) { hr.appendChild(el('th', null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
  var go;
  PP.CITIES.forEach(function (c, i) {
    if (i === g.city) return;
    var tr = el('tr'); tr.appendChild(el('td', null, c.airport)); tr.appendChild(el('td', null, c.name + ', ' + c.country));
    tr.onclick = function () { pick = i; Array.prototype.forEach.call(tb.children, function (r) { r.className = ''; }); tr.className = 'sel'; go.disabled = false; };
    tr.ondblclick = function () { tr.onclick(); go.click(); };
    tb.appendChild(tr);
  });
  var sc = el('div', 'sunken dest'); sc.appendChild(t);
  var body = el('div'); body.appendChild(el('div', 'lh', 'Choose your destination:')); body.appendChild(sc);
  var dl = dialog({ title: g.city_().airport + ' Airport', body: body, big: true, buttons: [
    { label: 'Fly', primary: true, fn: function (d) { if (pick < 0) return; d.close(); play('airport'); goTo({ city: pick }); } },
    { label: 'Cancel', fn: function (d) { d.close(); } }] });
  go = dl.primary; go.disabled = true;
}
function goTo(dest) { if (guard()) runTrip(dest); }

async function runTrip(dest) {
  busy = true; render();
  $('news').innerHTML = '';
  var it = game.travel(dest), r = it.next(), ans;
  try {
    while (!r.done) {
      var s = r.value; ans = undefined;
      if (s.kind === 'card') await showCard(s);
      else if (s.kind === 'visit') ans = await sharkVisit(s);
      else if (s.kind === 'ask') { ans = await yesNo(s.title, s.text, null, s.sfx); }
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
      r.msgs.forEach(function (m) { lg.appendChild(el('div', m.tone === 'bad' ? 'bad' : m.tone === 'good' ? 'good' : '', m.text)); });
      lg.scrollTop = lg.scrollHeight;
      var seq = r.msgs.filter(function (m) { return m.sfx; }), i = 0;
      (function next() { if (i < seq.length) { play(seq[i++].sfx); setTimeout(next, 450); } })();
      render(); status();
      if (r.done) buttons(true);
    }
    function weaponPick() {
      var ws = f.weapons();
      if (!ws.length) { lg.appendChild(el('div', 'bad', 'You have nothing to fight with!')); return; }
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
      var add = function (l, fn, p) { var b = btn(l, function () { fn(); }, p ? 'primary' : ''); dlg.btns.appendChild(b); return b; };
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

/* ---------- shared: compact list box (first column left, the rest right-aligned), n = rows that fit ---------- */
function ltable(heads, rows, sel, onsel, n) {
  var box = el('div', 'tbox'), t = el('table', 'lt'), h = el('thead'), hr = el('tr'), tb = el('tbody');
  box.style.setProperty('--n', n);
  heads.forEach(function (x, i) { hr.appendChild(el('th', i ? 'num' : null, x)); }); h.appendChild(hr); t.appendChild(h); t.appendChild(tb);
  rows.forEach(function (cells, i) {
    var tr = el('tr', i === sel ? 'sel' : ''); cells.forEach(function (c, j) { tr.appendChild(el('td', j ? 'num' : null, c)); });
    tr.onclick = function () { onsel(i === sel ? -1 : i); }; tb.appendChild(tr);
  });
  box.appendChild(t); return box;
}
function sec(text) { return el('div', 'sec', text); }

/* ---------- finances (2.x layout: bank, loans, offerings; sharks on the right) ---------- */
function finances() {
  if (!guard()) return;
  var g = game, pickO = -1, pickL = -1, body = el('div', 'fin');
  function say(r, show) { if (r.ok) play(r.sfx); render(); draw(); if (r.text && (show || !r.ok)) msgBox(r.text, 'Finances', r.ok ? '' : 'bad'); }
  function field(label, val, b1, b2) {
    var r = el('div', 'cbrow'), i = el('input'); i.type = 'text'; i.readOnly = true; i.value = fmt(val); i.setAttribute('aria-label', label);
    r.appendChild(el('span', 'sec', label + ':')); r.appendChild(i); r.appendChild(b1); r.appendChild(b2); return r;
  }
  function ask(title, prompt, max, fn) { numBox({ title: title, prompt: prompt, max: max }).then(function (q) { if (q) say(fn(q)); }); }
  function draw() {
    body.innerHTML = '';
    var L = el('div', 'fin-l'), open = g.openSharks(), shark = pickL >= 0 && g.loans[pickL] ? g.loans[pickL].shark : pickO >= 0 && open[pickO] != null ? open[pickO] : -1;
    var dis = btn('Deposit All But…', function () { }); dis.disabled = true;
    var dep = btn('Deposit', function () { ask('Deposit', 'How much to deposit?', g.cash, function (q) { return g.deposit(q); }); }); dep.disabled = !g.cash;
    var wd = btn('Withdraw', function () { ask('Withdraw', 'How much to withdraw?', g.bank, function (q) { return g.withdraw(q); }); }); wd.disabled = !g.bank;
    var wa = btn('Withdraw All', function () { say(g.withdraw(g.bank)); }); wa.disabled = !g.bank;
    L.appendChild(field('Cash', g.cash, dep, dis)); L.appendChild(field('Bank', g.bank, wd, wa));
    L.appendChild(sec('Outstanding loans: $' + fmt(g.debt())));
    L.appendChild(ltable(['Shark Name', 'Amount', '% Rate', 'Days Left'], g.loans.map(function (l) { return [PP.SHARKS[l.shark].name, fmt(l.bal), String(PP.SHARKS[l.shark].rate), String(l.left)]; }), pickL,
      function (i) { pickL = i; pickO = -1; draw(); }, 3));
    var rep = btn('Repay Loan', function () { var s = g.loans[pickL].shark; pickL = -1; say(g.repay(s), true); }); rep.disabled = pickL < 0;
    var rr = el('div', 'rrow'); rr.appendChild(rep); L.appendChild(rr);
    L.appendChild(sec('Loan shark offerings:'));
    L.appendChild(ltable(['Name', '% Rate', 'Duration', 'Amount'], open.map(function (s) { var S = PP.SHARKS[s]; return [S.name, String(S.rate), String(S.term), S.mult + 'x']; }), pickO,
      function (i) { pickO = i; pickL = -1; draw(); }, 4));
    L.appendChild(el('div', 'note', 'Note: Your maximum TOTAL debt cannot exceed ' + fmt(PP.DEBT_CAP)));
    var lim = pickO >= 0 && open[pickO] != null ? g.borrowLimit(open[pickO]) : 0;
    var bi = el('input'); bi.type = 'number'; bi.min = 0; bi.max = lim; bi.step = 1; bi.inputMode = 'numeric'; bi.value = lim; bi.setAttribute('aria-label', 'How much to borrow?');
    var bb = btn('Borrow', function () { var n = Math.floor(Number(bi.value)); if (isNaN(n)) n = 0; var s = open[pickO]; pickO = -1; say(g.borrow(s, n)); }); bb.disabled = pickO < 0;
    var br = el('div', 'askrow'); br.appendChild(el('span', 'cap', 'How much to borrow?')); br.appendChild(bi); br.appendChild(bb); L.appendChild(br);
    var R = el('div', 'fin-r');
    if (shark < 0) {
      R.appendChild(el('h3', null, 'Loan sharks'));
      var gv = el('div', 'gv'); PP.SHARKS.forEach(function (S, i) { gv.appendChild(portrait('shark' + i)); }); R.appendChild(gv);
    } else { R.appendChild(el('h3', null, PP.SHARKS[shark].name)); var c = portrait('shark' + shark); c.className = 'big1'; R.appendChild(c); }
    body.appendChild(L); body.appendChild(R);
  }
  dialog({ title: 'Finances', body: body, cls: 'wide', buttons: [{ label: 'OK', primary: true, fn: function (d) { d.close(); render(); } }] });
  draw();
}

/* ---------- super store (2.x layout: weapons, ammo, basket) ---------- */
function store() {
  if (!guard()) return;
  play('store');
  var g = game, body = el('div', 'store'), basket = [], sw = -1, sa = -1, sb = -1, dl;
  var NOMONEY = 'You cannot afford that item.';
  function price(b) { return b.ammo ? g.ammoPrice(b.w) * 10 : g.storePrice(b.w); }
  function total() { return basket.reduce(function (s, b) { return s + price(b) * b.qty; }, 0); }
  function find(w, ammo) { for (var i = 0; i < basket.length; i++) if (basket[i].w === w && basket[i].ammo === ammo) return basket[i]; }
  function add(w, ammo) {
    var b = find(w, ammo) || { w: w, ammo: ammo, qty: 0 };
    if (!ammo) {
      if (g.own[w] || b.qty) return;   /* 2.x lists neither owned weapons nor ones already in the basket */
    } else if (g.ammo[w] + (b.qty + 1) * 10 > 65000) return msgBox(NOMONEY, 'Super Store', 'bad');
    if (total() + price(b) > g.cash) return msgBox(NOMONEY, 'Super Store', 'bad');
    if (!b.qty) basket.push(b); b.qty++; draw();
  }
  function section(title, heads, rows, sel, n, onsel, label, onadd) {
    var w = el('div'), p = el('div', 'pane'), ad = btn('Add', onadd); ad.disabled = sel < 0;
    w.appendChild(sec(title)); p.appendChild(ltable(heads, rows, sel, onsel, n)); p.appendChild(ad); w.appendChild(p); return w;
  }
  function draw() {
    body.innerHTML = '';
    var ammos = []; PP.WEAPONS.forEach(function (W, w) { if (W.use) ammos.push(w); });
    var wl = []; PP.WEAPONS.forEach(function (W, w) { if (!g.own[w] && !find(w, false)) wl.push(w); });   /* 2.x: owned or basketed weapons drop off the list */
    body.appendChild(section('Weapons:', ['Weapon', 'Price'], wl.map(function (w) { return [PP.WEAPONS[w].name, fmt(g.storePrice(w))]; }), sw, 6, function (i) { sw = i; draw(); }, 'Add', function () { var w = wl[sw]; sw = -1; add(w, false); }));
    body.appendChild(section('Ammo:', ['Ammo', 'Price'], ammos.map(function (w) { return ['10 ' + PP.WEAPONS[w].ammoName.toLowerCase() + ' for ' + PP.WEAPONS[w].name, fmt(g.ammoPrice(w) * 10)]; }), sa, 5, function (i) { sa = i; draw(); }, 'Add', function () { add(ammos[sa], true); }));
    var bw = el('div'), bp = el('div', 'pane'), rm = btn('Remove', function () { basket.splice(sb, 1); sb = -1; draw(); }); rm.disabled = sb < 0;
    bw.appendChild(sec('Shopping basket:'));
    bp.appendChild(ltable(['Item', 'Qty', 'Total'], basket.map(function (b) { return [b.ammo ? '10 ' + PP.WEAPONS[b.w].ammoName.toLowerCase() + ' for ' + PP.WEAPONS[b.w].name : PP.WEAPONS[b.w].name, String(b.qty), fmt(price(b) * b.qty)]; }), sb, 4, function (i) { sb = i; draw(); }));
    bp.appendChild(rm); bw.appendChild(bp); body.appendChild(bw);
    body.appendChild(sec('Cash remaining: $' + fmt(g.cash - total())));
    if (dl) dl.primary.disabled = !basket.length || total() > g.cash;
  }
  function checkout(d) {
    var fails = [], last;
    basket.slice().sort(function (a, b) { return a.ammo - b.ammo; }).forEach(function (b) {
      var r = b.ammo ? g.buyAmmo(b.w, b.qty * 10) : g.buyWeapon(b.w);
      if (r.ok) last = r; else fails.push(r.text);
    });
    d.close(); if (last) { play('cashreg'); setTimeout(function () { play('thankyou'); }, 600); } render();   /* 2.x: the till, then a thank-you */
    if (fails.length) msgBox(fails.join(' '), 'Super Store', 'bad');
  }
  dl = dialog({ title: 'Super Store', body: body, cls: 'wide', buttons: [{ label: 'Checkout', primary: true, fn: checkout }, { label: 'Cancel', fn: function (d) { d.close(); } }] });
  draw();
}

/* ---------- hospital ---------- */
function hospital() {
  if (!guard()) return;
  var g = game, info = g.hospitalInfo();
  if (!info.ok) { return msgBox(info.text, 'Visit Hospital', 'bad'); }
  play('hospital');
  numBox({ title: 'Visit Hospital', prompt: 'How many do you wish to buy?', max: info.max, art: 'doctor',
    caps: true,
    bubble: 'Welcome to my surgery! Not feeling well, huh? I can fix you up for a mere $' + fmt(info.price) + ' per health point. You can afford ' + fmt(info.max) + ' health points.' }).then(async function (q) {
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
  dlg = dialog({ title: 'High Scores', body: body, onCancel: after, buttons: [{ label: 'Close', primary: true, fn: function (d) { d.close(); if (after) after(); } },
    { label: 'Global', fn: function () { globalDialog(len); } }] });
}

function endGame() {
  tryLS(function () { localStorage.removeItem(HK); });
  var g = game; busy = true; render();
  if (g.over > 1) play('dead');
  var score = g.score(), body = el('div');
  var list = loadScores(g.maxDays), qualifies = PP.addScore(list.slice(), g.name, score) >= 0;
  if (qualifies && g.over <= 1) play('cheer');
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
  if (!token) { status.className = 'info bad'; status.textContent = 'Online scores need a connection at game start.'; return; }
  status.className = 'info'; status.textContent = 'Submitting…'; if (b) b.disabled = true;
  return fetch(API + '/api/leaderboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
    playerName: String(name).slice(0, 50) || 'Dealer', token: token, game: { name: g.name, days: g.maxDays, city: startCity }, log: g.log, version: VERSION }) })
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
  var ts = el('select'); ts.id = 'themeSel'; ts.setAttribute('aria-label', 'Theme'); Object.keys(THEMES).forEach(function (k) { var o = el('option', null, THEMES[k]); o.value = k; ts.appendChild(o); });
  ts.value = document.documentElement.getAttribute('data-theme') || 'gbc'; if (!THEMES[ts.value]) ts.value = 'gbc'; ts.onchange = function () { setTheme(ts.value); }; r3.appendChild(ts);
  body.appendChild(el('div', 'info', 'You owe $5,500 to Honest Harry and have $2,000 in cash. How long do you want to play?')); body.appendChild(r1); body.appendChild(el('div', 'info', 'Game length:')); body.appendChild(tabs); body.appendChild(r2); body.appendChild(r3);
  dialog({ title: 'New Game', body: body, closable: !!game && !game.over, buttons: [
    { label: 'Start', primary: true, fn: function (d) { var name = nm.value.trim() || 'Dealer'; tryLS(function () { localStorage.setItem('packetPushersPlayerName', name); }); d.close(); startGame(name, len, +cs.value); } },
    { label: 'High Scores', fn: function () { globalDialog(len); } }] });
}
async function startGame(name, days, city) {
  busy = true; token = null; startCity = city || 0;
  try { var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 3000); token = await (await fetch(API + '/api/start', { signal: ac.signal })).json(); clearTimeout(to); if (!(token.sig && token.seed >= 0)) token = null; } catch (e) { token = null; }
  seed = token ? token.seed : Math.random() * 4294967296 >>> 0;
  game = PP.newGame({ name: name, days: days, city: startCity, rng: PP.seeded(seed) }); selM = selC = -1;
  $('news').innerHTML = '';
  render();
  try { var c = game.arriveEnd(); for (var i = 0; i < c.length; i++) await showCard(c[i]); } finally { busy = false; }
  render();
}

var HOWTO = 'Buy drugs where they are cheap and sell where they are dear. Click a drug in Available drugs and press Buy, or select one in your trenchcoat and press Sell. '
  + 'Travel to a new location each day. Loan sharks and the bank are under Finances. Beware Officer Hardass, the old lady knows things, and prices can spike or crash. '
  + 'Your score is cash plus bank minus debt when the days run out.';
var POP = /[?&]pop=1/.test(location.search), HK = 'packetPushersHandoff';
function handoff() { var g = game; if (g && !g.over) tryLS(function () { localStorage.setItem(HK, JSON.stringify({ seed: seed, token: token, name: g.name, days: g.maxDays, city: startCity, log: g.log, news: $('news').innerHTML })); }); }
function popout() {
  if (busy) { msgBox('Finish the current action first.'); return; }
  if (game && !game.over) handoff();
  var w = window.open(location.pathname + '?pop=1', 'pp-pop', 'popup,width=640,height=756');
  if (!w) { tryLS(function () { localStorage.removeItem(HK); }); msgBox('Pop-ups are blocked. Allow pop-ups for this site and try again.'); return; }
  if (!game || game.over) return;
  game = null; render0();
  dialog({ title: 'Packet Pushers', body: el('div', 'msg', 'Playing in the pop-out window.'), closable: false, buttons: [{ label: 'Bring it back here', primary: true, fn: function () { bringBack(w); } }] });
}
/* Closing the pop-out makes it save the game (pagehide); wait up to a second for that save, then reload to resume it here. */
function bringBack(w) {
  if (w && !w.closed) w.close();
  var n = 0;
  (function wait() { if (tryLS(function () { return localStorage.getItem(HK); }) || ++n > 20) location.reload(); else setTimeout(wait, 50); })();
}
function resume() {
  var h = tryLS(function () { var v = localStorage.getItem(HK); localStorage.removeItem(HK); return JSON.parse(v); });
  if (!h || !h.log) return false;
  try { game = PP.replay({ seed: h.seed, name: h.name, days: h.days, city: h.city }, h.log); } catch (e) { return false; }
  token = h.token; seed = h.seed; startCity = h.city; render(); $('news').innerHTML = h.news || ''; return true;
}
if (POP) window.addEventListener('pagehide', handoff);
/* Pop-out: shrink the whole window to fit whatever size the browser gave it (window chrome and small screens eat into it) */
function fitPop() {   /* size the pop-out to this theme's window exactly; if the browser won't (or the screen is too small), scale down instead */
  var w = $('win'); w.style.zoom = '';
  var r = w.getBoundingClientRect(), W = Math.ceil(r.width), H = Math.ceil(r.height);
  if (!fitPop.busy && (Math.abs(innerWidth - W) > 1 || Math.abs(innerHeight - H) > 1)) { fitPop.busy = true; try { resizeBy(W - innerWidth, H - innerHeight); } catch (e) {} setTimeout(function () { fitPop.busy = false; }, 300); }
  var k = Math.min(innerWidth / W, innerHeight / H); if (k < 1) w.style.zoom = k;
}
if (POP) window.addEventListener('resize', fitPop);
window.ui = {
  popout: popout,
  newGame: function () { newGame(); }, global: function () { globalDialog(); }, scores: function () { globalDialog(); },
  history: history, theme: setTheme, travelFinish: function () { ui_finish(); },
  howto: function () { msgBox(HOWTO, 'How to play'); }, about: function () { msgBox('Packet Pushers v' + VERSION + '. A Dope Wars remake after Beermat 2.x, by sgtbug. Also on Game Boy: sgtbug.itch.io/packet-pushers', 'About'); },
  exit: function () { if (busy) return; yesNo('Exit', 'Quit this game?').then(function (y) { if (y) { tryLS(function () { localStorage.removeItem(HK); }); game = null; render0(); newGame(); } }); }
};
function render0() { $('vHealthFill').style.width = '100%'; $('vHealth').textContent = '100%'; ['vDay', 'vCash', 'vBank', 'vDebt'].forEach(function (id) { $(id).innerHTML = seg(0); }); $('market').innerHTML = ''; $('coat').innerHTML = ''; $('locGrid').innerHTML = ''; $('news').innerHTML = ''; ['bBuy', 'bSell', 'bDump', 'bHist', 'bFin', 'bStore', 'bHosp'].forEach(function (id) { $(id).disabled = true; }); }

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
  setTimeout(function () { var l = $('loadingScreen'); if (l) l.style.display = 'none'; if (!resume()) newGame(true); }, 250);
});
})();
