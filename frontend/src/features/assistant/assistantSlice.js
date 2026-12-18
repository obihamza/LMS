import { createApiSlice } from '../../store/createApiSlice.js'
import { assistantEndpoints } from './services/assistantService.js'

export const assistantApi = createApiSlice('assistant', assistantEndpoints)
