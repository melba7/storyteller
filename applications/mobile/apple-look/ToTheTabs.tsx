// LOFI-FORK: what stands at the app's bare address on iOS (see FORK.md).
import { useFocusEffect, useRouter } from "expo-router"
import { useCallback } from "react"
import { View } from "react-native"

import { toTheTabs } from "./goToSection"

/**
 * Books and Podcasts are both in the tabs. Pages of upstream's that have nothing to go back to
 * (a book opened by a notification) lead to "/", and from here into the tabs, with Books in them.
 */
export function ToTheTabs() {
  const router = useRouter()
  useFocusEffect(useCallback(() => toTheTabs(router, "books"), [router]))
  return <View className="bg-background flex-1" />
}
