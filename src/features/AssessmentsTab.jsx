import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Confirm, Detail, Empty, ErrorBox, Field, Input, Modal, Select, Textarea } from '../components/ui'
import { formatDate, today } from '../lib/utils'
import { DomainInput, DraftFinalFooter, FinalStamp, pick } from './shared'
import { assessmentReport } from '../lib/pdf'

const KEYS = ['assessment_date', 'domain', 'tool_used', 'score', 'strengths', 'needs', 'findings', 'recommendations', 'previous_assessment_id']

export default function AssessmentsTab({ child, data, reload, quick, clearQuick }) {
  const app = useApp()
  const { staffName, notify } = app
  const [form, setForm] = useState(null)
  const [view, setView] = useState(null)
  const [del, setDel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const byId = Object.fromEntries(data.assessments.map((a) => [a.id, a]))

  const blank = () => ({ assessment_date: today(), domain: '', tool_used: '', score: '', strengths: '', needs: '', findings: '', recommendations: '', previous_assessment_id: '' })
  useEffect(() => { if (quick?.action === 'new') { setForm(blank()); clearQuick() } }, [quick]) // eslint-disable-line react-hooks/exhaustive-deps

  const reassess = (a) => setForm({ ...blank(), domain: a.domain, tool_used: a.tool_used || '', previous_assessment_id: a.id, strengths: a.strengths || '', needs: a.needs || '' })

  const save = async (status) => {
    setBusy(true); setError(null)
    try {
      if (!form.domain) throw new Error('Domain is required')
      const row = { ...pick(form, KEYS), status }
      if (row.score !== null) row.score = Number(row.score)
      if (!form.id) row.child_id = child.id
      form.id ? await api.update('assessments', form.id, row) : await api.insert('assessments', row)
      notify(status === 'final' ? 'Assessment finalised' : 'Draft saved'); setForm(null); reload()
      return true
    } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }

  const history = (a) => { const chain = []; let cur = a; while (cur) { chain.push(cur); cur = byId[cur.previous_assessment_id] } return chain }
  const pdf = (a) => assessmentReport(app, child, a, history(a).slice(1))

  return (
    <Card title="Assessments" actions={<button className="btn-teal px-2 py-1 text-xs" onClick={() => setForm(blank())}>+ New assessment</button>}>
      {data.assessments.length === 0 ? <Empty>No assessments yet</Empty> : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Date</th><th>Domain</th><th className="hidden md:table-cell">Findings</th><th>Score</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.assessments.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{formatDate(a.assessment_date)}{a.previous_assessment_id && <div className="text-xs text-teal-700">Reassessment</div>}</td>
                  <td className="font-medium text-navy-800">{a.domain}<div className="text-xs font-normal text-slate-400">{a.tool_used}</div></td>
                  <td className="hidden max-w-sm md:table-cell"><span className="line-clamp-2">{a.findings}</span></td>
                  <td>{a.score ?? '—'}</td>
                  <td><Badge status={a.status} /></td>
                  <td className="whitespace-nowrap text-right">
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setView(a)}>View</button>
                    {a.status === 'draft' ? (<>
                      <button className="btn-outline px-2 py-1 text-xs" onClick={() => setForm({ ...blank(), ...Object.fromEntries(KEYS.map((k) => [k, a[k] ?? ''])), id: a.id })}>Edit</button>
                      <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => setDel(a)}>Delete</button>
                    </>) : <button className="btn-outline px-2 py-1 text-xs" onClick={() => reassess(a)}>Reassess</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!form} wide title={form?.id ? 'Edit assessment (draft)' : form?.previous_assessment_id ? 'Reassessment' : 'New assessment'} onClose={() => setForm(null)}
        footer={<DraftFinalFooter onCancel={() => setForm(null)} onSave={save} busy={busy} recordLabel="assessment" />}>
        {form && <div className="space-y-3">
          <ErrorBox error={error} />
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Assessment date"><Input type="date" value={form.assessment_date} onChange={(e) => setForm({ ...form, assessment_date: e.target.value })} /></Field>
            <Field label="Domain *"><DomainInput value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} /></Field>
            <Field label="Tool / method"><Input value={form.tool_used} onChange={(e) => setForm({ ...form, tool_used: e.target.value })} /></Field>
            <Field label="Score (optional)" hint="Used for comparison chart"><Input type="number" step="any" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} /></Field>
          </div>
          <Field label="Reassessment of"><Select value={form.previous_assessment_id || ''} onChange={(e) => setForm({ ...form, previous_assessment_id: e.target.value })} placeholder="— Initial assessment —"
            options={data.assessments.filter((a) => a.id !== form.id && a.status === 'final').map((a) => ({ value: a.id, label: `${formatDate(a.assessment_date)} – ${a.domain}` }))} /></Field>
          {form.previous_assessment_id && byId[form.previous_assessment_id] && (
            <div className="rounded-md bg-navy-50 p-3 text-xs text-navy-700"><strong>Previous findings ({formatDate(byId[form.previous_assessment_id].assessment_date)}):</strong> {byId[form.previous_assessment_id].findings || '—'} {byId[form.previous_assessment_id].score != null && `· Score ${byId[form.previous_assessment_id].score}`}</div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {[['strengths', 'Strengths'], ['needs', 'Needs'], ['findings', 'Findings'], ['recommendations', 'Recommendations']].map(([k, l]) => (
              <Field key={k} label={l}><Textarea rows={4} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>
            ))}
          </div>
        </div>}
      </Modal>

      <Modal open={!!view} wide title={`Assessment – ${view?.domain}`} onClose={() => setView(null)}
        footer={view && <>
          <button className="btn-outline" onClick={() => window.open(pdf(view).output('bloburl'))}>Print</button>
          <button className="btn-primary" onClick={() => pdf(view).save(`Assessment_${child.child_code}_${view.assessment_date}.pdf`)}>Download PDF</button>
        </>}>
        {view && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge status={view.status} /><FinalStamp rec={view} staffName={staffName} /></div>
          <dl className="grid gap-4 md:grid-cols-2">
            <Detail label="Date">{formatDate(view.assessment_date)}</Detail>
            <Detail label="Assessor">{staffName(view.assessor_id)}</Detail>
            <Detail label="Tool / method">{view.tool_used}</Detail>
            <Detail label="Score">{view.score}</Detail>
            <Detail label="Strengths">{view.strengths}</Detail>
            <Detail label="Needs">{view.needs}</Detail>
            <Detail label="Findings">{view.findings}</Detail>
            <Detail label="Recommendations">{view.recommendations}</Detail>
          </dl>
          {history(view).length > 1 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Reassessment history</h3>
              <table className="table"><thead><tr><th>Date</th><th>Score</th><th>Findings</th></tr></thead>
                <tbody>{history(view).map((h) => <tr key={h.id}><td className="whitespace-nowrap">{formatDate(h.assessment_date)}</td><td>{h.score ?? '—'}</td><td>{h.findings}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>}
      </Modal>
      <Confirm open={!!del} danger title="Delete draft assessment?" confirmLabel="Delete" busy={busy} message="This draft will be permanently deleted."
        onCancel={() => setDel(null)} onConfirm={async () => { setBusy(true); try { await api.remove('assessments', del.id); setDel(null); reload() } catch (e) { notify(e.message, 'error') } finally { setBusy(false) } }} />
    </Card>
  )
}
