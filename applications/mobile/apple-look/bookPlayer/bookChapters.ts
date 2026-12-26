// LOFI-FORK: the chapters of the book that plays, as the Books player shows them (see FORK.md).
//
// A book's list of contents names a file and a second in it for each chapter. A chapter may run
// over several files, and one file may hold many chapters.
import {
  type ReadiumLink,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"

export type BookChapter = {
  title: string | undefined
  /** The file it starts in, and that file's place in the book. */
  relativeUri: string
  file: number
  /** How far into that file it starts, in seconds. */
  start: number
  /** How long it is in seconds, or null when its end is where it starts. */
  length: number | null
}

/** Where the audio is: the file that plays and the seconds in it. */
export type AudioPlace = { file: number; position: number }

/** From here on in a chapter, "back" returns to its own start and not to the one before. */
const RESTART_AFTER_SECONDS = 3

type Contents = {
  /** The book's list of contents, or nothing when it has none. */
  toc: readonly ReadiumLink[] | undefined
  /** The files in the order they are heard, as the list of contents names them. */
  readingOrder: readonly { href: string }[] | undefined
  tracks: readonly Pick<
    StorytellerTrack,
    "relativeUri" | "title" | "duration"
  >[]
}

/** The entries of a list of contents as they stand under each other, with their parts. */
export function inOrder(links: readonly ReadiumLink[] = []): ReadiumLink[] {
  return links.flatMap((link) => [link, ...inOrder(link.children)])
}

/** Every chapter with its place and length. Those of a part ("Part One") follow the part. */
export function bookChapters({
  toc,
  readingOrder,
  tracks,
}: Contents): BookChapter[] {
  const links: { href: string; title?: string | undefined }[] = toc
    ? inOrder(toc)
    : tracks.map(({ relativeUri, title }) => ({ href: relativeUri, title }))
  const files = new Map(
    (readingOrder ?? tracks.map(({ relativeUri: href }) => ({ href }))).map(
      ({ href }, index) => [href, index],
    ),
  )
  const starts = fileStarts(tracks)

  const chapters = links.flatMap((link) => {
    const [relativeUri = "", fragment] = link.href.split("#t=")
    const file = files.get(relativeUri)
    if (file === undefined) return []
    const start = parseFloat(fragment ?? "0") || 0
    return [{ title: link.title, relativeUri, file, start }]
  })
  return chapters.map((chapter, index) => {
    const after = chapters[index + 1]
    const from = secondsFromStart(starts, chapter)
    const to = after ? secondsFromStart(starts, after) : starts.at(-1)!
    return { ...chapter, length: to > from ? to - from : null }
  })
}

/** Whether there are chapters to choose from. A book says so before its audio is loaded. */
export function hasChapters(
  contents: Partial<Omit<Contents, "tracks">> | null | undefined,
) {
  const { toc, readingOrder = [] } = contents ?? {}
  // Without a list of contents every file is a chapter.
  const tracks = readingOrder.map(({ href }) => ({
    relativeUri: href,
    title: "",
    duration: 0,
  }))
  return bookChapters({ toc, readingOrder, tracks }).length > 1
}

/** Where each file starts in the whole book, and at last where the book ends. */
export function fileStarts(tracks: readonly { duration: number }[]): number[] {
  const starts = [0]
  for (const { duration } of tracks) starts.push(starts.at(-1)! + duration)
  return starts
}

function secondsFromStart(
  starts: readonly number[],
  { file, start }: { file: number; start: number },
) {
  return (starts[file] ?? starts.at(-1) ?? 0) + start
}

/**
 * The chapter that plays, or -1. `early` counts a chapter as begun a little before its start, as
 * upstream's list of contents does.
 */
export function chapterAt(
  chapters: readonly BookChapter[],
  { file, position }: AudioPlace,
  early: number,
): number {
  return chapters.findLastIndex(
    (chapter) =>
      chapter.file < file ||
      (chapter.file === file && chapter.start <= position + early),
  )
}

/** Where "previous chapter" goes, or null when the place in the contents is not known. */
export function chapterBefore(
  chapters: readonly BookChapter[],
  index: number,
  { file, position }: AudioPlace,
): BookChapter | null {
  const present = chapters[index]
  if (!present) return null
  if (present.file < file || position - present.start > RESTART_AFTER_SECONDS)
    return present
  // A part and its first chapter start at the same second: that is not a step back.
  const before = chapters.findLast(
    (chapter) =>
      chapter.file < present.file ||
      (chapter.file === present.file && chapter.start < present.start),
  )
  return before ?? present
}

/** Where "next chapter" goes, or null in the last one. */
export function chapterAfter(
  chapters: readonly BookChapter[],
  index: number,
): BookChapter | null {
  return index < 0 ? null : (chapters[index + 1] ?? null)
}

/** The chapters that begin inside this file, in seconds, for the marks on the track. */
export function chapterMarks(
  chapters: readonly BookChapter[],
  file: number,
): number[] {
  const starts = chapters
    .filter((chapter) => chapter.file === file && chapter.start > 0)
    .map(({ start }) => start)
  return [...new Set(starts)]
}

/** "Chapter 12 of 30", or null unless the place and the count are both known. */
export function chapterCount(index: number, total: number): string | null {
  if (index < 0 || index >= total) return null
  return `Chapter ${index + 1} of ${total}`
}
