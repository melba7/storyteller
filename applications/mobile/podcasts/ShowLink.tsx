// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ReactElement } from "react"
import { type AccessibilityProps } from "react-native"

import { type PodcastHref, type previewHref } from "@/modules/podcasts/routes"

import { ShowMenu } from "./ShowMenu"
import { ZoomLink } from "./ZoomLink"

export type LinkedShow = {
  title: string
  /** The show's page or its preview, which the tile zooms into. */
  href?: PodcastHref | ReturnType<typeof previewHref>
  /** Whose menu holding the tile opens: a show of the library, or the feed of another one. */
  showId?: string
  feedUrl?: string
}

/**
 * Around a show's tile wherever it stands: a tap zooms into the show's page, and holding it opens
 * the show's menu. A tile whose show leads nowhere yet stays as it is.
 */
export function ShowLink({
  show: { title, href, showId, feedUrl },
  children,
}: {
  show: LinkedShow
  children: ReactElement<AccessibilityProps>
}) {
  if (!href) return children
  const link = <ZoomLink href={href}>{children}</ZoomLink>
  if (showId !== undefined) {
    return (
      <ShowMenu href={href} title={title} showId={showId}>
        {link}
      </ShowMenu>
    )
  }
  if (feedUrl === undefined) return link
  return (
    <ShowMenu href={href} title={title} feedUrl={feedUrl}>
      {link}
    </ShowMenu>
  )
}
