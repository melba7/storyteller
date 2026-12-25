// LOFI-FORK: the Settings page Notifications (see FORK.md).
import { GroupedSection } from "@/apple-look/GroupedList"
import {
  loadNotifyNew,
  loadSkipNotice,
  saveNotifyNew,
  saveSkipNotice,
} from "@/modules/podcasts/notificationsNative"

import { NoticeRow } from "./NoticeRow"
import { SettingsPage } from "./SettingsPage"

export function NotificationsPage() {
  return (
    <SettingsPage title="Notifications">
      <GroupedSection footer="A show can have its own choice, in its settings. Hold the note of a skipped ad to undo it.">
        <NoticeRow
          title="New Episodes"
          line="One for each show with something new"
          needs="To hear about new episodes"
          load={loadNotifyNew}
          save={saveNotifyNew}
        />
        <NoticeRow
          title="Skipped Ad"
          line="A quiet note on the lock screen"
          needs="To see on the lock screen that an ad was skipped"
          load={loadSkipNotice}
          save={saveSkipNotice}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
