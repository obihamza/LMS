import { DashboardMetrics } from '../../../components/ui/DashboardMetrics.jsx'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Button, Field, Load, Modal, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { useI18n } from '../../../utils/i18n.js'
import { courseStatus } from '../../../utils/labels.js'
import { instructorApi } from '../instructorSlice.js'

function CourseReview({ course, mayDecide, close, refresh }) {
  const { t, name, num } = useI18n()
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [decide, busy] = useAction(instructorApi, 'decideCourse')
  const submit = async (event) => {
    event.preventDefault()
    if (!decision || busy) return
    const body = decision === 'draft' ? { status: decision, note: note.trim() } : { status: decision }
    const result = await decide({ id: course.id, body })
    if (result.ok || [403, 422].includes(result.status)) {
      close()
      refresh()
    }
  }

  return (
    <Modal title={name(course)} onClose={close}>
      <form className="department-review" onSubmit={submit}>
        <div className="row">
          <strong className="code">{course.code}</strong>
          <span>{course.creator?.name}</span>
          <span>{num(course.credit_hours)} {t('ساعات معتمدة', 'credits')}</span>
          <Status value={courseStatus(t)[course.status]} />
        </div>
        <p dir="auto">{t(course.description, course.description_en || course.description)}</p>
        {mayDecide && (
          <Field label={t('قرار المراجعة', 'Review decision')} value={decision} required onChange={(e) => setDecision(e.target.value)}>
            <option value="">{t('اختر القرار', 'Choose a decision')}</option>
            <option value="published">{t('الموافقة والنشر في الدليل', 'Approve and publish in the catalog')}</option>
            <option value="draft">{t('إعادة للتعديل', 'Return for revision')}</option>
          </Field>
        )}
        {decision === 'draft' && <Field as="textarea" rows={3} label={t('التعديلات المطلوبة', 'Requested changes')} required maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
        <div className="modal-foot">
          <Button onClick={close}>{t('إغلاق', 'Close')}</Button>
          {decision && <Button variant="primary" type="submit" busy={busy} disabled={decision === 'draft' && !note.trim()}>
            {decision === 'draft' ? t('إرسال الملاحظات', 'Send feedback') : t('موافقة ونشر', 'Approve and publish')}
          </Button>}
        </div>
      </form>
    </Modal>
  )
}

function DepartmentReport({ data, refresh }) {
  const { t, name, num } = useI18n()
  const actor = useSelector((state) => state.auth.user)
  const { courses, instructors, sections, term, department } = data
  const [selected, select] = useState(null)
  const [pendingOnly, filter] = useState(false)
  const mayDecide = (course) => course.status === 'pending' && course.created_by !== actor.id
  const pending = courses.filter(mayDecide)
  const sum = (rows, field) => num(rows.reduce((total, row) => total + row[field], 0))
  const capacity = sections.reduce((total, s) => total + s.capacity, 0)
  const enrolled = sections.reduce((total, s) => total + s.enrollments_count, 0)
  const published = courses.filter((course) => course.status === 'published').length
  const staff = instructors.map((person) => ({ ...person, teaching: sections.filter((s) => s.instructor_id === person.id) }))
  const codes = new Map(courses.map((course) => [course.id, course.code]))
  return (
    <>
      <PageHead title={name(department)} text={[t('رئاسة القسم', 'Department Head'), term && name(term)].filter(Boolean).join(' · ')} />
      <DashboardMetrics counts={[
        [t('بانتظار مراجعتك', 'To review'), pending.length],
        [t('المدرّسون', 'Instructors'), staff.length],
        [t('الشعب', 'Sections'), sections.length],
        [t('التسجيلات', 'Enrollments'), enrolled],
      ]} rates={[
        [t('إشغال المقاعد', 'Seats filled'), capacity ? enrolled * 100 / capacity : null],
        [t('مساقات منشورة', 'Published courses'), courses.length ? published * 100 / courses.length : null],
      ]} />
      <Panel flush title={t('مساقات القسم', 'Department courses')} action={
        <Button small aria-pressed={pendingOnly} onClick={() => filter(!pendingOnly)}>
          {pendingOnly ? t('كل المساقات', 'All courses') : t('بانتظار مراجعتك', 'Awaiting your review')}
        </Button>
      }>
        <Table rows={pendingOnly ? pending : courses} empty={t('لا توجد مقترحات للمراجعة', 'No proposals to review')} columns={[
          { key: 'code', label: t('الرمز', 'Code'), render: (c) => <span className="code">{c.code}</span> },
          { key: 'name', label: t('المساق', 'Course'), render: name },
          { key: 'author', label: t('المؤلف', 'Author'), render: (c) => c.creator?.name ?? '—' },
          { key: 'status', label: t('الحالة', 'Status'), render: (c) => <Status value={courseStatus(t)[c.status]} /> },
          { key: 'view', label: '', render: (c) => <Button small variant={mayDecide(c) ? 'primary' : undefined} onClick={() => select(c)}>{mayDecide(c) ? t('مراجعة', 'Review') : t('التفاصيل', 'Details')}</Button> },
        ]} />
      </Panel>
      <Panel flush title={t('العبء التدريسي لهذا الفصل', 'Teaching load this term')}>
        <Table rows={staff} columns={[
          { key: 'name', label: t('المدرّس', 'Instructor'), render: (p) => p.name },
          { key: 'sections', label: t('المساق والشعبة', 'Course and section'), render: (p) => p.teaching.map((s) => codes.get(s.course_id) + ' · ' + num(s.number)).join(', ') || '—' },
          { key: 'students', label: t('التسجيلات / السعة', 'Enrollments / capacity'), render: (p) => <bdi>{sum(p.teaching, 'enrollments_count')} / {sum(p.teaching, 'capacity')}</bdi> },
          { key: 'lessons', label: t('الدروس', 'Lessons'), num: true, render: (p) => sum(p.teaching, 'lessons_count') },
        ]} />
      </Panel>
      {selected && <CourseReview course={selected} mayDecide={mayDecide(selected)} close={() => select(null)} refresh={refresh} />}
    </>
  )
}

export function DepartmentPage() {
  const query = useQuery(instructorApi, 'department')
  return <Load query={query.error ? { ...query, data: null } : query}>{(data) => <DepartmentReport data={data} refresh={query.reload} />}</Load>
}
