import { useState } from 'react'
import { Button, Empty, Panel } from '../../../../components/ui/ui.jsx'
import { useI18n } from '../../../../utils/i18n.js'
import { NotifyForm } from './NotifyForm.jsx'

export function NoticesTab({ section, reload }) {
  const { courseLabel, t, ago } = useI18n()
  const [writing, setWriting] = useState(false)
  return (
    <div className="stack">
      <div><Button variant="primary" onClick={() => setWriting(true)}>{t('إشعار لكل الشعبة', 'Notice to the section')}</Button></div>
      <Panel flush>{section.announcements.length ? <ul className="list">{section.announcements.map((a) => <li key={a.id}><div className="grow"><div className="row between"><strong>{courseLabel(a.title)}</strong><span className="muted small">{ago(a.created_at)}</span></div><p className="prose">{courseLabel(a.body)}</p></div></li>)}</ul> : <Empty title={t('لم ترسل أي إشعار بعد', 'No notices sent yet')} text={t('لإشعار طالب واحد استخدم تبويب الطلبة.', 'To notify one student, use the Students tab.')} />}</Panel>
      {writing && <NotifyForm section={section} onClose={() => setWriting(false)} onDone={() => { setWriting(false); reload() }} />}
    </div>
  )
}
