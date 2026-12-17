// Small isometric kit. Every solid in the hero is drawn from these few functions, so all faces agree.
const COS = 0.866
const SIN = 0.5
const r2 = (n) => Math.round(n * 100) / 100

export const at = (x, y, z = 0) => [r2((x - y) * COS), r2((x + y) * SIN - z)]
const path = (points) => `M${points.map((p) => p.join(' ')).join('L')}Z`

/** A flat four-sided shape lying at height z. */
export const tile = (x, y, w, d, z = 0) => path([at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z)])

/** The three visible faces of a box standing on height z. */
export const box = (x, y, w, d, h, z = 0) => ({
  top: tile(x, y, w, d, z + h),
  left: path([at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)]),
  right: path([at(x + w, y, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x + w, y, z + h)]),
})

/** A rectangle on the left (y = front) face of a box: u runs along x, v up. */
export const onLeft = (x, y, z, w, h) => path([at(x, y, z), at(x + w, y, z), at(x + w, y, z + h), at(x, y, z + h)])
export const onRight = (x, y, z, d, h) => path([at(x, y, z), at(x, y + d, z), at(x, y + d, z + h), at(x, y, z + h)])

function outline(half, radius) {
  const c = half - radius
  return [[c, c, 0], [-c, c, 90], [-c, -c, 180], [c, -c, 270]].flatMap(([ox, oy, from]) => Array.from({ length: 13 }, (_, i) => {
    const a = ((from + i * 7.5) * Math.PI) / 180
    return [ox + radius * Math.cos(a), oy + radius * Math.sin(a)]
  }))
}

export const slabTop = (half, radius, z = 0) => path(outline(half, radius).map(([x, y]) => at(x, y, z)))

/** Side wall of a rounded slab: the front edge of the top outline, then back along the bottom one. */
export function slabSide(half, radius, thickness) {
  const points = outline(half, radius)
  const across = points.map(([x, y]) => x - y)
  const east = across.indexOf(Math.max(...across))
  const west = across.indexOf(Math.min(...across))
  const front = []
  for (let i = east; ; i = (i + 1) % points.length) {
    front.push(points[i])
    if (i === west) break
  }
  return path([...front.map(([x, y]) => at(x, y, 0)), ...front.reverse().map(([x, y]) => at(x, y, -thickness))])
}

/** Lays flat artwork on the ground plane. */
export const PLANE = `matrix(${COS} ${SIN} ${-COS} ${SIN} 0 0)`
