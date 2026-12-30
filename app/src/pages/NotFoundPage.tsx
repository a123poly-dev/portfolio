import { useEffect } from "react"
import { Link } from "react-router-dom"
import { Navbar } from "@design-system/features/Navbar"
import { CatCards } from "../components/notFound/CatCards"
import { ROOT_PATH } from "../constants/routePathConstants"
import styles from "./NotFoundPage.module.scss"

const TITLE = "404 · Polina's Portfolio"

export const NotFoundPage = () => {
  useEffect(() => {
    const previous = document.title
    document.title = TITLE
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <>
      {/* The site answers every address with 200, so tell search engines here */}
      <meta name="robots" content="noindex" />
      <Navbar />
      <main className={styles.page}>
        <CatCards />
        <p className={styles.label}>Error 404</p>
        <h1 className={styles.text}>
          Sorry, this page doesn’t exist
        </h1>
        <p className={styles.hint}>
          But you can see my cat Alexa. Press a photo to look closer.
        </p>
        <Link to={ROOT_PATH} className={styles.button}>
          Back to home
        </Link>
      </main>
    </>
  )
}
