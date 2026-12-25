import { Gauge } from "lucide-react-native"

import { type ChipColors, speedText } from "@/apple-look/bookPlayerChips"
import { PlayerChip } from "@/apple-look/PlayerChip"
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
  /** Draws a chip of the player's row, in these colours. */
  chip?: ChipColors
}

export function SpeedItem({ iconClassName = "text-foreground", chip }: Props) {
  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const currentSpeed = useAppSelector(getPlaybackRate)

  if (!bookUuid) return null

  const openSpeedMenu = () => {
    openBookSpeed(bookUuid)
  }
  if (chip) {
    return (
      <PlayerChip
        {...chip}
        big={speedText(currentSpeed)}
        label="Speed"
        accessibilityLabel={`Playback speed, ${currentSpeed}x`}
        onPress={openSpeedMenu}
      />
    )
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
