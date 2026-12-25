// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { ToneProvider, useTone } from "@/apple-look/Tone"
import { BUTTON, COVER_SHADOW, RADIUS, SPACE } from "@/apple-look/look"
import { STEP, colorOf, stepUp } from "@/apple-look/tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { Text } from "@/components/ui/text"
import { type ShelfEntry } from "@/modules/podcasts/home"
import {
  OVER_CARD_PILL,
  cardLine,
  coverOnCard,
  plainText,
} from "@/modules/podcasts/homeLook"
import { type Show } from "@/modules/podcasts/library"
import { type ListSource } from "@/modules/podcasts/listSource"

import { Artwork } from "./Artwork"
import { EpisodeEnd, EpisodePill } from "./EpisodeButtons"
import { EpisodePeek } from "./EpisodePeek"
import { PressableScale } from "./PressableScale"
import { useTileScale } from "./useTileScale"

/** The picture is whole down to here and gone from there, as parts of the card's height. */
const MELTS = { from: 0.46, to: 0.62 }
/** The show's own cover, on a card whose picture is the episode's. */
const SHOW_COVER = 48
/** The card's height is fixed, so its words follow the text size only this far. */
const WORDS_MAX_SCALE = 1.3
/** From this width on there is room for four lines of words. */
const WIDE = 277

/**
 * One big card on Home, as Apple's: the episode's own picture runs from edge to edge and melts into
 * its colour. An episode without one has the show's whole cover, alone on the cover's colour. Then
 * when it came, its title and the start of its notes, and the small pill that plays it with the
 * download arrow and "..." at the end. The picture and the words open the episode, and holding them
 * lifts its preview and menu.
 */
export function EpisodeCard({
  entry,
  show,
  width,
  height,
  now,
  from,
}: {
  entry: ShelfEntry
  show: Show
  width: number
  height: number
  now: number
  from: ListSource
}) {
  const { episode } = entry
  const theme = useTone()
  const picture = episode.imageUrl ?? show.imageUrl
  const own = episode.imageUrl !== null && episode.imageUrl !== show.imageUrl
  const cover = useCoverColors(picture, show.artworkColor)?.card ?? null
  const ground = cover ? colorOf(cover) : theme.card
  const clear = cover ? `rgba(${cover.join(", ")}, 0)` : `${theme.card}00`
  const line = cardLine(entry, now)
  const notes = plainText(episode.notes)
  const lines = width >= WIDE ? 4 : 3
  const scale = Math.min(useTileScale(), WORDS_MAX_SCALE)
  const alone = own ? null : coverOnCard({ width, height }, lines, scale)
  // A card that is narrow for its height: the picture is gone before it ends.
  const melted = Math.min(MELTS.to, width / height)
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
        <EpisodePeek
          episode={episode}
          show={show}
          imageUrl={picture}
          from={from}
        >
          <PressableScale
            size="tile"
            style={{ width, height }}
            accessibilityRole="button"
            accessibilityLabel={`${episode.title}, ${show.title}. ${line}`}
          >
            {alone ? (
              <View
                className="self-center"
                style={{
                  marginTop: alone.top,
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
              className="absolute inset-x-0"
              style={{
                paddingHorizontal: SPACE.insideCard,
                bottom: SPACE.insideCard + BUTTON.small + OVER_CARD_PILL,
              }}
            >
              {own ? (
                <View style={{ marginBottom: 10 }}>
                  <Artwork uri={show.imageUrl} size={SHOW_COVER} />
                </View>
              ) : null}
              <Text
                variant="date"
                numberOfLines={1}
                maxFontSizeMultiplier={WORDS_MAX_SCALE}
                style={{
                  color: cover
                    ? colorOf(stepUp(cover, STEP.cardDate))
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
                        ? colorOf(stepUp(cover, STEP.facts))
                        : theme.quiet,
                    }}
                  >
                    {`\n${notes}`}
                  </Text>
                )}
              </Text>
            </View>
          </PressableScale>
        </EpisodePeek>
        {/* Beside that press and not in it, so that VoiceOver reaches each button. */}
        <View
          className="absolute flex-row items-center"
          style={{
            left: SPACE.insideCard,
            right: SPACE.insideCard,
            bottom: SPACE.insideCard - (BUTTON.touch - BUTTON.small) / 2,
            height: BUTTON.touch,
          }}
        >
          <EpisodePill episode={episode} show={show} />
          <EpisodeEnd episode={episode} show={show} />
        </View>
      </View>
    </ToneProvider>
  )
}
