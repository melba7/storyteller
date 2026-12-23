// LOFI-FORK: the screens' code, for tests of rules about it (see FORK.md). For tests only: it
// reads files with Node.
import { readFileSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"

const ROOT = resolve(__dirname, "..")
const FOLDERS = ["app", "apple-look", "components", "lofi", "podcasts"]

/** The code of the files with such a name, by its path in the app's folder. */
const codeOf = (named: RegExp) =>
  new Map(
    FOLDERS.flatMap((folder) =>
      readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
        .filter((name) => named.test(name))
        .map((name) => join(folder, name)),
    ).map((path) => [path, readFileSync(join(ROOT, path), "utf8")]),
  )

/** The screens' code by its path in the app's folder. */
export const SCREENS = codeOf(/\.tsx$/)

/** The same for what stands beside them in files of its own: their hooks and plain functions. */
export const HOOKS = codeOf(/(?<!\.test)\.ts$/)

/** The files whose code matches every one of `patterns`. */
export function filesWith(...patterns: RegExp[]): string[] {
  return [...SCREENS]
    .filter(([, code]) => patterns.every((pattern) => pattern.test(code)))
    .map(([path]) => path)
}

/** What a file imports from `source` to use, without the types. */
export function imported(code: string, source: string): string[] {
  return [...code.matchAll(/import (?!type )([^;]*?) from "([^"]+)"/g)]
    .filter(([, , from]) => from === source)
    .flatMap(([, names = ""]) => names.replace(/[{}]/g, "").split(","))
    .map((name) => name.trim())
    .filter((name) => name !== "" && !name.startsWith("type "))
}
