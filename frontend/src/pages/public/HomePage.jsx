import { apiBase } from '../../services/api.js'
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react'
import { LazyMotion, domAnimation, m, MotionConfig, useScroll, useTransform } from 'motion/react'
import { useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useQuery } from '../../hooks/useApi.js'
import { Photo } from '../../components/common/Architecture.jsx'
import { facultyPhoto } from '../../utils/courseMedia.js'
import { CourseCard } from '../../features/courses/components/CourseCard.jsx'
import { CountUp, Reveal } from '../../components/animations/Motion.jsx'
import { Button, IconButton, Load } from '../../components/ui/ui.jsx'
import { VideoPlayer } from '../../components/common/VideoPlayer.jsx'
import { catalogApi } from '../../features/courses/catalogSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { useSmoothScroll } from '../../hooks/useSmoothScroll.js'
import { useTitle } from '../../hooks/useTitle.js'
import { Hero } from './Hero.jsx'
import { Instructors } from './Instructors.jsx'
import { Story } from './Story.jsx'

/** Faculties as a row of photos; the one being pointed at opens. */
function Faculties({ faculties }) {
  const { t, name } = useI18n()
  const [open, setOpen] = useState(0)
  return (
    <section className="home-section" id="faculties">
      <div className="container">
        <Reveal as="header"><h2>{t('كلياتنا، ولكل منها طابعها', 'Our faculties, each with its own character')}</h2></Reveal>
        <Reveal className="faculty-row">
          {faculties.map((faculty, i) => (
            <div key={faculty.id} className={`faculty ${i === open ? 'open' : ''}`} style={{ '--faculty': `var(--faculty-${faculty.code.toLowerCase()}, #8b9099)` }} onPointerEnter={() => setOpen(i)} onFocus={() => setOpen(i)} onClick={() => setOpen(i)}>
              <Photo name={facultyPhoto(faculty.code)} />
              <div><h3>{name(faculty)}</h3><ul>{faculty.departments.map((d) => <li key={d.id}><Link to={`/catalog?department=${d.id}`}>{name(d)}</Link></li>)}</ul></div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  )
}

function Courses({ courses, total }) {
  const { t, num } = useI18n()
  const rail = useRef(null)
  const slide = (way) => rail.current.scrollBy({ left: way * (document.dir === 'rtl' ? -1 : 1) * rail.current.clientWidth * 0.7, behavior: 'smooth' })
  return (
    <section className="home-section rail-section">
      <div className="container">
        <Reveal as="header">
          <h2>{t('المساقات الأكثر تسجيلاً', 'Most enrolled courses')}</h2>
          <div className="row"><Link to="/catalog">{t(`كل المساقات (${num(total)})`, `All ${total} courses`)}</Link><IconButton label={t('السابق', 'Previous')} onClick={() => slide(-1)}><ArrowLeft size={20} className="back" /></IconButton><IconButton label={t('التالي', 'Next')} onClick={() => slide(1)}><ArrowRight size={20} className="back" /></IconButton></div>
        </Reveal>
      </div>
      <ul className="rail" ref={rail} tabIndex={0} aria-label={t('المساقات الأكثر تسجيلاً', 'Most enrolled courses')}>
        {courses.map((course, i) => <Reveal as="li" key={course.id} delay={Math.min(i, 3) * 0.08}><CourseCard course={course} /></Reveal>)}
      </ul>
    </section>
  )
}

/** The lecture hall opens to full width while it is scrolled into view. */
function Showcase({ video }) {
  const { courseLabel, t, name } = useI18n()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 50%'] })
  const inset = useTransform(scrollYProgress, [0, 1], [2, 0])
  const clipPath = useTransform(inset, (v) => `inset(0% ${v}% 0% ${v}% round ${v * 12}px)`)
  const scale = useTransform(scrollYProgress, [0, 1], [1.16, 1])
  return (
    <m.section className="showcase" id="lectures" ref={ref} style={{ clipPath }}>
      <m.div className="showcase-photo" style={{ scale }}><Photo name="lecture-hall" /></m.div>
      <div className="container">
        <div>
          <h2>{t('محاضرات حقيقية تشاهدها الآن', 'Real lectures you can watch now')}</h2>
          <p>{t('جمعنا لكل مساق محاضرات منشورة من مصادر تعليمية معروفة، ورتبناها حسب وحداته.', 'Each course gathers published lectures from well-known educational sources, arranged by module.')}</p>
          <p className="showcase-now"><strong>{courseLabel(video.title)}</strong><br />{name(video.course)}</p>
          <Button to={`/catalog/${video.course.id}`}>{t('صفحة المساق', 'Course page')}</Button>
        </div>
        <VideoPlayer lesson={video} code={video.course.code} src={video.has_file ? `${apiBase}/previews/${video.id}/file` : undefined} />
      </div>
    </m.section>
  )
}

function Closing() {
  const { t } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-9%', '9%'])
  return (
    <section className="closing" ref={ref}>
      <m.div className="closing-photo" style={{ y }}><Photo name="reading-room" /></m.div>
      <Reveal className="container">
        <h2>{t('مقعدك محجوز', 'Your seat is waiting')}</h2>
        <div className="row"><Button variant="primary" to={user ? '/app' : '/login'}>{user ? t('افتح بوابتي', 'Open my portal') : t('تسجيل الدخول', 'Sign in')}</Button>{!user && <Button to="/register">{t('إنشاء حساب', 'Create account')}</Button>}</div>
      </Reveal>
    </section>
  )
}

export function HomePage() {
  const { t } = useI18n()
  const query = useQuery(catalogApi, 'home')
  useTitle(t('جامعة فيلمونت', 'Velmont University'))
  useSmoothScroll()

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <Hero faculties={query.data?.faculties} />
        <Load query={query}>
          {(data) => (
            <>
              <section className="figures">
                <dl className="container">
                  {[[data.counts.courses, t('مساقاً', 'courses')], [data.counts.lectures, t('محاضرة مصورة', 'recorded lectures')], [data.counts.students, t('طالباً وطالبة', 'students')], [data.counts.instructors, t('مدرّساً ومدرّسة', 'instructors')]].map(([value, label]) => <div key={label}><dd><CountUp value={value} /></dd><dt>{label}</dt></div>)}
                </dl>
              </section>
              <Story />
              <Faculties faculties={data.faculties} />
              <Courses courses={data.featured} total={data.counts.courses} />
              {data.showcase && <Showcase video={data.showcase} />}
              <Instructors people={data.instructors} />
              <Closing />
            </>
          )}
        </Load>
      </MotionConfig>
    </LazyMotion>
  )
}
