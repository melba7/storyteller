import { skipToken } from "@reduxjs/toolkit/query"
import { type RefObject, useRef } from "react"
import { type ScrollViewInstance, View, type ViewInstance } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import {
  AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
  getAudiobookTocItemAtPosition,
} from "@/modules/readium"
import { type ReadiumLink } from "@/modules/readium/src/Readium.types"
import { playerTrackChanged } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { useGetBookQuery } from "@/store/localApi"
import {
  getCurrentTrackIndex,
  getCurrentlyPlayingFormat,
  getPosition,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

interface Props {
  bookUuid?: UUID | undefined
  format?: "readaloud" | "ebook" | "audiobook" | undefined
  onClose?: () => void
}

export function TrackLisk({
  bookUuid: bookUuidProp,
  format: formatProp,
  onClose,
}: Props) {
  const ref = useRef<null | ScrollViewInstance>(null)
  const currentItemRef = useRef<null | ViewInstance>(null)

  const selectedFormat = useAppSelector(getCurrentlyPlayingFormat)
  const bookUuid = bookUuidProp
  const format = formatProp ?? selectedFormat ?? "readaloud"

  const currentTrackIndex = useAppSelector(getCurrentTrackIndex)
  const position = useAppSelector(getPosition)

  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )

  const tracks = useAppSelector(getTracks)

  const fromTracks = tracks.map(
    (track) =>
      ({
        href: track.relativeUri + "#t=0",
        title: track.title,
      }) as ReadiumLink,
  )

  const manifest =
    format === "audiobook"
      ? book?.audiobook?.manifest
      : book?.readaloud?.audioManifest

  const listing = manifest?.toc ?? fromTracks

  const paddingBottom = useReaderFormSheetScrollPaddingBottom()

  const currentTocItem = manifest?.toc
    ? getAudiobookTocItemAtPosition(
        manifest,
        currentTrackIndex,
        position + AUDIOBOOK_TOC_LOOKAHEAD_SECONDS,
      )
    : listing[currentTrackIndex]

  if (!book) return null

  return (
    <ScrollView
      ref={ref}
      className="flex-1"
      contentContainerClassName="pt-1"
      contentContainerStyle={{ paddingBottom }}
      onLayout={() => {
        if (!ref.current) return
        currentItemRef.current?.measureLayout(ref.current, (_x, y) => {
          ref.current?.scrollTo({
            y: y - 40,
            animated: false,
          })
        })
      }}
    >
      <Sublist
        listing={listing}
        currentTocItem={currentTocItem ?? undefined}
        currentItemRef={currentItemRef}
        onClose={onClose}
      />
    </ScrollView>
  )
}

function Sublist({
  listing,
  currentTocItem,
  currentItemRef,
  onClose,
}: {
  listing: ReadiumLink[]
  currentTocItem: ReadiumLink | undefined
  currentItemRef: RefObject<ViewInstance | null>
  onClose?: (() => void) | undefined
}) {
  const dispatch = useAppDispatch()

  return (
    <>
      {listing.map((link) => (
        <View
          collapsable={false}
          key={link.href}
          {...(link === currentTocItem && {
            ref: currentItemRef,
          })}
        >
          <Button
            variant="ghost"
            className="active:bg-secondary min-h-11 h-auto justify-start rounded-none px-4 py-2.5 sm:h-auto"
            onPress={async () => {
              if (currentTocItem === link) return
              const [relativeUri, startPositionString] = link.href.split("#t=")
              const startPosition = parseFloat(startPositionString ?? "0")
              dispatch(
                playerTrackChanged({
                  relativeUri: relativeUri!,
                  position: startPosition,
                }),
              )
              onClose?.()
            }}
          >
            <Text
              className={cn(
                "text-foreground text-[17px] font-normal",
                link === currentTocItem && "text-primary font-semibold",
              )}
            >
              {link.title}
            </Text>
          </Button>
          <View className="bg-border ml-4 h-px" />
          <Sublist
            listing={link.children ?? []}
            currentTocItem={currentTocItem}
            currentItemRef={currentItemRef}
            onClose={onClose}
          />
        </View>
      ))}
    </>
  )
}
