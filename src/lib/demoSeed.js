// FICTIONAL demo data for demo mode (mirrors supabase/seed.sql). No real people.
const ORG_LPT = '11111111-0000-0000-0000-000000000001'
const ORG_SUR = '11111111-0000-0000-0000-000000000002'
const BR1 = '22222222-0000-0000-0000-000000000001'
const BR2 = '22222222-0000-0000-0000-000000000002'
const BR3 = '22222222-0000-0000-0000-000000000003'
const P = (n) => `33333333-0000-0000-0000-00000000000${n}`
const C = (n) => `44444444-0000-0000-0000-00000000000${n}`
const G = (n) => `77777777-0000-0000-0000-00000000000${n}`
export const DEMO_USER_ID = '99999999-0000-0000-0000-000000000001'
const T1 = '99999999-0000-0000-0000-000000000002'
const T2 = '99999999-0000-0000-0000-000000000003'
const ts = '2026-11-01T08:00:00Z'

export function buildSeed() {
  const organisations = [
    { id: ORG_LPT, code: 'LPT', name: "Let'z Play Therapy", address: '(Demo address) Kuala Lumpur', phone: '03-0000 0001', email: 'hello@lpt.example' },
    { id: ORG_SUR, code: 'SUR', name: 'SUREABLE', address: '(Demo address) Selangor', phone: '03-0000 0002', email: 'hello@sureable.example' },
  ]
  const branches = [
    { id: BR1, organisation_id: ORG_LPT, name: 'LPT Main Centre' },
    { id: BR2, organisation_id: ORG_LPT, name: 'LPT North Branch' },
    { id: BR3, organisation_id: ORG_SUR, name: 'SUREABLE Learning Hub' },
  ]
  const programmes = [
    { id: P(1), organisation_id: ORG_LPT, name: 'Occupational Therapy', discipline: 'Occupational Therapy', active: true },
    { id: P(2), organisation_id: ORG_LPT, name: 'Speech & Language Therapy', discipline: 'Speech Therapy', active: true },
    { id: P(3), organisation_id: ORG_LPT, name: 'Early Intervention Play', discipline: 'Early Intervention', active: true },
    { id: P(4), organisation_id: ORG_SUR, name: 'Special Education Class', discipline: 'Special Education', active: true },
    { id: P(5), organisation_id: ORG_SUR, name: 'Life Skills Programme', discipline: 'Special Education', active: true },
    // Added 2026-12-01 for both organisations (mirrors supabase/add_programmes.sql)
    ...[ORG_LPT, ORG_SUR].flatMap((org) => [
      ['Behavior Therapy', 'Behavior Therapy'], ['Early Intervention Program', 'Early Intervention'],
      ['School Readiness Program', 'Education'], ['School Support Program', 'Education'], ['Bloom', 'Bloom'],
    ].map(([name, discipline], i) => ({ id: `prog-${org.slice(-1)}-${i}`, organisation_id: org, name, discipline, active: true }))),
  ]
  const profiles = [
    { id: DEMO_USER_ID, email: 'demo.superadmin@example.com', full_name: 'Demo Super Admin', role: 'super_admin', organisation_id: ORG_LPT, branch_id: null, job_title: 'System Administrator', active: true },
    { id: T1, email: 'demo.ot@example.com', full_name: 'Demo OT Therapist', role: 'therapist', organisation_id: ORG_LPT, branch_id: BR1, job_title: 'Occupational Therapist', registration_no: 'DEMO-OT-01', active: true },
    { id: T2, email: 'demo.teacher@example.com', full_name: 'Demo SUREABLE Teacher', role: 'therapist', organisation_id: ORG_SUR, branch_id: BR3, job_title: 'Special Education Teacher', active: true },
  ]
  const soap_templates = [
    { id: 't1', organisation_id: null, name: 'General therapy session', subjective: 'Parent/guardian report: ', objective: 'Activities completed: \nObserved performance: ', assessment: 'Progress towards goals: ', plan: 'Next session: \nHome programme: ' },
    { id: 't2', organisation_id: ORG_LPT, name: 'OT – fine motor session', subjective: 'Parent reports on handwriting / self-care at home: ', objective: 'Grip: \nScissor skills: \nIn-hand manipulation: ', assessment: 'Fine motor performance compared to last session: ', plan: 'Continue graded fine motor tasks. Home programme: playdough, pegboard.' },
    { id: 't3', organisation_id: ORG_LPT, name: 'Speech – language session', subjective: 'Parent reports on communication at home: ', objective: 'Expressive: \nReceptive: \nTurn-taking: ', assessment: 'Language goals progress: ', plan: 'Model 2–3 word phrases during daily routines.' },
    { id: 't4', organisation_id: ORG_SUR, name: 'Classroom observation', subjective: 'Teacher/parent concerns: ', objective: 'Attention span: \nTask completion: \nPeer interaction: ', assessment: 'Learning progress: ', plan: 'Classroom strategies for next week: ' },
  ]
  const child = (n, code, name, dob, gender, guardian, rel, org, br, prog, staff, status, diagnosis) => ({
    id: C(n), child_code: code, full_name: name, date_of_birth: dob, gender, guardian_name: guardian, guardian_relationship: rel,
    guardian_phone: `012-000 000${n}`, organisation_id: org, branch_id: br, programme_id: prog, assigned_staff_id: staff, status, diagnosis, created_at: ts, updated_at: ts,
  })
  const children = [
    child(1, 'LPT-000001', 'Demo Child Aiman', '2020-03-14', 'male', 'Demo Parent A', 'Mother', ORG_LPT, BR1, P(1), T1, 'active', 'Fictional – developmental delay'),
    child(2, 'LPT-000002', 'Demo Child Sofia', '2019-08-02', 'female', 'Demo Parent B', 'Father', ORG_LPT, BR1, P(2), T1, 'active', 'Fictional – speech delay'),
    child(3, 'LPT-000003', 'Demo Child Hana', '2021-01-20', 'female', 'Demo Parent C', 'Mother', ORG_LPT, BR2, P(3), null, 'on_hold', null),
    child(4, 'SUR-000004', 'Demo Child Daniel', '2016-11-05', 'male', 'Demo Guardian D', 'Grandmother', ORG_SUR, BR3, P(4), T2, 'active', 'Fictional – learning difficulty'),
    child(5, 'SUR-000005', 'Demo Child Mei Ling', '2017-06-28', 'female', 'Demo Parent E', 'Mother', ORG_SUR, BR3, P(5), T2, 'active', null),
  ]
  const child_services = [{ id: 's1', child_id: C(1), programme_id: P(2), staff_id: null, start_date: '2026-06-01', status: 'active' }]
  const A = (n) => `55555555-0000-0000-0000-00000000000${n}`
  const asm = (n, c, date, domain, tool, score, s, nd, f, r, prev, by) => ({
    id: A(n), child_id: c, assessment_date: date, domain, tool_used: tool, score, strengths: s, needs: nd, findings: f, recommendations: r,
    previous_assessment_id: prev, assessor_id: by, status: 'final', finalised_at: date + 'T10:00:00Z', finalised_by: by, created_at: date + 'T09:00:00Z', updated_at: date + 'T10:00:00Z',
  })
  const assessments = [
    asm(1, C(1), '2026-05-10', 'Fine Motor', 'Clinical observation & checklist', 42, 'Enjoys construction play; good visual attention.', 'Weak pincer grasp; difficulty with scissors.', 'Fine motor skills below age expectation.', 'Weekly OT, focus on grasp and bilateral coordination.', null, T1),
    asm(2, C(1), '2026-10-15', 'Fine Motor', 'Clinical observation & checklist', 61, 'Improved grasp; follows 2-step instructions.', 'Still needs support cutting curved lines.', 'Clear progress since May.', 'Continue OT; add handwriting readiness tasks.', A(1), T1),
    asm(3, C(2), '2026-07-01', 'Communication', 'Language sample', 35, 'Uses single words; good eye contact.', 'Limited 2-word combinations.', 'Expressive language delay.', 'Speech therapy twice weekly.', null, T1),
    asm(4, C(4), '2026-02-01', 'Academic – Literacy', 'Teacher checklist', 28, 'Recognises most letters.', 'Blending CVC words.', 'Early reading stage.', 'Daily phonics practice in class.', null, T2),
  ]
  const note = (id, c, prog, date, s, o, a, p, sn, status, by) => ({
    id, child_id: c, programme_id: prog, session_date: date, therapist_id: by, subjective: s, objective: o, assessment: a, plan: p, session_notes: sn, status,
    finalised_at: status === 'final' ? date + 'T12:00:00Z' : null, finalised_by: status === 'final' ? by : null, created_at: date + 'T11:00:00Z', updated_at: date + 'T12:00:00Z',
  })
  const clinical_notes = [
    note('n1', C(1), P(1), '2026-11-03', 'Mother reports Aiman tried buttoning his shirt at home.', 'Completed pegboard (8/10 pegs). Cut straight line with assistance.', 'Steady progress in pincer grasp.', 'Introduce curved-line cutting.', 'Engaged throughout 45 minute session.', 'final', T1),
    note('n2', C(1), P(1), '2026-11-17', 'No new concerns.', 'Pegboard 10/10. Cut curved line with light assistance.', 'Goal for pegboard nearly achieved.', 'Increase difficulty; start pre-writing shapes.', null, 'draft', T1),
    note('n3', C(2), P(2), '2026-11-20', 'Father reports more words at home.', 'Used 12 two-word phrases in 30 minutes with modelling.', 'Emerging 2-word combinations.', 'Continue modelling during play.', null, 'final', T1),
  ]
  const IEP1 = '66666666-0000-0000-0000-000000000001'
  const iep_plans = [{
    id: IEP1, child_id: C(4), title: 'IEP 2026 – Semester 2', start_date: '2026-07-01', review_date: '2026-12-15',
    present_level: 'Recognises 22/26 letters; reads 5 sight words.', strengths: 'Motivated by praise; good memory for routines.',
    needs: 'Blending sounds; sustaining attention for 10 minutes.', long_term_goals: 'Read simple CVC words independently by end of year.',
    teaching_strategies: 'Multisensory phonics, visual timer, short tasks with breaks.', progress_summary: null,
    status: 'final', created_by: T2, finalised_at: '2026-07-01T10:00:00Z', finalised_by: T2, created_at: '2026-07-01T09:00:00Z', updated_at: '2026-07-01T10:00:00Z',
  }]
  const goal = (n, c, iep, type, domain, title, method, unit, steps, baseline, target, current, start, review) => ({
    id: G(n), child_id: c, iep_plan_id: iep, parent_goal_id: null, goal_type: type, domain, title, description: null, strategies: null,
    measurement_method: method, unit, total_steps: steps, baseline, target, current_value: current, status: 'in_progress',
    start_date: start, review_date: review, created_at: start + 'T09:00:00Z', updated_at: start + 'T09:00:00Z',
  })
  const goals = [
    goal(1, C(1), null, 'long_term', 'Fine Motor', 'Places 10 pegs in pegboard independently', 'frequency', 'pegs', null, 4, 10, 8, '2026-05-15', '2026-12-05'),
    goal(2, C(1), null, 'long_term', 'Self-care', 'Buttons shirt independently', 'task_steps', null, 5, 1, 5, 3, '2026-06-01', '2027-01-15'),
    goal(3, C(2), null, 'long_term', 'Communication', 'Uses 2-word phrases in 80% of opportunities', 'percentage', '%', null, 10, 80, 45, '2026-07-05', '2026-12-01'),
    goal(4, C(4), IEP1, 'short_term', 'Academic – Literacy', 'Blends 3-letter CVC words', 'percentage', '%', null, 20, 80, 55, '2026-07-01', '2026-12-15'),
    goal(5, C(4), IEP1, 'short_term', 'Behaviour', 'Stays on task for 10 minutes', 'rating', null, null, 1, 4, 3, '2026-07-01', '2026-12-15'),
  ]
  let u = 0
  const gu = (g, c, date, value, evidence, notes, by) => ({ id: `u${++u}`, goal_id: G(g), child_id: C(c), update_date: date, value, evidence, notes, recorded_by: by, created_at: date + 'T12:00:00Z' })
  const goal_updates = [
    gu(1, 1, '2026-07-01', 5, 'Session observation', null, T1), gu(1, 1, '2026-09-01', 7, 'Session observation', null, T1), gu(1, 1, '2026-11-03', 8, 'Session observation', 'Faster than last month', T1),
    gu(2, 1, '2026-08-01', 2, 'Parent report', null, T1), gu(2, 1, '2026-11-01', 3, 'Therapist observation', null, T1),
    gu(3, 2, '2026-08-15', 25, 'Language sample', null, T1), gu(3, 2, '2026-10-15', 45, 'Language sample', null, T1),
    gu(4, 4, '2026-09-01', 35, 'Worksheet', null, T2), gu(4, 4, '2026-11-10', 55, 'Reading probe', null, T2),
    gu(5, 4, '2026-09-01', 2, 'Teacher rating', null, T2), gu(5, 4, '2026-11-10', 3, 'Teacher rating', null, T2),
  ]
  return { organisations, branches, programmes, profiles, soap_templates, children, child_services, child_access_grants: [], assessments, clinical_notes, iep_plans, goals, goal_updates, audit_logs: [], _seq: 5 }
}
