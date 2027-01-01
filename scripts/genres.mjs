// Genre fin de chaque programme (p.x), pour l'écran « Que regarder ce soir ? ».
// Ordre de confiance : catégories du guide, autres diffusions du même titre, TMDB, séries connues, puis mots sans ambiguïté du résumé.
export const norm = s => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' et ').replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '');
const flat = s => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FIC = [
  ['policier', /polici|thriller|suspense|crimin|espionnage|judiciaire/], ['comedie', /comedie|humour|humoristique|sitcom|comique/],
  ['horreur', /horreur|epouvante/], ['sf', /science.?fiction|\bsf\b|fantastique|fantasy/], ['western', /western/],
  ['action', /action|aventure|catastrophe|arts martiaux/], ['romance', /romance|romantique|sentimental|a l'eau de rose/],
  ['histoire', /histoire|historique|guerre|biograph|biopic|peplum/], ['animation', /animation|manga|dessin anime/], ['drame', /drame|dramatique|melodram/],
];
const DIV = [['musique', /musi|concert|clip|variete|opera|classique|pop\b|jazz/], ['jeu', /\bjeux?\b/], ['telerealite', /realite/], ['humour', /humour|one man/], ['spectacle', /spectacle|theatre|cirque|ballet|danse|opera/]];
const RULES = {
  film: FIC, serie: FIC, divertissement: DIV,
  doc: [['crime', /justice|crimin|fait.? divers|police/], ['nature', /nature|animal|environnement/], ['histoire', /histoire|historique|civilisation/], ['voyage', /decouverte|voyage/], ['science', /scien|technique|sante/],
    ['culture', /culturel|cinema|musique|\barts?\b|litterature|medias/], ['societe', /societe|politique|reportage/]],
  sport: [['football', /football/], ['rugby', /rugby/], ['tennis', /tennis/], ['cyclisme', /cycl/], ['moteurs', /automobil|formule 1|moto|mecanique|rallye/], ['hiver', /biathlon|\bski\b|patinage/], ['combat', /\bmma\b|boxe|combat|judo/]],
  magazine: [['cuisine', /art de vivre|cuisine|gastronom|jardin/], ['culture', /cultur|cinema|litteraire|musical|talk|interview/], ['societe', /societe|service|scien|sante/]],
  info: [['politique', /politiq|debat|parlement/], ['societe', /magazine d'information|magazine d'actu/], ['journal', /info|journal|actualite/]],
};
// Les intitulés du sport sont trop vagues, le titre l'est moins.
const TITLE = { sport: [['football', /football|foot\b|ligue 1|ligue des champions/], ['rugby', /rugby|top 14|pro d2/], ['moteurs', /rallye|automoto|\bf1\b|formule 1|moto\b|dakar/], ['hiver', /biathlon|\bski\b/], ['tennis', /tennis|roland.garros/], ['cyclisme', /cyclisme|cyclo|tour de france/], ['combat', /\bmma\b|\bufc\b|boxe/]] };
// Séries souvent rediffusées, que le guide annonce parfois sans genre.
const KNOWN = {
  policier: 'NCIS|Hercule Poirot|Balthazar|FBI : portés disparus|Broadchurch|New York Unité Spéciale|Bones|Hawaii 5-0|Lucifer|Castle|Capitaine Marleau|Cold Case|Dexter : Resurrection|Dexter|Columbo|Esprits criminels|Les experts|Mentalist|Meurtres au paradis|Inspecteur Barnaby|Alice Nevers|Candice Renoir|Section de recherches|HPI|Astrid et Raphaëlle|Cherif|Julie Lescaut|Navarro|Les enquêtes de Murdoch|Commissaire Magellan|FBI|Chicago Police Department|The Rookie|Elementary|Sherlock|Cassandre|Léo Mattéï|Tandem|Alex Hugo|New York, section criminelle|Meurtres à...|Astrid, Raphaëlle et Alexandra Ehle|NCIS : Los Angeles|NCIS : Nouvelle-Orléans|Les enquêtes de Dan Sommerdahl|Mystères au paradis|Monk|Brigade du fleuve|Le juge est une femme',
  comedie: "Scènes de ménages|Nourrices|Kaamelott|La petite histoire de France|Camping Paradis|Big Bang Theory|The Big Bang Theory|Young Sheldon|Caméra café|Friends|Un gars, une fille|En famille|Modern Family|Malcolm|H|Nos chers voisins|50 nuances de Grecs|Mr Bean|Notre belle famille|Ghosts : Fantômes à la maison|Brigitte et moi|Drop Dead Diva",
  drame: "Good Doctor|Urgences|Un village français|Grey's Anatomy|Dr House|La petite maison dans la prairie|Joséphine, ange gardien|Demain nous appartient|Ici tout commence|Un si grand soleil|Plus belle la vie|Plus belle la vie, encore plus belle|Chicago Med|Chicago Fire|Les frères Scott",
  romance: 'Amour, gloire et beauté|Les feux de l\'amour|Gossip Girl|Beverly Hills|Les mystères de l\'amour|La chronique des Bridgerton',
  action: "L'agence tous risques|MacGyver|S.W.A.T.|24 heures chrono|SEAL Team|Scorpion|Flynn Carson et les nouveaux aventuriers", sf: 'Fringe|X-Files|Stargate SG-1|Doctor Who|Charmed|Supernatural|Buffy contre les vampires',
};
const known = new Map(Object.entries(KNOWN).flatMap(([g, l]) => l.split('|').map(t => [norm(t), g])));
const TMDB = { 28: 'action', 12: 'action', 10759: 'action', 16: 'animation', 35: 'comedie', 80: 'policier', 53: 'policier', 9648: 'policier', 18: 'drame', 27: 'horreur', 14: 'sf', 878: 'sf', 10765: 'sf', 10749: 'romance', 37: 'western', 36: 'histoire', 10752: 'histoire' };
// Seulement des mots qui ne trompent pas : mieux vaut pas de genre qu'un mauvais genre.
const CRIME = /\b(meurtres?|assassin(at|ats|e|ee|es)?|tueur en serie|homicide|scene de crime|braquage|brigade criminelle|enquete criminelle)\b/;

/** « NCIS - S16E21 », « NCIS (Le piège) S16 (n°3) » -> « NCIS » */
export const baseTitle = t => t.replace(/\s+-\s+S\d+\s?E\d+.*$/i, '').replace(/\s+S\d+\s+\(.*$/i, '').replace(/\s+\([^()]*\)\s*$/, '').trim();

/** « Scènes de ménages » arrive parfois en bloc d'une heure et demie, sous « Comédie » : ce n'est pas un film. */
export const isSeries = (t, g) => known.has(norm(baseTitle(t))) && !/film|cin[ée]ma/i.test(g ?? '');

export function genres(k, cats) {
  const rules = RULES[k] ?? [], out = new Set();
  for (const c of cats.map(flat)) for (const [g, re] of rules) if (re.test(c)) { out.add(g); if (k !== 'film' && k !== 'serie') break; }
  // « Comédie dramatique » est une comédie ; « Drame » n'apporte rien à côté d'un genre plus précis.
  if (out.size > 1) out.delete('drame');
  return [...out];
}

export function fine(programs) {
  const same = new Map(), key = p => `${p.k}|${norm(baseTitle(p.t))}`;
  for (const p of programs) if (p.x) { const k = key(p); same.set(k, new Set([...(same.get(k) ?? []), ...p.x])); }
  for (const p of programs) {
    if (p.x) continue;
    const fic = p.k === 'film' || p.k === 'serie';
    let x = [...(same.get(key(p)) ?? [])];
    if (!x.length && fic && p.m?.gi) { x = [...new Set(p.m.gi.map(i => TMDB[i]).filter(Boolean))]; if (x.length > 1) x = x.filter(g => g !== 'drame'); }
    if (!x.length && fic && known.has(norm(baseTitle(p.t)))) x = [known.get(norm(baseTitle(p.t)))];
    if (!x.length && fic && /^coups? de foudre/i.test(p.t)) x = ['romance'];
    if (!x.length && fic && CRIME.test(flat(p.d))) x = ['policier'];
    if (!x.length) x = (TITLE[p.k] ?? []).filter(([, re]) => re.test(flat(p.t))).map(r => r[0]).slice(0, 1);
    if (x.length) p.x = x;
  }
}
