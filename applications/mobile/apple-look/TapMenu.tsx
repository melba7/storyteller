// LOFI-FORK: menus that leave what they open from on screen (see FORK.md).
import { type ReactElement } from "react"
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"

import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"
import { TapMenuView } from "@/modules/podcasts/tapMenuView"

type TriggerProps = {
  accessibilityLabel?: string
  disabled?: boolean | null
}

/** Takes the touch, so a row that can be pressed around the menu is not pressed as well. */
const claimTouch = () => true

/**
 * iOS's own menu, opened by a tap on `trigger`. The trigger stays ordinary React content, and a
 * clear native button of the same size lies over it.
 *
 * Don't use SwiftUI's menu (`@expo/ui`) for this. The tap that closes that one also reaches what
 * is under the finger, and with React content as its label the label can be gone once it closes.
 */
export function TapMenu({
  trigger,
  label,
  entries,
  onSelect,
  tint,
  style,
  testID,
}: {
  /** What the menu opens from. */
  trigger: ReactElement
  /** What VoiceOver reads; the trigger's own label when left out. */
  label?: string | undefined
  /** As a string they are JSON already: a row's two menus share it. */
  entries: TapMenuEntry[] | string
  /** Called with the id of the entry that was chosen. */
  onSelect: (id: string) => void
  /** A colour for the entries' symbols; the system's when left out. */
  tint?: string | undefined
  style?: StyleProp<ViewStyle>
  testID?: string | undefined
}) {
  const props = trigger.props as TriggerProps
  return (
    <View style={style} testID={testID} onStartShouldSetResponder={claimTouch}>
      <View pointerEvents="none" aria-hidden>
        {trigger}
      </View>
      {TapMenuView ? (
        <TapMenuView
          style={StyleSheet.absoluteFill}
          entries={
            typeof entries === "string" ? entries : JSON.stringify(entries)
          }
          label={label ?? props.accessibilityLabel}
          disabled={props.disabled === true}
          tint={tint}
          onSelect={(event) => onSelect(event.nativeEvent.id)}
        />
      ) : null}
    </View>
  )
}
