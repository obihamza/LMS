import { createApiSlice } from '../../store/createApiSlice.js'
import { communicationEndpoints } from './services/communicationService.js'

export const communicationApi = createApiSlice('communication', communicationEndpoints)
