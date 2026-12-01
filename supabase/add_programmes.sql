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
