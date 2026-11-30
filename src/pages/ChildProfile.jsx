import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, ErrorBox, Spinner } from '../components/ui'
import { age, cls, formatDate } from '../lib/utils'
import OverviewTab from '../features/OverviewTab'
import AssessmentsTab from '../features/AssessmentsTab'
import SoapTab from '../features/SoapTab'
import IepTab from '../features/IepTab'
import GoalsTab from '../features/GoalsTab'
import ProgressTab from '../features/ProgressTab'
import ReportsTab from '../features/ReportsTab'

const TABS = [
  ['overview', 'Overview'], ['soap', 'SOAP notes'], ['goals', 'Goals'], ['assessments', 'Assessments'],
  ['iep', 'IEP'], ['progress', 'Progress'], ['reports', 'Reports'],
]

export default function ChildProfile() {
  const { id, tab = 'overview' } = useParams()
  const nav = useNavigate()
  const { orgName, branchName, programmeName, staffName, canManageChildren } = useApp()
  const [child, setChild] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [quick, setQuick] = useState(null) // { tab, action } for one-click actions from the header

  const reload = useCallback(async () => {
    try {
      const c = await api.get('children', id)
      if (!c) { setError('Child not found, or you do not have access to this record.'); return }
      const q = { eq: { child_id: id } }
      const [assessments, notes, ieps, goals, updates, services, grants] = await Promise.all([
        api.list('assessments', { ...q, order: 'assessment_date' }),
        api.list('clinical_notes', { ...q, order: 'session_date' }),
        api.list('iep_plans', { ...q, order: 'start_date' }),
        api.list('goals', { ...q, order: 'created_at', ascending: true }),
        api.list('goal_updates', { ...q, order: 'update_date', ascending: true }),
        api.list('child_services', q),
        api.list('child_access_grants', q).catch(() => []),
      ])
      setChild(c)
      setData({ assessments, notes, ieps, goals, updates, services, grants })
    } catch (e) { setError(e.message) }
  }, [id])

  useEffect(() => { setChild(null); setData(null); setError(null); reload() }, [reload])

  if (error) return <ErrorBox error={error} />
  if (!child || !data) return <Spinner />

  const go = (t, action) => { setQuick(action ? { tab: t, action, at: Date.now() } : null); nav(`/children/${id}/${t}`) }
  const props = { child, data, reload, quick: quick?.tab === tab ? quick : null, clearQuick: () => setQuick(null) }

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{child.full_name}</h1>
              <Badge status={child.status} />
            </div>
            <div className="mt-1 text-sm text-slate-500">
              <span className="font-mono">{child.child_code}</span> · {age(child.date_of_birth)} ({formatDate(child.date_of_birth)}) · {child.gender === 'male' ? 'Male' : 'Female'}
            </div>
            <div className="text-sm text-slate-500">
              {orgName(child.organisation_id)} · {branchName(child.branch_id)} · {programmeName(child.programme_id)} · {staffName(child.assigned_staff_id)}
            </div>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button className="btn-teal" onClick={() => go('soap', 'new')}>+ SOAP note</button>
            <button className="btn-primary" onClick={() => go('goals', 'update')}>Update goal</button>
            <button className="btn-outline" onClick={() => go('assessments', 'new')}>+ Assessment</button>
            {canManageChildren && <Link className="btn-ghost" to={`/children/${id}/edit`}>Edit profile</Link>}
          </div>
        </div>
        <nav className="no-print -mb-4 mt-4 flex gap-1 overflow-x-auto border-t border-slate-100 pt-2">
          {TABS.map(([k, label]) => (
            <button key={k} onClick={() => go(k)}
              className={cls('whitespace-nowrap border-b-2 px-3 py-2 text-sm', tab === k ? 'border-teal-500 font-medium text-navy-800' : 'border-transparent text-slate-500 hover:text-navy-700')}>
              {label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'overview' && <OverviewTab {...props} />}
      {tab === 'soap' && <SoapTab {...props} />}
      {tab === 'goals' && <GoalsTab {...props} />}
      {tab === 'assessments' && <AssessmentsTab {...props} />}
      {tab === 'iep' && <IepTab {...props} />}
      {tab === 'progress' && <ProgressTab {...props} />}
      {tab === 'reports' && <ReportsTab {...props} />}
    </div>
  )
}
