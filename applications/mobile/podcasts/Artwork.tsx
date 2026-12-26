// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FileAudio, Podcast } from "lucide-react-native"
import { useMemo, useState } from "react"
import { PixelRatio, View } from "react-native"

import { CoverEdge } from "@/apple-look/CoverEdge"
import { SizedImage } from "@/apple-look/SizedImage"
import { RADIUS, coverRadius } from "@/apple-look/look"
import { Icon } from "@/components/ui/icon"
import { cn } from "@/lib/utils"
import { artworkSources, nextSource } from "@/modules/podcasts/artworkSource"
import { LOCAL_ARTWORK } from "@/modules/podcasts/localFiles"

/** `coverRadius` as a class, so that a `className` can say another corner. */
const CORNERS: Record<number, string> = {
  [RADIUS.smallCover]: "rounded-[5px]",
  [RADIUS.cover]: "rounded-[6px]",
  [RADIUS.picture]: "rounded-[10px]",
}

interface Props {
  uri: string | null
  size: number
  className?: string
}

/**
 * A show's or episode's picture, or a plain tile with a symbol when there is none. It has no shadow
 * and no frame. Only a picture as dark or as light as the page has a hairline (CoverEdge).
 */
export function Artwork({ uri, size, className }: Props) {
  const scale = PixelRatio.get()
  const sources = useMemo(
    () => artworkSources(uri, size, scale),
    [uri, size, scale],
  )
  // The failed-address count belongs to one `uri`: a recycled list cell given another cover
  // starts again at that cover's first address.
  const [failure, setFailure] = useState({ uri, index: 0 })
  const index = failure.uri === uri ? failure.index : 0
  const source = sources[index]
  // The size it was first drawn in, or null once it has had another one.
  const [first, setFirst] = useState<number | null>(size)
  if (first !== null && first !== size) setFirst(null)
  return (
    <View
      className={cn(
        "bg-secondary items-center justify-center overflow-hidden",
        CORNERS[coverRadius(size)],
        className,
      )}
      style={{ width: size, height: size }}
    >
      {uri === LOCAL_ARTWORK ? (
        // The "Your files" show has no picture to load: this tile is drawn here.
        <Icon as={FileAudio} size={size / 2.5} className="text-primary" />
      ) : source ? (
        <SizedImage
          source={{ uri: source }}
          recyclingKey={uri}
          // A cover that is already there appears without the fade, and so does one in a new size:
          // the small one would lie beside the large one meanwhile.
          transition={
            first === null ? null : { duration: 150, skipOnCacheHit: "all" }
          }
          onError={() => setFailure({ uri, index: nextSource(sources, index) })}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Icon as={Podcast} size={size / 3} className="text-muted-foreground" />
      )}
      {/* A picture that fills a card or the screen's top has no edge of its own */}
      {source && !className?.includes("rounded-none") ? (
        <CoverEdge cover={uri} radius={coverRadius(size)} />
      ) : null}
    </View>
  )
}
