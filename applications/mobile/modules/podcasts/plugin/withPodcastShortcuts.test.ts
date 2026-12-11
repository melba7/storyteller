// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { IOSConfig } from "expo/config-plugins"
import { describe, expect, it } from "vitest"

import {
  SHORTCUTS_FILE,
  SHORTCUTS_SOURCE,
  addShortcutsToProject,
} from "./withPodcastShortcuts"

// The smallest Xcode project the plugin needs: an app target "Storyteller" with a Sources phase
// and a group of the same name.
const PROJECT = `// !$*UTF8*$!
{
  archiveVersion = 1; classes = {}; objectVersion = 46;
  objects = {
/* Begin PBXBuildFile section */
/* End PBXBuildFile section */
/* Begin PBXFileReference section */
    AAA1 /* Storyteller.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; path = Storyteller.app; sourceTree = BUILT_PRODUCTS_DIR; };
/* End PBXFileReference section */
/* Begin PBXGroup section */
    AAA2 = { isa = PBXGroup; children = ( AAA3 /* Storyteller */, ); sourceTree = "<group>"; };
    AAA3 /* Storyteller */ = { isa = PBXGroup; children = (); name = Storyteller; path = Storyteller; sourceTree = "<group>"; };
/* End PBXGroup section */
/* Begin PBXNativeTarget section */
    AAA4 /* Storyteller */ = { isa = PBXNativeTarget; buildPhases = ( AAA6 /* Sources */, ); buildRules = (); dependencies = (); name = Storyteller; productName = Storyteller; productReference = AAA1; productType = "com.apple.product-type.application"; };
/* End PBXNativeTarget section */
/* Begin PBXProject section */
    AAA5 /* Project object */ = { isa = PBXProject; mainGroup = AAA2; projectDirPath = ""; projectRoot = ""; targets = ( AAA4 /* Storyteller */, ); };
/* End PBXProject section */
/* Begin PBXSourcesBuildPhase section */
    AAA6 /* Sources */ = { isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
/* End PBXSourcesBuildPhase section */
  };
  rootObject = AAA5 /* Project object */;
}
`

function open() {
  const root = mkdtempSync(join(tmpdir(), "shortcuts-"))
  const folder = join(root, "ios", "Storyteller.xcodeproj")
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, "project.pbxproj"), PROJECT)
  return IOSConfig.XcodeUtils.getPbxproj(root)
}

function timesInSources(text: string): number {
  return text.split(`${SHORTCUTS_FILE} in Sources`).length - 1
}

describe("addShortcutsToProject", () => {
  it("adds the shortcuts' file to the app target's Sources", () => {
    const project = open()
    addShortcutsToProject(project, "Storyteller")
    const text = project.writeSync()
    // One line in the build files and one in the Sources phase.
    expect(timesInSources(text)).toBe(2)
    expect(text).toContain(`Storyteller/${SHORTCUTS_FILE}`)
  })

  it("adds it only once when prebuild runs twice", () => {
    const project = open()
    addShortcutsToProject(project, "Storyteller")
    addShortcutsToProject(project, "Storyteller")
    expect(timesInSources(project.writeSync())).toBe(2)
  })

  it("copies from a file that exists and is outside the pod's ios folder", () => {
    expect(SHORTCUTS_SOURCE).not.toContain(join("podcasts", "ios") + "/")
    const source = readFileSync(
      join(__dirname, "..", "..", "..", SHORTCUTS_SOURCE),
      "utf-8",
    )
    expect(source).toContain("AppShortcutsProvider")
  })
})
