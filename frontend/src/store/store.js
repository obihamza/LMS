import { combineReducers, configureStore } from '@reduxjs/toolkit'
import auth, { sessionExpired, signedOut } from '../features/auth/authSlice.js'
import ui from './uiSlice.js'
import * as domains from './apiSlices.js'

const reducer = combineReducers({
  auth,
  ui,
  ...Object.fromEntries(Object.values(domains).map((slice) => [slice.name, slice.reducer])),
})

// Signing out clears every cached record, so nothing is left for the next person on a shared computer.
const rootReducer = (state, action) => reducer((signedOut.match(action) || sessionExpired.match(action)) ? { ui: state.ui } : state, action)

export const store = configureStore({ reducer: rootReducer, devTools: import.meta.env.DEV })
