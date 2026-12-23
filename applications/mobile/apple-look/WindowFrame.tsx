// LOFI-FORK: a page's size and what iOS keeps free at its sides, told together (see FORK.md).
import {
  type ReactNode,
  createContext,
  use,
  useDeferredValue,
  useEffect,
} from "react"
import { useWindowDimensions } from "react-native"
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context"

import { type Frame, frameNow, sizeOf } from "./frameNow"
import { useWhenSeen } from "./useWhenSeen"

const Window = createContext<Frame | null>(null)

/** The window's frame at each size it has had. */
const seen = new Map<string, Frame>()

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
  const size = useWindowDimensions()
  // A moment later, because an iPhone Duo that opens first tells that nothing is kept free.
  const told = useDeferredValue(useOwnFrame())
  useEffect(() => {
    seen.set(sizeOf(told), told)
  }, [told])
  const { width, height, left, right } = frameNow(size, told, seen)
  return <Window value={{ width, height, left, right }}>{children}</Window>
}

/**
 * What a page is laid out with: the window's frame, or its sheet's. Size and sides come in one
 * step. React Native's `useWindowDimensions` has the size up to 0.4 seconds before the sides are
 * known, and an iPhone Duo that was opened showed the page under its strip of buttons first.
 */
export function useWindowFrame(): Frame {
  const own = useOwnFrame()
  return useWhenSeen(use(Window) ?? own)
}
