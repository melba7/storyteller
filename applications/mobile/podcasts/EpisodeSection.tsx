// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { useHalf } from "@/apple-look/Halves"
import { SectionHeader } from "@/apple-look/SectionHeader"
import { useTone } from "@/apple-look/Tone"
import { BUTTON, SPACE } from "@/apple-look/look"
import { timedPress } from "@/modules/podcasts/routes"
import { HEAD_COLUMN } from "@/modules/podcasts/showPage"

import { usePageFrame } from "./usePageFrame"

/** Longer lines are hard to read. */
const WIDEST = 580

/** How wide the column of an episode's page is, in its half or on the whole page. */
export function useEpisodeColumn(): number {
  const { width } = usePageFrame()
  return Math.min(width, useHalf() === "left" ? HEAD_COLUMN : WIDEST)
}

/** A section under the notes: its heading, and what stands under it on the page's own ground. */
export function EpisodeSection({
  title,
  line,
  onPress,
  children,
}: {
  title: string
  line?: string | undefined
  onPress?: (() => void) | undefined
  children?: ReactNode
}) {
  return (
    <View style={{ paddingTop: SPACE.shelves }}>
      <SectionHeader
        title={title}
        line={line}
        {...(onPress ? { onPress } : {})}
      />
      {children ? (
        <View style={{ paddingTop: SPACE.underHeading }}>{children}</View>
      ) : null}
    </View>
  )
}

/** A row of a section that plays from a place in the episode, with a thin line under it. */
export function EpisodeLine({
  last,
  label,
  onPress,
  children,
}: {
  last: boolean
  /** What VoiceOver reads. */
  label: string
  onPress: () => void
  children: ReactNode
}) {
  const tone = useTone()
  return (
    <Pressable
      className="flex-row items-center gap-3 py-2.5 active:opacity-60"
      style={{
        minHeight: BUTTON.touch,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: tone.line,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={timedPress(onPress)}
    >
      {children}
    </Pressable>
  )
}
