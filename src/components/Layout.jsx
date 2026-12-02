import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { api, DEMO_MODE } from '../lib/api'
import { ROLES, cls } from '../lib/utils'

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <img src="./favicon.svg" alt="" className="h-8 w-8" />
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-wide text-white">GROW RECORD</div>
        <div className="text-[10px] uppercase tracking-wider text-teal-300">Development & Intervention</div>
      </div>
    </div>
  )
}

function ChildSearch() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const box = useRef(null)

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return }
    const t = setTimeout(async () => {
      const term = q.trim()
      const [byName, byCode] = await Promise.all([
        api.list('children', { search: ['full_name', term], limit: 8, order: 'full_name', ascending: true }),
        api.list('children', { search: ['child_code', term], limit: 8 }),
      ]).catch(() => [[], []])
      const seen = new Set()
      setResults([...byName, ...byCode].filter((c) => !seen.has(c.id) && seen.add(c.id)).slice(0, 8))
      setOpen(true)
    }, 200)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    const h = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const go = (c) => { setOpen(false); setQ(''); nav(`/children/${c.id}`) }

  return (
    <div ref={box} className="relative w-full max-w-md">
      <input className="input pl-8" placeholder="Search child by name or ID…" value={q} aria-label="Search children"
        onChange={(e) => setQ(e.target.value)} onFocus={() => results.length && setOpen(true)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0])} />
      <span className="pointer-events-none absolute left-2.5 top-2.5 text-slate-400">⌕</span>
      {open && q.trim().length >= 2 && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
          {results.length === 0 && <div className="px-3 py-2 text-sm text-slate-400">No children found</div>}
          {results.map((c) => (
            <button key={c.id} onClick={() => go(c)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-navy-50">
              <span className="font-medium text-navy-800">{c.full_name}</span>
              <span className="text-xs text-slate-400">{c.child_code}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { profile, orgName, canAdmin, canViewAudit, toast } = useApp()
  const [menu, setMenu] = useState(false)
  const nav = [
    { to: '/', label: 'Dashboard', icon: '▦', end: true },
    { to: '/children', label: 'Children', icon: '☺' },
    { to: '/goals', label: 'Goals review', icon: '◎' },
    ...(canAdmin ? [{ to: '/admin', label: 'Administration', icon: '⚙' }] : []),
    ...(canViewAudit ? [{ to: '/audit', label: 'Audit log', icon: '☰' }] : []),
  ]
  return (
    <div className="min-h-screen md:flex">
      <aside className={cls('no-print fixed inset-y-0 left-0 z-30 w-60 transform bg-navy-800 p-4 transition-transform md:static md:translate-x-0', menu ? 'translate-x-0' : '-translate-x-full')}>
        <Logo />
        <nav className="mt-8 space-y-1">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setMenu(false)}
              className={({ isActive }) => cls('flex items-center gap-3 rounded-md px-3 py-2 text-sm', isActive ? 'bg-navy-600 text-white' : 'text-navy-100 hover:bg-navy-700')}>
              <span className="w-4 text-center text-teal-300">{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute bottom-4 left-4 right-4 rounded-md bg-navy-900/60 p-3 text-xs text-navy-100">
          <div className="font-medium text-white">{profile?.full_name}</div>
          <div>{ROLES[profile?.role]}</div>
          <div className="text-navy-300">{orgName(profile?.organisation_id)}</div>
          <button className="mt-2 text-teal-300 hover:underline" onClick={() => api.auth.signOut().then(() => window.location.reload())}>Sign out</button>
          <div className="mt-2 text-[10px] text-navy-400">Version {__BUILD__}</div>
        </div>
      </aside>
      {menu && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setMenu(false)} />}
      <div className="min-w-0 flex-1">
        {DEMO_MODE && (
          <div className="no-print bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-800">
            DEMO MODE: fictional data stored only in this browser. Not connected to Supabase. Do not enter real patient information.
          </div>
        )}
        <header className="no-print sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur">
          <button className="btn-ghost px-2 md:hidden" onClick={() => setMenu(true)} aria-label="Open menu">☰</button>
          <ChildSearch />
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6"><Outlet /></main>
      </div>
      {toast && (
        <div role="status" className={cls('no-print fixed bottom-4 right-4 z-50 rounded-md px-4 py-2 text-sm text-white shadow-lg', toast.type === 'error' ? 'bg-red-600' : 'bg-navy-800')}>
          {toast.message}
        </div>
      )}
    </div>
  )
}
