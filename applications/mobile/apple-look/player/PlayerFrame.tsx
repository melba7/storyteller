// LOFI-FORK: the frame both players are drawn in (see docs/POLISH-DESIGN.md, FORK.md).
import { StatusBar, useVerticalBarEdgeIOS } from "expo-status-bar"
import { type ReactNode, useState } from "react"
import { View, useWindowDimensions } from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { usePanelMorph } from "@/podcasts/usePanelMorph"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { PlayerGround, PlayerSpotProvider } from "./PlayerGround"
import { PlayerPanel, type PlayerPanelContent } from "./PlayerPanel"
import { PlayerPicture } from "./PlayerPicture"
import { type PlayerSecondLine, PlayerWords } from "./PlayerWords"
import { PullDown } from "./PullDown"
import { type PlayerColors, groundAt, groundImage } from "./playerColors"
import {
  HEAD_PICTURE,
  ROW,
  playerPlan,
  titleLinesFor,
  wordScale,
} from "./playerPlan"
import { useHalfFolded } from "@/apple-look/useHalfFolded"

export interface PlayerFrameProps {
  /** `playerColors(useCoverColors(cover, savedColour))`. */
  colors: PlayerColors
  /** The picture is smaller while nothing plays. */
  playing: boolean
  /** The picture's width over its height. 1 without it. */
  shape?: number
  /** Draws the picture at a size: the big one and the small one at the head of a panel. */
  picture: (width: number, height: number) => ReactNode
  /** The line over the title: the date, or the chapter. */
  over?: string | null | undefined
  title: string
  /** The line under the title: the show or the author, which it leads to. */
  second?: PlayerSecondLine | null | undefined
  /** A small picture beside the title, 60 points high. */
  mark?: ReactNode
  /** `PlayerTrack`, `PlayerTransport`, `PlayerVolume` (or a pill) and `PlayerRow`. */
  track: ReactNode
  transport: ReactNode
  /** Between the buttons and the last row, and how high it is. */
  middle?: { height: number; content: ReactNode } | null | undefined
  row: ReactNode
  /** What stands in the picture's place, or null for the picture. */
  panel: PlayerPanelContent | null
  /** Called by the small picture at the head of a panel: bring the big one back. */
  onPicture: () => void
  /** `<CloseButton>`, which looks as its place asks for. */
  close: ReactNode
  /** `<Menu actions={…}><MenuDots … /></Menu>`, in the strip or beside the title. */
  menu?: ReactNode
  /** Leaves the page: after a pull downwards, and for VoiceOver's scrub. */
  onClose: () => void
  testID?: string
}

/**
 * A picture and a block of controls, one above the other or at both sides of the fold
 * (`playerPlan`). The block stands still whatever happens: a panel takes only the picture's place,
 * and a longer title grows upwards. Text follows the phone's text size up to `WORDS_MAX_SCALE`.
 */
export function PlayerFrame(props: PlayerFrameProps) {
  const { colors, panel, title, middle, close, menu, shape = 1 } = props
  const frame = useWindowFrame()
  const insets = useSafeAreaInsets()
  const strip = useVerticalBarEdgeIOS()
  const bent = useHalfFolded()
  const { fontScale } = useWindowDimensions()
  const progress = usePanelMorph(panel !== null)
  // How many lines the title took when it was drawn. Until then it is a good guess.
  const [drawn, setDrawn] = useState({ title: "", width: 0, lines: 1 })

  const window = {
    width: frame.width,
    height: frame.height,
    insets: { ...insets, left: frame.left, right: frame.right },
    strip,
    bent,
    fontScale,
  }
  const middleHeight = middle?.height ?? 0
  const first = playerPlan(window, {
    titleLines: 1,
    shape,
    middle: middleHeight,
  })
  const wordsWidth =
    first.block.width -
    (strip === null && menu ? 56 : 0) -
    (props.mark ? 72 : 0)
  const titleLines =
    drawn.title === title && drawn.width === wordsWidth
      ? drawn.lines
      : titleLinesFor(title, wordsWidth, fontScale)
  const plan = playerPlan(window, { titleLines, shape, middle: middleHeight })

  const { beside, block, gaps, corner, grabber } = plan
  const covered = panel !== null && !beside
  const words = useAnimatedStyle(() => ({
    opacity: beside ? 1 : Math.max(0, 1 - 2 * progress.get()),
  }))
  const bars =
    strip !== null ? "strip" : corner !== null ? "corner" : ("top" as const)
  const headTop =
    plan.panel.top +
    (Math.max(HEAD_PICTURE, 46 * wordScale(fontScale)) - HEAD_PICTURE) / 2
  const footAt = (plan.panel.top + plan.panel.height) / frame.height

  return (
    <PullDown onClose={props.onClose}>
      <StatusBar style="light" />
      <PlayerGround colors={colors}>
        <PlayerSpotProvider
          value={{
            width: block.width,
            ground: groundAt(colors, plan.trackAt),
            beside,
            bars,
          }}
        >
          <View
            testID={props.testID}
            className="flex-1"
            style={{
              backgroundColor: colors.bottom,
              backgroundImage: groundImage(colors),
            }}
          >
            {plan.picture ? (
              <PlayerPicture
                place={plan.picture}
                head={{ x: plan.panel.left, y: headTop }}
                playing={props.playing}
                progress={progress}
              >
                {props.picture(plan.picture.width, plan.picture.height)}
              </PlayerPicture>
            ) : null}

            {panel ? (
              <PlayerPanel
                panel={panel}
                place={plan.panel}
                beside={beside}
                picture={props.picture}
                title={title}
                second={props.second}
                menu={bars === "strip" ? null : menu}
                progress={progress}
                fontScale={fontScale}
                fadeTo={groundAt(colors, footAt)}
                onPicture={props.onPicture}
              />
            ) : null}

            <View
              pointerEvents="box-none"
              className="absolute"
              style={{ ...block }}
            >
              <Animated.View
                style={words}
                pointerEvents={covered ? "none" : "auto"}
                accessibilityElementsHidden={covered}
                importantForAccessibility={
                  covered ? "no-hide-descendants" : "auto"
                }
              >
                <PlayerWords
                  over={props.over}
                  title={title}
                  second={props.second}
                  lines={plan.titleLines}
                  onLines={(lines) => {
                    if (
                      drawn.title !== title ||
                      drawn.width !== wordsWidth ||
                      drawn.lines !== lines
                    ) {
                      setDrawn({ title, width: wordsWidth, lines })
                    }
                  }}
                  picture={props.mark}
                  menu={bars === "strip" ? null : menu}
                />
              </Animated.View>
              {props.track}
              <View style={{ marginTop: gaps.buttons, height: ROW.buttons }}>
                {props.transport}
              </View>
              {middle ? (
                <View style={{ marginTop: gaps.middle, height: middle.height }}>
                  {middle.content}
                </View>
              ) : null}
              <View style={{ marginTop: gaps.row, height: ROW.last }}>
                {props.row}
              </View>
            </View>

            {corner ? (
              <>
                <At x={corner.x} y={corner.close}>
                  {close}
                </At>
                {corner.menu !== null && menu ? (
                  <At x={corner.x} y={corner.menu}>
                    {menu}
                  </At>
                ) : null}
              </>
            ) : grabber !== null ? (
              <At x={frame.width / 2} y={grabber}>
                {close}
              </At>
            ) : null}
          </View>
        </PlayerSpotProvider>
      </PlayerGround>
    </PullDown>
  )
}

/** Puts something by its middle. */
function At({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: x - 100,
        top: y - 40,
        width: 200,
        height: 80,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </View>
  )
}
