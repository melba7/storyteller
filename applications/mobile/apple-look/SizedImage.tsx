// LOFI-FORK: a cover's picture, kept in the size it is drawn in (see FORK.md).
import { Image, type ImageProps, type ImageSource } from "expo-image"
import { useRef, useState } from "react"
import { Platform } from "react-native"

import { copyFills } from "./coverCopy"

// How many bytes of covers stay in memory for when they are drawn again. Without a limit an iPhone
// Duo that had been opened once held 800 MB of them, each cover in both sizes. What does not fit
// is read from the phone's storage again, also beside the main thread.
if (Platform.OS === "ios")
  Image.configureCache({ maxMemoryCost: 256 * 1024 * 1024 })

interface Props extends Omit<ImageProps, "source"> {
  source: ImageSource
}

/**
 * A cover drawn from a copy in its own size, which iOS makes beside the main thread and keeps.
 * expo-image by itself keeps the whole picture, up to 3000 pixels wide, and scales it on the main
 * thread whenever a cover is drawn or its place changes. With a few dozen covers an iPhone Duo
 * stood still for seconds each time it was opened, and iOS ends an app that does.
 */
export function SizedImage({ source, onLayout, onLoad, ...image }: Props) {
  const { uri } = source
  const place = useRef({ width: 0, height: 0 })
  // The address of the picture whose copy would be too small for its place: it is drawn whole.
  const [whole, setWhole] = useState<string>()
  return (
    <Image
      recyclingKey={uri ?? null}
      {...image}
      source={source}
      // A copy is kept in memory too, so a cover that was drawn before is there at once. A cover
      // that is drawn whole isn't looked for there: under its name memory holds one of the copies.
      cachePolicy={uri === whole ? "disk" : "memory-disk"}
      enforceEarlyResizing={uri !== whole}
      onLayout={(event) => {
        place.current = event.nativeEvent.layout
        onLayout?.(event)
      }}
      onLoad={(event) => {
        if (!copyFills(event.source, place.current)) setWhole(uri)
        onLoad?.(event)
      }}
    />
  )
}
