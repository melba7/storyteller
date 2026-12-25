// LOFI-FORK: the button in a cover's corner that carries on with the book (see
// docs/POLISH-DESIGN.md, FORK.md).
import { Pressable } from "react-native"
import Svg, { Circle, Path } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { BUTTON } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { cn } from "@/lib/utils"
import { timedPress } from "@/modules/podcasts/routes"
import { tap } from "@/podcasts/haptics"

import { Ring } from "./Ring"
import { type Way } from "./carryOn"
import { useCarryOn } from "./useCarryOn"

/** How large the round button is drawn on a cover and in a row, and how far from a cover's edges. */
const FACE = { cover: 28, row: 32 } as const
const FROM_EDGE = 6

/** The square that the symbols are drawn in. Each stands in its middle as the eye sees it. */
const SQUARE = 32
const GLYPHS = {
  play: ["M13 11.2v9.6l8-4.8z"],
  pause: ["M12.6 11.4v9.2", "M19.4 11.4v9.2"],
  book: [
    "M15.2 12.5c-1-.8-2.4-1.2-3.9-1.2-.9 0-1.7.1-2.4.4v8.1c.7-.3 1.5-.4 2.4-.4 1.5 0 2.9.4 3.9 1.2z",
    "M16.8 12.5c1-.8 2.4-1.2 3.9-1.2.9 0 1.7.1 2.4.4v8.1c-.7-.3-1.5-.4-2.4-.4-1.5 0-2.9.4-3.9 1.2z",
  ],
} as const

const LINE = { play: 1.8, pause: 3.4, book: 0.8 } as const

/**
 * On a cover: a shade of it with a white symbol, so that the button never outshines the title. Where
 * no ring shows how far one is, a hair of white lets a finger find the disc on a dark cover.
 */
const ON_COVER = {
  ground: "rgba(0,0,0,0.6)",
  track: "rgba(255,255,255,0.3)",
  accent: "#ffffff",
  edge: "rgba(255,255,255,0.35)",
} as const
/** Half a point, in the units that the symbols are drawn in. */
const HAIR = (0.5 * SQUARE) / FACE.cover

/**
 * What the button looks like, in one drawing: a disc, a ring that shows how far one is, and the
 * symbol of what a tap does. On a cover it is a shade of the picture, in a row a quiet grey.
 */
export function CornerFace({
  glyph,
  part,
  place = "cover",
}: {
  glyph: keyof typeof GLYPHS
  /** How far one is, 0 to 1, or null for no ring. */
  part: number | null
  place?: "cover" | "row"
}) {
  const inRow = useCSSVariable([
    "--color-secondary",
    "--color-accent",
    "--color-primary",
  ]) as [string, string, string]
  const [ground, track, accent] =
    place === "cover"
      ? [ON_COVER.ground, ON_COVER.track, ON_COVER.accent]
      : inRow
  const side = FACE[place]
  return (
    <Svg
      width={side}
      height={side}
      viewBox={`0 0 ${SQUARE} ${SQUARE}`}
      pointerEvents="none"
    >
      <Circle cx={SQUARE / 2} cy={SQUARE / 2} r={SQUARE / 2} fill={ground} />
      {part !== null ? (
        <Ring side={SQUARE} width={2} part={part} track={track} fill={accent} />
      ) : place === "cover" ? (
        <Circle
          cx={SQUARE / 2}
          cy={SQUARE / 2}
          r={(SQUARE - HAIR) / 2}
          fill="none"
          stroke={ON_COVER.edge}
          strokeWidth={HAIR}
        />
      ) : null}
      {GLYPHS[glyph].map((shape) => (
        <Path
          key={shape}
          d={shape}
          fill={accent}
          stroke={accent}
          strokeWidth={LINE[glyph]}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  )
}

/**
 * The button itself. In the lower right corner of a cover the disc stands on the cover and the
 * finger has 44 points around it. In a row the disc ends where the page's content does.
 */
export function CarryOnButton({
  book,
  way,
  part,
  place = "cover",
}: {
  book: BookWithRelations
  way: Way
  part: number | null
  place?: "cover" | "row"
}) {
  const carryOn = useCarryOn()
  const listens = way.way === "listen"
  return (
    <Pressable
      className={cn(
        "active:opacity-60",
        place === "cover"
          ? "absolute right-0 bottom-0 items-end justify-end"
          : "items-end justify-center",
      )}
      style={[
        { width: BUTTON.touch, height: BUTTON.touch },
        place === "cover"
          ? { paddingRight: FROM_EDGE, paddingBottom: FROM_EDGE }
          : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${listens ? "Listen to" : "Read"} ${book.title}`}
      onPress={timedPress(() => {
        tap()
        carryOn(book, way)
      })}
    >
      <CornerFace glyph={listens ? "play" : "book"} part={part} place={place} />
    </Pressable>
  )
}
