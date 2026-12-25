// LOFI-FORK: what happens by itself on a followed show (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { ChevronRight, CircleArrowDown, SkipForward } from "lucide-react-native"
import { Pressable } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { RoundButton } from "@/apple-look/Buttons"
import { showToast } from "@/apple-look/Toast"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, RADIUS, SPACE } from "@/apple-look/look"
import { AD_COLOR } from "@/apple-look/player/playerColors"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { loadSettings } from "@/modules/podcasts/automaticSettings"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import { type Show } from "@/modules/podcasts/library"
import { pushOnce, settingsHref, timedPress } from "@/modules/podcasts/routes"

import { SFIcon } from "./SFIcon"
import { useEffectiveAdSettings } from "./useAdSettings"

/** Apple's symbol for a tap that pauses the downloads. The list of names that we have lacks it. */
const PAUSES = "arrow.down.circle.badge.pause" as SFSymbol

/**
 * For a followed show whether its new episodes are downloaded by themselves, as in Apple's app. A tap
 * pauses that for this show, and starts it again. (Unfollowing is in the bar's "…".)
 */
export function NewDownloads({
  show: { id, title, settings },
}: {
  show: Show
}) {
  const on = settings.autoDownload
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
      <SFIcon
        name={on ? PAUSES : "arrow.down.circle"}
        size={21}
        weight="semibold"
        color="#ffffff"
        fallback={CircleArrowDown}
      />
    </RoundButton>
  )
}

/** The note that ads skip by themselves here. It opens the show's settings, which decide it. */
export function AdsNote({ show }: { show: Show }) {
  const tone = useTone()
  const router = useRouter()
  const segments = useSegments()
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
      <Icon as={SkipForward} size={18} color={AD_COLOR} fill={AD_COLOR} />
      <Text variant="second" className="flex-1" style={{ color: tone.ink }}>
        Ads skip by themselves here
      </Text>
      <Icon as={ChevronRight} size={16} strokeWidth={2.5} color={tone.quiet} />
    </Pressable>
  )
}
