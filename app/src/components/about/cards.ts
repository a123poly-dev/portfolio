import {
  OKEY_APP_PATH,
  PULKOVO_PATH,
  SYNTHUX_END_TO_END_PATH,
  YA_CALLS_PATH,
} from "../../constants/routePathConstants"
import { isCaseVisible } from "../../constants/synthuxCases"

import airport from "../../pages/assets/about/airport.webp"
import alexa from "../../pages/assets/about/alexa.webp"
import brave from "../../pages/assets/about/brave.webp"
import config from "../../pages/assets/about/config.webp"
import lab from "../../pages/assets/about/lab.webp"
import lecture from "../../pages/assets/about/lecture.webp"
import me from "../../pages/assets/about/me.webp"
import members from "../../pages/assets/about/members.webp"
import mirror from "../../pages/assets/about/mirror.webp"
import okey from "../../pages/assets/about/okey.webp"
import sketch from "../../pages/assets/about/sketch.webp"
import synthux from "../../pages/assets/about/synthux.webp"
import team from "../../pages/assets/about/team.webp"

export type TAboutCard = {
  id: string
  image: string
  place: string
  title: string
  /** Under the title on the front, top right on the back */
  when: string
  headline: string
  /** Big numbers get a bigger headline */
  isNumber?: boolean
  subhead?: string
  text: string
  link?: { to: string; label: string }
}

// Each inner array is one row on the wall, at most five cards
export const ABOUT_ROWS: TAboutCard[][] = [
  [
    {
      id: "me",
      image: me,
      place: "Product designer",
      title: "Me, in focus",
      when: "Helsinki",
      headline: "I like things sharp.",
      text: "I’m Polina, a product designer. I spent six years studying optics first. The job feels the same: make a blurry thing clear.",
    },
    {
      id: "alexa",
      image: alexa,
      place: "At home",
      title: "Alexa",
      when: "My cat",
      headline: "Off the street",
      text: "I rescued Alexa from the street. Now she has a home, and a spot on my desk right next to the laptop.",
    },
    {
      id: "mirror",
      image: mirror,
      place: "SPIE, Munich",
      title: "Mirrors for space",
      when: "2015",
      headline: "Lighter, not weaker",
      text: "At university I studied optics. This is my poster on lightweight mirrors for space telescopes, at the SPIE conference in Munich.",
    },
    {
      id: "lab",
      image: lab,
      place: "ITMO University",
      title: "The lab we opened",
      when: "2015",
      headline: "4 students, 1 lab",
      text: "Together we started a student lab of optical engineering. I led the research side. We built light experiments by hand and ran weekly workshops.",
      link: {
        to: "https://news.itmo.ru/en/archive/news/4515/",
        label: "Read the news",
      },
    },
  ],
  [
    {
      id: "sketch",
      image: sketch,
      place: "Yandex",
      title: "Before Figma",
      when: "2019",
      headline: "5 people",
      subhead: "and one call centre to build",
      text: "I was the only designer. We started on this board and finished the first version in three months.",
      link: { to: YA_CALLS_PATH, label: "See the case" },
    },
    {
      id: "okey",
      image: okey,
      place: "O’KEY",
      title: "A shop in your hand",
      when: "2019–2021",
      headline: "3.5 → 4.7",
      isNumber: true,
      subhead: "app rating, 2019 to 2022",
      text: "A new app for a supermarket chain. The first screen confused even our own office, so we tested eight scenarios.",
      link: { to: OKEY_APP_PATH, label: "See the case" },
    },
    {
      id: "airport",
      image: airport,
      place: "Pulkovo Airport",
      title: "A dispatcher’s desk",
      when: "2021–2022",
      headline: "−32%",
      isNumber: true,
      subhead: "monthly aircraft maintenance cost in a year",
      text: "I wasn’t allowed to watch dispatchers. I talked my way in, then designed the Timeliner around what I saw.",
      link: { to: PULKOVO_PATH, label: "See the case" },
    },
    {
      id: "team",
      image: team,
      place: "At work",
      title: "Designers, meet designers",
      when: "Internal community",
      headline: "Show your work",
      text: "I started an internal community for designers. We got together, showed our projects and talked them through.",
    },
    {
      id: "lecture",
      image: lecture,
      place: "ITMO University",
      title: "Back with a lecture",
      when: "2021",
      headline: "No palm trees",
      text: "After graduating in optics I came back to give a lecture on design: “Mobile interfaces without palm trees and tinsel”.",
    },
  ],
  [
    {
      id: "brave",
      image: brave,
      place: "ITMO University",
      title: "The last slide",
      when: "2021",
      headline: "Be brave!",
      text: "That is what the slide says. It is how I ended my design lecture for students at my old university.",
    },
    {
      id: "config",
      image: config,
      place: "Helsinki",
      title: "Config watch party",
      when: "2025",
      headline: "Better together",
      subhead: "Helsinki International Design Community",
      text: "I co-organised an evening where local designers watched Figma’s Config together.",
    },
    {
      id: "members",
      image: members,
      place: "Helsinki",
      title: "My people here",
      when: "2025",
      headline: "182 members",
      text: "The community behind that evening. We do meetups, portfolio reviews and lean coffee, offline and online.",
    },
    {
      id: "synthux",
      image: synthux,
      place: "SynthUX",
      title: "My own product",
      when: "2026",
      headline: "AI users",
      subhead: "in a UX lab I’m building myself",
      text: "You give it a design, AI participants try to use it and tell you where they got stuck.",
      link: isCaseVisible("endToEnd")
        ? { to: SYNTHUX_END_TO_END_PATH, label: "See the case" }
        : undefined,
    },
  ],
]
