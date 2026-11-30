import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { Badge, Card, Empty, ErrorBox, ProgressBar, Select, Spinner } from '../components/ui'
import { byId, formatDate, formatValue, goalProgress, isDueForReview, today } from '../lib/utils'

export default function GoalsReview() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [window_, setWindow] = useState('14')

  useEffect(() => {
    Promise.all([
      api.list('goals', { in: ['status', ['not_started', 'in_progress']], order: 'review_date', ascending: true }),
      api.list('children', {}),
    ]).then(([goals, children]) => setData({ goals, kids: byId(children) })).catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorBox error={error} />
  if (!data) return <Spinner />
  const list = window_ === 'all' ? data.goals : data.goals.filter((g) => isDueForReview(g, Number(window_)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Goals review</h1>
        <Select className="w-56" value={window_} onChange={(e) => setWindow(e.target.value)}
          options={[{ value: '0', label: 'Overdue' }, { value: '14', label: 'Due within 14 days' }, { value: '30', label: 'Due within 30 days' }, { value: 'all', label: 'All open goals' }]} />
      </div>
      <Card bodyClass="p-0">
        {list.length === 0 ? <div className="p-4"><Empty>No goals in this view</Empty></div> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Child</th><th>Goal</th><th className="hidden md:table-cell">Progress</th><th>Review</th><th></th></tr></thead>
              <tbody>
                {list.map((g) => (
                  <tr key={g.id}>
                    <td className="whitespace-nowrap font-medium text-navy-800">{data.kids[g.child_id]?.full_name}</td>
                    <td>{g.title}<div className="text-xs text-slate-400">{g.domain} · {formatValue(g, g.current_value ?? g.baseline)} → target {formatValue(g, g.target)}</div></td>
                    <td className="hidden w-40 md:table-cell"><ProgressBar value={goalProgress(g)} /><div className="mt-1 text-xs text-slate-400">{goalProgress(g)}%</div></td>
                    <td className="whitespace-nowrap">{g.review_date && g.review_date < today() ? <Badge status="review">Overdue {formatDate(g.review_date)}</Badge> : formatDate(g.review_date)}</td>
                    <td><Link className="btn-outline px-2 py-1 text-xs" to={`/children/${g.child_id}/goals`}>Open</Link></td>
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
