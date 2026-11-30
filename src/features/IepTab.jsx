import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Confirm, Detail, Empty, ErrorBox, Field, Input, Modal, ProgressBar, Textarea } from '../components/ui'
import { addDays, formatDate, formatValue, goalProgress, today } from '../lib/utils'
import { DraftFinalFooter, FinalStamp, pick } from './shared'
import { GoalForm, blankGoal } from './GoalsTab'
import { iepReport } from '../lib/pdf'

const KEYS = ['title', 'start_date', 'review_date', 'present_level', 'strengths', 'needs', 'long_term_goals', 'teaching_strategies', 'progress_summary']
const TEXT = [['present_level', 'Present Level of Performance (PLOP)'], ['strengths', 'Strengths'], ['needs', 'Needs'], ['long_term_goals', 'Long-term goals (summary)'], ['teaching_strategies', 'Teaching strategies']]

export default function IepTab({ child, data, reload }) {
  const app = useApp()
  const { staffName, notify } = app
  const [form, setForm] = useState(null)
  const [view, setView] = useState(null)
  const [goal, setGoal] = useState(null)
  const [summary, setSummary] = useState(null)
  const [closing, setClosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const latestAsm = data.assessments.find((a) => a.status === 'final')
  const blank = () => ({
    title: `IEP ${new Date().getFullYear()}`, start_date: today(), review_date: addDays(180),
    // Reuse the latest finalised assessment to avoid re-typing
    present_level: latestAsm?.findings || '', strengths: latestAsm?.strengths || '', needs: latestAsm?.needs || '',
    long_term_goals: '', teaching_strategies: '', progress_summary: '',
  })

  const save = async (status) => {
    setBusy(true); setError(null)
    try {
      const row = { ...pick(form, KEYS), status }
      if (!form.id) row.child_id = child.id
      form.id ? await api.update('iep_plans', form.id, row) : await api.insert('iep_plans', row)
      notify(status === 'final' ? 'IEP finalised' : 'Draft saved'); setForm(null); reload()
      return true
    } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }

  const saveSummary = async (close) => {
    setBusy(true)
    try {
      const updated = await api.update('iep_plans', view.id, { progress_summary: summary || null, status: close ? 'closed' : view.status })
      notify(close ? 'IEP closed' : 'Progress summary saved'); setView(updated); setClosing(false); reload()
    } catch (e) { notify(e.message, 'error') } finally { setBusy(false) }
  }

  const goalsOf = (p) => data.goals.filter((g) => g.iep_plan_id === p.id)

  return (
    <Card title="Individualised Education Plans (IEP)" actions={<button className="btn-teal px-2 py-1 text-xs" onClick={() => setForm(blank())}>+ New IEP</button>}>
      {data.ieps.length === 0 ? <Empty>No IEP yet</Empty> : (
        <ul className="divide-y divide-slate-100">
          {data.ieps.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <button className="text-left" onClick={() => { setView(p); setSummary(p.progress_summary || '') }}>
                <div className="flex items-center gap-2"><span className="font-medium text-navy-800">{p.title}</span><Badge status={p.status} /></div>
                <div className="text-xs text-slate-500">{formatDate(p.start_date)} – review {formatDate(p.review_date)} · {goalsOf(p).length} goals</div>
              </button>
              <div className="flex gap-2">
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { setView(p); setSummary(p.progress_summary || '') }}>Open</button>
                {p.status === 'draft' && <button className="btn-outline px-2 py-1 text-xs" onClick={() => setForm(Object.fromEntries([...KEYS, 'id'].map((k) => [k, p[k] ?? ''])))}>Edit</button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!form} wide title={form?.id ? 'Edit IEP (draft)' : 'New IEP'} onClose={() => setForm(null)}
        footer={<DraftFinalFooter onCancel={() => setForm(null)} onSave={save} busy={busy} recordLabel="IEP" />}>
        {form && <div className="space-y-3">
          <ErrorBox error={error} />
          {!form.id && latestAsm && <p className="rounded-md bg-navy-50 px-3 py-2 text-xs text-navy-700">Present level, strengths and needs were pre-filled from the assessment of {formatDate(latestAsm.assessment_date)} ({latestAsm.domain}). Edit as needed.</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Start date"><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
            <Field label="Review date"><Input type="date" value={form.review_date} onChange={(e) => setForm({ ...form, review_date: e.target.value })} /></Field>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {TEXT.map(([k, l]) => <Field key={k} label={l}><Textarea rows={3} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>)}
          </div>
          <p className="text-xs text-slate-400">Measurable short-term objectives with baseline, target and progress are added as goals after saving (open the IEP → “Add goal”).</p>
        </div>}
      </Modal>

      <Modal open={!!view} wide title={view?.title} onClose={() => setView(null)}
        footer={view && <>
          <button className="btn-outline" onClick={() => window.open(iepReport(app, child, view, goalsOf(view), data.updates).output('bloburl'))}>Print</button>
          <button className="btn-primary" onClick={() => iepReport(app, child, view, goalsOf(view), data.updates).save(`IEP_${child.child_code}_${view.start_date}.pdf`)}>Download PDF</button>
        </>}>
        {view && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge status={view.status} /><FinalStamp rec={view} staffName={staffName} /><span className="text-xs text-slate-500">Prepared by {staffName(view.created_by)}</span></div>
          <dl className="grid gap-4 md:grid-cols-2">
            <Detail label="Period">{formatDate(view.start_date)} – review {formatDate(view.review_date)}</Detail>
            {TEXT.map(([k, l]) => <Detail key={k} label={l}>{view[k]}</Detail>)}
          </dl>
          <div>
            <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Goals & short-term objectives</h3>
              {view.status !== 'closed' && <button className="btn-outline px-2 py-1 text-xs" onClick={() => setGoal(blankGoal({ iep_plan_id: view.id, goal_type: 'short_term', review_date: view.review_date || '' }))}>+ Add goal</button>}</div>
            {goalsOf(view).length === 0 ? <Empty>No goals linked to this IEP</Empty> : (
              <table className="table"><thead><tr><th>Goal</th><th>Baseline</th><th>Target</th><th>Current</th><th className="w-32">Progress</th></tr></thead>
                <tbody>{goalsOf(view).map((g) => (
                  <tr key={g.id}><td>{g.title}<div className="text-xs text-slate-400">{g.domain} · <Badge status={g.status} /></div></td>
                    <td className="whitespace-nowrap">{formatValue(g, g.baseline)}</td><td className="whitespace-nowrap">{formatValue(g, g.target)}</td><td className="whitespace-nowrap">{formatValue(g, g.current_value)}</td>
                    <td><ProgressBar value={goalProgress(g)} /></td></tr>
                ))}</tbody></table>
            )}
          </div>
          {view.status !== 'draft' && (
            <div className="space-y-2">
              <Field label="Progress summary (can be updated after finalising)"><Textarea rows={3} value={summary || ''} disabled={view.status === 'closed'} onChange={(e) => setSummary(e.target.value)} /></Field>
              {view.status === 'final' && <div className="flex justify-end gap-2">
                <button className="btn-outline" disabled={busy} onClick={() => saveSummary(false)}>Save summary</button>
                <button className="btn-ghost" disabled={busy} onClick={() => setClosing(true)}>Close IEP…</button>
              </div>}
            </div>
          )}
        </div>}
      </Modal>
      <Confirm open={closing} title="Close this IEP?" confirmLabel="Close IEP" busy={busy} message="The IEP will be marked as closed. Its content stays locked." onCancel={() => setClosing(false)} onConfirm={() => saveSummary(true)} />
      {goal && <GoalForm child={child} data={data} initial={goal} onClose={() => setGoal(null)} onSaved={() => { setGoal(null); reload() }} />}
    </Card>
  )
}
