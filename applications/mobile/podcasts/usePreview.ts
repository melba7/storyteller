// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useEffect, useMemo, useRef, useState } from "react"

import { useIsFocused } from "@/hooks/useIsFocused"
import { findShowByFeed } from "@/modules/podcasts/applePodcasts"
import { listShowEpisodes } from "@/modules/podcasts/db"
import { fetchFeed, subscribe } from "@/modules/podcasts/dbFeeds"
import { readableError } from "@/modules/podcasts/nativeError"
import { adoptFollowedPreview } from "@/modules/podcasts/playerInstance"
import {
  type EpisodeTarget,
  type Preview,
  matchEpisodeId,
  previewFromFeed,
} from "@/modules/podcasts/preview"
import { episodeHref, showHref } from "@/modules/podcasts/routes"

import { useShows } from "./hooks"

/**
 * Reads a show from its feed without saving it, and follows it. Once the show is in the library,
 * also when it was there before, this page gives way to the show's own page.
 */
export function usePreview(
  feedUrl: string,
  { guid, audioUrl, title }: EpisodeTarget,
) {
  const router = useRouter()
  const segments = useSegments()
  const shows = useShows()
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [following, setFollowing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const left = useRef(false)
  // Following only moves on to the show's page while this page is still the one on screen.
  const isFocused = useIsFocused()
  const focused = useRef(isFocused)
  useEffect(() => {
    focused.current = isFocused
  }, [isFocused])
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const followed = useMemo(
    // The same key following uses, so an http or www spelling still finds the followed show.
    () => findShowByFeed(shows.data ?? [], feedUrl),
    [shows.data, feedUrl],
  )
  // A show of the library gets its own page in a moment, so its whole feed is not read for this one.
  const waits = shows.loading || followed !== undefined

  useEffect(() => {
    if (waits) return
    let current = true
    setPreview(null)
    setError(null)
    if (!feedUrl) {
      setError("No show was chosen. Go back and pick one.")
      return
    }
    fetchFeed(feedUrl).then(
      (feed) => {
        if (current) setPreview(previewFromFeed(feedUrl, feed))
      },
      (cause: unknown) => {
        // The page says it in plain words. The server's own answer is only here.
        console.warn("Couldn't read the feed", cause)
        if (current) setError(readableError(cause))
      },
    )
    return () => {
      current = false
    }
  }, [feedUrl, attempt, waits])

  // Replaces this page with the show's own, once, when the show is in the library. An episode
  // this page was opened for (a Top Episodes row) goes to the library's page for that episode,
  // when there is one; otherwise to the show's page.
  useEffect(() => {
    if (!followed || !isFocused || left.current) return
    left.current = true
    adoptFollowedPreview(followed.id).catch(() => {})
    const named = Boolean(guid || audioUrl || title)
    const show = showHref(segments, followed.id)
    if (!named) {
      router.replace(show)
      return
    }
    listShowEpisodes(followed.id).then(
      (episodes) => {
        if (!mounted.current) return
        const id = matchEpisodeId(episodes, { guid, audioUrl, title })
        router.replace(id ? episodeHref(segments, id) : show)
      },
      () => {
        if (mounted.current) router.replace(show)
      },
    )
  }, [followed, isFocused, router, segments, guid, audioUrl, title])

  async function follow() {
    if (following) return
    setFollowing(true)
    setProblem(null)
    try {
      const show = await subscribe(feedUrl)
      // A preview episode that is playing now has a library twin: keep its place there.
      await adoptFollowedPreview(show.id).catch(() => {})
      if (!left.current && mounted.current && focused.current) {
        left.current = true
        router.replace(showHref(segments, show.id))
      }
    } catch (cause) {
      setProblem(readableError(cause))
      setFollowing(false)
    }
  }

  return {
    preview,
    error,
    again: () => setAttempt((n) => n + 1),
    follow,
    following,
    problem,
    isFocused,
  }
}
