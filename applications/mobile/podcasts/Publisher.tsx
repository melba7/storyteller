// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { Text } from "@/components/ui/text"

import { BelowBar, ScreenBar } from "./ScreenBar"

/** Everything that one publisher makes: the shows that are followed, then all others. */
export function PublisherPage({ name }: { name: string }) {
  return (
    <>
      <BelowBar>
        <View className="px-5 pt-5">
          <Text variant="pageTitle">{name}</Text>
        </View>
      </BelowBar>
      <ScreenBar title={name} titleHidden />
    </>
  )
}
