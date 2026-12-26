// LOFI-FORK: tests for a book that would not open while the reader is there (see FORK.md).
import { expect, it, vi } from "vitest"

import { type UUID } from "@/uuid"

const phone = vi.hoisted(() => ({ alerts: 0, closePage() {} }))
// A page is a hook that runs once, and is closed by hand.
vi.mock("react", () => ({
  useEffect: (effect: () => () => void) => {
    phone.closePage = effect()
  },
}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("expo-router", () => ({ router: {} }))
vi.mock("react-native", () => ({ Alert: { alert: () => phone.alerts++ } }))
vi.mock("@/modules/readium", () => ({ Storyteller: {} }))
vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: { actions: { miniPlayerWidgetSwiped: () => ({}) } },
}))

import { endLoadingOnFailure } from "./bookOpenFailure"
import { useReaderPage } from "./readerPage"

/** Opens a book whose files are gone, as the store does. */
const openGone = () =>
  endLoadingOnFailure(() => Promise.reject(new Error("Gone")))(
    { payload: { bookUuid: "lamp" as UUID, format: "readaloud" } },
    {
      signal: new AbortController().signal,
      dispatch: () => {},
      getState: () => ({ bookshelf: { isAudioLoading: true } }),
    },
  ).catch(() => {})

it("a book that would not open is no message over the reader, whose page says it", async () => {
  useReaderPage()
  await openGone()
  expect(phone.alerts).toBe(0)
  phone.closePage()
  await openGone()
  expect(phone.alerts).toBe(1)
})
