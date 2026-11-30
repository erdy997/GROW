import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../context/AppContext'
import { Badge, Card, Empty, ProgressBar, Select } from '../components/ui'
import { GOAL_STATUS, formatDate, formatValue, goalProgress } from '../lib/utils'

const TEAL = '#138074'
const NAVY = '#254272'
const GRID = '#e2e8f0'
const AXIS = { fontSize: 11, fill: '#64748b' }

function GoalChart({ goal, updates }) {
  const points = [{ date: goal.start_date, value: Number(goal.baseline), label: 'Baseline' },
    ...updates.map((u) => ({ date: u.update_date, value: Number(u.value), label: u.evidence || '' }))]
  const max = goal.measurement_method === 'percentage' ? 100 : goal.measurement_method === 'rating' ? 5
    : goal.measurement_method === 'task_steps' ? Number(goal.total_steps || goal.target) : Math.max(Number(goal.target), ...points.map((p) => p.value)) * 1.1
  return (
    <div className="h-40">
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d) => formatDate(d).slice(3)} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis domain={[0, Math.ceil(max)]} tick={AXIS} tickLine={false} axisLine={false} allowDecimals={goal.measurement_method === 'percentage'} />
          <Tooltip formatter={(v) => [formatValue(goal, v), 'Value']} labelFormatter={(d) => formatDate(d)} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
          <ReferenceLine y={Number(goal.target)} stroke={NAVY} strokeDasharray="4 4" label={{ value: 'Target', position: 'insideTopRight', fontSize: 10, fill: NAVY }} />
          <Line type="monotone" dataKey="value" stroke={TEAL} strokeWidth={2} dot={{ r: 4, fill: TEAL, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function ProgressTab({ child, data }) {
  const { staffName } = useApp()
  const [domain, setDomain] = useState('')
  const goalTitle = Object.fromEntries(data.goals.map((g) => [g.id, g]))

  const timeline = useMemo(() => [
    ...data.notes.map((n) => ({ date: n.session_date, type: 'SOAP note', text: n.assessment || n.objective || '', status: n.status, by: n.therapist_id })),
    ...data.assessments.map((a) => ({ date: a.assessment_date, type: `Assessment – ${a.domain}`, text: a.findings || '', status: a.status, by: a.assessor_id })),
    ...data.ieps.map((p) => ({ date: p.start_date, type: 'IEP started', text: p.title, status: p.status, by: p.created_by })),
    ...data.updates.map((u) => ({ date: u.update_date, type: 'Goal progress', text: `${goalTitle[u.goal_id]?.title}: ${goalTitle[u.goal_id] ? formatValue(goalTitle[u.goal_id], u.value) : u.value}`, by: u.recorded_by })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1)), [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const domains = [...new Set(data.assessments.map((a) => a.domain))]
  const activeDomain = domain || domains[0]
  const asm = data.assessments.filter((a) => a.domain === activeDomain).slice().sort((a, b) => (a.assessment_date > b.assessment_date ? 1 : -1))
  const scored = asm.filter((a) => a.score !== null && a.score !== undefined).map((a) => ({ date: a.assessment_date, score: Number(a.score) }))
  const statusCounts = Object.keys(GOAL_STATUS).map((k) => [k, data.goals.filter((g) => g.status === k).length]).filter(([, n]) => n)

  return (
    <div className="space-y-4">
      <Card title="Goal status">
        {data.goals.length === 0 ? <Empty>No goals yet</Empty> : (
          <div className="flex flex-wrap gap-3">{statusCounts.map(([k, n]) => <div key={k} className="flex items-center gap-2 text-sm"><Badge status={k} /><strong>{n}</strong></div>)}</div>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {data.goals.map((g) => (
          <Card key={g.id} title={g.title} actions={<Badge status={g.status} />}>
            <div className="mb-2 flex items-center gap-3 text-xs text-slate-500">
              <span>{g.domain}</span><div className="w-24"><ProgressBar value={goalProgress(g)} /></div><span>{goalProgress(g)}% towards target</span>
            </div>
            <GoalChart goal={g} updates={data.updates.filter((u) => u.goal_id === g.id)} />
            <details className="mt-2 text-xs text-slate-500"><summary className="cursor-pointer">Data table</summary>
              <table className="table mt-1"><tbody>
                <tr><td>{formatDate(g.start_date)}</td><td>Baseline</td><td>{formatValue(g, g.baseline)}</td></tr>
                {data.updates.filter((u) => u.goal_id === g.id).map((u) => <tr key={u.id}><td>{formatDate(u.update_date)}</td><td>{u.evidence}</td><td>{formatValue(g, u.value)}</td></tr>)}
              </tbody></table>
            </details>
          </Card>
        ))}
      </div>

      <Card title="Assessment comparison" actions={domains.length > 1 && <Select className="w-48 py-1" value={activeDomain} onChange={(e) => setDomain(e.target.value)} options={domains.map((d) => ({ value: d, label: d }))} />}>
        {asm.length === 0 ? <Empty>No assessments yet</Empty> : (
          <div className="space-y-4">
            {scored.length > 1 && (
              <div className="h-44">
                <ResponsiveContainer>
                  <BarChart data={scored} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatDate} tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v) => [v, 'Score']} labelFormatter={formatDate} cursor={{ fill: '#f1f5f9' }} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                    <Bar dataKey="score" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Date</th><th>Score</th><th>Strengths</th><th>Needs</th><th>Findings</th></tr></thead>
                <tbody>{asm.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDate(a.assessment_date)}<div><Badge status={a.status} /></div></td><td>{a.score ?? '—'}</td><td>{a.strengths}</td><td>{a.needs}</td><td>{a.findings}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card title="Progress timeline">
        {timeline.length === 0 ? <Empty>No activity yet</Empty> : (
          <ol className="relative ml-2 border-l border-slate-200">
            {timeline.map((t, i) => (
              <li key={i} className="mb-4 ml-4">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-teal-500" />
                <div className="text-xs text-slate-400">{formatDate(t.date)} · {staffName(t.by)}</div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-800">{t.type}{t.status && <Badge status={t.status} />}</div>
                {t.text && <p className="line-clamp-2 text-sm text-slate-600">{t.text}</p>}
              </li>
            ))}
          </ol>
        )}
      </Card>
      <p className="text-xs text-slate-400">Child: {child.full_name} ({child.child_code})</p>
    </div>
  )
}
