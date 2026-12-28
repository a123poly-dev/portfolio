/*
 * Ink animations for the P logo: a drop on hover, soaking into paper on click.
 *
 * Seen from above: the logo is a drop of ink close to the eye. The P fades out,
 * the black drop falls away to the paper and shrinks, lands and spreads as a
 * circle. Only as it slows down does the edge turn uneven, then surface tension
 * pulls it into a perfect circle. The P is wax, so ink beads off it and the
 * letter opens up inside the blob.
 *
 * The splat follows 30,000 fps footage of a real drop seen from above:
 * https://www.youtube.com/watch?v=QaxX6nNTZeY (0:28 to 0:35).
 *
 * On click the logo squeezes and springs back, then turns back into a blot. The
 * paper drinks it: the blot draws in, breaks into three puddles and they dry up. The squeeze follows variant 4 of "Pulse Animation on Click"
 * by Eduard Bodak:
 * https://dribbble.com/shots/25990473-Portfolio-Pulse-Animation-on-Click
 *
 * Everything here is pure; LogoLink draws the frames.
 * All lengths are in the logo's own 24 x 24 units.
 */
export const CENTER = 12
const LOGO_RADIUS = 12
const CIRCLE_PATH =
  "M12 0C18.6274 0 24 5.37258 24 12C24 18.6274 18.6274 24 12 24C5.37258 24 0 18.6274 0 12C0 5.37258 5.37258 0 12 0Z"
const LETTER_PATH =
  "M14.4688 5.53418C13.6774 5.33611 12.766 5.36707 11.749 5.59961L6.84863 6.71973L9.81055 19.6729L12.7998 18.9883L11.7207 14.2656L13.6309 13.8291C14.6711 13.5912 15.5178 13.2137 16.1436 12.6768L16.1475 12.6738C16.7556 12.1369 17.1701 11.5136 17.3682 10.8047L17.3691 10.8018C17.5589 10.0995 17.5679 9.37897 17.4004 8.64648C17.2252 7.88011 16.8932 7.21638 16.4014 6.66602C15.9001 6.10525 15.2503 5.72983 14.4688 5.53418Z"

export const LOGO_PATH = CIRCLE_PATH + LETTER_PATH

type TPoint = [x: number, y: number]

export type TInkFrame = {
  logoOpacity: number
  drop: { opacity: number; radius: number } | null
  splat: TPoint[] | null
  letter: TPoint[] | null
  letterOpacity?: number
  /** The blot from the moment it draws in: one outline per piece of ink. */
  puddles?: TPoint[][]
  scale?: number
}

/** The ink a click starts from. */
type TSoakStart = { radii: number[]; openness: number; letterOpacity: number }

type THarmonic = { order: number; real: number; imaginary: number }

// Milliseconds from the start of the hover.
export const TIMELINE = {
  letterGone: 260,
  fallStarts: 320,
  landed: 680,
  impact: 740,
  letterStarts: 980,
  letterEnds: 1940,
  end: 2180,
}

// Milliseconds from the click. The blot starts once the logo has settled.
export const PULSE_TIMELINE = {
  small: 160,
  rebound: 200,
  big: 330,
  settled: 520,
}

const PULSE_SCALE = { small: 0.5, big: 1.13 }

// Milliseconds from the moment the pulse has settled.
export const SOAK_TIMELINE = {
  letterClosed: 460,
  blotReady: 560,
  puddlesReady: 1160,
  end: 1860,
}

// What the blot breaks into, around its biggest swells. Angles in degrees,
// clockwise from the right; lengths in logo units; times as in SOAK_TIMELINE.
const PUDDLES = [
  { angle: 325, distance: 5.4, radius: 4.5, driesFrom: 1080, driesBy: 1860 },
  { angle: 122, distance: 5.8, radius: 3.6, driesFrom: 1020, driesBy: 1620 },
  { angle: 218, distance: 6, radius: 2.5, driesFrom: 980, driesBy: 1380 },
]
// How far apart two puddles still pull a neck of ink between them.
const NECK_REACH = 7

const DROP_RADIUS = { inAir: LOGO_RADIUS, onPaper: LOGO_RADIUS * 0.4 }

// The bounce: how fast the splat radius settles and how fast it oscillates.
const BOUNCE = { damping: 7.5, frequency: 11.7 }
// Seconds after impact when the edge is at its most uneven.
const UNEVEN_PEAK = 0.32

// Round swells that bulge out of the splat's edge. Sizes and gaps are unequal
// and part of the circle stays bare, so it never reads as a star or a polygon.
// Angles in degrees, clockwise from the right; heights as a share of the radius.
const EDGE_SWELLS = [
  { angle: 108, height: 0.2, width: 12 },
  { angle: 140, height: 0.14, width: 11 },
  { angle: 190, height: 0.08, width: 9 },
  { angle: 235, height: 0.05, width: 8 },
  { angle: 285, height: 0.1, width: 9 },
  { angle: 325, height: 0.3, width: 20 },
]

const BLOB_POINT_COUNT = 180
const LETTER_SAMPLE_SPACING = 0.25

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const progress = (time: number, start: number, end: number) => clamp((time - start) / (end - start))
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const smooth = (amount: number) => amount * amount * (3 - 2 * amount)
const easeOut = (amount: number) => 1 - (1 - amount) ** 3
const easeInOut = (amount: number) =>
  amount < 0.5 ? 4 * amount ** 3 : 1 - (-2 * amount + 2) ** 3 / 2
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Samples an absolute M/L/C path; every original vertex stays in the result. */
function samplePath(path: string, spacing: number) {
  const points: TPoint[] = []
  let current: TPoint = [0, 0]
  for (const [, command, rawNumbers] of path.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const numbers = rawNumbers.trim().split(/[\s,]+/).map(Number)
    const end = numbers.slice(-2) as TPoint
    if (command !== "M") {
      const [control1, control2] =
        command === "C" ? [numbers.slice(0, 2), numbers.slice(2, 4)] : [current, end]
      const length = Math.hypot(end[0] - current[0], end[1] - current[1])
      const steps = Math.max(1, Math.round(length / spacing))
      for (let step = 0; step < steps; step += 1) {
        // For a line the controls sit on its ends, so this still traces the line.
        const t = step / steps
        const s = 1 - t
        points.push(
          ([0, 1] as const).map(
            (axis) =>
              s ** 3 * current[axis] +
              3 * s * s * t * control1[axis] +
              3 * s * t * t * control2[axis] +
              t ** 3 * end[axis],
          ) as TPoint,
        )
      }
    }
    current = end
  }
  return points
}

/** Splits a closed outline into harmonics: low ones carry the mass, high ones the corners. */
function toHarmonics(points: TPoint[]) {
  const count = points.length
  const harmonics: THarmonic[] = []
  for (let order = -Math.floor((count - 1) / 2); order <= Math.floor(count / 2); order += 1) {
    let real = 0
    let imaginary = 0
    points.forEach(([x, y], index) => {
      const angle = (-2 * Math.PI * order * index) / count
      real += x * Math.cos(angle) - y * Math.sin(angle)
      imaginary += x * Math.sin(angle) + y * Math.cos(angle)
    })
    harmonics.push({ order, real: real / count, imaginary: imaginary / count })
  }
  return harmonics
}

const letterPoints = samplePath(LETTER_PATH, LETTER_SAMPLE_SPACING)
const letterHarmonics = toHarmonics(letterPoints)
const turns = letterPoints.map((_, index) => {
  const angle = (2 * Math.PI * index) / letterPoints.length
  return { cosine: Math.cos(angle), sine: Math.sin(angle) }
})

/** The bare patch of wax: a soft bean at 0, the exact letter at 1. */
function getLetter(openness: number): TPoint[] | null {
  if (openness <= 0) return null
  if (openness >= 1) return letterPoints
  const size = easeOut(openness)
  const softness = 0.14 * (1 - openness) ** 2
  const count = letterPoints.length
  const active = letterHarmonics
    .map((harmonic) => ({
      ...harmonic,
      weight: harmonic.order === 0 ? 1 : size * Math.exp(-softness * harmonic.order ** 2),
    }))
    .filter((harmonic) => harmonic.weight > 0.0005)
  return letterPoints.map((_, index) => {
    let x = 0
    let y = 0
    for (const { order, real, imaginary, weight } of active) {
      const { cosine, sine } = turns[(((order * index) % count) + count) % count]
      x += weight * (real * cosine - imaginary * sine)
      y += weight * (real * sine + imaginary * cosine)
    }
    return [x, y]
  })
}

/** How far the edge bulges at an angle when it is at its most uneven. */
function getSwell(degrees: number) {
  return EDGE_SWELLS.reduce((total, swell) => {
    const away = ((degrees - swell.angle + 540) % 360) - 180
    return total + swell.height * Math.exp(-(Math.abs(away / swell.width) ** 2.4))
  }, 0)
}

/** Builds a closed outline from a radius (share of the logo radius) per angle. */
function getOutline(getRadius: (degrees: number, index: number) => number) {
  return Array.from({ length: BLOB_POINT_COUNT }, (_, index): TPoint => {
    const degrees = (360 * index) / BLOB_POINT_COUNT
    const radius = LOGO_RADIUS * getRadius(degrees, index)
    const angle = toRadians(degrees)
    return [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)]
  })
}

function getSplat(seconds: number, settle: number) {
  const start = DROP_RADIUS.onPaper / LOGO_RADIUS
  const swing = Math.exp(-BOUNCE.damping * seconds) * Math.cos(BOUNCE.frequency * seconds)
  const base = 1 - (1 - start) * swing
  const ripeness = seconds / UNEVEN_PEAK
  // Near zero at impact, one at the peak, then a slow slide back to zero.
  const unevenness = ripeness ** 3 * Math.exp(3 * (1 - ripeness)) * (1 - settle)
  return getOutline((degrees) => base + unevenness * getSwell(degrees))
}

/** Everything on screen at a moment of the hover animation. */
export function getFrame(milliseconds: number): TInkFrame {
  const frame: TInkFrame = { logoOpacity: 1, drop: null, splat: null, letter: null }

  if (milliseconds >= TIMELINE.end) return frame

  if (milliseconds < TIMELINE.impact) {
    const covered = smooth(progress(milliseconds, 0, TIMELINE.letterGone))
    // Gravity: distance grows with the square of time.
    const fallen = progress(milliseconds, TIMELINE.fallStarts, TIMELINE.landed) ** 2
    // The black drop fades in over the logo, so only the P seems to disappear.
    frame.logoOpacity = covered < 1 ? 1 : 0
    frame.drop = {
      opacity: covered,
      radius: mix(DROP_RADIUS.inAir, DROP_RADIUS.onPaper, fallen),
    }
    return frame
  }

  frame.logoOpacity = 0
  const seconds = (milliseconds - TIMELINE.impact) / 1000
  const settle = smooth(progress(milliseconds, TIMELINE.letterStarts, TIMELINE.end))
  frame.splat = getSplat(seconds, settle)
  frame.letter = getLetter(
    progress(milliseconds, TIMELINE.letterStarts, TIMELINE.letterEnds),
  )
  return frame
}

/** The ink as it is at a moment of the hover animation, for a click to start from. */
export function getSoakStart(milliseconds: number): TSoakStart {
  const { drop, splat } = getFrame(milliseconds)
  return {
    radii: splat
      ? splat.map(([x, y]) => Math.hypot(x - CENTER, y - CENTER) / LOGO_RADIUS)
      : Array(BLOB_POINT_COUNT).fill((drop ? drop.radius : LOGO_RADIUS) / LOGO_RADIUS),
    openness: splat
      ? progress(milliseconds, TIMELINE.letterStarts, TIMELINE.letterEnds)
      : 1,
    letterOpacity: drop ? 1 - drop.opacity : 1,
  }
}

const swellByDegree = Array.from({ length: 361 }, (_, degrees) => getSwell(degrees))

/** Joins two distances so that shapes closer than `reach` melt into each other. */
function meld(first: number, second: number, reach: number) {
  if (reach <= 0) return Math.min(first, second)
  const closeness = Math.max(0, reach - Math.abs(first - second)) / reach
  return Math.min(first, second) - (closeness * closeness * reach) / 4
}

/** Traces the closed outlines of the area where `getDistance` is below zero. */
function traceOutlines(getDistance: (x: number, y: number) => number) {
  const step = 0.25
  const first = -5
  const count = 136
  const distances = Array.from({ length: count + 1 }, (_, row) =>
    Array.from({ length: count + 1 }, (_, column) =>
      getDistance(first + column * step, first + row * step),
    ),
  )
  // Each crossed grid edge holds one point, and leads to the next one with ink on
  // the same side, so following the links walks around the shape.
  const points = new Map<number, TPoint>()
  const next = new Map<number, number>()
  const cross = (row: number, column: number, isVertical: boolean) => {
    const key = (row * (count + 1) + column) * 2 + (isVertical ? 1 : 0)
    if (!points.has(key)) {
      const from = distances[row][column]
      const to = isVertical ? distances[row + 1][column] : distances[row][column + 1]
      const share = (from / (from - to)) * step
      const x = first + column * step + (isVertical ? 0 : share)
      const y = first + row * step + (isVertical ? share : 0)
      points.set(key, [x, y])
    }
    return key
  }
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const corners = [
        distances[row][column] < 0,
        distances[row][column + 1] < 0,
        distances[row + 1][column + 1] < 0,
        distances[row + 1][column] < 0,
      ]
      if (corners.every((corner) => corner === corners[0])) continue
      const sides = [
        () => cross(row, column, false),
        () => cross(row, column + 1, true),
        () => cross(row + 1, column, false),
        () => cross(row, column, true),
      ]
      const entries: number[] = []
      const exits: number[] = []
      sides.forEach((_, side) => {
        const isInk = corners[side]
        if (isInk === corners[(side + 1) % 4]) return
        (isInk ? exits : entries).push(side)
      })
      for (const entry of entries) {
        // With two pieces of ink in one cell, each keeps to its own corner.
        const exit = exits.find((side) => side === (entry + 1) % 4) ?? exits[0]
        next.set(sides[entry](), sides[exit]())
      }
    }
  }
  const outlines: TPoint[][] = []
  while (next.size > 0) {
    const [start] = next.keys()
    const outline: TPoint[] = []
    let key: number | undefined = start
    while (key !== undefined && next.has(key)) {
      outline.push(points.get(key)!)
      const following: number | undefined = next.get(key)
      next.delete(key)
      key = following
    }
    outlines.push(outline)
  }
  return outlines
}

/** The blot drawing in, breaking into puddles and drying up. */
function getPuddles(milliseconds: number) {
  const { blotReady, puddlesReady } = SOAK_TIMELINE
  const broken = smooth(progress(milliseconds, blotReady, puddlesReady))
  const reach = NECK_REACH * (1 - broken)
  const puddles = PUDDLES.map(({ angle, distance, radius, driesFrom, driesBy }) => {
    // Paper drinks at a steady rate, so the area shrinks evenly, not the radius.
    const left = 1 - progress(milliseconds, driesFrom, driesBy)
    return {
      x: CENTER + distance * Math.cos(toRadians(angle)),
      y: CENTER + distance * Math.sin(toRadians(angle)),
      radius: radius * Math.sqrt(left),
      turn: toRadians(angle),
    }
  }).filter(({ radius }) => radius > 0)

  return traceOutlines((x, y) => {
    const away = puddles.reduce<number | null>((nearest, puddle) => {
      const direction = Math.atan2(y - puddle.y, x - puddle.x) - puddle.turn
      const uneven = 1 + 0.1 * Math.cos(2 * direction) + 0.05 * Math.cos(3 * direction + 1)
      const distance = Math.hypot(x - puddle.x, y - puddle.y) - puddle.radius * uneven
      return nearest === null ? distance : meld(nearest, distance, reach)
    }, null)
    if (broken >= 1) return away ?? 1
    const degrees = (Math.atan2(CENTER - y, CENTER - x) * 180) / Math.PI + 180
    const before = Math.floor(degrees)
    const swell = mix(swellByDegree[before], swellByDegree[Math.min(360, before + 1)], degrees - before)
    const blot = Math.hypot(x - CENTER, y - CENTER) - LOGO_RADIUS * (1 + swell)
    return mix(blot, away ?? blot, broken)
  })
}

/** The blot soaking into the paper, the second part of the click animation. */
function getSoakFrame(milliseconds: number, start: TSoakStart): TInkFrame {
  const frame: TInkFrame = { logoOpacity: 0, drop: null, splat: null, letter: null }
  if (milliseconds >= SOAK_TIMELINE.end) return frame
  if (milliseconds >= SOAK_TIMELINE.blotReady) {
    frame.puddles = getPuddles(milliseconds)
    return frame
  }

  const loosened = smooth(progress(milliseconds, 0, SOAK_TIMELINE.blotReady))
  const closed = smooth(progress(milliseconds, 0, SOAK_TIMELINE.letterClosed))
  frame.splat = getOutline((degrees, index) =>
    mix(start.radii[index], 1 + getSwell(degrees), loosened),
  )
  frame.letter = getLetter(start.openness * (1 - closed))
  frame.letterOpacity = start.letterOpacity
  return frame
}

function getPulseScale(milliseconds: number) {
  const { small, rebound, big, settled } = PULSE_TIMELINE
  if (milliseconds < rebound) {
    return mix(1, PULSE_SCALE.small, easeInOut(progress(milliseconds, 0, small)))
  }
  if (milliseconds < big) {
    return mix(PULSE_SCALE.small, PULSE_SCALE.big, easeOut(progress(milliseconds, rebound, big)))
  }
  return mix(PULSE_SCALE.big, 1, easeInOut(progress(milliseconds, big, settled)))
}

/** Everything on screen at a moment of the click animation. */
export function getClickFrame(milliseconds: number, start: TSoakStart): TInkFrame {
  return {
    ...getSoakFrame(Math.max(0, milliseconds - PULSE_TIMELINE.settled), start),
    scale: getPulseScale(milliseconds),
  }
}

export const toPath = (points: TPoint[] | null) =>
  points ? `M${points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L")}Z` : ""
