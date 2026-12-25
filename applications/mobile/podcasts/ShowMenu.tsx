// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { type ReactNode } from "react"
import { type StyleProp, type ViewStyle } from "react-native"

import { HoldMenu } from "@/apple-look/HoldMenu"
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

/** A show of the library, or one from a chart or a search that is not followed. */
type Which =
  | { show: Show; title?: undefined; feedUrl?: undefined }
  | { show?: undefined; title: string; feedUrl: string }

/**
 * Holding a show's tile opens the same menu wherever the tile stands: Unfollow or Follow and Share
 * on top, then its newest episode, its page and its settings. The tile inside keeps its own tap
 * and its zoom.
 */
export function ShowMenu({
  href,
  here = false,
  style,
  children,
  ...which
}: Which & {
  /** The show's page, or its preview. */
  href: PodcastHref | ReturnType<typeof previewHref>
  /** The tile stands on the show's own page. */
  here?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const router = useRouter()
  const { show } = which
  const layout = showMenuLayout({
    followed: show !== undefined,
    here,
    latest: show !== undefined && Podcasts !== null,
    settings: show !== undefined,
  })
  const open = () => pushOnce(router, href)
  const handlers: Record<string, () => void> = {
    show: open,
    share: () =>
      void shareContent(() =>
        showShare(
          show ?? {
            title: which.title ?? "",
            feedUrl: which.feedUrl ?? "",
            link: null,
          },
        ),
      ),
    ...(show
      ? {
          unfollow: () => confirmUnfollow(show),
          latest: () => void playShow(show),
          settings: () =>
            pushOnce(router, settingsHref(lastTabSegments(), show.id)),
        }
      : {
          follow: () =>
            followFeed({
              title: which.title ?? "",
              feedUrl: which.feedUrl ?? "",
            }),
        }),
  }
  return (
    <HoldMenu
      layout={layout}
      onSelect={(id) => handlers[id]?.()}
      onOpen={open}
      style={style}
    >
      {children}
    </HoldMenu>
  )
}
