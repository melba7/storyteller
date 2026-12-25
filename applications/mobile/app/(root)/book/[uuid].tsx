import { useLocalSearchParams } from "expo-router"

import { BookPage } from "@/apple-look/books/BookPage"
import type { UUID } from "@/uuid"

export default function BookDetailsScreen() {
  const { uuid } = useLocalSearchParams() as { uuid: UUID }
  return <BookPage key={uuid} uuid={uuid} />
}
