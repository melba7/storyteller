// LOFI-FORK: the Books player takes its cover's colour (see FORK.md).
import { Image } from "expo-image"

import { Podcasts } from "@/modules/podcasts/index"

/**
 * The main colour of a book's cover as "#rrggbb", or null when it can't be read. A server shows
 * its covers only to a signed-in listener, so they are read from the pictures kept on the phone.
 */
export async function coverColor(
  coverUrl: string,
  accessToken: string | null | undefined,
): Promise<string | null> {
  if (!Podcasts) return null
  if (coverUrl.startsWith("file:")) return Podcasts.artworkColor(coverUrl)
  if (!accessToken) return null
  await Image.prefetch(coverUrl, {
    cachePolicy: "disk",
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const path = await Image.getCachePathAsync(coverUrl)
  if (!path) return null
  return Podcasts.artworkColor(new URL(path, "file://").toString())
}
