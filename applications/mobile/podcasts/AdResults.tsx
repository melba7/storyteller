// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CircleAlert, FastForward, Smartphone } from "lucide-react-native"
import { useCallback, useEffect, useState } from "react"
import { View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import {
  PICTURE,
  PICTURE_INSET,
  PictureRow,
} from "@/apple-look/settings/PictureRow"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"
import { FactRow } from "@/apple-look/settings/rows"
import { useLeaveSheet } from "@/apple-look/settings/useLeaveSheet"
import { Text } from "@/components/ui/text"
import {
  type AdResults as Results,
  type MacSection,
  macSection,
} from "@/modules/podcasts/adResults"
import {
  getAdResults,
  getTeachingState,
} from "@/modules/podcasts/adResultsNative"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { exchangeLine } from "@/modules/podcasts/macExchange"
import { useExchange } from "@/modules/podcasts/macExchangeStore"
import { showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { RowsSkeleton } from "./RowsSkeleton"
import { useShows } from "./hooks"

/**
 * The "Ad Skipping Results" page: how many ads were skipped and what that saved, how many of the
 * skips were right, each show with the most missed and taken back first, and what the Mac taught
 * the phone.
 */
export function AdResults() {
  // Null until the first read ends.
  const [results, setResults] = useState<Results | "failed" | null>(null)
  const load = useCallback(() => {
    setResults(null)
    getAdResults().then(setResults, () => setResults("failed"))
  }, [])
  useEffect(load, [load])

  return (
    <SettingsPage title="Ad Skipping Results">
      {Podcasts === null ? (
        <EmptyState
          icon={Smartphone}
          title="Ad Skipping Results Need the iOS App"
        />
      ) : results === null ? (
        <RowsSkeleton place="group" />
      ) : results === "failed" ? (
        <EmptyState
          icon={CircleAlert}
          tone="error"
          title="The Results Couldn’t Be Read"
          body="Try again in a moment."
          action={{ label: "Try Again", onPress: load }}
        />
      ) : (
        <>
          {results.empty ? (
            <EmptyState
              icon={FastForward}
              title="No Ads Skipped Yet"
              body="When your phone skips an ad, it is counted here."
            />
          ) : (
            <Counted results={results} />
          )}
          <Taught />
        </>
      )}
    </SettingsPage>
  )
}

function Counted({
  results: { totals, passNote, rows },
}: {
  results: Results
}) {
  const leave = useLeaveSheet()
  const shows = useShows().data
  const value = (key: string) => totals.find((each) => each.key === key)?.value
  const facts = totals.filter(({ key }) => key !== "skipped" && key !== "saved")
  return (
    <>
      <View className="px-5 pt-7" accessible>
        <Text variant="pageTitleTall">{value("skipped")}</Text>
        <Text variant="second" className="text-muted-foreground pt-0.5">
          {value("skipped") === "1" ? "ad" : "ads"} skipped, {value("saved")}{" "}
          saved
        </Text>
      </View>
      <GroupedSection
        className="mt-6"
        footer={facts[0]?.key === "passed" ? passNote : undefined}
      >
        {facts.map((fact) => (
          <FactRow
            key={fact.key}
            title={fact.label}
            line={fact.line}
            value={fact.value}
          />
        ))}
      </GroupedSection>
      <GroupedSection title="Shows" separatorInset={PICTURE_INSET}>
        {rows.map(({ key, title, skipped, corrected }) => {
          const show = shows?.find(({ id }) => id === key)
          return (
            <PictureRow
              key={key}
              title={title}
              line={corrected}
              value={skipped}
              label={[title, `${skipped} skipped`, corrected]
                .filter(Boolean)
                .join(", ")}
              picture={<Artwork uri={show?.imageUrl ?? null} size={PICTURE} />}
              onPress={
                show && (() => leave(showHref(lastTabSegments(), show.id)))
              }
            />
          )
        })}
      </GroupedSection>
    </>
  )
}

/** What the phone has learned from the Mac, and when the two last met. */
function Taught() {
  const exchange = useExchange()
  const [mac, setMac] = useState<MacSection | null>(null)
  useEffect(() => {
    let live = true
    getTeachingState().then(
      (state) => {
        if (live) setMac(macSection(state, Date.now()))
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [])
  if (mac === null) return null
  return (
    <GroupedSection
      title="What Your Mac Taught"
      footer={exchangeLine(exchange, Date.now())}
    >
      {mac.empty ? (
        <FactRow title={mac.empty.title} line={mac.empty.text} />
      ) : (
        mac.lines.map(({ key, label, text }) => (
          <FactRow key={key} title={label} line={text} />
        ))
      )}
    </GroupedSection>
  )
}
