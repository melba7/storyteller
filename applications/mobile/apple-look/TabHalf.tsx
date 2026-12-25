// LOFI-FORK: Books and Podcasts in one tab (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useLayoutEffect } from "react"

import { showSection, useSection } from "./section"
import { openedHalf, rootsFor } from "./tabRoots"

interface StackState {
  key: string
  index: number
  routes: readonly { key: string; name: string }[]
}

/**
 * Stands around a tab's stack and keeps the first page of the half that is shown at its bottom
 * (apple-look/tabRoots.ts). The change goes out before the next picture is drawn, so all four
 * tabs show the other half at once.
 */
export function TabHalf({
  state,
  navigation,
  children,
}: {
  state: StackState
  navigation: {
    dispatch: (action: {
      type: string
      payload?: object
      target?: string
    }) => void
  }
  children: ReactNode
}) {
  const section = useSection()
  useLayoutEffect(() => {
    const opened = openedHalf(state, section)
    if (opened) {
      showSection(opened)
      return
    }
    const roots = rootsFor(state, section)
    if (!roots) return
    navigation.dispatch({
      type: "RESET",
      payload: { ...state, ...roots },
      target: state.key,
    })
  }, [navigation, section, state])
  return children
}
