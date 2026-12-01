-- GROW RECORD: ONE-STEP SETUP. Paste this whole file into Supabase > SQL Editor and click Run.
-- Safe to run again: it first removes earlier GROW RECORD tables (this deletes their records; sign-in accounts are kept).
-- It creates the tables, security rules, open-access sign-up and fictional demo data.

-- ===== RESET: removes any earlier GROW RECORD tables so this file can be run again safely =====
-- WARNING: deletes all GROW RECORD records (children, notes, goals...). Sign-in accounts are kept.
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.audit_logs, public.goal_updates, public.goals, public.iep_plans, public.clinical_notes,
  public.soap_templates, public.assessments, public.child_access_grants, public.child_services, public.children,
  public.profiles, public.programmes, public.branches, public.organisations cascade;
drop sequence if exists public.child_code_seq;
drop function if exists public.audit_trigger cascade;
drop function if exists public.auth_branch cascade;
drop function if exists public.auth_org cascade;
drop function if exists public.auth_role cascade;
drop function if exists public.can_access_child cascade;
drop function if exists public.can_manage_branch cascade;
drop function if exists public.can_manage_child cascade;
drop function if exists public.check_staff_org cascade;
drop function if exists public.children_before_write cascade;
drop function if exists public.goal_updates_after cascade;
drop function if exists public.goal_updates_sync cascade;
drop function if exists public.handle_new_user cascade;
drop function if exists public.is_org_admin_of cascade;
drop function if exists public.is_super_admin cascade;
drop function if exists public.lock_finalised cascade;
drop function if exists public.org_has_grant cascade;
drop function if exists public.protect_profile cascade;
drop function if exists public.set_updated_at cascade;
drop function if exists public.stamp_final_on_insert cascade;

-- ===== supabase/migrations/20261130000001_schema.sql =====
-- GROW RECORD: core schema
-- Development & Intervention Monitoring System (LPT + SUREABLE)
-- Run in the Supabase SQL editor or with `supabase db push`.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enumerations (as check constraints for simplicity)
-- roles: super_admin | org_admin | branch_admin | supervisor | therapist
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Organisations --------------------------------------------------------------
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{2,10}$'),
  name text not null,
  address text,
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Branches -------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  name text not null,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, name)
);
create index branches_org_idx on public.branches(organisation_id);

-- Programmes / disciplines --------------------------------------------------
create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  name text not null,
  discipline text not null, -- e.g. Occupational Therapy, Speech Therapy, Special Education
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, name)
);
create index programmes_org_idx on public.programmes(organisation_id);

-- User profiles (1:1 with auth.users) ----------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'therapist'
    check (role in ('super_admin','org_admin','branch_admin','supervisor','therapist')),
  organisation_id uuid references public.organisations(id) on delete set null,
  branch_id uuid references public.branches(id) on delete set null,
  job_title text,           -- e.g. Occupational Therapist, Special Ed Teacher
  registration_no text,     -- professional registration number (optional)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_org_idx on public.profiles(organisation_id);
create index profiles_branch_idx on public.profiles(branch_id);

-- Children (one primary profile per child) ----------------------------------
create sequence public.child_code_seq start 1;

create table public.children (
  id uuid primary key default gen_random_uuid(),
  child_code text not null unique,          -- auto-generated, e.g. LPT-000001
  full_name text not null,
  date_of_birth date not null,
  gender text not null check (gender in ('male','female')),
  guardian_name text not null,
  guardian_relationship text,
  guardian_phone text,
  guardian_email text,
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  programme_id uuid references public.programmes(id) on delete set null,  -- primary programme
  assigned_staff_id uuid references public.profiles(id) on delete set null,
  status text not null default 'active' check (status in ('active','on_hold','discharged')),
  diagnosis text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index children_org_idx on public.children(organisation_id);
create index children_branch_idx on public.children(branch_id);
create index children_staff_idx on public.children(assigned_staff_id);
create index children_status_idx on public.children(status);
create index children_name_idx on public.children(lower(full_name));

-- Additional services for a child (multiple services, one profile) ----------
create table public.child_services (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  programme_id uuid not null references public.programmes(id) on delete restrict,
  staff_id uuid references public.profiles(id) on delete set null,
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('active','ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (child_id, programme_id)
);
create index child_services_child_idx on public.child_services(child_id);
create index child_services_staff_idx on public.child_services(staff_id);

-- Explicit cross-organisation access grants ---------------------------------
create table public.child_access_grants (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  reason text not null,
  granted_by uuid references public.profiles(id) on delete set null default auth.uid(),
  expires_on date,
  created_at timestamptz not null default now(),
  unique (child_id, organisation_id)
);
create index grants_org_idx on public.child_access_grants(organisation_id);

-- Assessments ----------------------------------------------------------------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  assessment_date date not null default current_date,
  domain text not null,     -- e.g. Fine Motor, Communication, Social, Self-care
  tool_used text,           -- e.g. clinical observation, checklist
  score numeric,            -- optional overall score (used for comparison chart)
  strengths text,
  needs text,
  findings text,
  recommendations text,
  previous_assessment_id uuid references public.assessments(id) on delete set null, -- reassessment link
  assessor_id uuid references public.profiles(id) on delete set null default auth.uid(),
  status text not null default 'draft' check (status in ('draft','final')),
  finalised_at timestamptz,
  finalised_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assessments_child_idx on public.assessments(child_id, assessment_date desc);

-- SOAP templates -------------------------------------------------------------
create table public.soap_templates (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references public.organisations(id) on delete cascade, -- null = shared
  name text not null,
  subjective text,
  objective text,
  assessment text,
  plan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Clinical SOAP notes --------------------------------------------------------
create table public.clinical_notes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  programme_id uuid references public.programmes(id) on delete set null,
  session_date date not null default current_date,
  therapist_id uuid references public.profiles(id) on delete set null default auth.uid(),
  subjective text,
  objective text,
  assessment text,
  plan text,
  session_notes text,
  status text not null default 'draft' check (status in ('draft','final')),
  finalised_at timestamptz,
  finalised_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_child_idx on public.clinical_notes(child_id, session_date desc);
create index notes_therapist_idx on public.clinical_notes(therapist_id);

-- IEP plans ------------------------------------------------------------------
create table public.iep_plans (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  title text not null,
  start_date date not null default current_date,
  review_date date,
  present_level text,     -- Present Level of Performance
  strengths text,
  needs text,
  long_term_goals text,
  teaching_strategies text,
  progress_summary text,
  status text not null default 'draft' check (status in ('draft','final','closed')),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  finalised_at timestamptz,
  finalised_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index iep_child_idx on public.iep_plans(child_id);

-- Goals (long-term goals and short-term objectives) -------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  iep_plan_id uuid references public.iep_plans(id) on delete set null,
  parent_goal_id uuid references public.goals(id) on delete set null, -- short-term objective -> long-term goal
  goal_type text not null default 'long_term' check (goal_type in ('long_term','short_term')),
  domain text not null,
  title text not null,
  description text,
  strategies text,
  measurement_method text not null default 'percentage'
    check (measurement_method in ('percentage','frequency','task_steps','rating')),
  unit text,                       -- e.g. "times per session"
  total_steps integer,             -- for task_steps
  baseline numeric not null default 0,
  target numeric not null,
  current_value numeric,           -- latest recorded value (maintained by trigger)
  status text not null default 'in_progress'
    check (status in ('not_started','in_progress','achieved','discontinued')),
  start_date date not null default current_date,
  review_date date,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_child_idx on public.goals(child_id);
create index goals_iep_idx on public.goals(iep_plan_id);
create index goals_review_idx on public.goals(review_date) where status in ('not_started','in_progress');

-- Goal updates ---------------------------------------------------------------
create table public.goal_updates (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  update_date date not null default current_date,
  value numeric not null,
  evidence text,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index goal_updates_goal_idx on public.goal_updates(goal_id, update_date);
create index goal_updates_child_idx on public.goal_updates(child_id);

-- Audit logs -----------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  child_id uuid,
  organisation_id uuid,
  changed_by uuid default auth.uid(),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_org_idx on public.audit_logs(organisation_id, created_at desc);
create index audit_record_idx on public.audit_logs(record_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- updated_at
do $$
declare t text;
begin
  foreach t in array array['organisations','branches','programmes','profiles','children',
    'child_services','assessments','soap_templates','clinical_notes','iep_plans','goals']
  loop
    execute format('create trigger %I_updated before update on public.%I
      for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- Child code: <ORGCODE>-<6 digit sequence>; branch must belong to organisation
create or replace function public.children_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare org_code text;
begin
  if not exists (select 1 from branches b where b.id = new.branch_id and b.organisation_id = new.organisation_id) then
    raise exception 'Branch does not belong to the selected organisation';
  end if;
  if tg_op = 'INSERT' then
    select code into org_code from organisations where id = new.organisation_id;
    new.child_code := org_code || '-' || lpad(nextval('child_code_seq')::text, 6, '0');
  else
    new.child_code := old.child_code; -- never changes
  end if;
  return new;
end $$;
create trigger children_bw before insert or update on public.children
  for each row execute function public.children_before_write();

-- Finalised clinical records are locked.
-- Draft -> final is allowed once; after that, no edits or deletes.
create or replace function public.lock_finalised()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status in ('final','closed') then
      raise exception 'Finalised records cannot be deleted';
    end if;
    return old;
  end if;
  if old.status = 'final' and tg_table_name <> 'iep_plans' then
    raise exception 'Finalised records cannot be edited';
  end if;
  if tg_table_name = 'iep_plans' and old.status in ('final','closed') then
    -- an IEP may only move final -> closed and update its progress summary
    if new.status not in ('final','closed') or
       (to_jsonb(new) - array['status','progress_summary','updated_at'])
       <> (to_jsonb(old) - array['status','progress_summary','updated_at']) then
      raise exception 'Finalised IEP content cannot be edited (only progress summary / closing)';
    end if;
  end if;
  if new.status = 'final' and old.status = 'draft' then
    new.finalised_at := now();
    new.finalised_by := auth.uid();
  end if;
  return new;
end $$;
create trigger assessments_lock before update or delete on public.assessments
  for each row execute function public.lock_finalised();
create trigger notes_lock before update or delete on public.clinical_notes
  for each row execute function public.lock_finalised();
create trigger iep_lock before update or delete on public.iep_plans
  for each row execute function public.lock_finalised();

-- Inserted directly as final: stamp finaliser
create or replace function public.stamp_final_on_insert()
returns trigger language plpgsql as $$
begin
  if new.status = 'final' then
    new.finalised_at := now();
    new.finalised_by := auth.uid();
  end if;
  return new;
end $$;
create trigger assessments_final_ins before insert on public.assessments
  for each row execute function public.stamp_final_on_insert();
create trigger notes_final_ins before insert on public.clinical_notes
  for each row execute function public.stamp_final_on_insert();
create trigger iep_final_ins before insert on public.iep_plans
  for each row execute function public.stamp_final_on_insert();

-- Goal updates: child_id must match goal; keep goals.current_value in sync
create or replace function public.goal_updates_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare g goals%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into g from goals where id = new.goal_id;
    new.child_id := g.child_id;
    return new;
  end if;
  return coalesce(new, old);
end $$;
create trigger goal_updates_bi before insert on public.goal_updates
  for each row execute function public.goal_updates_sync();

create or replace function public.goal_updates_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare gid uuid := coalesce(new.goal_id, old.goal_id);
begin
  update goals set current_value = (
    select value from goal_updates where goal_id = gid
    order by update_date desc, created_at desc limit 1)
  where id = gid;
  return null;
end $$;
create trigger goal_updates_ai after insert or delete on public.goal_updates
  for each row execute function public.goal_updates_after();

-- Generic audit trigger
create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  cid uuid;
  oid uuid;
begin
  if tg_table_name = 'children' then
    cid := (rec->>'id')::uuid;
  elsif rec ? 'child_id' then
    cid := (rec->>'child_id')::uuid;
  end if;
  if cid is not null then
    select organisation_id into oid from children where id = cid;
  elsif rec ? 'organisation_id' then
    oid := (rec->>'organisation_id')::uuid;
  end if;
  insert into audit_logs(table_name, record_id, action, child_id, organisation_id, changed_by, old_data, new_data)
  values (tg_table_name, (rec->>'id')::uuid, tg_op, cid, oid, auth.uid(),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['children','child_services','child_access_grants','assessments',
    'clinical_notes','iep_plans','goals','goal_updates','profiles']
  loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I
      for each row execute function public.audit_trigger()', t, t);
  end loop;
end $$;

-- New auth user -> profile (no organisation until an admin assigns one)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== supabase/migrations/20261130000002_rls.sql =====
-- GROW RECORD: Row Level Security
-- Access is enforced in the database. The frontend only hides what the user
-- cannot do anyway.
--
-- Role summary
--   super_admin  : everything, all organisations
--   org_admin    : all children/records in own organisation (+ explicitly granted children);
--                  manages branches, programmes, staff roles, access grants in own organisation
--   supervisor   : read/write clinical records for all children in own organisation (+ granted)
--   branch_admin : all children/records in own branch; registers children in own branch
--   therapist    : children assigned to them (primary staff or a service they deliver)
-- Cross-organisation access exists only through child_access_grants.

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so they can read profiles without RLS recursion)
-- ---------------------------------------------------------------------------
create or replace function public.auth_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

create or replace function public.auth_org() returns uuid
language sql stable security definer set search_path = public as $$
  select organisation_id from profiles where id = auth.uid() and active
$$;

create or replace function public.auth_branch() returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from profiles where id = auth.uid() and active
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'super_admin' from profiles where id = auth.uid() and active), false)
$$;

-- Has organisation `org` been granted access to child `cid`?
create or replace function public.org_has_grant(cid uuid, org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from child_access_grants g
                 where g.child_id = cid and g.organisation_id = org
                   and (g.expires_on is null or g.expires_on >= current_date))
$$;

-- Can the current user read/write clinical records of child `cid`?
create or replace function public.can_access_child(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from children c join profiles p on p.id = auth.uid() and p.active
    where c.id = cid and (
      p.role = 'super_admin'
      or (p.role in ('org_admin','supervisor')
          and (c.organisation_id = p.organisation_id or org_has_grant(c.id, p.organisation_id)))
      or (p.role = 'branch_admin' and c.branch_id = p.branch_id)
      or ((c.assigned_staff_id = p.id
           or exists (select 1 from child_services s
                      where s.child_id = c.id and s.staff_id = p.id and s.status = 'active'))
          and (c.organisation_id = p.organisation_id or org_has_grant(c.id, p.organisation_id)))
    )
  )
$$;

-- Can the current user manage (register / edit / grant) children in this org+branch?
create or replace function public.can_manage_branch(org uuid, br uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p where p.id = auth.uid() and p.active and (
      p.role = 'super_admin'
      or (p.role = 'org_admin' and p.organisation_id = org)
      or (p.role = 'branch_admin' and p.organisation_id = org and p.branch_id = br)
    )
  )
$$;

create or replace function public.can_manage_child(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id = cid and can_manage_branch(c.organisation_id, c.branch_id))
$$;

create or replace function public.is_org_admin_of(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_super_admin() or (auth_role() = 'org_admin' and auth_org() = org)
$$;

-- ---------------------------------------------------------------------------
-- Privilege-escalation guard on profiles
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then  -- SQL editor / service role / migrations
    return new;
  end if;
  if new.id <> old.id or new.email <> old.email then
    raise exception 'Profile id/email cannot be changed here';
  end if;
  if (new.role, new.organisation_id, new.branch_id, new.active)
     is distinct from (old.role, old.organisation_id, old.branch_id, old.active) then
    if is_super_admin() then
      return new;
    end if;
    if auth_role() = 'org_admin'
       and new.id <> auth.uid()
       and new.role <> 'super_admin' and old.role <> 'super_admin'
       and new.organisation_id = auth_org()
       and (old.organisation_id is null or old.organisation_id = auth_org())
       and (new.branch_id is null or exists (select 1 from branches b where b.id = new.branch_id and b.organisation_id = auth_org()))
    then
      return new;
    end if;
    raise exception 'Not allowed to change role, organisation, branch or status';
  end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile();

-- Assigned staff / service staff must belong to the child's org (or a granted org)
create or replace function public.check_staff_org()
returns trigger language plpgsql security definer set search_path = public as $$
declare staff uuid; cid uuid; corg uuid; sorg uuid;
begin
  if tg_table_name = 'children' then
    staff := new.assigned_staff_id; cid := new.id; corg := new.organisation_id;
  else
    staff := new.staff_id; cid := new.child_id;
    select organisation_id into corg from children where id = cid;
  end if;
  if staff is null then return new; end if;
  select organisation_id into sorg from profiles where id = staff;
  if sorg is distinct from corg and not org_has_grant(cid, sorg) then
    raise exception 'Staff member belongs to another organisation without an access grant';
  end if;
  return new;
end $$;
create trigger children_staff_org before insert or update on public.children
  for each row execute function public.check_staff_org();
create trigger services_staff_org before insert or update on public.child_services
  for each row execute function public.check_staff_org();

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.organisations       enable row level security;
alter table public.branches            enable row level security;
alter table public.programmes          enable row level security;
alter table public.profiles            enable row level security;
alter table public.children            enable row level security;
alter table public.child_services      enable row level security;
alter table public.child_access_grants enable row level security;
alter table public.assessments         enable row level security;
alter table public.soap_templates      enable row level security;
alter table public.clinical_notes      enable row level security;
alter table public.iep_plans           enable row level security;
alter table public.goals               enable row level security;
alter table public.goal_updates        enable row level security;
alter table public.audit_logs          enable row level security;

-- Nothing is readable without signing in
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;

-- Reference data -------------------------------------------------------------
create policy org_read on public.organisations for select to authenticated using (true);
create policy org_insert on public.organisations for insert to authenticated with check (is_super_admin());
create policy org_update on public.organisations for update to authenticated
  using (is_org_admin_of(id)) with check (is_org_admin_of(id));
create policy org_delete on public.organisations for delete to authenticated using (is_super_admin());

create policy branch_read on public.branches for select to authenticated using (true);
create policy branch_write on public.branches for all to authenticated
  using (is_org_admin_of(organisation_id)) with check (is_org_admin_of(organisation_id));

create policy prog_read on public.programmes for select to authenticated using (true);
create policy prog_write on public.programmes for all to authenticated
  using (is_org_admin_of(organisation_id)) with check (is_org_admin_of(organisation_id));

create policy tpl_read on public.soap_templates for select to authenticated
  using (organisation_id is null or organisation_id = auth_org() or is_super_admin());
create policy tpl_write on public.soap_templates for all to authenticated
  using ((organisation_id is null and is_super_admin()) or (organisation_id is not null and is_org_admin_of(organisation_id)))
  with check ((organisation_id is null and is_super_admin()) or (organisation_id is not null and is_org_admin_of(organisation_id)));

-- Profiles -------------------------------------------------------------------
create policy profile_read on public.profiles for select to authenticated using (
  id = auth.uid()
  or is_super_admin()
  or (organisation_id = auth_org())
  or (organisation_id is null and auth_role() = 'org_admin')
  or exists (select 1 from children c where c.assigned_staff_id = profiles.id and can_access_child(c.id))
);
create policy profile_update on public.profiles for update to authenticated
  using (id = auth.uid() or is_super_admin()
         or (auth_role() = 'org_admin' and (organisation_id = auth_org() or organisation_id is null)))
  with check (true); -- column-level rules enforced by protect_profile()
-- profiles are created by the auth trigger; no insert/delete from the client

-- Children -------------------------------------------------------------------
create policy child_read on public.children for select to authenticated
  using (can_access_child(id) or can_manage_branch(organisation_id, branch_id));
create policy child_insert on public.children for insert to authenticated
  with check (can_manage_branch(organisation_id, branch_id));
create policy child_update on public.children for update to authenticated
  using (can_manage_branch(organisation_id, branch_id))
  with check (can_manage_branch(organisation_id, branch_id));
create policy child_delete on public.children for delete to authenticated using (is_super_admin());

create policy svc_read on public.child_services for select to authenticated using (can_access_child(child_id));
create policy svc_write on public.child_services for all to authenticated
  using (can_manage_child(child_id)) with check (can_manage_child(child_id));
-- A partner organisation that has been granted access may add its own services/staff
create policy svc_partner on public.child_services for all to authenticated
  using (auth_role() = 'org_admin' and org_has_grant(child_id, auth_org())
         and exists (select 1 from programmes pr where pr.id = programme_id and pr.organisation_id = auth_org()))
  with check (auth_role() = 'org_admin' and org_has_grant(child_id, auth_org())
         and exists (select 1 from programmes pr where pr.id = programme_id and pr.organisation_id = auth_org())
         and (staff_id is null or exists (select 1 from profiles sp where sp.id = staff_id and sp.organisation_id = auth_org())));

create policy grant_read on public.child_access_grants for select to authenticated
  using (can_manage_child(child_id) or (organisation_id = auth_org() and auth_role() in ('org_admin','supervisor')));
create policy grant_insert on public.child_access_grants for insert to authenticated
  with check (exists (select 1 from children c where c.id = child_id and is_org_admin_of(c.organisation_id))
              and organisation_id <> (select organisation_id from children c where c.id = child_id));
create policy grant_delete on public.child_access_grants for delete to authenticated
  using (exists (select 1 from children c where c.id = child_id and is_org_admin_of(c.organisation_id)));

-- Clinical records -----------------------------------------------------------
-- Read/insert: anyone who can access the child.
-- Update/delete drafts: the author, or a non-therapist role with access.
create policy asm_read on public.assessments for select to authenticated using (can_access_child(child_id));
create policy asm_insert on public.assessments for insert to authenticated with check (can_access_child(child_id));
create policy asm_update on public.assessments for update to authenticated
  using (can_access_child(child_id) and (assessor_id = auth.uid() or auth_role() <> 'therapist'))
  with check (can_access_child(child_id));
create policy asm_delete on public.assessments for delete to authenticated
  using (can_access_child(child_id) and status = 'draft' and (assessor_id = auth.uid() or auth_role() <> 'therapist'));

create policy note_read on public.clinical_notes for select to authenticated using (can_access_child(child_id));
create policy note_insert on public.clinical_notes for insert to authenticated with check (can_access_child(child_id));
create policy note_update on public.clinical_notes for update to authenticated
  using (can_access_child(child_id) and (therapist_id = auth.uid() or auth_role() <> 'therapist'))
  with check (can_access_child(child_id));
create policy note_delete on public.clinical_notes for delete to authenticated
  using (can_access_child(child_id) and status = 'draft' and (therapist_id = auth.uid() or auth_role() <> 'therapist'));

create policy iep_read on public.iep_plans for select to authenticated using (can_access_child(child_id));
create policy iep_insert on public.iep_plans for insert to authenticated with check (can_access_child(child_id));
create policy iep_update on public.iep_plans for update to authenticated
  using (can_access_child(child_id)) with check (can_access_child(child_id));
create policy iep_delete on public.iep_plans for delete to authenticated
  using (can_access_child(child_id) and status = 'draft');

create policy goal_read on public.goals for select to authenticated using (can_access_child(child_id));
create policy goal_insert on public.goals for insert to authenticated with check (can_access_child(child_id));
create policy goal_update on public.goals for update to authenticated
  using (can_access_child(child_id)) with check (can_access_child(child_id));
create policy goal_delete on public.goals for delete to authenticated
  using (can_access_child(child_id) and auth_role() <> 'therapist');

create policy gu_read on public.goal_updates for select to authenticated using (can_access_child(child_id));
create policy gu_insert on public.goal_updates for insert to authenticated with check (can_access_child(child_id));
create policy gu_delete on public.goal_updates for delete to authenticated
  using (can_access_child(child_id) and (recorded_by = auth.uid() or auth_role() <> 'therapist'));

-- Audit logs: read-only, admins and supervisors of the organisation -----------
create policy audit_read on public.audit_logs for select to authenticated using (
  is_super_admin() or (organisation_id = auth_org() and auth_role() in ('org_admin','supervisor'))
);

-- ===== supabase/migrations/20261130000003_open_access.sql =====
-- GROW RECORD: OPEN ACCESS MODE (chosen by the project owner on 2026-11-30)
-- Anyone who creates an account on the sign-in page gets full (Super Admin) access
-- immediately. A login is still required: records are never public to anonymous visitors.
--
-- To return to role-based access later: replace handle_new_user() with the version in
-- 20261130000001_schema.sql and assign roles in Administration -> Users & roles.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name, role, organisation_id)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          'super_admin',
          (select id from organisations order by (code = 'LPT') desc, created_at limit 1))
  on conflict (id) do nothing;
  return new;
end $$;

-- Give everyone who already has an account full access too
update public.profiles set role = 'super_admin', active = true;

-- Accounts created before this setup ran have no profile yet: create them now
insert into public.profiles(id, email, full_name, role, organisation_id)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)), 'super_admin',
       (select id from public.organisations order by (code = 'LPT') desc, created_at limit 1)
from auth.users u
on conflict (id) do nothing;

-- ===== supabase/seed.sql =====
-- GROW RECORD: FICTIONAL demo data. No real children, families or staff.
-- Safe to run once on an empty database after the migrations.

insert into public.organisations (id, code, name, address, phone, email) values
 ('11111111-0000-0000-0000-000000000001','LPT','Let''z Play Therapy','(Demo address) Kuala Lumpur','03-0000 0001','hello@lpt.example'),
 ('11111111-0000-0000-0000-000000000002','SUR','SUREABLE','(Demo address) Selangor','03-0000 0002','hello@sureable.example');

insert into public.branches (id, organisation_id, name, address) values
 ('22222222-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','LPT Main Centre','Demo Street 1'),
 ('22222222-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','LPT North Branch','Demo Street 2'),
 ('22222222-0000-0000-0000-000000000003','11111111-0000-0000-0000-000000000002','SUREABLE Learning Hub','Demo Street 3');

insert into public.programmes (id, organisation_id, name, discipline) values
 ('33333333-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','Occupational Therapy','Occupational Therapy'),
 ('33333333-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001','Speech & Language Therapy','Speech Therapy'),
 ('33333333-0000-0000-0000-000000000003','11111111-0000-0000-0000-000000000001','Early Intervention Play','Early Intervention'),
 ('33333333-0000-0000-0000-000000000004','11111111-0000-0000-0000-000000000002','Special Education Class','Special Education'),
 ('33333333-0000-0000-0000-000000000005','11111111-0000-0000-0000-000000000002','Life Skills Programme','Special Education');

insert into public.soap_templates (organisation_id, name, subjective, objective, assessment, plan) values
 (null,'General therapy session',
  'Parent/guardian report: ',
  'Activities completed: \nObserved performance: ',
  'Progress towards goals: ',
  'Next session: \nHome programme: '),
 ('11111111-0000-0000-0000-000000000001','OT – fine motor session',
  'Parent reports on handwriting / self-care at home: ',
  'Grip: \nScissor skills: \nIn-hand manipulation: ',
  'Fine motor performance compared to last session: ',
  'Continue graded fine motor tasks. Home programme: playdough, pegboard.'),
 ('11111111-0000-0000-0000-000000000001','Speech – language session',
  'Parent reports on communication at home: ',
  'Expressive: \nReceptive: \nTurn-taking: ',
  'Language goals progress: ',
  'Model 2–3 word phrases during daily routines.'),
 ('11111111-0000-0000-0000-000000000002','Classroom observation',
  'Teacher/parent concerns: ',
  'Attention span: \nTask completion: \nPeer interaction: ',
  'Learning progress: ',
  'Classroom strategies for next week: ');

-- Children (child_code is generated automatically)
insert into public.children (id, full_name, date_of_birth, gender, guardian_name, guardian_relationship, guardian_phone,
  organisation_id, branch_id, programme_id, status, diagnosis) values
 ('44444444-0000-0000-0000-000000000001','Demo Child Aiman','2020-03-14','male','Demo Parent A','Mother','012-000 0001',
  '11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000001','active','Fictional – developmental delay'),
 ('44444444-0000-0000-0000-000000000002','Demo Child Sofia','2019-08-02','female','Demo Parent B','Father','012-000 0002',
  '11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000002','active','Fictional – speech delay'),
 ('44444444-0000-0000-0000-000000000003','Demo Child Hana','2021-01-20','female','Demo Parent C','Mother','012-000 0003',
  '11111111-0000-0000-0000-000000000001','22222222-0000-0000-0000-000000000002','33333333-0000-0000-0000-000000000003','on_hold',null),
 ('44444444-0000-0000-0000-000000000004','Demo Child Daniel','2016-11-05','male','Demo Guardian D','Grandmother','012-000 0004',
  '11111111-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000003','33333333-0000-0000-0000-000000000004','active','Fictional – learning difficulty'),
 ('44444444-0000-0000-0000-000000000005','Demo Child Mei Ling','2017-06-28','female','Demo Parent E','Mother','012-000 0005',
  '11111111-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000003','33333333-0000-0000-0000-000000000005','active',null);

-- Aiman also receives speech therapy (multiple services, one profile)
insert into public.child_services (child_id, programme_id, start_date) values
 ('44444444-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000002','2026-06-01');

-- Assessments (initial + reassessment)
insert into public.assessments (id, child_id, assessment_date, domain, tool_used, score, strengths, needs, findings, recommendations, status) values
 ('55555555-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000001','2026-05-10','Fine Motor','Clinical observation & checklist',42,
  'Enjoys construction play; good visual attention.','Weak pincer grasp; difficulty with scissors.',
  'Fine motor skills below age expectation.','Weekly OT, focus on grasp and bilateral coordination.','final'),
 ('55555555-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000001','2026-10-15','Fine Motor','Clinical observation & checklist',61,
  'Improved grasp; follows 2-step instructions.','Still needs support cutting curved lines.',
  'Clear progress since May.','Continue OT; add handwriting readiness tasks.','draft'),
 ('55555555-0000-0000-0000-000000000003','44444444-0000-0000-0000-000000000002','2026-07-01','Communication','Language sample',35,
  'Uses single words; good eye contact.','Limited 2-word combinations.',
  'Expressive language delay.','Speech therapy twice weekly.','final'),
 ('55555555-0000-0000-0000-000000000004','44444444-0000-0000-0000-000000000004','2026-02-01','Academic – Literacy','Teacher checklist',28,
  'Recognises most letters.','Blending CVC words.','Early reading stage.','Daily phonics practice in class.','final');

-- Link the October reassessment to the May assessment, then finalise it
update public.assessments set previous_assessment_id = '55555555-0000-0000-0000-000000000001'
 where id = '55555555-0000-0000-0000-000000000002';
update public.assessments set status = 'final' where id = '55555555-0000-0000-0000-000000000002';

-- SOAP notes
insert into public.clinical_notes (child_id, programme_id, session_date, subjective, objective, assessment, plan, session_notes, status) values
 ('44444444-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000001','2026-11-03',
  'Mother reports Aiman tried buttoning his shirt at home.','Completed pegboard (8/10 pegs). Cut straight line with assistance.',
  'Steady progress in pincer grasp.','Introduce curved-line cutting.','Engaged throughout 45 minute session.','final'),
 ('44444444-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000001','2026-11-17',
  'No new concerns.','Pegboard 10/10. Cut curved line with light assistance.',
  'Goal for pegboard nearly achieved.','Increase difficulty; start pre-writing shapes.',null,'draft'),
 ('44444444-0000-0000-0000-000000000002','33333333-0000-0000-0000-000000000002','2026-11-20',
  'Father reports more words at home.','Used 12 two-word phrases in 30 minutes with modelling.',
  'Emerging 2-word combinations.','Continue modelling during play.',null,'final');

-- IEP
insert into public.iep_plans (id, child_id, title, start_date, review_date, present_level, strengths, needs, long_term_goals, teaching_strategies, status) values
 ('66666666-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000004','IEP 2026 – Semester 2','2026-07-01','2026-12-15',
  'Recognises 22/26 letters; reads 5 sight words.','Motivated by praise; good memory for routines.',
  'Blending sounds; sustaining attention for 10 minutes.',
  'Read simple CVC words independently by end of year.',
  'Multisensory phonics, visual timer, short tasks with breaks.','final');

-- Goals (one per measurement method)
insert into public.goals (id, child_id, iep_plan_id, goal_type, domain, title, measurement_method, unit, total_steps, baseline, target, status, start_date, review_date) values
 ('77777777-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000001',null,'long_term','Fine Motor',
  'Places 10 pegs in pegboard independently','frequency','pegs',null,4,10,'in_progress','2026-05-15','2026-12-05'),
 ('77777777-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000001',null,'long_term','Self-care',
  'Buttons shirt independently','task_steps',null,5,1,5,'in_progress','2026-06-01','2027-01-15'),
 ('77777777-0000-0000-0000-000000000003','44444444-0000-0000-0000-000000000002',null,'long_term','Communication',
  'Uses 2-word phrases in 80% of opportunities','percentage','%',null,10,80,'in_progress','2026-07-05','2026-12-01'),
 ('77777777-0000-0000-0000-000000000004','44444444-0000-0000-0000-000000000004','66666666-0000-0000-0000-000000000001','short_term','Academic – Literacy',
  'Blends 3-letter CVC words','percentage','%',null,20,80,'in_progress','2026-07-01','2026-12-15'),
 ('77777777-0000-0000-0000-000000000005','44444444-0000-0000-0000-000000000004','66666666-0000-0000-0000-000000000001','short_term','Behaviour',
  'Stays on task for 10 minutes','rating',null,null,1,4,'in_progress','2026-07-01','2026-12-15');

insert into public.goal_updates (goal_id, child_id, update_date, value, evidence, notes) values
 ('77777777-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000001','2026-07-01',5,'Session observation',null),
 ('77777777-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000001','2026-09-01',7,'Session observation',null),
 ('77777777-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000001','2026-11-03',8,'Session observation','Faster than last month'),
 ('77777777-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000001','2026-08-01',2,'Parent video (described, not stored)',null),
 ('77777777-0000-0000-0000-000000000002','44444444-0000-0000-0000-000000000001','2026-11-01',3,'Therapist observation',null),
 ('77777777-0000-0000-0000-000000000003','44444444-0000-0000-0000-000000000002','2026-08-15',25,'Language sample',null),
 ('77777777-0000-0000-0000-000000000003','44444444-0000-0000-0000-000000000002','2026-10-15',45,'Language sample',null),
 ('77777777-0000-0000-0000-000000000004','44444444-0000-0000-0000-000000000004','2026-09-01',35,'Worksheet',null),
 ('77777777-0000-0000-0000-000000000004','44444444-0000-0000-0000-000000000004','2026-11-10',55,'Reading probe',null),
 ('77777777-0000-0000-0000-000000000005','44444444-0000-0000-0000-000000000004','2026-09-01',2,'Teacher rating',null),
 ('77777777-0000-0000-0000-000000000005','44444444-0000-0000-0000-000000000004','2026-11-10',3,'Teacher rating',null);

-- GROW RECORD: add service programmes (2026-12-01). Safe to run more than once.
-- Adds each programme to every organisation (LPT and SUREABLE); existing ones are left as they are.
-- Turn off any you don't need in the app: Administration -> Programmes -> Edit -> Active.
insert into public.programmes (organisation_id, name, discipline)
select o.id, p.name, p.discipline
from public.organisations o
cross join (values
  ('Behavior Therapy',          'Behavior Therapy'),
  ('Early Intervention Program', 'Early Intervention'),
  ('School Readiness Program',  'Education'),
  ('School Support Program',    'Education'),
  ('Bloom',                     'Bloom')
) as p(name, discipline)
on conflict (organisation_id, name) do nothing;

-- Link any existing accounts to the main organisation
update public.profiles set organisation_id = (select id from public.organisations order by (code = 'LPT') desc, created_at limit 1) where organisation_id is null;
