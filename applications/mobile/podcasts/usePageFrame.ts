// LOFI-FORK: what every page is laid out with (see docs/POLISH-DESIGN.md, FORK.md).
import { useWindowFrame } from "@/apple-look/WindowFrame"
import {
  type GridFrame,
  type GridKind,
  type ShelfTile,
  type TileKind,
  gridFrame,
  shelfTile,
} from "@/apple-look/tileRules"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import {
  type PageFrame,
  type ShelfFrame,
  pageFrame,
  shelfFrame,
} from "@/modules/podcasts/pageFrame"

import { useBigWords } from "./useBigWords"

/**
 * The frame of a page, or of one half of the open phone: what its content keeps free at the left
 * and at the right (the strip of buttons counted in), the width between them, and the gap between
 * two tiles. It follows the measured room, so a fold, a turn or a half lays the page out again in
 * place, with nothing mounted anew.
 */
export function usePageFrame(): PageFrame {
  return pageFrame(useWindowFrame())
}

/** The same for a row that scrolls sideways. Draw it in a `ShelfRoom`. */
export function useShelfFrame(): ShelfFrame {
  return shelfFrame(useWindowFrame())
}

/**
 * A grid of shows, of books or of the categories' tiles: how many columns, how wide a cell is and
 * what lies between them. An even number where the fold runs through the grid, and while the phone
 * is half folded nothing lies on it. Draw its rows with `GridRow` (apple-look/GridRow.tsx).
 */
export function useGridFrame(kind: GridKind): GridFrame {
  const room = useWindowFrame()
  const bigWords = useBigWords()
  const bent = useHalfFolded()
  return gridFrame(kind, room, { bigWords, bent })
}

/**
 * How large what stands in a row that scrolls sideways is, and how far it is to the next one. While
 * the phone is half folded no tile of a resting row lies on the fold.
 */
export function useShelfTile(kind: TileKind): ShelfTile {
  const room = useWindowFrame()
  const bigWords = useBigWords()
  const bent = useHalfFolded()
  return shelfTile(kind, room, { bigWords, bent })
}
