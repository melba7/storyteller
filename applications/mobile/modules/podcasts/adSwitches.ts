// LOFI-FORK: the podcasts section's ads (see FORK.md).
//
// The words on the four ad switches in Settings, in the order they are shown.
import type { AdSkipSettings } from "./index"

export type AdSwitchRow = {
  key: keyof AdSkipSettings
  title: string
  body: string
}

export const AD_SWITCHES: readonly AdSwitchRow[] = [
  {
    key: "skipAds",
    title: "Sponsor Ads",
    body: "Paid for by other companies",
  },
  {
    key: "skipOwnPlugs",
    title: "The Hosts’ Own Plugs",
    body: "Patreon, merch, a review",
  },
  {
    key: "skipPromos",
    title: "Promos",
    body: "Other shows, live events, subscriptions",
  },
  {
    key: "skipCredits",
    title: "Intros and Credits",
    body: "Music and thanks at the start and end",
  },
]
