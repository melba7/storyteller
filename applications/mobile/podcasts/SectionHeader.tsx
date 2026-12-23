// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { SectionHeader as Heading } from "@/apple-look/SectionHeader"

/**
 * A section's bold title, as on the Books side, lined up with the page. With `onPress` it carries a
 * grey chevron and opens the section's page; without, it is a plain heading.
 */
export function SectionHeader({
  title,
  onPress,
}: {
  title: string
  onPress?: () => void
}) {
  return (
    <Heading
      title={title}
      className="px-safe-or-4 plus:px-safe-or-5 pt-7 pb-3"
      {...(onPress
        ? {
            onPress,
            accessibilityRole: "header" as const,
            accessibilityLabel: title,
          }
        : {})}
    />
  )
}
