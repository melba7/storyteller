// LOFI-FORK: the Settings page Reading: the pages of the books (see FORK.md).
import { dequal } from "dequal"
import { useRouter } from "expo-router"

import { GroupedSection } from "@/apple-look/GroupedList"
import {
  type Preferences,
  type ReadaloudDecoratorStyle,
  defaultPreferences,
} from "@/database/preferencesTypes"
import { pushOnce } from "@/modules/podcasts/routes"
import { usePodcastsTheme } from "@/podcasts/usePodcastsTheme"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"

import { ColorRow } from "./ColorRow"
import { PagePreview } from "./PagePreview"
import { SettingsPage } from "./SettingsPage"
import { SliderRow } from "./SliderRow"
import { type DarkMode, lookOf, withLook } from "./appearance"
import { ACCOUNT_FONTS_HREF, ACCOUNT_THEMES_HREF } from "./places"
import { fontNames } from "./reading"
import { ActionRow, LinkRow, MenuRow, SwitchRow } from "./rows"

const DARK_MODES: readonly DarkMode[] = ["auto", false, true]
const darkModeLabel = (mode: DarkMode) =>
  mode === "auto" ? "Automatic" : mode ? "Always" : "Never"

export function ReadingPage() {
  const { data: preferences } = useGetGlobalPreferencesQuery()
  if (!preferences) return <SettingsPage title="Reading">{null}</SettingsPage>
  return (
    <SettingsPage title="Reading">
      <PagePreview preferences={preferences} />
      <Words preferences={preferences} />
      <Colors preferences={preferences} />
      <Layout preferences={preferences} />
      <Readalouds preferences={preferences} />
    </SettingsPage>
  )
}

type Props = { preferences: Preferences }

function Colors({ preferences }: Props) {
  const router = useRouter()
  const [update] = useUpdateGlobalPreferenceMutation()
  const { choice, setChoice } = usePodcastsTheme()
  const names = (dark: boolean) =>
    preferences.colorThemes
      .filter(({ isDark }) => isDark === dark)
      .map(({ name }) => name)

  function chooseDarkMode(value: DarkMode) {
    // The app itself goes by this setting until it has a look of its own. It keeps the one it has.
    if (choice.mode === "app")
      setChoice(withLook(choice, lookOf(choice, preferences.darkMode)))
    void update({ name: "darkMode", value })
  }

  return (
    <GroupedSection
      title="Page Colors"
      footer="How the app itself looks is under Appearance."
    >
      <MenuRow
        title="Dark Pages"
        value={preferences.darkMode}
        choices={DARK_MODES}
        label={darkModeLabel}
        onChoose={chooseDarkMode}
      />
      <MenuRow
        title="Light Theme"
        value={preferences.lightTheme}
        choices={names(false)}
        label={String}
        onChoose={(value) => void update({ name: "lightTheme", value })}
      />
      <MenuRow
        title="Dark Theme"
        value={preferences.darkTheme}
        choices={names(true)}
        label={String}
        onChoose={(value) => void update({ name: "darkTheme", value })}
      />
      <LinkRow
        title="Custom Themes"
        onPress={() => pushOnce(router, ACCOUNT_THEMES_HREF)}
      />
    </GroupedSection>
  )
}

function Words({ preferences: { typography, customFonts } }: Props) {
  const router = useRouter()
  const [update] = useUpdateGlobalPreferenceMutation()
  const change = (patch: Partial<typeof typography>) =>
    void update({ name: "typography", value: { ...typography, ...patch } })
  return (
    <GroupedSection title="Text">
      <MenuRow
        title="Font"
        value={typography.fontFamily}
        choices={fontNames({ customFonts })}
        label={String}
        onChoose={(fontFamily) => change({ fontFamily })}
      />
      <SliderRow
        title="Text Size"
        value={typography.scale}
        text={`${Math.round(typography.scale * 100)}%`}
        min={0.7}
        max={2}
        step={0.05}
        onChange={(scale) => change({ scale })}
      />
      <SliderRow
        title="Line Spacing"
        value={typography.lineHeight}
        text={`${Math.round(typography.lineHeight * 100)}%`}
        min={1}
        max={2}
        step={0.05}
        onChange={(lineHeight) => change({ lineHeight })}
      />
      <MenuRow
        title="Alignment"
        value={typography.alignment}
        choices={["justify", "left"] as const}
        label={(alignment) => (alignment === "left" ? "Left" : "Justified")}
        onChoose={(alignment) => change({ alignment })}
      />
      <LinkRow
        title="Custom Fonts"
        onPress={() => pushOnce(router, ACCOUNT_FONTS_HREF)}
      />
      <ActionRow
        title="Reset Text"
        label="Reset typography settings"
        disabled={dequal(typography, defaultPreferences.typography)}
        onPress={() => change(defaultPreferences.typography)}
      />
    </GroupedSection>
  )
}

function Layout({ preferences: { layout, floatingToolbar } }: Props) {
  const [update] = useUpdateGlobalPreferenceMutation()
  const change = (patch: Partial<typeof layout>) =>
    void update({ name: "layout", value: { ...layout, ...patch } })
  const left = layout.marginLeft ?? 0
  const right = layout.marginRight ?? 0
  return (
    <GroupedSection title="Layout">
      <MenuRow
        title="Reader Layout"
        value={layout.scroll ?? false}
        choices={[false, true]}
        label={(scroll) => (scroll ? "Scroll" : "Pages")}
        onChoose={(scroll) => change({ scroll })}
      />
      <SliderRow
        title="Left Margin"
        value={left}
        text={String(left)}
        min={0}
        max={50}
        step={1}
        onChange={(marginLeft) => change({ marginLeft })}
      />
      <SliderRow
        title="Right Margin"
        value={right}
        text={String(right)}
        min={0}
        max={50}
        step={1}
        onChange={(marginRight) => change({ marginRight })}
      />
      <SwitchRow
        title="Floating Toolbars"
        on={floatingToolbar}
        onChange={(value) => void update({ name: "floatingToolbar", value })}
      />
    </GroupedSection>
  )
}

const STYLES: readonly ReadaloudDecoratorStyle[] = ["highlight", "underline"]

function Readalouds({
  preferences: { readaloudDecoratorStyle: style, readaloudColor },
}: Props) {
  const [update] = useUpdateGlobalPreferenceMutation()
  return (
    <GroupedSection
      title="Read Aloud"
      footer="How the sentence that is read aloud is marked."
    >
      <MenuRow
        title="Mark"
        value={style ?? defaultPreferences.readaloudDecoratorStyle}
        choices={STYLES}
        label={(each) => (each === "highlight" ? "Highlight" : "Underline")}
        onChoose={(value) =>
          void update({ name: "readaloudDecoratorStyle", value })
        }
      />
      {style === "underline" ? null : (
        <ColorRow
          title="Highlight Color"
          value={readaloudColor}
          onDone={(value) => void update({ name: "readaloudColor", value })}
        />
      )}
    </GroupedSection>
  )
}
