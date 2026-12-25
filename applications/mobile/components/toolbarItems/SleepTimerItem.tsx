import { ClockFading, Moon } from "lucide-react-native"

import { type ChipColors } from "@/apple-look/bookPlayerChips"
import { PlayerChip } from "@/apple-look/PlayerChip"
import { sleepClock, sleepSpoken } from "@/apple-look/sleepChoices"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { openSleep, useBookSleepLeft } from "@/lofi/useBookSleep"

const MAX_FONT_SCALE = 1.75

type Props = {
  /** Colour class for the icon and the countdown. */
  iconClassName?: string
  /** Draws a chip of the player's row, in these colours. */
  chip?: ChipColors
}

export function SleepTimerItem({
  iconClassName = "text-foreground",
  chip,
}: Props) {
  const left = useBookSleepLeft()
  const time = left === null ? null : sleepClock(left)
  const label =
    left === null ? "Sleep timer" : `Sleep timer, ${sleepSpoken(left)} left`
  if (chip) {
    return (
      <PlayerChip
        {...chip}
        {...(time
          ? { big: time }
          : { icon: { name: "moon.zzz.fill", fallback: Moon } })}
        label="Sleep"
        accessibilityLabel={label}
        onPress={openSleep}
      />
    )
  }

  return (
    <Button
      accessibilityLabel={label}
      variant="ghost"
      size="icon"
      className="h-10 w-auto min-w-10 rounded-full px-1 sm:min-w-12"
      onPress={openSleep}
    >
      {time ? (
        <Text
          numberOfLines={1}
          minimumFontScale={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          className={cn("text-[13px] font-semibold", iconClassName)}
        >
          {time}
        </Text>
      ) : (
        <Icon as={ClockFading} size={24} className={iconClassName} />
      )}
    </Button>
  )
}
