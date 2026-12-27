// LOFI-FORK: Books and Podcasts in one tab (see docs/POLISH-DESIGN.md, FORK.md).
import { useIsFocused } from "expo-router"
import { type ReactNode, createContext, use, useLayoutEffect } from "react"

import { type Section, showSection, useTabSection } from "./section"
import { openedHalf, rootsFor } from "./tabRoots"

interface StackState {
  key: string
  index: number
  routes: readonly { key: string; name: string }[]
}

const Half = createContext<Section>("podcasts")

/** The half that the tab of a page shows. A page of the other half is drawn, but not shown. */
export function useTabHalf(): Section {
  return use(Half)
}

/**
 * Stands around a tab's stack and keeps the first page of the half that is shown at its bottom
 * (apple-look/tabRoots.ts). The change goes out before the next picture is drawn. After a touch of
 * the switch the tab one sees changes first and the hidden ones follow (apple-look/section.ts):
 * iOS drew all four before it showed the one.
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
  const section = useTabSection(useIsFocused())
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
  return <Half value={section}>{children}</Half>
}
