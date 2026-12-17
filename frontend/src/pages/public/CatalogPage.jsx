import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '../../hooks/useApi.js'
import { CourseCard } from '../../features/courses/components/CourseCard.jsx'
import { Button, Empty, Load, PageHead } from '../../components/ui/ui.jsx'
import { catalogApi } from '../../features/courses/catalogSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { useDebounced } from '../../hooks/useDebounced.js'

export function CatalogPage() {
  const { t, name, num } = useI18n()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const department = params.get('department') ?? ''
  const departments = useQuery(catalogApi, 'departments')
  const query = useQuery(catalogApi, 'list', { search: useDebounced(search), department })
  const set = (key, value) => setParams((current) => {
    if (value) current.set(key, value)
    else current.delete(key)
    return current
  }, { replace: true })

  return (
    <div className="container page">
      <PageHead title={t('المساقات', 'Courses')} text={t('المساقات المعتمدة في جميع الكليات.', 'Approved courses across all faculties.')} />
      <div className="filters" role="search">
        <input className="input grow" type="search" placeholder={t('ابحث بالاسم أو الرمز', 'Search by name or code')} aria-label={t('بحث في المساقات', 'Search courses')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" aria-label={t('القسم', 'Department')} value={department} onChange={(e) => set('department', e.target.value)}>
          <option value="">{t('كل الأقسام', 'All departments')}</option>
          {departments.data?.faculties.map((f) => <optgroup key={f.id} label={name(f)}>{f.departments.map((d) => <option key={d.id} value={d.id}>{name(d)}</option>)}</optgroup>)}
        </select>
      </div>
      <Load query={query}>
        {({ courses }) => courses.length
          ? <><p className="muted small" role="status" style={{ marginBottom: 20 }}>{t(`عدد المساقات: ${num(courses.length)}`, `${courses.length} courses`)}</p><div className="course-grid">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div></>
          : <Empty title={t('لا يوجد مساق بهذه المواصفات', 'No course matches')} text={t('جرّب كلمة أقصر أو قسماً آخر.', 'Try a shorter word or another department.')}><Button onClick={() => { setSearch(''); setParams({}) }}>{t('مسح البحث', 'Clear search')}</Button></Empty>}
      </Load>
    </div>
  )
}
