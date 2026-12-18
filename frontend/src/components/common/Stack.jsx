import { CLOSED, OPEN, LAYERS } from '../../utils/stackGeometry.js'
import { m, useTransform } from 'motion/react'
import { at, box, onLeft, onRight, PLANE, slabSide, slabTop, tile } from '../../utils/iso.js'

const HALF = 138
const CORNER = 34
const THICK = 24
const INK = { top: '#4a4b54', left: '#2b2c33', right: '#17181c' }
const CLAY = { top: '#ff8a5c', left: '#d9501f', right: '#b23a12' }
const CHALK = { top: '#ffffff', left: '#e6e8eb', right: '#d2d5d9' }
const BRASS = { top: '#f3c98b', left: '#d99b48', right: '#b87c2d' }
const SLATE = { top: '#8fb0d6', left: '#4f7cb0', right: '#356194' }

function Box({ of: [x, y, w, d, h, z = 0], as = CHALK }) {
  const faces = box(x, y, w, d, h, z)
  return <g strokeLinejoin="round" strokeWidth="0.6"><path d={faces.left} fill={as.left} stroke={as.left} /><path d={faces.right} fill={as.right} stroke={as.right} /><path d={faces.top} fill={as.top} stroke={as.top} /></g>
}

/** A building with rows of windows on both visible walls. */
function Building({ x, y, w, d, h, as }) {
  const rows = Math.floor((h - 6) / 15)
  const cells = (length) => Math.floor((length - 6) / 13)
  return (
    <g>
      <Box of={[x, y, w, d, h]} as={as} />
      <g fill={as === CHALK ? '#8b8a86' : '#ffffff'} opacity="0.72">
        {Array.from({ length: rows }, (_, r) => (
          <g key={r}>
            {Array.from({ length: cells(w) }, (__, i) => <path key={`l${i}`} d={onLeft(x + 6 + i * 13, y + d, 8 + r * 15, 7, 8)} />)}
            {Array.from({ length: cells(d) }, (__, i) => <path key={`r${i}`} d={onRight(x + w, y + 6 + i * 13, 8 + r * 15, 7, 8)} />)}
          </g>
        ))}
      </g>
    </g>
  )
}

function Tree({ x, y, size = 1 }) {
  const [cx, cy] = at(x, y)
  return <g transform={`translate(${cx} ${cy}) scale(${size})`}><ellipse cx="3" cy="1" rx="10" ry="5" fill="#17181c" opacity="0.13" /><path d="M-1.5 0h3v-13h-3z" fill="#6b4a30" /><circle cy="-21" r="11" fill="#d9501f" /><circle cx="-3" cy="-24" r="6.5" fill="#ff8a5c" /></g>
}

const faculties = (
  <>
    <path d={tile(-10, -112, 20, 224)} fill="#e9ebee" /><path d={tile(-112, -10, 224, 20)} fill="#e9ebee" />
    <Building x={-104} y={-104} w={78} d={78} h={50} as={CHALK} />
    <Building x={30} y={-92} w={74} d={60} h={66} as={SLATE} />
    <Building x={-92} y={30} w={60} d={74} h={46} as={CLAY} />
    <Tree x={22} y={20} /><Tree x={108} y={-14} size={0.8} /><Tree x={-18} y={112} size={0.8} />
    <Building x={36} y={36} w={62} d={62} h={38} as={INK} />
    <Tree x={112} y={40} size={0.9} /><Tree x={34} y={114} size={0.9} />
  </>
)

const lectures = (
  <>
    <Box of={[-118, 50, 116, 5, 66]} as={INK} />
    <path d={onLeft(-112, 55, 7, 104, 54)} fill="#eff0f2" />
    <path d={onLeft(-112, 55, 7, 104, 8)} fill="#f3c98b" /><path d={onLeft(-112, 55, 7, 46, 8)} fill="#d9501f" />
    <path d={`M${at(-72, 55, 26).join(' ')}L${at(-72, 55, 52).join(' ')}L${at(-48, 55, 39).join(' ')}Z`} fill="#d9501f" stroke="#d9501f" strokeWidth="4" strokeLinejoin="round" />
    <Box of={[-118, 55, 116, 56, 5]} as={INK} />
    {[0, 1, 2].map((r) => <path key={r} d={tile(-110, 61 + r * 11, 100, 7, 5)} fill="#6d6f7a" />)}
    <path d={tile(-80, 95, 40, 12, 5)} fill="#6d6f7a" />
    <Box of={[38, -66, 60, 78, 13]} as={SLATE} /><Box of={[43, -62, 56, 72, 11, 13]} as={CLAY} /><Box of={[36, -60, 60, 68, 12, 24]} as={BRASS} />
    <Box of={[46, 48, 50, 50, 6]} as={CHALK} /><path d={tile(54, 56, 34, 5, 6)} fill="#d9501f" /><path d={tile(54, 67, 28, 4, 6)} fill="#c5c8cd" /><path d={tile(54, 76, 34, 4, 6)} fill="#c5c8cd" />
  </>
)

const Sheet = ({ x, y, z, mark }) => (
  <g>
    <Box of={[x, y, 84, 112, 4, z]} as={CHALK} />
    <path d={tile(x + 12, y + 12, 46, 8, z + 4)} fill="#17181c" />
    {[30, 44, 58, 72].map((top, i) => <path key={top} d={tile(x + 12, y + top, 58 - (i % 2) * 16, 4, z + 4)} fill="#c5c8cd" />)}
    {mark && <g transform={`translate(${at(x + 60, y + 90, z + 4).join(' ')}) ${PLANE}`}><circle r="17" fill="#d9501f" /><path d="M-8 0l6 6 11-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>}
  </g>
)

const coursework = (
  <>
    <Sheet x={-112} y={-76} z={0} />
    <Sheet x={-14} y={-44} z={0} mark />
    <Box of={[88, -70, 11, 118, 11]} as={BRASS} /><Box of={[88, 48, 11, 17, 11]} as={CHALK} /><Box of={[90, 65, 7, 12, 7, 2]} as={INK} />
    <Box of={[-104, 62, 54, 40, 14]} as={SLATE} />
  </>
)

const BARS = [34, 52, 44, 70, 88]
const statistics = (
  <>
    {BARS.map((h, i) => <Box key={h} of={[-104 + i * 43, 28, 30, 30, h]} as={i === 4 ? CLAY : i % 2 ? SLATE : BRASS} />)}
  </>
)

/** An arched frame standing on the plate: x across, up is negative, cut through by its own opening. */
const frame = (half, high, thick) => {
  const inner = half - thick
  return `M${-half} 0V${half - high}a${half} ${half} 0 0 1 ${half * 2} 0V0h${-thick}V${half - high}a${inner} ${inner} 0 0 0 ${-inner * 2} 0V0z`
}
const STAND = (depth) => {
  const [x, y] = at(0, depth)
  return `matrix(0.866 0.5 0 1 ${x} ${y})`
}
function Frame({ half, high, thick, from, to, edge, face }) {
  const d = frame(half, high, thick)
  return (
    <>
      {Array.from({ length: to - from }, (_, i) => <path key={i} d={d} transform={STAND(from + i)} fill={edge} />)}
      <path d={d} transform={STAND(to)} fill={face} stroke="#fff" strokeOpacity="0.55" strokeWidth="0.8" />
    </>
  )
}

/** The university gate, lit from inside. It stands on the closed block and sinks away as the block opens. */
function Gate() {
  return (
    <g>
      <path d={tile(-74, -74, 148, 148)} fill="none" stroke="#fff" strokeOpacity="0.16" /><path d={tile(-88, -88, 176, 176)} fill="none" stroke="#ffcf8a" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d={tile(-60, -22, 120, 44)} fill="#0b0c0f" opacity="0.5" />
      <path className="stack-glow" d={`M${at(-17, 14).join(' ')}L${at(17, 14).join(' ')}L${at(44, 118).join(' ')}L${at(-44, 118).join(' ')}Z`} fill="url(#stack-spill)" />
      <Frame half={56} high={128} thick={13} from={-18} to={6} edge="#858b96" face="url(#stack-silver)" />
      <Frame half={39} high={106} thick={10} from={-18} to={10} edge="#8f2c0e" face="url(#stack-clay)" />
      <Frame half={25} high={86} thick={7} from={-18} to={14} edge="#858b96" face="url(#stack-silver)" />
      <path className="stack-glow" d="M-18 0v-61a18 18 0 0 1 36 0v61z" transform={STAND(-4)} fill="url(#stack-door)" />
      <ellipse className="stack-glow" cx="0" cy="-34" rx="120" ry="112" fill="url(#stack-halo)" />
    </g>
  )
}

const CONTENT = [faculties, lectures, coursework, statistics]

function Layer({ index, progress, x, y }) {
  const lift = useTransform(progress, (v) => -index * (CLOSED + (OPEN - CLOSED) * v) + (LAYERS - 1) * (OPEN - CLOSED) * 0.5 * v)
  const dx = useTransform(x, (v) => v * (index - 1.5) * 7)
  const dy = useTransform([lift, y], ([l, v]) => l + v * (index - 1.5) * 5)
  const shown = useTransform(progress, [0.3 + index * 0.06, 0.62 + index * 0.08], [0, 1])
  const rise = useTransform(shown, (v) => (1 - v) * 26)
  const shade = useTransform(progress, [0, 0.5], [0, 0.5])
  const closed = useTransform(progress, [0.05, 0.5], [1, 0])
  const gate = useTransform(progress, [0.02, 0.3], [1, 0])
  const sink = useTransform(progress, [0, 0.3], [0, 46])
  const top = index === LAYERS - 1
  return (
    <m.g style={{ x: dx, y: dy }}>
      {index > 0 && <m.ellipse cy="62" rx="215" ry="122" fill="url(#stack-shade)" style={{ opacity: shade }} />}
      <path d={slabSide(HALF, CORNER, THICK)} fill="url(#stack-side)" />
      <path d={slabSide(HALF, CORNER, 5)} transform={`translate(0 ${THICK - 5})`} fill={index === 2 ? '#ff7a47' : '#c5c8cd'} />
      <path d={slabTop(HALF, CORNER)} fill="url(#stack-top)" stroke="#fff" strokeWidth="1.500" />
      <path d={slabTop(HALF - 9, CORNER - 8)} fill="none" stroke="#dcdee2" />
      {/* While closed, every plate is dark and polished, with light escaping between them. */}
      <m.g style={{ opacity: closed }}>
        <path d={slabSide(HALF, CORNER, THICK)} fill="url(#stack-night)" />
        {!top && <path className="stack-glow" d={slabSide(HALF, CORNER, THICK)} fill="url(#stack-wash)" />}
        <path d={slabTop(HALF, CORNER)} fill={top ? 'url(#stack-lid)' : '#ffd692'} stroke={top ? '#8d95a3' : '#fff1d6'} strokeWidth="1.4" />
        {top && <g clipPath="url(#stack-lid-edge)"><path className="stack-sheen" d="M-60-170h70L-50 170h-70z" fill="url(#stack-shine)" /></g>}
      </m.g>
      {top && <m.g style={{ opacity: gate, y: sink }}><g transform="scale(1.14)"><Gate /></g></m.g>}
      <m.g style={{ opacity: shown, y: rise }}>{CONTENT[index]}</m.g>
    </m.g>
  )
}

/**
 * The platform as four plates. progress 0 is one closed block, 1 is fully apart.
 * x and y (-1 to 1) follow the pointer.
 */
export function Stack({ progress, x, y, label }) {
  const warm = useTransform(progress, [0, 0.4], [0.3, 0])
  const size = useTransform(progress, [0, 0.6], [1.16, 1])
  const ground = useTransform(progress, (v) => 108 + 187 * v)
  return (
    <svg className="stack-art stack-float" viewBox="-330 -440 660 860" role="img" aria-label={label}>
      <defs>
        <linearGradient id="stack-top" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eff0f2" /></linearGradient>
        <linearGradient id="stack-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f1f2f4" /><stop offset="0.5" stopColor="#e0e2e6" /><stop offset="0.5" stopColor="#d0d3d8" /><stop offset="1" stopColor="#dbdde1" /></linearGradient>
        <linearGradient id="stack-night" x1="0" x2="1"><stop stopColor="#0f1115" /><stop offset="0.25" stopColor="#3d434e" /><stop offset="0.5" stopColor="#1d2026" /><stop offset="0.5" stopColor="#14161b" /><stop offset="0.8" stopColor="#2b2f38" /><stop offset="1" stopColor="#0c0d11" /></linearGradient>
        <linearGradient id="stack-lid" x1="0.1" y1="0" x2="0.85" y2="1"><stop stopColor="#4b525f" /><stop offset="0.45" stopColor="#23262d" /><stop offset="1" stopColor="#101216" /></linearGradient>
        <linearGradient id="stack-wash" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="165"><stop stopColor="#ffb765" stopOpacity="0.2" /><stop offset="1" stopColor="#ffb765" stopOpacity="0" /></linearGradient>
        <linearGradient id="stack-shine"><stop stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.2" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id="stack-silver" x2="1" y2="1"><stop stopColor="#ffffff" /><stop offset="0.45" stopColor="#c3c8d1" /><stop offset="0.6" stopColor="#f4f5f7" /><stop offset="1" stopColor="#9298a4" /></linearGradient>
        <linearGradient id="stack-clay" x2="1" y2="1"><stop stopColor="#ff9a70" /><stop offset="1" stopColor="#c8421a" /></linearGradient>
        <linearGradient id="stack-door" x2="0" y2="1"><stop stopColor="#fffdf6" /><stop offset="1" stopColor="#ffc766" /></linearGradient>
        <linearGradient id="stack-spill" gradientUnits="userSpaceOnUse" x1="-10" y1="8" x2="-100" y2="62"><stop stopColor="#ffdc9c" stopOpacity="0.95" /><stop offset="1" stopColor="#ffdc9c" stopOpacity="0" /></linearGradient>
        <radialGradient id="stack-halo"><stop stopColor="#ffcf8a" stopOpacity="0.42" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0" /></radialGradient>
        <clipPath id="stack-lid-edge"><path d={slabTop(HALF, CORNER)} /></clipPath>
        <radialGradient id="stack-shade"><stop offset="0.35" stopColor="#3b3f46" stopOpacity="0.42" /><stop offset="0.7" stopColor="#3b3f46" stopOpacity="0.16" /><stop offset="1" stopColor="#3b3f46" stopOpacity="0" /></radialGradient>
      </defs>
      <m.ellipse rx="286" ry="164" fill="url(#stack-shade)" style={{ y: ground }} />
      <m.ellipse cy="96" rx="300" ry="168" fill="url(#stack-halo)" style={{ opacity: warm }} />
      <m.g style={{ scale: size, originX: '50%', originY: '50%' }}>
        {Array.from({ length: LAYERS }, (_, i) => <Layer key={i} index={i} progress={progress} x={x} y={y} />)}
      </m.g>
    </svg>
  )
}
