import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Children from './pages/Children'
import ChildForm from './pages/ChildForm'
import ChildProfile from './pages/ChildProfile'
import GoalsReview from './pages/GoalsReview'
import Admin from './pages/Admin'
import AuditLog from './pages/AuditLog'
import { api } from './lib/api'

function Pending() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-md p-6 text-center">
        <h1 className="text-lg font-semibold">Account awaiting access</h1>
        <p className="mt-2 text-sm text-slate-600">
          You are signed in, but an administrator has not yet assigned you to an organisation and role.
          Please contact your Organisation Admin.
        </p>
        <button className="btn-outline mt-4" onClick={() => api.auth.signOut().then(() => window.location.reload())}>Sign out</button>
      </div>
    </div>
  )
}

function Gate() {
  const { session, profile, loadError } = useApp()
  if (session === undefined) return <Spinner />
  if (!session) return <Login />
  if (!profile) return <Spinner label="Loading your profile…" />
  if (loadError && !profile.role) return <div className="p-6 text-red-600">{loadError}</div>
  if (!profile.role || !profile.active || (!profile.organisation_id && profile.role !== 'super_admin')) return <Pending />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="children" element={<Children />} />
        <Route path="children/new" element={<ChildForm />} />
        <Route path="children/:id/edit" element={<ChildForm />} />
        <Route path="children/:id" element={<ChildProfile />} />
        <Route path="children/:id/:tab" element={<ChildProfile />} />
        <Route path="goals" element={<GoalsReview />} />
        <Route path="admin" element={<Admin />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Gate />
      </AppProvider>
    </HashRouter>
  )
}
