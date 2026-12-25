// LOFI-FORK: what the reader's "…" menu offers (see docs/POLISH-DESIGN.md, FORK.md). Pure, so it is
// tested without a phone.
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

import { type SleepChoice } from "../sleepChoices"

/** What the line at the bottom tells: pages or listening time, of the chapter or of the book. */
export type Told = { mode: "text" | "audio"; scope: "chapter" | "book" }

export interface ReaderNow {
  /** The book is read aloud. Without a voice there is no speed, no sleep timer and no sentence. */
  voice: boolean
  /** One sentence back and on, where the line at the bottom has no room for them. */
  sentences: boolean
  speed: string
  /** How long the sleep timer still has, or null when it is off. */
  sleep: string | null
  sleepChoices: SleepChoice[]
  /** Whether the atmosphere sounds are on, or null for a book without them. */
  sounds: boolean | null
  scrolls: boolean
  told: Told
}

const TOLD: readonly (Told & { title: string; voice?: true })[] = [
  { mode: "text", scope: "chapter", title: "Page in the Chapter" },
  { mode: "text", scope: "book", title: "Page in the Book" },
  { mode: "audio", scope: "chapter", title: "Time Left in the Track", voice: true },
  { mode: "audio", scope: "book", title: "Time Left in the Book", voice: true },
]

const section = (id: string, entries: TapMenuEntry[]): TapMenuEntry => ({
  id,
  title: "",
  drawn: "section",
  entries,
})

/** The groups of the menu, from top to bottom. */
export function moreEntries(now: ReaderNow): TapMenuEntry[] {
  const { voice, told } = now
  const listening: TapMenuEntry[] = voice
    ? [
        {
          id: "speed",
          title: `Speed: ${now.speed}`,
          icon: "gauge.with.dots.needle.67percent",
        },
        {
          id: "sleep",
          title: now.sleep ? `Sleep Timer: ${now.sleep}` : "Sleep Timer",
          icon: "moon.zzz",
          entries: now.sleepChoices.map(({ id, title }) => ({
            id: `sleep ${id}`,
            title,
          })),
        },
        ...(now.sounds === null
          ? []
          : [
              {
                id: "sounds",
                title: `Sounds: ${now.sounds ? "On" : "Off"}`,
                icon: "waveform",
              },
            ]),
      ]
    : []
  return [
    ...(voice && now.sentences
      ? [
          {
            id: "sentences",
            title: "",
            drawn: "row" as const,
            entries: [
              { id: "back", title: "Previous Sentence", icon: "backward.fill" },
              { id: "on", title: "Next Sentence", icon: "forward.fill" },
            ],
          },
        ]
      : []),
    ...(listening.length > 0 ? [section("listening", listening)] : []),
    section("layout", [
      { id: "pages", title: "Pages", icon: "book.pages", on: !now.scrolls },
      { id: "scroll", title: "Scrolling", icon: "scroll", on: now.scrolls },
    ]),
    section("book", [
      { id: "search", title: "Search in Book", icon: "magnifyingglass" },
      { id: "details", title: "Book Details", icon: "info.circle" },
      {
        id: "told",
        title: "Shown at the Bottom",
        icon: "text.below.photo",
        entries: TOLD.filter((choice) => voice || !choice.voice).map(
          ({ mode, scope, title }) => ({
            id: `told ${mode} ${scope}`,
            title,
            on: mode === told.mode && scope === told.scope,
          }),
        ),
      },
    ]),
  ]
}

/** What an entry of `told` stands for, or null for another entry. */
export function toldBy(id: string): Told | null {
  const found = TOLD.find(({ mode, scope }) => id === `told ${mode} ${scope}`)
  return found ? { mode: found.mode, scope: found.scope } : null
}
