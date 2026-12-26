// LOFI-FORK: the windows the players' layout is tested with (see FORK.md).
import { type PlayerWindow } from "./playerPlan"

const none = { top: 0, bottom: 0, left: 0, right: 0 }

/** Mo's iPhone Duo in every position, and an iPhone. */
export const WINDOWS = {
  closed: {
    width: 466,
    height: 678,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  closedSide: {
    width: 678,
    height: 466,
    insets: { ...none, bottom: 21, left: 84 },
    strip: "leading",
    bent: false,
    fontScale: 1.118,
  },
  closedSideRight: {
    width: 678,
    height: 466,
    insets: { ...none, bottom: 21, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  open: {
    width: 951,
    height: 669,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  openTall: {
    width: 669,
    height: 951,
    insets: { ...none, top: 58, bottom: 21 },
    strip: null,
    bent: false,
    fontScale: 1.118,
  },
  half: {
    width: 951,
    height: 669,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: true,
    fontScale: 1.118,
  },
  halfTall: {
    width: 669,
    height: 951,
    insets: { ...none, top: 58, bottom: 21 },
    strip: null,
    bent: true,
    fontScale: 1.118,
  },
  splitLeft: {
    width: 471,
    height: 669,
    insets: { ...none, left: 84 },
    strip: "leading",
    bent: false,
    fontScale: 1.118,
  },
  iphone: {
    width: 402,
    height: 874,
    insets: { ...none, top: 62, bottom: 34 },
    strip: null,
    bent: false,
    fontScale: 1,
  },
  iphoneSide: {
    width: 874,
    height: 402,
    insets: { ...none, bottom: 21, left: 62, right: 62 },
    strip: null,
    bent: false,
    fontScale: 1,
  },
} as const satisfies Record<string, PlayerWindow>
