// LOFI-FORK: adding a font file, with iOS's own questions (see FORK.md). Upstream's dialog for it
// (components/FontLoader.tsx) stays for the other systems.
import * as DocumentPicker from "expo-document-picker"
import * as FileSystem from "expo-file-system/legacy"
import * as Fonts from "expo-font"
import { Alert } from "react-native"

import { getPreference } from "@/database/preferences"
import { describeError } from "@/describeError"
import { useUpdateGlobalPreferenceMutation } from "@/store/localApi"
import {
  ensureFontsDirectory,
  getCustomFontUrl,
} from "@/store/persistence/fonts"

import { fontEntry, nameProblem, offeredName } from "./fontFile"

const FONT_FILES = [
  "application/x-font-ttf",
  "font/ttf",
  "application/x-font-otf",
  "font/otf",
]

/** Opens the Files app and asks for the font's name. What went wrong is told in an alert. */
export function useAddFont() {
  const [updatePreference] = useUpdateGlobalPreferenceMutation()

  async function save(
    picked: DocumentPicker.DocumentPickerAsset,
    name: string,
  ) {
    const fonts = await getPreference("customFonts")
    const problem = nameProblem(name, fonts)
    if (problem) {
      askName(picked, name, problem)
      return
    }
    const font = fontEntry(name, picked.name)
    const uri = getCustomFontUrl(font.filename)
    await ensureFontsDirectory()
    await FileSystem.copyAsync({ from: picked.uri, to: uri })
    // Before it is saved: a file that is no font must not get into the list.
    await Fonts.loadAsync({ [name]: { uri } })
    await updatePreference({ name: "customFonts", value: [...fonts, font] })
  }

  function askName(
    picked: DocumentPicker.DocumentPickerAsset,
    name: string,
    problem?: string,
  ) {
    Alert.prompt(
      "Font Name",
      problem ?? "It is shown under Reading.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Add",
          onPress: (typed?: string) =>
            void save(picked, (typed ?? "").trim()).catch((error: unknown) =>
              Alert.alert("The Font Couldn't Be Added", describeError(error)),
            ),
        },
      ],
      "plain-text",
      name,
    )
  }

  return async () => {
    const { assets } = await DocumentPicker.getDocumentAsync({
      type: FONT_FILES,
      copyToCacheDirectory: true,
    })
    const picked = assets?.[0]
    if (picked) askName(picked, offeredName(picked.name))
  }
}
