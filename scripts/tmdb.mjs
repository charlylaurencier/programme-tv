// Notes et bandes-annonces TMDB, facultatives : sans clé, l'app marche sans.
import { norm } from './xmltv.mjs';
const API = 'https://api.themoviedb.org/3';

export async function enrich(programs, key, cache, log = console.log) {
  const bearer = key.length > 60;
  const get = async (path, q = {}) => {
    const u = new URL(API + path);
    for (const [k, v] of Object.entries({ language: 'fr-FR', ...q, ...(bearer ? {} : { api_key: key }) })) u.searchParams.set(k, v);
    for (let i = 0; ; i++) {
      const r = await fetch(u, { headers: bearer ? { authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(15000) });
      if (r.ok) return r.json();
      if (r.status !== 429 || i > 3) throw new Error(`TMDB ${r.status}`);
      await new Promise(f => setTimeout(f, 2000 * (i + 1)));
    }
  };
  const groups = new Map();
  for (const p of programs) if (p.k === 'film' || p.k === 'serie') {
    const k = `${p.k}|${norm(p.t)}|${p.k === 'film' ? p.y ?? '' : ''}`;
    groups.has(k) ? groups.get(k).push(p) : groups.set(k, [p]);
  }
  const week = 7 * 864e5, now = Date.now();
  let hit = 0;
  const lookup = async (k, p) => {
    const old = cache[k];
    if (old && now - old.at < week && (!old.v || old.v.gi)) return old.v;
    const type = p.k === 'film' ? 'movie' : 'tv';
    const { results = [] } = await get(`/search/${type}`, { query: p.t });
    // Correspondance stricte : mieux vaut aucune note qu'une note d'un autre film.
    const same = results.filter(r => [r.title, r.original_title, r.name, r.original_name].some(n => n && norm(n) === norm(p.t)));
    const year = r => +(r.release_date ?? r.first_air_date ?? '').slice(0, 4);
    const ok = type === 'movie' ? (p.y ? same.filter(r => Math.abs(year(r) - p.y) <= 1) : same.length === 1 ? same : []) : same;
    const best = ok.sort((a, b) => b.vote_count - a.vote_count)[0];
    let v = null;
    if (best) {
      const { results: vids = [] } = await get(`/${type}/${best.id}/videos`, { include_video_language: 'fr,en' });
      const score = x => (x.iso_639_1 === 'fr' ? 4 : 0) + (x.type === 'Trailer' ? 2 : 0) + (x.official ? 1 : 0);
      const yt = vids.filter(x => x.site === 'YouTube' && /Trailer|Teaser/.test(x.type)).sort((a, b) => score(b) - score(a))[0];
      v = { id: `${type}/${best.id}`, gi: best.genre_ids ?? [], ...(best.vote_count >= 20 && { n: Math.round(best.vote_average * 10) / 10 }), ...(yt && { yt: yt.key }), ...(best.backdrop_path && { bg: best.backdrop_path }) };
    }
    cache[k] = { at: now, v };
    return v;
  };
  const queue = [...groups];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let g; (g = queue.pop());) {
      try { const v = await lookup(g[0], g[1][0]); if (v) { hit++; for (const p of g[1]) { p.m = v; if (!p.i && v.bg) p.i = `https://image.tmdb.org/t/p/w780${v.bg}`; } } }
      catch (e) { log(`TMDB ignoré pour « ${g[1][0].t} » : ${e.message}`); if (/401/.test(e.message)) queue.length = 0; }
    }
  }));
  for (const k in cache) if (now - cache[k].at > 4 * week) delete cache[k];
  log(`TMDB : ${hit}/${groups.size} titres reconnus`);
}
