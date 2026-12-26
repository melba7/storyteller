// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Check, Plus } from "lucide-react-native"
import { useMemo, useState } from "react"
import { ActivityIndicator, Alert, Pressable, View } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { findShowByFeed } from "@/modules/podcasts/applePodcasts"
import { subscribe } from "@/modules/podcasts/dbFeeds"
import { Podcasts } from "@/modules/podcasts/index"
import { readableError } from "@/modules/podcasts/nativeError"
import { adoptFollowedPreview } from "@/modules/podcasts/playerInstance"
import { previewHref, pushOnce, showHref } from "@/modules/podcasts/routes"

import { PressableScale } from "./PressableScale"
import {
  RANKED_WORDS_AT,
  RESULT_DISC,
  RESULT_RANK,
  RESULT_WORDS,
  ResultEnd,
  ResultLine,
  ResultWords,
  resultWords,
  useResultHeight,
} from "./ResultRow"
import { SFIcon } from "./SFIcon"
import { ShowMenu } from "./ShowMenu"
import { done, tap } from "./haptics"
import { useShows } from "./hooks"

/** A show of Apple's directory or of a chart. */
type AnyShow = {
  title: string
  author: string
  feedUrl: string
  imageUrl: string | null
}

/** The same with its id in the library, when Mo follows it. */
export type FoundShow<T extends AnyShow = AnyShow> = T & {
  ownId: string | null
}

/** Marks the shows that Mo follows. */
export function useFollowed<T extends AnyShow>(
  shows: readonly T[],
): FoundShow<T>[] {
  const followed = useShows().data
  return useMemo(
    () =>
      shows.map((show) => ({
        ...show,
        ownId: findShowByFeed(followed ?? [], show.feedUrl)?.id ?? null,
      })),
    [shows, followed],
  )
}

/** The round plus that follows a show at once, without opening it. */
function FollowButton({ show }: { show: AnyShow }) {
  const { accent, pill } = useTone()
  const [adding, setAdding] = useState(false)

  async function follow() {
    tap()
    setAdding(true)
    try {
      const { id } = await subscribe(show.feedUrl)
      // An episode of it that plays now has a library twin: its place is kept there.
      await adoptFollowedPreview(id).catch(() => {})
      done()
      showToast({
        text: `Following ${show.title}`,
        symbol: { name: "checkmark", fallback: Check },
      })
    } catch (cause) {
      Alert.alert(`${show.title} Couldn’t Be Followed`, readableError(cause))
    } finally {
      setAdding(false)
    }
  }

  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: BUTTON.touch, height: BUTTON.touch }}
      accessibilityRole="button"
      accessibilityLabel={`Follow ${show.title}`}
      accessibilityState={{ busy: adding, disabled: adding }}
      disabled={adding}
      onPress={() => void follow()}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{
          width: RESULT_DISC,
          height: RESULT_DISC,
          backgroundColor: pill,
        }}
      >
        {adding ? (
          <ActivityIndicator color={accent} />
        ) : (
          <SFIcon name="plus" size={15} color={accent} fallback={Plus} />
        )}
      </View>
    </Pressable>
  )
}

/**
 * One show with the round plus at its end, in Search and with its `rank` in a chart. A tap opens
 * its page, or its preview when Mo does not follow it yet; holding it opens the show's menu.
 */
export function ShowResult({
  show,
  width,
  last,
  rank,
}: {
  show: FoundShow
  width: number
  last: boolean
  rank?: number
}) {
  const router = useRouter()
  const segments = useSegments()
  const { quiet } = useTone()
  const height = useResultHeight()
  const { ownId, feedUrl, title } = show
  const href =
    ownId === null
      ? previewHref(segments, feedUrl, { image: show.imageUrl })
      : showHref(segments, ownId)
  return (
    <ShowMenu
      {...(ownId === null ? { title, feedUrl } : { title, showId: ownId })}
      href={href}
      row
      style={{ width, height }}
    >
      <PressableScale
        size="row"
        style={{ ...RESULT_WORDS, width: resultWords(width), height }}
        accessibilityRole="button"
        accessibilityLabel={[
          rank === undefined ? "" : `Number ${rank}`,
          title,
          show.author,
          ownId === null ? "" : "Following",
        ]
          .filter((part) => part !== "")
          .join(", ")}
        onPress={() => pushOnce(router, href)}
      >
        {rank === undefined ? null : (
          <Text
            variant="cardTitle"
            style={{ width: RESULT_RANK, fontVariant: ["tabular-nums"] }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {rank}
          </Text>
        )}
        <ResultWords
          imageUrl={show.imageUrl}
          title={title}
          line={show.author}
        />
      </PressableScale>
      {ownId !== null ? (
        <ResultEnd>
          <SFIcon name="checkmark" size={15} color={quiet} fallback={Check} />
        </ResultEnd>
      ) : Podcasts === null ? null : (
        <ResultEnd>
          <FollowButton show={show} />
        </ResultEnd>
      )}
      {last ? null : (
        <ResultLine
          {...(rank === undefined ? {} : { from: RANKED_WORDS_AT })}
        />
      )}
    </ShowMenu>
  )
}
