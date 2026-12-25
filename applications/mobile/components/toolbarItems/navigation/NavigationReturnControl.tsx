import { Undo2Icon, X } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { clearReturnPosition, returnToPreviousPosition } from "@/store/actions"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import { getReturnToPosition } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

export function NavigationReturnControl({
  bookUuid,
  strip = 0,
  onReturn,
}: {
  bookUuid?: UUID | undefined
  /** How far the clock of a closed iPhone Duo reaches over the row. */
  strip?: number
  onReturn?: (() => void) | undefined
}) {
  const dispatch = useAppDispatch()
  const { accent, quiet } = useTone()
  const returnPosition = useAppSelector((state) =>
    bookUuid ? getReturnToPosition(state, bookUuid) : null,
  )

  if (!bookUuid || !returnPosition) return null

  return (
    <View
      className="mb-1 min-h-11 flex-row items-center px-5"
      style={strip > 0 ? { paddingRight: strip } : undefined}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to previous position"
        className="min-h-11 flex-1 flex-row items-center gap-2 active:opacity-60"
        onPress={() => {
          dispatch(
            returnToPreviousPosition({
              bookUuid,
              timestamp: Date.now(),
            }),
          )
          onReturn?.()
        }}
      >
        <SFIcon
          name="arrow.uturn.backward"
          fallback={Undo2Icon}
          size={15}
          color={accent}
        />
        <Text
          variant="cardTitle"
          className="text-primary shrink"
          maxFontSizeMultiplier={1.5}
        >
          Back to Previous Position
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss return to previous position"
        className="-mr-3 size-11 items-center justify-center active:opacity-60"
        onPress={() => {
          dispatch(clearReturnPosition({ bookUuid }))
        }}
      >
        <SFIcon name="xmark" fallback={X} size={13} color={quiet} />
      </Pressable>
    </View>
  )
}
