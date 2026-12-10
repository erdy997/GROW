// Narrative progress report: turns the child's existing records into the 8-section
// professional narrative that pdf.js renders (progressReport).
//
// There is no AI/LLM here. Every sentence is a fixed template filled ONLY with values
// already recorded in the system, so nothing can be invented. Rules enforced in code:
//   1. Only FINALISED assessments and session (SOAP) notes are used; drafts are excluded.
//   2. Intervention is described as delivered ONLY from finalised session notes dated in
//      the reporting period. Assessment recommendations, IEP teaching strategies and
//      session plans are always worded as "planned" / "recommended", never as completed.
//   3. A domain appears in the functional profile only if it has an assessment. Areas
//      with no assessment are named as "not assessed" and never described as difficulties.
//   4. Baseline/current values come from recorded goal baselines, progress entries and
//      assessment scores up to the end of the period. Missing values are shown as
//      "Not documented" / "Not reassessed", never estimated.
//   5. Goal status is derived from recorded values only (see goalOutcome).
//   6. Interpretive sentences are hedged ("may"), tied to recorded needs, and progress is
//      never attributed to intervention as proven cause.
// The underlying records are only read, never changed.
import { age, formatDate, formatValue, goalProgress, METHODS } from './utils'

// ---------------------------------------------------------------- terminology
export const VOCAB = {
  LPT: {
    title: 'Clinical Progress Report',
    subtitle: 'Assessment, Therapy Intervention and Clinical Progress',
    practitioner: 'therapist',
    session: 'therapy session',
    sessions: 'therapy sessions',
    intervention: 'therapy intervention',
    delivered: 'Therapy sessions',
    profile: 'clinical profile',
    observations: 'clinical observations',
    functional: 'functional abilities',
    progressWord: 'clinical progress',
    s3: 'Assessment Findings and Functional Profile',
    s4: 'Therapy Intervention and Clinical Progress',
    s5: 'Clinical Analysis',
    s7: 'Recommendations and Next Intervention Plan',
    recordsName: 'therapy session records',
    continueWord: 'continued therapy intervention',
  },
  SUR: {
    title: 'Developmental Progress Report',
    subtitle: 'Learning, Independence and Developmental Progress',
    practitioner: 'teacher',
    session: 'learning session',
    sessions: 'learning sessions',
    intervention: 'learning support',
    delivered: 'Learning sessions',
    profile: 'developmental profile',
    observations: 'developmental observations',
    functional: 'learning and adaptive skills',
    progressWord: 'developmental progress',
    s3: 'Assessment Findings and Developmental Profile',
    s4: 'Learning Support and Developmental Progress',
    s5: 'Developmental and Functional Analysis',
    s7: 'Recommendations and Next Learning Plan',
    recordsName: 'learning session records',
    continueWord: 'continued structured learning support',
  },
}
export const variantFor = (org) => (/sure/i.test(`${org?.code || ''} ${org?.name || ''}`) ? 'SUR' : 'LPT')

// Hedged, generic implications per domain (used only when needs were recorded).
const DOMAIN_IMPACT = {
  'Fine Motor': 'everyday tasks that rely on hand skills, such as handling utensils, fastening clothing, drawing and early writing',
  'Gross Motor': 'movement-based activities such as play, navigating the environment and participation in physical routines',
  'Sensory Processing': 'tolerance of everyday sensory experiences, readiness to engage and participation in group settings',
  Communication: 'expressing needs, understanding others and taking part in everyday interactions',
  Speech: 'how easily others understand the child in daily communication',
  Language: 'understanding instructions, expressing ideas and following classroom or home routines',
  'Social & Emotional': 'interaction with peers and adults, coping with change and emotional regulation',
  Behaviour: 'attention, task participation and the ability to follow routines across settings',
  'Self-care': 'independence in daily routines such as dressing, eating and personal care',
  Cognitive: 'problem solving, attention and learning new concepts',
  'Academic – Literacy': 'reading and early literacy tasks in the classroom',
  'Academic – Numeracy': 'number concepts and early mathematics tasks in the classroom',
  'Life Skills': 'practical daily living tasks and independence at home and in the community',
}

// Functional areas for Section 5 and the recorded domains that inform them.
const AREAS = [
  { key: 'daily', label: 'Daily functioning', domains: ['Fine Motor', 'Gross Motor', 'Sensory Processing', 'Self-care', 'Life Skills'],
    impact: 'everyday routines that depend on these skills may need additional adult support, prompting or extra time' },
  { key: 'learning', label: 'Learning and task participation', domains: ['Cognitive', 'Academic – Literacy', 'Academic – Numeracy', 'Behaviour', 'Fine Motor', 'Language'],
    impact: 'participation in structured learning and table-top tasks may be affected, particularly where tasks draw on these skills' },
  { key: 'comm', label: 'Communication', domains: ['Communication', 'Speech', 'Language'],
    impact: 'expressing needs, being understood and understanding others in daily interactions may be affected' },
  { key: 'social', label: 'Social interaction', domains: ['Social & Emotional', 'Communication', 'Language'],
    impact: 'the ease with which the child joins in play and interaction with peers and adults may be influenced' },
  { key: 'emotion', label: 'Emotional and behavioural regulation', domains: ['Social & Emotional', 'Behaviour', 'Sensory Processing'],
    impact: 'managing emotions, transitions and behaviour across settings may require continued support' },
  { key: 'indep', label: 'Independence and adaptive functioning', domains: ['Self-care', 'Life Skills'],
    impact: 'the child may currently rely on adult assistance for some self-care and daily living tasks' },
]

// ---------------------------------------------------------------- text helpers
const clean = (t) => (t == null ? '' : String(t).replace(/\s+/g, ' ').trim())
const stop = (t) => { t = clean(t); return !t ? '' : /[.!?]$/.test(t) ? t : t + '.' }
const bare = (t) => clean(t).replace(/[.;:,\s]+$/, '')
// Lower-case the first letter so recorded text reads inside a sentence, unless it looks
// like an acronym or proper name (e.g. "OT", "CVC", the child's name).
function lc(t, keep = []) {
  t = clean(t)
  const w = t.split(/[\s,;:.]/)[0]
  if (!w || w.length < 2 || /[A-Z]/.test(w.slice(1)) || keep.includes(w)) return t
  return t[0].toLowerCase() + t.slice(1)
}
const list = (xs) => { xs = xs.filter(Boolean); return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` }
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`
const NAME_PREFIX = /^(muhammad|mohd|mohamad|mohammad|muhamad|md|nur|nurul|siti|ahmad|abdul|demo|child)$/i
// Name used in running text: drop patronymics (bin/binti/a/l/a/p ...) and common
// prefixes (Muhammad, Nur ...). Otherwise keep the whole name (e.g. Chinese names).
function firstName(full) {
  const given = clean(full).split(/\s+(?:bin|binti|bt|a\/l|a\/p|s\/o|d\/o)\s+/i)[0]
  const parts = given.split(' ')
  const i = parts.findIndex((p) => !NAME_PREFIX.test(p))
  return (i < 0 ? given : parts.slice(i).join(' ')) || 'The child'
}
const q = (t) => `"${bare(t)}"`
const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 864e5
const asc = (k) => (a, b) => (a[k] || '').localeCompare(b[k] || '')

// ---------------------------------------------------------------- goal maths
const dirOf = (g) => Math.sign(Number(g.target) - Number(g.baseline)) || 1
const floorValue = (g) => (g.measurement_method === 'rating' ? 1 : 0)

// Classify a baseline → latest change. latest null = not reassessed.
export function changeLabel(baseline, latest, { dir = 1, floor = null, target = null } = {}) {
  if (latest == null || baseline == null) return 'Not reassessed'
  const d = (Number(latest) - Number(baseline)) * dir
  if (target != null && (Number(latest) - Number(target)) * dir >= 0 && d > 0) return 'Improved (target met)'
  if (d > 0) return 'Improved'
  if (d < 0) return 'Regression'
  if (floor != null && Number(latest) === floor) return 'Not yet demonstrated'
  return 'Maintained'
}

// Goal outcome from recorded evidence only.
//  Achieved:           status "achieved", or latest recorded value reaches the target
//  Partially Achieved: latest value has moved at least half way from baseline to target
//  Ongoing:            some recorded gain, less than half way
//  Not Yet Achieved:   reassessed but no gain yet (or goal discontinued)
//  Not Reassessed:     no progress entry recorded up to the end of the period
export function goalOutcome(g, latest) {
  if (g.status === 'achieved') return 'Achieved'
  if (latest == null) return g.status === 'discontinued' ? 'Not Yet Achieved (discontinued)' : 'Not Reassessed'
  const pct = goalProgress({ ...g, current_value: latest })
  const lbl = pct >= 100 ? 'Achieved' : pct >= 50 ? 'Partially Achieved' : pct > 0 ? 'Ongoing' : 'Not Yet Achieved'
  return g.status === 'discontinued' && lbl !== 'Achieved' ? 'Not Yet Achieved (discontinued)' : lbl
}

// "Of the related goals, "A" is achieved and "B" and "C" are partially achieved."
function outcomeSentence(xs) {
  const groups = []
  for (const x of xs) { const o = x.outcome.toLowerCase(); let gr = groups.find((g) => g.o === o); if (!gr) groups.push(gr = { o, t: [] }); gr.t.push(q(x.g.title)) }
  const parts = groups.map((g) => `${list(g.t)} ${g.t.length > 1 ? 'are' : 'is'} ${g.o.replace('not reassessed', 'not yet reassessed')}`)
  return `${xs.length > 1 ? 'Of the related goals, ' : 'The related goal '}${list(parts)}.`
}

function deltaText(g, d) {
  d = Math.abs(d)
  switch (g.measurement_method) {
    case 'percentage': return `${d} percentage points`
    case 'task_steps': return plural(d, 'step')
    case 'rating': return plural(d, 'rating level')
    default: return `${d}${g.unit ? ' ' + g.unit : ''}`
  }
}

// ---------------------------------------------------------------- build
/**
 * Build the narrative report model from data already loaded for the child.
 * Returns { variant, v, title, subtitle, info, sections:[{title, blocks}], preparedBy, sources }.
 * Block shapes: { p }, { sub }, { table: { head, body, widths } }, { note }.
 */
export function buildNarrative(app, child, data, { from, to, recommendations } = {}) {
  const org = app.maps.org[child.organisation_id] || {}
  const variant = variantFor(org)
  const v = VOCAB[variant]
  const name = firstName(child.full_name)
  const keep = [name, ...clean(child.full_name).split(' ')]
  const L = (t) => lc(t, keep)
  const upTo = (d) => !to || (d && d <= to)
  const inP = (d) => (!from || d >= from) && upTo(d)

  // ---- records used (read only)
  const assessments = (data.assessments || []).filter((a) => a.status === 'final' && upTo(a.assessment_date)).sort(asc('assessment_date'))
  const allNotes = (data.notes || []).filter((n) => n.status === 'final' && upTo(n.session_date)).sort(asc('session_date'))
  const notes = allNotes.filter((n) => inP(n.session_date))
  const ieps = (data.ieps || []).filter((p) => p.status !== 'draft' && upTo(p.start_date)).sort(asc('start_date'))
  const goals = (data.goals || []).filter((g) => upTo(g.start_date)).sort(asc('start_date'))
  const updates = (data.updates || []).filter((u) => upTo(u.update_date)).sort(asc('update_date'))
  const draftsExcluded = (data.assessments || []).some((a) => a.status !== 'final') || (data.notes || []).some((n) => n.status !== 'final')

  const updatesFor = (g) => updates.filter((u) => u.goal_id === g.id)
  const latestFor = (g) => { const u = updatesFor(g); return u.length ? u[u.length - 1].value : null }
  const goalInfo = goals.map((g) => {
    const latest = latestFor(g)
    return { g, ups: updatesFor(g), latest, outcome: goalOutcome(g, latest),
      change: changeLabel(g.baseline, latest, { dir: dirOf(g), floor: floorValue(g), target: g.target }) }
  })

  // Assessments grouped by domain, in order of first assessment.
  const byDomain = []
  for (const a of assessments) {
    let d = byDomain.find((x) => x.domain === a.domain)
    if (!d) byDomain.push(d = { domain: a.domain, items: [] })
    d.items.push(a)
  }
  byDomain.forEach((d) => { d.initial = d.items[0]; d.latest = d.items.length > 1 ? d.items[d.items.length - 1] : null; d.current = d.latest || d.initial })
  const assessedDomains = byDomain.map((d) => d.domain)
  const goalDomains = [...new Set(goals.map((g) => g.domain))]

  const staff = (id) => (id ? app.staffName(id) : null)
  const staffTitled = (id) => {
    const p = app.maps.staff[id]
    if (!p) return staff(id)
    return p.job_title ? `${p.full_name} (${p.job_title})` : p.full_name
  }
  const preparedBy = child.assigned_staff_id || assessments[assessments.length - 1]?.assessor_id || notes[notes.length - 1]?.therapist_id || null
  const programmes = [app.programmeName(child.programme_id), ...(data.services || []).filter((s) => s.status === 'active').map((s) => app.programmeName(s.programme_id))]
    .filter((p, i, a) => p && p !== '—' && a.indexOf(p) === i)
  const period = from || to ? `${formatDate(from)} – ${formatDate(to)}` : 'All records to date'
  const assessors = [...new Set(assessments.map((a) => a.assessor_id).filter(Boolean))].map(staffTitled)

  // ---------------------------------------------------------------- Section 1
  const info = [
    ['Name', child.full_name, 'Client ID', child.child_code],
    ['Date of birth', `${formatDate(child.date_of_birth)}`, 'Age at report', to ? age(child.date_of_birth, new Date(to + 'T00:00:00')) : age(child.date_of_birth)],
    ['Gender', child.gender === 'male' ? 'Male' : child.gender === 'female' ? 'Female' : 'Not documented', 'Parent/guardian', clean(child.guardian_name) + (child.guardian_relationship ? ` (${child.guardian_relationship})` : '')],
    ['Diagnosis', clean(child.diagnosis) || 'Not documented', 'Reporting period', period],
    ['Organisation', `${org.name || '—'} – ${app.branchName(child.branch_id)}`, 'Programme(s)', programmes.join(', ') || 'Not documented'],
    [variant === 'LPT' ? 'Therapist' : 'Teacher / staff', staffTitled(child.assigned_staff_id) || 'Not documented', 'Assessor(s)', assessors.join(', ') || 'Not documented'],
  ]
  const sources = { assessments: assessments.length, notes: notes.length, goals: goals.length, updates: updates.length, ieps: ieps.length, draftsExcluded }
  const s1 = [
    { p: `This report summarises ${child.full_name}'s ${v.progressWord} for the reporting period ${period}. It is based on ${plural(assessments.length, 'finalised assessment')}, ${plural(notes.length, `finalised ${v.session} record`)} within the period, ${plural(goals.length, 'goal')} and ${plural(updates.length, 'progress entry', 'progress entries')} recorded in GROW RECORD.${draftsExcluded ? ' Draft records have not been used.' : ''} Where information was not recorded, this is stated rather than assumed.` },
  ]

  // ---------------------------------------------------------------- Section 2
  const s2 = []
  {
    const enrol = programmes.length
      ? `${name} is currently enrolled in ${list(programmes)} at ${org.name || 'the organisation'} (${app.branchName(child.branch_id)}).`
      : `${name} is registered with ${org.name || 'the organisation'} (${app.branchName(child.branch_id)}).`
    const dx = clean(child.diagnosis) ? `The documented diagnosis is ${bare(child.diagnosis)}.` : 'No diagnosis is documented in the system.'
    const bg = clean(child.notes) ? `Background information recorded in the client profile notes: ${stop(child.notes)}` : 'A developmental history and referral details were not documented in the system.'
    s2.push({ p: `${enrol} ${dx} ${bg}` })
    const firstNeeds = byDomain.filter((d) => clean(d.initial.needs))
    const firstCare = allNotes.find((n) => clean(n.subjective))
    const parts = []
    if (firstNeeds.length) parts.push(`At the initial assessment${firstNeeds.length > 1 ? 's' : ''}, the presenting concerns related to ${list(firstNeeds.map((d) => d.domain.toLowerCase()))} (${firstNeeds.map((d) => `${d.domain}: ${L(bare(d.initial.needs))}`).join('; ')}).`)
    if (firstCare) parts.push(`The earliest caregiver report documented in the ${v.recordsName} (${formatDate(firstCare.session_date)}) recorded: ${stop(firstCare.subjective)}`)
    if (ieps[0] && clean(ieps[0].needs) && variant === 'SUR') parts.push(`The individualised education plan "${ieps[0].title}" identified the following learning needs: ${stop(L(ieps[0].needs))}`)
    s2.push({ p: parts.length ? parts.join(' ') : 'Specific referral reasons and parent or caregiver concerns were not documented in the system.' })
  }

  // ---------------------------------------------------------------- Section 3
  const s3 = []
  if (!byDomain.length && !ieps.length) {
    s3.push({ p: `No finalised assessment was documented up to the end of the reporting period. A ${v.profile} therefore cannot be described in this report, and no domain is interpreted as an area of difficulty.` })
  } else {
    s3.push({ p: `Findings are presented for the ${plural(byDomain.length, 'domain')} in which a finalised assessment was documented${byDomain.length ? ` (${list(assessedDomains)})` : ''}. Domains that were not assessed are not described and should not be read as areas of difficulty.` })
    for (const d of byDomain) {
      const a = d.initial, b = d.latest
      s3.push({ sub: d.domain })
      const intro = `${d.domain} was ${b ? 'initially ' : ''}assessed on ${formatDate(a.assessment_date)}${a.assessor_id ? ` by ${staff(a.assessor_id)}` : ''}${clean(a.tool_used) ? ` using ${L(bare(a.tool_used))}` : ''}${a.score != null ? `, with a recorded score of ${a.score}` : ''}.`
      const s = []
      s.push(intro)
      if (clean(a.strengths)) s.push(`Strengths observed at this assessment were: ${L(bare(a.strengths))}.`)
      if (clean(a.needs)) s.push(`The assessment identified needs in the following: ${L(bare(a.needs))}.`)
      if (clean(a.findings)) s.push(`The documented finding was: ${L(bare(a.findings))}.`)
      if (b) {
        s.push(`A follow-up assessment on ${formatDate(b.assessment_date)}${b.score != null ? ` recorded a score of ${b.score}` : ''}${b.score != null && a.score != null ? ` (initial ${a.score})` : ''}.`)
        if (clean(b.strengths)) s.push(`Current abilities documented at follow-up were: ${L(bare(b.strengths))}.`)
        if (clean(b.needs)) s.push(`Needs that remained at follow-up: ${L(bare(b.needs))}.`)
        if (clean(b.findings)) s.push(`The follow-up finding was: ${L(bare(b.findings))}.`)
      }
      const impact = DOMAIN_IMPACT[d.domain]
      if (impact && clean(d.current.needs)) s.push(`Functionally, needs in this area may affect ${impact}.`)
      if (impact && !clean(d.current.needs) && clean(d.current.strengths)) s.push(`The documented strengths in this area support ${impact}.`)
      s3.push({ p: s.join(' ') })
    }
    for (const p of ieps) {
      const bits = [clean(p.present_level) && `the present level of performance as ${L(bare(p.present_level))}`, clean(p.strengths) && `strengths as ${L(bare(p.strengths))}`, clean(p.needs) && `needs as ${L(bare(p.needs))}`].filter(Boolean)
      if (bits.length) { s3.push({ sub: `Individualised Education Plan – ${p.title}` }); s3.push({ p: `The IEP dated ${formatDate(p.start_date)} documented ${list(bits)}.` }) }
    }
  }

  // ---------------------------------------------------------------- Section 4
  const s4 = []
  if (!notes.length) {
    s4.push({ p: `No finalised ${v.session} records were documented within the reporting period. This report therefore does not describe any ${v.intervention} as having been delivered during the period.` })
  } else {
    const therapists = [...new Set(notes.map((n) => n.therapist_id).filter(Boolean))].map(staffTitled)
    const progs = [...new Set(notes.map((n) => n.programme_id).filter(Boolean))].map((id) => app.programmeName(id))
    s4.push({ p: `${v.delivered} are documented in ${plural(notes.length, `finalised ${v.session} record`)} ${notes.length === 1 ? `on ${formatDate(notes[0].session_date)}` : `between ${formatDate(notes[0].session_date)} and ${formatDate(notes[notes.length - 1].session_date)}`}${progs.length ? ` under ${list(progs)}` : ''}${therapists.length ? `, delivered by ${list(therapists)}` : ''}. The description of intervention below is drawn from these records only.` })
    const targeted = goals.filter((g) => ['in_progress', 'not_started'].includes(g.status) || updatesFor(g).some((u) => inP(u.update_date)))
    if (targeted.length) s4.push({ p: `The goals set for this period were ${list(targeted.map((g) => `${q(g.title)} (${g.domain})`))}.` })
    // Activities and response: describe first, last and (if many) a note on the rest.
    const shown = notes.length <= 3 ? notes : [notes[0], notes[notes.length - 1]]
    const acts = shown.map((n, i) => {
      const s = []
      if (clean(n.objective)) s.push(`the ${v.session} on ${formatDate(n.session_date)} documented ${L(bare(n.objective))}`)
      else s.push(`in the ${v.session} on ${formatDate(n.session_date)}`)
      if (clean(n.assessment)) s.push(`with the ${v.practitioner}'s session assessment noting ${L(bare(n.assessment))}`)
      if (clean(n.session_notes)) s.push(`and the additional observation that ${L(bare(n.session_notes))}`)
      if (s.length === 1 && !clean(n.objective)) return null
      const lead = shown.length === 1 ? 'In terms of the activities implemented and ' + name + "'s response, " : i === 0 ? 'Early in the period, ' : i === shown.length - 1 ? 'Most recently, ' : 'Subsequently, '
      return lead + s.join(', ') + '.'
    }).filter(Boolean)
    if (acts.length) s4.push({ p: `${acts.join(' ')}${notes.length > 3 ? ` The remaining ${plural(notes.length - 2, 'session')} in the period ${notes.length - 2 === 1 ? 'is' : 'are'} recorded in the ${v.recordsName}.` : ''}` })
    const lastCare = [...notes].reverse().find((n) => clean(n.subjective))
    if (lastCare) s4.push({ p: `The most recent caregiver report (${formatDate(lastCare.session_date)}) recorded: ${stop(lastCare.subjective)}` })
  }
  // Measurable progress per goal.
  const measured = goalInfo.filter((x) => x.ups.length)
  if (measured.length) {
    s4.push({ sub: 'Measured progress' })
    for (const x of measured) {
      const { g, ups, latest } = x
      const mid = ups.length > 2 ? ` Intermediate entries recorded ${list(ups.slice(0, -1).map((u) => `${formatValue(g, u.value)} (${formatDate(u.update_date)})`))}.` : ups.length === 2 ? ` An earlier entry recorded ${formatValue(g, ups[0].value)} on ${formatDate(ups[0].update_date)}.` : ''
      const ev = [...new Set(ups.map((u) => clean(u.evidence)).filter(Boolean))]
      const delta = Number(latest) - Number(g.baseline)
      const change = x.change.startsWith('Improved')
        ? `This is an increase of ${deltaText(g, delta)} from baseline${x.change.includes('target') ? ', and the target has been met' : ''}.`
        : x.change === 'Regression' ? `This is lower than the recorded baseline.` : x.change === 'Not yet demonstrated' ? 'The skill has not yet been demonstrated at a measurable level.' : 'Performance has been maintained at the baseline level.'
      s4.push({ p: `For the goal "${bare(g.title)}", the baseline was ${formatValue(g, g.baseline)} and the target is ${formatValue(g, g.target)}.${mid} The latest entry, on ${formatDate(ups[ups.length - 1].update_date)}, recorded ${formatValue(g, latest)}. ${change}${ev.length ? ` Evidence was based on ${list(ev.map((e) => L(bare(e))))}.` : ''}` })
    }
  }
  const unmeasured = goalInfo.filter((x) => !x.ups.length)
  if (unmeasured.length) s4.push({ p: `No progress data has yet been recorded for ${list(unmeasured.map((x) => `"${bare(x.g.title)}"`))}; ${unmeasured.length === 1 ? 'this goal is' : 'these goals are'} reported as not reassessed.` })
  // Initial vs latest comparison table.
  const rows = []
  for (const d of byDomain) if (d.initial.score != null || d.latest?.score != null) {
    rows.push([`${d.domain} assessment score`, d.initial.score != null ? `${d.initial.score} (${formatDate(d.initial.assessment_date)})` : 'Not documented',
      d.latest?.score != null ? `${d.latest.score} (${formatDate(d.latest.assessment_date)})` : 'Not reassessed', changeLabel(d.initial.score, d.latest?.score ?? null)])
  }
  for (const x of goalInfo) rows.push([bare(x.g.title), formatValue(x.g, x.g.baseline), x.latest != null ? `${formatValue(x.g, x.latest)} (${formatDate(x.ups[x.ups.length - 1].update_date)})` : 'Not reassessed', x.change])
  if (rows.length) {
    s4.push({ sub: 'Baseline and current performance' })
    s4.push({ table: { head: ['Area / skill', 'Baseline', 'Latest recorded', 'Change'], body: rows, widths: { 0: 70, 3: 34 } } })
  }
  const impGoals = goalInfo.filter((x) => x.change.startsWith('Improved')).map((x) => q(x.g.title))
  const impScores = byDomain.filter((d) => d.latest && changeLabel(d.initial.score, d.latest.score) === 'Improved').map((d) => d.domain)
  const improved = [...impGoals, ...impScores.map((d) => `${d} (assessment score)`)]
  const openGoals = goalInfo.filter((x) => !x.outcome.startsWith('Achieved') && x.latest != null).map((x) => q(x.g.title))
  const openNeeds = byDomain.filter((d) => d.latest && clean(d.latest.needs)).map((d) => `${d.domain.toLowerCase()} (${L(bare(d.latest.needs))})`)
  const challenging = [...openGoals, ...openNeeds]
  const improvedText = list([impGoals.length && `towards ${impGoals.length > 1 ? 'the goals' : 'the goal'} ${list(impGoals)}`, impScores.length && `in the ${list(impScores)} assessment score${impScores.length > 1 ? 's' : ''}`])
  const challengeText = list([openGoals.length && `the skills targeted by ${list(openGoals)}`, openNeeds.length && `the needs still recorded at follow-up in ${list(openNeeds)}`])
  if (improved.length || challenging.length) {
    const s = []
    if (improved.length) s.push(`Based on the recorded data, improvement was observed ${improvedText}.`)
    if (challenging.length) s.push(`Areas that remain challenging include ${challengeText}.`)
    s.push(`These changes occurred during the intervention period; however, the records alone cannot establish that they were caused solely by ${v.intervention}, as maturation and support at home and school may also contribute.`)
    s4.push({ p: s.join(' ') })
  }
  // Planned (not necessarily delivered) intervention.
  const planned = []
  for (const d of byDomain) if (clean(d.current.recommendations)) planned.push(`${d.domain}: ${L(bare(d.current.recommendations))}`)
  for (const p of ieps) if (clean(p.teaching_strategies)) planned.push(`IEP teaching strategies: ${L(bare(p.teaching_strategies))}`)
  if (planned.length) s4.push({ note: `Planned approaches recorded in assessments and plans (reported as planned, not as delivered unless described in session records above): ${planned.join('; ')}.` })

  // ---------------------------------------------------------------- Section 5
  const s5 = []
  const present = new Set([...assessedDomains, ...goalDomains])
  const missing = []
  for (const area of AREAS) {
    const doms = area.domains.filter((d) => present.has(d))
    if (!doms.length) { missing.push(area.label.toLowerCase()); continue }
    const asm = byDomain.filter((d) => doms.includes(d.domain))
    const needs = asm.filter((d) => clean(d.current.needs)).map((d) => L(bare(d.current.needs)))
    const strengths = asm.filter((d) => clean(d.current.strengths)).map((d) => L(bare(d.current.strengths)))
    const gs = goalInfo.filter((x) => doms.includes(x.g.domain))
    const s = []
    s.push(`${area.label}. Interpretation in this area is based on the recorded ${list(doms)} information.`)
    if (needs.length) s.push(`The needs documented at the most recent assessment${asm.length > 1 ? 's' : ''} (${needs.join('; ')}) suggest that ${area.impact}.`)
    if (strengths.length) s.push(`Documented strengths that can be built upon include ${list(strengths)}.`)
    if (gs.length) s.push(outcomeSentence(gs))
    const stale = asm.filter((d) => clean(d.current.needs) && gs.some((x) => x.g.domain === d.domain && x.ups.some((u) => daysBetween(d.current.assessment_date, u.update_date) > 30)))
    if (stale.length) s.push(`As the ${list(stale.map((d) => d.domain))} needs were recorded on ${list(stale.map((d) => formatDate(d.current.assessment_date)))}, before the more recent progress data, they may not fully reflect current performance.`)
    if (!needs.length && !strengths.length && !gs.length) continue
    s5.push({ p: s.join(' ') })
  }
  if (!s5.length && missing.length < AREAS.length) s5.push({ p: `There is insufficient documented assessment information to interpret ${name}'s ${v.profile} in terms of daily functioning, learning, communication, social interaction, regulation or independence.` })
  if (missing.length) s5.push({ p: `No assessment information was documented for ${list(missing)}. ${missing.length > 1 ? 'These areas have' : 'This area has'} therefore not been interpreted, and the absence of information should not be read as an indication of difficulty.` })

  // ---------------------------------------------------------------- Section 6
  const s6 = []
  if (!goalInfo.length) s6.push({ p: 'No goals were documented for this reporting period.' })
  else {
    const count = (o) => goalInfo.filter((x) => x.outcome === o).length
    const parts = ['Achieved', 'Partially Achieved', 'Ongoing', 'Not Yet Achieved', 'Not Reassessed'].map((o) => [o, count(o)]).filter(([, n]) => n).map(([o, n]) => `${n} ${o.toLowerCase()}`)
    s6.push({ p: `${plural(goalInfo.length, 'goal')} ${goalInfo.length === 1 ? 'was' : 'were'} documented. Based on the latest recorded values up to ${formatDate(to)}, ${list(parts)}. Status is determined only from recorded progress entries against each goal's baseline and target.` })
    s6.push({ table: { head: ['Goal', 'Measure', 'Baseline', 'Latest', 'Target', 'Status'], widths: { 0: 62, 5: 30 },
      body: goalInfo.map((x) => [`${bare(x.g.title)}\n${x.g.domain} · ${x.g.goal_type === 'short_term' ? 'Short-term objective' : 'Long-term goal'}`, (METHODS[x.g.measurement_method] || '').replace(/ \(.*\)/, ''), formatValue(x.g, x.g.baseline), x.latest != null ? formatValue(x.g, x.latest) : 'Not reassessed', formatValue(x.g, x.g.target), x.outcome]) } })
    s6.push({ note: 'Status key: Achieved – target reached or goal marked achieved; Partially Achieved – at least half way from baseline to target; Ongoing – some recorded gain; Not Yet Achieved – reassessed with no gain yet; Not Reassessed – no progress entry recorded.' })
  }

  // ---------------------------------------------------------------- Section 7
  const s7 = []
  const open = goalInfo.filter((x) => !x.outcome.startsWith('Achieved'))
  const rank = (domain) => { const xs = open.filter((x) => x.g.domain === domain); const m = xs.filter((x) => x.latest != null); return m.length ? Math.min(...m.map((x) => goalProgress({ ...x.g, current_value: x.latest }))) : xs.length ? 150 : 101 }
  const recDomains = [...new Set([...byDomain.filter((d) => clean(d.current.recommendations) || clean(d.current.needs)).map((d) => d.domain), ...open.map((x) => x.g.domain)])]
    .sort((a, b) => rank(a) - rank(b))
  if (recDomains.length) s7.push({ p: `The following recommendations are drawn from the documented assessment recommendations, outstanding goals and ${v.recordsName}. They are listed in order of priority, with areas showing the least progress towards their goals first.` })
  recDomains.forEach((dom, i) => {
    const d = byDomain.find((x) => x.domain === dom)
    const gs = open.filter((x) => x.g.domain === dom)
    const s = []
    if (d && clean(d.current.recommendations)) s.push(`The latest assessment (${formatDate(d.current.assessment_date)}) recommended: ${stop(d.current.recommendations)}`)
    if (gs.length) s.push(`${v.continueWord[0].toUpperCase() + v.continueWord.slice(1)} is recommended towards ${list(gs.map((x) => `"${bare(x.g.title)}" (${x.outcome.toLowerCase()}${x.latest != null ? `, currently ${formatValue(x.g, x.latest)} against a target of ${formatValue(x.g, x.g.target)}` : ''})`))}.`)
    const strat = [...new Set(gs.map((x) => clean(x.g.strategies)).filter(Boolean))]
    if (strat.length) s.push(`Recorded strategies for ${gs.length > 1 ? 'these goals' : 'this goal'}: ${strat.map(stop).join(' ')}`)
    const gsAll = goalInfo.filter((x) => x.g.domain === dom)
    const newer = d && gsAll.some((x) => x.ups.some((u) => u.update_date > d.current.assessment_date))
    if (d && !gs.length && clean(d.current.needs)) s.push(newer
      ? `The related goal${gsAll.length > 1 ? 's have' : ' has'} since been achieved. A reassessment is recommended to confirm whether the needs recorded on ${formatDate(d.current.assessment_date)} (${L(bare(d.current.needs))}) are still present and to set the next goal.`
      : `Needs documented at the latest assessment (${L(bare(d.current.needs))}) should continue to be addressed.`)
    const unm = gs.filter((x) => x.latest == null)
    if (unm.length && !d) s.push(`No assessment or progress data has been recorded for this area yet, so a baseline measurement is recommended before further planning.`)
    s7.push({ sub: `Priority ${i + 1}: ${dom}` })
    s7.push({ p: s.join(' ') })
  })
  for (const p of ieps.filter((x) => x.status !== 'closed' && clean(x.teaching_strategies))) s7.push({ p: `The IEP "${p.title}"${p.review_date ? `, due for review on ${formatDate(p.review_date)},` : ''} sets out the following teaching strategies, which should continue to guide classroom support: ${stop(p.teaching_strategies)}` })
  const lastPlan = [...notes].reverse().find((n) => clean(n.plan))
  const home = notes.filter((n) => /home/i.test(n.plan || '')).pop()
  if (lastPlan || home) {
    const s = []
    if (lastPlan) s.push(`The plan recorded at the most recent ${v.session} (${formatDate(lastPlan.session_date)}) was: ${stop(lastPlan.plan)}`)
    if (home && home !== lastPlan) s.push(`The most recent home programme guidance (${formatDate(home.session_date)}) was: ${stop(home.plan)}`)
    s.push('Parents and caregivers are encouraged to continue the recommended activities at home, with progress reviewed at the next session.')
    s7.push({ sub: 'Next sessions and home programme' }); s7.push({ p: s.join(' ') })
  }
  if (clean(recommendations)) { s7.push({ sub: `Additional recommendations from the ${v.practitioner}` }); s7.push({ p: stop(recommendations) }) }
  const nextReview = open.map((x) => x.g.review_date).filter(Boolean).sort()[0]
  if (nextReview) s7.push({ p: `The earliest scheduled goal review date is ${formatDate(nextReview)}.` })
  if (!s7.length) s7.push({ p: 'No recommendations, outstanding goals or home programme were documented for this period.' })

  // ---------------------------------------------------------------- Section 8
  const s8 = []
  {
    const s = []
    if (byDomain.length) s.push(`At the initial assessment${byDomain.length > 1 ? 's' : ''}, ${name}'s ${v.profile} showed needs in ${list(byDomain.filter((d) => clean(d.initial.needs)).map((d) => d.domain.toLowerCase())) || 'the assessed domains'}${byDomain.some((d) => clean(d.initial.strengths)) ? `, alongside documented strengths such as ${L(bare(byDomain.find((d) => clean(d.initial.strengths)).initial.strengths))}` : ''}.`)
    else s.push(`No finalised assessment was documented, so ${name}'s initial ${v.profile} cannot be summarised.`)
    if (notes.length) s.push(`During the reporting period, ${plural(notes.length, v.session)} ${notes.length === 1 ? 'was' : 'were'} documented.`)
    else s.push(`No ${v.sessions} were documented in the reporting period.`)
    const ach = goalInfo.filter((x) => x.outcome === 'Achieved').length
    const prog = goalInfo.filter((x) => ['Partially Achieved', 'Ongoing'].includes(x.outcome)).length
    if (goalInfo.length) s.push(`Of the ${plural(goalInfo.length, 'documented goal')}, ${ach} ${ach === 1 ? 'has' : 'have'} been achieved and ${prog} ${prog === 1 ? 'shows' : 'show'} measurable progress${goalInfo.some((x) => x.outcome === 'Not Reassessed') ? `, while ${goalInfo.filter((x) => x.outcome === 'Not Reassessed').length} ${goalInfo.filter((x) => x.outcome === 'Not Reassessed').length === 1 ? 'has' : 'have'} not yet been reassessed` : ''}.`)
    if (improved.length) s.push(`Measurable improvement was recorded for ${list([impGoals.length && plural(impGoals.length, 'goal'), impScores.length && `the ${list(impScores)} assessment score${impScores.length > 1 ? 's' : ''}`])}. These gains were observed alongside the ${v.intervention} provided; they are consistent with a positive response, although progress may also reflect maturation and support in other settings.`)
    const needDomains = [...new Set([...goalInfo.filter((x) => !x.outcome.startsWith('Achieved') && x.latest != null).map((x) => x.g.domain), ...byDomain.filter((d) => d.latest && clean(d.latest.needs)).map((d) => d.domain)])]
    if (needDomains.length) s.push(`Further support is needed in ${list(needDomains.map((d) => d.toLowerCase()))}, where goals are not yet fully achieved or needs remain documented.`)
    if (recDomains.length) s.push(`It is recommended that ${v.continueWord} prioritise ${list(recDomains.slice(0, 3).map((x) => x.toLowerCase()))}, with goals reviewed against the recorded baselines at the next review.`)
    s8.push({ p: s.join(' ') })
  }

  const sections = [
    { title: 'Client Information', info, blocks: s1 },
    { title: 'Background and Presenting Concerns', blocks: s2 },
    { title: v.s3, blocks: s3 },
    { title: v.s4, blocks: s4 },
    { title: v.s5, blocks: s5 },
    { title: 'Goals and Outcomes', blocks: s6 },
    { title: v.s7, blocks: s7 },
    { title: 'Overall Summary', blocks: s8 },
  ]
  return { variant, v, org, title: v.title, subtitle: v.subtitle, period, sections, preparedBy, sources }
}
