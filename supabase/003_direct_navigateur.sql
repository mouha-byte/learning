-- À lancer une fois si schema.sql a été exécuté avant cette version :
-- le direct diffusé depuis le navigateur de l'enseignant (Cloudflare Realtime).
alter table public.lives add column if not exists rtc_session text;
