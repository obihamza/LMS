import { useEffect, useState } from 'react'
import { PagedList, Button, Empty, Panel } from '../../../components/ui/ui.jsx'
import { request } from '../../../services/api.js'
import { useI18n } from '../../../utils/i18n.js'

function Composer({ parent, send }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const label = parent ? t('اكتب ردّك', 'Write a reply') : t('اطرح سؤالاً على الشعبة', 'Ask your section a question')
  return <form className="stack" onSubmit={async (event) => {
    event.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    if (await send(text.trim(), parent)) setText('')
    setBusy(false)
  }}>
    <textarea className="input" rows={2} dir="auto" disabled={busy} aria-label={label} placeholder={label}
      maxLength={1500} value={text} onChange={e => setText(e.target.value)} />
    <div><Button type="submit" variant="primary" disabled={busy || !text.trim()}>
      {parent ? t('إرسال الرد', 'Post reply') : t('نشر السؤال', 'Post question')}
    </Button></div>
  </form>
}

export function SectionBoard({ section }) {
  return <Board key={section.id} url={'/sections/' + section.id + '/board'} />
}

function Board({ url }) {
  const { t, pct, num } = useI18n()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [postError, setPostError] = useState('')
  const [revision, refresh] = useState(0)
  useEffect(() => {
    let active = true
    let sequence = 0
    async function load() {
      const id = ++sequence
      try {
        const result = await request({ url })
        if (active && id === sequence) {
          setData(result)
          setError('')
        }
      } catch (e) {
        if (active && id === sequence) {
          setError(e.message)
          if (e.status === 403 || e.status === 401) setData(null)
        }
      }
    }
    load()
    const timer = setInterval(() => { if (!document.hidden) load() }, 15000)
    import.meta.hot?.on('board:changed', load)
    return () => {
      active = false
      clearInterval(timer)
      import.meta.hot?.off('board:changed', load)
    }
  }, [url, revision])

  async function send(body, parent_id) {
    try {
      await request({ url, method: 'post', body: { body, parent_id } })
      setPostError('')
      refresh(n => n + 1)
      return true
    } catch (e) {
      setPostError(e.message)
      return false
    }
  }
  const author = post => <><strong>{post.name}</strong> {post.role === 'instructor' && <span className="meta">{t('المدرّس', 'Instructor')}</span>}<p className="prose" dir="auto" style={{ overflowWrap: 'anywhere' }}>{post.body}</p></>
  const progress = data?.progress
  const badge = progress === 100 ? t('إتمام المساق', 'All lessons complete') : progress >= 50 ? t('منتصف الطريق', 'Halfway there') : t('أول درس', 'First lesson')
  return <div className="stack">
    {(error || postError) && <p role="alert">{postError || error}</p>}
    {!data && !error && <p role="status">{t('جارٍ التحميل…', 'Loading…')}</p>}
    {data && <div className="grid cols-main section-board">
        {data.writable && <Panel title={t('أسئلة الشعبة', 'Section Q&A')}>
          <p className="meta">{t('يظهر اسمك ومشاركتك لأعضاء الشعبة.', 'Your name and posts are visible to the section.')}</p>
          <Composer send={send} />
        </Panel>}
      <div className="stack board-posts">
        {!data.posts.length && <Empty title={t('لا أسئلة حتى الآن', 'No questions yet')} />}
        <PagedList items={data.posts.filter(p => !p.parent_id).reverse()}>{(visible) => (
          <div className="stack">
            {visible.map(question =>
              <Panel key={question.id}>
                {author(question)}
                <ul className="list">{data.posts.filter(p => p.parent_id === question.id).map(reply =>
                  <li key={reply.id}><div className="grow">{author(reply)}</div></li>)}</ul>
                {data.writable && <details><summary style={{ cursor: 'pointer' }}>{t('أضف ردّاً', 'Reply')}</summary>
                  <Composer parent={question.id} send={send} /></details>}
              </Panel>)}
          </div>
        )}</PagedList>
      </div>
      <aside><Panel title={t('إنجاز الدروس', 'Lesson leaderboard')}>
        {progress != null && <p>{progress > 0 ? '★ ' + badge : t('أكمل أول درس لكسب شارة', 'Complete a lesson to earn a badge')} · {pct(progress)}</p>}
        {data.rank && <p>{t('ترتيبك', 'Your rank')} {num(data.rank)}</p>}
        <p className="meta">{t('أعلى نسب إتمام الدروس في الشعبة دون أسماء', 'Highest lesson completion rates in this section, shown anonymously')}</p>
        <ul className="list">{data.leaders.map((value, i) => <li key={i}><strong>{num(data.leaders.indexOf(value) + 1)}</strong> {pct(value)}</li>)}</ul>
      </Panel></aside>
    </div>}
  </div>
}
