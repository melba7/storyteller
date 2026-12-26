// LOFI-FORK: the round button that plays what a cover stands for (see docs/POLISH-DESIGN.md,
// FORK.md).
import {
  type GestureResponderEvent,
  Pressable,
  type ViewStyle,
} from "react-native"
import Svg, { Circle, Path } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { Ring } from "./books/Ring"
import { BUTTON, SPACE } from "./look"
import { PLAY_LINE } from "./tileRules"

/** The square that the symbols are drawn in. Each stands in its middle as the eye sees it. */
const SQUARE = 32
const GLYPHS = {
  play: ["M12.3 10v12l10.2-6z"],
  pause: ["M12.6 10.9v10.2", "M19.4 10.9v10.2"],
  book: [
    "M15.2 12.5c-1-.8-2.4-1.2-3.9-1.2-.9 0-1.7.1-2.4.4v8.1c.7-.3 1.5-.4 2.4-.4 1.5 0 2.9.4 3.9 1.2z",
    "M16.8 12.5c1-.8 2.4-1.2 3.9-1.2.9 0 1.7.1 2.4.4v8.1c-.7-.3-1.5-.4-2.4-.4-1.5 0-2.9.4-3.9 1.2z",
  ],
} as const

const LINE = { play: 1.8, pause: 3.4, book: 0.8 } as const

/** How large the disc is in a row of its own, where it stands beside a title and a line. */
const IN_ROW = 32

const TOUCH: ViewStyle = {
  width: BUTTON.touch,
  height: BUTTON.touch,
  alignItems: "flex-end",
}

/**
 * A disc on a small pill's ground with a purple symbol, and around it a ring that shows how far one
 * is. All of it is one drawing. Nothing stands on a cover, so the disc ends the line under it:
 * `under` says how far down the cover's lower edge lies in the tile (`PLAY_LINE`). Without it the
 * button stands in a row, and the disc ends where the page's content does.
 */
export function PlayCircle({
  glyph,
  part,
  under,
  label,
  onPress,
}: {
  glyph: keyof typeof GLYPHS
  /** How far one is, 0 to 1, or null for no ring. */
  part: number | null
  under?: number
  /** What VoiceOver reads. */
  label: string
  onPress: (press: GestureResponderEvent) => void
}) {
  const [ground, accent] = useCSSVariable([
    "--color-accent",
    "--color-primary",
  ]) as [string, string]
  const side = under === undefined ? IN_ROW : PLAY_LINE.height
  return (
    <Pressable
      className="active:opacity-60"
      style={[
        TOUCH,
        under === undefined
          ? { justifyContent: "center" }
          : { position: "absolute", right: 0 },
        under === undefined
          ? null
          : { top: under, paddingTop: SPACE.underCover },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <Svg
        width={side}
        height={side}
        viewBox={`0 0 ${SQUARE} ${SQUARE}`}
        pointerEvents="none"
      >
        <Circle cx={SQUARE / 2} cy={SQUARE / 2} r={SQUARE / 2} fill={ground} />
        {part === null ? null : (
          <Ring side={SQUARE} width={2} part={part} faint fill={accent} />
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
    </Pressable>
  )
}
