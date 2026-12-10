// Renders sample narrative progress reports from FICTIONAL records and checks the
// no-fabrication rules. Usage:
//   npx esbuild scripts/report-samples.mjs --bundle --platform=node --format=esm \
//     --define:__BUILD__='"local"' --outfile=/tmp/report-samples.mjs && node /tmp/report-samples.mjs /tmp/reports
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { buildSeed } from '../src/lib/demoSeed'
import { progressReport } from '../src/lib/pdf'
import { buildNarrative } from '../src/lib/narrative'

const out = process.argv[2] || '/tmp/reports'
fs.mkdirSync(out, { recursive: true })
const db = buildSeed()
const byId = (xs) => Object.fromEntries(xs.map((x) => [x.id, x]))
const maps = { org: byId(db.organisations), branch: byId(db.branches), programme: byId(db.programmes), staff: byId(db.profiles) }
const app = {
  maps,
  branchName: (id) => maps.branch[id]?.name || '—',
  programmeName: (id) => maps.programme[id]?.name || '—',
  staffName: (id) => (id ? maps.staff[id]?.full_name || 'Staff (other organisation)' : '—'),
}
const T1 = db.profiles[1].id, T2 = db.profiles[2].id
const dataFor = (cid, extra = {}) => ({
  assessments: db.assessments.filter((a) => a.child_id === cid), notes: db.clinical_notes.filter((n) => n.child_id === cid),
  ieps: db.iep_plans.filter((p) => p.child_id === cid), goals: db.goals.filter((g) => g.child_id === cid),
  updates: db.goal_updates.filter((u) => u.child_id === cid), services: db.child_services.filter((s) => s.child_id === cid), ...extra,
})

// ---- richer fictional fixtures (not saved anywhere; built only for this check)
let k = 0
const id = (p) => `${p}-${++k}`
const A = (child, date, domain, tool, score, strengths, needs, findings, recs, prev = null, by = T1, status = 'final') =>
  ({ id: id('a'), child_id: child.id, assessment_date: date, domain, tool_used: tool, score, strengths, needs, findings, recommendations: recs, previous_assessment_id: prev, assessor_id: by, status })
const N = (child, prog, date, s, o, a, p, sn = null, by = T1, status = 'final') =>
  ({ id: id('n'), child_id: child.id, programme_id: prog, session_date: date, therapist_id: by, subjective: s, objective: o, assessment: a, plan: p, session_notes: sn, status })
const G = (child, domain, title, method, unit, steps, baseline, target, extra = {}) =>
  ({ id: id('g'), child_id: child.id, iep_plan_id: null, goal_type: 'long_term', domain, title, measurement_method: method, unit, total_steps: steps, baseline, target, current_value: null, status: 'in_progress', start_date: '2026-03-01', review_date: '2027-01-15', strategies: null, ...extra })
const U = (g, date, value, evidence) => ({ id: id('u'), goal_id: g.id, child_id: g.child_id, update_date: date, value, evidence })

// LPT – occupational therapy client
const lpt = { ...db.children[0], id: 'fx-lpt', child_code: 'LPT-000099', full_name: 'Demo Child Arif', date_of_birth: '2020-09-12', diagnosis: 'Fictional – Autism Spectrum Disorder (Level 1)', notes: 'Referred by paediatrician for fine motor and attention concerns. Mother reports difficulty with dressing and table-top activities at preschool.' }
const OT = lpt.programme_id
const lptA1 = A(lpt, '2026-02-20', 'Fine Motor', 'Clinical observation and fine motor checklist', 38, 'Enjoys construction toys; good visual tracking', 'Immature tripod grasp; unable to snip with scissors; poor bilateral coordination', 'Fine motor skills are below age expectation', 'Weekly occupational therapy focusing on grasp, scissor skills and bilateral coordination')
const lptA2 = A(lpt, '2026-11-05', 'Fine Motor', 'Clinical observation and fine motor checklist', 57, 'Emerging tripod grasp; snips paper independently', 'Cutting along curved lines; pencil pressure', 'Clear improvement in grasp and scissor use since February', 'Continue weekly OT; introduce pre-writing shapes and graded cutting tasks', lptA1.id)
const lptA3 = A(lpt, '2026-02-20', 'Behaviour', 'Structured observation', null, 'Responds well to visual schedules and praise', 'Attention to structured table-top activity of approximately 1 minute; frequent leaving of seat', 'Limited sustained attention during adult-led tasks', 'Use visual timer and short graded tasks with movement breaks')
const lptA4 = A(lpt, '2026-03-02', 'Self-care', 'Parent interview and observation', null, 'Cooperative during dressing routines', 'Requires full assistance with buttons and zips', 'Dependent for fastenings', 'Backward chaining for buttoning; practise at home daily')
const lptDraft = A(lpt, '2026-11-20', 'Communication', 'Draft screening', 20, 'DRAFTSTRENGTH', 'DRAFTNEED', 'DRAFTFINDING', 'DRAFTREC', null, T1, 'draft')
const lptNotes = [
  N(lpt, OT, '2026-07-03', 'Mother reports Arif avoids colouring at preschool.', 'Theraputty pinch-and-pull, tong transfer of 10 pompoms, snipping paper strips with hand-over-hand support', 'Tolerated resistive putty for 3 minutes; needed physical prompts for snipping', 'Continue resistive hand play. Home programme: playdough rolling and tong games 10 minutes daily.', 'Sat for 2-minute table-top blocks with visual timer'),
  N(lpt, OT, '2026-07-31', 'Mother has started tong games at home.', 'Obstacle course followed by table-top lacing card and snipping with verbal prompts', 'Snipped independently 4 of 10 attempts; attention to table-top 3 minutes', 'Progress to cutting straight lines.'),
  N(lpt, OT, '2026-08-28', 'No new concerns.', 'Cutting straight 15 cm lines; buttoning practice board (large buttons) using backward chaining', 'Completed final 2 steps of buttoning independently', 'Continue chaining; reduce size of buttons.'),
  N(lpt, OT, '2026-09-25', 'Teacher reports Arif now stays at the colouring table longer.', 'Pre-writing strokes on vertical surface; peg-board with tripod grasp', 'Copied vertical and horizontal lines; tripod grasp emerging with cue', 'Introduce circle and cross.'),
  N(lpt, OT, '2026-10-23', 'Mother reports Arif buttoned his school shirt with help on the top button.', 'Cutting along straight and gently curved lines; buttoning on own shirt', 'Cut straight lines within 1 cm; curved lines still deviating; attention to table-top 5 minutes with visual timer', 'Graded curved-line cutting. Home programme: buttoning own shirt each morning with backward chaining.'),
  N(lpt, OT, '2026-11-13', 'Mother pleased with dressing progress.', 'Circle and cross copying; tong and tweezer games; buttoning medium buttons', 'Copied circle; cross emerging; 4 of 5 buttoning steps independent', 'Introduce square; continue curved cutting.', 'Engaged for full 45-minute session with two movement breaks'),
  N(lpt, OT, '2026-11-27', 'DRAFTSUBJECTIVE', 'DRAFTOBJECTIVE', 'DRAFTASSESSMENT', 'DRAFTPLAN', null, T1, 'draft'),
]
const g1 = G(lpt, 'Fine Motor', 'Snips paper independently in 8 of 10 attempts', 'frequency', 'of 10 attempts', null, 0, 8, { strategies: 'Graded scissor tasks; hand-over-hand fading to verbal prompts.' })
const g2 = G(lpt, 'Behaviour', 'Attends to structured table-top activity for 5 minutes', 'frequency', 'minutes', null, 1, 5)
const g3 = G(lpt, 'Self-care', 'Buttons own shirt independently', 'task_steps', null, 5, 0, 5)
const g4 = G(lpt, 'Fine Motor', 'Copies pre-writing shapes (circle, cross, square)', 'rating', null, null, 1, 4)
const g5 = G(lpt, 'Gross Motor', 'Hops on one foot 5 times', 'frequency', 'hops', null, 1, 5) // planned, never measured
const lptGoals = [g1, g2, g3, g4, g5]
const lptUpd = [U(g1, '2026-07-31', 4, 'Session observation'), U(g1, '2026-10-23', 7, 'Session observation'), U(g1, '2026-11-13', 8, 'Session observation'),
  U(g2, '2026-07-03', 2, 'Timed observation'), U(g2, '2026-07-31', 3, 'Timed observation'), U(g2, '2026-10-23', 5, 'Timed observation'),
  U(g3, '2026-08-28', 2, 'Therapist observation'), U(g3, '2026-11-13', 4, 'Therapist observation'),
  U(g4, '2026-09-25', 2, 'Therapist rating'), U(g4, '2026-11-13', 3, 'Therapist rating')]
const lptData = { assessments: [lptA1, lptA2, lptA3, lptA4, lptDraft], notes: lptNotes, ieps: [], goals: lptGoals, updates: lptUpd, services: [] }

// SUREABLE – special education learner with IEP
const sur = { ...db.children[3], gender: 'female', id: 'fx-sur', child_code: 'SUR-000099', full_name: 'Demo Child Farah', date_of_birth: '2017-04-03', diagnosis: null, notes: null }
const SE = sur.programme_id
const surIep = { id: 'fx-iep', child_id: sur.id, title: 'IEP 2026 – Semester 2', start_date: '2026-07-01', review_date: '2026-12-15', present_level: 'Recognises 20 of 26 letter sounds; counts objects to 10 with one-to-one correspondence', strengths: 'Motivated by praise; good memory for class routines', needs: 'Blending CVC words; counting beyond 10; packing own bag', long_term_goals: 'Read and write simple CVC words; count and compare to 20', teaching_strategies: 'Multisensory phonics, visual task cards, short tasks with planned breaks, peer modelling', progress_summary: null, status: 'final', created_by: T2 }
const surA1 = A(sur, '2026-06-15', 'Academic – Literacy', 'Teacher literacy checklist', 30, 'Recognises most letter sounds', 'Blending sounds into CVC words', 'Early pre-reading stage', 'Daily multisensory phonics in small group', null, T2)
const surA2 = A(sur, '2026-11-20', 'Academic – Literacy', 'Teacher literacy checklist', 48, 'Blends most CVC words with picture support', 'Reading CVC words without picture cues', 'Progress in blending; reading accuracy still emerging', 'Continue phonics; add decodable readers', surA1.id, T2)
const surA3 = A(sur, '2026-06-15', 'Life Skills', 'Classroom routine checklist', null, 'Follows morning routine with visual timetable', 'Packing own bag and organising materials', 'Relies on adult prompts for transitions', 'Visual task card for end-of-day routine', null, T2)
const surNotes = [
  N(sur, SE, '2026-07-08', 'Grandmother reports Farah enjoys letter songs at home.', 'Small-group phonics with sand tray letters; counting bears to 10', 'Blended 2 of 10 CVC words with support', 'Daily blending practice. Home programme: read picture word cards with grandmother 5 minutes daily.', null, T2),
  N(sur, SE, '2026-09-16', 'No concerns.', 'Phonics games; end-of-day routine using visual task card', 'Blended 5 of 10 CVC words; packed bag with 2 prompts', 'Fade prompts for bag packing.', null, T2),
  N(sur, SE, '2026-11-11', 'Grandmother reports Farah reads short words on signboards.', 'Decodable picture books; counting and comparing groups to 15', 'Blended 7 of 10 CVC words; counted to 15 with one error', 'Introduce decodable readers.', null, T2),
]
const sg1 = { ...G(sur, 'Academic – Literacy', 'Blends 3-letter CVC words', 'percentage', '%', null, 20, 80), iep_plan_id: surIep.id, goal_type: 'short_term' }
const sg2 = { ...G(sur, 'Life Skills', 'Packs own bag at end of day', 'task_steps', null, 4, 1, 4), iep_plan_id: surIep.id, goal_type: 'short_term' }
const sg3 = { ...G(sur, 'Academic – Numeracy', 'Counts and compares groups to 20', 'percentage', '%', null, 30, 80), iep_plan_id: surIep.id, goal_type: 'short_term' }
const surData = { assessments: [surA1, surA2, surA3], notes: surNotes, ieps: [surIep], goals: [sg1, sg2, sg3],
  updates: [U(sg1, '2026-09-16', 50, 'Reading probe'), U(sg1, '2026-11-11', 70, 'Reading probe'), U(sg2, '2026-09-16', 2, 'Teacher checklist'), U(sg2, '2026-11-11', 4, 'Teacher checklist')], services: [] }

const cases = [
  ['LPT_narrative_sample', lpt, lptData, { from: '2026-06-01', to: '2026-11-30' }],
  ['SUREABLE_narrative_sample', sur, surData, { from: '2026-06-01', to: '2026-11-30' }],
  ['LPT_demo_seed_Aiman', db.children[0], dataFor(db.children[0].id), { from: '2026-01-01', to: '2026-12-10' }],
  ['SUR_demo_seed_MeiLing_no_records', db.children[4], dataFor(db.children[4].id), { from: '2026-01-01', to: '2026-12-10' }],
]

const textOf = (r) => r.sections.flatMap((s) => s.blocks.map((b) => b.p || b.sub || b.note || (b.table ? b.table.body.flat().join(' ') : ''))).join('\n')
for (const [name, child, data, opts] of cases) {
  const before = JSON.stringify(data)
  const r = buildNarrative(app, child, data, opts)
  const doc = progressReport(app, child, data, opts)
  assert.equal(JSON.stringify(data), before, 'records must not be modified')
  const text = textOf(r)
  // 1. Drafts never used
  assert.ok(!/DRAFT[A-Z]/.test(text), `${name}: draft content leaked`)
  // 2. Unassessed domains never get a profile heading
  const s3subs = r.sections[2].blocks.filter((b) => b.sub).map((b) => b.sub)
  const assessed = new Set(data.assessments.filter((a) => a.status === 'final').map((a) => a.domain))
  for (const s of s3subs) assert.ok(assessed.has(s) || s.startsWith('Individualised'), `${name}: unassessed domain ${s} in profile`)
  // 3. No delivered-intervention wording without finalised sessions in the period
  const sessions = data.notes.filter((n) => n.status === 'final' && n.session_date >= opts.from && n.session_date <= opts.to)
  if (!sessions.length) assert.match(text, /does not describe any .* as having been delivered/)
  // 4. Goals without progress entries are "Not Reassessed", never given a value
  for (const g of data.goals) if (!data.updates.some((u) => u.goal_id === g.id)) {
    const row = r.sections[5].blocks.find((b) => b.table)?.table.body.find((x) => x[0].startsWith(g.title))
    assert.equal(row?.[5], 'Not Reassessed', `${name}: ${g.title}`)
  }
  fs.writeFileSync(`${out}/${name}.pdf`, Buffer.from(doc.output('arraybuffer')))
  fs.writeFileSync(`${out}/${name}.txt`, r.sections.map((s, i) => `\n${i + 1}. ${s.title.toUpperCase()}\n` + s.blocks.map((b) => b.p || (b.sub && `## ${b.sub}`) || (b.note && `(${b.note})`) || (b.table && b.table.body.map((x) => x.join(' | ')).join('\n'))).join('\n')).join('\n'))
  console.log(`${name}: ${doc.getNumberOfPages()} page(s) – checks passed`)
}
