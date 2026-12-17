// Thin fetch wrapper. Sign-in is an HttpOnly session cookie, so no token is ever stored in JavaScript.
export const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
let language = 'ar'
export const setApiLanguage = (next) => {
  language = next
}

const cookie = (name) => {
  const row = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return row ? decodeURIComponent(row.slice(name.length + 1)) : null
}

export class ApiError extends Error {
  constructor(status, message, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

const fallback = {
  ar: { network: 'تعذر الاتصال بالخادم. تحقق من الشبكة وحاول مرة أخرى.', server: 'حدث خطأ في الخادم. حاول بعد قليل.' },
  en: { network: 'Could not reach the server. Check your connection and try again.', server: 'Something went wrong on the server. Please try again shortly.' },
}

export async function request({ url, method = 'get', body, params }, retried = false) {
  const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== ''))
  const write = method !== 'get'
  if (write && !cookie('XSRF-TOKEN')) await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' }).catch(() => {})

  const isForm = body instanceof FormData
  let response
  try {
    response = await fetch(`${apiBase}${url}${query.size ? `?${query}` : ''}`, {
      method: method.toUpperCase(),
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Accept-Language': language,
        ...(write && { 'X-XSRF-TOKEN': cookie('XSRF-TOKEN') ?? '' }),
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: isForm ? body : body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, fallback[language].network)
  }

  // The CSRF cookie expires with the session. Renew it once and repeat the request.
  if (response.status === 419 && !retried) {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' }).catch(() => {})
    return request({ url, method, body, params }, true)
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const errors = Object.fromEntries(Object.entries(data?.errors ?? {}).map(([field, list]) => [field, list[0]]))
    const message = response.status >= 500 && response.status !== 503 ? fallback[language].server : (Object.values(errors)[0] ?? data?.message ?? fallback[language].server)
    throw new ApiError(response.status, message, errors)
  }
  return data
}

/** Builds multipart data and leaves out empty values. */
export function toFormData(values) {
  const form = new FormData()
  for (const [key, value] of Object.entries(values)) if (value !== null && value !== undefined && value !== '') form.append(key, value)
  return form
}
