// Moves the photo cards. In each row one card can be active: it straightens and
// gets its full width, and the others share what is left. Below 1000 px every
// row scrolls sideways instead, and a tap flips a card.

import { makeGlass } from "./glass"
import { clamp, frameTime, settle, stepSpring, type TSpring } from "./spring"

const CARD_WIDTH = 288
const CARD_HEIGHT = 428
const WIDE_FROM = 1000
const LOUPE = 232
const ZOOM = 1.42
const LENS_ID = "about-lens"

// Resting tilt of each card, row by row, in degrees
const REST_TILT = [
  [-4, 2, -1.5, 3, -2],
  [-3, 2, -1.5, 1.5, 3.5],
  [-2.5, 2, -1.5, 2, -3],
]

// Speed of each spring. The visible angle follows an eased one (`goal`), so a
// flip starts and ends softly.
const RATE = { x: 10, tilt: 10, lift: 10, goal: 10, angle: 12, mx: 8, my: 8 }
type TKey = keyof typeof RATE
const KEYS = Object.keys(RATE) as TKey[]

type TWallCard = {
  el: HTMLElement
  row: number
  col: number
  index: number
  z: number
  s: Record<TKey, TSpring>
}

export const mountWall = (stage: HTMLElement) => {
  const abort = new AbortController()
  const { signal } = abort
  const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  const isWide = () => window.innerWidth >= WIDE_FROM

  const loupe = stage.querySelector<HTMLElement>("[data-loupe]")!
  const world = stage.querySelector<HTMLElement>("[data-world]")!
  const heading = stage.querySelector<HTMLElement>("h1 span")!
  const rows = [...stage.querySelectorAll<HTMLElement>(":scope > [data-row]")]
  const removeGlass = makeGlass(loupe.querySelector("canvas")!, LOUPE, LENS_ID)

  const cards: TWallCard[] = []
  const byRow = rows.map((rowEl, row) =>
    [...rowEl.querySelectorAll<HTMLElement>("[data-card]")].map((el, col) => {
      const card: TWallCard = {
        el,
        row,
        col,
        index: cards.length,
        z: 0,
        s: {
          x: [0, 0, 0],
          tilt: [0, 0, 0],
          lift: [0, 0, 0],
          goal: [0, 0, 0],
          angle: [0, 0, 0],
          mx: [0.3, 0, 0.3],
          my: [0.3, 0, 0.3],
        },
      }
      cards.push(card)
      return card
    }),
  )

  let active: TWallCard | null = null
  let opened: TWallCard | null = null
  let step = 0
  let pad = 0
  let twins: HTMLElement[] = []

  /* Layout */

  const activeCol = (row: number) => {
    if (active?.row === row) return active.col
    if (opened?.row === row) return opened.col
    return -1
  }

  const startOf = (row: number) =>
    isWide()
      ? (stage.clientWidth - CARD_WIDTH - step * (byRow[row].length - 1)) / 2
      : pad

  const positions = (row: number) => {
    const count = byRow[row].length
    const open = activeCol(row)
    const start = startOf(row)
    if (!isWide() || open < 0 || open === count - 1) {
      return byRow[row].map((_, i) => start + step * i)
    }
    const squeezed = (step * (count - 1) - CARD_WIDTH - 10) / (count - 2)
    let x = start
    return byRow[row].map((_, i) => {
      const own = x
      x += i === open ? CARD_WIDTH + 10 : squeezed
      return own
    })
  }

  const layout = () => {
    rows.forEach((_, row) => {
      const xs = positions(row)
      const open = activeCol(row)
      byRow[row].forEach(({ s }, col) => {
        const isOpen = col === open
        s.x[2] = xs[col]
        s.tilt[2] = isOpen ? 0 : REST_TILT[row % REST_TILT.length][col] ?? 0
        s.lift[2] = isOpen ? 1 : 0
        if (!isOpen) s.mx[2] = s.my[2] = 0.3
      })
    })
    run()
  }

  /* Drawing */

  const paint = (card: TWallCard) => {
    const { x, tilt, lift, angle, mx, my } = card.s
    const radians = (angle[0] * Math.PI) / 180
    const edge = Math.abs(Math.sin(radians)) // 1 when the card is seen from the side
    const follow = isReduced ? 0 : lift[0] * (1 - edge * 0.85)
    const { style } = card.el

    const z = card === active ? 30 : edge > 0.15 ? 25 : lift[0] > 0.5 ? 20 : card.col + 1
    if (card.z !== z) {
      card.z = z
      style.zIndex = String(z)
    }
    style.setProperty("--x", `${x[0].toFixed(2)}px`)
    style.setProperty("--tilt", `${tilt[0].toFixed(3)}deg`)
    style.setProperty("--lift", lift[0].toFixed(3))
    style.setProperty("--ry", `${(angle[0] + (mx[0] - 0.5) * 13 * follow).toFixed(2)}deg`)
    style.setProperty("--rx", `${((0.5 - my[0]) * 11 * follow).toFixed(2)}deg`)
    style.setProperty("--edge", edge.toFixed(3))
    style.setProperty("--flat", Math.max(0.1, Math.abs(Math.cos(radians))).toFixed(3))
    style.setProperty("--mx", mx[0].toFixed(3))
    style.setProperty("--my", my[0].toFixed(3))
    const twin = twins[card.index]
    if (twin) twin.style.cssText = style.cssText
  }

  let frame = 0
  let last = 0

  const tick = (now: number) => {
    const dt = frameTime(now, last)
    last = now
    let isBusy = false
    for (const card of cards) {
      let hasMoved = false
      card.s.angle[2] = card.s.goal[0]
      for (const key of KEYS) {
        const spring = card.s[key]
        if (spring[0] === spring[2] && !spring[1]) continue
        const precision = ["x", "angle", "tilt", "goal"].includes(key) ? 0.02 : 0.002
        stepSpring(spring, dt, RATE[key])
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
        card.s.angle[2] = card.s.goal[2]
        for (const key of KEYS) {
          card.s[key][0] = card.s[key][2]
          card.s[key][1] = 0
        }
        paint(card)
      }
      return
    }
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  /* Hover, flip, scroll */

  const setActive = (card: TWallCard | null) => {
    if (card === active) return
    active = card
    layout()
  }

  const flip = (card: TWallCard, direction: 1 | -1, moveFocus: boolean) => {
    const isOpen = opened === card
    if (!isOpen && opened) flip(opened, 1, false)
    opened = isOpen ? null : card
    card.s.goal[2] += 180 * direction
    const front = card.el.querySelector<HTMLElement>("[data-front]")!
    const back = card.el.querySelector<HTMLElement>("[data-back]")!
    front.inert = !isOpen
    back.inert = isOpen
    if (moveFocus) {
      ;(isOpen ? front : back).querySelector("button")!.focus({ preventScroll: true })
    }
    run()
  }

  // Which card the pointer means comes from where the cards are going, not from
  // where they are mid-move, so nothing flickers
  const pick = (event: MouseEvent, row: number) => {
    const box = rows[row].getBoundingClientRect()
    const px = event.clientX - box.left
    const py = event.clientY - box.top
    if (py < 24 || py > CARD_HEIGHT + 44) return null
    const xs = positions(row)
    const isOver = (col: number) => px >= xs[col] && px <= xs[col] + CARD_WIDTH
    const open = activeCol(row)
    if (open >= 0 && isOver(open)) return byRow[row][open]
    for (let col = xs.length - 1; col >= 0; col--) {
      if (isOver(col)) return byRow[row][col]
    }
    return null
  }

  const cardOf = (target: EventTarget | null) => {
    const el = (target as Element | null)?.closest("[data-card]")
    return cards.find((card) => card.el === el) ?? null
  }

  rows.forEach((rowEl, row) => {
    rowEl.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse" || !isWide()) return
        const card = pick(event, row)
        setActive(card)
        if (!card || isReduced) return
        const box = rowEl.getBoundingClientRect()
        const left = box.left + positions(row)[card.col]
        card.s.mx[2] = clamp((event.clientX - left) / CARD_WIDTH, 0, 1)
        card.s.my[2] = clamp((event.clientY - box.top - 28) / CARD_HEIGHT, 0, 1)
        run()
      },
      { signal },
    )

    rowEl.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType === "mouse" && isWide()) setActive(null)
      },
      { signal },
    )

    rowEl.addEventListener(
      "click",
      (event) => {
        if ((event.target as Element).closest("a")) return
        const isKeyboard = event.detail === 0
        const card = isKeyboard || !isWide() ? cardOf(event.target) : pick(event, row)
        if (!card) return
        setActive(card)
        const box = card.el.getBoundingClientRect()
        const isRightHalf = event.clientX > box.left + box.width / 2
        flip(card, isKeyboard || isRightHalf ? 1 : -1, isKeyboard)
        layout()
        if (isWide()) return
        // Touch: keep the open card in the middle and give its foil some light
        card.s.mx[2] = 0.7
        card.s.my[2] = 0.6
        if (opened === card) {
          rowEl.scrollTo({
            left: positions(row)[card.col] - (rowEl.clientWidth - CARD_WIDTH) / 2,
            behavior: isReduced ? "auto" : "smooth",
          })
        }
        if (!opened) setActive(null)
        run()
      },
      { signal },
    )

    rowEl.addEventListener(
      "focusin",
      (event) => {
        if ((event.target as Element).matches(":focus-visible")) setActive(cardOf(event.target))
      },
      { signal },
    )
  })

  /* The glass drop: a live copy of the stage, enlarged and bent */

  const drop = { x: 0, y: 0, hasMoved: false }

  const aim = () => {
    loupe.style.setProperty("--x", `${drop.x}px`)
    loupe.style.setProperty("--y", `${drop.y}px`)
    const dx = LOUPE / 2 - (drop.x + LOUPE / 2) * ZOOM
    const dy = LOUPE / 2 - (drop.y + LOUPE / 2) * ZOOM
    world.style.transform = `translate(${dx}px, ${dy}px) scale(${ZOOM})`
  }

  const copyStage = () => {
    twins = []
    world.replaceChildren()
    if (!isWide()) return
    world.style.width = `${stage.clientWidth}px`
    world.style.height = `${stage.clientHeight}px`
    for (const el of stage.children) {
      if (el === loupe) continue
      const copy = el.cloneNode(true) as HTMLElement
      copy.style.cssText = `position:absolute;margin:0;left:0;width:100%;top:${(el as HTMLElement).offsetTop}px;font-size:${getComputedStyle(el).fontSize}`
      world.append(copy)
    }
    twins = [...world.querySelectorAll<HTMLElement>("[data-card]")]
  }

  // Pressing the drop squeezes it a little, and it wobbles back
  const squash: TSpring = [0, 0, 0]
  let squashFrame = 0
  let squashLast = 0
  const squashTick = (now: number) => {
    stepSpring(squash, frameTime(now, squashLast), 15, 0.3)
    squashLast = now
    const isDone = settle(squash, 0.002, 0.01)
    loupe.style.setProperty("--sx", String(1 + squash[0] * 0.05))
    loupe.style.setProperty("--sy", String(1 - squash[0] * 0.05))
    squashFrame = isDone ? 0 : requestAnimationFrame(squashTick)
  }
  const press = (value: number) => {
    squash[2] = isReduced ? 0 : value
    if (squashFrame) return
    squashLast = performance.now()
    squashFrame = requestAnimationFrame(squashTick)
  }

  let grab: { dx: number; dy: number } | null = null
  loupe.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button) return
      loupe.setPointerCapture(event.pointerId)
      grab = { dx: event.clientX - drop.x, dy: event.clientY - drop.y }
      press(1)
    },
    { signal },
  )
  loupe.addEventListener(
    "pointermove",
    (event) => {
      if (!grab) return
      drop.hasMoved = true
      drop.x = clamp(event.clientX - grab.dx, -60, stage.clientWidth - 170)
      drop.y = clamp(event.clientY - grab.dy, -20, stage.clientHeight - 170)
      aim()
    },
    { signal },
  )
  const release = () => {
    if (!grab) return
    grab = null
    press(0)
  }
  loupe.addEventListener("pointerup", release, { signal })
  loupe.addEventListener("pointercancel", release, { signal })

  /* Size */

  const resize = () => {
    const width = stage.clientWidth
    pad = isWide() ? 36 : 20
    step = isWide() ? Math.min(226, (width - 72 - CARD_WIDTH) / 4) : 212
    rows.forEach((rowEl, row) => {
      const spacer = rowEl.querySelector<HTMLElement>("[data-spacer]")!
      spacer.style.width = isWide()
        ? "0"
        : `${pad * 2 + step * (byRow[row].length - 1) + CARD_WIDTH}px`
    })
    if (!drop.hasMoved) {
      // Starts to the right of the name, above the first row, so it covers no text
      const nameRight = heading.getBoundingClientRect().right - stage.getBoundingClientRect().left
      const rowRight = startOf(0) + step * (byRow[0].length - 1) + CARD_WIDTH
      drop.x = Math.min(width - LOUPE - 12, Math.max(nameRight + 24, rowRight + 20))
      drop.y = Math.max(88, rows[0].offsetTop - 184)
    }
    copyStage()
    aim()
    cards.forEach(paint)
    layout()
  }

  // The cards spread out from the middle of each row
  resize()
  if (!isReduced) {
    for (const card of cards) {
      card.s.x[0] = isWide() ? (stage.clientWidth - CARD_WIDTH) / 2 : pad
      card.s.tilt[0] = 0
      paint(card)
    }
  }
  layout()
  window.addEventListener("resize", resize, { signal })
  document.fonts.ready.then(() => {
    if (!signal.aborted) resize()
  })

  return () => {
    abort.abort()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(squashFrame)
    removeGlass()
    world.replaceChildren()
    for (const { el } of cards) {
      el.querySelector<HTMLElement>("[data-front]")!.inert = false
      el.querySelector<HTMLElement>("[data-back]")!.inert = true
    }
  }
}
