// Data access layer.
// - Supabase mode (default when VITE_SUPABASE_URL is set): real auth + Postgres with RLS.
// - Demo mode (no Supabase config, or VITE_DEMO_MODE=true): fictional data kept ONLY in this
//   browser's localStorage. Clearly labelled in the UI. Not for real records.
import { createClient } from '@supabase/supabase-js'
import { demoStore } from './demoStore'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' || !url || !anonKey

const supabase = DEMO_MODE ? null : createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true },
})

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

/**
 * list(table, opts)
 * opts: { eq: {col: val}, in: [col, values], order: col, ascending: bool, limit,
 *         search: [col, term], gte: [col, val], lte: [col, val], select }
 */
async function sbList(table, o = {}) {
  let q = supabase.from(table).select(o.select || '*')
  for (const [k, v] of Object.entries(o.eq || {})) q = v === null ? q.is(k, null) : q.eq(k, v)
  if (o.in) q = q.in(o.in[0], o.in[1])
  if (o.search && o.search[1]) q = q.ilike(o.search[0], `%${o.search[1]}%`)
  if (o.gte) q = q.gte(o.gte[0], o.gte[1])
  if (o.lte) q = q.lte(o.lte[0], o.lte[1])
  if (o.order) q = q.order(o.order, { ascending: o.ascending ?? false })
  if (o.limit) q = q.limit(o.limit)
  return check(await q)
}

const sb = {
  list: sbList,
  get: async (table, id) => check(await supabase.from(table).select('*').eq('id', id).maybeSingle()),
  insert: async (table, row) => check(await supabase.from(table).insert(row).select().single()),
  update: async (table, id, patch) => check(await supabase.from(table).update(patch).eq('id', id).select().single()),
  remove: async (table, id) => { check(await supabase.from(table).delete().eq('id', id)); return true },
  count: async (table, o = {}) => {
    let q = supabase.from(table).select('id', { count: 'exact', head: true })
    for (const [k, v] of Object.entries(o.eq || {})) q = q.eq(k, v)
    const { count, error } = await q
    if (error) throw new Error(error.message)
    return count
  },
  auth: {
    getSession: async () => (await supabase.auth.getSession()).data.session,
    onChange: (cb) => supabase.auth.onAuthStateChange((_e, s) => cb(s)).data.subscription,
    signIn: async (email, password) => check(await supabase.auth.signInWithPassword({ email, password })),
    signUp: async (email, password, fullName) => check(await supabase.auth.signUp({
      email, password, options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin + window.location.pathname },
    })),
    signOut: async () => supabase.auth.signOut(),
    resetPassword: async (email) => check(await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })),
  },
}

export const api = DEMO_MODE ? demoStore : sb
