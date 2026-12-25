// LOFI-FORK: the frame both players are drawn in (see docs/POLISH-DESIGN.md, FORK.md).
import { StatusBar } from "expo-status-bar"
import { type ReactNode } from "react"
import { View } from "react-native"
import { useAnimatedStyle } from "react-native-reanimated"

import { ToastHost } from "@/apple-look/Toast"
import { usePanelMorph } from "@/podcasts/usePanelMorph"

import { At, PlayerBlock, type PlayerBlockContent } from "./PlayerBlock"
import { PlayerGround, PlayerSpotProvider } from "./PlayerGround"
import { PlayerPanel, type PlayerPanelContent } from "./PlayerPanel"
import { PlayerPicture } from "./PlayerPicture"
import { PullDown } from "./PullDown"
import { type PlayerColors, groundAt, groundImage } from "./playerColors"
import { HEAD_PICTURE, ROW, headHeight } from "./playerPlan"
import { usePlayerPlan } from "./usePlayerPlan"

export interface PlayerFrameProps extends PlayerBlockContent {
  /** `playerColors(useCoverColors(cover, savedColour))`. */
  colors: PlayerColors
  /** The picture is smaller while nothing plays. */
  playing: boolean
  /** The picture's width over its height. 1 without it. */
  shape?: number
  /** Draws the picture at a size: the big one and the small one at the head of a panel. */
  picture: (width: number, height: number) => ReactNode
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
  const { colors, panel, close } = props
  const progress = usePanelMorph(panel !== null)
  const { window, plan, spot, onLines } = usePlayerPlan({
    colors,
    title: props.title,
    shape: props.shape ?? 1,
    middle: props.middle?.height ?? 0,
    mark: !!props.mark,
    menu: !!props.menu,
  })
  const { beside, picture, corner, grabber } = plan
  const words = useAnimatedStyle(() => ({
    opacity: beside ? 1 : Math.max(0, 1 - 2 * progress.get()),
  }))
  // In the strip, or in the row of the title.
  const inRow = spot.bars === "strip" ? null : props.menu
  const head = headHeight(window.fontScale)
  const footAt = (plan.panel.top + plan.panel.height) / window.height

  return (
    <PullDown onClose={props.onClose}>
      <StatusBar style="light" />
      <PlayerGround colors={colors}>
        <PlayerSpotProvider value={spot}>
          <View
            testID={props.testID}
            className="flex-1"
            style={{
              backgroundColor: colors.bottom,
              backgroundImage: groundImage(colors),
            }}
          >
            {picture ? (
              <PlayerPicture
                place={picture}
                head={{
                  x: plan.panel.left,
                  y: plan.panel.top + (head - HEAD_PICTURE) / 2,
                }}
                playing={props.playing}
                progress={progress}
              >
                {props.picture(picture.width, picture.height)}
              </PlayerPicture>
            ) : null}

            {panel ? (
              <PlayerPanel
                panel={panel}
                place={plan.panel}
                beside={beside}
                picture={props.picture}
                title={props.title}
                second={props.second}
                menu={inRow}
                progress={progress}
                head={head}
                fadeTo={groundAt(colors, footAt)}
                onPicture={props.onPicture}
              />
            ) : null}

            <PlayerBlock
              plan={plan}
              content={props}
              menu={inRow}
              onLines={onLines}
              covered={panel !== null && !beside}
              words={words}
            />

            {corner ? (
              <>
                <At x={corner.x} y={corner.close}>
                  {close}
                </At>
                {corner.menu !== null && props.menu ? (
                  <At x={corner.x} y={corner.menu}>
                    {props.menu}
                  </At>
                ) : null}
              </>
            ) : grabber !== null ? (
              <At x={window.width / 2} y={grabber}>
                {close}
              </At>
            ) : null}

            {/* "Removed from Up Next · Undo", over the last row and not over the words. */}
            <View
              pointerEvents="box-none"
              className="absolute inset-y-0"
              style={{ left: plan.block.left, width: plan.block.width }}
            >
              <ToastHost bottom={plan.block.bottom + ROW.last + 8} />
            </View>
          </View>
        </PlayerSpotProvider>
      </PlayerGround>
    </PullDown>
  )
}
