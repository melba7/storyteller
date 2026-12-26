import { skipToken } from "@reduxjs/toolkit/query"
import { Fragment, type RefObject, useRef } from "react"
import { type ScrollViewInstance, View, type ViewInstance } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { SheetRow } from "@/apple-look/reader/SheetRow"
import { chapterTimes } from "@/apple-look/reader/chapterTimes"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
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
        currentItemRef.current?.measureLayout(
          ref.current,
          (_x, y, _width, height) => {
            // Two whole rows stay above it: half a row looks cut off.
            ref.current?.scrollTo({
              y: Math.max(0, y - 2 * height),
              animated: false,
            })
          },
        )
      }}
    >
      <Sublist
        listing={listing}
        times={chapterTimes(listing, {
          toc: listing,
          readingOrder: manifest?.readingOrder ?? [],
        })}
        currentTocItem={currentTocItem ?? undefined}
        currentItemRef={currentItemRef}
        onClose={onClose}
      />
    </ScrollView>
  )
}

function Sublist({
  listing,
  times,
  currentTocItem,
  currentItemRef,
  onClose,
}: {
  listing: ReadiumLink[]
  times: Map<ReadiumLink, string>
  currentTocItem: ReadiumLink | undefined
  currentItemRef: RefObject<ViewInstance | null>
  onClose?: (() => void) | undefined
}) {
  const dispatch = useAppDispatch()

  return (
    <>
      {listing.map((link) => (
        <Fragment key={link.href}>
          {/* Without the tracks inside this one: the list measures the row. */}
          <View
            collapsable={false}
            {...(link === currentTocItem && {
              ref: currentItemRef,
            })}
          >
            <SheetRow
              title={link.title}
              time={times.get(link)}
              current={link === currentTocItem}
              onPress={async () => {
                if (currentTocItem === link) return
                const [relativeUri, startPositionString] =
                  link.href.split("#t=")
                const startPosition = parseFloat(startPositionString ?? "0")
                dispatch(
                  playerTrackChanged({
                    relativeUri: relativeUri!,
                    position: startPosition,
                  }),
                )
                onClose?.()
              }}
            />
          </View>
          <Sublist
            listing={link.children ?? []}
            times={times}
            currentTocItem={currentTocItem}
            currentItemRef={currentItemRef}
            onClose={onClose}
          />
        </Fragment>
      ))}
    </>
  )
}
