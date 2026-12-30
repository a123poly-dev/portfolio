// The glass drop: flat in the middle, steep near the edge. One profile gives
// both the lens (an SVG displacement map, a little stronger for green and blue,
// which makes the coloured fringe) and the reflections drawn on top.

const SVG_NS = "http://www.w3.org/2000/svg"

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const tiltAt = (r: number) => {
  const t = Math.max(0, Math.min(1, (r - 0.6) / 0.4))
  return t * t * (1.6 - 0.6 * t)
}

// Bends one colour channel: 0 red, 1 green, 2 blue
const channel = (index: number, scale: number) => {
  const rows = [0, 1, 2].map((row) =>
    [0, 1, 2].map((col) => (row === index && col === index ? 1 : 0)).join(" ") + " 0 0",
  )
  return (
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${index}"/>` +
    `<feColorMatrix in="d${index}" values="${rows.join(" ")} 0 0 0 1 0" result="c${index}"/>`
  )
}

/** Draws the reflections into `shine` and adds the lens filter. Returns a clean-up. */
export const makeGlass = (shine: HTMLCanvasElement, size: number, filterId: string) => {
  const n = size * 2
  const mapCanvas = document.createElement("canvas")
  mapCanvas.width = mapCanvas.height = shine.width = shine.height = n
  const mapContext = mapCanvas.getContext("2d")!
  const shineContext = shine.getContext("2d")!
  const map = mapContext.createImageData(n, n)
  const light = shineContext.createImageData(n, n)

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1
      const v = ((j + 0.5) / n) * 2 - 1
      const r = Math.hypot(u, v) || 1e-6
      const a = u / r
      const b = v / r
      const tilt = tiltAt(Math.min(r, 1))
      const o = (j * n + i) * 4

      map.data[o] = 127.5 - 127 * a * tilt
      map.data[o + 1] = 127.5 - 127 * b * tilt
      map.data[o + 2] = 128
      map.data[o + 3] = 255
      if (r > 1) continue

      const nr = tilt * 0.97
      const nz = Math.sqrt(1 - nr * nr)
      const lit = -(a * 0.55 + b * 0.83) // light from the top left
      let white = 0
      let dark = 0
      // Bright lip facing the light, and light gathered on the far side
      white += 0.62 * smooth(0.8, 1, r) * smooth(-0.1, 1, lit)
      white += 0.7 * smooth(0.72, 0.93, r) * smooth(1, 0.95, r) * smooth(0.25, 1, -lit)
      // Glass gets denser at the edge
      dark += 0.3 * smooth(0.9, 1, r) * (1 - smooth(-0.2, 0.8, lit)) + 0.1 * smooth(0.62, 0.98, r)
      // Soft window reflection, top left
      const ex = 2 * nz * nr * a
      const ey = 2 * nz * nr * b
      const wx = ex * 0.86 + ey * -0.5
      const wy = ex * 0.5 + ey * 0.86
      white +=
        0.8 *
        smooth(0.36, 0.3, Math.abs(wx + 0.02)) *
        smooth(0.085, 0.055, Math.abs(wy + 0.8)) *
        smooth(0, 0.03, Math.abs(wx + 0.02))
      white += 0.95 * Math.exp(-((u + 0.5) ** 2 + (v + 0.6) ** 2) / 0.0011)
      // Thin rainbow on the rim
      const hue = Math.atan2(b, a) * 2 + r * 14
      const rainbow = 0.6 * 0.13 * smooth(0.84, 0.97, r) * smooth(1, 0.985, r)

      const sum = white + dark + rainbow
      if (sum <= 0) continue
      const colour = (k: number) =>
        (white * 255 + dark * 58 + rainbow * (150 + 105 * Math.cos(hue + k * 2.1))) / sum
      const isDark = dark > white
      light.data[o] = colour(0)
      light.data[o + 1] = colour(1) - (isDark ? 8 : 0)
      light.data[o + 2] = colour(2) + (isDark ? 34 : 0)
      light.data[o + 3] = Math.min(1, sum) * smooth(1, 1 - 4.4 / n, r) * 255
    }
  }
  mapContext.putImageData(map, 0, 0)
  shineContext.putImageData(light, 0, 0)

  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("width", "0")
  svg.setAttribute("height", "0")
  svg.setAttribute("aria-hidden", "true")
  svg.style.position = "absolute"
  svg.innerHTML =
    `<filter id="${filterId}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}" color-interpolation-filters="sRGB">` +
    `<feImage href="${mapCanvas.toDataURL()}" x="0" y="0" width="${size}" height="${size}" preserveAspectRatio="none" result="map"/>` +
    channel(0, 58) +
    channel(1, 70) +
    channel(2, 82) +
    `<feBlend in="c0" in2="c1" mode="screen" result="c01"/><feBlend in="c01" in2="c2" mode="screen"/><feGaussianBlur stdDeviation=".28"/></filter>`
  document.body.append(svg)

  return () => svg.remove()
}
