// LOFI-FORK: the reading themes, one beside the other (see docs/POLISH-DESIGN.md, FORK.md).
import { Pressable, View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { fontFace } from "@/apple-look/settings/reading"
import { Text } from "@/components/ui/text"
import { type ColorTheme } from "@/database/preferencesTypes"
import { cn } from "@/lib/utils"
import { pick } from "@/podcasts/haptics"

/** Each theme is a round piece of its paper with letters in its ink. */
export function ThemeChips({
  themes,
  chosen,
  fontFamily,
  onChoose,
}: {
  themes: readonly ColorTheme[]
  chosen: string | undefined
  fontFamily: string
  onChoose: (theme: ColorTheme) => void
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      alwaysBounceHorizontal={false}
      className="-mx-4 mt-4"
      contentContainerClassName="grow justify-between gap-2 px-4"
    >
      {themes.map((theme) => {
        const isChosen = theme.name === chosen
        return (
          <Pressable
            key={theme.name}
            className="max-w-36 min-w-20 items-center gap-1.5 active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={`${theme.name} theme`}
            accessibilityState={{ selected: isChosen }}
            onPress={() => {
              pick()
              onChoose(theme)
            }}
          >
            <View
              className={cn(
                "size-15 items-center justify-center rounded-full p-1",
                isChosen
                  ? "border-foreground border-2"
                  : "border-2 border-transparent",
              )}
            >
              <View
                className="border-foreground/20 size-full items-center justify-center rounded-full border"
                style={{ backgroundColor: theme.background }}
              >
                <Text
                  variant="heading"
                  role="presentation"
                  allowFontScaling={false}
                  style={{
                    color: theme.foreground,
                    fontFamily: fontFace(fontFamily),
                    fontWeight: "normal",
                  }}
                >
                  Aa
                </Text>
              </View>
            </View>
            <Text
              variant="coverName"
              className={isChosen ? "" : "text-muted-foreground"}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {theme.name}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
