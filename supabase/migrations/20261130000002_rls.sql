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
