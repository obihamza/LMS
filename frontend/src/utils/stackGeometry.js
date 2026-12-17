export const CLOSED = 33
export const OPEN = 158
export const LAYERS = 4

/** Height of a plate's centre when open, as a share of the artwork's height. */
export const plateAt = (index) => ((440 - index * OPEN + (LAYERS - 1) * (OPEN - CLOSED) * 0.5 + 12) / 860) * 100
