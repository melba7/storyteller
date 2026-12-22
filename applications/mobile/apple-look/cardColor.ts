// LOFI-FORK: the cards of grouped lists stand out in dark themes too (see FORK.md).

/** How much of the text's colour a raised surface has in it, as the themes' `secondary` does. */
const STEP = 0x19 / 0xff

/** The red, green and blue of a "#rrggbb" colour. */
function channels(color: string) {
  const parts = /^#(..)(..)(..)/
    .exec(color)
    ?.slice(1)
    .map((part) => parseInt(part, 16))
  return parts?.every((part) => !Number.isNaN(part)) ? parts : undefined
}

/**
 * The colour of a card on a grouped page. In light mode the page is grey, so the card has the
 * theme's own background. In dark mode the page has that background, so the card is a step from
 * it towards the text's colour, as Apple's dark grey cards are on black.
 */
export function cardColor(
  theme: { background: string; foreground: string },
  dark: boolean,
): string {
  const text = channels(theme.foreground)
  const card =
    dark && text
      ? channels(theme.background)?.map((part, i) =>
          Math.round(part + (text[i]! - part) * STEP),
        )
      : undefined
  if (!card) return theme.background
  return `#${card.map((part) => part.toString(16).padStart(2, "0")).join("")}`
}
