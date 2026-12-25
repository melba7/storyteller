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
 * size, so nothing moves from one to the next. `colors` are for a sheet of an artwork's colour,
 * `inLine` for the small one at the end of a grey line.
 */
export function DownloadSign({
  info,
  colors,
  inLine = false,
}: {
  info: DownloadInfo | undefined
  colors?: { muted: string; tint: string } | undefined
  inLine?: boolean
}) {
  const tone = useTone()
  const muted = colors?.muted ?? tone.quiet
  const size = inLine ? DOWNLOAD.inLine : DOWNLOAD.size
  if (info?.state === "queued" || info?.state === "downloading") {
    return (
      <View style={{ width: size, height: size }}>
        <ProgressRing
          fraction={downloadFraction(info) ?? 0}
          size={size}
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
      size={size}
      color={muted}
    />
  )
}
