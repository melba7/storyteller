import { ActivityIndicator, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import { groupedScreenClass, useGroupClass } from "@/apple-look/GroupedList"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useColorTheme } from "@/hooks/useColorTheme"

/** How many rows each card shape has. */
const CARD_ROWS = [3, 2, 4]

/**
 * A settings page on its way: three groups of rows. `spinner` is for the reader, where a page of
 * a book arrives and not cards. `underBar` is for a page that already starts under a system
 * header while it loads.
 */
export function LoadingView({
  spinner = false,
  underBar = false,
}: {
  spinner?: boolean
  underBar?: boolean
}) {
  const { background } = useColorTheme()
  const primary = useCSSVariable("--color-primary") as string
  const insets = useSafeAreaInsets()
  const group = useGroupClass()

  if (!spinner) {
    return (
      <View
        className="bg-background absolute inset-0 overflow-hidden"
        style={{ zIndex: 1000 }}
      >
        <View
          className={`flex-1 px-4 ${groupedScreenClass}`}
          // Under where the page's close button stands.
          style={{ paddingTop: underBar ? 0 : insets.top + 56 }}
        >
          <SkeletonGroup>
            {CARD_ROWS.map((rows, card) => (
              <View key={card} className={`${group} mt-9 px-5`}>
                {Array.from({ length: rows }, (_, row) => (
                  <View
                    key={row}
                    className="h-[54px] flex-row items-center justify-between"
                  >
                    <Skeleton
                      width="45%"
                      height={14}
                      className="bg-foreground/10"
                    />
                    <Skeleton
                      width="20%"
                      height={14}
                      className="bg-foreground/10"
                    />
                  </View>
                ))}
              </View>
            ))}
          </SkeletonGroup>
        </View>
      </View>
    )
  }

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: background,
        justifyContent: "center",
        alignItems: "center",
        zIndex: 1000,
      }}
    >
      <View
        style={[
          {
            position: "absolute",
            top: 0,
            // Trying to line up with the Readium loading indicator
            bottom: 20,
            left: 0,
            right: 0,
            backgroundColor: background,
            justifyContent: "center",
            alignItems: "center",
          },
          {
            backgroundColor: background,
          },
        ]}
      >
        <ActivityIndicator color={primary} size={"small"} style={{ flex: 1 }} />
      </View>
    </View>
  )
}
