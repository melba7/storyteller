// LOFI-FORK: how wide the Continue card's cover is (see docs/POLISH-DESIGN.md, FORK.md).
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { useHalfFolded } from "@/apple-look/useHalfFolded"

import { cardCover } from "./bookSizes"

/** As wide as the covers of the page's shelves. Ask outside the halves of the open phone. */
export function useCardCover(): number {
  return cardCover(useWindowFrame(), useHalfFolded())
}
