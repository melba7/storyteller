// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"

import { IOSConfig } from "expo/config-plugins"
import { describe, expect, it } from "vitest"

import {
  WIDGET_SOURCES,
  addWidgetToProject,
  keychainGroups,
  widgetFiles,
} from "./withContinueWidget"

// The smallest Xcode project the plugin needs: an app target "Storyteller" that compiles and then
// runs a script, with its configurations, and the group for the products.
const PROJECT = `// !$*UTF8*$!
{
  archiveVersion = 1; classes = {}; objectVersion = 46;
  objects = {
/* Begin PBXBuildFile section */
/* End PBXBuildFile section */
/* Begin PBXFileReference section */
    AAA1 /* Storyteller.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; path = Storyteller.app; sourceTree = BUILT_PRODUCTS_DIR; };
/* End PBXFileReference section */
/* Begin PBXFrameworksBuildPhase section */
    AAA7 /* Frameworks */ = { isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
/* End PBXFrameworksBuildPhase section */
/* Begin PBXGroup section */
    AAA2 = { isa = PBXGroup; children = ( AAA3 /* Products */, ); sourceTree = "<group>"; };
    AAA3 /* Products */ = { isa = PBXGroup; children = ( AAA1 /* Storyteller.app */, ); name = Products; sourceTree = "<group>"; };
/* End PBXGroup section */
/* Begin PBXNativeTarget section */
    AAA4 /* Storyteller */ = { isa = PBXNativeTarget; buildConfigurationList = AAB1 /* Build configuration list */; buildPhases = ( AAA9 /* First script */, AAA6 /* Sources */, AAA7 /* Frameworks */, AAA8 /* Bundle React Native code and images */, ); buildRules = (); dependencies = (); name = Storyteller; productName = Storyteller; productReference = AAA1; productType = "com.apple.product-type.application"; };
/* End PBXNativeTarget section */
/* Begin PBXProject section */
    AAA5 /* Project object */ = { isa = PBXProject; buildConfigurationList = AAB1; mainGroup = AAA2; productRefGroup = AAA3 /* Products */; projectDirPath = ""; projectRoot = ""; targets = ( AAA4 /* Storyteller */, ); };
/* End PBXProject section */
/* Begin PBXShellScriptBuildPhase section */
    AAA8 /* Bundle React Native code and images */ = { isa = PBXShellScriptBuildPhase; buildActionMask = 2147483647; files = (); name = "Bundle React Native code and images"; runOnlyForDeploymentPostprocessing = 0; shellPath = /bin/sh; shellScript = "true"; };
    AAA9 /* First script */ = { isa = PBXShellScriptBuildPhase; buildActionMask = 2147483647; files = (); name = "First script"; runOnlyForDeploymentPostprocessing = 0; shellPath = /bin/sh; shellScript = "true"; };
/* End PBXShellScriptBuildPhase section */
/* Begin PBXSourcesBuildPhase section */
    AAA6 /* Sources */ = { isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
/* End PBXSourcesBuildPhase section */
/* Begin XCBuildConfiguration section */
    AAB2 /* Release */ = { isa = XCBuildConfiguration; buildSettings = { PRODUCT_BUNDLE_IDENTIFIER = app; }; name = Release; };
/* End XCBuildConfiguration section */
/* Begin XCConfigurationList section */
    AAB1 /* Build configuration list */ = { isa = XCConfigurationList; buildConfigurations = ( AAB2 /* Release */, ); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
/* End XCConfigurationList section */
  };
  rootObject = AAA5 /* Project object */;
}
`

function open() {
  const root = mkdtempSync(join(tmpdir(), "widget-"))
  const folder = join(root, "ios", "Storyteller.xcodeproj")
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, "project.pbxproj"), PROJECT)
  return IOSConfig.XcodeUtils.getPbxproj(root)
}

const APP = { appId: "org.example.app", team: "TEAM123456" }

/** The names of a target's build phases, in order. */
function phases(project: ReturnType<typeof open>, target: RegExp): string[] {
  const targets = Object.values(
    project.pbxNativeTargetSection() as Record<
      string,
      { name?: string; buildPhases?: { comment: string }[] }
    >,
  )
  const found = targets.find(({ name }) => target.test(String(name)))
  return (found?.buildPhases ?? []).map(({ comment }) => comment)
}

describe("addWidgetToProject", () => {
  it("adds a target with the widget's Swift, under the app's bundle ID", () => {
    const project = open()
    addWidgetToProject(project, APP)
    expect(phases(project, /ContinueWidget/)).toEqual([
      "Sources",
      "Frameworks",
      "Resources",
    ])
    const text = project.writeSync()
    for (const source of WIDGET_SOURCES) {
      expect(text).toContain(`${basename(source)} in Sources`)
    }
    expect(text).toContain(
      'PRODUCT_BUNDLE_IDENTIFIER = "org.example.app.widget"',
    )
    expect(text).toContain("DEVELOPMENT_TEAM = TEAM123456")
  })

  it("builds it before the app and copies it in before the app's scripts run", () => {
    const project = open()
    addWidgetToProject(project, APP)
    expect(phases(project, /^Storyteller$/)).toEqual([
      "First script",
      "Sources",
      "Frameworks",
      "Copy Files",
      "Bundle React Native code and images",
    ])
    const text = project.writeSync()
    expect(text).toContain("ContinueWidget.appex in Copy Files")
    expect(text).toContain("isa = PBXTargetDependency")
  })

  it("adds it only once when prebuild runs twice", () => {
    const project = open()
    addWidgetToProject(project, APP)
    const once = project.writeSync()
    addWidgetToProject(project, APP)
    expect(project.writeSync()).toBe(once)
  })
})

describe("the shared keychain", () => {
  it("keeps the app's own group first, so what it stored before is found", () => {
    expect(keychainGroups("org.example.app", "TEAM123456")).toEqual({
      own: "TEAM123456.org.example.app",
      shared: "TEAM123456.org.example.app.shared",
    })
  })

  it("is left out of a build with no team", () => {
    expect(keychainGroups("org.example.app", undefined)).toBeNull()
    const files = widgetFiles({
      ...APP,
      team: undefined,
      name: "App",
      version: "1.0.0",
      buildNumber: "7",
    })
    for (const text of Object.values(files)) {
      expect(text).not.toContain("shared")
    }
  })

  it("is named in the widget's Info.plist and in what it is signed for", () => {
    const files = widgetFiles({
      ...APP,
      name: "App & more",
      version: "1.0.0",
      buildNumber: "7",
    })
    const group = "<string>TEAM123456.org.example.app.shared</string>"
    expect(files["ContinueWidget.entitlements"]).toContain(group)
    const info = files["ContinueWidget-Info.plist"]
    expect(info).toContain(`<key>ContinueWidgetGroup</key>${group}`)
    expect(info).toContain("<key>CFBundleVersion</key><string>7</string>")
    expect(info).toContain("App &amp; more")
  })
})

describe("the widget's sources", () => {
  it("are there to be copied", () => {
    for (const source of WIDGET_SOURCES) {
      expect(existsSync(join(__dirname, "..", "..", "..", source))).toBe(true)
    }
  })
})
