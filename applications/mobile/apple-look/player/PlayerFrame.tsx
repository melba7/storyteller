// LOFI-FORK: the frame both players are drawn in (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useDeferredValue } from "react"
import { View } from "react-native"
import {
  LayoutAnimationConfig,
  useAnimatedStyle,
} from "react-native-reanimated"

import { ToastHost } from "@/apple-look/Toast"
import { usePanelMorph } from "@/podcasts/usePanelMorph"

import { PlayerBlock, type PlayerBlockContent } from "./PlayerBlock"
import { PlayerPanel, type PlayerPanelContent } from "./PlayerPanel"
import { PlayerPicture } from "./PlayerPicture"
import { PlayerStage } from "./PlayerStage"
import { SmallPicture } from "./SmallPicture"
import { type PlayerColors, groundAt } from "./playerColors"
import { HEAD_PICTURE, ROW, headHeight } from "./playerPlan"
import { usePlayerPlan } from "./usePlayerPlan"

export interface PlayerFrameProps extends PlayerBlockContent {
  /** `playerColors(useCoverColors(cover, savedColour))`. */
  colors: PlayerColors
  /** The picture is smaller while nothing plays. */
  playing: boolean
  /** The picture's width over its height. 1 without it. */
  shape?: number
  /** Draws the picture at a size: the big one, and the small one while a panel has its place. */
  picture: (width: number, height: number) => ReactNode
  /** What stands in the picture's place, or null for the picture. */
  panel: PlayerPanelContent | null
  /** Called by the small picture: bring the big one back. */
  onPicture: () => void
  /** Shows Up Next, after a tap on the short line that says what came to it. None while it is there. */
  onUpNext?: (() => void) | undefined
  /** `<CloseButton>`, which looks as its place asks for. */
  close: ReactNode
  /** `<Menu actions={…}><MenuDots … /></Menu>`, in the strip or beside the title. */
  menu?: ReactNode
  /** Leaves the page: after a pull downwards, and for VoiceOver's scrub. */
  onClose: () => void
  testID?: string
}

/** The big picture's shadow (`COVER_SHADOW`) by the size of the small one over the words. */
const SMALL_SHADOW = "0px 1px 8px rgba(0, 0, 0, 0.15)"

/**
 * A picture and a block of controls, one above the other or at both sides of the fold
 * (`playerPlan`). The block stands still whatever happens: a panel takes only the picture's place,
 * and a longer title grows upwards. The picture stands over the words then, or at the panel's head.
 * Text follows the phone's text size up to `WORDS_MAX_SCALE`.
 */
export function PlayerFrame(props: PlayerFrameProps) {
  const { colors, panel } = props
  const progress = usePanelMorph(panel !== null)
  // A player that opens with a panel beside it has its controls and the panel's head in the first
  // picture. The list, and the big picture that nobody sees behind it, come with the second.
  const second = useDeferredValue(true, false)
  const laid = usePlayerPlan({
    colors,
    title: props.title,
    shape: props.shape ?? 1,
    middle: !!props.middle,
    mark: !!props.mark,
    menu: !!props.menu,
  })
  const { window, plan, spot } = laid
  const { apart, picture, cover } = plan
  const words = useAnimatedStyle(() => ({
    opacity: apart ? 1 : Math.max(0, 1 - 2 * progress.get()),
  }))
  // In the strip, or in the row of the title.
  const inRow = spot.bars === "strip" ? null : props.menu
  const head = headHeight(window.fontScale)
  const footAt = (plan.panel.top + plan.panel.height) / window.height

  return (
    <PlayerStage
      colors={colors}
      laid={laid}
      close={props.close}
      menu={props.menu}
      onClose={props.onClose}
      testID={props.testID}
    >
      {picture && (second || !panel) ? (
        <PlayerPicture
          place={picture}
          small={
            cover ?? {
              left: plan.panel.left,
              top: plan.panel.top + (head - HEAD_PICTURE) / 2,
              height: HEAD_PICTURE,
            }
          }
          over={cover !== null}
          playing={props.playing}
          progress={progress}
        >
          {props.picture(picture.width, picture.height)}
        </PlayerPicture>
      ) : null}

      {/* A panel that is there from the start does not fade in. */}
      <LayoutAnimationConfig skipEntering>
        {panel ? (
          <PlayerPanel
            panel={panel}
            place={plan.panel}
            apart={apart}
            picture={cover ? null : props.picture}
            title={props.title}
            second={props.second}
            menu={inRow}
            progress={progress}
            head={head}
            fadeTo={groundAt(colors, footAt)}
            listed={second}
            onPicture={props.onPicture}
          />
        ) : null}
      </LayoutAnimationConfig>

      {/* It stays while the big picture is there, so that each takes over from the other. */}
      {cover && (second || panel) ? (
        <View
          className="absolute"
          style={{ left: cover.left, top: cover.top }}
          pointerEvents={panel ? "box-none" : "none"}
          accessibilityElementsHidden={!panel}
          importantForAccessibility={panel ? "auto" : "no-hide-descendants"}
        >
          <SmallPicture
            height={cover.height}
            shadow={SMALL_SHADOW}
            progress={progress}
            onPress={props.onPicture}
          >
            {props.picture(cover.width, cover.height)}
          </SmallPicture>
        </View>
      ) : null}

      <PlayerBlock
        plan={plan}
        content={props}
        menu={inRow}
        onLines={laid.onLines}
        covered={panel !== null && !apart}
        words={words}
      />

      {/* "Removed from Up Next · Undo", over the last row and not over the words. */}
      <View
        pointerEvents="box-none"
        className="absolute inset-y-0"
        style={{ left: plan.block.left, width: plan.block.width }}
      >
        <ToastHost
          bottom={plan.block.bottom + ROW.last + 8}
          onUpNext={props.onUpNext}
        />
      </View>
    </PlayerStage>
  )
}
