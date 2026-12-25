// LOFI-FORK: the day's log as entries one can read (see FORK.md).

export type LogEntry = {
  /** Its place in the file, which stays when newer ones come. */
  key: number
  /** "7:12:40 AM", as the log has it. */
  time: string | null
  /** "Error" or "Warning". */
  level: string | null
  words: string
}

/** "7:12:40 AM | ERROR : words", as react-native-logs writes it. */
const START = /^(\d[^|]*?) \| (?:[^|]+ \| )?([A-Z]+) : (.*)$/

const LEVELS: Record<string, string> = { WARN: "Warning" }
const levelWord = (level: string) =>
  LEVELS[level] ?? level.charAt(0) + level.slice(1).toLowerCase()

/**
 * The entries of a log file, the newest first. A line without a time belongs to the entry before
 * it, because an error can have many lines.
 */
export function logEntries(text: string): LogEntry[] {
  const entries: LogEntry[] = []
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue
    const [, time, level, words] = START.exec(line) ?? []
    const last = entries.at(-1)
    if (time !== undefined && level !== undefined && words !== undefined)
      entries.push({
        key: entries.length,
        time,
        level: levelWord(level),
        words,
      })
    else if (last) last.words += `\n${line}`
    else entries.push({ key: 0, time: null, level: null, words: line })
  }
  return entries.reverse()
}
