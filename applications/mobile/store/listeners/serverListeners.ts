import * as SecureStore from "expo-secure-store"

import { getBookCoverShas, updateBook } from "@/database/books"
import { keepCover } from "@/lofi/keptBooks"
import { localApi } from "@/store/localApi"
import {
  getLocalAudioBookCoverUrl,
  getLocalBookCoverUrl,
} from "@/store/persistence/files"
import { getCoverUrl } from "@/store/serverApi"

import { startAppListening } from "./listenerMiddleware"

startAppListening({
  matcher: localApi.endpoints.deleteServer.matchFulfilled,
  effect: async (action) => {
    const { uuid: serverUuid } = action.meta.arg.originalArgs
    const { server, downloadedBooks } = action.payload

    await SecureStore.deleteItemAsync(`server.${serverUuid}.token`)

    const shasByUuid = await getBookCoverShas(downloadedBooks)

    for (const uuid of downloadedBooks) {
      const shas = shasByUuid[uuid]
      if (!shas) continue

      const ebookCoverUrl = getCoverUrl(server.baseUrl, shas, "text")
      const audiobookCoverUrl = getCoverUrl(server.baseUrl, shas, "audio")

      // LOFI-FORK: the covers stayed in the image cache, and went missing with it
      await updateBook(uuid, {
        ebookCoverUrl: await keepCover(
          ebookCoverUrl,
          getLocalBookCoverUrl(uuid),
        ),
        audiobookCoverUrl: await keepCover(
          audiobookCoverUrl,
          getLocalAudioBookCoverUrl(uuid),
        ),
      })
    }
  },
})
