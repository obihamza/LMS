import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { useForm } from '../../../hooks/useApi.js'

/** Shared submit logic: field errors go to their fields, anything else above the form. */
export function useAuthForm(initial, action) {
  const dispatch = useDispatch()
  const form = useForm(initial)
  const [problem, setProblem] = useState(null)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    const result = await dispatch(action(form.values))
    setBusy(false)
    if (action.fulfilled.match(result)) return result.payload
    form.setErrors(result.payload?.errors ?? {})
    if (!Object.keys(result.payload?.errors ?? {}).length || result.payload.errors.role) setProblem(result.payload?.message)
    return null
  }
  return { form, problem, busy, submit }
}
