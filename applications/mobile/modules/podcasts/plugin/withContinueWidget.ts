// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Puts the Home Screen widget (ios-widget/ContinueWidget.swift) into the generated Xcode project: a
// target of its own, built and embedded with the app. The app leaves what the widget shows in the
// keychain (ios/ContinueSnapshot.swift), in a group both are signed for. That needs the signing
// team, so a build without one (a simulator, CI) has a widget that stays empty.
// fork.config.ts registers this plugin, so app.config.ts stays upstream's.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"

import { type ExpoConfig } from "expo/config"
import {
  type IOSConfig,
  withEntitlementsPlist,
  withInfoPlist,
  withXcodeProject,
} from "expo/config-plugins"

type XcodeProject = Parameters<
  typeof IOSConfig.XcodeUtils.addBuildSourceFileToGroup
>[0]["project"]

/** The widget's target, its folder in the Xcode project, and its product. */
export const WIDGET = "ContinueWidget"

/** The widget's Swift, relative to the app's root. The snapshot is the pod's own file. */
export const WIDGET_SOURCES = [
  join("modules", "podcasts", "ios-widget", "ContinueWidget.swift"),
  join("modules", "podcasts", "ios", "ContinueSnapshot.swift"),
]

/** The Info.plist key that ContinueSnapshot.swift reads the shared keychain group from. */
export const GROUP_KEY = "ContinueWidgetGroup"

export type WidgetFacts = {
  /** The app's bundle ID; the widget's is under it. */
  appId: string
  /** The Home Screen name, for the widget gallery. */
  name: string
  /** Both must be the app's own, or App Store Connect complains. */
  version: string
  buildNumber: string
  team: string | undefined
}

/**
 * The keychain groups. The app's own comes first: iOS puts new items into the first one, and the
 * server tokens that are already there must stay where they are.
 */
export function keychainGroups(
  appId: string,
  team: string | undefined,
): { own: string; shared: string } | null {
  return team
    ? { own: `${team}.${appId}`, shared: `${team}.${appId}.shared` }
    : null
}

type PlistValue = string | string[] | { [key: string]: PlistValue }

function escaped(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function plistValue(value: PlistValue): string {
  if (typeof value === "string") return `<string>${escaped(value)}</string>`
  if (Array.isArray(value)) {
    return `<array>${value.map(plistValue).join("")}</array>`
  }
  const entries = Object.entries(value).map(
    ([key, held]) => `<key>${escaped(key)}</key>${plistValue(held)}`,
  )
  return `<dict>${entries.join("\n")}</dict>`
}

function plist(value: { [key: string]: PlistValue }): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">${plistValue(value)}</plist>
`
}

/** The files the widget's folder needs beside its Swift. */
export function widgetFiles(facts: WidgetFacts): Record<string, string> {
  const groups = keychainGroups(facts.appId, facts.team)
  return {
    [`${WIDGET}-Info.plist`]: plist({
      CFBundleDevelopmentRegion: "$(DEVELOPMENT_LANGUAGE)",
      CFBundleDisplayName: facts.name,
      CFBundleExecutable: "$(EXECUTABLE_NAME)",
      CFBundleIdentifier: "$(PRODUCT_BUNDLE_IDENTIFIER)",
      CFBundleInfoDictionaryVersion: "6.0",
      CFBundleName: "$(PRODUCT_NAME)",
      CFBundlePackageType: "$(PRODUCT_BUNDLE_PACKAGE_TYPE)",
      CFBundleShortVersionString: facts.version,
      CFBundleVersion: facts.buildNumber,
      NSExtension: {
        NSExtensionPointIdentifier: "com.apple.widgetkit-extension",
      },
      ...(groups ? { [GROUP_KEY]: groups.shared } : {}),
    }),
    [`${WIDGET}.entitlements`]: plist(
      groups ? { "keychain-access-groups": [groups.shared] } : {},
    ),
  }
}

const unquoted = (text: unknown) => String(text).replace(/^"|"$/g, "")

/** Adds the widget's target to the project. A project that has it stays as it is. */
export function addWidgetToProject(
  project: XcodeProject,
  { appId, team }: Pick<WidgetFacts, "appId" | "team">,
): void {
  const { objects } = project.hash.project
  const targets = objects["PBXNativeTarget"] as Record<
    string,
    { name?: string; buildPhases: { value: string; comment: string }[] }
  >
  if (Object.values(targets).some(({ name }) => unquoted(name) === WIDGET)) {
    return
  }
  const app = project.getFirstTarget().uuid as string

  // The library adds the app's dependency on the widget only when these lists are there.
  objects["PBXTargetDependency"] ??= {}
  objects["PBXContainerItemProxy"] ??= {}
  const widget = project.addTarget(
    WIDGET,
    "app_extension",
    WIDGET,
    `${appId}.widget`,
  )

  for (const [type, name] of [
    ["PBXSourcesBuildPhase", "Sources"],
    ["PBXFrameworksBuildPhase", "Frameworks"],
    ["PBXResourcesBuildPhase", "Resources"],
  ] as const) {
    project.addBuildPhase([], type, name, widget.uuid)
  }
  const group = project.addPbxGroup([], WIDGET, WIDGET)
  project.addToPbxGroup(
    group.uuid,
    project.getFirstProject().firstProject.mainGroup,
  )
  for (const source of WIDGET_SOURCES) {
    project.addSourceFile(basename(source), { target: widget.uuid }, group.uuid)
  }

  const lists = project.pbxXCConfigurationList()
  const configurations = project.pbxXCBuildConfigurationSection()
  const list = lists[widget.pbxNativeTarget.buildConfigurationList]
  for (const { value } of list.buildConfigurations) {
    Object.assign(configurations[value].buildSettings, {
      CODE_SIGN_ENTITLEMENTS: `"${WIDGET}/${WIDGET}.entitlements"`,
      CODE_SIGN_STYLE: "Automatic",
      ...(team ? { DEVELOPMENT_TEAM: team } : {}),
      GENERATE_INFOPLIST_FILE: "NO",
      IPHONEOS_DEPLOYMENT_TARGET: "16.4",
      SWIFT_VERSION: "5.0",
      TARGETED_DEVICE_FAMILY: '"1,2"',
    })
  }

  // The widget is copied into the app before the scripts run. After them Xcode finds a circle: the
  // scripts read the whole app, and the copy writes into it.
  const phases = targets[app]!.buildPhases
  const embed = phases.pop()!
  const scripts = objects["PBXShellScriptBuildPhase"] ?? {}
  const sources = phases.findIndex(({ comment }) => comment === "Sources")
  const script = phases.findIndex(
    ({ value }, index) => index > sources && value in scripts,
  )
  phases.splice(script === -1 ? phases.length : script, 0, embed)
}

export default function withContinueWidget(config: ExpoConfig): ExpoConfig {
  const appId = config.ios?.bundleIdentifier
  if (!appId) throw new Error("The widget needs the app's bundle ID.")
  const facts: WidgetFacts = {
    appId,
    name: config.name,
    version: config.version ?? "1.0.0",
    buildNumber: config.ios?.buildNumber ?? "1",
    team: config.ios?.appleTeamId,
  }
  const groups = keychainGroups(appId, facts.team)
  let result = config
  if (groups) {
    result = withInfoPlist(result, (config) => {
      config.modResults[GROUP_KEY] = groups.shared
      return config
    })
    result = withEntitlementsPlist(result, (config) => {
      config.modResults["keychain-access-groups"] = [groups.own, groups.shared]
      return config
    })
  }
  return withXcodeProject(result, (config) => {
    const { projectRoot, platformProjectRoot } = config.modRequest
    const folder = join(platformProjectRoot, WIDGET)
    mkdirSync(folder, { recursive: true })
    for (const source of WIDGET_SOURCES) {
      copyFileSync(join(projectRoot, source), join(folder, basename(source)))
    }
    for (const [name, text] of Object.entries(widgetFiles(facts))) {
      writeFileSync(join(folder, name), text)
    }
    addWidgetToProject(config.modResults, facts)
    return config
  })
}
