/**
 * The Storyteller Lofi fork's own identity. See FORK.md at the repo root.
 *
 * app.config.ts builds upstream's config and then passes it through
 * `withForkIdentity` (the LOFI-FORK lines there), so the fork gets its own
 * name and bundle ID and installs next to the official Storyteller app instead
 * of replacing it. It also adds the pods for the fork's atmosphere module.
 * Change the values here, never in app.config.ts, so upstream syncs keep
 * merging cleanly.
 *
 * app.config.ts imports this file with its `.ts` extension, because Expo loads
 * app.config.ts with Node's `require`, which only finds TypeScript files by
 * their full name. Keep this file to plain, erasable TypeScript (no enums or
 * namespaces) so Node can load it without a build step.
 */
import type { ConfigContext, ExpoConfig } from "expo/config"

interface ForkIdentity {
  /** The app's name on the home screen. Development builds add " (dev)". */
  name: string
  /** Expo slug. EAS and the development client's URL scheme use it. */
  slug: string
  /**
   * iOS bundle ID and Android package name. It has to be an ID that your own
   * Apple developer account can register. Development builds add ".dev".
   */
  appId: string
  /** Expo account that owns the fork's EAS project, if it ever uses EAS. */
  easOwner?: string
  /** The fork's own EAS project ID, if it ever uses EAS. */
  easProjectId?: string
}

export const forkIdentity: ForkIdentity = {
  // Mo's choice (2026-11-17). Expo also names the generated Xcode project after it, without
  // the "+" ("Storyteller"); CI finds the workspace by pattern, so that is fine.
  name: "Storyteller+",
  slug: "storyteller-lofi",
  appId: "io.github.melba7.storytellerlofi",
}

/**
 * The Swift packages in libraries/LofiScoreKit and libraries/PodcastKit, built
 * from source by CocoaPods for the fork's modules (modules/lofi-score and
 * modules/podcasts). Each target has a podspec next to its Package.swift. The
 * paths are relative to the generated `ios` folder. (The shelved music's pods
 * live in shelved/lofi-music.)
 */
const lofiScorePods = [
  ...[
    "LofiScoreCore",
    "LofiText",
    "LofiMood",
    "LofiAudioCore",
    "LofiAtmosphere",
    "LofiScoreHost",
  ].map((name) => ({ name, path: "../../../libraries/LofiScoreKit" })),
  ...[
    "PodcastFeed",
    "PodcastPlayback",
    "PodcastDownloads",
    "PodcastTranscripts",
    "PodcastSpeech",
    "PodcastAds",
    "PodcastAdsOnDevice",
    "PodcastChapters",
    "PodcastAudioMatch",
  ].map((name) => ({
    name,
    path: "../../../libraries/PodcastKit",
  })),
]

type PluginEntry = NonNullable<ExpoConfig["plugins"]>[number]

interface BuildPropertiesOptions {
  ios?: { extraPods?: unknown[] }
}

/**
 * Adds the LofiScoreKit and PodcastKit pods to expo-build-properties' `ios.extraPods`, next
 * to upstream's own extra pods.
 */
export function withLofiScorePods(plugins: PluginEntry[]): PluginEntry[] {
  return plugins.map((entry) => {
    const [name, options] = (Array.isArray(entry) ? entry : [entry]) as [
      unknown,
      BuildPropertiesOptions | undefined,
    ]
    if (name !== "expo-build-properties") return entry
    const ios = options?.ios ?? {}
    return [
      "expo-build-properties",
      {
        ...options,
        ios: {
          ...ios,
          extraPods: [...(ios.extraPods ?? []), ...lofiScorePods],
        },
      },
    ]
  })
}

/**
 * Which atmosphere recordings the build may play, read by LofiScoreKit from
 * the Info.plist key `LofiScoreSoundEdition`. "personal" (the default, for
 * your own builds) may play recordings that are licensed for personal use
 * only; "publish" leaves them out, for a build that goes on the App Store.
 * Build with LOFI_SOUND_EDITION=publish to get the publishing edition.
 */
export function soundEdition(
  value: string | undefined = process.env["LOFI_SOUND_EDITION"],
): "personal" | "publish" {
  return value?.trim().toLowerCase() === "publish" ? "publish" : "personal"
}

export function withForkIdentity(
  upstreamConfig: (context: ConfigContext) => ExpoConfig,
): (context: ConfigContext) => ExpoConfig {
  return (context) => applyForkIdentity(upstreamConfig(context))
}

export function applyForkIdentity(config: ExpoConfig): ExpoConfig {
  // Same switch upstream uses in app.config.ts for its development variant.
  const isDev = process.env["APP_VARIANT"] === "development"
  const appId = isDev ? `${forkIdentity.appId}.dev` : forkIdentity.appId

  // The sounds import finishes in a background processing task
  // (modules/lofi-score/ios/LofiBackgroundImport.swift), next to upstream's.
  const plist = config.ios?.infoPlist ?? {}
  const modes = (plist["UIBackgroundModes"] as string[] | undefined) ?? []
  const tasks =
    (plist["BGTaskSchedulerPermittedIdentifiers"] as string[] | undefined) ?? []
  // Podcast feeds and episodes come from any host, and some still serve only plain http,
  // which iOS blocks unless the app allows it. Other podcast apps allow it too. The app
  // still tries https first. These are plist keys, not entitlements. Apple ignores
  // NSAllowsArbitraryLoads when any of the three keys below is present, so they
  // are dropped, whoever added them.
  const {
    NSAllowsArbitraryLoadsForMedia: _media,
    NSAllowsArbitraryLoadsInWebContent: _web,
    NSAllowsLocalNetworking: _local,
    ...transport
  } = (plist["NSAppTransportSecurity"] as
    | Record<string, unknown>
    | undefined) ?? {}
  const ios: NonNullable<ExpoConfig["ios"]> = {
    ...config.ios,
    bundleIdentifier: appId,
    infoPlist: {
      ...plist,
      UIBackgroundModes: modes.includes("processing")
        ? modes
        : [...modes, "processing"],
      BGTaskSchedulerPermittedIdentifiers: [
        ...tasks,
        `${appId}.soundsImport`,
        `${appId}.podcastTranscribe`,
        `${appId}.podcastAds`,
      ],
      LofiScoreSoundEdition: soundEdition(),
      NSAppTransportSecurity: {
        ...transport,
        NSAllowsArbitraryLoads: true,
      },
    },
  }
  // Set by .github/workflows/testflight.yml: every TestFlight upload needs its
  // own build number, and the signing team for an App Store build.
  const buildNumber = process.env["FORK_BUILD_NUMBER"]
  if (buildNumber) ios.buildNumber = buildNumber
  const appleTeamId = process.env["APPLE_TEAM_ID"]
  if (appleTeamId) ios.appleTeamId = appleTeamId

  const result: ExpoConfig = {
    ...config,
    name: isDev ? `${forkIdentity.name} (dev)` : forkIdentity.name,
    slug: forkIdentity.slug,
    ios,
    android: { ...config.android, package: appId },
    plugins: [
      ...withLofiScorePods(config.plugins ?? []),
      // The podcast App Shortcuts, compiled into the app target (see the plugin).
      "./modules/podcasts/plugin/withPodcastShortcuts.ts",
      // The Home Screen widget, a target of its own (see the plugin).
      "./modules/podcasts/plugin/withContinueWidget.ts",
    ],
  }

  // Upstream's EAS account and project belong to upstream. Drop them unless
  // the fork has its own.
  if (forkIdentity.easOwner) {
    result.owner = forkIdentity.easOwner
  } else {
    delete result.owner
  }
  const extra = { ...config.extra }
  delete extra["eas"]
  if (forkIdentity.easProjectId) {
    extra["eas"] = { projectId: forkIdentity.easProjectId }
  }
  result.extra = extra

  // The URL scheme deliberately stays upstream's `storyteller`: Storyteller
  // servers send the login callback to storyteller://settings, and iOS hands
  // that callback straight to the app that started the login, so the fork can
  // share the scheme with the official app.
  return result
}
