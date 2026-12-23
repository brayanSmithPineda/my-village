-- 2027 City: friends ("crews"), synced cities, sealed letters and gifts.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

-- Everything about my city, including private stop-doings. Only I can read it.
create table public.cities_private (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- What my crew sees: districts, floor counts, sky, and stop-doings I did not mark private.
create table public.cities_public (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default substr(md5(random()::text), 1, 8),
  created_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.crew_members (
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

-- A letter to my future self. Sealed by the database: not even I can read it before opens_at.
create table public.letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  body text not null check (char_length(body) <= 5000),
  opens_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Gifts between crewmates. The recipient sees that a gift exists, but not what's inside until opens_at.
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users on delete cascade default auth.uid(),
  to_id uuid not null references auth.users on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  body text not null check (char_length(body) <= 1000),
  -- Christmas 2027 at the earliest (midnight Dec 25 in UTC+14 is Dec 24 10:00 UTC)
  opens_at timestamptz not null check (opens_at >= timestamptz '2027-12-24 10:00:00+00'),
  created_at timestamptz not null default now()
);

-- ---------- Helpers (security definer, so policies don't recurse) ----------

create function public.is_crewmate(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other = auth.uid() or exists (
    select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create function public.is_member(crew uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = crew and user_id = auth.uid());
$$;

create function public.create_crew(crew_name text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into crews (name, created_by) values (crew_name, auth.uid()) returning * into c;
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

create function public.join_crew(code text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into c from crews where invite_code = lower(trim(code));
  if c.id is null then raise exception 'invite code not found'; end if;
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- Sealed boxes under my tree: who sent them and when, never the message.
create function public.my_gift_boxes() returns table (id uuid, from_name text, emoji text, created_at timestamptz, opens_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, coalesce(p.display_name, 'A friend'), g.emoji, g.created_at, g.opens_at
  from gifts g left join profiles p on p.id = g.from_id
  where g.to_id = auth.uid()
  order by g.created_at;
$$;

create function public.my_letter_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from letters where user_id = auth.uid();
$$;

-- ---------- Row level security ----------

alter table public.profiles enable row level security;
alter table public.cities_private enable row level security;
alter table public.cities_public enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.letters enable row level security;
alter table public.gifts enable row level security;

create policy "crewmates read profiles" on public.profiles for select using (is_crewmate(id));
create policy "own profile insert" on public.profiles for insert with check (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid());

create policy "own private city" on public.cities_private for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "crewmates read public city" on public.cities_public for select using (is_crewmate(user_id));
create policy "own public city insert" on public.cities_public for insert with check (user_id = auth.uid());
create policy "own public city update" on public.cities_public for update using (user_id = auth.uid());

create policy "members read crew" on public.crews for select using (is_member(id));
create policy "members read members" on public.crew_members for select using (is_member(crew_id));
create policy "leave crew" on public.crew_members for delete using (user_id = auth.uid());

create policy "write own letter" on public.letters for insert with check (user_id = auth.uid());
create policy "read own letter once open" on public.letters for select using (user_id = auth.uid() and now() >= opens_at);

create policy "give to crewmates" on public.gifts for insert with check (from_id = auth.uid() and to_id <> auth.uid() and is_crewmate(to_id));
create policy "sender reads sent gifts" on public.gifts for select using (from_id = auth.uid());
create policy "recipient reads once open" on public.gifts for select using (to_id = auth.uid() and now() >= opens_at);
