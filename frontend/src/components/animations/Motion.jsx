import { animate, m, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../utils/i18n.js'

const EASE = [0.22, 1, 0.36, 1]

/** Rises into place the first time it is scrolled to. */
export function Reveal({ as = 'div', delay = 0, children, ...rest }) {
  const Tag = m[as]
  const still = useReducedMotion()
  return <Tag initial={still ? false : { opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -12% 0px' }} transition={{ duration: 0.76, delay, ease: EASE }} {...rest}>{children}</Tag>
}

/** Headline whose lines slide up from behind an edge, one after the other. */
export function Lines({ lines, as: Tag = 'h1', className = '', delay = 0 }) {
  return (
    <Tag className={className}>
      {lines.map((line, i) => <span className="line" key={i}><span className="line-in" style={{ animationDelay: `${delay + i * 0.11}s` }}>{line}</span></span>)}
    </Tag>
  )
}

/** Counts up to a number once it is on screen. */
export function CountUp({ value }) {
  const { num } = useI18n()
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, margin: '-60px 0px' })
  const still = useReducedMotion()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!seen || still) return undefined
    const run = animate(0, value, { duration: 1.6, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) })
    return () => run.stop()
  }, [seen, still, value])
  return <span ref={ref} className="num">{num(still ? value : shown)}</span>
}
