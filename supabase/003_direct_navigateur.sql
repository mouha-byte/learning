-- À lancer une fois (on peut le relancer sans risque) si schema.sql a été exécuté avant cette version.
-- Direct depuis le navigateur (Cloudflare Realtime), une seule personne diffuse, anti-spam du chat.
alter table public.lives add column if not exists rtc_session text;
alter table public.lives add column if not exists rtc_host uuid;
alter table public.lives add column if not exists rtc_host_name text;

create or replace function public.fill_message_author() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  select full_name, role into new.author_name, new.author_role from profiles where id = auth.uid();
  -- Anti-spam : un élève attend 5 s entre deux messages
  if new.author_role = 'student' and exists (
    select 1 from live_messages where user_id = new.user_id and created_at > now() - interval '5 seconds'
  ) then
    raise exception 'Attendez quelques secondes avant d''envoyer un autre message.';
  end if;
  return new;
end $$;
