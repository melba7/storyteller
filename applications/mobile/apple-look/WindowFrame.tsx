// LOFI-FORK: a page's size and what iOS keeps free at its sides, told together (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { type ReactNode, createContext, use } from "react"
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context"

import { type Room, besideStrip } from "./foldRules"
import { useWhenSeen } from "./useWhenSeen"

const Window = createContext<Room | null>(null)

function useOwnFrame(): Room {
  const { width, height } = useSafeAreaFrame()
  const { left, right } = besideStrip(
    useSafeAreaInsets(),
    useVerticalBarEdgeIOS(),
  )
  return { width, height, left, right }
}

/**
 * Stands around tabs. Each of them has a safe area of its own, which hears of a new window later
 * than the app's does.
 */
export function WindowFrame({ children }: { children: ReactNode }) {
  return <Window value={useOwnFrame()}>{children}</Window>
}

/** Stands around one half of an open page, and says how much room it has (apple-look/Halves.tsx). */
export function PaneFrame({
  room,
  children,
}: {
  room: Room
  children: ReactNode
}) {
  return <Window value={room}>{children}</Window>
}

/**
 * What a page is laid out with: the window's frame, or its sheet's. Size and sides come in one
 * step. React Native's `useWindowDimensions` has the size up to half a second before the sides are
 * known, and an iPhone Duo that was opened showed the page under its strip of buttons first.
 */
export function useWindowFrame(): Room {
  const own = useOwnFrame()
  return useWhenSeen(use(Window) ?? own)
}
