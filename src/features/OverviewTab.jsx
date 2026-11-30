import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Detail, Empty, ErrorBox, Field, Input, Modal, Select, Stat } from '../components/ui'
import { formatDate, today } from '../lib/utils'

export default function OverviewTab({ child, data, reload }) {
  const { refs, profile, orgName, programmeName, staffName, canManageChildren, notify } = useApp()
  const [svc, setSvc] = useState(null)
  const [grant, setGrant] = useState(null)
  const [error, setError] = useState(null)
  const ownerAdmin = profile.role === 'super_admin' || (profile.role === 'org_admin' && profile.organisation_id === child.organisation_id)
  const lastNote = data.notes[0]
  const openGoals = data.goals.filter((g) => ['in_progress', 'not_started'].includes(g.status))

  // Services may use programmes of the owning organisation, or of the user's own org if granted access
  const svcOrgs = [child.organisation_id, ...data.grants.map((g) => g.organisation_id)]
  const programmes = refs.programmes.filter((p) => svcOrgs.includes(p.organisation_id) && (ownerAdmin || canManageChildren || p.organisation_id === profile.organisation_id))
  const staffFor = (progId) => {
    const org = refs.programmes.find((p) => p.id === progId)?.organisation_id
    return refs.profiles.filter((p) => p.organisation_id === org && p.active)
  }

  const saveSvc = async () => {
    setError(null)
    try {
      const row = { child_id: child.id, programme_id: svc.programme_id, staff_id: svc.staff_id || null, start_date: svc.start_date, status: svc.status || 'active', end_date: svc.status === 'ended' ? today() : null }
      svc.id ? await api.update('child_services', svc.id, row) : await api.insert('child_services', row)
      notify('Service saved'); setSvc(null); reload()
    } catch (e) { setError(e.message) }
  }
  const saveGrant = async () => {
    setError(null)
    try {
      await api.insert('child_access_grants', { child_id: child.id, organisation_id: grant.organisation_id, reason: grant.reason, expires_on: grant.expires_on || null })
      notify('Access granted'); setGrant(null); reload()
    } catch (e) { setError(e.message) }
  }
  const revoke = async (g) => {
    try { await api.remove('child_access_grants', g.id); notify('Access revoked'); reload() } catch (e) { notify(e.message, 'error') }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Open goals" value={openGoals.length} />
          <Stat label="Achieved" value={data.goals.filter((g) => g.status === 'achieved').length} tone="teal" />
          <Stat label="SOAP notes" value={data.notes.length} />
          <Stat label="Assessments" value={data.assessments.length} />
        </div>
        <Card title="Profile">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Parent / guardian">{child.guardian_name}{child.guardian_relationship ? ` (${child.guardian_relationship})` : ''}</Detail>
            <Detail label="Contact">{[child.guardian_phone, child.guardian_email].filter(Boolean).join(' · ')}</Detail>
            <Detail label="Diagnosis / referral">{child.diagnosis}</Detail>
            <Detail label="Last session">{lastNote ? `${formatDate(lastNote.session_date)} – ${staffName(lastNote.therapist_id)}` : null}</Detail>
            <Detail label="Notes">{child.notes}</Detail>
          </dl>
        </Card>
        <Card title="Services" actions={canManageChildren || ownerAdmin || profile.role === 'org_admin' ? <button className="btn-outline px-2 py-1 text-xs" onClick={() => setSvc({ programme_id: '', staff_id: '', start_date: today(), status: 'active' })}>+ Add service</button> : null}>
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span><strong>{programmeName(child.programme_id)}</strong> <span className="text-slate-400">(primary)</span></span><span className="text-slate-500">{staffName(child.assigned_staff_id)}</span></li>
            {data.services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{programmeName(s.programme_id)} <span className="text-xs text-slate-400">({orgName(refs.programmes.find((p) => p.id === s.programme_id)?.organisation_id)}) since {formatDate(s.start_date)}</span></span>
                <span className="flex items-center gap-2 text-slate-500">{staffName(s.staff_id)} <Badge status={s.status === 'active' ? 'active' : 'closed'}>{s.status}</Badge>
                  <button className="text-xs text-teal-700 hover:underline" onClick={() => setSvc({ ...s, staff_id: s.staff_id || '' })}>Edit</button></span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="space-y-4">
        <Card title="Open goals">
          {openGoals.length === 0 ? <Empty>No open goals</Empty> : (
            <ul className="space-y-2 text-sm">{openGoals.slice(0, 6).map((g) => <li key={g.id}><div className="font-medium text-navy-800">{g.title}</div><div className="text-xs text-slate-400">{g.domain} · review {formatDate(g.review_date)}</div></li>)}</ul>
          )}
        </Card>
        <Card title="Cross-organisation access" actions={ownerAdmin ? <button className="btn-outline px-2 py-1 text-xs" onClick={() => setGrant({ organisation_id: '', reason: '', expires_on: '' })}>+ Grant</button> : null}>
          {data.grants.length === 0 ? <p className="text-sm text-slate-400">Only {orgName(child.organisation_id)} can access this child.</p> : (
            <ul className="space-y-2 text-sm">
              {data.grants.map((g) => (
                <li key={g.id} className="flex items-start justify-between gap-2">
                  <div><strong>{orgName(g.organisation_id)}</strong><div className="text-xs text-slate-400">{g.reason}{g.expires_on ? ` · until ${formatDate(g.expires_on)}` : ''}</div></div>
                  {ownerAdmin && <button className="text-xs text-red-600 hover:underline" onClick={() => revoke(g)}>Revoke</button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={!!svc} title={svc?.id ? 'Edit service' : 'Add service'} onClose={() => setSvc(null)}
        footer={<><button className="btn-outline" onClick={() => setSvc(null)}>Cancel</button><button className="btn-primary" disabled={!svc?.programme_id} onClick={saveSvc}>Save</button></>}>
        {svc && <div className="space-y-3">
          <ErrorBox error={error} />
          <Field label="Programme"><Select value={svc.programme_id} disabled={!!svc.id} onChange={(e) => setSvc({ ...svc, programme_id: e.target.value, staff_id: '' })} placeholder="Select"
            options={programmes.filter((p) => p.id !== child.programme_id).map((p) => ({ value: p.id, label: `${p.name} – ${orgName(p.organisation_id)}` }))} /></Field>
          <Field label="Staff"><Select value={svc.staff_id} onChange={(e) => setSvc({ ...svc, staff_id: e.target.value })} placeholder="—" options={staffFor(svc.programme_id).map((p) => ({ value: p.id, label: p.full_name }))} /></Field>
          <Field label="Start date"><Input type="date" value={svc.start_date} onChange={(e) => setSvc({ ...svc, start_date: e.target.value })} /></Field>
          <Field label="Status"><Select value={svc.status} onChange={(e) => setSvc({ ...svc, status: e.target.value })} options={[{ value: 'active', label: 'Active' }, { value: 'ended', label: 'Ended' }]} /></Field>
        </div>}
      </Modal>

      <Modal open={!!grant} title="Grant access to another organisation" onClose={() => setGrant(null)}
        footer={<><button className="btn-outline" onClick={() => setGrant(null)}>Cancel</button><button className="btn-primary" disabled={!grant?.organisation_id || !grant?.reason} onClick={saveGrant}>Grant access</button></>}>
        {grant && <div className="space-y-3">
          <ErrorBox error={error} />
          <p className="text-sm text-slate-600">Admins and supervisors of the chosen organisation will be able to view and add records for this child. Their therapists need to be assigned through a service.</p>
          <Field label="Organisation"><Select value={grant.organisation_id} onChange={(e) => setGrant({ ...grant, organisation_id: e.target.value })} placeholder="Select"
            options={refs.organisations.filter((o) => o.id !== child.organisation_id && !data.grants.some((g) => g.organisation_id === o.id)).map((o) => ({ value: o.id, label: o.name }))} /></Field>
          <Field label="Reason (required)"><Input value={grant.reason} onChange={(e) => setGrant({ ...grant, reason: e.target.value })} placeholder="e.g. Joint intervention, parental consent on file" /></Field>
          <Field label="Expires on (optional)"><Input type="date" value={grant.expires_on} onChange={(e) => setGrant({ ...grant, expires_on: e.target.value })} /></Field>
        </div>}
      </Modal>
    </div>
  )
}
