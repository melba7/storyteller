// LOFI-FORK: the room of the words on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"

import { PaneFrame, useWindowFrame } from "@/apple-look/WindowFrame"
import { type Room } from "@/apple-look/foldRules"

/**
 * In a low window the words have the room beside the cover (`useLowCover()`), and in every other one
 * the room that is there anyway. That one is asked for in here: on the open phone this stands in
 * the right half, and the page around the halves only knows the whole window.
 */
export function LowWords({
  room,
  children,
}: {
  room: Room | undefined
  children: ReactNode
}) {
  const own = useWindowFrame()
  return <PaneFrame room={room ?? own}>{children}</PaneFrame>
}
