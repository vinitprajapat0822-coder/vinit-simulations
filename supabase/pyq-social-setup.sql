-- Apply once in a dedicated VSH Supabase project. Do not use the unrelated KIARAA or AWPL Store projects.
-- Friendly practice leaderboard only: client-reported correctness, not official marks.

create table if not exists public.pyq_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Learner',
  updated_at timestamptz not null default now(),
  constraint pyq_profiles_display_name_length check (char_length(trim(display_name)) between 2 and 32)
);
create table if not exists public.pyq_study_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'JEE Practice Room',
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  constraint pyq_room_title_length check (char_length(trim(title)) between 2 and 48),
  constraint pyq_room_invite_code_length check (char_length(invite_code) between 12 and 32)
);
create table if not exists public.pyq_room_members (
  room_id uuid not null references public.pyq_study_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create table if not exists public.pyq_room_attempts (
  room_id uuid not null,
  user_id uuid not null,
  question_id text not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  primary key (room_id, user_id, question_id),
  foreign key (room_id, user_id) references public.pyq_room_members(room_id, user_id) on delete cascade,
  constraint pyq_attempt_question_id_length check (char_length(question_id) between 3 and 100)
);

create index if not exists pyq_room_attempts_room_answered_idx on public.pyq_room_attempts(room_id, answered_at desc);
create index if not exists pyq_room_members_user_joined_idx on public.pyq_room_members(user_id, joined_at desc);

alter table public.pyq_profiles enable row level security;
alter table public.pyq_study_rooms enable row level security;
alter table public.pyq_room_members enable row level security;
alter table public.pyq_room_attempts enable row level security;

drop policy if exists "PYQ profile names visible to signed-in learners" on public.pyq_profiles;
create policy "PYQ profile names visible to signed-in learners"
  on public.pyq_profiles for select to authenticated using (true);
drop policy if exists "Learners create their own PYQ profile" on public.pyq_profiles;
create policy "Learners create their own PYQ profile"
  on public.pyq_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Learners update their own PYQ profile" on public.pyq_profiles;
create policy "Learners update their own PYQ profile"
  on public.pyq_profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Members can read their own room membership" on public.pyq_room_members;
create policy "Members can read their own room membership"
  on public.pyq_room_members for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Room owners can create a room" on public.pyq_study_rooms;
create policy "Room owners can create a room"
  on public.pyq_study_rooms for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "Only room participants can read room details" on public.pyq_study_rooms;
create policy "Only room participants can read room details"
  on public.pyq_study_rooms for select to authenticated
  using (exists (select 1 from public.pyq_room_members m where m.room_id = id and m.user_id = (select auth.uid())));
drop policy if exists "Room owners may add themselves as first member" on public.pyq_room_members;
create policy "Room owners may add themselves as first member"
  on public.pyq_room_members for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.pyq_study_rooms r where r.id = room_id and r.owner_id = (select auth.uid()))
  );

drop policy if exists "Members can read their own room attempts" on public.pyq_room_attempts;
create policy "Members can read their own room attempts"
  on public.pyq_room_attempts for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Members can insert their own room attempts" on public.pyq_room_attempts;
create policy "Members can insert their own room attempts"
  on public.pyq_room_attempts for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.pyq_room_members m where m.room_id = room_id and m.user_id = (select auth.uid()))
  );
drop policy if exists "Members can update their own room attempts" on public.pyq_room_attempts;
create policy "Members can update their own room attempts"
  on public.pyq_room_attempts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.pyq_room_members m where m.room_id = room_id and m.user_id = (select auth.uid()))
  );

grant select, insert, update on public.pyq_profiles to authenticated;
grant select, insert on public.pyq_study_rooms to authenticated;
grant select, insert on public.pyq_room_members to authenticated;
grant select, insert, update on public.pyq_room_attempts to authenticated;

create or replace function public.create_pyq_study_room(p_invite_code text, p_title text default 'JEE Practice Room')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_room_id uuid;
begin
  if v_user is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if char_length(trim(p_invite_code)) < 12 or char_length(trim(p_invite_code)) > 32 then
    raise exception 'Invalid invite code length' using errcode = '22023';
  end if;
  if char_length(trim(p_title)) < 2 or char_length(trim(p_title)) > 48 then
    raise exception 'Invalid room title length' using errcode = '22023';
  end if;
  insert into public.pyq_study_rooms(owner_id, title, invite_code)
  values (v_user, trim(p_title), upper(trim(p_invite_code))) returning id into v_room_id;
  insert into public.pyq_room_members(room_id, user_id, role) values (v_room_id, v_user, 'owner');
  return v_room_id;
end;
$$;

create or replace function public.join_pyq_study_room(p_invite_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_room_id uuid; v_existing boolean; v_count integer;
begin
  if v_user is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  select r.id into v_room_id from public.pyq_study_rooms r
  where r.invite_code = upper(trim(p_invite_code)) and r.expires_at > now() for update;
  if v_room_id is null then raise exception 'Invite code is invalid or expired' using errcode = 'P0001'; end if;
  select exists (select 1 from public.pyq_room_members m where m.room_id = v_room_id and m.user_id = v_user) into v_existing;
  if v_existing then return v_room_id; end if;
  select count(*) into v_count from public.pyq_room_members m where m.room_id = v_room_id;
  if v_count >= 2 then raise exception 'This room already has two learners' using errcode = 'P0001'; end if;
  insert into public.pyq_room_members(room_id, user_id, role) values (v_room_id, v_user, 'member');
  return v_room_id;
end;
$$;

create or replace function public.get_pyq_study_leaderboard(p_room_id uuid)
returns table (
  user_id uuid, display_name text, questions_solved bigint,
  correct_answers bigint, practice_points bigint, accuracy numeric
)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if not exists (select 1 from public.pyq_room_members m where m.room_id = p_room_id and m.user_id = auth.uid()) then
    raise exception 'You are not a member of this room' using errcode = '42501';
  end if;
  return query
  select m.user_id, coalesce(p.display_name, 'Learner')::text,
    count(a.question_id)::bigint,
    count(a.question_id) filter (where a.is_correct)::bigint,
    (count(a.question_id) filter (where a.is_correct) * 10)::bigint,
    case when count(a.question_id) = 0 then 0::numeric
      else round((count(a.question_id) filter (where a.is_correct))::numeric * 100 / count(a.question_id), 1) end
  from public.pyq_room_members m
  left join public.pyq_profiles p on p.user_id = m.user_id
  left join public.pyq_room_attempts a on a.room_id = m.room_id and a.user_id = m.user_id
  where m.room_id = p_room_id
  group by m.user_id, p.display_name
  order by (count(a.question_id) filter (where a.is_correct)) desc, count(a.question_id) desc, m.joined_at asc;
end;
$$;

revoke all on function public.create_pyq_study_room(text, text) from public, anon;
revoke all on function public.join_pyq_study_room(text) from public, anon;
revoke all on function public.get_pyq_study_leaderboard(uuid) from public, anon;
grant execute on function public.create_pyq_study_room(text, text) to authenticated;
grant execute on function public.join_pyq_study_room(text) to authenticated;
grant execute on function public.get_pyq_study_leaderboard(uuid) to authenticated;
