import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Card, Empty, ErrorBox, Spinner, Stat } from '../components/ui'
import { addDays, byId, formatDate, formatValue, isDueForReview } from '../lib/utils'

export default function Dashboard() {
  const { profile, staffName, canManageChildren } = useApp()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        // RLS limits every query to the children this user may see.
        const [children, notes, assessments, goals] = await Promise.all([
          api.list('children', { order: 'full_name', ascending: true }),
          api.list('clinical_notes', { order: 'updated_at', limit: 10 }),
          api.list('assessments', { order: 'updated_at', limit: 10 }),
          api.list('goals', { in: ['status', ['not_started', 'in_progress']], lte: ['review_date', addDays(14)], order: 'review_date', ascending: true }),
        ])
        const drafts = await api.list('clinical_notes', { eq: { status: 'draft' }, limit: 100 })
        setData({ children, notes, assessments, goals: goals.filter((g) => isDueForReview(g)), drafts })
      } catch (e) { setError(e.message) }
    })()
  }, [])

  if (error) return <ErrorBox error={error} />
  if (!data) return <Spinner />
  const kids = byId(data.children)
  const recent = [
    ...data.notes.map((n) => ({ ...n, kind: 'SOAP note', date: n.session_date, tab: 'soap' })),
    ...data.assessments.map((a) => ({ ...a, kind: `Assessment · ${a.domain}`, date: a.assessment_date, tab: 'assessments' })),
  ].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).slice(0, 8)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Welcome, {profile.full_name || 'colleague'}</h1>
          <p className="text-sm text-slate-500">{formatDate(new Date().toISOString())} · overview of records you can access</p>
        </div>
        <div className="flex gap-2">
          <Link to="/children" className="btn-outline">Find a child</Link>
          {canManageChildren && <Link to="/children/new" className="btn-primary">+ Register child</Link>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total children" value={data.children.length} />
        <Stat label="Active cases" value={data.children.filter((c) => c.status === 'active').length} tone="teal" />
        <Stat label="Goals requiring review" value={data.goals.length} tone={data.goals.length ? 'red' : 'navy'} hint="Overdue or due in 14 days" />
        <Stat label="Draft SOAP notes" value={data.drafts.length} hint="Awaiting finalisation" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent records" bodyClass="p-0">
          {recent.length === 0 ? <div className="p-4"><Empty>No records yet</Empty></div> : (
            <ul className="divide-y divide-slate-100">
              {recent.map((r) => (
                <li key={r.kind + r.id}>
                  <Link to={`/children/${r.child_id}/${r.tab}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-navy-800">{kids[r.child_id]?.full_name || 'Child'}</div>
                      <div className="text-xs text-slate-500">{r.kind} · {formatDate(r.date)} · {staffName(r.therapist_id || r.assessor_id)}</div>
                    </div>
                    <Badge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Goals requiring review" actions={<Link to="/goals" className="text-xs text-teal-700 hover:underline">View all</Link>} bodyClass="p-0">
          {data.goals.length === 0 ? <div className="p-4"><Empty>No goals due for review</Empty></div> : (
            <ul className="divide-y divide-slate-100">
              {data.goals.slice(0, 8).map((g) => (
                <li key={g.id}>
                  <Link to={`/children/${g.child_id}/goals`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-navy-800">{g.title}</div>
                      <div className="text-xs text-slate-500">{kids[g.child_id]?.full_name} · {g.domain} · now {formatValue(g, g.current_value ?? g.baseline)}</div>
                    </div>
                    <span className={g.review_date < new Date().toISOString().slice(0, 10) ? 'text-xs font-medium text-red-600' : 'text-xs text-slate-500'}>
                      {formatDate(g.review_date)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
