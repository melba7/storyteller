// LOFI-FORK: the fonts one has added for the pages of books (see FORK.md).
import { File } from "expo-file-system"
import { Check, Plus, Type } from "lucide-react-native"
import { Platform, Pressable, View } from "react-native"

import { GroupedSection, useRowSymbols } from "@/apple-look/GroupedList"
import { useTone } from "@/apple-look/Tone"
import { FontLoader } from "@/components/FontLoader"
import { Text } from "@/components/ui/text"
import { type CustomFont } from "@/database/preferencesTypes"
import { EmptyState } from "@/podcasts/EmptyState"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick } from "@/podcasts/haptics"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"
import { getCustomFontUrl } from "@/store/persistence/fonts"

import { SettingsPage } from "./SettingsPage"
import { SwipeAway } from "./SwipeAway"
import { ActionRow } from "./rows"
import { useAddFont } from "./useAddFont"

export function FontsPage() {
  const { data: preferences } = useGetGlobalPreferencesQuery()
  const [updatePreference] = useUpdateGlobalPreferenceMutation()
  const addFont = useAddFont()
  const fonts = preferences?.customFonts
  const inUse = preferences?.typography.fontFamily

  function choose(fontFamily: string) {
    if (!preferences) return
    const { typography } = preferences
    void updatePreference({
      name: "typography",
      value: { ...typography, fontFamily },
    })
  }

  function remove(font: CustomFont) {
    if (!preferences) return
    const { customFonts } = preferences
    if (inUse === font.name) choose("Literata")
    void updatePreference({
      name: "customFonts",
      value: customFonts.filter(({ name }) => name !== font.name),
    })
    const file = new File(getCustomFontUrl(font.filename))
    if (file.exists) file.delete()
  }

  // iOS has the page's one button in its empty state.
  if (fonts?.length === 0 && Platform.OS === "ios") {
    return (
      <SettingsPage title="Custom Fonts">
        <EmptyState
          icon={Type}
          title="No Fonts of Your Own Yet"
          body="Add a font file (.ttf or .otf) to read your books in it."
          action={{ label: "Add Font", onPress: () => void addFont() }}
        />
      </SettingsPage>
    )
  }

  return (
    <SettingsPage title="Custom Fonts">
      <GroupedSection
        footer={
          fonts?.length
            ? "Tap a font to read your books in it. Swipe it to the left to delete it."
            : undefined
        }
      >
        {fonts?.map((font) => (
          <SwipeAway
            key={font.name}
            label={`Delete custom font ${font.name}`}
            onDelete={() => remove(font)}
          >
            <FontRow
              name={font.name}
              inUse={font.name === inUse}
              onPress={() => {
                pick()
                choose(font.name)
              }}
            />
          </SwipeAway>
        ))}
        {Platform.OS === "ios" ? (
          <ActionRow
            title="Add Font"
            label="Add custom font"
            symbol={{ name: "plus", fallback: Plus }}
            onPress={() => void addFont()}
          />
        ) : (
          <FontLoader />
        )}
      </GroupedSection>
    </SettingsPage>
  )
}

/** The font's name and a line of all its letters, both in the font itself. */
function FontRow({
  name,
  inUse,
  onPress,
}: {
  name: string
  inUse: boolean
  onPress: () => void
}) {
  const { accent } = useTone()
  const { symbol } = useRowSymbols()
  return (
    <Pressable
      className="active:bg-foreground/10 flex-row items-center gap-3 px-5 py-3"
      accessibilityRole="button"
      accessibilityState={{ selected: inUse }}
      accessibilityLabel={name}
      onPress={onPress}
    >
      <View className="flex-1 gap-1">
        <Text variant="body" style={{ fontFamily: name }}>
          {name}
        </Text>
        <Text
          variant="second"
          className="text-muted-foreground"
          style={{ fontFamily: name }}
        >
          The quick brown fox jumps over the lazy dog.
        </Text>
      </View>
      {inUse ? (
        <SFIcon
          name="checkmark"
          fallback={Check}
          size={symbol - 4}
          weight="semibold"
          color={accent}
        />
      ) : null}
    </Pressable>
  )
}
