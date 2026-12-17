import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { CoursePanels } from '../../courses/components/CoursePanels.jsx'
import { studentPanel } from '../../courses/components/coursePanelItems.js'
import { Button, Empty, Load, PageHead, Panel, Table } from '../../../components/ui/ui.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { studentApi } from '../studentSlice.js'
import { useI18n } from '../../../utils/i18n.js'

function Suggestions() {
  const { t, name, num } = useI18n()
  const query = useQuery(studentApi, 'recommendations')
  const reasons = {
    major: t('من مساقات تخصصك', 'Part of your major'), faculty: t('من كليتك', 'From your faculty'),
    strong_base: t('حصلت على 80 فأكثر في متطلبه السابق', 'You scored 80 or more in its prerequisite'),
  }
  return (
    <Panel title={t('مساقات مقترحة لك', 'Suggested for you')} flush>
      <Load query={query}>
        {({ courses }) => courses.length ? <ul className="list">{courses.map((c) => <li key={c.id}><div className="grow"><Link className="title" to={`/catalog/${c.id}`}>{name(c)}</Link><p className="meta">{c.reasons.map((r) => reasons[r]).join('، ')}</p></div><span className="muted small">{t(`${num(c.credit_hours)} ساعات`, `${c.credit_hours} credits`)}</span></li>)}</ul> : <Empty title={t('لا اقتراحات حالياً', 'No suggestions right now')} />}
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
                <Table rows={completed} empty={t('لم تُكمل أي مساق بعد', 'No completed courses yet')} columns={[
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
