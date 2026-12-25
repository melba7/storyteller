// LOFI-FORK: the wide rounded button, such as Listen and Read (see FORK.md).
//
// New pages take `MainPill` and `RoundButton` (apple-look/Buttons.tsx). This one looks the same and
// stands where two pills share a row.
import { useCSSVariable } from "uniwind"

import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"
import { type SFIconProps } from "@/podcasts/sfIcon.types"

import { BUTTON } from "./look"
import { besideWords } from "./textScale"

/**
 * A 48 pt pill. "filled" is the main action, "tinted" the second one, and "onColor" is white,
 * for a card in a cover's colour: pass that colour as `ink`. Give it `className="flex-1"` in a
 * row.
 */
export function PillButton({
  label,
  icon,
  tone,
  ink,
  onPress,
  accessibilityLabel,
  className,
  testID,
}: {
  label: string
  icon?: Pick<SFIconProps, "name" | "fallback" | "filled">
  tone: "filled" | "tinted" | "onColor"
  /** The words' colour on a white pill. */
  ink?: string
  onPress: () => void
  accessibilityLabel: string
  className?: string
  testID?: string
}) {
  const [primary, fill, onFill, quiet] = useCSSVariable([
    "--color-primary",
    "--color-primary-fill",
    "--color-primary-fill-foreground",
    "--color-accent",
  ]) as [string, string, string, string]
  const { color, ground } = {
    filled: { color: onFill, ground: fill },
    tinted: { color: primary, ground: quiet },
    onColor: { color: ink ?? "#111111", ground: "#ffffff" },
  }[tone]
  return (
    <PressableScale
      size="button"
      {...(className ? { className } : {})}
      {...(testID ? { testID } : {})}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        minHeight: BUTTON.height,
        paddingHorizontal: 16,
        borderRadius: BUTTON.height / 2,
        backgroundColor: ground,
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    >
      {icon ? (
        <SFIcon
          {...icon}
          size={besideWords(16, 1.3)}
          weight="semibold"
          color={color}
        />
      ) : null}
      <Text
        variant="rowTitle"
        className="shrink"
        // "Downloading · 45%" counts up: its digits keep one width, so the words stay put.
        style={{ color, fontVariant: ["tabular-nums"] }}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </PressableScale>
  )
}
