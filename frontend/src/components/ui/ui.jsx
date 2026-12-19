import { CheckCircle, Info, Star, WarningCircle, X } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../utils/i18n.js'

export function Button({ variant, small, to, href, className = '', busy, children, ...rest }) {
  const classes = `btn ${variant ? `btn-${variant}` : ''} ${small ? 'btn-small' : ''} ${className}`
  if (to) return <Link to={to} className={classes} {...rest}>{children}</Link>
  if (href) return <a href={href} className={classes} {...rest}>{children}</a>
  return <button type="button" className={classes} {...rest} disabled={busy || rest.disabled} aria-busy={busy || undefined}>{children}</button>
}

export function IconButton({ label, children, ...rest }) {
  return <button type="button" className="icon-btn" aria-label={label} title={label} {...rest}>{children}</button>
}

export function Panel({ title, action, children, flush, className = '', as: Tag = 'section' }) {
  return (
    <Tag className={`panel ${className}`}>
      {title && <header className="panel-head"><h2>{title}</h2>{action}</header>}
      {flush ? children : <div className="panel-body">{children}</div>}
    </Tag>
  )
}

export function PageHead({ title, text, children }) {
  useEffect(() => {
    document.title = title
  }, [title])
  return (
    <header className="page-head">
      <svg className="head-arches" viewBox="0 0 200 150" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>{[92, 76, 60, 44, 28].map((r) => <path key={r} pathLength="1" d={`M${100 - r} 150V100a${r} ${r} 0 0 1 ${2 * r} 0v50`} />)}</svg>
      <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
      {children && <div className="row">{children}</div>}
    </header>
  )
}

/** Takes a [label, tone] pair from lib/labels.js */
export function Status({ value }) {
  return value ? <span className={`status ${value[1]}`}>{value[0]}</span> : null
}

export function Note({ tone = '', children }) {
  const Icon = tone === 'ok' ? CheckCircle : tone ? WarningCircle : Info
  return <div className={`note ${tone}`} role={tone === 'bad' ? 'alert' : undefined}><Icon size={18} aria-hidden /><div>{children}</div></div>
}

export function Field({ label, hint, error, as = 'input', children, className = '', ...rest }) {
  const id = useId()
  const Tag = children ? 'select' : as
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>{label}</label>
      <Tag id={id} className="input" aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...rest}>{children}</Tag>
      {error ? <p className="field-error" id={`${id}-note`}>{error}</p> : hint && <p className="field-hint" id={`${id}-note`}>{hint}</p>}
    </div>
  )
}

export function Check({ label, ...rest }) {
  return <label className="check"><input type="checkbox" {...rest} />{label}</label>
}

export function Stats({ items }) {
  return (
    <dl className="stats">
      {items.filter(Boolean).map(({ label, value, note }) => (
        <div className="stat" key={label}><dt>{label}</dt><dd>{value}{note && <small>{note}</small>}</dd></div>
      ))}
    </dl>
  )
}

export function Meter({ label, value, display, tone = '' }) {
  const share = Math.max(0, Math.min(100, value ?? 0))
  return (
    <div className={`meter ${tone}`}>
      <div className="meter-head"><span>{label}</span><strong className="num">{display}</strong></div>
      <div className="meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}><div className="meter-fill" style={{ width: `${share}%` }} /></div>
    </div>
  )
}

export function Rating({ value, count }) {
  const { t, num } = useI18n()
  if (!value) return <span className="muted small">{t('لا تقييمات بعد', 'No ratings yet')}</span>
  return (
    <span className="stars">
      <Star size={15} weight="fill" aria-hidden />{num(value)}<span className="sr-only">{t('من 5', 'out of 5')}</span>
      {count > 0 && <span className="muted small">({num(count)})</span>}
    </span>
  )
}

export function StarInput({ label, value, onChange }) {
  const name = useId()
  const { t } = useI18n()
  return (
    <div className="field">
      <span id={name}>{label}</span>
      <fieldset className="star-input" aria-labelledby={name}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= value ? 'on' : ''}>
            <input className="sr-only" type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} aria-label={t(`${n} من 5`, `${n} out of 5`)} />
            <Star size={24} weight="fill" aria-hidden />
          </label>
        ))}
      </fieldset>
    </div>
  )
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  const { t } = useI18n()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="panel-head"><h2>{title}</h2><IconButton label={t('إغلاق', 'Close')} onClick={onClose}><X size={18} /></IconButton></header>
      <div className="panel-body">{children}</div>
    </dialog>
  )
}

export function Confirm({ title, text, action, onConfirm, onClose, busy, tone = 'danger' }) {
  const { t } = useI18n()
  return (
    <Modal title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant={tone} busy={busy} onClick={onConfirm}>{action}</Button></div>
    </Modal>
  )
}

export function Empty({ title, text, children }) {
  return <div className="empty"><h3>{title}</h3>{text && <p>{text}</p>}{children}</div>
}

function Loading() {
  const { t } = useI18n()
  return (
    <div className="stack" role="status">
      <span className="sr-only">{t('جار التحميل', 'Loading')}</span>
      <div className="skeleton" style={{ height: 34, width: '38%' }} /><div className="skeleton" style={{ height: 96 }} /><div className="skeleton" style={{ height: 260 }} />
    </div>
  )
}

export function Problem({ error, onRetry }) {
  const { t } = useI18n()
  const titles = {
    403: t('لا تملك صلاحية الوصول', 'You do not have access'), 404: t('الصفحة غير موجودة', 'Page not found'),
  }
  return (
    <div className="panel">
      <Empty title={titles[error?.status] ?? t('تعذر تحميل البيانات', 'Could not load this page')} text={{ 403: t('هذه الصفحة لا تخص حسابك.', 'This page does not belong to your account.'), 404: t('ربما نُقلت أو حُذفت.', 'It may have been moved or removed.') }[error?.status] ?? error?.message}>
        <div className="row">
          {onRetry && ![403, 404].includes(error?.status) && <Button variant="primary" onClick={onRetry}>{t('إعادة المحاولة', 'Try again')}</Button>}
          <Button to="/app">{t('العودة إلى الرئيسية', 'Back to home')}</Button>
        </div>
      </Empty>
    </div>
  )
}

/** Wraps a query: loading, failure, then the page. */
export function Load({ query, children }) {
  if (query.data) return children(query.data)
  if (query.error) return <Problem error={query.error} onRetry={query.reload} />
  return <Loading />
}

const rowSizes = [10, 15, 20, 25, 50]

export function PageSize({ value, sizes = rowSizes, onChange }) {
  const { t, num } = useI18n()
  return (
    <label className="page-size small">
      {t('عدد العناصر في الصفحة', 'Show per page')}
      <select className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {sizes.map((n) => <option key={n} value={n}>{num(n)}</option>)}
      </select>
    </label>
  )
}

export function PagedList({ items, children, sizes = rowSizes }) {
  const [size, setSize] = useState(sizes[0])
  const [page, setPage] = useState(1)
  const top = useRef(null)
  const last = Math.ceil(items.length / size)
  const current = Math.max(1, Math.min(page, last))
  const move = (n) => {
    setPage(n)
    top.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <>
      <div className="paged-items" ref={top}>
        {children(items.slice((current - 1) * size, current * size))}
      </div>
      <Pager sizes={sizes} page={{ current_page: current, last_page: last, total: items.length, per_page: size }}
        onPage={move} onSize={(n) => { setSize(n); move(1) }} />
    </>
  )
}

export function Pager({ page, onPage, onSize, sizes = rowSizes }) {
  const { t, num } = useI18n()
  if (page.last_page <= 1 && (!onSize || page.total <= sizes[0])) return null
  return (
    <nav className="row between panel-body" aria-label={t('الصفحات', 'Pages')}>
      {onSize && <PageSize sizes={sizes} value={page.per_page} onChange={onSize} />}
      <label className="page-size small">
        {t('صفحة', 'Page')}
        <select className="input" aria-label={t('انتقل إلى صفحة', 'Go to page')} value={page.current_page}
          disabled={page.last_page <= 1} onChange={(e) => onPage(Number(e.target.value))}>
          {Array.from({ length: page.last_page }, (_, i) => <option key={i} value={i + 1}>{num(i + 1)}</option>)}
        </select>
        {t(`من ${num(page.last_page)}`, `of ${page.last_page}`)}
      </label>
      <div className="row">
        <Button small disabled={page.current_page <= 1} onClick={() => onPage(page.current_page - 1)}>{t('السابق', 'Previous')}</Button>
        <Button small disabled={page.current_page >= page.last_page} onClick={() => onPage(page.current_page + 1)}>{t('التالي', 'Next')}</Button>
      </div>
    </nav>
  )
}

export function Avatar({ name = '', photo, large }) {
  return <span className={`avatar ${large ? 'large' : ''}`} aria-hidden>{photo ? <img src={photo} alt="" /> : name.replace(/^د\. /, '').charAt(0)}</span>
}

/** columns: [{ key, label, render?, num? }] */
export function Table({ rows, paginate = true, sizes = rowSizes, ...props }) {
  if (!paginate || rows.length <= sizes[0]) return <TableRows {...props} rows={rows} />
  return <PagedList items={rows} sizes={sizes}>{(visible) => <TableRows {...props} rows={visible} />}</PagedList>
}

function TableRows({ columns, rows, empty, rowKey = 'id', caption }) {
  const { t } = useI18n()
  if (!rows.length) return <Empty title={empty ?? t('لا توجد سجلات', 'No records')} />
  return (
    <div className="table-wrap">
      <table className="table stacks">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col">{c.label || <span className="sr-only">{t('إجراءات', 'Actions')}</span>}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row[rowKey] ?? index}>{columns.map((c) => <td key={c.key} data-label={typeof c.label === 'string' ? c.label : undefined} className={c.num ? 'num' : c.label ? '' : 'actions'}>{c.render ? c.render(row) : row[c.key]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
