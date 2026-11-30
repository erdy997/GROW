import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api, DEMO_MODE } from '../lib/api'
import { demoStore } from '../lib/demoStore'
import { Badge, Card, ErrorBox, Field, Input, Modal, Select, Textarea, opts } from '../components/ui'
import { ROLES, cls } from '../lib/utils'

const TABS = [['users', 'Users & roles'], ['orgs', 'Organisations & branches'], ['programmes', 'Programmes'], ['templates', 'SOAP templates']]

function useEditor(table, keys, after) {
  const { notify, loadRefs } = useApp()
  const [row, setRow] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true); setError(null)
    try {
      const data = Object.fromEntries(keys.map((k) => [k, row[k] === '' ? null : row[k]]))
      row.id ? await api.update(table, row.id, data) : await api.insert(table, data)
      notify('Saved'); setRow(null); await loadRefs(); after?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return { row, setRow, save, error, busy }
}

function EditorModal({ ed, title, children }) {
  return (
    <Modal open={!!ed.row} title={title} onClose={() => ed.setRow(null)}
      footer={<><button className="btn-outline" onClick={() => ed.setRow(null)}>Cancel</button><button className="btn-primary" disabled={ed.busy} onClick={ed.save}>{ed.busy ? 'Saving…' : 'Save'}</button></>}>
      {ed.row && <div className="space-y-3"><ErrorBox error={ed.error} />{children}</div>}
    </Modal>
  )
}

export default function Admin() {
  const { refs, profile, canAdmin, orgName, branchName } = useApp()
  const [tab, setTab] = useState('users')
  const isSuper = profile.role === 'super_admin'
  const myOrgs = isSuper ? refs.organisations : refs.organisations.filter((o) => o.id === profile.organisation_id)
  const orgOpts = myOrgs.map((o) => ({ value: o.id, label: o.name }))
  const user = useEditor('profiles', ['full_name', 'role', 'organisation_id', 'branch_id', 'job_title', 'registration_no', 'active'])
  const org = useEditor('organisations', ['code', 'name', 'address', 'phone', 'email'])
  const branch = useEditor('branches', ['organisation_id', 'name', 'address'])
  const prog = useEditor('programmes', ['organisation_id', 'name', 'discipline', 'active'])
  const tpl = useEditor('soap_templates', ['organisation_id', 'name', 'subjective', 'objective', 'assessment', 'plan'])

  if (!canAdmin) return <Navigate to="/" replace />
  const roleOpts = Object.entries(ROLES).filter(([k]) => isSuper || k !== 'super_admin').map(([value, label]) => ({ value, label }))
  const users = refs.profiles.filter((p) => isSuper || p.organisation_id === profile.organisation_id || !p.organisation_id)

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Administration</h1>
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cls('whitespace-nowrap border-b-2 px-3 py-2 text-sm', tab === k ? 'border-teal-500 font-medium text-navy-800' : 'border-transparent text-slate-500')}>{l}</button>)}
      </div>

      {tab === 'users' && (
        <Card title="Users & roles">
          <p className="mb-3 text-sm text-slate-500">
            {DEMO_MODE ? 'Demo mode: users are fictional. ' : 'New staff are invited from Supabase Dashboard → Authentication → Users (no passwords are handled by this app). They appear here after first sign-in or invite; then assign their organisation, branch and role. '}
            Role changes are enforced by the database.
          </p>
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th className="hidden md:table-cell">Organisation / branch</th><th>Status</th><th></th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}>
                <td className="font-medium text-navy-800">{u.full_name}<div className="text-xs font-normal text-slate-400">{u.job_title}</div></td>
                <td className="text-xs">{u.email}</td>
                <td className="whitespace-nowrap">{ROLES[u.role]}</td>
                <td className="hidden md:table-cell">{u.organisation_id ? orgName(u.organisation_id) : <Badge status="review">Unassigned</Badge>}<div className="text-xs text-slate-400">{u.branch_id ? branchName(u.branch_id) : ''}</div></td>
                <td><Badge status={u.active ? 'active' : 'closed'}>{u.active ? 'Active' : 'Disabled'}</Badge></td>
                <td>{(u.id !== profile.id || isSuper) && <button className="btn-outline px-2 py-1 text-xs" onClick={() => user.setRow({ ...u, organisation_id: u.organisation_id || (isSuper ? '' : profile.organisation_id), branch_id: u.branch_id || '' })}>Edit</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <EditorModal ed={user} title="Edit user">
            {user.row && <>
              <Field label="Full name"><Input value={user.row.full_name || ''} onChange={(e) => user.setRow({ ...user.row, full_name: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Role"><Select value={user.row.role} onChange={(e) => user.setRow({ ...user.row, role: e.target.value })} options={roleOpts} /></Field>
                <Field label="Status"><Select value={user.row.active ? '1' : '0'} onChange={(e) => user.setRow({ ...user.row, active: e.target.value === '1' })} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Disabled' }]} /></Field>
                <Field label="Organisation"><Select value={user.row.organisation_id || ''} onChange={(e) => user.setRow({ ...user.row, organisation_id: e.target.value, branch_id: '' })} placeholder="—" options={orgOpts} /></Field>
                <Field label="Branch" hint="Required for Branch Admin"><Select value={user.row.branch_id || ''} onChange={(e) => user.setRow({ ...user.row, branch_id: e.target.value })} placeholder="—" options={refs.branches.filter((b) => b.organisation_id === user.row.organisation_id).map((b) => ({ value: b.id, label: b.name }))} /></Field>
                <Field label="Job title"><Input value={user.row.job_title || ''} onChange={(e) => user.setRow({ ...user.row, job_title: e.target.value })} /></Field>
                <Field label="Registration no."><Input value={user.row.registration_no || ''} onChange={(e) => user.setRow({ ...user.row, registration_no: e.target.value })} /></Field>
              </div>
            </>}
          </EditorModal>
        </Card>
      )}

      {tab === 'orgs' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Organisations" actions={isSuper && <button className="btn-outline px-2 py-1 text-xs" onClick={() => org.setRow({ code: '', name: '', address: '', phone: '', email: '' })}>+ Organisation</button>}>
            <ul className="divide-y divide-slate-100">{myOrgs.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2"><div><div className="font-medium text-navy-800">{o.name} <span className="font-mono text-xs text-slate-400">{o.code}</span></div><div className="text-xs text-slate-400">{[o.address, o.phone, o.email].filter(Boolean).join(' · ')}</div></div>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => org.setRow({ ...o })}>Edit</button></li>
            ))}</ul>
          </Card>
          <Card title="Branches" actions={<button className="btn-outline px-2 py-1 text-xs" onClick={() => branch.setRow({ organisation_id: myOrgs[0]?.id || '', name: '', address: '' })}>+ Branch</button>}>
            <ul className="divide-y divide-slate-100">{refs.branches.filter((b) => myOrgs.some((o) => o.id === b.organisation_id)).map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2"><div><div className="font-medium text-navy-800">{b.name}</div><div className="text-xs text-slate-400">{orgName(b.organisation_id)}</div></div>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => branch.setRow({ ...b, address: b.address || '' })}>Edit</button></li>
            ))}</ul>
          </Card>
          <EditorModal ed={org} title="Organisation">
            {org.row && <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Code" hint="2–10 capital letters/digits; prefix for child IDs"><Input value={org.row.code} disabled={!!org.row.id} onChange={(e) => org.setRow({ ...org.row, code: e.target.value.toUpperCase() })} /></Field>
                <Field label="Name" className="sm:col-span-2"><Input value={org.row.name} onChange={(e) => org.setRow({ ...org.row, name: e.target.value })} /></Field>
              </div>
              <Field label="Address (shown on reports)"><Input value={org.row.address || ''} onChange={(e) => org.setRow({ ...org.row, address: e.target.value })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Phone"><Input value={org.row.phone || ''} onChange={(e) => org.setRow({ ...org.row, phone: e.target.value })} /></Field>
                <Field label="Email"><Input value={org.row.email || ''} onChange={(e) => org.setRow({ ...org.row, email: e.target.value })} /></Field>
              </div>
            </>}
          </EditorModal>
          <EditorModal ed={branch} title="Branch">
            {branch.row && <>
              <Field label="Organisation"><Select value={branch.row.organisation_id} disabled={!!branch.row.id} onChange={(e) => branch.setRow({ ...branch.row, organisation_id: e.target.value })} options={orgOpts} /></Field>
              <Field label="Name"><Input value={branch.row.name} onChange={(e) => branch.setRow({ ...branch.row, name: e.target.value })} /></Field>
              <Field label="Address"><Input value={branch.row.address || ''} onChange={(e) => branch.setRow({ ...branch.row, address: e.target.value })} /></Field>
            </>}
          </EditorModal>
        </div>
      )}

      {tab === 'programmes' && (
        <Card title="Programmes & disciplines" actions={<button className="btn-outline px-2 py-1 text-xs" onClick={() => prog.setRow({ organisation_id: myOrgs[0]?.id || '', name: '', discipline: '', active: true })}>+ Programme</button>}>
          <table className="table"><thead><tr><th>Programme</th><th>Discipline</th><th>Organisation</th><th>Status</th><th></th></tr></thead>
            <tbody>{refs.programmes.filter((p) => myOrgs.some((o) => o.id === p.organisation_id)).map((p) => (
              <tr key={p.id}><td className="font-medium text-navy-800">{p.name}</td><td>{p.discipline}</td><td>{orgName(p.organisation_id)}</td><td><Badge status={p.active ? 'active' : 'closed'}>{p.active ? 'Active' : 'Inactive'}</Badge></td>
                <td><button className="btn-ghost px-2 py-1 text-xs" onClick={() => prog.setRow({ ...p })}>Edit</button></td></tr>
            ))}</tbody></table>
          <EditorModal ed={prog} title="Programme">
            {prog.row && <>
              <Field label="Organisation"><Select value={prog.row.organisation_id} disabled={!!prog.row.id} onChange={(e) => prog.setRow({ ...prog.row, organisation_id: e.target.value })} options={orgOpts} /></Field>
              <Field label="Name"><Input value={prog.row.name} onChange={(e) => prog.setRow({ ...prog.row, name: e.target.value })} /></Field>
              <Field label="Discipline"><Input value={prog.row.discipline} onChange={(e) => prog.setRow({ ...prog.row, discipline: e.target.value })} placeholder="Occupational Therapy, Special Education…" /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!prog.row.active} onChange={(e) => prog.setRow({ ...prog.row, active: e.target.checked })} />Active</label>
            </>}
          </EditorModal>
        </Card>
      )}

      {tab === 'templates' && (
        <Card title="SOAP templates" actions={<button className="btn-outline px-2 py-1 text-xs" onClick={() => tpl.setRow({ organisation_id: isSuper ? '' : profile.organisation_id, name: '', subjective: '', objective: '', assessment: '', plan: '' })}>+ Template</button>}>
          <ul className="divide-y divide-slate-100">{refs.soap_templates.map((t) => (
            <li key={t.id} className="flex items-center justify-between py-2"><div><div className="font-medium text-navy-800">{t.name}</div><div className="text-xs text-slate-400">{t.organisation_id ? orgName(t.organisation_id) : 'Shared (all organisations)'}</div></div>
              {(isSuper || t.organisation_id === profile.organisation_id) && <button className="btn-ghost px-2 py-1 text-xs" onClick={() => tpl.setRow({ ...t, organisation_id: t.organisation_id || '' })}>Edit</button>}</li>
          ))}</ul>
          <EditorModal ed={tpl} title="SOAP template">
            {tpl.row && <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name"><Input value={tpl.row.name} onChange={(e) => tpl.setRow({ ...tpl.row, name: e.target.value })} /></Field>
                <Field label="Organisation"><Select value={tpl.row.organisation_id || ''} onChange={(e) => tpl.setRow({ ...tpl.row, organisation_id: e.target.value })} placeholder={isSuper ? 'Shared (all)' : undefined} options={orgOpts} /></Field>
              </div>
              {['subjective', 'objective', 'assessment', 'plan'].map((k) => <Field key={k} label={k}><Textarea rows={2} value={tpl.row[k] || ''} onChange={(e) => tpl.setRow({ ...tpl.row, [k]: e.target.value })} /></Field>)}
            </>}
          </EditorModal>
        </Card>
      )}

      {DEMO_MODE && (
        <Card title="Demo data">
          <p className="mb-3 text-sm text-slate-500">Reset this browser&apos;s demo database to the original fictional records.</p>
          <button className="btn-outline" onClick={() => { demoStore.resetDemo(); window.location.reload() }}>Reset demo data</button>
        </Card>
      )}
      <p className="text-xs text-slate-400">{opts(ROLES).length} roles supported. Access rules are enforced by Supabase Row Level Security.</p>
    </div>
  )
}
