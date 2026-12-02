import { useState } from 'react'
import { api, DEMO_MODE } from '../lib/api'
import { ErrorBox, Field, Input } from '../components/ui'
import { cls } from '../lib/utils'

export default function Login() {
  const [mode, setMode] = useState('signin') // signin | signup
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    try {
      if (DEMO_MODE) { await api.auth.signIn(); window.location.reload(); return }
      if (mode === 'signup') {
        const res = await api.auth.signUp(email.trim(), password, name.trim())
        if (!res.session) setInfo('Account created. Check your email and click the confirmation link, then sign in.')
      } else {
        await api.auth.signIn(email.trim(), password)
      }
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const reset = async () => {
    if (!email) { setError('Enter your email first'); return }
    try { await api.auth.resetPassword(email.trim()); setInfo('Password reset email sent if the account exists.') } catch (err) { setError(err.message) }
  }
  const tab = (m, label) => (
    <button type="button" onClick={() => { setMode(m); setError(null); setInfo(null) }}
      className={cls('flex-1 border-b-2 py-2 text-sm', mode === m ? 'border-teal-500 font-medium text-navy-800' : 'border-transparent text-slate-500')}>{label}</button>
  )

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-800 to-navy-900 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center text-white">
          <img src="./favicon.svg" alt="" className="mx-auto h-12 w-12" />
          <h1 className="mt-3 text-2xl font-bold tracking-wide text-white">GROW RECORD</h1>
          <p className="text-sm text-teal-200">Development & Intervention Monitoring System</p>
          <p className="mt-1 text-xs text-navy-200">Let&apos;z Play Therapy · SUREABLE</p>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          {DEMO_MODE ? (
            <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              <strong>Demo mode.</strong> Supabase is not configured, so the app runs with fictional data saved only in this browser.
            </div>
          ) : (
            <>
              <div className="-mt-2 flex">{tab('signin', 'Sign in')}{tab('signup', 'Create account')}</div>
              {mode === 'signup' && <Field label="Full name"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>}
              <Field label="Email"><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters' : undefined}>
                <Input type="password" minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            </>
          )}
          <ErrorBox error={error} />
          {info && <div className="rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-800">{info}</div>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : DEMO_MODE ? 'Enter demo' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
          {!DEMO_MODE && mode === 'signin' && <button type="button" onClick={reset} className="w-full text-center text-xs text-navy-500 hover:underline">Forgot password?</button>}
        </form>
        <p className="mt-4 text-center text-xs text-navy-300">Sign-in required. Do not enter real patient data until access rules and privacy have been reviewed.</p>
        <p className="mt-1 text-center text-[10px] text-navy-400">Version {__BUILD__}</p>
      </div>
    </div>
  )
}
