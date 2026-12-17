import { useCallback, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { sessionExpired } from '../features/auth/authSlice.js'
import { toast } from '../store/uiSlice.js'
import { queryKey } from '../store/createApiSlice.js'

/** Reads a query from its slice and refreshes it on mount. Pass args = false to wait. */
export function useQuery(api, endpoint, args) {
  const dispatch = useDispatch()
  const key = queryKey(endpoint, args)
  const entry = useSelector((state) => state[api.name].queries[key])
  const reload = useCallback(async () => {
    if (args === false) return
    const result = await dispatch(api.fetch({ endpoint, args }))
    if (result.payload?.status === 401) dispatch(sessionExpired())
    // `key` stands for the serialised args.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, api, endpoint, key])

  useEffect(() => {
    reload()
  }, [reload])

  return { data: entry?.data ?? null, error: entry?.error ?? null, loading: !entry || (entry.status === 'loading' && !entry.data), reload }
}

/** Runs a mutation, shows the outcome, and returns { ok, data, errors }. */
export function useAction(api, endpoint) {
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async (args, { quiet = false } = {}) => {
      setBusy(true)
      const result = await dispatch(api.mutate({ endpoint, args }))
      setBusy(false)
      if (api.mutate.fulfilled.match(result)) {
        if (!quiet && result.payload?.message) dispatch(toast({ text: result.payload.message }))
        return { ok: true, data: result.payload }
      }
      if (result.payload?.status === 401) dispatch(sessionExpired())
      if (!quiet) dispatch(toast({ text: result.payload?.message ?? result.error.message, tone: 'bad' }))
      return { ok: false, errors: result.payload?.errors ?? {}, message: result.payload?.message, status: result.payload?.status }
    },
    [dispatch, api, endpoint],
  )
  return [run, busy]
}

/** Small controlled-form helper. `bind(name)` connects a Field. */
export function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const set = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }
  const bind = (name) => ({
    name,
    value: values[name] ?? '',
    error: errors[name],
    onChange: (event) => set(name, event.target.type === 'checkbox' ? event.target.checked : event.target.value),
  })
  return { values, setValues, errors, setErrors, set, bind }
}
