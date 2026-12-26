// LOFI-FORK: a cover that has the colour of the page still has an edge (see FORK.md).
import { StyleSheet, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { useTone } from "./Tone"
import { needsHairline } from "./coverPalette"
import { useMainColor } from "./useCoverColors"

interface Props {
  /** The name its colour is kept under: a show's picture address, or `bookCoverName()`. */
  cover: string | null
  radius: number
}

/**
 * Put it over a cover, as its last sibling: a hairline around a black cover on black or a white one
 * on white, and nothing on any other. Nothing is drawn until the cover has been measured.
 */
export function CoverEdge({ cover, radius }: Props) {
  const edge = useMainColor(cover)?.[3]
  // Most covers are neither, and they don't need to know the page
  if (edge === undefined || (edge > 0.4 && edge < 0.8)) return null
  return <Line edge={edge} radius={radius} />
}

function Line({ edge, radius }: { edge: number; radius: number }) {
  const { kind } = useTone()
  const page = useCSSVariable("--color-background") as string
  if (kind === "cover" || !needsHairline(edge, page)) return null
  return (
    <View
      pointerEvents="none"
      className="border-foreground/10 absolute inset-0"
      style={{
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius,
        borderCurve: "continuous",
      }}
    />
  )
}
