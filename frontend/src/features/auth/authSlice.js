import { createSlice } from '@reduxjs/toolkit'
import { request } from '../../services/api.js'

const slice = createSlice({
  name: 'auth',
  initialState: { user: null, checking: true, error: null },
  reducers: {
    sessionLoaded: (state, { payload }) => Object.assign(state, { user: payload, checking: false, error: null }),
    sessionUnavailable: (state, { payload }) => Object.assign(state, { checking: false, error: payload }),
    sessionExpired: (state) => Object.assign(state, { user: null, checking: false, error: null }),
    signedOut: (state) => Object.assign(state, { user: null, checking: false, error: null }),
  },
})

const { sessionLoaded, sessionUnavailable } = slice.actions
export const { sessionExpired, signedOut } = slice.actions

export const loadSession = () => async (dispatch) => {
  try {
    const result = await request({ url: '/session' })
    dispatch(sessionLoaded(result.user))
  } catch (error) {
    dispatch(sessionUnavailable(error.message))
  }
}

export const logIn = (body) => async (dispatch) => {
  const result = await request({ url: '/login', method: 'post', body })
  dispatch(sessionLoaded(result.user))
}

export const logOut = () => async (dispatch) => {
  await request({ url: '/logout', method: 'post' })
  dispatch(signedOut())
}

export default slice.reducer
