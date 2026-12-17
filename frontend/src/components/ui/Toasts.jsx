import { X } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toastClosed } from '../../store/uiSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { IconButton } from './ui.jsx'

function Toast({ id, text, tone }) {
  const dispatch = useDispatch()
  const { t } = useI18n()
  useEffect(() => {
    const timer = setTimeout(() => dispatch(toastClosed(id)), tone === 'bad' ? 9000 : 5000)
    return () => clearTimeout(timer)
  }, [dispatch, id, tone])
  return (
    <div className={`toast ${tone}`}>
      <p>{text}</p>
      <IconButton label={t('إغلاق', 'Dismiss')} onClick={() => dispatch(toastClosed(id))}><X size={16} /></IconButton>
    </div>
  )
}

export function Toasts() {
  const toasts = useSelector((state) => state.ui.toasts)
  return <div className="toasts" role="status" aria-live="polite">{toasts.map((item) => <Toast key={item.id} {...item} />)}</div>
}
