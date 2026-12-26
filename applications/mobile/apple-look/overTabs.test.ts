// LOFI-FORK: a message at the lower edge stands above the mini player from the first start on (see
// FORK.md). The hook runs here the way the app runs it: made by the React Compiler, which keeps
// what a hook worked out until something that React knows of has changed.
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { overTabs } from "./overTabsRules"

const load = createRequire(import.meta.url)
const FILE = resolve(__dirname, "overTabs.ts")
const TABS = ["(root)", "podcasts", "(tabs)", "(home)"]

/** `useAboveTabs` as the app has it, on a closed iPhone Duo with a mini player. */
function aboveTabsWith(asks: { inTabs: () => boolean }) {
  const babel = load("@babel/core") as typeof import("@babel/core")
  const made = babel.transformSync(readFileSync(FILE, "utf8"), {
    filename: FILE,
    babelrc: false,
    configFile: false,
    presets: [load.resolve("@babel/preset-typescript")],
    plugins: [
      load.resolve("babel-plugin-react-compiler"),
      load.resolve("@babel/plugin-transform-modules-commonjs"),
    ],
  })
  // One memory for each hook, kept from one drawing to the next, as React keeps it.
  const kept: unknown[][] = []
  let hook = 0
  const empty = Symbol.for("react.memo_cache_sentinel")
  const modules: Record<string, unknown> = {
    "react/compiler-runtime": {
      c: (size: number) => (kept[hook++] ??= Array<unknown>(size).fill(empty)),
    },
    "expo-router": { useSegments: () => (asks.inTabs() ? TABS : []) },
    "expo-status-bar": { useVerticalBarEdgeIOS: () => "trailing" },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34 }),
    },
    "@/modules/podcasts/lastTab": { tabsAreInFront: asks.inTabs },
    "@/modules/podcasts/routes": { HAS_TABS: true },
    "./mini/playedLast": { useHasMini: () => true },
    "./overTabsRules": { overTabs },
  }
  const hooks: { useAboveTabs?: () => number } = {}
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the app's own code, made above
  new Function("require", "exports", made?.code ?? "")(
    (name: string) => modules[name],
    hooks,
  )
  return () => {
    hook = 0
    return hooks.useAboveTabs?.()
  }
}

describe("a message at the lower edge of the screen", () => {
  it("stands above the mini player once the tabs are in front, with nothing else changed", () => {
    let inTabs = false
    const aboveTabs = aboveTabsWith({ inTabs: () => inTabs })
    // The app starts: the message's place is asked before the tabs are drawn.
    expect(aboveTabs()).toBe(0)
    inTabs = true
    // The mini player's top is 72 over the edge, and the message keeps the safe area's 34 itself.
    expect(aboveTabs()).toBe(72 - 34)
  })

  it("has only the safe area under it in the reader again", () => {
    let inTabs = true
    const aboveTabs = aboveTabsWith({ inTabs: () => inTabs })
    expect(aboveTabs()).toBe(72 - 34)
    inTabs = false
    expect(aboveTabs()).toBe(0)
  })
})
