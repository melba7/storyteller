// LOFI-FORK: where the listening stats of the Books half were. They are in the account sheet now,
// together with those of the podcasts (see FORK.md).
import { ToSheet } from "@/apple-look/settings/ToSheet"
import { ACCOUNT_STATS_HREF } from "@/modules/podcasts/routes"

export default function ListeningStatsScreen() {
  return <ToSheet href={ACCOUNT_STATS_HREF} />
}
