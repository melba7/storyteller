// LOFI-FORK: a book's cover, or a symbol where there is none (see FORK.md).
import { Image, type ImageProps } from "expo-image"
import { type LucideIcon } from "lucide-react-native"
import { useState } from "react"
import { View } from "react-native"

import { Icon } from "@/components/ui/icon"

/** The symbol in the middle of a cover's empty place, as a show without a picture has one. */
export function NoCover({ icon }: { icon: LucideIcon }) {
  const [side, setSide] = useState(0)
  return (
    <View
      className="absolute inset-0 items-center justify-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout } }) => {
        setSide(Math.min(layout.width, layout.height))
      }}
    >
      {side > 0 ? (
        <Icon as={icon} size={side / 3} className="text-muted-foreground" />
      ) : null}
    </View>
  )
}

interface Props extends ImageProps {
  icon: LucideIcon
}

/**
 * The cover's picture. When it can't be loaded, the symbol lies in its place: the picture itself
 * stays, so it still comes when its address or the server's answer changes.
 */
export function CoverImage({ icon, ...image }: Props) {
  const [failed, setFailed] = useState(false)
  const uri = (image.source as { uri?: string } | undefined)?.uri
  return (
    <>
      {failed ? <NoCover icon={icon} /> : null}
      <Image
        {...image}
        cachePolicy="memory-disk"
        recyclingKey={uri ?? null}
        onLoad={() => {
          setFailed(false)
        }}
        onError={() => {
          setFailed(true)
        }}
      />
    </>
  )
}
