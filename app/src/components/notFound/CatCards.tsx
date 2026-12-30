import { useLayoutEffect, useRef, useState } from "react"
import harness from "../../pages/assets/not-found/harness.webp"
import sofa from "../../pages/assets/not-found/sofa.webp"
import table from "../../pages/assets/not-found/table.webp"
import { mountCatCards } from "./catCards"
import styles from "./CatCards.module.scss"

const PHOTOS = [
  { image: sofa, name: "Alexa sits on the sofa" },
  { image: table, name: "Alexa stares from behind the table" },
  { image: harness, name: "Alexa in her orange harness, eyes wide" },
]

// A new order on every page load (Fisher-Yates)
const shuffle = <T,>(items: T[]) => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// Three glossy photo cards in a fan. A press makes a card large, another press
// puts it back. React renders the cards once; catCards.ts moves them.
export const CatCards = () => {
  const deckRef = useRef<HTMLDivElement>(null)
  // Left to right; the last one lies on top
  const [photos] = useState(() => shuffle(PHOTOS))

  useLayoutEffect(() => mountCatCards(deckRef.current!), [])

  return (
    <div ref={deckRef} className={styles.deck}>
      <div className={styles.veil} data-veil />
      {photos.map(({ image, name }) => (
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
            <img
              className={styles.photo}
              src={image}
              alt=""
              width={1200}
              height={1600}
              draggable={false}
            />
            <span className={styles.foil} />
            <span className={styles.glare} />
          </span>
        </button>
      ))}
    </div>
  )
}
