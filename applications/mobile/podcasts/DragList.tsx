// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ComponentProps, type ReactNode, useRef } from "react"
import { ScrollView, View } from "react-native"

import { moveShow } from "@/modules/podcasts/arrange"

import { DragRow, type RowAction } from "./DragRow"
import { useDragOrder } from "./useDragOrder"
import { usePageFrame } from "./usePageFrame"
import { closeOpenRow } from "./useSwipeRow"

export type { RowAction }

interface ListProps {
  ids: string[]
  /** The least height of a row. One with more words is as high as they are. */
  rowHeight: number
  onChange: (ids: string[]) => void
  /** The row's content, to the left of the drag handle. */
  renderContent: (id: string, index: number) => ReactNode
  /** What VoiceOver reads for a row. */
  label: (id: string, index: number, count: number) => string
  /** The same for every row, or each row's own. */
  actions?: RowAction[] | ((id: string) => RowAction[])
  onAction?: (id: string, name: string) => void
  /** Shown above the rows, inside the scroll view, so a large title can shrink. */
  header?: ReactNode
  /** Shown below the rows, inside the scroll view. */
  footer?: ReactNode
  /** Called when a row is let go after it was moved to a new place. */
  onDrop?: () => void
  /**
   * Draws the list on its surroundings (transparent, no card colour) with these colours for
   * the row separators and the grip, as the player's queue does on the sheet. Without it the
   * list uses the theme's colours.
   */
  onSheet?: { line: string; grip: string } | undefined
  /**
   * Starts the line under a row this far in (where the words start), as in Apple's lists, in place
   * of under the whole row.
   */
  separatorInset?: number
  /** The header and the footer go from side to side and keep clear of the edges by themselves. */
  wide?: boolean
  /** For the scroll view, for example what keeps its place (`ref`, `onScroll`, `contentOffset`). */
  scroll?: Partial<ComponentProps<typeof ScrollView>>
}

/**
 * A list whose rows are dragged by their handle (or moved with VoiceOver's Move up and Move
 * down), shared by the arrange screen and Up Next. The row stays under the finger and the others
 * slide out of its way; their order changes when the finger lets go (useDragOrder.ts). Then the new
 * order is reported once through `onChange`; the caller keeps the order.
 */
export function DragList({
  ids,
  rowHeight,
  onChange,
  renderContent,
  label,
  actions = [],
  onAction,
  header,
  footer,
  onDrop,
  onSheet,
  separatorInset,
  wide = false,
  scroll,
}: ListProps) {
  const { left, right } = usePageFrame()
  // On a sheet the list stands in a column that has its sides already.
  const sides = onSheet ? null : { paddingLeft: left, paddingRight: right }
  // How high each row is drawn: its words decide that, so nothing can work it out beforehand.
  const heights = useRef(new Map<string, number>())
  const { order, rests, held, lifted, hold } = useDragOrder({
    ids,
    heightOf: (id) => heights.current.get(id) ?? rowHeight,
    onChange,
    onDrop,
  })

  function step(id: string, by: number) {
    const from = ids.indexOf(id)
    if (from >= 0) onChange(moveShow(ids, from, from + by))
  }

  const beside = (part: ReactNode) =>
    wide || !part ? part : <View style={sides}>{part}</View>

  return (
    <ScrollView
      {...scroll}
      className={onSheet ? "flex-1" : "bg-background flex-1"}
      // The list stands still while a row is dragged. Not with `scrollEnabled`: a list that cannot
      // be scrolled loses the room that iOS keeps for the bar, and the page jumped up by it.
      pointerEvents={held ? "none" : "auto"}
      onScrollBeginDrag={closeOpenRow}
      contentContainerClassName={onSheet ? "pb-6" : ""}
      contentInsetAdjustmentBehavior="automatic"
    >
      {beside(header)}
      {/* One view of its own around the rows. A list that keeps its place holds what is first on the
          glass where it is: a row that gave way to the dragged one took the whole page along. */}
      <View collapsable={false}>
        {order.map((id, index) => (
          <DragRow
            key={id}
            id={id}
            hold={hold}
            rest={rests[id] ?? 0}
            lifted={lifted === id}
            least={rowHeight}
            label={label(id, index, order.length)}
            actions={typeof actions === "function" ? actions(id) : actions}
            onHeight={(height) => heights.current.set(id, height)}
            onStep={(by) => step(id, by)}
            onAction={(name) => onAction?.(id, name)}
            onSheet={onSheet}
            sides={sides}
            last={index === order.length - 1}
            separatorInset={separatorInset ?? 0}
          >
            {renderContent(id, index)}
          </DragRow>
        ))}
      </View>
      {beside(footer)}
    </ScrollView>
  )
}
