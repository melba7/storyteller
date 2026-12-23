// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CircleAlert, FastForward, Smartphone } from "lucide-react-native"
import { useCallback, useEffect, useState } from "react"
import { View } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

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
import { exchangeLine } from "@/modules/podcasts/macExchange"
import { useExchange } from "@/modules/podcasts/macExchangeStore"
import { parseTeachingState } from "@/modules/podcasts/teaching"

import { EmptyState } from "./EmptyState"
import { GitHubBackupSetup } from "./GitHubBackupSetup"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { ROW, SettingsGroup } from "./SettingsGroup"
import { usePageFrame } from "./usePageFrame"

/**
 * The "Ad skipping results" page: the totals (ads skipped, time saved, skips taken back, ads
 * marked as missed), a row for each show with the most missed and taken back first, and what
 * the Mac taught the phone.
 */
export function AdResults() {
  const { left, right } = usePageFrame()
  // Null until the first read ends.
  const [results, setResults] = useState<Results | "failed" | null>(null)
  const exchange = useExchange()
  const [mac, setMac] = useState<MacSection>(() =>
    macSection(parseTeachingState(null), Date.now()),
  )

  const load = useCallback(() => {
    setResults(null)
    getAdResults().then(setResults, () => setResults("failed"))
  }, [])

  useEffect(() => {
    load()
  }, [load])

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

  return (
    <>
      {Podcasts === null ? (
        <BelowBar>
          <EmptyState
            icon={Smartphone}
            title="Ad skipping results need the iOS app"
          />
        </BelowBar>
      ) : results === null ? (
        <BelowBar>
          <RowsSkeleton place="card" />
        </BelowBar>
      ) : (
        // The backup's fields are at the very end, where the keyboard would cover them.
        <KeyboardAwareScrollView
          className="bg-background flex-1"
          contentContainerClassName="pb-8"
          contentContainerStyle={{ paddingLeft: left, paddingRight: right }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          mode="layout"
          disableScrollOnKeyboardHide
        >
          {results === "failed" ? (
            <EmptyState
              icon={CircleAlert}
              tone="error"
              title="Couldn't load the results"
              body="Try again in a moment."
              action={{ label: "Try again", onPress: load }}
            />
          ) : results.empty ? (
            <EmptyState
              icon={FastForward}
              title="No ads skipped yet"
              body="When your phone skips an ad, it is counted here."
            />
          ) : (
            <>
              <SettingsGroup title="Totals">
                <View className="py-2.5">
                  {results.totals.map((total) => (
                    // The value goes under its label when both don't fit on one line.
                    <View
                      key={total.key}
                      className="flex-row flex-wrap items-center justify-between gap-x-3 py-1.5"
                    >
                      <Text className="shrink">{total.label}</Text>
                      <Text className="text-lg font-bold tabular-nums">
                        {total.value}
                      </Text>
                    </View>
                  ))}
                </View>
              </SettingsGroup>
              {results.totals[0]?.key === "passed" ? (
                <Text className="text-muted-foreground px-4 pt-2 text-sm">
                  {results.passNote}
                </Text>
              ) : null}
              <SettingsGroup title="Show by show">
                {results.rows.map((row) => (
                  <View key={row.key} className={`${ROW} py-3`}>
                    <Text>{row.text}</Text>
                  </View>
                ))}
              </SettingsGroup>
            </>
          )}
          <Text
            className="text-muted-foreground px-4 pt-6 pb-2 text-sm font-semibold"
            accessibilityRole="header"
          >
            What your Mac taught
          </Text>
          <Text className="text-muted-foreground px-4 pb-2 text-sm">
            {exchangeLine(exchange, Date.now())}
          </Text>
          <View className="bg-secondary rounded-3xl p-4">
            {mac.empty ? (
              <>
                <Text className="font-semibold">{mac.empty.title}</Text>
                <Text className="text-muted-foreground pt-1 text-sm">
                  {mac.empty.text}
                </Text>
              </>
            ) : (
              mac.lines.map((line) => (
                <View key={line.key} className="py-1.5">
                  <Text className="font-semibold">{line.label}</Text>
                  <Text className="text-muted-foreground text-sm">
                    {line.text}
                  </Text>
                </View>
              ))
            )}
          </View>
          <Text
            className="text-muted-foreground px-4 pt-6 pb-2 text-sm font-semibold"
            accessibilityRole="header"
          >
            GitHub backup
          </Text>
          <GitHubBackupSetup />
        </KeyboardAwareScrollView>
      )}
      <ScreenBar title="Ad skipping results" />
    </>
  )
}
