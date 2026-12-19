import { useState } from 'react'
import { useAction, useForm } from '../../../../hooks/useApi.js'
import { Button, Check, Field, Modal } from '../../../../components/ui/ui.jsx'
import { coursesApi } from '../../../courses/coursesSlice.js'
import { toFormData } from '../../../../services/api.js'
import { useI18n } from '../../../../utils/i18n.js'

/** Adds or edits a lesson. With `modules` it also asks which module the lesson belongs to. */
export function LessonForm({ moduleId, modules, lesson, type: startType = 'reading', onClose, onDone }) {
  const { courseLabel, t } = useI18n()
  const form = useForm({ module_id: moduleId ?? modules?.[0]?.id, title: lesson?.title ?? '', type: lesson?.type ?? startType, body: lesson?.body ?? '', url: lesson?.url ?? '', duration_minutes: lesson?.duration_minutes ?? 10, is_preview: Boolean(lesson?.is_preview) })
  const [file, setFile] = useState(null)
  const [save, busy] = useAction(coursesApi, lesson ? 'updateLesson' : 'addLesson')
  const { type, module_id: target, ...values } = form.values
  const submit = async (e) => {
    e.preventDefault()
    const video = type === 'video'
    const r = await save({ id: lesson?.id ?? target, body: toFormData({ ...values, type, url: video ? values.url : '', is_preview: video && values.is_preview ? 1 : 0, file: type === 'reading' ? null : file }) })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  const heading = type === 'video' ? [t('تعديل المحاضرة', 'Edit lecture'), t('محاضرة مصورة جديدة', 'New recorded lecture')] : [t('تعديل الدرس', 'Edit lesson'), t('درس جديد', 'New lesson')]
  return (
    <Modal title={lesson ? heading[0] : heading[1]} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('العنوان', 'Title')} required maxLength={190} {...form.bind('title')} />
        <div className="form-grid">
          {modules && !lesson ? <Field label={t('الوحدة', 'Module')} {...form.bind('module_id')}>{modules.map((m) => <option key={m.id} value={m.id}>{courseLabel(m.title)}</option>)}</Field>
            : <Field label={t('النوع', 'Type')} {...form.bind('type')}><option value="reading">{t('قراءة', 'Reading')}</option><option value="video">{t('فيديو', 'Video')}</option><option value="file">{t('ملف', 'File')}</option></Field>}
          <Field label={t('المدة (دقائق)', 'Length (minutes)')} type="number" min="1" max="600" required {...form.bind('duration_minutes')} />
        </div>
        {type !== 'reading' && <Field label={lesson?.file_name ? t(`استبدال الملف (${lesson.file_name})`, `Replace file (${lesson.file_name})`) : type === 'video' ? t('ملف الفيديو', 'Video file') : t('الملف', 'File')} hint={type === 'video' ? t('MP4 أو WebM حتى 35 ميجابايت.', 'MP4 or WebM up to 35 MB.') : t('مستند أو عرض أو ZIP أو صورة حتى 35 ميجابايت.', 'Document, slides, ZIP or image up to 35 MB.')} type="file" accept={type === 'video' ? '.mp4,.webm' : '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt,.png,.jpg,.jpeg'} error={form.errors.file} onChange={(e) => setFile(e.target.files[0] ?? null)} />}
        {type === 'video' && <Field label={t('أو رابط الفيديو', 'Or a video link')} hint={t('يوتيوب أو رابط mp4 مباشر، للفيديوهات الأكبر حجماً.', 'YouTube or a direct mp4 link, for larger videos.')} type="url" dir="ltr" {...form.bind('url')} />}
        <Field label={type === 'reading' ? t('نص الدرس', 'Lesson text') : t('ملاحظات مرافقة (اختياري)', 'Notes (optional)')} as="textarea" rows={type === 'reading' ? 10 : 4} required={type === 'reading'} {...form.bind('body')} />
        {type === 'video' && <Check label={t('إتاحتها للزوار في صفحة المساق العامة', 'Let visitors watch it on the public course page')} checked={form.values.is_preview} onChange={form.bind('is_preview').onChange} />}
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{busy ? t('جار الحفظ', 'Saving') : t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}
