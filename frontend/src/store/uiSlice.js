import { createSlice, nanoid } from '@reduxjs/toolkit'
import { setApiLanguage } from '../services/api.js'

const saved = localStorage.getItem('velmont.lang') === 'en' ? 'en' : 'ar'
setApiLanguage(saved)

const slice = createSlice({
  name: 'ui',
  initialState: { theme: document.documentElement.dataset.theme, lang: saved, toasts: [] },
  reducers: {
    themeSet: (state, { payload }) => {
      state.theme = payload
    },
    languageSet: (state, { payload }) => {
      state.lang = payload
    },
    toast: {
      reducer: (state, { payload }) => {
        state.toasts = [...state.toasts.slice(-2), payload]
      },
      prepare: ({ text, tone = 'ok' }) => ({ payload: { id: nanoid(), text, tone } }),
    },
    toastClosed: (state, { payload }) => {
      state.toasts = state.toasts.filter((item) => item.id !== payload)
    },
  },
})

export const { themeSet, languageSet, toast, toastClosed } = slice.actions
export const setLanguage = (lang) => (dispatch) => {
  localStorage.setItem('velmont.lang', lang)
  setApiLanguage(lang)
  dispatch(languageSet(lang))
}
export default slice.reducer
