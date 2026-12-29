// Lecture du format XMLTV et mise en forme pour l'app. Aucune dépendance.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
    e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m)
  .trim();
export const norm = s => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' et ').replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '');

const attrs = s => Object.fromEntries([...(s ?? '').matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1], decode(m[2] ?? m[3])]));
const all = (x, tag) => [...x.matchAll(new RegExp(`<${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}>)`, 'g'))].map(m => ({ a: attrs(m[1]), v: m[2] ?? '' }));
const text = (x, tag) => { const n = all(x, tag)[0]; return n ? decode(n.v) : ''; };

/** "20261229211000 +0100" -> secondes epoch */
export function time(s) {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-])?(\d\d)?(\d\d)?/.exec(s ?? '');
  if (!m) return NaN;
  const off = m[7] ? (m[7] === '-' ? -1 : 1) * (+m[8] * 60 + +m[9]) : 0;
  return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) / 1000 - off * 60;
}

const KINDS = [
  ['film', /^(tele)?films?|^cinema|^courts?.metrage/], ['serie', /serie|feuilleton|sitcom|soap|manga/],
  ['jeunesse', /jeunesse|enfant|dessin anime|animation/],
  ['sport', /sport|football|rugby|tennis|cyclisme|cyclo|automobilisme|mma|flechettes|precision|basket|handball|multisport|ski\b|biathlon|boxe|auto\b|moto\b/],
  ['doc', /\bdoc\b|docu|decouverte|nature|histoire|reportage/], ['info', /infos?\b|informations?|journal|actualite|politique|meteo|debat/],
  ['divertissement', /divertissement|jeux?\b|tele-? ?realite|spectacle|humour|variete|musique|concert|theatre|opera|cirque|ballet|clips|one man/],
  ['magazine', /magazine|emission|talk|societe|mag\b|cuisine|gastronomie|art de vivre|culture|interview|services/],
];
const FICTION = /^(drame|comedie|action|policier|thriller|western|science-?fiction|horreur|fantastique|aventure|romance|suspense|guerre|fiction|biographie)/;
const MAYBE = /^(animation|jeunesse|histoire|autre|dessin anime)/;
/** Beaucoup de films arrivent sous « Drame » ou « Animation » : on tranche avec la durée, l'épisode et le générique. */
export function kind(cats, { mins = 0, ep, st, crew } = {}) {
  const first = (cats[0] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (FICTION.test(first)) return mins >= 65 && !ep && !st ? 'film' : 'serie';
  if (MAYBE.test(first) && mins >= 70 && !ep && !st && crew) return 'film';

  const plain = cats.map(c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  // La première catégorie est la plus précise ; un mot entier évite « automne » -> auto.
  for (const c of plain) for (const [k, re] of KINDS) if (new RegExp(`\\b(?:${re.source})`).test(c)) return k;
  return 'autre';
}

export function parse(xml, channels) {
  const byKey = new Map(channels.flatMap(c => c.match.map(m => [m, c])));
  const ids = new Map(), icons = {};
  for (const { a, v } of all(xml, 'channel')) {
    const names = [...all(v, 'display-name').map(n => decode(n.v)), a.id.replace(/\.\w{2,3}$/, '')];
    const c = names.map(n => byKey.get(norm(n))).find(Boolean);
    if (!c) continue;
    ids.set(a.id, c);
    icons[c.id] ??= all(v, 'icon')[0]?.a.src;
  }
  const seen = new Set(), programs = [];
  for (const { a, v } of all(xml, 'programme')) {
    const c = ids.get(a.channel), s = time(a.start), e = time(a.stop);
    if (!c || !(e > s)) continue;
    const id = `${c.id}-${s}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const raw = all(v, 'category').map(n => decode(n.v).replace(/<[^>]+>/g, '').trim()).filter(Boolean);
    const cats = raw.filter(x => !/^(in[ée]dit|autre|divers|programme ind[ée]termin[ée]|a d[ée]couvrir)$/i.test(x));
    const credits = all(v, 'credits')[0]?.v ?? '';
    const people = t => all(credits, t).map(n => n.a.role ? [decode(n.v), n.a.role] : [decode(n.v)]).filter(p => p[0]);
    const p = { id, c: c.id, s, e, t: text(v, 'title') || 'Programme' };
    const put = (key, val) => { if (Array.isArray(val) ? val.length : val) p[key] = val; };
    put('st', text(v, 'sub-title'));
    put('d', text(v, 'desc').replace(/\s*\n\s*/g, '\n'));
    put('g', cats[0]);
    // L'icône de <rating> est un pictogramme d'âge, pas une image du programme.
    const outside = v.replace(/<rating[\s\S]*?<\/rating>/g, '');
    p.i = all(outside, 'icon').map(n => n.a.src).find(u => /^https?:/.test(u ?? ''))?.replace(/^http:/, 'https:')
      .replace(/(kaltura\.com\/.*\/width\/)640\/height\/360$/, '$11280/height/720');
    if (!p.i) delete p.i;
    put('y', /\d{4}/.exec(text(v, 'date'))?.[0]);
    put('co', text(v, 'country').replace(/^./, x => x.toUpperCase()));
    put('dir', people('director').map(x => x[0]).slice(0, 3));
    put('cast', [...people('actor'), ...people('presenter'), ...people('guest')].slice(0, 12));
    const ep = /^\s*(\d*)[^.]*\.\s*(\d*)/.exec(all(v, 'episode-num').find(n => (n.a.system ?? 'xmltv_ns') === 'xmltv_ns')?.v ?? '');
    if (ep && (ep[1] || ep[2])) put('ep', [ep[1] && `S${+ep[1] + 1}`, ep[2] && `É${+ep[2] + 1}`].filter(Boolean).join(' '));
    p.k = kind(cats, { mins: (e - s) / 60, ep: p.ep, st: p.st, crew: p.dir && p.cast });
    const age = /(\d+)/.exec(text(all(v, 'rating')[0]?.v ?? '', 'value'))?.[1];
    if (+age >= 10) p.age = +age;
    const star = /([\d.,]+)\s*\/\s*(\d+)/.exec(text(all(v, 'star-rating')[0]?.v ?? '', 'value'));
    if (star && +star[2]) { const n = Math.round(parseFloat(star[1].replace(',', '.')) / star[2] * 50) / 10; if (n > 0 && n <= 5) p.n = n; }
    put('rv', text(v, 'review'));
    if (/<premiere|<new[\s/>]/.test(v) || raw.some(x => /^in[ée]dit$/i.test(x))) p.new = 1;
    programs.push(p);
  }
  programs.sort((a, b) => a.s - b.s);
  return { programs, icons, found: new Set([...ids.values()].map(c => c.id)) };
}

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
export const day = s => fmt.format(new Date(s * 1000));

/** Heure de Paris d'un jour « AAAA-MM-JJ » -> secondes epoch, heure d'été comprise. */
export function paris(d, h, m = 0) {
  const [Y, M, D] = d.split('-').map(Number), guess = Date.UTC(Y, M - 1, D, h, m) / 1000;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(guess * 1000)).map(x => [x.type, +x.value]));
  return 2 * guess - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 1000;
}
