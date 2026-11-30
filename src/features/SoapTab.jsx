import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Confirm, Detail, Empty, ErrorBox, Field, Input, Modal, Select, Textarea } from '../components/ui'
import { formatDate, today } from '../lib/utils'
import { DraftFinalFooter, FinalStamp, pick } from './shared'
import { soapReport } from '../lib/pdf'

const FIELDS = [['subjective', 'S – Subjective'], ['objective', 'O – Objective'], ['assessment', 'A – Assessment'], ['plan', 'P – Plan']]

export default function SoapTab({ child, data, reload, quick, clearQuick }) {
  const app = useApp()
  const { refs, profile, staffName, programmeName, notify } = app
  const [form, setForm] = useState(null)
  const [view, setView] = useState(null)
  const [del, setDel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const programmeIds = [child.programme_id, ...data.services.filter((s) => s.status === 'active').map((s) => s.programme_id)].filter(Boolean)
  const templates = refs.soap_templates.filter((t) => !t.organisation_id || t.organisation_id === child.organisation_id || t.organisation_id === profile.organisation_id)

  const blank = () => ({ session_date: today(), programme_id: child.programme_id || '', subjective: '', objective: '', assessment: '', plan: '', session_notes: '' })
  useEffect(() => { if (quick?.action === 'new') { setForm(blank()); clearQuick() } }, [quick]) // eslint-disable-line react-hooks/exhaustive-deps

  const applyTemplate = (id) => {
    const t = templates.find((x) => x.id === id)
    if (!t) return
    setForm((f) => ({ ...f, ...Object.fromEntries(FIELDS.map(([k]) => [k, f[k] ? f[k] + '\n' + (t[k] || '') : t[k] || ''])) }))
  }
  const copyLast = () => {
    const last = data.notes.find((n) => n.id !== form.id)
    if (last) setForm((f) => ({ ...f, programme_id: last.programme_id || f.programme_id, subjective: '', objective: '', assessment: last.assessment || '', plan: last.plan || '' }))
  }

  const save = async (status) => {
    setBusy(true); setError(null)
    try {
      const row = { ...pick(form, ['session_date', 'programme_id', 'subjective', 'objective', 'assessment', 'plan', 'session_notes']), status }
      if (!form.id) row.child_id = child.id
      form.id ? await api.update('clinical_notes', form.id, row) : await api.insert('clinical_notes', row)
      notify(status === 'final' ? 'SOAP note finalised' : 'Draft saved')
      setForm(null); reload()
      return true
    } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }
  const remove = async () => {
    setBusy(true)
    try { await api.remove('clinical_notes', del.id); notify('Draft deleted'); setDel(null); reload() } catch (e) { notify(e.message, 'error') } finally { setBusy(false) }
  }

  return (
    <Card title="Clinical SOAP notes" actions={<button className="btn-teal px-2 py-1 text-xs" onClick={() => setForm(blank())}>+ New SOAP note</button>}>
      {data.notes.length === 0 ? <Empty>No SOAP notes yet</Empty> : (
        <ul className="divide-y divide-slate-100">
          {data.notes.map((n) => (
            <li key={n.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <button className="min-w-0 flex-1 text-left" onClick={() => setView(n)}>
                <div className="flex flex-wrap items-center gap-2"><span className="font-medium text-navy-800">{formatDate(n.session_date)}</span><Badge status={n.status} /><span className="text-xs text-slate-400">{programmeName(n.programme_id)} · {staffName(n.therapist_id)}</span></div>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.assessment || n.objective || n.subjective || '—'}</p>
              </button>
              <div className="flex gap-2">
                {n.status === 'draft' ? (<>
                  <button className="btn-outline px-2 py-1 text-xs" onClick={() => setForm({ ...n, programme_id: n.programme_id || '' })}>Edit</button>
                  <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => setDel(n)}>Delete</button>
                </>) : (
                  <button className="btn-outline px-2 py-1 text-xs" onClick={() => soapReport(app, child, [n], { title: 'Clinical SOAP Note' }).save(`SOAP_${child.child_code}_${n.session_date}.pdf`)}>PDF</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!form} wide title={form?.id ? 'Edit SOAP note (draft)' : 'New SOAP note'} onClose={() => setForm(null)}
        footer={<DraftFinalFooter onCancel={() => setForm(null)} onSave={save} busy={busy} recordLabel="SOAP note" />}>
        {form && <div className="space-y-3">
          <ErrorBox error={error} />
          <div className="grid gap-3 sm:grid-cols-4">
            <Field label="Session date"><Input type="date" value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} /></Field>
            <Field label="Programme"><Select value={form.programme_id} onChange={(e) => setForm({ ...form, programme_id: e.target.value })} placeholder="—" options={programmeIds.map((id) => ({ value: id, label: programmeName(id) }))} /></Field>
            <Field label="Therapist"><Input disabled value={staffName(form.therapist_id || profile.id)} /></Field>
            <Field label="Template"><Select value="" onChange={(e) => applyTemplate(e.target.value)} placeholder="Insert template…" options={templates.map((t) => ({ value: t.id, label: t.name }))} /></Field>
          </div>
          {data.notes.length > 0 && <button type="button" className="text-xs text-teal-700 hover:underline" onClick={copyLast}>↺ Carry over assessment & plan from last session</button>}
          <div className="grid gap-3 md:grid-cols-2">
            {FIELDS.map(([k, label]) => <Field key={k} label={label}><Textarea rows={4} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>)}
          </div>
          <Field label="Session notes (optional)"><Textarea rows={2} value={form.session_notes || ''} onChange={(e) => setForm({ ...form, session_notes: e.target.value })} /></Field>
        </div>}
      </Modal>

      <Modal open={!!view} wide title={`SOAP note – ${formatDate(view?.session_date)}`} onClose={() => setView(null)}
        footer={view && <>
          <button className="btn-outline" onClick={() => window.open(soapReport(app, child, [view], { title: 'Clinical SOAP Note' }).output('bloburl'))}>Print</button>
          <button className="btn-primary" onClick={() => soapReport(app, child, [view], { title: 'Clinical SOAP Note' }).save(`SOAP_${child.child_code}_${view.session_date}.pdf`)}>Download PDF</button>
        </>}>
        {view && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge status={view.status} /><FinalStamp rec={view} staffName={staffName} /></div>
          {view.status === 'draft' && <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">DRAFT – this note is not a finalised clinical record.</div>}
          <dl className="grid gap-4 md:grid-cols-2">
            {FIELDS.map(([k, label]) => <Detail key={k} label={label}>{view[k]}</Detail>)}
            <Detail label="Session notes">{view.session_notes}</Detail>
            <Detail label="Therapist">{staffName(view.therapist_id)}</Detail>
          </dl>
        </div>}
      </Modal>

      <Confirm open={!!del} danger title="Delete draft?" confirmLabel="Delete" busy={busy} message="This draft SOAP note will be permanently deleted." onCancel={() => setDel(null)} onConfirm={remove} />
    </Card>
  )
}
