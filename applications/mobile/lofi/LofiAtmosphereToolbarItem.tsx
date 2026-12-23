// LOFI-FORK: the atmosphere button in the player's toolbar, and the panel it
// opens (see FORK.md).
import AsyncStorage from "@react-native-async-storage/async-storage"
import { AudioLines } from "lucide-react-native"
import { useEffect, useRef, useState } from "react"
import {
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  View,
  useWindowDimensions,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { PlayerChip } from "@/apple-look/PlayerChip"
import { type ChipColors, soundsLabel } from "@/apple-look/bookPlayerChips"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { cn } from "@/lib/utils"
import { logger } from "@/logger"
import { restoreLeftoverPlace } from "@/modules/lofi-score/soundCheckRunner"
import { ALL_ORIENTATIONS } from "@/modules/podcasts/playerFrame"
import { Storyteller } from "@/modules/readium"
import { useAppSelector } from "@/store/appState"
import { getCurrentlyPlayingBookUuid } from "@/store/selectors/bookshelfSelectors"

import { LofiAtmosphereControls } from "./LofiAtmosphereControls"
import { LofiSoundCheck } from "./LofiSoundCheck"
import { readerHidden, readerShown } from "./readerFollow"
import { useBookScore } from "./useBookScore"
import { useLofiAtmosphere } from "./useLofiAtmosphere"

type Props = {
  /** The toolbar's screen: the reader ("text") or the listening screen. */
  mode: "audio" | "text"
  /** Colour class for the icon. */
  iconClassName?: string
  /** Draws a chip of the player's row, in these colours. */
  chip?: ChipColors
}

/**
 * Opens the atmosphere panel: on and off, the sounds' volume under the voice,
 * how much is going on, and the car setting. Shown for readaloud books, where
 * there is text to follow.
 */
export function LofiAtmosphereToolbarItem({
  mode,
  iconClassName = "text-foreground",
  chip,
}: Props) {
  const [open, setOpen] = useState(false)
  const controls = useRef<ScrollViewInstance>(null)
  const atmosphere = useLofiAtmosphere(open ? 1500 : 15000)
  const insets = useSafeAreaInsets()
  const windowSize = useWindowDimensions()

  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)

  // A book without a score asks the server for one (the Mac puts each score
  // inside the book on the server), so it arrives with the book.
  useBookScore(atmosphere.status, atmosphere.refresh)

  // The reader's toolbar comes and goes with the reader. The sounds that
  // follow the pages wait for the first page turn after the book opens, and
  // stop when the book closes.
  useEffect(() => {
    if (mode !== "text" || !bookUuid) return
    readerShown(bookUuid)
    return () => {
      readerHidden()
    }
  }, [mode, bookUuid])

  // A sound check the app closed in the middle of left the narration at one
  // of its stops. Put it back as soon as the book is on screen, before the
  // listener plays on from the wrong place.
  useEffect(() => {
    if (!bookUuid) return
    restoreLeftoverPlace(Storyteller, AsyncStorage, bookUuid).catch(
      (error: unknown) => {
        logger.error(`Lofi sound check, restoring: ${String(error)}`)
      },
    )
  }, [bookUuid])

  if (!atmosphere.available) return null
  const enabled = atmosphere.status?.atmosphere.enabled ?? true
  const label = enabled
    ? "Atmosphere sounds are on. Adjust them"
    : "Atmosphere sounds are off. Adjust them"
  const openPanel = () => {
    setOpen(true)
  }

  return (
    <>
      {chip ? (
        <PlayerChip
          {...chip}
          icon={{ name: "waveform", fallback: AudioLines }}
          label={soundsLabel(enabled)}
          on={enabled}
          accessibilityLabel={label}
          onPress={openPanel}
        />
      ) : (
        <Button
          accessibilityLabel={label}
          variant="ghost"
          size="icon"
          className={cn(
            "h-10 w-9 rounded-full sm:w-10",
            !enabled && "opacity-40",
          )}
          onPress={openPanel}
        >
          <Icon as={AudioLines} size={24} className={iconClassName} />
        </Button>
      )}
      <Modal
        visible={open}
        transparent
        // Without it React Native's Modal is portrait only, and the reader turns sideways.
        supportedOrientations={ALL_ORIENTATIONS}
        animationType="slide"
        // On a phone on its side the panel was cut under its first card, as if it ended there.
        onShow={() => {
          controls.current?.flashScrollIndicators()
        }}
        onRequestClose={() => {
          setOpen(false)
        }}
      >
        <View className="flex-1 justify-end">
          <Pressable
            accessibilityLabel="Close the atmosphere panel"
            className="flex-1"
            onPress={() => {
              setOpen(false)
            }}
          />
          <View
            className="bg-background border-border max-h-[85%] overflow-hidden rounded-t-[26px] border-t"
            // Clear of the camera of a phone on its side, with as much room on the other side. A
            // closed iPhone Duo may have it at the right.
            style={{
              paddingHorizontal: Math.max(
                insets.left,
                fillsScreen(windowSize) ? insets.right : 0,
                16,
              ),
            }}
          >
            {/* The grey under the cards is see-through, so it lies on the page's own colour. */}
            <View className="bg-secondary absolute inset-0 dark:bg-transparent" />
            <View className="h-6 items-center justify-center">
              <View className="bg-muted-foreground/40 h-1 w-12 rounded-full" />
            </View>
            {/* A sound check question or large text makes the panel tall, so it
                scrolls rather than covering the space that closes it. The cards
                run to the screen's edge meanwhile. */}
            <ScrollView
              ref={controls}
              className="shrink"
              contentContainerClassName="pb-safe-offset-4"
            >
              <LofiAtmosphereControls atmosphere={atmosphere} />
              <LofiSoundCheck atmosphere={atmosphere} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  )
}
