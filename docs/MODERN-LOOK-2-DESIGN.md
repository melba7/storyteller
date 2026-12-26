# Modern look, round 2: every other page

Mo, after build 69 (2026-12-23 02:26 UTC): "Make the other pages look good too",
plus the Books/Podcasts switch on New and Library (done in 7964a79). Round 1
(`docs/MODERN-LOOK-DESIGN.md`) is the reference. Features do not change. Plan by
Fable; speed findings are in `docs/SPEED-AUDIT.md`.

## Rules for every builder

- Springs: tiles, cards, pills, chips and round buttons use
  `podcasts/PressableScale` (0.95). Full-width rows use `size="row"` (0.98) and
  keep `active:bg-secondary`. Where `onPress` already gives a haptic, pass
  `haptic={false}`.
- Loading: `apple-look/Skeleton` shapes, on the same condition as today.
  Spinners stay only for work in progress (download, follow, OPML).
- Missing or failed: `podcasts/EmptyState` (icon, title, body, one button),
  never a bare grey or red line.
- Cards are `bg-secondary rounded-3xl`; rows inside a card `rounded-xl`. Section
  headings use `SectionHeader`.
- Fork rules: only fork paths or `allowedChanges`. Not registered, so untouched:
  `author/`, `narrator/`, `series/`, `collection/`, `tag/[uuid].tsx`,
  `shelf/[type].tsx`, `server.tsx`; `settings.tsx` is a touch point.

## Milestones

- [x] N1. Shared pieces: `PressableScale` `size` prop with `pressScale.ts`
      (+test); `EmptyState` button springs, `tone="error"`; `RowsSkeleton`
      `place="card"`; `apple-look/lookRules.ts` (helpers for source-rule tests).
- [x] N2. Podcasts Search: switch first while nothing is typed, skeleton while
      searching, rows `size="row"` `rounded-xl`, tiles `rounded-2xl`, errors
      EmptyState.
- [x] N3. Show, preview and episode pages: EmptyState for missing, springs on
      round buttons and EpisodeRow body, notes and people in one card.
- [x] N4. Library and lists: rooms in one card, rows spring, EmptyState errors,
      "By hand" icon, one wording for the three dots.
- [x] N5. Profile, Stats, Ad results, Show settings: card skeletons, EmptyState,
      group titles, springs.
- [x] N6. Podcast player sheets: speed and sleep choices as chips, rows spring,
      transcript skeleton, EmptyState.
- [x] N7. Books lists: BookGrid empty state, Search hint before typing.
- [x] N8. Reader and Books player sheets: 44 pt speed presets with a filled
      choice, one sleep-time order everywhere (shortest first, Off last),
      EmptyState, skeletons.
- [x] N9. Books Settings: `LoadingView` as card skeletons, log page in a card.
- [x] S1. Speed, small and safe (audit 1, 4, 5, 6): charts kept when unchanged,
      first refresh later and two at a time, shelves draw few tiles first,
      covers cached in memory.
- [x] S2. Speed: a big show's page reads only what its rows show (audit 3).
- [x] S3. Speed: Home and New draw shelves lazily (audit 2), Books player time
      in a child (audit 7).
- [x] S4. Speed and glitches, second pass (Mo's ask 2026-12-23): Fable found 12
      slow spots and 15 glitches; windowed lists, a re-read that finds nothing
      new keeps the old state, Up Next as a windowed list, notes cut in list
      reads, the Books list read ahead, error states, the switch's height, the
      last Podcasts tab kept.
- [x] N10. Pictures on the Mac (light, dark, accessibility-large, closed Duo,
      side), two reviews, fixes. Done with the redesign (AF1 and AF6 in
      docs/PLAN.md).

## Picture checklist

1. Search, New and Library open with the switch at the same height as Home.
2. No lone spinner while loading; shapes match what arrives, no jump.
3. No lone grey or red sentence; missing and failed pages have icon, title,
   body, button.
4. Empty pages: icon at the same height, same wording for the "..." menu.
5. Rows have 12 pt corners when pressed.
6. Category tiles, Stats cards and Library rooms are rounded cards, readable in
   Paper and Extra Dark.
7. Section headings the same size on every page.
8. Stats and Ad results show card shapes first; no sliver at the sheet edge.
9. Show and episode round buttons are 44 pt or more; the show's name readable at
   rest.
10. Speed presets look enabled; the chosen one is obvious.
11. The sleep timers list times in the same order.
12. Chapters, queue and transcript rows highlight on press; nothing cut without
    a fade.
13. Books search and grid pages: empty result is a centred icon and words.
14. Books Settings, fonts and themes load as card shapes; the log is a card.
15. At accessibility-large, closed Duo and sideways: no clipped button, nothing
    under the strip or tab bar.
