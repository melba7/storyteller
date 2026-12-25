import { LogPage } from "@/apple-look/settings/LogPage"
import { OwnSheet } from "@/apple-look/settings/OwnSheet"

/** The log as a page of its own. In Profile it lies in the account sheet's own stack. */
export default function LogModal() {
  return (
    <OwnSheet>
      <LogPage />
    </OwnSheet>
  )
}
