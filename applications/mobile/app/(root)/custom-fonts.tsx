import { FontsPage } from "@/apple-look/settings/FontsPage"
import { OwnSheet } from "@/apple-look/settings/OwnSheet"

/** The fonts over the reader. In Profile the same page lies in the account sheet's own stack. */
export default function CustomFontListScreen() {
  return (
    <OwnSheet>
      <FontsPage />
    </OwnSheet>
  )
}
