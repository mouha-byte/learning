-- À lancer dans Supabase > SQL Editor (on peut le relancer sans risque) :
-- heure de début du direct, pour afficher le compteur de durée chez les élèves.
alter table public.lives add column if not exists live_started_at timestamptz;
