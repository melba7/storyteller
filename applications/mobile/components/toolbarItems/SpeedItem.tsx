import { Gauge } from "lucide-react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { openBookSpeed } from "@/lofi/useBookSpeed"
import { useAppSelector } from "@/store/appState"
import {
  getCurrentlyPlayingBookUuid,
  getPlaybackRate,
} from "@/store/selectors/bookshelfSelectors"

type Props = {
  /** Colour class for the icon and the speed label. */
  iconClassName?: string
}

export function SpeedItem({ iconClassName = "text-foreground" }: Props) {
  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const currentSpeed = useAppSelector(getPlaybackRate)

  if (!bookUuid) return null

  const openSpeedMenu = () => {
    openBookSpeed(bookUuid)
  }

  return (
    <Button
      accessibilityLabel={`Playback speed, ${currentSpeed}x`}
      variant="ghost"
      size="icon"
      className="h-10 w-10 rounded-full px-0 sm:w-12"
      onPress={openSpeedMenu}
    >
      {currentSpeed === 1 ? (
        <Icon as={Gauge} size={24} className={iconClassName} />
      ) : (
        <Text
          numberOfLines={1}
          minimumFontScale={1}
          maxFontSizeMultiplier={1}
          className={cn("text-[13px] font-semibold", iconClassName)}
        >
          {currentSpeed}×
        </Text>
      )}
    </Button>
  )
}
