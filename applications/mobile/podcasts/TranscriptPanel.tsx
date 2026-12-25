// LOFI-FORK: the transcript as a panel of the podcast player (see FORK.md).
import { Search } from "lucide-react-native"
import { View, useWindowDimensions } from "react-native"

import { LIT } from "@/apple-look/player/PlayerBars"
import { PlayerButton } from "@/apple-look/player/PlayerButton"
import {
  usePlayerColors,
  usePlayerSpot,
} from "@/apple-look/player/PlayerGround"
import { ROW_SYMBOL } from "@/apple-look/player/PlayerRow"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { panelRoom } from "@/modules/podcasts/transcriptFrame"

import { SFIcon } from "./SFIcon"
import { TranscriptView } from "./TranscriptView"
import { type Reading } from "./useReading"

/** The words under the head that every panel has, as wide as the queue and the chapters. */
export function TranscriptPanel({
  episode,
  reading,
}: {
  episode: StoredEpisode
  reading: Reading
}) {
  const { list } = usePlayerSpot()
  const { fontScale } = useWindowDimensions()
  return (
    <TranscriptView
      episode={episode}
      room={panelRoom(list, fontScale)}
      reading={reading}
    />
  )
}

/** The magnifier in that head. It is lit while one searches, and a tap ends the search then. */
export function TranscriptSearch({
  reading: { searching, search },
}: {
  reading: Reading
}) {
  const colors = usePlayerColors()
  return (
    // The symbol ends where "Done" does, and only its circle stands out.
    <View style={{ marginRight: (ROW_SYMBOL - TOUCH) / 2 }}>
      <PlayerButton
        label={searching ? "End the search" : "Search the transcript"}
        selected={searching}
        haptic="pick"
        width={TOUCH}
        height={TOUCH}
        disc={LIT}
        onPress={() => search(!searching)}
      >
        <View
          className="items-center justify-center rounded-full"
          style={{
            width: LIT,
            height: LIT,
            backgroundColor: searching ? colors.ink : undefined,
          }}
        >
          <SFIcon
            name="magnifyingglass"
            size={ROW_SYMBOL}
            weight="semibold"
            color={searching ? colors.bottom : colors.tint}
            fallback={Search}
          />
        </View>
      </PlayerButton>
    </View>
  )
}

/** As high and as wide as a finger needs. */
const TOUCH = 44
