// LOFI-FORK: Profile's page About: the version, the log and Storyteller's own pages (see FORK.md).
import Constants from "expo-constants"
import { Link, useRouter } from "expo-router"
import { ArrowUpRight } from "lucide-react-native"

import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { useTone } from "@/apple-look/Tone"
import { pushOnce } from "@/modules/podcasts/routes"
import { SFIcon } from "@/podcasts/SFIcon"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"

import { SettingsPage } from "./SettingsPage"
import { ACCOUNT_LOG_HREF } from "./places"
import { FactRow, LinkRow, SwitchRow } from "./rows"

const PAGES = [
  { title: "Documentation", href: "https://storyteller-platform.dev/" },
  {
    title: "Report an Issue",
    href: "https://gitlab.com/storyteller-platform/storyteller/-/issues/new?type=ISSUE",
  },
  { title: "Join Us on Discord", href: "https://discord.gg/KhSvFqcrza" },
] as const

export function AboutPage() {
  const router = useRouter()
  const { quiet } = useTone()
  const { data: preferences } = useGetGlobalPreferencesQuery()
  const [updatePreference] = useUpdateGlobalPreferenceMutation()
  return (
    <SettingsPage title="About">
      <GroupedSection>
        <FactRow title="Version" value={Constants.expoConfig?.version} />
      </GroupedSection>
      <GroupedSection
        title="Storyteller"
        footer="This app is built on Storyteller, which is free and open source."
      >
        {PAGES.map(({ title, href }) => (
          <Link key={href} href={href} asChild>
            <GroupedRow
              title={title}
              accessibilityLabel={`${title}. Opens in the browser`}
              trailing={
                <SFIcon
                  name="arrow.up.right"
                  fallback={ArrowUpRight}
                  size={13}
                  color={quiet}
                />
              }
              onPress={() => {}}
            />
          </Link>
        ))}
      </GroupedSection>
      <GroupedSection
        title="Logging"
        footer="The log helps to find out what went wrong. Debug logging notes down more."
      >
        <SwitchRow
          title="Debug Logging"
          on={preferences ? preferences.logLevel === "debug" : null}
          onChange={(on) =>
            void updatePreference({
              name: "logLevel",
              value: on ? "debug" : __DEV__ ? "info" : "error",
            })
          }
        />
        <LinkRow
          title="View Logs"
          onPress={() => pushOnce(router, ACCOUNT_LOG_HREF)}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
