// Timmy the Orange: a 16×16 PICO-8 style sprite, drawn with the PICO-8 palette and shown as 16×8 half-block cells.
// A round, outlined, shaded orange with a stem and a leaf, stick limbs and a face. Calm: about one frame a second.

export type Pose = 'working' | 'done' | 'idle'

// PICO-8's sixteen colours, by their index.
export const PICO = [
  0x000000, 0x1d2b53, 0x7e2553, 0x008751, 0xab5236, 0x5f574f, 0xc2c3c7, 0xfff1e8,
  0xff004d, 0xffa300, 0xffec27, 0x00e436, 0x29adff, 0x83769c, 0xff77a8, 0xffccaa,
]
const T = -1 // transparent
const K = 0, LINE = 2, DGREEN = 3, BROWN = 4, DGREY = 5, LGREY = 6, WHITE = 7, ORANGE = 9, YELLOW = 10, GREEN = 11
const LAV = 13, PINK = 14

type Grid = number[][]
const blank = (): Grid => Array.from({ length: 16 }, () => Array<number>(16).fill(T))
function px(g: Grid, x: number, y: number, c: number) {
  if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y]![x] = c
}
const at = (g: Grid, x: number, y: number) => (x >= 0 && x < 16 && y >= 0 && y < 16 ? g[y]![x]! : T)

type Eyes = 'open' | 'left' | 'right' | 'blink' | 'happy' | 'closed'
type Mouth = 'smile' | 'open' | 'flat'
type Leaf = 'up' | 'side' | 'droop'

// The orange, 12×12 with its outline: o peel, y lit peel, w shine, b shade, O outline.
const BODY = [
  '....OOOO....',
  '..OOyyyoOO..',
  '.OyywoooooO.',
  '.OyoooooobO.',
  'OyoooooooobO',
  'OooooooooobO',
  'OoooooooobbO',
  'OoooooooobbO',
  '.OoooooobbO.',
  '.OooooobbbO.',
  '..OObbbbOO..',
  '....OOOO....',
]
const INK: Record<string, number> = { o: ORANGE, y: YELLOW, w: WHITE, b: BROWN, O: LINE }

/** Timmy's body with its top-left corner at column 2, row `y0` (the outline's top row). */
function orange(g: Grid, y0: number, eyes: Eyes, mouth: Mouth, leaf: Leaf) {
  BODY.forEach((row, r) => [...row].forEach((ch, c) => ch !== '.' && px(g, 2 + c, y0 + r, INK[ch]!)))
  // eyes on rows 4–5 of the body, two pixels each; looking aside moves them a pixel
  const ey = y0 + 4
  const shift = eyes === 'left' ? -1 : eyes === 'right' ? 1 : 0
  for (const ex of [4 + shift, 9 + shift]) {
    if (eyes === 'blink' || eyes === 'closed') {
      px(g, ex, ey + 1, LINE)
      px(g, ex + 1, ey + 1, LINE)
    } else if (eyes === 'happy') {
      px(g, ex, ey + 1, LINE) // ^ ^
      px(g, ex + 1, ey, LINE)
      px(g, ex + 2, ey + 1, LINE)
    } else {
      px(g, ex, ey, K)
      px(g, ex + 1, ey, WHITE) // glint
      px(g, ex, ey + 1, K)
      px(g, ex + 1, ey + 1, K)
    }
  }
  px(g, 3, ey + 2, PINK) // cheeks
  px(g, 12, ey + 2, PINK)
  const my = y0 + 6
  if (mouth === 'flat') {
    px(g, 7, my + 1, LINE)
    px(g, 8, my + 1, LINE)
  } else if (mouth === 'open') {
    px(g, 7, my, K)
    px(g, 8, my, K)
    px(g, 7, my + 1, PINK)
    px(g, 8, my + 1, PINK)
  } else {
    px(g, 6, my, LINE) // corners up
    px(g, 9, my, LINE)
    px(g, 7, my + 1, LINE)
    px(g, 8, my + 1, LINE)
  }
  // stem and leaf
  px(g, 7, y0 - 1, BROWN)
  const LEAVES: Record<Leaf, [number, number, number][]> = {
    up: [[8, -1, DGREEN], [8, -2, GREEN], [9, -2, GREEN], [9, -3, GREEN], [10, -3, DGREEN]],
    side: [[8, -1, DGREEN], [9, -1, GREEN], [9, -2, GREEN], [10, -2, GREEN], [11, -2, DGREEN]],
    droop: [[8, -1, DGREEN], [9, -1, GREEN], [10, -1, GREEN], [10, 0, GREEN], [11, 0, DGREEN]],
  }
  for (const [x, dy, c] of LEAVES[leaf]) px(g, x, y0 + dy, c)
}

function laptop(g: Grid, glow: boolean) {
  for (let x = 3; x <= 12; x++) px(g, x, 12, LGREY) // the lid's top edge
  for (let x = 3; x <= 12; x++) px(g, x, 13, DGREY)
  px(g, 3, 13, LGREY)
  px(g, 12, 13, LGREY)
  px(g, 7, 13, glow ? YELLOW : ORANGE) // an orange on the lid, of course
  px(g, 8, 13, glow ? YELLOW : ORANGE)
  for (let x = 1; x <= 14; x++) px(g, x, 14, LGREY)
  for (let x = 1; x <= 14; x++) px(g, x, 15, DGREY)
}

/**
 * The pixels of frame `n` of a pose. Frames advance about once a second and Timmy is kept calm on purpose:
 * he sits still, blinks now and then, and only his hands or a single sparkle change.
 */
export function frame(pose: Pose, n: number): Grid {
  const g = blank()
  if (pose === 'working') {
    // sitting at the laptop; a blink every eight seconds, hands taking turns every two
    orange(g, 3, n % 8 === 7 ? 'blink' : 'open', 'smile', 'up')
    const up = n % 4 < 2
    px(g, 1, 11, LINE)
    px(g, 2, up ? 12 : 13, LINE)
    px(g, 14, 11, LINE)
    px(g, 13, up ? 13 : 12, LINE)
    laptop(g, false)
    return g
  }
  if (pose === 'done') {
    // standing, happy, arms up; one small sparkle that comes and goes
    orange(g, 2, 'happy', 'smile', 'up')
    px(g, 1, 6, LINE)
    px(g, 0, 5, LINE)
    px(g, 14, 6, LINE)
    px(g, 15, 5, LINE)
    for (const [x, y] of [[5, 14], [10, 14], [4, 15], [5, 15], [10, 15], [11, 15]]) px(g, x!, y!, LINE)
    if (n % 4 < 2) px(g, 14, 1, YELLOW)
    return g
  }
  // idle: asleep, sitting, the leaf drooping, a small Z beside him
  orange(g, 3, 'closed', 'flat', 'droop')
  for (const x of [3, 4, 11, 12]) px(g, x, 15, LINE) // feet out in front
  for (const [x, y] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) {
    if (at(g, 13 + x!, 0 + y!) === T) px(g, 13 + x!, 0 + y!, LAV)
  }
  return g
}

// base64 without relying on Uint8Array.prototype.toBase64
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function base64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!, b = bytes[i + 1], c = bytes[i + 2]
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0)
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!
    out += b === undefined ? '=' : B64[(n >> 6) & 63]!
    out += c === undefined ? '=' : B64[n & 63]!
  }
  return out
}

const DEFAULT = 0x01000000
const UPPER = 0x2580 // ▀
const LOWER = 0x2584 // ▄

/** Raster cells (16 columns × 8 rows): two pixels per cell, top as the foreground of ▀. */
export function cells(g: Grid): string {
  const words = new Uint32Array(16 * 8 * 3)
  let k = 0
  for (let r = 0; r < 8; r++) {
    for (let x = 0; x < 16; x++) {
      const top = g[r * 2]![x]!, bot = g[r * 2 + 1]![x]!
      if (top === T && bot === T) words.set([0x20, DEFAULT, DEFAULT], k)
      else if (top === T) words.set([LOWER, PICO[bot]!, DEFAULT], k)
      else words.set([UPPER, PICO[top]!, bot === T ? DEFAULT : PICO[bot]!], k)
      k += 3
    }
  }
  return base64(new Uint8Array(words.buffer))
}
