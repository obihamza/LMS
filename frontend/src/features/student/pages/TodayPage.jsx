import { LearningMetrics } from '../../../components/ui/DashboardMetrics.jsx'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { CoursePanels } from '../../courses/components/CoursePanels.jsx'
import { Focus } from '../components/Focus.jsx'
import { studentPanel } from '../../courses/components/coursePanelItems.js'
import { NextClass } from '../components/NextClass.jsx'
import { RiskNote } from '../components/RiskNote.jsx'
import { Button, Empty, Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { studentApi } from '../studentSlice.js'
import { dayKey } from '../../../utils/dates.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

function Timeline({ sessions, tasks }) {
  const { courseLabel, t, name, day, time, num } = useI18n()
  const types = assessmentType(t)
  const items = [
    ...sessions.map((s) => ({ id: `c${s.id}`, at: s.starts_at, kind: 'class', title: name(s.section.course), note: [s.topic, s.room].map(courseLabel).filter(Boolean).join(' · '), to: `/app/sections/${s.section_id}` })),
    ...tasks.filter((x) => x.state !== 'overdue').map((x) => ({ id: `t${x.id}`, at: x.due_at, kind: 'work', title: courseLabel(x.title), note: `${types[x.type]} · ${name(x.course)} · ${num(x.weight)}%`, to: `/app/assessments/${x.id}`, action: x.state === 'returned' ? t('عدّل', 'Revise') : ['in_progress', 'draft'].includes(x.state) ? t('أكمل', 'Continue') : x.type === 'quiz' ? t('ابدأ', 'Start') : t('سلّم', 'Submit') })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at))
  const late = tasks.filter((x) => x.state === 'overdue')
  const days = Object.entries(Object.groupBy(items, (i) => dayKey(i.at)))
  const [[today, tomorrow]] = useState(() => [dayKey(new Date()), dayKey(new Date(Date.now() + 86400000))])

  if (!items.length && !late.length) return <Empty title={t('لا شيء قريب', 'Nothing coming up')} text={t('لا محاضرات ولا مواعيد تسليم قادمة.', 'No classes or deadlines ahead.')} />
  return (
    <>
      {late.length > 0 && (
        <section>
          <h3 className="day-title">{t('فات موعدها', 'Past due')}</h3>
          <ul className="timeline">{late.map((x) => <li key={x.id} className="overdue"><time>{day(x.due_at)}</time><span className="tick" /><div><Link to={`/app/assessments/${x.id}`}>{courseLabel(x.title)}</Link><div className="muted small">{types[x.type]} · {name(x.course)}</div></div><span className="end small muted">{x.accepts_late ? t('يُقبل متأخراً', 'Late work accepted') : t('أُغلق التسليم', 'Closed')}</span></li>)}</ul>
        </section>
      )}
      {days.map(([key, list]) => (
        <section key={key}>
          <h3 className="day-title">{key === today ? t('اليوم', 'Today') : key === tomorrow ? t('غداً', 'Tomorrow') : day(list[0].at)}</h3>
          <ul className="timeline">
            {list.map((i) => <li key={i.id} className={i.kind}><time dateTime={i.at}>{time(i.at)}<small>{i.kind === 'class' ? t('محاضرة', 'Class') : t('آخر موعد', 'Deadline')}</small></time><span className="tick" /><div><Link to={i.to}>{i.title}</Link><div className="muted small">{i.note}</div></div>{i.action && <span className="end"><Button small to={i.to}>{i.action}</Button></span>}</li>)}
          </ul>
        </section>
      ))}
    </>
  )
}

export function TodayPage() {
  const i18n = useI18n()
  const { courseLabel, t, name, num, day, ago, of } = i18n
  const user = useSelector((s) => s.auth.user)
  const [now] = useState(() => new Date())
  const query = useQuery(studentApi, 'dashboard')
  return (
    <>
      <PageHead title={t(`أهلاً ${name(user).split(' ')[0]}`, `Hello, ${name(user).split(' ')[0]}`)} text={day(now)} />
      <Load query={query}>
        {(data) => {
          const alerts = data.courses.filter((c) => c.risk.level !== 'ok')
          if (!data.courses.length) return <Panel><Empty title={t('لست مسجلاً في أي مساق', 'You are not enrolled yet')} text={t('اختر مساقاتك من الدليل لتبدأ.', 'Choose courses from the catalog to begin.')}><Button variant="primary" to="/catalog">{t('تصفح المساقات', 'Browse courses')}</Button></Empty></Panel>
          return (
            <div className="stack">
            <LearningMetrics courses={data.courses} />
              <div className="dash-priority">
                <Focus data={data} />
            <NextClass session={data.sessions[0]}>
              <Button to={`/app/sections/${data.sessions[0]?.section_id}`}>{t('افتح المساق', 'Open course')}</Button>
              <Button to={`/app/sections/${data.sessions[0]?.section_id}/videos`}>{t('المحاضرات المصورة', 'Recorded lectures')}</Button>
            </NextClass>
              </div>
            <CoursePanels label={t('مساقاتي هذا الفصل', 'Courses this term')} items={data.courses.map((c) => studentPanel(i18n, { id: c.section_id, course: c.course, instructor: c.instructor, description: c.course.description, progress: c.progress, grade: c.grade, attendance: c.attendance?.rate, next: c.next_deadline }))} />
            <div className="grid cols-main day-columns">
              <div className="stack">
                <Panel title={t('القادم', 'Coming up')} action={<Link to="/app/calendar">{t('التقويم', 'Calendar')}</Link>} flush>
                  <div className="agenda-items" tabIndex={0} role="region" aria-label={t('جدول المواعيد', 'Upcoming schedule')}>
                    <Timeline sessions={data.sessions} tasks={data.tasks} />
                  </div>
                </Panel>
              </div>
              <div className="stack">
                {alerts.length > 0 && <Panel title={t('يحتاج انتباهك', 'Needs your attention')}><div className="stack" style={{ gap: 10 }}>{alerts.map((c) => <RiskNote key={c.section_id} course={c.course} risk={c.risk} to={`/app/sections/${c.section_id}`} />)}</div></Panel>}
                <Panel title={t('آخر العلامات', 'Latest grades')} action={data.gpa !== null && <span className="small">{t('المعدل التراكمي', 'GPA')} <strong className="num">{num(data.gpa)}</strong></span>} flush>
                  {data.recent_grades.length ? <ul className="list">{data.recent_grades.map((g) => <li key={g.id}><div className="grow"><Link className="title" to={`/app/assessments/${g.assessment.id}`}>{courseLabel(g.assessment.title)}</Link><p className="meta">{name(g.assessment.section.course)}</p></div><strong className="num">{of(g.score, g.assessment.max_score)}</strong></li>)}</ul> : <Empty title={t('لم تُنشر علامات بعد', 'No grades published yet')} />}
                </Panel>
                <Panel title={t('إعلانات', 'Announcements')} action={<Link to="/app/announcements">{t('الكل', 'All')}</Link>} flush>
                  <ul className="list">{data.announcements.map((a) => <li key={a.id}><div className="grow"><strong>{courseLabel(a.title)}</strong><p className="meta">{a.section ? name(a.section.course) : t('الجامعة', 'University')} · {ago(a.created_at)}</p></div></li>)}</ul>
                </Panel>
                <Panel title={t('مدرّسو هذا الفصل', 'Your instructors')} flush>
                  <ul className="list">{[...new Map(data.courses.map((c) => [c.instructor.id, c.instructor])).values()].map((i) => <li key={i.id}><div className="grow"><Link className="title" to={`/instructors/${i.id}`}>{name(i)}</Link><p className="meta one-line"><a href={`mailto:${i.email}`} title={i.email}>{i.email}</a></p></div><Button small to={`/app/messages/${i.id}`}>{t('راسل', 'Message')}</Button></li>)}</ul>
                </Panel>
              </div>
            </div>
            </div>
          )
        }}
      </Load>
    </>
  )
}
