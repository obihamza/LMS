import { SectionBoard } from '../../notifications/components/SectionBoard.jsx'
import { courseDescription } from '../../courses/utils/courseDescription.js'
import { CheckSquare, Square } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { RiskNote } from '../components/RiskNote.jsx'
import { Button, Confirm, Empty, Field, Load, PageHead, Panel, StarInput, Stats } from '../../../components/ui/ui.jsx'
import { TaskList } from '../../assignments/components/TaskList.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { VideosTab } from '../components/VideosTab.jsx'

function Lessons({ section }) {
  const { courseLabel, t, num } = useI18n()
  const types = { video: t('فيديو', 'Video'), reading: t('قراءة', 'Reading'), file: t('ملف', 'File') }
  if (!section.modules.length) return <Panel><Empty title={t('لم يُنشر محتوى بعد', 'No content yet')} /></Panel>
  return (
    <div className="grid cols-2">
      {section.modules.map((m) => (
        <Panel key={m.id} title={courseLabel(m.title)} flush>
          <ul className="list">{m.lessons.map((l) => {
            const done = section.completed_lessons.includes(l.id)
            return <li key={l.id}>{done ? <CheckSquare size={20} weight="fill" color="var(--ok)" aria-label={t('مكتمل', 'Completed')} /> : <Square size={20} color="var(--ink-3)" aria-hidden />}<div className="grow"><Link className="title" to={`/app/lessons/${l.id}`}>{courseLabel(l.title)}</Link></div><span className="meta num">{types[l.type]} · {t(`${num(l.duration_minutes)} د`, `${l.duration_minutes} min`)}</span></li>
          })}</ul>
        </Panel>
      ))}
    </div>
  )
}

function ReviewForm({ section, onSaved }) {
  const { name, t } = useI18n()
  const form = useForm({ course_rating: 0, instructor_rating: 0, comment: '' })
  const [save, busy] = useAction(coursesApi, 'review')
  const ready = form.values.course_rating > 0 && form.values.instructor_rating > 0
  if (section.enrollment.reviewed) return <Panel><Empty title={t('وصل تقييمك', 'Your review was received')} text={t('شكراً لك. يقرؤه مركز الحاسوب وحده، ودون اسمك.', 'Thank you. Only the Computer Center reads it, without your name.')} /></Panel>
  return (
    <Panel title={t('تقييم المساق والمدرّس', 'Review the course and instructor')}>
      <form className="stack" onSubmit={async (e) => { e.preventDefault(); if ((await save({ id: section.id, body: form.values })).ok) onSaved() }}>
        <p className="muted">{t('يقرأ تقييمك مركز الحاسوب وحده، ودون اسمك. لا يراه المدرّس ولا الطلبة. يُرسل مرة واحدة ولا يمكن تعديله.', 'Only the Computer Center reads your review, without your name. Your instructor and other students never see it. You send it once and cannot change it.')}</p>
        <div className="form-grid">
          <StarInput label={t('المساق', 'Course')} value={form.values.course_rating} onChange={(v) => form.set('course_rating', v)} />
          <StarInput label={name(section.instructor)} value={form.values.instructor_rating} onChange={(v) => form.set('instructor_rating', v)} />
        </div>
        <Field label={t('ملاحظتك (اختياري)', 'Comment (optional)')} as="textarea" maxLength={1000} {...form.bind('comment')} />
        <div><Button variant="primary" type="submit" busy={busy} disabled={!ready}>{t('إرسال التقييم', 'Submit review')}</Button></div>
      </form>
    </Panel>
  )
}

function About({ section }) {
  const { name, t, lang, rank } = useI18n()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const [withdraw, busy] = useAction(coursesApi, 'withdraw')
  const c = section.instructor_contact
  return (
    <div className="grid cols-main">
      <Panel title={t('وصف المساق', 'Description')}>
        <p className="prose">{courseDescription(lang, section.course, section.description)}</p>
        {section.enrollment.status === 'enrolled' && <p style={{ marginTop: 24 }}><Button variant="danger" onClick={() => setAsking(true)}>{t('انسحاب من المساق', 'Withdraw from course')}</Button></p>}
      </Panel>
      <Panel title={t('المدرّس', 'Instructor')}>
        <div className="stack" style={{ gap: 8 }}>
          <Link to={`/instructors/${section.instructor.id}`}><strong>{name(section.instructor)}</strong></Link><span>{rank(c)}</span><a href={`mailto:${c.email}`}>{c.email}</a>
          {c.office && <span>{t('المكتب', 'Office')}: {c.office}</span>}{c.office_hours && <span>{t('الساعات المكتبية', 'Office hours')}: {c.office_hours}</span>}
          {section.term.is_current && <div><Button to={`/app/messages/${section.instructor.id}`}>{t('أرسل رسالة', 'Send message')}</Button></div>}
        </div>
      </Panel>
      {asking && <Confirm title={t('الانسحاب من المساق؟', 'Withdraw from this course?')} text={t('تفقد مقعدك في الشعبة ولا يظهر المساق في قائمتك.', 'You lose your seat and the course leaves your list.')} action={t('انسحاب', 'Withdraw')} busy={busy} onClose={() => setAsking(false)} onConfirm={async () => { const r = await withdraw({ id: section.id }); setAsking(false); if (r.ok) navigate('/app/courses') }} />}
    </div>
  )
}

export function SectionPage() {
  const { id, tab = 'content' } = useParams()
  const i18n = useI18n()
  const { courseLabel, t, name, num, pct, ago } = i18n
  const query = useQuery(coursesApi, 'detail', id)
  const tabs = { board: t('نقاش الشعبة', 'Q&A'), content: t('المحتوى', 'Content'), videos: t('المحاضرات المصورة', 'Lectures'), work: t('التسليمات والامتحانات', 'Coursework and exams'), announcements: t('الإعلانات', 'Announcements'), review: t('التقييم', 'Review'), about: t('عن المساق', 'About') }
  return (
    <Load query={query}>
      {(section) => {
        const s = section.summary
        return (
          <>
            <PageHead title={name(section.course)} text={`${section.course.code} · ${t('شعبة', 'Section')} ${num(section.number)} · ${name(section.instructor)} · ${name(section.term)}`}>
              {section.term.is_current && <Button to={`/app/assistant/${section.id}`}>{t('اسأل المساعد الدراسي', 'Ask the study assistant')}</Button>}
            </PageHead>
            <div className="stack" style={{ marginBottom: 32 }}>
              <Stats items={[
                section.enrollment.final_score !== null ? { label: t('العلامة النهائية', 'Final grade'), value: num(section.enrollment.final_score) } : { label: t('العلامة الحالية', 'Current grade'), value: pct(s.grade), note: t(`محسوبة من ${num(s.graded_weight)}% من المساق`, `Based on ${s.graded_weight}% of the course`) },
                { label: t('الحضور', 'Attendance'), value: pct(s.attendance?.rate), note: section.term.is_current && s.attendance && t(`باقي لك ${num(s.attendance.remaining)} من ${num(s.attendance.allowed)} غيابات`, `${s.attendance.remaining} of ${s.attendance.allowed} absences left`) },
                { label: t('الدروس', 'Lessons'), value: pct(s.progress) }, { label: t('أعمال لم تُسلم', 'Missing work'), value: num(s.missing.length) },
              ]} />
              {section.term.is_current && s.risk.level !== 'ok' && <RiskNote course={section.course} risk={s.risk} />}
            </div>
            <nav className="tabs" aria-label={t('أقسام المساق', 'Course sections')}>{Object.entries(tabs).map(([key, label]) => <NavLink key={key} to={`/app/sections/${id}/${key}`} className={key === tab ? 'active' : ''}>{label}</NavLink>)}</nav>
            {tab === 'board' && <SectionBoard section={section} />}
            {tab === 'content' && <Lessons section={section} />}
            {tab === 'videos' && <VideosTab section={section} />}
            {tab === 'work' && <Panel flush>{section.assessments.length ? <TaskList tasks={section.assessments} /> : <Empty title={t('لا أعمال منشورة بعد', 'Nothing published yet')} />}</Panel>}
            {tab === 'announcements' && <Panel flush>{section.announcements.length ? <ul className="list">{section.announcements.map((a) => <li key={a.id}><div className="grow"><div className="row between"><strong>{courseLabel(a.title)}</strong><span className="muted small">{ago(a.created_at)}</span></div><p className="prose">{courseLabel(a.body)}</p></div></li>)}</ul> : <Empty title={t('لا إعلانات', 'No announcements')} />}</Panel>}
            {tab === 'review' && <ReviewForm section={section} onSaved={query.reload} />}
            {tab === 'about' && <About section={section} />}
          </>
        )
      }}
    </Load>
  )
}
