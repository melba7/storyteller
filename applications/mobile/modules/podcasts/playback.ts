import { ensureArtworkColor } from "./artworkColor"
// LOFI-FORK: the podcasts section's player controller (see FORK.md).
//
// The app's side of playing: which episode is loaded, what the native player last said, and
// keeping the listener's place in the library. The native module is handed in, so the rules
// here (when the place is saved, when an episode counts as played) are tested without it.
// playerInstance.ts wires it to the real module and database.
import type {
  PlaybackAdvanced,
  PlaybackEnded,
  PlaybackError,
  PlaybackLoadOptions,
  PlaybackState,
  PodcastsEvents,
  UpNextChange,
  UpNextItem,
} from "./index"
import { type Show, type StoredEpisode, withFullText } from "./library"
import { withoutLinks } from "./notesLinks"
import {
  SAVE_EVERY_MS,
  clampPosition,
  clampSpeed,
  type ListenSave,
  isPlayed,
  resumeStart,
  shouldNotifyListen,
} from "./playbackRules"
import { isPreviewId } from "./preview"
import { passedOverNotice } from "./upNextNotice"

/** A move made while paused is saved when it is this far from the last saved place. */
const MOVED_BY_SECONDS = 1
/** The buttons believe a player that says nothing for no longer than this. */
const ASKED_MS = 3000

// MARK: Controller

export type PlayerView = {
  episode: StoredEpisode | null
  show: Show | null
  /** The native player has this episode (false for one only remembered after a restart). */
  loaded: boolean
  position: number
  duration: number | null
  isPlaying: boolean
  isBuffering: boolean
  rate: number
  /** The listener's own speed: every episode's, unless its show has one of its own. */
  listenerSpeed: number
  /** The native player plays the plain address, so no ad is skipped. */
  streamsPlain: boolean
  /** Play waits a moment for the first look at the start of a stream. */
  checkingStart: boolean
  /** The skips of the stream that plays come from the Mac's marks. */
  macMarks: boolean
  error: string | null
  /** A note for the player: Up Next passed over episodes that are not on the phone. */
  notice: string | null
  /** What the listener has just asked for. The buttons show it until the player has answered. */
  asked: Asked | null
  /**
   * The id Swift knows the loaded episode by. It differs from `episode.id` after a preview
   * playing was followed: Swift's chapters, skip notes and questions keep the preview id.
   */
  nativeId: string | null
}

/** An episode, and what its buttons show meanwhile. */
type Asked = { id: string; as: "playing" | "buffering" | "idle" }

export const EMPTY_VIEW: PlayerView = {
  episode: null,
  show: null,
  loaded: false,
  position: 0,
  duration: null,
  isPlaying: false,
  isBuffering: false,
  rate: 1,
  listenerSpeed: 1,
  streamsPlain: false,
  checkingStart: false,
  macMarks: false,
  error: null,
  notice: null,
  asked: null,
  nativeId: null,
}

/**
 * What the play button of the loaded episode shows. A tap turns it at once: until the sound is
 * awake (headphones take some tenths of a second) the player has nothing to tell yet.
 */
export function shownState({
  asked,
  episode,
  isPlaying,
  isBuffering,
}: PlayerView): { playing: boolean; buffering: boolean } {
  return asked && asked.id === episode?.id
    ? { playing: asked.as === "playing", buffering: asked.as === "buffering" }
    : { playing: isPlaying, buffering: isBuffering }
}

/** The same for the button of any episode. One that was just chosen loads. */
export function episodeState(view: PlayerView, id: string): Asked["as"] {
  if (view.asked) return view.asked.id === id ? view.asked.as : "idle"
  if (view.episode?.id !== id) return "idle"
  if (view.isBuffering) return "buffering"
  return view.isPlaying ? "playing" : "idle"
}

/**
 * The id to match Swift's chapters, skip notes and questions against for this episode: the
 * loaded one's native id, or the id itself for any other episode.
 */
export function nativeIdFor(view: PlayerView, episodeId: string): string {
  return view.episode?.id === episodeId
    ? (view.nativeId ?? episodeId)
    : episodeId
}

export interface NativePlayer {
  load(options: PlaybackLoadOptions): Promise<void>
  play(): Promise<void>
  pause(): Promise<void>
  togglePlayPause(): Promise<void>
  seekTo(seconds: number): Promise<void>
  /** Resolves where the player is after the skip (an ad may have been left instead). */
  skipBy(seconds: number): Promise<number>
  setRate(rate: number): Promise<number>
  /** What the player is doing now, including the speed it really has. */
  getPlaybackState?(): Promise<PlaybackState>
  artworkColor(url: string): Promise<string | null>
  addListener<E extends keyof PodcastsEvents>(
    event: E,
    listener: PodcastsEvents[E],
  ): { remove(): void }
}

export interface PlaybackDeps {
  /** Null where there is no native player (Android, the web). */
  native: NativePlayer | null
  /** `notify` says whether the lists should read the library again (see `shouldNotifyListen`). */
  savePlayback(
    episodeId: string,
    position: number,
    played: boolean,
    notify: boolean,
  ): Promise<void>
  saveArtworkColor(showId: string, color: string): Promise<void>
  lastPlayed(): Promise<{ episode: StoredEpisode; show: Show | null } | null>
  getShow(id: string): Promise<Show | null>
  getEpisode(id: string): Promise<StoredEpisode | null>
  setInterval(callback: () => void, ms: number): unknown
  clearInterval(handle: unknown): void
  /** The listener's "mark played when this many seconds are left" (0 or missing: off). */
  playedWithin?(): number
  /**
   * Asked when a different episode starts to play (not on a resume): should it play from its
   * own download as the bytes arrive (so it is saved whole, and ads can be skipped in it)? It
   * is asked before the episode loads; a play pressed meanwhile wins. An answer that fails
   * means "no".
   */
  playThroughDownload?(
    episode: StoredEpisode,
    show: Show | null,
  ): Promise<boolean> | boolean
  /**
   * How many times the connection has come back. The note about passed-over episodes is not
   * shown twice for the same count unless this went up in between.
   */
  connectionReturns?(): number
  /** Takes an episode out of Up Next, if it is in it. */
  leaveUpNext?(episodeId: string): Promise<void>
  /** Reports a failure that has no screen to show it (saving the place). */
  report?(cause: unknown): void
}

/** How long the note about episodes passed over stays, in milliseconds. */
export const NOTICE_MS = 12_000

/** How many Up Next items the controller remembers, for episodes the library lacks. */
const KNOWN_QUEUE_ITEMS = 200

/** An episode built from its Up Next item, for one the library has no row for. */
export function episodeFromQueueItem(item: UpNextItem): StoredEpisode {
  return {
    id: item.id,
    showId: item.showId ?? "",
    guid: item.id,
    title: item.title,
    publishedAt: null,
    durationSeconds: item.duration ?? null,
    notes: "",
    audioUrl: item.url,
    audioType: item.type,
    audioBytes: null,
    imageUrl: item.artworkUrl ?? null,
    season: null,
    number: null,
    transcriptUrl: null,
    transcriptType: null,
    people: [],
    chaptersUrl: item.chaptersUrl ?? null,
    positionSeconds: item.position,
    played: false,
    lastPlayedAt: null,
    archived: false,
    starredAt: null,
  }
}

export function createPlayback(deps: PlaybackDeps) {
  let view = EMPTY_VIEW
  let timer: unknown = null
  let listening = false
  const listeners = new Set<() => void>()
  /** The loaded episode is inside the "mark played" window and was saved as played. */
  let markedEarly = false
  /** The listener marked the loaded episode played, so the next save keeps it played. */
  let markedPlayed = false
  /** The last save the lists were told about (see `shouldNotifyListen`). */
  let told: ListenSave | null = null
  /**
   * The place last saved for an episode, or the first one Swift reported for it, so a move made
   * while paused (lock screen, headphones, chapter buttons) can be told from a pause that stayed.
   */
  let settled: { episodeId: string; position: number } | null = null
  /**
   * The loaded episode ended and has not played since. Swift's quiet states then are not moves
   * of the listener's: an outro skip pauses at the outro's start and reports that place after
   * the end, which would save the finished episode as unplayed there.
   */
  let endedSincePlay = false
  /** The id the native player knows the loaded episode by (a followed preview keeps its old one). */
  let nativeId: string | null = null
  /** Counts the plays that load an episode, so one that was deciding can see it was replaced. */
  let playTurn = 0
  /** Counts the times a new episode took over the player, so a slow Up Next read can step aside. */
  let takeovers = 0
  /**
   * The episode before the one Swift started, as it was loaded: an Undo of the ad it ended with
   * goes back to it, and the library has no row for one that is not followed.
   */
  let before: Pick<PlayerView, "episode" | "show" | "nativeId"> | null = null
  /** Every Up Next item seen lately: Swift drops one from its queue before it announces it. */
  const knownItems = new Map<string, UpNextItem>()

  function set(next: Partial<PlayerView>) {
    view = { ...view, ...next }
    for (const listener of listeners) listener()
  }

  /**
   * Keeps the place. A failure to save must not stop the playing. A `timed` save (the 15
   * second clock) tells the lists only when what they show could have changed. Answers whether
   * the episode was saved as played.
   */
  function persist(position: number, reachedEnd = false, timed = false) {
    const episode = view.episode
    if (!episode) return false
    const played =
      markedPlayed ||
      isPlayed(position, view.duration, reachedEnd, deps.playedWithin?.() ?? 0)
    const save = { episodeId: episode.id, position, played }
    settled = { episodeId: episode.id, position }
    const notify = shouldNotifyListen(told, save, timed)
    if (notify) told = save
    deps
      .savePlayback(episode.id, position, played, notify)
      .catch((cause: unknown) => {
        deps.report?.(cause)
      })
    return played
  }

  function syncTimer() {
    const active = view.isPlaying || view.isBuffering
    if (active && timer === null) {
      timer = deps.setInterval(
        () => persist(view.position, false, true),
        SAVE_EVERY_MS,
      )
    } else if (!active && timer !== null) {
      deps.clearInterval(timer)
      timer = null
    }
  }

  function onState(state: PlaybackState) {
    const episode = view.episode
    if (!episode || state.episodeId !== (nativeId ?? episode.id)) return
    const wasPlaying = view.isPlaying
    set({
      loaded: true,
      position: state.position,
      duration: state.duration ?? view.duration,
      isPlaying: state.isPlaying,
      isBuffering: state.isBuffering,
      rate: state.rate,
      listenerSpeed: state.listenerSpeed ?? view.listenerSpeed,
      streamsPlain: state.streamsPlain === true,
      checkingStart: state.checkingStart === true,
      macMarks: state.macMarks === true,
      error: state.isPlaying ? null : view.error,
    })
    if (state.isPlaying || state.isBuffering) endedSincePlay = false
    if (!state.isPlaying && !state.isBuffering) {
      if (wasPlaying || movedWhileQuiet(episode.id, state.position)) {
        persist(state.position)
      }
    }
    markEarly(state.position)
    syncTimer()
  }

  /**
   * Whether a player that is neither playing nor buffering is a second or more away from the
   * last saved place. The first place Swift reports for an episode only becomes the mark: it may
   * be a start after the show's intro, which is not the listener's move. So does every place
   * after the episode ended, until it plays again (`endedSincePlay`).
   */
  function movedWhileQuiet(episodeId: string, position: number) {
    if (settled?.episodeId !== episodeId || endedSincePlay) {
      settled = { episodeId, position }
      return false
    }
    return Math.abs(position - settled.position) >= MOVED_BY_SECONDS
  }

  /** Saves the episode as played the moment it enters the listener's "N seconds left" window. */
  function markEarly(position: number) {
    const within = deps.playedWithin?.() ?? 0
    const inside =
      within > 0 && isPlayed(position, view.duration, false, within)
    if (inside && !markedEarly) persist(position)
    markedEarly = inside
  }

  function onEnded(event: PlaybackEnded) {
    if (!view.episode || event.episodeId !== (nativeId ?? view.episode.id))
      return
    set({ position: event.position, isPlaying: false, isBuffering: false })
    persist(event.position, true)
    endedSincePlay = true
    syncTimer()
  }

  /**
   * Swift started the next queued episode (the one before ended), or went back to the one before
   * because the listener took back the ad it ended with (`wentBackTo`): follow along.
   */
  async function onAdvanced(event: PlaybackAdvanced) {
    try {
      // Claimed now: a later advance, or an episode tapped meanwhile, takes over from this one.
      const mine = ++takeovers
      const item = knownItems.get(event.episodeId)
      const back = event.wentBackTo
      const known = before?.nativeId === event.episodeId ? before : null
      const found =
        (await deps.getEpisode(known?.episode?.id ?? event.episodeId)) ??
        known?.episode ??
        (item ? episodeFromQueueItem(item) : null)
      if (!found) return
      // It was saved as played when it ended, and it is not at its end any more.
      const episode =
        back === undefined
          ? found
          : { ...found, positionSeconds: back, played: false }
      const show = (await deps.getShow(episode.showId)) ?? known?.show ?? null
      if (takeovers !== mine) return
      if (back !== undefined && event.leftId === (nativeId ?? "")) {
        // The few seconds that played of the episode in between do not count.
        persist(event.leftPosition ?? 0)
      } else if (view.episode && view.isPlaying) {
        // One that was still playing (the next button on the headphones) keeps its place.
        persist(view.position)
      }
      markedEarly = false
      markedPlayed = false
      before = { episode: view.episode, show: view.show, nativeId }
      nativeId = event.episodeId
      set({
        nativeId,
        episode,
        show,
        loaded: true,
        position: resumeStart(
          episode.positionSeconds,
          episode.durationSeconds,
          false,
        ),
        duration: episode.durationSeconds,
        isPlaying: false,
        isBuffering: true,
        error: null,
      })
      showPassedOver(event.passedOver)
      persist(view.position)
      if (show) tintFor(show).catch(() => {})
    } catch (cause) {
      deps.report?.(cause)
    }
  }

  function onQueue(change: UpNextChange) {
    for (const item of change.items) {
      knownItems.delete(item.id)
      knownItems.set(item.id, item)
    }
    while (knownItems.size > KNOWN_QUEUE_ITEMS) {
      const oldest = knownItems.keys().next().value
      if (oldest === undefined) break
      knownItems.delete(oldest)
    }
  }

  function onError(event: PlaybackError) {
    if (!view.episode || event.episodeId !== (nativeId ?? view.episode.id))
      return
    set({ error: event.message, isPlaying: false, isBuffering: false })
    // Only a place the player reported: an episode that failed before it loaded keeps its saved one.
    if (view.loaded) persist(view.position)
    syncTimer()
  }

  function listen() {
    if (listening || !deps.native) return
    listening = true
    deps.native.addListener("onPlaybackState", onState)
    deps.native.addListener("onPlaybackEnded", onEnded)
    deps.native.addListener("onPlaybackError", onError)
    deps.native.addListener("onUpNextChange", onQueue)
    deps.native.addListener("onPlaybackAdvanced", (event) => {
      void onAdvanced(event)
    })
  }

  /** Works out the show's artwork colour once, and keeps it. */
  async function tintFor(show: Show) {
    const { native } = deps
    const color = await ensureArtworkColor(
      show,
      native
        ? {
            measure: (url) => native.artworkColor(url),
            save: deps.saveArtworkColor,
          }
        : null,
    )
    if (color && view.show?.id === show.id && !view.show.artworkColor) {
      set({ show: { ...view.show, artworkColor: color } })
    }
  }

  function native(): NativePlayer {
    if (!deps.native) throw new Error("Podcasts need the iOS app.")
    return deps.native
  }

  /** Shows on the buttons what was asked for while `answer` is on its way. */
  async function ask(
    id: string,
    as: Asked["as"],
    answer: () => Promise<unknown>,
  ) {
    const asked: Asked = { id, as }
    const over = () => {
      // Something else may have been asked for since.
      if (view.asked === asked) set({ asked: null })
    }
    set({ asked })
    const late = setTimeout(over, ASKED_MS)
    try {
      await answer()
    } finally {
      clearTimeout(late)
      over()
    }
  }

  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (cause) {
      set({
        error: cause instanceof Error ? cause.message : "Playback failed.",
        isPlaying: false,
        isBuffering: false,
      })
    }
  }

  /** The answer, or `otherwise` when it fails: nothing a start asks for keeps it from playing. */
  async function orElse<T>(otherwise: T, ask: () => Promise<T>): Promise<T> {
    try {
      return await ask()
    } catch (cause) {
      deps.report?.(cause)
      return otherwise
    }
  }

  /**
   * After the app starts: remember the last episode, so the mini player can show it. The speed
   * is read also when nothing was played yet, because the lists say what is left at it.
   */
  async function restoreLast() {
    if (view.episode) return
    await Promise.all([showLast(), showRealRate()])
  }

  async function showLast() {
    const last = await deps.lastPlayed()
    if (!last || view.episode) return
    const { episode, show } = last
    set({
      episode,
      show,
      position: resumeStart(
        episode.positionSeconds,
        episode.durationSeconds,
        episode.played,
      ),
      duration: episode.durationSeconds,
    })
  }

  /** Shows the speed the player really has (it keeps its saved one), if it can tell. */
  async function showRealRate() {
    try {
      const state = await deps.native?.getPlaybackState?.()
      if (state && !view.loaded) {
        set({
          rate: state.rate,
          listenerSpeed: state.listenerSpeed ?? view.listenerSpeed,
        })
      }
    } catch {
      // The speed button stays at its default; the restore itself went through.
    }
  }

  /** Lets the loaded episode go on, or stop. */
  function resume() {
    return ask(view.episode?.id ?? "", "playing", () =>
      run(() => native().play()),
    )
  }
  function pause() {
    return ask(view.episode?.id ?? "", "idle", () =>
      run(() => native().pause()),
    )
  }

  /** Starts the episode, at its saved place. The same episode again resumes it. */
  async function playEpisode(
    episode: StoredEpisode,
    show: Show | null,
    startChosen = false,
  ) {
    if (!deps.native) {
      set({ error: "Podcasts need the iOS app." })
      return
    }
    listen()
    if (view.episode?.id === episode.id && view.loaded) {
      playTurn++
      if (!view.isPlaying) await resume()
      return
    }
    await ask(episode.id, "buffering", () =>
      startEpisode(episode, show, startChosen),
    )
  }

  async function startEpisode(
    given: StoredEpisode,
    show: Show | null,
    startChosen: boolean,
  ) {
    let episode = given
    const turn = ++playTurn
    const readsSaved = (!startChosen || given.partial) && !isPreviewId(given.id)
    // Both at once, because the sound waits for them.
    const [saved, throughDownload] = await Promise.all([
      orElse(null, async () => (readsSaved ? deps.getEpisode(given.id) : null)),
      orElse(
        false,
        async () => (await deps.playThroughDownload?.(given, show)) ?? false,
      ),
    ])
    // A row read a while ago (a search result, a list not read again) can hold an old place:
    // the library's saved place wins, unless the listener chose where to start.
    // A list's row also holds only the start of its notes (see `StoredEpisode.partial`).
    if (saved && episode.partial) episode = withFullText(episode, saved)
    if (saved && !startChosen) {
      episode = {
        ...episode,
        positionSeconds: saved.positionSeconds,
        played: saved.played,
      }
    }
    // A newer play pressed while this one was deciding wins.
    if (turn !== playTurn) return
    const wasLoaded = view.loaded
    const before = nativeId ?? view.episode?.id
    const wasPlaying = view.isPlaying || view.isBuffering
    // An episode that ended is saved as played already. The place it ended at would say it isn't,
    // when that is where the show's last seconds begin, which are skipped.
    const wasHeard = view.loaded && !endedSincePlay && persist(view.position)
    markedEarly = false
    markedPlayed = false
    takeovers++
    nativeId = episode.id
    set({
      nativeId,
      episode,
      show,
      loaded: false,
      position: resumeStart(
        episode.positionSeconds,
        episode.durationSeconds,
        episode.played,
      ),
      duration: episode.durationSeconds,
      isPlaying: false,
      isBuffering: true,
      streamsPlain: false,
      checkingStart: false,
      macMarks: false,
      error: null,
      notice: null,
      // From here on the view says it by itself.
      asked: null,
    })
    const loading = () =>
      native().load({
        episodeId: episode.id,
        showId: episode.showId,
        url: episode.audioUrl,
        title: episode.title,
        showTitle: show?.title ?? "",
        artworkUrl: episode.imageUrl ?? show?.imageUrl ?? null,
        savedPosition: episode.positionSeconds,
        duration: episode.durationSeconds,
        played: episode.played,
        autoplay: true,
        audioType: episode.audioType,
        chaptersUrl: episode.chaptersUrl,
        playThroughDownload: throughDownload,
        ...(startChosen ? { startChosen: true } : {}),
        language: show?.language ?? null,
        notes: withoutLinks(episode.notes),
        showLink: show?.link ?? null,
      })
    try {
      await loading()
    } catch (cause) {
      // A newer play took over: its episode is the one on screen, not this failure's.
      if (turn !== playTurn) return
      set({
        error: cause instanceof Error ? cause.message : "Playback failed.",
        isPlaying: false,
        isBuffering: false,
      })
      // The old episode's save clock stops: it would save this one's start as its place.
      syncTimer()
      // The old episode is still sounding in the native player, with no controls for it now.
      if (wasLoaded) await run(() => native().pause())
    }
    // Swift puts the episode that was playing back on top of Up Next. One that is heard, or that
    // the listener marked as played, would come back from there.
    if (before && wasPlaying && wasHeard) {
      await deps.leaveUpNext?.(before).catch((cause: unknown) => {
        deps.report?.(cause)
      })
    }
    if (show) tintFor(show).catch(() => {})
  }

  /** Plays the episode from this second (an ad's start): a loaded one seeks, else it loads there. */
  async function playFrom(
    episode: StoredEpisode,
    show: Show | null,
    seconds: number,
  ) {
    if (view.episode?.id === episode.id && view.loaded) {
      await seekTo(seconds)
      if (!view.isPlaying) await resume()
      return
    }
    await playEpisode(
      { ...episode, positionSeconds: Math.max(0, seconds), played: false },
      show,
      true,
    )
  }

  /**
   * Plays, and never pauses: for a tap that means "play from here" (a chapter, a transcript
   * line). An episode only remembered after a restart is loaded first.
   */
  async function play() {
    const { episode, show, loaded, isPlaying } = view
    if (!episode) return
    if (!loaded) return playEpisode(episode, show)
    if (!isPlaying) await resume()
  }

  /**
   * Play or pause. A stream that is still loading pauses too, so it does not start by itself
   * when the network is back. The short wait for a stream's first look is the exception: a
   * second Play ends that wait.
   */
  async function togglePlayPause() {
    clearNotice()
    const { loaded, checkingStart } = view
    // What the button shows counts, so a second tap takes back the first at once.
    const { playing, buffering } = shownState(view)
    if (loaded && (playing || (buffering && !checkingStart))) await pause()
    else if (loaded) await resume()
    else await play()
  }

  // What the note about episodes passed over last said, and the connection count at that time.
  let lastShown: { text: string; returns: number } | null = null
  let noticeTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * Shows the note for an advance that passed `count` episodes over, for 12 seconds. The same
   * note is not shown again unless the connection came back since.
   */
  function showPassedOver(count: number | undefined) {
    const text = passedOverNotice(count)
    const returns = deps.connectionReturns?.() ?? 0
    if (text === null) {
      lastShown = null
      return clearNotice()
    }
    if (lastShown?.text === text && lastShown.returns === returns) {
      return clearNotice()
    }
    lastShown = { text, returns }
    if (noticeTimer !== null) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(clearNotice, NOTICE_MS)
    set({ notice: text })
  }

  /** The listener acted or time passed, so the note about episodes passed over has been seen. */
  function clearNotice() {
    if (noticeTimer !== null) {
      clearTimeout(noticeTimer)
      noticeTimer = null
    }
    if (view.notice !== null) set({ notice: null })
  }

  /** Before the first Play: remembers the place and starts there when the episode loads. */
  function moveUnloaded(target: number) {
    const episode = view.episode
    if (!episode) return
    set({
      position: target,
      episode: { ...episode, positionSeconds: target, played: false },
    })
    persist(target)
  }

  async function seekTo(seconds: number) {
    clearNotice()
    const target = clampPosition(seconds, view.duration)
    if (!view.loaded) return moveUnloaded(target)
    const mine = takeovers
    set({ position: target })
    await run(() => native().seekTo(target))
    // Another episode may have taken over meanwhile: this place is not its place.
    if (takeovers === mine) persist(target)
  }

  async function skip(seconds: number) {
    clearNotice()
    const target = clampPosition(view.position + seconds, view.duration)
    if (!view.loaded) return moveUnloaded(target)
    const mine = takeovers
    set({ position: target })
    // Swift may have moved somewhere else than the plain skip, such as the end of an ad.
    let landed: unknown
    await run(async () => {
      landed = await native().skipBy(seconds)
    })
    if (takeovers !== mine) return
    persist(
      typeof landed === "number" && Number.isFinite(landed) ? landed : target,
    )
  }

  async function setRate(rate: number) {
    const wanted = clampSpeed(rate)
    set({ rate: wanted })
    if (!deps.native) return
    await run(async () => {
      set({ rate: await native().setRate(wanted) })
    })
  }

  /**
   * The listener marked episodes played or unplayed. The loaded one keeps the mark through the
   * player's next save; unplayed also puts it back at the start.
   */
  async function episodesMarked(ids: readonly string[], played: boolean) {
    const episode = view.episode
    if (!episode || !ids.includes(episode.id)) return
    markedPlayed = played
    markedEarly = false
    set({ episode: { ...episode, played } })
    if (!played) await seekTo(0)
  }

  /** A followed show's episodes are in the library: a playing preview episode becomes its twin. */
  function adoptLibrary(episodes: readonly StoredEpisode[], show: Show | null) {
    const current = view.episode
    if (!current || !isPreviewId(current.id)) return
    const twin = episodes.find((e) => e.guid === current.guid)
    if (!twin) return
    markedPlayed = false
    set({
      episode: { ...twin, positionSeconds: view.position },
      show: show ?? view.show,
    })
    persist(view.position)
  }

  /**
   * After a library change (a rename, a mark, a show's settings): the loaded episode's title,
   * picture and marks, and its show's settings, are read again.
   */
  async function refreshEpisode() {
    const current = view.episode
    if (!current || isPreviewId(current.id)) return
    try {
      const [fresh, freshShow] = await Promise.all([
        deps.getEpisode(current.id),
        deps.getShow(current.showId),
      ])
      if (view.episode?.id !== current.id) return
      const loaded = view.episode
      const renamed =
        fresh !== null &&
        (fresh.title !== loaded.title || fresh.imageUrl !== loaded.imageUrl)
      // Saved or archived meanwhile: the mini player's menu says what it would do.
      const marked =
        fresh !== null &&
        (fresh.starredAt !== loaded.starredAt ||
          fresh.archived !== loaded.archived)
      const shown = view.show
      const settingsChanged =
        freshShow !== null &&
        shown !== null &&
        shown.id === freshShow.id &&
        JSON.stringify(freshShow.settings) !== JSON.stringify(shown.settings)
      // Played elsewhere (the Apple Podcasts sync) while it sits paused: the next save keeps it.
      const playedElsewhere =
        fresh?.played === true &&
        !loaded.played &&
        !(told?.episodeId === loaded.id && told.played) &&
        !view.isPlaying &&
        !view.isBuffering
      if (playedElsewhere) markedPlayed = true
      if (!renamed && !marked && !settingsChanged && !playedElsewhere) return
      set({
        episode: {
          ...loaded,
          ...(renamed ? { title: fresh.title, imageUrl: fresh.imageUrl } : {}),
          ...(marked
            ? { starredAt: fresh.starredAt, archived: fresh.archived }
            : {}),
          ...(playedElsewhere ? { played: true } : {}),
        },
        show:
          settingsChanged && shown !== null
            ? { ...shown, settings: freshShow.settings }
            : shown,
      })
    } catch (cause) {
      deps.report?.(cause)
    }
  }

  return {
    getView: () => view,
    episodesMarked,
    adoptLibrary,
    refreshEpisode,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    restoreLast,
    playEpisode,
    playFrom,
    play,
    togglePlayPause,
    seekTo,
    skip,
    setRate,
  }
}

export type Playback = ReturnType<typeof createPlayback>
