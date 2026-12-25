// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link } from "expo-router"
import { type ReactElement, cloneElement } from "react"
import { type AccessibilityProps, type PressableProps } from "react-native"

import { SpokenTile } from "@/apple-look/SpokenTile"
import { type PodcastHref, type previewHref } from "@/modules/podcasts/routes"

import { showAhead } from "./showAhead"

/**
 * Opens `href` when its single child is pressed, with the iOS zoom transition: the child (an
 * artwork tile) grows into the page, whose artwork is the matching `Link.AppleZoomTarget`.
 * The child keeps its own press feedback, and says its role and label to VoiceOver. A show's page
 * gets ready while the finger is still on the tile.
 */
export function ZoomLink({
  href,
  children,
}: {
  href: PodcastHref | ReturnType<typeof previewHref>
  children: ReactElement<AccessibilityProps & PressableProps>
}) {
  return (
    <SpokenTile tile={children}>
      <Link href={href} asChild>
        <Link.AppleZoom>
          {cloneElement(children, showAhead(href))}
        </Link.AppleZoom>
      </Link>
    </SpokenTile>
  )
}
