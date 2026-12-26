// LOFI-FORK: the Books player takes its cover's colour (see FORK.md).
import { Image } from "expo-image"

import { Podcasts } from "@/modules/podcasts/index"

/** A picture as a file, when it is one or when the phone keeps it already. */
export async function pictureOnPhone(address: string): Promise<string | null> {
  if (address.startsWith("file:")) return address
  const path = await Image.getCachePathAsync(address)
  return path ? new URL(path, "file://").toString() : null
}

/**
 * A book's cover as a file on the phone, or null when there is none. A server shows its covers only
 * to a signed-in listener, so its picture is fetched with the login and read from the ones that
 * the phone keeps.
 */
export async function keptCover(
  coverUrl: string,
  accessToken: string | null | undefined,
): Promise<string | null> {
  if (coverUrl.startsWith("file:")) return coverUrl
  if (!accessToken) return null
  await Image.prefetch(coverUrl, {
    cachePolicy: "disk",
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  return pictureOnPhone(coverUrl)
}

/** The average colour of a book's cover as "#rrggbb", or null when it can't be read. */
export async function coverColor(
  coverUrl: string,
  accessToken: string | null | undefined,
): Promise<string | null> {
  if (!Podcasts) return null
  const file = await keptCover(coverUrl, accessToken)
  return file ? Podcasts.artworkColor(file) : null
}
