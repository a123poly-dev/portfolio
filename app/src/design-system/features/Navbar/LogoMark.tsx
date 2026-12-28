import { LOGO_PATH } from "./inkLogoFrames"

// 24 px logo mark (Figma 313:58111), drawn in currentColor so it follows the theme
export const LogoMark = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="currentColor"
    role="img"
    aria-label="Polina's Portfolio"
  >
    <path d={LOGO_PATH} />
  </svg>
)
