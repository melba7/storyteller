// LOFI-FORK: tests for the buttons of a page on a closed iPhone Duo on its side (see FORK.md).
import { type ReactElement, type ReactNode, createElement } from "react"
import { describe, expect, it, vi } from "vitest"

vi.mock("expo-router", () => ({
  Stack: {
    Toolbar: { Button: "Button", Menu: "Menu", MenuAction: "MenuAction" },
  },
}))

import { foldBarItems } from "@/podcasts/foldBarItems"

type Props = Record<string, unknown> & { children?: ReactNode }

const item = (type: string, props: Props, ...children: ReactNode[]) =>
  createElement(
    type,
    { key: String(props["accessibilityLabel"]), ...props },
    ...children,
  )

const onPress = vi.fn()
const plus = item("Button", {
  icon: "plus",
  accessibilityLabel: "Add",
  onPress,
})
const sort = item(
  "Menu",
  { icon: "arrow.up.arrow.down", accessibilityLabel: "Sort" },
  item("MenuAction", {}, "Newest first"),
)
const more = item(
  "Menu",
  { icon: "ellipsis", accessibilityLabel: "More" },
  item("MenuAction", {}, "Share"),
)
const clear = item("Button", { accessibilityLabel: "Clear" }, "Clear")

const only = (items: ReactNode[]) => {
  expect(items).toHaveLength(1)
  return items[0] as ReactElement<Props>
}
const lines = (menu: ReactElement<Props>) =>
  menu.props.children as ReactElement<Props>[]

describe("foldBarItems", () => {
  it("puts a page's buttons into one menu, and keeps what each does", () => {
    const menu = only(foldBarItems([plus, sort, more]))
    expect(menu.type).toBe("Menu")
    expect(menu.props).toMatchObject({
      icon: "ellipsis",
      accessibilityLabel: "More",
    })
    const [add, order, rest] = lines(menu)
    expect(add).toMatchObject({
      type: "MenuAction",
      props: { icon: "plus", children: "Add" },
    })
    const press = add?.props["onPress"] as () => void
    press()
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(order).toMatchObject({
      type: "Menu",
      props: { icon: "arrow.up.arrow.down", title: "Sort" },
    })
    expect(order?.props.children).toBe(sort.props.children)
    // The page's own "…" menu would be a "…" in a "…": its lines stand below the others.
    expect(rest).toMatchObject({ type: "Menu", props: { inline: true } })
    expect(rest?.props["icon"]).toBeUndefined()
    expect(rest?.props.children).toBe(more.props.children)
  })

  it("leaves a single button as it is", () => {
    expect(foldBarItems([more])).toEqual([more])
    const hidden = item("Button", { icon: "checklist", hidden: true })
    expect(foldBarItems([hidden, more])).toEqual([hidden, more])
  })

  it("leaves a word alone, which iOS keeps in the bar on top", () => {
    expect(foldBarItems([plus, clear])).toEqual([plus, clear])
    const items = foldBarItems([plus, clear, more])
    expect(items).toHaveLength(2)
    expect(items[0]).toBe(clear)
  })
})
