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
