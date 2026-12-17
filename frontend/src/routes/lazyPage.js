import { lazy } from 'react'

export const page = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })))
