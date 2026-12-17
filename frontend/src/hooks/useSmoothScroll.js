import Lenis from 'lenis'
import { useEffect } from 'react'

/** Eases wheel scrolling. Touch, keyboard and reduced-motion visitors keep the browser's own. */
export function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches) return undefined
    const lenis = new Lenis({ lerp: 0.11, autoRaf: true, anchors: true })
    return () => lenis.destroy()
  }, [])
}
