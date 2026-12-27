// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
//
// The one door to the transcript page, which covers the player. A double press of the
// player's Transcript button must open one page, and a press while the page is fading away must
// not push a modal onto one that is leaving (the native stack can be left stuck by that, as the
// player's gate found out). So the gate lets exactly one open request through, goes back only
// once when Close is pressed twice, and stays shut for a moment after the page was closed.
//
// The page's screen is unmounted the moment it is closed, long before the native fade ends, so
// "gone" does not free a closing gate: a short timer does. The gate also tells the player's
// listeners (app/(root)/podcasts/_layout.tsx) when the page covers it. What iOS tells the player
// then ("you will disappear", when its window is taken from its scene) is not a swipe down and must
// not make the player's own gate think the player is closing.
//
// `step` is a pure function: the time comes in with each event, so the tests need no clock. The
// functions at the bottom keep the module's one gate, run the effects on the router and keep one
// timer, which runs exactly while the gate is opening or closing.
import { TRANSCRIPT_HREF } from "./routes"

/**
 * closed: no page. opening: pushed, the page has not shown yet. open: it is showing. closing:
 * Close was pressed, and the page is fading away.
 */
export type TranscriptGateState = "closed" | "opening" | "open" | "closing"

export type TranscriptGate = {
  state: TranscriptGateState
  /** When the gate entered this state (milliseconds, from the event's time). */
  since: number
}

/**
 * open: the Transcript button was pressed. close: Close was pressed (or the player was
 * cleared). shown and gone: the page's screen mounted and unmounted. timeout: the timer for a
 * state that must not last has run out.
 */
export type TranscriptEvent = {
  type: "open" | "close" | "shown" | "gone" | "timeout"
  at: number
}

export type TranscriptEffect = "push" | "back" | null

export type TranscriptStep = { gate: TranscriptGate; effect: TranscriptEffect }

export const CLOSED_GATE: TranscriptGate = { state: "closed", since: 0 }

/** How long a push may take to show the page before the gate takes it for dropped. */
export const OPEN_SETTLE_MS = 1500
/** How long the gate stays shut after Close, while the page fades away (the fade is 350 ms). */
export const CLOSE_SETTLE_MS = 500

function stay(gate: TranscriptGate): TranscriptStep {
  return { gate, effect: null }
}

function enter(
  state: TranscriptGateState,
  at: number,
  effect: TranscriptEffect = null,
): TranscriptStep {
  return { gate: { state, since: at }, effect }
}

/** What happens to the gate for one event, and the effect to run. Pure. */
export function step(
  gate: TranscriptGate,
  event: TranscriptEvent,
): TranscriptStep {
  const at = event.at
  switch (event.type) {
    case "open":
      return gate.state === "closed" ? enter("opening", at, "push") : stay(gate)
    case "close":
      // Even a gate that thinks it is closed lets the listener out.
      return gate.state === "closing"
        ? stay(gate)
        : enter("closing", at, "back")
    case "shown":
      return gate.state === "open" || gate.state === "closing"
        ? stay(gate)
        : enter("open", at)
    case "gone":
      // A closing gate is freed by the timer, because the screen goes before the fade ends.
      return gate.state === "closed" || gate.state === "closing"
        ? stay(gate)
        : enter("closed", at)
    case "timeout":
      return gate.state === "opening" || gate.state === "closing"
        ? enter("closed", at)
        : stay(gate)
  }
}

/** What the gate needs from expo-router's router. */
export type TranscriptRouter = {
  push: (href: typeof TRANSCRIPT_HREF) => void
  back: () => void
  canGoBack: () => boolean
  replace: (href: "/podcasts") => void
}

let gate: TranscriptGate = CLOSED_GATE
let timer: ReturnType<typeof setTimeout> | null = null

// Whether the page lies still over the whole player, which is then out of sight
// (app/(root)/podcasts/player.tsx). On an open phone Close leaves both, and iOS moves each page it
// takes away: the player slid down, in full view, under the page that faded.
let over = false
const watchers = new Set<() => void>()

function setOver(next: boolean) {
  if (next === over) return
  over = next
  for (const watcher of [...watchers]) watcher()
}

/**
 * Starts the timer for the gate's new state, or stops it. It is called only when the gate
 * changed, so a request that changes nothing (a dropped press) cannot push the end of the wait
 * further away.
 */
function retime() {
  if (timer !== null) clearTimeout(timer)
  timer = null
  if (gate.state !== "opening" && gate.state !== "closing") return
  const wait = gate.state === "opening" ? OPEN_SETTLE_MS : CLOSE_SETTLE_MS
  timer = setTimeout(() => {
    timer = null
    send(now("timeout"), null)
  }, wait)
}

/** Does what the gate decided. A router that throws leaves the gate to the timer. */
function perform(router: TranscriptRouter, effect: TranscriptEffect) {
  try {
    if (effect === "push") {
      router.push(TRANSCRIPT_HREF)
    } else if (effect === "back") {
      if (router.canGoBack()) router.back()
      else router.replace("/podcasts")
    }
  } catch (cause) {
    console.warn("Couldn't open or close the transcript", cause)
  }
}

function send(event: TranscriptEvent, router: TranscriptRouter | null) {
  const before = gate
  const result = step(gate, event)
  // The gate and the timer are settled before the effect runs, because the router may call
  // back into the gate at once.
  gate = result.gate
  if (gate !== before) retime()
  if (router && result.effect) perform(router, result.effect)
}

const now = (type: TranscriptEvent["type"]): TranscriptEvent => ({
  type,
  at: Date.now(),
})

/** Opens the transcript page (the player's Transcript button), once however often it is asked. */
export function openTranscript(router: TranscriptRouter) {
  send(now("open"), router)
}

/**
 * Closes the page (the Close button, the escape gesture, the player cleared), once. The player is
 * in sight again before the page fades out over it, unless it goes too.
 */
export function closeTranscript(router: TranscriptRouter, andPlayer = false) {
  if (!andPlayer && gate.state !== "closing") setOver(false)
  send(now("close"), router)
}

/** The page's screen mounted. */
export function transcriptShown() {
  send(now("shown"), null)
}

/** The page has faded in: it covers the whole player. */
export function transcriptArrived() {
  if (gate.state === "open") setOver(true)
}

/** The page's screen unmounted. */
export function transcriptGone() {
  setOver(false)
  send(now("gone"), null)
}

/** Whether the page lies still over the player, which stands out of sight then. */
export function transcriptOver(): boolean {
  return over
}

/** Tells when `transcriptOver` changes. Returns the function that ends it. */
export function watchTranscript(watcher: () => void): () => void {
  watchers.add(watcher)
  return () => {
    watchers.delete(watcher)
  }
}

/**
 * Whether the page covers the player now: it was pushed and has not been closed. While it
 * does, the player's "will disappear" is the page arriving and not a swipe down.
 */
export function transcriptCovers(): boolean {
  return gate.state === "opening" || gate.state === "open"
}
