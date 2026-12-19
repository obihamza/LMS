import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { Button, Check, Confirm, Field, Load, Modal, Note, PageHead, Pager, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { catalogApi } from '../../courses/catalogSlice.js'
import { toFormData } from '../../../services/api.js'
import { useI18n } from '../../../utils/i18n.js'
import { roleName, userStatus } from '../../../utils/labels.js'
import { can, permissionNames } from '../../../utils/permissions.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

/** The account types this person may create and edit. */
const manageable = (t, me) => Object.entries(roleName(t)).filter(([role]) => can(me, role === 'admin' ? 'admins' : 'accounts'))

function Permissions({ value, error, locked, onChange }) {
  const { t } = useI18n()
  return (
    <fieldset className="permissions" disabled={locked}>
      <legend className="field-label">{t('الصلاحيات', 'Permissions')}</legend>
      {locked && <p className="field-hint">{t('لا يمكنك تغيير صلاحياتك بنفسك.', 'You cannot change your own permissions.')}</p>}
      {error && <p className="field-error">{error}</p>}
      <div className="permission-list">
        {Object.entries(permissionNames(t)).map(([key, [label, note]]) => (
          <Check key={key} checked={value.includes(key)} onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((k) => k !== key))} label={<span><strong>{label}</strong><span className="muted small">{note}</span></span>} />
        ))}
      </div>
    </fieldset>
  )
}

function UserForm({ user, onClose, onDone }) {
  const { t, name } = useI18n()
  const me = useSelector((s) => s.auth.user)
  const p = user?.student_profile ?? user?.instructor_profile
  const roles = manageable(t, me)
  const departments = useQuery(catalogApi, 'departments')
  const form = useForm({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: user?.role ?? roles[0][0], department_head: user?.permissions?.includes('department_head') ?? false, permissions: user?.permissions ?? [], password: '', department_id: p?.department_id ?? '', student_number: p?.student_number ?? '', level: p?.level ?? 1, rank: p?.rank ?? '' })
  const [save, busy] = useAction(adminApi, user ? 'updateUser' : 'addUser')
  const { role } = form.values
  const submit = async (e) => {
    e.preventDefault()
    const body = Object.fromEntries(Object.entries(form.values).map(([k, v]) => [k, v === '' ? null : v]))
    if (role !== 'admin') delete body.permissions
    if (role !== 'instructor' || !can(me, 'admins')) delete body.department_head
    const r = await save({ id: user?.id, body })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal title={user ? t('تعديل الحساب', 'Edit account') : t('حساب جديد', 'New account')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label={t('الاسم', 'Name')} required maxLength={120} {...form.bind('name')} /><Field label={t('البريد', 'Email')} type="email" dir="ltr" required {...form.bind('email')} />
          <Field label={t('نوع الحساب', 'Account type')} disabled={Boolean(user)} hint={user && t('لا يتغير بعد الإنشاء.', 'Fixed after creation.')} {...form.bind('role')}>{roles.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
          <Field label={t('الهاتف', 'Phone')} type="tel" dir="ltr" maxLength={30} {...form.bind('phone')} />
          {role !== 'admin' && <Field label={t('القسم', 'Department')} required {...form.bind('department_id')}><option value="">{t('اختر القسم', 'Choose a department')}</option>{departments.data?.faculties.map((f) => <optgroup key={f.id} label={name(f)}>{f.departments.map((d) => <option key={d.id} value={d.id}>{name(d)}</option>)}</optgroup>)}</Field>}
          {role === 'student' && <><Field label={t('الرقم الجامعي', 'Student number')} dir="ltr" hint={!user && t('اتركه فارغاً ليُنشأ تلقائياً.', 'Leave empty to generate one.')} {...form.bind('student_number')} /><Field label={t('السنة الدراسية', 'Year')} type="number" min="1" max="6" {...form.bind('level')} /></>}
          {role === 'instructor' && <Field label={t('الرتبة الأكاديمية', 'Academic rank')} maxLength={60} {...form.bind('rank')} />}
          <Field label={user ? t('كلمة مرور جديدة (اختياري)', 'New password (optional)') : t('كلمة مرور مبدئية', 'Initial password')} type="password" autoComplete="new-password" dir="ltr" required={!user} {...form.bind('password')} />
        </div>
        {role === 'instructor' && can(me, 'admins') && (
          <Check label={t('رئيس القسم · مراجعة المقترحات وعرض تقارير القسم المحدد', 'Department Head · Review proposals and view reports for the selected department')}
            checked={form.values.department_head} onChange={(e) => form.set('department_head', e.target.checked)} />
        )}
        {role === 'admin' && <Permissions value={form.values.permissions} error={form.errors.permissions} locked={user?.id === me.id} onChange={(value) => form.set('permissions', value)} />}
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}

function ImportForm({ onClose, onDone }) {
  const { t, num } = useI18n()
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [send, busy] = useAction(adminApi, 'importUsers')
  const submit = async (e) => {
    e.preventDefault()
    const r = await send({ body: toFormData({ file }) }, { quiet: false })
    if (r.ok) setResult(r.data)
  }
  return (
    <Modal wide title={t('استيراد مستخدمين من CSV', 'Import users from CSV')} onClose={result ? onDone : onClose}>
      {!result ? (
        <form className="stack" onSubmit={submit}>
          <p>{t('السطر الأول عناوين الأعمدة بهذا الترتيب، ورمز القسم مثل CS:', 'The first line holds the headers in this order. Department is a code such as CS:')}</p>
          <code dir="ltr" className="note">name,email,role,department,number</code>
          <Field label={t('ملف CSV', 'CSV file')} type="file" accept=".csv" required onChange={(e) => setFile(e.target.files[0])} />
          <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy} disabled={!file}>{t('استيراد', 'Import')}</Button></div>
        </form>
      ) : (
        <div className="stack">
          <Note tone={result.errors.length ? 'warn' : 'ok'}>{result.summary}</Note>
          {result.created.length > 0 && <><p>{t('كلمات المرور المؤقتة تظهر مرة واحدة الآن. سلّمها لأصحابها واطلب تغييرها.', 'Temporary passwords are shown once. Hand them over and ask for a change.')}</p><Table paginate={false} rowKey="email" rows={result.created} columns={[{ key: 'name', label: t('الاسم', 'Name') }, { key: 'email', label: t('البريد', 'Email') }, { key: 'password', label: t('كلمة المرور المؤقتة', 'Temporary password'), render: (r) => <code dir="ltr">{r.password}</code> }]} /></>}
          {result.errors.length > 0 && <Table rowKey="line" rows={result.errors} columns={[{ key: 'line', label: t('السطر', 'Line'), num: true, render: (r) => num(r.line) }, { key: 'message', label: t('السبب', 'Reason') }]} />}
          <div className="modal-foot"><Button variant="primary" onClick={onDone}>{t('تم', 'Done')}</Button></div>
        </div>
      )}
    </Modal>
  )
}

export function UsersPage() {
  const { t, name, num } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const me = user.id
  const total = Object.keys(permissionNames(t)).length
  const roles = manageable(t, user)
  const [params] = useSearchParams()
  const [filters, setFilters] = useState({ search: '', role: '', status: params.get('status') ?? '', page: 1 })
  const query = useQuery(adminApi, 'users', { ...filters, search: useDebounced(filters.search) })
  const [open, setOpen] = useState(null)
  const [setStatus, busy] = useAction(adminApi, 'setStatus')
  const [remove, removing] = useAction(adminApi, 'deleteUser')
  const [restore, restoring] = useAction(adminApi, 'restoreUser')
  const set = (key, value) => setFilters((f) => ({ ...f, page: 1, [key]: value }))
  const done = () => {
    setOpen(null)
    query.reload()
  }
  return (
    <>
      <PageHead title={t('المستخدمون', 'Users')}>{can(user, 'accounts') && <Button onClick={() => setOpen({ kind: 'import' })}>{t('استيراد CSV', 'Import CSV')}</Button>}<Button variant="primary" onClick={() => setOpen({ kind: 'form' })}>{t('حساب جديد', 'New account')}</Button></PageHead>
      <div className="filters">
        <input className="input grow" type="search" aria-label={t('بحث', 'Search')} placeholder={t('الاسم أو البريد أو الرقم الجامعي', 'Name, email or student number')} value={filters.search} onChange={(e) => set('search', e.target.value)} />
        <select className="input" aria-label={t('نوع الحساب', 'Account type')} value={filters.role} onChange={(e) => set('role', e.target.value)}><option value="">{t('كل الأنواع', 'All types')}</option>{roles.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className="input" aria-label={t('الحالة', 'Status')} value={filters.status} onChange={(e) => set('status', e.target.value)}><option value="">{t('كل الحالات', 'All statuses')}</option>{Object.entries(userStatus(t)).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}<option value="deleted">{t('محذوف', 'Deleted')}</option></select>
      </div>
      <Load query={query}>
        {(page) => (
          <Panel flush>
            <Table paginate={false} rows={page.data} empty={t('لا نتائج', 'No matches')} columns={[
              { key: 'name', label: t('الاسم', 'Name'), render: (u) => <>{u.role === 'student' && can(user, 'enrollment') ? <Link to={`/app/students/${u.id}`}>{u.name}</Link> : <strong>{u.name}</strong>}<br /><span className="muted small">{u.email}</span></> }, { key: 'role', label: t('النوع', 'Type'), render: (u) => <>{can(u, 'department_head') ? t('رئيس القسم', 'Department Head') : roleName(t)[u.role]}{u.role === 'admin' && <><br /><span className="muted small">{t(`الصلاحيات: ${num(u.permissions?.length ?? 0)} من ${num(total)}`, `${u.permissions?.length ?? 0} of ${total} permissions`)}</span></>}</> },
              { key: 'department', label: t('القسم', 'Department'), render: (u) => name((u.student_profile ?? u.instructor_profile)?.department) }, { key: 'number', label: t('الرقم الجامعي', 'Number'), num: true, render: (u) => u.student_profile?.student_number },
              { key: 'status', label: t('الحالة', 'Status'), render: (u) => <Status value={u.is_deleted ? [t('محذوف', 'Deleted'), 'idle'] : userStatus(t)[u.status]} /> },
              { key: 'actions', label: '', render: (u) => can(u, 'department_head') && !can(user, 'admins') ? null : (u.is_deleted ? <Button small busy={restoring} onClick={async () => { if ((await restore({ id: u.id })).ok) query.reload() }}>{t('إعادة الحساب', 'Restore')}</Button> : (
                <div className="row actions"><Button small onClick={() => setOpen({ kind: 'form', user: u })}>{t('تعديل', 'Edit')}</Button>{u.id !== me && <>{u.status === 'active' ? <Button small onClick={() => setOpen({ kind: 'suspend', user: u })}>{t('إيقاف', 'Suspend')}</Button> : <Button small busy={busy} onClick={async () => { if ((await setStatus({ id: u.id, body: { status: 'active' } })).ok) query.reload() }}>{t('تفعيل', 'Activate')}</Button>}<Button small variant="danger" onClick={() => setOpen({ kind: 'delete', user: u })}>{t('حذف', 'Delete')}</Button></>}</div>
              )) },
            ]} />
            <Pager onSize={(per_page) => setFilters((f) => ({ ...f, per_page, page: 1 }))} page={page} onPage={(n) => setFilters((f) => ({ ...f, page: n }))} />
          </Panel>
        )}
      </Load>
      {open?.kind === 'form' && <UserForm user={open.user} onClose={() => setOpen(null)} onDone={done} />}
      {open?.kind === 'import' && <ImportForm onClose={() => setOpen(null)} onDone={done} />}
      {open?.kind === 'delete' && <Confirm title={t('حذف الحساب؟', 'Delete account?')} text={t(`يختفي حساب ${open.user.name} من القوائم ولا يعود الدخول به ممكناً. تبقى العلامات والرسائل السابقة، ويمكن إعادة الحساب من قائمة المحذوفين.`, `The account of ${open.user.name} leaves every list and can no longer sign in. Past grades and messages stay, and it can be restored from the deleted list.`)} action={t('حذف الحساب', 'Delete account')} busy={removing} onClose={() => setOpen(null)} onConfirm={async () => { await remove({ id: open.user.id }); done() }} />}
      {open?.kind === 'suspend' && <Confirm title={t('إيقاف الحساب؟', 'Suspend account?')} text={t(`لن يستطيع ${open.user.name} الدخول. تبقى سجلاته محفوظة ويمكن تفعيله لاحقاً.`, `${open.user.name} will not be able to sign in. Records are kept and the account can be reactivated.`)} action={t('إيقاف', 'Suspend')} busy={busy} onClose={() => setOpen(null)} onConfirm={async () => { await setStatus({ id: open.user.id, body: { status: 'suspended' } }); done() }} />}
    </>
  )
}
