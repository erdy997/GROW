import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { Card, Field, Input, Select, Textarea } from '../components/ui'
import { formatDate, today } from '../lib/utils'
import { assessmentReport, iepReport, progressReport, soapReport } from '../lib/pdf'

function Actions({ make, file, disabled }) {
  const [err, setErr] = useState(null)
  const run = (fn) => { try { setErr(null); fn(make()) } catch (e) { setErr(e.message) } }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn-outline" disabled={disabled} onClick={() => run((d) => window.open(d.output('bloburl')))}>Print</button>
      <button className="btn-primary" disabled={disabled} onClick={() => run((d) => d.save(file))}>Download PDF</button>
      {err && <span className="text-xs text-red-600">{err}</span>}
    </div>
  )
}

export default function ReportsTab({ child, data }) {
  const app = useApp()
  const yearStart = `${new Date().getFullYear()}-01-01`
  const [from, setFrom] = useState(yearStart)
  const [to, setTo] = useState(today())
  const [drafts, setDrafts] = useState(false)
  const [asmId, setAsmId] = useState(data.assessments[0]?.id || '')
  const [iepId, setIepId] = useState(data.ieps[0]?.id || '')
  const [recs, setRecs] = useState('')
  const period = `${formatDate(from)} – ${formatDate(to)}`
  const notes = data.notes.filter((n) => n.session_date >= from && n.session_date <= to && (drafts || n.status === 'final')).slice().reverse()
  const byId = Object.fromEntries(data.assessments.map((a) => [a.id, a]))
  const chain = (a) => { const out = []; let c = byId[a?.previous_assessment_id]; while (c) { out.push(c); c = byId[c.previous_assessment_id] } return out }
  const iep = data.ieps.find((p) => p.id === iepId)
  const code = child.child_code

  return (
    <div className="space-y-4">
      <Card title="Reporting period">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Narrative progress report">
          <p className="mb-3 text-sm text-slate-500">A 3–5 page narrative report written from finalised assessments, session records, goals and progress entries: background, functional profile, intervention and progress, analysis, goal outcomes, recommendations and summary. Wording follows the child&apos;s organisation (LPT clinical / SUREABLE developmental). Drafts are not used.</p>
          <Field label="Additional recommendations (optional)" hint="Added to section 7 alongside the recorded assessment recommendations" className="mb-3"><Textarea rows={2} value={recs} onChange={(e) => setRecs(e.target.value)} /></Field>
          <Actions make={() => progressReport(app, child, data, { from, to, recommendations: recs })} file={`Progress_${code}_${from}_${to}.pdf`} />
        </Card>
        <Card title="SOAP records">
          <p className="mb-3 text-sm text-slate-500">{notes.length} note(s) in the period.</p>
          <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={drafts} onChange={(e) => setDrafts(e.target.checked)} />Include drafts (report will be marked DRAFT)</label>
          <Actions disabled={!notes.length} make={() => soapReport(app, child, notes, { period })} file={`SOAP_${code}_${from}_${to}.pdf`} />
        </Card>
        <Card title="Assessment report">
          <Field label="Assessment" className="mb-3"><Select value={asmId} onChange={(e) => setAsmId(e.target.value)} placeholder={data.assessments.length ? undefined : 'No assessments'}
            options={data.assessments.map((a) => ({ value: a.id, label: `${formatDate(a.assessment_date)} – ${a.domain}${a.status === 'draft' ? ' (draft)' : ''}` }))} /></Field>
          <Actions disabled={!byId[asmId]} make={() => assessmentReport(app, child, byId[asmId], chain(byId[asmId]))} file={`Assessment_${code}_${byId[asmId]?.assessment_date}.pdf`} />
        </Card>
        <Card title="IEP report">
          <Field label="IEP" className="mb-3"><Select value={iepId} onChange={(e) => setIepId(e.target.value)} placeholder={data.ieps.length ? undefined : 'No IEPs'}
            options={data.ieps.map((p) => ({ value: p.id, label: `${p.title}${p.status === 'draft' ? ' (draft)' : ''}` }))} /></Field>
          <Actions disabled={!iep} make={() => iepReport(app, child, iep, data.goals.filter((g) => g.iep_plan_id === iep.id))} file={`IEP_${code}.pdf`} />
        </Card>
      </div>
      <p className="text-xs text-slate-400">Reports only include records you are authorised to view. Store downloaded PDFs securely; do not upload them to GitHub or public storage.</p>
    </div>
  )
}
