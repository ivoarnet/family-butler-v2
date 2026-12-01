-- Run after core-entity-mutations.sql and household-member-details.sql.
-- Study tests and their objectives are private, household-scoped module data.
begin;

create table if not exists public.household_study_tests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid references public.household_members(id) on delete set null,
  title text not null check (length(title) between 1 and 160 and title = btrim(title) and title !~ '[[:cntrl:]]'),
  subject text not null check (length(subject) between 1 and 80 and subject = btrim(subject) and subject !~ '[[:cntrl:]]'),
  test_date date check (test_date between date '0001-01-01' and date '9999-12-31'),
  objectives jsonb not null check (jsonb_typeof(objectives) = 'array'
    and jsonb_array_length(objectives) between 1 and 30),
  revision integer not null default 0 check (revision between 0 and 2147483646),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.household_study_tests
  add column if not exists member_id uuid references public.household_members(id) on delete set null;
create index if not exists household_study_tests_date
  on public.household_study_tests (household_id, test_date, created_at);
alter table public.household_study_tests enable row level security;
drop policy if exists household_study_tests_owner_read on public.household_study_tests;
create policy household_study_tests_owner_read on public.household_study_tests for select to authenticated
  using (exists (select 1 from public.households h
    where h.id = household_id and h.created_by_user_id = auth.uid()));
revoke all on public.household_study_tests from public, anon, authenticated, service_role;
grant select (id, household_id, member_id, title, subject, test_date, objectives, revision, created_at)
  on public.household_study_tests to authenticated;

create or replace function public.prevent_assigned_study_member_delete()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  if pg_trigger_depth() = 1 and exists (
    select 1 from public.household_study_tests where member_id = old.id
  ) then
    raise exception using errcode = '23503', message = 'household member has assigned study tests';
  end if;
  return old;
end;
$$;
revoke all on function public.prevent_assigned_study_member_delete() from public, anon, authenticated;
drop trigger if exists prevent_assigned_study_member_delete on public.household_members;
create trigger prevent_assigned_study_member_delete before delete on public.household_members
  for each row execute function public.prevent_assigned_study_member_delete();

create or replace function public.mutate_household_study_test(
  p_household uuid, p_user uuid, p_action text, p_data jsonb default '{}'
) returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_id uuid;
  v_member uuid;
  v_revision integer;
  v_title text;
  v_subject text;
  v_date date;
  v_objectives jsonb;
  v_tests jsonb;
  v_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  perform 1 from public.households where id = p_household and created_by_user_id = p_user for update;
  if not found then return jsonb_build_object('error', 'not found', 'status', 404); end if;
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 16000
    or p_action is null or p_action not in ('read', 'create', 'update', 'delete') then
    return jsonb_build_object('error', 'invalid request', 'status', 400);
  end if;
  if exists (select 1 from jsonb_object_keys(p_data) k where not (
    (p_action = 'read' and false)
    or (p_action = 'create' and k in ('id', 'memberId', 'title', 'subject', 'testDate', 'objectives'))
    or (p_action = 'update' and k in ('id', 'revision', 'memberId', 'title', 'subject', 'testDate', 'objectives'))
    or (p_action = 'delete' and k in ('id', 'revision'))
  )) then return jsonb_build_object('error', 'invalid request', 'status', 400); end if;

  if p_action = 'read' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'household_id', household_id, 'member_id', member_id, 'title', title, 'subject', subject,
      'test_date', test_date, 'objectives', objectives, 'revision', revision, 'created_at', created_at
    ) order by test_date asc nulls first, created_at desc, id), '[]'::jsonb)
    into v_tests from (
      select * from public.household_study_tests where household_id = p_household
      order by test_date asc nulls first, created_at desc, id limit 501
    ) t;
    if jsonb_array_length(v_tests) > 500 then
      return jsonb_build_object('error', 'test limit reached', 'status', 409);
    end if;
    return jsonb_build_object('tests', v_tests);
  end if;

  if jsonb_typeof(p_data->'id') is distinct from 'string' or not (p_data->>'id' ~ v_uuid) then
    return jsonb_build_object('error', 'invalid id', 'status', 400);
  end if;
  v_id := (p_data->>'id')::uuid;
  if p_action in ('update', 'delete') then
    if jsonb_typeof(p_data->'revision') is distinct from 'number'
      or p_data->>'revision' !~ '^(0|[1-9][0-9]*)$' then
      return jsonb_build_object('error', 'invalid revision', 'status', 400);
    end if;
    if length(p_data->>'revision') > 10 or (p_data->>'revision')::bigint > 2147483646 then
      return jsonb_build_object('error', 'invalid revision', 'status', 400);
    end if;
    v_revision := (p_data->>'revision')::integer;
  end if;
  if p_action = 'delete' then
    delete from public.household_study_tests
      where id = v_id and household_id = p_household and revision = v_revision;
    if found then return jsonb_build_object('ok', true, 'id', v_id); end if;
    if exists (select 1 from public.household_study_tests where id = v_id and household_id = p_household) then
      return jsonb_build_object('error', 'conflict', 'status', 409);
    end if;
    return jsonb_build_object('error', 'not found', 'status', 404);
  end if;

  if jsonb_typeof(p_data->'title') is distinct from 'string'
    or length(btrim(p_data->>'title')) not between 1 and 160
    or p_data->>'title' ~ '[[:cntrl:]]'
    or jsonb_typeof(p_data->'subject') is distinct from 'string'
    or length(btrim(p_data->>'subject')) not between 1 and 80
    or p_data->>'subject' ~ '[[:cntrl:]]'
    or not (p_data ? 'testDate') or not (p_data ? 'objectives')
    or (p_data->'testDate' <> 'null'::jsonb and (
      jsonb_typeof(p_data->'testDate') is distinct from 'string'
      or p_data->>'testDate' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    )) then
    return jsonb_build_object('error', 'invalid request', 'status', 400);
  end if;
  if jsonb_typeof(p_data->'memberId') is distinct from 'string' or not (p_data->>'memberId' ~ v_uuid) then
    return jsonb_build_object('error', 'invalid member', 'status', 400);
  end if;
  v_member := (p_data->>'memberId')::uuid;
  if not exists (
    select 1 from public.household_members
    where id = v_member and household_id = p_household and is_child
      and (
        school_subjects @> jsonb_build_array(btrim(p_data->>'subject'))
        or (p_action = 'update' and exists (
          select 1 from public.household_study_tests existing
          where existing.id = v_id and existing.household_id = p_household
            and (existing.member_id is null or existing.member_id = v_member)
            and existing.subject = btrim(p_data->>'subject')
        ))
      )
  ) then
    return jsonb_build_object('error', 'invalid member', 'status', 400);
  end if;
  if jsonb_typeof(p_data->'objectives') is distinct from 'array' then
    return jsonb_build_object('error', 'invalid objectives', 'status', 400);
  end if;
  if jsonb_array_length(p_data->'objectives') not between 1 and 30 then
    return jsonb_build_object('error', 'invalid objectives', 'status', 400);
  end if;
  if exists (select 1 from jsonb_array_elements(p_data->'objectives') objective where
    jsonb_typeof(objective) is distinct from 'string'
    or length(btrim(objective #>> '{}')) not between 1 and 300
    or objective #>> '{}' ~ '[[:cntrl:]]') then
    return jsonb_build_object('error', 'invalid objectives', 'status', 400);
  end if;
  v_title := btrim(p_data->>'title');
  v_subject := btrim(p_data->>'subject');
  v_date := case when p_data->'testDate' = 'null'::jsonb then null else (p_data->>'testDate')::date end;
  v_objectives := (select jsonb_agg(to_jsonb(btrim(value)) order by ordinal)
    from jsonb_array_elements_text(p_data->'objectives') with ordinality as item(value, ordinal));

  if p_action = 'create' then
    if (select count(*) from public.household_study_tests where household_id = p_household) >= 500 then
      return jsonb_build_object('error', 'test limit reached', 'status', 409);
    end if;
    insert into public.household_study_tests(id, household_id, member_id, title, subject, test_date, objectives)
      values (v_id, p_household, v_member, v_title, v_subject, v_date, v_objectives);
  else
    update public.household_study_tests set member_id = v_member, title = v_title, subject = v_subject, test_date = v_date,
      objectives = v_objectives, revision = revision + 1, updated_at = clock_timestamp()
    where id = v_id and household_id = p_household and revision = v_revision;
    if not found then
      if exists (select 1 from public.household_study_tests where id = v_id and household_id = p_household) then
        return jsonb_build_object('error', 'conflict', 'status', 409);
      end if;
      return jsonb_build_object('error', 'not found', 'status', 404);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
exception
  when unique_violation then return jsonb_build_object('error', 'conflict', 'status', 409);
  when check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format
    then return jsonb_build_object('error', 'invalid request', 'status', 400);
  when others then return jsonb_build_object('error', 'unavailable', 'status', 500);
end;
$$;
revoke all on function public.mutate_household_study_test(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.mutate_household_study_test(uuid, uuid, text, jsonb) to service_role;

commit;
