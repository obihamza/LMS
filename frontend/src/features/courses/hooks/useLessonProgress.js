import { useEffect } from 'react'
import { useAction } from '../../../hooks/useApi.js'
import { coursesApi } from '../coursesSlice.js'

/** Saves a student's place in a lesson, and counts study time only while the page is visible. */
export function useLessonProgress(lessonId, enabled) {
  const [save, busy] = useAction(coursesApi, 'progress')
  useEffect(() => {
    if (!enabled || !lessonId) return undefined
    const timer = setInterval(() => document.visibilityState === 'visible' && save({ id: lessonId, body: { seconds: 30 } }, { quiet: true }), 30000)
    return () => clearInterval(timer)
  }, [enabled, lessonId, save])
  return [(body) => (enabled ? save({ id: lessonId, body }, { quiet: true }) : Promise.resolve({ ok: false })), busy]
}
