// LOFI-FORK: tests of the podcasts section's GitHub backup rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  backupFileUrl,
  backupIsNewer,
  backupRepo,
  writtenAt,
} from "./githubBackup"

const file = (at: number) =>
  JSON.stringify({ version: 1, writtenAt: at, episodes: [] })

describe("the GitHub backup", () => {
  it("takes a repository as owner/name only", () => {
    expect(backupRepo(" melba7/storyteller-podcast-backup ")).toBe(
      "melba7/storyteller-podcast-backup",
    )
    expect(backupRepo("https://github.com/melba7/x")).toBeNull()
    expect(backupRepo("melba7")).toBeNull()
    expect(backupRepo("a/b/c")).toBeNull()
  })

  it("reads the phone's file through the contents API", () => {
    expect(backupFileUrl("o/r")).toBe(
      "https://api.github.com/repos/o/r/contents/phone/ahead-ads.json",
    )
  })

  it("reads writtenAt only from a version 1 file with episodes", () => {
    expect(writtenAt(file(5))).toBe(5)
    expect(writtenAt('{"version":2,"writtenAt":5,"episodes":[]}')).toBeNull()
    expect(writtenAt('{"version":1,"writtenAt":5}')).toBeNull()
    expect(writtenAt("not json")).toBeNull()
    expect(writtenAt(null)).toBeNull()
  })

  it("installs the backup's file only when it was written after the Mac's", () => {
    expect(backupIsNewer(file(10), file(20))).toBe(true)
    expect(backupIsNewer(file(20), file(10))).toBe(false)
    expect(backupIsNewer(file(20), file(20))).toBe(false)
    expect(backupIsNewer(null, file(1))).toBe(true)
    expect(backupIsNewer(file(1), null)).toBe(false)
    expect(backupIsNewer(file(1), "broken")).toBe(false)
  })
})
