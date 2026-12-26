// LOFI-FORK: a small ring that fills, in a button or beside words (see FORK.md).
import { Circle } from "react-native-svg"

/** Two circles for an `Svg`: the whole way, and over it the part that is done, from the top. */
export function Ring({
  side,
  width,
  part,
  fill,
  track = fill,
  faint = false,
}: {
  /** The side of the square that the ring fills. */
  side: number
  /** How thick its line is. */
  width: number
  /** 0 to 1. */
  part: number
  fill: string
  /** The colour of the way that is still to come, or `faint` for a shade of `fill`. */
  track?: string
  faint?: boolean
}) {
  const radius = (side - width) / 2
  const way = 2 * Math.PI * radius
  const share = Math.min(1, Math.max(0, part || 0))
  const line = {
    cx: side / 2,
    cy: side / 2,
    r: radius,
    strokeWidth: width,
    fill: "none",
  }
  return (
    <>
      <Circle {...line} stroke={track} strokeOpacity={faint ? 0.25 : 1} />
      {share > 0 ? (
        <Circle
          {...line}
          stroke={fill}
          strokeLinecap="round"
          strokeDasharray={`${way} ${way}`}
          strokeDashoffset={way * (1 - share)}
          rotation={-90}
          origin={`${side / 2}, ${side / 2}`}
        />
      ) : null}
    </>
  )
}
