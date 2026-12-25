import Clipboard from "@react-native-clipboard/clipboard"
import { skipToken } from "@reduxjs/toolkit/query"
import { Copy, Trash2 } from "lucide-react-native"
import {
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native"

import { GlassCapsule } from "@/apple-look/GlassCapsule"
import { useTone } from "@/apple-look/Tone"
import { menuPlace } from "@/apple-look/reader/menuPlace"
import { type ReaderPlace } from "@/apple-look/reader/readerPlace"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import {
  useCreateHighlightMutation,
  useDeleteHighlightMutation,
  useGetHighlightQuery,
  useUpdateHighlightMutation,
} from "@/store/localApi"
import { SFIcon } from "@/podcasts/SFIcon"
import { type UUID, randomUUID } from "@/uuid"

import { HighlightColorPicker } from "./HighlightColorPicker"

/** Each button is as big as a finger needs it, and the capsule keeps a little air around them. */
const BUTTON = 44
const AIR = 4

type Props = {
  bookUuid: UUID
  x: number
  y: number
  locator: ReadiumLocator
  existingHighlight?: UUID | null
  /** Where the page and its buttons stand. */
  place: ReaderPlace
  onClose: () => void
}

export function SelectionMenu({
  bookUuid,
  x,
  y,
  locator,
  existingHighlight: highlightUuid,
  place,
  onClose,
}: Props) {
  const window = useWindowDimensions()
  const { ink } = useTone()
  const [createHighlight] = useCreateHighlightMutation()
  const [updateHighlight] = useUpdateHighlightMutation()
  const [deleteHighlight] = useDeleteHighlightMutation()
  const { data: existingHighlight } = useGetHighlightQuery(
    highlightUuid ? { uuid: highlightUuid } : skipToken,
  )

  const numIcons = existingHighlight ? 7 : 6
  const size = {
    width: numIcons * BUTTON + 1 + 2 * AIR,
    height: BUTTON + 2 * AIR,
  }

  return (
    <>
      <View style={[styles.menu, menuPlace({ x, y }, size, window, place)]}>
        <GlassCapsule
          className="flex-row items-center"
          style={{ padding: AIR }}
        >
          <HighlightColorPicker
            value={existingHighlight?.color}
            onChange={(color) => {
              if (existingHighlight) {
                updateHighlight({ highlightId: existingHighlight.uuid, color })
                onClose()
                return
              }

              createHighlight({
                highlightId: randomUUID(),
                color,
                locator,
                bookUuid,
              })
              onClose()
            }}
          />
          <View className="bg-foreground/20 h-6 w-px" />
          <Pressable
            accessibilityLabel="Copy selected text"
            accessibilityRole="button"
            className="items-center justify-center active:opacity-50"
            style={styles.button}
            onPress={() => {
              Clipboard.setString(
                (
                  existingHighlight?.locator ?? locator
                ).text?.highlight?.toString() ?? "",
              )
              onClose()
            }}
          >
            <SFIcon name="doc.on.doc" fallback={Copy} size={19} color={ink} />
          </Pressable>
          {existingHighlight && (
            <Pressable
              accessibilityLabel="Delete highlight"
              accessibilityRole="button"
              className="items-center justify-center active:opacity-50"
              style={styles.button}
              onPress={() => {
                deleteHighlight({ uuid: existingHighlight.uuid })
                onClose()
              }}
            >
              <SFIcon name="trash" fallback={Trash2} size={19} color={ink} />
            </Pressable>
          )}
        </GlassCapsule>
      </View>
      {existingHighlight && (
        <TouchableOpacity
          accessibilityLabel="Close selection menu"
          accessibilityRole="button"
          style={styles.backdrop}
          onPress={onClose}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    zIndex: 1000,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
  button: {
    width: BUTTON,
    height: BUTTON,
  },
})
