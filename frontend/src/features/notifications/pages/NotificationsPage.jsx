import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { PagedList, Button, Empty, Load, PageHead, Panel, Status } from '../../../components/ui/ui.jsx'
import { unreadChanged } from '../../auth/authSlice.js'
import { communicationApi } from '../communicationSlice.js'
import { useI18n } from '../../../utils/i18n.js'

export function NotificationsPage() {
  const { t, ago } = useI18n()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const unread = useSelector((s) => s.auth.user.unread_notifications)
  const query = useQuery(communicationApi, 'notifications')
  const [read] = useAction(communicationApi, 'read')
  const mark = async (id) => {
    const result = await read({ body: { id } }, { quiet: true })
    if (result.ok) dispatch(unreadChanged({ unread_notifications: result.data.unread }))
  }
  return (
    <>
      <PageHead title={t('الإشعارات', 'Notifications')}>{unread > 0 && <Button onClick={async () => { await mark(); query.reload() }}>{t('تعليم الكل كمقروء', 'Mark all as read')}</Button>}</PageHead>
      <Load query={query}>
        {({ notifications }) => (
          <Panel flush>
            {notifications.length === 0 && <Empty title={t('لا إشعارات بعد', 'No notifications yet')} text={t('نخبرك هنا عند نشر علامة أو واجب أو إعلان.', 'New grades, coursework and notices appear here.')} />}
            <PagedList items={notifications}>{(visible) => (
              <ul className="list">
                {visible.map((n) => (
                  <li key={n.id}>
                    <div className="grow"><strong>{n.title}</strong><p className="meta">{n.body}</p><span className="meta">{ago(n.created_at)}</span></div>
                    {!n.read_at && <Status value={[t('جديد', 'New'), 'warn']} />}
                    {n.link && <Button small onClick={async () => { if (!n.read_at) await mark(n.id); navigate(n.link) }}>{t('عرض', 'Open')}</Button>}
                  </li>
                ))}
              </ul>
            )}</PagedList>
          </Panel>
        )}
      </Load>
    </>
  )
}
