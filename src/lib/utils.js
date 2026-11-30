export const ROLES = {
  super_admin: 'Super Admin',
  org_admin: 'Organisation Admin',
  branch_admin: 'Branch Admin',
  supervisor: 'Supervisor',
  therapist: 'Therapist / Teacher',
}

export const CHILD_STATUS = { active: 'Active', on_hold: 'On hold', discharged: 'Discharged' }
export const GOAL_STATUS = { not_started: 'Not started', in_progress: 'In progress', achieved: 'Achieved', discontinued: 'Discontinued' }
export const METHODS = {
  percentage: 'Percentage (%)',
  frequency: 'Frequency (count)',
  task_steps: 'Task steps completed',
  rating: 'Descriptive rating (1–5)',
}
export const RATINGS = { 1: 'Not yet', 2: 'Emerging', 3: 'Developing', 4: 'Consistent', 5: 'Mastered' }

export const DOMAINS = [
  'Fine Motor', 'Gross Motor', 'Sensory Processing', 'Communication', 'Speech', 'Language',
  'Social & Emotional', 'Behaviour', 'Self-care', 'Cognitive', 'Academic – Literacy', 'Academic – Numeracy', 'Life Skills',
]

export const today = () => new Date().toISOString().slice(0, 10)
export const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

export function formatDate(d) {
  if (!d) return '—'
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d)
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function age(dob, at = new Date()) {
  if (!dob) return '—'
  const b = new Date(dob + 'T00:00:00')
  let months = (at.getFullYear() - b.getFullYear()) * 12 + (at.getMonth() - b.getMonth())
  if (at.getDate() < b.getDate()) months -= 1
  const y = Math.floor(months / 12)
  const m = months % 12
  return `${y}y ${m}m`
}

export function formatValue(goal, v) {
  if (v === null || v === undefined || v === '') return '—'
  switch (goal.measurement_method) {
    case 'percentage': return `${v}%`
    case 'frequency': return `${v}${goal.unit ? ' ' + goal.unit : ''}`
    case 'task_steps': return `${v}/${goal.total_steps || goal.target} steps`
    case 'rating': return `${v} – ${RATINGS[Math.round(v)] || ''}`
    default: return String(v)
  }
}

// Progress from baseline towards target, 0–100
export function goalProgress(goal) {
  const cur = goal.current_value ?? goal.baseline
  const span = Number(goal.target) - Number(goal.baseline)
  if (!span) return cur >= goal.target ? 100 : 0
  return Math.max(0, Math.min(100, Math.round(((cur - goal.baseline) / span) * 100)))
}

export const isDueForReview = (g, days = 14) =>
  ['not_started', 'in_progress'].includes(g.status) && g.review_date && g.review_date <= addDays(days)

export const cls = (...a) => a.filter(Boolean).join(' ')

export function byId(list) {
  const m = {}
  for (const x of list || []) m[x.id] = x
  return m
}
