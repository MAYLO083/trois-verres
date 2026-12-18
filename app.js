/* Trois Verres — la roulette de soirée
   Tout le jeu tient dans ce fichier : cartes, règles, sauvegarde et affichage. */
{
'use strict';

/* ================= Outils ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sgn = n => (n < 0 ? '−' + -n : '+' + n);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const initial = n => ([...String(n).trim()][0] || '?').toUpperCase();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const KEY = 'trois-verres:v1';
const DEF = { target: 15, alc: 5, eau: 1, intensity: 50, deck: 'normal', sound: true };
const NEUTRAL_SHARE = { off: 0, calm: 0.5, normal: 0.3, chaos: 0.1 };
const CAT = { neutre: 'Neutre', bonus: 'Bonus', malus: 'Malus', chaos: 'Chaos' };
const POS = ['Gauche', 'Milieu', 'Droite'];
const DRINK = { alc: 'Alcool', eau: 'Eau' };

/* ================= Les cartes =================
   cat    : neutre | bonus | malus | chaos
   pts    : (boisson, estLaCible, base) => points du joueur ce tour
   target : random | leader (le moins de points) | trailer (le plus de points)
   post   : mirror (points échangés) | share (points partagés)
   rule   : règle à jouer en vrai, sans calcul automatique
   swap   : inverse l'ordre de choix ce tour
   {cible} {premier} {second} sont remplacés par les prénoms. */
const CARDS = [
  { id: 'calme', cat: 'neutre', g: '—', name: 'Calme plat', text: 'Aucun effet ce tour. Que le meilleur gagne.' },
  { id: 'maison', cat: 'neutre', g: '♣︎', name: 'Règles de la maison', text: 'Tour classique, rien ne change.' },
  { id: 'jeux', cat: 'neutre', g: '◆', name: 'Faites vos jeux', text: 'Rien de spécial… les verres parleront d\'eux-mêmes.' },
  { id: 'pause', cat: 'neutre', g: '○', name: 'Pause syndicale', text: 'Carte blanche : on respire et on joue normalement.' },

  { id: 'benite', cat: 'bonus', g: '0', name: 'Eau bénite', text: 'L\'eau ne rapporte aucun point ce tour.', pts: (d, t, B) => (d === 'eau' ? 0 : B.alc) },
  { id: 'bouclier', cat: 'bonus', g: '◈', name: 'Bouclier', target: 'random', text: '{cible} est intouchable : aucun point ce tour, quel que soit son verre.', pts: (d, t, B) => (t ? 0 : B[d]) },
  { id: 'remontada', cat: 'bonus', g: '↑', name: 'Remontada', target: 'trailer', text: 'Coup de pouce pour {cible} : si son verre est de l\'eau, son score baisse de 3 points.', desc: 'Le joueur le plus proche de perdre retire 3 points s\'il tombe sur l\'eau.', pts: (d, t, B) => (t && d === 'eau' ? -3 : B[d]) },
  { id: 'jouvence', cat: 'bonus', g: '∿', name: 'Fontaine de jouvence', text: 'L\'eau fait perdre 1 point au lieu d\'en rapporter.', pts: (d, t, B) => (d === 'eau' ? -1 : B.alc) },
  { id: 'demi', cat: 'bonus', g: '½', name: 'Demi-dose', text: 'L\'alcool ne rapporte que la moitié de ses points.', pts: (d, t, B) => (d === 'alc' ? Math.ceil(B.alc / 2) : B.eau) },
  { id: 'joker', cat: 'bonus', g: '★︎', name: 'Joker', target: 'random', rule: true, text: 'Une fois les verres choisis, {cible} peut échanger le sien contre le verre restant.' },

  { id: 'double', cat: 'malus', g: '×2', name: 'Double peine', text: 'L\'alcool compte double ce tour.', pts: (d, t, B) => (d === 'alc' ? B.alc * 2 : B.eau) },
  { id: 'goutte', cat: 'malus', g: '+1', name: 'Goutte de trop', text: 'L\'eau rapporte 1 point de plus que d\'habitude.', pts: (d, t, B) => (d === 'eau' ? B.eau + 1 : B.alc) },
  { id: 'viseur', cat: 'malus', g: '◎', name: 'Dans le viseur', target: 'leader', text: '{cible} est en tête : ses points comptent double ce tour.', desc: 'Le joueur en tête (le moins de points) prend ses points en double.', pts: (d, t, B) => (t ? B[d] * 2 : B[d]) },
  { id: 'toutourien', cat: 'malus', g: '!', name: 'Tout ou rien', text: 'L\'eau ne rapporte rien, mais l\'alcool rapporte 3 points de plus.', pts: (d, t, B) => (d === 'eau' ? 0 : B.alc + 3) },
  { id: 'pitie', cat: 'malus', g: '→', name: 'Sans pitié', rule: true, text: '{premier} choisit le verre de {second}, puis garde un des deux restants.', desc: 'Le premier joueur choisit le verre de son adversaire, puis garde un des deux restants.' },
  { id: 'main', cat: 'malus', g: '✕', name: 'Main gauche', rule: true, text: 'Interdit de boire avec sa main habituelle. Tricherie repérée : +2 avec le bouton + du joueur.' },

  { id: 'miroir', cat: 'chaos', g: '⇄', name: 'Miroir', post: 'mirror', text: 'Chacun donne ses points du tour à l\'adversaire.' },
  { id: 'envers', cat: 'chaos', g: '↻', name: 'Monde à l\'envers', text: 'L\'eau et l\'alcool échangent leurs points ce tour !', pts: (d, t, B) => (d === 'eau' ? B.alc : B.eau) },
  { id: 'partage', cat: 'chaos', g: '∞', name: 'Partage', post: 'share', text: 'Les points du tour sont additionnés puis partagés équitablement.' },
  { id: 'aveugle', cat: 'chaos', g: '◐', name: 'À l\'aveugle', rule: true, text: 'Les joueurs choisissent les yeux fermés, le maître du jeu leur tend les verres.' },
  { id: 'inverse', cat: 'chaos', g: '⇅', name: 'Ordre inversé', swap: true, text: 'Surprise : c\'est {premier} qui choisit en premier ce tour.', desc: 'L\'ordre de choix est inversé ce tour.' },
];
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));

/* ================= État et sauvegarde ================= */
const MAX_PLAYERS = 10, MIN_MULTI = 3;
const fresh = (d = {}) => ({
  settings: { ...DEF, ...(d.settings || {}) }, roster: d.roster || {}, game: d.game || null,
  mode: d.mode === 'multi' ? 'multi' : 'duel',   // mode choisi sur l'accueil
  names: d.names || ['', ''],                     // prénoms du mode duel
  multi: d.multi && d.multi.length ? d.multi : ['', '', ''], // prénoms du mode à plusieurs
});
function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) return fresh(d); } catch (e) { /* stockage indisponible */ } return fresh(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ } }

let S = load();
const ui = { sheet: null, prev: null, prevRound: 0, busy: false };

/* ================= Sons (synthétisés, aucun fichier) ================= */
let AC = null;
function actx() {
  if (!S.settings.sound) return null;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; }
}
function tone(f, dur, type = 'sine', vol = 0.15, at = 0, to = 0) {
  const a = actx(); if (!a) return;
  const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(dur, vol, freq, at = 0) {
  const a = actx(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at;
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur);
}
const SFX = {
  tap: () => tone(720, 0.05, 'triangle', 0.05),
  flip: () => { hiss(0.22, 0.2, 3000); tone(440, 0.2, 'triangle', 0.07, 0.1, 880); },
  pour: () => { hiss(1, 0.05, 1100); for (let i = 0; i < 9; i++) tone(320 + Math.random() * 500, 0.07, 'sine', 0.06, i * 0.1 + Math.random() * 0.04, 250 + Math.random() * 900); },
  eau: () => { tone(1046, 0.12, 'sine', 0.1); tone(1568, 0.16, 'sine', 0.06, 0.06); },
  alc: () => tone(196, 0.24, 'triangle', 0.13, 0, 140),
  score: () => { tone(784, 0.09, 'triangle', 0.1); tone(1175, 0.18, 'triangle', 0.1, 0.08); },
  lose: () => [392, 370, 349, 311].forEach((f, i) => tone(f, i === 3 ? 0.75 : 0.3, 'sawtooth', 0.06, i * 0.3, i === 3 ? 233 : 0)),
};
const sfx = k => { try { SFX[k]?.(); } catch (e) { /* audio refusé */ } };
const buzz = ms => { try { navigator.vibrate?.(ms); } catch (e) { /* pas de vibration */ } };

/* ================= Écran toujours allumé pendant la partie ================= */
let lock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; }
}
function releaseWake() { try { lock?.release(); } catch (e) { /* rien */ } lock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.game) keepAwake(); });

/* ================= Dessins ================= */
const GLASS_RIM = 'M8 5 L52 5 L47.2 73 Q46.8 77 43 77 L17 77 Q13.2 77 12.8 73 Z';
function glass(d, mode = '', delay = 0) {
  const bubbles = d === 'alc' ? [[22, 0], [31, 0.9], [39, 1.7]].map(([x, bd]) => `<circle class="bub" cx="${x}" cy="70" r="1.7" style="--bd:${bd}s"/>`).join('') : '';
  return `<svg class="glass ${d} ${mode}" viewBox="0 0 60 80" aria-hidden="true" style="--dl:${delay}s">
    <path class="body" d="${GLASS_RIM}"/>
    <g clip-path="url(#gclip)"><g class="lq">
      <rect x="0" y="22" width="60" height="60" fill="url(#g-${d})"/>
      <path class="wave" d="M-60 22 q7.5 -3.5 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 V30 H-60 Z" fill="url(#g-${d})"/>
      ${bubbles}
    </g></g>
    <path class="rim" d="${GLASS_RIM}"/>
    <path class="shine" d="M16.5 12 L19.5 66"/>
  </svg>`;
}
/* Jeton de casino : une couleur par place (rouge et noir en duel) */
function chip(i, sz = '') {
  const p = S.game.players[i];
  return `<span class="chip k${i % 10} ${sz}">${esc(initial(p.name))}</span>`;
}
const nm = i => `<b>${esc(S.game.players[i].name)}</b>`;
/* Chaque tour oppose deux joueurs : r.duo[case] = numéro du joueur. En duel, duo = [0, 1]. */
const duoOf = r => (r && r.duo) || [0, 1];
function cardText(c, r) {
  const D = duoOf(r);
  return c.text
    .replace('{cible}', r && r.target != null ? nm(D[r.target]) : 'un joueur')
    .replace('{premier}', r ? nm(D[r.first]) : 'le premier joueur')
    .replace('{second}', r ? nm(D[1 - r.first]) : 'son adversaire');
}
const catalogText = c => c.desc || cap(c.text.replace('{cible}', 'un joueur tiré au sort'));
const twoChips = (a, e) => `<span class="a">Alcool ${sgn(a)}</span><span class="e">Eau ${sgn(e)}</span>`;
function effectChips(c, r) {
  const B = { alc: S.settings.alc, eau: S.settings.eau }, f = (d, t) => (c.pts ? c.pts(d, t, B) : B[d]);
  if (c.post === 'mirror') return '<span>Points échangés</span>';
  if (c.post === 'share') return '<span>Points partagés</span>';
  if (c.rule || c.swap) return '<span>Règle du tour</span>' + twoChips(B.alc, B.eau);
  if (c.target && r && r.target != null) return `<span class="w">Pour ${esc(S.game.players[duoOf(r)[r.target]].name)} :</span>${twoChips(f('alc', true), f('eau', true))}`;
  return twoChips(f('alc', false), f('eau', false));
}
function cardFace(c, r) {
  return `<div class="cface ${c.cat}">
    <span class="corner tl">${c.g}</span><span class="corner br">${c.g}</span>
    <span class="tag">${CAT[c.cat]}</span>
    <div class="gly">${c.g}</div>
    <h3>${c.name}</h3>
    <p>${cardText(c, r)}</p>
    <div class="fx">${effectChips(c, r)}</div>
  </div>`;
}
function miniCard(r) {
  const c = CARD[r.card]; if (!c) return '';
  return `<button type="button" class="mini ${c.cat}" data-act="card" aria-label="Revoir la carte ${esc(c.name)}">
    <span class="g">${c.g}</span><span><b>${c.name}</b><small>${cardText(c, r)}</small></span></button>`;
}

/* ================= Règles du tour ================= */
function newRound() {
  const g = S.game, st = S.settings;
  const nAlc = Math.random() * 100 < st.intensity ? 2 : 1;
  const comp = shuffle(nAlc === 2 ? ['alc', 'alc', 'eau'] : ['alc', 'eau', 'eau']);
  const multi = g.mode === 'multi';
  const duo = multi ? (g.next || pickDuo()) : [0, 1];
  const card = st.deck === 'off' ? null : drawCard();
  const target = card && card.target ? pickTarget(card.target, duo) : null;
  const base = multi ? rnd(2) : g.first;
  const first = card && card.swap ? 1 - base : base;
  g.r = { duo, card: card ? card.id : null, target, comp, first, picks: [null, null], adj: [0, 0] };
  if (card) g.last = card.id;
}
/* Mode à plusieurs : on fait jouer en priorité ceux qui ont le moins joué,
   en évitant le même duel deux fois de suite. */
const sameDuo = (a, b) => !!(a && b && b.length === 2 && a.includes(b[0]) && a.includes(b[1]));
function pickDuo() {
  const g = S.game, n = g.players.length, plays = Array(n).fill(0);
  g.log.forEach(l => duoOf(l).forEach(i => { plays[i]++; }));
  const last = g.log.length ? duoOf(g.log[g.log.length - 1]) : [];
  const order = shuffle([...Array(n).keys()]).sort((a, b) => plays[a] - plays[b] || last.includes(a) - last.includes(b));
  const duo = [order[0], order[1]];
  return sameDuo(duo, last) && n > 2 ? [order[0], order[2]] : duo;
}
function duelsPlayed(i) { return S.game.log.filter(l => duoOf(l).includes(i)).length; }
function drawCard() {
  const neutral = Math.random() < NEUTRAL_SHARE[S.settings.deck];
  const pool = CARDS.filter(c => (c.cat === 'neutre') === neutral && c.id !== S.game.last);
  return pool[rnd(pool.length)];
}
function pickTarget(kind, duo) {
  const [a, b] = duo.map(i => S.game.players[i].score);
  if (kind === 'random' || a === b) return rnd(2);
  if (kind === 'leader') return a < b ? 0 : 1;
  return a > b ? 0 : 1;
}
const drinkOf = (r, i) => (r.picks[i] == null ? null : r.comp[r.picks[i]]);
function basePts(r, i) {
  const d = drinkOf(r, i); if (!d) return null;
  const B = { alc: S.settings.alc, eau: S.settings.eau }, c = CARD[r.card];
  return c && c.pts ? c.pts(d, r.target === i, B) : B[d];
}
function roundPts(r) {
  let p = [0, 1].map(i => basePts(r, i));
  const c = CARD[r.card];
  if (c && c.post) {
    if (p.includes(null)) return [null, null];
    if (c.post === 'mirror') p = [p[1], p[0]];
    else { const h = Math.ceil((p[0] + p[1]) / 2); p = [h, h]; }
  }
  return p.map((v, i) => (v == null ? null : v + r.adj[i]));
}

/* ================= Déroulé de la partie ================= */
/* first : en duel, qui choisit en premier ; à plusieurs, qui joue le premier duel */
function startGame(names, mode = 'duel', first = null) {
  const multi = mode === 'multi';
  S.game = { mode, players: names.map(n => ({ name: n, score: 0 })), round: 1, first: multi ? 0 : first ?? rnd(2), phase: 'draw', r: null, log: [], undo: [], last: null, loser: null, next: null };
  if (multi) { let nx = pickDuo(); if (first != null && !nx.includes(first)) nx = [first, nx[0]]; S.game.next = nx; }
  names.forEach(n => { const p = S.roster[n] || (S.roster[n] = { losses: 0, games: 0 }); p.games++; p.t = Date.now(); });
  save(); ui.prev = null; ui.sheet = null;
  renderSheet(); show('game'); renderGame(); keepAwake();
}
function rematch() {
  const g = S.game, first = g.loser && g.loser.length === 1 ? g.loser[0] : rnd(g.players.length);
  startGame(g.players.map(p => p.name), g.mode || 'duel', first);
  toast(`${g.players[first].name} ouvre la revanche.`);
}
function pushUndo() {
  const g = S.game, { undo, ...rest } = g;
  undo.push(JSON.stringify({ g: rest, roster: S.roster }));
  if (undo.length > 30) undo.shift();
}
function undo() {
  const g = S.game; if (!g || !g.undo.length) return;
  const s = JSON.parse(g.undo.pop());
  S.game = { ...s.g, undo: g.undo }; S.roster = s.roster;
  save(); ui.sheet = null; ui.prev = null; ui.busy = false;
  renderSheet(); renderGame(); sfx('tap');
  toast(`Tour ${S.game.round} rétabli : corrige les verres puis valide.`);
}
function validate() {
  const g = S.game, r = g.r;
  if (ui.busy || !r) return;
  const pts = roundPts(r); if (pts.includes(null)) return;
  pushUndo();
  const duo = duoOf(r), before = g.players.map(p => p.score), drinks = [0, 1].map(s => drinkOf(r, s));
  duo.forEach((pi, s) => { g.players[pi].score = Math.max(0, g.players[pi].score + pts[s]); });
  g.log.push({ n: g.round, duo, card: r.card, target: r.target, comp: r.comp, first: r.first, drinks, pts, totals: duo.map(pi => g.players[pi].score) });
  const T = S.settings.target, sc = g.players.map(p => p.score), out = sc.map((v, i) => (v >= T ? i : -1)).filter(i => i >= 0);
  g.r = null; g.first = 1 - g.first; g.round++;
  if (out.length) {
    const top = Math.max(...out.map(i => sc[i]));
    g.loser = out.filter(i => sc[i] === top); // le plus haut score perd ; égalité : défaite partagée
    g.phase = 'over';
    g.loser.forEach(i => { const n = g.players[i].name; (S.roster[n] || (S.roster[n] = { losses: 0, games: 1 })).losses++; });
  } else {
    g.phase = 'draw';
    if (g.mode === 'multi') g.next = pickDuo();
  }
  save();
  sfx('score'); buzz(30);
  renderTop(); renderStage(); renderCTA();
  animateScores(before, duo.map((i, s) => ({ i, pts: pts[s], drink: drinks[s] })));
  if (g.phase === 'over') { ui.busy = true; setTimeout(() => { ui.busy = false; renderOver(); sfx('lose'); buzz([80, 60, 120]); }, 1100); }
}

/* ================= Affichage ================= */
function show(which) { $('#setup').hidden = which !== 'setup'; $('#game').hidden = which !== 'game'; window.scrollTo(0, 0); }

function renderGame() {
  const g = S.game;
  /* parties sauvegardées par la version précédente (duel uniquement) */
  if (!g.mode) g.mode = 'duel';
  if (g.r && !g.r.duo) g.r.duo = [0, 1];
  g.log.forEach(l => { if (!l.duo) l.duo = [0, 1]; });
  if (g.mode === 'multi' && g.phase === 'draw' && !g.next) g.next = pickDuo();
  if (['card', 'prep', 'result'].includes(g.phase) && !g.r) g.phase = 'draw';
  if (g.phase === 'card' && !CARD[g.r.card]) g.phase = 'prep';
  renderTop(); renderBoard(); renderStage(); renderCTA(); renderOver();
}
function renderTop() {
  const g = S.game, idx = { draw: 0, card: 0, prep: 1, result: 2, over: 3 }[g.phase];
  $('#roundLbl').textContent = g.phase === 'over' ? 'Fin de partie' : `Tour ${g.round}`;
  $('#steps').innerHTML = ['Carte', 'Verres', 'Résultat'].map((t, i) => `<span class="${i < idx ? 'done' : i === idx ? 'on' : ''}">${t}</span>`).join('');
  $('#undoBtn').disabled = !g.undo.length;
}
/* scores : valeurs à afficher (animation) ; hl : joueurs à mettre en avant */
function renderBoard(scores, hl) {
  const g = S.game, T = S.settings.target, r = g.r, multi = g.mode === 'multi', board = $('#board');
  const showFirst = r && g.phase !== 'draw', firstP = r ? duoOf(r)[r.first] : -1;
  const duo = hl || (r ? duoOf(r) : g.phase === 'draw' ? g.next : null);
  const n = g.players.length;
  board.className = `board ${multi ? 'multi' : ''} ${multi && duo ? 'has-duo' : ''}`;
  board.style.setProperty('--cols', n <= 5 ? n : Math.ceil(n / 2));
  board.innerHTML = g.players.map((p, i) => {
    const s = scores ? scores[i] : p.score, danger = s < T && s >= T - S.settings.alc, w = Math.min(100, (s / T) * 100);
    if (multi) {
      return `<div class="pb t ${duo && duo.includes(i) ? 'on' : ''} ${danger ? 'danger' : ''}" data-i="${i}">
        <div class="t-h">${chip(i, 'xs')}<b class="num">${s}</b></div>
        <span class="pn">${esc(p.name)}</span>
        <div class="bar"><i style="width:${w}%"></i></div>
      </div>`;
    }
    return `<div class="pb ${i ? 'noir' : 'rouge'} ${danger ? 'danger' : ''}" data-i="${i}">
      <div class="pb-h">${chip(i, 'sm')}<span class="pn">${esc(p.name)}</span>${showFirst && firstP === i ? '<span class="first">1<sup>er</sup></span>' : ''}</div>
      <div class="pb-s"><b class="num">${s}</b><small>/ ${T}</small></div>
      <div class="bar"><i style="width:${w}%"></i></div>
    </div>`;
  }).join('');
}
function countUp(el, a, b) {
  if (reduce || a === b) { el.textContent = b; return; }
  const t0 = performance.now(), D = 750;
  const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3; el.textContent = Math.round(a + (b - a) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/* hits : [{ i: joueur, pts, drink }] pour les deux joueurs du tour */
function animateScores(before, hits) {
  renderBoard(before, hits.map(h => h.i));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    hits.forEach(({ i, pts, drink }) => {
      const el = $(`.pb[data-i="${i}"]`), p = S.game.players[i]; if (!el) return;
      el.querySelector('.bar i').style.width = Math.min(100, (p.score / S.settings.target) * 100) + '%';
      countUp(el.querySelector('.num'), before[i], p.score);
      const f = document.createElement('span');
      f.className = `float ${drink}`; f.textContent = sgn(pts);
      el.appendChild(f); el.classList.add('hit');
    });
    setTimeout(() => { if (S.game) renderBoard(); }, 1350);
  }));
}

function renderStage() {
  const g = S.game, ph = g.phase, enter = ui.prev !== ph || ui.prevRound !== g.round;
  ui.prev = ph; ui.prevRound = g.round;
  const html = { draw: drawHTML, card: cardHTML, prep: prepHTML, result: resultHTML, over: () => '' }[ph](enter);
  $('#stage').innerHTML = `<div class="ph ph-${ph} ${enter ? 'enter' : ''}">${html}</div>`;
  if (enter) $('#stage').scrollTop = 0;
}
function lastHTML() {
  const g = S.game, l = g.log[g.log.length - 1];
  if (!l) return `<p class="lead">Que la partie commence ! Premier à <b>${S.settings.target} points</b> : perdu.</p>`;
  const multi = g.mode === 'multi', D = duoOf(l);
  return `<div class="last"><small>Tour ${l.n}${l.card && CARD[l.card] ? ' · ' + CARD[l.card].name : ''}</small>${[0, 1].map(s => `<span>${chip(D[s], 'sm')}${multi ? `<span class="ln">${esc(g.players[D[s]].name)}</span>` : ''}<span class="${l.drinks[s] === 'alc' ? 'a' : 'e'}">${DRINK[l.drinks[s]]}</span><b>${sgn(l.pts[s])}</b></span>`).join('')}</div>`;
}
/* Mode à plusieurs : le duel du prochain tour, modifiable avant de tirer la carte */
function duelHTML() {
  const g = S.game, nx = g.next;
  const slot = s => `<button type="button" class="ds" data-act="slot" data-s="${s}" aria-label="Changer ${esc(g.players[nx[s]].name)}">${chip(nx[s], 'md')}<b>${esc(g.players[nx[s]].name)}</b><small>${g.players[nx[s]].score} pts</small></button>`;
  return `<div class="duelwrap"><div class="duel">${slot(0)}<span class="vs">contre</span>${slot(1)}</div>
    <div class="duel-act"><span>Touche un nom pour le changer</span><button type="button" class="link" data-act="reroll">Au hasard</button></div></div>`;
}
function drawHTML() {
  const off = S.settings.deck === 'off', multi = S.game.mode === 'multi';
  return `<div class="table ${multi ? 'm' : ''}">
    ${multi ? duelHTML() : ''}
    ${off ? `<div class="glasses">${['eau', 'alc', 'eau'].map(d => glass(d)).join('')}</div>`
          : `<button type="button" class="deck" data-act="draw" aria-label="Tirer la carte du tour"><span class="cback"></span><span class="cback"></span><span class="cback"></span></button>`}
    ${off ? '<p class="lead">Mode sans cartes : règles classiques.</p>' : '<p class="lead">Touche le paquet pour tirer la carte du tour.</p>'}
    ${lastHTML()}
  </div>`;
}
function cardHTML(enter) {
  const r = S.game.r, c = CARD[r.card];
  return `<div class="flip ${enter && !reduce ? 'go' : ''}">
      <div class="aura ${c.cat}"></div>
      <div class="inner"><div class="face">${cardFace(c, r)}</div><div class="face cback"></div></div>
    </div>
    <p class="lead">Lis la carte à voix haute, elle vaut pour ce tour seulement.</p>`;
}
function prepHTML(enter) {
  const r = S.game.r, nA = r.comp.filter(d => d === 'alc').length, nE = 3 - nA;
  const sorted = [...r.comp].sort((a, b) => (a === b ? 0 : a === 'alc' ? -1 : 1));
  return `${miniCard(r)}
    <p class="kicker">Prépare les verres</p>
    <div class="announce">
      <div class="an a"><b>${nA}</b><span>verre${nA > 1 ? 's' : ''} d'alcool</span></div>
      <div class="an e"><b>${nE}</b><span>verre${nE > 1 ? 's' : ''} d'eau</span></div>
    </div>
    <div class="glasses">${sorted.map((d, k) => glass(d, enter ? 'fill' : '', k * 0.28)).join('')}</div>
    <button type="button" class="peek" aria-label="Maintenir pour voir la disposition secrète des verres">
      <div class="slots">${r.comp.map((d, p) => `<div class="slot"><div class="box"><span class="q">?</span>${glass(d)}</div><small>${POS[p]}</small></div>`).join('')}</div>
      <span class="pt">Maintiens appuyé pour voir où placer chaque verre</span>
    </button>
    <div class="who">${chip(duoOf(r)[r.first], 'sm')}<span>${nm(duoOf(r)[r.first])} choisit en premier</span></div>`;
}
function resultHTML() {
  const r = S.game.r, pts = roundPts(r), c = CARD[r.card], D = duoOf(r);
  const panel = i => { // i = case du duel (0 ou 1)
    const d = drinkOf(r, i);
    const label = d == null ? '—' : pts[i] == null ? '…' : sgn(pts[i]);
    const name = esc(S.game.players[D[i]].name);
    return `<div class="pick">
      <div class="pk-h">${chip(D[i], 'sm')}<b>${name}</b>
        ${c && c.target && r.target === i ? '<span class="badge t">Ciblé</span>' : ''}
        ${r.adj[i] ? `<span class="badge adj">Ajust. ${sgn(r.adj[i])}</span>` : ''}
        <div class="pk-sc">
          <button type="button" data-act="adj" data-i="${i}" data-d="-1" aria-label="Ajustement : retirer un point à ${name}">−</button>
          <span class="pk-pts ${d || ''}" aria-live="polite">${label}</span>
          <button type="button" data-act="adj" data-i="${i}" data-d="1" aria-label="Ajustement : ajouter un point à ${name}">+</button>
        </div></div>
      <div class="pk-g">${r.comp.map((dd, p) => {
        const sel = r.picks[i] === p, taken = r.picks[1 - i] === p;
        return `<button type="button" class="gl ${dd} ${sel ? 'sel' : ''} ${taken ? 'taken' : ''}" data-act="pick" data-i="${i}" data-p="${p}" aria-pressed="${sel}" aria-label="${name} a bu le verre ${POS[p].toLowerCase()} : ${DRINK[dd].toLowerCase()}">${glass(dd)}<span>${DRINK[dd]}</span></button>`;
      }).join('')}</div>
    </div>`;
  };
  return `${miniCard(r)}
    <p class="lead">Touche le verre bu par chaque joueur.</p>
    ${[r.first, 1 - r.first].map(panel).join('')}`;
}
function renderCTA() {
  const g = S.game, b = $('#cta');
  const m = {
    draw: [S.settings.deck === 'off' ? 'Lancer le tour' : 'Tirer la carte', 'draw'],
    card: ['Préparer les verres', 'prep'],
    prep: ['C\'est bu ! Saisir les verres', 'result'],
    result: ['Valider le tour', 'validate'],
  }[g.phase];
  $('#ctaZone').hidden = !m;
  if (!m) return;
  b.textContent = m[0]; b.dataset.act = m[1];
  b.disabled = g.phase === 'result' && roundPts(g.r).includes(null);
}
function renderOver() {
  const g = S.game, o = $('#over');
  if (!g || g.phase !== 'over') { o.hidden = true; o.innerHTML = ''; return; }
  if (!o.hidden || ui.busy) return;
  const L = g.loser, two = L.length > 1;
  const stats = g.players.map(() => ({ alc: 0, eau: 0 }));
  g.log.forEach(l => duoOf(l).forEach((pi, s) => { stats[pi][l.drinks[s]]++; }));
  const rank = g.players.map((p, i) => i).sort((a, b) => g.players[a].score - g.players[b].score);
  const table = g.mode === 'multi'
    ? `<ol class="lrank">${rank.map((i, k) => `<li class="${L.includes(i) ? 'lost' : ''}"><span class="rk">${k + 1}</span>${chip(i, 'xs')}<b>${esc(g.players[i].name)}</b><small>Alcool ×${stats[i].alc}</small><em>${g.players[i].score}</em></li>`).join('')}</ol>`
    : `<div class="lstats">${[0, 1].map(i => `<div>${chip(i, 'sm')}<b>${esc(g.players[i].name)}</b><span>${g.players[i].score} pts</span><small>Alcool ×${stats[i].alc} · Eau ×${stats[i].eau}</small></div>`).join('')}</div>`;
  const rain = Array.from({ length: 16 }, (_, k) => `<i style="--x:${rnd(96)}%;--s:${26 + rnd(28)}px;--d:${(3 + Math.random() * 3).toFixed(2)}s;--dl:-${(Math.random() * 5).toFixed(2)}s;--r:${rnd(2) ? '' : '-'}${200 + rnd(400)}deg">${glass(k % 3 ? 'eau' : 'alc')}</i>`).join('');
  const who = L.map(i => esc(g.players[i].name)).join(' et ');
  o.innerHTML = `<div class="rain" aria-hidden="true">${rain}</div>
    <div class="lose" role="dialog" aria-modal="true" aria-labelledby="loseT">
      <span class="tag">Fin de partie · ${g.log.length} tour${g.log.length > 1 ? 's' : ''}</span>
      <div class="lchips">${L.map(i => chip(i, 'xl')).join('')}</div>
      <h2 id="loseT">${two ? 'Double défaite !' : 'Perdu !'}</h2>
      <p class="lname">${two ? `${who} franchissent tous les deux la barre des ${S.settings.target} points.` : `${who} atteint ${g.players[L[0]].score} points.`}</p>
      ${table}
      <button type="button" class="cta" data-act="rematch">Revanche</button>
      <button type="button" class="ghost" data-act="players">Changer de joueurs</button>
      <button type="button" class="link" data-act="undo">Annuler le dernier tour</button>
    </div>`;
  o.hidden = false;
}

/* ----- Réglages (partagés entre l'accueil et le menu) ----- */
const HINT = {
  intensity: { 25: '2 verres d\'alcool environ 1 tour sur 4.', 50: '2 verres d\'alcool environ 1 tour sur 2.', 75: '2 verres d\'alcool environ 3 tours sur 4.' },
  deck: { off: 'Pas de carte : règles classiques.', calm: 'Une carte sur deux est neutre.', normal: 'Environ une carte sur trois est neutre.', chaos: 'Presque que des bonus, malus et coups tordus.' },
};
function seg(key, opts, label, hint) {
  return `<div class="field"><div class="flabel">${label}</div>
    <div class="seg" role="radiogroup" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${String(S.settings[key]) === String(v)}" data-set="${key}" data-v="${v}">${t}</button>`).join('')}</div>
    ${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
}
function stepper(key, label) {
  return `<div class="row"><div class="flabel">${label}</div><div class="step">
    <button type="button" data-step="${key}" data-d="-1" aria-label="${label} : moins">−</button>
    <output>${S.settings[key]}</output>
    <button type="button" data-step="${key}" data-d="1" aria-label="${label} : plus">+</button></div></div>`;
}
function settingsHTML() {
  const st = S.settings;
  return seg('target', [10, 15, 20, 25, 30].map(v => [v, v]), 'Partie en', `Le premier à atteindre ${st.target} points perd.`)
    + seg('intensity', [[25, 'Douce'], [50, 'Équilibrée'], [75, 'Corsée']], 'Intensité', HINT.intensity[st.intensity])
    + seg('deck', [['off', 'Sans'], ['calm', 'Calmes'], ['normal', 'Normales'], ['chaos', 'Chaos']], 'Cartes', HINT.deck[st.deck])
    + stepper('alc', 'Points pour l\'alcool')
    + stepper('eau', 'Points pour l\'eau')
    + `<div class="row"><div class="flabel">Effets sonores</div><button type="button" class="tog" role="switch" aria-label="Effets sonores" aria-checked="${st.sound}" data-tog="sound"></button></div>`;
}
function refreshSettings() {
  $$('.settings').forEach(el => { el.innerHTML = settingsHTML(); });
  if (S.game && !$('#game').hidden) { renderBoard(); renderCTA(); if (['prep', 'result', 'card'].includes(S.game.phase)) renderStage(); }
}

/* ----- Accueil ----- */
/* Choix du mode + prénoms (duel : 2 champs, à plusieurs : liste de 3 à 10) */
function renderPlayers() {
  const multi = S.mode === 'multi';
  $$('#modeSeg button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.m === S.mode)));
  $('#modeHint').textContent = multi
    ? `De ${MIN_MULTI} à ${MAX_PLAYERS} joueurs : à chaque tour, deux d'entre eux s'affrontent.`
    : 'Deux joueurs face à face à chaque tour.';
  $('#duelBox').hidden = multi; $('#multiBox').hidden = !multi;
  if (multi) {
    $('#mlist').innerHTML = S.multi.map((n, i) => `<label class="pl">
      <span class="chip k${i}" id="mc${i}">${n.trim() ? esc(initial(n)) : i + 1}</span>
      <input id="m${i}" data-mi="${i}" maxlength="14" placeholder="Joueur ${i + 1}" value="${esc(n)}" enterkeyhint="next" aria-label="Nom du joueur ${i + 1}" autocapitalize="words" spellcheck="false">
      <button type="button" class="rm" data-act="rmp" data-i="${i}" aria-label="Retirer le joueur ${i + 1}" ${S.multi.length <= MIN_MULTI ? 'disabled' : ''}>×</button>
    </label>`).join('');
    const add = $('#addp');
    add.disabled = S.multi.length >= MAX_PLAYERS;
    add.textContent = S.multi.length >= MAX_PLAYERS ? `${MAX_PLAYERS} joueurs maximum` : `Ajouter un joueur (${S.multi.length}/${MAX_PLAYERS})`;
  }
}
function renderSetup() {
  renderPlayers();
  [0, 1].forEach(i => { $('#n' + i).value = S.names[i] || ''; $('#c' + i).textContent = S.names[i] ? initial(S.names[i]) : i ? 'N' : 'R'; });
  const rs = Object.entries(S.roster).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 10);
  $('#recent').innerHTML = rs.length
    ? `<div class="flabel">Joueurs récents</div><div class="chips">${rs.map(([n, v]) => `<button type="button" class="rc" data-act="recent" data-n="${esc(n)}">${esc(n)}${v.losses ? `<small>${v.losses} déf.</small>` : ''}</button>`).join('')}</div>
       <button type="button" class="link" data-act="clearRecent">Effacer la liste</button>`
    : '';
  $('#setupSettings').innerHTML = settingsHTML();
}

/* ----- Feuille du bas (menu, historique, réglages, règles) ----- */
const SHEETS = {
  menu: () => {
    const g = S.game;
    return `<div class="mlist">
      <button type="button" data-act="sheet" data-s="history">Historique <small>${g.log.length} tour${g.log.length > 1 ? 's' : ''}</small></button>
      <button type="button" data-act="sheet" data-s="settings">Réglages <small>${S.settings.target} pts</small></button>
      <button type="button" data-act="sheet" data-s="rules">Règles et cartes</button>
      <button type="button" data-act="undo" ${g.undo.length ? '' : 'disabled'}>Annuler le dernier tour</button>
      <button type="button" data-act="restart">Recommencer avec les mêmes joueurs</button>
      <button type="button" class="bad" data-act="quit">Quitter la partie</button>
    </div>`;
  },
  history: () => {
    const g = S.game;
    if (!g.log.length) return '<p class="empty">Aucun tour joué pour l\'instant.</p>';
    return g.log.slice().reverse().map(l => {
      const nA = l.comp.filter(d => d === 'alc').length, c = CARD[l.card], D = duoOf(l);
      return `<div class="hrow"><div class="hh"><b>Tour ${l.n}</b>${c ? `<span class="cn">${c.name}</span>` : ''}<span>${nA} alcool · ${3 - nA} eau</span></div>
        ${[0, 1].map(s => `<div class="hp">${chip(D[s], 'sm')}<span class="nm">${esc(g.players[D[s]].name)}</span><span class="${l.drinks[s] === 'alc' ? 'a' : 'e'}">${DRINK[l.drinks[s]]}</span><b>${sgn(l.pts[s])}</b><small>→ ${l.totals[s]}</small></div>`).join('')}</div>`;
    }).join('');
  },
  settings: () => `<div class="settings">${settingsHTML()}</div><p class="hint">Les changements s'appliquent tout de suite, même en pleine partie.</p>`,
  rules: () => {
    const st = S.settings;
    return `<div class="rules">
      <p>Deux joueurs, trois verres : un ou deux contiennent de l'alcool, les autres de l'eau. Évitez l'alcool : le premier à <b>${st.target} points</b> perd la partie.</p>
      <p><b>À plusieurs (3 à 10 joueurs).</b> Mêmes règles, mais chaque tour oppose deux joueurs. L'app choisit le duel pour que chacun joue autant que les autres ; avant de tirer la carte, touche un nom pour le changer. Tout le monde garde ses points : le premier à ${st.target} perd.</p>
      <ol>
        <li><b>La carte.</b> Chaque tour commence par une carte, valable pour ce tour seulement.</li>
        <li><b>Les verres.</b> L'app annonce la composition (1 alcool et 2 eau, ou 2 alcools et 1 eau) et une disposition secrète pour le maître du jeu.</li>
        <li><b>Le choix.</b> Chacun prend un verre à tour de rôle, puis boit.</li>
        <li><b>Le score.</b> Le maître du jeu touche le verre bu par chaque joueur : alcool ${sgn(st.alc)}, eau ${sgn(st.eau)}. La carte s'applique toute seule.</li>
      </ol>
      <p class="hint">Les cartes « règle du tour » se jouent en vrai : pour une pénalité, utilisez les petits − et + à côté des points du joueur. Un score ne descend jamais sous zéro. Petites doses, de l'eau à volonté, et personne ne prend le volant.</p>
      ${['neutre', 'bonus', 'malus', 'chaos'].map(k => `<h3 class="cat-h">${CAT[k]}</h3>${CARDS.filter(c => c.cat === k).map(c => `<div class="ci ${k}"><span class="g">${c.g}</span><div><b>${c.name}</b><small>${catalogText(c)}</small></div></div>`).join('')}`).join('')}
    </div>`;
  },
  card: () => {
    const r = S.game && S.game.r, c = r && CARD[r.card];
    return c ? `<div class="cardwrap">${cardFace(c, r)}</div>` : '<p class="empty">Pas de carte ce tour.</p>';
  },
  who: () => {
    const g = S.game, other = g.next[1 - ui.slot];
    return `<p class="hint" style="margin:0 0 10px">Qui joue ce duel contre ${esc(g.players[other].name)} ?</p><div class="mlist">${g.players.map((p, i) => {
      const n = duelsPlayed(i);
      return `<button type="button" class="${g.next[ui.slot] === i ? 'cur' : ''}" data-act="setduo" data-p="${i}" ${i === other ? 'disabled' : ''}>${chip(i, 'sm')}<span class="nm">${esc(p.name)}</span><small>${p.score} pts · ${n} duel${n > 1 ? 's' : ''}</small></button>`;
    }).join('')}</div>`;
  },
};
const SHEET_TITLE = { menu: 'Menu', history: 'Historique', settings: 'Réglages', rules: 'Règles du jeu', card: 'Carte du tour', who: 'Qui joue ?' };
function openSheet(k) { ui.sheet = k; renderSheet(); }
function closeSheet() { ui.sheet = null; renderSheet(); }
function renderSheet() {
  const el = $('#sheet');
  if (!ui.sheet) { el.hidden = true; el.innerHTML = ''; return; }
  const k = ui.sheet, back = S.game && !['menu', 'card', 'who'].includes(k) && !$('#game').hidden;
  const isNew = el.hidden;
  el.innerHTML = `<div class="sheet-card" role="dialog" aria-modal="true" aria-label="${SHEET_TITLE[k]}" ${isNew ? '' : 'style="animation:none"'}>
    <div class="sheet-h">
      ${back ? '<button type="button" class="ib" data-act="sheet" data-s="menu" aria-label="Retour au menu"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg></button>' : ''}
      <h2>${SHEET_TITLE[k]}</h2>
      <button type="button" class="ib" data-act="close" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>${SHEETS[k]()}</div>`;
  el.hidden = false;
}

/* ----- Confirmation et toast ----- */
function ask(msg, ok) {
  return new Promise(res => {
    const m = $('#ask');
    m.innerHTML = `<div class="askc" role="alertdialog" aria-modal="true"><p>${esc(msg)}</p><div class="askb"><button type="button" class="ghost" data-r="0">Annuler</button><button type="button" class="cta sm" data-r="1">${esc(ok)}</button></div></div>`;
    m.hidden = false;
    m.onclick = e => {
      const b = e.target.closest('[data-r]');
      if (!b && e.target !== m) return;
      m.hidden = true; m.onclick = null; res(!!b && b.dataset.r === '1');
    };
  });
}
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800);
}

/* ================= Actions ================= */
const ACT = {
  rules: () => openSheet('rules'),
  recent: b => {
    const n = b.dataset.n;
    if (S.mode === 'multi') {
      if (S.multi.some(v => v.trim() === n)) return;
      const k = S.multi.findIndex(v => !v.trim());
      if (k >= 0) S.multi[k] = n;
      else if (S.multi.length < MAX_PLAYERS) S.multi.push(n);
      else { toast(`${MAX_PLAYERS} joueurs maximum.`); return; }
      save(); renderPlayers(); sfx('tap'); return;
    }
    const i0 = $('#n0'), i1 = $('#n1');
    if (i0.value.trim() === n || i1.value.trim() === n) return;
    const t = !i0.value.trim() ? i0 : i1;
    t.value = n; saveNames(); sfx('tap');
  },
  mode: b => { S.mode = b.dataset.m; save(); renderPlayers(); sfx('tap'); },
  addp: () => {
    if (S.multi.length >= MAX_PLAYERS) return;
    S.multi.push(''); save(); renderPlayers(); $('#m' + (S.multi.length - 1)).focus();
  },
  rmp: b => { if (S.multi.length <= MIN_MULTI) return; S.multi.splice(+b.dataset.i, 1); save(); renderPlayers(); sfx('tap'); },
  slot: b => { ui.slot = +b.dataset.s; openSheet('who'); },
  setduo: b => { S.game.next[ui.slot] = +b.dataset.p; save(); closeSheet(); renderBoard(); renderStage(); sfx('tap'); },
  reroll: () => {
    const g = S.game, n = g.players.length; let a, c;
    do { a = rnd(n); c = rnd(n); } while (a === c || sameDuo([a, c], g.next));
    g.next = [a, c]; save(); renderBoard(); renderStage(); sfx('flip');
  },
  clearRecent: () => ask('Effacer la liste des joueurs récents et leurs défaites ?', 'Effacer').then(ok => { if (ok) { S.roster = {}; save(); renderSetup(); } }),
  draw: () => {
    const g = S.game;
    if (g.phase !== 'draw' || ui.busy) return;
    ui.busy = true; keepAwake(); newRound(); save();
    const go = () => { ui.busy = false; g.phase = g.r.card ? 'card' : 'prep'; save(); renderGame(); sfx(g.r.card ? 'flip' : 'pour'); };
    const d = $('.deck');
    if (d && !reduce) { d.classList.add('pull'); setTimeout(go, 230); } else go();
  },
  prep: () => { S.game.phase = 'prep'; save(); renderGame(); sfx('pour'); },
  result: () => { S.game.phase = 'result'; save(); renderGame(); },
  pick: b => {
    const r = S.game.r, i = +b.dataset.i, p = +b.dataset.p;
    if (r.picks[1 - i] === p) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); toast('Ce verre a déjà été pris par l\'autre joueur.'); return; }
    r.picks[i] = r.picks[i] === p ? null : p;
    if (r.picks[i] != null) { sfx(r.comp[p]); buzz(15); }
    save(); renderStage(); renderCTA();
  },
  adj: b => {
    const r = S.game.r, i = +b.dataset.i;
    r.adj[i] = Math.max(-10, Math.min(10, r.adj[i] + +b.dataset.d));
    sfx('tap'); save(); renderStage(); renderCTA();
  },
  validate: () => validate(),
  menu: () => openSheet('menu'),
  sheet: b => openSheet(b.dataset.s),
  close: () => closeSheet(),
  card: () => openSheet('card'),
  undo: () => undo(),
  restart: () => ask('Recommencer avec les mêmes joueurs ? Les scores repartent à zéro.', 'Recommencer').then(ok => { if (ok) startGame(S.game.players.map(p => p.name), S.game.mode || 'duel'); }),
  quit: () => ask('Quitter la partie en cours ? Elle sera perdue.', 'Quitter').then(ok => { if (ok) toSetup(); }),
  rematch: () => rematch(),
  players: () => toSetup(),
};
function toSetup() { if (S.game && S.game.mode) S.mode = S.game.mode; S.game = null; save(); ui.sheet = null; renderSheet(); $('#over').hidden = true; releaseWake(); show('setup'); renderSetup(); }
function saveNames() {
  S.names = [0, 1].map(i => $('#n' + i).value);
  [0, 1].forEach(i => { $('#c' + i).textContent = S.names[i].trim() ? initial(S.names[i]) : i ? 'N' : 'R'; });
  save();
}

/* ================= Événements ================= */
document.addEventListener('click', e => {
  if (e.target.id === 'sheet') { closeSheet(); return; }
  const b = e.target.closest('button,[data-act]');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.set) { S.settings[d.set] = typeof DEF[d.set] === 'number' ? +d.v : d.v; save(); refreshSettings(); sfx('tap'); return; }
  if (d.step) { const lim = { alc: [1, 10], eau: [0, 5] }[d.step]; S.settings[d.step] = Math.min(lim[1], Math.max(lim[0], S.settings[d.step] + +d.d)); save(); refreshSettings(); sfx('tap'); return; }
  if (d.tog) { S.settings[d.tog] = !S.settings[d.tog]; save(); refreshSettings(); sfx('tap'); return; }
  if (d.act && ACT[d.act]) ACT[d.act](b, e);
});
/* Prénoms en double : on ajoute un numéro (« Léa », « Léa 2 ») */
function dedupe(list) {
  const seen = {};
  return list.map(n => { const k = n.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${n} ${seen[k]}` : n; });
}
$('#setupForm').addEventListener('submit', e => {
  e.preventDefault();
  if (S.mode === 'multi') {
    const names = S.multi.map(v => v.trim()).filter(Boolean);
    if (names.length < MIN_MULTI) { toast(`Il faut au moins ${MIN_MULTI} prénoms pour jouer à plusieurs.`); return; }
    actx(); startGame(dedupe(names), 'multi'); return;
  }
  const n = dedupe([0, 1].map(i => $('#n' + i).value.trim() || (i ? 'Noir' : 'Rouge')));
  S.names = n; actx(); startGame(n, 'duel');
});
document.addEventListener('input', e => {
  if (e.target.id === 'n0' || e.target.id === 'n1') saveNames();
  const mi = e.target.dataset && e.target.dataset.mi;
  if (mi != null) { S.multi[+mi] = e.target.value; $('#mc' + mi).textContent = e.target.value.trim() ? initial(e.target.value) : +mi + 1; save(); }
});
$('#n0').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#n1').focus(); } });
/* Entrée dans la liste à plusieurs : passe au joueur suivant */
document.addEventListener('keydown', e => {
  const mi = e.key === 'Enter' && e.target.dataset ? e.target.dataset.mi : null;
  if (mi == null) return;
  e.preventDefault();
  const next = $('#m' + (+mi + 1));
  if (next) next.focus(); else e.target.blur();
});

/* Disposition secrète : visible seulement tant qu'on appuie */
const peekOff = () => $$('.peek.on').forEach(p => p.classList.remove('on'));
document.addEventListener('pointerdown', e => { const p = e.target.closest('.peek'); if (p) { p.classList.add('on'); buzz(10); } });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, peekOff));
document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('.peek')) { e.preventDefault(); e.target.closest('.peek').classList.add('on'); } });
document.addEventListener('keyup', peekOff);
document.addEventListener('touchstart', () => {}, { passive: true }); /* active :active sur iOS */
document.addEventListener('contextmenu', e => { if (e.target.closest('.peek')) e.preventDefault(); });

/* ================= Démarrage ================= */
function start(data) {
  if (data && data.settings) S = fresh(data);
  $('#logo').innerHTML = ['eau', 'alc', 'eau'].map((d, k) => glass(d, 'fill', 0.2 + k * 0.25)).join('');
  if (S.game) { show('game'); renderGame(); } else { show('setup'); renderSetup(); }
  window.claude?.hot?.snapshot?.(() => S);
}
const hot = window.claude?.hot;
if (hot && hot.ready) hot.ready(start); else start(hot?.data ?? null);

/* Hors-ligne : l'app reste utilisable sans réseau une fois installée */
if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
}
