// LOFI-FORK: the app's symbols (see FORK.md).
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

import { type LucideIcon } from "lucide-react-native"
import { describe, expect, test } from "vitest"

import { SYMBOLS, symbolFor } from "./symbolNames"

const MOBILE = join(__dirname, "..")

/** Lucide's icons under every name they are exported by, with their own name (`displayName`). */
function lucideNames(): Map<string, string> {
  const root = dirname(
    createRequire(import.meta.url).resolve("lucide-react-native/package.json"),
  )
  const all = readFileSync(
    join(root, "dist/esm/lucide-react-native.js"),
    "utf8",
  )
  const names = new Map<string, string>()
  for (const [, exported, file] of all.matchAll(
    /^export \{ (.*) \} from '\.\/icons\/(.*)\.js';$/gm,
  )) {
    const own = /createLucideIcon\("(\w+)"/.exec(
      readFileSync(join(root, "dist/esm/icons", `${file}.js`), "utf8"),
    )?.[1]
    for (const [, name] of exported!.matchAll(/default as (\w+)/g))
      names.set(name!, own!)
  }
  return names
}

/** The app's own files, without the tests. */
function sources(): { file: string; source: string }[] {
  const files = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "*.ts", "*.tsx"],
    { cwd: MOBILE, encoding: "utf8" },
  )
  return files
    .split("\n")
    .filter((file) => file && !file.includes(".test."))
    .filter((file) => existsSync(join(MOBILE, file)))
    .map((file) => ({ file, source: readFileSync(join(MOBILE, file), "utf8") }))
}

/** Each file with the Lucide icons that it imports. */
function usedIcons(): { file: string; icons: string[] }[] {
  return sources().flatMap(({ file, source }) => {
    const icons = [
      ...source.matchAll(/import \{([^}]*)\} from "lucide-react-native"/g),
    ]
      .flatMap(([, names]) => names!.split(","))
      .map((name) => name.trim().split(" as ")[0]!)
      .filter((name) => name && !/^type |^createLucideIcon$/.test(name))
    return icons.length === 0 ? [] : [{ file, icons }]
  })
}

const icon = (displayName: string) => ({ displayName }) as LucideIcon

describe("the symbols that stand for Lucide's icons", () => {
  const names = lucideNames()
  const used = usedIcons()

  test("every icon that the app uses has its symbol", () => {
    expect(used.length).toBeGreaterThan(50)
    const missing = used.flatMap(({ file, icons }) =>
      icons
        .filter((name) => !SYMBOLS[names.get(name) ?? ""])
        .map((name) => `${file}: ${name}`),
    )
    expect(missing).toEqual([])
  })

  test("no symbol is kept for an icon that Lucide does not have", () => {
    const own = new Set(names.values())
    expect(Object.keys(SYMBOLS).filter((name) => !own.has(name))).toEqual([])
  })

  test("no file has something of its own that is called Symbol", () => {
    // The React Compiler's code asks JavaScript's own `Symbol`, so such a file ends the app
    const hiding = sources()
      .filter(({ source }) =>
        /^(import \{[^}]*(?<!type )\bSymbol\b[^}]*\}|(export )?(function|const) Symbol\b)/m.test(
          source,
        ),
      )
      .map(({ file }) => file)
    expect(hiding).toEqual([])
  })

  test("a filled icon takes the solid symbol where there is one", () => {
    expect(symbolFor(icon("Play"), true)).toBe("play.fill")
    expect(symbolFor(icon("Play"), false)).toBe("play")
    expect(symbolFor(icon("Check"), true)).toBe("checkmark")
  })

  test("our own icon stays as it is drawn", () => {
    expect(symbolFor(icon("Readaloud"), false)).toBeUndefined()
  })

  test("Apple's own services keep their symbols for themselves", () => {
    const reserved =
      /airplay|airpods|applelogo|faceid|touchid|icloud|facetime|message|safari|carplay|homekit/
    expect(
      Object.values(SYMBOLS)
        .flat()
        .filter((name) => reserved.test(name ?? "")),
    ).toEqual([])
  })
})
