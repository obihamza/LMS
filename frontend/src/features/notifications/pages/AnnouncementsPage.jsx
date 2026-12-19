import { Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { PagedList, Button, Confirm, Empty, Field, IconButton, Load, Modal, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { adminApi } from '../../admin/adminSlice.js'
import { communicationApi } from '../communicationSlice.js'
import { fromInput } from '../../../utils/dates.js'
import { useI18n } from '../../../utils/i18n.js'
import { can } from '../../../utils/permissions.js'

function AnnounceForm({ onClose, onDone }) {
  const { t } = useI18n()
  const form = useForm({ title: '', body: '', event_at: '' })
  const [announce, busy] = useAction(adminApi, 'announce')
  const submit = async (event) => {
    event.preventDefault()
    const result = await announce({ body: { ...form.values, event_at: fromInput(form.values.event_at) } })
    if (result.ok) onDone()
    else form.setErrors(result.errors)
  }
  return (
    <Modal title={t('إعلان لجميع المستخدمين', 'Announcement to everyone')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('العنوان', 'Title')} required maxLength={150} {...form.bind('title')} />
        <Field label={t('النص', 'Message')} as="textarea" required maxLength={3000} {...form.bind('body')} />
        <Field label={t('تاريخ الحدث (اختياري)', 'Event date (optional)')} hint={t('يظهر في التقويم الأكاديمي عند تحديده.', 'Adds it to the academic calendar.')} type="datetime-local" {...form.bind('event_at')} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('نشر الإعلان', 'Publish')}</Button></div>
      </form>
    </Modal>
  )
}

export function AnnouncementsPage() {
  const { courseLabel, t, name, ago, dateTime } = useI18n()
  const mayPublish = useSelector((s) => can(s.auth.user, 'announcements'))
  const query = useQuery(communicationApi, 'announcements')
  const [writing, setWriting] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [remove, busy] = useAction(adminApi, 'deleteAnnouncement')
  return (
    <>
      <PageHead title={t('الإعلانات', 'Announcements')}>{mayPublish && <Button variant="primary" onClick={() => setWriting(true)}>{t('إعلان جديد', 'New announcement')}</Button>}</PageHead>
      <Load query={query}>
        {({ announcements }) => (
          <Panel flush>
            {announcements.length === 0 && <Empty title={t('لا إعلانات حالياً', 'No announcements')} />}
            <PagedList items={announcements}>{(visible) => (
              <ul className="list">
                {visible.map((a) => (
                  <li key={a.id}>
                    <article className="grow">
                      <div className="row between"><h2 style={{ fontSize: 16 }}>{courseLabel(a.title)}</h2><span className="muted small">{ago(a.created_at)}</span></div>
                      <p className="prose">{courseLabel(a.body)}</p>
                      <p className="meta">{a.section ? name(a.section.course) : t('إعلان عام', 'University-wide')} · {name(a.author)}{a.event_at && ` · ${t('موعد الحدث', 'Event')}: ${dateTime(a.event_at)}`}</p>
                    </article>
                    {mayPublish && <IconButton label={t(`حذف: ${courseLabel(a.title)}`, `Delete: ${courseLabel(a.title)}`)} onClick={() => setRemoving(a)}><Trash size={18} /></IconButton>}
                  </li>
                ))}
              </ul>
            )}</PagedList>
          </Panel>
        )}
      </Load>
      {writing && <AnnounceForm onClose={() => setWriting(false)} onDone={() => { setWriting(false); query.reload() }} />}
      {removing && <Confirm title={t('حذف الإعلان؟', 'Delete announcement?')} text={courseLabel(removing.title)} action={t('حذف', 'Delete')} busy={busy} onClose={() => setRemoving(null)} onConfirm={async () => { if ((await remove({ id: removing.id })).ok) query.reload(); setRemoving(null) }} />}
    </>
  )
}
