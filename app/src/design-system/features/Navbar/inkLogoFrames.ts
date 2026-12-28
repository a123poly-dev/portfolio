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
 * On click the logo squeezes and springs back, then turns back into a blot and
 * soaks into the paper. The squeeze follows variant 4 of "Pulse Animation on Click"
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
  splatOpacity?: number
  splatBlur?: number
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
  blotReady: 560,
  letterClosed: 460,
  soakStarts: 420,
  end: 1400,
}

// What the paper does to the blot by the end: it creeps outward and feathers.
const SOAK = { spread: 0.12, blur: 1.7 }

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

/** The blot soaking into the paper, the second part of the click animation. */
function getSoakFrame(milliseconds: number, start: TSoakStart): TInkFrame {
  const frame: TInkFrame = { logoOpacity: 0, drop: null, splat: null, letter: null }
  if (milliseconds >= SOAK_TIMELINE.end) return frame

  const loosened = smooth(progress(milliseconds, 0, SOAK_TIMELINE.blotReady))
  const closed = smooth(progress(milliseconds, 0, SOAK_TIMELINE.letterClosed))
  const soaked = progress(milliseconds, SOAK_TIMELINE.soakStarts, SOAK_TIMELINE.end)
  const spread = 1 + SOAK.spread * easeOut(soaked)
  frame.splat = getOutline(
    (degrees, index) => spread * mix(start.radii[index], 1 + getSwell(degrees), loosened),
  )
  frame.letter = getLetter(start.openness * (1 - closed))
  frame.letterOpacity = start.letterOpacity
  frame.splatOpacity = 1 - smooth(soaked)
  frame.splatBlur = SOAK.blur * soaked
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
