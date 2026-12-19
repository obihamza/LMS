import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { RiskNote } from '../../student/components/RiskNote.jsx'
import { Avatar, Button, Load, PageHead, Panel, Stats, Status, Table } from '../../../components/ui/ui.jsx'
import { instructorApi } from '../instructorSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType, attendanceStatus, taskState } from '../../../utils/labels.js'
import { NotifyForm } from '../components/section/NotifyForm.jsx'

/** One student in one section, so a conversation with them can start from the facts. */
export function StudentRecordPage() {
  const { id, studentId } = useParams()
  const { courseLabel, t, name, num, pct, dateTime, ago, of } = useI18n()
  const query = useQuery(instructorApi, 'student', `${id}/students/${studentId}`)
  const [writing, setWriting] = useState(false)
  const states = { ...taskState(t), unpublished: [t('صُحح ولم يُنشر', 'Graded, unpublished'), 'info'] }
  const excuses = { pending: t('عذر ينتظر قرارك', 'Excuse awaiting you'), accepted: t('عذر مقبول', 'Excuse accepted'), rejected: t('عذر مرفوض', 'Excuse rejected') }
  return (
    <Load query={query}>
      {({ section, student, summary, assessments, attendance }) => (
        <>
          <p className="small"><Link to={`/app/sections/${section.id}/students`}>{name(section.course)}، {t('شعبة', 'Section')} {num(section.number)}</Link></p>
          <div className="record-head">
            <Avatar name={student.name} photo={student.photo} large />
            <PageHead title={student.name} text={student.student_number}><Button onClick={() => setWriting(true)}>{t('إشعار', 'Notify')}</Button><Button variant="primary" to={`/app/messages/${student.id}`}>{t('راسل', 'Message')}</Button></PageHead>
          </div>
          <div className="stack">
            <Stats items={[
              { label: t('العلامة الحالية', 'Current grade'), value: pct(summary.grade) }, { label: t('الحضور', 'Attendance'), value: pct(summary.attendance?.rate) },
              { label: t('الغيابات', 'Absences'), value: summary.attendance ? num(summary.attendance.absent) : '—', note: summary.attendance && t(`الحد ${num(summary.attendance.allowed)}`, `limit ${summary.attendance.allowed}`) }, { label: t('الدروس', 'Lessons'), value: pct(summary.progress) },
            ]} />
            {summary.risk.reasons.length > 0 && <RiskNote course={section.course} risk={summary.risk} />}
            <p className="muted small">{summary.last_contact ? t(`آخر رسالة منك ${ago(summary.last_contact)}.`, `You last wrote ${ago(summary.last_contact)}.`) : t('لم تراسله من قبل.', 'You have not written to this student yet.')}</p>
            <Panel title={t('الأعمال', 'Coursework')} flush>
              <Table rows={assessments} empty={t('لا أعمال منشورة', 'Nothing published')} columns={[
                { key: 'title', label: t('العمل', 'Assessment'), render: (a) => <><strong>{courseLabel(a.title)}</strong><br /><span className="muted small">{assessmentType(t)[a.type]} · {num(a.weight)}%</span></> }, { key: 'due', label: t('الموعد', 'Date'), render: (a) => dateTime(a.due_at) },
                { key: 'state', label: t('الحالة', 'Status'), render: (a) => <><Status value={states[a.state]} />{a.is_late && <div className="muted small">{t('متأخر', 'Late')}</div>}</> }, { key: 'score', label: t('العلامة', 'Score'), num: true, render: (a) => (a.score === null ? '—' : of(a.score, a.max_score)) },
                { key: 'go', label: '', render: (a) => a.submission_id && a.type !== 'exam' && <Button small to={`/app/grading/${a.submission_id}`}>{a.state === 'submitted' ? t('صحّح', 'Grade') : t('عرض', 'Open')}</Button> },
              ]} />
            </Panel>
            <Panel title={t('الغياب والتأخر', 'Absences and lateness')} flush>
              <Table rows={attendance} empty={t('حضر كل اللقاءات', 'Attended every meeting')} columns={[
                { key: 'at', label: t('اللقاء', 'Meeting'), render: (r) => <Link to={`/app/sessions/${r.session_id}`}>{dateTime(r.starts_at)}</Link> }, { key: 'topic', label: t('الموضوع', 'Topic') },
                { key: 'status', label: t('الحالة', 'Status'), render: (r) => <Status value={attendanceStatus(t)[r.status]} /> }, { key: 'excuse', label: t('العذر', 'Excuse'), render: (r) => r.excuse_text && <>{r.excuse_text}{r.excuse_status && <div className="muted small">{excuses[r.excuse_status]}</div>}</> },
              ]} />
            </Panel>
          </div>
          {writing && <NotifyForm section={section} students={[student]} onClose={() => setWriting(false)} onDone={() => setWriting(false)} />}
        </>
      )}
    </Load>
  )
}
