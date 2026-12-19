import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import { courseLabel, displayName } from './courseLabels.js'

const ranks = {
  'أستاذ': 'Professor',
  'أستاذ مشارك': 'Associate Professor',
  'أستاذ مساعد': 'Assistant Professor',
  'محاضر': 'Lecturer',
}

const locales = { ar: 'ar-JO-u-nu-latn', en: 'en-GB' }

/**
 * Text sits beside the markup that uses it: t('عربي', 'English').
 * `name` picks the right language from records that carry name and name_en.
 */
export function createI18n(lang) {
  const locale = locales[lang]
  const format = (options) => {
    const formatter = new Intl.DateTimeFormat(locale, options)
    return (value) => (value ? formatter.format(new Date(value)) : '—')
  }
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const t = (ar, en) => (lang === 'ar' ? ar : en)

  return {
    lang,
    t,
    name: (record) => displayName(record, lang),
    rank: (record) => t(record.rank, record.rank_en || ranks[record.rank] || record.rank),
    courseLabel: (value) => lang === 'en' ? courseLabel(value) : value,
    num: (value) => (value === null || value === undefined ? '—' : number.format(value)),
    pct: (value) => (value === null || value === undefined ? '—' : `${number.format(Math.round(value * 10) / 10)}%`),
    money: (value, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency: currency.toUpperCase(), currencyDisplay: 'code' }).format(value),
    // Isolated left-to-right, so "75 / 100" and "B+" keep their order inside Arabic text.
    of: (value, total) => `\u2066${value === null || value === undefined ? '—' : number.format(value)} / ${number.format(total)}\u2069`,
    letter: (value) => (value ? `\u2066${value}\u2069` : ''),
    date: format({ day: 'numeric', month: 'long' }),
    fullDate: format({ day: 'numeric', month: 'long', year: 'numeric' }),
    day: format({ weekday: 'long', day: 'numeric', month: 'long' }),
    weekday: format({ weekday: 'long' }),
    month: format({ month: 'long', year: 'numeric' }),
    time: format({ hour: 'numeric', minute: '2-digit' }),
    dateTime: format({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
    ago: (value) => {
      const minutes = (new Date(value) - Date.now()) / 60000
      if (Math.abs(minutes) < 60) return relative.format(Math.round(minutes), 'minute')
      if (Math.abs(minutes) < 60 * 24) return relative.format(Math.round(minutes / 60), 'hour')
      return relative.format(Math.round(minutes / 1440), 'day')
    },
  }
}

export function useI18n() {
  const lang = useSelector((state) => state.ui.lang)
  return useMemo(() => createI18n(lang), [lang])
}
