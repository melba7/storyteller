import type { LucideIcon, LucideProps } from "lucide-react-native"
import { withUniwind } from "uniwind"

import { AppleSymbol, HAS_SYMBOLS } from "@/apple-look/AppleSymbol"
import { type SymbolWeight } from "@/apple-look/symbol.types"
import { symbolFor } from "@/apple-look/symbolNames"
import { cn } from "@/lib/utils"

type IconProps = LucideProps & {
  as: LucideIcon
  /** The weight of the words beside it, for iOS's symbols. */
  weight?: SymbolWeight
}

/** An SF Symbol of this size is about as large as a Lucide icon in its square of 1. */
const SYMBOL_SCALE = 0.8

function symbolWeight(
  size: number,
  strokeWidth: LucideProps["strokeWidth"],
): SymbolWeight {
  const stroke = Number(strokeWidth ?? 2)
  if (stroke >= 2.5) return "semibold"
  if (stroke < 2) return "light"
  // A thin line gets lost in a very small symbol
  return size <= 16 ? "medium" : "regular"
}

function BaseIconImpl({ as: IconComponent, weight, ...props }: IconProps) {
  // LOFI-FORK: "currentColor" is always black here, so a filled icon gets the icon's own colour
  const fill = props.fill === "currentColor" ? props.color : props.fill
  // LOFI-FORK: iOS draws Apple's symbol in the middle of the icon's square
  const symbol = HAS_SYMBOLS
    ? symbolFor(IconComponent, !!fill && fill !== "none")
    : undefined
  if (symbol) {
    const size = Number(props.size ?? 14)
    return (
      <AppleSymbol
        name={symbol}
        box={size}
        points={size * SYMBOL_SCALE}
        weight={weight ?? symbolWeight(size, props.strokeWidth)}
        color={props.color}
      />
    )
  }
  return <IconComponent {...props} {...(fill ? { fill } : {})} />
}

const IconImpl = withUniwind(BaseIconImpl, {
  color: {
    fromClassName: "className",
    styleProperty: "color",
  },
})

/**
 * A wrapper component for Lucide icons with Nativewind `className` support via `withUniwind`.
 *
 * This component allows you to render any Lucide icon while applying utility classes
 * using `nativewind`. It avoids the need to wrap or configure each icon individually.
 *
 * @component
 * @example
 * ```tsx
 * import { ArrowRight } from 'lucide-react-native';
 * import { Icon } from '@/registry/components/ui/icon';
 *
 * <Icon as={ArrowRight} className="text-red-500" size={16} />
 * ```
 *
 * @param {LucideIcon} as - The Lucide icon component to render.
 * @param {string} className - Utility classes to style the icon using Nativewind.
 * @param {number} size - Icon size (defaults to 14).
 * @param {...LucideProps} ...props - Additional Lucide icon props passed to the "as" icon.
 */
function Icon({
  as: IconComponent,
  className,
  size = 14,
  ...props
}: IconProps) {
  return (
    <IconImpl
      as={IconComponent}
      className={cn("text-foreground", className)}
      size={size}
      {...props}
    />
  )
}

export { Icon }
