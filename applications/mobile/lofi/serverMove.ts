// LOFI-FORK: follows a book server that has moved to another address (see FORK.md).
//
// The old address then answers everything with a pointer to the new one. iOS goes there by itself,
// but the login stays behind, and what the phone sends arrives as a question without its content.
// So covers, new books, places and statuses all failed, for weeks, and the app said nothing.
import { type FetchBaseQueryMeta } from "@reduxjs/toolkit/query"
import * as SecureStore from "expo-secure-store"

import { db } from "@/database/db"
import { type Server, updateServer } from "@/database/servers"
import { describeError } from "@/describeError"
import { logger } from "@/logger"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { type UUID } from "@/uuid"

type Known = Pick<Server, "uuid" | "baseUrl" | "username">

/** How long a new address that does not know the login is left alone. */
const REST_MS = 60 * 1000
/** How long signing in waits to hear where the server is. */
const WAIT_MS = 5 * 1000

const origin = (address: string) => new URL(address).origin

/**
 * Where a server has moved to, when it was asked at `asked` and the answer came from `answered`.
 * Null when it answered itself or another page did, like the sign-in page of a hotel's Wi-Fi, and
 * for a place without encryption when the server had it.
 */
export function movedTo(asked: string, answered: string): string | null {
  if (!answered) return null
  const from = new URL(asked)
  const to = new URL(answered)
  if (to.origin === from.origin) return null
  if (to.pathname !== from.pathname || to.search !== from.search) return null
  if (from.protocol === "https:" && to.protocol !== "https:") return null
  return `${to.origin}/`
}

/** The phone's server at `address`, however its end was typed. */
export async function serverAt(address: string) {
  const servers = await db
    .selectFrom("server")
    .select(["uuid", "baseUrl"])
    .execute()
  return servers.find(({ baseUrl }) => origin(baseUrl) === origin(address))
}

/** The reader's server that has moved to `address`, which the phone can't follow without a login. */
export async function serverMovedTo(address: string, username: string) {
  const servers = await db
    .selectFrom("server")
    .select(["uuid", "baseUrl"])
    .where("username", "=", username)
    .execute()
  for (const server of servers) {
    const now = await newestAddress(server.baseUrl)
    if (origin(now) === origin(address)) return server
  }
  return undefined
}

/**
 * Whether the server's old address names the new one itself. iOS also follows it over other places,
 * and on a way without encryption a stranger could name his own, which would get the login.
 */
async function namesItself(address: string, { baseUrl }: Known) {
  const asked = new URL("/api/v2/user", baseUrl).toString()
  const { headers } = await fetch(asked, {
    credentials: "omit",
    redirect: "manual",
  })
  const next = headers.get("Location")
  return !!next && movedTo(asked, new URL(next, asked).toString()) === address
}

/** Whether the phone's login for `server` is the same reader's at `address`. */
async function knowsLogin(address: string, server: Known) {
  const login = await SecureStore.getItemAsync(`server.${server.uuid}.token`)
  if (!login) return false
  const response = await fetch(new URL("/api/v2/user", address), {
    headers: { Authorization: `Bearer ${login}` },
    credentials: "omit",
  })
  if (!response.ok) return false
  const { username } = (await response.json()) as { username?: string | null }
  return username === server.username
}

/** The address the server is asked at from now on, or null when it stays where it was. */
async function takeOver(
  server: Known,
  address: string,
  dispatch: AppDispatch,
): Promise<string | null> {
  try {
    const there = await serverAt(address)
    // Another question was answered from there before this one, or another server lives there.
    if (there) return there.uuid === server.uuid ? there.baseUrl : null
    if (!(await namesItself(address, server))) return null
    if (!(await knowsLogin(address, server))) return null
    await updateServer(server.uuid, { baseUrl: address })
    dispatch(localApi.util.invalidateTags(["Servers"]))
    return address
  } catch (error) {
    logger.error(
      `Failed to follow a server that moved: ${describeError(error)}`,
    )
    return null
  }
}

const checks = new Map<UUID, Promise<string | null>>()
const refusedAt = new Map<UUID, number>()

/**
 * The new address of a server whose answer came from another place, once that place has shown that
 * it knows the phone's login. The old address has had the login with every question and says itself
 * where it belongs now, so the listener isn't asked. Null when there is nothing to follow.
 */
export async function followServer(
  server: Known,
  answer: FetchBaseQueryMeta | undefined,
  dispatch: AppDispatch,
): Promise<string | null> {
  const address =
    answer?.response && movedTo(answer.request.url, answer.response.url)
  if (!address) return null
  const rested = Date.now() - (refusedAt.get(server.uuid) ?? -REST_MS)
  if (rested >= 0 && rested < REST_MS) return null

  let check = checks.get(server.uuid)
  if (!check) {
    check = takeOver(server, address, dispatch).finally(() => {
      checks.delete(server.uuid)
    })
    checks.set(server.uuid, check)
  }
  const followed = await check
  if (!followed) refusedAt.set(server.uuid, Date.now())
  return followed
}

/**
 * The address to sign in at: the one that `address` points to, or itself when nobody answers in
 * time. What the sign-in sends would get lost on the way.
 */
export async function newestAddress(address: string): Promise<string> {
  const asked = new URL("/api/v2/user", address).toString()
  const waiting = new AbortController()
  const timer = setTimeout(() => {
    waiting.abort()
  }, WAIT_MS)
  try {
    const { url } = await fetch(asked, {
      credentials: "omit",
      signal: waiting.signal,
    })
    return movedTo(asked, url) ?? address
  } catch {
    return address
  } finally {
    clearTimeout(timer)
  }
}
