-- Cap Bac V1 : schéma complet. À coller une fois dans Supabase > SQL Editor > Run.

create extension if not exists pgcrypto;

-- ───────── Profils (1 ligne par compte) ─────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text not null default '',
  section text check (section in ('eco', 'lettres')),
  lycee text default '',
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'suspended')),
  consent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Fonctions de rôle (security definer : évitent la récursion RLS)
create or replace function public.is_active() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active')
$$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role in ('teacher', 'admin'))
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role = 'admin')
$$;

-- Création automatique du profil « en attente » à l'inscription
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, section, lycee, consent_at)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'section', ''),
    coalesce(new.raw_user_meta_data->>'lycee', ''),
    now()
  );
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un élève ne peut pas changer lui-même son rôle ni son statut
create or replace function public.protect_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.email := old.email;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ───────── Contenus ─────────
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('histoire', 'geographie', 'methodologie')),
  title text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters on delete cascade,
  title text not null,
  description text default '',
  video_url text default '',
  pdf_url text default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters on delete cascade,
  title text not null,
  kind text not null default 'essai' check (kind in ('essai', 'questions')),
  statement text default '',
  statement_pdf_url text default '',
  correction_pdf_url text default '',          -- réponses en PDF (facultatif)
  steps jsonb not null default '[]',          -- [{ "title": "...", "body": "..." }]
  correction_video_url text default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.lives (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  starts_at timestamptz not null,
  duration_min int not null default 60,
  stream_url text default '',                 -- lien YouTube Live
  replay_url text default '',
  rtc_session text,                           -- direct depuis le navigateur (session Cloudflare Realtime)
  rtc_host uuid,                              -- seule personne autorisée à diffuser ce direct
  rtc_host_name text,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  created_at timestamptz not null default now()
);

-- ───────── Suivi élève ─────────
create table if not exists public.progress (
  user_id uuid not null references public.profiles on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  position_s int not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists public.series_done (
  user_id uuid not null references public.profiles on delete cascade,
  series_id uuid not null references public.series on delete cascade,
  done_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

-- ───────── Chat et questions du direct ─────────
create table if not exists public.live_messages (
  id uuid primary key default gen_random_uuid(),
  live_id uuid not null references public.lives on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text default '',
  author_role text default 'student',
  body text not null check (char_length(body) between 1 and 500),
  is_question boolean not null default false,
  answered boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists live_messages_live_idx on public.live_messages (live_id, created_at);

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
drop trigger if exists fill_message_author on public.live_messages;
create trigger fill_message_author before insert on public.live_messages
  for each row execute function public.fill_message_author();

-- ───────── Sécurité (RLS) ─────────
alter table public.profiles enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.series enable row level security;
alter table public.lives enable row level security;
alter table public.progress enable row level security;
alter table public.series_done enable row level security;
alter table public.live_messages enable row level security;

create policy "profil: lire le sien ou admin" on public.profiles for select using (id = auth.uid() or is_admin());
create policy "profil: modifier le sien ou admin" on public.profiles for update using (id = auth.uid() or is_admin());

do $$ declare t text; begin
  foreach t in array array['chapters', 'lessons', 'series', 'lives'] loop
    execute format('create policy "lecture élèves acceptés" on public.%I for select using (is_active())', t);
    execute format('create policy "gestion admin" on public.%I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
-- Les enseignants animent les directs (démarrer, terminer, replay) sans gérer les contenus
create policy "directs: animer" on public.lives for update using (is_staff()) with check (is_staff());

create policy "progression perso" on public.progress for all
  using (user_id = auth.uid() and is_active()) with check (user_id = auth.uid() and is_active());
create policy "séries faites perso" on public.series_done for all
  using (user_id = auth.uid() and is_active()) with check (user_id = auth.uid() and is_active());

create policy "chat: lire" on public.live_messages for select using (is_active());
create policy "chat: écrire" on public.live_messages for insert with check (is_active());
create policy "chat: modérer" on public.live_messages for update using (is_staff());
create policy "chat: supprimer" on public.live_messages for delete using (is_staff());

-- Chat en temps réel
alter publication supabase_realtime add table public.live_messages, public.lives;

-- ───────── Fichiers PDF ─────────
insert into storage.buckets (id, name, public) values ('docs', 'docs', true) on conflict (id) do nothing;
create policy "PDF: dépôt admin" on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.is_admin());
create policy "PDF: suppression admin" on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.is_admin());
