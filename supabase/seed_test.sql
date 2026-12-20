-- Données de TEST (généré par scripts/gen-test-data.mjs). À coller dans Supabase > SQL Editor > Run.
-- Déployez d'abord le site : les PDF sont servis depuis /demo/. Les élèves acceptés verront ces contenus.
-- Ajoute aussi une progression et des messages aux comptes administrateurs, pour voir les statistiques.
-- Pour tout supprimer, lancez les deux lignes suivantes (sans les « -- ») :
--   delete from public.chapters where id in ('00000000-7e57-4000-8100-000000000001', '00000000-7e57-4000-8100-000000000002', '00000000-7e57-4000-8100-000000000003', '00000000-7e57-4000-8100-000000000004', '00000000-7e57-4000-8100-000000000005');
--   delete from public.lives where id in ('00000000-7e57-4000-8400-000000000001', '00000000-7e57-4000-8400-000000000002', '00000000-7e57-4000-8400-000000000003');

begin;

insert into public.chapters (id, subject, title, position) values
  ('00000000-7e57-4000-8100-000000000001', 'histoire', '[Test] Le monde après la Seconde Guerre mondiale', 100),
  ('00000000-7e57-4000-8100-000000000002', 'histoire', '[Test] La Tunisie de l’indépendance à nos jours', 101),
  ('00000000-7e57-4000-8100-000000000003', 'geographie', '[Test] La mondialisation et ses acteurs', 102),
  ('00000000-7e57-4000-8100-000000000004', 'geographie', '[Test] L’économie tunisienne', 103),
  ('00000000-7e57-4000-8100-000000000005', 'methodologie', '[Test] Rédiger l’essai', 104)
on conflict do nothing;

insert into public.lessons (id, chapter_id, title, description, pdf_url, position) values
  ('00000000-7e57-4000-8200-000000000001', '00000000-7e57-4000-8100-000000000001', 'La guerre froide : origines et blocs', 'Les deux blocs, la doctrine Truman et le plan Marshall.', '/demo/cours-1.pdf', 1),
  ('00000000-7e57-4000-8200-000000000002', '00000000-7e57-4000-8100-000000000001', 'La décolonisation', 'Causes, formes et étapes de la décolonisation.', '/demo/cours-2.pdf', 2),
  ('00000000-7e57-4000-8200-000000000003', '00000000-7e57-4000-8100-000000000002', 'La construction de l’État national', 'Les réformes de 1956 à 1970.', '/demo/cours-3.pdf', 3),
  ('00000000-7e57-4000-8200-000000000004', '00000000-7e57-4000-8100-000000000003', 'Les firmes transnationales', 'Rôle des FTN dans la mondialisation.', '/demo/cours-4.pdf', 4),
  ('00000000-7e57-4000-8200-000000000005', '00000000-7e57-4000-8100-000000000004', 'Les secteurs de l’économie tunisienne', 'Agriculture, industrie, services.', '/demo/cours-5.pdf', 5),
  ('00000000-7e57-4000-8200-000000000006', '00000000-7e57-4000-8100-000000000005', 'Analyser le sujet et construire le plan', 'Repérer les mots-clés, la problématique et le plan.', '/demo/cours-6.pdf', 6),
  ('00000000-7e57-4000-8200-000000000007', '00000000-7e57-4000-8100-000000000005', 'Rédiger l’introduction', 'Amorce, problématique, annonce du plan.', '/demo/cours-7.pdf', 7)
on conflict do nothing;

insert into public.series (id, chapter_id, kind, title, statement_pdf_url, correction_pdf_url, position) values
  ('00000000-7e57-4000-8300-000000000001', '00000000-7e57-4000-8100-000000000001', 'essai', 'Essai : la bipolarisation du monde (1947-1962)', '/demo/serie-1-enonce.pdf', '/demo/serie-1-corrige.pdf', 1),
  ('00000000-7e57-4000-8300-000000000002', '00000000-7e57-4000-8100-000000000003', 'questions', 'Questions : les acteurs de la mondialisation', '/demo/serie-2-enonce.pdf', '/demo/serie-2-corrige.pdf', 2),
  ('00000000-7e57-4000-8300-000000000003', '00000000-7e57-4000-8100-000000000002', 'questions', 'Questions : les réformes de l’indépendance', '/demo/serie-3-enonce.pdf', '/demo/serie-3-corrige.pdf', 3),
  ('00000000-7e57-4000-8300-000000000004', '00000000-7e57-4000-8100-000000000004', 'essai', 'Essai : les atouts de l’économie tunisienne', '/demo/serie-4-enonce.pdf', '/demo/serie-4-corrige.pdf', 4)
on conflict do nothing;

insert into public.lives (id, title, description, starts_at, status) values
  ('00000000-7e57-4000-8400-000000000001', '[Test] Méthodologie : réussir l’introduction', 'Questions-réponses en direct.', now() + interval '30 minutes', 'scheduled'),
  ('00000000-7e57-4000-8400-000000000002', '[Test] Révision : la guerre froide', 'Synthèse du chapitre 1.', now() + interval '1 day', 'scheduled'),
  ('00000000-7e57-4000-8400-000000000003', '[Test] La décolonisation en 1 heure', 'Direct terminé.', now() - interval '2 days', 'ended')
on conflict do nothing;

insert into public.progress (user_id, lesson_id, completed, updated_at)
select p.id, l.id, true, now() - (l.position || ' days')::interval
from public.profiles p, public.lessons l
where p.role = 'admin' and l.id in ('00000000-7e57-4000-8200-000000000001', '00000000-7e57-4000-8200-000000000002', '00000000-7e57-4000-8200-000000000003', '00000000-7e57-4000-8200-000000000004')
on conflict do nothing;

insert into public.series_done (user_id, series_id, done_at)
select p.id, s.id, now() - (s.position || ' days')::interval
from public.profiles p, public.series s
where p.role = 'admin' and s.id in ('00000000-7e57-4000-8300-000000000001', '00000000-7e57-4000-8300-000000000002')
on conflict do nothing;

-- Le déclencheur du chat remplit l'auteur depuis la session : on le suspend le temps d'insérer.
alter table public.live_messages disable trigger fill_message_author;
insert into public.live_messages (id, live_id, user_id, author_name, author_role, body, is_question, answered)
select m.id::uuid, '00000000-7e57-4000-8400-000000000003', p.id, p.full_name, p.role, m.body, m.question, m.question
from (select * from public.profiles where role = 'admin' order by created_at limit 1) p,
  (values ('00000000-7e57-4000-8500-000000000001', 'Bienvenue dans ce direct de test.', false),
          ('00000000-7e57-4000-8500-000000000002', 'Quelle est la date de la conférence de Bandung ?', true)) as m(id, body, question)
on conflict do nothing;
alter table public.live_messages enable trigger fill_message_author;

commit;
