import { createApiSlice } from '../../store/createApiSlice.js'
import { adminEndpoints } from './services/adminService.js'

export const adminApi = createApiSlice('admin', adminEndpoints)
