// LOFI-FORK: what happens by itself on a followed show (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import {
  ChevronRight,
  CircleArrowDown,
  Pause,
  SkipForward,
} from "lucide-react-native"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { RoundButton } from "@/apple-look/Buttons"
import { showToast } from "@/apple-look/Toast"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { type Rgb, colorOf } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { loadSettings } from "@/modules/podcasts/automaticSettings"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import { type Show } from "@/modules/podcasts/library"
import { pushOnce, settingsHref, timedPress } from "@/modules/podcasts/routes"

import { SFIcon } from "./SFIcon"
import { useEffectiveAdSettings } from "./useAdSettings"

/** The box of the round button's symbol, and the badge in it: its ring's width and its middle. */
const SIGN = 24
const BADGE = { side: 14, right: 9.3, up: 7.5 } as const

/**
 * For a followed show whether its new episodes are downloaded by themselves, as in Apple's app. A tap
 * pauses that for this show, and starts it again. (Unfollowing is in the bar's "…".)
 */
export function NewDownloads({
  show: { id, title, settings },
  page: [red, green, blue],
}: {
  show: Show
  page: Rgb
}) {
  const on = settings.autoDownload
  // What the button looks like: the page with a little white on it.
  const lighter = (part: number) => part + (255 - part) * 0.09
  const ground = colorOf([lighter(red), lighter(green), lighter(blue)])
  async function change() {
    await saveShowSettings(id, { ...settings, autoDownload: !on })
    const { downloadNew } = await loadSettings()
    showToast({
      text: on
        ? "New Episodes Are Not Downloaded"
        : downloadNew
          ? "New Episodes Download by Themselves"
          : "Downloads Are Off in Settings",
      symbol: { name: "arrow.down.circle", fallback: CircleArrowDown },
    })
  }
  return (
    <RoundButton
      on={on}
      accessibilityLabel={`Download new episodes of ${title}`}
      onPress={() => {
        change().catch((cause: unknown) =>
          console.warn("Couldn't change the show's downloads", cause),
        )
      }}
    >
      <View
        className="items-center justify-center"
        style={{ width: SIGN, height: SIGN }}
      >
        <SFIcon
          name="arrow.down.circle"
          size={20}
          weight="bold"
          color="#ffffff"
          fallback={CircleArrowDown}
        />
        {/* A tap pauses them. The badge cuts itself out of the circle's line. */}
        {on ? (
          <View
            className="absolute items-center justify-center rounded-full"
            style={{
              left: SIGN / 2 + BADGE.right - BADGE.side / 2,
              top: SIGN / 2 - BADGE.up - BADGE.side / 2,
              width: BADGE.side,
              height: BADGE.side,
              backgroundColor: ground,
            }}
          >
            <SFIcon
              name="pause.circle.fill"
              size={10}
              color="#ffffff"
              fallback={Pause}
              filled
            />
          </View>
        ) : null}
      </View>
    </RoundButton>
  )
}

/** The note that ads skip by themselves here. It opens the show's settings, which decide it. */
export function AdsNote({ show }: { show: Show }) {
  const tone = useTone()
  const router = useRouter()
  const segments = useSegments()
  const ad = useCSSVariable("--color-ad") as string
  if (!useEffectiveAdSettings(show).skipAds) return null
  return (
    <Pressable
      className="flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
      style={{
        minHeight: BUTTON.height,
        marginTop: SPACE.gridRows,
        borderRadius: RADIUS.note,
        backgroundColor: tone.card,
      }}
      accessibilityRole="link"
      accessibilityLabel="Ads skip by themselves on this show"
      accessibilityHint="Opens the show's settings"
      onPress={timedPress(() =>
        pushOnce(router, settingsHref(segments, show.id)),
      )}
    >
      <Icon as={SkipForward} size={18} color={ad} fill={ad} />
      <Text variant="second" className="flex-1" style={{ color: tone.ink }}>
        Ads skip by themselves here
      </Text>
      <Icon as={ChevronRight} size={16} strokeWidth={2.5} color={tone.quiet} />
    </Pressable>
  )
}
