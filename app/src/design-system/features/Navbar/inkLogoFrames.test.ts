import { expect, test } from "vitest"
import {
  PULSE_TIMELINE,
  SOAK_TIMELINE,
  TIMELINE,
  getClickFrame,
  getFrame,
  getSoakStart,
} from "./inkLogoFrames"

const radiiOf = (points: [number, number][] | null) =>
  (points ?? []).map(([x, y]) => Math.hypot(x - 12, y - 12))

test("getFrame at the start and the end shows only the logo", () => {
  for (const time of [0, TIMELINE.end]) {
    const { logoOpacity, drop, splat } = getFrame(time)

    expect(logoOpacity).toBe(1)
    expect(drop?.opacity ?? 0).toBe(0)
    expect(splat).toBeNull()
  }
})

test("getFrame shrinks the drop to 40% as it falls", () => {
  expect(getFrame(TIMELINE.fallStarts).drop?.radius).toBe(12)
  expect(getFrame(TIMELINE.landed).drop?.radius).toBeCloseTo(4.8)
})

test("getFrame turns the drop into an uneven blot that ends as a circle", () => {
  const blot = radiiOf(getFrame(TIMELINE.impact + 320).splat)
  const settled = radiiOf(getFrame(TIMELINE.end - 1).splat)

  expect(Math.max(...blot) - Math.min(...blot)).toBeGreaterThan(2)
  expect(Math.max(...settled) - Math.min(...settled)).toBeLessThan(0.1)
})

test("getClickFrame squeezes the logo to half, overshoots and settles", () => {
  const start = getSoakStart(TIMELINE.end)
  const scale = (time: number) => getClickFrame(time, start).scale

  expect(scale(0)).toBe(1)
  expect(scale(PULSE_TIMELINE.small)).toBe(0.5)
  expect(scale(PULSE_TIMELINE.big)).toBe(1.13)
  expect(scale(PULSE_TIMELINE.settled)).toBe(1)
})

test("getClickFrame during a hover starts from the blot on screen", () => {
  const time = TIMELINE.impact + 320

  const { splat } = getClickFrame(0, getSoakStart(time))

  const onScreen = radiiOf(getFrame(time).splat)
  radiiOf(splat).forEach((radius, index) => expect(radius).toBeCloseTo(onScreen[index]))
})

const areaOf = (points: [number, number][]) =>
  Math.abs(
    points.reduce((total, [x, y], index) => {
      const [nextX, nextY] = points[(index + 1) % points.length]
      return total + x * nextY - nextX * y
    }, 0) / 2,
  )

const puddlesAt = (soakTime: number) =>
  getClickFrame(PULSE_TIMELINE.settled + soakTime, getSoakStart(TIMELINE.end)).puddles ?? []

test("getClickFrame turns the blot into puddles without a jump", () => {
  const start = getSoakStart(TIMELINE.end)
  const blotReady = PULSE_TIMELINE.settled + SOAK_TIMELINE.blotReady

  const before = getClickFrame(blotReady - 1, start).splat ?? []
  const [blot, ...others] = puddlesAt(SOAK_TIMELINE.blotReady)

  expect(others).toHaveLength(0)
  expect(areaOf(blot) / areaOf(before)).toBeCloseTo(1, 1)
})

test("getClickFrame breaks the blot into three puddles that dry up one by one", () => {
  expect(puddlesAt(SOAK_TIMELINE.puddlesReady)).toHaveLength(3)
  expect(puddlesAt(1500)).toHaveLength(2)
  expect(puddlesAt(1700)).toHaveLength(1)
})

test("getClickFrame never adds ink while the puddles dry up", () => {
  let previous = Infinity

  for (let time = SOAK_TIMELINE.blotReady; time < SOAK_TIMELINE.end; time += 20) {
    const ink = puddlesAt(time).reduce((total, puddle) => total + areaOf(puddle), 0)
    expect(ink).toBeLessThanOrEqual(previous + 1e-6)
    previous = ink
  }
})

test("getClickFrame at the end leaves nothing on screen", () => {
  const end = PULSE_TIMELINE.settled + SOAK_TIMELINE.end

  const { logoOpacity, drop, splat } = getClickFrame(end, getSoakStart(TIMELINE.end))

  expect(logoOpacity).toBe(0)
  expect(drop).toBeNull()
  expect(splat).toBeNull()
})
