import { useState } from 'react'
import { useQuery } from '../../../hooks/useApi.js'
import { Check, Empty, Load, PageHead, Pager, Panel, Rating } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

/** The only page in the system that shows what students wrote. */
export function ReviewsPage() {
  const { t, name, num } = useI18n()
  const [filters, setFilters] = useState({ search: '', stars: '', comment: false, page: 1 })
  const query = useQuery(adminApi, 'reviews', { ...filters, comment: filters.comment ? 1 : 0, search: useDebounced(filters.search) })
  const set = (key, value) => setFilters((f) => ({ ...f, page: 1, [key]: value }))
  return (
    <>
      <PageHead title={t('تقييمات الطلبة', 'Student reviews')} text={t('يقرؤها مركز الحاسوب وحده، ودون أسماء الطلبة. لا تظهر للمدرّسين ولا للطلبة.', 'Read by the Computer Center alone, without student names. Instructors and students never see them.')} />
      <div className="filters">
        <input className="input grow" type="search" aria-label={t('بحث', 'Search')} placeholder={t('اسم المساق أو رمزه أو المدرّس', 'Course name, code or instructor')} value={filters.search} onChange={(e) => set('search', e.target.value)} />
        <select className="input" aria-label={t('التقييم', 'Rating')} value={filters.stars} onChange={(e) => set('stars', e.target.value)}><option value="">{t('كل التقييمات', 'All ratings')}</option><option value="low">{t('منخفضة (1–2)', 'Low (1–2)')}</option><option value="middle">{t('متوسطة (3)', 'Middle (3)')}</option><option value="high">{t('مرتفعة (4–5)', 'High (4–5)')}</option></select>
        <Check label={t('المكتوبة فقط', 'With a comment')} checked={filters.comment} onChange={(e) => set('comment', e.target.checked)} />
      </div>
      <Load query={query}>
        {({ summary, reviews }) => (
          <div className="review-layout">
            <Panel title={t('الملخص', 'Summary')}>
              <dl className="review-scores">
                <div><dt>{t('المساقات', 'Courses')}</dt><dd>{summary.count ? num(summary.course) : '—'}<small>/5</small></dd></div>
                <div><dt>{t('المدرّسون', 'Instructors')}</dt><dd>{summary.count ? num(summary.instructor) : '—'}<small>/5</small></dd></div>
              </dl>
              <ul className="star-bars" aria-label={t('توزيع تقييم المساقات', 'Course ratings by stars')}>
                {summary.stars.map((s) => <li key={s.stars}><span className="num">{num(s.stars)}</span><span className="star-bar"><span style={{ width: `${summary.count ? (s.count / summary.count) * 100 : 0}%` }} /></span><span className="num muted">{num(s.count)}</span></li>)}
              </ul>
              <p className="muted small">{t(`عدد التقييمات: ${num(summary.count)}`, `${summary.count} reviews`)}</p>
            </Panel>
            <Panel flush>
              {reviews.data.length === 0 && <Empty title={t('لا تقييمات بهذه المواصفات', 'No matching reviews')} />}
              <ul className="list reviews">{reviews.data.map((r) => (
                <li key={r.id}>
                  <div className="grow">
                    <strong>{name(r.course)}</strong>
                    <p className="meta">{name(r.instructor)} · {name(r.term)}</p>
                    {r.comment && <p>{r.comment}</p>}
                  </div>
                  <div className="review-stars"><span><span className="muted small">{t('المساق', 'Course')}</span><Rating value={r.course_rating} /></span><span><span className="muted small">{t('المدرّس', 'Instructor')}</span><Rating value={r.instructor_rating} /></span></div>
                </li>
              ))}</ul>
              <Pager onSize={(per_page) => setFilters((f) => ({ ...f, per_page, page: 1 }))} page={reviews} onPage={(n) => setFilters((f) => ({ ...f, page: n }))} />
            </Panel>
          </div>
        )}
      </Load>
    </>
  )
}
