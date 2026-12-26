// LOFI-FORK: the mini player after the files of the book that played were removed (see FORK.md).
//
// The book itself stays in the library: it came from a server. Everything here is the app's own but
// the database, the voice and Podcasts.
import { configureStore } from "@reduxjs/toolkit"
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query"
import { expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

const LAMP = "11111111-1111-4111-8111-111111111111" as UUID

type Files = { downloadStatus: "DOWNLOADED" | "NONE" }
type Format = "readaloud" | "audiobook"
interface Row {
  uuid: string
  readaloud: Files
  audiobook: Files
}

const phone = vi.hoisted(() => ({ rows: new Map<string, unknown>() }))

vi.mock("react", () => ({
  useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}))
vi.mock("@/logger", () => ({ logger: { error: vi.fn(), debug: vi.fn() } }))
vi.mock("@/lofi/playOnceOpen", () => ({
  playOnceOpen: vi.fn(),
  skipOnceOpen: vi.fn(),
}))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { widgetLinks: () => Promise.resolve([]) },
}))
vi.mock("@/modules/podcasts/playerInstance", () => ({
  useRestoreLastEpisode: () => {},
  player: {
    getView: () => ({ episode: { id: "e1" }, isPlaying: false }),
    subscribe: () => {},
  },
}))
// The app's own library, with a map in the place of the database.
vi.mock("@/store/localApi", () => ({
  localApi: createApi({
    baseQuery: fakeBaseQuery(),
    tagTypes: ["Books"],
    endpoints: (build) => ({
      getBook: build.query<unknown, { uuid: string }>({
        queryFn: ({ uuid }) => ({ data: phone.rows.get(uuid) ?? null }),
        providesTags: ["Books"],
      }),
      deleteBook: build.mutation<null, { bookUuid: string; format: Format }>({
        queryFn: ({ bookUuid, format }) => {
          const row = phone.rows.get(bookUuid) as Row
          const files: Files = { downloadStatus: "NONE" }
          phone.rows.set(bookUuid, { ...row, [format]: files })
          return { data: null }
        },
        invalidatesTags: ["Books"],
      }),
    }),
  }),
}))
vi.mock("@/store/store", async () => {
  const { localApi } = await import("@/store/localApi")
  const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
  return {
    store: configureStore({
      reducer: {
        [localApi.reducerPath]: localApi.reducer,
        bookshelf: bookshelfSlice.reducer,
      },
      middleware: (standard) => standard().concat(localApi.middleware),
    }),
  }
})

const { localApi } = await import("@/store/localApi")
const { store } = await import("@/store/store")
const { bookshelfSlice } = await import("@/store/slices/bookshelfSlice")
const { useMiniNow } = await import("./playedLast")

const files = (here: boolean): Files => ({
  downloadStatus: here ? "DOWNLOADED" : "NONE",
})

/** The book plays, the way it does after a tap on Resume. */
async function plays(format: Format, here: Record<Format, boolean>) {
  phone.rows.set(LAMP, {
    uuid: LAMP,
    readaloud: files(here.readaloud),
    audiobook: files(here.audiobook),
  })
  const { bookOpened, isPlayingChanged } = bookshelfSlice.actions
  store.dispatch(bookOpened({ bookUuid: LAMP, format }))
  store.dispatch(isPlayingChanged({ isPlaying: true }))
  await vi.waitFor(() =>
    expect(useMiniNow()).toEqual({
      kind: "book",
      uuid: LAMP,
      format,
      open: true,
    }),
  )
}

const remove = (format: Format) =>
  store.dispatch(
    localApi.endpoints.deleteBook.initiate({ bookUuid: LAMP, format }),
  )

it("lets go of the book when its download is removed", async () => {
  await plays("readaloud", { readaloud: true, audiobook: false })
  await remove("readaloud")
  await vi.waitFor(() => expect(useMiniNow()).toEqual({ kind: "episode" }))
})

it("goes on with the files that are left", async () => {
  await plays("audiobook", { readaloud: true, audiobook: true })
  await remove("audiobook")
  await vi.waitFor(() =>
    expect(useMiniNow()).toMatchObject({ uuid: LAMP, format: "readaloud" }),
  )
})
