import { useState } from 'react'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { facultyColor } from '../../../utils/courseMedia.js'
import { Button, Check, Confirm, Empty, Field, Load, Modal, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'

/** A faculty, or a department inside one when `faculties` is given. */
function UnitForm({ unit, facultyId, faculties, onClose, onDone }) {
  const { t, name } = useI18n()
  const isNew = !unit
  const form = useForm({ code: '', name: '', name_en: '', ...(faculties && { faculty_id: facultyId ?? '', degree_hours: '' }), ...unit })
  const [save, busy] = useAction(adminApi, `${isNew ? 'add' : 'update'}${faculties ? 'Department' : 'Faculty'}`)
  const submit = async (e) => {
    e.preventDefault()
    const { code, name: ar, name_en, faculty_id, degree_hours } = form.values
    const r = await save({ id: unit?.id, body: { code, name: ar, name_en, ...(faculties && { faculty_id, degree_hours: degree_hours || null }) } })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  const title = faculties ? (isNew ? t('قسم جديد', 'New department') : t('تعديل القسم', 'Edit department')) : isNew ? t('كلية جديدة', 'New faculty') : t('تعديل الكلية', 'Edit faculty')
  return (
    <Modal title={title} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label={t('الاسم بالعربية', 'Arabic name')} required maxLength={150} {...form.bind('name')} /><Field label={t('الاسم بالإنجليزية', 'English name')} dir="ltr" required maxLength={150} {...form.bind('name_en')} />
          <Field label={t('الرمز', 'Code')} dir="ltr" required maxLength={12} {...form.bind('code')} />
          {faculties && <><Field label={t('الكلية', 'Faculty')} required {...form.bind('faculty_id')}><option value="">{t('اختر الكلية', 'Choose a faculty')}</option>{faculties.map((f) => <option key={f.id} value={f.id}>{name(f)}</option>)}</Field>
            <Field label={t('ساعات الخطة الدراسية', 'Degree credit hours')} type="number" min="30" max="260" {...form.bind('degree_hours')} /></>}
        </div>
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}

function TermForm({ term, onClose, onDone }) {
  const { t } = useI18n()
  const form = useForm({ name: '', name_en: '', is_current: false, enrollment_open: false, ...term, starts_on: term?.starts_on?.slice(0, 10) ?? '', ends_on: term?.ends_on?.slice(0, 10) ?? '' })
  const [save, busy] = useAction(adminApi, term ? 'updateTerm' : 'addTerm')
  const submit = async (e) => {
    e.preventDefault()
    const r = await save({ id: term?.id, body: form.values })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal title={term ? t('تعديل الفصل', 'Edit term') : t('فصل جديد', 'New term')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label={t('الاسم بالعربية', 'Arabic name')} required {...form.bind('name')} /><Field label={t('الاسم بالإنجليزية', 'English name')} dir="ltr" required {...form.bind('name_en')} />
          <Field label={t('البداية', 'Starts')} type="date" required {...form.bind('starts_on')} /><Field label={t('النهاية', 'Ends')} type="date" required {...form.bind('ends_on')} />
        </div>
        <Check label={t('الفصل الحالي (يحل محل الفصل الحالي الآن)', 'Current term (replaces the one now)')} checked={form.values.is_current} onChange={form.bind('is_current').onChange} />
        <Check label={t('التسجيل والانسحاب مفتوحان للطلبة', 'Enrolment and withdrawal open to students')} checked={form.values.enrollment_open} onChange={form.bind('enrollment_open').onChange} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}

export function StructurePage() {
  const { t, name, num, fullDate } = useI18n()
  const query = useQuery(adminApi, 'structure')
  const [open, setOpen] = useState(null)
  const [removeFaculty, removingFaculty] = useAction(adminApi, 'deleteFaculty')
  const [removeDepartment, removingDepartment] = useAction(adminApi, 'deleteDepartment')
  const done = () => {
    setOpen(null)
    query.reload()
  }
  return (
    <>
      <PageHead title={t('الكليات والفصول', 'Faculties and terms')}><Button onClick={() => setOpen({ kind: 'term' })}>{t('فصل جديد', 'New term')}</Button><Button variant="primary" onClick={() => setOpen({ kind: 'faculty' })}>{t('كلية جديدة', 'New faculty')}</Button></PageHead>
      <Load query={query}>
        {({ faculties, terms }) => (
          <div className="stack">
            <div className="grid cols-2">
              {faculties.map((f) => (
                <Panel key={f.id} title={name(f)} flush action={<div className="row"><Button small onClick={() => setOpen({ kind: 'department', facultyId: f.id })}>{t('إضافة قسم', 'Add department')}</Button><Button small onClick={() => setOpen({ kind: 'faculty', unit: f })}>{t('تعديل', 'Edit')}</Button>{f.departments.length === 0 && <Button small variant="danger" onClick={() => setOpen({ kind: 'remove', unit: f, run: removeFaculty })}>{t('حذف', 'Delete')}</Button>}</div>}>
                  {f.departments.length ? <ul className="list">{f.departments.map((d) => (
                    <li key={d.id}>
                      <span className="code unit-code" style={facultyColor(d.code)}>{d.code}</span>
                      <div className="grow"><strong>{name(d)}</strong><p className="meta">{t(`المساقات: ${num(d.courses_count)} · الطلبة: ${num(d.students_count)} · ساعات الخطة: ${num(d.degree_hours)}`, `${d.courses_count} courses · ${d.students_count} students · ${num(d.degree_hours)} degree hours`)}</p></div>
                      <div className="row"><Button small onClick={() => setOpen({ kind: 'department', unit: d })}>{t('تعديل', 'Edit')}</Button>{!d.courses_count && !d.students_count && <Button small variant="danger" onClick={() => setOpen({ kind: 'remove', unit: d, run: removeDepartment })}>{t('حذف', 'Delete')}</Button>}</div>
                    </li>
                  ))}</ul> : <Empty title={t('لا أقسام في هذه الكلية', 'No departments')} />}
                </Panel>
              ))}
            </div>
            <Panel title={t('الفصول الدراسية', 'Terms')} flush>
              <Table rows={terms} columns={[
                { key: 'name', label: t('الفصل', 'Term'), render: (x) => <strong>{name(x)}</strong> }, { key: 'dates', label: t('المدة', 'Dates'), render: (x) => `${fullDate(x.starts_on)} – ${fullDate(x.ends_on)}` }, { key: 'sections_count', label: t('الشعب', 'Sections'), num: true, render: (x) => num(x.sections_count) },
                { key: 'state', label: t('الحالة', 'Status'), render: (x) => (x.is_current ? <Status value={[x.enrollment_open ? t('الحالي، التسجيل مفتوح', 'Current, enrolment open') : t('الحالي، التسجيل مغلق', 'Current, enrolment closed'), 'ok']} /> : <Status value={[t('غير حالي', 'Not current'), 'idle']} />) }, { key: 'edit', label: '', render: (x) => <Button small onClick={() => setOpen({ kind: 'term', term: x })}>{t('تعديل', 'Edit')}</Button> },
              ]} />
            </Panel>
            {open?.kind === 'faculty' && <UnitForm unit={open.unit} onClose={() => setOpen(null)} onDone={done} />}
            {open?.kind === 'department' && <UnitForm unit={open.unit} facultyId={open.facultyId} faculties={faculties} onClose={() => setOpen(null)} onDone={done} />}
            {open?.kind === 'term' && <TermForm term={open.term} onClose={() => setOpen(null)} onDone={done} />}
            {open?.kind === 'remove' && <Confirm title={t('تأكيد الحذف', 'Confirm deletion')} text={name(open.unit)} action={t('حذف', 'Delete')} busy={removingFaculty || removingDepartment} onClose={() => setOpen(null)} onConfirm={async () => { await open.run({ id: open.unit.id }); done() }} />}
          </div>
        )}
      </Load>
    </>
  )
}
