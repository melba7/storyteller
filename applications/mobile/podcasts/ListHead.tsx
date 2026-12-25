// LOFI-FORK: the top of a list (see docs/POLISH-DESIGN.md, FORK.md).
import { Play } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"

import { MainPill } from "@/apple-look/Buttons"
import { PageTitle } from "@/apple-look/PageTitle"
import { Text } from "@/components/ui/text"

import { usePageFrame } from "./usePageFrame"

/**
 * What stands over a list's rows: its title where it has one half of the open phone, one quiet line
 * of facts, and for a list that one plays through the page's purple pill. A playlist has a picture
 * at their left. Put it in a list that keeps the page's sides free itself.
 */
export function ListHead({
  title,
  facts,
  words,
  picture,
  onPlay,
  children,
}: {
  title: string
  facts: string
  /** One more quiet line, such as what a smart playlist takes. */
  words?: string | undefined
  picture?: ReactNode
  onPlay?: (() => void) | undefined
  /** What a list says beside that, between its facts and the pill. */
  children?: ReactNode
}) {
  const { left, right } = usePageFrame()
  const lines = (
    <>
      {facts ? (
        <Text variant="second" className="text-muted-foreground">
          {facts}
        </Text>
      ) : null}
      {words ? (
        <Text
          variant="second"
          className="text-muted-foreground"
          numberOfLines={picture ? 1 : 2}
        >
          {words}
        </Text>
      ) : null}
      {children}
      {onPlay ? (
        <View className={picture ? "flex-row pt-2" : "flex-row pt-4 pb-2"}>
          <MainPill
            label="Play"
            symbol={{ name: "play.fill", fallback: Play, filled: true }}
            accessibilityLabel={`Play ${title}`}
            onPress={onPlay}
          />
        </View>
      ) : null}
    </>
  )
  return (
    <View className="pb-2">
      {/* The title brings the page's sides, which the list around it has already. */}
      <View style={{ marginLeft: -left, marginRight: -right }}>
        <PageTitle>{title}</PageTitle>
      </View>
      {picture ? (
        <View className="flex-row gap-4 pt-2 pb-3">
          {picture}
          <View className="flex-1">{lines}</View>
        </View>
      ) : (
        lines
      )}
    </View>
  )
}
