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
