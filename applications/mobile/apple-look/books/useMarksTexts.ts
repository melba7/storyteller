// LOFI-FORK: whether a book that is only a text has a mark under its cover (see FORK.md).
import { useListBooksQuery } from "@/store/localApi"

import { mostCanBeHeard } from "./tileWords"

/** A list asks once for all of its tiles, and is drawn again only when the answer changes. */
export function useMarksTexts(): boolean {
  const { marks } = useListBooksQuery(undefined, {
    selectFromResult: ({ data }) => ({
      marks: data !== undefined && mostCanBeHeard(data),
    }),
  })
  return marks
}
