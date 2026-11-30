import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Empty, ErrorBox, Input, Select, Spinner, opts } from '../components/ui'
import { CHILD_STATUS, age } from '../lib/utils'

export default function Children() {
  const { refs, orgName, branchName, programmeName, staffName, canManageChildren } = useApp()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [org, setOrg] = useState('')
  const [status, setStatus] = useState('active')
  const nav = useNavigate()

  useEffect(() => {
    api.list('children', { order: 'full_name', ascending: true }).then(setRows).catch((e) => setError(e.message))
  }, [])

  const filtered = useMemo(() => (rows || []).filter((c) =>
    (!q || c.full_name.toLowerCase().includes(q.toLowerCase()) || c.child_code.toLowerCase().includes(q.toLowerCase())) &&
    (!org || c.organisation_id === org) && (!status || c.status === status)), [rows, q, org, status])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Children</h1>
        {canManageChildren && <Link to="/children/new" className="btn-primary">+ Register child</Link>}
      </div>
      <Card bodyClass="p-0">
        <div className="grid gap-2 border-b border-slate-100 p-3 sm:grid-cols-3">
          <Input placeholder="Filter by name or ID" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={org} onChange={(e) => setOrg(e.target.value)} placeholder="All organisations"
            options={refs.organisations.map((o) => ({ value: o.id, label: o.name }))} />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={opts(CHILD_STATUS)} />
        </div>
        <ErrorBox error={error} />
        {!rows ? <Spinner /> : filtered.length === 0 ? <div className="p-4"><Empty>No children match these filters</Empty></div> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>ID</th><th>Name</th><th>Age</th><th className="hidden md:table-cell">Organisation / Branch</th><th className="hidden lg:table-cell">Programme</th><th className="hidden lg:table-cell">Assigned staff</th><th>Status</th></tr></thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => nav(`/children/${c.id}`)}>
                    <td className="whitespace-nowrap font-mono text-xs text-slate-500">{c.child_code}</td>
                    <td className="font-medium text-navy-800"><Link to={`/children/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.full_name}</Link></td>
                    <td className="whitespace-nowrap">{age(c.date_of_birth)}</td>
                    <td className="hidden md:table-cell">{orgName(c.organisation_id)}<div className="text-xs text-slate-400">{branchName(c.branch_id)}</div></td>
                    <td className="hidden lg:table-cell">{programmeName(c.programme_id)}</td>
                    <td className="hidden lg:table-cell">{staffName(c.assigned_staff_id)}</td>
                    <td><Badge status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
