// LOFI-FORK: the podcasts section's screens (see FORK.md).
import {
  loadNotifyNew,
  loadSkipNotice,
  saveNotifyNew,
  saveSkipNotice,
} from "@/modules/podcasts/notificationsNative"

import { NoticeSwitch } from "./NoticeSwitch"

/** Profile's "Notify me about new episodes" switch. */
export function NotifyRow() {
  return (
    <NoticeSwitch
      title="Notify me about new episodes"
      body="One notification for each show, when it has something new."
      needs="To hear about new episodes"
      load={loadNotifyNew}
      save={saveNotifyNew}
    />
  )
}

/** Profile's switch for the notice on the locked phone when an ad was skipped. */
export function SkipNoticeRow() {
  return (
    <NoticeSwitch
      title="Tell me on the lock screen"
      body="When an ad is skipped while the phone is locked, a quiet notice says so for a minute. Touch and hold it for Undo."
      needs="To see on the lock screen that an ad was skipped"
      load={loadSkipNotice}
      save={saveSkipNotice}
    />
  )
}
