// Draws the jelly tool keys. One hidden WebGL canvas renders every key in turn
// and the picture is copied into the key's own canvas. A key is redrawn only
// while it moves: on hover, press or resize.

import { JELLY_SHADER } from "./jellyShader"
import { clamp, frameTime, settle, stepSpring, type TSpring } from "./spring"
import type { TPattern, TTool } from "./tools"

const PATTERN_ID: Record<TPattern, number> = {
  figma: 0,
  ribbon: 1,
  light: 2,
  silk: 4,
  folds: 5,
}
const VERTEX_SHADER = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"
const UNIFORMS = ["R", "T", "P", "K", "M", "A", "B1", "C1", "I"] as const
const MIN_PRESS_MS = 130 // a quick click still shows a full press

type TKey = {
  el: HTMLElement
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  tool: TTool
  texture: WebGLTexture | null
  time: number
  press: TSpring
  mx: TSpring
  my: TSpring
  isHovered: boolean
  isDirty: boolean
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

const drawLogo = (tool: TTool, size: number, colour: string) => {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const context = canvas.getContext("2d")!
  context.translate(size * 0.21, size * 0.21)
  context.scale((size * 0.58) / 24, (size * 0.58) / 24)
  context.fillStyle = colour
  for (const path of tool.paths) context.fill(new Path2D(path), "evenodd")
  return canvas
}

const makeRenderer = () => {
  const canvas = document.createElement("canvas")
  const gl = canvas.getContext("webgl", { alpha: true, preserveDrawingBuffer: true })
  if (!gl) return null
  const program = gl.createProgram()
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  attach(gl.VERTEX_SHADER, VERTEX_SHADER)
  attach(gl.FRAGMENT_SHADER, JELLY_SHADER)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, "a")
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const uniforms = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

  const makeTexture = (tool: TTool) => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLogo(tool, 512, "#fff"))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  const render = ({ tool, texture, time, press, mx, my }: TKey, size: number) => {
    if (canvas.width !== size) canvas.width = canvas.height = size
    const [dark, main, light] = tool.colours
    gl.viewport(0, 0, size, size)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform2f(uniforms.R, size, size)
    gl.uniform1f(uniforms.T, time)
    gl.uniform1f(uniforms.P, press[0])
    gl.uniform1f(uniforms.K, PATTERN_ID[tool.pattern])
    gl.uniform3fv(uniforms.A, toRgb(dark))
    gl.uniform3fv(uniforms.B1, toRgb(main))
    gl.uniform3fv(uniforms.C1, toRgb(light))
    gl.uniform1f(uniforms.I, tool.darkLogo ? 0.11 : 1)
    gl.uniform4f(uniforms.M, mx[0] * 0.3, -my[0] * 0.24, mx[1] * -0.018, my[1] * -0.018)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return canvas
  }

  const dispose = () => gl.getExtension("WEBGL_lose_context")?.loseContext()

  return { gl, makeTexture, render, dispose }
}

export const mountJelly = (list: HTMLElement, tools: TTool[]) => {
  const abort = new AbortController()
  const { signal } = abort
  const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  const renderer = makeRenderer()

  const keys = [...list.querySelectorAll<HTMLElement>("[data-key]")].map((el, i): TKey => {
    const canvas = el.querySelector("canvas")!
    const tool = tools[i]
    return {
      el,
      canvas,
      context: canvas.getContext("2d")!,
      tool,
      texture: renderer?.makeTexture(tool) ?? null,
      // Each pattern starts at its own moment, so no two keys look alike
      time: tool.pattern === "folds" ? 10 : i * 1.7,
      press: [0, 0, 0],
      mx: [0, 0, 0],
      my: [0, 0, 0],
      isHovered: false,
      isDirty: true,
    }
  })

  const draw = (key: TKey) => {
    const { canvas, context, tool } = key
    const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))
    if (!size) return
    if (canvas.width !== size) canvas.width = canvas.height = size
    context.clearRect(0, 0, size, size)
    if (renderer && !renderer.gl.isContextLost()) {
      const from = Math.min(560, size * 2)
      context.imageSmoothingQuality = "high"
      context.drawImage(renderer.render(key, from), 0, 0, from, from, 0, 0, size, size)
      return
    }
    // No WebGL: a flat key with the logo
    context.fillStyle = tool.colours[1]
    context.beginPath()
    context.roundRect(size * 0.12, size * 0.12, size * 0.76, size * 0.76, size * 0.24)
    context.fill()
    context.drawImage(drawLogo(tool, size, tool.darkLogo ? "#1c1c1e" : "#fff"), 0, 0)
  }

  let frame = 0
  let last = 0

  // Jelly is the one thing here that wobbles
  const tick = (now: number) => {
    const dt = frameTime(now, last)
    last = now
    let isBusy = false
    for (const key of keys) {
      if (key.press[2]) stepSpring(key.press, dt, 26, 0.8)
      else stepSpring(key.press, dt, 17, 0.34)
      stepSpring(key.mx, dt, 13, 0.42)
      stepSpring(key.my, dt, 13, 0.42)
      const isStill = [key.press, key.mx, key.my]
        .map((spring) => settle(spring, 0.002, 0.01))
        .every(Boolean)
      const isFlowing = key.isHovered && !isReduced
      if (isFlowing) key.time += dt
      const isLive = isFlowing || !isStill
      if (isLive) isBusy = true
      if (!isLive && !key.isDirty) continue
      key.isDirty = !isStill // one last frame at rest
      key.el.style.setProperty("--press", key.press[0].toFixed(3))
      draw(key)
    }
    frame = isBusy ? requestAnimationFrame(tick) : 0
  }

  const run = () => {
    if (frame || signal.aborted) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const timers = new Set<number>()

  for (const key of keys) {
    const { el, canvas } = key
    let pressedAt = 0
    let timer = 0

    const lean = (event: PointerEvent) => {
      if (isReduced) return
      const box = canvas.getBoundingClientRect()
      key.mx[2] = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1)
      key.my[2] = clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1)
      run()
    }
    const release = () => {
      if (!key.press[2]) return
      timers.delete(timer)
      window.clearTimeout(timer)
      timer = window.setTimeout(
        () => {
          key.press[2] = 0
          run()
        },
        Math.max(0, MIN_PRESS_MS - (performance.now() - pressedAt)),
      )
      timers.add(timer)
    }

    el.addEventListener(
      "pointerenter",
      (event) => {
        key.isHovered = event.pointerType === "mouse"
        lean(event)
      },
      { signal },
    )
    el.addEventListener("pointermove", lean, { signal })
    el.addEventListener(
      "pointerdown",
      () => {
        window.clearTimeout(timer)
        pressedAt = performance.now()
        key.press[2] = 1
        run()
      },
      { signal },
    )
    el.addEventListener("pointerup", release, { signal })
    el.addEventListener("pointercancel", release, { signal })
    el.addEventListener(
      "pointerleave",
      () => {
        key.isHovered = false
        key.mx[2] = key.my[2] = 0
        release()
        run()
      },
      { signal },
    )
  }

  const observer = new ResizeObserver(() => {
    for (const key of keys) key.isDirty = true
    run()
  })
  observer.observe(list)

  return () => {
    abort.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
    timers.forEach((timer) => window.clearTimeout(timer))
    renderer?.dispose()
  }
}
