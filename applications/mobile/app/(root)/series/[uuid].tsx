import { useLocalSearchParams } from "expo-router"
import { useMemo } from "react"

import { inSeriesOrder } from "@/apple-look/books/seriesOrder"
import { BookGrid } from "@/components/BookGrid"
import { type BookWithRelations } from "@/database/books"
import { useGetSeriesQuery, useListBooksQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

const EMPTY_BOOKS: BookWithRelations[] = []

export default function SeriesScreen() {
  const { uuid } = useLocalSearchParams() as { uuid: UUID }

  const { data: books = EMPTY_BOOKS } = useListBooksQuery()
  const { data: series, isLoading } = useGetSeriesQuery({ uuid })

  const booksBySeries = useMemo(
    () => (series ? inSeriesOrder(books, series.uuid) : []),
    [series, books],
  )

  return (
    <BookGrid
      title={series?.name ?? ""}
      books={booksBySeries}
      ready={!isLoading}
      about={{ group: "series", uuid }}
    />
  )
}
