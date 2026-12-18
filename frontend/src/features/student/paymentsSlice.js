import { createApiSlice } from '../../store/createApiSlice.js'
import { paymentsEndpoints } from './services/paymentsService.js'

export const paymentsApi = createApiSlice('payments', paymentsEndpoints)
