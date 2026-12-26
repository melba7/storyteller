// LOFI-FORK: a page of the account sheet (see FORK.md).
import { ThemesPage } from "@/apple-look/settings/ThemesPage"
import { ACCOUNT_THEME_HREF } from "@/apple-look/settings/places"

export default function Screen() {
  return <ThemesPage editor={ACCOUNT_THEME_HREF} />
}
