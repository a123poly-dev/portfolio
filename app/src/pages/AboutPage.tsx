import { AboutTools } from "../components/about/AboutTools"
import { AboutWall } from "../components/about/AboutWall"
import { CaseLayout } from "../components/case/CaseLayout"
import styles from "./AboutPage.module.scss"

export const AboutPage = () => (
  <CaseLayout>
    <div className={styles.page}>
      <AboutWall />
      <AboutTools />
    </div>
  </CaseLayout>
)
