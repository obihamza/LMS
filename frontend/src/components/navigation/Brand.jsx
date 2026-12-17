import { Mark } from '../../assets/Mark.jsx'
import { useI18n } from '../../utils/i18n.js'

export function Brand() {
  const { t } = useI18n()
  return <span className="brand"><Mark /><span>{t('جامعة فيلمونت', 'Velmont University')}</span></span>
}
