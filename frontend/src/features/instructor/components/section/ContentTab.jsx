import { PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useForm } from '../../../../hooks/useApi.js'
import { Button, Confirm, Empty, Field, IconButton, Modal, Panel } from '../../../../components/ui/ui.jsx'
import { coursesApi } from '../../../courses/coursesSlice.js'
import { useI18n } from '../../../../utils/i18n.js'
import { LessonForm } from './LessonForm.jsx'

function ModuleForm({ section, module, onClose, onDone }) {
  const { t } = useI18n()
  const form = useForm({ title: module?.title ?? '' })
  const [save, busy] = useAction(coursesApi, module ? 'updateModule' : 'addModule')
  const submit = async (e) => {
    e.preventDefault()
    const r = await save({ id: module?.id ?? section.id, body: form.values })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return <Modal title={module ? t('تعديل الوحدة', 'Edit module') : t('وحدة جديدة', 'New module')} onClose={onClose}><form className="stack" onSubmit={submit}><Field label={t('عنوان الوحدة', 'Module title')} required maxLength={190} {...form.bind('title')} /><div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div></form></Modal>
}

export function ContentTab({ section, reload }) {
  const { courseLabel, t, num } = useI18n()
  const [open, setOpen] = useState(null)
  const [removeModule, removingModule] = useAction(coursesApi, 'deleteModule')
  const [removeLesson, removingLesson] = useAction(coursesApi, 'deleteLesson')
  const types = { video: t('فيديو', 'Video'), reading: t('قراءة', 'Reading'), file: t('ملف', 'File') }
  const close = () => setOpen(null)
  const done = () => {
    close()
    reload()
  }
  return (
    <div className="stack">
      <div><Button variant="primary" onClick={() => setOpen({ kind: 'module' })}><Plus size={16} aria-hidden />{t('وحدة جديدة', 'New module')}</Button></div>
      {section.modules.length === 0 && <Panel><Empty title={t('ابدأ بأول وحدة', 'Start with a module')} text={t('كل وحدة تجمع دروسها، ثم تضيف الدروس إليها.', 'A module groups lessons. Add lessons once it exists.')} /></Panel>}
      <div className="grid cols-2">{section.modules.map((m) => (
        <Panel key={m.id} title={courseLabel(m.title)} flush action={<div className="row" style={{ gap: 2 }}><Button small onClick={() => setOpen({ kind: 'lesson', moduleId: m.id })}>{t('إضافة درس', 'Add lesson')}</Button><IconButton label={t(`تعديل ${courseLabel(m.title)}`, `Edit ${courseLabel(m.title)}`)} onClick={() => setOpen({ kind: 'module', module: m })}><PencilSimple size={17} /></IconButton>{m.lessons.length === 0 && <IconButton label={t(`حذف ${courseLabel(m.title)}`, `Delete ${courseLabel(m.title)}`)} onClick={() => setOpen({ kind: 'remove', module: m })}><Trash size={17} /></IconButton>}</div>}>
          {m.lessons.length === 0 ? <Empty title={t('لا دروس في هذه الوحدة', 'No lessons in this module')} /> : <ul className="list">{m.lessons.map((l) => <li key={l.id}><div className="grow"><Link className="title" to={`/app/lessons/${l.id}`}>{courseLabel(l.title)}</Link><p className="meta">{types[l.type]} · {t(`${num(l.duration_minutes)} د`, `${l.duration_minutes} min`)}</p></div><IconButton label={t(`تعديل ${courseLabel(l.title)}`, `Edit ${courseLabel(l.title)}`)} onClick={() => setOpen({ kind: 'lesson', lesson: l })}><PencilSimple size={17} /></IconButton><IconButton label={t(`حذف ${courseLabel(l.title)}`, `Delete ${courseLabel(l.title)}`)} onClick={() => setOpen({ kind: 'remove', lesson: l })}><Trash size={17} /></IconButton></li>)}</ul>}
        </Panel>
      ))}</div>
      {open?.kind === 'module' && <ModuleForm section={section} module={courseLabel(open.module)} onClose={close} onDone={done} />}
      {open?.kind === 'lesson' && <LessonForm moduleId={open.moduleId} lesson={open.lesson} onClose={close} onDone={done} />}
      {open?.kind === 'remove' && <Confirm title={t('تأكيد الحذف', 'Confirm deletion')} text={open.lesson ? t(`حذف «${courseLabel(open.lesson.title)}» يحذف سجل تقدم الطلبة فيه أيضاً.`, `Deleting “${courseLabel(open.lesson.title)}” also removes student progress in it.`) : open.module.title} action={t('حذف', 'Delete')} busy={removingModule || removingLesson} onClose={close} onConfirm={async () => { await (open.lesson ? removeLesson({ id: open.lesson.id }) : removeModule({ id: open.module.id })); done() }} />}
    </div>
  )
}
