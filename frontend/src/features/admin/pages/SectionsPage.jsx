import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { Button, Field, Load, Modal, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { catalogApi } from '../../courses/catalogSlice.js'
import { useI18n } from '../../../utils/i18n.js'

function SectionForm({ section, termId, structure, onClose, onDone }) {
  const { t, name } = useI18n()
  const catalog = useQuery(catalogApi, 'list')
  const form = useForm({ course_id: '', academic_term_id: termId, instructor_id: '', number: 1, capacity: 40, status: 'open', ...section })
  const [save, busy] = useAction(adminApi, section ? 'updateSection' : 'addSection')
  const fixed = Boolean(section?.enrolled_count)
  const submit = async (e) => {
    e.preventDefault()
    const r = await save({ id: section?.id, body: form.values })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal title={section ? t('تعديل الشعبة', 'Edit section') : t('شعبة جديدة', 'New section')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label={t('المساق', 'Course')} required disabled={fixed} hint={fixed && t('لا يتغير بعد تسجيل طلبة.', 'Fixed once students enrol.')} {...form.bind('course_id')}><option value="">{t('اختر المساق', 'Choose a course')}</option>{catalog.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.code} {name(c)}</option>)}</Field>
          <Field label={t('الفصل', 'Term')} required disabled={fixed} {...form.bind('academic_term_id')}>{structure.terms.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}</Field>
          <Field label={t('المدرّس', 'Instructor')} required {...form.bind('instructor_id')}><option value="">{t('اختر المدرّس', 'Choose an instructor')}</option>{structure.instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Field>
          <Field label={t('رقم الشعبة', 'Section number')} type="number" min="1" max="99" required {...form.bind('number')} /><Field label={t('السعة', 'Capacity')} type="number" min="1" max="500" required {...form.bind('capacity')} />
          <Field label={t('الحالة', 'Status')} {...form.bind('status')}><option value="open">{t('مفتوحة', 'Open')}</option><option value="closed">{t('مغلقة', 'Closed')}</option></Field>
        </div>
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}

export function SectionsPage() {
  const { t, name, num, of } = useI18n()
  const [term, setTerm] = useState('')
  const query = useQuery(adminApi, 'sections', { term })
  const structure = useQuery(adminApi, 'structure')
  const [editing, setEditing] = useState(null)
  return (
    <>
      <PageHead title={t('الشعب والتسجيل', 'Sections and enrolment')}><Button variant="primary" disabled={!structure.data} onClick={() => setEditing({})}>{t('شعبة جديدة', 'New section')}</Button></PageHead>
      <Load query={query}>
        {({ sections, term_id: termId }) => (
          <>
            <div className="filters"><select className="input" aria-label={t('الفصل', 'Term')} value={termId ?? ''} onChange={(e) => setTerm(e.target.value)}>{structure.data?.terms.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}</select></div>
            <Panel flush><Table rows={sections} empty={t('لا شعب في هذا الفصل', 'No sections this term')} columns={[
              { key: 'code', label: t('الرمز', 'Code'), render: (s) => <span className="code">{s.course.code}</span> }, { key: 'course', label: t('المساق', 'Course'), render: (s) => <Link to={`/app/sections/${s.id}`}>{name(s.course)}</Link> }, { key: 'number', label: t('الشعبة', 'Section'), num: true, render: (s) => num(s.number) }, { key: 'instructor', label: t('المدرّس', 'Instructor'), render: (s) => name(s.instructor) },
              { key: 'seats', label: t('المقاعد', 'Seats'), num: true, render: (s) => of(s.enrolled_count, s.capacity) }, { key: 'status', label: t('الحالة', 'Status'), render: (s) => <Status value={s.status === 'open' ? [t('مفتوحة', 'Open'), 'ok'] : [t('مغلقة', 'Closed'), 'idle']} /> },
              { key: 'edit', label: '', render: (s) => <div className="row" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}><Button small to={`/app/sections/${s.id}`}>{t('الطلبة', 'Students')}</Button><Button small disabled={!structure.data} onClick={() => setEditing({ section: s })}>{t('تعديل', 'Edit')}</Button></div> },
            ]} /></Panel>
            {editing && <SectionForm section={editing.section} termId={termId} structure={structure.data} onClose={() => setEditing(null)} onDone={() => { setEditing(null); query.reload() }} />}
          </>
        )}
      </Load>
    </>
  )
}
