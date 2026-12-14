-- À lancer une fois si schema.sql a été exécuté avant le 15/12/2026 :
-- la salle de direct des élèves se met à jour quand l'enseignant démarre, termine ou publie le replay.
alter publication supabase_realtime add table public.lives;
