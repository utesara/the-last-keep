const test = require('node:test'), assert = require('node:assert');
const K = require('../engine.js'), { run, orders } = require('../sim.js');
const FIGHTS = K.ROOMS.map((r, i) => i).filter(i => K.ROOMS[i].kind);
const setup = (seed = 1, room = K.ROOM.ossuary, party = ['corin', 'odile', 'wen']) => { const S = K.newGame({ seed }); K.setParty(S, party); K.startFight(S, room); return S; };
const share = (n, f) => { let h = 0; for (let i = 0; i < n; i++) if (f(i)) h++; return h / n; };

test('THAC0 minus armor class gives the number needed', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0];
  assert.equal(K.needed(S, c, f), 11);                       // THAC0 20 vs AC 7, training +2
  f.ac = 6; assert.equal(K.preview(S, c, f).pct, 45);        // needs 12
  c.fx.bless = 3; assert.equal(K.needed(S, c, f), 11);
  assert.equal(K.needed(S, f, c), 16);                       // THAC0 19 vs AC 3
  c.fx.prot = 1; assert.equal(K.needed(S, f, c), 18);
});
test('observed hit rate matches the preview', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0];
  const r = share(20000, () => { const ev = []; f.hp = 99; f.dead = false; c.notched = false; c.misses = 0; K.strike(S, c, f, ev, {}); return ev[0].hit; });
  assert.ok(Math.abs(r - 0.5) < 0.015, String(r));
});
test('misses in a row help the next attack, up to a limit, and a hit resets it', () => {
  const S = setup(), c = S.chars.corin, f = S.fight.foes[0]; f.hp = 9999; const base = K.needed(S, c, f); let seen = 0;
  for (let i = 0; i < 400; i++) { c.notched = false; const m = c.misses, ev = []; assert.equal(K.needed(S, c, f), base - Math.min(6, 2 * m)); K.strike(S, c, f, ev, {}); assert.equal(c.misses, ev[0].hit ? 0 : m + 1); seen = Math.max(seen, m); }
  assert.ok(seen >= 3); f.misses = 5; assert.equal(K.needed(S, f, c), 16);     // enemies get no such help
});
test('allies beside the target help melee attacks, not shots', () => {
  const S = setup(), { corin: c, odile: o, wen: w } = S.chars, f = S.fight.foes[0]; [f.x, f.y, c.x, c.y] = [5, 3, 4, 3];
  const base = K.needed(S, c, f), shot = K.needed(S, w, f, true); [o.x, o.y] = [5, 2]; assert.equal(K.needed(S, c, f), base - 1); assert.equal(K.needed(S, w, f, true), shot);
  o.hp = 0; assert.equal(K.needed(S, c, f), base);
});
test('fighters draw blunt weapons on skeletons', () => {
  const S = setup(); assert.equal(K.preview(S, S.chars.corin, S.fight.foes[0]).weapon, 'mace');
  const Z = setup(1, K.ROOM.hall); assert.equal(K.preview(Z, Z.chars.corin, Z.fight.foes[0]).weapon, 'long sword');
});
test('a 1st-level cleric turns skeletons on 10+, zombies on 13+, ghouls on 16+', () => {
  for (const [room, p] of [[K.ROOM.ossuary, .55], [K.ROOM.hall, .4], [K.ROOM.stone, .25]]) {
    const r = share(4000, i => { const S = setup(i * 977 + 5, room), ev = []; K.turnUndead(S, S.chars.odile, ev); return S.fight.fled > 0; });
    assert.ok(Math.abs(r - p) < 0.03, `${room}: ${r}`);
  }
});
test('half of the turned dead regroup in the next room', () => {
  const S = setup(3); for (const f of S.fight.foes) { f.dead = true; f.fled = true; } S.fight.fled = 6;
  K.resolveRound(S, {}); K.endFight(S);
  assert.deepEqual(S.rooms[K.ROOM.hall].regroup, Array(3).fill('skeleton'));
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
  K.retreat(S); assert.equal(S.rooms[K.ROOM.ossuary].count, 6); assert.equal(S.rooms[K.ROOM.ossuary].cleared, false); assert.equal(S.xp, 0);
});
const all = n => K.asScores(Array(6).fill(n));
test('4d6 drop the lowest averages 12.24, and 3d6 averages 10.5', () => {
  const S = { seed: 1 }, mean = m => { let t = 0; for (let i = 0; i < 6000; i++) for (const s of K.rollScores(S, m).sets) { assert.ok(s.total >= 3 && s.total <= 18); t += s.total; } return t / 36000; };
  assert.ok(Math.abs(mean('arrange') - 12.24) < 0.07); assert.ok(Math.abs(mean('order') - 10.5) < 0.07);
});
test('ability tables', () => {
  assert.deepEqual([3, 7, 15, 16, 17, 18].map(s => K.strMods(s)), [[-3, -1], [-1, 0], [0, 0], [0, 1], [1, 1], [1, 2]]);
  assert.deepEqual([50, 75, 90, 99, 100].map(p => K.strMods(18, p)), [[1, 3], [2, 3], [2, 4], [2, 5], [3, 6]]);
  assert.deepEqual([3, 6, 14, 15, 18, 19].map(K.dexArmor), [4, 1, 0, -1, -4, -4]);
  assert.deepEqual([3, 5, 15, 16, 18, 19].map(K.dexMissile), [-3, -1, 0, 1, 2, 3]);
  assert.deepEqual([[3, 1], [14, 1], [16, 0], [18, 0], [18, 1]].map(a => K.conHp(...a)), [-2, 0, 2, 2, 4]);
});
test('race and class limits', () => {
  assert.equal(K.problems('dwarf', 'mage', all(15)).length, 1);
  assert.equal(K.problems('halfling', 'thief', { ...all(12), con: 9 }).length, 1);
  assert.equal(K.problems('human', 'fighter', { ...all(12), str: 8 }).length, 1);
  assert.equal(K.problems('elf', 'thief', { ...all(12), dex: 8 }).length, 0);   // 8 + 1 meets the thief's 9
  assert.equal(K.arrange('human', 'mage', [8, 8, 8, 8, 8, 8]), null);
  assert.deepEqual(K.arrange('dwarf', 'fighter', [3, 18, 11, 9, 9, 9]).slice().sort(), [11, 18, 3, 9, 9, 9].sort());
});
test('scores shape the hero', () => {
  const h = (race, cls, b, pct = 80) => K.buildHero({ name: 'x', race, cls, base: { ...all(10), ...b }, pct });
  const f = h('dwarf', 'fighter', { str: 18, con: 17 }); assert.deepEqual([f.hit, f.dmg, f.maxhp, f.scores.cha], [2, 4, 14, 9]);
  assert.equal(h('human', 'thief', { str: 18 }).pct, 0); assert.equal(h('human', 'mage', { con: 3 }).maxhp, 2);
  assert.deepEqual([12, 13, 14].map(wis => h('human', 'cleric', { wis }).prep.length), [1, 2, 3]); assert.equal(h('human', 'cleric', { wis: 9 }).fail, 20);
  assert.equal(h('human', 'mage', { dex: 15 }).prep.length, 2); assert.equal(h('human', 'mage', { dex: 14 }).prep.length, 1); assert.equal(h('elf', 'mage', { dex: 17 }).prep.length, 1);
  const S = K.newGame({ hero: h('elf', 'fighter', { int: 14, cha: 13 }), skills: ['forge', 'order'] }); K.startFight(S, K.ROOM.hall);
  assert.equal(K.needed(S, S.chars.you, S.fight.foes[0]), 9);            // THAC0 20, AC 8, elf with a sword, training +2
  K.endFight(S); S.out = ['brannoc', 'corin']; const p = K.posts(S); assert.ok(p.forge.manned && p.order.manned);
  const u = S.unrest; K.hire(S); assert.equal(S.unrest, u); K.hire(S); assert.equal(S.unrest, u + 1);
});
test('ghouls cannot paralyze an elf', () => {
  for (const [race, want] of [['elf', 0], ['human', 1]]) { let n = 0;
    for (let i = 0; i < 200; i++) { const S = K.newGame({ seed: i * 13, hero: K.buildHero({ name: 'x', race, cls: 'fighter', base: all(12), pct: 1 }) }); K.startFight(S, K.ROOM.stone); const y = S.chars.you, ev = []; y.hp = 90; K.strike(S, S.fight.foes[0], y, ev, { atk: [1, 3, 0] }); if (y.fx.para) n++; }
    assert.equal(n > 0 ? 1 : 0, want); }
});
const win = S => { const ev = []; S.fight.foes.forEach(f => { f.dead = true; }); return K.resolveRound(S, {}); };
test('survivors share XP; those at home and the dead get none', () => {
  const S = setup(1, K.ROOM.cistern); S.chars.wen.dead = true; win(S);
  assert.equal(S.chars.you.xp, Math.floor((3 * 35 + 1700) / 3)); assert.equal(S.chars.wen.xp, 0); assert.equal(S.chars.pell.xp, 0);
  assert.equal(S.supplies, K.START.supplies + 2);
});
test('a prime score of 16 earns 10% more', () => {
  const S = setup(1, K.ROOM.cistern); S.chars.you.scores = { str: 16 }; win(S); assert.equal(S.chars.you.xp, Math.floor(451 * 1.1));
});
test('levels are gained at the next rest, each class in its own way', () => {
  const S = K.newGame({ seed: 8 }), c = S.chars, xp = { corin: 2000, odile: 1500, pell: 1249, wen: 2500 }; for (const k in xp) c[k].xp = xp[k];
  assert.ok(K.ready(c.corin) && !K.ready(c.pell)); assert.equal(c.corin.level, 1);
  const r = K.rest(S, 'keep'); assert.deepEqual(r.levels.map(l => l.id), ['corin', 'odile', 'wen']);
  assert.equal(c.corin.thac0, 19); assert.ok(c.corin.maxhp >= 13 && c.corin.maxhp <= 22); assert.equal(c.corin.hp, c.corin.maxhp);
  assert.equal(c.odile.spells.length, 4); assert.deepEqual(c.wen.prep, ['missile', 'missile', 'burning']); assert.equal(c.pell.level, 1);
  assert.equal(K.rest(S, 'keep').levels.length, 0);
});
test('a 2nd-level cleric turns skeletons on 7+, and centipedes never', () => {
  const r = share(4000, i => { const S = setup(i * 977 + 5), ev = []; S.chars.odile.level = 2; K.turnUndead(S, S.chars.odile, ev); return S.fight.fled > 0; }); assert.ok(Math.abs(r - .7) < .03, String(r));
  const S = setup(1, K.ROOM.cistern); K.turnUndead(S, S.chars.odile, []); assert.equal(S.fight.fled, 0); assert.equal(S.fight.turned.length, 0);
});
test('an old three-room save still plays', () => {
  const S = setup(3); S.rooms = [4, 5, 6].map(i => S.rooms[i]); S.fight.room = 0; delete S.potions; delete S.items; S.xp = 400; delete S.fight.award; delete S.fight.stabbed; S.fight.foes.forEach(f => { delete f.undead; }); for (const c of Object.values(S.chars)) { delete c.level; delete c.xp; delete c.conMod; delete c.bonus; }
  K.migrate(S); assert.equal(S.rooms.length, 8); assert.equal(S.fight.room, K.ROOM.ossuary); assert.equal(S.chars.you.xp, 100); assert.equal(S.chars.wen.bonus, true);
  let n = 0; while (!S.fight.result && n++ < 200) K.resolveRound(S, orders(S)); assert.ok(S.fight.result);
});
test('the whole level is worth about 10,000 XP', () => {
  assert.equal(K.ROOMS.reduce((a, r) => a + r.goalXp + (r.kind ? r.count * K.MONSTERS[r.kind].xp : 0), 0), 10021);
});
test('rooms open in order, and a refilled room blocks the way', () => {
  const S = K.newGame(), names = () => K.open(S).map(i => K.ROOMS[i].id), hold = (...k) => k.forEach(k => { S.rooms[K.ROOM[k]].cleared = true; });
  assert.deepEqual(names(), ['gate']); hold('gate'); assert.deepEqual(names(), ['stores', 'barracks']);
  hold('stores', 'barracks', 'ossuary'); assert.deepEqual(names(), ['cistern', 'hall']);
  hold('hall'); S.rooms[K.ROOM.ossuary].cleared = false; assert.deepEqual(names(), ['cistern', 'ossuary']);
});
test('Sleep takes the living and never the dead', () => {
  const S = setup(2, K.ROOM.cistern), o = {}; S.chars.wen.spells = ['sleep']; S.fight.foes.forEach(f => { f.speed = 90; });
  for (const c of K.members(S)) o[c.id] = { t: 'guard' }; o.wen = { t: 'cast', spell: 'sleep', target: 'f0' };
  K.resolveRound(S, o); assert.ok(S.fight.foes.filter(f => f.fx.sleep).length >= 2);
  const Z = setup(2); Z.chars.wen.spells = ['sleep']; Z.fight.foes.forEach(f => { f.mv = 0; }); K.resolveRound(Z, o); assert.equal(Z.fight.foes.filter(f => f.fx.sleep).length, 0);
});
test('talking the deserters home pays the same goal as fighting them', () => {
  let talked = 0, fought = 0;
  for (let i = 0; i < 300; i++) { const S = K.newGame({ seed: i * 7 }); K.setParty(S, ['corin']); S.rooms[0].cleared = true; K.enterRoom(S, K.ROOM.barracks); const n = K.eventInfo(S).options[0].chance; assert.equal(n, 80);
    K.decide(S, 'talk'); if (S.fight) fought++; else { talked++; assert.equal(S.chars.you.xp, 750); assert.equal(S.unrest, K.START.unrest - 2); assert.ok(S.rooms[K.ROOM.barracks].cleared); assert.ok(S.chars[S.items.mace].mace); } }
  assert.ok(Math.abs(talked / 300 - .8) < .07, String(talked)); assert.ok(fought);
});
test('the living do not rise again after a retreat', () => {
  const S = setup(5, K.ROOM.stores); S.fight.foes.slice(0, 5).forEach(f => { f.dead = true; }); K.retreat(S); assert.equal(S.rooms[K.ROOM.stores].count, 3);
});
test('magic items and potions', () => {
  const S = setup(1), c = S.chars.odile, f = S.fight.foes[0], a = K.needed(S, c, f), b = K.needed(S, f, c); K.give(S, 'mace', 'odile'); K.give(S, 'ring', 'odile');
  assert.equal(K.needed(S, c, f), a - 1); assert.equal(K.needed(S, f, c), b + 1); K.give(S, 'ring', 'wen'); assert.equal(K.needed(S, f, c), b);
  S.potions = 1; c.hp = 1; const n = K.usePotion(S, 'odile'); assert.ok(n >= 4 && n <= 7); assert.equal(K.usePotion(S, 'odile'), null);
});
test('the ledger ends the run, and the dead cannot be told', () => {
  const S = K.newGame(); S.chars.wen.dead = true; S.rooms.forEach((r, i) => { r.cleared = i < 7; }); K.enterRoom(S, K.ROOM.oath);
  K.decide(S, 'wen'); assert.equal(S.over, null); K.decide(S, 'odile'); assert.equal(S.over, 'won'); assert.equal(S.control, 'odile');
});
test('the same seed and orders replay exactly, through JSON', () => {
  const a = setup(42); let b = JSON.parse(JSON.stringify(a));
  while (!a.fight.result) { const o = orders(a); K.resolveRound(a, o); K.resolveRound(b, o); b = JSON.parse(JSON.stringify(b)); }
  assert.deepEqual(b, JSON.parse(JSON.stringify(a)));
});
test('no two units share a square, and every run ends', () => {
  for (let i = 1; i <= 150; i++) { const S = setup(i * 101, FIGHTS[i % 6]); let n = 0;
    while (!S.fight.result && n++ < 200) { K.resolveRound(S, orders(S)); const p = K.units(S).map(u => u.x + ',' + u.y); assert.equal(new Set(p).size, p.length); }
    assert.ok(S.fight.result); }
  for (let i = 1; i <= 60; i++) assert.ok(run(i, { cls: ['fighter', 'cleric', 'thief', 'mage'][i % 4], skill: 'order', press: .6, team: ['corin', 'odile', 'pell'] }).over);
});
