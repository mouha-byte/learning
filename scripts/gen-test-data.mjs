// Génère les données de test : PDF (public/demo), contenu du mode démo et SQL pour Supabase.
// Relancer après modification : node scripts/gen-test-data.mjs
import { mkdirSync, writeFileSync } from 'node:fs'

const chapters = [
  ['histoire', 'Le monde après la Seconde Guerre mondiale'],
  ['histoire', 'La Tunisie de l’indépendance à nos jours'],
  ['geographie', 'La mondialisation et ses acteurs'],
  ['geographie', 'L’économie tunisienne'],
  ['methodologie', 'Rédiger l’essai'],
]

// [chapitre, titre, description, paragraphes]
const lessons = [
  [0, 'La guerre froide : origines et blocs', 'Les deux blocs, la doctrine Truman et le plan Marshall.', [
    'En 1947, la Grande Alliance se rompt. La doctrine Truman annonce l’endiguement du communisme.',
    'Le plan Marshall apporte une aide économique à l’Europe de l’Ouest. L’URSS répond par la doctrine Jdanov et le Kominform.',
    'Les blocs se militarisent : OTAN en 1949, pacte de Varsovie en 1955.']],
  [0, 'La décolonisation', 'Causes, formes et étapes de la décolonisation.', [
    'La guerre affaiblit les métropoles et renforce les mouvements nationaux.',
    'L’Inde devient indépendante en 1947. La conférence de Bandung (1955) affirme le tiers-monde.',
    'L’indépendance est obtenue par la négociation ou par la guerre, comme en Algérie (1954-1962).']],
  [1, 'La construction de l’État national', 'Les réformes de 1956 à 1970.', [
    'La Tunisie obtient son indépendance le 20 mars 1956. Le Code du statut personnel est promulgué le 13 août 1956.',
    'La République est proclamée le 25 juillet 1957 et la Constitution adoptée le 1er juin 1959.',
    'L’enseignement est généralisé à partir de la réforme de 1958.']],
  [2, 'Les firmes transnationales', 'Rôle des FTN dans la mondialisation.', [
    'Une firme transnationale a son siège dans un pays et des filiales dans plusieurs autres.',
    'Elle organise la production à l’échelle mondiale : c’est la division internationale du travail.',
    'Ses investissements directs à l’étranger relient les pôles de la Triade aux pays émergents.']],
  [3, 'Les secteurs de l’économie tunisienne', 'Agriculture, industrie, services.', [
    'L’agriculture produit surtout des céréales, de l’huile d’olive, des dattes et des agrumes.',
    'L’industrie s’appuie sur le textile, les industries mécaniques et électriques et les phosphates.',
    'Les services, dont le tourisme, occupent la première place dans l’économie.']],
  [4, 'Analyser le sujet et construire le plan', 'Repérer les mots-clés, la problématique et le plan.', [
    'Soulignez les mots-clés et les bornes chronologiques ou spatiales.',
    'Formulez une problématique : la question à laquelle tout le devoir répond.',
    'Choisissez un plan en deux ou trois parties équilibrées.']],
  [4, 'Rédiger l’introduction', 'Amorce, problématique, annonce du plan.', [
    'L’amorce situe le sujet dans son contexte.',
    'Définissez les termes importants puis posez la problématique.',
    'Terminez par l’annonce claire du plan.']],
]

// [chapitre, type, titre, énoncé, corrigé]
const series = [
  [0, 'essai', 'Essai : la bipolarisation du monde (1947-1962)', ['Montrez comment le monde s’est divisé en deux blocs entre 1947 et 1962.'],
    ['Introduction : contexte de l’après-guerre, problématique, plan.', 'I. La formation des blocs : Truman, Marshall, Jdanov, Kominform.', 'II. Les crises : Berlin, Corée, Cuba.', 'Conclusion : bilan et ouverture sur la détente.']],
  [2, 'questions', 'Questions : les acteurs de la mondialisation', ['1) Définissez une FTN.', '2) Citez deux pôles de la Triade.', '3) Expliquez le rôle de l’OMC.'],
    ['1) Entreprise qui a son siège dans un pays et des filiales dans plusieurs autres.', '2) Amérique du Nord, Union européenne, Asie de l’Est.', '3) L’OMC fixe les règles du commerce mondial et règle les différends.']],
  [1, 'questions', 'Questions : les réformes de l’indépendance', ['1) Quand le Code du statut personnel a-t-il été promulgué ?', '2) Quand la République a-t-elle été proclamée ?'],
    ['1) Le 13 août 1956.', '2) Le 25 juillet 1957.']],
  [3, 'essai', 'Essai : les atouts de l’économie tunisienne', ['Présentez les principaux atouts de l’économie tunisienne et leurs limites.'],
    ['I. Les atouts : main-d’oeuvre qualifiée, position géographique, diversité des activités.', 'II. Les limites : disparités régionales, dépendance extérieure, chômage des diplômés.']],
]

// PDF minimal (A4, Helvetica) sans dépendance
function pdf(title, paragraphs) {
  const wrap = (t) => t.match(/.{1,80}(\s|$)|\S+/g)
  const esc = (t) => t.replace(/’/g, '\x92').replace(/[\\()]/g, '\\$&')
  const line = (t, y, size) => `BT /F1 ${size} Tf 50 ${y} Td (${esc(t.trim())}) Tj ET\n`
  let y = 790
  let body = line('bacademy - document de test', y, 10)
  y -= 35
  for (const t of wrap(title)) body += line(t, y, 17), (y -= 24)
  for (const p of paragraphs) {
    y -= 10
    for (const t of wrap(p)) body += line(t, y, 12), (y -= 18)
  }
  const objs = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>',
    `<</Length ${body.length}>>stream\n${body}endstream`,
  ]
  let out = '%PDF-1.4\n'
  const offsets = objs.map((o, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return String(at).padStart(10, '0') + ' 00000 n \n'
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

mkdirSync('public/demo', { recursive: true })
const file = (name, title, paragraphs) => (writeFileSync(`public/demo/${name}.pdf`, pdf(title, paragraphs)), `/demo/${name}.pdf`)

const data = {
  chapters: chapters.map(([subject, title], i) => ({ subject, title, position: i + 1 })),
  lessons: lessons.map(([chapter, title, description, text], i) => ({
    chapter, title, description, position: i + 1, pdf_url: file(`cours-${i + 1}`, title, text),
  })),
  series: series.map(([chapter, kind, title, statement, answer], i) => ({
    chapter, kind, title, position: i + 1,
    statement_pdf_url: file(`serie-${i + 1}-enonce`, title, statement),
    correction_pdf_url: file(`serie-${i + 1}-corrige`, `Corrigé - ${title}`, answer),
  })),
}
writeFileSync('src/lib/demoContent.json', JSON.stringify(data, null, 2) + '\n')

// ── SQL pour la base en ligne : identifiants fixes, donc relançable et supprimable ──
const uid = (kind, i) => `00000000-7e57-4000-8${kind}00-${String(i + 1).padStart(12, '0')}`
const q = (v) => `'${String(v).replace(/'/g, "''")}'`
const rows = (table, cols, values) => `insert into public.${table} (${cols}) values\n${values.map((v) => `  (${v.join(', ')})`).join(',\n')}\non conflict do nothing;\n`
const lives = [
  ['Méthodologie : réussir l’introduction', 'Questions-réponses en direct.', `now() + interval '30 minutes'`, 'scheduled'],
  ['Révision : la guerre froide', 'Synthèse du chapitre 1.', `now() + interval '1 day'`, 'scheduled'],
  ['La décolonisation en 1 heure', 'Direct terminé.', `now() - interval '2 days'`, 'ended'],
]
const ids = (kind, n) => Array.from({ length: n }, (_, i) => q(uid(kind, i))).join(', ')

writeFileSync('supabase/seed_test.sql', `-- Données de TEST (généré par scripts/gen-test-data.mjs). À coller dans Supabase > SQL Editor > Run.
-- Déployez d'abord le site : les PDF sont servis depuis /demo/. Les élèves acceptés verront ces contenus.
-- Ajoute aussi une progression et des messages aux comptes administrateurs, pour voir les statistiques.
-- Pour tout supprimer, lancez les deux lignes suivantes (sans les « -- ») :
--   delete from public.chapters where id in (${ids(1, chapters.length)});
--   delete from public.lives where id in (${ids(4, lives.length)});

begin;

${rows('chapters', 'id, subject, title, position', data.chapters.map((c, i) => [q(uid(1, i)), q(c.subject), q('[Test] ' + c.title), 100 + i]))}
${rows('lessons', 'id, chapter_id, title, description, pdf_url, position', data.lessons.map((l, i) => [q(uid(2, i)), q(uid(1, l.chapter)), q(l.title), q(l.description), q(l.pdf_url), l.position]))}
${rows('series', 'id, chapter_id, kind, title, statement_pdf_url, correction_pdf_url, position', data.series.map((s, i) => [q(uid(3, i)), q(uid(1, s.chapter)), q(s.kind), q(s.title), q(s.statement_pdf_url), q(s.correction_pdf_url), s.position]))}
${rows('lives', 'id, title, description, starts_at, status', lives.map(([t, d, at, st], i) => [q(uid(4, i)), q('[Test] ' + t), q(d), at, q(st)]))}
insert into public.progress (user_id, lesson_id, completed, updated_at)
select p.id, l.id, true, now() - (l.position || ' days')::interval
from public.profiles p, public.lessons l
where p.role = 'admin' and l.id in (${ids(2, 4)})
on conflict do nothing;

insert into public.series_done (user_id, series_id, done_at)
select p.id, s.id, now() - (s.position || ' days')::interval
from public.profiles p, public.series s
where p.role = 'admin' and s.id in (${ids(3, 2)})
on conflict do nothing;

-- Le déclencheur du chat remplit l'auteur depuis la session : on le suspend le temps d'insérer.
alter table public.live_messages disable trigger fill_message_author;
insert into public.live_messages (id, live_id, user_id, author_name, author_role, body, is_question, answered)
select m.id::uuid, ${q(uid(4, 2))}, p.id, p.full_name, p.role, m.body, m.question, m.question
from (select * from public.profiles where role = 'admin' order by created_at limit 1) p,
  (values (${q(uid(5, 0))}, 'Bienvenue dans ce direct de test.', false),
          (${q(uid(5, 1))}, 'Quelle est la date de la conférence de Bandung ?', true)) as m(id, body, question)
on conflict do nothing;
alter table public.live_messages enable trigger fill_message_author;

commit;
`)
console.log('PDF, src/lib/demoContent.json et supabase/seed_test.sql générés')
