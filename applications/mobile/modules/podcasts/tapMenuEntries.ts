// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The entries of the app's own menus, as the native menu button reads them (TapMenuView.swift).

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
