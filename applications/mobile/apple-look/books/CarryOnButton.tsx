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

/** How large the round button is drawn, and how far from the cover's edges it stands. */
const FACE = 32
const FROM_EDGE = 6

/** The symbols in a square of 32. Each stands in its middle as the eye sees it. */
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
 * What the button looks like, in one drawing: a disc, a ring that shows how far one is, and the
 * symbol of what a tap does. On a cover the disc has the page's colour, in a row a quiet grey.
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
  const [ground, track, accent] = useCSSVariable([
    place === "cover" ? "--color-background" : "--color-secondary",
    "--color-accent",
    "--color-primary",
  ]) as [string, string, string]
  return (
    <Svg width={FACE} height={FACE} pointerEvents="none">
      <Circle cx={FACE / 2} cy={FACE / 2} r={FACE / 2} fill={ground} />
      {part === null ? null : (
        <Ring side={FACE} width={2} part={part} track={track} fill={accent} />
      )}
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
