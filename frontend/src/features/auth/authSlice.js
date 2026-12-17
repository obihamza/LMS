import { createSlice } from '@reduxjs/toolkit'
import { loadSession, login, register, updateProfile, uploadPhoto, removePhoto, requestLogout } from './services/authService.js'

export { loadSession, login, register, updateProfile, uploadPhoto, removePhoto }

const slice = createSlice({
  name: 'auth',
  initialState: { user: null, status: 'checking', expired: false },
  reducers: {
    signedOut: (state) => Object.assign(state, { user: null, status: 'guest', expired: false, loggedOut: true }),
    sessionExpired: (state) => Object.assign(state, { user: null, status: 'guest', expired: true }),
    unreadChanged: (state, { payload }) => {
      if (state.user) Object.assign(state.user, payload)
    },
  },
  extraReducers: (builder) => {
    const accept = (state, { payload }) => {
      state.user = payload.user
      state.status = payload.user ? 'signedIn' : 'guest'
      state.expired = false
      state.loggedOut = false
    }
    for (const action of [loadSession, login, register, updateProfile, uploadPhoto, removePhoto]) builder.addCase(action.fulfilled, accept)
    // A dropped connection during a background refresh must not sign the person out.
    builder.addCase(loadSession.rejected, (state) => {
      if (!state.user) state.status = 'guest'
    })
  },
})

export const { signedOut, sessionExpired, unreadChanged } = slice.actions
export const logout = () => async (dispatch) => {
  await dispatch(requestLogout())
  dispatch(signedOut())
}
export default slice.reducer
