// LOFI-FORK: the rows of Settings, each with its present value (see FORK.md). Each reads only its
// own value, so a change of one draws one row.
import Constants from "expo-constants"
import { useRouter } from "expo-router"
import {
  ArrowUpDown,
  Bell,
  BookOpen,
  CircleArrowDown,
  CirclePlay,
  CloudRain,
  Info,
  Server,
  SkipForward,
  SunMoon,
} from "lucide-react-native"
import { type ReactNode } from "react"

import { type Symbol } from "@/apple-look/Buttons"
import { Text } from "@/components/ui/text"
import { useRefusedServers } from "@/lofi/refusedServers"
import { useLofiAtmosphere } from "@/lofi/useLofiAtmosphere"
import { formatStorage } from "@/modules/podcasts/downloads"
import { loadNotifyNew } from "@/modules/podcasts/notificationsNative"
import { pushOnce } from "@/modules/podcasts/routes"
import { useStorageUsed } from "@/podcasts/useDownloads"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"
import {
  useGetGlobalPreferencesQuery,
  useListServersQuery,
} from "@/store/localApi"

import { appearanceValue } from "./appearance"
import * as places from "./places"
import { LinkRow } from "./rows"
import { useAdSettings, useSwitchState } from "./useAdSettings"

const onOff = (on: boolean | null | undefined) =>
  on === null || on === undefined ? undefined : on ? "On" : "Off"

function ProfileRow({
  title,
  value,
  label = title,
  symbol,
  href,
}: {
  title: string
  value?: ReactNode
  /** What VoiceOver reads in place of the title, where the value is more than words. */
  label?: string | undefined
  symbol: Symbol
  href: string
}) {
  const router = useRouter()
  return (
    <LinkRow
      title={title}
      value={value}
      label={label}
      symbol={symbol}
      onPress={() => pushOnce(router, href)}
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

/** Many settings and none that stands for them, so it has no value. */
export function PlaybackRow() {
  return (
    <ProfileRow
      title="Playback"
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

const SIGN_IN = "Sign In Again"

export function ServerRow() {
  const { data: servers } = useListServersQuery()
  const refused = useRefusedServers()
  const first = servers?.[0]
  return (
    <ProfileRow
      title="Book Server"
      label={refused.length > 0 ? `Book Server, ${SIGN_IN}` : undefined}
      value={
        refused.length > 0 ? (
          <Text variant="body" className="text-destructive">
            {SIGN_IN}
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

export function ShareRow() {
  return (
    <ProfileRow
      title="Import and Export"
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
