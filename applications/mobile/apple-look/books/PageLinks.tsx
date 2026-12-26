// LOFI-FORK: names that lead to a page of books (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter } from "expo-router"
import { type ReactElement } from "react"
import { Pressable, type StyleProp, type ViewStyle } from "react-native"

import { TapMenu } from "@/apple-look/TapMenu"
import { bookGroupHref } from "@/apple-look/bookRoutes"
import { pushOnce, timedPress } from "@/modules/podcasts/routes"

import { type PageLink } from "./bookPage"
import { useBookTab } from "./useBookTab"

/**
 * Draws `children` as the way to these pages: one opens at once, more are chosen from a menu, so
 * that a long list of names stays one quiet line. `style` is for what a finger can touch.
 */
export function PageLinks({
  links,
  label,
  children,
  style,
}: {
  links: readonly PageLink[]
  /** What VoiceOver reads where there is more than one: "Open tags". */
  label: string
  children: ReactElement
  style?: StyleProp<ViewStyle>
}) {
  const router = useRouter()
  const tab = useBookTab()
  const open = ({ group, uuid }: PageLink) =>
    pushOnce(router, bookGroupHref(tab, group, uuid))
  const [only, ...more] = links
  if (!only) return null
  if (more.length) {
    return (
      <TapMenu
        trigger={children}
        label={label}
        entries={links.map(({ uuid, name }) => ({ id: uuid, title: name }))}
        onSelect={(id) => {
          const chosen = links.find(({ uuid }) => uuid === id)
          if (chosen) open(chosen)
        }}
        style={style}
      />
    )
  }
  return (
    <Pressable
      className="active:opacity-60"
      style={style}
      accessibilityRole="link"
      accessibilityLabel={only.said}
      onPress={timedPress(() => open(only))}
    >
      {children}
    </Pressable>
  )
}
