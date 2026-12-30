const test = require('node:test'), assert = require('node:assert');
const K = require('../engine.js'), { run, orders } = require('../sim.js');
const setup = (seed = 1, room = 0, party = ['corin', 'odile', 'wen']) => { const S = K.newGame({ seed }); K.setParty(S, party); K.startFight(S, room); return S; };
const share = (n, f) => { let h = 0; for (let i = 0; i < n; i++) if (f(i)) h++; return h / n; };

test('THAC0 minus armor class gives the number needed', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0];
  assert.equal(K.needed(S, c, f), 13);                       // THAC0 20 vs AC 7
  f.ac = 6; assert.equal(K.preview(S, c, f).pct, 35);        // needs 14
  c.fx.bless = 3; assert.equal(K.needed(S, c, f), 13);
  assert.equal(K.needed(S, f, c), 16);                       // THAC0 19 vs AC 3
  c.fx.prot = 1; assert.equal(K.needed(S, f, c), 18);
});
test('observed hit rate matches the preview', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0];
  const r = share(20000, () => { const ev = []; f.hp = 99; f.dead = false; c.notched = false; K.strike(S, c, f, ev, {}); return ev[0].hit; });
  assert.ok(Math.abs(r - 0.4) < 0.015, String(r));
});
test('fighters draw blunt weapons on skeletons', () => {
  const S = setup(); assert.equal(K.preview(S, S.chars.corin, S.fight.foes[0]).weapon, 'mace');
  const Z = setup(1, 1); assert.equal(K.preview(Z, Z.chars.corin, Z.fight.foes[0]).weapon, 'long sword');
});
test('a 1st-level cleric turns skeletons on 10+, zombies on 13+, ghouls on 16+', () => {
  for (const [room, p] of [[0, .55], [1, .4], [2, .25]]) {
    const r = share(4000, i => { const S = setup(i * 977 + 5, room), ev = []; K.turnUndead(S, S.chars.odile, ev); return S.fight.fled > 0; });
    assert.ok(Math.abs(r - p) < 0.03, `${room}: ${r}`);
  }
});
test('half of the turned dead regroup in the next room', () => {
  const S = setup(3); for (const f of S.fight.foes) { f.dead = true; f.fled = true; } S.fight.fled = 6;
  K.resolveRound(S, {}); K.endFight(S);
  assert.deepEqual(S.rooms[1].regroup, Array(3).fill('skeleton'));
});
test('damage before a spell goes off loses the spell', () => {
  let lost = 0, seen = 0;
  for (let i = 0; i < 300; i++) {
    const S = setup(i * 31 + 7), w = S.chars.wen, f = S.fight.foes[0]; S.fight.foes = [f];
    w.hp = w.maxhp = 50; w.ac = 10; f.thac0 = 1; f.speed = -20; [w.x, w.y] = [5, 3]; [f.x, f.y] = [6, 3]; f.hp = 50;
    const ev = K.resolveRound(S, { wen: { t: 'cast', spell: 'missile', target: f.id }, you: { t: 'guard' }, corin: { t: 'guard' }, odile: { t: 'guard' } });
    if (ev.some(e => e.t === 'attack' && e.to === 'wen' && e.hit)) { seen++; if (ev.some(e => e.t === 'fizzle') && w.spells.length === 1 && f.hp === 50) lost++; }
  }
  assert.ok(seen > 200); assert.equal(lost, seen);
});
test('the bleeding die at -10 unless bound', () => {
  const S = setup(9), c = S.chars.corin; S.fight.foes.forEach(f => { f.mv = 0; f.x = 10; f.hp = 999; }); S.fight.foes = [S.fight.foes[0]];
  const idle = { you: { t: 'guard' }, odile: { t: 'guard' }, wen: { t: 'guard' } };
  c.hp = -8; K.resolveRound(S, idle); assert.equal(c.hp, -9); c.bound = true; K.resolveRound(S, idle); assert.equal(c.hp, -9);
  c.bound = false; K.resolveRound(S, idle); assert.equal(c.dead, true);
});
test('walking stops beside an enemy', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0]; S.fight.foes = [f]; [c.x, c.y] = [0, 3]; [f.x, f.y] = [5, 3];
  const past = K.reach(S, c).filter(n => n.prev && n.prev.d > 0 && K.dist(n.prev, f) === 1);
  assert.equal(past.length, 0);
});
test('an absent companion leaves the post empty', () => {
  const S = K.newGame({ skill: 'forge' }); S.out = ['pell', 'wen', 'corin'];
  const f = K.forecast(S, 'keep'); assert.deepEqual([f.supplies, f.wards, f.unrest, f.heal], [-2, -1, 1, 3]);
  S.out = ['odile']; assert.equal(K.forecast(S, 'keep').heal, 1);
  S.out = ['brannoc']; assert.equal(K.forecast(S, 'keep').forge, true);   // the player covers the forge at home
  S.party = ['you', 'brannoc']; assert.equal(K.forecast(S, 'camp').forge, false);
});
test('resting restores spells and spends the forecast', () => {
  const S = K.newGame({ seed: 4 }); S.chars.odile.spells = []; S.chars.odile.hp = 1; S.out = ['pell', 'odile'];
  K.rest(S, 'keep'); assert.equal(S.chars.odile.spells.length, 3); assert.equal(S.chars.odile.hp, 2); assert.equal(S.supplies, K.START.supplies - 2); assert.equal(S.day, 2);
});
test('an empty store stops healing but never strands the player', () => {
  const S = K.newGame(); S.supplies = 0; S.out = ['odile']; S.chars.you.hp = -8; S.chars.corin.hp = 4;
  K.rest(S, 'keep'); assert.equal(S.chars.you.hp, 1); assert.equal(S.chars.corin.hp, 4);
});
test('a cleric at home cures the wounded; one on the expedition does not', () => {
  const heal = out => { let t = 0; for (let i = 0; i < 400; i++) { const S = K.newGame({ seed: i }); S.chars.you.maxhp = 60; S.chars.you.hp = 10; S.out = out; K.rest(S, 'keep'); t += S.chars.you.hp - 10; } return t / 400; };
  assert.ok(Math.abs(heal([]) - 16.5) < 0.6);      // three 1d8 cures and 3 for the night
  assert.equal(heal(['odile']), 1);
});
test('fighting without a forge leaves weapons dull', () => {
  const S = setup(2); K.endFight(S); S.out.push('brannoc'); K.rest(S, 'keep');
  assert.equal(S.chars.corin.notched, true); assert.equal(S.chars.pell.notched, false);
  K.rest(S, 'keep'); assert.equal(S.chars.corin.notched, false);
});
test('a room refills when the party retreats, and pays no XP', () => {
  const S = setup(5); S.fight.foes.slice(0, 4).forEach(f => { f.dead = true; });
  K.retreat(S); assert.equal(S.rooms[0].count, 6); assert.equal(S.rooms[0].cleared, false); assert.equal(S.xp, 0);
});
test('the same seed and orders replay exactly, through JSON', () => {
  const a = setup(42); let b = JSON.parse(JSON.stringify(a));
  while (!a.fight.result) { const o = orders(a); K.resolveRound(a, o); K.resolveRound(b, o); b = JSON.parse(JSON.stringify(b)); }
  assert.deepEqual(b, JSON.parse(JSON.stringify(a)));
});
test('no two units share a square, and every run ends', () => {
  for (let i = 1; i <= 150; i++) { const S = setup(i * 101, i % 3); let n = 0;
    while (!S.fight.result && n++ < 200) { K.resolveRound(S, orders(S)); const p = K.units(S).map(u => u.x + ',' + u.y); assert.equal(new Set(p).size, p.length); }
    assert.ok(S.fight.result); }
  for (let i = 1; i <= 60; i++) assert.ok(run(i, { cls: ['fighter', 'cleric', 'thief', 'mage'][i % 4], skill: 'order', press: .6, team: ['corin', 'odile', 'pell'] }).over);
});
