// LOFI-FORK: the Books | Podcasts switch beside or under the title of each tab (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useEffect } from "react"
import { View } from "react-native"
import { makeMutable } from "react-native-reanimated"

import { usePageFrame } from "@/podcasts/usePageFrame"

import { useStandingFold } from "./Halves"
import { Segments, moveTo } from "./Segments"
import { useWindowFrame } from "./WindowFrame"
import { goToSection } from "./goToSection"
import { type Section, sectionNow, useSection } from "./section"
import { switchPlace } from "./switchPlace"
import { useWhenSeen } from "./useWhenSeen"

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
 * Changes what all four tabs show, in place. Put it after the `PageTitle`, first in the page's
 * scroll view. Where the title's row has room it stands there and takes none from the page, like
 * the title itself; otherwise it has a row of its own and keeps the page's sides. `current` is the
 * half that the page belongs to, and `search` is for a page with iOS's search field.
 */
export function SectionSwitch({
  current,
  search = false,
}: {
  current: Section
  search?: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const section = useSection()
  const { left, right } = usePageFrame()
  const { width, height } = useWindowFrame()
  const fold = useStandingFold()
  const strip = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const inRow = switchPlace({ width, height, fold, left, right, strip, search })
  // A link can change the half too.
  useEffect(() => slideTo(section), [section])
  return (
    <View
      style={inRow ? { height: 0 } : { paddingLeft: left, paddingRight: right }}
    >
      <View style={inRow ? { position: "absolute", ...inRow } : null}>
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
    </View>
  )
}
