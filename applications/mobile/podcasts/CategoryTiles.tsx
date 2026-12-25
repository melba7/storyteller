// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import {
  Baby,
  BookOpen,
  Briefcase,
  Church,
  Clapperboard,
  Cpu,
  Fingerprint,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Landmark,
  Laugh,
  Music,
  Newspaper,
  Palette,
  Podcast,
  Scroll,
  Sofa,
  Trophy,
  Users,
} from "lucide-react-native"
import { View } from "react-native"

import { type Symbol as TileSymbol } from "@/apple-look/Buttons"
import { GridRow } from "@/apple-look/GridRow"
import { RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { categoryColors } from "@/modules/podcasts/categoryColors"
import { CHART_CATEGORIES } from "@/modules/podcasts/charts"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { categoryHref, pushOnce } from "@/modules/podcasts/routes"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { useGridFrame } from "./usePageFrame"

/** One symbol per Apple category id. A category without one gets the podcast symbol. */
const SYMBOLS: Record<string, TileSymbol> = {
  "1301": { name: "paintpalette.fill", fallback: Palette },
  "1321": { name: "briefcase.fill", fallback: Briefcase },
  "1303": { name: "theatermasks.fill", fallback: Laugh },
  "1304": { name: "graduationcap.fill", fallback: GraduationCap },
  "1483": { name: "book.fill", fallback: BookOpen },
  "1511": { name: "building.columns.fill", fallback: Landmark },
  "1512": { name: "heart.fill", fallback: HeartPulse },
  "1487": { name: "scroll.fill", fallback: Scroll },
  "1305": { name: "teddybear.fill", fallback: Baby },
  "1502": { name: "sofa.fill", fallback: Sofa },
  "1310": { name: "music.note", fallback: Music },
  "1489": { name: "newspaper.fill", fallback: Newspaper },
  "1314": { name: "sparkles", fallback: Church },
  "1533": { name: "atom", fallback: FlaskConical },
  "1324": { name: "person.2.fill", fallback: Users },
  "1545": { name: "trophy.fill", fallback: Trophy },
  "1318": { name: "cpu.fill", fallback: Cpu },
  "1488": { name: "magnifyingglass", fallback: Fingerprint },
  "1309": { name: "film.fill", fallback: Clapperboard },
}

const PODCAST: TileSymbol = { name: "waveform", fallback: Podcast }

/** A tile's height for its width, and how large its symbol is. */
const HEIGHT = 0.56
const SYMBOL = 0.27
/** The name stays whole at large text sizes; the tile's height is fixed. */
const NAME_MAX_SCALE = 1.3

/**
 * The categories as a grid of tiles in the page's own columns (two closed, four open, three
 * upright): the category's colour, its name at the bottom and one large symbol in a lighter shade
 * at the top right. Each opens the category's chart.
 */
export function CategoryTiles() {
  const router = useRouter()
  const segments = useSegments()
  const grid = useGridFrame("tiles")
  const { columns, cell, gap } = grid
  return (
    <View style={{ gap }}>
      {chunkRows(CHART_CATEGORIES, columns).map((row) => (
        <GridRow key={row[0]!.id} grid={grid}>
          {row.map(({ id, name }) => {
            const { from, to, symbol } = categoryColors(id)
            return (
              <PressableScale
                size="tile"
                key={id}
                style={{
                  width: cell,
                  height: Math.round(cell * HEIGHT),
                  borderRadius: RADIUS.card,
                  backgroundImage: `linear-gradient(180deg, ${from}, ${to} 60%)`,
                  overflow: "hidden",
                }}
                accessibilityRole="button"
                accessibilityLabel={`${name}, top podcasts`}
                onPress={() => pushOnce(router, categoryHref(id, segments))}
              >
                <View className="absolute top-3 right-3">
                  <SFIcon
                    {...(SYMBOLS[id] ?? PODCAST)}
                    size={Math.round(cell * SYMBOL)}
                    color={symbol}
                    filled
                  />
                </View>
                <Text
                  variant="cardTitle"
                  maxFontSizeMultiplier={NAME_MAX_SCALE}
                  className="absolute right-3 bottom-3 left-3 text-white"
                  numberOfLines={2}
                >
                  {name}
                </Text>
              </PressableScale>
            )
          })}
        </GridRow>
      ))}
    </View>
  )
}
