// LOFI-FORK: the podcasts section's publisher page (see docs/POLISH-DESIGN.md, FORK.md).
import { tabBase } from "./routes"

/**
 * The page of everything that one publisher makes, in the tab you are in. The name is encoded once
 * here on top of the link's own encoding, as in `previewHref`: "100% Invisible" stays whole.
 */
export function publisherHref(segments: readonly string[], name: string) {
  return {
    pathname: `${tabBase(segments)}/publisher/[name]`,
    params: { name: encodeURIComponent(name) },
  }
}
