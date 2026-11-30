import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { byId } from '../lib/utils'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = loading
  const [profile, setProfile] = useState(null)
  const [refs, setRefs] = useState({ organisations: [], branches: [], programmes: [], profiles: [], soap_templates: [] })
  const [toast, setToast] = useState(null)
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    api.auth.getSession().then(setSession).catch(() => setSession(null))
    const sub = api.auth.onChange((s) => setSession(s))
    return () => sub?.unsubscribe?.()
  }, [])

  const loadRefs = useCallback(async () => {
    try {
      const [organisations, branches, programmes, profiles, soap_templates] = await Promise.all([
        api.list('organisations', { order: 'name', ascending: true }),
        api.list('branches', { order: 'name', ascending: true }),
        api.list('programmes', { order: 'name', ascending: true }),
        api.list('profiles', { order: 'full_name', ascending: true }),
        api.list('soap_templates', { order: 'name', ascending: true }),
      ])
      setRefs({ organisations, branches, programmes, profiles, soap_templates })
      return profiles
    } catch (e) {
      setLoadError(e.message)
      return []
    }
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    let cancelled = false
    ;(async () => {
      await loadRefs()
      const me = await api.get('profiles', session.user.id).catch(() => null)
      if (!cancelled) setProfile(me || { id: session.user.id, role: null, missing: true })
    })()
    return () => { cancelled = true }
  }, [session, loadRefs])

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
    setTimeout(() => setToast((t) => (t && Date.now() - t.id >= 3400 ? null : t)), 3500)
  }, [])

  const value = useMemo(() => {
    const maps = {
      org: byId(refs.organisations), branch: byId(refs.branches),
      programme: byId(refs.programmes), staff: byId(refs.profiles),
    }
    const role = profile?.role
    return {
      session, profile, refs, maps, loadRefs, notify, toast, loadError,
      role,
      // UI hints only; the database enforces the real rules with RLS.
      canManageChildren: ['super_admin', 'org_admin', 'branch_admin'].includes(role),
      canAdmin: ['super_admin', 'org_admin'].includes(role),
      canViewAudit: ['super_admin', 'org_admin', 'supervisor'].includes(role),
      orgName: (id) => maps.org[id]?.name || '—',
      branchName: (id) => maps.branch[id]?.name || '—',
      programmeName: (id) => maps.programme[id]?.name || '—',
      staffName: (id) => (id ? maps.staff[id]?.full_name || 'Staff (other organisation)' : '—'),
    }
  }, [session, profile, refs, loadRefs, notify, toast, loadError])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
