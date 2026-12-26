// The positions of look.sh's phones (see README.md): how far the iPhone Duo is unfolded, how it is
// held, and the two halves of Split View. Nothing in here touches a simulator.

/**
 * Split View, as a person makes it: a finger takes the app by the line at the bottom of the open
 * phone and puts it down at one side, and iOS shows the Home Screen beside it. To get the whole
 * screen back, the finger moves the handle between the two halves to the far edge. Places are
 * points of the open phone (951 x 669), each with the seconds it takes to get there.
 */
const intoHalf = (side) => ({
  // 4 is dtuhidd's number for the edge below the line.
  edge: 4,
  path: [
    [475, 667, 0],
    [475, 607, 0.35],
    [475, 607, 0.5],
    [side, 335, 0.9],
    [side, 335, 0.8],
  ],
})
const outOfHalf = (side) => ({
  edge: 0,
  path: [
    [475, 335, 0],
    [475, 335, 0.2],
    [side, 335, 0.7],
    [side, 335, 0.2],
  ],
})

const OPEN = { hinge: 180, turn: "portrait", screen: "2007x2853" }
/**
 * The phone's positions, in the order in which each takes one fold or one turn from the one before.
 * `hinge` is the fold's angle, `turn` how the phone is held, `screen` the size of the screen that
 * is on then. In Split View the app has the `part` of the screen's width, and the other half is not
 * in its pictures. "phone" is an ordinary iPhone, which has no fold.
 */
export const POSITIONS = {
  closed: { hinge: 0, turn: "portrait", screen: "1398x2034" },
  half: { hinge: 130, turn: "portrait", screen: "2007x2853" },
  open: OPEN,
  "open-tall": { ...OPEN, turn: "landscape-left" },
  "half-tall": { hinge: 130, turn: "landscape-left", screen: "2007x2853" },
  "closed-side": { hinge: 0, turn: "landscape-left", screen: "1398x2034" },
  "split-left": {
    ...OPEN,
    into: intoHalf(60),
    out: outOfHalf(940),
    part: [0, 470 / 951],
  },
  "split-right": {
    ...OPEN,
    into: intoHalf(891),
    out: outOfHalf(11),
    part: [481 / 951, 1],
  },
}
export const PHONE_POSITIONS = {
  phone: { turn: "portrait" },
  "phone-side": { turn: "landscape-left" },
}
