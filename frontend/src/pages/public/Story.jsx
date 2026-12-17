import { Plus } from '@phosphor-icons/react'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Photo } from '../../components/common/Architecture.jsx'
import { useI18n } from '../../utils/i18n.js'

const clamp = x => Math.min(1, Math.max(0, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const wrap = x => ((x % 4) + 4) % 4

// One continuous position drives all four layers, including interrupted gestures.
function paintDeck(cards, position, direction) {
  cards.forEach((card, i) => {
    const depth = wrap(i - position)
    const leaving = depth > 3
    const q = leaving ? 4 - depth : depth
    let x, y, angle, tilt, scale, opacity
    if (leaving) {
      const lift = Math.sin(Math.PI * q)
      x = 43 * q + lift * 4
      y = -5 * lift + 5 * q
      angle = 14 * q
      tilt = -30 * q
      scale = 1 + .035 * lift - .095 * q
      opacity = 1 - smooth((q - .22) / .65)
    } else {
      const fan = q <= 1 ? q : q <= 2 ? 3 - 2 * q : q - 3
      x = 5 * fan
      y = -1.1 * q
      angle = 6 * fan
      tilt = -3 * fan
      scale = 1 - .025 * q
      opacity = 1 - smooth(q - 2)
    }
    card.style.zIndex = leaving ? 4 : 3 - Math.floor(q)
    card.style.opacity = opacity
    card.style.transform = `translate3d(${direction*x}%,${y}%,0) rotate(${direction*angle}deg) rotateY(${direction*tilt}deg) scale(${scale})`
    card.firstElementChild.style.transform = `scale(${1.015 + .075*q}) translateX(${-direction*x*.06}%)`
    card.lastElementChild.style.opacity = 1 - smooth(q * 2.4)
  })
}

export function Story() {
  const { t, lang } = useI18n()
  const [step, setStep] = useState(0)
  const still = useReducedMotion()
  const section = useRef(null)
  const start = useRef(null)
  const deck = useRef(null)
  const select = useRef(null)
  const steps = [
    ['classroom', t('تحضر المحاضرة، أو تشاهدها لاحقاً', 'Attend the lecture, or watch it later'), t('المحاضرات المصورة مرتبة حسب وحدات المساق. وما فاتك حضوره يبقى بانتظارك.', 'Recorded lectures follow the course modules. Whatever you missed is still there.')],
    ['study-group', t('تسلّم واجبك قبل الموعد', 'Hand in your work on time'), t('كل المواعيد في تقويم واحد، ومعايير التصحيح أمامك قبل أن تبدأ الحل.', 'Every deadline is in one calendar, with the grading criteria visible before you start.')],
    ['library', t('تقرأ ملاحظات المدرّس', 'Read what your instructor wrote'), t('تصلك العلامة مع توزيعها على المعايير وتعليق يشرح ما ينقصها.', 'Your grade comes with a score per criterion and a comment on what was missing.')],
    ['graduation', t('وتعرف أين تقف', 'And know where you stand'), t('صفحة إحصائيات خاصة بك: معدلك، حضورك، وموقعك من وسيط الشعبة دون أسماء.', 'A private statistics page with your average, attendance and position against the class median, without names.')],
  ]

  useEffect(() => {
    const el = section.current
    const cards = Array.from(deck.current.children)
    const direction = lang === 'ar' ? -1 : 1
    let position = 0, target = 0, velocity = 0, frame = 0, last = 0
    let top, travel, manualAt = null, active = -1, settle
    function activate(i) {
      if (active === i) return
      active = i
      setStep(i)
    }
    function tick(now) {
      frame = 0
      // Analytic critically damped spring keeps the same timing at 60 and 120 Hz.
      const dt = Math.min(.05, (now - last) / 1000)
      last = now
      const rate = manualAt === null ? 18 : 11
      const decay = Math.exp(-rate * dt)
      const delta = position - target
      const slope = velocity + rate * delta
      position = target + (delta + slope * dt) * decay
      velocity = (velocity - rate * slope * dt) * decay
      if (still || (Math.abs(position-target) < .0005 && Math.abs(velocity) < .004)) {
        position = target
        velocity = 0
      } else frame = requestAnimationFrame(tick)
      paintDeck(cards, position, direction)
      if (manualAt === null) activate(wrap(Math.round(position)))
    }
    function schedule() {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    function followScroll() {
      if (still || travel < 1) return
      if (manualAt !== null && Math.abs(window.scrollY - manualAt) < 24) return
      manualAt = null
      const p = clamp((window.scrollY - top) / travel) * 4
      // Hold each print briefly before sliding it off the stack.
      const next = smooth((p - .66) / .68) + smooth((p - 1.66) / .68) + smooth((p - 2.66) / .68)
      clearTimeout(settle)
      // Keep the nearest equivalent turn, including after a wrap-around swipe.
      target = next + 4 * Math.round((position - next) / 4)
      if (!Number.isInteger(target)) {
        settle = setTimeout(() => {
          target = Math.round(target)
          schedule()
        }, 115)
      }
      if (position === target && !velocity) return
      schedule()
    }
    function resize() {
      top = el.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(el.firstElementChild).top) || 0)
      travel = el.offsetHeight - el.firstElementChild.offsetHeight
      followScroll()
    }
    select.current = i => {
      clearTimeout(settle)
      manualAt = window.scrollY
      target = i + 4 * Math.round((position - i) / 4)
      activate(wrap(i))
      schedule()
    }
    resize()
    position = target
    activate(wrap(Math.round(position)))
    paintDeck(cards, position, direction)
    window.addEventListener('scroll', followScroll, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      clearTimeout(settle)
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', followScroll)
      window.removeEventListener('resize', resize)
    }
  }, [still, lang])
  const choose = i => select.current?.(i)
  const swipe = e => {
    if (start.current === null) return
    const distance = e.clientX - start.current
    start.current = null
    if (Math.abs(distance) > 45) choose(step + Math.sign(distance) * (lang === 'ar' ? 1 : -1))
  }
  return (
    <section className="story" ref={section}>
      <div className="container">
        <h2>{t('فصلك الدراسي،', 'Your term,')} <em>{t('خطوة بخطوة', 'step by step')}</em></h2>
        <div ref={deck} className="story-deck" onPointerDown={e => {
          start.current = e.clientX
          e.currentTarget.setPointerCapture(e.pointerId)
        }} onPointerCancel={() => { start.current = null }} onPointerUp={swipe} aria-hidden>
          {steps.map(([photo], i) => (
            <div className="story-print" key={photo}>
              <Photo name={photo} />
              <span dir="ltr">0{i+1}</span>
            </div>
          ))}
        </div>
        <div className="story-steps">
          <ol>
            {steps.map(([photo, title, text], i) => (
              <li key={photo} className={i === step ? 'now' : ''}>
                <button type="button" aria-expanded={i === step} aria-controls={`story-${i}`} onClick={() => choose(i)}>
                  <span dir="ltr">0{i+1}</span>{title}<Plus aria-hidden size={20} />
                </button>
                <div className="story-text" id={`story-${i}`} inert={i !== step}><p>{text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
