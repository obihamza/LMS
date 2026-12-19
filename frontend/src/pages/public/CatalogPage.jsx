import { useSearchParams } from 'react-router-dom'
import { useQuery } from '../../hooks/useApi.js'
import { CourseCard } from '../../features/courses/components/CourseCard.jsx'
import { Button, Empty, Load, PageHead, Pager, PageSize } from '../../components/ui/ui.jsx'
import { catalogApi } from '../../features/courses/catalogSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { useDebounced } from '../../hooks/useDebounced.js'

const sizes = [6, 9, 12, 18, 24]

function CatalogResults({ courses, page, onPage, size, sort }) {
  const { t, num, name, lang } = useI18n()
  const ordered = sort === 'code' ? courses : [...courses].sort((a, b) => {
    const order = name(a).localeCompare(name(b), lang)
    return sort === 'desc' ? -order : order
  })
  const last = Math.ceil(courses.length / size)
  const current = Math.min(last, Math.max(1, page))
  const start = (current - 1) * size
  const end = Math.min(start + size, courses.length)
  return (
    <>
      <p className="muted small" role="status" style={{ marginBottom: 20 }}>
        {t(`عرض ${num(start + 1)}–${num(end)} من ${num(courses.length)} مساق`, `Showing ${start + 1}–${end} of ${courses.length} ${courses.length === 1 ? 'course' : 'courses'}`)}
      </p>
      <div className="course-grid">
        {ordered.slice(start, end).map((course) => <CourseCard key={course.id} course={course} />)}
      </div>
      <Pager page={{ current_page: current, last_page: last }} onPage={onPage} />
    </>
  )
}

export function CatalogPage() {
  const { t, name } = useI18n()
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''
  const page = Number(params.get('page'))
  const requestedSize = Number(params.get('size'))
  const size = sizes.includes(requestedSize) ? requestedSize : sizes[0]
  const sort = ['asc', 'desc'].includes(params.get('sort')) ? params.get('sort') : 'code'
  const department = params.get('department') ?? ''
  const departments = useQuery(catalogApi, 'departments')
  const query = useQuery(catalogApi, 'list', { search: useDebounced(search), department })
  const set = (key, value) => setParams((current) => {
    if (key !== 'page') current.delete('page')
    if (value) current.set(key, value)
    else current.delete(key)
    return current
  }, { replace: key !== 'page' })
  const clearSearch = () => {
    const next = new URLSearchParams(params)
    for (const key of ['search', 'department', 'page']) next.delete(key)
    setParams(next)
  }
  const changePage = (next) => {
    set('page', next === 1 ? '' : String(next))
    window.scrollTo(0, 0)
  }

  return (
    <div className="container page">
      <PageHead title={t('المساقات', 'Courses')} text={t('المساقات المعتمدة في جميع الكليات.', 'Approved courses across all faculties.')} />
      <div className="filters" role="search">
        <input className="input grow" type="search" placeholder={t('ابحث بالاسم أو الرمز', 'Search by name or code')} aria-label={t('بحث في المساقات', 'Search courses')} value={search} onChange={(e) => set('search', e.target.value)} />
        <select className="input" aria-label={t('القسم', 'Department')} value={department} onChange={(e) => set('department', e.target.value)}>
          <option value="">{t('كل الأقسام', 'All departments')}</option>
          {departments.data?.faculties.map((f) => <optgroup key={f.id} label={name(f)}>{f.departments.map((d) => <option key={d.id} value={d.id}>{name(d)}</option>)}</optgroup>)}
        </select>
        <select className="input" aria-label={t('ترتيب المساقات', 'Sort courses')} value={sort} onChange={(e) => set('sort', e.target.value)}>
          <option value="code">{t('حسب رمز المساق', 'Course code')}</option>
          <option value="asc">{t('الاسم من أ إلى ي', 'Name A–Z')}</option>
          <option value="desc">{t('الاسم من ي إلى أ', 'Name Z–A')}</option>
        </select>
        <PageSize value={size} sizes={sizes} onChange={(n) => set('size', String(n))} />
      </div>
      <Load query={query}>
        {({ courses }) => courses.length
          ? <CatalogResults courses={courses} page={Number.isInteger(page) ? page : 1} onPage={changePage} size={size} sort={sort} />
          : <Empty title={t('لا يوجد مساق بهذه المواصفات', 'No course matches')} text={t('جرّب كلمة أقصر أو قسماً آخر.', 'Try a shorter word or another department.')}><Button onClick={clearSearch}>{t('مسح البحث', 'Clear search')}</Button></Empty>}
      </Load>
    </div>
  )
}
