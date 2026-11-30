import { useState } from 'react'
import { api, DEMO_MODE } from '../lib/api'
import { ErrorBox, Field, Input } from '../components/ui'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      await api.auth.signIn(email.trim(), password)
      if (DEMO_MODE) window.location.reload()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const reset = async () => {
    if (!email) { setError('Enter your email first'); return }
    try { await api.auth.resetPassword(email.trim()); setInfo('Password reset email sent if the account exists.') } catch (err) { setError(err.message) }
  }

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
              You will sign in as a demo Super Admin.
            </div>
          ) : (
            <>
              <Field label="Email"><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Password"><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </>
          )}
          <ErrorBox error={error} />
          {info && <div className="text-sm text-teal-700">{info}</div>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : DEMO_MODE ? 'Enter demo' : 'Sign in'}</button>
          {!DEMO_MODE && <button type="button" onClick={reset} className="w-full text-center text-xs text-navy-500 hover:underline">Forgot password?</button>}
        </form>
        <p className="mt-4 text-center text-xs text-navy-300">Authorised staff only. Access is logged.</p>
      </div>
    </div>
  )
}
