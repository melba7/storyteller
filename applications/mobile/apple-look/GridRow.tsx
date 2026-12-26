// LOFI-FORK: one row of a grid of covers (see docs/POLISH-DESIGN.md, FORK.md).
import { Children, type ReactNode } from "react"
import { View, type ViewStyle } from "react-native"

import { type GridFrame, cellStyle } from "./tileRules"

/**
 * The cells of one row beside each other, at the page's sides and with the grid's gaps. While the
 * phone is half folded the two in the middle stand apart, so that none lies on the fold. A row with
 * fewer cells than columns begins at the left.
 */
export function GridRow({
  grid,
  children,
  align = "flex-start",
}: {
  /** From `useGridFrame()`. */
  grid: GridFrame
  children: ReactNode
  /** "flex-end" for books, whose covers stand on one line at the bottom. */
  align?: NonNullable<ViewStyle["alignItems"]>
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: align,
        paddingLeft: grid.left,
        paddingRight: grid.right,
      }}
    >
      {Children.toArray(children).map((cell, column) => (
        <View key={column} style={cellStyle(grid, column)}>
          {cell}
        </View>
      ))}
    </View>
  )
}
