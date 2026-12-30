import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import classNames from "classnames"
import { ABOUT_ROWS, type TAboutCard } from "./cards"
import { mountWall } from "./wall"
import styles from "./AboutWall.module.scss"

const CardLink = ({ to, label }: { to: string; label: string }) =>
  to.startsWith("/") ? (
    <Link to={to} className={styles.link}>
      {label}
    </Link>
  ) : (
    <a href={to} className={styles.link} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  )

type TCardProps = { card: TAboutCard; number: number; isLazy: boolean }

const Card = ({ card, number, isLazy }: TCardProps) => (
  <div className={styles.card} data-card={card.id}>
    <div className={styles.shadow} />
    <div className={styles.flip}>
      <div className={classNames(styles.face, styles.front)} data-front>
        <div className={styles.top}>
          <span>{card.place}</span>
          <span>{String(number).padStart(2, "0")}</span>
        </div>
        <div className={styles.photo}>
          <img
            src={card.image}
            alt=""
            width={800}
            height={980}
            draggable={false}
            loading={isLazy ? "lazy" : undefined}
          />
        </div>
        <div className={styles.title}>{card.title}</div>
        <div className={styles.when}>{card.when}</div>
        <div className={classNames(styles.foil, styles.sheen)} />
        <div className={styles.glare} />
        <button
          type="button"
          className={styles.hit}
          aria-label={`Flip the card: ${card.title}`}
        />
      </div>
      <div className={classNames(styles.face, styles.back)} data-back inert>
        <div className={styles.foil} />
        <div className={styles.glare} />
        <div className={styles.top}>
          <span>{card.place}</span>
          <span>{card.when}</span>
        </div>
        <p className={classNames(styles.headline, card.isNumber && styles.number)}>
          {card.headline}
        </p>
        {card.subhead && <p className={styles.subhead}>{card.subhead}</p>}
        <p className={styles.text}>{card.text}</p>
        {card.link && <CardLink {...card.link} />}
        <button type="button" className={styles.hit} aria-label="Flip back" />
      </div>
    </div>
  </div>
)

// Photo cards that flip to a short story, and a glass drop to drag over them.
// React renders the cards once; wall.ts moves them.
export const AboutWall = () => {
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => mountWall(stageRef.current!), [])

  let number = 0

  return (
    <div ref={stageRef} className={styles.stage} data-place="about_cards">
      <h1 className={styles.heading}>
        <span>Hi, I’m Polina</span>
      </h1>
      <p className={styles.hint}>Tap a card to read its story</p>
      {ABOUT_ROWS.map((row, rowIndex) => (
        <div key={row[0].id} className={styles.row} data-row>
          {row.map((card) => (
            <Card key={card.id} card={card} number={++number} isLazy={rowIndex > 0} />
          ))}
          <div className={styles.spacer} data-spacer />
        </div>
      ))}
      <div className={styles.loupe} data-loupe aria-hidden="true">
        <div className={styles.puck}>
          <div className={styles.glass}>
            <div className={styles.bend}>
              <div className={styles.world} data-world inert />
            </div>
          </div>
          <canvas className={styles.shine} />
        </div>
      </div>
    </div>
  )
}
