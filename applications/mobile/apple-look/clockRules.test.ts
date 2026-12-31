// LOFI-FORK: no page may keep the time of its first draw (see FORK.md).
//
// The React Compiler keeps whatever a component works out of nothing that can change, for as long as
// the component is there. The clock looks like that to it, so "5m ago" stayed "5m ago" for a whole
// day on pages that iOS keeps behind the tabs. No test of a component's words sees it, because the
// tests run without the compiler. So this one runs it over the files that read the clock.
import { createRequire } from "node:module"
import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { HOOKS, SCREENS } from "./lookRules"

const ROOT = resolve(__dirname, "..")
const own = createRequire(join(ROOT, "package.json"))
const expo = createRequire(own.resolve("babel-preset-expo/package.json"))

interface Path {
  node: { loc?: { start: { line: number } }; test?: object }
  parentPath: Path | null
  isFunction(): boolean
  isIfStatement(): boolean
  toString(): string
}
const babel = own("@babel/core") as {
  transformSync(code: string, options: object): { ast: object }
  traverse(ast: object, visitor: Record<string, (path: Path) => void>): void
}
const compiler = expo("babel-plugin-react-compiler") as object

const CLOCK = /\b(?:Date\.now\(\)|new Date\(\)|(?<!function )minuteNow\(\))/
/** The compiler's own words for "nothing is kept here yet". */
const ONCE = /^if \([^{]*memo_cache_sentinel/

/** Whether this runs only while its place is still empty, and at once: not in a function. */
function onlyOnce(call: Path): boolean {
  let at: Path | null = call
  while (at && !at.isFunction()) {
    if (at.isIfStatement() && ONCE.test(at.toString())) return true
    at = at.parentPath
  }
  return false
}

/** The lines on which the compiled code reads the clock once for ever. */
function frozenClocks(path: string, code: string): string[] {
  const { ast } = babel.transformSync(code, {
    filename: join(ROOT, path),
    configFile: false,
    babelrc: false,
    ast: true,
    code: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [[compiler, { target: "19", panicThreshold: "none" }]],
  })
  const found: string[] = []
  const visit = (call: Path) => {
    if (!new RegExp(`^${CLOCK.source}$`).test(call.toString())) return
    if (onlyOnce(call)) found.push(`${path}:${call.node.loc?.start.line}`)
  }
  babel.traverse(ast, { CallExpression: visit, NewExpression: visit })
  return found
}

describe("the clock on a page", () => {
  it("is read by a hook, not once for ever", () => {
    expect(
      frozenClocks(
        "a.tsx",
        "export function Ago() {\n  const now = Date.now()\n  return <Text>{now}</Text>\n}",
      ),
    ).toEqual(["a.tsx:2"])
    expect(
      [...SCREENS, ...HOOKS]
        .filter(([, code]) => CLOCK.test(code))
        .flatMap(([path, code]) => frozenClocks(path, code)),
    ).toEqual([])
  })
})
