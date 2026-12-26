// LOFI-FORK: a book's cover, or a symbol where there is none (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { type ComponentProps, useState } from "react"
import { View } from "react-native"

import { Icon } from "@/components/ui/icon"

import { SizedImage } from "./SizedImage"

/**
 * What stands in a cover's place when there is none: its symbol on the colour of a card, as a show
 * without a picture has one. The place around it gives the shape and the corners.
 */
export function NoCover({ icon }: { icon: LucideIcon }) {
  const [side, setSide] = useState(0)
  return (
    <View
      className="bg-secondary absolute inset-0 items-center justify-center"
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

interface Props extends ComponentProps<typeof SizedImage> {
  icon: LucideIcon
}

/**
 * The cover's picture. When it can't be loaded, the symbol lies in its place: the picture itself
 * stays, so it still comes when its address or the server's answer changes.
 */
export function CoverImage({ icon, ...image }: Props) {
  const [failed, setFailed] = useState(false)
  return (
    <>
      {failed ? <NoCover icon={icon} /> : null}
      <SizedImage
        {...image}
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
