// Moves the three cat cards: a fan at rest, a small lift under the pointer, and
// one large card in the middle of the screen after a press.

import { clamp, frameTime, settle, stepSpring, type TSpring } from "../about/spring"

// Place in the fan, in card widths from the middle of the deck, and tilt
const FAN = [
  { x: -0.6, y: 0.08, tilt: -11 },
  { x: 0, y: 0, tilt: 2 },
  { x: 0.6, y: 0.08, tilt: 11 },
]
const HOVER_SCALE = 1.06
const OPEN_MAX = 322 // px, width of an open photo
const PHOTO_RATIO = 4 / 3 // height to width, as in CatCards.module.scss
// Frame around the photo: a share of the resting card height, less 2 px
const frameOf = (height: number) => height * 0.042 - 2
const NAV_SPACE = 76 // px

// Speed of each spring; the light follows the pointer a little slower
const RATE = { x: 13, y: 13, tilt: 13, scale: 13, lift: 11, mx: 8, my: 8 }
type TKey = keyof typeof RATE
const KEYS = Object.keys(RATE) as TKey[]
// Slightly under 1, so a card lands with a hint of a bounce
const DAMPING = 0.82

type TCatCard = { el: HTMLElement; index: number; s: Record<TKey, TSpring> }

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

  const paint = ({ el, index, s }: TCatCard) => {
    const follow = isReduced ? 0 : s.lift[0]
    const isAbove = opened?.index === index || s.scale[0] > restScale * 1.25
    el.style.zIndex = String(isAbove ? 30 : index + 1)
    el.style.setProperty("--x", `${s.x[0].toFixed(2)}px`)
    el.style.setProperty("--y", `${s.y[0].toFixed(2)}px`)
    el.style.setProperty("--tilt", `${s.tilt[0].toFixed(3)}deg`)
    el.style.setProperty("--scale", s.scale[0].toFixed(4))
    el.style.setProperty("--lift", clamp(s.lift[0], 0, 1).toFixed(3))
    el.style.setProperty("--rx", `${((0.5 - s.my[0]) * 12 * follow).toFixed(2)}deg`)
    el.style.setProperty("--ry", `${((s.mx[0] - 0.5) * 14 * follow).toFixed(2)}deg`)
    el.style.setProperty("--mx", s.mx[0].toFixed(3))
    el.style.setProperty("--my", s.my[0].toFixed(3))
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
        stepSpring(spring, dt, RATE[key], DAMPING)
        settle(spring, precision, precision * 8)
        hasMoved = true
      }
      if (hasMoved) {
        paint(card)
        isBusy = true
      }
    }
    frame = isBusy ? requestAnimationFrame(tick) : 0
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
    for (const { index, s } of cards) {
      const isOpen = opened?.index === index
      const isActive = isOpen || (!opened && hovered?.index === index)
      const { x, y, tilt } = FAN[index]
      if (isOpen) {
        const box = deck.getBoundingClientRect()
        s.x[2] = window.innerWidth / 2 - (box.left + box.width / 2)
        s.y[2] = (window.innerHeight + NAV_SPACE) / 2 - (box.top + box.height / 2)
        s.tilt[2] = 0
        s.scale[2] = 1
      } else {
        s.x[2] = x * card
        s.y[2] = y * card
        s.tilt[2] = tilt
        s.scale[2] = restScale * (isActive ? HOVER_SCALE : 1)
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
    opened = card
    deck.toggleAttribute("data-open", !!card)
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
