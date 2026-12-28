import { useEffect, useId, useRef } from "react"
import type { MouseEvent, PointerEvent } from "react"
import { ROOT_PATH } from "../../../constants/routePathConstants"
import styles from "./Navbar.module.scss"
import {
  CENTER,
  LOGO_PATH,
  PULSE_TIMELINE,
  SOAK_TIMELINE,
  TIMELINE,
  getClickFrame,
  getFrame,
  getSoakStart,
  toPath,
} from "./inkLogoFrames"
import type { TInkFrame } from "./inkLogoFrames"

// Room around the 24 px logo for the blot and its blur
const INK_AREA = { x: -12, y: -12, width: 48, height: 48 }

// The page opens once the logo has become a blot; the ink soaks in while it loads
const BLOT_READY = PULSE_TIMELINE.settled + SOAK_TIMELINE.blotReady

const goHome = () => window.location.assign(ROOT_PATH)

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

type TLogoLinkProps = {
  /** Runs once the logo has become a blot. Opens the main page by default. */
  onBlot?: () => void
}

/** Nav logo: an ink drop on hover; on click it turns into a blot and the main page opens. */
export const LogoLink = ({ onBlot = goHome }: TLogoLinkProps) => {
  const id = useId().replace(/:/g, "")
  const waxId = `ink-logo-wax-${id}`
  const featherId = `ink-logo-feather-${id}`

  const logoRef = useRef<SVGPathElement>(null)
  const dropRef = useRef<SVGCircleElement>(null)
  const splatRef = useRef<SVGPathElement>(null)
  const letterRef = useRef<SVGPathElement>(null)
  const featherRef = useRef<SVGFEGaussianBlurElement>(null)

  const state = useRef<"resting" | "dropping" | "soaking">("resting")
  const elapsed = useRef(0)
  const request = useRef(0)

  const draw = ({ logoOpacity, drop, splat, letter, ...ink }: TInkFrame) => {
    const { letterOpacity = 1, splatOpacity = 1, splatBlur = 0, scale = 1 } = ink
    logoRef.current?.setAttribute("opacity", String(logoOpacity))
    dropRef.current?.setAttribute("visibility", drop ? "visible" : "hidden")
    splatRef.current?.setAttribute("visibility", splat ? "visible" : "hidden")
    if (drop) {
      dropRef.current?.setAttribute("r", String(drop.radius))
      dropRef.current?.setAttribute("opacity", String(drop.opacity))
    }
    if (splat) {
      splatRef.current?.setAttribute("d", toPath(splat))
      splatRef.current?.setAttribute("opacity", String(splatOpacity))
      splatRef.current?.setAttribute(
        "transform",
        `translate(${CENTER} ${CENTER}) scale(${scale}) translate(${-CENTER} ${-CENTER})`,
      )
      letterRef.current?.setAttribute("d", toPath(letter))
      letterRef.current?.setAttribute("fill-opacity", String(letterOpacity))
      featherRef.current?.setAttribute("stdDeviation", String(splatBlur))
      if (splatBlur > 0) splatRef.current?.setAttribute("filter", `url(#${featherId})`)
      else splatRef.current?.removeAttribute("filter")
    }
  }

  const run = (
    duration: number,
    getFrameAt: (milliseconds: number) => TInkFrame,
    callbackAt: number,
    callback: () => void,
  ) => {
    cancelAnimationFrame(request.current)
    const startedAt = performance.now()
    elapsed.current = 0
    const tick = (now: number) => {
      const previous = elapsed.current
      elapsed.current = Math.max(0, now - startedAt)
      draw(getFrameAt(elapsed.current))
      if (elapsed.current < duration) request.current = requestAnimationFrame(tick)
      if (previous < callbackAt && elapsed.current >= callbackAt) callback()
    }
    request.current = requestAnimationFrame(tick)
  }

  useEffect(() => {
    // The Back button can restore the page as it was left, mid-animation or with
    // the logo soaked away
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      cancelAnimationFrame(request.current)
      state.current = "resting"
      draw(getFrame(TIMELINE.end))
    }
    window.addEventListener("pageshow", restore)
    return () => {
      window.removeEventListener("pageshow", restore)
      cancelAnimationFrame(request.current)
    }
  }, [])

  const handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType === "touch" || state.current !== "resting" || reducedMotion()) return
    state.current = "dropping"
    run(TIMELINE.end, getFrame, TIMELINE.end, () => {
      state.current = "resting"
    })
  }

  const handleClick = (event: MouseEvent) => {
    const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    // A second click doesn't wait for the ink: the link opens at once
    if (opensElsewhere || state.current === "soaking" || reducedMotion()) return
    event.preventDefault()
    const start = getSoakStart(state.current === "dropping" ? elapsed.current : TIMELINE.end)
    state.current = "soaking"
    run(
      PULSE_TIMELINE.settled + SOAK_TIMELINE.end,
      (milliseconds) => getClickFrame(milliseconds, start),
      BLOT_READY,
      onBlot,
    )
  }

  return (
    <a
      href={ROOT_PATH}
      className={styles.logo}
      aria-label="Home"
      data-track="nav_click"
      data-track-target="logo"
      data-track-place="desktop"
      onPointerEnter={handlePointerEnter}
      onClick={handleClick}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="currentColor"
        overflow="visible"
        aria-hidden="true"
      >
        <defs>
          {/* The P is wax: ink never covers it */}
          <mask id={waxId} maskUnits="userSpaceOnUse" {...INK_AREA}>
            <rect {...INK_AREA} fill="#fff" />
            <path ref={letterRef} fill="#000" />
          </mask>
          <filter id={featherId} filterUnits="userSpaceOnUse" {...INK_AREA}>
            <feGaussianBlur ref={featherRef} />
          </filter>
        </defs>
        <path ref={logoRef} d={LOGO_PATH} />
        <circle ref={dropRef} cx={CENTER} cy={CENTER} visibility="hidden" />
        <path ref={splatRef} visibility="hidden" mask={`url(#${waxId})`} />
      </svg>
    </a>
  )
}
