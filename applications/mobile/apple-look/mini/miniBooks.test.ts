// LOFI-FORK: the books that the tab bar's one mini player may show (see FORK.md).
import { configureStore } from "@reduxjs/toolkit"
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { bookLook, keepReading, readBook } from "./miniBooks"

const LAMP = "11111111-1111-4111-8111-111111111111"
const TIDE = "22222222-2222-4222-8222-222222222222"

type Row = { uuid: string } | null

const phone = vi.hoisted(() => ({
  books: new Map<string, { uuid: string }>(),
  reads: [] as string[],
}))

// The app's own library query, with a map in the place of the database.
vi.mock("@/store/localApi", () => ({
  localApi: createApi({
    baseQuery: fakeBaseQuery(),
    tagTypes: ["Books"],
    endpoints: (build) => ({
      getBook: build.query<Row, { uuid: string }>({
        queryFn: ({ uuid }) => {
          phone.reads.push(uuid)
          return { data: phone.books.get(uuid) ?? null }
        },
        providesTags: (row) => (row ? [{ type: "Books", id: row.uuid }] : []),
      }),
    }),
  }),
}))
vi.mock("@/store/store", async () => {
  const { localApi } = await import("@/store/localApi")
  return {
    store: configureStore({
      reducer: { [localApi.reducerPath]: localApi.reducer },
      middleware: (standard) => standard().concat(localApi.middleware),
    }),
  }
})

const { localApi } = await import("@/store/localApi")
const { store } = await import("@/store/store")

/** The book was removed from the phone, or came to it. */
function changed(uuid: string) {
  store.dispatch(
    localApi.util.invalidateTags([{ type: "Books", id: uuid as never }]),
  )
}

beforeEach(() => {
  keepReading([])
  phone.books = new Map([LAMP, TIDE].map((uuid) => [uuid, { uuid }]))
  phone.reads = []
  store.dispatch(localApi.util.resetApiState())
})

describe("the books of the mini player", () => {
  it("waits for the store, then the book is there", async () => {
    keepReading([LAMP])
    expect(bookLook(LAMP)).toBe("waits")
    await vi.waitFor(() => expect(bookLook(LAMP)).toBe("there"))
  })

  it("has a book at once that was read for the first picture", async () => {
    await expect(readBook(LAMP)).resolves.toEqual({ uuid: LAMP })
    keepReading([LAMP])
    expect(bookLook(LAMP)).toBe("there")
    expect(phone.reads).toEqual([LAMP])
  })

  it("reads each book once, also when it is asked at every change of the store", async () => {
    const stop = store.subscribe(() => keepReading([LAMP, TIDE]))
    keepReading([LAMP, TIDE])
    await vi.waitFor(() => expect(bookLook(TIDE)).toBe("there"))
    keepReading([LAMP, TIDE])
    stop()
    expect(phone.reads).toEqual([LAMP, TIDE])
  })

  it("knows at once that a book was removed", async () => {
    keepReading([LAMP])
    await vi.waitFor(() => expect(bookLook(LAMP)).toBe("there"))
    phone.books.delete(LAMP)
    changed(LAMP)
    await vi.waitFor(() => expect(bookLook(LAMP)).toBe("gone"))
  })

  it("lets go of a book that is not there, and has it again when it was opened", async () => {
    phone.books.delete(LAMP)
    keepReading([LAMP])
    await vi.waitFor(() => expect(bookLook(LAMP)).toBe("gone"))
    keepReading([LAMP])
    keepReading([LAMP])
    expect(phone.reads).toEqual([LAMP])

    phone.books.set(LAMP, { uuid: LAMP })
    const opening = localApi.endpoints.getBook.initiate(
      { uuid: LAMP as never },
      { subscribe: false, forceRefetch: true },
    )
    await store.dispatch(opening)
    expect(bookLook(LAMP)).toBe("there")
    keepReading([LAMP])
    phone.books.delete(LAMP)
    changed(LAMP)
    await vi.waitFor(() => expect(bookLook(LAMP)).toBe("gone"))
  })

  it("says nothing of a book that nobody asked for", () => {
    expect(bookLook(TIDE)).toBe("waits")
  })
})
