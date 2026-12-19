import { LearningMetrics } from '../../../components/ui/DashboardMetrics.jsx'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { CoursePanels } from '../../courses/components/CoursePanels.jsx'
import { teachingPanel } from '../../courses/components/coursePanelItems.js'
import { NextClass } from '../../student/components/NextClass.jsx'
import { TeacherFocus } from '../components/TeacherFocus.jsx'
import { WaitingPeople } from '../components/WaitingPeople.jsx'
import { Avatar, Button, Empty, Load, PageHead, Panel, Table } from '../../../components/ui/ui.jsx'
import { instructorApi } from '../instructorSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType, riskReason } from '../../../utils/labels.js'

export function WorkPage() {
  const i18n = useI18n()
  const { courseLabel, t, name, num, pct, day, ago, dateTime } = i18n
  const user = useSelector((s) => s.auth.user)
  const [now] = useState(() => new Date())
  const query = useQuery(instructorApi, 'dashboard')
  return (
    <>
      <PageHead title={t(`أهلاً ${name(user)}`, `Hello, ${name(user)}`)} text={day(now)}>
        {user.permissions?.includes('department_head') && <Button variant="primary" to="/app/department">{t('رئاسة القسم', 'Department Head')}</Button>}
      </PageHead>
      <Load query={query}>
        {(d) => {
          const work = [
            ...d.unpublished.map((a) => ({ key: `a${a.id}`, title: t(`علامات جاهزة لم تُنشر: ${num(a.ready)}`, `${a.ready} grades ready to publish`), note: `${name(a.section.course)} · ${courseLabel(a.title)}`, to: `/app/assessments/${a.id}/submissions`, action: t('راجع وانشر', 'Review') })),
            ...d.unrecorded.map((s) => ({ key: `s${s.id}`, title: t('محاضرة دون تسجيل حضور', 'Class without attendance'), note: `${name(s.section.course)} · ${dateTime(s.starts_at)}`, to: `/app/sessions/${s.id}`, action: t('سجّل الحضور', 'Record') })),
          ]
          return (
            <div className="stack">
              <LearningMetrics courses={d.sections} teaching />
              <div className="dash-priority">
                <TeacherFocus data={d} />
              <NextClass session={d.sessions[0]}><Button to={`/app/sessions/${d.sessions[0]?.id}`}>{t('سجّل الحضور', 'Record attendance')}</Button><Button to={`/app/sections/${d.sessions[0]?.section_id}`}>{t('افتح الشعبة', 'Open section')}</Button></NextClass>
              </div>
              <div className="grid cols-main work-columns">
                <WaitingPeople waiting={d.waiting} onDone={query.reload} />
                <div className="stack">
                  {work.length > 0 && <Panel title={t('أنهِ ما بدأته', 'Finish what you started')} flush><ul className="list">{work.map((w) => <li key={w.key}><div className="grow"><strong>{w.title}</strong><p className="meta">{w.note}</p></div><Button small to={w.to}>{w.action}</Button></li>)}</ul></Panel>}
                  <Panel title={t('المحاضرات القادمة', 'Upcoming classes')} flush>
                    {d.sessions.length ? <ul className="list">{d.sessions.map((s) => <li key={s.id}><div className="grow"><Link className="title" to={`/app/sessions/${s.id}`}>{name(s.section.course)}</Link><p className="meta">{dateTime(s.starts_at)}{s.room && ` · ${courseLabel(s.room)}`}</p></div></li>)}</ul> : <Empty title={t('لا محاضرات قادمة', 'No upcoming classes')} />}
                  </Panel>
                  {d.sections.length > 0 && <Panel title={t('تقييم مساقاتك', 'Your course ratings')}>
                    <p className="muted small">{t('كل الفصول · يظهر المتوسط بعد مشاركة ثلاثة طلبة على الأقل.', 'All terms · Averages appear after three students respond.')}</p>
                    <ul className="list">{[...new Map(d.sections.map(s => [s.course.code, s])).values()].map(({ course, course_feedback: feedback }) =>
                      <li key={course.code}>
                        <div className="grow"><strong>{name(course)}</strong><p className="meta">{course.code} · {t('عدد التقييمات', 'Reviews')} {num(feedback.count)}</p></div>
                        <strong dir="ltr">{feedback.average == null ? '—' : '★ ' + num(feedback.average) + ' / 5'}</strong>
                      </li>)}</ul>
                  </Panel>}
                </div>
              </div>
              {d.sections.length > 0 && <CoursePanels label={t('شعب الفصل الحالي', 'Sections this term')} items={d.sections.map((s) => teachingPanel(i18n, s))} />}
              <Panel title={t('أداء الشعب', 'Section performance')} flush>
                <Table rows={d.sections} empty={t('لا شعب مسندة إليك هذا الفصل', 'No sections assigned this term')} columns={[
                  { key: 'course', label: t('المساق', 'Course'), render: (s) => <><Link to={`/app/sections/${s.id}`}>{name(s.course)}</Link> <span className="muted small">{t('شعبة', 'Sec.')} {num(s.number)}</span></> },
                  { key: 'students_count', label: t('الطلبة', 'Students'), num: true, render: (s) => num(s.students_count) }, { key: 'average', label: t('المتوسط', 'Average'), num: true, render: (s) => pct(s.average) },
                  { key: 'attendance', label: t('الحضور', 'Attendance'), num: true, render: (s) => pct(s.attendance) }, { key: 'progress', label: t('الدروس', 'Lessons'), num: true, render: (s) => pct(s.progress) },
                  { key: 'attention', label: t('يحتاجون دعماً', 'Need support'), num: true, render: (s) => (s.attention ? <Link to={`/app/sections/${s.id}/students`}>{num(s.attention)}</Link> : num(0)) },
                ]} />
              </Panel>
              <div className="grid cols-2">
                <Panel title={t('طلبة يحتاجون دعماً', 'Students who need support')} flush>
                  {d.attention.length ? <ul className="list">{d.attention.map((s) => <li key={`${s.section_id}-${s.id}`}><Avatar name={s.name} photo={s.photo} /><div className="grow"><Link className="title" to={`/app/sections/${s.section_id}/students/${s.id}`}>{s.name}</Link><p className="meta">{name(s.course)} · {s.last_contact ? t(`راسلته ${ago(s.last_contact)}`, `You wrote ${ago(s.last_contact)}`) : t('لم تراسله بعد', 'Not contacted yet')}</p><p className="meta">{s.risk.reasons.map((r) => riskReason(t, r)).join(' · ')}</p></div><Button small to={`/app/messages/${s.id}`}>{t('راسل', 'Message')}</Button></li>)}</ul> : <Empty title={t('لا أحد حالياً', 'No one right now')} />}
                </Panel>
                <Panel title={t('مواعيد التسليم القادمة', 'Upcoming deadlines')} flush>
                  {d.deadlines.length ? <ul className="list">{d.deadlines.map((a) => <li key={a.id}><div className="grow"><Link className="title" to={`/app/assessments/${a.id}`}>{courseLabel(a.title)}</Link><p className="meta">{assessmentType(t)[a.type]} · {name(a.section.course)}</p></div><span className="meta">{dateTime(a.due_at)}</span></li>)}</ul> : <Empty title={t('لا مواعيد قادمة', 'No upcoming deadlines')} />}
                </Panel>
              </div>
            </div>
          )
        }}
      </Load>
    </>
  )
}
