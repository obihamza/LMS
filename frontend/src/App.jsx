import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Toasts } from './components/ui/Toasts.jsx'
import { loadSession } from './features/auth/authSlice.js'

import { AppRoutes } from './routes/AppRoutes.jsx'

export default function App() {
  const dispatch = useDispatch()
  const lang = useSelector((state) => state.ui.lang)
  const status = useSelector((state) => state.auth.status)

  useEffect(() => {
    dispatch(loadSession())
  }, [dispatch])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  return (
    <>
      <AppRoutes lang={lang} status={status} />
      <Toasts />
    </>
  )
}
