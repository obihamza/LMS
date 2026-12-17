import { useQuery } from '../../../hooks/useApi.js'
import { DecisionList } from '../components/DecisionList.jsx'
import { Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'

/** Requests from people only. The first page adds what the calendar raises. */
export function ApprovalsPage() {
  const { t } = useI18n()
  const query = useQuery(adminApi, 'dashboard')
  return (
    <>
      <PageHead title={t('الموافقات', 'Approvals')} text={t('حسابات المدرّسين والمساقات المقترحة، الأطول انتظاراً أولاً.', 'Instructor accounts and proposed courses, longest wait first.')} />
      <Load query={query}>{({ decisions }) => <Panel flush><DecisionList items={decisions.filter((d) => ['account', 'course'].includes(d.kind))} onDone={query.reload} /></Panel>}</Load>
    </>
  )
}
