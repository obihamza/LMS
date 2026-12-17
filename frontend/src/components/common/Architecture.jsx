import { facultyColor, photoOf, toneOf } from '../../utils/courseMedia.js'

export function Photo({ code, name, alt = '', className = '', eager = false }) {
  return <img className={`photo ${className}`} src={name ? `/photos/${name}.webp` : photoOf(code)} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
}

/** Photo cover for a course or one of its lectures. */
export function Cover({ code = '', children, className = '' }) {
  return (
    <div className={`cover tone-${toneOf(code)} ${className}`} style={facultyColor(code)}>
      <Photo code={code} />
      {children}
    </div>
  )
}
