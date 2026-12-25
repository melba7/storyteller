// LOFI-FORK: the atmosphere button in the reader's toolbar (see FORK.md).
import { AudioLines } from "lucide-react-native"

import { PlayerChip } from "@/apple-look/PlayerChip"
import { type ChipColors, soundsLabel } from "@/apple-look/bookPlayerChips"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { cn } from "@/lib/utils"

import { useBookSounds } from "./useBookSounds"

type Props = {
  /** The toolbar's screen: the reader ("text") or the listening screen. */
  mode: "audio" | "text"
  /** Colour class for the icon. */
  iconClassName?: string
  /** Draws a chip of the player's row, in these colours. */
  chip?: ChipColors
}

/**
 * Opens the sheet with the sounds' switch and volume. Shown for readaloud books, where there is
 * text to follow. A page that draws no such button calls `useBookSounds` itself.
 */
export function LofiAtmosphereToolbarItem({
  mode,
  iconClassName = "text-foreground",
  chip,
}: Props) {
  const { offered, on, label, open } = useBookSounds(mode)
  if (!offered) return null
  if (chip) {
    return (
      <PlayerChip
        {...chip}
        icon={{ name: "waveform", fallback: AudioLines }}
        label={soundsLabel(on)}
        on={on}
        accessibilityLabel={label}
        onPress={open}
      />
    )
  }
  return (
    <Button
      accessibilityLabel={label}
      variant="ghost"
      size="icon"
      className={cn("h-10 w-9 rounded-full sm:w-10", !on && "opacity-40")}
      onPress={open}
    >
      <Icon as={AudioLines} size={24} className={iconClassName} />
    </Button>
  )
}
