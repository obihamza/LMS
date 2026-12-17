import { useState } from 'react'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { Split } from '../../../components/ui/charts.jsx'
import { Button, Empty, Field, Load, Modal, Note, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { studentApi } from '../studentSlice.js'
import { toFormData } from '../../../services/api.js'
import { useI18n } from '../../../utils/i18n.js'
import { attendanceStatus } from '../../../utils/labels.js'

const attendanceParts = (t, s) => [
  { label: t('حاضر', 'Present'), value: s.present, color: 'var(--chart-1)' }, { label: t('متأخر', 'Late'), value: s.late, color: 'var(--chart-2)' },
  { label: t('بعذر', 'Excused'), value: s.excused, color: 'var(--chart-3)' }, { label: t('غائب', 'Absent'), value: s.absent, color: 'var(--chart-4)' },
]

function ExcuseForm({ record, onClose, onDone }) {
  const { t, dateTime } = useI18n()
  const form = useForm({ excuse_text: '' })
  const [file, setFile] = useState(null)
  const [send, busy] = useAction(studentApi, 'excuse')
  const submit = async (e) => {
    e.preventDefault()
    const r = await send({ id: record.id, body: toFormData({ ...form.values, file }) })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal title={t('تقديم عذر غياب', 'Submit an absence excuse')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted">{dateTime(record.starts_at)}</p>
        <Field label={t('سبب الغياب', 'Reason')} as="textarea" required minLength={5} maxLength={1000} {...form.bind('excuse_text')} />
        <Field label={t('وثيقة داعمة (اختياري)', 'Supporting document (optional)')} hint={t('PDF أو صورة حتى 5 ميجابايت. يراها مدرّس المساق فقط.', 'PDF or image up to 5 MB. Only your instructor sees it.')} type="file" accept=".pdf,.png,.jpg,.jpeg" error={form.errors.file} onChange={(e) => setFile(e.target.files[0])} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('إرسال العذر', 'Send excuse')}</Button></div>
      </form>
    </Modal>
  )
}

export function AttendancePage() {
  const { t, name, num, pct, dateTime } = useI18n()
  const query = useQuery(studentApi, 'attendance')
  const [excusing, setExcusing] = useState(null)
  const states = attendanceStatus(t)
  const decisions = { pending: t('العذر قيد المراجعة', 'Excuse under review'), accepted: t('قُبل العذر', 'Excuse accepted'), rejected: t('رُفض العذر', 'Excuse rejected') }
  return (
    <>
      <PageHead title={t('الحضور', 'Attendance')} text={t('لكل مساق حد غياب خاص به، محسوب من لقاءاته المخططة.', 'Each course has its own absence limit, measured against its planned meetings.')} />
      <Load query={query}>
        {({ courses }) => courses.length === 0 ? <Panel><Empty title={t('لا مساقات في هذا الفصل', 'No courses this term')} /></Panel> : (
          <div className="grid cols-2">
            {courses.map((c) => (
              <Panel key={c.section_id} title={name(c.course)} action={c.summary && <strong className="num">{pct(c.summary.rate)}</strong>}>
                {!c.summary ? <Empty title={t('لم يُسجل حضور بعد', 'No attendance recorded yet')} /> : (
                  <div className="stack">
                    <Split parts={attendanceParts(t, c.summary)} />
                    {c.summary.remaining <= 1 ? <Note tone="warn">{c.summary.absent > c.summary.allowed ? t(`تجاوزت الحد: غيابك ${num(c.summary.absent)} والمسموح ${num(c.summary.allowed)}. راجع مدرّس المساق.`, `Over the limit: ${c.summary.absent} absences, ${c.summary.allowed} allowed. Speak with your instructor.`) : t(`باقي لك ${num(c.summary.remaining)} من ${num(c.summary.allowed)} غيابات مسموحة.`, `${c.summary.remaining} of ${c.summary.allowed} allowed absences left.`)}</Note> : <p className="muted">{t(`غبت ${num(c.summary.absent)} من أصل ${num(c.summary.allowed)} غيابات مسموحة. حد المساق ${num(c.course.absence_limit)}%.`, `${c.summary.absent} of ${c.summary.allowed} allowed absences used. The course limit is ${c.course.absence_limit}%.`)}</p>}
                    <details className="data">
                      <summary>{t(`سجل اللقاءات (${num(c.records.length)})`, `Meeting record (${c.records.length})`)}</summary>
                      <Table caption={name(c.course)} rows={c.records} columns={[
                        { key: 'at', label: t('اللقاء', 'Meeting'), render: (r) => dateTime(r.starts_at) }, { key: 'topic', label: t('الموضوع', 'Topic') }, { key: 'status', label: t('الحالة', 'Status'), render: (r) => <Status value={states[r.status]} /> },
                        { key: 'excuse', label: t('العذر', 'Excuse'), render: (r) => r.excuse_status && r.excuse_status !== 'rejected' ? decisions[r.excuse_status] : r.status === 'absent' ? <span className="row">{r.excuse_status && decisions[r.excuse_status]}<Button small onClick={() => setExcusing(r)}>{t('قدّم عذراً', 'Submit excuse')}</Button></span> : '' },
                      ]} />
                    </details>
                  </div>
                )}
              </Panel>
            ))}
          </div>
        )}
      </Load>
      {excusing && <ExcuseForm record={excusing} onClose={() => setExcusing(null)} onDone={() => { setExcusing(null); query.reload() }} />}
    </>
  )
}
