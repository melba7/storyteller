// LOFI-FORK: "Previously", what happened in a book up to the listener's place (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { useEffect, useState } from "react"
import { View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useReaderFormSheetScrollPaddingBottom } from "@/components/toolbarItems/readerFormSheetLayout"
import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { useGetBookQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

import { type Recap, tellRecap } from "./tellRecap"

type Format = "readaloud" | "ebook"

/** The recap in the contents sheet. */
export function BookRecap({
  bookUuid,
  format,
}: {
  bookUuid: UUID | undefined
  format: Format
}) {
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  return book ? <Told book={book} format={format} /> : null
}

function Told({ book, format }: { book: BookWithRelations; format: Format }) {
  const paddingBottom = useReaderFormSheetScrollPaddingBottom()
  // The place when the sheet was opened: the book may play on while the recap is told.
  const [{ uuid, pages, locator }] = useState(() => {
    const manifest =
      format === "readaloud"
        ? book.readaloud?.epubManifest
        : book.ebook?.manifest
    return {
      uuid: book.uuid,
      pages: manifest?.readingOrder ?? [],
      locator: book.position?.locator,
    }
  })
  const [recap, setRecap] = useState<Recap | null>(null)
  const [sofar, setSofar] = useState<string[]>([])
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    let gone = false
    void tellRecap(uuid, format, pages, locator, (told) => {
      if (!gone) setSofar(told)
    }).then((told) => {
      if (!gone) setRecap(told)
    })
    return () => {
      gone = true
    }
  }, [uuid, format, pages, locator, turn])

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-4 px-4 pt-5"
      contentContainerStyle={{ paddingBottom }}
    >
      <Text accessibilityRole="header" className="text-[22px] font-bold">
        Previously
      </Text>
      {recap !== null && "why" in recap ? (
        <>
          <Text className="text-muted-foreground text-[17px]">{recap.why}</Text>
          {recap.again && (
            <Button
              variant="secondary"
              className="self-start"
              onPress={() => {
                setRecap(null)
                setSofar([])
                setTurn(turn + 1)
              }}
            >
              <Text>Try again</Text>
            </Button>
          )}
        </>
      ) : (
        <>
          {(recap?.told ?? sofar).map((paragraph, index) => (
            <Text key={index} selectable className="text-[17px] leading-6">
              {paragraph}
            </Text>
          ))}
          {recap === null ? (
            <View className="gap-3">
              <SkeletonGroup className="gap-2.5">
                <Skeleton width="100%" height={17} />
                <Skeleton width="92%" height={17} />
                <Skeleton width="65%" height={17} />
              </SkeletonGroup>
              <Text className="text-muted-foreground text-[15px]">
                Your iPhone is reading the pages before your place.
              </Text>
            </View>
          ) : (
            <Text className="text-muted-foreground text-[13px]">
              Told by your iPhone from the last quarter of an hour before your
              place, and nothing after it. It can get things wrong.
            </Text>
          )}
        </>
      )}
    </ScrollView>
  )
}
