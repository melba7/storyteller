// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The entries of the app's own menus, as the native menus read them (TapMenuEntries.swift).
import { type MenuLayout } from "./episodeMenuModel"

/** One entry of a menu. */
export type TapMenuEntry = {
  id: string
  title: string
  /** The name of an SF Symbol. */
  icon?: string
  /** Whether the entry is ticked. */
  on?: boolean
  destructive?: boolean
  disabled?: boolean
  /** Entries inside this one. */
  entries?: TapMenuEntry[]
  /**
   * How `entries` are drawn: behind this entry (the default), in place with a line around them, or
   * in place as a row of small buttons.
   */
  drawn?: "menu" | "section" | "row"
}

/** What the app's menus are written with (Expo's `MenuAction`, only what they use). */
type Action = {
  id?: string
  title: string
  image?: unknown
  state?: "on" | "off" | "mixed"
  attributes?: { destructive?: boolean; disabled?: boolean; hidden?: boolean }
  displayInline?: boolean
  subactions?: Action[]
}

/** The entries for a list of menu actions, without the hidden ones. */
export function tapMenuEntries(actions: readonly Action[]): TapMenuEntry[] {
  return actions.flatMap((action) => {
    const { title, attributes, subactions } = action
    if (attributes?.hidden) return []
    return [
      {
        id: action.id ?? title,
        title,
        ...(typeof action.image === "string" ? { icon: action.image } : {}),
        ...(action.state === "on" ? { on: true } : {}),
        ...(attributes?.destructive ? { destructive: true } : {}),
        ...(attributes?.disabled ? { disabled: true } : {}),
        ...(subactions && subactions.length > 0
          ? {
              entries: tapMenuEntries(subactions),
              ...(action.displayInline ? { drawn: "section" as const } : {}),
            }
          : {}),
      },
    ]
  })
}

const made = new WeakMap<MenuLayout, string>()

/**
 * An episode's or a show's menu as JSON: its first two entries side by side, then the groups with a
 * line between them. The "…" of a row and a long press on it have the same menu, so it is written
 * once for both.
 */
export function layoutEntries(layout: MenuLayout): string {
  const known = made.get(layout)
  if (known !== undefined) return known
  const entries: TapMenuEntry[] = [
    { id: "top", title: "", drawn: "row", entries: layout.top },
    ...layout.groups.map((group, index) => ({
      id: `group-${index}`,
      title: "",
      drawn: "section" as const,
      entries: group,
    })),
  ]
  const json = JSON.stringify(entries)
  made.set(layout, json)
  return json
}
