import { useEffect } from 'react'
import { cls } from '../lib/utils'

export function Field({ label, children, className, hint }) {
  return (
    <label className={cls('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

export const Input = (p) => <input {...p} className={cls('input', p.className)} />
export const Textarea = ({ rows = 3, ...p }) => <textarea rows={rows} {...p} className={cls('input', p.className)} />
export function Select({ options, placeholder, ...p }) {
  return (
    <select {...p} className={cls('input', p.className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )
}
export const opts = (obj) => Object.entries(obj).map(([value, label]) => ({ value, label }))

export function Card({ title, actions, children, className, bodyClass }) {
  return (
    <section className={cls('card', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </header>
      )}
      <div className={cls('p-4', bodyClass)}>{children}</div>
    </section>
  )
}

const BADGE = {
  draft: 'bg-amber-50 text-amber-700 ring-amber-200',
  final: 'bg-teal-50 text-teal-700 ring-teal-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  active: 'bg-teal-50 text-teal-700 ring-teal-200',
  on_hold: 'bg-amber-50 text-amber-700 ring-amber-200',
  discharged: 'bg-slate-100 text-slate-600 ring-slate-200',
  in_progress: 'bg-navy-50 text-navy-600 ring-navy-200',
  not_started: 'bg-slate-100 text-slate-600 ring-slate-200',
  achieved: 'bg-teal-50 text-teal-700 ring-teal-200',
  discontinued: 'bg-slate-100 text-slate-500 ring-slate-200',
  review: 'bg-red-50 text-red-700 ring-red-200',
}
const LABEL = { draft: 'Draft', final: 'Finalised', closed: 'Closed', active: 'Active', on_hold: 'On hold', discharged: 'Discharged', in_progress: 'In progress', not_started: 'Not started', achieved: 'Achieved', discontinued: 'Discontinued', review: 'Review due' }
export function Badge({ status, children }) {
  return (
    <span className={cls('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', BADGE[status] || BADGE.closed)}>
      {children || LABEL[status] || status}
    </span>
  )
}

export function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-navy-900/40 p-2 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cls('card my-4 w-full', wide ? 'max-w-4xl' : 'max-w-lg')}>
        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button className="btn-ghost px-2 py-1" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="max-h-[75vh] overflow-y-auto p-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-4 py-3">{footer}</footer>}
      </div>
    </div>
  )
}

export function Confirm({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onCancel, busy }) {
  return (
    <Modal open={open} title={title} onClose={onCancel}
      footer={<>
        <button className="btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-teal'} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </>}>
      <div className="text-sm text-slate-600">{message}</div>
    </Modal>
  )
}

export function Empty({ children }) {
  return <div className="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">{children}</div>
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="flex items-center gap-2 p-6 text-sm text-slate-400"><span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-500" />{label}</div>
}

export function ErrorBox({ error }) {
  if (!error) return null
  return <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{String(error)}</div>
}

export function Stat({ label, value, hint, tone = 'navy' }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cls('mt-1 text-3xl font-semibold', tone === 'teal' ? 'text-teal-600' : tone === 'red' ? 'text-red-600' : 'text-navy-800')}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  )
}

export function ProgressBar({ value }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-label={`${value}% towards target`}>
      <div className="h-full rounded-full bg-teal-500" style={{ width: `${value}%` }} />
    </div>
  )
}

export function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{children || '—'}</dd>
    </div>
  )
}
