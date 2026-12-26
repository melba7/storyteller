// LOFI-FORK: the day's log as entries one can read (see FORK.md).

export type LogEntry = {
  /** Its place in the file, which stays when newer ones come. */
  key: number
  /** "7:12:40 AM", as the log has it. */
  time: string | null
  /** "Error" or "Warning". */
  level: string | null
  /** What went wrong, in one sentence. */
  words: string
  /** All else that was noted down for it: an object, a stack, the reason. Null when there is nothing. */
  detail: string | null
}

type Note = Pick<LogEntry, "time" | "level"> & {
  lines: string[]
  /** Two notes made this one: what failed, and the error itself. */
  both?: true
}

/** "7:12:40 AM | ERROR : words", as react-native-logs writes it. */
const START = /^(\d[^|]*?) \| (?:[^|]+ \| )?([A-Z]+) : (.*)$/

/** No sentence: a part of an object, a line of a stack, a question to the database. */
const RAW =
  /^\s*(?:[\]{}"]|\[(?:\[|$)|at |(?:select|insert|update|delete|create|alter|drop|with) .*\b(?:from|into|set|table|index|as)\b)/

const LEVELS: Record<string, string> = { WARN: "Warning" }
const levelWord = (level: string) =>
  LEVELS[level] ?? level.charAt(0) + level.slice(1).toLowerCase()

/**
 * The entries of a log file, the newest first. A line without a time belongs to the entry before
 * it, because an error can have many lines. The app mostly notes an error down twice, what failed
 * and then why: two in the same second are one entry.
 */
export function logEntries(text: string): LogEntry[] {
  const notes: Note[] = []
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue
    const [, time, level, words] = START.exec(line.trimEnd() + " ") ?? []
    const last = notes.at(-1)
    if (time !== undefined && level !== undefined && words !== undefined) {
      const lines = words.trim() === "" ? [] : [words.trim()]
      const again =
        last?.time === time && last.level === "Error" && level === "ERROR"
      if (again && !last.both) {
        last.lines.push(...lines)
        last.both = true
      } else notes.push({ time, level: levelWord(level), lines })
    } else if (last) last.lines.push(line.trimEnd())
    else notes.push({ time: null, level: null, lines: [line.trimEnd()] })
  }
  return notes.map(told).reverse()
}

/** The first line that reads as a sentence, and the others without it. */
function told({ time, level, lines }: Note, key: number): LogEntry {
  const words = lines.find((line) => !RAW.test(line))
  const others = lines.filter((line) => line !== words)
  return {
    key,
    time,
    level,
    words: words ?? "An error without words.",
    detail: others.join("\n") || null,
  }
}
