import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Card, ErrorBox, Field, Input, Select, Spinner, Textarea, opts } from '../components/ui'
import { CHILD_STATUS, age } from '../lib/utils'

const EMPTY = { full_name: '', date_of_birth: '', gender: '', guardian_name: '', guardian_relationship: '', guardian_phone: '', guardian_email: '',
  organisation_id: '', branch_id: '', programme_id: '', assigned_staff_id: '', status: 'active', diagnosis: '', notes: '' }

export default function ChildForm() {
  const { id } = useParams()
  const { refs, profile, notify } = useApp()
  const nav = useNavigate()
  const [f, setF] = useState(id ? null : { ...EMPTY, organisation_id: profile.organisation_id || '', branch_id: profile.branch_id || '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!id) return
    api.get('children', id).then((c) => setF(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, c?.[k] ?? ''])))).catch((e) => setError(e.message))
  }, [id])

  if (!f) return <Spinner />
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value, ...(k === 'organisation_id' ? { branch_id: '', programme_id: '', assigned_staff_id: '' } : {}) }))
  const orgs = profile.role === 'super_admin' ? refs.organisations : refs.organisations.filter((o) => o.id === profile.organisation_id)
  const branches = refs.branches.filter((b) => b.organisation_id === f.organisation_id && (profile.role !== 'branch_admin' || b.id === profile.branch_id))
  const programmes = refs.programmes.filter((p) => p.organisation_id === f.organisation_id && p.active)
  const staff = refs.profiles.filter((p) => p.organisation_id === f.organisation_id && p.active)

  const save = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const row = { ...f }
    for (const k of ['programme_id', 'assigned_staff_id', 'guardian_email', 'guardian_phone', 'guardian_relationship', 'diagnosis', 'notes']) if (!row[k]) row[k] = null
    try {
      const saved = id ? await api.update('children', id, row) : await api.insert('children', row)
      notify(id ? 'Profile updated' : `Child registered as ${saved.child_code}`)
      nav(`/children/${saved.id}`)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">{id ? 'Edit child profile' : 'Register child'}</h1>
      <ErrorBox error={error} />
      <Card title="Child">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name *" className="sm:col-span-2"><Input required value={f.full_name} onChange={set('full_name')} /></Field>
          <Field label="Date of birth *" hint={f.date_of_birth ? `Age: ${age(f.date_of_birth)}` : 'Age is calculated automatically'}>
            <Input type="date" required max={new Date().toISOString().slice(0, 10)} value={f.date_of_birth} onChange={set('date_of_birth')} />
          </Field>
          <Field label="Gender *"><Select required value={f.gender} onChange={set('gender')} placeholder="Select" options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} /></Field>
          <Field label="Diagnosis / referral reason" className="sm:col-span-2"><Input value={f.diagnosis} onChange={set('diagnosis')} /></Field>
        </div>
      </Card>
      <Card title="Parent / guardian">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name *"><Input required value={f.guardian_name} onChange={set('guardian_name')} /></Field>
          <Field label="Relationship"><Input value={f.guardian_relationship} onChange={set('guardian_relationship')} placeholder="Mother, Father…" /></Field>
          <Field label="Phone"><Input value={f.guardian_phone} onChange={set('guardian_phone')} /></Field>
          <Field label="Email"><Input type="email" value={f.guardian_email} onChange={set('guardian_email')} /></Field>
        </div>
      </Card>
      <Card title="Service">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Organisation *"><Select required value={f.organisation_id} onChange={set('organisation_id')} placeholder="Select" options={orgs.map((o) => ({ value: o.id, label: o.name }))} disabled={!!id} /></Field>
          <Field label="Branch *"><Select required value={f.branch_id} onChange={set('branch_id')} placeholder="Select" options={branches.map((b) => ({ value: b.id, label: b.name }))} /></Field>
          <Field label="Primary programme"><Select value={f.programme_id} onChange={set('programme_id')} placeholder="—" options={programmes.map((p) => ({ value: p.id, label: `${p.name} (${p.discipline})` }))} /></Field>
          <Field label="Assigned staff"><Select value={f.assigned_staff_id} onChange={set('assigned_staff_id')} placeholder="—" options={staff.map((p) => ({ value: p.id, label: `${p.full_name}${p.job_title ? ' – ' + p.job_title : ''}` }))} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set('status')} options={opts(CHILD_STATUS)} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={set('notes')} /></Field>
        </div>
      </Card>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={() => nav(-1)}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Register child'}</button>
      </div>
      {!id && <p className="text-right text-xs text-slate-400">The child ID is generated automatically when saved.</p>}
    </form>
  )
}
