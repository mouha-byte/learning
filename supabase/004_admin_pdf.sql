-- À lancer une fois (on peut le relancer sans risque) si schema.sql a été exécuté avant cette version.
-- Séries : PDF des réponses. Gestion des contenus réservée à l'administrateur ;
-- les enseignants peuvent toujours animer un direct (démarrer, terminer, replay).
alter table public.series add column if not exists correction_pdf_url text default '';

do $$ declare t text; begin
  foreach t in array array['chapters', 'lessons', 'series', 'lives'] loop
    execute format('drop policy if exists "gestion enseignants" on public.%I', t);
    execute format('drop policy if exists "gestion admin" on public.%I', t);
    execute format('create policy "gestion admin" on public.%I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
drop policy if exists "directs: animer" on public.lives;
create policy "directs: animer" on public.lives for update using (is_staff()) with check (is_staff());

drop policy if exists "PDF: dépôt enseignants" on storage.objects;
drop policy if exists "PDF: suppression enseignants" on storage.objects;
drop policy if exists "PDF: dépôt admin" on storage.objects;
drop policy if exists "PDF: suppression admin" on storage.objects;
create policy "PDF: dépôt admin" on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.is_admin());
create policy "PDF: suppression admin" on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.is_admin());
