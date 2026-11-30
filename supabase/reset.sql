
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
