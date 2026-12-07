/* Packet Pushers rules: Beermat Dope Wars 2.x logic. No DOM access.
   Browser: window.PP. Node: module.exports.
   Interactive sequences (a trip, a cop chase) are generators / small objects; the caller shows
   each yielded step and resumes with the answer (true/false for asks). */
(function (root) {
'use strict';

var CAP = 399999999;          // per-loan and bank clamp
var DEBT_CAP = 1000000;
var SPIKE = 0x0D62;           // cocaine heroin MDA opium special K speed: x5
var CHEAP = 0x101D;           // acid crack ecstasy hashish weed: /10
var VETK = 10;
var D_SPEED = 11, D_HASH = 4, D_WEED = 12;
var NDRUG = 13, NLOC = 6, NSHARK = 5;
var LENGTHS = [15, 30, 60, 90];

var DRUGS = ['Acid', 'Cocaine', 'Crack', 'Ecstasy', 'Hashish', 'Heroin', 'MDA', 'Mushrooms', 'Opium', 'Peyote', 'Special K', 'Speed', 'Weed'];
var LO = [1000, 15000, 1000, 10, 450, 5000, 1500, 600, 500, 200, 450, 70, 300];
var HI = [4500, 30000, 3500, 60, 1350, 14000, 4500, 1350, 1300, 700, 1450, 250, 900];

// price = per round of ammo (packs of 10); use = rounds per shot; snd = sound key
var WEAPONS = [
  { name: 'Handbag', price: 50, ammoName: '', ammo: 0, power: 5, use: 0, snd: 'handbag' },
  { name: 'Pea Shooter', price: 2000, ammoName: 'Peas', ammo: 20, power: 30, use: 1, snd: 'peashoot' },
  { name: 'Water Pistol', price: 6000, ammoName: 'Water Cups', ammo: 40, power: 50, use: 1, snd: 'pistol' },
  { name: 'Monkey', price: 12000, ammoName: 'Bananas', ammo: 70, power: 80, use: 1, snd: 'monkey' },
  { name: 'Catapult', price: 30000, ammoName: 'Marshmallows', ammo: 700, power: 200, use: 5, snd: 'catapult' },
  { name: 'Rubber Chicken Launcher', price: 450000, ammoName: 'Rubber Chickens', ammo: 5000, power: 500, use: 1, snd: 'chicken' }
];

var SHARKS = [
  { name: 'Honest Harry', rate: 15, term: 10, tier: 1, mult: 10, her: false },
  { name: 'Sandy Schwing', rate: 10, term: 15, tier: 1, mult: 20, her: true },
  { name: 'Tank NoNeck', rate: 20, term: 7, tier: 2, mult: 30, her: false },
  { name: 'Bulbous Bertha', rate: 30, term: 1, tier: 3, mult: 50, her: true },
  { name: 'Midget Mickey', rate: 25, term: 5, tier: 4, mult: 100, her: false }
];

// name, country, six locations (the first is the arrival point), transport, airport
var CITIES = [
  { name: 'New York', country: 'U.S.A.', loc: ['Bronx', 'Queens', 'Central Park', 'Manhattan', 'Coney Island', 'Brooklyn'], transit: 'Subway', airport: 'John F. Kennedy' },
  { name: 'London', country: 'U.K.', loc: ['Camden', 'Kensington', 'Hyde Park', 'East End', 'Canary Wharf', 'Richmond'], transit: 'Tube', airport: 'Heathrow' },
  { name: 'Los Angeles', country: 'U.S.A.', loc: ['South Central', 'Hollywood', 'Pasadena', 'Beverly Hills', 'Anaheim', 'Glendale'], transit: 'Metro', airport: 'L.A.X.' },
  { name: 'Derby', country: 'U.K.', loc: ['Allenton', 'Alvaston', 'Normanton', 'Shelton Lock', 'Oakwood', 'Chellaston'], transit: 'Bus', airport: 'East Midlands' },
  { name: 'Sydney', country: 'Australia', loc: ['Kings Cross', 'Darling Harbour', 'North Sydney', 'Bondi Beach', 'Bennelong Point', 'Manly'], transit: 'Bus', airport: 'Kingsford Smith' },
  { name: 'San Francisco', country: 'U.S.A.', loc: ['China Town', 'Nob Hill', 'The Mission', 'The Haight', 'SoMa', 'Presidio'], transit: 'Metro', airport: 'San Francisco Intl' },
  { name: 'Paris', country: 'France', loc: ['Montmartre', 'Clichy', 'Bois de Boulogne', 'Champs-Elysees', 'Marais', 'Quartier Latin'], transit: 'Metro', airport: 'Charles De Gaulle' },
  { name: 'Chicago', country: 'U.S.A.', loc: ['Navy Pier', 'Lincoln Park', 'Cabrini Green', 'Hyde Park', 'Bucktown', 'Loop'], transit: 'CTA', airport: "O'Hare International" },
  { name: 'Toronto', country: 'Canada', loc: ['Parkdale', 'Jane / Finch', 'Downtown', 'Scarborough', 'North York', 'The Beaches'], transit: 'TTC', airport: 'Lester B. Pearson International' },
  { name: 'Johannesburg', country: 'South Africa', loc: ['Hillbrow', 'Malvern', 'Yeoville', 'Berea', 'Mellville', 'Marshalltown'], transit: 'Minibus taxi', airport: 'Johannesburg International' },
  { name: 'Montreal', country: 'Canada', loc: ['N.D.G.', 'Dorchester Square', 'Old Port', 'Mount Royal', 'Berri Park', 'Cote-des-Neiges'], transit: 'Metro', airport: 'Dorval International' }
];

var LADY = [
  "I hear there's going to be an air raid tommorrow.",
  'What goes up a chimney down, but not down a chimney up?',
  "I'd like to sell you an edible poodle.",
  "Wouldn't it be funny if everyone suddenly quacked at once?",
  'The Pope was once Jewish, you know.',
  "I'll bet you have some really interesting dreams, %NAME%.",
  "So, I think I'm going to Amsterdam this year.",
  "I hear there's going to be an air raid tommorrow.",
  '%NAME%, you need a yellow haircut.',
  'Wassssappp!',
  "I think it's wonderful what they're doing with incense these days.",
  "I wasn't always a woman, you know.",
  "Does your mother know you're a dope dealer?",
  'Are you high on something %NAME%?',
  'Eeee, I remember when you could leave your door open, you know.',
  'Oh, you must be from California.',
  'I used to be a hippie, myself.',
  "There's nothing like having lots of money.",
  '%NAME%, you look like an aardvark!',
  'Somebody set up us the bomb.',
  "Haven't I seen you on TV %NAME%?",
  'I think hemorrhoid commercials are really neat!',
  "I'm soliciting contributions for Zombies for Christ.",
  'I am the walrus!',
  'I feel an unaccountable urge to dye my hair blue.',
  "Wasn't Jane Fonda wonderful in Barbarella?",
  '%NAME%, would you like a jelly baby?',
  'The critics have GOT to get a grip!',
  'All your base are belong to us!',
  'What gets wet as it dries?',
  "That Officer Hardass, he's a NICE man. A very nice man.",
  "My mother is a goat. She's very happy about that.",
  'Glory, Glory Derby County, and the Rams go marching ON ON ON!',
  "You probably think I'm stalking you, don't you %NAME%?",
  'Take off every Zig!',
  '%NAME%....I used to have a daughter called %NAME%, you know.'
];

var CHEAP_NEWS = [
  'The market has been flooded with cheap home-made acid!',
  'Criminals have raided police stores and stolen tons of crack!',
  'Rival dealers raided a pharmacy and are selling cheap ecstasy!',
  'The Marrakesh Express has arrived!',
  'Columbian ship dusted by Coast Guard! Weed prices have bottomed out!'
];
var WIN_TXT = [
  'As a little lesson, @ and # boys tossed you through the nearest window.',
  'To serve as a reminder, @ and # boys threw you down a flight of stairs.',
  'To help you remember, @ and # boys introduce you to their favourite chainsaw.'
];
var WIN_SND = ['window', 'stairs', 'chainsaw'];
var END_TXT = [
  'You ran out of time for peddling your wares!',
  'They wasted you man. What a drag!',
  '@ wasted you man. What a drag!',
  'Your infection got the better of you. You\'re dead. What a drag!',
  'Your kidney problems killed you. You\'re dead. What a drag!'
];

function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function an(d) { return d === 6 || d === 8 ? 'an' : 'a'; }
function accrue(b, r) { return Math.floor(b / 100) * (100 + r) + Math.floor(((b % 100) * (100 + r) + 50) / 100); }
function card(title, text, tone, sfx, por, extra) {
  var c = { kind: 'card', title: title, text: text, tone: tone || 'neutral', sfx: sfx || null, por: por || null };
  if (extra) for (var k in extra) c[k] = extra[k];
  return c;
}
function ask(title, text, sfx) { return { kind: 'ask', title: title, text: text, sfx: sfx || null }; }

function Game(opts) {
  opts = opts || {};
  this.rng = opts.rng || Math.random;
  this.log = []; this.depth = 0;         // every outside action, in order, so a server can replay the game
  this.name = (opts.name || 'Dealer').slice(0, 12);
  this.maxDays = LENGTHS.indexOf(opts.days) >= 0 ? opts.days : 30;
  this.city = opts.city != null ? opts.city : 0;   // chosen at New Game, as on the GB title screen
  this.day = 1; this.loc = 0; this.hp = 100; this.space = 100; this.over = 0;   // over: 1 time up, 2 cops, 3 shark, 4 infection, 5 kidneys
  this.cash = 2000; this.bank = 0;
  this.held = []; this.price = []; this.last = []; this.cost = []; this.mk = []; this.mkUp = []; this.hist = [];
  for (var i = 0; i < NDRUG; i++) { this.held.push(0); this.price.push(0); this.last.push(0); this.cost.push(0); this.mk.push(''); this.mkUp.push(false); this.hist.push([]); }
  this.vis = 1; this.kidneys = 2; this.dialysis = false;
  this.loans = [{ bal: 5500, shark: 0, left: 10 }];
  this.sharks = 1;                       // released sharks bitmask (Honest Harry = bit 0)
  this.markup = 1 + this.rn(5); this.docm = 1 + this.rn(9);
  this.infect = 0; this.warned = false; this.spike = 0; this.act = 0; this.tip = 0;
  this.own = [false, false, false, false, false, false]; this.ammo = [0, 0, 0, 0, 0, 0];
  this.wins = 0; this.escs = 0; this.fought = false; this.prof = 0; this.poss = 0; this.assault = 0; this.chases = 0;
  this.heard = 0; this.beaten = 0; this.scared = 0; this.killer = 0; this.lent = 0; this.repaid = 0; this.interest = 0;
  this.rollPrices();
}
var P = Game.prototype;

P.rn = function (n) { return Math.floor(this.rng() * n); };
P.used = function () { var n = 0; for (var i = 0; i < NDRUG; i++) n += this.held[i]; return n; };
P.free = function () { return this.space - this.used(); };
P.debt = function () { var s = 0; for (var i = 0; i < this.loans.length; i++) s += this.loans[i].bal; return s; };
P.netWorth = function () { return this.cash + this.bank - this.debt(); };
P.score = function () { var s = this.netWorth(); return s > 0 ? s : 0; };
P.city_ = function () { return CITIES[this.city]; };
P.place = function () { return CITIES[this.city].loc[this.loc]; };
P.ownedCount = function () { var n = 0; for (var i = 0; i < 6; i++) if (this.own[i]) n++; return n; };
P.avgCost = function (d) { return this.held[d] ? Math.floor(this.cost[d] / this.held[d]) : 0; };
P.msgName = function (s) { return s.replace(/%NAME%/g, this.name); };

P.rollPrices = function () {
  var pd = this.act, i, p, old, pend, ck = 0;
  this.act = 0; this.tip = pd;
  for (i = 0; i < NDRUG; i++) {
    old = !!this.mk[i]; this.mk[i] = ''; this.mkUp[i] = false; this.last[i] = this.price[i];
    pend = pd === i + 1;
    p = LO[i] + this.rn(HI[i] - LO[i] + 1);
    if (this.last[i] && !old && this.rn(5) === 0) p = this.last[i];
    if (this.rn(8) === 0 && !pend) p = 0;
    if (p) {
      if ((SPIKE >> i & 1) && (pend || (!old && this.rn(40) === 0))) {
        p *= 5; this.mkUp[i] = true;
        if (i === VETK) this.mk[i] = 'Cops put the local vet out of business! The price of ' + DRUGS[i] + ' is astronomical!';
        else if (pend || this.rn(2)) this.mk[i] = 'Cops made a big ' + DRUGS[i] + ' bust! Prices are outrageous!';
        else this.mk[i] = 'Addicts are buying ' + DRUGS[i] + ' at outrageous prices!';
      } else if ((CHEAP >> i & 1) && !old && this.rn(40) === 0) {
        p = Math.floor(p / 10); this.mk[i] = CHEAP_NEWS[ck];
      }
    }
    if (CHEAP >> i & 1) ck++;
    this.price[i] = p;
    this.hist[i].push(p); if (this.hist[i].length > 8) this.hist[i].shift();
  }
};

P.hurt = function (n, why) {
  if (this.hp > n) { this.hp -= n; return false; }
  this.hp = 0; this.over = why; return true;
};

P.dayStart = function () {
  if (++this.day > this.maxDays) { this.over = 1; return; }
  if (this.hp < 80 && this.infect < 99) this.infect++;
  if (this.infect >= 5 && this.warned && this.hurt(10, 4)) return;
  if (this.kidneys < 2 && !this.dialysis) this.hurt(5 * (2 - this.kidneys), 5);
};
P.dayEnd = function () {
  this.bank += Math.floor((this.bank + 10) / 20);
  if (this.bank > CAP) this.bank = CAP;
  for (var i = 0; i < this.loans.length; i++) {
    var l = this.loans[i], t = accrue(l.bal, SHARKS[l.shark].rate);
    if (t > CAP) t = CAP;
    this.interest += t - l.bal; l.bal = t;
    if (l.left > -100) l.left--;
  }
  this.docm = 1 + this.rn(9);
  this.rollPrices();
};
P.dayTick = function () { this.dayStart(); if (!this.over) this.dayEnd(); };   // a night in jail
P.raid = function () {
  var d;
  do d = this.rn(NDRUG); while (!(SPIKE >> d & 1));
  this.spike = d + 1; return d;
};

/* Headlines for today's spikes and crashes, then shark visits due tomorrow. Also shown on day 1. */
P.arriveEnd = function () {
  var out = [], i, d, l;
  for (d = 0; d < NDRUG; d++) if (this.mk[d]) out.push(this.mkUp[d] ? card('Headlines', this.mk[d], 'bad', 'headlines') : card('Headlines', this.mk[d], 'neutral', 'headlines'));
  for (i = 0; i < this.loans.length; i++) {
    l = this.loans[i];
    if (l.left === 1) out.push(card('Loan Shark', SHARKS[l.shark].name + ' will visit you tomorrow. Get some cash from the bank!', 'bad', 'firstwarn', 'shark' + l.shark));
  }
  return out;
};

/* ---- travel ---- */
P.canTravel = function () { return !this.over && this.day < this.maxDays; };

// dest: { loc: 0..5 } within the city, or { city: n } by plane (1 day, no fare).
P.travel = function* (dest) {
  if (!this.canTravel()) return;
  this.act = this.spike; this.spike = 0;
  yield* this.sharkVisits();
  if (this.over) return;
  if (dest.city != null) { this.city = dest.city; this.loc = 0; this.vis = 1; }
  else { this.loc = dest.loc; this.vis |= 1 << dest.loc; }
  this.dayStart();
  if (this.over) return;
  yield* this.arrive();
  if (this.over) return;
  this.dayEnd();
  var c = this.arriveEnd();
  for (var i = 0; i < c.length; i++) yield c[i];
};

P.finish = function () { if (this.day >= this.maxDays) this.over = 1; };

P.arrive = function* () {
  if (this.day === this.maxDays) yield card('Last Day', "This is your last day, man. Maybe you should offload your stash.", 'neutral', 'lastday');
  if (this.day <= this.maxDays - 2 && this.rn(8) === 0) {
    var deps = 2 + this.rn(7);
    yield card('Cops!', 'Officer Hardass and ' + deps + ' of his deputies are chasing you!', 'bad', 'copchase', 'cop', { shake: true });
    var f = new Fight(this, deps);
    yield { kind: 'fight', fight: f };
    if (this.over) return;
  }
  if (this.infect >= 5 && !this.warned) {
    this.warned = true;
    yield card('Infection', 'You have a nasty infection. See a doctor, or your health will just get worse.', 'bad', 'secwarn');
  }
  if (this.day < this.maxDays) yield* this.events();
};

P.atPlace = function (pre) {
  return this.vis === 1 && !this.loc ? 'at the airport' : pre + CITIES[this.city].loc[this.loc];
};

P.events = function* () {
  var s, k, n = 0, p, c;
  for (s = 0; s < NSHARK; s++) n += this.sharks >> s & 1;
  if (n < NSHARK && this.rn(7) < 3) {
    k = this.rn(NSHARK - n);
    for (s = 0; ; s++) if (!(this.sharks >> s & 1) && !k--) break;
    this.sharks |= 1 << s;
    yield card('Loan Shark', SHARKS[s].name + ' was released from jail today!', 'neutral', null, 'shark' + s);
  }
  if (this.rn(15) === 0 && this.space < 150 + this.day && (p = 201 + this.rn(150), p < this.cash)) {
    if (yield ask('Coat Sale', 'Would you like to buy a trenchcoat with more pockets for $' + fmt(p) + '?', null)) {
      this.cash -= p;
      this.space = Math.min(255, this.space + 11 + this.rn(10));
    }
  }
  if (this.rn(3) === 0 && this.kidneys < 2 && !this.dialysis && this.cash > 100000) {
    if (yield ask('Dialysis', 'Would you like to buy a portable dialysis machine for $100,000?', null)) {
      this.cash -= 100000; this.dialysis = true;
    }
  }
  c = this.street(); if (c) yield c;
  c = this.lady(); if (c) for (k = 0; k < c.length; k++) yield c[k];
};

// 1 in 13 per arrival: found or gifted drugs, mugging, police dogs, mother's brownies. Returns a card or null.
P.street = function () {
  var k, d, n, i, lost, pl, tries;
  if (this.rn(13)) return null;
  k = this.rn(2) ? this.rn(2) : 2 + this.rn(3);
  if (k === 4) { d = this.held[D_WEED] ? D_WEED : D_HASH; if (!this.held[d]) k = 3; }
  if (k < 2) {
    if (this.used() >= this.space) return null;
    n = Math.min(2 + this.rn(7), this.free());
    tries = 0;
    do d = this.rn(NDRUG); while (!this.price[d] && ++tries < 1000);
    this.held[d] += n;
    pl = this.atPlace('in the ');
    return k ? card('A Friend', 'You meet a friend! He gives you some ' + n + ' ' + DRUGS[d] + '.', 'good', null)
             : card('Lucky Day', 'You find ' + n + ' units of ' + DRUGS[d] + ' on a dead dude ' + pl + '!', 'good', null);
  }
  if (k === 2) {
    if (this.cash <= 0) return null;
    lost = Math.floor(this.cash / (3 + this.rn(2))); n = 1 + this.rn(10);
    this.cash -= lost; this.hp = this.hp > n ? this.hp - n : 1;
    pl = this.atPlace('on the ');
    return card('Ouch', 'You were mugged ' + pl + '! You lose $' + fmt(lost) + '.', 'bad', 'mugged', null, { shake: true });
  }
  if (k === 3) {
    if (this.used() === this.held[D_SPEED]) return null;
    do d = this.rn(NDRUG); while (d === D_SPEED || !this.held[d]);
    var txt = 'Police dogs chased you for ' + (2 + this.rn(4)) + ' blocks.';
    if (this.rn(4) >= 2) {
      n = Math.min(1 + this.rn(this.held[d]), 10);
      this.cost[d] -= Math.floor(this.cost[d] * n / this.held[d]); this.held[d] -= n;
      txt += ' You dropped some drugs!';
    }
    return card('Police Dogs', txt, 'bad', 'policedog');
  }
  this.held[d] = 0; this.cost[d] = 0;
  return card('Brownies', 'Your mother made some brownies, and used your ' + DRUGS[d] + '. They were great!', 'good', null);
};

// Old lady, 1 in 5 unless a raid tip is pending: 1 in 3 a tip for tomorrow, else one of her 36 quotes.
P.lady = function () {
  var q, d, tr;
  if (this.spike || this.rn(5)) return null;
  q = this.rn(3) ? this.rn(LADY.length) : 255;
  tr = this.vis === 1 ? 'aeroplane' : CITIES[this.city].transit;
  var intro = card('Old Lady', 'An old lady on the ' + tr + ' says:', 'neutral', null, 'lady');
  if (q === 255) {
    d = this.raid();
    return [intro, card('Old Lady', 'I hear there is going to be ' + an(d) + ' ' + DRUGS[d] + ' raid tomorrow.', 'neutral', null, 'lady')];
  }
  return [intro, card('Old Lady', this.msgName(LADY[q]), 'neutral', null, 'lady')];
};

/* ---- loan shark visits before each trip ---- */
P.sharkVisits = function* () {
  var i = 0, l, k, od, s, txt, snd, h, v, pron, n = 0, of = 0, pay;
  for (i = 0; i < this.loans.length; i++) if (this.loans[i].left <= 0) of++;   // "Shark n of N" in the 2.x visit window
  i = 0;
  while (i < this.loans.length && !this.over) {
    l = this.loans[i];
    if (l.left > 0) { i++; continue; }
    k = SHARKS[l.shark]; od = -l.left; s = k.tier + od - 1; pron = k.her ? 'her' : 'his';
    if (s > 3) { v = this.rn(3); txt = WIN_TXT[v].replace('@', k.name).replace('#', pron); snd = WIN_SND[v]; }
    else if (s >= 2) { txt = k.name + ' says that you had better pay your loan, like you agreed, or it could spell trouble for you.'; snd = s === 3 ? 'secwarn' : 'firstwarn'; }   // 2.x: one warning text, two sounds
    else { txt = 'You owe $' + fmt(l.bal) + ' to ' + k.name + '. Pay now, or suffer the consequences.'; snd = 'money'; }
    n++;
    if (s > 3) {   // 2.x: the beating lands before the visit window (its Health bar already shows it)
      h = od >= 10 ? this.hp : 15 + this.rn(16);
      if (h >= this.hp) { this.hp = 0; this.over = 3; this.killer = l.shark; }
      else { this.hp -= h; this.beaten++; }
    }
    pay = yield { kind: 'visit', shark: l.shark, name: k.name, pron: pron, text: txt, sfx: snd, shake: s > 3, n: n, of: of,
      due: od === 0 ? 'Your loan is due today.' : od === 1 ? 'Your loan was due yesterday.' : 'Your loan is ' + od + ' days past due.',
      loan: l.bal, owe: l.bal, cash: this.cash, hp: this.hp, canPay: !this.over && l.bal <= this.cash };
    if (pay && l.bal <= this.cash) {
      this.cash -= l.bal; this.repaid += l.bal; this.loans.splice(i, 1);
      continue;
    }
    i++;
  }
};

/* ---- trading ---- */
P.maxBuy = function (d) { return this.price[d] ? Math.min(Math.floor(this.cash / this.price[d]), this.free()) : 0; };
P.buy = function (d, q) {
  var p = this.price[d];
  if (!p) return { ok: false, text: 'There is no ' + DRUGS[d] + ' on the market here.' };
  if (q < 1 || q !== Math.floor(q)) return { ok: false, text: 'Pick a quantity.' };
  if (q * p > this.cash) return { ok: false, text: 'You cannot afford that.' };
  if (q > this.free()) return { ok: false, text: 'Your pockets are full, dude.' };
  this.cash -= q * p; this.held[d] += q; this.cost[d] += q * p;
  return { ok: true, text: 'Bought ' + q + ' ' + DRUGS[d] + ' for $' + fmt(q * p) + '.', sfx: 'cashreg' };
};
P.sell = function (d, q) {
  var p = this.price[d], basis, rev, pl;
  if (!p) return { ok: false, text: 'Hello? Do you see ' + DRUGS[d] + ' on the market here?' };
  if (q < 1 || q > this.held[d] || q !== Math.floor(q)) return { ok: false, text: "You don't have that many." };
  basis = Math.floor(this.cost[d] * q / this.held[d]);
  rev = q * p; pl = rev - basis;
  this.cost[d] -= basis; this.held[d] -= q; this.cash += rev;
  if (pl > 0) this.prof++;
  return { ok: true, profit: pl, text: 'Sold ' + q + ' ' + DRUGS[d] + ' for $' + fmt(rev) + (pl > 0 ? '. Profit +$' + fmt(pl) : pl < 0 ? '. Loss -$' + fmt(-pl) : '. No profit or loss.'), sfx: 'cashreg' };
};
P.dump = function (d, q) {
  if (q < 1 || q > this.held[d]) return { ok: false, text: 'You do not have anything to dump!' };
  this.cost[d] -= Math.floor(this.cost[d] * q / this.held[d]); this.held[d] -= q;
  return { ok: true, text: 'Dumped ' + q + ' ' + DRUGS[d] + '.', sfx: 'whew' };
};

/* ---- bank ---- */
P.deposit = function (q) {
  if (q < 1 || q > this.cash || q !== Math.floor(q)) return { ok: false, text: 'You do not have that much cash.' };
  this.cash -= q; this.bank += q; return { ok: true, text: 'Deposited $' + fmt(q) + '.', sfx: null };   // 2.x: no sound for the bank
};
P.withdraw = function (q) {
  if (q < 1 || q > this.bank || q !== Math.floor(q)) return { ok: false, text: 'You do not have that much in the bank.' };
  this.cash += q; this.bank -= q; return { ok: true, text: 'Withdrew $' + fmt(q) + '.', sfx: null };
};

/* ---- loan sharks ---- */
P.loanIndex = function (s) { for (var i = 0; i < this.loans.length; i++) if (this.loans[i].shark === s) return i; return -1; };
P.openSharks = function () { var o = []; for (var s = 0; s < NSHARK; s++) if ((this.sharks >> s & 1) && this.loanIndex(s) < 0) o.push(s); return o; };
P.payoff = function (i) {
  var l = this.loans[i], t = l.bal, d;
  for (d = l.left; d > 0 && t < CAP; d--) t = accrue(t, SHARKS[l.shark].rate);
  return l.bal + Math.floor((t - l.bal) * 3 / 10);
};
P.borrowLimit = function (s) {
  var cb = this.cash + this.bank, lim = Math.min(cb, DEBT_CAP) * SHARKS[s].mult;
  var room = this.debt() < DEBT_CAP ? DEBT_CAP - this.debt() : 0;
  return Math.max(0, Math.min(lim, room));
};
P.borrow = function (s, q) {
  if (this.loanIndex(s) >= 0 || !(this.sharks >> s & 1)) return { ok: false, text: 'He is not lending to you.' };
  if (this.debt() >= DEBT_CAP) return { ok: false, text: 'Note: your maximum TOTAL debt cannot exceed $1000000' };
  if (q < 1 || q > this.borrowLimit(s) || q !== Math.floor(q)) return { ok: false, text: 'That is more than ' + SHARKS[s].name + ' will lend you.' };
  this.loans.push({ bal: q, shark: s, left: SHARKS[s].term });
  this.cash += q; this.lent += q;
  return { ok: true, text: 'You borrowed $' + fmt(q) + ' from ' + SHARKS[s].name + '.', sfx: 'borrow' };
};
P.repay = function (s) {
  var i = this.loanIndex(s), q, early;
  if (i < 0) return { ok: false, text: 'You owe nothing to that shark.' };
  q = this.payoff(i);
  if (this.cash < q) return { ok: false, text: 'You need $' + fmt(q) + ' to clear this loan.', sfx: null };
  early = this.loans[i].left > 0;
  this.cash -= q; this.repaid += q; this.loans.splice(i, 1);
  return { ok: true, text: (early ? 'Paying early? ' + SHARKS[s].name + ' adds 30 percent of the interest left. ' : '') + 'You paid $' + fmt(q) + '.', sfx: null };
};

/* ---- store ---- */
P.storePrice = function (w) { var p = WEAPONS[w].price; return p + Math.floor(p * this.markup / 10); };
P.ammoPrice = function (w) { var p = WEAPONS[w].ammo; return p + Math.floor(p * this.markup / 10); };
P.maxAmmo = function (w) {
  var p = this.ammoPrice(w), q;
  if (!p) return 0;
  q = Math.min(Math.floor(this.cash / p), 65000 - this.ammo[w]);
  return Math.floor(q / 10) * 10;
};
P.buyWeapon = function (w) {
  if (this.own[w]) return { ok: false, text: 'You already own one.' };
  if (this.cash < this.storePrice(w)) return { ok: false, text: 'You cannot afford that item.' };
  this.cash -= this.storePrice(w); this.own[w] = true;
  return { ok: true, text: 'You bought a ' + WEAPONS[w].name + '.', sfx: 'thankyou' };
};
P.buyAmmo = function (w, units) {
  if (!WEAPONS[w].use) return { ok: false, text: 'The ' + WEAPONS[w].name + ' takes no ammo.' };
  if (units < 10 || units % 10 || units > this.maxAmmo(w)) return { ok: false, text: 'You cannot afford that item.' };
  this.cash -= units * this.ammoPrice(w); this.ammo[w] += units;
  return { ok: true, text: 'You bought ' + units + ' ' + WEAPONS[w].ammoName + '.', sfx: 'thankyou' };
};

/* ---- hospital: $50 x today's multiplier per HP; 1 in 5 the quack robs you instead ---- */
P.hospitalInfo = function () {
  var pr = 50 * this.docm;
  if (this.hp >= 100) return { ok: false, text: 'You are perfectly healthy!' };
  if (this.cash < pr) return { ok: false, text: "You can't afford a doctor!" };
  return { ok: true, price: pr, max: Math.min(Math.floor(this.cash / pr), 100 - this.hp) };
};
P.heal = function (q) {
  var info = this.hospitalInfo(), r, out = [];
  if (!info.ok) return { ok: false, text: info.text, cards: [] };
  if (q < 1 || q > info.max || q !== Math.floor(q)) return { ok: false, text: 'Pick a valid amount.', cards: [] };
  this.cash -= q * info.price;
  r = this.day < this.maxDays - 1 && this.rn(5) === 0 ? 1 + this.rn(3) : 0;   // 1 drugs stolen, 2 kidney stolen, 3 plain rip-off
  if (r === 1 && !this.used()) r = 3;
  if (r === 2 && !this.kidneys) r = 3;
  if (!r) {
    this.hp += q; if (this.hp > 80) { this.infect = 0; this.warned = false; }
    return { ok: true, text: 'You are healed ' + q + ' health points for $' + fmt(q * info.price) + '.', sfx: null, cards: [] };
  }
  if (r === 1) for (var i = 0; i < NDRUG; i++) { this.held[i] = 0; this.cost[i] = 0; }
  if (r === 2) { this.kidneys--; if (this.hp > 80) this.hp = 80; this.infect = 5; this.warned = true; }
  out.push(card('Doctor', 'You wake up groggily on a bench outside the hospital.', 'bad', null, 'doctor'));
  out.push(card('Doctor', r === 1 ? "You don't feel better, and your pockets are empty! The quack ripped you off!"
    : r === 2 ? "There's a fresh scar where your kidney used to be, and you have an infection!"
    : "You don't feel better. The quack ripped you off!", 'bad', null, r === 2 ? 'kidney' : 'doctor'));
  return { ok: true, text: '', cards: out };
};

/* ---- cops ---- */
function Fight(g, deps) { this.g = g; this.n = deps; this.fired = false; this.done = false; g.chases++; }
// n deputies left; below 0 Hardass flees. Cops on screen = n + 1.
Fight.prototype.fire = function (p, out) {
  var g = this.g, dmg = 5 + g.rn(11);
  if (g.rn(100) >= p) { out.push({ text: 'They fired and missed!', sfx: 'copmiss', tone: 'neutral' }); return; }
  g.hp = g.hp > dmg ? g.hp - dmg : 0;
  out.push({ text: 'They hit you!', sfx: 'youhit', tone: 'bad', shake: true });
};
Fight.prototype.end = function (out) {
  if (!this.g.hp) this.g.over = 2;
  if (!this.g.hp || this.g.over) this.done = true;
  return { msgs: out, done: this.done };
};
Fight.prototype.run = function () {
  var g = this.g, out = [];
  if (g.rn(10) < 2) { g.escs++; out.push({ text: 'You lost them in the alleys.', sfx: 'whew', tone: 'good' }); this.done = true; return { msgs: out, done: true }; }
  out.push({ text: "You can't get away!", sfx: null, tone: 'bad' });
  this.fire(67, out);
  return this.end(out);
};
Fight.prototype.weapons = function () { var o = []; for (var i = 0; i < 6; i++) if (this.g.own[i]) o.push(i); return o; };
Fight.prototype.fight = function (w) {
  var g = this.g, W = WEAPONS[w], out = [], k, x;
  if (!g.own[w]) { out.push({ text: 'You have nothing to fight with!', sfx: null, tone: 'bad' }); return { msgs: out, done: false }; }
  g.fought = this.fired = true;
  if (g.ammo[w] < W.use) { g.ammo[w] = 0; out.push({ text: "You're firing blanks!", sfx: 'blank', tone: 'bad' }); }
  else {
    g.ammo[w] -= W.use;
    if (g.rn(100) < W.power) {
      k = W.power > 100 ? 1 + g.rn(Math.floor(W.power / 100)) : 1;
      if (k > this.n + 1) k = this.n + 1;
      this.n -= k; g.scared += k;
      out.push({ text: 'You scared ' + k + ' of them away!', sfx: W.snd + 'hit', tone: 'good' });
    } else out.push({ text: 'You missed!', sfx: W.snd, tone: 'neutral' });
  }
  if (this.n < 0) {
    g.wins++;
    x = g.cash + g.bank > 1000000 ? 100000 : Math.floor((g.cash + g.bank) / 10);
    x += g.rn(x) + g.rn(x);
    g.cash += x;
    out.push({ text: 'Officer Hardass ran away, dropping $' + fmt(x) + ' in cash.', sfx: 'cashreg', tone: 'good' });
    this.done = true;
    return { msgs: out, done: true };
  }
  this.fire(50, out);
  return this.end(out);
};
Fight.prototype.face = function () {
  var g = this.g, out = [], c, i;
  if (!g.used()) { out.push({ text: 'Hardass pats you down, finds nothing and lets you go.', sfx: null, tone: 'good' }); this.done = true; return { msgs: out, done: true }; }
  out.push({ text: this.fired ? "You're under arrest for assaulting police officers!" : "Hardass finds your stash! You're under arrest!", sfx: null, tone: 'bad' });
  if (this.fired) g.assault++; else g.poss++;
  out.push({ text: 'He takes your drugs' + (g.ownedCount() ? ' and weapons' : '') + '. Enjoy the slammer.', sfx: 'jaildoor', tone: 'bad' });
  for (i = 0; i < NDRUG; i++) { g.held[i] = 0; g.cost[i] = 0; }
  for (i = 0; i < 6; i++) { g.ammo[i] = 0; g.own[i] = false; }
  g.dayTick();
  this.done = true;
  if (g.over) return { msgs: out, done: true };
  if (g.rn(2)) {
    c = g.raid(); g.heard++;
    out.push({ title: 'Jail', text: 'As you leave the jail, you overhear cops talking about making ' + an(c) + ' ' + DRUGS[c] + ' raid tomorrow.', sfx: null, tone: 'neutral' });
  }
  return { msgs: out, done: true };
};
Fight.prototype.dump = function () {
  var g = this.g, i;
  if (!g.used()) return { msgs: [{ text: 'You do not have anything to dump!', sfx: null, tone: 'bad' }], done: false };
  for (i = 0; i < NDRUG; i++) { g.held[i] = 0; g.cost[i] = 0; }
  return { msgs: [{ text: 'You dumped all your drugs.', sfx: 'dump', tone: 'neutral' }], done: false };
};

/* ---- game over, high scores ---- */
P.gameOverText = function () {
  var t = END_TXT[this.over - 1];
  return t.replace('@', SHARKS[this.killer].name);
};
// list: array of { name, score } sorted high to low (max 10). Returns rank (0-based) or -1 and edits the list.
function addScore(list, name, score) {
  var r = 0;
  if (score <= 0) return -1;
  while (r < 10 && r < list.length && list[r].score >= score) r++;
  if (r >= 10) return -1;
  list.splice(r, 0, { name: name, score: score });
  if (list.length > 10) list.length = 10;
  return r;
}

/* ---- action log + replay (leaderboard verification) ----
   Entries: [method, ...args] for Game methods, ['f.'+method, ...args] for the current Fight, ['travel', dest], ['next', answer]. */
var GA = ['buy', 'sell', 'dump', 'deposit', 'withdraw', 'borrow', 'repay', 'buyWeapon', 'buyAmmo', 'heal', 'finish'], FA = ['fight', 'run', 'face', 'dump'];
function logged(proto, names, pre, own) {
  names.forEach(function (n) {
    var f = proto[n];
    proto[n] = function () {
      var g = own ? this : this.g;
      if (!g.depth) g.log.push([pre + n].concat([].slice.call(arguments)));
      g.depth++;
      try { return f.apply(this, arguments); } finally { g.depth--; }
    };
  });
}
logged(P, GA, '', true); logged(Fight.prototype, FA, 'f.', false);
var travel = P.travel;
P.travel = function (dest) {
  var g = this, it = travel.call(this, dest);
  g.log.push(['travel', dest]);
  return { next: function (a) { g.log.push(['next', a]); return it.next(a); } };
};
function seeded(s) {   // mulberry32
  return function () {
    s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// o: { seed, name, days, city }. Throws on anything a real client could not have done.
function replay(o, log) {
  var g = new Game({ name: o.name, days: o.days, city: o.city, rng: seeded(o.seed) }), it = null, f = null, r;
  log.forEach(function (e) {
    var n = e[0], a = e.slice(1);
    if (n === 'travel') {
      var d = a[0], v = d.city != null ? d.city : d.loc;
      if (it || !(v >= 0 && v < (d.city != null ? CITIES.length : 6) && v % 1 === 0)) throw new Error('trip');
      it = g.travel(d);
    }
    else if (n === 'next') {
      if (!it || f && !f.done) throw new Error('next');
      r = it.next(a[0] == null ? undefined : a[0]);
      f = r.value && r.value.kind === 'fight' ? r.value.fight : null;
      if (r.done) it = null;
    } else if (n.slice(0, 2) === 'f.') {
      if (!f || f.done || FA.indexOf(n.slice(2)) < 0) throw new Error('fight');
      f[n.slice(2)].apply(f, a);
    } else if (!it && GA.indexOf(n) >= 0) g[n].apply(g, a);
    else throw new Error('entry');
  });
  return g;
}

var PP = {
  Game: Game, Fight: Fight, newGame: function (o) { return new Game(o); }, seeded: seeded, replay: replay,
  DRUGS: DRUGS, WEAPONS: WEAPONS, SHARKS: SHARKS, CITIES: CITIES, LADY: LADY, LENGTHS: LENGTHS,
  CAP: CAP, DEBT_CAP: DEBT_CAP, NDRUG: NDRUG, NLOC: NLOC, NSHARK: NSHARK,
  fmt: fmt, accrue: accrue, addScore: addScore, an: an
};
if (typeof module !== 'undefined' && module.exports) module.exports = PP; else root.PP = PP;
})(typeof window !== 'undefined' ? window : this);
