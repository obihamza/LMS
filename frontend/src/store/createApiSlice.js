import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { request } from '../services/api.js'

export const queryKey = (endpoint, args) => `${endpoint}:${JSON.stringify(args ?? null)}`

const call = async (definition, { rejectWithValue }) => {
  try {
    return await request(definition)
  } catch (error) {
    return rejectWithValue({ status: error.status, message: error.message, errors: error.errors ?? {} })
  }
}

/**
 * One slice per domain. `queries` and `mutations` describe the endpoints; the two thunks run them.
 * Query results are kept by endpoint and arguments, so going back to a page shows it at once while it refreshes.
 */
export function createApiSlice(name, { queries = {}, mutations = {} }) {
  const fetch = createAsyncThunk(`${name}/fetch`, ({ endpoint, args }, api) => call(queries[endpoint](args), api))
  const mutate = createAsyncThunk(`${name}/mutate`, ({ endpoint, args }, api) => call(mutations[endpoint](args), api))

  const slice = createSlice({
    name,
    initialState: { queries: {} },
    reducers: {},
    extraReducers: (builder) => {
      builder
        .addCase(fetch.pending, (state, { meta }) => {
          const key = queryKey(meta.arg.endpoint, meta.arg.args)
          state.queries[key] = { data: null, ...state.queries[key], status: 'loading', error: null, requestId: meta.requestId }
        })
        .addCase(fetch.fulfilled, (state, { meta, payload }) => {
          const entry = state.queries[queryKey(meta.arg.endpoint, meta.arg.args)]
          if (entry?.requestId === meta.requestId) Object.assign(entry, { data: payload, status: 'ready' })
        })
        .addCase(fetch.rejected, (state, { meta, payload, error }) => {
          const entry = state.queries[queryKey(meta.arg.endpoint, meta.arg.args)]
          if (entry?.requestId === meta.requestId) Object.assign(entry, { status: 'failed', error: payload ?? { status: 0, message: error.message } })
        })
    },
  })

  return { name, fetch, mutate, reducer: slice.reducer }
}
