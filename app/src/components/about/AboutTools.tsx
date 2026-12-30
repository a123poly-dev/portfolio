import { useEffect, useRef, type CSSProperties } from "react"
import { mountJelly } from "./jelly"
import { TOOLS } from "./tools"
import styles from "./AboutTools.module.scss"

// "My tools": jelly keys that lean to the pointer and squash when pressed
export const AboutTools = () => {
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => mountJelly(listRef.current!, TOOLS), [])

  return (
    <section className={styles.section} aria-labelledby="about-tools">
      <h2 id="about-tools" className={styles.heading}>
        My tools
      </h2>
      <ul ref={listRef} className={styles.keys}>
        {TOOLS.map(({ name, colours }) => (
          <li key={name}>
            <div
              className={styles.key}
              style={{ "--glow": colours[1] } as CSSProperties}
              data-key
            >
              <canvas aria-hidden="true" />
              <span className={styles.name}>{name}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.skills}>
        <b>Good at</b> product design, field research, usability tests,
        prototyping, design systems, mentoring
      </p>
    </section>
  )
}
