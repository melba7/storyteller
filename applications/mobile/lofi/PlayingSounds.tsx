// LOFI-FORK: the sounds playing now in the open book, each with Stop or Play (see FORK.md).
import { WordButton } from "@/apple-look/Buttons"
import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { type LofiAmbientSound } from "@/modules/lofi-score"

import { playingSounds } from "./playingSounds"
import { type LofiAtmosphere } from "./useLofiAtmosphere"

/** "Playing Now" in the Sounds sheet: nothing while the sounds are off or nothing plays. */
export function PlayingSounds({ atmosphere }: { atmosphere: LofiAtmosphere }) {
  const sounds = atmosphere.status?.atmosphere
  if (!sounds?.enabled || !sounds.track) return null
  const rows = playingSounds(sounds)
  if (rows.length === 0) return null
  return (
    <GroupedSection
      title="Playing Now"
      footer="A sound you stop stays off in this book only."
    >
      {rows.map(({ sound, name, stopped }) => (
        <GroupedRow
          key={sound}
          title={name}
          subtitle={stopped ? "Stopped in this book" : undefined}
          className={stopped ? "opacity-60" : ""}
          trailing={
            <WordButton
              label={stopped ? "Play" : "Stop"}
              accessibilityLabel={`${stopped ? "Play" : "Stop"} ${name.toLowerCase()} in this book`}
              onPress={() =>
                void atmosphere.setSoundStopped(
                  sound as LofiAmbientSound,
                  !stopped,
                )
              }
            />
          }
        />
      ))}
    </GroupedSection>
  )
}
