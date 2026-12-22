// LOFI-FORK: menus that leave what they open from on screen (see FORK.md).
import { type MenuComponentProps } from "@expo/ui/community/menu"
import { type ReactElement } from "react"

import { tapMenuEntries } from "@/modules/podcasts/tapMenuEntries"

import { TapMenu } from "./TapMenu"

/**
 * Expo's `MenuView` for iOS, opened by `TapMenu`. It opens on a tap; for a long press use a
 * `Link.Menu`, as `BookTileLink` does.
 */
export function MenuView({
  actions,
  onPressAction,
  style,
  testID,
  children,
}: Pick<
  MenuComponentProps,
  "actions" | "onPressAction" | "style" | "testID"
> & {
  children: ReactElement
}) {
  return (
    <TapMenu
      trigger={children}
      entries={tapMenuEntries(actions)}
      onSelect={(id) => onPressAction?.({ nativeEvent: { event: id } })}
      style={style}
      testID={testID}
    />
  )
}
