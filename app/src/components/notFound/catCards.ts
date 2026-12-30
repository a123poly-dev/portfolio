// Moves the three cat cards: a fan at rest, a small lift under the pointer, and
// one large card in the middle of the screen after a press. A card never passes
// through the ones above it: it first slides out of the deck sideways while they
// make room, and only then comes to the front. It goes back the same way.

import { clamp, frameTime, settle, stepSpring, type TSpring } from "../about/spring"

// Place in the fan, in card widths from the middle of the deck, and tilt
const FAN = [
  { x: -0.6, y: 0.08, tilt: -11 },
  { x: 0, y: 0, tilt: 2 },
  { x: 0.6, y: 0.08, tilt: 11 },
]
// Beside the deck, clear of the cards above: where the moving card waits, and how
// far each card steps aside. The top card has nothing above it.
const ASIDE = [
  { x: -0.9, y: 0.1, tilt: -6, shift: [0, 0.3, 0.3] },
  { x: -0.3, y: -0.04, tilt: -3, shift: [-0.12, 0, 0.38] },
  null,
]
const ASIDE_MAX = 0.8 // s, moves on even if the way never cleared
const HOVER_SCALE = 1.06
const OPEN_MAX = 322 // px, width of an open photo
const PHOTO_RATIO = 4 / 3 // height to width, as in CatCards.module.scss
// Frame around the photo: a share of the resting card height, less 2 px
const frameOf = (height: number) => height * 0.042 - 2
// Lean to the pointer at the edges of a card, degrees: up and down, left and right
const LEAN = { rest: { x: 6, y: 7 }, open: { x: 10, y: 10 } }
const NAV_SPACE = 76 // px

// Speed of each spring; the light follows the pointer a little slower
const RATE = { x: 15, y: 15, tilt: 14, scale: 14, lift: 11, mx: 8, my: 8 }
type TKey = keyof typeof RATE
const KEYS = Object.keys(RATE) as TKey[]
// Under 1 a card overshoots a little and swings back; the light does not bounce
const DAMPING = { x: 0.66, y: 0.66, tilt: 0.55, scale: 0.68, lift: 1, mx: 1, my: 1 }

// rest: in the fan. out: sliding out from under the others. open: large, in front.
// back: in front, on the way to its place beside the deck.
type TPhase = "rest" | "out" | "open" | "back"
type TCatCard = {
  el: HTMLElement
  index: number
  phase: TPhase
  /** Seconds in this phase */
  time: number
  s: Record<TKey, TSpring>
}
type TBox = { x: number; y: number; w: number; h: number; turn: number }

// Two turned rectangles are apart if a gap shows along one of their sides
const isApart = (a: TBox, b: TBox) =>
  [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].some((axis) => {
    const reach = ({ w, h, turn }: TBox) =>
      (w * Math.abs(Math.cos(axis - turn)) + h * Math.abs(Math.sin(axis - turn))) / 2
    const distance = (b.x - a.x) * Math.cos(axis) + (b.y - a.y) * Math.sin(axis)
    return Math.abs(distance) > reach(a) + reach(b)
  })

export const mountCatCards = (deck: HTMLElement) => {
  const abort = new AbortController()
  const { signal } = abort
  const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches

  let hovered: TCatCard | null = null
  let opened: TCatCard | null = null
  // Photos are laid out at their large size and scaled down, so they stay sharp
  let restScale = 1

  // Cards start as one straight pile and fan out
  const cards = [...deck.querySelectorAll<HTMLElement>("[data-card]")].map(
    (el, index): TCatCard => ({
      el,
      index,
      phase: "rest",
      time: 0,
      s: {
        x: [0, 0, 0],
        y: [0, 0, 0],
        tilt: [0, 0, 0],
        scale: [0, 0, 0],
        lift: [0, 0, 0],
        mx: [0.3, 0, 0.3],
        my: [0.3, 0, 0.3],
      },
    }),
  )

  /* Drawing */

  const paint = ({ el, index, phase, s }: TCatCard) => {
    // Grows with the card, so the lean never jumps
    const openness = clamp((s.scale[0] - restScale) / (1 - restScale || 1), 0, 1)
    const lean = (axis: "x" | "y") =>
      isReduced ? 0 : s.lift[0] * (LEAN.rest[axis] + (LEAN.open[axis] - LEAN.rest[axis]) * openness)
    el.style.zIndex = String(phase === "open" ? 31 : phase === "back" ? 30 : index + 1)
    el.style.setProperty("--x", `${s.x[0].toFixed(2)}px`)
    el.style.setProperty("--y", `${s.y[0].toFixed(2)}px`)
    el.style.setProperty("--tilt", `${s.tilt[0].toFixed(3)}deg`)
    el.style.setProperty("--scale", s.scale[0].toFixed(4))
    el.style.setProperty("--lift", clamp(s.lift[0], 0, 1).toFixed(3))
    el.style.setProperty("--rx", `${((0.5 - s.my[0]) * 2 * lean("x")).toFixed(2)}deg`)
    el.style.setProperty("--ry", `${((s.mx[0] - 0.5) * 2 * lean("y")).toFixed(2)}deg`)
    el.style.setProperty("--mx", s.mx[0].toFixed(3))
    el.style.setProperty("--my", s.my[0].toFixed(3))
  }

  /* Out of the deck and back */

  const setPhase = (card: TCatCard, phase: TPhase) => {
    card.phase = phase
    card.time = 0
    deck.toggleAttribute("data-open", cards.some((other) => other.phase === "open"))
    paint(card)
  }

  const boxOf = ({ el, s }: TCatCard): TBox => {
    const { frame } = restSize()
    return {
      x: s.x[0],
      y: s.y[0],
      w: el.offsetWidth * s.scale[0] + 2 * frame,
      h: el.offsetHeight * s.scale[0] + 2 * frame,
      turn: (s.tilt[0] * Math.PI) / 180,
    }
  }

  // Changes layers only once nothing that lies above the card touches it
  const advance = (dt: number) => {
    let hasChanged = false
    for (const card of cards) {
      if (card.phase !== "out" && card.phase !== "back") continue
      card.time += dt
      const box = boxOf(card)
      const isClear = cards.every(
        (other) => other.index <= card.index || isApart(box, boxOf(other)),
      )
      if (!isClear && card.time < ASIDE_MAX) continue
      setPhase(card, card.phase === "out" ? "open" : "rest")
      hasChanged = true
    }
    if (hasChanged) layout()
  }

  let frame = 0
  let last = 0

  const tick = (now: number) => {
    const dt = frameTime(now, last)
    last = now
    let isBusy = false
    for (const card of cards) {
      let hasMoved = false
      for (const key of KEYS) {
        const spring = card.s[key]
        if (spring[0] === spring[2] && !spring[1]) continue
        const precision = key === "x" || key === "y" || key === "tilt" ? 0.02 : 0.0005
        stepSpring(spring, dt, RATE[key], DAMPING[key])
        settle(spring, precision, precision * 8)
        hasMoved = true
      }
      if (hasMoved) {
        paint(card)
        isBusy = true
      }
    }
    advance(dt)
    const isMoving = isBusy || cards.some(({ phase }) => phase === "out" || phase === "back")
    frame = isMoving ? requestAnimationFrame(tick) : 0
  }

  const run = () => {
    if (isReduced) {
      for (const card of cards) {
        for (const key of KEYS) card.s[key] = [card.s[key][2], 0, card.s[key][2]]
        paint(card)
      }
      return
    }
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  /* Layout */

  // The deck is as tall as a resting card: photo plus frame. The frame keeps its
  // thickness when a card grows.
  const restSize = () => {
    const frame = frameOf(deck.clientHeight)
    const photo = (deck.clientHeight - 2 * frame) / PHOTO_RATIO
    return { frame, photo, card: photo + 2 * frame }
  }

  const layout = () => {
    const { photo, card } = restSize()
    restScale = photo / cards[0].el.offsetWidth
    const mover = cards.find(({ phase }) => phase === "out" || phase === "back")
    const shift = mover && ASIDE[mover.index]?.shift
    for (const { index, phase, s } of cards) {
      const isAside = phase === "out" || phase === "back"
      const isActive =
        phase === "out" || phase === "open" || (!opened && !mover && hovered?.index === index)
      const { x, y, tilt } = (isAside && ASIDE[index]) || FAN[index]
      if (phase === "open") {
        const box = deck.getBoundingClientRect()
        s.x[2] = window.innerWidth / 2 - (box.left + box.width / 2)
        s.y[2] = (window.innerHeight + NAV_SPACE) / 2 - (box.top + box.height / 2)
        s.tilt[2] = 0
        s.scale[2] = 1
      } else {
        s.x[2] = (x + (isAside ? 0 : (shift?.[index] ?? 0))) * card
        s.y[2] = y * card
        s.tilt[2] = tilt
        s.scale[2] = restScale * (isActive && !isAside ? HOVER_SCALE : 1)
      }
      s.lift[2] = isActive ? 1 : 0
      if (!isActive) s.mx[2] = s.my[2] = 0.3
    }
    run()
  }

  const resize = () => {
    const { frame, photo } = restSize()
    const large = Math.min(
      OPEN_MAX,
      window.innerWidth * 0.76,
      (window.innerHeight - NAV_SPACE - 72) / PHOTO_RATIO,
    )
    deck.style.setProperty("--large", `${Math.max(large, photo)}px`)
    deck.style.setProperty("--frame", `${frame.toFixed(2)}px`)
    layout()
  }

  /* Hover and press */

  const setOpened = (card: TCatCard | null) => {
    if (card === opened) return
    const previous = opened
    opened = card
    // A press half-way turns the card round from where it is
    if (previous) {
      const isInFront = previous.phase === "open" && !isReduced && ASIDE[previous.index]
      setPhase(previous, isInFront ? "back" : "rest")
    }
    if (card) {
      const isUnder = card.phase === "rest" && !isReduced && ASIDE[card.index]
      setPhase(card, isUnder ? "out" : "open")
    }
    cards.forEach((other) => other.el.setAttribute("aria-expanded", String(other === card)))
    layout()
  }

  for (const card of cards) {
    const { el, s } = card
    el.addEventListener("click", () => {
      // No pointer to follow on touch: give the foil some light of its own
      if (opened !== card && hovered !== card) {
        s.mx[2] = 0.68
        s.my[2] = 0.36
      }
      setOpened(opened === card ? null : card)
    }, { signal })
    el.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || (opened && opened !== card)) return
      const hasChanged = hovered !== card
      hovered = card
      const box = el.getBoundingClientRect()
      s.mx[2] = clamp((event.clientX - box.left) / box.width, 0, 1)
      s.my[2] = clamp((event.clientY - box.top) / box.height, 0, 1)
      if (hasChanged) layout()
      else run()
    }, { signal })
    el.addEventListener("pointerleave", () => {
      if (hovered !== card) return
      hovered = null
      layout()
    }, { signal })
    // Tabbing on to something under the veil puts the card back
    el.addEventListener("blur", () => {
      if (opened === card) setOpened(null)
    }, { signal })
  }

  deck.querySelector("[data-veil]")!.addEventListener("click", () => setOpened(null), { signal })
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpened(null)
  }, { signal })
  window.addEventListener("scroll", () => setOpened(null), { signal, passive: true })
  window.addEventListener("resize", resize, { signal })

  resize()
  for (const card of cards) {
    card.s.scale[0] = restScale * 0.9
    paint(card)
  }

  return () => {
    abort.abort()
    cancelAnimationFrame(frame)
    deck.removeAttribute("data-open")
  }
}
