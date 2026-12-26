import { ToSheet } from "@/apple-look/settings/ToSheet"
import { ACCOUNT_LOG_HREF } from "@/apple-look/settings/places"

/** The original's address of the log. Its page lies in the account sheet, with a way back to it. */
export default function LogScreen() {
  return <ToSheet href={ACCOUNT_LOG_HREF} />
}
