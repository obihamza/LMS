import { useI18n } from '../../../utils/i18n.js'

/** The first thing a student or instructor sees: where to be next, and when. */
export function NextClass({ session, children }) {
  const { courseLabel, t, name, day, time } = useI18n()
  if (!session) return null
  return (
    <section className="next-class">
      <time dateTime={session.starts_at}>{time(session.starts_at)}</time>
      <div>
        <p className="next-when">{t('محاضرتك القادمة', 'Your next class')}{t('، ', ', ')}{day(session.starts_at)}</p>
        <h2>{name(session.section.course)}</h2>
        <p>{[session.room, session.topic].map(courseLabel).filter(Boolean).join(' · ')}</p>
      </div>
      <div className="row">{children}</div>
    </section>
  )
}
