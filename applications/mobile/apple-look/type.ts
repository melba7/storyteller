// LOFI-FORK: the app's text styles (see docs/POLISH-DESIGN.md, FORK.md).
//
// Thirteen styles, no others: `<Text variant="rowTitle">`. The sizes in the comments are what Mo
// sees: Mo's phone has text one step larger and React Native grows every size by 1.118, so the
// numbers in the classes are divided by that. The line heights are cut and not rounded, because
// iOS leaves out the last line of a text that is a hair higher than its box.

export const TYPE = {
  /** 30 bold. The title of a tab or a list where the bars stand at the side. */
  pageTitle: "text-[26.83px] leading-[32.2px] font-bold",
  /** 36 bold. The same upright and on an iPhone. */
  pageTitleTall: "text-[32.2px] leading-[38.46px] font-bold",
  /** 24 regular. The featured show on New. */
  headline: "text-[21.46px] leading-[25.04px] font-normal",
  /** 22 semibold. Shelves, "Episodes", the name in a player. */
  heading: "text-[19.67px] leading-[25.04px] font-semibold",
  /** 19 semibold. Rows, big pills. */
  rowTitle: "text-[16.99px] leading-[21.46px] font-semibold",
  /** 19 regular. Running text, settings rows. */
  body: "text-[16.99px] leading-[21.46px] font-normal",
  /** 18 regular. Rows of the queue. */
  queueTitle: "text-[16.1px] leading-[20.57px] font-normal",
  /** 17 semibold, set tighter. Big cards. */
  cardTitle: "text-[15.2px] leading-[17.88px] font-semibold",
  /** 17 regular. A row's text, the line under a heading. */
  second: "text-[15.2px] leading-[19.67px] font-normal",
  /** 15 semibold. Small pills. */
  pill: "text-[13.41px] leading-[17.88px] font-semibold",
  /** 15 medium. The first line under a cover. */
  coverName: "text-[13.41px] leading-[17.88px] font-medium",
  /** 15 regular. The second line under a cover, a group's explanation. */
  caption: "text-[13.41px] leading-[17.88px] font-normal",
  /** 14 medium. Times in a player. */
  time: "text-[12.52px] leading-[16.99px] font-medium",
  /** 13 semibold. Date lines. */
  date: "text-[11.62px] leading-[16.1px] font-semibold",
} as const

export type TypeStyle = keyof typeof TYPE

/** The styles that VoiceOver reads as headings. */
export const HEADING_STYLES: readonly TypeStyle[] = [
  "pageTitle",
  "pageTitleTall",
  "heading",
]
