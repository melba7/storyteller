// LOFI-FORK: a page's size and what iOS keeps free at its sides, told together (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { type ReactNode, createContext, use, useEffect, useState } from "react"
import { useWindowDimensions } from "react-native"
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context"

import { type Room, besideStrip } from "./foldRules"
import {
  type KnownSides,
  type Told,
  nextRoom,
  rememberSides,
  sameSize,
} from "./roomAhead"
import { useWhenSeen } from "./useWhenSeen"

/** The room of the page one sees, and the one that all others wait for. */
interface Rooms {
  seen: Room
  others: Room
}

const Window = createContext<Rooms | null>(null)

function useOwnFrame(): Room {
  const { width, height } = useSafeAreaFrame()
  const { left, right } = besideStrip(
    useSafeAreaInsets(),
    useVerticalBarEdgeIOS(),
  )
  return { width, height, left, right }
}

const known: KnownSides = new Map()
/** So long after the last change a window stands still. */
const STANDS_MS = 1000

/** The page one sees gets the room of a window that iOS is still opening (roomAhead.ts). */
function useRooms(): Rooms {
  const frame = useOwnFrame()
  const { width, height } = useWindowDimensions()
  const size = { width, height }
  const [was, setTold] = useState<Told>({ size, frame, room: frame })
  const told = nextRoom(was, size, frame, known)
  if (told !== was) setTold(told)

  const isTold = sameSize(size, frame)
  useEffect(() => {
    if (!isTold) return
    const stands = setTimeout(() => {
      rememberSides(known, frame)
    }, STANDS_MS)
    return () => {
      clearTimeout(stands)
    }
  }, [isTold, frame])
  return { seen: told.room, others: frame }
}

/**
 * Stands around tabs. Each of them has a safe area of its own, which hears of a new window later
 * than the app's does.
 */
export function WindowFrame({ children }: { children: ReactNode }) {
  return <Window value={useRooms()}>{children}</Window>
}

/** Stands around one half of an open page, and says how much room it has (apple-look/Halves.tsx). */
export function PaneFrame({
  room,
  children,
}: {
  room: Room
  children: ReactNode
}) {
  return <Window value={{ seen: room, others: room }}>{children}</Window>
}

/**
 * What a page is laid out with: the window's frame, or its sheet's. Size and sides come in one
 * step. React Native's `useWindowDimensions` has the size up to half a second before the sides are
 * known, and an iPhone Duo that was opened showed the page under its strip of buttons first.
 */
export function useWindowFrame(): Room {
  const own = useOwnFrame()
  const { seen, others } = use(Window) ?? { seen: own, others: own }
  return useWhenSeen(seen, others)
}
