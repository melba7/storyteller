import { OwnSheet } from "@/apple-look/settings/OwnSheet"
import { ThemesPage } from "@/apple-look/settings/ThemesPage"

/** The themes over the reader. In Settings the same page lies in the account sheet's own stack. */
export default function CustomThemeListScreen() {
  return (
    <OwnSheet>
      <ThemesPage editor="/custom-theme" />
    </OwnSheet>
  )
}
