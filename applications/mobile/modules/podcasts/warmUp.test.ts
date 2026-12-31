// LOFI-FORK: what Podcasts reads while the app starts (warmUp.ts, see FORK.md).
import type { DatabaseSync } from "node:sqlite"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { deletePlaylist, listPlaylists, smartCounts } from "./dbPlaylists"
import { STAR_ORDER_SQL } from "./episodeSql"
import { UP_NEXT_CANDIDATES_SQL } from "./homeSql"
import { firstState, forgetReads, smartCountsKey } from "./libraryQuery"
import { LATEST_SQL } from "./roomsSql"
import { addEpisode, addShow } from "./testDatabase"
import { warmUp } from "./warmUp"

// Before anything of the app: it stands in for the phone's own files.
const { asked, openLibrary } = await vi.hoisted(() => import("./testLibrary"))

vi.mock("./chartWarm", () => ({ warmCharts: () => Promise.resolve() }))

describe("warmUp", () => {
  let db: DatabaseSync

  beforeEach(() => {
    forgetReads()
    db = openLibrary()
    addShow(db)
    addEpisode(db, { id: "new", published_at: Date.now() - 1000 })
    addEpisode(db, { id: "begun", position_seconds: 60 })
    addEpisode(db, { id: "saved", starred_at: 5 })
  })

  /** What the Library's rows of smart playlists begin with. */
  const libraryCounts = async () => {
    const smart = (await listPlaylists()).filter(({ kind }) => kind === "smart")
    const kept = firstState<Awaited<ReturnType<typeof smartCounts>>>(
      smartCountsKey(smart),
    )
    return { smart, kept }
  }

  it("has the counts that the Library's rows ask for", async () => {
    await warmUp()
    await vi.waitFor(async () => {
      const { smart, kept } = await libraryCounts()
      expect(smart).toHaveLength(3)
      expect(kept.data).toEqual(await smartCounts(smart))
      expect(kept.data).toEqual([1, 1, 1])
    })
  })

  // One playlist's answer was kept under the key of all of them. With one left the two keys were the
  // same and the answers were not, and the app could not be opened any more.
  it("has them for the only smart playlist, too", async () => {
    const [first, ...others] = (await listPlaylists()).reverse()
    for (const { id } of others) await deletePlaylist(id)
    await warmUp()
    await vi.waitFor(async () => {
      const { smart, kept } = await libraryCounts()
      expect(smart.map(({ id }) => id)).toEqual([first?.id])
      expect(kept.data).toEqual([1])
    })
  })

  it("reads what is seen first before what looks at every episode", async () => {
    await warmUp()
    const at = (sql: string) => asked.indexOf(sql)
    expect(at(LATEST_SQL)).toBeGreaterThan(0)
    for (const late of [UP_NEXT_CANDIDATES_SQL, STAR_ORDER_SQL])
      expect(at(late)).toBeGreaterThan(at(LATEST_SQL))
  })
})
