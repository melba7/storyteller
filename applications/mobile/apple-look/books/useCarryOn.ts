// LOFI-FORK: goes on with a book, by ear or by eye (see FORK.md).
import { useRouter } from "expo-router"

import { type BookWithRelations } from "@/database/books"
import { continueListening } from "@/lofi/continueListening"
import { pushOnce } from "@/modules/podcasts/routes"

import { type Way } from "./carryOn"

/**
 * Plays the book from its place in its player, or opens its text there. A book that plays already
 * goes on playing, without the jump back that a second Play makes.
 */
export function useCarryOn() {
  const router = useRouter()
  return (
    { uuid }: Pick<BookWithRelations, "uuid">,
    { way, format }: Way,
  ) => {
    if (way === "listen" && format !== "ebook") {
      continueListening({ book: uuid, format })
      return
    }
    pushOnce(router, { pathname: "/read/[uuid]", params: { uuid, format } })
  }
}
