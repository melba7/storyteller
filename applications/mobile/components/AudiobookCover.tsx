import { skipToken } from "@reduxjs/toolkit/query"
import { documentDirectory } from "expo-file-system/legacy"
import { type ImageStyle } from "expo-image"
import { Headphones } from "lucide-react-native"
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

export function AudiobookCover({ book, style }: Props) {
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

  const audiobookCoverUrl = book?.audiobookCoverUrl
    ? new URL(book.audiobookCoverUrl, documentDirectory!).toString()
    : server && book
      ? getCoverUrl(server.baseUrl, book, "audio")
      : null

  if (!audiobookCoverUrl)
    return book?.serverUuid ? null : <NoCover icon={Headphones} />

  // A server's cover needs the token: asked for before it is read, it fails once.
  if (!book.audiobookCoverUrl && accessToken === undefined) return null

  return (
    <CoverImage
      icon={Headphones}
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
        uri: audiobookCoverUrl,
        headers: { Authorization: `Bearer ${accessToken}` },
      }}
    />
  )
}
