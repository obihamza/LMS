import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { CourseForm } from '../../courses/components/CourseForm.jsx'
import { Button, Load, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { courseStatus } from '../../../utils/labels.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

export function CoursesPage() {
  const { t, name, num } = useI18n()
  const [search, setSearch] = useState('')
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const query = useQuery(adminApi, 'courses', { search: useDebounced(search), status })
  const structure = useQuery(adminApi, 'structure')
  const [editing, setEditing] = useState(null)
  const statuses = courseStatus(t)
  return (
    <>
      <PageHead title={t('المساقات', 'Courses')}><Button variant="primary" onClick={() => setEditing({})}>{t('مساق جديد', 'New course')}</Button></PageHead>
      <div className="filters"><input className="input grow" type="search" aria-label={t('بحث', 'Search')} placeholder={t('الاسم أو الرمز', 'Name or code')} value={search} onChange={(e) => setSearch(e.target.value)} /><select className="input" aria-label={t('الحالة', 'Status')} value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}><option value="">{t('كل الحالات', 'All statuses')}</option>{Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div>
      <Load query={query}>
        {({ courses }) => <Panel flush><Table rows={courses} empty={t('لا نتائج', 'No matches')} columns={[
          { key: 'code', label: t('الرمز', 'Code'), render: (c) => <span className="code">{c.code}</span> }, { key: 'name', label: t('المساق', 'Course'), render: (c) => <><strong>{name(c)}</strong>{c.price > 0 && <div className="muted small">{t(`الرسوم: ${num(c.price)}`, `Fee: ${num(c.price)}`)}</div>}</> }, { key: 'department', label: t('القسم', 'Department'), render: (c) => name(c.department) }, { key: 'hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.credit_hours) },
          { key: 'pre', label: t('المتطلب', 'Prerequisite'), render: (c) => c.prerequisite && <span className="code">{c.prerequisite.code}</span> }, { key: 'sections', label: t('الشعب', 'Sections'), num: true, render: (c) => num(c.sections_count) }, { key: 'status', label: t('الحالة', 'Status'), render: (c) => <Status value={statuses[c.status]} /> }, { key: 'edit', label: '', render: (c) => <Button small onClick={() => setEditing({ course: c })}>{t('تعديل', 'Edit')}</Button> },
        ]} /></Panel>}
      </Load>
      {editing && structure.data && <CourseForm pricing defaultScale={structure.data.default_scale} course={editing.course} api={adminApi} departments={structure.data.faculties} statuses={{ published: statuses.published[0], draft: statuses.draft[0], pending: statuses.pending[0], archived: statuses.archived[0] }} onClose={() => setEditing(null)} onDone={() => { setEditing(null); query.reload() }} />}
    </>
  )
}
