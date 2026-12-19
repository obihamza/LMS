import { Play } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction } from '../../../../hooks/useApi.js'
import { Cover } from '../../../../components/common/Architecture.jsx'
import { Button, Confirm, Empty, Panel, Status } from '../../../../components/ui/ui.jsx'
import { coursesApi } from '../../../courses/coursesSlice.js'
import { useI18n } from '../../../../utils/i18n.js'
import { LessonForm } from './LessonForm.jsx'

export function VideosTab({ section, reload }) {
  const { courseLabel, t, num } = useI18n()
  const [open, setOpen] = useState(null)
  const [remove, busy] = useAction(coursesApi, 'deleteLesson')
  const videos = section.modules.flatMap((m) => m.lessons.filter((l) => l.type === 'video').map((l) => ({ ...l, module: m.title })))
  const done = () => {
    setOpen(null)
    reload()
  }
  if (!section.modules.length) return <Panel><Empty title={t('أنشئ وحدة أولاً', 'Create a module first')} text={t('كل محاضرة تتبع وحدة من وحدات المساق.', 'Each lecture belongs to a course module.')}><Button variant="primary" to={`/app/sections/${section.id}/content`}>{t('إلى المحتوى', 'Go to content')}</Button></Empty></Panel>
  return (
    <div className="stack">
      <div><Button variant="primary" onClick={() => setOpen({ kind: 'form' })}>{t('إضافة محاضرة مصورة', 'Add recorded lecture')}</Button></div>
      {videos.length === 0 && <Panel><Empty title={t('لا محاضرات مصورة بعد', 'No recorded lectures yet')} text={t('ارفع ملفاً أو ضع رابطاً، وتظهر المحاضرة لطلبة الشعبة مباشرة.', 'Upload a file or add a link. Students in the section see it right away.')} /></Panel>}
      <ul className="video-grid">
        {videos.map((v, i) => (
          <li key={v.id}>
            <Link to={`/app/lessons/${v.id}`} aria-label={t(`تشغيل ${courseLabel(v.title)}`, `Play ${courseLabel(v.title)}`)}><Cover code={section.course.code} index={i}><span className="cover-play"><Play size={24} weight="fill" aria-hidden /></span><span className="cover-time num">{t(`${num(v.duration_minutes)} د`, `${v.duration_minutes} min`)}</span></Cover></Link>
            <h3>{courseLabel(v.title)}</h3>
            <p className="muted small">{courseLabel(v.module)}</p>
            {v.is_preview && <Status value={[t('متاحة للزوار', 'Open to visitors'), 'info']} />}
            <div className="row"><Button small onClick={() => setOpen({ kind: 'form', lesson: v })}>{t('تعديل', 'Edit')}</Button><Button small variant="danger" onClick={() => setOpen({ kind: 'remove', lesson: v })}>{t('حذف', 'Delete')}</Button></div>
          </li>
        ))}
      </ul>
      {open?.kind === 'form' && <LessonForm modules={section.modules} lesson={open.lesson} type="video" onClose={() => setOpen(null)} onDone={done} />}
      {open?.kind === 'remove' && <Confirm title={t('حذف المحاضرة؟', 'Delete this lecture?')} text={t(`حذف «${courseLabel(open.lesson.title)}» يحذف سجل مشاهدة الطلبة لها أيضاً.`, `Deleting “${courseLabel(open.lesson.title)}” also removes students’ progress in it.`)} action={t('حذف', 'Delete')} busy={busy} onClose={() => setOpen(null)} onConfirm={async () => { await remove({ id: open.lesson.id }); done() }} />}
    </div>
  )
}
