// LOFI-FORK: the Books | Podcasts switch under the title of each tab (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useEffect } from "react"
import { View } from "react-native"
import { makeMutable } from "react-native-reanimated"

import { usePageFrame } from "@/podcasts/usePageFrame"

import { useStandingFold } from "./Halves"
import { Segments, moveTo } from "./Segments"
import { goToSection } from "./goToSection"
import { type Section, sectionNow, useSection } from "./section"

const SECTIONS = [
  { id: "books", label: "Books", testID: "section-switch-books" },
  { id: "podcasts", label: "Podcasts", testID: "section-switch-podcasts" },
] as const

const placeOf = (section: Section) =>
  SECTIONS.findIndex(({ id }) => id === section)

/**
 * Where the chosen part stands, for the switches of all pages together: each half of a tab draws
 * a switch of its own, and the part goes on moving on the page that comes.
 */
const place = makeMutable(placeOf(sectionNow()))
let aim = sectionNow()

function slideTo(section: Section) {
  if (section === aim) return
  aim = section
  moveTo(place, placeOf(section))
}

/**
 * Changes what all four tabs show, in place. Put it first in the page's scroll view: it keeps the
 * page's own sides, and on the open phone it is as wide as the left half. `current` is the half
 * that the page belongs to.
 */
export function SectionSwitch({ current }: { current: Section }) {
  const router = useRouter()
  const segments = useSegments()
  const section = useSection()
  const { left, right } = usePageFrame()
  const fold = useStandingFold()
  // A link can change the half too.
  useEffect(() => slideTo(section), [section])
  return (
    <View
      style={
        fold === null
          ? { paddingLeft: left, paddingRight: right }
          : { marginLeft: left, width: fold - 2 * left }
      }
    >
      <Segments
        items={SECTIONS}
        chosen={current}
        place={place}
        onChoose={(id) => {
          slideTo(id)
          goToSection(router, segments, id)
        }}
      />
    </View>
  )
}
