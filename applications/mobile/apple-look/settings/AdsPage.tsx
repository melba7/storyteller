// LOFI-FORK: the Settings page Ad Skipping (see FORK.md).
import { useRouter } from "expo-router"

import { GroupedSection } from "@/apple-look/GroupedList"
import { AD_SWITCHES } from "@/modules/podcasts/adSwitches"
import { loadBackup } from "@/modules/podcasts/githubBackupSync"
import { exchangeDetail } from "@/modules/podcasts/macExchange"
import { useExchange } from "@/modules/podcasts/macExchangeStore"
import { ACCOUNT_AD_RESULTS_HREF, pushOnce } from "@/modules/podcasts/routes"
import { useAdsUnavailable } from "@/podcasts/useAds"

import { SettingsPage } from "./SettingsPage"
import { SkipLogRow } from "./SkipLogRow"
import { ACCOUNT_BACKUP_HREF, ACCOUNT_SOUNDS_HREF } from "./places"
import { FactRow, LinkRow, SwitchRow } from "./rows"
import { useAdSettings, useSwitchState } from "./useAdSettings"

const HOW_IT_WORKS =
  "Works while streaming too. Ads it isn’t sure about are skipped as well: you can undo any skip."

/** Whether the phone also reads the marks that GitHub makes while the Mac is closed. */
const backupIsSet = () => loadBackup().then((saved) => saved !== null)

export function AdsPage() {
  const router = useRouter()
  const { settings, change } = useAdSettings()
  const unavailable = useAdsUnavailable()
  const exchange = useExchange()
  const backup = useSwitchState(backupIsSet)
  return (
    <SettingsPage title="Ad Skipping">
      <GroupedSection
        title="Skip"
        footer={
          unavailable === null
            ? HOW_IT_WORKS
            : `Ads can’t be found right now: ${unavailable}`
        }
      >
        {AD_SWITCHES.map((row) => (
          <SwitchRow
            key={row.key}
            title={row.title}
            line={row.body}
            on={settings?.[row.key] ?? null}
            onChange={(on) => change({ [row.key]: on })}
          />
        ))}
      </GroupedSection>
      <GroupedSection
        title="Results"
        footer="The log holds the last 500 skips. It stays on your phone unless you send it."
      >
        <LinkRow
          title="Ad Skipping Results"
          onPress={() => pushOnce(router, ACCOUNT_AD_RESULTS_HREF)}
        />
        <SkipLogRow />
      </GroupedSection>
      <GroupedSection title="Your Mac">
        {exchange === null ? (
          <LinkRow
            title="Last Exchange"
            line={exchangeDetail(null, Date.now())}
            onPress={() => pushOnce(router, ACCOUNT_SOUNDS_HREF)}
          />
        ) : (
          <FactRow
            title="Last Exchange"
            line={exchangeDetail(exchange, Date.now())}
          />
        )}
        <LinkRow
          title="GitHub Backup"
          line="Finds ads while your Mac is closed"
          value={backup === null ? undefined : backup ? "On" : "Off"}
          onPress={() => pushOnce(router, ACCOUNT_BACKUP_HREF)}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
