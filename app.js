// Programme TV : tout le rendu tient ici. Données : data/*.json, produites par scripts/build-data.mjs.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const norm = s => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou refusé */ } },
};
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- Heure de Paris, où que soit le téléphone ---------- */
const TZ = { timeZone: 'Europe/Paris' };
const F = {
  hm: new Intl.DateTimeFormat('fr-FR', { ...TZ, hour: '2-digit', minute: '2-digit' }),
  key: new Intl.DateTimeFormat('en-CA', TZ),
  long: new Intl.DateTimeFormat('fr-FR', { ...TZ, weekday: 'long', day: 'numeric', month: 'long' }),
  short: new Intl.DateTimeFormat('fr-FR', { ...TZ, weekday: 'short', day: 'numeric' }),
};
const f = (k, t) => F[k].format(new Date(t * 1000));
const hm = t => f('hm', t), dayKey = t => f('key', t), now = () => Date.now() / 1000;
function paris(day, h, m = 0) { // heure locale de Paris -> epoch, changements d'heure compris
  const [Y, M, D] = day.split('-').map(Number), guess = Date.UTC(Y, M - 1, D, h, m) / 1000;
  const shown = s => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { ...TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(s * 1000)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 1000; };
  return guess - (shown(guess) - guess);
}
const dayName = (key, evening) => {
  const n = now(), today = dayKey(n);
  if (key === today) return evening ? 'Ce soir' : "Aujourd'hui";
  if (key === dayKey(paris(today, 12) + 86400)) return 'Demain';
  return f('short', paris(key, 12)).replace(/^./, c => c.toUpperCase());
};
const dur = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`; };

/* ---------- Icônes ---------- */
const P = {
  live: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="m8 3 4 4 4-4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  mark: '<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4.5L6 21Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8Z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', play: '<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor"/>',
  share: '<path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/>',
  grab: '<path d="M4 9h16M4 15h16"/>', plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8v8M8 12h8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', dots: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>', cloud: '<path d="M4 4l16 16M9 6a6 6 0 0 1 9 4 4 4 0 0 1 2.5 6.500M6.500 9A5 5 0 0 0 7 19h10"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v14M16 5v14M3 12h18"/>', serie: '<rect x="3" y="4" width="18" height="12" rx="3"/><path d="M8 20h8"/>',
  doc: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', sport: '<circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.500 4.500h-5L8 11ZM12 3v5M20.500 10 16 11M17.500 19l-3-3.500M6.500 19l3-3.500M3.500 10 8 11"/>',
  wand: '<path d="M11 4.500 12.900 9.600 18 11.500l-5.100 1.900L11 18.500l-1.900-5.100L4 11.500l5.100-1.900ZM18.500 3v4M16.500 5h4M19 17v3.500M17.250 18.750h3.500"/>', mag: '<rect x="4" y="3.500" width="16" height="17" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  jeunesse: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 3 7 3 8 0M9 9h.01M15 9h.01"/>', divertissement: '<path d="M12 3v18M5 8l14 8M19 8 5 16"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const GENRES = [['film', 'Films', '#b3203f'], ['serie', 'Séries', '#6a35c9'], ['doc', 'Documentaires', '#0b7a63'], ['sport', 'Sport', '#1565d8'], ['divertissement', 'Divertissement', '#c2560e'], ['jeunesse', 'Jeunesse', '#a8238c']];

/* ---------- État ---------- */
const S = { tab: 'live', t: now(), live: true, day: null, part: 1, q: '', genre: null, more: 60, y: {} };
let IX = null, CH = [], byId = new Map(), progs = new Map(), byChan = new Map(), loadedAt = 0;
let favs = store.get('favs', null), saved = store.get('saved', []);
const isFav = id => !!favs?.includes(id);
const ordered = () => [...(favs ?? []).map(id => byId.get(id)).filter(Boolean), ...CH.filter(c => !isFav(c.id))];

async function load() {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); };
  const ix = await get('data/index.json');
  const first = !IX, today = dayKey(now());
  if (IX?.at === ix.at) { loadedAt = now(); return; }
  const days = ix.days.filter(d => d >= today), list = days.length ? days : ix.days.slice(-1);
  const fresh = new Map(), add = ps => { for (const p of ps) fresh.set(p.id, p); };
  const commit = () => {
    IX = { ...ix, days: list }; CH = ix.channels; byId = new Map(CH.map(c => [c.id, c])); progs = new Map(fresh);
    byChan = new Map(CH.map(c => [c.id, []]));
    for (const p of [...progs.values()].sort((a, b) => a.s - b.s)) byChan.get(p.c)?.push(p);
    S.day = list.includes(S.day) ? S.day : list[0];
  };
  add(await get(`data/${list[0]}.json`));
  if (first) { commit(); draw(true); }
  const rest = await Promise.allSettled(list.slice(1).map(d => get(`data/${d}.json`)));
  rest.forEach(r => r.status === 'fulfilled' && add(r.value));
  commit(); loadedAt = now();
  // On ne redessine pas sous le doigt : seule la règle des heures s'allonge.
  if (first) { if (S.tab === 'live') { ruler(); paint(); } else draw(); } else draw();
}

const at = (c, t) => byChan.get(c)?.find(p => p.s <= t && p.e > t);
const after = p => byChan.get(p.c)?.find(q => q.s >= p.e - 60 && q.id !== p.id);
function prime(c, day, part) {
  // La première partie est ce qui passe à 21 h 20, sauf si c'est un court programme sur sa fin.
  const l = byChan.get(c) ?? [], t = paris(day, 21, 20), on = at(c, t), one = on && on.e < t + 900 ? after(on) ?? on : on;
  if (part === 1 || !one) return one;
  // Deux épisodes à la suite comptent pour une seule première partie.
  return l.find(p => p.s >= one.e - 60 && p.t !== one.t && p.e - p.s >= 1200 && p.s < paris(day, 23, 59) + 5400);
}
const score = p => p.m?.n ?? (p.n ? p.n * 2 : 0);
const num = n => String(n).replace('.', ',');
const note = p => p.m?.n ? `<span class="note">★ ${num(p.m.n)}</span>` : p.n ? `<span class="note">★ ${num(p.n)}/5</span>` : '';
const dot = a => a.filter(Boolean).join(' · ');

/* ---------- Morceaux d'interface ---------- */
const logo = c => `<span class="logo">${c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.name)}">` : `<b>${esc(c.name)}</b>`}</span>`;
const pic = (p, cls = '', eager) => {
  const c = byId.get(p?.c ?? p) ?? { color: '#444' };
  const src = cls === 'thumb' ? p?.i?.replace('/width/1280/height/720', '/width/320/height/180') : p?.i;
  return `<div class="pic ${cls}" style="--c:${esc(c.color)}">${c.logo ? `<img class="ghost" src="${esc(c.logo)}" alt="">` : ''}${src ? `<img class="i" src="${esc(src)}" alt="" decoding="async" referrerpolicy="no-referrer"${eager ? '' : ' loading="lazy"'}>` : ''}</div>`;
};
document.addEventListener('load', e => e.target.classList?.contains('i') && e.target.classList.add('ok'), true);
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && !t.closest('.logo')) t.remove(); }, true);
const sub = p => dot([p.new && '<b class="new">Inédit</b>', esc(p.g ?? ''), esc(p.ep ?? '')]);
const row = (p, when) => { const c = byId.get(p.c); return !c ? '' : `<button class="row" data-act="open" data-id="${esc(p.id)}">${logo(c)}<span class="mid"><span class="meta clip"><span class="time">${when ? when + ' ' : ''}${hm(p.s)}</span>${sub(p) ? ' · ' + sub(p) : ''}</span><h3 class="two">${esc(p.t)}</h3>${note(p)}</span>${p.i ? pic(p, 'thumb') : ''}</button>`; };
const empty = (i, h, t, b = '') => `<div class="empty">${ic(i)}<h3>${h}</h3><p>${t}</p>${b}</div>`;

/* ---------- Écrans ---------- */
const V = {
  live() {
    const l = ordered(), top = l.slice(0, favs?.length ? favs.length : 6), rest = l.slice(top.length);
    return `<header class="head"><div><p id="lday"></p><h1 id="ltitle"></h1></div><button class="wand glass" data-act="ask" aria-label="Que regarder ce soir ?">${ic('wand')}</button></header>
      <div class="car" id="car">${top.map((c, i) => `<button class="card tap" data-act="open" data-live="${c.id}" ${i < 2 ? 'data-eager' : ''}></button>`).join('')}</div>
      ${rest.length ? `<div><h2>${favs?.length ? 'Sur les autres chaînes' : 'Toutes les chaînes'}</h2>${rest.map(c => `<button class="row" data-act="open" data-live="${c.id}"></button>`).join('')}</div>` : ''}`;
  },
  soir() {
    const l = ordered().map(c => [c, prime(c.id, S.day, S.part)]).filter(x => x[1]);
    const n = favs?.length ? l.filter(x => isFav(x[0].id)).length : 5;
    return `<header class="head"><div><p>${f('long', paris(S.day, 12))}</p><h1>${S.day === dayKey(now()) ? 'Ce soir' : 'En soirée'}</h1></div></header>
      <div class="strip">${IX.days.map(d => `<button class="pill" data-act="day" data-d="${d}" aria-pressed="${d === S.day}">${dayName(d, true)}</button>`).join('')}</div>
      <button class="ask tap" data-act="ask" data-d="${S.day}">${ic('wand')}<span><b>Que regarder ${eveName(S.day)} ?</b><span>Deux questions, une idée</span></span>${ic('next')}</button>
      <div class="seg ${S.part === 2 ? 'b' : ''}"><button data-act="part" data-n="1" aria-pressed="${S.part === 1}">1re partie</button><button data-act="part" data-n="2" aria-pressed="${S.part === 2}">2e partie</button></div>
      <div id="eve">${l.slice(0, n).map(([c, p], i) => `<button class="big tap" data-act="open" data-id="${esc(p.id)}">${pic(p, '', i < 2)}${logo(c)}<span class="badge glass">${hm(p.s)}</span><span class="txt"><h3 class="two">${esc(p.t)}</h3><span class="meta clip">${dot([note(p), sub(p), dur(p.e - p.s)])}</span></span></button>`).join('')}
      ${l.length > n ? `<h2>${n ? 'Sur les autres chaînes' : 'Toutes les chaînes'}</h2>${l.slice(n).map(x => row(x[1])).join('')}` : ''}
      ${l.length ? '' : empty('moon', 'Rien à afficher', "Le programme de cette soirée n'est pas encore publié.")}</div>`;
  },
  chaines() {
    const fv = (favs ?? []).map(i => byId.get(i)).filter(Boolean);
    const line = (c, g) => { const p = at(c.id, now()); return `<div class="row" data-c="${c.id}"><button class="go" data-act="chan" data-c="${c.id}">${logo(c)}<span class="mid"><h3>${esc(c.name)}</h3><span class="meta clip">${p ? esc(p.t) : `Canal ${c.num}`}</span></span></button><button class="star ${isFav(c.id) ? 'on' : ''}" data-act="fav" data-c="${c.id}" aria-label="${isFav(c.id) ? 'Retirer' : 'Ajouter'} ${esc(c.name)} ${isFav(c.id) ? 'des' : 'aux'} favoris" aria-pressed="${isFav(c.id)}">${ic('star')}</button>${g ? `<span class="grab" aria-hidden="true">${ic('grab')}</span>` : ''}</div>`; };
    return `<header class="head"><h1>Chaînes</h1></header>
      ${fv.length ? `<div><h2 style="padding-top:4px">Favoris</h2><div id="favs">${fv.map(c => line(c, fv.length > 1)).join('')}</div></div>` : ''}
      <div><h2 ${fv.length ? '' : 'style="padding-top:4px"'}>${fv.length ? 'Toutes les autres' : 'Touche une étoile pour tes favoris'}</h2>${CH.filter(c => !isFav(c.id)).map(c => line(c)).join('')}</div>
      <p class="credit">Guide mis à jour ${dayName(dayKey(IX.at)).toLowerCase()} à ${hm(IX.at)}. Programmes : <a href="https://xmltvfr.fr/" target="_blank" rel="noopener">XML TV Fr</a>.${IX.tmdb ? ' Notes et bandes-annonces : TMDB. Ce produit utilise l\'API TMDB sans être approuvé ni certifié par TMDB.' : ''}</p>`;
  },
  liste() {
    const l = saved.filter(p => p.e > now()).sort((a, b) => a.s - b.s);
    return `<header class="head"><h1>Ma liste</h1></header>${l.length ? byDay(l) : empty('mark', 'Rien de prévu', 'Ouvre un programme et touche « À voir » pour le retrouver ici.', '<button class="cta soft" data-act="tab" data-t="soir" style="margin-top:14px">Voir ce soir</button>')}`;
  },
  search: () => `<header class="head"><h1>Recherche</h1></header>
    <label class="field">${ic('search')}<input id="q" type="search" placeholder="Titre, acteur, chaîne" autocomplete="off" autocorrect="off" enterkeyhint="search" value="${esc(S.q)}"></label><div id="res">${results()}</div>`,
};
const byDay = l => { let d; return l.map(p => { const k = dayKey(Math.max(p.s, now())), h = k !== d ? `<h2>${dayName(k)}</h2>` : ''; d = k; return h + row(p); }).join('').replace(/^/, '<div>') + '</div>'; };
const cachedNorm = new WeakMap();
const hay = p => { let h = cachedNorm.get(p); if (h === undefined) cachedNorm.set(p, h = ' ' + norm([p.t, p.st, byId.get(p.c)?.name, ...(p.cast ?? []).map(x => x[0]), ...(p.dir ?? [])].join(' '))); return h; };
const coming = () => [...progs.values()].filter(p => p.e > now()).sort((a, b) => a.s - b.s);
function results() {
  const q = norm(S.q);
  if (q.length > 1) {
    const words = q.split(' '), l = coming().filter(p => { const h = hay(p); return words.every(w => h.includes(' ' + w)); });
    return l.length ? more(l) : empty('search', 'Aucun résultat', `Rien pour « ${esc(S.q)} » dans les prochains jours.`);
  }
  if (S.genre) {
    const g = GENRES.find(x => x[0] === S.genre);
    return `<div class="strip"><button class="pill" data-act="genre" aria-label="Retirer le filtre ${g[1]}" aria-pressed="true">${g[1]} ${ic('x')}</button></div>${more(coming().filter(p => p.k === S.genre && p.e - p.s >= 1200))}`;
  }
  const seen = new Set(), best = coming().filter(p => p.k === 'film' && score(p) >= 6).sort((a, b) => score(b) - score(a)).filter(p => !seen.has(p.t) && seen.add(p.t)).slice(0, 14);
  return `<div class="genres">${GENRES.map(g => `<button class="genre tap" style="--g:${g[2]}" data-act="genre" data-g="${g[0]}">${ic(g[0])}${g[1]}</button>`).join('')}</div>
    ${best.length > 2 ? `<h2>Les films les mieux notés</h2><div class="car">${best.map(p => `<button class="post tap" data-act="open" data-id="${esc(p.id)}">${pic(p).replace('</div>', logo(byId.get(p.c)) + '</div>')}<h3 class="two">${esc(p.t)}</h3><span class="meta">${dot([note(p), `${dayName(dayKey(p.s))} ${hm(p.s)}`])}</span></button>`).join('')}</div>` : ''}`;
}
const more = l => l.length ? byDay(l.slice(0, S.more)) + (l.length > S.more ? `<div class="empty" style="padding:24px"><button class="cta soft" data-act="more">Afficher la suite</button></div>` : '') : empty('search', 'Rien à venir', 'Aucun programme de ce genre pour le moment.');

/* ---------- En direct : on ne touche qu'à ce qui change ---------- */
function paint() {
  if (S.tab !== 'live' || !IX) return;
  const n = now(), t = S.live ? n : S.t, k = dayKey(t);
  $('#lday').textContent = S.live || k === dayKey(n) ? f('long', t) : `${dayName(k)}, ${f('long', t).replace(/^\S+ /, '')}`;
  $('#ltitle').textContent = S.live ? 'En direct' : hm(t).replace(':', ' h ');
  $('#rtime').innerHTML = `<b>${hm(t)}</b>`;
  $('#rtime').classList.toggle('is', S.live);
  $('#rtrack').setAttribute('aria-valuetext', `${dayName(k)} ${hm(t)}`);
  // L'heure ronde cachée derrière la bulle ne doit pas dépasser à moitié.
  $('#rscale .under')?.classList.remove('under');
  const near = Math.round((t - R0) / 3600); if (Math.abs(t - R0 - near * 3600) < 1750) $('#rscale').children[near]?.classList.add('under');
  const back = $('#back');
  if (S.live) back?.remove();
  else if (!back) $('.head').insertAdjacentHTML('beforeend', '<button class="pill back" id="back" data-act="now">Maintenant</button>');
  for (const el of $$('[data-live]')) {
    const c = byId.get(el.dataset.live), p = at(c.id, t), id = p?.id ?? 'none', card = el.classList.contains('card');
    if (el.dataset.id !== id) {
      const had = el.dataset.id; el.dataset.id = id;
      const nx = p && after(p), title = `<h3 class="two">${p ? esc(p.t) : 'Programme non communiqué'}</h3>`;
      el.innerHTML = card
        ? `${pic(p ?? c.id, '', 'eager' in el.dataset)}${logo(c)}<span class="txt">${title}<span class="meta clip">${p ? dot([note(p), sub(p)]) : ''}</span>${p ? `<span class="bar"><i></i></span><span class="meta" data-left></span>` : ''}</span>`
        : `${logo(c)}<span class="mid">${title}<span class="meta clip">${nx ? `${hm(nx.s)} · ${esc(nx.t)}` : esc(p?.g ?? '')}</span>${p ? '<span class="bar"><i></i></span>' : ''}</span>${p?.i ? pic(p, 'thumb') : ''}`;
      if (had) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
    }
    if (p) {
      el.style.setProperty('--p', Math.min(1, (t - p.s) / (p.e - p.s)).toFixed(4));
      const left = $('[data-left]', el);
      if (left) left.textContent = S.live ? `Encore ${dur(Math.max(60, p.e - t))}, jusqu'à ${hm(p.e)}` : `${hm(p.s)} – ${hm(p.e)}`;
    }
  }
  mood();
}
const PX = 96 / 3600;
let R0 = 0;
function ruler() {
  const end = Math.max(...[...byChan.values()].map(l => l.at(-1)?.e ?? 0)), n = now();
  R0 = Math.floor(n / 3600) * 3600 - 10800;
  const span = Math.max(3600, end - R0 - 60);
  let h = '';
  for (let t = R0; t <= R0 + span; t += 3600) { const mid = hm(t) === '00:00'; h += `<span class="${mid ? 'd' : ''}" style="left:calc(50cqw + ${(t - R0) * PX}px)">${mid ? f('short', t) : hm(t).replace(':00', ' h')}</span>`; }
  const el = $('#rscale'); el.style.width = `calc(100cqw + ${span * PX}px)`; el.innerHTML = h + '<em></em>';
  goTo(S.live ? n : S.t);
}
function goTo(t, smooth) {
  $('#rscale em')?.style.setProperty('left', `calc(50cqw + ${(now() - R0) * PX}px)`);
  $('#rtrack').scrollTo({ left: (t - R0) * PX, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
}
let raf = 0;
$('#rtrack').addEventListener('scroll', () => { raf ||= requestAnimationFrame(() => {
  raf = 0; if (S.tab !== 'live' || !IX) return;
  const t = R0 + $('#rtrack').scrollLeft / PX, n = now();
  S.live = Math.abs(t - n) < 200; S.t = S.live ? n : t; paint();
}); }, { passive: true });
$('#rtrack').addEventListener('keydown', e => { const d = { ArrowLeft: -900, ArrowRight: 900 }[e.key]; if (d) { e.preventDefault(); goTo((S.live ? now() : S.t) + d); } });

/* ---------- Fond d'ambiance ---------- */
let moodUrl;
function mood() {
  let src = null;
  if (S.tab === 'live') { const car = $('#car'); const w = car?.firstElementChild?.offsetWidth + 12; src = $('.i', car?.children[Math.round(car.scrollLeft / w)] ?? document.createElement('i'))?.src; }
  else if (S.tab === 'soir') src = $('#eve .i')?.src;
  if (src === moodUrl) return;
  moodUrl = src;
  const box = $('#ambient'); $$('.on', box).forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 1200); });
  if (!src) return;
  const im = new Image(); im.referrerPolicy = 'no-referrer'; im.alt = ''; im.src = src; box.append(im);
  im.decode().then(() => im.src === moodUrl && im.classList.add('on'), () => im.remove());
}

/* ---------- Rendu et onglets ---------- */
const TABS = [['live', 'En direct', 'live'], ['soir', 'Ce soir', 'moon'], ['chaines', 'Chaînes', 'grid'], ['liste', 'Ma liste', 'mark']];
function dock() {
  $('#dock').hidden = false;
  const n = TABS.findIndex(t => t[0] === S.tab), b = (t, cls = '') => `<button class="${cls}" data-act="tab" data-t="${t[0]}" ${S.tab === t[0] ? 'aria-current="page"' : ''} aria-label="${t[1]}">${ic(t[2])}${cls ? '' : t[1]}</button>`;
  if (!$('#tabs').firstChild) $('#tabs').innerHTML = `<div class="grp glass">${TABS.map(t => b(t)).join('')}</div>${b(['search', 'Recherche', 'search'], 'srch glass')}`;
  $$('#tabs button').forEach(x => x.dataset.t === S.tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  const g = $('#tabs .grp'); g.classList.toggle('none', n < 0); if (n >= 0) g.style.setProperty('--n', n);
  $('#ruler').hidden = S.tab !== 'live';
}
function draw(anim) {
  if (!IX) return;
  const m = $('#main'); m.className = S.tab + (anim ? ' enter' : ''); m.innerHTML = V[S.tab](); dock();
  if (S.tab === 'live') { ruler(); paint(); $('#car').addEventListener('scroll', () => { clearTimeout(mood.t); mood.t = setTimeout(mood, 140); }, { passive: true }); }
  else mood();
}
function tab(t) {
  if (t === S.tab) { if (t === 'live' && !S.live) goTo(now(), true); scrollTo({ top: 0, behavior: 'smooth' }); if (t === 'search') { S.genre = null; S.q = ''; draw(); $('#q').focus(); } return; }
  S.y[S.tab] = scrollY; S.tab = t; draw(true); scrollTo(0, S.y[t] ?? 0);
}
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 12), { passive: true });
let toastT; const toast = s => { const el = $('#toast'); el.textContent = s; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1900); };

/* ---------- Couches : le geste retour d'iOS les referme ---------- */
const layers = [];
function push(html, from) {
  const el = document.createElement('div'); el.className = 'layer'; el.innerHTML = html; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  // Une image déjà en cache finit de charger avant d'entrer dans la page : son événement est perdu.
  const mount = () => { $('#layers').append(el); $$('.i', el).forEach(i => i.complete && i.naturalWidth && i.classList.add('ok')); document.body.classList.add('locked'); };
  const src = from && $('.pic', from), dst = $('.hero', el);
  layers.push({ el, focus: document.activeElement });
  history.pushState({ l: layers.length }, '');
  if (document.startViewTransition && src && dst && !calm.matches && !document.hidden) {
    src.style.viewTransitionName = 'hero'; el.classList.add('vt');
    const vt = document.startViewTransition(() => { src.style.viewTransitionName = ''; dst.style.viewTransitionName = 'hero'; mount(); });
    vt.finished.catch(() => {}).finally(() => { dst.style.viewTransitionName = ''; });
    vt.ready.catch(() => {});
  } else mount();
  return el;
}
addEventListener('popstate', e => { while (layers.length > (e.state?.l ?? 0)) {
  const { el, focus } = layers.pop();
  if (e.hasUAVisualTransition || calm.matches) el.remove(); else { el.classList.add('closing'); $('iframe', el)?.remove(); setTimeout(() => el.remove(), 380); }
  if (!layers.length) document.body.classList.remove('locked');
  focus?.isConnected && focus.focus({ preventScroll: true });
} });
const close = () => layers.length && history.back();
addEventListener('keydown', e => { if (e.key === 'Escape') close(); const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s && layers.length) layers.at(-1).el.zap?.(s); });

/* ---------- Zapper : chaîne précédente ou suivante, dans l'ordre de l'app (favoris d'abord) ---------- */
const around = (id, step, ok) => { const l = ordered(), i = l.findIndex(c => c.id === id); for (let k = 1; k < l.length; k++) { const c = l[(i + step * k + l.length * k) % l.length]; if (ok(c)) return c; } };
const zapBar = (id, title) => {
  const side = (c, step) => c ? `<button data-act="zap" data-step="${step}" data-c="${c.id}" aria-label="Chaîne ${step < 0 ? 'précédente' : 'suivante'} : ${esc(c.name)}">${ic(step < 0 ? 'back' : 'next')}${logo(c)}<span><b class="clip">${esc(c.name)}</b><span class="clip">${esc(title(c))}</span></span></button>` : '';
  const ok = c => !!title(c);
  return `<nav class="zap glass" aria-label="Changer de chaîne">${side(around(id, -1, ok), -1)}${side(around(id, 1, ok), 1)}</nav>`;
};
/** Glissement horizontal, hors des zones qui défilent déjà et du bord gauche réservé au retour d'iOS. */
function swipe(area, moved, go) {
  let x0 = null, y0, dx = 0;
  area.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = e.touches.length === 1 && t.clientX > 28 && !e.target.closest('.facts,.cast,.strip,.zap,iframe') ? t.clientX : null; y0 = t.clientY; dx = 0; }, { passive: true });
  area.addEventListener('touchmove', e => {
    if (x0 === null) return;
    const x = e.touches[0].clientX - x0, y = e.touches[0].clientY - y0;
    if (!dx) { if (Math.abs(y) > 8 && Math.abs(y) >= Math.abs(x)) { x0 = null; return; } if (Math.abs(x) < 12) return; }
    if (e.cancelable) e.preventDefault();
    dx = x || .1; const m = moved(); m.style.animation = m.style.transition = 'none'; m.style.transform = `translateX(${dx * .55}px)`; m.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 500);
  }, { passive: false });
  const end = e => { if (x0 === null || !dx) return; x0 = null; const m = moved(), ok = e.type === 'touchend' && Math.abs(dx) > 64; if (!ok || !go(dx < 0 ? 1 : -1)) { m.style.transition = '.35s cubic-bezier(.32,.72,0,1)'; m.style.transform = m.style.opacity = ''; } dx = 0; };
  area.addEventListener('touchend', end); area.addEventListener('touchcancel', end);
}
const slide = (els, step) => calm.matches || els.forEach(x => x?.animate([{ opacity: 0, transform: `translateX(${step * 70}px)` }, {}], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' }));

/** L'heure de référence reste la même d'une chaîne à l'autre : maintenant si le programme est en cours, sinon peu après son début. */
const moment = p => { const n = now(); return p.s <= n && p.e > n ? n : Math.min(p.s + 600, (p.s + p.e) / 2); };
function sheetHtml(p, t) {
  const c = byId.get(p.c), n = now(), on = p.s <= n && p.e > n, isSaved = saved.some(x => x.id === p.id), nx = after(p);
  const again = [...progs.values()].filter(q => q.id !== p.id && q.e > n && q.t === p.t && (q.st ?? '') === (p.st ?? '')).sort((a, b) => a.s - b.s).slice(0, 4);
  const facts = [[dur(p.e - p.s), 'Durée'], p.m?.n && [`<span class="note" style="font-size:20px">★ ${num(p.m.n)}</span>`, 'TMDB, sur 10'], p.n && [`<span class="note" style="font-size:20px">★ ${num(p.n)}</span>`, 'Guide TV, sur 5'], p.y && [esc(p.y), 'Année'], p.age && [`-${+p.age}`, 'Âge conseillé'], p.co && p.co.length < 15 && [esc(p.co), 'Origine']].filter(Boolean);
  const fic = p.k === 'film' || p.k === 'serie';
  const yt = p.m?.yt ? `<button class="cta" data-act="yt" data-yt="${esc(p.m.yt)}">${ic('play')}Bande-annonce</button>`
    : fic ? `<a class="cta" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${p.t} ${p.k === 'film' ? p.y ?? '' : 'série'} bande annonce vf`)}">${ic('play')}Bande-annonce</a>` : '';
  for (const s of [-1, 1]) { const q = around(c.id, s, x => at(x.id, t)); const u = q && at(q.id, t).i; if (u) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = u; } }
  return `${p.i ? `<img class="bgi" src="${esc(p.i)}" alt="" referrerpolicy="no-referrer">` : ''}
    <div class="scroll">${pic(p, 'hero', true)}<div class="body">
      <button class="chan" data-act="chan" data-c="${c.id}">${logo(c)}<span><span class="time">${on ? 'En ce moment' : `${dayName(dayKey(p.s))}, ${hm(p.s)}`}</span><br><span class="meta">${esc(c.name)} · ${hm(p.s)} – ${hm(p.e)}</span></span></button>
      <div><h1>${esc(p.t)}</h1>${p.st || p.ep || p.g ? `<p class="meta" style="margin-top:7px;font-size:16px">${dot([esc(p.g), esc(p.ep), esc(p.st)])}</p>` : ''}</div>
      ${on ? `<div class="bar" style="height:4px;--p:${((n - p.s) / (p.e - p.s)).toFixed(3)}"><i></i></div>` : ''}
      <div class="acts">${yt}<button class="cta soft" data-act="save" data-id="${esc(p.id)}" aria-pressed="${isSaved}">${ic(isSaved ? 'check' : 'mark')}<span>${isSaved ? 'Dans ma liste' : 'À voir'}</span></button></div>
      <div class="facts">${facts.map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
      <p class="syn">${p.d ? esc(p.d) : 'Pas de résumé communiqué par la chaîne.'}</p>
      ${p.rv ? `<h2>L'avis du guide</h2><p class="quote">${esc(p.rv)}</p>` : ''}
      ${p.dir || p.cast ? `<h2>Avec</h2><div class="cast">${[...(p.dir ?? []).map(d => [d, 'Réalisation']), ...(p.cast ?? [])].map(([a, r]) => `<div><i>${esc(a.split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</i>${esc(a)}${r ? `<span>${esc(r)}</span>` : ''}</div>`).join('')}</div>` : ''}
      ${again.length ? `<div><h2>Autres diffusions</h2>${again.map(q => row(q, dayName(dayKey(q.s)))).join('')}</div>` : ''}
      ${nx ? `<div><h2>Ensuite sur ${esc(c.name)}</h2>${row(nx)}</div>` : ''}
      ${navigator.share ? `<button class="cta soft" data-act="share" data-id="${esc(p.id)}">${ic('share')}Partager</button>` : ''}
    </div></div><span class="knob"></span><button class="x glass" data-act="close" aria-label="Fermer">${ic('x')}</button>${zapBar(c.id, x => at(x.id, t)?.t)}`;
}
function sheet(p, from) {
  const c = byId.get(p.c); if (!c) return;
  const t = moment(p), el = push(`<div class="dim" data-act="close"></div><div class="sheet" style="--c:${esc(c.color)}">${sheetHtml(p, t)}</div>`, from), sh = $('.sheet', el);
  let cur = c.id;
  el.zap = step => {
    const q = around(cur, step, x => at(x.id, t)); if (!q) return false;
    cur = q.id; sh.style.setProperty('--c', q.color); sh.innerHTML = sheetHtml(at(q.id, t), t); drag(el);
    slide([$('.hero', sh), $('.body', sh)], step); return true;
  };
  swipe(sh, () => $('.scroll', sh), el.zap); drag(el);
}
function drag(el) {
  // Tirer vers le bas pour fermer.
  const sh = $('.sheet', el), sc = $('.scroll', el); let y0 = null, x0, t0, dy = 0;
  sc.addEventListener('touchstart', e => { y0 = sc.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; t0 = e.timeStamp; dy = 0; }, { passive: true });
  sc.addEventListener('touchmove', e => {
    if (y0 === null) return;
    const d = e.touches[0].clientY - y0;
    if (!dy && (d < 0 || Math.abs(e.touches[0].clientX - x0) > d)) { if (Math.abs(d) > 4 || Math.abs(e.touches[0].clientX - x0) > 4) y0 = null; return; }
    if (e.cancelable) e.preventDefault();
    dy = Math.max(.1, d); sh.style.animation = 'none'; sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`;
    $('.dim', el).style.opacity = Math.max(.15, 1 - dy / 600);
  }, { passive: false });
  const end = e => { if (y0 === null || !dy) return; const fast = dy / (e.timeStamp - t0) > .55; y0 = null; sh.style.transition = 'transform .4s var(--ease)'; $('.dim', el).style.opacity = ''; if (dy > 130 || (fast && dy > 30)) close(); else sh.style.transform = ''; dy = 0; };
  sc.addEventListener('touchend', end); sc.addEventListener('touchcancel', end);
}

const pageHtml = (c, day) => `<div class="page" style="--c:${esc(c.color)}"><div class="phead"><div class="big-logo">${c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.name)}">` : `<h1>${esc(c.name)}</h1>`}</div><p class="meta">Canal ${c.num}</p></div><div class="strip">${IX.days.map(d => `<button class="pill" data-act="cday" data-c="${c.id}" data-d="${d}" aria-pressed="${d === day}">${dayName(d)}</button>`).join('')}</div><div class="slots"></div></div>
    <button class="x l glass" data-act="close" aria-label="Retour">${ic('back')}</button><button class="x glass ${isFav(c.id) ? 'on' : ''}" data-act="fav" data-c="${c.id}" aria-label="Favori" aria-pressed="${isFav(c.id)}">${ic('star')}</button>${zapBar(c.id, x => at(x.id, now())?.t ?? `Canal ${x.num}`)}`;
function channel(c) {
  const el = push(pageHtml(c, IX.days[0]));
  let cur = c;
  el.zap = step => {
    const q = around(cur.id, step, () => true); if (!q) return false;
    const day = $('.strip [aria-pressed=true]', el)?.dataset.d ?? IX.days[0], x = $('.strip', el).scrollLeft;
    cur = q; el.innerHTML = pageHtml(q, day); $('.page', el).style.animation = 'none'; slots(el, q, day); $('.strip', el).scrollLeft = x;
    slide([$('.big-logo', el), $('.slots', el)], step); return true;
  };
  swipe(el, () => $('.page', el), el.zap);
  slots(el, c, IX.days[0]);
}
function slots(el, c, d) {
  const n = now(), l = (byChan.get(c.id) ?? []).filter(p => dayKey(p.s) === d || (d === dayKey(n) && p.s <= n && p.e > n));
  $('.slots', el).innerHTML = l.map(p => { const cur = p.s <= n && p.e > n; return `<button class="slot ${p.e <= n ? 'past' : cur ? 'cur' : ''}" data-act="open" data-id="${esc(p.id)}"><span class="time">${hm(p.s)}</span><span style="min-width:0"><h3 class="two">${esc(p.t)}</h3><span class="meta clip" style="display:block">${dot([note(p), sub(p), dur(p.e - p.s)])}</span>${cur ? `<span class="bar" style="display:block;--p:${((n - p.s) / (p.e - p.s)).toFixed(3)}"><i></i></span>` : ''}</span>${p.i && p.e - p.s >= 1500 ? pic(p, 'thumb') : '<span></span>'}</button>`; }).join('') || empty('cloud', 'Pas encore de programme', "Le guide de ce jour n'est pas publié.");
  const cur = $('.slot.cur', el), page = $('.page', el);
  if (cur) page.scrollTop = Math.max(0, cur.offsetTop - innerHeight * .36);
}

/* ---------- Que regarder ? Une page par question : le geste retour revient à la précédente ---------- */
const KINDS = [...GENRES, ['mag', 'Magazines et infos', '#4a5568']];
const FINE = {
  policier: 'Policier', comedie: 'Comédie', action: 'Action et aventure', drame: 'Drame', sf: 'SF et fantastique', romance: 'Romance', horreur: 'Horreur', western: 'Western', histoire: 'Histoire', animation: 'Animation',
  nature: 'Nature et animaux', voyage: 'Voyage et découverte', societe: 'Société', science: 'Sciences', culture: 'Culture', crime: 'Affaires criminelles',
  jeu: 'Jeux', telerealite: 'Téléréalité', humour: 'Humour', musique: 'Musique', spectacle: 'Spectacle',
  football: 'Football', rugby: 'Rugby', tennis: 'Tennis', cyclisme: 'Cyclisme', moteurs: 'Sports mécaniques', hiver: "Sports d'hiver", combat: 'Combat', cuisine: 'Cuisine et art de vivre', politique: 'Politique', journal: 'Infos',
};
const WEIGHT = { film: 1.5, serie: 1, doc: 1, divertissement: .5, sport: .5, magazine: 0, jeunesse: -1, info: -4 };
const eveName = d => d === dayKey(now()) ? 'ce soir' : `${dayName(d) === 'Demain' ? 'demain' : f('long', paris(d, 12)).split(' ')[0]} soir`;
const bare = t => norm(t.replace(/\s+-\s+S\d+\s?E\d+.*$/i, '').replace(/\s+S\d+\s+\(.*$/i, '').replace(/\s+\([^()]*\)\s*$/, ''));
/** Candidats du moment (when « now ») ou de la soirée (« eve »), du plus au moins conseillé, un seul par titre. */
function ideas({ when, day, k, x }) {
  const n = now(), from = paris(day, 20, 40), to = paris(day, 24, 30), best = new Map();
  const gone = p => Math.max(0, (n - p.s) / (p.e - p.s)); // part déjà passée
  const fits = p => p.e > n && (when === 'now' ? p.s <= n + 1800 && gone(p) < .6 && p.e - n >= 900 : p.s >= from && p.s < to && gone(p) < .35);
  const primes = when === 'eve' && new Set(CH.map(c => prime(c.id, day, 1)?.id));
  const rank = p => WEIGHT[p.k] + (isFav(p.c) ? 3 : 0) + (score(p) ? score(p) - 6 : 0) + (p.i ? 1 : 0) + (p.new ? 1 : 0) + (p.e - p.s >= 2700 ? .5 : 0) + (primes && primes.has(p.id) ? 2 : 0) - gone(p) * 4 - (when === 'eve' ? Math.max(0, p.s - paris(day, 21, 30)) / 2400 : 0) - byId.get(p.c).num * .03;
  for (const p of progs.values()) {
    if (!(p.k in WEIGHT) || p.e - p.s < 1200 || !fits(p) || p.age >= 18 || !byId.has(p.c)) continue;
    const kind = p.k === 'info' || p.k === 'magazine' ? 'mag' : p.k;
    if ((k && kind !== k) || (x && !p.x?.includes(x))) continue;
    const key = bare(p.t), r = rank(p), old = best.get(key);
    // Plusieurs épisodes à la suite : on propose le premier, pas celui de minuit.
    if (!old || (old.p.c === p.c ? p.s < old.p.s : r > old.r)) best.set(key, { p, r, kind });
  }
  return [...best.values()].sort((a, b) => b.r - a.r);
}
const askLayer = body => push(`<div class="page askp">${body}</div><button class="x l glass" data-act="close" aria-label="Retour">${ic('back')}</button><button class="x glass" data-act="askend" aria-label="Fermer">${ic('x')}</button>`);
const askWhen = q => q.when === 'now' ? 'En ce moment' : eveName(q.day).replace(/^./, c => c.toUpperCase());
const plural = n => `${n} idée${n > 1 ? 's' : ''}`;
const tile = (attrs, label, n, color, icon) => `<button class="genre tap" style="--g:${color}" data-act="askgo" ${attrs}>${icon ? ic(icon) : ''}<span>${label}<small>${plural(n)}</small></span></button>`;
const anyTile = (attrs, n) => `<button class="any tap" data-act="askgo" ${attrs}>${ic('wand')}<span>Peu importe<small>${n > 1 ? `Choisis pour moi parmi ${plural(n)}` : 'Choisis pour moi'}</small></span>${ic('next')}</button>`;
function askKinds(q) {
  const l = ideas(q), both = q.day === dayKey(now()) && ideas({ ...q, when: q.when === 'now' ? 'eve' : 'now' }).length;
  return `<header class="head"><div><p>${q.day === dayKey(now()) ? f('long', now()) : f('long', paris(q.day, 12))}</p><h1>On regarde quoi&nbsp;?</h1></div></header>
    ${both ? `<div class="seg ${q.when === 'eve' ? 'b' : ''}"><button data-act="askwhen" data-w="now" aria-pressed="${q.when === 'now'}">En ce moment</button><button data-act="askwhen" data-w="eve" aria-pressed="${q.when === 'eve'}">Ce soir</button></div>` : ''}
    ${l.length ? `<div class="genres">${anyTile('data-any="1"', l.length)}${KINDS.map(g => [g, l.filter(i => i.kind === g[0]).length]).filter(x => x[1]).map(([g, n]) => tile(`data-k="${g[0]}"`, g[1], n, g[2], g[0])).join('')}</div>` : empty('moon', 'Rien à proposer', 'Le guide ne contient rien pour ce moment.')}`;
}
function askFine(q, l, gs) {
  const g = KINDS.find(x => x[0] === q.k);
  return `<header class="head"><div><p>${askWhen(q)} · ${g[1]}</p><h1>Plutôt quel genre&nbsp;?</h1></div></header>
    <div class="genres fine">${anyTile('data-any="1"', l.length)}${gs.map(([x, n]) => tile(`data-x="${x}"`, FINE[x], n, g[2])).join('')}</div>`;
}
function askResult(q, i = 0) {
  const l = ideas(q), g = KINDS.find(x => x[0] === q.k), top = l[i % l.length]?.p, n = now();
  const since = p => p.s <= n ? 'Depuis' : '';
  const head = `<header class="head"><div><p>${[askWhen(q), q.x && g[1]].filter(Boolean).join(' · ')}</p><h1>${q.x ? FINE[q.x] : g ? g[1] : 'Notre idée pour toi'}</h1></div></header>`;
  if (!top) return head + empty('moon', 'Plus rien à proposer', 'Ces programmes viennent de se terminer. Reviens en arrière pour choisir autre chose.');
  const rest = [...l.slice(i % l.length + 1), ...l.slice(0, i % l.length)].slice(0, 12).map(x => x.p);
  // Un genre pointu donne parfois un seul titre : on élargit, en le disant.
  const wide = q.x && l.length < 4 ? ideas({ ...q, x: null }).map(x => x.p).filter(p => !l.some(y => bare(y.p.t) === bare(p.t))).slice(0, 6) : [];
  const c = byId.get(top.c);
  return `${head}<div class="pick"><button class="big tap" data-act="open" data-id="${esc(top.id)}">${pic(top, '', true)}${logo(c)}<span class="badge glass">${top.s <= n ? `Encore ${dur(Math.max(60, top.e - n))}` : hm(top.s)}</span><span class="txt"><h3 class="two">${esc(top.t)}</h3><span class="meta clip">${dot([note(top), sub(top), dur(top.e - top.s)])}</span>${top.d ? `<span class="meta why">${esc(top.d)}</span>` : ''}</span></button>
    ${l.length > 1 ? `<button class="cta soft" data-act="asknext">${ic('wand')}Une autre idée</button>` : ''}</div>
    ${rest.length ? `<div><h2>Aussi possible</h2>${rest.map(p => row(p, since(p))).join('')}</div>` : ''}
    ${wide.length ? `<div><h2>Dans les autres ${g[1].toLowerCase()}</h2>${wide.map(p => row(p, since(p))).join('')}</div>` : ''}`;
}
const askOpen = (q, body) => { askLayer(body).ask = { ...q, i: 0 }; };
const topAsk = b => { const el = b.closest('.layer'); return el === layers.at(-1)?.el ? el : null; }; // un double appui ne doit pas ouvrir deux pages

/* ---------- Actions ---------- */
function setFavs(l) { favs = l; store.set('favs', l); }
const findP = id => progs.get(id) ?? saved.find(p => p.id === id);
const A = {
  tab: b => tab(b.dataset.t), close,
  now: () => goTo(now(), true),
  open: b => { const p = findP(b.dataset.id); p && sheet(p, b); },
  chan: b => channel(byId.get(b.dataset.c)),
  day: b => { S.day = b.dataset.d; const x = $('.strip').scrollLeft; draw(); $('.strip').scrollLeft = x; $('#eve').animate?.([{ opacity: 0, transform: 'translateY(12px)' }, {}], { duration: 320, easing: 'cubic-bezier(.32,.72,0,1)' }); },
  part: b => {
    if (S.part === +b.dataset.n) return;
    S.part = +b.dataset.n; $('.seg').classList.toggle('b', S.part === 2); $$('.seg button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.n === S.part));
    const tmp = document.createElement('template'); tmp.innerHTML = V.soir(); $('#eve').replaceWith(tmp.content.querySelector('#eve')); mood();
    $('#eve').animate?.([{ opacity: 0, transform: `translateX(${S.part === 2 ? 40 : -40}px)` }, {}], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' });
  },
  ask: b => {
    if (layers.length) return;
    const today = dayKey(now()), day = b.dataset.d ?? today, h = +hm(now()).slice(0, 2), q = { when: day === today && (h < 5 || h >= 23) ? 'now' : 'eve', day };
    if (day === today && !ideas(q).length) q.when = q.when === 'now' ? 'eve' : 'now';
    askOpen(q, askKinds(q));
  },
  askwhen: b => { const el = topAsk(b); if (!el || el.ask.when === b.dataset.w) return; el.ask.when = b.dataset.w; $('.page', el).innerHTML = askKinds(el.ask); $('.genres', el)?.animate?.([{ opacity: 0, transform: `translateX(${b.dataset.w === 'eve' ? 40 : -40}px)` }, {}], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' }); },
  askgo: b => {
    const el = topAsk(b); if (!el) return;
    const q = { ...el.ask, ...(b.dataset.k && { k: b.dataset.k }), ...(b.dataset.x && { x: b.dataset.x }) };
    if (b.dataset.k) {
      const l = ideas(q), n = {}; for (const { p } of l) for (const x of p.x ?? []) if (FINE[x]) n[x] = (n[x] ?? 0) + 1;
      const gs = Object.entries(n).sort((a, b) => b[1] - a[1]);
      if (gs.length > 1 && l.length > 3) return askOpen(q, askFine(q, l, gs)); // trop peu de choix : la deuxième question ne sert à rien
    }
    askOpen(q, askResult(q));
  },
  asknext: b => { const el = topAsk(b); if (!el) return; $('.page', el).innerHTML = askResult(el.ask, ++el.ask.i); $('[data-act=asknext]', el)?.focus({ preventScroll: true }); slide([$('.big', el)], 1); },
  askend: () => { const n = layers.filter(l => l.el.ask).length; n && history.go(-n); },
  cday: b => { const el = b.closest('.layer'); $$('.strip .pill', el).forEach(x => x.setAttribute('aria-pressed', x === b)); slots(el, byId.get(b.dataset.c), b.dataset.d); if (b.dataset.d !== dayKey(now())) $('.page', el).scrollTop = 0; },
  fav: b => {
    const id = b.dataset.c, on = !isFav(id), name = byId.get(id).name;
    setFavs(on ? [...(favs ?? []), id] : favs.filter(x => x !== id));
    toast(on ? `${name} ajoutée aux favoris` : `${name} retirée des favoris`);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const zb = $('.zap', b.closest('.layer') ?? document.createElement('i'));
    if (zb) zb.outerHTML = zapBar(id, x => at(x.id, now())?.t ?? `Canal ${x.num}`); // l'ordre vient de changer
    if (b.closest('.layer')) draw(); else if (document.startViewTransition && !calm.matches) document.startViewTransition(() => draw()); else draw();
  },
  save: b => {
    const p = findP(b.dataset.id), had = saved.some(x => x.id === p.id);
    saved = had ? saved.filter(x => x.id !== p.id) : [...saved, p]; saved = saved.filter(x => x.e > now() - 86400); store.set('saved', saved);
    b.innerHTML = `${ic(had ? 'mark' : 'check')}<span>${had ? 'À voir' : 'Dans ma liste'}</span>`; b.setAttribute('aria-pressed', !had);
    if (S.tab === 'liste') draw();
  },
  share: b => { const p = findP(b.dataset.id); navigator.share({ title: p.t, text: `${p.t}, ${dayName(dayKey(p.s)).toLowerCase()} à ${hm(p.s)} sur ${byId.get(p.c).name}` }).catch(() => {}); },
  zap: b => { const l = b.closest('.layer'), step = +b.dataset.step; if (l.zap(step)) $(`.zap [data-step="${step}"]`, l)?.focus({ preventScroll: true }); },
  yt: b => { const h = $('.hero', b.closest('.sheet')); h.classList.add('vid'); h.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&playsinline=1&rel=0&hl=fr" title="Bande-annonce" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`; b.remove(); h.parentElement.scrollTo({ top: 0, behavior: 'smooth' }); },
  genre: b => { S.genre = b.dataset.g ?? null; S.more = 60; $('#res').innerHTML = results(); scrollTo(0, 0); },
  more: () => { S.more += 60; $('#res').innerHTML = results(); },
  pick: b => { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); const n = $$('.wall .on').length; $('.foot .cta').textContent = n ? `Continuer avec ${n} chaîne${n > 1 ? 's' : ''}` : 'Passer'; },
  done: () => { setFavs($$('.wall .on').map(x => x.dataset.c)); leave(); },
  web: () => { store.set('web', 1); $('.wel').remove(); choose(); },
  retry: () => boot(),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); b && A[b.dataset.act]?.(b); });
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; S.more = 60; $('#res').innerHTML = results(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') e.target.blur(); });

/* Réordonner les favoris au doigt */
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grab'); if (!g) return;
  e.preventDefault(); const el = g.closest('.row'), box = $('#favs'); g.setPointerCapture(e.pointerId); el.classList.add('drag');
  let y0 = e.clientY;
  const mv = ev => {
    let d = ev.clientY - y0; const h = el.offsetHeight, prev = el.previousElementSibling, next = el.nextElementSibling;
    if (d > h / 2 && next) { next.after(el); y0 += h; d -= h; slide(next, h); } else if (d < -h / 2 && prev) { prev.before(el); y0 -= h; d += h; slide(prev, -h); }
    el.style.transform = `translateY(${d}px) scale(1.02)`;
  };
  const slide = (n, h) => n.animate([{ transform: `translateY(${h}px)` }, {}], { duration: 220, easing: 'ease-out' });
  const up = () => { g.removeEventListener('pointermove', mv); el.classList.remove('drag'); el.style.transform = ''; setFavs([...box.children].map(r => r.dataset.c)); };
  g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', up, { once: true });
});

/* ---------- Premier lancement ---------- */
function install() {
  document.body.insertAdjacentHTML('beforeend', `<section class="wel"><img class="icon" src="icons/icon-180.png" alt=""><h1>Installe Programme TV</h1><p>Trois gestes, sans App Store.</p>
    <ol class="steps"><li class="glass">${ic('share')}<span>Touche <b>Partager</b> dans Safari. S'il est caché, il est dans le menu <b>•••</b>.</span></li><li class="glass">${ic('plus')}<span>Choisis <b>Sur l'écran d'accueil</b>, au besoin sous <b>En voir plus</b>.</span></li><li class="glass">${ic('check')}<span>Touche <b>Ajouter</b>, puis ouvre l'app depuis son icône.</span></li></ol>
    <div class="foot"><button class="cta soft" data-act="web">Continuer dans Safari</button></div></section>`);
}
function choose() {
  if (favs) return;
  document.body.insertAdjacentHTML('beforeend', `<section class="wel"><h1>Tes chaînes, d'abord</h1><p>Choisis tes favorites. Elles passeront toujours en premier.</p><div class="wall">${CH.map(c => `<button data-act="pick" data-c="${c.id}" style="--c:${esc(c.color)}" aria-label="${esc(c.name)}" aria-pressed="false">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : `<b>${esc(c.name)}</b>`}${ic('star')}</button>`).join('')}</div><div class="foot"><button class="cta" data-act="done">Passer</button></div></section>`);
}
function leave() { const w = $('.wel'), a = w.animate([{}, { opacity: 0, transform: 'scale(1.06)' }], { duration: calm.matches ? 1 : 380, easing: 'ease-in' }); a.onfinish = () => w.remove(); draw(true); }

async function boot() {
  $('#main').innerHTML = `<header class="head"><h1>En direct</h1></header><div class="sk" style="height:350px;border-radius:28px"></div>${'<div class="sk" style="height:66px"></div>'.repeat(4)}`;
  try {
    await load();
    // Lien direct vers un programme, posé par le widget : #tf1-1798574400
    const linked = progs.get(location.hash.slice(1));
    if (linked) { history.replaceState({ l: 0 }, '', location.pathname); sheet(linked); }
    else if (!$('.wel')) { if (navigator.standalone === false && !store.get('web')) install(); else choose(); }
  } catch (e) {
    console.error(e);
    if (!IX) $('#main').innerHTML = empty('cloud', 'Pas de connexion', "Le guide n'a pas pu être chargé.", '<button class="cta" data-act="retry" style="margin-top:14px">Réessayer</button>');
  }
}
history.replaceState({ l: 0 }, '');
setInterval(() => { if (document.hidden) return; if (S.tab === 'live' && S.live && IX) goTo(now()); paint(); }, 20000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !IX) return;
  if (now() - loadedAt > 3600) load().catch(() => {}); // hors ligne : on garde ce qu'on a
  if (S.tab === 'live' && S.live) { if (now() - R0 > 5 * 3600) ruler(); else goTo(now()); paint(); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
