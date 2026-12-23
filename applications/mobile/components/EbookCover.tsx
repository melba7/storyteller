import { skipToken } from "@reduxjs/toolkit/query"
import { documentDirectory } from "expo-file-system/legacy"
import { type ImageStyle } from "expo-image"
import { BookOpen } from "lucide-react-native"
import { type StyleProp } from "react-native"

import { CoverImage, NoCover } from "@/apple-look/CoverImage"
import { type BookWithRelations } from "@/database/books"
import {
  useGetServerAccessTokenQuery,
  useGetServerQuery,
} from "@/store/localApi"
import { getCoverUrl } from "@/store/serverApi"

interface Props {
  book: BookWithRelations
  style?: StyleProp<ImageStyle>
}

export function EbookCover({ book, style }: Props) {
  const { data: server } = useGetServerQuery(
    book?.serverUuid ? { uuid: book.serverUuid } : skipToken,
  )
  const { data: accessToken } = useGetServerAccessTokenQuery(
    book?.serverUuid
      ? {
          serverUuid: book.serverUuid,
        }
      : skipToken,
  )

  const ebookCoverUrl = book?.ebookCoverUrl
    ? new URL(book.ebookCoverUrl, documentDirectory!).toString()
    : server && book
      ? getCoverUrl(server.baseUrl, book, "text")
      : null

  if (!ebookCoverUrl)
    return book?.serverUuid ? null : <NoCover icon={BookOpen} />

  // A server's cover needs the token: asked for before it is read, it fails once.
  if (!book.ebookCoverUrl && accessToken === undefined) return null

  return (
    <CoverImage
      icon={BookOpen}
      style={[
        {
          flex: 1,
          height: "100%",
          width: "100%",
        },
        style,
      ]}
      alt=""
      aria-hidden
      source={{
        uri: ebookCoverUrl,
        headers: { Authorization: `Bearer ${accessToken}` },
      }}
    />
  )
}
