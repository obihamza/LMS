import axios from 'axios'

// Sign-in uses an HttpOnly session cookie.
export const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
let language = 'ar'
export const setApiLanguage = (next) => {
  language = next
}

const hasCsrfCookie = () => document.cookie.split('; ').some((value) => value.startsWith('XSRF-TOKEN='))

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

const client = axios.create({
  baseURL: apiBase,
  allowAbsoluteUrls: false,
  headers: { Accept: 'application/json' },
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  responseType: 'text',
  validateStatus: () => true,
})

const refreshCsrf = () => axios.get('/sanctum/csrf-cookie', { withXSRFToken: false }).catch(() => {})

export async function request({ url, method = 'get', body, params }, retried = false) {
  const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== ''))
  if (method.toLowerCase() !== 'get' && !hasCsrfCookie()) await refreshCsrf()

  let response
  try {
    response = await client.request({ url, method, params: query, data: body, headers: { 'Accept-Language': language } })
  } catch {
    throw new ApiError(0, fallback[language].network)
  }

  // Laravel can expire the CSRF cookie with the session. Refresh it and retry once.
  if (response.status === 419 && !retried) {
    await refreshCsrf()
    return request({ url, method, body, params }, true)
  }

  let data = null
  if (response.status !== 204) {
    try {
      data = JSON.parse(response.data.replace(/^\uFEFF/, ''))
    } catch {
      // An empty or non-JSON response has no API payload.
    }
  }
  if (response.status < 200 || response.status >= 300) {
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
