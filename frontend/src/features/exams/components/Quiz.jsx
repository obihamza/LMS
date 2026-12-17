import { useCallback, useEffect, useRef, useState } from 'react'
import { useAction } from '../../../hooks/useApi.js'
import { Button, Confirm, Field, Panel } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { useI18n } from '../../../utils/i18n.js'

export function Quiz({ assessment, running, serverTime, onDone }) {
  const { t, num } = useI18n()
  const [answers, setAnswers] = useState(running.answers ?? {})
  const [finish, busy] = useAction(assessmentsApi, 'finish')
  const [asking, setAsking] = useState(false)
  const [saved, setSaved] = useState(true)
  // The server clock decides. The offset corrects a wrong clock on the student's device.
  const [end] = useState(() => {
    const offset = Date.now() - new Date(serverTime).getTime()
    const byDuration = assessment.duration_minutes ? new Date(running.started_at).getTime() + assessment.duration_minutes * 60000 : Infinity
    return Math.min(byDuration, new Date(assessment.due_at).getTime()) + offset
  })
  const [left, setLeft] = useState(() => Math.max(0, Math.round((end - Date.now()) / 1000)))
  const latest = useRef(answers)
  const sent = useRef(false)

  const handIn = useCallback(async () => {
    if (sent.current) return
    sent.current = true
    const result = await finish({ id: running.id, body: { answers: latest.current, final: true } })
    if (!result.ok) sent.current = false
    onDone()
  }, [finish, running.id, onDone])

  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000)
    return () => clearInterval(timer)
  }, [end])
  useEffect(() => {
    if (left === 0) handIn()
  }, [left, handIn])
  useEffect(() => {
    latest.current = answers
    if (saved) return undefined
    const timer = setTimeout(async () => setSaved((await finish({ id: running.id, body: { answers, final: false } }, { quiet: true })).ok), 1200)
    return () => clearTimeout(timer)
  }, [answers, saved, finish, running.id])

  const answer = (id, value) => {
    setSaved(false)
    setAnswers((current) => ({ ...current, [id]: value }))
  }
  const empty = running.questions.filter((q) => !answers[q.id]?.trim()).length
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <div className="stack">
      <div className={`timer ${left < 60 ? 'low' : ''}`}><span>{saved ? t('إجاباتك محفوظة', 'Answers saved') : t('جار الحفظ', 'Saving')}</span>{left < 86400 && <span>{t('الوقت المتبقي', 'Time left')} <strong role="timer">{clock}</strong></span>}</div>
      <Panel flush>
        {running.questions.map((q, index) => (
          <fieldset key={q.id} className="question">
            <legend>{num(index + 1)}. {q.body} <span className="muted small">({t(`${num(q.points)} نقطة`, `${q.points} pt`)})</span></legend>
            {q.type === 'short'
              ? <Field label={<span className="sr-only">{t('إجابتك', 'Your answer')}</span>} as="textarea" value={answers[q.id] ?? ''} maxLength={5000} onChange={(e) => answer(q.id, e.target.value)} />
              : q.options.map((o) => <label key={o} className="option"><input type="radio" name={`q${q.id}`} checked={answers[q.id] === o} onChange={() => answer(q.id, o)} />{o}</label>)}
          </fieldset>
        ))}
      </Panel>
      <div><Button variant="primary" onClick={() => setAsking(true)}>{t('إنهاء وتسليم', 'Finish and submit')}</Button></div>
      {asking && <Confirm title={t('تسليم الكويز؟', 'Submit the quiz?')} text={empty ? t(`بقي ${num(empty)} من الأسئلة دون إجابة.`, `${empty} questions are unanswered.`) : t('أجبت عن جميع الأسئلة.', 'You answered every question.')} tone="primary" action={t('تسليم', 'Submit')} busy={busy} onClose={() => setAsking(false)} onConfirm={handIn} />}
    </div>
  )
}
