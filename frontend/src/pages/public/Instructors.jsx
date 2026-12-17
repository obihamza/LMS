import { ArrowUpRight } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { Reveal } from '../../components/animations/Motion.jsx'
import { useI18n } from '../../utils/i18n.js'
import './instructors.css'

const ranks = {
  'أستاذ': 'Professor',
  'أستاذ مشارك': 'Associate Professor',
  'أستاذ مساعد': 'Assistant Professor',
  'محاضر': 'Lecturer',
}

function Profile({ person }) {
  const { t, name } = useI18n()
  const title = name(person)
  const rank = t(person.rank, person.rank_en || ranks[person.rank] || person.rank)
  const department = name(person.department)
  return (
    <Link className="teacher-profile" to={`/instructors/${person.id}`}>
      <span className="teacher-photo" aria-hidden>
        {person.photo ? <img src={person.photo} alt="" loading="lazy" /> : person.portrait_tile != null ? (
          <img className="teacher-sample" data-tile={person.portrait_tile} src="/photos/faculty-portraits.png" alt="" loading="lazy" />
        ) : <span>{title.replace(/^(د|Dr)\.\s*/i, '').charAt(0)}</span>}
      </span>
      <span className="teacher-link" aria-hidden><ArrowUpRight size={20} weight="bold" /></span>
      <div className="teacher-info">
        {department && <span className="teacher-subject">{department}</span>}
        <h3 dir="auto">{title}</h3>
        {rank && <span dir="auto">{rank}</span>}
      </div>
    </Link>
  )
}

export function Instructors({ people }) {
  const { t } = useI18n()
  if (!people?.length) return null
  return (
    <section className="home-section teaching" aria-labelledby="teaching-title">
      <div className="container">
        <Reveal as="header"><h2 id="teaching-title">{t('تعرّف على', 'Meet your')} <em>{t('مدرّسيك', 'instructors')}</em></h2></Reveal>
        <div className="teaching-grid">
          {people.map((person, i) => (
            <Reveal key={person.id} delay={i * 0.08}><Profile person={person} /></Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
