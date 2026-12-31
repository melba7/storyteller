import { skipToken } from "@reduxjs/toolkit/query"
import * as Haptics from "expo-haptics"
import { BookmarkCheck, BookmarkIcon } from "lucide-react-native"
import { type ViewStyle } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"
import { useStore } from "react-redux"
import { useCSSVariable } from "uniwind"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { type Bookmark } from "@/database/bookmarks"
import { cn } from "@/lib/utils"
import { buildAudiobookLocator } from "@/modules/readium"
import { SFIcon } from "@/podcasts/SFIcon"
import { type RootState, useAppSelector } from "@/store/appState"
import {
  useCreateBookmarkMutation,
  useDeleteBookmarksMutation,
  useGetBookQuery,
} from "@/store/localApi"
import {
  getCurrentTrack,
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getPosition,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"
import { randomUUID } from "@/uuid"

const BOOKMARK_CONFIRMATION_SCALE = 1.15
const BOOKMARK_WIGGLE_DEGREES = 15
const BOOKMARK_SCALE_SPRING = {
  mass: 1.8,
  damping: 28,
  stiffness: 96,
  overshootClamping: false,
  restDisplacementThreshold: 0.001,
  restSpeedThreshold: 0.001,
}
const BOOKMARK_WIGGLE_SPRING = {
  mass: 0.6,
  damping: 5,
  stiffness: 110,
  overshootClamping: false,
  restDisplacementThreshold: 0.001,
  restSpeedThreshold: 0.001,
}

function triggerBookmarkPressHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

interface Props {
  activeBookmarks: Bookmark[]
  /** Colour class for the icon. */
  iconClassName?: string
  /** More classes for the button, such as a bigger box. */
  className?: string
  /** In the reader's bar: the room a finger has for it. The symbol is filled when it is set. */
  box?: ViewStyle
}

export function BookmarkItem({
  activeBookmarks,
  iconClassName = "text-foreground",
  className,
  box,
}: Props) {
  const [ink, accent] = useCSSVariable([
    "--color-foreground",
    "--color-primary",
  ]) as [string, string]
  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const format = useAppSelector(getCurrentlyPlayingFormat)
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const [createBookmark] = useCreateBookmarkMutation()
  const [deleteBookmarks] = useDeleteBookmarksMutation()
  const bookmarkScale = useSharedValue(1)
  const bookmarkRotation = useSharedValue(0)

  const store = useStore<RootState>()

  const buttonAnimatedStyle = useAnimatedStyle((): ViewStyle => ({
    transform: [{ scale: bookmarkScale.get() }],
  }))
  const iconAnimatedStyle = useAnimatedStyle((): ViewStyle => ({
    transform: [{ rotate: `${bookmarkRotation.get()}deg` }],
  }))

  if (!bookUuid) return null

  const isStandaloneAudiobook = format === "audiobook"

  const showActive = activeBookmarks.length > 0

  const runBookmarkConfirmationAnimation = () => {
    bookmarkScale.set(BOOKMARK_CONFIRMATION_SCALE)
    bookmarkScale.set(withSpring(1, BOOKMARK_SCALE_SPRING))
    bookmarkRotation.set(-BOOKMARK_WIGGLE_DEGREES)
    bookmarkRotation.set(withSpring(0, BOOKMARK_WIGGLE_SPRING))
  }

  return (
    <Animated.View style={buttonAnimatedStyle}>
      <Button
        accessibilityLabel={showActive ? "Remove bookmark" : "Add bookmark"}
        className={cn("h-10 w-9 items-center rounded-full sm:w-10", className)}
        style={box}
        size="icon"
        variant="ghost"
        onPress={() => {
          triggerBookmarkPressHaptic()
          if (showActive) {
            deleteBookmarks({
              bookUuid,
              bookmarkUuids: activeBookmarks.map((bookmark) => bookmark.uuid),
            })
          } else {
            // Read at the tap: it is another place with each second of the voice.
            const now = store.getState()
            const currentTrack = getCurrentTrack(now)
            const locatorForCreate = isStandaloneAudiobook
              ? currentTrack
                ? buildAudiobookLocator(
                    getTracks(now),
                    currentTrack,
                    getPosition(now),
                  )
                : undefined
              : book?.position?.locator

            if (!locatorForCreate) return

            createBookmark({
              uuid: randomUUID(),
              bookUuid,
              locator: locatorForCreate,
            })
              .unwrap()
              .then(runBookmarkConfirmationAnimation)
              .catch(() => {})
          }
        }}
      >
        <Animated.View style={iconAnimatedStyle}>
          {box ? (
            <SFIcon
              name={showActive ? "bookmark.fill" : "bookmark"}
              fallback={BookmarkIcon}
              filled={showActive}
              size={20}
              color={showActive ? accent : ink}
            />
          ) : showActive ? (
            <Icon as={BookmarkCheck} size={24} className={iconClassName} />
          ) : (
            <Icon as={BookmarkIcon} size={24} className={iconClassName} />
          )}
        </Animated.View>
      </Button>
    </Animated.View>
  )
}
