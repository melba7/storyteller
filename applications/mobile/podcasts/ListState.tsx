// LOFI-FORK: a list that has no rows to show (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { ScrollView, View } from "react-native"

import { PaneTitle } from "@/apple-look/PaneTitle"
import { useWindowFrame } from "@/apple-look/WindowFrame"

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
  const { left, right } = useWindowFrame()
  return (
    <ScrollView
      className="bg-background flex-1"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <PaneTitle>{title}</PaneTitle>
      <View style={{ flexGrow: 1, paddingLeft: left, paddingRight: right }}>
        {children}
      </View>
    </ScrollView>
  )
}
