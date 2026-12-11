// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Puts the podcast App Shortcuts (ios-app/PodcastShortcuts.swift) into the main app target.
// App Intents are found only when they are compiled into the app target, not into a pod, so the
// file is copied into the generated Xcode project at prebuild and added to the target's Sources.
// fork.config.ts registers this plugin, so app.config.ts stays upstream's.
import { copyFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"

import { type ExpoConfig } from "expo/config"
import { IOSConfig, withXcodeProject } from "expo/config-plugins"

type XcodeProject = Parameters<
  typeof IOSConfig.XcodeUtils.addBuildSourceFileToGroup
>[0]["project"]

export const SHORTCUTS_FILE = "PodcastShortcuts.swift"

/** Where the shortcuts' source is kept, relative to the app's root (outside the pod). */
export const SHORTCUTS_SOURCE = join(
  "modules",
  "podcasts",
  "ios-app",
  SHORTCUTS_FILE,
)

/**
 * Adds the shortcuts' file to the app target's Sources. Running it again adds nothing,
 * because Expo skips a file that is already in the group.
 */
export function addShortcutsToProject(
  project: XcodeProject,
  projectName: string,
): void {
  IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
    filepath: join(projectName, SHORTCUTS_FILE),
    groupName: projectName,
    project,
  })
}

export default function withPodcastShortcuts(config: ExpoConfig) {
  return withXcodeProject(config, (config) => {
    const { projectRoot, platformProjectRoot } = config.modRequest
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot)
    const folder = join(platformProjectRoot, projectName)
    mkdirSync(folder, { recursive: true })
    copyFileSync(
      join(projectRoot, SHORTCUTS_SOURCE),
      join(folder, SHORTCUTS_FILE),
    )
    addShortcutsToProject(config.modResults, projectName)
    return config
  })
}
