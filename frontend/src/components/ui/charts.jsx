import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useI18n } from '../../utils/i18n.js'
import { Table as TableIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Modal, Table } from './ui.jsx'

const tick = { fill: 'var(--ink-2)', fontSize: 12.5 }
// Axis labels are SVG text, which ignores the page direction.
const axisText = (value) => (/[\u0600-\u06ff]/.test(value) ? `\u2067${value}\u2069` : value)

function Tip({ active, payload, label, format, names }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip" dir="auto">
      <strong>{payload[0].payload.tip ?? label}</strong>
      {payload.map((p) => <div key={p.dataKey}>{names?.[p.dataKey] && `${names[p.dataKey]}: `}{format(p.value)}</div>)}
    </div>
  )
}

/** The same numbers as a table, for screen readers and anyone who prefers it. */
export function ChartTable({ title, ...props }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button small className="chart-table-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <TableIcon size={17} aria-hidden />{t('عرض كجدول', 'View as table')}
      </Button>
      {open && createPortal(
        <Modal title={title} onClose={() => setOpen(false)} wide>
          <div className="chart-table">
            <Table sizes={[5, 10, 20, 50]} {...props} />
          </div>
        </Modal>,
        document.body
      )}
    </>
  )
}

function DataTable({ rows, x, series, format }) {
  const { lang } = useI18n()
  const title = series.map((s) => s.label).join(lang === 'ar' ? '، ' : ', ')
  return (
    <ChartTable title={title} rowKey={x.key} rows={rows} columns={[
      { key: x.key, label: x.label, render: (r) => r.tip ?? r[x.key] },
      ...series.map((s) => ({ key: s.key, label: s.label, num: true, render: (r) => format(r[s.key]) })),
    ]} />
  )
}

/** series: [{ key, label, color? }], x: { key, label } */
export function Lines({ rows, x, series, domain = [0, 100], format = (v) => v, height = 230, reference }) {
  const { lang } = useI18n()
  const rtl = lang === 'ar'
  const colors = ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-2)']
  return (
    <figure>
      {series.length > 1 && <div className="legend">{series.map((s, i) => <span key={s.key}><i style={{ background: colors[i] }} />{s.label}</span>)}</div>}
      <div className="chart" role="img" aria-label={series.map((s) => s.label).join('، ')}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={rows} margin={{ top: 16, right: 16, left: 16, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={x.key} tickFormatter={axisText} reversed={rtl} tick={tick} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} interval={rows.length <= 3 ? 0 : 'preserveStartEnd'} minTickGap={18} padding={rows.length <= 3 ? { left: 56, right: 56 } : { left: 30, right: 30 }} />
            <YAxis orientation={rtl ? 'right' : 'left'} domain={domain} tick={tick} tickLine={false} axisLine={false} width={34} />
            <Tooltip content={<Tip format={format} names={Object.fromEntries(series.map((s) => [s.key, s.label]))} />} cursor={{ stroke: 'var(--line-strong)' }} />
            {reference && <ReferenceLine y={reference.value} stroke="var(--ink-3)" strokeDasharray="6 4" strokeWidth={1.5} label={{ value: reference.label, position: rtl ? 'insideTopRight' : 'insideTopLeft', fill: 'var(--ink-2)', fontSize: 12 }} />}
            {series.map((s, i) => <Line key={s.key} dataKey={s.key} stroke={colors[i]} strokeWidth={2} dot={rows.length <= 12 ? { r: 4, fill: colors[i], stroke: '#fff', strokeWidth: 2 } : false} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable rows={rows} x={x} series={series} format={format} />
    </figure>
  )
}

/** Vertical columns for ordered groups such as score ranges or weeks. */
export function Columns({ rows, x, series, format = (v) => v, height = 230, domain }) {
  const { lang } = useI18n()
  const rtl = lang === 'ar'
  return (
    <figure>
      <div className="chart" role="img" aria-label={series.label}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={rows} margin={{ top: 22, right: 8, left: 8, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={x.key} tickFormatter={axisText} reversed={rtl} tick={tick} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} interval="preserveStartEnd" />
            <YAxis orientation={rtl ? 'right' : 'left'} tick={tick} tickLine={false} axisLine={false} width={34} allowDecimals={false} domain={domain} />
            <Tooltip content={<Tip format={format} />} cursor={{ fill: 'rgb(23 24 27 / 5%)' }} />
            <Bar dataKey={series.key} fill="var(--chart-1)" maxBarSize={24} radius={[2, 2, 0, 0]} isAnimationActive={false}>
              {rows.length <= 8 && <LabelList dataKey={series.key} position="top" formatter={(v) => (v ? format(v) : '')} fill="var(--ink)" fontSize={12.5} />}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable rows={rows} x={x} series={[series]} format={format} />
    </figure>
  )
}

/** Horizontal bars for named items. Plain markup keeps long Arabic names readable. */
export function Bars({ rows, format = (v) => v, max }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.key ?? r.label} title={r.tip}>
          <span className="bars-label">{r.label}{r.note && <small>{r.note}</small>}</span>
          <span className="bars-track"><span style={{ width: `${(r.value / top) * 100}%` }} /></span>
          <span className="bars-value num">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** One whole split into parts. parts: [{ label, value, color }] */
export function Split({ parts }) {
  const { num } = useI18n()
  const total = parts.reduce((sum, p) => sum + p.value, 0)
  if (!total) return null
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="segments" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join('، ')}>
        {parts.filter((p) => p.value > 0).map((p) => <div key={p.label} title={`${p.label}: ${num(p.value)}`} style={{ flexGrow: p.value, flexBasis: 0, background: p.color, }}>{p.value / total > 0.09 && num(p.value)}</div>)}
      </div>
      <div className="legend">{parts.map((p) => <span key={p.label}><i className="box" style={{ background: p.color }} />{p.label}{p.value / total <= 0.09 && ` (${num(p.value)})`}</span>)}</div>
    </div>
  )
}
