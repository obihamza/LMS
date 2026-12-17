import { createApiSlice } from '../../store/createApiSlice.js'
import { assessmentsEndpoints } from './services/assessmentsService.js'

export const assessmentsApi = createApiSlice('assessments', assessmentsEndpoints)
