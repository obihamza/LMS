import { useAction, useForm } from '../../../../hooks/useApi.js'
import { Button, Field, Modal } from '../../../../components/ui/ui.jsx'
import { instructorApi } from '../../instructorSlice.js'
import { useI18n } from '../../../../utils/i18n.js'

/** Without `students` the notice goes to the whole section. */
export function NotifyForm({ section, students, onClose, onDone }) {
  const { t, num } = useI18n()
  const form = useForm({ title: '', body: '' })
  const [notify, busy] = useAction(instructorApi, 'notify')
  const submit = async (e) => {
    e.preventDefault()
    const r = await notify({ id: section.id, body: { ...form.values, student_ids: students?.map((s) => s.id) } })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal title={students?.length === 1 ? t(`إشعار إلى ${students[0].name}`, `Notice to ${students[0].name}`) : students ? t(`إشعار إلى الطلبة المختارين (${num(students.length)})`, `Notice to ${students.length} students`) : t('إشعار لكل الشعبة', 'Notice to the section')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        {students && <p className="muted">{students.length === 1 ? t('يصل إلى هذا الطالب وحده.', 'Only this student receives it.') : t('يصل إلى كل واحد منهم وحده، ولا يرى أحد أسماء الآخرين.', 'Each of them receives it separately and cannot see who else did.')}</p>}
        <Field label={t('العنوان', 'Title')} required maxLength={150} {...form.bind('title')} /><Field label={t('النص', 'Message')} as="textarea" required maxLength={3000} {...form.bind('body')} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('إرسال', 'Send')}</Button></div>
      </form>
    </Modal>
  )
}
