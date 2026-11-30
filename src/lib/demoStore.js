// DEMO MODE ONLY: an in-browser imitation of the Supabase tables, stored in localStorage.
// It mirrors the important database rules (child code generation, finalised-record lock,
// goal current value, audit log) so the workflow can be tried without a backend.
// It does NOT implement Row Level Security: the demo user is a super admin.
import { buildSeed, DEMO_USER_ID } from './demoSeed'

const KEY = 'grow-record-demo-v1'
let db = null

function load() {
  if (db) return db
  try { db = JSON.parse(localStorage.getItem(KEY)) } catch { db = null }
  if (!db) { db = buildSeed(); save() }
  return db
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* storage unavailable */ } }
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now())
const now = () => new Date().toISOString()
const clone = (x) => JSON.parse(JSON.stringify(x))
const delay = () => new Promise((r) => setTimeout(r, 60))
const FINAL_TABLES = ['assessments', 'clinical_notes', 'iep_plans']
const AUDITED = ['children', 'child_services', 'child_access_grants', 'assessments', 'clinical_notes', 'iep_plans', 'goals', 'goal_updates', 'profiles']

function audit(table, action, oldRow, newRow) {
  if (!AUDITED.includes(table)) return
  const rec = newRow || oldRow
  const childId = table === 'children' ? rec.id : rec.child_id
  const child = childId && db.children.find((c) => c.id === childId)
  db.audit_logs.unshift({
    id: db.audit_logs.length + 1, table_name: table, record_id: rec.id, action, child_id: childId || null,
    organisation_id: child ? child.organisation_id : rec.organisation_id || null, changed_by: DEMO_USER_ID,
    old_data: oldRow, new_data: newRow, created_at: now(),
  })
}

function syncGoal(goalId) {
  const ups = db.goal_updates.filter((u) => u.goal_id === goalId)
    .sort((a, b) => (a.update_date + a.created_at < b.update_date + b.created_at ? 1 : -1))
  const g = db.goals.find((x) => x.id === goalId)
  if (g) g.current_value = ups[0] ? ups[0].value : null
}

export const demoStore = {
  async list(table, o = {}) {
    await delay()
    let rows = load()[table] || []
    for (const [k, v] of Object.entries(o.eq || {})) rows = rows.filter((r) => (r[k] ?? null) === v)
    if (o.in) rows = rows.filter((r) => o.in[1].includes(r[o.in[0]]))
    if (o.search && o.search[1]) rows = rows.filter((r) => String(r[o.search[0]] || '').toLowerCase().includes(o.search[1].toLowerCase()))
    if (o.gte) rows = rows.filter((r) => r[o.gte[0]] >= o.gte[1])
    if (o.lte) rows = rows.filter((r) => r[o.lte[0]] <= o.lte[1])
    if (o.order) {
      const asc = o.ascending ?? false
      rows = [...rows].sort((a, b) => ((a[o.order] ?? '') > (b[o.order] ?? '') ? 1 : -1) * (asc ? 1 : -1))
    }
    if (o.limit) rows = rows.slice(0, o.limit)
    return clone(rows)
  },
  async get(table, id) { await delay(); return clone(load()[table].find((r) => r.id === id) || null) },
  async count(table, o = {}) { return (await this.list(table, o)).length },
  async insert(table, row) {
    await delay(); load()
    const r = { id: uuid(), created_at: now(), updated_at: now(), ...row }
    if (table === 'children') {
      const org = db.organisations.find((x) => x.id === r.organisation_id)
      const br = db.branches.find((x) => x.id === r.branch_id)
      if (!br || br.organisation_id !== r.organisation_id) throw new Error('Branch does not belong to the selected organisation')
      db._seq += 1
      r.child_code = `${org.code}-${String(db._seq).padStart(6, '0')}`
      r.status = r.status || 'active'
    }
    if (FINAL_TABLES.includes(table)) {
      r.status = r.status || 'draft'
      if (r.status === 'final') { r.finalised_at = now(); r.finalised_by = DEMO_USER_ID }
    }
    if (['assessments'].includes(table)) r.assessor_id = r.assessor_id || DEMO_USER_ID
    if (table === 'clinical_notes') r.therapist_id = r.therapist_id || DEMO_USER_ID
    if (['iep_plans', 'goals', 'children'].includes(table)) r.created_by = DEMO_USER_ID
    if (table === 'goal_updates') {
      const g = db.goals.find((x) => x.id === r.goal_id)
      r.child_id = g.child_id; r.recorded_by = DEMO_USER_ID
    }
    db[table].push(r)
    if (table === 'goal_updates') syncGoal(r.goal_id)
    audit(table, 'INSERT', null, r)
    save()
    return clone(r)
  },
  async update(table, id, patch) {
    await delay(); load()
    const r = db[table].find((x) => x.id === id)
    if (!r) throw new Error('Record not found')
    const old = clone(r)
    if (FINAL_TABLES.includes(table) && ['final', 'closed'].includes(old.status)) {
      const allowed = table === 'iep_plans' && Object.keys(patch).every((k) => ['status', 'progress_summary'].includes(k)) && ['final', 'closed'].includes(patch.status ?? old.status)
      if (!allowed) throw new Error('Finalised records cannot be edited')
    }
    if (table === 'children') delete patch.child_code
    Object.assign(r, patch, { updated_at: now() })
    if (FINAL_TABLES.includes(table) && old.status === 'draft' && r.status === 'final') { r.finalised_at = now(); r.finalised_by = DEMO_USER_ID }
    audit(table, 'UPDATE', old, clone(r))
    save()
    return clone(r)
  },
  async remove(table, id) {
    await delay(); load()
    const r = db[table].find((x) => x.id === id)
    if (!r) return true
    if (FINAL_TABLES.includes(table) && r.status !== 'draft') throw new Error('Finalised records cannot be deleted')
    db[table] = db[table].filter((x) => x.id !== id)
    if (table === 'goal_updates') syncGoal(r.goal_id)
    audit(table, 'DELETE', r, null)
    save()
    return true
  },
  auth: {
    async getSession() { return sessionStorage.getItem('grow-demo-session') ? { user: { id: DEMO_USER_ID } } : null },
    onChange() { return { unsubscribe() {} } },
    async signIn() { sessionStorage.setItem('grow-demo-session', '1'); return { user: { id: DEMO_USER_ID } } },
    async signUp() { sessionStorage.setItem('grow-demo-session', '1'); return { session: { user: { id: DEMO_USER_ID } } } },
    async signOut() { sessionStorage.removeItem('grow-demo-session') },
    async resetPassword() { throw new Error('Not available in demo mode') },
  },
  resetDemo() { db = buildSeed(); save() },
}
