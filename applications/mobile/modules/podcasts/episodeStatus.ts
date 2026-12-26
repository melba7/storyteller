// LOFI-FORK: what an episode's page says of its download, transcript and ads (see
// docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules. The line under the buttons is there only while something happens or after it went
// wrong. What is settled stands where it belongs: the ads and the transcript under their own
// headings, the rest under "Information".
import { adsToShow } from "./adLine"
import { adsStatus, unavailableReason } from "./ads"
import { downloadLook } from "./downloads"
import { type EpisodeFact } from "./episodePage"
import type { AdsInfo, DownloadInfo, TranscriptInfo } from "./index"
import { transcriptStatus } from "./transcripts"

interface Known {
  download?: DownloadInfo | undefined
  transcript?: TranscriptInfo | undefined
  ads?: AdsInfo | undefined
}

/** "12 of 49 MB": how much of a download has come, both in the unit of the whole. */
export function loadedWords(bytes: number, expected: number): string {
  const [unit, size, digits] =
    expected >= 999_500_000
      ? (["GB", 1e9, 1] as const)
      : expected >= 999_500
        ? (["MB", 1e6, 0] as const)
        : (["KB", 1e3, 0] as const)
  const write = (value: number) =>
    (Math.min(value, expected) / size).toFixed(digits)
  return `${write(bytes).replace(/\.0$/, "")} of ${write(expected).replace(/\.0$/, "")} ${unit}`
}

/** Why no episode on this phone can have its ads found ("Apple Intelligence is off"), or null. */
function phoneReason(ads: AdsInfo | undefined): string | null {
  return ads ? unavailableReason({ [ads.episodeId]: ads }) : null
}

/** The line under an episode's buttons, and what VoiceOver reads for it. Empty at rest. */
export function episodeStatus({ download, transcript, ads }: Known): {
  words: string
  spoken: string
} {
  const said = (words: string, spoken = words) => ({ words, spoken })
  if (!download) return said("")
  if (download.state !== "downloaded") {
    const { bytes, expected } = download
    if (download.state !== "downloading" || bytes === undefined || !expected)
      return said(downloadLook(download, "").status)
    const loaded = loadedWords(bytes, expected)
    return said(loaded, `Downloading, ${loaded}`)
  }
  const shown = adsToShow(true, transcript, ads)
  // A reason of the phone's own is the same for every episode: it is no news on this page.
  const adsGoOn =
    shown?.state === "waiting" ||
    shown?.state === "finding" ||
    (shown?.state === "unavailable" && phoneReason(shown) === null)
  const transcriptGoesOn =
    transcript?.state === "waiting" ||
    transcript?.state === "transcribing" ||
    transcript?.state === "failed"
  return said(
    [
      transcriptGoesOn ? transcriptStatus(transcript) : "",
      adsGoOn ? adsStatus(shown) : "",
    ]
      .filter((part) => part !== "")
      .join(" · "),
  )
}

const UNCHECKED = "Couldn’t check some parts"

/** The ads are the marks of the Mac, on its own copy of the file or found again in the phone's. */
function fromMac(ads: AdsInfo | undefined): boolean {
  return ads?.prepared === true || ads?.macMarks === true
}

/** The line under "Ads in This Episode": how many are listed, and who found them. */
export function adsFoundLine(count: number, ads: AdsInfo | undefined): string {
  const found = `${count === 1 ? "1 ad" : `${count} ads`} · Found on ${fromMac(ads) ? "your Mac" : "this phone"}`
  return ads?.unchecked === true ? `${found}. ${UNCHECKED}` : found
}

/** What is settled about the transcript and the ads and stands under no heading of its own. */
export function settledFacts({
  download,
  transcript,
  ads,
  transcriptUrl,
  inPlayer,
}: Known & {
  /** The show's own transcript. */
  transcriptUrl: string | null
  /** The player has the episode: the transcript's section is there for the show's own one too. */
  inPlayer: boolean
}): EpisodeFact[] {
  const onPhone = download?.state === "downloaded"
  const facts: EpisodeFact[] = []
  if (transcript?.state !== "done" && transcriptUrl) {
    if (!inPlayer)
      facts.push({
        id: "transcript",
        label: "Transcript",
        value: "From the show",
      })
  } else if (onPhone && transcript?.state === "unsupported") {
    facts.push({
      id: "transcript",
      label: "Transcript",
      value: transcriptStatus(transcript),
    })
  }
  const reason = phoneReason(ads)
  if (!onPhone || !ads) return facts
  if (reason !== null) {
    facts.push({ id: "ads", label: "Ads", value: `Can’t be found: ${reason}` })
  } else if (ads.state === "noAds") {
    const none = fromMac(ads) ? "None found by your Mac" : "None found"
    facts.push({
      id: "ads",
      label: "Ads",
      value: ads.unchecked === true ? `${none}. ${UNCHECKED}` : none,
    })
  }
  return facts
}
