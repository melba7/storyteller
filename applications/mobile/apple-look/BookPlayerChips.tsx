// LOFI-FORK: the Books player's chips and its two round buttons at the top (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { Link } from "expo-router"
import { BookOpen } from "lucide-react-native"
import { View } from "react-native"

import { BookmarkItem } from "@/components/toolbarItems/BookmarkItem"
import { NavigationItem } from "@/components/toolbarItems/NavigationItem"
import { SleepTimerItem } from "@/components/toolbarItems/SleepTimerItem"
import { SpeedItem } from "@/components/toolbarItems/SpeedItem"
import { Icon } from "@/components/ui/icon"
import { type Bookmark } from "@/database/bookmarks"
import { cn } from "@/lib/utils"
import { LofiAtmosphereToolbarItem } from "@/lofi/LofiAtmosphereToolbarItem"
import { PressableScale } from "@/podcasts/PressableScale"
import { useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
} from "@/store/selectors/bookshelfSelectors"

import { type ChipColors } from "./bookPlayerChips"

/** The book that plays, as `components/Toolbar.tsx` reads it. */
function usePlayingBook() {
  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const format = useAppSelector(getCurrentlyPlayingFormat) ?? "readaloud"
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  return { book, format }
}

/** Speed, Sleep, Sounds (readaloud books only) and Chapters. */
export function BookPlayerChips({
  colors,
  compact = false,
}: {
  colors: ChipColors
  /** Beside the cover, where the height is short. */
  compact?: boolean
}) {
  const { book, format } = usePlayingBook()
  return (
    // As high as a chip also before the book is read, so the cover does not jump.
    <View className={cn("w-full max-w-[430px] px-6", !compact && "pb-6")}>
      <View className="min-h-14 flex-row gap-2">
        {book ? (
          <>
            <SpeedItem chip={colors} />
            <SleepTimerItem chip={colors} />
            {format === "readaloud" && (
              <LofiAtmosphereToolbarItem mode="audio" chip={colors} />
            )}
            <NavigationItem mode="audio" chip={colors} />
          </>
        ) : null}
      </View>
    </View>
  )
}

/** The bookmark button and, for a readaloud book, the way to its pages. */
export function BookPlayerTopButtons({
  activeBookmarks,
  washed,
}: {
  activeBookmarks: Bookmark[]
  washed: boolean
}) {
  const { book, format } = usePlayingBook()
  const tone = washed ? "text-white" : "text-foreground"
  const round = cn(
    "size-11 items-center justify-center rounded-full sm:w-11",
    washed ? "bg-white/15" : "bg-secondary",
  )
  return (
    // As wide as the other side, so the words between them stay in the middle.
    <View className="w-24 flex-row justify-end gap-2">
      {book ? (
        <>
          <BookmarkItem
            activeBookmarks={activeBookmarks}
            iconClassName={tone}
            className={round}
          />
          {format === "readaloud" && (
            <Link
              asChild
              replace
              href={{
                pathname: "/read/[uuid]",
                params: { uuid: book.uuid, format },
              }}
            >
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Switch to reading ${book.title}`}
              >
                <View className={round}>
                  <Icon as={BookOpen} size={22} className={tone} />
                </View>
              </PressableScale>
            </Link>
          )}
        </>
      ) : null}
    </View>
  )
}
