// LOFI-FORK: a list's title when it stands in one half of the open phone (see FORK.md).
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useStandingFold } from "./Halves"

/**
 * The title of a list in the right half. iOS draws a page's title at the left end of the glass,
 * over the other half, so on the open phone the bar's title is hidden (`ScreenBar` does it with
 * `halves`) and the list starts with this. Everywhere else it is nothing.
 */
export function PaneTitle({ children }: { children: string }) {
  const { left, right } = usePageFrame()
  if (useStandingFold() === null) return null
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      <Text variant="pageTitle" numberOfLines={1}>
        {children}
      </Text>
    </View>
  )
}
