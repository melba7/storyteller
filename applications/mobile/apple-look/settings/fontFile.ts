// LOFI-FORK: the name and the file of a font that is added (see FORK.md).
import { type CustomFont } from "@/database/preferencesTypes"

/** The name offered for a font file: "Atkinson-Hyperlegible_Regular.ttf" → "Atkinson Hyperlegible". */
export function offeredName(filename: string): string {
  return filename
    .replace(/\.[^.]*$/, "")
    .replace(/[-_ ]+/g, " ")
    .replace(/ (?:regular|variable(?:font.*)?)$/i, "")
    .trim()
}

/**
 * What is saved for a font. The type goes by the file's own ending: iOS often doesn't tell the kind
 * of a font file, and then a .ttf was kept as .otf. The app asks for the file by its address, where
 * the signs # ? and % mean something else, so the file's name has their numbers.
 */
export function fontEntry(name: string, picked: string): CustomFont {
  const type = /\.ttf$/i.test(picked) ? "ttf" : "otf"
  const file = name
    .replaceAll(" ", "_")
    .replace(/[#?%]/g, (sign) => `-${sign.charCodeAt(0)}`)
  return { name, type, filename: `${file}.${type}` }
}

/** What is wrong with a name, or null. Two fonts of one name would share one file. */
export function nameProblem(
  name: string,
  fonts: readonly CustomFont[],
): string | null {
  if (name === "") return "The font needs a name."
  if (/[/\\:]/.test(name)) return "A name can’t have / \\ or : in it."
  const taken = [
    "Literata",
    "OpenDyslexic",
    ...fonts.map((font) => font.name),
  ].some((other) => other.toLowerCase() === name.toLowerCase())
  return taken ? `There is already a font named “${name}”.` : null
}
