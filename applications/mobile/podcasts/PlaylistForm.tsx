// LOFI-FORK: what a smart playlist takes, as groups of rows (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { type Show } from "@/modules/podcasts/library"
import {
  AUTO_DOWNLOAD_LIMIT,
  DOWNLOADED_CHOICES,
  PLAYED_CHOICES,
  type PlaylistRules,
  RELEASE_CHOICES,
  SORT_CHOICES,
} from "@/modules/podcasts/playlistRules"
import { type Playlist } from "@/modules/podcasts/playlists"

import {
  ChoiceRow,
  MinutesRow,
  NameRow,
  PickRow,
  SwitchRow,
} from "./PlaylistFields"
import { usePageFrame } from "./usePageFrame"

function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((other) => other !== item)
    : [...list, item]
}

/** The two length boxes are text until the playlist is saved. */
export interface Lengths {
  shorter: string
  longer: string
}

/** The groups of a playlist's editor. It keeps nothing itself: every change goes to `onDraft`. */
export function PlaylistForm({
  draft,
  onDraft,
  lengths,
  onLengths,
  shows,
  problem,
  onDelete,
}: {
  draft: Playlist
  onDraft: (draft: Playlist) => void
  lengths: Lengths
  onLengths: (lengths: Lengths) => void
  shows: readonly Show[]
  problem: string | null
  /** Asks and then deletes; a playlist that is being made has none. */
  onDelete?: (() => void) | undefined
}) {
  const { left, right } = usePageFrame()
  const { rules } = draft
  const change = (patch: Partial<PlaylistRules>) =>
    onDraft({ ...draft, rules: { ...rules, ...patch } })
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      {problem ? (
        <Text
          variant="second"
          className="text-destructive px-5 pt-3"
          accessibilityRole="alert"
        >
          {problem}
        </Text>
      ) : null}
      <GroupedSection title="Name" className="mt-3">
        <NameRow
          value={draft.title}
          onChangeText={(title) => onDraft({ ...draft, title })}
          placeholder="Playlist name"
          accessibilityLabel="Playlist name"
        />
      </GroupedSection>
      <GroupedSection title="Shows">
        <SwitchRow
          title="All Shows"
          checked={rules.showIds === null}
          onChange={(on) => change({ showIds: on ? null : [] })}
        />
        {(rules.showIds === null ? [] : shows).map(({ id, title }) => (
          <PickRow
            key={id}
            title={title}
            picked={rules.showIds?.includes(id) === true}
            onToggle={() =>
              change({ showIds: toggled(rules.showIds ?? [], id) })
            }
          />
        ))}
      </GroupedSection>
      <GroupedSection
        title="Played or Not"
        footer="With none ticked the playlist takes every episode."
      >
        {PLAYED_CHOICES.map(({ id, title }) => (
          <PickRow
            key={id}
            title={title}
            picked={rules.played.includes(id)}
            onToggle={() => change({ played: toggled(rules.played, id) })}
          />
        ))}
      </GroupedSection>
      <GroupedSection title="Episodes">
        <ChoiceRow
          title="Released"
          value={rules.release}
          choices={RELEASE_CHOICES}
          onChange={(release) => change({ release })}
        />
        <MinutesRow
          title="Shorter Than (Minutes)"
          label="Shorter than, in minutes"
          value={lengths.shorter}
          onChange={(shorter) => onLengths({ ...lengths, shorter })}
        />
        <MinutesRow
          title="Longer Than (Minutes)"
          label="Longer than, in minutes"
          value={lengths.longer}
          onChange={(longer) => onLengths({ ...lengths, longer })}
        />
        <ChoiceRow
          title="On the Phone"
          value={rules.downloaded}
          choices={DOWNLOADED_CHOICES}
          onChange={(downloaded) => change({ downloaded })}
        />
        <SwitchRow
          title="Saved Only"
          checked={rules.starredOnly}
          onChange={(starredOnly) => change({ starredOnly })}
        />
      </GroupedSection>
      <GroupedSection
        title="Order and Downloads"
        footer={`Keeps the first ${AUTO_DOWNLOAD_LIMIT} episodes of this playlist downloaded, on Wi-Fi only.`}
      >
        <ChoiceRow
          title="Order"
          value={draft.sort}
          choices={SORT_CHOICES}
          onChange={(sort) => onDraft({ ...draft, sort })}
        />
        <SwitchRow
          title="Download the First Episodes"
          checked={draft.autoDownload}
          onChange={(autoDownload) => onDraft({ ...draft, autoDownload })}
        />
      </GroupedSection>
      {onDelete ? (
        <GroupedSection>
          <GroupedRow
            title="Delete Playlist"
            destructive
            hideChevron
            accessibilityLabel="Delete the playlist"
            onPress={onDelete}
          />
        </GroupedSection>
      ) : null}
    </View>
  )
}
