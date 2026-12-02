// PDF reports (A4, jsPDF). Each function returns a jsPDF document; call .save(name)
// to download or open .output('bloburl') in a new tab to print from the browser.
// Only data already loaded for this child (and therefore allowed by RLS) is used.
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { REPORT_LOGO } from './reportLogo'
import { METHODS, age, formatDate, formatValue, goalProgress, GOAL_STATUS } from './utils'

const NAVY = [21, 39, 71]
const TEAL = [19, 128, 116]
const GREY = [100, 116, 139]
const M = 15 // margin mm

// Contact details printed in the header of every report (HQ + Miri branch).
export const REPORT_CONTACT = [
  '1st Floor, Sublot 15-16, Phase 3, Sublot 6747, Block 25 Muara Tuang Land District, 94300 Kota Samarahan, Sarawak',
  'Tel: 011-2399 7930 (HQ)  ·  017-997 9381 (Miri – SUREABLE Branch)',
  'Email: letzplaytherapy@gmail.com (HQ)  ·  persatuansureable@gmail.com (Miri Branch)',
  'Web: www.letzplaytherapy.com  ·  www.sureablecare.org',
]
const HEAD = 34 // header band height (mm)

function start(app, child, title, period) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const org = app.maps.org[child.organisation_id] || {}
  const W = doc.internal.pageSize.getWidth()
  // Header band
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, HEAD, 'F')
  // Logo on a white badge (left)
  const LW = 28, LH = LW * 260 / 310
  doc.setFillColor(255, 255, 255); doc.roundedRect(M - 2, (HEAD - LH) / 2 - 1.5, LW + 4, LH + 3, 2, 2, 'F')
  doc.addImage(REPORT_LOGO, 'JPEG', M, (HEAD - LH) / 2, LW, LH)
  const X = M + LW + 6
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14)
  doc.text(org.name || 'Organisation', X, 10)
  doc.setFontSize(8); doc.text('GROW RECORD', W - M, 10, { align: 'right' })
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7)
  let y = 15.5
  for (const line of REPORT_CONTACT) {
    for (const part of doc.splitTextToSize(line, W - M - X)) { doc.text(part, X, y); y += 3.6 }
  }
  // Title
  doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(15)
  doc.text(title, M, HEAD + 10)
  if (period) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GREY); doc.text(`Reporting period: ${period}`, M, HEAD + 16) }
  // Child details
  autoTable(doc, {
    startY: period ? HEAD + 20 : HEAD + 15, theme: 'plain', margin: { left: M, right: M },
    styles: { fontSize: 9, cellPadding: 1.2, textColor: 40 },
    columnStyles: { 0: { fontStyle: 'bold', textColor: GREY, cellWidth: 32 }, 2: { fontStyle: 'bold', textColor: GREY, cellWidth: 32 } },
    body: [
      ['Child', child.full_name, 'Child ID', child.child_code],
      ['Date of birth', `${formatDate(child.date_of_birth)} (${age(child.date_of_birth)})`, 'Gender', child.gender === 'male' ? 'Male' : 'Female'],
      ['Parent/guardian', child.guardian_name + (child.guardian_relationship ? ` (${child.guardian_relationship})` : ''), 'Programme', app.programmeName(child.programme_id)],
      ['Organisation', `${org.name || '—'} – ${app.branchName(child.branch_id)}`, 'Assigned staff', app.staffName(child.assigned_staff_id)],
    ],
  })
  doc.setDrawColor(...TEAL); doc.setLineWidth(0.6); doc.line(M, doc.lastAutoTable.finalY + 2, W - M, doc.lastAutoTable.finalY + 2)
  doc.y = doc.lastAutoTable.finalY + 8
  return doc
}

function ensure(doc, h) {
  if (doc.y + h > doc.internal.pageSize.getHeight() - 20) { doc.addPage(); doc.y = 20 }
}

function heading(doc, text) {
  ensure(doc, 14)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...NAVY)
  doc.text(text, M, doc.y); doc.y += 5
}

function para(doc, label, text) {
  const W = doc.internal.pageSize.getWidth() - 2 * M
  doc.setFontSize(9)
  const lines = doc.splitTextToSize(text || '—', W)
  ensure(doc, 6 + Math.min(lines.length, 3) * 4.2)
  if (label) { doc.setFont('helvetica', 'bold'); doc.setTextColor(...GREY); doc.text(label.toUpperCase(), M, doc.y); doc.y += 4.2 }
  doc.setFont('helvetica', 'normal'); doc.setTextColor(40)
  for (const l of lines) { ensure(doc, 4.2); doc.text(l, M, doc.y); doc.y += 4.2 }
  doc.y += 2.5
}

function table(doc, head, body, opts = {}) {
  ensure(doc, 16)
  autoTable(doc, {
    startY: doc.y, head: [head], body, margin: { left: M, right: M, top: 20, bottom: 20 },
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: 40, lineColor: [226, 232, 240], lineWidth: 0.1 },
    headStyles: { fillColor: [238, 242, 248], textColor: NAVY, fontStyle: 'bold' }, ...opts,
  })
  doc.y = doc.lastAutoTable.finalY + 6
}

function signatures(doc, app, preparedById) {
  ensure(doc, 38)
  const p = app.maps.staff[preparedById] || {}
  const W = doc.internal.pageSize.getWidth()
  const colW = (W - 2 * M - 10) / 2
  doc.y += 6
  const blocks = [
    ['Prepared by', p.full_name || '', [p.job_title, p.registration_no && `Reg. no. ${p.registration_no}`].filter(Boolean).join(' · ')],
    ['Reviewed / acknowledged by', '', 'Name & designation'],
  ]
  blocks.forEach(([label, name, sub], i) => {
    const x = M + i * (colW + 10)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GREY); doc.text(label.toUpperCase(), x, doc.y)
    doc.setDrawColor(150); doc.setLineWidth(0.2); doc.line(x, doc.y + 14, x + colW, doc.y + 14)
    doc.setFont('helvetica', 'normal'); doc.setTextColor(40); doc.setFontSize(9)
    doc.text(name || ' ', x, doc.y + 19); doc.setFontSize(8); doc.setTextColor(...GREY); doc.text(sub || ' ', x, doc.y + 23)
    doc.text('Date: ____________________', x, doc.y + 28)
  })
  doc.y += 32
}

function finish(doc, draft) {
  const n = doc.getNumberOfPages()
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const stamp = new Date().toLocaleString('en-GB')
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    if (draft) {
      doc.setTextColor(220, 150, 40); doc.setFont('helvetica', 'bold'); doc.setFontSize(9)
      doc.text('DRAFT – NOT A FINALISED CLINICAL RECORD', W / 2, HEAD + 4, { align: 'center' })
    }
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.2); doc.line(M, H - 13, W - M, H - 13)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY)
    doc.text('CONFIDENTIAL – for authorised use only', M, H - 8)
    doc.text(`Generated ${stamp} · v${__BUILD__.split(' ')[0]}`, W / 2, H - 8, { align: 'center' })
    doc.text(`Page ${i} of ${n}`, W - M, H - 8, { align: 'right' })
  }
  return doc
}

const statusLine = (app, r) => r.status === 'draft' ? 'Status: DRAFT' : `Status: Finalised ${r.finalised_at ? new Date(r.finalised_at).toLocaleDateString('en-GB') : ''} by ${app.staffName(r.finalised_by)}`

export function assessmentReport(app, child, a, previous = []) {
  const doc = start(app, child, `Assessment Report – ${a.domain}`)
  para(doc, null, `Assessment date: ${formatDate(a.assessment_date)}   ·   Assessor: ${app.staffName(a.assessor_id)}   ·   Tool/method: ${a.tool_used || '—'}${a.score != null ? `   ·   Score: ${a.score}` : ''}`)
  para(doc, null, statusLine(app, a))
  heading(doc, 'Strengths'); para(doc, null, a.strengths)
  heading(doc, 'Needs'); para(doc, null, a.needs)
  heading(doc, 'Findings'); para(doc, null, a.findings)
  heading(doc, 'Recommendations'); para(doc, null, a.recommendations)
  if (previous.length) {
    heading(doc, 'Reassessment history')
    table(doc, ['Date', 'Score', 'Findings'], [a, ...previous].map((p) => [formatDate(p.assessment_date), p.score ?? '—', p.findings || '—']), { columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 18 } } })
  }
  signatures(doc, app, a.assessor_id)
  return finish(doc, a.status === 'draft')
}

export function soapReport(app, child, notes, { title = 'Clinical SOAP Records', period } = {}) {
  const doc = start(app, child, title, period)
  if (!notes.length) para(doc, null, 'No SOAP notes in this period.')
  notes.forEach((n, i) => {
    if (i > 0) { ensure(doc, 30); doc.setDrawColor(226, 232, 240); doc.line(M, doc.y - 2, doc.internal.pageSize.getWidth() - M, doc.y - 2); doc.y += 3 }
    heading(doc, `Session ${formatDate(n.session_date)}${n.status === 'draft' ? '  (DRAFT)' : ''}`)
    para(doc, null, `Therapist: ${app.staffName(n.therapist_id)}   ·   Programme: ${app.programmeName(n.programme_id)}   ·   ${statusLine(app, n)}`)
    para(doc, 'Subjective', n.subjective)
    para(doc, 'Objective', n.objective)
    para(doc, 'Assessment', n.assessment)
    para(doc, 'Plan', n.plan)
    if (n.session_notes) para(doc, 'Session notes', n.session_notes)
  })
  signatures(doc, app, notes[0]?.therapist_id || child.assigned_staff_id)
  return finish(doc, notes.some((n) => n.status === 'draft'))
}

function goalRows(goals) {
  return goals.map((g) => [
    `${g.title}\n${g.domain} · ${g.goal_type === 'short_term' ? 'Short-term objective' : 'Long-term goal'}`,
    METHODS[g.measurement_method].replace(/ \(.*\)/, ''), formatValue(g, g.baseline), formatValue(g, g.target),
    formatValue(g, g.current_value), `${goalProgress(g)}%`, GOAL_STATUS[g.status],
  ])
}
const GOAL_HEAD = ['Goal', 'Measure', 'Baseline', 'Target', 'Current', 'Progress', 'Status']

export function iepReport(app, child, iep, goals) {
  const doc = start(app, child, `Individualised Education Plan – ${iep.title}`, `${formatDate(iep.start_date)} – ${formatDate(iep.review_date)} (review)`)
  para(doc, null, statusLine(app, iep) + (iep.status === 'closed' ? ' · CLOSED' : ''))
  heading(doc, 'Present Level of Performance'); para(doc, null, iep.present_level)
  heading(doc, 'Strengths'); para(doc, null, iep.strengths)
  heading(doc, 'Needs'); para(doc, null, iep.needs)
  heading(doc, 'Long-term goals'); para(doc, null, iep.long_term_goals)
  heading(doc, 'Short-term objectives & progress')
  if (goals.length) table(doc, GOAL_HEAD, goalRows(goals), { columnStyles: { 0: { cellWidth: 60 } } }); else para(doc, null, 'No measurable objectives linked.')
  heading(doc, 'Teaching strategies'); para(doc, null, iep.teaching_strategies)
  if (iep.progress_summary) { heading(doc, 'Progress summary'); para(doc, null, iep.progress_summary) }
  signatures(doc, app, iep.created_by)
  return finish(doc, iep.status === 'draft')
}

export function progressReport(app, child, data, { from, to, recommendations }) {
  const inP = (d) => (!from || d >= from) && (!to || d <= to)
  const doc = start(app, child, 'Overall Progress Report', `${formatDate(from)} – ${formatDate(to)}`)
  const notes = data.notes.filter((n) => n.status === 'final' && inP(n.session_date))
  const asm = data.assessments.filter((a) => a.status === 'final' && inP(a.assessment_date))
  heading(doc, 'Summary')
  para(doc, null, `Finalised sessions in period: ${notes.length}   ·   Assessments: ${asm.length}   ·   Goals: ${data.goals.length} (${data.goals.filter((g) => g.status === 'achieved').length} achieved)`)
  heading(doc, 'Goals & progress')
  if (data.goals.length) table(doc, GOAL_HEAD, goalRows(data.goals), { columnStyles: { 0: { cellWidth: 60 } } }); else para(doc, null, 'No goals recorded.')
  const ups = data.updates.filter((u) => inP(u.update_date))
  if (ups.length) {
    const gmap = Object.fromEntries(data.goals.map((g) => [g.id, g]))
    heading(doc, 'Progress entries in period')
    table(doc, ['Date', 'Goal', 'Value', 'Evidence'], ups.map((u) => [formatDate(u.update_date), gmap[u.goal_id]?.title || '', gmap[u.goal_id] ? formatValue(gmap[u.goal_id], u.value) : u.value, u.evidence || '']), { columnStyles: { 0: { cellWidth: 24 } } })
  }
  if (asm.length) {
    heading(doc, 'Assessments in period')
    table(doc, ['Date', 'Domain', 'Score', 'Findings'], asm.map((a) => [formatDate(a.assessment_date), a.domain, a.score ?? '—', a.findings || '']), { columnStyles: { 0: { cellWidth: 24 }, 2: { cellWidth: 14 } } })
  }
  heading(doc, 'Recommendations')
  para(doc, null, recommendations || asm[0]?.recommendations || notes[0]?.plan || '—')
  signatures(doc, app, child.assigned_staff_id)
  return finish(doc, false)
}
