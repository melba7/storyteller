import { Pause, Play } from "lucide-react-native"
import { ActivityIndicator, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { cn } from "@/lib/utils"
import { Storyteller } from "@/modules/readium"
import { useAppSelector } from "@/store/appState"
import {
  getIsAudioLoading,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"

import { Button, type ButtonProps } from "./ui/button"
import { Icon } from "./ui/icon"

type Props = {
  size?: number | undefined
  automaticRewind?: boolean
  buttonSize?: ButtonProps["size"]
  /** Colour class for the icon, "text-primary-fill-foreground" on a filled ground. */
  iconClassName?: string
}

export function PlayPause({
  size = 24,
  automaticRewind = true,
  buttonSize = "icon",
  iconClassName = "text-foreground",
}: Props) {
  const isPlaying = useAppSelector(getIsPlaying)
  const isLoading = useAppSelector(getIsAudioLoading)
  const spinnerColor = useCSSVariable(
    iconClassName === "text-foreground"
      ? "--color-foreground"
      : "--color-primary-fill-foreground",
  ) as string
  // A big icon needs a bigger touch target than the button's standard one.
  const buttonStyle = size > 40 ? { height: size, width: size } : undefined

  if (isLoading) {
    // As big as the button, so nothing around it moves when the audio is ready.
    return (
      <View
        className="h-11 w-11 items-center justify-center"
        style={buttonStyle}
      >
        <ActivityIndicator
          accessibilityLabel="Loading audio"
          accessibilityRole="progressbar"
          size={size}
          color={spinnerColor}
        />
      </View>
    )
  }

  return isPlaying ? (
    <Button
      accessibilityLabel="Pause"
      variant="ghost"
      size={buttonSize}
      style={buttonStyle}
      onPress={() => {
        Storyteller.pause()
      }}
    >
      <Icon
        as={Pause}
        fill="currentColor"
        className={iconClassName}
        size={size}
      />
    </Button>
  ) : (
    <Button
      accessibilityLabel="Play"
      variant="ghost"
      size={buttonSize}
      style={buttonStyle}
      onPress={() => {
        Storyteller.play(automaticRewind)
      }}
    >
      <Icon
        as={Play}
        fill="currentColor"
        className={cn("bg-transparent", iconClassName)}
        size={size}
      />
    </Button>
  )
}
