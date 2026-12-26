// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { SHELF_MAX_TEXT_SCALE } from "@/modules/podcasts/homeLook"
import { type Show } from "@/modules/podcasts/library"
import { type RecentShow, updatedLabel } from "@/modules/podcasts/rooms"
import { type PodcastHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { PressableScale } from "./PressableScale"
import { ShowMenu } from "./ShowMenu"
import { ZoomLink } from "./ZoomLink"

/**
 * One show in "Recently Updated": its cover, its name and a quiet line from its newest episode's
 * date. Holding it opens the show's menu. VoiceOver also says when it has new episodes.
 */
export function RecentCell({
  show,
  recent,
  size,
  now,
  href,
}: {
  show: Show
  recent: RecentShow
  size: number
  now: number
  href: PodcastHref
}) {
  const line = updatedLabel(recent.newestAt, now)
  return (
    <ShowMenu show={show} href={href}>
      <ZoomLink href={href}>
        <PressableScale
          size="tile"
          style={{ width: size }}
          accessibilityRole="button"
          accessibilityLabel={`${show.title}, ${line}${recent.unplayed > 0 ? ", new episodes" : ""}`}
        >
          <Artwork uri={show.imageUrl} size={size} />
          <Text
            variant="coverName"
            maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
            style={{ marginTop: SPACE.underCover }}
            numberOfLines={1}
          >
            {show.title}
          </Text>
          <Text
            variant="caption"
            maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
            className="text-muted-foreground"
            numberOfLines={1}
          >
            {line}
          </Text>
        </PressableScale>
      </ZoomLink>
    </ShowMenu>
  )
}
