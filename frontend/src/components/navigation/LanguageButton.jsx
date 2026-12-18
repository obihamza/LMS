import { useDispatch } from 'react-redux'
import { setLanguage } from '../../store/uiSlice.js'
import { useI18n } from '../../utils/i18n.js'

export function LanguageButton() {
  const dispatch = useDispatch()
  const { lang } = useI18n()
  const next = lang === 'ar' ? 'en' : 'ar'
  return <button type="button" className="btn btn-quiet btn-small" lang={next} onClick={() => dispatch(setLanguage(next))}>{next === 'en' ? 'English' : 'العربية'}</button>
}
