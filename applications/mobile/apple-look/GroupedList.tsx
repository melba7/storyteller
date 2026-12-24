// LOFI-FORK: the Apple Podcasts look for the Books side (see FORK.md).
import { ChevronRightIcon, type LucideIcon } from "lucide-react-native"
import {
  Children,
  Fragment,
  type ReactElement,
  type ReactNode,
  isValidElement,
} from "react"
import { Platform, Pressable, View, useWindowDimensions } from "react-native"

import { ButtonGroup } from "@/components/ui/ButtonGroup"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { timedPress } from "@/modules/podcasts/routes"

/**
 * The classes for a screen that sits behind grouped lists: a light grey in
 * light mode and black in dark mode, so the white or dark grey cards stand out.
 */
export const groupedScreenClass = "bg-secondary dark:bg-background"

/**
 * The same ground for a sheet, as the first thing in it. The sheet itself is `bg-background`: the
 * light grey is mostly see-through, and without a ground of its own iOS's glass showed the page
 * behind the words.
 */
export function GroupedGround() {
  return <View className={cn("absolute inset-0", groupedScreenClass)} />
}

/** Whether the system is iOS 26 or newer, which rounds cards more. */
const isIOS26 =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26

const ICON_INSET = 52
const TEXT_INSET = 16

/**
 * The muted text under a card. Its lines have a whole height (as every text here does), because
 * React Native can leave out the last line of a text far down a long page when heights are not
 * whole.
 */
export const footerTextClass =
  "text-muted-foreground text-[13px] leading-[18px]"

type SectionProps = {
  /** A muted heading above the card, in sentence case. */
  title?: string | undefined
  /** Muted explanatory text under the card. */
  footer?: ReactNode
  className?: string | undefined
  /** The left inset of the separators, when rows are not plain GroupedRows. */
  separatorInset?: number
  children?: ReactNode
}

/**
 * Apple's inset grouped section: an optional heading, a rounded card holding
 * the rows with a separator between them, and an optional footer.
 */
export function GroupedSection({
  title,
  footer,
  className,
  separatorInset: fixedInset,
  children,
}: SectionProps) {
  const items = Children.toArray(children)

  return (
    <View className={cn("mt-6", className)}>
      {title ? (
        <Text
          accessibilityRole="header"
          // As in the podcasts part. It looked like the footer of the card above it.
          className="text-muted-foreground mb-2 px-4 text-sm font-semibold"
        >
          {title}
        </Text>
      ) : null}
      <View
        className={cn(
          "bg-card overflow-hidden",
          isIOS26 ? "rounded-[26px]" : "rounded-2xl",
        )}
      >
        {items.map((child, i) => {
          const next = items[i + 1]
          return (
            <Fragment key={isValidElement(child) ? child.key : i}>
              {child}
              {next ? (
                <Separator inset={fixedInset ?? separatorInset(next)} />
              ) : null}
            </Fragment>
          )
        })}
      </View>
      {footer ? (
        typeof footer === "string" ? (
          <Text className={cn(footerTextClass, "mt-2 px-4")}>{footer}</Text>
        ) : (
          <View className="mt-2 px-4">{footer}</View>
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

function separatorInset(next: unknown) {
  if (!isValidElement(next)) return TEXT_INSET
  let props = (next as ReactElement<InsetProps>).props
  // A row wrapped in `<Link asChild>` is the Link's only child.
  if (props.asChild && isValidElement(props.children)) {
    props = (props.children as ReactElement<InsetProps>).props
  }
  return props.icon || props.leading ? ICON_INSET : TEXT_INSET
}

function Separator({ inset }: { inset: number }) {
  return (
    <View
      className="bg-border h-px"
      style={{ marginLeft: inset }}
      importantForAccessibility="no-hide-descendants"
    />
  )
}

type RowProps = {
  /** The row's main text, 17 points. */
  title?: ReactNode
  /** A muted line under the title, 15 points. */
  subtitle?: ReactNode
  /** A muted value at the right, like "5s" or the current choice. */
  value?: ReactNode
  /** An icon at the left, drawn in the purple tint. */
  icon?: LucideIcon | undefined
  /** A custom view at the left, for icons that are not Lucide icons. */
  leading?: ReactNode
  /** A control at the right, such as a Switch. It replaces the chevron. */
  trailing?: ReactNode
  /** Makes the row tappable, with a chevron unless `trailing` is set. */
  onPress?: (() => void) | undefined
  /** Draws the title in the destructive colour. */
  destructive?: boolean | undefined
  /** Draws the title in the purple tint, like a text button. */
  tinted?: boolean | undefined
  disabled?: boolean | undefined
  accessibilityLabel?: string | undefined
  /** Hides the chevron on a tappable row, for rows that do not open a screen. */
  hideChevron?: boolean | undefined
  className?: string | undefined
  /** Content under the title line, for example a slider across the full width. */
  children?: ReactNode
}

/**
 * Apple's list row: at least 44 points high with 16 points of padding, a
 * leading icon, title and subtitle, a trailing value or control, and a
 * chevron when it can be pressed. Children are drawn under the title line.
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
  const showChevron = onPress && !trailing && !hideChevron
  const hasHeader =
    title != null || subtitle != null || value != null || trailing != null
  // As iOS does it: at its accessibility sizes a title has no room for its words beside a value or
  // a row of choices.
  const valueBelow = useWindowDimensions().fontScale > 1.5
  const choicesBelow =
    valueBelow && isValidElement(trailing) && trailing.type === ButtonGroup
  const valueText =
    value != null ? (
      <Text
        className={cn(
          "text-muted-foreground text-[17px] leading-[22px]",
          !valueBelow && "max-w-[55%] shrink-0 text-right",
        )}
      >
        {value}
      </Text>
    ) : null

  const content = (
    <>
      {hasHeader ? (
        <View className="min-h-[44px] flex-row items-center gap-3 py-2">
          {icon ? <Icon as={icon} size={22} className="text-primary" /> : null}
          {leading}
          <View className="flex-1">
            {title != null ? (
              <Text
                className={cn(
                  "text-[17px] leading-[22px]",
                  destructive && "text-destructive",
                  tinted && "text-primary",
                  disabled && "opacity-50",
                )}
              >
                {title}
              </Text>
            ) : null}
            {subtitle != null ? (
              <Text className="text-muted-foreground text-[15px] leading-5">
                {subtitle}
              </Text>
            ) : null}
            {valueBelow ? valueText : null}
            {choicesBelow ? <View className="pt-1">{trailing}</View> : null}
          </View>
          {valueBelow ? null : valueText}
          {choicesBelow ? null : trailing}
          {showChevron ? (
            <Icon
              as={ChevronRightIcon}
              size={18}
              className="text-muted-foreground"
            />
          ) : null}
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
        className={cn("active:bg-accent px-4", className)}
      >
        {content}
      </Pressable>
    )
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessible={accessibilityLabel ? true : undefined}
      className={cn("px-4", className)}
    >
      {content}
    </View>
  )
}
