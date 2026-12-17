import { ArrowLeft } from '@phosphor-icons/react'
import { useReducedMotion } from 'motion/react'
import { useRef } from 'react'
import { useSelector } from 'react-redux'
import { Lines } from '../../components/animations/Motion.jsx'
import { Button } from '../../components/ui/ui.jsx'
import { useI18n } from '../../utils/i18n.js'
import { College } from './College.jsx'

export function Hero({ faculties = [] }) {
  const { t, name } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const still = useReducedMotion()
  const hero = useRef(null)
  // Keep the four architectural models paired with their faculty codes.
  const labels = ['FBA', 'FEN', 'FAS', 'FIT'].map((code, index) => {
    const faculty = faculties.find((item) => item.code === code)
    return faculty ? name(faculty).replace(/^Faculty of /i, '') : t('الطابق', 'Floor') + ' ' + (index + 1)
  })
  return (
    <section ref={hero} className="campus-scroll" data-still={!!still}><div className="hero">
      <div className="container campus-inner">
        <div className="hero-copy">
          <Lines delay={0.12} lines={[t('دراستك كلها', 'Your studies,'), <>{t('في', 'in')} <em>{t('مكان واحد', 'one place')}</em></>]} />
          <p className="rise">{t('محاضراتك المصوّرة، واجباتك، علاماتك وحضورك، مرتّبة حسب المساق. والمدرّس يتابع تقدّمك من الصفحة نفسها.', 'Recorded lectures, coursework, grades and attendance, arranged by course. Your instructors follow your progress in the same place.')}</p>
          <div className="row rise">
            <Button variant="primary" to={user ? '/app' : '/login'}>{user ? t('افتح بوابتي', 'Open my portal') : t('ادخل إلى بوابتك', 'Sign in to your portal')}<ArrowLeft size={20} className="go" aria-hidden /></Button>
            <Button to="/catalog">{t('تصفّح المساقات', 'Browse courses')}</Button>
          </div>
        </div>

        <College hero={hero} labels={labels} still={still} />
      </div>
    </div></section>
  )
}
