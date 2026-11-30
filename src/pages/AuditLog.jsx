import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Card, Empty, ErrorBox, Modal, Select, Spinner } from '../components/ui'

const TABLES = ['children', 'assessments', 'clinical_notes', 'iep_plans', 'goals', 'goal_updates', 'child_services', 'child_access_grants', 'profiles']

export default function AuditLog() {
  const { canViewAudit, staffName } = useApp()
  const [rows, setRows] = useState(null)
  const [table, setTable] = useState('')
  const [error, setError] = useState(null)
  const [view, setView] = useState(null)

  useEffect(() => {
    if (!canViewAudit) return
    setRows(null)
    api.list('audit_logs', { eq: table ? { table_name: table } : {}, order: 'created_at', limit: 200 }).then(setRows).catch((e) => setError(e.message))
  }, [table, canViewAudit])

  if (!canViewAudit) return <Navigate to="/" replace />
  const changed = (r) => r.action !== 'UPDATE' ? '' : Object.keys(r.new_data || {}).filter((k) => k !== 'updated_at' && JSON.stringify(r.new_data[k]) !== JSON.stringify(r.old_data?.[k])).join(', ')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Audit log</h1>
        <Select className="w-56" value={table} onChange={(e) => setTable(e.target.value)} placeholder="All record types" options={TABLES.map((t) => ({ value: t, label: t }))} />
      </div>
      <ErrorBox error={error} />
      <Card bodyClass="p-0">
        {!rows ? <Spinner /> : rows.length === 0 ? <div className="p-4"><Empty>No entries</Empty></div> : (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record type</th><th className="hidden md:table-cell">Changed fields</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-xs">{new Date(r.created_at).toLocaleString('en-GB')}</td>
                <td>{r.changed_by ? staffName(r.changed_by) : 'System'}</td>
                <td><span className="font-mono text-xs">{r.action}</span></td>
                <td>{r.table_name}</td>
                <td className="hidden max-w-xs truncate text-xs text-slate-500 md:table-cell">{changed(r)}</td>
                <td><button className="text-xs text-teal-700 hover:underline" onClick={() => setView(r)}>Details</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      <p className="text-xs text-slate-400">Entries are written by database triggers and cannot be edited or deleted from the app. Showing the latest 200.</p>
      <Modal open={!!view} wide title="Audit entry" onClose={() => setView(null)}>
        {view && <div className="grid gap-3 md:grid-cols-2">
          <div><div className="label">Before</div><pre className="max-h-96 overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(view.old_data, null, 2)}</pre></div>
          <div><div className="label">After</div><pre className="max-h-96 overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(view.new_data, null, 2)}</pre></div>
        </div>}
      </Modal>
    </div>
  )
}
