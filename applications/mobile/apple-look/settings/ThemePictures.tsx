// LOFI-FORK: the app's themes as small pages (see docs/POLISH-DESIGN.md, FORK.md).
import { Check } from "lucide-react-native"
import { type ComponentProps } from "react"
import { Pressable, View } from "react-native"
import { ScopedTheme } from "uniwind"

import { useTone } from "@/apple-look/Tone"
import { RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { THEMES } from "@/modules/podcasts/theme"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick } from "@/podcasts/haptics"

// The generated uniwind-types.d.ts only lists light and dark until Metro has run.
type ThemeName = ComponentProps<typeof ScopedTheme>["theme"]

/** How many stand beside each other, so that the pictures of light and dark stand in line. */
const ACROSS = 4

/**
 * The pictures of some themes in a row, each with its name and a circle under it, as iOS shows
 * light and dark in its Settings. The one in use has the check.
 */
export function ThemePictures({
  ids,
  chosen,
  onChoose,
}: {
  ids: readonly string[]
  chosen: string
  onChoose: (id: string) => void
}) {
  return (
    <View className="flex-row px-2 py-4">
      {THEMES.filter(({ id }) => ids.includes(id)).map(({ id, name }) => (
        <Pressable
          key={id}
          className="items-center active:opacity-60"
          style={{ width: `${100 / ACROSS}%` }}
          accessibilityRole="radio"
          accessibilityLabel={`${name} theme`}
          accessibilityState={{
            checked: id === chosen,
            selected: id === chosen,
          }}
          onPress={() => {
            pick()
            onChoose(id)
          }}
        >
          <ScopedTheme theme={id as ThemeName}>
            <SmallPage />
          </ScopedTheme>
          <Text
            variant="caption"
            className="mt-2 text-center"
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}
          >
            {name}
          </Text>
          <Circle on={id === chosen} />
        </Pressable>
      ))}
    </View>
  )
}

/** A page of the app in the colours of the theme around it: a title, a card, a row and a button. */
function SmallPage() {
  return (
    <View
      className="bg-background border-border overflow-hidden border px-2 pt-3"
      style={{ width: 62, height: 100, borderRadius: RADIUS.card }}
    >
      <View className="bg-foreground h-1.5 w-7 rounded-full" />
      <View className="bg-secondary mt-2 h-7 justify-end rounded-[5px] p-1">
        <View className="bg-primary h-2 w-5 rounded-full" />
      </View>
      {[0, 1].map((row) => (
        <View key={row} className="mt-2 flex-row items-center gap-1">
          <View className="bg-secondary h-3.5 w-3.5 rounded-[3px]" />
          <View className="flex-1 gap-[3px]">
            <View className="bg-foreground h-[3px] rounded-full opacity-80" />
            <View className="bg-muted-foreground h-[3px] w-3/5 rounded-full" />
          </View>
        </View>
      ))}
    </View>
  )
}

function Circle({ on }: { on: boolean }) {
  const tone = useTone()
  return (
    <View
      className="mt-2 h-[22px] w-[22px] items-center justify-center rounded-full"
      style={
        on
          ? { backgroundColor: tone.accent }
          : { borderWidth: 1.5, borderColor: tone.quiet, opacity: 0.6 }
      }
    >
      {on ? (
        <SFIcon name="checkmark" fallback={Check} size={12} color={tone.page} />
      ) : null}
    </View>
  )
}
