import { apiBase } from '../../services/api.js'
import { courseDescription } from '../../features/courses/utils/courseDescription.js'
import { useSelector } from 'react-redux'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../hooks/useApi.js'
import { Cover } from '../../components/common/Architecture.jsx'
import { Button, Empty, Load, Note, Panel, Status } from '../../components/ui/ui.jsx'
import { VideoPlayer } from '../../components/common/VideoPlayer.jsx'
import { catalogApi } from '../../features/courses/catalogSlice.js'
import { coursesApi } from '../../features/courses/coursesSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { useCheckout } from '../../features/student/hooks/useCheckout.js'
import { useTitle } from '../../hooks/useTitle.js'

function SectionOption({ section, term, passed, fee, onEnroll, onPay, busy }) {
  const { courseLabel, t, name, num, money, weekday, time } = useI18n()
  const role = useSelector((state) => state.auth.user?.role)
  const full = section.enrolled_count >= section.capacity
  const closed = section.status !== 'open' || !term.enrollment_open
  return (
    <div className="section-option">
      <div className="row between"><strong>{t('شعبة', 'Section')} {num(section.number)}</strong><span className="muted small num">{t(`${num(section.enrolled_count)} من ${num(section.capacity)} مقعداً`, `${section.enrolled_count} of ${section.capacity} seats`)}</span></div>
      <Link to={`/instructors/${section.instructor.id}`}>{name(section.instructor)}</Link>
      {section.meetings.map((m) => <span key={m.starts_at} className="muted small">{weekday(m.starts_at)}{t('، ', ', ')}{time(m.starts_at)}{m.room && ` · ${courseLabel(m.room)}`}</span>)}
      {section.my_status === 'enrolled' ? <Button to={`/app/sections/${section.id}`}>{t('ادخل إلى المساق', 'Open course')}</Button>
        : passed ? <Status value={[t('اجتزت هذا المساق', 'You passed this course'), 'ok']} />
          : closed ? <Status value={[t('التسجيل مغلق', 'Enrolment closed'), 'idle']} />
            : full ? <Status value={[t('الشعبة ممتلئة', 'Section full'), 'idle']} />
              : role === 'student' && section.must_pay ? <Button variant="primary" busy={busy} onClick={() => onPay(section.id)}>{t(`ادفع ${money(fee.amount, fee.currency)} وسجّل`, `Pay ${money(fee.amount, fee.currency)} and enrol`)}</Button>
              : role === 'student' ? <Button variant="primary" busy={busy} onClick={() => onEnroll(section.id)}>{t('سجّل في الشعبة', 'Enrol')}</Button>
                : !role && <Button to="/login">{t('سجّل الدخول للتسجيل', 'Sign in to enrol')}</Button>}
    </div>
  )
}

export function CoursePage() {
  const { id } = useParams()
  const { courseLabel, t, name, num, money, lang } = useI18n()
  const navigate = useNavigate()
  const query = useQuery(catalogApi, 'course', id)
  const [enroll, busy] = useAction(coursesApi, 'enroll')
  const [pay, paying] = useCheckout()
  const types = { video: t('فيديو', 'Video'), reading: t('قراءة', 'Reading'), file: t('ملف', 'File') }
  useTitle(query.data && name(query.data.course))

  return (
    <Load query={query}>
      {({ course, sections, outline, previews, term, passed }) => (
        <>
          <div className="course-head">
            <div className="container">
              <div>
              <span className="code">{course.code}</span>
              <h1>{name(course)}</h1>
              <p>{courseDescription(lang, course)}</p>
              <dl className="facts">
                <div><dt>{t('القسم', 'Department')}</dt><dd>{name(course.department)}</dd></div>
                <div><dt>{t('الساعات المعتمدة', 'Credit hours')}</dt><dd>{num(course.credit_hours)}</dd></div>
                <div><dt>{t('المتطلب السابق', 'Prerequisite')}</dt><dd>{course.prerequisite ? <Link to={`/catalog/${course.prerequisite.id}`}>{name(course.prerequisite)}</Link> : t('لا يوجد', 'None')}</dd></div>
                {course.fee && <div><dt>{t('الرسوم', 'Fee')}</dt><dd>{money(course.fee.amount, course.fee.currency)}</dd></div>}
                <div><dt>{t('حد الغياب', 'Absence limit')}</dt><dd>{num(course.absence_limit)}%</dd></div>
              </dl>
              </div>
              <Cover code={course.code} />
            </div>
          </div>
          <div className="container page grid cols-main course-details">
            {previews.length > 0 && <div className="stack">
              {previews.map((video) => (
                <section key={video.id}>
                  <h2 style={{ marginBottom: 16 }}>{t('شاهد من المحاضرات', 'Watch a lecture')}</h2>
                  <VideoPlayer lesson={video} code={course.code} poster="lecture-hall" src={video.has_file ? `${apiBase}/previews/${video.id}/file` : undefined} />
                  <p className="muted" style={{ marginTop: 12 }}>{courseLabel(video.title)}</p>
                </section>
              ))}
            </div>}
            <Panel title={term ? name(term) : t('الشعب', 'Sections')} flush>
              {sections.length ? sections.map((s) => <SectionOption key={s.id} section={s} term={term} passed={passed} fee={course.fee} onPay={pay} busy={busy || paying} onEnroll={async (sectionId) => (await enroll({ id: sectionId })).ok && navigate(`/app/sections/${sectionId}`)} />) : <Empty title={t('غير مطروح هذا الفصل', 'Not offered this term')} />}
            </Panel>
            <section className="course-outline">
              <h2 style={{ marginBottom: 14 }}>{t('محتوى المساق', 'Course content')}</h2>
              {outline.length ? <ol className="outline">{outline.map((m) => <li key={m.title}><h3>{courseLabel(m.title)}</h3><ul>{m.lessons.map((l) => <li key={l.title}><span>{courseLabel(l.title)}</span><span className="num">{types[l.type]} · {t(`${num(l.duration_minutes)} د`, `${l.duration_minutes} min`)}</span></li>)}</ul></li>)}</ol> : <Note>{t('ينشر المدرّس المحتوى بعد فتح شعبة في الفصل الحالي.', 'Content appears once a section opens this term.')}</Note>}
            </section>
          </div>
        </>
      )}
    </Load>
  )
}
