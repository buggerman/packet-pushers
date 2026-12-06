// Random-play simulation of rules.js. Run: node test/sim.js
'use strict';
var PP = require('../rules.js');
var assert = require('assert');

var seed = 12345;
function rng() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function ri(n) { return Math.floor(rng() * n); }

function check(g, tag) {
  var nums = [g.cash, g.bank, g.hp, g.day, g.space, g.debt(), g.kidneys].concat(g.held, g.price, g.cost, g.ammo);
  nums.forEach(function (n) { assert(typeof n === 'number' && !isNaN(n) && isFinite(n), tag + ' NaN'); });
  assert(g.cash >= 0, tag + ' cash<0: ' + g.cash);
  assert(g.hp >= 0 && g.hp <= 100, tag + ' hp ' + g.hp);
  assert(g.used() <= g.space, tag + ' held>space');
  assert(g.bank >= 0 && g.bank <= PP.CAP, tag + ' bank');
  g.loans.forEach(function (l) { assert(l.bal >= 0 && l.bal <= PP.CAP, tag + ' loan'); });
  assert(g.debt() <= 5 * PP.CAP, tag + ' debt');
  g.held.forEach(function (h, i) { assert(h >= 0 && g.cost[i] >= 0 && (h > 0 || g.cost[i] === 0), tag + ' held/cost'); });
  assert(g.day <= g.maxDays, tag + ' day');
  assert(g.kidneys >= 0 && g.kidneys <= 2, tag + ' kidneys');
  assert(g.score() === Math.max(0, g.cash + g.bank - g.debt()), tag + ' score');
}

function fightRandom(f, g) {
  var guard = 0;
  while (!f.done && guard++ < 200) {
    var c = ri(4), r;
    if (c === 0) r = f.run();
    else if (c === 1) { var ws = f.weapons(); r = ws.length ? f.fight(ws[ri(ws.length)]) : f.run(); }
    else if (c === 2 && rng() < 0.2) r = f.face();
    else r = f.dump();
    check(g, 'fight');
  }
  assert(f.done, 'fight never ended');
}

function trip(g, dest) {
  var it = g.travel(dest), r = it.next(), steps = 0;
  while (!r.done) {
    var s = r.value, ans;
    assert(steps++ < 500, 'trip too long');
    if (s.kind === 'ask' || s.kind === 'visit') ans = rng() < 0.5;
    else if (s.kind === 'fight') fightRandom(s.fight, g);
    else assert(s.kind === 'card' && s.text);
    check(g, 'trip');
    r = it.next(ans);
  }
}

function action(g) {
  var d = ri(PP.NDRUG), a = ri(14), s;
  switch (a) {
    case 0: case 1: g.buy(d, 1 + ri(Math.max(1, g.maxBuy(d) + 1))); break;
    case 2: case 3: if (g.held[d]) g.sell(d, 1 + ri(g.held[d])); break;
    case 4: g.borrow(ri(5), 1 + ri(3000000)); break;
    case 5: g.repay(ri(5)); break;
    case 6: g.deposit(1 + ri(g.cash + 1)); break;
    case 7: g.withdraw(1 + ri(g.bank + 1)); break;
    case 8: g.buyWeapon(ri(6)); break;
    case 9: var w = 1 + ri(5), m = g.maxAmmo(w); if (m) g.buyAmmo(w, 10 * (1 + ri(m / 10))); break;
    case 10: var h = g.hospitalInfo(); if (h.ok) g.heal(1 + ri(h.max)); break;
    case 11: if (g.held[d]) g.dump(d, 1 + ri(g.held[d])); break;
    default:
      if (!g.canTravel()) { g.finish(); break; }
      if (rng() < 0.15) { var c = ri(PP.CITIES.length); if (c !== g.city) { trip(g, { city: c }); break; } }
      var l = ri(6); if (l === g.loc) l = (l + 1) % 6; trip(g, { loc: l });
  }
  check(g, 'action' + a);
}

var ended = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, N = 200;
for (var n = 0; n < N; n++) {
  var g = PP.newGame({ rng: rng, days: 30, name: 'Sim' });
  if (n % 2) g.loans = [];   // half the games start debt free so the time-up ending is exercised too
  check(g, 'new');
  var guard = 0;
  while (!g.over && guard++ < 5000) action(g);
  assert(g.over, 'game did not end');
  ended[g.over]++;
  if (g.over === 1) assert(g.day >= 29 || g.day === g.maxDays, 'time over early? day ' + g.day);
  check(g, 'end');
  assert(typeof g.gameOverText() === 'string');
}
// scripted checks
var g2 = PP.newGame({ rng: rng, days: 15 });
assert(g2.maxDays === 15 && g2.cash === 2000 && g2.debt() === 5500 && g2.loans[0].left === 10 && g2.day === 1);
assert(PP.accrue(5500, 15) === 6325 && PP.accrue(1, 15) === 1 && PP.accrue(50, 15) === 58);
var list = []; assert(PP.addScore(list, 'a', 5) === 0 && PP.addScore(list, 'b', 5) === 1 && PP.addScore(list, 'c', 0) === -1 && PP.addScore(list, 'd', 9) === 0);
g2.day = g2.maxDays; g2.finish(); assert(g2.over === 1 && g2.gameOverText() === 'You ran out of time for peddling your wares!');
console.log('OK: ' + N + ' games; endings (time/cops/shark/infection/kidneys):', [1, 2, 3, 4, 5].map(function (k) { return ended[k]; }).join('/'));
