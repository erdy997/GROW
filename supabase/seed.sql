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
