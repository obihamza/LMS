import { Link } from 'react-router-dom'
import { useState } from 'react'
import { request } from '../../../services/api.js'
import { useQuery } from '../../../hooks/useApi.js'
import { CoursePanels } from '../../courses/components/CoursePanels.jsx'
import { studentPanel } from '../../courses/components/coursePanelItems.js'
import { Button, Empty, Load, PagedList, PageHead, Panel, Table } from '../../../components/ui/ui.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { studentApi } from '../studentSlice.js'
import { useI18n } from '../../../utils/i18n.js'

const courseSizes = [3, 5, 10, 20]

function Suggestions() {
  const { t, name, num } = useI18n()
  const query = useQuery(studentApi, 'recommendations')
  const [ranked, setRanked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function rank(event) {
    event.preventDefault()
    const goal = event.currentTarget.elements.goal.value.trim()
    if (!goal || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await request({ url: '/student/recommendations', method: 'post', body: { goal } })
      setRanked(result.courses)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const reasons = {
    major: t('من مساقات تخصصك', 'Part of your major'), faculty: t('من كليتك', 'From your faculty'),
    strong_base: t('حصلت على 80 فأكثر في متطلبه السابق', 'You scored 80 or more in its prerequisite'),
  }
  return (
    <Panel title={t('مساقات مقترحة لك', 'Suggested for you')}>
      {query.data?.ai && query.data.courses.length > 0 && <form onSubmit={rank} className="stack">
        <label>{t('ما المهارة التي تودّ تعلّمها؟', 'What would you like to learn?')}
          <input className="input" name="goal" maxLength={180} required dir="auto" disabled={busy} onChange={() => setRanked(null)} />
        </label>
        <p className="meta">{t('سيُرسل الهدف ومساقاتك المقترحة إلى Gemini. تجنّب البيانات الشخصية.', 'Gemini receives your goal and course suggestions. Avoid personal details.')}</p>
        <Button type="submit" disabled={busy}>{busy ? t('جارٍ الترتيب…', 'Ranking…') : t('رتّب المساقات حسب هدفي', 'Rank by my goal')}</Button>
        {error && <p role="alert">{error}</p>}
        {ranked && <p role="status">{t('تم ترتيب الاقتراحات', 'Suggestions ranked')}</p>}
      </form>}
      <Load query={query}>
        {({ courses }) => (ranked ?? courses).length ? (
          <PagedList key={ranked ? 'ranked' : 'default'} items={ranked ?? courses} sizes={courseSizes}>
            {(visible) => <ul className="list">{visible.map((c) => <li key={c.id}><div className="grow"><Link className="title" to={`/catalog/${c.id}`}>{name(c)}</Link><p className="meta">{c.reasons.map((r) => reasons[r]).join('، ')}</p></div><span className="muted small">{t(`${num(c.credit_hours)} ساعات`, `${c.credit_hours} credits`)}</span></li>)}</ul>}
          </PagedList>
        ) : <Empty title={t('لا اقتراحات حالياً', 'No suggestions right now')} />}
      </Load>
    </Panel>
  )
}

export function MyCoursesPage() {
  const i18n = useI18n()
  const { t, name, num, letter } = i18n
  const query = useQuery(coursesApi, 'list')
  return (
    <>
      <PageHead title={t('مساقاتي', 'My courses')}><Button to="/catalog">{t('تصفح المساقات', 'Browse courses')}</Button></PageHead>
      <Load query={query}>
        {({ current, completed }) => (
          <div className="stack">
            {current.length === 0 && <Panel><Empty title={t('لا مساقات في هذا الفصل', 'No courses this term')} /></Panel>}
            {current.length > 0 && <CoursePanels label={t('مساقات هذا الفصل', 'Courses this term')} items={current.map((s) => ({
              ...studentPanel(i18n, { id: s.id, course: s.course, instructor: s.instructor, description: s.description, progress: s.summary.progress, grade: s.summary.grade, attendance: s.summary.attendance?.rate, next: s.next_deadline }),
              more: <Link to={`/app/sections/${s.id}/videos`}>{t('المحاضرات المصورة', 'Recorded lectures')}</Link>,
            }))} />}
            <div className="grid cols-main">
              <Panel title={t('مساقات سابقة', 'Completed courses')} flush>
                <Table rows={completed} sizes={courseSizes} empty={t('لم تُكمل أي مساق بعد', 'No completed courses yet')} columns={[
                  { key: 'course', label: t('المساق', 'Course'), render: (s) => <Link to={`/app/sections/${s.id}`}>{name(s.course)}</Link> }, { key: 'term', label: t('الفصل', 'Term'), render: (s) => name(s.term) },
                  { key: 'final', label: t('العلامة', 'Grade'), num: true, render: (s) => <><strong>{num(s.final_score)}</strong> {letter(s.letter)}</> }, { key: 'review', label: t('تقييمك', 'Your review'), render: (s) => s.reviewed ? t('أُرسل', 'Sent') : <Link to={`/app/sections/${s.id}/review`}>{t('قيّم المساق', 'Review')}</Link> },
                ]} />
              </Panel>
              <Suggestions />
            </div>
          </div>
        )}
      </Load>
    </>
  )
}
