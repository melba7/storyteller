// LOFI-FORK: each size of a cover is made from the whole picture (CoverCopyGuard.swift, see
// FORK.md). The guard reaches into expo-image and SDWebImage, so newer ones have to be looked at
// again: is a small copy still taken for the whole picture?
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const header = (name: string) =>
  read(
    "node_modules/expo-image/prebuilds/spm-deps/SDWebImage/release/SDWebImage.xcframework",
    `ios-arm64/SDWebImage.framework/Headers/${name}.h`,
  )

const guard = () => read("modules/podcasts/ios/CoverCopyGuard.swift")

describe("a cover's copy", () => {
  it("still needs the guard: expo-image looks for the whole picture in memory first", () => {
    expect(read("node_modules/expo-image/ios/Utils/ImageUtils.swift")).toMatch(
      /let sdCacheType = cachePolicy\.toSdCacheType\(\)\.rawValue[^}]*context\[\.originalQueryCacheType\] = sdCacheType\n/,
    )
  })

  it("is made from the phone's storage, where the whole picture is", () => {
    expect(guard()).toContain('NSClassFromString("SDWebImageManager")')
    expect(guard()).toContain(
      '"loadImageWithURL:options:context:progress:completed:"',
    )
    expect(header("SDWebImageManager")).toMatch(
      /loadImageWithURL:\(nullable NSURL \*\)url\s+options:\(SDWebImageOptions\)options\s+context:\(nullable SDWebImageContext \*\)context\s+progress:\(nullable SDImageLoaderProgressBlock\)progressBlock\s+completed:\(nonnull SDInternalCompletionBlock\)completedBlock;/,
    )
    // The numbers the guard uses are the places of these names.
    const places = [
      ...header("SDImageCacheDefine").matchAll(
        /^\s+(SDImageCacheType\w+),?$/gm,
      ),
    ].map((match) => match[1])
    expect(places).toEqual([
      "SDImageCacheTypeNone",
      "SDImageCacheTypeDisk",
      "SDImageCacheTypeMemory",
      "SDImageCacheTypeAll",
    ])
    expect(guard()).toContain("private static let storage = 1")
    expect(guard()).toContain("private static let everywhere = 3")
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "CoverCopyGuard.install()",
    )
  })

  it("is not taken for a cover that is drawn whole", () => {
    expect(read("apple-look/SizedImage.tsx")).toContain(
      'cachePolicy={uri === whole ? "disk" : "memory-disk"}',
    )
  })
})
