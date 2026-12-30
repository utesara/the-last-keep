{
const K = Keep, app = document.getElementById('app'), KEY = 'last-keep-v1';
let G = null;           // { S, orders, sel, mode, log, choices, notes, camp }
let playing = false, skip = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const first = c => c.id === 'you' ? c.name : c.name.replace('Private ', '').split(' ')[0];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch {} };
const plus = n => n > 0 ? '+' + n : n < 0 ? '\u2212' + -n : '+0';
const LONG = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const signed = n => n > 0 ? '+' + n : n === 0 ? 'no change' : '\u2212' + -n;

// ---------- drawings ----------
const INK = '#1b1220';
const COAT = { you: '#ff7357', brannoc: '#d99a3d', corin: '#5f8fd6', odile: '#f3ead9', pell: '#6fae7a', wen: '#b07be0' };
function sprite(u) {
  if (u.side === 'foe') {
    if (u.kind === 'centipede') return `<path d="M-17 10l5-7M-10 15l3-8M-2 14V5M6 11L4 2M11 3L4-2M10-8L3-8M-12 0l-6-2M-5 1l-3-7" stroke="#7a2f1c" stroke-width="2.4" stroke-linecap="round"/><path d="M-15 8Q-4 12 3 4T3-12" stroke="#7a2f1c" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M-15 8Q-4 12 3 4T3-12" stroke="#d9803f" stroke-width="8" stroke-dasharray="5 1.5" fill="none"/><circle cx="3" cy="-13" r="6.5" fill="#d9803f"/><path d="M-2-18l-5-6M8-18l5-6" stroke="#7a2f1c" stroke-width="2"/><path d="M0-14v2M6-14v2" stroke="${INK}" stroke-width="2.2"/>`;
    if (u.kind === 'skeleton') return `<path d="M-8 14h16M0-2v14M-8 2q8 4 16 0M-7 7q7 3 14 0M9 14V-8" stroke="#f3ead9" stroke-width="3" fill="none" stroke-linecap="round"/><circle cy="-10" r="8" fill="#f3ead9"/><path d="M-4-11h3M2-11h3M-3-5h6" stroke="${INK}" stroke-width="2.6"/>`;
    if (u.kind === 'rat') return `<path d="M12 10q12 2 8-10" stroke="#d99a9a" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M-16 9Q-12-6 3-4t11 14z" fill="#8a6f5c"/><path d="M-1-5Q14-3 14 10H2z" fill="#6b5445"/><circle cx="-6" cy="-5" r="4" fill="#d99a9a"/><circle cx="-10" cy="4" r="1.8" fill="${INK}"/><path d="M-10 10v4M6 10v4" stroke="#d99a9a" stroke-width="3"/>`;
    if (u.kind === 'deserter') return `<path d="M-11 16L-8-1q8-6 16 0l3 17z" fill="#7f7466" stroke="${INK}" stroke-width="1.2"/><path d="M0-4q5 0 8 3l3 17H0z" fill="#0003"/><circle cy="-9" r="7.5" fill="#e8b996"/><path d="M-3-9v2M3-9v2" stroke="${INK}" stroke-width="2"/><path d="M-6-5q6 6 12 0v4H-6z" fill="#5a4636"/><path d="M-8-11q0-8 8-8t8 8z" fill="#5a4636" stroke="${INK}" stroke-width="1.2"/><path d="M14 12V-12M10-3h8" stroke="#e9e4ee" stroke-width="3" stroke-linecap="round"/>`;
    if (u.kind === 'zombie') return `<path d="M-11 16V2q0-6 11-6t11 6v14z" fill="#7d8b62"/><path d="M-11 4L-18 0M11 4l7-6" stroke="#a9b583" stroke-width="5" stroke-linecap="round"/><path d="M0-4v20h11V2q0-6-11-6" fill="#5c6848"/><circle cy="-10" r="8" fill="#a9b583"/><path d="M-4-11h3M2-12h3M-3-6l6 1" stroke="${INK}" stroke-width="2.4"/>`;
    return `<path d="M-13 16Q-15-4 0-6 15-4 13 16L6 9 0 16l-6-7z" fill="#c9a5c4"/><path d="M0-6Q15-4 13 16L6 9 0 16z" fill="#94708f"/><path d="M-12 4l-6 8M12 4l6 8" stroke="#e8cfe4" stroke-width="4" stroke-linecap="round"/><ellipse cy="-9" rx="9" ry="8" fill="#e8cfe4"/><path d="M-5-10l4 1M5-10l-4 1" stroke="#c2203a" stroke-width="3"/><path d="M-4-4l2 2 2-2 2 2 2-2" stroke="${INK}" fill="none" stroke-width="1.5"/>`;
  }
  const c = COAT[u.id] || '#a08d76', skin = '#e8b996';
  const gear = { fighter: `<path d="M14 12V-12M10-3h8" stroke="#e9e4ee" stroke-width="3" stroke-linecap="round"/><path d="M-17-1h12v8q0 6-6 8-6-2-6-8z" fill="#cfc7d6" stroke="${INK}" stroke-width="1.5"/>`,
    cleric: `<path d="M14 14V-6" stroke="#8b6b4a" stroke-width="3"/><circle cx="14" cy="-9" r="5" fill="#cfc7d6" stroke="${INK}" stroke-width="1.5"/><path d="M0 1v10M-4 5h8" stroke="#c2203a" stroke-width="3"/>`,
    thief: `<path d="M12 10l6-13" stroke="#e9e4ee" stroke-width="3" stroke-linecap="round"/>`,
    mage: `<path d="M14 16V-12" stroke="#8b6b4a" stroke-width="3"/><circle cx="14" cy="-13" r="4" fill="#83d3cb"/>` }[u.cls];
  const hat = { fighter: `<path d="M-8-10q0-9 8-9t8 9z" fill="#cfc7d6" stroke="${INK}" stroke-width="1.2"/>`, cleric: `<path d="M-9-5q-1-13 9-13t9 13l-3-5h-12z" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`,
    thief: `<path d="M-9-4q-2-14 9-15 11 1 9 15l-3-6h-12z" fill="${c}" stroke="${INK}" stroke-width="1.2"/>`, mage: `<path d="M-11-11Q0-15 11-11L2-27z" fill="${c}" stroke="${INK}" stroke-width="1.2"/>` }[u.cls];
  const small = /Dwarf|Halfling/.test(u.race), ears = /lf$/.test(u.race) && u.race !== 'Dwarf' ? `<path d="M-6-9l-8-5 3 8zM6-9l8-5-3 8z" fill="${skin}" stroke="${INK}" stroke-width="1"/>` : '', beard = u.race === 'Dwarf' ? '<path d="M-7-7q7 3 14 0-1 13-7 14-6-1-7-14z" fill="#a4532b"/>' : '';
  return `<g transform="${small ? 'translate(0 3) scale(.86)' : 'scale(1)'}"><path d="M-11 16L-8-1q8-6 16 0l3 17z" fill="${c}" stroke="${INK}" stroke-width="1.2"/><path d="M0-4q5 0 8 3l3 17H0z" fill="#0003"/><circle cy="-9" r="7.5" fill="${skin}"/><path d="M-3-8v2M3-8v2" stroke="${INK}" stroke-width="2"/>${beard}${ears}${hat}${gear}</g>`;
}
// The keep above, the cellars below. Held rooms are lit; rooms you could enter now glow.
const PLACE = { cistern: [30, 262], stores: [245, 262], gate: [460, 262], barracks: [690, 262], ossuary: [690, 392], hall: [460, 392], stone: [245, 392], oath: [30, 392] };
const DECOR = {
  gate: '<path d="M60 74V20q25-14 50 0v54z" fill="#5a4636"/><path d="M72 74V15M85 74V13M98 74V15" stroke="#17101c" stroke-width="3"/><path d="M58 46h54" stroke="#cfc7d6" stroke-width="5" stroke-dasharray="7 3"/>',
  stores: '<g fill="#8b6b4a" stroke="#17101c" stroke-width="2"><path d="M28 74V44h30v30zM62 74V44h30v30zM45 44V14h30v30z"/><ellipse cx="122" cy="56" rx="17" ry="18"/></g><path d="M106 50h32M106 63h32" stroke="#17101c" stroke-width="3"/>',
  cistern: '<path d="M22 74V58q16-7 32 0t32 0 32 0 30 0v16z" fill="#4f7f9b"/><path d="M68 60V34h34v26" stroke="#6d5a78" stroke-width="5" fill="none"/>',
  barracks: '<g stroke="#8b6b4a" stroke-width="5" fill="none"><path d="M24 74V30M74 74V30M24 46h50M24 66h50"/></g><path d="M104 74V40M120 74V40M136 74V40" stroke="#cfc7d6" stroke-width="3"/><path d="M98 48h12M114 48h12M130 48h12" stroke="#cfc7d6" stroke-width="3"/>',
  ossuary: '<g fill="#cfc3b5"><circle cx="46" cy="62" r="9"/><circle cx="68" cy="62" r="9"/><circle cx="57" cy="46" r="9"/><circle cx="112" cy="62" r="9"/></g><g fill="#17101c"><path d="M42 60h3v4h-3zM48 60h3v4h-3zM64 60h3v4h-3zM70 60h3v4h-3zM53 44h3v4h-3zM59 44h3v4h-3zM108 60h3v4h-3zM114 60h3v4h-3z"/></g>',
  hall: '<path d="M20 74l22-32 24 13 16-24 34 43zM120 74l14-18 18 18z" fill="#6d5a78"/>',
  stone: '<path d="M68 74l5-50 13-9 13 9 5 50z" fill="#83d3cb"/><path d="M86 15l13 9 5 50H86z" fill="#4f948f"/><path d="M78 36h16M86 28v26" stroke="#17101c" stroke-width="3"/>',
  oath: '<path d="M44 74V24h26v26h18v24z" fill="#6d5a78"/><path d="M104 74V52h40v22" stroke="#8b6b4a" stroke-width="5" fill="none"/><path d="M110 50l14-6 14 6-14 4z" fill="#f3ead9"/>' };
function scene(S) {
  const now = S && !S.over ? K.open(S) : [], here = S && S.event ? S.event.room : -1;
  const rooms = K.ROOMS.map((r, i) => { const [x, y] = PLACE[r.id], held = S && S.rooms[i].cleared, on = now.includes(i) || i === here;
    return `<g transform="translate(${x} ${y})"><path d="M0 74V24Q85-14 170 24V74z" fill="${held ? '#c98a5a' : on ? '#8d5a5c' : '#17101c'}" stroke="${on ? '#ff7357' : '#6d5a78'}" stroke-width="4"/><g opacity="${held || on || !S ? 1 : .4}">${DECOR[r.id]}</g>
    <text x="85" y="97" text-anchor="middle" fill="#f3ead9" font-size="17">${['Stair gate', 'Stores', 'Cistern', 'Old barracks', 'Ossuary', 'Collapsed hall', 'Ward-stone', 'Oath chamber'][i]}${held ? ': held' : ''}</text></g>`; }).join('');
  return `<svg class="scene" viewBox="0 0 900 506" role="img" aria-label="Cutaway of the keep with eight rooms beneath it">
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#5b2f55"/><stop offset="1" stop-color="#e0705a"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0h900v210H0z"/><circle cx="755" cy="150" r="46" fill="#ffd9a8"/>
  <path d="M0 190Q120 110 250 170T520 150 760 178 900 140v70H0z" fill="#8a4157"/><path d="M0 206q90-46 190-20t250-6 240 14 220-24v50H0z" fill="#5d2f4b"/>
  <g transform="translate(107 0)"><g fill="#3b2a45"><path d="M300 212V104h14V92h16v12h14V92h16v12h14v108z"/><path d="M374 212v-74h18v-12h18v12h18v-12h18v12h18v-12h18v12h18v74z"/><path d="M500 212V58h12V44h18v14h16V44h18v14h16V44h16v168z"/></g>
  <g fill="#251a2e"><path d="M350 212V104h24v108zM566 212V58h30v154z"/><path d="M424 212v-34q14-18 28 0v34z"/></g>
  <g fill="#ffcf87"><path d="M322 130h10v18h-10zM528 84h10v20h-10zM528 130h10v20h-10z"/></g>
  <path d="M548 44V14" stroke="#251a2e" stroke-width="4"/><path d="M548 14l34 9-34 10z" fill="#ff7357"/></g>
  <path d="M0 208h900v298H0z" fill="#3b2c43"/><path d="M0 208h900v10H0z" fill="#241a2b"/>
  <path d="M545 210v50M200 312h45M415 312h45M630 312h60M860 316h20v126h-20M630 442h60M415 442h45M200 442h45" stroke="#17101c" stroke-width="16" fill="none"/>${rooms}</svg>`;
}

// ---------- shared pieces ----------
const bar = (v, max, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, 100 * v / max))}%"></i></div>`;
const hpBar = c => bar(c.hp, c.maxhp, 'hp' + (c.hp <= c.maxhp / 3 ? ' low' : ''));
const hpText = c => c.dead ? 'dead' : c.hp <= 0 ? `down, ${c.hp}` : `${c.hp}/${c.maxhp}`;
function meters(S, f) {
  const m = (n, v, max, d, bad) => `<div><b>${n} ${v}</b>${bar(v, max, bad ? 'bad' : '')}${f ? `<small>Tonight: ${signed(d)}</small>` : ''}</div>`;
  return `<div class="meters">${m('Supplies', S.supplies, K.START.supplies, f?.supplies, S.supplies <= 3)}${m('Wards', S.wards, 10, f?.wards, S.wards <= 2)}${m('Unrest', S.unrest, 10, f?.unrest, S.unrest >= 8)}</div>`;
}
const forecastWith = (S, ids) => { const o = S.out; S.out = [...new Set([...o, ...ids])]; const f = K.forecast(S, 'keep'); S.out = o; return f; };
const health = S => { const m = K.members(S); return Math.round(100 * m.reduce((a, c) => a + Math.max(0, c.hp), 0) / m.reduce((a, c) => a + c.maxhp, 0)); };
const spellList = c => c.spells.length ? c.spells.map(s => K.SPELLS[s].name).join(', ') : 'none left';
const lvl = c => `level ${c.level}`;
const xpText = c => K.ready(c) ? `<span class="up">Level ${c.level + 1} at the next rest</span>` : c.level >= K.MAX_LEVEL ? `${c.xp.toLocaleString('en-US')} XP` : `${c.xp.toLocaleString('en-US')} of ${K.NEXT_XP[c.cls].toLocaleString('en-US')} XP`;
// Shown once, after the rest that granted the levels.
const levelBox = () => G.levels?.length ? `<div class="cards levels">${G.levels.map(l => `<div class="card"><b><span>${esc(l.name)}</span><span>Level ${l.level}</span></b>Rolled ${l.roll} on a d${l.die}${l.mod ? `, Constitution ${plus(l.mod)}` : ''}: <span class="up">${plus(l.gain)} hit point${l.gain === 1 ? '' : 's'}</span>${l.extra.length ? `<small style="display:block">${cap(l.extra.join(', '))}.</small>` : ''}</div>`).join('')}</div>` : '';
const sleepAt = where => { const r = K.rest(G.S, where); G.levels = r.levels; return r.notes; };
const notes = () => levelBox() + (G.notes?.length ? `<p class="warn">${G.notes.map(esc).join('<br>')}</p>` : '');
const on = (sel, fn) => app.querySelectorAll(sel).forEach(e => e.addEventListener('click', () => fn(e.dataset, e)));

// ---------- screens ----------
function render() {
  if (!G) { saveDraft(); return draft ? createScreen() : startScreen(); }
  save();
  if (G.S.fight) return fightScreen();
  if (G.S.over) return endScreen();
  if (G.S.event) return eventScreen();
  return G.S.place === 'keep' ? keepScreen() : choiceScreen();
}
function startScreen() {
  const cls = { fighter: 'Fighter: 12 hit points, armor class 4, sword and bow', cleric: 'Cleric: 9 hit points, three spells, turns undead', thief: 'Thief: 7 hit points, backstabs flanked enemies', mage: 'Mage: 5 hit points, two spells, darts' };
  app.innerHTML = `${scene()}<h1 style="margin-top:14px">The Last Keep</h1>
  <p>The lord is dead, the wards are failing, and the dead are getting up in the cellars. Fight down to the ward-stone and find out what is behind it, before the keep comes apart. Time only passes when you rest.</p>
  <button class="go" id="roll">Create your character</button>
  <details><summary>Skip this and use a ready-made character</summary><div class="cards"><label>Your name<input id="name" maxlength="24" value="The Stranger"></label>
  <label>Your class<select id="cls">${Object.keys(cls).map(k => `<option value="${k}">${cls[k]}</option>`).join('')}</select></label>
  <label>Your one useful skill<select id="skill">${Object.entries(K.POSTS).map(([k, p]) => `<option value="${k}">${p.skill}: covers the ${p.name.toLowerCase()} post</option>`).join('')}</select></label></div>
  <p class="dim">Your skill covers its post on any night you rest in the keep.</p>
  <button id="begin">Enter the keep</button></details>`;
  app.querySelector('#roll').onclick = () => { draft = draft || newDraft(); render(); scrollTo(0, 0); };
  app.querySelector('#begin').onclick = () => {
    const v = id => app.querySelector('#' + id).value;
    const S = K.newGame({ seed: Math.floor(Math.random() * 2 ** 31), cls: v('cls'), skill: v('skill'), name: v('name').trim() || 'The Stranger' });
    G = { S, orders: {}, sel: 'you', mode: null, log: [], choices: [], notes: [], camp: false, fresh: true }; render(); scrollTo(0, 0);
  };
}
// ---------- character creation ----------
let draft = null;       // { roll, order: [index of the set in each ability], held, race, cls, name, skills, rolls }
let picked = null, tumbling = false;
const saveDraft = () => { try { draft ? localStorage.setItem(KEY + '-draft', JSON.stringify(draft)) : localStorage.removeItem(KEY + '-draft'); } catch {} };
const throwDice = m => K.rollScores({ seed: Math.floor(Math.random() * 2 ** 31) }, m);
const newDraft = () => ({ roll: null, order: [0, 1, 2, 3, 4, 5], held: null, race: 'human', cls: 'fighter', name: '', skills: ['order'], rolls: 0, method: 'arrange' });
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
const dieSvg = (n, off, k) => `<svg class="die${off ? ' off' : ''}${tumbling ? ' tumble' : ''}" style="animation-delay:${k * 25}ms" viewBox="-12 -12 24 24" aria-hidden="true"><rect x="-10" y="-10" width="20" height="20" rx="4" fill="#f3ead9"/><path d="M-10 4v2q0 4 4 4H6q4 0 4-4V4q0 3-4 3H-6q-4 0-4-3z" fill="#c3b5a4"/>${PIPS[n].map(([x, y]) => `<circle cx="${x * 5}" cy="${y * 5 - 1}" r="2" fill="${INK}"/>`).join('')}</svg>`;
// What each score does for this character, in game terms.
function effect(a, h) {
  const s = h.scores;
  if (a === 'str') return `${h.pct ? `18/${String(h.pct % 100).padStart(2, '0')}: ` : ''}${plus(h.hit)} to hit, ${plus(h.dmg)} damage in melee`;
  if (a === 'dex') { const v = K.dexArmor(s.dex); return `${plus(h.rhit)} to hit at range, armor class ${v ? (v < 0 ? -v + ' better' : v + ' worse') : 'unchanged'}`; }
  if (a === 'con') return `${plus(K.conHp(s.con, h.cls === 'fighter'))} hit points`;
  if (a === 'int') return h.skillCount === 2 ? 'Two useful skills' : 'One useful skill (two at 14)';
  if (a === 'wis') return h.cls === 'cleric' ? `${h.prep.length} spell${h.prep.length > 1 ? 's' : ''} a day${h.fail ? `, each fails ${h.fail}% of the time` : ''}` : 'Matters only to clerics';
  return h.leader ? 'Your first drafted soldier causes no unrest' : 'No effect (first soldier volunteers at 13)';
}
function createScreen() {
  const D = draft, R = D.roll;
  if (!R) {
    app.innerHTML = `${scene()}<h1 style="margin-top:14px">Who goes there?</h1><p>Sergeant Hald holds a lantern to your face. \u201cWe\u2019re not turning anyone away. We\u2019re not feeding anyone useless, either. What are you made of?\u201d</p>
    <div class="choice"><button class="go" data-m="arrange"><b>Roll 4d6</b>Drop the lowest die, six times. Place the scores as you like.</button><button data-m="order"><b>Roll 3d6 in order</b>Take what you get, straight down the list. Much harder.</button></div><button id="back">Back</button>`;
    on('[data-m]', d => roll(d.m)); app.querySelector('#back').onclick = () => { draft = null; render(); }; return;
  }
  const totals = D.order.map(i => R.sets[i].total), base = K.asScores(totals), bad = K.problems(D.race, D.cls, base), h = K.buildHero({ name: D.name, race: D.race, cls: D.cls, base, pct: R.pct });
  D.skills = D.skills.slice(-h.skillCount); const free = R.method === 'arrange', race = K.RACES[D.race], canArrange = free && K.arrange(D.race, D.cls, totals);
  const w = K.WEAPONS, sum = totals.reduce((a, b) => a + b, 0);
  app.innerHTML = `<h1>Who goes there?</h1><p class="dim">${free ? 'Tap one score, then another, to swap them.' : '3d6 in order: the scores stay where they fell.'}</p>
  <div class="two"><section><div class="scores">${K.ABIL.map((a, k) => { const s = R.sets[D.order[k]], adj = race.adj[a] || 0;
    return `<button data-ab="${k}" aria-pressed="${picked === k}" ${free ? '' : 'disabled'} aria-label="${LONG[a]} ${s.total + adj}, ${effect(a, h)}"><span class="num">${s.total + adj}</span><span><b>${LONG[a]}</b>${adj ? ` <small>rolled ${s.total}, ${race.name.toLowerCase()} ${plus(adj)}</small>` : ''}<small style="display:block">${effect(a, h)}</small></span><span class="dice">${s.dice.map((n, i) => dieSvg(n, i === s.drop, k * 4 + i)).join('')}</span></button>`; }).join('')}</div>
  <div class="row" style="margin-top:10px"><button id="again">Roll again</button>${free ? `<button id="auto" ${canArrange ? '' : 'disabled'}>Arrange for a ${D.cls}</button>` : ''}<button id="hold">Set this roll aside</button>${D.held ? `<button id="recall">Bring back the ${D.held.sum}</button>` : ''}</div>
  <p class="dim">Total ${sum}. Average for this method is ${free ? 73 : 63}. Rolls so far: ${D.rolls}.</p></section>
  <section><h3 id="lr">Race</h3><div class="row" role="group" aria-labelledby="lr">${Object.entries(K.RACES).map(([k, r]) => `<button data-race="${k}" aria-pressed="${k === D.race}">${r.name}</button>`).join('')}</div><p class="dim">${race.note}</p>
  <h3 id="lc">Class</h3><div class="row" role="group" aria-labelledby="lc">${Object.entries(K.CLASSES).map(([k, c]) => `<button data-cls="${k}" aria-pressed="${k === D.cls}" ${race.classes.includes(k) ? '' : 'disabled'}>${c.name}</button>`).join('')}</div><p class="dim">${K.CLASSES[D.cls].kit}.${D.cls === 'mage' ? h.prep.length === 2 ? ' Specialist: Burning Hands as a bonus spell.' : ' One spell. Humans and half-elves with Dexterity 15 can specialize for a second.' : D.cls === 'cleric' ? ' Turns undead.' : D.cls === 'thief' ? ' Backstabs flanked enemies for double damage.' : ''}</p>
  <h3 id="ls">Useful skill${h.skillCount === 2 ? 's: choose two' : ''}</h3><div class="row" role="group" aria-labelledby="ls">${Object.entries(K.POSTS).map(([k, p]) => `<button data-skill="${k}" aria-pressed="${D.skills.includes(k)}">${p.skill}</button>`).join('')}</div><p class="dim">Covers ${D.skills.map(k => K.POSTS[k].name.toLowerCase()).join(' and ')} duty on nights you rest in the keep.</p>
  <div class="card sheet"><svg viewBox="-24 -32 48 56" aria-hidden="true">${sprite({ ...h, id: 'you', side: 'party' })}</svg><div><label for="name">Name</label><input id="name" maxlength="24" placeholder="The Stranger" value="${esc(D.name)}">
  <p><b>${h.maxhp}</b> hit points, armor class <b>${h.ac}</b>, moves <b>${h.mv}</b></p><p><small>${h.melee.map(k => `${cap(w[k].name)} ${dmgText(w[k], h.dmg)}`).join(', ')}. ${cap(w[h.ranged].name)} ${dmgText(w[h.ranged], 0)}${w[h.ranged].shots > 1 ? `, ${w[h.ranged].shots} a round` : ''}.</small></p></div></div>
  ${bad.length ? `<p class="warn">${bad.join('<br>')}${canArrange ? '<br>Another arrangement of these scores would work.' : ''}</p>` : ''}
  <div class="row"><button class="go" id="enter" ${bad.length || D.skills.length < h.skillCount ? 'disabled' : ''}>Enter the keep</button><button id="back">Start over</button></div></section></div>`;
  const q = s => app.querySelector(s), redo = sel => { render(); if (sel) app.querySelector(sel)?.focus(); };
  on('[data-ab]', d => { const k = +d.ab; if (picked == null) picked = k; else { [D.order[picked], D.order[k]] = [D.order[k], D.order[picked]]; picked = null; } redo(`[data-ab="${k}"]`); });
  on('[data-race]', d => { D.race = d.race; if (!K.RACES[d.race].classes.includes(D.cls)) D.cls = 'fighter'; redo(`[data-race="${d.race}"]`); });
  on('[data-cls]', d => { D.cls = d.cls; redo(`[data-cls="${d.cls}"]`); });
  on('[data-skill]', d => { const k = d.skill; D.skills = D.skills.includes(k) ? (D.skills.length > 1 ? D.skills.filter(x => x !== k) : D.skills) : [...D.skills, k].slice(-h.skillCount); redo(`[data-skill="${k}"]`); });
  q('#name').oninput = e => { D.name = e.target.value; saveDraft(); };
  q('#again').onclick = () => roll(R.method);
  if (q('#auto')) q('#auto').onclick = () => { const left = D.order.slice(); D.order = canArrange.map(v => left.splice(left.findIndex(i => R.sets[i].total === v), 1)[0]); picked = null; redo('#auto'); };
  q('#hold').onclick = () => { D.held = { roll: R, order: D.order.slice(), sum }; redo('#again'); };
  if (q('#recall')) q('#recall').onclick = () => { const now = { roll: R, order: D.order.slice(), sum }; D.roll = D.held.roll; D.order = D.held.order; D.held = now; picked = null; redo('#recall'); };
  q('#back').onclick = () => { draft = null; picked = null; render(); scrollTo(0, 0); };
  q('#enter').onclick = () => {
    h.name = D.name.trim() || 'The Stranger';
    const S = K.newGame({ seed: Math.floor(Math.random() * 2 ** 31), hero: h, skills: D.skills });
    G = { S, orders: {}, sel: 'you', mode: null, log: [], choices: [], notes: [], camp: false, fresh: true, rolls: D.rolls, method: R.method }; draft = null; picked = null; saveDraft(); render(); scrollTo(0, 0);
  };
}
const dmgText = (w, b) => `${w.n}d${w.d}${w.b + b ? (w.b + b > 0 ? '+' : '\u2212') + Math.abs(w.b + b) : ''}`;
function roll(m) {
  const D = draft; D.roll = throwDice(m); D.method = m; D.order = [0, 1, 2, 3, 4, 5]; D.rolls++; picked = null;
  tumbling = true; render(); tumbling = false; app.querySelector('#again')?.focus();
}
const scoreLine = c => c.scores ? K.ABIL.map(a => `${LONG[a].slice(0, 3)} ${c.scores[a]}${a === 'str' && c.pct ? '/' + String(c.pct % 100).padStart(2, '0') : ''}`).join(', ') : '';
const skillText = S => K.skillsOf(S).map(k => `${K.POSTS[k].skill} (${K.POSTS[k].name.toLowerCase()})`).join(' and ');
function prepBox(c) {
  if (!c.prep.length || c.dead) return '';
  const opts = Object.entries(K.SPELLS).filter(([, s]) => s.cls === c.cls);
  return `<div class="card"><b>${esc(c.name)}</b>${c.prep.map((p, i) => `<select id="prep-${c.id}-${i}" data-prep="${c.id}" data-i="${i}" aria-label="${esc(c.name)} spell ${i + 1}" ${c.bonus && i === c.prep.length - 1 ? 'disabled' : ''} style="margin-top:6px">${opts.map(([k, s]) => `<option value="${k}"${k === p ? ' selected' : ''}>${s.name}</option>`).join('')}</select>`).join('')}${c.bonus ? '<small>The last spell is a specialist\'s bonus and is fixed.</small>' : ''}</div>`;
}
function keepScreen() {
  const S = G.S, going = S.party.filter(i => i !== 'you' && !S.chars[i].dead); K.setParty(S, going);
  const f = forecastWith(S, going), you = S.chars.you, youUp = you.hp > 0;
  const people = Object.values(S.chars).filter(c => c.id !== 'you'), curer = K.members(S).find(c => c.hp > 0 && c.spells.includes('cure')), hurt = K.members(S).filter(c => c.hp < c.maxhp);
  app.innerHTML = `${scene(S)}<div class="row" style="justify-content:space-between;margin-top:12px"><h1>Day ${S.day}</h1><button id="restart">New game</button></div>
  ${meters(S, f)}${notes()}
  <div class="two"><section><h2>Who goes down with you?</h2><p class="dim">Pick up to three. Their post stays empty tonight.</p>
  <div class="cards">${people.map(c => { const p = c.post && K.POSTS[c.post], picked = going.includes(c.id), covered = p && K.skillsOf(S).includes(c.post);
    return `<button data-who="${c.id}" aria-pressed="${picked}" ${c.dead || c.hp <= 0 || (!picked && going.length >= 3) ? 'disabled' : ''}><b style="display:flex;justify-content:space-between"><span>${esc(c.name)}</span><span>${hpText(c)}</span></b>${c.dead ? '' : hpBar(c)}<small>${c.race} ${c.cls}, ${lvl(c)}, armor class ${c.ac}${c.notched ? ', notched weapon' : ''}${c.maxammo ? `, ${c.ammo} shots` : ''}<br>${p ? `If gone: ${covered ? 'you cover the ' + p.name.toLowerCase() : p.empty.toLowerCase()}` : 'No post to leave'}${c.dead ? '' : '<br>' + xpText(c)}</small></button>`; }).join('')}</div>
  <p><button id="hire" ${S.soldiers >= 3 || S.mutiny ? 'disabled' : ''}>Draft a soldier (${K.draftCost(S) ? 'unrest +1' : 'a volunteer, no unrest'})</button></p></section>
  <section><h2>You</h2><div class="card"><b><span>${esc(you.name)}</span><span>${hpText(you)}</span></b>${hpBar(you)}<small>${you.race} ${you.cls}, ${lvl(you)}, armor class ${you.ac}. ${xpText(you)}.${you.scores ? `<br>${scoreLine(you)}.` : ''}<br>Covers when you sleep here: ${skillText(S)}.</small></div>
  <details ${G.fresh ? 'open' : ''}><summary>Spells to memorize${G.fresh ? '' : ' at the next rest'}</summary><div class="cards">${['you', 'odile', 'wen'].map(i => prepBox(S.chars[i])).join('')}</div>
  <p><small>${Object.values(K.SPELLS).map(s => `<b>${s.name}.</b> ${s.text}`).join('<br>')}</small></p></details></section></div>
  ${curer && hurt.length ? `<div class="row"><span>${esc(first(curer))} has ${curer.spells.filter(s => s === 'cure').length} Cure Light Wounds ready:</span>${hurt.map(c => `<button data-cure="${c.id}">Heal ${esc(first(c))}</button>`).join('')}</div>` : ''}
  ${packBox(S)}<div class="choice">${routes(S, youUp, 'Go down to ')}
  <button id="wait"><b>Rest another day</b>Everyone stays home. Supplies ${signed(K.forecast(S, 'keep').supplies)}, heal ${K.forecast(S, 'keep').heal}.</button></div>`;
  on('[data-who]', d => { K.setParty(S, going.includes(d.who) ? going.filter(i => i !== d.who) : [...going, d.who]); render(); app.querySelector(`[data-who="${d.who}"]`)?.focus(); });
  on('[data-cure]', d => { const n = K.fieldCure(S, curer.id, d.cure); G.notes = n == null ? [] : [n ? `${curer.name} heals ${S.chars[d.cure].name} for ${n}.` : `${curer.name}'s spell fails.`]; render(); });
  app.querySelectorAll('[data-prep]').forEach(e => e.onchange = () => { const c = S.chars[e.dataset.prep]; c.prep[+e.dataset.i] = e.value; if (G.fresh) c.spells = c.prep.slice(); save(); });
  app.querySelector('#hire').onclick = () => { const id = K.hire(S); if (id && S.party.length < 4) K.setParty(S, [...going, id]); G.notes = S.mutiny ? ['The garrison mutinies. Every post is abandoned.'] : []; render(); };
  on('[data-go]', d => { G.notes = []; G.fresh = false; enter(+d.go); }); bindPack(S);
  app.querySelector('#wait').onclick = () => { G.fresh = false; choose('rested at home'); G.notes = sleepAt('keep'); render(); };
  let sure = false; app.querySelector('#restart').onclick = e => { if (!sure) { sure = true; e.target.textContent = 'Abandon this run?'; return; } wipe(); };
}
const choose = act => G.choices.push({ day: G.S.day, hp: health(G.S), act });
function wipe() { G = null; try { localStorage.removeItem(KEY); } catch {} render(); scrollTo(0, 0); }
// Destinations the party could walk to, with what is known to wait there.
const routes = (S, ready, verb) => K.open(S).map((i, k) => { const R = K.ROOMS[i], extra = ['stores', 'cistern'].includes(R.id) && !S.rooms[i].paid;
  return `<button data-go="${i}" class="go" ${ready ? '' : 'disabled'}><b>${verb}${R.name.toLowerCase()}</b>${R.kind && R.id !== 'barracks' ? K.waiting(S, i) + ' waiting' : R.id === 'barracks' ? 'Voices, and lamplight' : 'Nothing moves there'}${extra ? '. Off the main route, supplies likely' : ''}</button>`; }).join('');
// Potions and magic items: who drinks, who carries.
function packBox(S) {
  const hurt = K.members(S).filter(c => c.hp < c.maxhp), items = Object.keys(S.items), all = Object.values(S.chars).filter(c => !c.dead);
  if (!S.potions && !items.length) return '';
  return `<h3>Found below</h3><div class="cards">${S.potions ? `<div class="card"><b>Healing potions <span>${S.potions}</span></b><small>2d4+2 hit points. Also usable in a fight.</small>${hurt.length ? `<div class="row" style="margin-top:6px">${hurt.map(c => `<button data-drink="${c.id}">${esc(first(c))}</button>`).join('')}</div>` : ''}</div>` : ''}
  ${items.map(k => `<div class="card"><label for="item-${k}"><b>${K.ITEMS[k].name}</b><small>${K.ITEMS[k].text}</small></label><select id="item-${k}" data-item="${k}"><option value="">No one</option>${all.filter(K.ITEMS[k].fits).map(c => `<option value="${c.id}"${S.items[k] === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`).join('')}</div>`;
}
function bindPack(S) {
  on('[data-drink]', d => { const n = K.usePotion(S, d.drink); G.notes = n == null ? [] : [`${S.chars[d.drink].name} drinks a healing potion: ${n}.`]; render(); });
  app.querySelectorAll('[data-item]').forEach(e => e.onchange = () => { K.give(S, e.dataset.item, e.value || null); render(); });
}
function eventScreen() {
  const S = G.S, e = K.eventInfo(S), kind = S.event.kind;
  app.innerHTML = `${scene(S)}<h1 style="margin-top:12px">${e.title}</h1>${levelBox()}${G.notes?.length ? `<p class="warn">${G.notes.map(esc).join('<br>')}</p>` : ''}<p>${esc(e.text)}</p>
  <div class="choice">${e.options.map(o => `<button data-opt="${o.id}" ${o.off ? 'disabled' : ''}><b>${o.label}${o.chance > 0 && o.chance < 100 ? `, ${o.chance}%` : ''}</b>${esc(o.off || o.detail)}</button>`).join('')}</div>`;
  on('[data-opt]', d => {
    const o = e.options.find(o => o.id === d.opt); if (d.opt !== 'leave') choose(`${e.title.toLowerCase()}: ${o.label.toLowerCase()}`);
    G.notes = K.decide(S, d.opt); if (S.fight) return openFight(G.notes); if (d.opt === 'leave' && kind === 'gate') G.notes = []; render(); scrollTo(0, 0);
  });
}
function enter(i) { G.levels = []; if (i === 'night') K.startFight(G.S, i); else K.enterRoom(G.S, i); if (G.S.fight) openFight([]); else { render(); scrollTo(0, 0); } }
function openFight(lead) { G.notes = []; G.orders = {}; G.mode = null; G.sel = K.members(G.S).find(K.able)?.id; G.log = [{ r: 1, text: G.S.fight.name }, ...lead.map(text => ({ text })), { text: G.S.fight.intro }]; render(); scrollTo(0, 0); }

function choiceScreen() {
  const S = G.S, home = K.forecast(S, 'keep'), camp = K.forecast(S, 'camp'), ms = K.members(S), youUp = S.chars.you.hp > 0;
  const curers = ms.filter(c => c.hp > 0 && c.spells.includes('cure'));
  const cost = f => `Supplies ${signed(f.supplies)}, wards ${signed(f.wards)}, unrest ${signed(f.unrest)}. Heals ${f.heal} each${f.cures ? `, plus ${f.cures} cures from ${first(f.posts.infirmary.who)}` : ''}, and restores spells.${f.forge ? '' : ' Weapons go dull.'}`;
  const empties = Object.entries(home.posts).filter(([, p]) => !p.manned).map(([k]) => K.POSTS[k].name.toLowerCase());
  app.innerHTML = `${scene(S)}<h1 style="margin-top:12px">Press on, or rest?</h1>${meters(S)}${notes()}
  <p>The party is at ${health(S)}% of its hit points.${empties.length ? ` Unstaffed today: ${empties.join(', ')}.` : ''}</p>
  <div class="cards">${ms.map(c => `<div class="card"><b><span>${esc(c.name)}</span><span>${hpText(c)}</span></b>${hpBar(c)}<small>${c.prep.length ? 'Spells: ' + spellList(c) : c.maxammo ? c.ammo + ' shots' : cap(c.cls)}${c.notched ? '. Notched weapon' : ''}<br>${cap(lvl(c))}, ${xpText(c)}</small>
  ${curers.length && c.hp < c.maxhp ? `<button data-cure="${c.id}" style="margin-top:6px">${esc(first(curers[0]))}: Cure Light Wounds</button>` : ''}</div>`).join('')}</div>
  ${packBox(S)}<div class="choice">${routes(S, youUp, 'Press on to ')}
  <button id="home"><b>Rest in the keep</b>${cost(home)}${S.rooms.some((r, i) => r.cleared && K.MONSTERS[K.ROOMS[i].kind]?.undead) ? ' The dead may retake a room (1 in 4).' : ''}</button>
  <button id="camp" ${youUp ? '' : 'disabled'}><b>Camp down here</b>${cost(camp)} The rooms you hold stay held, but the camp may be attacked (1 in 4).</button></div>`;
  on('[data-cure]', d => { const by = curers[0], n = K.fieldCure(S, by.id, d.cure); G.notes = n == null ? [] : [n ? `${by.name} heals ${S.chars[d.cure].name} for ${n}.` : `${by.name}'s spell fails.`]; render(); });
  on('[data-go]', d => { choose('pressed on to ' + K.ROOMS[+d.go].name.toLowerCase()); S.stats.pressed++; G.notes = []; enter(+d.go); }); bindPack(S);
  app.querySelector('#home').onclick = () => { choose('rested in the keep'); G.notes = sleepAt('keep'); render(); scrollTo(0, 0); };
  app.querySelector('#camp').onclick = () => { choose('camped'); G.notes = []; if (K.nightRoll(S)) { G.camp = true; enter('night'); } else { G.notes = sleepAt('camp'); render(); } };
}
const ENDING = {
  corin: ['The garrison holds the keep', 'Corin reads all eleven names, then has the door to the oath chamber bricked up. By morning there are soldiers on every stair, and no one leaves without a pass. The walls will be held. No one has asked what for.'],
  odile: ['The people make ready to leave', 'Odile closes the book and starts a list of her own: who can walk, who must be carried, how much bread. The carts are out before dawn. Some of the names on her list have a small mark beside them, and she will not say why.'],
  wen: ['The ward-keepers take the keys', 'Wen touches the blank line and does not seem surprised. By evening the lamps burn blue, and people lower their voices when Wen passes. Someone has begun calling you \u201cmy lord\u201d, and Wen has not corrected them.'],
  nobody: ['You keep the key', 'You lock the door and say the room was empty. Corin, Odile and Wen each thank you, and each watches you a little too long. That night you check the ledger again. The blank line is still blank. The ink beside it is wet.'],
};
function endScreen() {
  const S = G.S, won = S.over === 'won', dead = Object.values(S.chars).filter(c => c.dead);
  const report = [`The Last Keep: ${won ? 'reached the ledger' : 'expedition lost'} on day ${S.day}`, won ? `The ledger: ${S.control && S.control !== 'nobody' ? 'told ' + S.chars[S.control].name : 'told no one'}` : `Rooms held: ${S.rooms.filter(r => r.cleared).length} of 8`, `${S.chars.you.race} ${S.chars.you.cls}, ${skillText(S)}. ${scoreLine(S.chars.you) ? `${scoreLine(S.chars.you)} (${G.method === 'order' ? '3d6 in order' : '4d6'}, roll ${G.rolls}). ` : 'Ready-made. '}Supplies ${S.supplies}, wards ${S.wards}, unrest ${S.unrest}${S.mutiny ? ', mutiny' : ''}`,
    `Rounds fought ${S.stats.rounds}, retreats ${S.stats.retreats}`, S.party.map(i => S.chars[i]).map(c => `${c.name} level ${c.level}, ${c.xp} XP`).join('; '), `Dead: ${dead.map(c => c.name).join(', ') || 'none'}`, ...G.choices.map(c => `Day ${c.day}, ${c.hp}% health: ${c.act}`)];
  app.innerHTML = `${scene(S)}<h1 style="margin-top:12px">${won ? ENDING[S.control]?.[0] || 'The ward-stone holds' : 'The keep waits for no one'}</h1>
  <p>${won ? `Day ${S.day}. ${ENDING[S.control]?.[1] || 'Light runs through the walls again, for now.'}${S.mutiny ? ' Not many are left in the keep to hear it: the garrison has already broken.' : ''}` : S.chars.you.dead && !dead.every(c => S.party.includes(c.id)) || dead.length < S.party.length ? 'You died in the cellars. The others carry on without you.' : `Day ${S.day}. Nobody came back up the stairs.`}</p>${meters(S)}
  <div class="two"><section><h2>Your decisions</h2>${G.choices.map(c => `<p><b>Day ${c.day}</b>, ${c.hp}% health: ${esc(c.act)}</p>`).join('') || '<p>You never had to choose.</p>'}</section>
  <section><h2>The cost</h2><p>${dead.length ? 'Dead: ' + dead.map(c => esc(c.name)).join(', ') : 'Everyone lived.'}</p><p>${S.stats.rounds} rounds fought, ${S.stats.retreats} retreats.</p><p>${S.party.map(i => S.chars[i]).map(c => `${esc(c.name)}: ${lvl(c)}, ${c.xp.toLocaleString('en-US')} XP`).join('<br>')}</p>
  <div class="row"><button class="go" id="again">Play again</button><button id="copy">Copy run report</button></div></section></div>`;
  app.querySelector('#again').onclick = wipe;
  app.querySelector('#copy').onclick = async e => { try { await navigator.clipboard.writeText(report.join('\n')); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy was blocked'; } };
}

// ---------- the fight ----------
const C = 48;
let view = null;      // what the board shows while a round plays out
const snap = S => Object.fromEntries(K.units(S).map(u => [u.id, { u, x: u.x, y: u.y, hp: u.hp, dead: u.dead, para: !!u.fx.para }]));
function orderText(S, u) {
  if (u.dead) return 'Dead'; if (u.hp <= 0) return u.bound ? 'Down, bandaged' : 'Down, bleeding'; if (u.fx.para) return `Paralyzed, ${u.fx.para} rounds`;
  const o = G.orders[u.id] || K.defaultOrder(S, u), auto = G.orders[u.id] ? '' : 'Auto: ', t = o.target && K.find(S, o.target), n = t && (t.side === 'foe' ? t.name : first(t));
  if (o.t === 'attack' || o.t === 'shoot') { const p = K.preview(S, u, t, o.t === 'shoot'); return `${auto}${p.weapon} at ${n}, ${p.pct}%${p.shots > 1 ? ' \u00d7' + p.shots : ''}${u.misses ? '. Pressing after a miss' : ''}`; }
  return auto + { move: 'Move, then strike if close', guard: 'Hold and strike', turn: 'Turn undead', bind: `Bind ${n}`, potion: `Potion for ${n}`, cast: `${K.SPELLS[o.spell]?.name}${n ? ' on ' + n : ''}` }[o.t];
}
function boardSvg(S) {
  const F = S.fight, sel = S.chars[G.sel], can = !playing && sel && K.able(sel) && !F.result;
  let s = '';
  for (let y = 0; y < K.H; y++) for (let x = 0; x < K.W; x++) {
    const w = F.map[y][x] === '#', n = (x * 7 + y * 13) % 5;
    s += w ? `<path d="M${x * C} ${y * C}h48v48h-48z" fill="#2a1f33"/><path d="M${x * C + 2} ${y * C + 2}h44v34h-44z" fill="#4b3b57"/><path d="M${x * C + 2} ${y * C + 18}h44M${x * C + (n % 2 ? 16 : 30)} ${y * C + 2}v16" stroke="#2a1f33" stroke-width="2"/>`
      : `<path data-cell="${x},${y}" d="M${x * C + 1} ${y * C + 1}h46v46h-46z" fill="${['#77698a', '#716384', '#7c6f8f', '#74668a', '#6d6080'][n]}"/>`;
  }
  if (can && (!G.mode || G.mode === 'move')) for (const c of K.reach(S, sel)) if (c.d && c.stand && c.d <= sel.mv) s += `<path data-cell="${c.x},${c.y}" d="M${c.x * C + 4} ${c.y * C + 4}h40v40h-40z" fill="#83d3cb" fill-opacity="${c.d <= sel.mv / 2 ? .34 : .12}"/>`;
  if (can) for (const u of K.members(S)) { const o = G.orders[u.id]; if (!o || !K.able(u)) continue; const t = o.t === 'move' ? o : o.target && o.target !== u.id && K.find(S, o.target); if (t && !t.dead) s += `<path d="M${u.x * C + 24} ${u.y * C + 24}L${t.x * C + 24} ${t.y * C + 24}" stroke="${COAT[u.id] || '#e0cfb8'}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" pointer-events="none"/>`; }
  const V = view || snap(S);
  for (const id in V) { const v = V[id], u = v.u; if (v.dead) continue;
    const foe = u.side === 'foe', down = v.hp <= 0; let tag = '';
    if (can && foe && !['move', 'cure', 'prot', 'bind', 'potion'].includes(G.mode)) { const p = K.preview(S, sel, u, !!sel.ranged && sel.ammo > 0 && !K.engaged(S, sel) && G.mode !== 'attack'); tag = `<text y="-22" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" stroke="#17101c" stroke-width="3" paint-order="stroke">${G.mode === 'missile' ? 'hits' : G.mode === 'burning' ? 'save' : G.mode === 'sleep' ? (u.undead ? 'immune' : 'sleep') : v.para ? '100%' : p.pct + '%'}</text>`; }
    s += `<g class="tok" id="tok-${id}" data-unit="${id}" role="button" tabindex="0" aria-label="${esc(u.name)}, ${down ? 'down' : foe ? 'enemy' : v.hp + ' hit points'}" style="transform:translate(${v.x * C + 24}px,${v.y * C + 26}px)">
    <ellipse class="ring" cy="15" rx="17" ry="6" fill="#0006" stroke="${id === G.sel && can ? '#fff' : foe ? '#ff7357' : '#83d3cb'}" stroke-width="${id === G.sel && can ? 3 : 1.5}"/>
    <g ${down ? 'transform="rotate(90) translate(2 0)" opacity=".75"' : v.para ? 'opacity=".55"' : ''}>${sprite(u)}</g>
    <path d="M-14 20h28" stroke="#17101c" stroke-width="4"/><path d="M-14 20h${28 * Math.max(0, v.hp) / u.maxhp}" stroke="${foe ? '#ff7357' : '#83d3cb'}" stroke-width="4"/>${tag}</g>`; }
  return s;
}
function actions(S, u) {
  if (!u || !K.able(u)) return '<p class="dim">Pick someone who can act.</p>';
  const b = (m, label, dis) => `<button data-mode="${m}" aria-pressed="${G.mode === m}" ${dis ? 'disabled' : ''}>${label}</button>`;
  const near = K.engaged(S, u), sp = [...new Set(u.spells)];
  return b('attack', 'Melee') + (u.ranged ? b('shoot', `Shoot (${u.ammo})`, near || !u.ammo) : '') + b('move', 'Move') + b('guard', 'Hold')
    + sp.map(k => b(k, K.SPELLS[k].name + (u.spells.filter(x => x === k).length > 1 ? ` \u00d7${u.spells.filter(x => x === k).length}` : ''))).join('')
    + (S.potions ? b('potion', `Potion (${S.potions})`) : '') + (u.cls === 'cleric' ? b('turn', 'Turn undead', S.fight.turned.includes(u.id) || !S.fight.foes.some(f => f.undead && !f.dead)) : '')
    + (K.members(S).some(m => m.hp <= 0 && !m.bound) ? b('bind', 'Bind wounds') : '');
}
const HINT = { attack: 'Tap an enemy. Your weapon is chosen for the best damage.', shoot: 'Tap an enemy. Shots into a melee can hit anyone in it.', move: 'Tap a square. Within the brighter squares you can still strike. Walking away from an enemy more than a third of your move draws a free swing.', missile: 'Tap an enemy. Never misses, but the spell is lost if you are hit first.', burning: 'Tap an enemy. You must be able to reach it.', cure: 'Tap an ally you can reach.', prot: 'Tap an ally you can reach.', bind: 'Tap a fallen ally you can reach.', potion: 'Tap yourself or an ally you can reach.', sleep: 'Tap an enemy. The nearest living foes fall asleep with it. The dead are immune.' };
function fightScreen() {
  const S = G.S, F = S.fight, u = S.chars[G.sel], done = F.result && !playing;
  app.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:8px"><h2>${esc(F.name)}</h2><span class="dim">Day ${S.day}</span></div>
  <div class="two"><section><svg id="board" viewBox="0 0 ${K.W * C} ${K.H * C}" aria-label="Battle grid">${boardSvg(S)}</svg>
  <div class="heroes">${K.members(S).map(c => `<button data-hero="${c.id}" aria-pressed="${c.id === G.sel}" ${playing || F.result ? 'disabled' : ''}><b>${esc(first(c))}</b> <span id="hp-${c.id}">${hpText(c)}</span><span id="bar-${c.id}">${hpBar(c)}</span><small>${esc(orderText(S, c))}</small></button>`).join('')}</div></section>
  <section>${done ? '' : `<div class="row" id="acts">${playing ? '' : actions(S, u)}</div><p class="dim" id="hint">${playing ? 'The round plays out in initiative order.' : HINT[G.mode] || 'Tap an enemy to attack or a square to move. Allies next to the same enemy help each other hit, and each miss makes your next attack likelier to land. Attack orders stand until the target falls, and anyone without orders fights on their own. Fight on keeps going until someone is in trouble. If you retreat from the dead, they all rise again.'}</p>`}
  <div class="row" style="margin:10px 0">${done ? '<button class="go" id="leave">Continue</button>' : playing ? `<button id="skip">Skip ahead</button>${running ? '<button id="stop">Stop after this round</button>' : ''}` : `<button class="go" id="fight">Fight round ${F.round}</button><button id="on" title="Keeps fighting until someone falls, is paralyzed or drops to half health">Fight on</button><button id="flee" title="The dead rise again if you leave the room">Retreat</button>${Object.keys(G.orders).length ? '<button id="clear">Clear orders</button>' : ''}`}</div>
  <div id="log" aria-live="polite" tabindex="0" aria-label="Combat log">${G.log.map(logLine).join('')}</div></section></div>`;
  const log = app.querySelector('#log'); log.scrollTop = log.scrollHeight;
  on('[data-hero]', d => { if (G.mode === 'potion' || ['cure', 'prot', 'bind'].includes(G.mode) && d.hero !== G.sel) return pickUnit(d.hero); G.sel = d.hero; G.mode = null; render(); });
  on('[data-mode]', d => { const m = d.mode; if (['guard', 'turn'].includes(m)) return order({ t: m }); if (K.SPELLS[m]?.target === 'none') return order({ t: 'cast', spell: m }); G.mode = G.mode === m ? null : m; render(); });
  const board = app.querySelector('#board'), hit = e => { const t = e.target.closest('[data-unit]'), c = e.target.closest('[data-cell]'); if (playing || F.result) return; if (t) pickUnit(t.dataset.unit); else if (c) pickCell(...c.dataset.cell.split(',').map(Number)); };
  board.onclick = hit; board.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(e); } };
  const btn = (id, fn) => { const e = app.querySelector(id); if (e) e.onclick = fn; };
  btn('#fight', () => play(() => K.resolveRound(S, G.orders)));
  btn('#on', fightOn); btn('#stop', e => { running = false; e.target.disabled = true; });
  btn('#flee', () => play(() => K.retreat(S)));
  btn('#clear', () => { G.orders = {}; render(); });
  btn('#skip', () => { skip = true; });
  btn('#leave', leave);
}
const logLine = l => l.r ? `<p class="r">${esc(l.text)}</p>` : `<p>${esc(l.text)}${l.roll ? `<small>${esc(l.roll)}</small>` : ''}</p>`;
function order(o) {
  G.orders[G.sel] = o; G.mode = null;
  const next = K.members(G.S).find(m => K.able(m) && !G.orders[m.id]); if (next) G.sel = next.id;
  render();
}
function pickUnit(id) {
  const S = G.S, t = K.find(S, id), u = S.chars[G.sel], m = G.mode;
  if (t.side === 'party') {
    if (m === 'cure' || m === 'prot') return order({ t: 'cast', spell: m, target: id });
    if (m === 'potion') return order({ t: 'potion', target: id });
    if (m === 'bind' && t.hp <= 0) return order({ t: 'bind', target: id });
    G.sel = id; G.mode = null; return render();
  }
  if (!u || !K.able(u) || ['cure', 'prot', 'bind', 'move', 'potion'].includes(m)) return;
  if (m === 'missile' || m === 'burning' || m === 'sleep') return order({ t: 'cast', spell: m, target: id });
  const ranged = m !== 'attack' && u.ranged && u.ammo > 0 && !K.engaged(S, u);
  order({ t: ranged ? 'shoot' : 'attack', target: id });
}
function pickCell(x, y) {
  const S = G.S, u = S.chars[G.sel], there = K.units(S).find(o => o.x === x && o.y === y);
  if (there) return pickUnit(there.id);        /* small creatures: the whole square counts */
  if (!u || !K.able(u) || (G.mode && G.mode !== 'move')) return;
  if (K.reach(S, u).some(c => c.x === x && c.y === y && c.d && c.stand && c.d <= u.mv)) order({ t: 'move', x, y });
}
let lastSkip = false;
const sleep = ms => new Promise(r => setTimeout(r, skip ? 0 : calm ? ms / 3 : running ? ms * .6 : ms));
function pop(id, text, color) {
  if (skip) return; const v = view[id], b = app.querySelector('#board'); if (!v || !b) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('transform', `translate(${v.x * C + 24} ${v.y * C + 6})`);
  g.innerHTML = `<text class="pop" fill="${color}">${esc(text)}</text>`; b.append(g); setTimeout(() => g.remove(), 800);
}
// Attack orders stand until the target is gone or the order no longer makes sense.
const standing = (S, orders) => Object.fromEntries(Object.entries(orders).filter(([id, o]) => {
  const u = S.chars[id], t = o.target && K.find(S, o.target);
  return ['attack', 'shoot'].includes(o.t) && K.able(u) && t && !t.dead && (o.t === 'attack' || (u.ammo > 0 && !K.engaged(S, u)));
}));
// Fights round after round, and hands control back as soon as someone is in trouble.
let running = false;
async function fightOn() {
  const S = G.S, mine = G, state = () => Object.fromEntries(K.members(S).map(c => [c.id, [c.hp <= c.maxhp / 2, c.hp <= 0, !!c.fx.para]]));
  running = true; let fast = false;
  while (running && G === mine && !S.fight.result) {
    const was = state(); skip = fast; await play(() => K.resolveRound(S, G.orders)); fast = lastSkip;
    if (G !== mine) break;
    const now = state(), who = K.members(S).find(c => now[c.id].some((v, i) => v && !was[c.id]?.[i]));
    if (who && !S.fight.result) { G.log.push({ text: `Stopped: ${who.hp <= 0 ? `${who.name} is down` : who.fx.para ? `${who.name} is paralyzed` : `${who.name} is badly hurt`}.` }); G.sel = K.able(who) ? who.id : G.sel; break; }
  }
  running = false; if (G === mine) render();
}
async function play(act) {
  const S = G.S; if (playing) return; playing = true; if (!running) skip = false; view = snap(S); const mine = G;
  const ev = act(); G.orders = standing(S, G.orders); G.mode = null;
  if (!K.members(S).some(m => m.id === G.sel && K.able(m))) G.sel = K.members(S).find(K.able)?.id;
  const before = G.log.length; for (const e of ev) if (e.text) G.log.push({ r: e.t === 'round' ? 1 : 0, text: e.text, roll: e.roll });
  if (G.log.length > 160) G.log.splice(0, G.log.length - 160);
  save();                                   // the outcome is stored before it is shown
  fightScreen();
  const log = app.querySelector('#log'); for (let i = 0; i < Math.min(log.children.length, ev.filter(e => e.text).length); ) { log.lastElementChild.remove(); i++; }
  for (const e of ev) {
    if (G !== mine) break;
    if (e.text) { log.insertAdjacentHTML('beforeend', logLine({ r: e.t === 'round', text: e.text, roll: e.roll })); log.scrollTop = log.scrollHeight; }
    const v = view[e.to || e.id], tok = id => app.querySelector('#tok-' + id);
    if (e.t === 'move') { for (const [x, y] of e.path) { view[e.id].x = x; view[e.id].y = y; const t = tok(e.id); if (t) t.style.transform = `translate(${x * C + 24}px,${y * C + 26}px)`; await sleep(70); } continue; }
    let redraw = true;
    if (e.t === 'attack') { const a = tok(e.id), s = view[e.id], dx = Math.sign(v.x - s.x) * 10, dy = Math.sign(v.y - s.y) * 10;
      if (a && !skip) { a.style.transform = `translate(${s.x * C + 24 + dx}px,${s.y * C + 26 + dy}px)`; await sleep(e.hit ? 110 : 60); }
      if (e.hit) v.hp = e.hp; pop(e.to, e.hit ? '\u2212' + e.dmg : 'miss', e.hit ? '#ff9a80' : '#f3ead9'); }
    else if (e.t === 'cast') { if (v && e.hp != null) v.hp = e.hp; (e.ids || []).forEach(i => { view[i].dead = true; }); (e.asleep || []).forEach(i => { view[i].para = true; }); if (view[e.id]) pop(e.to || e.id, { cure: 'healed', turn: e.ids ? 'turned' : 'fails', bind: 'bound' }[e.spell] || K.SPELLS[e.spell]?.name || '', '#83d3cb'); }
    else if (e.t === 'burn' || e.t === 'bleed') { v.hp = e.hp; pop(e.id, '' + e.hp, '#ff9a80'); }
    else if (e.t === 'die') v.dead = true; else if (e.t === 'para') { v.para = true; pop(e.id, 'paralyzed', '#ff9a80'); } else if (e.t === 'fizzle') pop(e.id, 'spell lost', '#ff9a80'); else redraw = false;
    if (redraw && !skip) { const b = app.querySelector('#board'), pops = [...b.querySelectorAll('.pop')].map(p => p.parentNode); b.innerHTML = boardSvg(S); b.append(...pops);
      const c = v && v.u.side === 'party' && v.u; if (c) { const now = { ...c, hp: v.hp, dead: v.dead }, h = app.querySelector('#hp-' + c.id), r = app.querySelector('#bar-' + c.id); if (h) { h.textContent = hpText(now); r.innerHTML = hpBar(now); } } }
    if (e.text) await sleep(e.t === 'round' ? 150 : e.t === 'attack' && !e.hit ? 150 : 380);
  }
  lastSkip = skip; playing = false; skip = false; view = null; if (G === mine && !running) render();
}
const found = K.ROOMS.flatMap(r => [r.won, r.supplies && `Supplies +${r.supplies}.`, r.wards && `Wards +${r.wards}.`]).filter(Boolean);
function leave() {
  const S = G.S, r = S.fight.result, undead = S.fight.foes[0].undead; K.endFight(S); G.levels = [];
  if (S.over) { G.camp = false; render(); return scrollTo(0, 0); }
  G.notes = r === 'won' && !G.camp ? G.log.slice(-8).filter(l => found.includes(l.text)).map(l => l.text) : [];
  if (G.camp) { G.camp = false; if (r === 'won') G.notes = ['The camp held.', ...sleepAt('camp')]; else G.notes = ['You fled the camp. No one has rested.']; }
  else if (r === 'fled') G.notes = [undead ? 'You got out. Behind you, the bones are already pulling themselves together: the room is full again.' : 'You got out. Those you killed stay dead.'];
  render(); scrollTo(0, 0);
}
addEventListener('keydown', e => {
  if (!G?.S.fight || playing || G.S.fight.result || /INPUT|SELECT/.test(e.target.tagName)) return;
  const m = K.members(G.S)[+e.key - 1]; if (m) { G.sel = m.id; G.mode = null; render(); } else if (e.key === 'Escape' && G.mode) { G.mode = null; render(); }
});
const boot = d => { let s = d && d.S ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch {} G = s && s.S && s.S.v === 1 ? s : null; if (G) K.migrate(G.S);
  if (!G) { draft = d?.draft || null; if (!draft) try { draft = JSON.parse(localStorage.getItem(KEY + '-draft')); } catch {} }
  render(); };
window.claude?.hot?.snapshot(() => G || { draft });
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
