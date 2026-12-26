// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Link } from "lucide-react-native"
import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { useIsFocused } from "@/hooks/useIsFocused"
import { followLink } from "@/modules/podcasts/followLink"
import { Podcasts } from "@/modules/podcasts/index"
import { readableError } from "@/modules/podcasts/nativeError"
import { adoptFollowedPreview } from "@/modules/podcasts/playerInstance"
import { episodeHref, showHref } from "@/modules/podcasts/routes"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"

/** The square of the link's symbol, as large as a cover in a row of the queue. */
const SQUARE = 48

/**
 * "Follow This Link" for a pasted feed or Apple Podcasts link: it adds the show and opens its
 * page (an Apple link to an episode opens the episode's card over it).
 */
export function FollowLinkRow({ term }: { term: string }) {
  const router = useRouter()
  const segments = useSegments()
  const { accent, card } = useTone()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canAdd = Podcasts !== null && !adding
  // The answer opens the show's page only while this row is still there, on screen, and still
  // holds the link that was asked about: a listener who left or typed on is not taken away.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const isFocused = useIsFocused()
  const focused = useRef(isFocused)
  focused.current = isFocused
  const latestTerm = useRef(term)
  latestTerm.current = term

  async function add() {
    if (!canAdd) return
    const asked = term
    setAdding(true)
    setError(null)
    try {
      const { show, episodeId } = await followLink(asked)
      // An episode of it that plays now has a library twin: its place is kept there.
      await adoptFollowedPreview(show.id).catch(() => {})
      if (!mounted.current || !focused.current || latestTerm.current !== asked)
        return
      // Back from the show returns to Search.
      router.push(showHref(segments, show.id))
      if (episodeId) router.push(episodeHref(segments, episodeId))
    } catch (cause) {
      if (mounted.current) setError(readableError(cause))
    } finally {
      if (mounted.current) setAdding(false)
    }
  }

  return (
    <View className="gap-1 pt-2">
      <PressableScale
        size="row"
        className="min-h-16 justify-center"
        accessibilityRole="button"
        accessibilityLabel="Follow this link"
        accessibilityState={{ disabled: !canAdd, busy: adding }}
        disabled={!canAdd}
        onPress={() => void add()}
      >
        <View className="flex-row items-center gap-3">
          <View
            className="items-center justify-center rounded-[5px]"
            style={{ width: SQUARE, height: SQUARE, backgroundColor: card }}
          >
            {adding ? (
              <ActivityIndicator color={accent} />
            ) : (
              <SFIcon name="link" size={20} color={accent} fallback={Link} />
            )}
          </View>
          <View className="flex-1">
            <Text variant="second" className="text-foreground">
              Follow This Link
            </Text>
            <Text
              variant="second"
              className="text-muted-foreground"
              numberOfLines={1}
            >
              {term.trim()}
            </Text>
          </View>
        </View>
      </PressableScale>
      {Podcasts === null ? (
        <Text variant="caption" className="text-muted-foreground">
          Podcasts need the iOS app. You can search here, but adding a show only
          works there.
        </Text>
      ) : error ? (
        <Text
          variant="caption"
          className="text-destructive"
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : null}
    </View>
  )
}
