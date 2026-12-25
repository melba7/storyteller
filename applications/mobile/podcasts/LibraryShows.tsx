// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type Show } from "@/modules/podcasts/library"
import { showLine } from "@/modules/podcasts/libraryView"
import { type PodcastHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { ZoomLink } from "./ZoomLink"

/** For the loading grid (GridSkeleton.tsx). */
export {
  GRID_GAP,
  gridCellSize as cellSize,
} from "@/modules/podcasts/pageFrame"

interface Props {
  show: Show
  /** How many of its episodes are not played yet. */
  count: number
  /** Where the show's page is: the cover grows into it. */
  href: PodcastHref
}

/** What VoiceOver says of a show: its name, who makes it, and how many episodes wait. */
function label({ show, count }: Pick<Props, "show" | "count">): string {
  return [show.title, show.author, count > 0 ? `${count} unplayed` : ""]
    .filter(Boolean)
    .join(", ")
}

/** One show in a grid: its cover, its name and one quiet line. */
export function ShowCell({
  show,
  count,
  href,
  size,
}: Props & { size: number }) {
  return (
    <ZoomLink href={href}>
      <PressableScale
        style={{ width: size }}
        accessibilityRole="button"
        accessibilityLabel={label({ show, count })}
      >
        <Artwork uri={show.imageUrl} size={size} />
        <Text
          variant="coverName"
          style={{ marginTop: SPACE.underCover }}
          numberOfLines={1}
        >
          {show.title}
        </Text>
        <Text
          variant="caption"
          className="text-muted-foreground"
          numberOfLines={1}
        >
          {showLine(show.author, count)}
        </Text>
      </PressableScale>
    </ZoomLink>
  )
}

/** One show in the list: a small cover, its name and the same line, with a line under the words. */
export function ShowRow({ show, count, href }: Props) {
  return (
    <ZoomLink href={href}>
      <PressableScale
        size="row"
        accessibilityRole="button"
        accessibilityLabel={label({ show, count })}
      >
        <View
          className="flex-row items-center"
          style={{ gap: SPACE.besidePicture }}
        >
          <View className="py-2">
            <Artwork uri={show.imageUrl} size={62} />
          </View>
          <View className="border-border flex-1 justify-center self-stretch border-b">
            <Text variant="rowTitle" numberOfLines={1}>
              {show.title}
            </Text>
            <Text
              variant="second"
              className="text-muted-foreground"
              numberOfLines={1}
            >
              {showLine(show.author, count)}
            </Text>
          </View>
        </View>
      </PressableScale>
    </ZoomLink>
  )
}
