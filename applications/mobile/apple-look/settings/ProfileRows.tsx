// LOFI-FORK: the rows of Profile, each with its present value (see FORK.md). Each reads only its own
// value, so a change of one draws one row.
import Constants from "expo-constants"
import { useRouter } from "expo-router"
import {
  ArrowUpDown,
  Bell,
  BookOpen,
  ChartBar,
  CircleArrowDown,
  CirclePlay,
  CloudRain,
  Folder,
  Info,
  Server,
  SkipForward,
  SunMoon,
} from "lucide-react-native"
import { type ReactNode, useMemo } from "react"

import { type Symbol } from "@/apple-look/Buttons"
import { GroupedRow, RowChevron } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { useRefusedServers } from "@/lofi/refusedServers"
import { useLofiAtmosphere } from "@/lofi/useLofiAtmosphere"
import { formatStorage } from "@/modules/podcasts/downloads"
import { LOCAL_SHOW_ID } from "@/modules/podcasts/localFiles"
import { loadNotifyNew } from "@/modules/podcasts/notificationsNative"
import { secondsLabel } from "@/modules/podcasts/playbackSettings"
import { ACCOUNT_STATS_HREF, pushOnce } from "@/modules/podcasts/routes"
import { formatDuration } from "@/modules/podcasts/stats"
import { useEpisodes, useShows } from "@/podcasts/hooks"
import { useStorageUsed } from "@/podcasts/useDownloads"
import { usePlaybackSettings } from "@/podcasts/usePlaybackSettings"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"
import {
  useGetGlobalPreferencesQuery,
  useListServersQuery,
} from "@/store/localApi"

import { SmallBars } from "./ListeningBars"
import { appearanceValue } from "./appearance"
import { addDays, periodOf } from "./listening"
import * as places from "./places"
import { AccentSymbol, LinkRow } from "./rows"
import { useAdSettings, useSwitchState } from "./useAdSettings"
import { useListening } from "./useListening"

/** Where the words of the rows with a symbol start: the line between two rows starts there too. */
export const PROFILE_INSET = 62

const onOff = (on: boolean | null | undefined) =>
  on === null || on === undefined ? undefined : on ? "On" : "Off"

function ProfileRow({
  title,
  value,
  symbol,
  href,
}: {
  title: string
  value?: ReactNode
  symbol: Symbol
  href: string
}) {
  const router = useRouter()
  return (
    <LinkRow
      title={title}
      value={value}
      symbol={symbol}
      onPress={() => pushOnce(router, href)}
    />
  )
}

/** The first row: the last seven days in numbers and as small bars. */
export function StatsRow() {
  const router = useRouter()
  const { listening } = useListening()
  const week = useMemo(
    () =>
      listening &&
      periodOf(
        addDays(listening.podcasts.days, listening.books.days),
        new Date(),
        7,
      ),
    [listening],
  )
  const time = week ? `${formatDuration(week.seconds)} in 7 days` : " "
  return (
    <GroupedRow
      title="Listening Stats"
      subtitle={time}
      accessibilityLabel={`Listening Stats, ${time}`}
      leading={
        <AccentSymbol symbol={{ name: "chart.bar", fallback: ChartBar }} />
      }
      trailing={
        <>
          {week ? <SmallBars bars={week.bars} /> : null}
          <RowChevron />
        </>
      }
      onPress={() => pushOnce(router, ACCOUNT_STATS_HREF)}
    />
  )
}

export function AppearanceRow() {
  const { choice } = usePodcastsTheme()
  const { data: preferences } = useGetGlobalPreferencesQuery()
  return (
    <ProfileRow
      title="Appearance"
      value={appearanceValue(choice, preferences?.darkMode ?? "auto")}
      symbol={{ name: "circle.lefthalf.filled", fallback: SunMoon }}
      href={places.ACCOUNT_APPEARANCE_HREF}
    />
  )
}

export function ReadingRow() {
  const { data: preferences } = useGetGlobalPreferencesQuery()
  return (
    <ProfileRow
      title="Reading"
      value={preferences?.typography.fontFamily}
      symbol={{ name: "textformat.size", fallback: BookOpen }}
      href={places.ACCOUNT_READING_HREF}
    />
  )
}

export function PlaybackRow() {
  const { skipBack, skipForward } = usePlaybackSettings()
  return (
    <ProfileRow
      title="Playback"
      value={`${secondsLabel(skipBack)} · ${secondsLabel(skipForward)}`}
      symbol={{ name: "play.circle", fallback: CirclePlay }}
      href={places.ACCOUNT_PLAYBACK_HREF}
    />
  )
}

export function DownloadsRow() {
  const storage = useStorageUsed()
  return (
    <ProfileRow
      title="Downloads"
      value={storage === null ? undefined : formatStorage(storage)}
      symbol={{ name: "arrow.down.circle", fallback: CircleArrowDown }}
      href={places.ACCOUNT_DOWNLOADS_HREF}
    />
  )
}

export function AdsRow() {
  const { settings } = useAdSettings()
  const on = settings && Object.values(settings).some((each) => each === true)
  return (
    <ProfileRow
      title="Ad Skipping"
      value={onOff(on)}
      symbol={{ name: "forward.end", fallback: SkipForward }}
      href={places.ACCOUNT_ADS_HREF}
    />
  )
}

export function NotificationsRow() {
  return (
    <ProfileRow
      title="Notifications"
      value={onOff(useSwitchState(loadNotifyNew))}
      symbol={{ name: "bell", fallback: Bell }}
      href={places.ACCOUNT_NOTIFICATIONS_HREF}
    />
  )
}

export function SoundsRow() {
  const { status } = useLofiAtmosphere(null)
  return (
    <ProfileRow
      title="Sounds"
      value={onOff(status?.atmosphere.enabled)}
      symbol={{ name: "cloud.rain", fallback: CloudRain }}
      href={places.ACCOUNT_SOUNDS_HREF}
    />
  )
}

export function ServerRow() {
  const { data: servers } = useListServersQuery()
  const refused = useRefusedServers()
  const first = servers?.[0]
  return (
    <ProfileRow
      title="Book Server"
      value={
        refused.length > 0 ? (
          <Text variant="body" className="text-destructive">
            Sign In Again
          </Text>
        ) : !servers ? undefined : !first ? (
          "Not Connected"
        ) : servers.length > 1 ? (
          `${servers.length} Servers`
        ) : (
          (first.username ?? "Sign In")
        )
      }
      symbol={{ name: "server.rack", fallback: Server }}
      href={places.ACCOUNT_SERVER_HREF}
    />
  )
}

export function FilesRow() {
  const count = useEpisodes(LOCAL_SHOW_ID).data?.length
  return (
    <ProfileRow
      title="Your Files"
      value={count === undefined ? undefined : count === 0 ? "None" : count}
      symbol={{ name: "folder", fallback: Folder }}
      href={places.ACCOUNT_FILES_HREF}
    />
  )
}

export function ShareRow() {
  const shows = useShows().data?.filter(({ id }) => id !== LOCAL_SHOW_ID).length
  return (
    <ProfileRow
      title="Import and Export"
      value={
        shows === undefined
          ? undefined
          : `${shows} ${shows === 1 ? "Show" : "Shows"}`
      }
      symbol={{ name: "arrow.up.arrow.down", fallback: ArrowUpDown }}
      href={places.ACCOUNT_SHARE_HREF}
    />
  )
}

export function AboutRow() {
  return (
    <ProfileRow
      title="About"
      value={Constants.expoConfig?.version}
      symbol={{ name: "info.circle", fallback: Info }}
      href={places.ACCOUNT_ABOUT_HREF}
    />
  )
}
