import { Link, useRouter } from "expo-router"
import { BookOpen, Headphones } from "lucide-react-native"
import { Alert, View, type ViewStyle } from "react-native"

import { BookTileLink } from "@/apple-look/BookTileLink"
import { BookTileProgress } from "@/apple-look/BookTileProgress"
import { removalQuestion, removalTakesBook } from "@/apple-look/removalQuestion"
import { bookTileCover } from "@/apple-look/skeletonSizes"
import { useShownProgress } from "@/apple-look/useShownProgress"
import { type BookWithRelations } from "@/database/books"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useDownloadedFormats } from "@/hooks/useDownloadedFormats"
import { cn } from "@/lib/utils"
import { PressableScale } from "@/podcasts/PressableScale"
import {
  useCancelDownloadMutation,
  useDeleteBookMutation,
  useDownloadBookMutation,
  useListStatusesQuery,
  useUpdateStatusMutation,
} from "@/store/localApi"

import { AudiobookCover } from "./AudiobookCover"
import { DownloadingIndicator } from "./DownloadingIndicator"
import { EbookCover } from "./EbookCover"
import { Stack } from "./ui/Stack"
import { Button } from "./ui/button"
import { Icon } from "./ui/icon"
import { ReadaloudIcon } from "./ui/icon-readaloud"
import { type MenuAction } from "./ui/menu"

const DEFAULT_THUMBNAIL_WIDTH = 116
const THUMBNAIL_HEIGHT_RATIO = 176 / 116
// Covers wider than this (the book page) get 12-point corners, thumbnails 8.
const BIG_COVER_WIDTH = 160

interface Props {
  book: BookWithRelations
  width?: number
}

export function BookThumbnail({
  book,
  width = DEFAULT_THUMBNAIL_WIDTH,
}: Props) {
  const router = useRouter()
  const height = Math.round(width * THUMBNAIL_HEIGHT_RATIO)
  const { room } = bookTileCover(width)

  const downloadedFormats = useDownloadedFormats(book)
  const availableFormats = useAvailableFormats(book)

  const audioOnly =
    !downloadedFormats.includes("ebook") &&
    !downloadedFormats.includes("readaloud")

  const [downloadBook] = useDownloadBookMutation()
  const [cancelDownload] = useCancelDownloadMutation()
  const [deleteBook] = useDeleteBookMutation()

  const { data: statuses } = useListStatusesQuery()

  const [updateStatus] = useUpdateStatusMutation()

  function askToRemove(format: "ebook" | "audiobook" | "readaloud") {
    const { title, message, action } = removalQuestion(book, format)
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      {
        text: action,
        style: "destructive",
        onPress: () => {
          deleteBook({
            bookUuid: book.uuid,
            format,
            deleteRecord: removalTakesBook(book, format),
          })
        },
      },
    ])
  }

  function openBookDetails() {
    router.push({
      pathname: "/book/[uuid]",
      params: { uuid: book.uuid },
    })
  }

  const statusActions: MenuAction[] =
    statuses
      ?.filter((status) => status.uuid !== book.status?.uuid)
      .map((status) => ({
        id: `status-${status.uuid}`,
        title: `Move to "${status.name}"`,
        onPress: () => {
          updateStatus({
            bookUuid: book.uuid,
            statusUuid: status.uuid,
          })
        },
      })) ?? []

  const menuActions: MenuAction[] = [
    {
      id: "book-details",
      title: "Book details",
      onPress: openBookDetails,
    },
    ...(downloadedFormats.length
      ? [
          {
            id: "open-book",
            title: audioOnly ? "Play audiobook" : "Open book",
            onPress: () => {
              router.push({
                pathname: audioOnly ? "/listen/[uuid]" : "/read/[uuid]",
                params: {
                  uuid: book.uuid,
                  format: audioOnly
                    ? "audiobook"
                    : downloadedFormats.includes("readaloud")
                      ? "readaloud"
                      : "ebook",
                },
              })
            },
          },
        ]
      : []),
    ...(statusActions.length
      ? [
          {
            id: "reading-status",
            title: "Reading status",
            subactions: statusActions,
          },
        ]
      : []),
    ...(availableFormats.length
      ? [
          {
            id: "downloads",
            title: "Downloads",
            subactions: availableFormats.map((format) => {
              const status = book[format]?.downloadStatus
              const isActiveDownload =
                status === "DOWNLOADING" || status === "QUEUED"
              const isDownloaded = downloadedFormats.includes(format)
              const unavailable =
                format !== "readaloud" &&
                downloadedFormats.includes("readaloud")

              return {
                id: `download-${format}`,
                title: isDownloaded
                  ? `Remove ${format}`
                  : isActiveDownload
                    ? `Cancel ${format} download`
                    : `${format[0]?.toUpperCase()}${format.slice(1)}`,
                ...(isDownloaded
                  ? { attributes: { destructive: true } }
                  : unavailable
                    ? { attributes: { disabled: true } }
                    : {}),
                onPress: () => {
                  if (unavailable) return

                  if (isActiveDownload) {
                    cancelDownload({ bookUuid: book.uuid, format })
                    return
                  }

                  if (isDownloaded) {
                    askToRemove(format)
                    return
                  }
                  downloadBook({
                    bookUuid: book.uuid,
                    format,
                  })
                },
              }
            }),
          },
        ]
      : []),
  ]

  // VoiceOver reads the tile as one: what stands under its title comes after the label.
  const spoken = useShownProgress(book)?.line ?? book.authors[0]?.name

  const cover = (
    <Stack
      // Without the blank room around the cover: a shelf's or a grid's rows stood far apart.
      className="relative flex-col justify-center"
      style={{ height, width, marginTop: -room, marginBottom: 4 - room }}
    >
      <View style={{ height, width }}>
        <BookThumbnailImage
          book={book}
          height={height}
          showActions={false}
          width={width}
        />
      </View>
    </Stack>
  )

  return (
    <View className="overflow-visible" style={{ width }}>
      {/* A Pressable in the link instead of Link alone for Boox device compat */}
      <BookTileLink href={`/book/${book.uuid}`} actions={menuActions}>
        <PressableScale
          accessibilityLabel={`Open details for ${book.title}`}
          {...(spoken ? { accessibilityValue: { text: spoken } } : {})}
          accessibilityRole="link"
          className="overflow-visible"
          style={{ width }}
        >
          {cover}
          <BookTileProgress book={book} width={width} />
        </PressableScale>
      </BookTileLink>
      <BookThumbnailActionButtons
        book={book}
        height={height}
        top={-room}
        width={width}
      />
    </View>
  )
}

export function BookThumbnailImage({
  className,
  book,
  height,
  onPage = false,
  showActions = true,
  width,
}: {
  className?: string | undefined
  book: BookWithRelations
  height: number
  /**
   * On the book's page, where a lone cover stands in the middle and the covers have a shadow. In
   * a shelf a lone cover lines up with the text under it.
   */
  onPage?: boolean
  showActions?: boolean
  width: number
}) {
  const downloadingFormat = [book.readaloud, book.ebook, book.audiobook].find(
    (format) => format?.downloadStatus === "DOWNLOADING",
  )

  const downloadedFormats = useDownloadedFormats(book)

  const hasBothCovers = book.readaloud || (book.ebook && book.audiobook)
  const shadow = onPage && "shadow-xl shadow-black/20"

  return (
    <View
      className={cn(
        "relative",
        !hasBothCovers && book.ebook && "items-start justify-start",
        className,
      )}
      style={{
        height,
        width,
      }}
    >
      {downloadingFormat && (
        <DownloadingIndicator
          className={"absolute z-50"}
          progress={downloadingFormat.downloadProgress}
          size={Math.ceil(height / 10)}
          style={{
            left: 0.98 * width - Math.ceil(height / 10),
            // In a tile beside the cover's foot: lower, it lay over the line and the title.
            bottom: hasBothCovers || !onPage ? 0.1 * height : 0.02 * height,
          }}
        />
      )}
      {(book.readaloud?.status === "ALIGNED" ||
        downloadedFormats.includes("readaloud")) && (
        <>
          <Icon
            className="text-primary absolute z-50"
            size={Math.ceil(height / 10)}
            as={ReadaloudIcon}
            style={{
              top: 0.12 * height,
              left: 0.96 * width - Math.ceil(height / 10),
            }}
          />
        </>
      )}
      {showActions && (
        <BookThumbnailActionButtons
          book={book}
          height={height}
          onPage={onPage}
          width={width}
        />
      )}
      {hasBothCovers ? (
        <>
          <AudiobookCoverImage
            book={book}
            height={width}
            width={width}
            className={cn("absolute z-10 translate-x-[10%] scale-[0.8]", shadow)}
            style={{
              top: (height - width) / 2,
            }}
          />
          <EbookCoverImage
            book={book}
            height={height}
            width={width}
            className={cn("absolute z-20 -translate-x-[10%] scale-[0.8]", shadow)}
          />
        </>
      ) : book.ebook ? (
        <EbookCoverImage
          book={book}
          height={height}
          width={width}
          className={cn("scale-[0.8]", !onPage && "-translate-x-[10%]", shadow)}
        />
      ) : (
        <AudiobookCoverImage
          book={book}
          height={width}
          width={width}
          className={cn("relative", shadow)}
          style={{
            top: (height - width) / 2,
          }}
        />
      )}
    </View>
  )
}

function BookThumbnailActionButtons({
  book,
  height,
  onPage = false,
  top = 0,
  width,
}: {
  book: BookWithRelations
  height: number
  onPage?: boolean
  /** Where the cover's box begins. */
  top?: number
  width: number
}) {
  const downloadedFormats = useDownloadedFormats(book)
  const hasBothCovers = book.readaloud || (book.ebook && book.audiobook)
  // Round, and never smaller than a finger needs.
  const buttonSize = Math.max(44, Math.round(height / 5))

  return (
    <View
      pointerEvents="box-none"
      style={{
        height,
        width,
        position: "absolute",
        top,
        left: 0,
        zIndex: 50,
      }}
    >
      <Stack
        className={cn(
          "absolute top-0 bottom-0 z-50 justify-center gap-4",
          hasBothCovers
            ? "right-2"
            : book.ebook && !onPage
              ? // The middle of a lone cover in a shelf, see BookThumbnailImage.
                "right-[60%] translate-x-1/2"
              : "right-1/2 translate-x-1/2",
        )}
        pointerEvents="box-none"
      >
        {(downloadedFormats.includes("ebook") ||
          downloadedFormats.includes("readaloud")) && (
          <Link
            href={{
              pathname: "/read/[uuid]",
              params: {
                uuid: book.uuid,
                format: downloadedFormats.includes("readaloud")
                  ? "readaloud"
                  : "ebook",
              },
            }}
            asChild
          >
            <Button
              accessibilityLabel={`Read ${book.title}`}
              className="bg-background rounded-full"
              size="icon"
              style={{ height: buttonSize, width: buttonSize }}
            >
              <Icon
                className="text-foreground"
                as={BookOpen}
                size={height / 10}
              />
            </Button>
          </Link>
        )}
        {(downloadedFormats.includes("audiobook") ||
          downloadedFormats.includes("readaloud")) && (
          <Link
            href={{
              pathname: "/listen/[uuid]",
              params: {
                uuid: book.uuid,
                format: downloadedFormats.includes("readaloud")
                  ? "readaloud"
                  : "audiobook",
              },
            }}
            asChild
          >
            <Button
              accessibilityLabel={`Listen to ${book.title}`}
              className="bg-background rounded-full"
              size="icon"
              style={{ height: buttonSize, width: buttonSize }}
            >
              <Icon
                as={Headphones}
                className="text-foreground"
                size={height / 10}
              />
            </Button>
          </Link>
        )}
      </Stack>
    </View>
  )
}

function EbookCoverImage({
  book,
  className,
  height,
  width,
  style,
}: {
  book: BookWithRelations
  className?: string | undefined
  height: number
  width: number
  style?: ViewStyle
}) {
  return (
    <Stack
      className={cn(
        "bg-background border-foreground/10 items-center justify-center overflow-hidden border-[0.5px]",
        width > BIG_COVER_WIDTH ? "rounded-xl" : "rounded-lg",
        className,
      )}
      style={{ height, width, ...style }}
    >
      {/* The grey of a cover that is missing or on its way is see-through, and the audiobook's
          cover can lie right behind it. */}
      <View className="bg-secondary absolute inset-0" />
      <EbookCover book={book} />
    </Stack>
  )
}

function AudiobookCoverImage({
  book,
  className,
  height,
  width,
  style,
}: {
  book: BookWithRelations
  className?: string | undefined
  height: number
  width: number
  style?: ViewStyle
}) {
  return (
    <Stack
      className={cn(
        "bg-secondary border-foreground/10 items-center justify-center overflow-hidden border-[0.5px]",
        width > BIG_COVER_WIDTH ? "rounded-xl" : "rounded-lg",
        className,
      )}
      style={{ height, width, ...style }}
    >
      <AudiobookCover book={book} />
    </Stack>
  )
}
