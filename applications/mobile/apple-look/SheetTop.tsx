// LOFI-FORK: the top of the reader's sheets (see FORK.md).
import { router } from "expo-router"
import { ChevronDown } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"

import { sheetFrame } from "./sheetFrame"

/** The sheet's own height (undefined: as high as what is in it), or a whole phone on its side. */
export function useSheetFrame<Height extends number | undefined>(
  height: Height,
) {
  const window = useWindowDimensions()
  const insets = useSafeAreaInsets()
  return sheetFrame({ window, insets, height })
}

/** The grey bar of a sheet. Where the sheet fills the screen, the button that closes it. */
export function SheetTop() {
  const { full, top } = useSheetFrame(undefined)
  return full ? (
    <View className="justify-center px-2" style={{ height: top }}>
      <Button
        accessibilityLabel="Close"
        variant="ghost"
        size="icon"
        onPress={() => router.dismiss()}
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
