import { Pause, Play } from '@phosphor-icons/react'
import { useState } from 'react'
import { useI18n } from '../../utils/i18n.js'

const PHOTOS = ['library', 'lecture-hall', 'CE120', 'study-group', 'EE110', 'classroom', 'FAS', 'SE230', 'graduation', 'MA101', 'FBA', 'reading-room']
const TURN = 360 / PHOTOS.length
const SLICES = 10
const SLICE = (TURN - 3.4) / SLICES

/**
 * University photos on the inside of a slowly turning cylinder: tall at the edges, flat in the middle.
 * Each photo is cut into narrow upright slices, which is what makes it bend.
 */
export function PhotoBand() {
  const { t } = useI18n()
  const [paused, setPaused] = useState(false)
  return (
    <div className={`photo-band ${paused ? 'paused' : ''}`}>
      <div className="band-view" aria-hidden>
        <div className="band-ring">
          {PHOTOS.flatMap((photo, p) => Array.from({ length: SLICES }, (_, i) => (
            <i key={`${photo}${i}`} className={i === 0 ? 'first' : i === SLICES - 1 ? 'last' : undefined} style={{ '--turn': `${(-p * TURN - i * SLICE).toFixed(2)}deg`, backgroundImage: `url(/photos/strip/${photo}.webp)`, backgroundPositionX: `${(i / (SLICES - 1)) * 100}%` }} />
          )))}
        </div>
      </div>
      <button type="button" className="icon-btn band-pause" aria-label={paused ? t('تشغيل حركة الصور', 'Play photo motion') : t('إيقاف حركة الصور', 'Pause photo motion')} onClick={() => setPaused((v) => !v)}>{paused ? <Play size={18} weight="fill" /> : <Pause size={18} weight="fill" />}</button>
    </div>
  )
}
