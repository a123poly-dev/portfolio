import { useLayoutEffect, useRef } from "react"
import harness from "../../pages/assets/not-found/harness.webp"
import sofa from "../../pages/assets/not-found/sofa.webp"
import table from "../../pages/assets/not-found/table.webp"
import { mountCatCards } from "./catCards"
import styles from "./CatCards.module.scss"

// Left to right; the last one lies on top
const PHOTOS = [
  { image: sofa, name: "Alexa sits on the sofa" },
  { image: table, name: "Alexa stares from behind the table" },
  { image: harness, name: "Alexa in her orange harness, eyes wide" },
]

// Three glossy photo cards in a fan. A press makes a card large, another press
// puts it back. React renders the cards once; catCards.ts moves them.
export const CatCards = () => {
  const deckRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => mountCatCards(deckRef.current!), [])

  return (
    <div ref={deckRef} className={styles.deck}>
      <div className={styles.veil} data-veil />
      {PHOTOS.map(({ image, name }) => (
        <button
          key={name}
          type="button"
          className={styles.card}
          aria-label={`${name}. Larger photo`}
          aria-expanded={false}
          data-card
        >
          <span className={styles.shadow} />
          <span className={styles.face}>
            <span className={styles.foil} />
            <img
              className={styles.photo}
              src={image}
              alt=""
              width={1100}
              height={1100}
              draggable={false}
            />
            <span className={`${styles.foil} ${styles.sheen}`} />
            <span className={styles.glare} />
          </span>
        </button>
      ))}
    </div>
  )
}
