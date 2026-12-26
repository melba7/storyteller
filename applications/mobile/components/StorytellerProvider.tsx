import Clipboard from "@react-native-clipboard/clipboard"
import { PortalHost } from "@rn-primitives/portal"
import * as Fonts from "expo-font"
import * as Linking from "expo-linking"
import { DefaultTheme, ThemeProvider } from "expo-router"
import { Migrator, NO_MIGRATIONS } from "kysely"
import { type ReactNode, useEffect, useState } from "react"
import { StatusBar, View } from "react-native"
import { initialWindowMetrics } from "react-native-safe-area-context"
import { Uniwind } from "uniwind"

import "@/apple-look/lostTouch" // LOFI-FORK: a button lets go when the finger does (see FORK.md)
import { leaveStartPicture } from "@/apple-look/startPicture" // LOFI-FORK: how the start picture goes (see FORK.md)
import { db } from "@/database/db"
import ExpoMigrationProvider from "@/database/migratonProvider"
import { describeError } from "@/describeError"
import { activeBackgroundColor } from "@/design"
import { useColorTheme } from "@/hooks/useColorTheme"
import { logger } from "@/logger"
import { migrations } from "@/migrations/migrations"
import { bookImported, databaseReady } from "@/store/actions"
import { useAppDispatch } from "@/store/appState"
import {
  useLazyGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"
import { getCustomFontUrl } from "@/store/persistence/fonts"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog"
import { Text } from "./ui/text"

export function StorytellerProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const { foreground, background, dark } = useColorTheme()
  const [getPreferences] = useLazyGetGlobalPreferencesQuery()

  const [updatePreference] = useUpdateGlobalPreferenceMutation()

  const dispatch = useAppDispatch()

  const [migrationError, setMigrationError] = useState<null | {
    migrationName: string | undefined
    error: string
  }>(null)

  useEffect(() => {
    async function setup() {
      const migrator = new Migrator({
        db,
        provider: new ExpoMigrationProvider({ migrations }),
      })

      const { results, error } = await migrator.migrateToLatest()
      if (error) {
        const failedResult = results?.find(
          (result) => result.status === "Error",
        )
        if (failedResult) {
          const allMigrations = await migrator.getMigrations()
          const failedIndex = allMigrations.findIndex(
            (migration) => failedResult.migrationName === migration.name,
          )
          const beforeFailed = allMigrations[failedIndex - 1]
          // console.log("rolling back to", beforeFailed?.name ?? NO_MIGRATIONS)
          await migrator.migrateTo(beforeFailed?.name ?? NO_MIGRATIONS)
          const failed = allMigrations[failedIndex]!
          const migration = migrations[failed.name as keyof typeof migrations]
          if ("down" in migration) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await migration.down(db as any)
          }
        }
        logger.error(`Migration failed (${failedResult?.migrationName}):`)
        logger.error(error.toString())
        setMigrationError({
          migrationName: failedResult?.migrationName,
          error: error.toString(),
        })
        return
      }

      dispatch(databaseReady()) // LOFI-FORK: as in upstream's 2.13, for the download queue

      const preferences = await getPreferences().unwrap()

      let customFonts = preferences.customFonts
      // Attempt to load fonts one at a time so that
      // we can handle failures
      for (const font of preferences.customFonts) {
        try {
          await Fonts.loadAsync({
            [font.name]: { uri: getCustomFontUrl(font.filename) },
          })
        } catch (e) {
          logger.error(
            `Failed to load custom font: ${font.name}@${font.filename}`,
          )
          logger.error(e)
          customFonts = customFonts.filter((f) => f.filename !== font.filename)
        }
      }
      if (customFonts.length !== preferences.customFonts.length) {
        await updatePreference({ name: "customFonts", value: customFonts })
        // LOFI-FORK: only a font that is gone. OpenDyslexic, which is the app's own, went with it.
        const { fontFamily } = preferences.typography
        const wasTheirs = preferences.customFonts.some(
          (f) => f.name === fontFamily,
        )
        if (wasTheirs && !customFonts.some((f) => f.name === fontFamily)) {
          await updatePreference({
            name: "typography",
            value: { ...preferences.typography, fontFamily: "Literata" },
          })
        }
      }

      // LOFI-FORK: before the first page, which stood under an iPhone Duo's strip of buttons
      if (initialWindowMetrics)
        Uniwind.updateInsets(initialWindowMetrics.insets)
      setReady(true)
    }

    setup().catch((e: unknown) => {
      logger.error(e)
      setMigrationError({ migrationName: "Startup", error: describeError(e) })
    })
  }, [dispatch, getPreferences, updatePreference])

  // LOFI-FORK: once the page, or the failure, is there. The splash screen went before the page
  // came, so every start showed an empty one; and it stayed over a failure, which was never seen
  useEffect(() => {
    if (ready || migrationError) leaveStartPicture()
  }, [ready, migrationError])

  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      if (!url?.startsWith("content://") && !url?.startsWith("file://")) return
      dispatch(bookImported({ url, from: "open-with" }))
    })

    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (!url.startsWith("content://") && !url.startsWith("file://")) return
      dispatch(bookImported({ url, from: "open-with" }))
    })

    return () => subscription.remove()
  }, [dispatch])

  return (
    <ThemeProvider
      value={{
        ...DefaultTheme,
        dark,
        colors: {
          primary: foreground,
          background,
          card: background,
          text: foreground,
          border: activeBackgroundColor,
          notification: background,
        },
      }}
    >
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <View className="flex-1">
        {ready && children}
        <PortalHost name="migration-error" />
        <AlertDialog open={!!migrationError}>
          {/**<AlertDialogTrigger ref={triggerRef} />**/}
          <AlertDialogContent portalHost="migration-error">
            <AlertDialogHeader>
              {/* LOFI-FORK: a scroll view inside the text pushed the title and the button off the screen */}
              <AlertDialogTitle>
                Your library could not be opened
              </AlertDialogTitle>
              <AlertDialogDescription>
                Close the app and open it again. If this keeps happening, copy
                the error so it can be looked into.
              </AlertDialogDescription>
              <Text
                className="text-muted-foreground text-left text-[13px]"
                numberOfLines={8}
              >
                {migrationError?.error}
              </Text>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogAction
                onPress={() => {
                  Clipboard.setString(
                    `${migrationError?.migrationName}: ${migrationError?.error}`,
                  )
                }}
              >
                <Text>Copy error to clipboard</Text>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </View>
    </ThemeProvider>
  )
}
