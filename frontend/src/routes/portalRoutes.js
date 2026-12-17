import { matchPath } from 'react-router-dom'
import { mayOpen } from '../utils/permissions.js'
import { student } from './student.js'
import { instructor } from './instructor.js'
import { admin } from './admin.js'

export const routes = { student, instructor, admin }

export function portalDestination(user, from) {
  if (from && from !== '/app' && Object.keys(routes[user.role]).some((path) =>
    mayOpen(user, path) && matchPath('/app/' + path, from)
  )) return from
  return mayOpen(user, 'department') ? '/app/department' : '/app'
}
