// LOFI-FORK: what a button shows while something loads (see FORK.md).
import { type ReactNode } from "react"
import { ActivityIndicator, View } from "react-native"
import Svg, { Circle } from "react-native-svg"

/**
 * A thin ring that fills clockwise from the top. `fraction` is 0 to 1. What it stands around is in
 * its middle.
 */
export function Ring({
  fraction,
  size,
  width = 3,
  color,
  track,
  children,
}: {
  fraction: number
  size: number
  width?: number
  color: string
  /** The part that is still to come. */
  track: string
  children?: ReactNode
}) {
  const radius = (size - width) / 2
  const length = 2 * Math.PI * radius
  const done = Math.min(1, Math.max(0, fraction || 0))
  const line = {
    cx: size / 2,
    cy: size / 2,
    r: radius,
    strokeWidth: width,
    fill: "none",
  }
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
        pointerEvents="none"
      >
        <Circle {...line} stroke={track} />
        {done > 0 ? (
          <Circle
            {...line}
            stroke={color}
            strokeLinecap="round"
            strokeDasharray={`${length * done} ${length}`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  )
}

/** iOS's own wheel, which only comes in one small size, made to stand where a symbol would. */
export function Wheel({ size, color }: { size: number; color: string }) {
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size }}
    >
      <ActivityIndicator
        color={color}
        style={{ transform: [{ scale: Math.min(1, size / 20) }] }}
      />
    </View>
  )
}
