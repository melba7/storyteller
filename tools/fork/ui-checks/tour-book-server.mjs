// Plays a book server for the picture tour, one that moves (see tour.sh and the flow books-server).
// It answers what the app asks a Storyteller server for, with three made-up books, and writes down
// every question and whether the login came with it.
//
//   node tour-book-server.mjs OLD_PORT NEW_PORT
//
// At first it lives at http://localhost:OLD_PORT. The flow tells it what happens next:
//   /standin/busy     it answers nothing for a while
//   /standin/move     from now on it lives at http://127.0.0.1:NEW_PORT, with one more book, and the
//                     old address only points there, as a host does when a server gets a new name
//   /standin/forget   it no longer knows the login it gave out
import { createServer } from "node:http"
import { argv, stdout } from "node:process"

import { cover } from "./made-media.mjs"

const [oldPort, newPort] = argv.slice(2).map(Number)
const NEW = `http://127.0.0.1:${newPort}`
const API = "/api/v2"

let busy = false
let moved = false
/** The login that the server takes, which has the number of the sign-in in it. */
let signIns = 0
let login = null

const id = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`
const statuses = ["To read", "Reading", "Read"].map((name, n) => ({
  uuid: id(n + 1),
  name,
  isDefault: n === 0,
}))

/** A book as the server lists it. Older servers, like Mo's, say nothing about its cover. */
function made(n, title, author, status, place) {
  const uuid = id(n * 10)
  const day = new Date(Date.UTC(2026, 11, n)).toISOString()
  return {
    uuid,
    id: null,
    title,
    subtitle: null,
    description: `<p>${title}, from the made-up server.</p>`,
    createdAt: day,
    updatedAt: day,
    authors: [{ uuid: id(n * 10 + 1), id: null, name: author, fileAs: author }],
    narrators: [],
    creators: [],
    series: [],
    tags: [],
    collections: [],
    status: statuses.find(({ name }) => name === status),
    position: place && {
      uuid: id(n * 10 + 2),
      timestamp: Date.now(),
      locator: {
        href: "text/ch1.xhtml",
        type: "application/xhtml+xml",
        locations: { progression: 0.5, totalProgression: place },
      },
    },
    ebook: { uuid: id(n * 10 + 3), createdAt: day, updatedAt: day },
    audiobook: null,
    readaloud: null,
  }
}
const books = [
  made(1, "The Weather Station", "Ines Duarte", "Reading", 0.02),
  made(2, "Paper Boats", "Lena Fox", "To read", null),
]
const COLOURS = [
  [40, 128, 128],
  [170, 104, 58],
  [118, 90, 158],
]

/** What a server says to `path` for someone it knows. */
function answer(method, path, body) {
  const [, uuid, part] = /^\/books\/([^/]+)\/?(.*)$/.exec(path) ?? []
  const n = books.findIndex((book) => book.uuid === uuid)
  const book = books[n]
  if (path === "/user") return { json: { username: "reader" } }
  if (path === "/books") return { json: books }
  if (path === "/statuses") return { json: statuses }
  if (!book) return { status: 404 }
  // Mo's server names no type for a cover, so this one doesn't either.
  if (part === "cover") return { picture: cover(400, 600, COLOURS[n]) }
  if (part === "") return { json: book }
  if (part === "status" && method === "PUT") {
    book.status = statuses.find((status) => status.uuid === body.status)
    return { status: 204, note: `now ${book.status?.name}` }
  }
  if (part === "positions" && method === "GET")
    return book.position ? { json: book.position } : { status: 404 }
  if (part === "positions") return { status: 204 }
  return { status: 404 }
}

/** The sign-in page, which sends the reader back to the app at once, and the login for it. */
function signIn(method) {
  const word = (part) => Buffer.from(JSON.stringify(part)).toString("base64url")
  const token = `${word({ alg: "none" })}.${word({ sub: "reader" })}.made-up`
  if (method === "GET")
    return { status: 302, to: `storyteller://settings?token=${token}` }
  signIns += 1
  login = `made-up-login-${signIns}`
  return { json: { access_token: login, token_type: "bearer" } }
}

function told(what) {
  busy = what === "busy"
  if (what === "forget") login = null
  if (what === "move" && !moved) {
    moved = true
    books.push(made(3, "Night Ferry", "Noor Haddad", "Reading", 0.4))
  }
  return { json: { busy, moved, signIns } }
}

function serve(isNew) {
  return async (request, response) => {
    const { method, headers } = request
    const { pathname, search } = new URL(request.url, NEW)
    let sent = ""
    for await (const part of request) sent += part
    const knows = login !== null && headers.authorization === `Bearer ${login}`
    const path = pathname.slice(API.length)

    let says
    if (pathname.startsWith("/standin/")) says = told(pathname.split("/")[2])
    else if (busy || (isNew && !moved)) says = { status: 503 }
    else if (moved && !isNew)
      says = { status: 302, to: `${NEW}${pathname}${search}` }
    else if (path === "/token/app") says = signIn(method)
    else if (!knows) says = { status: 401 }
    else says = answer(method, path, sent ? JSON.parse(sent) : {})

    const status = says.status ?? 200
    response.writeHead(status, {
      ...(says.to && { Location: says.to }),
      ...(says.json && { "Content-Type": "application/json" }),
    })
    response.end(says.json ? JSON.stringify(says.json) : says.picture)
    stdout.write(
      `${isNew ? "new" : "old"} ${method} ${pathname} ${headers.authorization ? "with" : "without"} a login: ${status} ${says.note ?? ""}\n`,
    )
  }
}

createServer(serve(false)).listen(oldPort, "localhost")
createServer(serve(true)).listen(newPort, "127.0.0.1", () => {
  stdout.write(`A book server on port ${oldPort}, later ${newPort}.\n`)
})
