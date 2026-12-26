// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type Show } from "@/modules/podcasts/library"
import { showLine } from "@/modules/podcasts/libraryView"
import { type PodcastHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { ShowMenu } from "./ShowMenu"
import { ZoomLink } from "./ZoomLink"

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

/** One show in a grid: its cover, its name and one quiet line. Holding it opens the show's menu. */
export function ShowCell({
  show,
  count,
  href,
  size,
}: Props & { size: number }) {
  return (
    <ShowMenu show={show} href={href}>
      <ZoomLink href={href}>
        <PressableScale
          size="tile"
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
    </ShowMenu>
  )
}

/** The measures of a row of the list, also for its shapes while the shows are read. */
export const SHOW_ROW = { cover: 62, height: 78 } as const

/** One show in the list: a small cover, its name and the same line, with a line under the words. */
export function ShowRow({ show, count, href }: Props) {
  return (
    <ShowMenu show={show} href={href} row>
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
              <Artwork uri={show.imageUrl} size={SHOW_ROW.cover} />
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
    </ShowMenu>
  )
}
