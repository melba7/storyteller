// LOFI-FORK: a list that has no rows to show (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { type ReactNode } from "react"
import { ScrollView, View } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { notifyLibraryChanged } from "@/modules/podcasts/changes"
import { latestHref, pushOnce } from "@/modules/podcasts/routes"

/** The button of a list that could not be read: every open list reads again. */
export const TRY_AGAIN = {
  label: "Try Again",
  onPress: () => notifyLibraryChanged(false),
}

/** The button of an empty list that one fills from others: the newest episodes. */
export function useLatestAction() {
  const router = useRouter()
  const segments = useSegments()
  return {
    label: "Latest Episodes",
    onPress: () => pushOnce(router, latestHref(segments)),
  }
}

/**
 * A list while it is read, when it is empty or when it can't be read: its title in the half of the
 * open phone where it stands, and under it what it says or its shapes. Like the list itself it is
 * the page's first view, so iOS's bar goes on working.
 */
export function ListState({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <ScrollView
      className="bg-background flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <PageTitle>{title}</PageTitle>
      <InTheRoom>{children}</InTheRoom>
    </ScrollView>
  )
}

/** What a page says in the middle of its free room, clear of the strip. For a scroll view. */
export function InTheRoom({ children }: { children: ReactNode }) {
  const { left, right } = useWindowFrame()
  return (
    <View style={{ flexGrow: 1, paddingLeft: left, paddingRight: right }}>
      {children}
    </View>
  )
}
