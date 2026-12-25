// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Linking, View } from "react-native"

import { WordButton } from "@/apple-look/Buttons"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import type { PodcastFunding, PodcastPerson } from "@/modules/podcasts"
import { initialsOf } from "@/modules/podcasts/episodePage"
import { webUrl } from "@/modules/podcasts/people"

import { Artwork } from "./Artwork"
import { EpisodeSection, useEpisodeColumn } from "./EpisodeSection"
import { PressableScale } from "./PressableScale"

function open(url: string) {
  // Only web addresses open; a link the phone can't open is ignored.
  if (webUrl(url) === null) return
  Linking.openURL(url).catch(() => {})
}

/** A portrait is not wider than this, and there are at least three beside each other. */
const PORTRAIT = 104
const GAP = 14

/** "Hosts & Guests" as round portraits, and the links to support the show. */
export function EpisodePeople({
  people,
  funding,
}: {
  people: readonly PodcastPerson[]
  funding: readonly PodcastFunding[]
}) {
  const column = useEpisodeColumn()
  const across = Math.max(3, Math.floor((column + GAP) / (PORTRAIT + GAP)))
  const side = Math.floor((column - GAP * (across - 1)) / across)
  return (
    <>
      {people.length > 0 ? (
        <EpisodeSection title="Hosts & Guests">
          <View
            className="flex-row flex-wrap"
            style={{ columnGap: GAP, rowGap: 20 }}
          >
            {people.map((person, index) => (
              <Person
                key={`${person.name}-${index}`}
                person={person}
                side={side}
              />
            ))}
          </View>
        </EpisodeSection>
      ) : null}
      {funding.length > 0 ? (
        <EpisodeSection title="Support the Show">
          {funding.map((link) => (
            <WordButton
              key={link.url}
              label={link.label || "Open the Page"}
              accessibilityLabel={link.label || "Support the show"}
              accessibilityHint="Opens a web page"
              onPress={() => open(link.url)}
            />
          ))}
        </EpisodeSection>
      ) : null}
    </>
  )
}

function Person({ person, side }: { person: PodcastPerson; side: number }) {
  const tone = useTone()
  const href = webUrl(person.href)
  const picture = webUrl(person.img)
  const label = `${person.name}, ${person.role}`
  const portrait = Math.min(side, PORTRAIT)
  const body = (
    <View className="items-center" style={{ width: side }}>
      {picture ? (
        <Artwork uri={picture} size={portrait} className="rounded-full" />
      ) : (
        <View
          className="items-center justify-center rounded-full"
          style={{
            width: portrait,
            height: portrait,
            backgroundColor: tone.pill,
          }}
        >
          <Text
            variant="pageTitle"
            style={{ color: tone.ink }}
            maxFontSizeMultiplier={1.4}
          >
            {initialsOf(person.name)}
          </Text>
        </View>
      )}
      <Text
        variant="coverName"
        className="mt-2.5 text-center"
        style={{ color: tone.ink }}
        numberOfLines={2}
      >
        {person.name}
      </Text>
      <Text
        variant="caption"
        className="text-center capitalize"
        style={{ color: tone.quiet }}
        numberOfLines={1}
      >
        {person.role}
      </Text>
    </View>
  )
  if (!href) {
    return (
      <View accessible accessibilityLabel={label}>
        {body}
      </View>
    )
  }
  return (
    <PressableScale
      size="tile"
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Opens their page"
      onPress={() => open(href)}
    >
      {body}
    </PressableScale>
  )
}
