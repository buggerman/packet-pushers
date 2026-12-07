// Replay check: live games recorded in g.log must replay identically. Run: node test/replay.js
'use strict';
var PP = require('../rules.js');
var assert = require('assert');

var s = 777;
function rng() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
function ri(n) { return Math.floor(rng() * n); }

function play(g) {
  for (var guard = 0; !g.over && guard++ < 3000;) {
    var d = ri(PP.NDRUG), a = ri(10);
    if (a < 2) g.buy(d, 1 + ri(Math.max(1, g.maxBuy(d) + 1)));
    else if (a < 4) { if (g.held[d]) g.sell(d, 1 + ri(g.held[d])); }
    else if (a === 4) g.borrow(ri(5), 1 + ri(3000000));
    else if (a === 5) g.repay(ri(5));
    else if (a === 6) g.deposit(1 + ri(g.cash + 1));
    else if (a === 7) g.buyWeapon(ri(6));
    else if (!g.canTravel()) g.finish();
    else {
      var it = g.travel(ri(5) ? { loc: ri(6) } : { city: ri(PP.CITIES.length) }), r = it.next(), ans;
      while (!r.done) {
        ans = undefined;
        if (r.value.kind === 'ask' || r.value.kind === 'visit') ans = rng() < 0.5;
        else if (r.value.kind === 'fight') {
          var f = r.value.fight, ws;
          while (!f.done) { ws = f.weapons(); var c = ri(3); if (c === 0) f.run(); else if (c === 1 && ws.length) f.fight(ws[ri(ws.length)]); else f.dump(); }
        }
        r = it.next(ans);
      }
    }
  }
  assert(g.over, 'game did not end');
}

function same(a, b) { return a.cash === b.cash && a.bank === b.bank && a.debt() === b.debt() && a.day === b.day && a.over === b.over && a.hp === b.hp; }

var changed = 0, N = 50;
for (var n = 0; n < N; n++) {
  var o = { seed: ri(4294967296), name: 'T', days: PP.LENGTHS[n % 4], city: ri(PP.CITIES.length) };
  var g = PP.newGame({ name: o.name, days: o.days, city: o.city, rng: PP.seeded(o.seed) });
  play(g);
  var log = JSON.parse(JSON.stringify(g.log));   // as it travels over the wire
  assert(same(PP.replay(o, log), g), 'replay differs, game ' + n);
  var bad = JSON.parse(JSON.stringify(log)), i = bad.findIndex(function (e) { return e[0] === 'sell'; });
  if (i >= 0) {
    bad.splice(i, 1);   // drop a sale
    var h; try { h = PP.replay(o, bad); } catch (e) { h = null; }
    if (!h || !same(h, g)) changed++;
  }
  assert.throws(function () { PP.replay(o, log.concat([['nope']])); });
}
assert(changed > 10);
console.log('OK: ' + N + ' games replayed identically; ' + changed + ' tampered logs rejected/diverged');
