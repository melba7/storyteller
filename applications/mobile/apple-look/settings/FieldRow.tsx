// LOFI-FORK: a field to type in, as a row of a settings group (see FORK.md).
import { TextInput, type TextInputProps, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

/**
 * The words stand where a row's title stands, without a box in the box. What is wrong with them is
 * said in red right under them.
 */
export function FieldRow({
  label,
  problem = null,
  ...field
}: Omit<TextInputProps, "className" | "style"> & {
  /** What the field is for, for VoiceOver. */
  label: string
  problem?: string | null
}) {
  const { quiet, accent } = useTone()
  return (
    <View className="justify-center px-5 py-1.5">
      <TextInput
        className={cn(
          "text-foreground text-[16.99px] leading-[21.46px]",
          // iOS starts the words of a field with more lines at its top, not in its middle.
          field.multiline ? "py-2" : "min-h-10 py-1",
        )}
        accessibilityLabel={label}
        placeholderTextColor={quiet}
        selectionColor={accent}
        maxFontSizeMultiplier={2}
        {...field}
      />
      {problem ? (
        <Text
          variant="caption"
          className="text-destructive pb-1.5"
          accessibilityLiveRegion="polite"
        >
          {problem}
        </Text>
      ) : null}
    </View>
  )
}
