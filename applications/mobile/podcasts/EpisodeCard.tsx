// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { HoldMenu } from "@/apple-look/HoldMenu"
import { ToneProvider, useTone } from "@/apple-look/Tone"
import { quietOnCard } from "@/apple-look/coverPalette"
import { BUTTON, COVER_SHADOW, RADIUS, SPACE } from "@/apple-look/look"
import { STEP, colorOf } from "@/apple-look/tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { Text } from "@/components/ui/text"
import { type CardEntry } from "@/modules/podcasts/home"
import {
  LYING_WORDS_TOP,
  OVER_CARD_PILL,
  cardLabel,
  cardLine,
  coverOnCard,
  linesOnLyingCard,
  plainText,
} from "@/modules/podcasts/homeLook"
import { type Show } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"

import { Artwork } from "./Artwork"
import { EpisodeEnd, EpisodePill } from "./EpisodeButtons"
import { type EpisodeMenuState, useEpisodeMenu } from "./EpisodeMenu"
import { MenuPeek } from "./EpisodePeek"
import { PressableScale } from "./PressableScale"
import { playQueued } from "./QueueRow"
import { useDownloadState } from "./useDownloads"
import { useTileScale } from "./useTileScale"
import { moveToEnd } from "./useUpNext"

/** The picture is whole down to here and gone from there, as parts of the card's height. */
const MELTS = { from: 0.46, to: 0.62 }
/** The show's own cover, on a card whose picture is the episode's. */
const SHOW_COVER = 48
/** The card's height is fixed, so its words follow the text size only this far. */
const WORDS_MAX_SCALE = 1.3
/** From this width on there is room for four lines of words. */
const WIDE = 277

/**
 * The card's one menu, behind its dots and on holding it. A card of Up Next has the queue's own, as
 * its row on the page has: it plays and moves the place in the queue.
 */
function useCardMenu(
  { episode, queued }: CardEntry,
  show: Show | null,
  from: ListSource,
): EpisodeMenuState {
  const menu = useEpisodeMenu(episode, show, {
    from,
    ...(queued
      ? {
          upNext: true,
          stored: queued.stored,
          here: { episode: !queued.stored },
        }
      : {}),
  })
  if (!queued) return menu
  const { item } = queued
  return {
    ...menu,
    select: (id) => {
      if (id === "play") void playQueued(item)
      else if (id === "next" || id === "last") moveToEnd(item, id)
      else menu.select(id)
    },
  }
}

/**
 * One big card on Home, as Apple's: the episode's own picture runs from edge to edge and melts into
 * its colour. An episode without one has the show's whole cover, alone on the cover's colour. Then
 * when it came, its title and the start of its notes, and the small pill that plays it with the
 * download arrow and "..." at the end. The picture and the words open the episode, and holding them
 * lifts its preview and menu. An episode of Up Next that the library does not have has no page, so
 * there they play it. A card that is wider than high lies: the whole picture stands at the left.
 */
export function EpisodeCard({
  entry,
  show,
  width,
  height,
  now,
  from,
}: {
  entry: CardEntry
  /** Null only for an episode of Up Next whose show is not in the library. */
  show: Show | null
  width: number
  height: number
  now: number
  from: ListSource
}) {
  const { episode, queued } = entry
  const theme = useTone()
  const menu = useCardMenu(entry, show, from)
  const play = queued ? () => void playQueued(queued.item) : undefined
  const picture = episode.imageUrl ?? show?.imageUrl ?? null
  // Without the show nobody can tell whose picture it is, so the whole of it is shown.
  const own =
    show !== null &&
    episode.imageUrl !== null &&
    episode.imageUrl !== show.imageUrl
  const cover = useCoverColors(picture, show?.artworkColor)?.card ?? null
  const ground = cover ? colorOf(cover) : theme.card
  const clear = cover ? `rgba(${cover.join(", ")}, 0)` : `${theme.card}00`
  const line = cardLine(entry, now)
  const download = useDownloadState(episode.id)
  const notes = plainText(episode.notes)
  const scale = Math.min(useTileScale(), WORDS_MAX_SCALE)
  const lies = width > height
  const lines = lies ? linesOnLyingCard(scale) : width >= WIDE ? 4 : 3
  const inside = SPACE.insideCard
  const alone = lies
    ? { side: height - 2 * inside, top: inside }
    : own
      ? null
      : coverOnCard({ width, height }, lines, scale)
  const wordsAt =
    lies && alone ? inside + alone.side + SPACE.besidePicture : inside
  // A card that is narrow for its height: the picture is gone before it ends.
  const melted = Math.min(MELTS.to, width / height)
  const showTitle = show?.title ?? queued?.item.showTitle ?? ""
  const noPage = queued?.stored === false
  const face = (
    <PressableScale
      size="tile"
      style={{ width, height }}
      accessibilityRole="button"
      accessibilityLabel={cardLabel(episode.title, showTitle, line, download)}
      {...(noPage && play ? { onPress: play } : {})}
    >
      {alone ? (
        <View
          className={lies ? "self-start" : "self-center"}
          style={{
            marginTop: alone.top,
            marginLeft: lies ? inside : 0,
            borderRadius: RADIUS.cover,
            boxShadow: COVER_SHADOW,
          }}
        >
          <Artwork uri={picture} size={alone.side} />
        </View>
      ) : (
        <>
          <Artwork uri={picture} size={width} className="rounded-none" />
          <View
            className="absolute inset-x-0 bottom-0"
            style={{
              top: Math.round(height * MELTS.from),
              backgroundImage: `linear-gradient(180deg, ${clear}, ${ground} ${Math.round(((melted - MELTS.from) / (1 - MELTS.from)) * 100)}%)`,
            }}
          />
        </>
      )}
      <View
        className="absolute"
        style={[
          { left: wordsAt, right: inside },
          lies
            ? { top: LYING_WORDS_TOP }
            : { bottom: inside + BUTTON.small + OVER_CARD_PILL },
        ]}
      >
        {own && !lies ? (
          <View style={{ marginBottom: 10 }}>
            <Artwork uri={show?.imageUrl ?? null} size={SHOW_COVER} />
          </View>
        ) : null}
        <Text
          variant="date"
          numberOfLines={1}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          style={{
            color: cover
              ? colorOf(quietOnCard(cover, STEP.cardDate))
              : theme.quiet,
          }}
        >
          {line}
        </Text>
        {/* One text, so that a short title leaves its lines to the notes. */}
        <Text
          variant="cardTitle"
          className="mt-0.5"
          numberOfLines={lines}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
          style={{ color: cover ? "#ffffff" : theme.ink }}
        >
          {episode.title}
          {notes === "" ? null : (
            <Text
              variant="caption"
              maxFontSizeMultiplier={WORDS_MAX_SCALE}
              style={{
                color: cover
                  ? colorOf(quietOnCard(cover, STEP.facts))
                  : theme.quiet,
              }}
            >
              {`\n${notes}`}
            </Text>
          )}
        </Text>
      </View>
    </PressableScale>
  )
  return (
    <ToneProvider cover={cover}>
      <View
        style={{
          width,
          height,
          borderRadius: RADIUS.card,
          overflow: "hidden",
          backgroundColor: ground,
        }}
      >
        {noPage ? (
          <HoldMenu layout={menu.layout} onSelect={menu.select}>
            {face}
          </HoldMenu>
        ) : (
          <MenuPeek
            episode={episode}
            show={show}
            imageUrl={picture}
            from={from}
            menu={menu}
          >
            {face}
          </MenuPeek>
        )}
        {/* Beside that press and not in it, so that VoiceOver reaches each button. */}
        <View
          className="absolute flex-row items-center"
          pointerEvents="box-none"
          style={{
            left: wordsAt,
            right: inside,
            bottom: inside - (BUTTON.touch - BUTTON.small) / 2,
            height: BUTTON.touch,
          }}
        >
          <EpisodePill episode={episode} show={show} onPlay={play} />
          <EpisodeEnd episode={episode} menu={menu} />
        </View>
      </View>
    </ToneProvider>
  )
}
