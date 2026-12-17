import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { NavLink, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Avatar, Button, Empty, Field, Load, PageHead } from '../../../components/ui/ui.jsx'
import { loadSession } from '../../auth/authSlice.js'
import { communicationApi } from '../communicationSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { roleName } from '../../../utils/labels.js'

function Thread({ id, onSent }) {
  const { t, dateTime } = useI18n()
  const dispatch = useDispatch()
  const me = useSelector((s) => s.auth.user.id)
  const query = useQuery(communicationApi, 'thread', id)
  const [body, setBody] = useState('')
  const [send, busy] = useAction(communicationApi, 'send')
  const end = useRef(null)
  const { reload } = query
  const count = query.data?.messages.length

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [count])
  useEffect(() => {
    // Opening a thread marks it as read, so refresh the counters.
    if (count !== undefined) dispatch(loadSession())
  }, [count, dispatch])
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && reload(), 15000)
    return () => clearInterval(timer)
  }, [reload])

  const submit = async (event) => {
    event.preventDefault()
    if (!body.trim()) return
    if ((await send({ id, body: { body } })).ok) {
      setBody('')
      reload()
      onSent()
    }
  }
  return (
    <Load query={query}>
      {({ user, messages }) => (
        <div className="mail-thread">
          <header className="panel-head"><h2>{user.name}</h2><span className="muted small">{roleName(t)[user.role]}</span></header>
          <div className="bubbles">
            {messages.length === 0 && <Empty title={t('ابدأ المحادثة', 'Start the conversation')} />}
            {messages.map((m) => <div key={m.id} className={`bubble ${m.sender_id === me ? 'mine' : ''}`}>{m.body}<time dateTime={m.created_at}>{dateTime(m.created_at)}{m.sender_id === me && m.read_at && ` · ${t('قُرئت', 'Read')}`}</time></div>)}
            <div ref={end} />
          </div>
          <form className="composer" onSubmit={submit}>
            <Field label={<span className="sr-only">{t('رسالتك', 'Your message')}</span>} as="textarea" rows={1} maxLength={3000} placeholder={t('اكتب رسالتك', 'Write a message')} value={body} onChange={(e) => setBody(e.target.value)} />
            <Button variant="primary" type="submit" busy={busy} disabled={!body.trim()}>{t('إرسال', 'Send')}</Button>
          </form>
        </div>
      )}
    </Load>
  )
}

export function MessagesPage() {
  const { id } = useParams()
  const { t, ago } = useI18n()
  const navigate = useNavigate()
  const query = useQuery(communicationApi, 'conversations')
  return (
    <>
      <PageHead title={t('الرسائل', 'Messages')}>
        {id && <Button className="mail-back" to="/app/messages">{t('كل المحادثات', 'All conversations')}</Button>}
        <select className="input" style={{ width: 'auto', maxWidth: 260 }} aria-label={t('محادثة جديدة', 'New conversation')} value="" onChange={(e) => navigate(`/app/messages/${e.target.value}`)}>
          <option value="">{t('محادثة جديدة', 'New conversation')}</option>
          {query.data?.contacts.map((c) => <option key={c.id} value={c.id}>{c.name} ({roleName(t)[c.role]})</option>)}
        </select>
      </PageHead>
      <section className={`panel mail ${id ? 'has-thread' : ''}`}>
        <Load query={query}>
          {({ conversations }) => (
            <nav className="mail-list" aria-label={t('المحادثات', 'Conversations')}>
              {conversations.length === 0 && <Empty title={t('لا محادثات بعد', 'No conversations yet')} text={t('اختر اسماً من «محادثة جديدة».', 'Pick a name under “New conversation”.')} />}
              {conversations.map((c) => <NavLink key={c.user.id} to={`/app/messages/${c.user.id}`}><Avatar name={c.user.name} photo={c.user.photo} /><div><div className="row between" style={{ flexWrap: 'nowrap' }}><strong>{c.user.name}</strong>{c.unread > 0 && String(c.user.id) !== id && <span className="count">{c.unread}</span>}</div><p>{c.last.body}</p><span className="muted small">{ago(c.last.created_at)}</span></div></NavLink>)}
            </nav>
          )}
        </Load>
        {id ? <Thread key={id} id={id} onSent={query.reload} /> : <div className="mail-thread"><Empty title={t('اختر محادثة', 'Choose a conversation')} /></div>}
      </section>
    </>
  )
}
