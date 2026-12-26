// LOFI-FORK: the top of the app's own sheets (see docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"
import { ChevronDown, ChevronLeft, X } from "lucide-react-native"
import { type ReactNode } from "react"
import { Pressable, View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"

import { GlassCapsule } from "./GlassCapsule"
import { sheetFrame } from "./sheetFrame"

interface Props {
  /** The sheet's name, in the middle of the row. It brings a round Close at the left. */
  title?: string
  /** Without it Close takes the sheet away. */
  onClose?: () => void
  /** For a page inside the sheet: the round button is a way back then, not Close. */
  onBack?: (() => void) | undefined
  /** One button at the right end of the row, at most 44 high, for example "Reset". */
  right?: ReactNode
}

/**
 * The sheet's own height (undefined: as high as what is in it), or a whole phone on its side.
 * `titled` when its `SheetTop` has a title.
 */
export function useSheetFrame<Height extends number | undefined>(
  height: Height,
  titled = false,
) {
  const window = useWindowDimensions()
  const insets = useSafeAreaInsets()
  return sheetFrame({ window, insets, height, titled })
}

/**
 * The top of a sheet. With a `title` it is iOS's own row: Close at the left, 16 from the corner, and
 * the title in the middle. Without one it is the grey bar, and where the sheet fills the screen the
 * button that closes it.
 */
export function SheetTop({ title, onClose = close, onBack, right }: Props) {
  const { full, top } = useSheetFrame(undefined)
  if (title !== undefined) {
    return (
      <View className="flex-row items-center px-4 pt-4 pb-2">
        <View className="min-w-11 flex-1 items-start">
          <RoundButton onPress={onBack ?? onClose} back={!!onBack} />
        </View>
        <Text
          className="shrink text-center text-[16.99px] leading-[21.46px] font-semibold"
          numberOfLines={1}
          maxFontSizeMultiplier={1.5}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <View className="min-w-11 flex-1 items-end">{right}</View>
      </View>
    )
  }
  return full ? (
    <View className="justify-center px-2" style={{ height: top }}>
      <Button
        accessibilityLabel="Close"
        variant="ghost"
        size="icon"
        onPress={onClose}
      >
        <Icon as={ChevronDown} size={24} />
      </Button>
    </View>
  ) : (
    <View className="items-center justify-center" style={{ height: top }}>
      <View className="bg-muted-foreground/40 h-1 w-12 rounded-full" />
    </View>
  )
}

const close = () => router.dismiss()

function RoundButton({
  onPress,
  back,
}: {
  onPress: () => void
  back: boolean
}) {
  const foreground = useCSSVariable("--color-foreground") as string
  return (
    <GlassCapsule>
      <Pressable
        className="size-11 items-center justify-center active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel={back ? "Back" : "Close"}
        onPress={onPress}
      >
        <SFIcon
          name={back ? "chevron.backward" : "xmark"}
          size={17}
          color={foreground}
          fallback={back ? ChevronLeft : X}
        />
      </Pressable>
    </GlassCapsule>
  )
}
