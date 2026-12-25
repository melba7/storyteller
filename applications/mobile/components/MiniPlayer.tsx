import { useMemo, useRef } from "react"

import { ReaderLine } from "@/apple-look/reader/ReaderLine"
import { type ReaderPlace } from "@/apple-look/reader/readerPlace"
import { type BookWithRelations } from "@/database/books"
import { getHrefChapterTitle, positionToPageCount } from "@/links"
import { shortLength, spokenLength } from "@/modules/podcasts/lengths"
import {
  miniPlayerSliderChapterPositionChanged,
  playerPositionSeeked,
} from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  useGetBookPositionsQuery,
  useGetBookPreferencesQuery,
} from "@/store/localApi"
import {
  getBookDuration,
  getBookPosition,
  getCurrentTrackDuration,
  getCurrentTrackIndex,
  getPlaybackRate,
  getPosition,
  getTrackCount,
} from "@/store/selectors/bookshelfSelectors"

type Props = {
  book: BookWithRelations
  format: "ebook" | "readaloud"
  hidden: boolean
  /** Where the line and its track stand. */
  place: ReaderPlace
}

export function MiniPlayer({ book, format, hidden, place }: Props) {
  const locator = book.position?.locator
  const { data: bookPrefs } = useGetBookPreferencesQuery({ uuid: book.uuid })
  const position = useAppSelector(getPosition)
  const bookPosition = useAppSelector(getBookPosition)
  const bookDuration = useAppSelector(getBookDuration)
  const currentTrackIndex = useAppSelector(getCurrentTrackIndex)
  const trackCount = useAppSelector(getTrackCount)
  const trackDuration = useAppSelector(getCurrentTrackDuration)

  const rate = useAppSelector(getPlaybackRate)

  const trackPositionRef = useRef(position)
  trackPositionRef.current = position

  const dispatch = useAppDispatch()

  const manifest =
    format === "readaloud" ? book.readaloud?.epubManifest : book.ebook?.manifest
  const { data: positions } = useGetBookPositionsQuery({
    bookUuid: book.uuid,
    format,
  })

  const chapterTitle = useMemo(() => {
    if (!manifest?.toc) return null
    if (!locator?.href) return null

    return getHrefChapterTitle(locator.href, manifest.toc)
  }, [manifest?.toc, locator?.href])

  const chapterPositions = useMemo(() => {
    return (
      positions?.filter((position) => position.href === locator?.href) ?? []
    )
  }, [positions, locator?.href])

  // Counted from 1. A place after the last one of the list is at the book's end.
  const placeInBook = useMemo(() => {
    if (locator?.locations?.position) return locator.locations.position
    if (!positions?.length) return 1
    const index = positions.findIndex(
      (position) =>
        (position.locations?.totalProgression ?? 0) >=
        (locator?.locations?.totalProgression ?? 0),
    )
    return index === -1 ? positions.length : index + 1
  }, [
    positions,
    locator?.locations?.position,
    locator?.locations?.totalProgression,
  ])

  const progress = useMemo(() => {
    if (bookPrefs?.detailView?.mode === "audio") {
      if (bookPrefs?.detailView?.scope === "book") {
        return bookPosition
      }
      return position
    }
    if (bookPrefs?.detailView?.scope === "book") return placeInBook
    const chapterPosition =
      chapterPositions.findIndex(
        (position) =>
          (position.locations?.progression ?? 0) >=
          (locator?.locations?.progression ?? 0),
      ) ?? 0

    return chapterPosition === -1
      ? (chapterPositions.length ?? 1)
      : chapterPosition + 1
  }, [
    placeInBook,
    bookPrefs?.detailView?.mode,
    bookPrefs?.detailView?.scope,
    chapterPositions,
    locator?.locations?.progression,
    bookPosition,
    position,
  ])

  const { title, formattedProgress, spokenProgress } = useMemo(() => {
    if (bookPrefs?.detailView?.mode === "audio") {
      const ofBook = bookPrefs.detailView.scope === "book"
      const duration = ofBook ? bookDuration : trackDuration
      const left = Math.max(1, (duration - progress) / rate)
      return {
        title: ofBook
          ? book.title
          : `Track ${currentTrackIndex + 1} of ${trackCount}`,
        formattedProgress: `${shortLength(left)} left`,
        spokenProgress: `${spokenLength(left)} left`,
      }
    }
    if (bookPrefs?.detailView?.scope === "book") {
      return {
        title: book.title,
        // The page numbers come from the phone's own list, a moment after the book opens.
        formattedProgress: positions?.length
          ? `Page ${positionToPageCount(placeInBook)} of ${positionToPageCount(positions.length)}`
          : "",
      }
    }
    const chapterPosition = chapterPositions.findIndex(
      (position) =>
        (position.locations?.progression ?? 0) >=
        (locator?.locations?.progression ?? 0),
    )

    return {
      title: chapterTitle ?? book.title,
      formattedProgress: chapterPositions.length
        ? `Page ${positionToPageCount(chapterPosition === -1 ? chapterPositions.length : chapterPosition + 1) || 1} of ${positionToPageCount(chapterPositions.length)}`
        : "",
    }
  }, [
    bookPrefs?.detailView?.mode,
    bookPrefs?.detailView?.scope,
    chapterPositions,
    chapterTitle,
    currentTrackIndex,
    trackCount,
    trackDuration,
    progress,
    rate,
    book.title,
    bookDuration,
    placeInBook,
    locator?.locations?.progression,
    positions,
  ])

  const audio = bookPrefs?.detailView?.mode === "audio"
  const ofBook = bookPrefs?.detailView?.scope === "book"

  const progressEnd = audio
    ? ofBook
      ? bookDuration
      : trackDuration
    : ofBook
      ? positions?.length
      : chapterPositions.length

  if (!bookPrefs) return null

  const percent = Math.round((locator?.locations?.totalProgression ?? 0) * 100)
  const withPercent = (progress: string) =>
    [progress, `${percent}%`].filter(Boolean).join(" · ")
  return (
    <ReaderLine
      book={book}
      format={format}
      place={place}
      hidden={hidden}
      title={title}
      told={withPercent(formattedProgress)}
      spoken={withPercent(spokenProgress ?? formattedProgress)}
      audio={audio}
      progress={{ stop: progressEnd ?? 0, now: progress }}
      onProgress={
        ofBook
          ? undefined
          : (value) => {
              if (audio) {
                dispatch(playerPositionSeeked({ progress: value }))
                return
              }
              // The track begins before the first page, so that this one counts.
              const nextLocator = chapterPositions[Math.max(value, 1) - 1]
              if (nextLocator === undefined) return
              dispatch(
                miniPlayerSliderChapterPositionChanged({
                  bookUuid: book.uuid,
                  locator: nextLocator,
                  timestamp: Date.now(),
                }),
              )
            }
      }
    />
  )
}
