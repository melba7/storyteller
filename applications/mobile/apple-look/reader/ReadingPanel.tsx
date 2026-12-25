// LOFI-FORK: what the sheet "Reading Settings" holds (see docs/POLISH-DESIGN.md, FORK.md).
import { dequal } from "dequal"
import { useRouter } from "expo-router"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import {
  type ReadaloudDecoratorStyle,
  defaultPreferences,
} from "@/database/preferencesTypes"
import { pushOnce } from "@/modules/podcasts/routes"
import { useSetBookPreferencesAsDefaultsMutation } from "@/store/localApi"
import { type UUID } from "@/uuid"

import { GroupedSection } from "@/apple-look/GroupedList"
import { ColorRow } from "@/apple-look/settings/ColorRow"
import { type DarkMode } from "@/apple-look/settings/appearance"
import { fontFace, fontNames } from "@/apple-look/settings/reading"
import {
  ActionRow,
  LinkRow,
  MenuRow,
  StepperRow,
} from "@/apple-look/settings/rows"

import { SizeButtons } from "./SizeButtons"
import { ThemeChips } from "./ThemeChips"
import { useReadingPreferences } from "./useReadingPreferences"

const DARK_MODES: readonly DarkMode[] = ["auto", false, true]
const STYLES: readonly ReadaloudDecoratorStyle[] = ["highlight", "underline"]
const percent = (part: number) => `${Math.round(part * 100)}%`

/** Size, font, theme and spacing, under a few words that show them. */
export function ReadingPanel({
  bookUuid,
  onMore,
}: {
  bookUuid: UUID | undefined
  onMore: () => void
}) {
  const reading = useReadingPreferences(bookUuid)
  if (!reading) return null
  const { preferences, theme, chooseTheme, changeText } = reading
  const { typography, colorThemes } = preferences
  // As big as on the page, up to a size that leaves the controls their room.
  const size = Math.min(17 * typography.scale, 28)
  return (
    <>
      <View className="h-18 justify-center overflow-hidden">
        <Text
          className="text-center"
          numberOfLines={2}
          allowFontScaling={false}
          style={{
            fontFamily: fontFace(typography.fontFamily),
            fontSize: size,
            lineHeight: size * Math.min(typography.lineHeight, 1.6),
          }}
        >
          The lamp turned twice before anyone spoke.
        </Text>
      </View>
      <SizeButtons
        scale={typography.scale}
        onChange={(scale) => changeText({ scale })}
      />
      <ThemeChips
        themes={colorThemes}
        chosen={theme?.name}
        fontFamily={typography.fontFamily}
        onChoose={chooseTheme}
      />
      <GroupedSection className="mt-4">
        <MenuRow
          title="Font"
          value={typography.fontFamily}
          choices={fontNames(preferences)}
          label={String}
          onChoose={(fontFamily) => changeText({ fontFamily })}
        />
        <StepperRow
          title="Line Spacing"
          value={typography.lineHeight}
          text={percent(typography.lineHeight)}
          min={1}
          max={2}
          step={0.05}
          onChange={(lineHeight) => changeText({ lineHeight })}
        />
        <LinkRow title="More" label="More reading settings" onPress={onMore} />
      </GroupedSection>
    </>
  )
}

/** What one sets once and leaves. */
export function MoreReading({ bookUuid }: { bookUuid: UUID | undefined }) {
  const router = useRouter()
  const reading = useReadingPreferences(bookUuid)
  const [setAsDefaults] = useSetBookPreferencesAsDefaultsMutation()
  if (!reading) return null
  const { preferences, all, chooseDarkMode, changeText, changeLayout } = reading
  const { typography, layout, darkMode, readaloudColor } = preferences
  const style =
    preferences.readaloudDecoratorStyle ??
    defaultPreferences.readaloudDecoratorStyle
  const left = layout.marginLeft ?? 0
  const right = layout.marginRight ?? 0
  return (
    <>
      <GroupedSection className="mt-2">
        <MenuRow
          title="Dark Pages"
          value={darkMode}
          choices={DARK_MODES}
          label={(mode) =>
            mode === "auto" ? "Automatic" : mode ? "Always" : "Never"
          }
          onChoose={chooseDarkMode}
        />
        <MenuRow
          title="Alignment"
          value={typography.alignment}
          choices={["justify", "left"] as const}
          label={(alignment) => (alignment === "left" ? "Left" : "Justified")}
          onChoose={(alignment) => changeText({ alignment })}
        />
        <StepperRow
          title="Left Margin"
          value={left}
          text={String(left)}
          min={0}
          max={50}
          step={1}
          onChange={(marginLeft) => changeLayout({ marginLeft })}
        />
        <StepperRow
          title="Right Margin"
          value={right}
          text={String(right)}
          min={0}
          max={50}
          step={1}
          onChange={(marginRight) => changeLayout({ marginRight })}
        />
      </GroupedSection>
      <GroupedSection
        title="Read Aloud"
        footer="How the sentence that is read aloud is marked."
      >
        <MenuRow
          title="Mark"
          value={style}
          choices={STYLES}
          label={(each) => (each === "highlight" ? "Highlight" : "Underline")}
          onChoose={(value) =>
            reading.changeMark({ readaloudDecoratorStyle: value })
          }
        />
        {style === "underline" ? null : (
          <ColorRow
            title="Color"
            value={readaloudColor}
            onDone={(value) => reading.changeMark({ readaloudColor: value })}
          />
        )}
      </GroupedSection>
      {bookUuid ? (
        <GroupedSection>
          <ActionRow
            title="Use for All Books"
            label="Use these settings for all books"
            disabled={dequal(all, preferences)}
            onPress={() => {
              void setAsDefaults({ bookUuid })
            }}
          />
          <ActionRow
            title="Reset Text"
            label="Reset the text to that of all books"
            disabled={dequal(typography, all.typography)}
            onPress={reading.resetText}
          />
        </GroupedSection>
      ) : null}
      <GroupedSection>
        <LinkRow
          title="Custom Themes"
          onPress={() => pushOnce(router, "/custom-theme")}
        />
        <LinkRow
          title="Custom Fonts"
          onPress={() => pushOnce(router, "/custom-fonts")}
        />
      </GroupedSection>
    </>
  )
}
