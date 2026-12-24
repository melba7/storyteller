// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ArrowDownToLine, ArrowUpToLine, Trash2 } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { type UpNextItem } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"

import { PressableScale } from "./PressableScale"
import {
  type DownloadChoice,
  DownloadSwipeButton,
  QueueRowContent,
  openQueueMenu,
} from "./QueueRow"
import { pick } from "./haptics"
import { useSwipeRow } from "./useSwipeRow"
import { moveToEnd, removeQueued } from "./useUpNext"

/**
 * One row of the Up Next page: swipe right for Play Next and Play Last, left for Download and
 * Remove, or hold it for a menu. A tap opens the episode.
 */
export function UpNextRow({
  item,
  speed,
  episode,
  download,
  onOpen,
}: {
  item: UpNextItem
  speed: number
  episode: StoredEpisode | null | undefined
  download: DownloadChoice | null
  onOpen: () => void
}) {
  const { ref, opened, closed } = useSwipeRow()
  const colors = {
    ink: useCSSVariable("--color-foreground") as string,
    muted: useCSSVariable("--color-muted-foreground") as string,
    tint: useCSSVariable("--color-primary") as string,
  }

  function playNext(methods: SwipeableMethods) {
    pick()
    methods.close()
    moveToEnd(item, "next")
  }
  function playLast(methods: SwipeableMethods) {
    pick()
    methods.close()
    moveToEnd(item, "last")
  }
  function remove(methods: SwipeableMethods) {
    pick()
    methods.close()
    removeQueued(item.id)
  }

  return (
    <OwnSwipeView>
      <Swipeable
        ref={ref}
        onSwipeableWillOpen={opened}
        onSwipeableWillClose={closed}
        // No stretch past the buttons: the other side's buttons lie under the row and would show.
        overshootLeft={false}
        overshootRight={false}
        // The swipe actions are 80 points wide, so they keep a small padding of their own (the
        // shared Button's is too wide for "Play Next") and a solid background behind the row.
        renderLeftActions={(_progress, _translation, methods) => (
          <View className="flex-row">
            <Button
              className="h-full w-20 flex-col gap-1 rounded-none px-1"
              accessibilityLabel={`Play ${item.title} next`}
              onPress={() => playNext(methods)}
            >
              <Icon
                as={ArrowUpToLine}
                size={20}
                className="text-primary-foreground"
              />
              <Text className="text-center text-xs" maxFontSizeMultiplier={1.5}>
                Play Next
              </Text>
            </Button>
            <Button
              variant="secondary"
              className="bg-secondary h-full w-20 flex-col gap-1 rounded-none px-1"
              accessibilityLabel={`Play ${item.title} last`}
              onPress={() => playLast(methods)}
            >
              <Icon
                as={ArrowDownToLine}
                size={20}
                className="text-secondary-foreground"
              />
              <Text
                className="text-secondary-foreground text-center text-xs"
                maxFontSizeMultiplier={1.5}
              >
                Play Last
              </Text>
            </Button>
          </View>
        )}
        renderRightActions={(_progress, translation, methods) => (
          <RightButtons translation={translation}>
            {download ? (
              <DownloadSwipeButton
                choice={download}
                title={item.title}
                onPress={() => {
                  pick()
                  methods.close()
                  download.run()
                }}
              />
            ) : null}
            <Button
              variant="destructive"
              className="h-full w-20 flex-col gap-1 rounded-none px-1"
              accessibilityLabel={`Remove ${item.title} from Up Next`}
              onPress={() => remove(methods)}
            >
              <Icon as={Trash2} size={20} className="text-white" />
              <Text className="text-center text-xs" maxFontSizeMultiplier={1.5}>
                Remove
              </Text>
            </Button>
          </RightButtons>
        )}
      >
        {/* Solid, so the swipe buttons don't show through the row as it gives way. */}
        <View className="bg-background h-full">
          <PressableScale
            size="row"
            className="active:bg-secondary h-full rounded-xl"
            style={{ flex: 1 }}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            // An episode the library no longer has keeps its menu, but has no page to open.
            onPress={episode ? onOpen : undefined}
            onLongPress={() =>
              openQueueMenu(item, download, episode ? onOpen : undefined)
            }
          >
            <QueueRowContent
              item={item}
              episode={episode}
              speed={speed}
              colors={colors}
            />
          </PressableScale>
        </View>
      </Swipeable>
    </OwnSwipeView>
  )
}

/**
 * Download and Remove, drawn only while the row is pulled to the left. They lie under it, over Play
 * Next and Play Last, and a phone's row is narrower than all four buttons.
 */
function RightButtons({
  translation,
  children,
}: {
  translation: SharedValue<number>
  children: ReactNode
}) {
  const look = useAnimatedStyle(() => ({
    opacity: translation.get() < 0 ? 1 : 0,
  }))
  return (
    <Animated.View className="flex-row" style={look}>
      {children}
    </Animated.View>
  )
}
