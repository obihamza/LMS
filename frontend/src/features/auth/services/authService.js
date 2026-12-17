import { createAsyncThunk } from '@reduxjs/toolkit'
import { request, toFormData } from '../../../services/api.js'

const thunk = (type, definition) =>
  createAsyncThunk(`auth/${type}`, async (args, { rejectWithValue }) => {
    try {
      return await request(definition(args))
    } catch (error) {
      return rejectWithValue({ status: error.status, message: error.message, errors: error.errors ?? {} })
    }
  })

export const loadSession = thunk('load', () => ({ url: '/session' }))
export const login = thunk('login', (body) => ({ url: '/login', method: 'post', body }))
export const register = thunk('register', (body) => ({ url: '/register', method: 'post', body }))
export const updateProfile = thunk('profile', (body) => ({ url: '/profile', method: 'put', body }))
export const uploadPhoto = thunk('photo', (photo) => ({ url: '/profile/photo', method: 'post', body: toFormData({ photo }) }))
export const removePhoto = thunk('removePhoto', () => ({ url: '/profile/photo', method: 'delete' }))
export const requestLogout = thunk('logout', () => ({ url: '/logout', method: 'post' }))
