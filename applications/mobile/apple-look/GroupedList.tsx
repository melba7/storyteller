// LOFI-FORK: the groups of rows of settings, the same in both halves and in sheets (see
// docs/POLISH-DESIGN.md, FORK.md). podcasts/SettingsGroup.tsx has the same look for rows that bring
// their own lines.
import { ChevronRight, type LucideIcon } from "lucide-react-native"
import {
  Children,
  Fragment,
  type ReactElement,
  type ReactNode,
  createContext,
  isValidElement,
  use,
} from "react"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { ButtonGroup } from "@/components/ui/ButtonGroup"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { timedPress } from "@/modules/podcasts/routes"
import { SFIcon } from "@/podcasts/SFIcon"

import { SheetTone, useTone } from "./Tone"
import { useFontScale } from "./useFontScale"

/** The ground of a page with groups: light grey in light mode, black in dark mode. */
export const groupedScreenClass = "bg-grouped"

/** Whether the groups stand in a sheet, which is lighter than a page in dark mode. */
const OnSheet = createContext(false)

/** Put it around the groups of a sheet: they and what is in them take the sheet's colours. */
export function SheetGroups({ children }: { children: ReactNode }) {
  return (
    <OnSheet value={true}>
      <SheetTone>{children}</SheetTone>
    </OnSheet>
  )
}

/** The box around a group's rows. */
export function useGroupClass() {
  return cn(
    "overflow-hidden rounded-[26px]",
    use(OnSheet) ? "bg-sheet-group" : "bg-group",
  )
}

/**
 * On a page in a cover's colour (`ToneProvider`) everything of a group is a step of that colour. On
 * the app's own pages and in sheets the classes say it, and this is null.
 */
function useCoverStyles() {
  const tone = useTone()
  if (tone.kind !== "cover") return null
  return {
    group: { backgroundColor: tone.card },
    line: { backgroundColor: tone.line },
    ink: { color: tone.ink },
    quiet: { color: tone.quiet },
  }
}

/** The ground of a page with groups where it is a cover's colour, and nothing where its class says it. */
export function useGroupedGround() {
  const tone = useTone()
  return tone.kind === "cover" ? { backgroundColor: tone.page } : undefined
}

/** A group's title stands over its rows' words, and so does its explanation. */
export const groupTitleClass = "text-muted-foreground mb-2 px-5"

/** Lines between rows, one point high. */
export const groupLineClass = "bg-border"

/** How far rows keep from the group's sides, and what lies between a symbol and its words. */
const SIDE = 20
const SYMBOL_GAP = 12

/** At iOS's accessibility sizes a row stands differently, and its symbols are larger. */
export function useBigRows() {
  return useFontScale() > 1.5
}

/** How wide the column of a row's symbol is, how large the symbol, and how large a small arrow. */
export function useRowSymbols() {
  return useBigRows()
    ? { column: 40, symbol: 30, arrow: 18 }
    : { column: 30, symbol: 22, arrow: 13 }
}

/** Where the words after a symbol start: the line between two such rows does too. */
export function useWordsInset() {
  return SIDE + useRowSymbols().column + SYMBOL_GAP
}

/**
 * The explanation under a group, 15 regular. Its lines have a whole height (as every text here
 * does), because React Native can leave out the last line of a text far down a long page when
 * heights are not whole.
 */
export const footerTextClass =
  "text-muted-foreground text-[13.41px] leading-[17.88px]"

type SectionProps = {
  /** The group's title, 17 semibold, in title case. */
  title?: string | undefined
  /** An explanation under the group, 15 regular. */
  footer?: ReactNode
  /** `className="mt-0"` for a first group that needs no room above it. */
  className?: string | undefined
  /** The left inset of the separators, when rows are not plain GroupedRows. */
  separatorInset?: number
  children?: ReactNode
}

/**
 * Apple's inset group: an optional title, a rounded box with the rows and a line between them that
 * starts at their words, and an optional explanation under it.
 */
export function GroupedSection({
  title,
  footer,
  className,
  separatorInset: fixedInset,
  children,
}: SectionProps) {
  const cover = useCoverStyles()
  const items = Children.toArray(children)
  const group = useGroupClass()
  const words = useWordsInset()

  return (
    <View className={cn(title ? "mt-9" : "mt-7", className)}>
      {title ? (
        <Text
          variant="cardTitle"
          accessibilityRole="header"
          className={groupTitleClass}
          style={cover?.quiet}
        >
          {title}
        </Text>
      ) : null}
      <View className={group} style={cover?.group}>
        {items.map((child, i) => {
          const next = items[i + 1]
          return (
            <Fragment key={isValidElement(child) ? child.key : i}>
              {child}
              {next ? (
                <Separator
                  inset={fixedInset ?? (hasSymbol(next) ? words : SIDE)}
                />
              ) : null}
            </Fragment>
          )
        })}
      </View>
      {footer ? (
        typeof footer === "string" ? (
          <Text
            className={cn(footerTextClass, "mt-2 px-5")}
            style={cover?.quiet}
          >
            {footer}
          </Text>
        ) : (
          <View className="mt-2 px-5">{footer}</View>
        )
      ) : null}
    </View>
  )
}

type InsetProps = {
  icon?: LucideIcon
  leading?: ReactNode
  asChild?: boolean
  children?: ReactNode
}

function hasSymbol(next: unknown): boolean {
  if (!isValidElement(next)) return false
  let props = (next as ReactElement<InsetProps>).props
  // A row wrapped in `<Link asChild>` is the Link's only child.
  if (props.asChild && isValidElement(props.children)) {
    props = (props.children as ReactElement<InsetProps>).props
  }
  return Boolean(props.icon || props.leading)
}

function Separator({ inset }: { inset: number }) {
  const cover = useCoverStyles()
  return (
    <View
      className={cn("h-px", groupLineClass)}
      style={[{ marginLeft: inset, marginRight: SIDE }, cover?.line]}
      importantForAccessibility="no-hide-descendants"
    />
  )
}

/** The small chevron of a row that opens a page. */
export function RowChevron() {
  const quiet = useCSSVariable("--color-muted-foreground") as string
  return (
    <SFIcon
      name="chevron.right"
      size={useRowSymbols().arrow}
      weight="semibold"
      color={quiet}
      fallback={ChevronRight}
    />
  )
}

/** A row's symbol, in a column that is the same for all of them, so that the words line up. */
export function RowSymbol({ children }: { children: ReactNode }) {
  return (
    <View className="items-center" style={{ width: useRowSymbols().column }}>
      {children}
    </View>
  )
}

type RowProps = {
  /** The row's words, 19 regular. */
  title?: ReactNode
  /** A quiet line under them, 15 regular. */
  subtitle?: ReactNode
  /** A quiet value at the right, like "5s" or the current choice. It can stand before `trailing`. */
  value?: ReactNode
  /** A symbol at the left, in the accent. */
  icon?: LucideIcon | undefined
  /** A symbol of one's own at the left, 22 big. */
  leading?: ReactNode
  /** A control at the right, such as a Switch. It replaces the chevron. */
  trailing?: ReactNode
  /** Makes the row tappable, with a chevron unless `trailing` is set. */
  onPress?: (() => void) | undefined
  /** Draws the words in red. */
  destructive?: boolean | undefined
  /** Draws the words in the accent: the row is a button. */
  tinted?: boolean | undefined
  disabled?: boolean | undefined
  accessibilityLabel?: string | undefined
  /** Hides the chevron on a tappable row, for rows that do not open a screen. */
  hideChevron?: boolean | undefined
  className?: string | undefined
  /** Content under the row's words, for example a slider across the full width. */
  children?: ReactNode
}

/**
 * One row of a group, at least 54 high: a symbol, the words with a line under them, a value or a
 * control at the right, and a chevron when it opens a page. Children stand under all of that.
 */
export function GroupedRow({
  title,
  subtitle,
  value,
  icon,
  leading,
  trailing,
  onPress,
  destructive,
  tinted,
  disabled,
  accessibilityLabel,
  hideChevron,
  className,
  children,
}: RowProps) {
  const cover = useCoverStyles()
  const showChevron = onPress && !trailing && !hideChevron
  const hasHeader =
    title != null || subtitle != null || value != null || trailing != null
  // As iOS does it: at its accessibility sizes a title has no room for its words beside a value or
  // a row of choices.
  const valueBelow = useBigRows()
  const { symbol } = useRowSymbols()
  const choicesBelow =
    valueBelow && isValidElement(trailing) && trailing.type === ButtonGroup
  const valueText =
    value != null ? (
      <Text
        variant="body"
        className={cn(
          "text-muted-foreground",
          !valueBelow && "max-w-[55%] shrink-0 text-right",
        )}
        style={cover?.quiet}
      >
        {value}
      </Text>
    ) : null

  const content = (
    <>
      {hasHeader ? (
        <View className="min-h-[54px] flex-row items-center gap-3 py-2.5">
          {icon ? (
            <RowSymbol>
              <Icon as={icon} size={symbol} className="text-primary" />
            </RowSymbol>
          ) : null}
          {leading ? <RowSymbol>{leading}</RowSymbol> : null}
          <View className="flex-1">
            {title != null ? (
              <Text
                variant="body"
                className={cn(
                  destructive && "text-destructive",
                  tinted && "text-primary",
                  disabled && "opacity-50",
                )}
                style={destructive || tinted ? undefined : cover?.ink}
              >
                {title}
              </Text>
            ) : null}
            {subtitle != null ? (
              <Text
                variant="caption"
                className="text-muted-foreground mt-0.5"
                style={cover?.quiet}
              >
                {subtitle}
              </Text>
            ) : null}
            {valueBelow ? valueText : null}
            {choicesBelow ? <View className="pt-1">{trailing}</View> : null}
          </View>
          {valueBelow ? null : valueText}
          {choicesBelow ? null : trailing}
          {showChevron ? <RowChevron /> : null}
        </View>
      ) : null}
      {children}
    </>
  )

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        onPress={timedPress(onPress)}
        className={cn("active:bg-foreground/10 px-5", className)}
      >
        {content}
      </Pressable>
    )
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessible={accessibilityLabel ? true : undefined}
      className={cn("px-5", className)}
    >
      {content}
    </View>
  )
}
