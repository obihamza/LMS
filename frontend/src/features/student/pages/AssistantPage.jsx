import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Button, Empty, Field, Load, Note, PageHead } from '../../../components/ui/ui.jsx'
import { assistantApi } from '../../assistant/assistantSlice.js'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'

function Conversation({ sectionId }) {
  const { courseLabel, t } = useI18n()
  const query = useQuery(assistantApi, 'history', sectionId)
  const [turns, setTurns] = useState([])
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(null)
  const [ask, busy] = useAction(assistantApi, 'ask')
  const end = useRef(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [turns, pending, query.data])
  const submit = async (e) => {
    e.preventDefault()
    const text = question.trim()
    if (text.length < 3) return
    setPending(text)
    setQuestion('')
    const r = await ask({ id: sectionId, body: { question: text } })
    setPending(null)
    if (r.ok) setTurns((list) => [...list, r.data])
    else setQuestion(text)
  }
  return (
    <Load query={query}>
      {(data) => {
        const seen = new Set(data.turns.map((x) => x.id))
        const all = [...data.turns, ...turns.filter((x) => !seen.has(x.id))]
        return (
          <div className="stack">
            {!data.live && <Note>{t('خدمة التوليد غير مفعّلة على هذا الخادم. الإجابات مقتطفات من محتوى المساق مباشرة.', 'The generation service is not enabled on this server. Answers are excerpts taken directly from the course content.')}</Note>}
            <section className="panel mail-thread" style={{ height: '62vh' }}>
              <header className="panel-head"><h2>{t('المحادثة', 'Conversation')}</h2></header>
              <div className="bubbles" aria-live="polite">
                {all.length === 0 && !pending && <Empty title={t('اسأل عن أي درس', 'Ask about any lesson')} text={t('مثال: ما الفرق بين المصفوفة والقائمة المترابطة؟ المساعد يشرح ولا يحل الواجبات المقيّمة.', 'For example: how does an array differ from a linked list? It explains, and does not solve graded work.')} />}
                {all.map((x) => (
                  <div key={x.id} style={{ display: 'contents' }}>
                    <div className="bubble mine">{x.input}</div>
                    <div className="bubble">{x.output.answer}{x.output.lessons.length > 0 && <div className="small" style={{ marginTop: 8 }}>{t('من الدروس', 'From lessons')}: {x.output.lessons.map((l, i) => <span key={l.id}>{i > 0 && '، '}<Link to={`/app/lessons/${l.id}`}>{courseLabel(l.title)}</Link></span>)}</div>}</div>
                  </div>
                ))}
                {pending && <><div className="bubble mine">{pending}</div><div className="bubble muted">{t('جار البحث في المحتوى', 'Searching the content')}</div></>}
                <div ref={end} />
              </div>
              <form className="composer" onSubmit={submit}>
                <Field label={<span className="sr-only">{t('سؤالك', 'Your question')}</span>} as="textarea" rows={1} maxLength={1000} placeholder={t('اكتب سؤالك', 'Type your question')} value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e) }} />
                <Button variant="primary" type="submit" busy={busy} disabled={question.trim().length < 3}>{t('اسأل', 'Ask')}</Button>
              </form>
            </section>
            <p className="muted small">{t('راجع الإجابات مع محتوى المساق. لا يُرسل اسمك أو رقمك الجامعي إلى الخدمة.', 'Check answers against the course content. Your name and student number are never sent to the service.')}</p>
          </div>
        )
      }}
    </Load>
  )
}

export function AssistantPage() {
  const { id } = useParams()
  const { t, name } = useI18n()
  const navigate = useNavigate()
  const query = useQuery(coursesApi, 'list')
  return (
    <>
      <PageHead title={t('المساعد الدراسي', 'Study assistant')} text={t('يجيب من محتوى المساق الذي تختاره.', 'Answers from the content of the course you choose.')} />
      <Load query={query}>
        {({ current }) => {
          const chosen = id ?? (current[0] && String(current[0].id))
          if (!chosen) return <Empty title={t('تحتاج مساقاً في الفصل الحالي', 'You need a course this term')} />
          return (
            <>
              <div className="filters"><select className="input" aria-label={t('المساق', 'Course')} value={chosen} onChange={(e) => navigate(`/app/assistant/${e.target.value}`)}>{current.map((s) => <option key={s.id} value={s.id}>{name(s.course)}</option>)}</select></div>
              <Conversation key={chosen} sectionId={chosen} />
            </>
          )
        }}
      </Load>
    </>
  )
}
