-- GROW RECORD: assign roles to DEMO users.
-- 1. In Supabase Dashboard > Authentication > Users, create (or invite) these users
--    with your own strong passwords. Use addresses you control; the ones below are
--    placeholders – edit them to match the users you created.
-- 2. Run this script in the SQL editor.
-- Never commit real passwords or real staff/patient details.

update public.profiles set full_name = 'Demo Super Admin', role = 'super_admin',
  organisation_id = '11111111-0000-0000-0000-000000000001', job_title = 'System Administrator'
  where email = 'superadmin@example.com';

update public.profiles set full_name = 'Demo LPT Admin', role = 'org_admin',
  organisation_id = '11111111-0000-0000-0000-000000000001', job_title = 'Centre Manager'
  where email = 'lpt.admin@example.com';

update public.profiles set full_name = 'Demo OT Therapist', role = 'therapist',
  organisation_id = '11111111-0000-0000-0000-000000000001',
  branch_id = '22222222-0000-0000-0000-000000000001', job_title = 'Occupational Therapist'
  where email = 'lpt.therapist@example.com';

update public.profiles set full_name = 'Demo SUREABLE Teacher', role = 'therapist',
  organisation_id = '11111111-0000-0000-0000-000000000002',
  branch_id = '22222222-0000-0000-0000-000000000003', job_title = 'Special Education Teacher'
  where email = 'sureable.teacher@example.com';

-- Assign demo children to the demo staff
update public.children set assigned_staff_id = (select id from public.profiles where email = 'lpt.therapist@example.com')
  where id in ('44444444-0000-0000-0000-000000000001','44444444-0000-0000-0000-000000000002');
update public.children set assigned_staff_id = (select id from public.profiles where email = 'sureable.teacher@example.com')
  where id in ('44444444-0000-0000-0000-000000000004','44444444-0000-0000-0000-000000000005');
