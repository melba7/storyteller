// LOFI-FORK: how wide a card stands on Books' Home and New (see FORK.md).
import { useStandingFold } from "@/apple-look/Halves"
import { WIDE_SIDE } from "@/apple-look/foldRules"
import { usePageFrame } from "@/podcasts/usePageFrame"

/** How wide the page's content is, and on the open phone how wide a card in its left half is. */
export function useCardRoom(): { room: number; half: number | null } {
  const { width: room, left } = usePageFrame()
  const fold = useStandingFold()
  return { room, half: fold === null ? null : fold - left - WIDE_SIDE }
}
