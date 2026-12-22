// LOFI-FORK: the Books player's row of playing buttons (see FORK.md).
import {
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from "lucide-react-native"
import { type ReactNode } from "react"
import { ActivityIndicator, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { cn } from "@/lib/utils"
import { Storyteller } from "@/modules/readium"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { useAppSelector } from "@/store/appState"
import {
  getIsAudioLoading,
  getIsPlaying,
} from "@/store/selectors/bookshelfSelectors"

/**
 * Previous, back 15, play or pause, forward 30 and next. `wash` is the player's colour, or null
 * while it is the theme's own page.
 */
export function BookTransport({
  wash,
  className,
  onPrevious,
  onNext,
}: {
  wash: string | null
  className?: string
  onPrevious: () => void
  onNext: () => void
}) {
  const foreground = useCSSVariable("--color-foreground") as string
  const background = useCSSVariable("--color-background") as string
  const color = wash ? "#ffffff" : foreground
  return (
    <View
      className={cn(
        "w-full max-w-[400px] flex-row items-center justify-between px-6",
        className,
      )}
    >
      <Button label="Previous track" size={44} onPress={onPrevious}>
        <SFIcon
          name="backward.end.fill"
          size={26}
          color={color}
          fallback={SkipBack}
          filled
        />
      </Button>
      <Button
        label="Rewind 15 seconds"
        size={56}
        onPress={() => {
          Storyteller.seekBy(-15)
        }}
      >
        <SFIcon
          name="gobackward.15"
          size={38}
          color={color}
          fallback={RotateCcw}
          badge={15}
        />
      </Button>
      <PlayButton circle={color} icon={wash ?? background} />
      <Button
        label="Forward 30 seconds"
        size={56}
        onPress={() => {
          Storyteller.seekBy(30)
        }}
      >
        <SFIcon
          name="goforward.30"
          size={38}
          color={color}
          fallback={RotateCw}
          badge={30}
        />
      </Button>
      <Button label="Next track" size={44} onPress={onNext}>
        <SFIcon
          name="forward.end.fill"
          size={26}
          color={color}
          fallback={SkipForward}
          filled
        />
      </Button>
    </View>
  )
}

/** The big round button, with a spinner in it while the audio loads. */
function PlayButton({ circle, icon }: { circle: string; icon: string }) {
  const isPlaying = useAppSelector(getIsPlaying)
  const isLoading = useAppSelector(getIsAudioLoading)
  const style = { backgroundColor: circle }
  if (isLoading) {
    return (
      <View
        className="size-[72px] items-center justify-center rounded-full"
        style={style}
      >
        <ActivityIndicator
          accessibilityLabel="Loading audio"
          accessibilityRole="progressbar"
          color={icon}
        />
      </View>
    )
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? "Pause" : "Play"}
      onPress={() => {
        if (isPlaying) Storyteller.pause()
        else Storyteller.play(true)
      }}
    >
      <View
        className="size-[72px] items-center justify-center rounded-full"
        style={style}
      >
        <SFIcon
          name={isPlaying ? "pause.fill" : "play.fill"}
          size={30}
          color={icon}
          fallback={isPlaying ? Pause : Play}
          filled
        />
      </View>
    </PressableScale>
  )
}

function Button({
  label,
  size,
  onPress,
  children,
}: {
  label: string
  /** The side of the touch box. */
  size: number
  onPress: () => void
  children: ReactNode
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <View
        className="items-center justify-center"
        style={{ width: size, height: size }}
      >
        {children}
      </View>
    </PressableScale>
  )
}
