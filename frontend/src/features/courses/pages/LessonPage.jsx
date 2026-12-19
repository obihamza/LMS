import { apiBase } from '../../../services/api.js'
import { CheckSquare, FileText, PlayCircle, Square, TextAlignRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Button, Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { VideoPlayer } from '../../../components/common/VideoPlayer.jsx'
import { coursesApi } from '../coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { useLessonProgress } from '../hooks/useLessonProgress.js'

const lessonIcon = { video: PlayCircle, reading: TextAlignRight, file: FileText }
function Player({ data }) {
  const { courseLabel, t, name, num, time, of } = useI18n()
  const { lesson, section, modules, previous, next } = data
  const isStudent = useSelector((s) => s.auth.user.role === 'student')
  const [done, setDone] = useState(Boolean(data.progress?.completed_at))
  const [completed, setCompleted] = useState(data.completed_lessons)
  const [save, busy] = useLessonProgress(lesson.id, isStudent)

  const mark = async (value) => {
    if (!(await save({ completed: value })).ok) return
    setDone(value)
    setCompleted((list) => (value ? [...new Set([...list, lesson.id])] : list.filter((id) => id !== lesson.id)))
  }
  const total = modules.flatMap((m) => m.lessons).length

  return (
    <>
      <p className="small"><Link to={`/app/sections/${section.id}`}>{name(section.course)}</Link></p>
      <PageHead title={courseLabel(lesson.title)} text={t(`${courseLabel(lesson.module.title)} · ${num(lesson.duration_minutes)} دقيقة`, `${courseLabel(lesson.module.title)} · ${lesson.duration_minutes} min`)} />
      <div className="player">
        <div className="stack">
          {lesson.type === 'video' && <VideoPlayer lesson={lesson} code={section.course.code} start={data.progress?.position_seconds ?? 0} onPosition={(position) => save({ position_seconds: position })} onEnded={() => mark(true)} />}
          {(lesson.body || lesson.type === 'reading') && <Panel><div className="prose reading">{lesson.body}</div></Panel>}
          {lesson.type === 'file' && lesson.has_file && <Panel><div className="row between"><strong>{lesson.file_name}</strong><Button variant="primary" href={`${apiBase}/lessons/${lesson.id}/file`}>{t('تنزيل الملف', 'Download file')}</Button></div></Panel>}
          <div className="row between">
            <div className="row">
              {previous && <Button to={`/app/lessons/${previous}`}>{t('الدرس السابق', 'Previous lesson')}</Button>}
              {next && <Button variant={done ? 'primary' : undefined} to={`/app/lessons/${next}`}>{t('الدرس التالي', 'Next lesson')}</Button>}
            </div>
            {isStudent && <Button variant={done ? undefined : 'primary'} busy={busy} onClick={() => mark(!done)}>{done ? t('إلغاء الإتمام', 'Mark as not done') : t('أنهيت الدرس', 'Mark as done')}</Button>}
          </div>
          {isStudent && data.progress?.completed_at && <p className="muted small">{t('أتممته', 'Completed')} {time(data.progress.completed_at)}</p>}
        </div>
        <Panel title={t('الدروس', 'Lessons')} action={isStudent && <span className="muted small num">{of(completed.length, total)}</span>} flush className="lesson-nav">
          <nav>
            {modules.map((m) => (
              <div key={m.id}>
                <h3 className="day-title">{courseLabel(m.title)}</h3>
                {m.lessons.map((l) => {
                  const finished = completed.includes(l.id)
                  const Icon = isStudent ? (finished ? CheckSquare : Square) : lessonIcon[l.type]
                  return <Link key={l.id} to={`/app/lessons/${l.id}`} aria-current={l.id === lesson.id ? 'page' : undefined} className={finished ? 'done' : ''}><Icon size={18} weight={finished ? 'fill' : 'regular'} aria-label={finished ? t('مكتمل', 'Completed') : undefined} />{courseLabel(l.title)}</Link>
                })}
              </div>
            ))}
          </nav>
        </Panel>
      </div>
    </>
  )
}

export function LessonPage() {
  const { id } = useParams()
  const query = useQuery(coursesApi, 'lesson', id)
  return <Load query={query}>{(data) => <Player key={data.lesson.id} data={data} />}</Load>
}
