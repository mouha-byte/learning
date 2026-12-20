-- À lancer dans Supabase > SQL Editor (on peut le relancer sans risque) : photo de profil.
alter table public.profiles add column if not exists avatar_url text not null default '';
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url = '' or (avatar_url ~ '^(https://|data:image/)' and char_length(avatar_url) <= 100000));

-- Nouveau compte : on reprend le nom et la photo de Google
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, section, lycee, avatar_url, consent_at)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_user_meta_data->>'section', ''),
    coalesce(new.raw_user_meta_data->>'lycee', ''),
    case when new.raw_user_meta_data->>'avatar_url' like 'https://%' then new.raw_user_meta_data->>'avatar_url' else '' end,
    now()
  );
  return new;
end $$;

-- Comptes Google déjà créés
update public.profiles p set avatar_url = u.raw_user_meta_data->>'avatar_url'
from auth.users u
where u.id = p.id and p.avatar_url = '' and u.raw_user_meta_data->>'avatar_url' like 'https://%';
