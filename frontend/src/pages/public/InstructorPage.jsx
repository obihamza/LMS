import { useParams } from 'react-router-dom'
import { useQuery } from '../../hooks/useApi.js'
import { Cover } from '../../components/common/Architecture.jsx'
import { CourseCard } from '../../features/courses/components/CourseCard.jsx'
import { Avatar, Load } from '../../components/ui/ui.jsx'
import { catalogApi } from '../../features/courses/catalogSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { useTitle } from '../../hooks/useTitle.js'

export function InstructorPage() {
  const { id } = useParams()
  const { t, name, rank } = useI18n()
  const query = useQuery(catalogApi, 'instructor', id)
  useTitle(name(query.data?.instructor))
  return (
    <Load query={query}>
      {({ instructor, courses }) => (
        <>
          <div className="course-head">
            <div className="container">
              <div>
              {instructor.photo && <Avatar name={name(instructor)} photo={instructor.photo} large />}
              <h1>{name(instructor)}</h1>
              <p className="muted">{rank(instructor)}{t('، ', ', ')}{name(instructor.department)}</p>
              {instructor.bio && <p style={{ marginTop: 12 }}>{instructor.bio}</p>}
              <dl className="facts">
                <div><dt>{t('البريد', 'Email')}</dt><dd><a href={`mailto:${instructor.email}`}>{instructor.email}</a></dd></div>
                {instructor.office && <div><dt>{t('المكتب', 'Office')}</dt><dd>{instructor.office}</dd></div>}
                {instructor.office_hours && <div><dt>{t('الساعات المكتبية', 'Office hours')}</dt><dd>{instructor.office_hours}</dd></div>}
              </dl>
              </div>
              <Cover code={courses[0]?.code} />
            </div>
          </div>
          <div className="container page">
            <section><h2 style={{ marginBottom: 24 }}>{t('مساقات هذا الفصل', 'Courses this term')}</h2><div className="course-grid">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div></section>
          </div>
        </>
      )}
    </Load>
  )
}
