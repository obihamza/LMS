import { MoonStars, Sun } from '@phosphor-icons/react'
import { flushSync } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { themeSet } from '../../store/uiSlice.js'
import { useI18n } from '../../utils/i18n.js'

export function ThemeButton() {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const dark = useSelector((state) => state.ui.theme === 'dark')
  const label = dark ? t('استخدام المظهر الفاتح', 'Switch to light mode') : t('استخدام المظهر الداكن', 'Switch to dark mode')

  function toggle(event) {
    const root = document.documentElement
    if (root.hasAttribute('data-wiping')) return
    const next = dark ? 'light' : 'dark'
    const apply = () => {
      root.dataset.theme = next
      root.style.colorScheme = next
      document.querySelector('meta[name="theme-color"]').content = dark ? '#ffffff' : '#101318'
      try { localStorage.setItem('velmont.theme', next) } catch { /* Storage is optional. */ }
      flushSync(() => dispatch(themeSet(next)))
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply()
      return
    }

    const box = event.currentTarget.getBoundingClientRect()
    const x = event.detail ? event.clientX : box.left + box.width / 2
    const y = event.detail ? event.clientY : box.top + box.height / 2
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))
    root.style.setProperty('--wipe-center', x + 'px ' + y + 'px')
    root.style.setProperty('--wipe-radius', radius + 'px')
    root.dataset.wiping = ''
    const transition = document.startViewTransition(apply)
    transition.finished.finally(() => {
      delete root.dataset.wiping
      root.style.removeProperty('--wipe-center')
      root.style.removeProperty('--wipe-radius')
    })
  }

  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={label}>
      {dark ? <Sun size={21} weight="duotone" /> : <MoonStars size={20} weight="duotone" />}
    </button>
  )
}
