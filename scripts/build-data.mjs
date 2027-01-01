// Télécharge le guide XMLTV de la TNT et écrit data/*.json.
//   node scripts/build-data.mjs [fichier.xml|.gz] [dossier de sortie]
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { parse, day, paris } from './xmltv.mjs';
import { enrich } from './tmdb.mjs';
import { fine } from './genres.mjs';

const SRC = process.argv[2] || process.env.XMLTV_URL || 'https://xmltvfr.fr/xmltv/xmltv_tnt.xml.gz';
const OUT = process.argv[3] || 'data', CACHE = '.cache/tmdb.json';

let buf = /^https?:/.test(SRC)
  ? await fetch(SRC, { signal: AbortSignal.timeout(120000) }).then(async r => { if (!r.ok) throw new Error(`${SRC} : ${r.status}`); return Buffer.from(await r.arrayBuffer()); })
  : await readFile(SRC);
if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);

const channels = JSON.parse(await readFile('channels.json', 'utf8'));
const { programs, icons, found } = parse(buf.toString('utf8'), channels);
// Un guide vide ou tronqué ne doit jamais remplacer le bon.
if (programs.length < 500 || found.size < 15) throw new Error(`Guide incomplet : ${programs.length} programmes, ${found.size} chaînes`);

if (process.env.TMDB_KEY) {
  const cache = await readFile(CACHE, 'utf8').then(JSON.parse, () => ({}));
  await enrich(programs, process.env.TMDB_KEY.trim(), cache);
  await mkdir('.cache', { recursive: true });
  await writeFile(CACHE, JSON.stringify(cache));
}
fine(programs);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const today = day(Date.now() / 1000), days = {};
for (const p of programs) for (const d of new Set([day(p.s), day(p.e - 1)])) if (d >= today) (days[d] ??= []).push(p);
// Le dernier jour peut n'être qu'un débord de nuit.
const names = Object.keys(days).sort().filter(d => days[d].length > found.size * 3);
for (const d of names) await writeFile(`${OUT}/${d}.json`, JSON.stringify(days[d]));
await writeFile(`${OUT}/index.json`, JSON.stringify({
  at: Math.floor(Date.now() / 1000), days: names, tmdb: !!process.env.TMDB_KEY,
  channels: channels.filter(c => found.has(c.id)).map(({ match, logo, ...c }) => ({ ...c, logo: logo ? `logos/${logo}.png` : icons[c.id] ?? null })),
}));
// Résumé léger pour le widget : 36 h, une ligne par programme [chaîne, début, fin, titre, note sur 10, 1 = première partie de soirée].
const t = Date.now() / 1000, evening = new Set();
for (const c of found) {
  const l = programs.filter(p => p.c === c);
  for (const d of names.slice(0, 3)) {
    const at = paris(d, 21, 20), on = l.find(p => p.s <= at && p.e > at);
    const one = on && on.e < at + 900 ? l.find(p => p.s >= on.e - 60 && p !== on) ?? on : on;
    if (one) evening.add(one);
  }
}
await writeFile(`${OUT}/widget.json`, JSON.stringify({ at: Math.floor(t), p: programs.filter(p => p.e > t && p.s < t + 129600 && (p.e - p.s >= 1200 || evening.has(p)))
  .map(p => [p.c, p.s, p.e, p.t, p.m?.n ?? (p.n ? p.n * 2 : 0), evening.has(p) ? 1 : 0]) }));
const n = f => programs.filter(f).length;
console.log(`${programs.length} programmes, ${found.size} chaînes, jours ${names.join(' ')}`);
console.log(`image ${n(p => p.i)}, résumé ${n(p => p.d)}, note guide ${n(p => p.n)}, note TMDB ${n(p => p.m?.n)}, bande-annonce ${n(p => p.m?.yt)}`);
const fic = programs.filter(p => (p.k === 'film' || p.k === 'serie') && p.e - p.s >= 1200);
console.log(`genre précis : ${fic.filter(p => p.x).length} films et séries sur ${fic.length}`);
console.log('Chaînes absentes du flux :', channels.filter(c => !found.has(c.id)).map(c => c.name).join(', ') || 'aucune');
