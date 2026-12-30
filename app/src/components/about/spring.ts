// A spring is [value, velocity, target]. It can be sent to a new target at any
// moment, so a move that is reversed half-way never jumps.
export type TSpring = [number, number, number]

// rate: how fast it gets there. damping: 1 stops without overshoot, less wobbles.
export const stepSpring = (s: TSpring, dt: number, rate: number, damping = 1) => {
  for (let i = 0; i < 4; i++) {
    s[1] += ((rate * rate * (s[2] - s[0]) - 2 * damping * rate * s[1]) * dt) / 4
    s[0] += (s[1] * dt) / 4
  }
}

export const settle = (s: TSpring, distance: number, speed: number) => {
  if (Math.abs(s[2] - s[0]) >= distance || Math.abs(s[1]) >= speed) return false
  s[0] = s[2]
  s[1] = 0
  return true
}

// Frame time in seconds; long pauses (a hidden tab) count as one slow frame
export const frameTime = (now: number, last: number) =>
  Math.max(0.001, Math.min(0.032, (now - last) / 1000 || 0.016))

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))
