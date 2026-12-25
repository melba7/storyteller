// LOFI-FORK: the podcasts section's category colours (see FORK.md).
import { blendOver } from "./artworkTint"

/**
 * One colour per Apple category id, as full as those of Apple Podcasts' Search tiles, and each just
 * deep enough for the white name on it (3 to 1, what bold words need).
 */
export const CATEGORY_COLORS: Readonly<Record<string, string>> = {
  "1301": "#d6338a", // Arts
  "1321": "#2468e8", // Business
  "1303": "#e07400", // Comedy
  "1304": "#0b929e", // Education
  "1483": "#8a3fe0", // Fiction
  "1511": "#5a6b8a", // Government
  "1512": "#e8352a", // Health & Fitness
  "1487": "#b85c18", // History
  "1305": "#e8518f", // Kids & Family
  "1502": "#139a5a", // Leisure
  "1310": "#e3264c", // Music
  "1489": "#0f86ea", // News
  "1314": "#1489c0", // Religion & Spirituality
  "1533": "#0f9a26", // Science
  "1324": "#e85010", // Society & Culture
  "1545": "#559a00", // Sports
  "1318": "#3350f0", // Technology
  "1488": "#a3162e", // True Crime
  "1309": "#44444f", // TV & Film
}

const FALLBACK = "#6b6b73"

/**
 * A tile's colours for a category: `to` is its colour, on which the name stands, `from` a little
 * light at the top, and `symbol` the shade of the large symbol there.
 */
export function categoryColors(id: string): {
  from: string
  to: string
  symbol: string
} {
  const to = CATEGORY_COLORS[id] ?? FALLBACK
  return {
    from: blendOver("#ffffff", to, 0.1),
    to,
    symbol: blendOver("#ffffff", to, 0.38),
  }
}
