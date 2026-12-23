// LOFI-FORK: a page's size and what iOS keeps free at its sides, told together (see FORK.md).
import { type ReactNode, createContext, use } from "react"
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context"

import { useWhenSeen } from "./useWhenSeen"

/** The page's size, and how much of it iOS keeps for itself at the left and at the right. */
interface Frame {
  width: number
  height: number
  left: number
  right: number
}

const Window = createContext<Frame | null>(null)

function useOwnFrame(): Frame {
  const { width, height } = useSafeAreaFrame()
  const { left, right } = useSafeAreaInsets()
  return { width, height, left, right }
}

/**
 * Stands around tabs. Each of them has a safe area of its own, which hears of a new window later
 * than the app's does.
 */
export function WindowFrame({ children }: { children: ReactNode }) {
  return <Window value={useOwnFrame()}>{children}</Window>
}

/**
 * What a page is laid out with: the window's frame, or its sheet's. Size and sides come in one
 * step. React Native's `useWindowDimensions` has the size up to half a second before the sides are
 * known, and an iPhone Duo that was opened showed the page under its strip of buttons first.
 */
export function useWindowFrame(): Frame {
  const own = useOwnFrame()
  return useWhenSeen(use(Window) ?? own)
}
