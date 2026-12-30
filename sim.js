// Plays whole runs with a simple bot. Usage: node sim.js [runs]
const K = require('./engine.js');
const RETREAT = 0.5;
function orders(S) {
  const o = {}, F = S.fight, ms = K.members(S).filter(K.able), foes = F.foes.filter(f => !f.dead), busy = new Set();
  for (const u of ms) {
    const near = K.nearest(S, u); if (!near) continue;
    const down = K.members(S).find(m => m.hp <= 0 && !m.bound && !busy.has(m.id));
    if (u.cls === 'cleric' && F.round === 1 && foes.some(f => f.undead) && !F.turned.includes(u.id)) { o[u.id] = { t: 'turn' }; continue; }
    if (down && K.dist(u, down) <= 4 && (down.hp < -4 || u.cls === 'cleric') && !K.engaged(S, u)) { busy.add(down.id); o[u.id] = u.spells.includes('cure') ? { t: 'cast', spell: 'cure', target: down.id } : { t: 'bind', target: down.id }; continue; }
    if (S.potions && u.hp <= 3 && u.maxhp > 5 && foes.length > 1) { o[u.id] = { t: 'potion', target: u.id }; continue; }
    if (u.spells.includes('burning') && !F.hurt[u.id] && foes.some(f => K.dist(f, u) <= 2)) { o[u.id] = { t: 'cast', spell: 'burning', target: near.id }; continue; }
    if (u.spells.includes('missile') && !K.engaged(S, u)) { o[u.id] = { t: 'cast', spell: 'missile', target: foes.slice().sort((a, b) => a.hp - b.hp)[0].id }; continue; }
    if (u.ranged && u.ammo && !K.engaged(S, u)) { const clear = foes.filter(f => !K.preview(S, u, f, true).inWay.length); if (clear.length) { o[u.id] = { t: 'shoot', target: clear.sort((a, b) => K.dist(a, u) - K.dist(b, u))[0].id }; continue; } if (u.cls === 'mage') { o[u.id] = { t: 'guard' }; continue; } }
    // Hold the line in round 1 and let them come.
    o[u.id] = F.round === 1 && K.dist(u, near) > 3 ? { t: 'guard' } : { t: 'attack', target: near.id };
  }
  return o;
}
function fight(S, room) {
  if (room != null) K.startFight(S, room);
  while (!S.fight.result) {
    const m = K.members(S), st = m.filter(K.able).length;
    const foes = S.fight.foes.filter(f => !f.dead), ours = m.filter(K.able).reduce((a, c) => a + c.hp, 0), theirs = foes.reduce((a, f) => a + f.hp, 0);
    // Leave while the fallen can still be carried out, unless the fight is nearly won.
    if (S.fight.round > 40 || (st && st <= m.length / 2 && theirs > ours * RETREAT)) K.retreat(S); else K.resolveRound(S, orders(S));
  }
  const r = S.fight.result; K.endFight(S); return r;
}
// Plays one room, choices included. Returns true if driven out.
function go(S, p) {
  const o = K.open(S), i = p.skip ? o.find(i => !['stores', 'cistern'].includes(K.ROOMS[i].id)) : o[0];
  K.enterRoom(S, i); let fled = false;
  for (let n = 0; (S.event || S.fight) && n < 60; n++) {
    if (S.fight) { fled = fight(S, null) === 'fled'; if (S.over) return fled; continue; }
    const k = S.event.kind, opts = K.eventInfo(S).options.filter(x => !x.off);
    K.decide(S, k === 'gate' ? (opts.find(x => x.id === 'pick') || opts.find(x => x.id === 'force')).id : { barracks: opts.some(x => x.id === 'talk') ? 'talk' : 'leave', patrol: 'tell', ledger: 'nobody' }[k]);
  }
  return fled;
}
function run(seed, p) {
  let hero;
  if (p.rolled) {   // roll until this race and class are legal, as a player would
    const D = { seed: seed * 104729 | 0 }; let got;
    const races = Object.keys(K.RACES).filter(r => K.RACES[r].classes.includes(p.cls)), race = races[seed % races.length];
    do { const r = K.rollScores(D); got = K.arrange(race, p.cls, r.sets.map(s => s.total)); if (got) hero = K.buildHero({ name: 'You', race, cls: p.cls, base: K.asScores(got), pct: r.pct }); } while (!got);
  }
  const S = K.newGame({ seed: seed * 7919, cls: p.cls, skill: p.skill, hero });
  const frac = () => { const m = K.members(S); return m.reduce((a, c) => a + Math.max(0, c.hp), 0) / m.reduce((a, c) => a + c.maxhp, 0); };
  // press 0 rests only when driven out or the player is down; anything higher also rests when someone is down.
  let fled = false, atStone = null;
  const ok = () => p.press === 0 ? !fled && S.chars.you.hp > 0 : (frac() >= p.press || !S.supplies) && K.members(S).every(c => c.hp > 0);
  const cure = () => { for (const c of K.members(S)) while (c.spells.includes('cure')) { const t = K.members(S).filter(t => t.maxhp - t.hp >= 4 || t.hp <= 0).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (!t || K.fieldCure(S, c.id, t.id) == null) break; } };
  while (!S.over && S.day < 40) {
    if (S.place === 'keep') { let t = p.team.filter(i => !S.chars[i].dead && S.chars[i].hp > 0); for (const id of Object.keys(S.chars)) if (id.startsWith('soldier') && !S.chars[id].dead && t.length < 3) t.push(id);
      while (t.length < 3) { const id = K.hire(S); if (!id) break; t.push(id); } K.setParty(S, t); }
    cure(); if (S.potions && S.chars.you.hp <= 0) K.usePotion(S, 'you');
    if (ok()) { if (K.open(S).includes(K.ROOM.stone) && atStone == null) { const m = K.members(S); atStone = m.filter(c => c.level > 1).length / m.length; S.youAtStone = S.chars.you.level; } if (S.place === 'dungeon') S.stats.pressed++; fled = go(S, p); } else { K.rest(S, 'keep'); fled = false; }
  }
  S.atStone = atStone;
  return S;
}
module.exports = { run, orders, fight };
if (require.main === module) {
  // node sim.js [runs per row] [press|teams|classes|rolled|route|all] [first seed]
  const N = +process.argv[2] || 100, what = process.argv[3] || 'all', from = +process.argv[4] || 1;
  const names = Object.keys(K.PEOPLE), teams = [];
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) teams.push([names[a], names[b], names[c]]);
  const mean2 = R => { const r = R.filter(s => s.atStone != null); return r.reduce((a, s) => a + s.atStone, 0) / (r.length || 1); };
  const base = { cls: 'fighter', skill: 'order', press: .6 };
  // Spreads the runs evenly over the teams given.
  const row = (label, list, p) => {
    const R = Array.from({ length: N }, (_, i) => run(from + i, { ...base, ...p, team: list[i % list.length] })), w = R.filter(s => s.over === 'won');
    const mean = (l, f) => (l.reduce((a, s) => a + f(s), 0) / (l.length || 1)).toFixed(1);
    console.log(label.padEnd(22), `win ${(100 * w.length / N).toFixed(0).padStart(3)}%  days to win ${mean(w, s => s.day)}  dead ${mean(R, s => Object.values(s.chars).filter(c => c.dead).length)}  supplies ${mean(R, s => s.supplies)}  wards ${mean(R, s => s.wards)}  unrest ${mean(R, s => s.unrest)}  at the ward-stone, level 2: party ${(100 * mean2(R)).toFixed(0)}%, you ${(100 * R.filter(s => s.youAtStone > 1).length / (R.filter(s => s.youAtStone).length || 1)).toFixed(0)}%`);
  };
  if (/press|all/.test(what)) { console.log('Rests when party health falls below (all teams)'); for (const x of [0, .2, .4, .6, .8, .95]) row(String(x), teams, { press: x }); }
  if (/route|all/.test(what)) { console.log('Route'); row('every room', teams, {}); row('skip the optional two', teams, { skip: true }); }
  if (/teams|all/.test(what)) { console.log('Companions'); for (const t of teams) row(t.join('+'), [t], {}); }
  if (/rolled|all/.test(what)) { console.log('Player class, rolled characters (all teams)'); for (const c of ['fighter', 'cleric', 'thief', 'mage']) row(c, teams, { cls: c, rolled: true }); }
  if (/classes|all/.test(what)) { console.log('Player class (all teams)'); for (const c of ['fighter', 'cleric', 'thief', 'mage']) row(c, teams, { cls: c }); }
}
