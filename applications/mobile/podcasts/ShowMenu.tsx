// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { type ReactNode } from "react"
import { type StyleProp, type ViewStyle } from "react-native"

import { HoldMenu } from "@/apple-look/HoldMenu"
import { getShow } from "@/modules/podcasts/db"
import { showMenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show } from "@/modules/podcasts/library"
import {
  type PodcastHref,
  type previewHref,
  pushOnce,
  settingsHref,
} from "@/modules/podcasts/routes"
import { showShare } from "@/modules/podcasts/share"

import { shareContent } from "./ShareButton"
import { confirmUnfollow, followFeed, playShow } from "./followShow"

/**
 * A show of the library (itself, or its id where a tile knows no more), or one from a chart or a
 * search that is not followed.
 */
type Which =
  | { show: Show; showId?: undefined; title?: undefined; feedUrl?: undefined }
  | { show?: undefined; showId: string; title?: string; feedUrl?: undefined }
  | { show?: undefined; showId?: undefined; title: string; feedUrl: string }

/**
 * Holding a show's tile opens the same menu wherever the tile stands: Unfollow or Follow and Share
 * on top, then its newest episode, its page and its settings. The tile inside keeps its own tap
 * and its zoom.
 */
export function ShowMenu({
  href,
  here = false,
  row = false,
  style,
  children,
  ...which
}: Which & {
  /** The show's page, or its preview. */
  href: PodcastHref | ReturnType<typeof previewHref>
  /** The tile stands on the show's own page. */
  here?: boolean
  /** It is a row of a list and not a tile. */
  row?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const router = useRouter()
  const { show, title = "", feedUrl = "" } = which
  const id = show?.id ?? which.showId
  const followed = id !== undefined
  const layout = showMenuLayout({
    followed,
    here,
    latest: followed && Podcasts !== null,
    settings: followed,
  })
  const open = () => pushOnce(router, href)

  /** Does something with the show of the library, which is read now when only its id is known. */
  function withShow(act: (show: Show) => void) {
    if (show) act(show)
    else if (id !== undefined) {
      getShow(id).then(
        (found) => (found ? act(found) : undefined),
        (cause: unknown) => console.warn("Couldn't read the show", cause),
      )
    }
  }
  const share = (one: Pick<Show, "title" | "feedUrl" | "link">) =>
    void shareContent(() => showShare(one))

  const handlers: Record<string, () => void> = {
    show: open,
    ...(followed
      ? {
          share: () => withShow(share),
          unfollow: () => withShow((one) => confirmUnfollow(one)),
          latest: () => withShow((one) => void playShow(one)),
          settings: () => pushOnce(router, settingsHref(lastTabSegments(), id)),
        }
      : {
          share: () => share({ title, feedUrl, link: null }),
          follow: () => followFeed({ title, feedUrl }),
        }),
  }
  return (
    <HoldMenu
      layout={layout}
      onSelect={(id) => handlers[id]?.()}
      onOpen={open}
      row={row}
      style={style}
    >
      {children}
    </HoldMenu>
  )
}
