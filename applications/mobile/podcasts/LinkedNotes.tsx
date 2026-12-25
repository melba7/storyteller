// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Linking } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { splitNotes } from "@/modules/podcasts/episodeLook"

function open(url: string) {
  // A link the phone can't open is ignored; there is nothing useful to tell the listener.
  Linking.openURL(url).catch(() => {})
}

/**
 * An episode's notes as selectable text, with each http(s) link pressable. The player gives its
 * own colours, because its sheet is coloured by the artwork.
 */
export function LinkedNotes({
  notes,
  color,
  linkColor,
}: {
  notes: string
  color?: string
  linkColor?: string
}) {
  const tone = useTone()
  return (
    <Text selectable variant="second" style={{ color: color ?? tone.ink }}>
      {splitNotes(notes).map((part, index) =>
        part.type === "link" ? (
          <Text
            key={index}
            variant="second"
            style={{ color: linkColor ?? tone.accent }}
            accessibilityRole="link"
            onPress={() => open(part.url)}
          >
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  )
}
