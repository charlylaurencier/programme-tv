import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, time, kind, day, paris } from './xmltv.mjs';
import { genres, fine, baseTitle } from './genres.mjs';

test('heures et fuseau', () => {
  assert.equal(time('20261229211000 +0100'), Date.UTC(2026, 11, 29, 20, 10) / 1000);
  assert.equal(day(time('20261230003000 +0100')), '2026-12-30');
});
test('heure de Paris, hiver et été', () => {
  assert.equal(paris('2026-12-29', 21, 20), Date.UTC(2026, 11, 29, 20, 20) / 1000);
  assert.equal(paris('2027-07-01', 21, 20), Date.UTC(2027, 6, 1, 19, 20) / 1000);
});
test('genres', () => {
  assert.equal(kind(['Série policière']), 'serie');
  assert.equal(kind(['Téléfilm dramatique']), 'film');
  assert.equal(kind(['Automne']), 'autre');
  assert.equal(kind(['Journal']), 'info');
});
test('films classés sous leur genre', () => {
  assert.equal(kind(['Action'], { mins: 130 }), 'film');
  assert.equal(kind(['Comédie'], { mins: 55, ep: 'S12 É3' }), 'serie');
  assert.equal(kind(['Policier'], { mins: 100, st: 'Entre vents et marées' }), 'serie');
  assert.equal(kind(['Animation'], { mins: 85, crew: true }), 'film');
  assert.equal(kind(['Animation'], { mins: 25, crew: true }), 'jeunesse');
});
test('programme complet', () => {
  const xml = `<tv><channel id="TF1.fr"><display-name>TF1</display-name><icon src="https://x/tf1.png"/></channel><channel id="Z.fr"><display-name>Zut</display-name></channel>
<programme start="20261229211000 +0100" stop="20261229230000 +0100" channel="TF1.fr"><title lang="fr">L&apos;Été &amp; moi</title><desc>Un <![CDATA[résumé]]></desc><credits><director>A B</director><actor role="Léa">C D</actor></credits><date>2019</date><category>Film</category><icon src="http://x/i.jpg"/><episode-num system="xmltv_ns">1.4.</episode-num><rating system="CSA"><value>-12</value><icon src="https://x/12.png"/></rating><star-rating><value>4/5</value></star-rating></programme>
<programme start="20261229211000 +0100" stop="20261229230000 +0100" channel="Z.fr"><title>Non</title></programme></tv>`;
  const { programs: [p, ...rest] } = parse(xml, [{ id: 'tf1', match: ['tf1'] }]);
  assert.equal(rest.length, 0);
  assert.equal(p.t, "L'Été & moi");
  assert.equal(p.d, 'Un résumé');
  assert.equal(p.i, 'https://x/i.jpg');
  assert.deepEqual(p.cast, [['C D', 'Léa']]);
  assert.deepEqual([p.ep, p.age, p.n, p.y, p.k], ['S2 É5', 12, 4, '2019', 'film']);
});
test('genres précis', () => {
  assert.deepEqual(genres('serie', ['Série', 'Série policière']), ['policier']);
  assert.deepEqual(genres('film', ['Comédie dramatique']), ['comedie']);
  assert.deepEqual(genres('film', ['Cinéma']), []);
  assert.deepEqual(genres('doc', ['Documentaire', 'Documentaire animalier']), ['nature']);
  assert.equal(baseTitle('NCIS - S16E21'), 'NCIS');
  assert.equal(baseTitle('Beverly Hills (Le procès) S8 (22/32)'), 'Beverly Hills');
});
test('genre repris des autres diffusions, des séries connues, de TMDB ou du résumé', () => {
  const l = [{ k: 'serie', t: 'Zorg - S01E01', x: ['sf'] }, { k: 'serie', t: 'Zorg' }, { k: 'serie', t: 'Capitaine Marleau' }, { k: 'film', t: 'A', m: { gi: [18, 35] } }, { k: 'film', t: 'B', d: 'Un assassinat à Lyon.' }, { k: 'film', t: 'C', d: 'Une famille part en vacances.' }];
  fine(l);
  assert.deepEqual(l.map(p => p.x?.join()), ['sf', 'sf', 'policier', 'comedie', 'policier', undefined]);
});
