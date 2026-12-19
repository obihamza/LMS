import { courseDescription } from '../utils/courseDescription.js'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../utils/i18n.js'
import { Cover } from '../../../components/common/Architecture.jsx'

export function CourseCard({ course, children }) {
  const { t, name, num, money, lang } = useI18n()
  return (
    <Link className="course-card" to={`/catalog/${course.id}`}>
      <Cover code={course.code}><span className="cover-code">{course.code}</span></Cover>
      {children ? <div><h3>{name(course)}</h3>{children}</div> : <h3>{name(course)}</h3>}
      <p>{courseDescription(lang, course)}</p>
      <div className="row between small muted"><span>{name(course.department)}</span><span>{course.fee ? money(course.fee.amount, course.fee.currency) : t(`${num(course.credit_hours)} ساعات`, `${course.credit_hours} credits`)}</span></div>
    </Link>
  )
}
