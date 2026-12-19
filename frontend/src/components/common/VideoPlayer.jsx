import { apiBase } from '../../services/api.js'
import { Play } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { useI18n } from '../../utils/i18n.js'
import { Photo } from './Architecture.jsx'

const youtubeId = (url) => url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{11})/)?.[1]
const ignore = () => {}

/** YouTube loads only when the viewer presses play; until then the course photo stands in. */
function Embedded({ id, title, code, poster }) {
  const { t } = useI18n()
  const [playing, setPlaying] = useState(false)
  if (playing) return <iframe className="video" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="autoplay; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />
  return (
    <button type="button" className="video video-poster" onClick={() => setPlaying(true)} aria-label={t(`تشغيل ${title}`, `Play ${title}`)}>
      <Photo code={code} name={poster} /><span className="play"><Play size={30} weight="fill" aria-hidden /></span>
    </button>
  )
}

/** Plays an uploaded file, a direct link or YouTube. Own files also resume and report their position. */
export function VideoPlayer({ lesson, src, code, poster, start = 0, onPosition = ignore, onEnded }) {
  const { courseLabel, t } = useI18n()
  const last = useRef(0)
  const embedded = youtubeId(lesson.url)
  if (embedded) return <Embedded key={embedded} id={embedded} title={courseLabel(lesson.title)} code={code} poster={poster} />
  const source = src ?? (lesson.has_file ? `${apiBase}/lessons/${lesson.id}/file` : lesson.url)
  if (!source) return <p className="muted">{t('لم يُرفع الفيديو بعد.', 'The video has not been uploaded yet.')}</p>
  const save = (element) => {
    last.current = element.currentTime
    onPosition(Math.floor(element.currentTime))
  }
  return (
    <video
      className="video" controls playsInline preload="metadata" src={source} aria-label={courseLabel(lesson.title)}
      onLoadedMetadata={(e) => { if (start > 0 && start < e.currentTarget.duration - 5) e.currentTarget.currentTime = start }}
      onTimeUpdate={(e) => Math.abs(e.currentTarget.currentTime - last.current) >= 15 && save(e.currentTarget)}
      onPause={(e) => save(e.currentTarget)} onEnded={onEnded}
    />
  )
}
