import { useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { removePhoto, uploadPhoto } from '../../features/auth/authSlice.js'
import { toast } from '../../store/uiSlice.js'
import { useI18n } from '../../utils/i18n.js'
import { squarePhoto } from '../../utils/squarePhoto.js'
import { Avatar, Button } from '../ui/ui.jsx'

export function PhotoForm({ user }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)

  const run = async (action) => {
    const result = await dispatch(action)
    const ok = !result.error
    dispatch(toast(ok ? { text: t('تم الحفظ.', 'Saved.') } : { text: result.payload.message, tone: 'bad' }))
  }
  const choose = async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    const photo = await squarePhoto(file).catch(() => null)
    if (photo) await run(uploadPhoto(photo))
    else dispatch(toast({ text: t('تعذر فتح الصورة. جرّب ملف JPG أو PNG.', 'This image could not be opened. Try a JPG or PNG file.'), tone: 'bad' }))
    setBusy(false)
  }
  const remove = async () => {
    setBusy(true)
    await run(removePhoto())
    setBusy(false)
  }

  const seenBy = {
    student: t('يراها مدرّسوك ومركز الحاسوب فقط.', 'Only your instructors and the Computer Center see it.'),
    instructor: t('تظهر للجميع في صفحتك العامة.', 'Everyone sees it on your public page.'),
    admin: t('يراها من يراسلك داخل البوابة.', 'People who message you in the portal see it.'),
  }
  return (
    <div className="photo-form">
      <Avatar name={user.name} photo={user.photo} large />
      <div>
        <div className="row">
          <Button busy={busy} onClick={() => input.current.click()}>{user.photo ? t('تغيير الصورة', 'Change photo') : t('اختيار صورة', 'Choose a photo')}</Button>
          {user.photo && <Button variant="danger" disabled={busy} onClick={remove}>{t('حذف', 'Remove')}</Button>}
        </div>
        <p className="muted small">{seenBy[user.role]}</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choose} />
      </div>
    </div>
  )
}
