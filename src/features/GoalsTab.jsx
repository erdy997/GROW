import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Confirm, Empty, ErrorBox, Field, Input, Modal, ProgressBar, Select, Textarea, opts } from '../components/ui'
import { GOAL_STATUS, METHODS, RATINGS, formatDate, formatValue, goalProgress, isDueForReview, today } from '../lib/utils'
import { DomainInput, pick } from './shared'

const GOAL_KEYS = ['iep_plan_id', 'parent_goal_id', 'goal_type', 'domain', 'title', 'description', 'strategies', 'measurement_method',
  'unit', 'total_steps', 'baseline', 'target', 'status', 'start_date', 'review_date']

export const blankGoal = (extra = {}) => ({ iep_plan_id: '', parent_goal_id: '', goal_type: 'long_term', domain: '', title: '', description: '', strategies: '',
  measurement_method: 'percentage', unit: '', total_steps: '', baseline: 0, target: '', status: 'in_progress', start_date: today(), review_date: '', ...extra })

function ValueInput({ goal, value, onChange, label = 'Value' }) {
  const m = goal.measurement_method
  if (m === 'rating') return <Field label={label}><Select value={value} onChange={onChange} placeholder="Select" options={Object.entries(RATINGS).map(([v, l]) => ({ value: v, label: `${v} – ${l}` }))} /></Field>
  if (m === 'task_steps') {
    const n = Number(goal.total_steps) || 0
    return <Field label={`${label} (steps of ${n || '?'})`}><Select value={value} onChange={onChange} placeholder="Select" options={Array.from({ length: n + 1 }, (_, i) => ({ value: String(i), label: `${i} / ${n}` }))} /></Field>
  }
  return <Field label={`${label}${m === 'percentage' ? ' (%)' : goal.unit ? ` (${goal.unit})` : ''}`}><Input type="number" step="any" min="0" max={m === 'percentage' ? 100 : undefined} value={value} onChange={onChange} /></Field>
}

// Create / edit goal. Used by the Goals tab and the IEP tab.
export function GoalForm({ child, data, initial, onClose, onSaved }) {
  const { notify } = useApp()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const longTerm = data.goals.filter((g) => g.goal_type === 'long_term' && g.id !== f.id)

  const save = async () => {
    setBusy(true); setError(null)
    try {
      if (!f.title || !f.domain || f.target === '') throw new Error('Title, domain and target are required')
      const row = pick(f, GOAL_KEYS)
      for (const k of ['baseline', 'target', 'total_steps']) if (row[k] !== null) row[k] = Number(row[k])
      if (row.measurement_method === 'task_steps' && !row.total_steps) throw new Error('Enter the total number of task steps')
      if (row.measurement_method === 'task_steps' && row.target > row.total_steps) throw new Error('Target cannot exceed total steps')
      if (row.measurement_method === 'rating' && (row.target > 5 || row.baseline > 5)) throw new Error('Ratings use a 1–5 scale')
      if (row.goal_type === 'long_term') row.parent_goal_id = null
      if (!f.id) row.child_id = child.id
      f.id ? await api.update('goals', f.id, row) : await api.insert('goals', row)
      notify('Goal saved'); onSaved()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open wide title={f.id ? 'Edit goal' : 'New goal'} onClose={onClose}
      footer={<><button className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save goal'}</button></>}>
      <div className="space-y-3">
        <ErrorBox error={error} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Type"><Select value={f.goal_type} onChange={set('goal_type')} options={[{ value: 'long_term', label: 'Long-term goal' }, { value: 'short_term', label: 'Short-term objective' }]} /></Field>
          {f.goal_type === 'short_term' && <Field label="Supports long-term goal"><Select value={f.parent_goal_id || ''} onChange={set('parent_goal_id')} placeholder="—" options={longTerm.map((g) => ({ value: g.id, label: g.title }))} /></Field>}
          <Field label="IEP plan"><Select value={f.iep_plan_id || ''} onChange={set('iep_plan_id')} placeholder="— Not linked —" options={data.ieps.map((p) => ({ value: p.id, label: p.title }))} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Domain *"><DomainInput value={f.domain} onChange={set('domain')} /></Field>
          <Field label="Goal *" className="sm:col-span-2"><Input value={f.title} onChange={set('title')} placeholder="Observable, measurable behaviour" /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Measurement"><Select value={f.measurement_method} onChange={set('measurement_method')} options={opts(METHODS)} /></Field>
          {f.measurement_method === 'frequency' && <Field label="Unit"><Input value={f.unit || ''} onChange={set('unit')} placeholder="times / session" /></Field>}
          {f.measurement_method === 'task_steps' && <Field label="Total steps *"><Input type="number" min="1" value={f.total_steps || ''} onChange={set('total_steps')} /></Field>}
          <ValueInput goal={f} label="Baseline" value={String(f.baseline ?? '')} onChange={set('baseline')} />
          <ValueInput goal={f} label="Target *" value={String(f.target ?? '')} onChange={set('target')} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Start date"><Input type="date" value={f.start_date || ''} onChange={set('start_date')} /></Field>
          <Field label="Review date"><Input type="date" value={f.review_date || ''} onChange={set('review_date')} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set('status')} options={opts(GOAL_STATUS)} /></Field>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Description / criteria"><Textarea value={f.description || ''} onChange={set('description')} /></Field>
          <Field label="Strategies"><Textarea value={f.strategies || ''} onChange={set('strategies')} /></Field>
        </div>
      </div>
    </Modal>
  )
}

function UpdateForm({ goal, onClose, onSaved }) {
  const { notify } = useApp()
  const [f, setF] = useState({ update_date: today(), value: '', evidence: '', notes: '', achieved: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const reached = f.value !== '' && Number(f.value) >= Number(goal.target)

  const save = async () => {
    setBusy(true); setError(null)
    try {
      if (f.value === '') throw new Error('Enter a value')
      await api.insert('goal_updates', { goal_id: goal.id, child_id: goal.child_id, update_date: f.update_date, value: Number(f.value), evidence: f.evidence || null, notes: f.notes || null })
      const status = f.achieved ? 'achieved' : goal.status === 'not_started' ? 'in_progress' : null
      if (status && status !== goal.status) await api.update('goals', goal.id, { status })
      notify('Progress recorded'); onSaved()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open title="Record goal progress" onClose={onClose}
      footer={<><button className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save update'}</button></>}>
      <div className="space-y-3">
        <div className="rounded-md bg-navy-50 p-3 text-sm">
          <div className="font-medium text-navy-800">{goal.title}</div>
          <div className="text-xs text-navy-600">{goal.domain} · baseline {formatValue(goal, goal.baseline)} · current {formatValue(goal, goal.current_value)} · target {formatValue(goal, goal.target)}</div>
        </div>
        <ErrorBox error={error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" value={f.update_date} onChange={(e) => setF({ ...f, update_date: e.target.value })} /></Field>
          <ValueInput goal={goal} value={f.value} onChange={(e) => { const v = e.target.value; setF({ ...f, value: v, achieved: v !== '' && Number(v) >= Number(goal.target) }) }} />
        </div>
        <Field label="Evidence" hint="Describe the evidence (observation, work sample, data sheet). Do not paste identifiable media links."><Input value={f.evidence} onChange={(e) => setF({ ...f, evidence: e.target.value })} /></Field>
        <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.achieved} onChange={(e) => setF({ ...f, achieved: e.target.checked })} />Mark goal as achieved {reached && <span className="text-xs text-teal-700">(target reached)</span>}</label>
      </div>
    </Modal>
  )
}

export default function GoalsTab({ child, data, reload, quick, clearQuick }) {
  const { staffName, notify } = useApp()
  const [edit, setEdit] = useState(null)
  const [upd, setUpd] = useState(null)
  const [picker, setPicker] = useState(false)
  const [hist, setHist] = useState(null)
  const [delUpd, setDelUpd] = useState(null)
  const open = data.goals.filter((g) => ['in_progress', 'not_started'].includes(g.status))

  useEffect(() => {
    if (quick?.action === 'update') { open.length === 1 ? setUpd(open[0]) : setPicker(true); clearQuick() }
  }, [quick]) // eslint-disable-line react-hooks/exhaustive-deps

  const done = () => { setEdit(null); setUpd(null); reload() }
  const longTerm = data.goals.filter((g) => g.goal_type === 'long_term' || !data.goals.some((p) => p.id === g.parent_goal_id))
  const childrenOf = (id) => data.goals.filter((g) => g.parent_goal_id === id)
  const iepTitle = (id) => data.ieps.find((p) => p.id === id)?.title

  const Row = ({ g, nested }) => (
    <li className={nested ? 'ml-4 border-l-2 border-teal-100 pl-3' : ''}>
      <div className="flex flex-wrap items-start justify-between gap-3 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-navy-800">{g.title}</span>
            <Badge status={g.status} />
            {isDueForReview(g) && <Badge status="review" />}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {g.goal_type === 'short_term' ? 'Short-term objective' : 'Long-term goal'} · {g.domain} · {METHODS[g.measurement_method]}{iepTitle(g.iep_plan_id) ? ` · ${iepTitle(g.iep_plan_id)}` : ''} · review {formatDate(g.review_date)}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="w-40"><ProgressBar value={goalProgress(g)} /></div>
            <span className="text-xs text-slate-600">{formatValue(g, g.baseline)} → <strong>{formatValue(g, g.current_value ?? g.baseline)}</strong> / target {formatValue(g, g.target)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {['in_progress', 'not_started'].includes(g.status) && <button className="btn-teal px-2 py-1 text-xs" onClick={() => setUpd(g)}>Record progress</button>}
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setHist(g)}>History</button>
          <button className="btn-outline px-2 py-1 text-xs" onClick={() => setEdit({ ...blankGoal(), ...Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v ?? ''])) })}>Edit</button>
        </div>
      </div>
    </li>
  )

  const updatesFor = (g) => data.updates.filter((u) => u.goal_id === g.id).slice().reverse()

  return (
    <Card title="Goal tracking" actions={<>
      {open.length > 0 && <button className="btn-teal px-2 py-1 text-xs" onClick={() => setPicker(true)}>Update goal</button>}
      <button className="btn-primary px-2 py-1 text-xs" onClick={() => setEdit(blankGoal())}>+ New goal</button>
    </>}>
      {data.goals.length === 0 ? <Empty>No goals yet</Empty> : (
        <ul className="divide-y divide-slate-100">
          {longTerm.map((g) => (<div key={g.id}><Row g={g} />{childrenOf(g.id).length > 0 && <ul>{childrenOf(g.id).map((c) => <Row key={c.id} g={c} nested />)}</ul>}</div>))}
        </ul>
      )}

      {edit && <GoalForm child={child} data={data} initial={edit} onClose={() => setEdit(null)} onSaved={done} />}
      {upd && <UpdateForm goal={upd} onClose={() => setUpd(null)} onSaved={done} />}

      <Modal open={picker} title="Which goal?" onClose={() => setPicker(false)}>
        {open.length === 0 ? <Empty>No open goals. Create a goal first.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {open.map((g) => (
              <li key={g.id}><button className="w-full px-2 py-2.5 text-left hover:bg-navy-50" onClick={() => { setPicker(false); setUpd(g) }}>
                <div className="text-sm font-medium text-navy-800">{g.title}</div>
                <div className="text-xs text-slate-500">{g.domain} · now {formatValue(g, g.current_value ?? g.baseline)} / {formatValue(g, g.target)}</div>
              </button></li>
            ))}
          </ul>
        )}
      </Modal>

      <Modal open={!!hist} wide title={`Progress history – ${hist?.title}`} onClose={() => setHist(null)}>
        {hist && (updatesFor(hist).length === 0 ? <Empty>No updates yet</Empty> : (
          <table className="table"><thead><tr><th>Date</th><th>Value</th><th>Evidence</th><th>Notes</th><th>By</th><th></th></tr></thead>
            <tbody>{updatesFor(hist).map((u) => (
              <tr key={u.id}><td className="whitespace-nowrap">{formatDate(u.update_date)}</td><td className="whitespace-nowrap">{formatValue(hist, u.value)}</td><td>{u.evidence}</td><td>{u.notes}</td><td>{staffName(u.recorded_by)}</td>
                <td><button className="text-xs text-red-600 hover:underline" onClick={() => setDelUpd(u)}>Remove</button></td></tr>
            ))}</tbody></table>
        ))}
      </Modal>
      <Confirm open={!!delUpd} danger title="Remove this progress entry?" confirmLabel="Remove" message="The entry will be deleted (the change is kept in the audit log)."
        onCancel={() => setDelUpd(null)} onConfirm={async () => { try { await api.remove('goal_updates', delUpd.id); setDelUpd(null); setHist(null); reload() } catch (e) { notify(e.message, 'error') } }} />
    </Card>
  )
}
