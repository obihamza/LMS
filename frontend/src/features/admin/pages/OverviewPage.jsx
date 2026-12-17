import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { useQuery } from '../../../hooks/useApi.js'
import { CenterFocus } from '../components/CenterFocus.jsx'
import { Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { can } from '../../../utils/permissions.js'

export function OverviewPage() {
  const { t, name, fullDate } = useI18n()
  const user = useSelector((state) => state.auth.user)
  const query = useQuery(adminApi, 'dashboard', can(user, 'accounts', 'admins', 'courses', 'enrollment') ? undefined : false)
  const term = query.data?.term

  return (
    <>
      <PageHead title={t(`مرحبًا ${user.name}`, `Hello, ${user.name}`)} text={term && `${name(term)} · ${fullDate(term.starts_on)} – ${fullDate(term.ends_on)}`} />
      {can(user, 'accounts', 'admins', 'courses', 'enrollment') ? <Load query={query}>
        {({ decisions }) => (
          <div className="stack">
            <CenterFocus items={decisions} />
            {decisions.length > 0 && <div id="decisions">
              <Panel title={t('قرارات بانتظار المراجعة', 'Decisions awaiting review')} flush>
                <ul className="list">{decisions.map((item, index) => (
                  <li key={index}><Link to={item.path}>{item.person ?? (name(item) || t('تحديد الفصل الحالي', 'Set the current term'))}</Link></li>
                ))}</ul>
              </Panel>
            </div>}
          </div>
        )}
      </Load> : <Panel>{t('ما في صلاحيات إدارية معيّنة لهذا الحساب.', 'This account has no administrative permissions assigned.')}</Panel>}
    </>
  )
}
