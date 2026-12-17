const PHOTOS = new Set(['CS101', 'CS201', 'CS220', 'CS310', 'CS330', 'SE210', 'SE230', 'SE340', 'EE110', 'EE240', 'CE120', 'MG101', 'MG230', 'AC101', 'AC220', 'MA101', 'MA210', 'EN101', 'EN210'])
const FACULTY = { CS: 'FIT', SE: 'FIT', EE: 'FEN', CE: 'FEN', MG: 'FBA', AC: 'FBA', MA: 'FAS', EN: 'FAS' }

const seedOf = (code) => [...code].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
export const toneOf = (code = '') => seedOf(code) % 8

/** The colour of the faculty a course or department code belongs to, for use as a style. */
export const facultyColor = (code = '') => {
  const faculty = FACULTY[code.slice(0, 2)]
  return faculty ? { '--faculty': `var(--faculty-${faculty.toLowerCase()})` } : undefined
}

/** The course's own photo, or its faculty's when the course is new. */
export const photoOf = (code = '') => `/photos/${PHOTOS.has(code) ? code : FACULTY[code.slice(0, 2)] ?? 'lecture-hall'}.webp`

/** A faculty added later has no photo of its own yet. */
export const facultyPhoto = (code) => (Object.values(FACULTY).includes(code) ? code : 'lecture-hall')
