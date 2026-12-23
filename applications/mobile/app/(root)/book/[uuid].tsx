import { Link, useLocalSearchParams, useRouter } from "expo-router"
import { useState } from "react"
import { RefreshControl, ScrollView, View } from "react-native"

import { BookPageActions } from "@/apple-look/BookPageActions"
import { BookPageSkeleton } from "@/apple-look/BookPageSkeleton"
import { BookPageTop } from "@/apple-look/BookPageTop"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { removalQuestion, removalTakesBook } from "@/apple-look/removalQuestion"
import { BackButton } from "@/components/BackButton"
import { MiniPlayerWidget } from "@/components/MiniPlayerWidget"
import { ScreenBackButton } from "@/components/ScreenBackButton"
import { Group } from "@/components/ui/Group"
import { Stack } from "@/components/ui/Stack"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { useAvailableFormats } from "@/hooks/useAvailableFormats"
import { useListAllServerBooks } from "@/hooks/useListAllServerBooks"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { DescriptionText } from "@/lofi/DescriptionText"
import {
  useCancelDownloadMutation,
  useDeleteBookMutation,
  useDownloadBookMutation,
  useGetBookQuery,
  useListStatusesQuery,
  useUpdateStatusMutation,
} from "@/store/localApi"
import { useLazyGetBookQuery as useLazyGetServerBookQuery } from "@/store/serverApi"
import type { UUID } from "@/uuid"

export default function BookDetailsScreen() {
  const router = useRouter()
  const { uuid } = useLocalSearchParams() as { uuid: UUID }

  const [downloadBook] = useDownloadBookMutation()
  const [cancelDownload] = useCancelDownloadMutation()
  const [deleteBook] = useDeleteBookMutation()
  const { data: book, isLoading, isUninitialized } = useGetBookQuery({ uuid })

  const { data: statuses } = useListStatusesQuery()

  const [updateStatus] = useUpdateStatusMutation()

  const [getServerBook, { isLoading: isServerLoading }] =
    useLazyGetServerBookQuery()

  const [showTagsMore, setShowTagsMore] = useState(false)
  const [showCollectionsMore, setShowCollectionsMore] = useState(false)
  const [pendingDeleteFormat, setPendingDeleteFormat] = useState<
    "readaloud" | "ebook" | "audiobook" | null
  >(null)

  const availableFormats = useAvailableFormats(book)

  const { refetch } = useListAllServerBooks()

  if (isLoading || isUninitialized) return <BookPageSkeleton />

  if (!book) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text>Book not found</Text>
        <Button
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) {
              router.back()
            } else {
              router.replace("/")
            }
          }}
        >
          <Text>Go back</Text>
        </Button>
      </View>
    )
  }

  const numberOfTagsToShow = 6
  const tagsMoreNeeded = book.tags.length > numberOfTagsToShow
  const tagsToShow = showTagsMore
    ? book.tags
    : book.tags.slice(0, numberOfTagsToShow)
  const numTagsHidden = book.tags.length - tagsToShow.length

  const numberOfCollectionsToShow = 6
  const collectionsMoreNeeded =
    book.collections.length > numberOfCollectionsToShow
  const collectionsToShow = showCollectionsMore
    ? book.collections
    : book.collections.slice(0, numberOfCollectionsToShow)
  const numCollectionsHidden =
    book.collections.length - collectionsToShow.length

  const removal =
    pendingDeleteFormat && removalQuestion(book, pendingDeleteFormat)

  return (
    <View className="flex-1">
      {/* Contributes header options, it does not render a view. */}
      <ScreenBackButton />
      <ScrollView
        contentInsetAdjustmentBehavior={
          usesSystemHeader ? "automatic" : "never"
        }
        refreshControl={
          book.serverUuid ? (
            <RefreshControl
              refreshing={isServerLoading}
              onRefresh={() => {
                getServerBook({
                  serverUuid: book.serverUuid!,
                  bookUuid: book.uuid,
                })
              }}
            />
          ) : undefined
        }
      >
        <Stack className={usesSystemHeader ? "" : "pt-safe"}>
          {!usesSystemHeader && (
            <View className="px-safe-or-2 flex-row justify-between">
              <BackButton />
            </View>
          )}
          {/* The words stay a column that can be read on a wide window (an open iPhone Duo). */}
          <Stack className="px-safe-or-5 w-full max-w-[720px] items-start self-center">
            <BookPageTop book={book} />
            <View className="mt-4 mb-6 self-stretch">
              <BookPageActions
                book={book}
                availableFormats={availableFormats}
                statuses={statuses}
                onDownload={(format) => {
                  downloadBook({ bookUuid: book.uuid, format })
                }}
                onCancel={(format) => {
                  cancelDownload({ bookUuid: book.uuid, format })
                }}
                onRemove={setPendingDeleteFormat}
                onStatus={(statusUuid) => {
                  updateStatus({ bookUuid: book.uuid, statusUuid })
                }}
              />
            </View>
            {!!book.description && (
              <DescriptionText description={book.description} />
            )}
            {!!book.series.length && (
              <>
                <SectionHeader title="Series" className="mt-6 mb-2" />
                <Stack className="mb-2 self-stretch">
                  {book.series.map((series) => (
                    <Link
                      href={{
                        pathname: "/series/[uuid]",
                        params: { uuid: series.uuid },
                      }}
                      key={series.uuid}
                      asChild
                      className="w-full justify-start"
                    >
                      <Button
                        accessibilityLabel={
                          series.position === null
                            ? `Open series ${series.name}`
                            : `Open series ${series.name}, book ${series.position}`
                        }
                        variant="link"
                        className="min-h-11 flex-row items-center justify-start gap-2 self-stretch px-0"
                      >
                        <Text className="text-primary text-[17px] font-normal">
                          {series.name}
                        </Text>
                        {series.position !== null && (
                          <Text className="text-muted-foreground text-[17px] font-normal">
                            #{series.position}
                          </Text>
                        )}
                      </Button>
                    </Link>
                  ))}
                </Stack>
              </>
            )}
            {!!book.tags.length && (
              <>
                <SectionHeader title="Tags" className="mt-6 mb-3" />
                <Group className="mb-2 flex-wrap gap-2">
                  {tagsToShow.map((tag) => (
                    <Link
                      href={{
                        pathname: "/tag/[uuid]",
                        params: {
                          uuid: tag.uuid,
                        },
                      }}
                      key={tag.uuid}
                      asChild
                    >
                      <Button
                        accessibilityLabel={`Open tag ${tag.name}`}
                        variant="ghost"
                        size="sm"
                        className="bg-secondary flex flex-row items-center gap-2 rounded-full px-3.5"
                      >
                        <Text className="text-foreground text-[15px] font-normal">
                          {tag.name}
                        </Text>
                      </Button>
                    </Link>
                  ))}
                  {tagsMoreNeeded && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex flex-row items-center gap-1 rounded-full px-2"
                      accessibilityLabel={
                        showTagsMore
                          ? "Show fewer tags"
                          : `Show ${numTagsHidden} more tags`
                      }
                      onPress={() => {
                        setShowTagsMore(!showTagsMore)
                      }}
                    >
                      <Text className="text-primary text-[15px] font-semibold">
                        {showTagsMore ? "Less" : "More (" + numTagsHidden + ")"}
                      </Text>
                    </Button>
                  )}
                </Group>
              </>
            )}
            {!!book.collections.length && (
              <>
                <SectionHeader title="Collections" className="mt-6 mb-3" />
                <Group className="mb-2 flex-wrap gap-2">
                  {collectionsToShow.map((collection) => (
                    <Link
                      href={{
                        pathname: `/collection/[uuid]`,
                        params: { uuid: collection.uuid },
                      }}
                      key={collection.uuid}
                      asChild
                    >
                      <Button
                        accessibilityLabel={`Open collection ${collection.name}`}
                        variant="ghost"
                        size="sm"
                        className="bg-secondary flex flex-row items-center gap-2 rounded-full px-3.5"
                      >
                        <Text className="text-foreground text-[15px] font-normal">
                          {collection.name}
                        </Text>
                      </Button>
                    </Link>
                  ))}
                  {collectionsMoreNeeded && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex flex-row items-center gap-1 rounded-full px-2"
                      accessibilityLabel={
                        showCollectionsMore
                          ? "Show fewer collections"
                          : `Show ${numCollectionsHidden} more collections`
                      }
                      onPress={() => {
                        setShowCollectionsMore(!showCollectionsMore)
                      }}
                    >
                      <Text className="text-primary text-[15px] font-semibold">
                        {showCollectionsMore
                          ? "Less"
                          : "More (" + numCollectionsHidden + ")"}
                      </Text>
                    </Button>
                  )}
                </Group>
              </>
            )}
          </Stack>
        </Stack>
        {/* Spacer for the miniplayer */}
        <View className="h-40 w-full" />
      </ScrollView>
      <MiniPlayerWidget />
      <AlertDialog
        open={pendingDeleteFormat !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteFormat(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{removal?.title}</AlertDialogTitle>
            <AlertDialogDescription>{removal?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            {/* The action's own colour would win over the button's. */}
            <AlertDialogAction asChild className="bg-destructive">
              <Button
                variant="destructive"
                accessibilityLabel={removal?.title}
                onPress={() => {
                  if (!pendingDeleteFormat) return
                  const takesBook = removalTakesBook(book, pendingDeleteFormat)
                  // The page of a book that goes closes first. Otherwise it stays.
                  if (takesBook) {
                    if (router.canGoBack()) {
                      router.back()
                    } else {
                      router.replace("/")
                    }
                  }
                  deleteBook({
                    bookUuid: book.uuid,
                    format: pendingDeleteFormat,
                    deleteRecord: takesBook,
                  }).then(() => {
                    refetch()
                  })
                  setPendingDeleteFormat(null)
                }}
              >
                <Text>{removal?.action}</Text>
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  )
}
