// LOFI-FORK: the library's tags in Books' Search (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { Tag } from "lucide-react-native"
import { View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { bookGroupHref } from "@/apple-look/bookRoutes"
import { categoryColors } from "@/modules/podcasts/categoryColors"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { pushOnce } from "@/modules/podcasts/routes"
import { ColorTile } from "@/podcasts/ColorTile"
import { useGridFrame } from "@/podcasts/usePageFrame"

import { type TagTile } from "./tagTiles"
import { useBookTab } from "./useBookTab"

/** One tile for each tag, as the categories in Podcasts' Search. It opens the tag's books. */
export function TagTiles({ tags }: { tags: readonly TagTile[] }) {
  const router = useRouter()
  const tab = useBookTab()
  const grid = useGridFrame("tiles")
  const { columns, cell, gap } = grid
  return (
    <View style={{ gap }}>
      {chunkRows(tags, columns).map((row) => (
        <GridRow key={row[0]!.uuid} grid={grid}>
          {row.map(({ uuid, name, count, color, symbol }) => (
            <ColorTile
              key={uuid}
              name={name}
              symbol={symbol && { name: symbol, fallback: Tag }}
              colors={categoryColors(color)}
              width={cell}
              label={`${name}, ${count} ${count === 1 ? "book" : "books"}`}
              onPress={() => pushOnce(router, bookGroupHref(tab, "tag", uuid))}
            />
          ))}
        </GridRow>
      ))}
    </View>
  )
}
