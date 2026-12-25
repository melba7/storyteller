// LOFI-FORK: the fonts one has added for the pages of books (see FORK.md).
import { File } from "expo-file-system"
import { Plus, Type } from "lucide-react-native"
import { Platform, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { FontLoader } from "@/components/FontLoader"
import { Text } from "@/components/ui/text"
import { type CustomFont } from "@/database/preferencesTypes"
import { EmptyState } from "@/podcasts/EmptyState"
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

  function remove(font: CustomFont) {
    if (!preferences) return
    const { typography, customFonts } = preferences
    if (typography.fontFamily === font.name) {
      void updatePreference({
        name: "typography",
        value: { ...typography, fontFamily: "Literata" },
      })
    }
    void updatePreference({
      name: "customFonts",
      value: customFonts.filter(({ name }) => name !== font.name),
    })
    const file = new File(getCustomFontUrl(font.filename))
    if (file.exists) file.delete()
  }

  return (
    <SettingsPage title="Custom Fonts">
      {fonts?.length === 0 ? (
        <EmptyState
          icon={Type}
          title="No Fonts of Your Own Yet"
          body="Add a font file (.ttf or .otf) to read your books in it."
        />
      ) : null}
      <GroupedSection
        footer={
          fonts?.length
            ? "Choose the font for your books under Reading. Swipe one to the left to delete it."
            : undefined
        }
      >
        {fonts?.map((font) => (
          <SwipeAway
            key={font.name}
            label={`Delete custom font ${font.name}`}
            onDelete={() => remove(font)}
          >
            <FontSample font={font} />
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
function FontSample({ font: { name } }: { font: CustomFont }) {
  return (
    <View className="gap-1 px-5 py-3" accessible>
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
  )
}
