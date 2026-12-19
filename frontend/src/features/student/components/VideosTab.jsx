import { CheckCircle, Play } from '@phosphor-icons/react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Button, Empty, Load, Panel } from '../../../components/ui/ui.jsx'
import { VideoPlayer } from '../../../components/common/VideoPlayer.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { useLessonProgress } from '../../courses/hooks/useLessonProgress.js'

function Screen({ data, code, done, onDone }) {
  const { courseLabel, t } = useI18n()
  const { lesson } = data
  const [save, busy] = useLessonProgress(lesson.id, true)
  const mark = async (value) => (await save({ completed: value })).ok && onDone(lesson.id, value)
  return (
    <div>
      <VideoPlayer lesson={lesson} code={code} start={data.progress?.position_seconds ?? 0} onPosition={(position) => save({ position_seconds: position })} onEnded={() => mark(true)} />
      <div className="theatre-caption">
        <div><h2>{courseLabel(lesson.title)}</h2><p>{courseLabel(lesson.module.title)}</p></div>
        <Button busy={busy} onClick={() => mark(!done)}>{done ? t('إلغاء الإتمام', 'Mark as not done') : t('شاهدتها', 'Mark as watched')}</Button>
      </div>
      {lesson.body && <p className="theatre-notes prose">{lesson.body}</p>}
    </div>
  )
}

/** Every recorded lecture of the course in one place: the screen, and the list beside it. */
export function VideosTab({ section }) {
  const { courseLabel, t, num, of } = useI18n()
  const [params, setParams] = useSearchParams()
  const [watched, setWatched] = useState(section.completed_lessons)
  const videos = section.modules.flatMap((m) => m.lessons.filter((l) => l.type === 'video').map((l) => ({ ...l, module: courseLabel(m.title) })))
  const current = videos.find((v) => String(v.id) === params.get('v')) ?? videos.find((v) => !section.completed_lessons.includes(v.id)) ?? videos[0]
  const query = useQuery(coursesApi, 'lesson', current?.id ?? false)
  if (!current) return <Panel><Empty title={t('لا محاضرات مصورة في هذا المساق بعد', 'No recorded lectures yet')} text={t('تظهر هنا فور أن ينشرها المدرّس.', 'They appear here as soon as the instructor publishes them.')} /></Panel>
  return (
    <div className="theatre">
      <Load query={query}>{(data) => <Screen key={data.lesson.id} data={data} code={section.course.code} done={watched.includes(data.lesson.id)} onDone={(id, value) => setWatched((list) => (value ? [...new Set([...list, id])] : list.filter((x) => x !== id)))} />}</Load>
      <nav aria-label={t('قائمة المحاضرات', 'Lecture list')}>
        <div className="theatre-head"><strong>{t('المحاضرات المصورة', 'Recorded lectures')}</strong><span className="num">{of(videos.filter((v) => watched.includes(v.id)).length, videos.length)}</span></div>
        <ol>
          {videos.map((v) => (
            <li key={v.id}>
              <button type="button" aria-current={v.id === current.id ? 'true' : undefined} onClick={() => setParams({ v: v.id }, { replace: true, preventScrollReset: true })}>
                {watched.includes(v.id) ? <CheckCircle size={22} weight="fill" aria-label={t('تمت مشاهدتها', 'Watched')} /> : <Play size={22} aria-hidden />}
                <span><strong>{courseLabel(v.title)}</strong><small>{t(`${num(v.duration_minutes)} د`, `${v.duration_minutes} min`)}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}
