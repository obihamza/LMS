/** ISO string to the value a datetime-local input expects, and back. */
export const toInput = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const fromInput = (value) => (value ? new Date(value).toISOString() : null)
export const dayKey = (value) => toInput(value).slice(0, 10)
