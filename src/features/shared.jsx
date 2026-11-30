import { useState } from 'react'
import { Confirm } from '../components/ui'
import { DOMAINS } from '../lib/utils'

// Footer for clinical record forms: draft vs finalised, with confirmation before finalising.
export function DraftFinalFooter({ onCancel, onSave, busy, recordLabel = 'record' }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <button type="button" className="btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
      <button type="button" className="btn-outline" onClick={() => onSave('draft')} disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>
      <button type="button" className="btn-teal" onClick={() => setConfirm(true)} disabled={busy}>Finalise…</button>
      <Confirm open={confirm} title={`Finalise ${recordLabel}?`} confirmLabel="Yes, finalise" busy={busy}
        message={<>
          <p>Once finalised, this {recordLabel} is <strong>locked</strong> and cannot be edited or deleted. It will be stamped with your name and the current time.</p>
          <p className="mt-2">Check the content carefully before continuing.</p>
        </>}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => { const ok = await onSave('final'); if (ok !== false) setConfirm(false) }} />
    </>
  )
}

export function useForm(initial) {
  const [f, setF] = useState(initial)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))
  return [f, setF, set]
}

export const blankToNull = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === '' ? null : v]))

export function FinalStamp({ rec, staffName }) {
  if (rec.status !== 'final' && rec.status !== 'closed') return <span className="text-xs text-amber-700">Draft – not yet finalised</span>
  return <span className="text-xs text-slate-500">Finalised {rec.finalised_at ? new Date(rec.finalised_at).toLocaleString('en-GB') : ''} by {staffName(rec.finalised_by)}</span>
}

export const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k] === '' || obj[k] === undefined ? null : obj[k]]))

export function DomainInput({ value, onChange }) {
  return (
    <>
      <input className="input" list="domain-list" required value={value || ''} onChange={onChange} placeholder="e.g. Fine Motor" />
      <datalist id="domain-list">{DOMAINS.map((d) => <option key={d} value={d} />)}</datalist>
    </>
  )
}
