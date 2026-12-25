// LOFI-FORK: the podcasts section's rows and cards (see docs/POLISH-DESIGN.md, FORK.md).
import { CircleAlert, CircleArrowDown } from "lucide-react-native"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { downloadFraction } from "@/modules/podcasts/downloads"
import { DOWNLOAD } from "@/modules/podcasts/episodeRowSize"
import { type DownloadInfo } from "@/modules/podcasts/index"

import { ProgressRing } from "./PlayButton"
import { SFIcon } from "./SFIcon"

/**
 * How an episode's download stands: a round arrow before it, a ring while it waits and loads, an
 * exclamation mark after it failed and a filled arrow when it is on the phone. The four are of one
 * size, so nothing moves from one to the next. `colors` are for a sheet of an artwork's colour.
 */
export function DownloadSign({
  info,
  colors,
}: {
  info: DownloadInfo | undefined
  colors?: { muted: string; tint: string } | undefined
}) {
  const tone = useTone()
  const muted = colors?.muted ?? tone.quiet
  if (info?.state === "queued" || info?.state === "downloading") {
    return (
      <View style={{ width: DOWNLOAD.size, height: DOWNLOAD.size }}>
        <ProgressRing
          fraction={downloadFraction(info) ?? 0}
          size={DOWNLOAD.size}
          line={DOWNLOAD.line}
          color={colors?.tint ?? tone.accent}
          rest={muted}
        />
      </View>
    )
  }
  const failed = info?.state === "failed"
  return (
    <SFIcon
      name={
        failed
          ? "exclamationmark.circle"
          : info
            ? "arrow.down.circle.fill"
            : "arrow.down.circle"
      }
      fallback={failed ? CircleAlert : CircleArrowDown}
      size={DOWNLOAD.size}
      color={muted}
    />
  )
}
