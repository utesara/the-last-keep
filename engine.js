// Rules engine for The Last Keep. No display code: takes a state object, returns events.
// State is plain JSON (including the dice seed), so it can be saved, replayed and simulated.
(function (root) {
'use strict';
const W = 11, H = 8;

// ---------- data ----------
const WEAPONS = {
  sword:  { name: 'long sword',  n: 1, d: 8, b: 0, speed: 5, blunt: false },
  axe:    { name: 'battle axe',  n: 1, d: 8, b: 0, speed: 7, blunt: false },
  short:  { name: 'short sword', n: 1, d: 6, b: 0, speed: 3, blunt: false },
  spear:  { name: 'spear',       n: 1, d: 6, b: 0, speed: 6, blunt: false },
  mace:   { name: 'mace',        n: 1, d: 6, b: 1, speed: 7, blunt: true },
  hammer: { name: 'war hammer',  n: 1, d: 4, b: 1, speed: 4, blunt: true },
  club:   { name: 'club',        n: 1, d: 6, b: 0, speed: 4, blunt: true },
  staff:  { name: 'staff',       n: 1, d: 6, b: 0, speed: 4, blunt: true },
  bow:    { name: 'short bow',   n: 1, d: 6, b: 0, speed: 7, blunt: false, shots: 2, ranged: true },
  sling:  { name: 'sling',       n: 1, d: 4, b: 1, speed: 6, blunt: true,  shots: 1, ranged: true },
  darts:  { name: 'darts',       n: 1, d: 3, b: 0, speed: 2, blunt: false, shots: 3, ranged: true },
};
const SPELLS = {
  cure:    { name: 'Cure Light Wounds', cls: 'cleric', ct: 5, target: 'ally', text: 'Heals 1d8. The caster must be able to reach the target.' },
  bless:   { name: 'Bless', cls: 'cleric', ct: 10, target: 'none', text: '+1 to hit for 6 rounds, for allies not yet in melee.' },
  prot:    { name: 'Protection From Evil', cls: 'cleric', ct: 4, target: 'ally', text: 'Undead attack this ally at -2 for 3 rounds. Needs reach.' },
  missile: { name: 'Magic Missile', cls: 'mage', ct: 1, target: 'foe', text: '1d4+1 damage. Never misses.' },
  sleep:   { name: 'Sleep', cls: 'mage', ct: 1, target: 'foe', text: 'Puts 2d4 Hit Dice of living foes to sleep, no save. Undead are immune.' },
  burning: { name: 'Burning Hands', cls: 'mage', ct: 1, target: 'foe', text: '1d3+4 to adjacent foes side by side. Save for half.' },
  shield:  { name: 'Shield', cls: 'mage', ct: 1, target: 'none', text: 'The caster has armor class 4 for 5 rounds.' },
};
const MONSTERS = {
  rat:      { name: 'Giant rat', thac0: 20, ac: 7, hd: 0.5, mv: 12, xp: 7, speed: 3, atk: [[1, 3, 0]], saveSpell: 17 },
  deserter: { name: 'Deserter', thac0: 20, ac: 5, hd: 1, mv: 12, xp: 15, speed: 5, atk: [[1, 8, 0]], saveSpell: 17, morale: 11 },
  centipede: { name: 'Giant centipede', thac0: 20, ac: 9, hd: 0.25, hp: 2, mv: 15, xp: 35, speed: 3, atk: [[0, 0, 0]], saveSpell: 17, paralyze: true, saveBonus: 4 },
  skeleton: { name: 'Skeleton', undead: true, thac0: 19, ac: 7, hd: 1, mv: 12, xp: 65, turn: 10, speed: 3, atk: [[1, 6, 0]], saveSpell: 17, halfEdged: true },
  zombie:   { name: 'Zombie',   undead: true, thac0: 19, ac: 8, hd: 2, mv: 6,  xp: 65, turn: 13, speed: 90, atk: [[1, 8, 0]], saveSpell: 17 },
  ghoul:    { name: 'Ghoul',    undead: true, thac0: 19, ac: 6, hd: 2, mv: 9,  xp: 175, turn: 16, speed: 3, atk: [[1, 3, 0], [1, 3, 0], [1, 6, 0]], saveSpell: 17, paralyze: true },
};
// Save vs paralyzation at level 1-2.
const SAVE_PARA = { fighter: 14, cleric: 10, thief: 13, mage: 14 };
const PEOPLE = {
  brannoc: { name: 'Brannoc Vell', race: 'Dwarf', cls: 'fighter', post: 'forge', maxhp: 13, ac: 4, mv: 6, hit: 1, dmg: 1, melee: ['axe', 'hammer'] },
  corin:   { name: 'Corin Hald', race: 'Human', cls: 'fighter', post: 'order', maxhp: 11, ac: 3, mv: 12, hit: 0, dmg: 1, melee: ['sword', 'mace'] },
  odile:   { name: 'Odile Marr', race: 'Human', cls: 'cleric', post: 'infirmary', maxhp: 8, ac: 4, mv: 12, hit: 0, dmg: 0, melee: ['mace'], prep: ['cure', 'cure', 'bless'] },
  pell:    { name: 'Pell Underbough', race: 'Halfling', cls: 'thief', post: 'stores', maxhp: 6, ac: 5, mv: 6, hit: 0, dmg: 0, rhit: 3, melee: ['short', 'club'], ranged: 'sling', ammo: 12 },
  wen:     { name: 'Wen Asher', race: 'Half-elf', cls: 'mage', post: 'wards', maxhp: 4, ac: 8, mv: 12, hit: 0, dmg: 0, rhit: 1, melee: ['staff'], ranged: 'darts', ammo: 12, prep: ['missile', 'burning'] },
};
const PLAYER = {
  fighter: { maxhp: 12, ac: 4, hit: 1, dmg: 1, melee: ['sword', 'mace'], ranged: 'bow', ammo: 12 },
  cleric:  { maxhp: 9, ac: 4, hit: 0, dmg: 0, melee: ['mace'], ranged: 'sling', ammo: 12, prep: ['cure', 'cure', 'prot'] },
  thief:   { maxhp: 7, ac: 5, hit: 0, dmg: 0, rhit: 2, melee: ['short', 'club'], ranged: 'bow', ammo: 12 },
  mage:    { maxhp: 5, ac: 8, hit: 0, dmg: 0, rhit: 1, melee: ['staff'], ranged: 'darts', ammo: 12, prep: ['missile', 'burning'] },
};
const POSTS = {
  forge:     { name: 'Forge', skill: 'Blacksmithing', manned: 'Weapons mended, ammunition refilled', empty: 'Weapons used that day go dull, no new ammunition' },
  infirmary: { name: 'Infirmary', skill: 'Healing', manned: 'A night in the keep heals 3', empty: 'A night in the keep heals 1, with no cures' },
  stores:    { name: 'Stores', skill: 'Cooking', manned: 'Supplies fall 1 a day', empty: 'Supplies fall 2 a day' },
  wards:     { name: 'Wards', skill: 'Spellcraft', manned: 'Wards fall 1 every second day', empty: 'Wards fall 1 every day' },
  order:     { name: 'Order', skill: 'Etiquette', manned: 'Unrest holds steady', empty: 'Unrest rises 1 a day' },
};
// Eight rooms, about 10,000 XP in all. `needs` is the room you must hold to get there, so the
// stores and the cistern are optional. Undead rooms can fill again; living ones cannot.
const ROOMS = [
  { id: 'gate', name: 'The stair gate', event: 'gate', goalXp: 1000 },
  { id: 'stores', name: 'The stores cellar', needs: 'gate', kind: 'rat', count: 8, goalXp: 600, supplies: 2, potions: 1,
    intro: 'Eight giant rats have the run of the winter stores. They are weak, but they come from every side.',
    won: 'Behind the ruined sacks are sealed barrels, and a healer\'s chest with one potion left in it.',
    map: ['...........', '...##..##..', '...........', '......#....', '......#....', '...........', '...##..##..', '...........'] },
  { id: 'cistern', name: 'The cistern', needs: 'stores', kind: 'centipede', count: 3, goalXp: 1700, supplies: 2,
    intro: 'Giant centipedes nest around the well. The bite does no damage, but the poison paralyzes.',
    won: 'The keep has clean water again.',
    map: ['...........', '...........', '....##.....', '....##..#..', '...........', '......##...', '......##...', '...........'] },
  { id: 'barracks', name: 'The old barracks', needs: 'gate', event: 'barracks', kind: 'deserter', count: 4, goalXp: 1500, item: 'mace',
    intro: 'The deserters kick over the table and draw. They are soldiers, not monsters, and may give up if it goes badly.',
    won: 'In the arms chest, wrapped in altar cloth, is a blessed mace.',
    map: ['...........', '....##.##..', '...........', '...........', '.....##....', '...........', '....##.##..', '...........'] },
  { id: 'ossuary', name: 'The ossuary', needs: 'barracks', kind: 'skeleton', count: 6, goalXp: 1000, item: 'ring',
    intro: 'Six skeletons climb out of the bone racks. Blunt weapons break them; blades do half damage.',
    won: 'One of the hands on the floor still wears a ring. It is warm.',
    map: ['...........', '...#...#...', '...#.......', '...........', '...........', '...#.......', '...#...#...', '...........'] },
  { id: 'hall', name: 'The collapsed hall', needs: 'ossuary', kind: 'zombie', count: 4, goalXp: 1700, potions: 2, after: 'patrol',
    intro: 'Four of the garrison\'s missing patrol stand up in the rubble. They are slow, and always strike last.',
    won: 'There are two healing potions in the patrol\'s packs.',
    map: ['....##.....', '....#......', '...........', '......#....', '......##...', '...........', '....#......', '....##.....'] },
  { id: 'stone', name: 'The first ward-stone', needs: 'hall', kind: 'ghoul', count: 2, goalXp: 1000, wards: 3,
    intro: 'Two ghouls crouch over a soldier who is still breathing, and cannot move. Their touch paralyzes.',
    won: 'The stone lights when you set it upright. Behind it is a door.',
    map: ['...........', '...#....#..', '...........', '.......#...', '...........', '...........', '...#....#..', '...........'] },
  { id: 'oath', name: 'The oath chamber', needs: 'stone', event: 'ledger', goalXp: 300 },
];
const ROOM = Object.fromEntries(ROOMS.map((r, i) => [r.id, i]));
const ITEMS = {
  mace: { name: 'Blessed mace +1', text: '+1 to hit and damage. For anyone who fights with a mace.', fits: c => c.melee.includes('mace') },
  ring: { name: 'Ring of protection +1', text: 'Armor class 1 better. Anyone can wear it.', fits: () => true },
};
const NIGHT = { name: 'Night attack', kind: 'skeleton', count: 3, intro: 'Something finds the camp before dawn. No one has rested yet.',
  map: ROOMS[ROOM.hall].map };
// Tighter than the first design (20 / 10 / 2), which never ran short in simulation.
const START = { supplies: 8, wards: 5, unrest: 4 };
// Numbers the simulator is allowed to vary.
const TUNE = { refill: 4, regroup: 0.5, dull: 1, ward: 3, rise: 1, aim: 2, press: 2, pressMax: 6, gang: 1, gangMax: 2, tough: 2, spell: 2 };

// ---------- dice ----------
function rnd(S) {
  let t = (S.seed = (S.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const die = (S, d) => 1 + Math.floor(rnd(S) * d);
const dice = (S, n, d, b = 0) => { let t = b; while (n--) t += die(S, d); return t; };

// ---------- levels ----------
const MAX_LEVEL = 2;
const NEXT_XP = { fighter: 2000, cleric: 1500, thief: 1250, mage: 2500 };
const PRIME = { fighter: 'str', cleric: 'wis', thief: 'dex', mage: 'int' };
const primeBonus = c => c.scores && c.scores[PRIME[c.cls]] >= 16 ? 1.1 : 1;      // 16 or more in the prime score: +10% XP
const ready = c => !c.dead && c.level < MAX_LEVEL && c.xp >= NEXT_XP[c.cls];
// 2e's individual awards. They are paid only if the fight is won.
const award = (S, u, n) => { if (u.side === 'party') S.fight.award[u.id] = (S.fight.award[u.id] || 0) + n; };
function levelUp(S, c) {
  c.level++;
  const roll = die(S, CLASSES[c.cls].die), gain = Math.max(1, roll + c.conMod), out = [];
  c.maxhp += gain; c.hp += gain;
  if (c.cls === 'fighter') { c.thac0--; out.push(`THAC0 ${c.thac0}`); }
  if (c.cls === 'cleric') { c.prep.push('cure'); out.push('one more spell a day', 'turns undead 3 points more easily'); }
  if (c.cls === 'mage') { c.prep.splice(c.bonus ? c.prep.length - 1 : c.prep.length, 0, 'missile'); out.push('one more spell a day', 'stronger Burning Hands, longer Shield'); }
  return { id: c.id, name: c.name, cls: c.cls, level: c.level, die: CLASSES[c.cls].die, roll, mod: c.conMod, gain, extra: out };
}

// ---------- character creation ----------
const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
// Racial minimums and maximums apply to the scores as rolled, before adjustment.
const RACES = {
  human:    { name: 'Human', classes: ['fighter', 'cleric', 'thief', 'mage'], min: {}, max: {}, adj: {}, mv: 12, note: 'Any class.' },
  dwarf:    { name: 'Dwarf', classes: ['fighter', 'cleric', 'thief'], min: { str: 8, con: 11 }, max: { dex: 17, cha: 17 }, adj: { con: 1, cha: -1 }, mv: 6, note: 'Constitution +1, Charisma -1. Slow.' },
  elf:      { name: 'Elf', classes: ['fighter', 'cleric', 'thief', 'mage'], min: { dex: 6, con: 7, int: 8, cha: 8 }, max: {}, adj: { dex: 1, con: -1 }, mv: 12, note: 'Dexterity +1, Constitution -1. +1 to hit with swords and bows. Ghouls cannot paralyze you.' },
  halfelf:  { name: 'Half-elf', classes: ['fighter', 'cleric', 'thief', 'mage'], min: { dex: 6, con: 6, int: 4 }, max: {}, adj: {}, mv: 12, note: 'Any class here, with no adjustments.' },
  halfling: { name: 'Halfling', classes: ['fighter', 'cleric', 'thief'], min: { str: 7, dex: 7, con: 10, int: 6 }, max: { wis: 17 }, adj: { dex: 1, str: -1 }, mv: 6, note: 'Dexterity +1, Strength -1. +1 to hit with slings. Slow.' },
};
const CLASSES = {
  fighter: { name: 'Fighter', min: { str: 9 }, die: 10, ac: 4, kit: 'Chain mail, shield, long sword, mace, short bow', weights: { str: 10, con: 8, dex: 7, cha: 3, int: 2, wis: 1 } },
  cleric:  { name: 'Cleric', min: { wis: 9 }, die: 8, ac: 4, kit: 'Chain mail, shield, mace, sling', weights: { wis: 10, con: 8, dex: 7, str: 6, cha: 3, int: 2 } },
  thief:   { name: 'Thief', min: { dex: 9 }, die: 6, ac: 8, kit: 'Leather armor, short sword, club, short bow', weights: { dex: 10, con: 8, str: 7, int: 3, cha: 2, wis: 1 } },
  mage:    { name: 'Mage', min: { int: 9 }, die: 4, ac: 10, kit: 'Staff and darts', weights: { int: 10, dex: 9, con: 8, cha: 3, str: 2, wis: 1 } },
};
// 'arrange': 4d6, drop the lowest, place as you like. 'order': 3d6 straight down the list.
function rollScores(S, method = 'arrange') {
  const n = method === 'order' ? 3 : 4;
  const sets = ABIL.map(() => { const d = Array.from({ length: n }, () => die(S, 6)); const drop = n === 4 ? d.indexOf(Math.min(...d)) : -1; return { dice: d, drop, total: d.reduce((a, b) => a + b, 0) - (drop < 0 ? 0 : d[drop]) }; });
  return { method, sets, pct: die(S, 100) };        // pct: exceptional Strength, used only by fighters with 18
}
const asScores = list => Object.fromEntries(ABIL.map((a, i) => [a, list[i]]));
function strMods(str, pct) {
  if (str >= 18 && pct) return pct <= 50 ? [1, 3] : pct <= 75 ? [2, 3] : pct <= 90 ? [2, 4] : pct <= 99 ? [2, 5] : [3, 6];
  return str <= 3 ? [-3, -1] : str <= 5 ? [-2, -1] : str <= 7 ? [-1, 0] : str <= 15 ? [0, 0] : str === 16 ? [0, 1] : str === 17 ? [1, 1] : [1, 2];
}
const dexMissile = d => d <= 5 ? d - 6 : d <= 15 ? 0 : d === 16 ? 1 : d <= 18 ? 2 : 3;
const dexArmor = d => d <= 6 ? 7 - d : d <= 14 ? 0 : -Math.min(4, d - 14);
const conHp = (c, fighter) => c <= 3 ? -2 : c <= 6 ? -1 : c <= 14 ? 0 : c <= 16 ? c - 14 : fighter ? c - 14 : 2;
const short = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
// What stops this combination, in plain words. Empty when it is legal.
function problems(race, cls, base) {
  const R = RACES[race], C = CLASSES[cls], out = [];
  if (!R.classes.includes(cls)) return [`${R.name} characters cannot be ${C.name.toLowerCase()}s.`];
  for (const a in R.min) if (base[a] < R.min[a]) out.push(`${R.name} needs ${short[a]} ${R.min[a]} or more.`);
  for (const a in R.max) if (base[a] > R.max[a]) out.push(`${R.name} needs ${short[a]} ${R.max[a]} or less.`);
  for (const a in C.min) if (base[a] + (R.adj[a] || 0) < C.min[a]) out.push(`${C.name} needs ${short[a]} ${C.min[a]} or more.`);
  return out;
}
// Best legal arrangement of six totals for a class, or null.
function arrange(race, cls, list) {
  const w = CLASSES[cls].weights; let best = null, top = -1;
  const go = (left, got) => {
    if (!left.length) { const b = asScores(got); const v = ABIL.reduce((t, a) => t + b[a] * w[a], 0); if (v > top && !problems(race, cls, b).length) { top = v; best = got; } return; }
    left.forEach((x, i) => { if (left.indexOf(x) === i) go([...left.slice(0, i), ...left.slice(i + 1)], [...got, x]); });
  };
  go(list, []); return best;
}
function buildHero({ name, race, cls, base, pct }) {
  const R = RACES[race], C = CLASSES[cls], P = PLAYER[cls], s = {};
  for (const a of ABIL) s[a] = base[a] + (R.adj[a] || 0);
  const exc = cls === 'fighter' && s.str === 18 && race !== 'halfling' ? pct : 0, [hit, dmg] = strMods(s.str, exc);
  const h = { name, race: R.name, cls, scores: s, pct: exc, maxhp: Math.max(1, C.die + conHp(s.con, cls === 'fighter')), ac: C.ac + dexArmor(s.dex), mv: R.mv, hit, dmg, rhit: dexMissile(s.dex), melee: P.melee, ranged: P.ranged, ammo: P.ammo };
  if (cls === 'cleric') { h.prep = P.prep.slice(0, s.wis >= 14 ? 3 : s.wis === 13 ? 2 : 1); h.fail = Math.max(0, (13 - s.wis) * 5); }
  // The specialist (transmuter) needs Dexterity 15 and is open to humans and half-elves.
  if (cls === 'mage') h.prep = s.dex >= 15 && ['human', 'halfelf'].includes(race) ? ['missile', 'burning'] : ['missile'];
  h.bonus = cls === 'mage' && h.prep.length === 2;
  h.skillCount = s.int >= 14 ? 2 : 1;
  h.leader = s.cha >= 13;
  return h;
}

// ---------- setup ----------
function person(id, def) {
  const c = Object.assign({ id, level: 1, xp: 0, bonus: def.cls === 'mage' && def.prep.length === 2, side: 'party', hp: def.maxhp, thac0: 20, rhit: 0, post: null, race: 'Human', mv: 12,
    maxammo: def.ammo || 0, ammo: 0, prep: [], dead: false, bound: false, notched: false, fx: {}, x: 0, y: 0 },
    JSON.parse(JSON.stringify(def)), { spells: (def.prep || []).slice() });
  c.conMod = c.maxhp - CLASSES[c.cls].die;
  return c;
}
function newGame(o = {}) {
  const cls = o.hero ? o.hero.cls : o.cls || 'fighter';
  const skills = (o.skills || [o.skill || 'order']).slice(0, o.hero ? o.hero.skillCount : 1);
  const S = { v: 1, seed: (o.seed ?? 1) | 0, day: 1, ...START, skill: skills[0], skills, chars: {}, party: ['you'],
    rooms: ROOMS.map(r => ({ cleared: false, count: r.count })), room: 0, place: 'keep', out: [], wardTick: 0, xp: 0,
    soldiers: 0, mutiny: false, potions: 0, items: {}, event: null, control: null, over: null, fight: null, journal: [], stats: { pressed: 0, keepRests: 0, campRests: 0, retreats: 0, rounds: 0 } };
  S.chars.you = person('you', o.hero || { ...PLAYER[cls], name: o.name || 'The Stranger', cls });
  for (const k in PEOPLE) S.chars[k] = person(k, PEOPLE[k]);
  return S;
}
const setParty = (S, ids) => { S.party = ['you', ...ids.filter(i => i !== 'you' && S.chars[i] && !S.chars[i].dead)].slice(0, 4); };
function hire(S) {
  if (S.soldiers >= 3 || S.mutiny) return null;
  const cost = draftCost(S), id = 'soldier' + (++S.soldiers);
  S.chars[id] = person(id, { name: ['Private Dace', 'Private Orrin', 'Private Tull'][S.soldiers - 1], cls: 'fighter', maxhp: 10, ac: 5, hit: 0, dmg: 0, melee: ['spear', 'club'] });
  S.unrest = Math.min(10, S.unrest + cost); checkMutiny(S);
  return id;
}
// Charisma 13 or more talks the first soldier into volunteering.
const draftCost = S => S.chars.you.leader && !S.chars.you.dead && !S.soldiers ? 0 : 1;
const skillsOf = S => S.skills || [S.skill];
const members = S => S.party.map(i => S.chars[i]).filter(c => !c.dead);

// ---------- grid ----------
const units = S => members(S).concat(S.fight ? S.fight.foes.filter(f => !f.dead) : []);
const up = u => !u.dead && u.hp > 0;                 // conscious
const able = u => up(u) && !u.fx.para;               // can act and hold ground
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const enemies = (S, u) => units(S).filter(o => o.side !== u.side);
const find = (S, id) => S.chars[id] || S.fight.foes.find(f => f.id === id);
const wall = (S, x, y) => x < 0 || y < 0 || x >= W || y >= H || S.fight.map[y][x] === '#';
const engaged = (S, u) => enemies(S, u).some(e => able(e) && dist(e, u) === 1);

// Squares u could walk to. Coming next to an able enemy ends the walk.
function reach(S, u) {
  const all = units(S), foes = all.filter(o => o.side !== u.side && able(o));
  const seen = new Map([[u.y * W + u.x, { x: u.x, y: u.y, d: 0, prev: null, stand: true }]]);
  const q = [seen.get(u.y * W + u.x)];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    if (c.d && foes.some(f => dist(f, c) === 1)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = c.x + dx, y = c.y + dy, k = y * W + x;
      if (wall(S, x, y) || seen.has(k)) continue;
      const o = all.find(a => a !== u && a.x === x && a.y === y);
      if (o && o.side !== u.side && up(o)) continue;
      const n = { x, y, d: c.d + 1, prev: c, stand: !o };
      seen.set(k, n); q.push(n);
    }
  }
  return [...seen.values()];
}
const pathTo = n => { const p = []; for (; n.prev; n = n.prev) p.unshift(n); return p; };

// ---------- attacks ----------
const acOf = u => Math.min(u.ac, u.fx.shield ? 4 : 99) - (u.ring ? 1 : 0);
const flanked = (S, a, t) => dist(a, t) === 1 && units(S).some(o => o !== a && o.side === a.side && able(o) && o.x === 2 * t.x - a.x && o.y === 2 * t.y - a.y);
function bestWeapon(u, t) {
  const avg = k => { const w = WEAPONS[k]; const v = (w.d + 1) / 2 + w.b + u.dmg + (u.mace && k === 'mace' ? 1 : 0); return t.halfEdged && !w.blunt ? v / 2 : v; };
  return u.melee.slice().sort((a, b) => avg(b) - avg(a))[0];
}
function knack(u, key) {
  if (u.mace && key === 'mace') return 1;
  if (u.race === 'Elf' && ['sword', 'short', 'bow'].includes(key)) return 1;
  return u.scores && u.race === 'Halfling' && key === 'sling' ? 1 : 0;      // Pell's is already in the listed numbers
}
// House rules against long runs of misses, for the party only. By the book, a new character
// misses more than half the time. Enemies get `tough` extra hit points per Hit Die to balance it,
// and damage spells get `spell` extra so that casters do not pay for a rule that helps swords.
//   aim: a flat bonus. press: each miss in a row helps the next attack, up to pressMax.
//   gang: each other ally next to the target helps a melee attack, up to gangMax of them.
function edges(S, a, t, ranged) {
  if (a.side !== 'party') return [];
  const beside = ranged ? 0 : units(S).filter(o => o.side === a.side && o.id !== a.id && able(o) && dist(o, t) === 1).length;
  return [['training', TUNE.aim], ['pressing', Math.min(TUNE.pressMax, (a.misses || 0) * TUNE.press)], ['allies beside it', TUNE.gang * Math.min(TUNE.gangMax, beside)]].filter(e => e[1]);
}
function needed(S, a, t, ranged) {
  let bonus = ranged ? (a.rhit || 0) : (a.hit || 0);
  if (a.side === 'party') bonus += knack(a, ranged ? a.ranged : bestWeapon(a, t));
  if (a.fx.bless) bonus++;
  if (a.notched && !ranged) bonus--;
  if (a.undead && t.fx.prot) bonus -= 2;
  if (!ranged && flanked(S, a, t)) bonus += a.cls === 'thief' ? 4 : 2;
  for (const e of edges(S, a, t, ranged)) bonus += e[1];
  return Math.max(2, Math.min(20, a.thac0 - acOf(t) - bonus));
}
function preview(S, a, t, ranged) {
  const key = ranged ? a.ranged : bestWeapon(a, t), need = needed(S, a, t, ranged);
  const inWay = ranged ? units(S).filter(o => o.side === a.side && o !== a && up(o) && dist(o, t) === 1).map(o => o.name) : [];
  return { weapon: WEAPONS[key].name, shots: ranged ? Math.min(WEAPONS[key].shots, a.ammo) : 1, need, pct: (21 - need) * 5, half: !!t.halfEdged && !WEAPONS[key].blunt, inWay, flank: !ranged && flanked(S, a, t) };
}
function hurt(S, t, n, ev) {
  t.hp -= n; S.fight.hurt[t.id] = true; t.bound = false;
  if (t.side === 'foe' ? t.hp <= 0 : t.hp <= -10) { t.dead = true; ev.push({ t: 'die', id: t.id, text: `${t.name} ${t.side === 'foe' ? t.undead ? 'is destroyed' : 'is dead' : 'is dead'}.` }); }
  else if (t.hp <= 0 && t.hp + n > 0) ev.push({ t: 'down', id: t.id, hp: t.hp, text: `${t.name} falls, bleeding.` });
}
function strike(S, a, t, ev, o = {}) {
  const ranged = !!o.ranged;
  let dmg, wname, thief = false;
  const auto = !able(t), need = needed(S, a, t, ranged), help = edges(S, a, t, ranged), r = die(S, 20);
  const hit = auto || r === 20 || (r !== 1 && r >= need);
  if (a.side === 'foe') { dmg = dice(S, ...o.atk); wname = ''; }
  else {
    const w = WEAPONS[ranged ? a.ranged : bestWeapon(a, t)];
    dmg = dice(S, w.n, w.d, w.b); wname = ` with ${w.name}`;
    thief = !ranged && a.cls === 'thief' && flanked(S, a, t);
    if (thief) dmg *= 2;
    if (!ranged) dmg += a.dmg + (a.mace && w === WEAPONS.mace ? 1 : 0);
    dmg = Math.max(1, dmg);
    if (t.halfEdged && !w.blunt) dmg = Math.max(1, Math.floor(dmg / 2));
    if (!ranged && r === 1 && !a.notched) { a.notched = true; }
  }
  const roll = auto ? 'helpless target' : `needs ${need}, rolled ${r}`;
  ev.push({ t: 'attack', id: a.id, to: t.id, hit, ranged, dmg: hit ? dmg : 0, hp: hit ? t.hp - dmg : t.hp,
    text: `${o.free ? 'Free swing: ' : ''}${a.name} ${hit ? (thief ? 'backstabs' : 'hits') : 'misses'} ${t.name}${wname}${hit && dmg ? ` for ${dmg}` : ''}`, roll: `THAC0 ${a.thac0}, armor class ${acOf(t)}${auto ? '' : help.map(e => `, ${e[0]} +${e[1]}`).join('')}, ${roll}` });
  if (a.side === 'party' && !ranged && r === 1) ev.push({ t: 'note', text: `${a.name}'s weapon is notched: -1 to hit until the forge mends it.` });
  a.misses = hit ? 0 : (a.misses || 0) + 1;
  if (!hit) return;
  if (dmg) hurt(S, t, dmg, ev);
  if (t.dead && a.cls === 'fighter') award(S, a, Math.round(10 * a.level * t.hd));
  if (thief && !S.fight.stabbed[a.id]) { S.fight.stabbed[a.id] = true; award(S, a, 200); }      // once a fight
  if (a.paralyze && !(a.kind === 'ghoul' && t.race === 'Elf') && up(t) && !t.fx.para) {
    const s = die(S, 20), n = SAVE_PARA[t.cls] - (a.saveBonus || 0);
    if (s < n) { t.fx.para = dice(S, 1, 6, 2); ev.push({ t: 'para', id: t.id, text: `${t.name} is paralyzed for ${t.fx.para} rounds.`, roll: `save needs ${n}, rolled ${s}` }); }
  }
}
function swing(S, a, t, ev, free) {
  for (const atk of a.side === 'foe' ? (free ? a.atk.slice(0, 1) : a.atk) : [null]) if (!t.dead && up(a)) strike(S, a, t, ev, { atk, free });
}
function walk(S, u, path, ev) {
  if (!path.length) return true;
  if (path.length > u.mv / 3) for (const e of enemies(S, u)) if (able(e) && dist(e, u) === 1 && able(u)) swing(S, e, u, ev, true);
  if (!able(u)) return false;
  const end = path[path.length - 1]; u.x = end.x; u.y = end.y;
  ev.push({ t: 'move', id: u.id, path: path.map(p => [p.x, p.y]) });
  return true;
}
// Walk toward a target. Returns true if next to it with half the move or less spent.
function approach(S, u, t, ev) {
  if (dist(u, t) <= 1) return true;
  const cells = reach(S, u).filter(c => c.stand);
  const adj = cells.filter(c => dist(c, t) === 1).sort((a, b) => a.d - b.d);
  const half = Math.floor(u.mv / 2);
  if (adj.length && adj[0].d <= half) {
    // Prefer a flanking square when it costs no more than the half move.
    const fl = adj.filter(c => c.d <= half).find(c => flanked(S, Object.assign({}, u, { x: c.x, y: c.y, id: '_' }), t));
    return walk(S, u, pathTo(fl || adj[0]), ev);
  }
  let goal = adj[0];
  if (!goal) goal = cells.filter(c => c.d <= u.mv).sort((a, b) => dist(a, t) - dist(b, t) || a.d - b.d)[0];
  let p = pathTo(goal).slice(0, u.mv);
  while (p.length && !p[p.length - 1].stand) p.pop();
  walk(S, u, p, ev);
  return false;
}
function shoot(S, a, t, ev) {
  for (let i = Math.min(WEAPONS[a.ranged].shots, a.ammo); i > 0 && !t.dead; i--) {
    a.ammo--;
    // Firing into a melee can hit anyone in it.
    const pool = [t, ...units(S).filter(o => o.side === a.side && o !== a && up(o) && dist(o, t) === 1)];
    const who = pool[die(S, pool.length) - 1];
    if (who !== t) ev.push({ t: 'note', text: `${a.name}'s shot goes astray in the melee.` });
    strike(S, a, who, ev, { ranged: true });
  }
}

// ---------- spells and other actions ----------
function heal(S, t, n = die(S, 8)) {
  if (t.hp <= 0) { t.hp = 1; t.bound = false; return 1; }       // brought back from the brink: 1 hit point only
  const before = t.hp; t.hp = Math.min(t.maxhp, t.hp + n); return t.hp - before;
}
function spend(u, k) { const i = u.spells.indexOf(k); if (i < 0) return false; u.spells.splice(i, 1); return true; }
function cast(S, u, o, ev) {
  const sp = SPELLS[o.spell];
  if (S.fight.hurt[u.id]) { if (spend(u, o.spell)) ev.push({ t: 'fizzle', id: u.id, text: `${u.name} was hit first and loses ${sp.name}.` }); return; }
  let t = o.target && find(S, o.target);
  if (sp.target === 'foe') {
    if (!t || t.dead) t = nearest(S, u);
    if (!t) return;
    if (o.spell === 'burning' && !approach(S, u, t, ev)) return;
  }
  if (sp.target === 'ally') { t = t || u; if (t.dead) return; if (t !== u && !approach(S, u, t, ev)) { ev.push({ t: 'note', text: `${u.name} could not reach ${t.name}. The spell is kept.` }); return; } }
  if (!able(u) || !spend(u, o.spell)) return;
  if (u.fail && die(S, 100) <= u.fail) { ev.push({ t: 'fizzle', id: u.id, text: `${u.name}'s ${sp.name} fails. Low Wisdom: ${u.fail}% chance.` }); return; }
  award(S, u, u.cls === 'cleric' ? 100 : 50);
  const say = text => ev.push({ t: 'cast', id: u.id, to: t && t.id, spell: o.spell, hp: t && t.hp, text });
  if (o.spell === 'cure') { const n = heal(S, t); say(`${u.name} heals ${t.name} for ${n}.`); }
  if (o.spell === 'prot') { t.fx.prot = 3 * u.level + 1; say(`${u.name} protects ${t.name}.`); }
  if (o.spell === 'shield') { u.fx.shield = 5 * u.level + 1; say(`${u.name} raises a Shield.`); }
  if (o.spell === 'bless') { const g = members(S).filter(m => up(m) && !engaged(S, m)); g.forEach(m => { m.fx.bless = 7; }); say(`${u.name} blesses ${g.length} of the party.`); }
  if (o.spell === 'missile') { const n = dice(S, 1, 4, 1 + TUNE.spell); say(`${u.name}'s Magic Missile strikes ${t.name} for ${n}.`); ev[ev.length - 1].hp = t.hp - n; hurt(S, t, n, ev); }
  if (o.spell === 'sleep') {
    let pool = dice(S, 2, 4); const got = [];
    for (const f of S.fight.foes.filter(f => !f.dead && !f.undead && !f.fx.sleep).sort((a, b) => dist(a, t) - dist(b, t))) { const c = Math.max(1, f.hd); if (c > pool) break; pool -= c; got.push(f); f.fx.sleep = f.fx.para = 5 * u.level + 1; }
    say(got.length ? `${u.name} puts ${got.length} to sleep.` : `${u.name} casts Sleep. The dead do not sleep.`); ev[ev.length - 1].asleep = got.map(f => f.id);
  }
  if (o.spell === 'burning') {
    say(`${u.name} fans flame from both hands.`);
    for (const f of S.fight.foes.filter(f => !f.dead && dist(f, u) === 1 && dist(f, t) <= 1)) {
      let n = dice(S, 1, 3, 2 * u.level + TUNE.spell); const s = die(S, 20); if (s >= f.saveSpell) n = Math.floor(n / 2);
      ev.push({ t: 'burn', id: f.id, hp: f.hp - n, text: `${f.name} burns for ${n}.`, roll: `save needs ${f.saveSpell}, rolled ${s}` }); hurt(S, f, n, ev);
    }
  }
}
function drink(S, u, t, ev) {
  if (!S.potions || !t || t.dead || (t !== u && !approach(S, u, t, ev)) || !able(u)) return;
  S.potions--; const n = heal(S, t, dice(S, 2, 4, 2));
  ev.push({ t: 'cast', id: u.id, to: t.id, spell: 'cure', hp: t.hp, text: t === u ? `${u.name} drinks a healing potion: ${n}.` : `${u.name} gives ${t.name} a healing potion: ${n}.` });
}
function turnUndead(S, u, ev) {
  if (S.fight.turned.includes(u.id) || !S.fight.foes.some(f => f.undead && !f.dead)) return;
  S.fight.turned.push(u.id);
  const r = die(S, 20), ease = 3 * (u.level - 1), live = S.fight.foes.filter(f => f.undead && !f.dead).sort((a, b) => a.hd - b.hd || dist(a, u) - dist(b, u));
  if (!live.length) return;
  const need = live[0].turn - ease;
  if (r < need) { ev.push({ t: 'cast', id: u.id, spell: 'turn', text: `${u.name} fails to turn the dead.`, roll: `needs ${need}, rolled ${r}` }); return; }
  const gone = live.slice(0, dice(S, 2, 6));
  gone.forEach(f => { f.dead = true; f.fled = true; });
  S.fight.fled += gone.length; award(S, u, 100);
  ev.push({ t: 'cast', id: u.id, spell: 'turn', ids: gone.map(f => f.id), text: `${u.name} drives off ${gone.length}.`, roll: `needs ${need}, rolled ${r}` });
}
const nearest = (S, u) => {
  const e = enemies(S, u).filter(up); if (!e.length) return null;
  const cells = reach(S, u), cost = t => { const c = cells.filter(c => c.stand && dist(c, t) <= 1).map(c => c.d); return c.length ? Math.min(...c) : 50 + dist(u, t); };
  return e.map(t => [cost(t), t]).sort((a, b) => a[0] - b[0])[0][1];
};
function defaultOrder(S, u) {
  const t = nearest(S, u);
  if (!t) return { t: 'guard' };
  if (u.ranged && u.ammo && !engaged(S, u)) return { t: 'shoot', target: t.id };
  return { t: 'attack', target: t.id };
}

// ---------- fights ----------
// Failing wards raise more of the dead. Living things do not care.
const restless = (S, R) => !MONSTERS[R.kind].undead ? 0 : S.wards <= 0 ? 2 : S.wards <= 2 ? 1 : 0;
const waiting = (S, i) => S.rooms[i].count + (S.rooms[i].regroup || []).length + restless(S, ROOMS[i]);
const goOut = S => { for (const p of S.party) if (!S.out.includes(p)) S.out.push(p); S.place = 'dungeon'; };
function startFight(S, i) {
  const night = i === 'night', R = night ? NIGHT : ROOMS[i];
  const n = (night ? R.count : S.rooms[i].count) + restless(S, R);
  const regroup = night ? [] : (S.rooms[i].regroup || []);
  const foes = [], M = MONSTERS;
  const add = kind => { const m = M[kind], k = foes.length; const hp = m.hp || (m.hd < 1 ? die(S, 4) : dice(S, m.hd, 8)) + Math.round(TUNE.tough * m.hd);
    foes.push(Object.assign(JSON.parse(JSON.stringify(m)), { id: 'f' + k, kind, side: 'foe', name: `${m.name} ${foes.filter(f => f.kind === kind).length + 1}`, hp, maxhp: hp, dead: false, fx: {}, x: 0, y: 0 })); };
  for (let k = 0; k < n; k++) add(R.kind);
  regroup.forEach(add);
  if (!night) S.rooms[i].regroup = [];
  S.fight = { start: night ? 0 : S.rooms[i].count, room: i, name: R.name, intro: R.intro, map: R.map, foes, round: 1, hurt: {}, award: {}, stabbed: {}, turned: [], fled: 0, result: null };
  const right = []; for (const x of [9, 8, 10]) for (const y of [3, 4, 2, 5, 1, 6, 0, 7]) if (R.map[y][x] !== '#') right.push([x, y]);
  foes.forEach((f, k) => { [f.x, f.y] = right[k]; });
  const back = c => c.cls === 'mage' ? 2 : c.cls === 'thief' ? 1 : 0;
  const left = [[2, 3], [2, 4], [1, 3], [1, 4]];
  members(S).slice().sort((a, b) => back(a) - back(b)).forEach((c, k) => { [c.x, c.y] = left[k]; c.fx = {}; c.misses = 0; });
  goOut(S); S.fought = true;
  return S.fight;
}
function resolveRound(S, orders) {
  const F = S.fight, ev = [{ t: 'round', n: F.round, text: `Round ${F.round}` }]; F.hurt = {}; S.stats.rounds++;
  const acts = units(S).filter(able).map(u => {
    const o = u.side === 'foe' ? { t: 'ai' } : (orders[u.id] || defaultOrder(S, u));
    let sp = 0;
    if (u.side === 'foe') sp = u.speed;
    else if (o.t === 'cast') sp = SPELLS[o.spell].ct;
    else if (o.t === 'shoot') sp = WEAPONS[u.ranged].speed;
    else if (o.t === 'attack' || o.t === 'guard') { const t = o.target && find(S, o.target); sp = WEAPONS[t ? bestWeapon(u, t) : u.melee[0]].speed; }
    return { u, o, i: die(S, 10) + sp, tie: rnd(S) };
  }).sort((a, b) => a.i - b.i || a.tie - b.tie);
  ev.push({ t: 'init', order: acts.map(a => [a.u.id, a.i]) });
  const hitAdjacent = u => { const t = enemies(S, u).filter(e => up(e) && dist(e, u) === 1).sort((a, b) => a.hp - b.hp)[0]; if (t) swing(S, u, t, ev); };
  for (const { u, o } of acts) {
    if (!able(u) || over(S)) continue;
    let t = o.target && find(S, o.target);
    if (o.t === 'ai') {
      const near = enemies(S, u).filter(e => up(e) && dist(e, u) === 1);
      t = near.length ? near[die(S, near.length) - 1] : nearest(S, u);
      if (t && approach(S, u, t, ev)) swing(S, u, t, ev);
    } else if (o.t === 'attack') {
      if (!t || t.dead) t = nearest(S, u);
      if (t && approach(S, u, t, ev) && able(u)) swing(S, u, t, ev);
    } else if (o.t === 'shoot') {
      if (!t || t.dead) t = nearest(S, u);
      if (!t) continue;
      if (engaged(S, u) || !u.ammo) hitAdjacent(u); else shoot(S, u, t, ev);
    } else if (o.t === 'move') {
      const c = reach(S, u).find(c => c.x === o.x && c.y === o.y && c.stand && c.d <= u.mv);
      if (c && walk(S, u, pathTo(c), ev) && c.d <= u.mv / 2) hitAdjacent(u);
    } else if (o.t === 'cast') cast(S, u, o, ev);
    else if (o.t === 'potion') drink(S, u, t || u, ev);
    else if (o.t === 'turn') turnUndead(S, u, ev);
    else if (o.t === 'bind') { if (t && !t.dead && t.hp <= 0 && approach(S, u, t, ev)) { t.bound = true; ev.push({ t: 'cast', id: u.id, to: t.id, spell: 'bind', text: `${u.name} binds ${t.name}'s wounds.` }); } }
    else hitAdjacent(u);
  }
  for (const u of units(S)) {
    if (u.side === 'party' && u.hp <= 0 && !u.bound && !over(S)) { u.hp--; ev.push({ t: 'bleed', id: u.id, hp: u.hp, text: `${u.name} is bleeding: ${u.hp}.` }); if (u.hp <= -10) { u.dead = true; ev.push({ t: 'die', id: u.id, text: `${u.name} is dead.` }); } }
    for (const k in u.fx) if (--u.fx[k] <= 0) delete u.fx[k];
  }
  F.round++;
  // Living soldiers check morale once half of them are down: 2d10 against their nerve.
  const alive = F.foes.filter(f => !f.dead && !f.fx.sleep);
  if (alive.length && alive[0].morale && alive.length <= F.foes.length / 2) { const m = dice(S, 2, 10); if (m > alive[0].morale) { F.yielded = true; ev.push({ t: 'note', text: 'The rest throw down their swords.', roll: `morale ${alive[0].morale}, rolled ${m}` }); } }
  const r = over(S); if (r) finish(S, r, ev);
  return ev;
}
const over = S => S.fight.yielded || !S.fight.foes.some(f => !f.dead && !f.fx.sleep) ? 'won' : !members(S).some(up) ? 'lost' : null;
function finish(S, r, ev) {
  const F = S.fight; F.result = r;
  const slain = F.foes.filter(f => !f.fled);
  members(S).forEach(c => { c.fx = {}; if (c.hp <= 0) c.bound = true; });
  if (r === 'lost') { S.over = 'lost'; members(S).forEach(c => { c.dead = true; }); ev.push({ t: 'end', result: r, text: 'No one is left standing.' }); return; }
  const xp = r === 'won' ? slain.reduce((a, f) => a + f.xp, 0) : 0;
  let share = 0;
  if (r === 'won' && F.room !== 'night') {
    const i = F.room, next = S.rooms.findIndex((x, k) => k > i && !x.cleared && ROOMS[k].kind && MONSTERS[ROOMS[k].kind].undead);
    if (F.fled && next >= 0) S.rooms[next].regroup = F.foes.filter(f => f.fled).map(f => f.kind).slice(0, Math.ceil(F.fled * TUNE.regroup));
    if (ROOMS[i].kind === 'deserter' && F.foes.some(f => f.dead)) { S.unrest = Math.min(10, S.unrest + 1); checkMutiny(S); ev.push({ t: 'note', text: 'The garrison will hear who you killed. Unrest +1.' }); }
    share = clearRoom(S, i, xp, F.award, ev);
  } else if (r === 'won') share = pay(S, xp, F.award, ev);
  if (S.chars.you.dead) S.over = 'lost';
  ev.push({ t: 'end', result: r, text: r === 'won' ? `The ${F.room === 'night' ? 'camp' : 'room'} is yours. ${share} XP each, plus class awards.` : 'The party gets out.' });
}
// Survivors share XP equally, then add their own awards and prime score bonus.
function pay(S, xp, awards, ev) {
  const live = members(S), share = Math.floor(xp / live.length); S.xp += xp;
  for (const c of live) { const was = ready(c); c.xp += Math.floor((share + (awards[c.id] || 0)) * primeBonus(c)); if (!was && ready(c)) ev.push({ t: 'note', text: `${c.name} has earned level ${c.level + 1}, and gains it at the next rest.` }); }
  return share;
}
// Marks a room held. Its goal, loot and gains come only the first time.
function clearRoom(S, i, xp, awards, ev) {
  const rm = S.rooms[i], R = ROOMS[i]; rm.cleared = true;
  if (!rm.paid) {
    rm.paid = true; xp += R.goalXp;
    if (R.won) ev.push({ t: 'note', text: R.won });
    if (R.supplies) { S.supplies += R.supplies; ev.push({ t: 'note', text: `Supplies +${R.supplies}.` }); }
    if (R.wards) { S.wards = Math.min(10, S.wards + R.wards); ev.push({ t: 'note', text: `Wards +${R.wards}.` }); }
    if (R.potions) S.potions += R.potions;
    if (R.item) { const who = members(S).find(c => c.cls !== 'mage' === (R.item !== 'ring') && ITEMS[R.item].fits(c)) || members(S).find(ITEMS[R.item].fits); give(S, R.item, who ? who.id : null); }
    if (R.after) S.event = { room: i, kind: R.after };
  }
  return pay(S, xp, awards, ev);
}
function give(S, item, id) {
  for (const c of Object.values(S.chars)) delete c[item];
  S.items[item] = id; if (id) S.chars[id][item] = true;
}

// ---------- rooms that are not just a fight ----------
const STR = { brannoc: 17, corin: 16, odile: 12, pell: 9, wen: 9 }, READY = { fighter: 17, cleric: 12, thief: 12, mage: 9 };
const strOf = c => c.scores ? c.scores.str : STR[c.id] || (c.id === 'you' ? READY[c.cls] : 13);
const pct = n => Math.max(5, Math.min(95, n));
const RULERS = { corin: 'The garrison', odile: 'The people of the keep', wen: 'The ward-keepers' };
// Describes the choice in front of the party: text and options, each with its odds.
function eventInfo(S) {
  const e = S.event, ms = members(S).filter(up), has = id => ms.some(c => c.id === id);
  if (e.kind === 'gate') {
    const strong = ms.slice().sort((a, b) => strOf(b) - strOf(a))[0], thief = ms.find(c => c.cls === 'thief'), reader = ms.find(c => c.cls === 'mage') || (skillsOf(S).includes('wards') && has('you') ? S.chars.you : null);
    return { title: 'The stair gate', text: 'The gate at the foot of the stairs is chained from this side. Someone poured lead into the lock, then pressed a seal into the lead: a hand, held up flat.', options: [
      strong && { id: 'force', label: 'Break it down', detail: `${strong.name}, Strength ${strOf(strong)}. Failure costs 1d4 hit points, and you can try again.`, chance: pct((strOf(strong) - 4) * 5), who: strong.id },
      thief && { id: 'pick', label: 'Pick the lock', detail: `${thief.name} gets one try.`, chance: 45, who: thief.id, off: e.picked && 'Already tried.' },
      reader && { id: 'seal', label: 'Unpick the seal', detail: `${reader.name} can open it cleanly, but the seal is part of the wards. Wards -1.`, chance: 100, who: reader.id },
      { id: 'leave', label: 'Leave it for now', detail: 'Go back up the stairs.' }].filter(Boolean) };
  }
  if (e.kind === 'barracks') {
    const cha = S.chars.you.scores ? S.chars.you.scores.cha : 10, eti = skillsOf(S).includes('order'), chance = pct(cha * 5 + (eti ? 15 : 0) + (has('corin') ? 15 : 0) - (S.unrest >= 7 ? 15 : 0));
    return { title: 'The old barracks', text: 'Four soldiers sit around a stolen lamp with their swords across their knees. They stopped answering roll call a week ago. \u201cWe\u2019re not going further down,\u201d one says. \u201cAnd we\u2019re not going back up to starve.\u201d', options: [
      { id: 'talk', label: 'Talk them home', detail: `Charisma ${cha}${eti ? ', Etiquette helps' : ''}${has('corin') ? ', and Corin knows their names' : ''}${S.unrest >= 7 ? ', but unrest is against you' : ''}. Success: unrest -2. Failure: they draw.`, chance, off: has('you') ? null : 'You are in no state to talk.' },
      { id: 'bribe', label: 'Give them food for the road', detail: 'They leave quietly. Supplies -3.', chance: 100, off: S.supplies < 3 && 'You do not have enough.' },
      { id: 'fight', label: 'Draw first', detail: 'Killing any of them raises unrest by 1.' },
      { id: 'leave', label: 'Back away', detail: 'They let you go.' }] };
  }
  if (e.kind === 'patrol') return { title: 'The missing patrol', text: `These were four of the garrison\u2019s own.${has('corin') ? ' Corin says each name aloud.' : ''} The rubble killed three. The fourth has no wound at all, only small scratches and wide-open eyes, as if held still while something fed. Whatever did it is further in, and its touch is what you should fear.`, options: [
    { id: 'tell', label: 'Tell the garrison the truth', detail: 'Unrest +1.' },
    { id: 'hide', label: 'Say you found nothing', detail: has('corin') ? 'Corin saw it, and will not lie for you. Unrest +3.' : 'Even odds that it comes out. If it does, unrest +3.', chance: has('corin') ? 0 : 50 }] };
  const tell = (id, label, detail) => ({ id, label, detail, off: S.chars[id].dead && `${S.chars[id].name} is dead.` });
  return { title: 'The ledger', text: 'The room holds a stone chair, a desk and one book. Eleven names, each a lord of this keep, each with the day they died. The last is Maren Thol. Generations separate the first entry from the last, and every line is in the same handwriting. Under Maren\u2019s name, someone has already ruled the next line. It is blank.', options: [
    tell('corin', 'Take it to Corin Hald', 'The garrison will want to hold the walls, whatever this means.'),
    tell('odile', 'Take it to Odile Marr', 'She already thinks everyone should leave.'),
    tell('wen', 'Take it to Wen Asher', 'Wen will know what it is. You are not sure Wen will tell you.'),
    { id: 'nobody', label: 'Tell no one', detail: 'Close the book. Keep the key.' }] };
}
// Resolves one option. Returns the lines to show; may start a fight or end the run.
function decide(S, id) {
  const e = S.event, i = e.room, o = eventInfo(S).options.find(o => o.id === id), out = [], ev = [];
  if (!o || o.off) return out;
  const roll = o.chance == null ? 0 : die(S, 100), ok = o.chance == null || roll <= o.chance, odds = o.chance > 0 && o.chance < 100 ? ` (needed ${o.chance} or less, rolled ${roll})` : '';
  const stir = n => { S.unrest = Math.max(0, Math.min(10, S.unrest + n)); checkMutiny(S, out); };
  const done = () => { S.event = null; const share = clearRoom(S, i, 0, {}, ev); out.push(...ev.map(x => x.text), `${share} XP each.`); };
  if (id === 'leave') { S.event = null; if (!S.fought && S.rooms.every(r => !r.cleared)) { S.place = 'keep'; S.out = []; } return out; }
  if (e.kind === 'gate') {
    const c = S.chars[o.who];
    if (id === 'pick') e.picked = true;
    if (ok) { if (id === 'seal') S.wards = Math.max(0, S.wards - 1); out.push(id === 'force' ? `The hinges go before ${c.name} does${odds}.` : id === 'pick' ? `${c.name} works the lead out of the lock${odds}.` : `${c.name} lifts the seal away. Somewhere above, a lamp goes out. Wards -1.`); done(); }
    else if (id === 'force') { const n = Math.min(c.hp - 1, die(S, 4)); c.hp -= n; out.push(`The gate holds${odds}. ${c.name} takes ${n} damage.`); }
    else out.push(`The lock will not turn${odds}.`);
  } else if (e.kind === 'barracks') {
    if (id === 'fight' || !ok) { S.event = null; if (!ok) out.push(`\u201cNo,\u201d the one with the lamp says, and they draw${odds}.`); startFight(S, i); }
    else { if (id === 'talk') { stir(-2); out.push(`They look at each other, then sheathe their swords and follow you up${odds}. Unrest -2.`); } else { S.supplies -= 3; out.push('They take the food and do not look back. Supplies -3.'); } done(); }
  } else if (e.kind === 'patrol') {
    S.event = null;
    if (id === 'tell') { stir(1); out.push('The garrison takes it hard, but they hear it from you. Unrest +1.'); }
    else if (ok) out.push(`Nobody asks twice${odds}.`);
    else { stir(3); out.push(`It comes out by nightfall${odds}. Unrest +3.`); }
  } else { S.control = id; done(); S.over = 'won'; }
  return out;
}
// Rooms the party could walk to now. A room that has filled again blocks the way beyond it.
const open = S => ROOMS.map((r, i) => i).filter(i => { let n = ROOMS[i].needs; if (S.rooms[i].cleared) return false; while (n) { if (!S.rooms[ROOM[n]].cleared) return false; n = ROOMS[ROOM[n]].needs; } return true; });
// Walk into a room: either a choice or a fight.
function enterRoom(S, i) { if (ROOMS[i].event) { goOut(S); S.event = { room: i, kind: ROOMS[i].event }; } else startFight(S, i); }
function usePotion(S, id) { const t = S.chars[id]; if (!S.potions || t.dead || t.hp >= t.maxhp) return null; S.potions--; return heal(S, t, dice(S, 2, 4, 2)); }
function retreat(S) {
  const ev = [], F = S.fight; S.stats.retreats++;
  for (const f of F.foes.filter(able)) { const t = members(S).filter(c => up(c) && dist(c, f) === 1)[0]; if (t) swing(S, f, t, ev, true); }
  const st = members(S).filter(able).length, down = members(S).filter(c => !able(c));
  if (!members(S).some(able)) { finish(S, 'lost', ev); return ev; }
  down.sort((a, b) => (b.id === 'you') - (a.id === 'you') || b.hp - a.hp).slice(st).forEach(c => { c.dead = true; ev.push({ t: 'die', id: c.id, text: `${c.name} is left behind.` }); });
  if (F.room !== 'night') { const left = F.foes.filter(f => !f.dead); const start = F.start ?? ROOMS[F.room].count, undead = MONSTERS[ROOMS[F.room].kind].undead, same = Math.min(start, left.filter(f => f.kind === ROOMS[F.room].kind).length);
    S.rooms[F.room].count = Math.max(1, same + (undead ? Math.ceil((start - same) * TUNE.rise) : 0)); /* the dead rise again in a room you do not hold; the living stay dead */ S.rooms[F.room].regroup = left.filter(f => f.kind !== ROOMS[F.room].kind).map(f => f.kind); }
  finish(S, 'fled', ev);
  return ev;
}
const endFight = S => { S.fight = null; };
// Cure Light Wounds between fights.
function fieldCure(S, by, to) { const a = S.chars[by], t = S.chars[to]; if (a.dead || a.hp <= 0 || t.dead || t.hp >= t.maxhp || !spend(a, 'cure')) return null; if (a.fail && die(S, 100) <= a.fail) return 0; return heal(S, t); }

// ---------- the keep ----------
function posts(S, away = S.out, home = true) {
  const r = {};
  for (const k in POSTS) { const who = Object.values(S.chars).find(c => c.post === k);
    const you = home && skillsOf(S).includes(k) && !S.chars.you.dead;
    r[k] = { who, manned: !S.mutiny && (you || (!who.dead && !away.includes(who.id))), byYou: you && (who.dead || away.includes(who.id)) }; }
  return r;
}
function checkMutiny(S, notes) { if (S.unrest >= 10 && !S.mutiny) { S.mutiny = true; if (notes) notes.push('The garrison mutinies. Every post is abandoned.'); } }
// A forecast of what one rest will cost, used by the screen and by rest() itself.
function forecast(S, where) {
  const away = where === 'camp' ? [...new Set([...S.out, ...S.party])] : S.out, p = posts(S, away, where === 'keep');
  const supplies = p.stores.manned ? -1 : -2;
  const wards = p.wards.manned ? (S.wardTick % 2 === 1 ? -1 : 0) : -1;
  const starving = S.supplies <= 0;
  let unrest = p.order.manned ? 0 : 1; if (starving) unrest++; if (S.wards <= 0) unrest++;
  const cures = where === 'keep' && p.infirmary.manned && !p.infirmary.byYou && p.infirmary.who.hp > 0 ? TUNE.ward : 0;
  return { posts: p, cures, supplies, wards, unrest, heal: starving ? 0 : where === 'keep' && p.infirmary.manned ? 3 : 1, forge: where === 'keep' && p.forge.manned };
}
function rest(S, where) {
  const f = forecast(S, where), notes = [], levels = [], before = { supplies: S.supplies, wards: S.wards, unrest: S.unrest };
  S.stats[where === 'keep' ? 'keepRests' : 'campRests']++;
  S.supplies = Math.max(0, S.supplies + f.supplies); S.wards = Math.max(0, S.wards + f.wards); S.unrest = Math.min(10, S.unrest + f.unrest); S.wardTick++;
  // A cleric who stayed home spends the day's cures on the wounded, worst first.
  if (f.cures) {
    let n = 0;
    for (let k = 0; k < f.cures; k++) {
      const t = Object.values(S.chars).filter(c => !c.dead && c.hp < c.maxhp).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
      if (t) { n++; heal(S, t); }
    }
    if (n) notes.push(`${f.posts.infirmary.who.name} spent ${n} cure${n > 1 ? 's' : ''} on the wounded.`);
  }
  for (const c of Object.values(S.chars)) {
    if (c.dead) continue;
    if (c.hp <= 0) c.hp = 1; else c.hp = Math.min(c.maxhp, c.hp + f.heal);   // the fallen wake at 1, even when starving
    c.bound = false;
    if (ready(c)) levels.push(levelUp(S, c));
    c.spells = c.prep.slice();
    if (f.forge) { c.notched = false; c.ammo = c.maxammo; }
    else if (TUNE.dull && S.fought && S.party.includes(c.id)) c.notched = true;   // a day's fighting dulls every edge
  }
  if (!f.forge && TUNE.dull && S.fought) notes.push('No one worked the forge. Every weapon used is dull: -1 to hit in melee.');
  S.fought = false;
  if (f.forge) notes.push('The forge mended weapons and refilled ammunition.');
  if (where === 'keep') {
    const done = S.rooms.map((r, i) => i).filter(i => S.rooms[i].cleared && ROOMS[i].kind && MONSTERS[ROOMS[i].kind].undead);
    if (done.length && die(S, TUNE.refill) === 1) { const i = done[die(S, done.length) - 1]; S.rooms[i].cleared = false; S.rooms[i].count = Math.ceil(ROOMS[i].count / 2); notes.push(`Something has moved back into ${ROOMS[i].name.toLowerCase()}.`); }
    S.place = 'keep'; S.out = [];
  }
  if (before.supplies > 0 && !S.supplies) notes.push('The stores are empty. No one heals by resting now, and unrest grows.');
  if (before.wards > 2 && S.wards <= 2) notes.push('The wards gutter. One more of the dead rises in every room.');
  if (before.wards > 0 && !S.wards) notes.push('The wards are out. The dead are in the courtyard.');
  checkMutiny(S, notes);
  S.day++;
  S.journal.push({ day: S.day - 1, where, ...before, to: { supplies: S.supplies, wards: S.wards, unrest: S.unrest }, notes });
  return { notes, before, f, levels };
}
// Camping: roll for a night attack before the rest takes effect.
const nightRoll = S => die(S, 4) === 1;

// Bring a run saved before levels and the cistern up to date.
function migrate(S) {
  if (S.rooms.length === 3) { S.rooms.unshift({ cleared: true, count: 3, paid: true }); if (S.fight && S.fight.room !== 'night') S.fight.room++; }
  if (S.rooms.length === 4) {       // cistern, ossuary, hall, ward-stone: keep those, and count the way in as done
    const old = S.rooms, to = ['cistern', 'ossuary', 'hall', 'stone'].map(k => ROOM[k]);
    S.rooms = ROOMS.map((r, i) => to.includes(i) ? old[to.indexOf(i)] : { cleared: r.id !== 'oath', count: r.count, paid: r.id !== 'oath' });
    if (S.fight && S.fight.room !== 'night') S.fight.room = to[S.fight.room];
    S.wards = Math.min(10, S.wards + 2); S.supplies += 4;       // the way is longer now
  }
  S.potions ||= 0; S.items ||= {};
  for (const c of Object.values(S.chars)) if (!c.level) { c.level = 1; c.xp = S.party.includes(c.id) ? Math.floor(S.xp / S.party.length) : 0; c.conMod = c.maxhp - CLASSES[c.cls].die; c.bonus = c.cls === 'mage' && c.prep.length === 2; }
  if (S.fight) { S.fight.award ||= {}; S.fight.stabbed ||= {}; S.fight.foes.forEach(f => { f.undead = !!MONSTERS[f.kind].undead; }); }
  return S;
}

const API = { MAX_LEVEL, NEXT_XP, ready, levelUp, waiting, migrate, W, H, WEAPONS, SPELLS, MONSTERS, PEOPLE, PLAYER, POSTS, ABIL, RACES, CLASSES, rollScores, asScores, problems, arrange, buildHero, strMods, dexMissile, dexArmor, conHp, draftCost, skillsOf, ROOMS, START, TUNE, newGame, setParty, hire, members, units, up, able, dist, reach, needed, preview, engaged, nearest, defaultOrder, startFight, resolveRound, retreat, endFight, open, enterRoom, eventInfo, decide, give, usePotion, ROOM, ITEMS, RULERS, fieldCure, posts, forecast, rest, nightRoll, die, dice, strike, turnUndead, over, find };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Keep = API;
})(typeof self !== 'undefined' ? self : this);
