// LOFI-FORK: a way back out of a loading that takes long (see FORK.md). The reader cannot be
// swiped away, and its own Back button comes only with the open book.
import { useEffect, useState } from "react"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { BackButton } from "@/components/BackButton"

import { GlassCapsule } from "./GlassCapsule"

const LATE_MS = 1500

/** Stands where the reader's Back button will be, above the `LoadingView`. */
export function LateBackButton() {
  const insets = useSafeAreaInsets()
  const [late, setLate] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setLate(true)
    }, LATE_MS)
    return () => clearTimeout(timer)
  }, [])

  if (!late) return null

  return (
    <View
      className="px-safe-or-4 absolute top-0 left-0 z-[1001]"
      style={{ paddingTop: insets.top }}
    >
      <GlassCapsule className="size-11 items-center justify-center">
        <BackButton />
      </GlassCapsule>
    </View>
  )
}
