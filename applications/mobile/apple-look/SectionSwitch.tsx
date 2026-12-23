// LOFI-FORK: the Books | Podcasts switch at the top of both Home screens (see FORK.md).
import { useRouter } from "expo-router"
import { Pressable, View } from "react-native"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

import { type Section, goToSection } from "./goToSection"

const SECTIONS: { id: Section; label: string }[] = [
  { id: "books", label: "Books" },
  { id: "podcasts", label: "Podcasts" },
]

/**
 * Two halves in one track, the current section's raised. Put it first in the page's scroll
 * view. It keeps the page's own sides.
 *
 * The track looks 36 pt high, but the halves are 44 pt high around it: a `hitSlop` can't reach
 * past the view that holds it.
 *
 * Pass `inset` where the scroll view around it already keeps clear of the sides' safe area (the
 * Books home), or that room is taken twice on the closed Duo.
 */
export function SectionSwitch({
  current,
  inset = false,
}: {
  current: Section
  inset?: boolean
}) {
  const router = useRouter()
  return (
    <View
      className={cn(
        "w-full",
        inset ? "px-4 plus:px-5" : "px-safe-or-4 plus:px-safe-or-5",
      )}
    >
      {/* Capped, or on the open Duo it ran about 840 pt across. */}
      <View className="h-11 w-full max-w-[400px] flex-row">
        <View
          pointerEvents="none"
          className="bg-secondary absolute top-1 right-0 bottom-1 left-0 rounded-[12px]"
        />
        {SECTIONS.map(({ id, label }) => {
          const selected = id === current
          return (
            <Pressable
              key={id}
              testID={`section-switch-${id}`}
              className="flex-1 justify-center px-[3px] active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => goToSection(router, current, id)}
            >
              <View
                className={cn(
                  "h-[30px] items-center justify-center rounded-[9px] px-2",
                  // The edge tells the halves apart where the theme's two greys are close
                  // (Extra Dark, Midnight, Paper).
                  selected && "bg-background border-foreground/15 border",
                )}
                style={
                  selected
                    ? { boxShadow: "0 1px 3px rgba(0, 0, 0, 0.12)" }
                    : undefined
                }
              >
                <Text
                  className={cn(
                    "text-sm font-semibold",
                    !selected && "text-muted-foreground",
                  )}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                >
                  {label}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
