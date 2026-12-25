// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { type ReactElement, type ReactNode, isValidElement } from "react"
import { type SFSymbol } from "sf-symbols-typescript"

/** What the pages give a `Stack.Toolbar.Button` or a `Stack.Toolbar.Menu`. */
type Item = ReactElement<{
  icon: SFSymbol
  accessibilityLabel?: string
  hidden?: boolean
  disabled?: boolean
  onPress?: () => void
  children?: ReactNode
}>

const DOTS = "ellipsis"

/** A button with a symbol, which stands in the strip. iOS keeps one with only a word on top. */
function inStrip(item: ReactNode): item is Item {
  return (
    isValidElement<Partial<Item["props"]>>(item) &&
    item.props.icon !== undefined &&
    !item.props.hidden
  )
}

/** The button or menu as a line of a menu. What is in a page's own "…" menu stays as it is. */
function asLine({ key, type, props }: Item) {
  const name = props.accessibilityLabel ?? ""
  if (type !== Stack.Toolbar.Menu)
    return (
      <Stack.Toolbar.MenuAction
        key={key}
        icon={props.icon}
        disabled={props.disabled ?? false}
        onPress={() => props.onPress?.()}
      >
        {name}
      </Stack.Toolbar.MenuAction>
    )
  return props.icon === DOTS ? (
    <Stack.Toolbar.Menu key={key} inline>
      {props.children}
    </Stack.Toolbar.Menu>
  ) : (
    <Stack.Toolbar.Menu key={key} icon={props.icon} title={name}>
      {props.children}
    </Stack.Toolbar.Menu>
  )
}

/** "…" stands last, wherever the page names it. */
export function dotsLast(items: ReactNode[]): ReactNode[] {
  const isDots = (item: ReactNode) =>
    isValidElement<Partial<Item["props"]>>(item) && item.props.icon === DOTS
  return [...items.filter((item) => !isDots(item)), ...items.filter(isDots)]
}

/**
 * A page's buttons with those of the strip in one "…" menu. Beside the tabs a closed iPhone Duo on
 * its side has room for the way back and one more, and iOS laid the others under the tabs, where
 * no finger got to them.
 */
export function foldBarItems(items: ReactNode[]): ReactNode[] {
  const folded = items.filter(inStrip)
  if (folded.length < 2) return items
  return [
    ...items.filter((item) => !inStrip(item)),
    <Stack.Toolbar.Menu key="folded" icon={DOTS} accessibilityLabel="More">
      {folded.map(asLine)}
    </Stack.Toolbar.Menu>,
  ]
}
