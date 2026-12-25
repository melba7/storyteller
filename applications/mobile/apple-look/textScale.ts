// LOFI-FORK: symbols that grow with the words beside them (see FORK.md).
import { PixelRatio } from "react-native"

/**
 * A symbol's size where it stands beside words, which iOS lets grow. `most` is the words' own
 * `maxFontSizeMultiplier` (2 for every text of the app that does not say another).
 */
export function besideWords(size: number, most = 2): number {
  return size * Math.min(most, PixelRatio.getFontScale())
}
