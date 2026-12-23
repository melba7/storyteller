# Modern look for Books and Podcasts: design and build plan

Mo approved the mockups on 2026-12-22 (canvas
https://claude.ai/artifact/FMkdu8khR1UF3CsfVh2RAz; copies of its screens are in
`/mnt/project-files/modern-look/mockup/`, outside the repo). This plan builds
them. Features do not change. Only the look and the loading states change. Base:
branch `claude/project-thread-jvjryz` (on top of the nine features).

## 0. What is already there (so we do not build it twice)

- Podcasts already has cover-tinted Up Next cards (`podcasts/UpNextCard.tsx`,
  colours from `cardPalette` in `modules/podcasts/homeLook.ts`), a press spring
  (`podcasts/PressableScale.tsx`, scale 0.96, no haptic, used in 13 files),
  haptics (`podcasts/haptics.ts`) and still (not shimmering) loading shelves
  (`podcasts/ShelfSkeleton.tsx`).
- The Books player (`app/(root)/listen/[uuid].tsx`) already takes the cover's
  colour (`apple-look/coverColor.ts`).
- The Books grid already gives 5 columns on the open Duo
  (`components/bookGridLayout.ts`).
- Colours: the existing variables are enough (`bg-secondary`,
  `text-muted-foreground`, `bg-primary/15`, `text-primary`). No new colour
  variables: every theme in `podcasts/themes.css` must declare the same
  variables.
- Tests are vitest (`yarn test:mobile`) and only run pure `.ts` files (see
  `applications/mobile/vitest.config.mts`), so every size and wording rule lives
  in a small pure file with a test beside it.

Paths below are under `applications/mobile/` unless they start with `tools/` or
`docs/`. "Fork" means a fork-owned path. "Upstream (allowed)" means the file is
already in `allowedChanges` in `tools/fork/touchpoints.json`. "Touch point"
means it has `LOFI-FORK` markers whose count is registered and must be updated
in the same commit.

## 1. New shared pieces

All are fork files. Books may import from `@/podcasts/...` (it already does).

| Piece               | Path                                                | Props                                                                                                          | Used by                                   |
| ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Press feedback      | `podcasts/PressableScale.tsx` (extend)              | adds `haptic?: "tap" \| "pick" \| false` (default `"tap"`), scale 0.95, spring `{damping: 18, stiffness: 320}` | cards, tiles, pills, chips, squares       |
| Skeleton block      | `apple-look/Skeleton.tsx`                           | `Skeleton({width?, height, radius?, className?})`, `SkeletonGroup({children})`                                 | every loading shape                       |
| Skeleton sizes      | `apple-look/skeletonSizes.ts` (+ test)              | pure functions returning the real content's sizes                                                              | skeleton screens                          |
| Section switch      | `apple-look/SectionSwitch.tsx`                      | `current: "books" \| "podcasts"`                                                                               | Books home, Podcasts Home                 |
| Section move        | `apple-look/goToSection.ts` (+ test)                | `goToSection(router, current, target)`                                                                         | SectionSwitch, `podcasts/SectionMenu.tsx` |
| Pill button         | `apple-look/PillButton.tsx`                         | `label, icon?, tone: "filled" \| "tinted" \| "onColor", ink?, onPress, accessibilityLabel`                     | Listen/Read, Continue card                |
| Square action       | `apple-look/SquareAction.tsx`                       | `label, icon, onPress?, children?` (children = a menu trigger)                                                 | book page row                             |
| Player chip         | `apple-look/PlayerChip.tsx`                         | `label, icon? \| big?, on?, ink, rest, onPress, accessibilityLabel`                                            | both players                              |
| Thin progress bar   | `apple-look/ThinBar.tsx`                            | `fraction, track?, fill?, height?`                                                                             | shelf tiles, Continue card                |
| Book progress words | `apple-look/bookProgress.ts` (+ test)               | `bookProgress(book) -> {fraction \| null, line: string}`                                                       | tiles, Continue card, Listen pill         |
| Cover colour hook   | `apple-look/useBookCoverColor.ts`                   | `useBookCoverColor(book) -> string \| null`                                                                    | Continue card, Books player               |
| Ink for a colour    | reuse `inkFor` in `modules/podcasts/playerSheet.ts` |                                                                                                                | filled pill, chips                        |

Rules for these pieces:

- **PressableScale.** The haptic fires in `onPress`, not `onPressIn`, so
  dragging a shelf with a finger on a tile does not buzz. With Reduce Motion it
  dims to 0.7 as today. Read every current caller: where `onPress` already calls
  `tap()` or `pick()`, pass `haptic={false}` so there is never a double buzz.
- **Skeleton.** A `bg-secondary` block with a light band sliding across it
  (Reanimated, 1.3 s, linear, repeating; the band is a `backgroundImage` linear
  gradient as `UpNextCard` uses, in the text colour at 6 % so it works in every
  theme). `SkeletonGroup` owns one shared clock so all blocks move together, and
  says "Loading" to VoiceOver, as the spinners did. With Reduce Motion the
  blocks are still. A skeleton shows on the same condition as the spinner it
  replaces, with no added delay.
- **SectionSwitch.** Plain React Native views (it must take the Podcasts
  themes). Track `bg-secondary`, 36 pt high, radius 12; chosen half
  `bg-background` with a soft shadow. Each half is a button with
  `accessibilityState={{selected}}`, `hitSlop` to reach 44 pt, text 14 pt
  semibold, `numberOfLines={1}`, `maxFontSizeMultiplier={1.3}`, `testID`
  `section-switch-books` / `section-switch-podcasts`. It is the first row inside
  the page's scroll view, so the large title still shrinks on scroll. Its sides
  use the page's own sides.
- **goToSection.** The moves `SectionMenu.tsx` makes today: to Podcasts
  `router.push("/podcasts")`, to Books `router.dismissTo("/")`, same section
  does nothing.
- **PillButton.** 48 pt high, radius 24, 16 pt bold, icon 18. `filled` is
  `bg-primary` with its text colour from `inkFor(primary)` (the dark purple with
  white text is only about 2.9 to 1). `tinted` is `bg-primary/15` with
  `text-primary`. `onColor` is white with the card's colour as ink. Label: one
  line, `maxFontSizeMultiplier={1.3}`, `adjustsFontSizeToFit`,
  `minimumFontScale={0.8}`.
- **SquareAction.** At least 64 pt high, radius 16, `bg-secondary`, icon 22 over
  a 12 pt semibold label (one line, `maxFontSizeMultiplier={1.3}`,
  `adjustsFontSizeToFit`).
- **PlayerChip.** At least 56 pt high, radius 16. Off: `rest` background with
  `ink` text. On: `ink` background with the sheet colour as text. Label 11 pt
  bold, one line, `maxFontSizeMultiplier={1.2}`, `adjustsFontSizeToFit`,
  `minimumFontScale={0.8}`. Full words go in `accessibilityLabel`.
- **bookProgress.** `fraction` is
  `book.position.locator.locations.totalProgression` when there is one. The line
  is "35%" and adds " · 6 h left" only when the audio's length can be summed
  from the manifest already on the phone. It never guesses. Time words from
  `formatTimeHuman`.
- **useBookCoverColor.** The effect inside `listen/[uuid].tsx` today, moved out,
  plus a small in-memory cache by cover address so a card does not flash grey
  then coloured. Null means "not known": the card is then a plain `bg-secondary`
  card with normal text colours.

## 2. Screen by screen

### 2.1 The Books | Podcasts switch (both Home screens)

- `app/(root)/index.tsx` (touch point): add `<SectionSwitch current="books" />`
  as the first child of the shelves' scroll view (iOS and Android). Mark with
  `LOFI-FORK` and update the marker count in `touchpoints.json`.
- `apple-look/BooksHomeBar.tsx`: remove the menu button; keep the logo (scroll
  to top), Search and the "..." menu. Title becomes "Home".
- `podcasts/Home.tsx`: add `<SectionSwitch current="podcasts" />` as the first
  child of the scroll view; remove the `left` menu button.
- `podcasts/SectionMenu.tsx` stays on Podcasts' New, Library and Search tabs, so
  Books is one tap away from every tab. It now calls `goToSection`. Android's
  row keeps its menu button.
- `tools/fork/ui-checks/flows/`: `lib/launch.yaml`, `cold-start.yaml`,
  `tour/open-books.yaml`, `tour/open-podcasts.yaml`, `tour/books-more.yaml`,
  `tour/lock-screen.yaml`, `tour/home-widget.yaml` open the side menu from a
  Home screen. They tap the switch instead. `flows.test.mjs` must still pass.

### 2.2 Books home

- New `apple-look/ContinueCard.tsx` with a pure picker
  `apple-look/continueCard.ts` (+ test). The book is the one used last of those
  that are "Reading", or begun and not "Read", and that have a downloaded
  format; with none there is no card. (Only the server marks a book as
  "Reading", so one from Files never was.) Card: radius 22, padding 16, at most
  430 pt wide, background `cardPalette(color).background`, text from the
  palette. Top row: cover 76 x 114, then "CONTINUE · AUDIOBOOK" (or READALOUD,
  EBOOK) one line, the title (two lines), the `bookProgress` line (one line), a
  `ThinBar`. Bottom row on its own: a wide `PillButton` "Resume" that opens
  `/listen/[uuid]` with the same params as today's headphone button, and a round
  44 pt read button that opens `/read/[uuid]` (only when the ebook or readaloud
  is on the phone). A text-only book gets a wide "Read" pill and no round
  button. Tapping the top row opens the book's page.
- `components/BookThumbnail.tsx` (upstream, allowed; keep its growth small, put
  new lines in `apple-look/BookTileProgress.tsx`): a 3 pt `ThinBar` under the
  cover when the book has a `fraction`; title two lines; last line is the
  `bookProgress` line when there is one, else the author. The tile's inner
  `Pressable` becomes `PressableScale`. The round read and listen buttons over
  the covers stay.
- `app/(root)/index.tsx`: while `hasReadBooks` is false show
  `apple-look/BooksHomeSkeleton.tsx` (card shape at the real card's height, a
  heading bar, three tiles); render `ContinueCard` above the first shelf.

### 2.3 Podcasts home and lists

- `podcasts/UpNextCard.tsx`: radius 22; the play capsule, download and "..." use
  `PressableScale` (40 pt boxes become 44). Sizes still from `upNextCardSize`.
- `podcasts/ShowShelf.tsx` + `podcasts/Home.tsx`: unplayed count badge at the
  top right of "Your Top Shows" tiles, from the data `Library` uses
  (`useShowActivity`, `badgeCount`). At least 20 x 20, 11 pt bold,
  `maxFontSizeMultiplier={1.2}`, none at 0.
- New `podcasts/UpNextSkeleton.tsx` while `useUpNextShelf().data` is undefined;
  `ShelfSkeleton` for Top Shows while shows load. `ShelfSkeleton.tsx` uses
  `Skeleton` blocks (sizes unchanged).
- New `podcasts/RowsSkeleton.tsx` (episode rows: 56 pt square, two bars) and
  `podcasts/GridSkeleton.tsx` (cells from `gridCellSize`) replace the
  page-loading `ActivityIndicator` in: `PodcastsHome.tsx`,
  `EpisodeListScreen.tsx`, `PodcastShow.tsx`, `PodcastEpisode.tsx`,
  `PodcastPreview.tsx`, `CategoryChart.tsx`, `DiscoverBrowse.tsx`,
  `History.tsx`, `Downloads.tsx`, `Bookmarks.tsx`, `PlaylistPage.tsx`,
  `PlaylistScreen.tsx`, `ManualPlaylist.tsx`.
- Spinners that stay (work in progress, not a page loading): `Search.tsx`
  "Searching", `SearchShows.tsx`, `ShowHeader.tsx`, `TranscriptView.tsx`,
  `DownloadButton.tsx`, `PlayButton.tsx`, `MiniPlayer.tsx`,
  `PlayerTransport.tsx`, `OpmlSection.tsx`, `ShowSettingsScreen.tsx`,
  `ArrangeShows.tsx`, `HeaderCapsule.tsx`.

### 2.4 Book page

- `app/(root)/book/[uuid].tsx` (upstream, allowed). Move the top of the page
  into fork files so this file gets shorter; keep its logic (queries, mutations,
  removal dialog) where it is.
  - `apple-look/BookPageTop.tsx`: centred cover (`BookThumbnailImage` with
    `showActions={false}`, 144 pt wide when the window is under 700 pt high,
    else 176), title (24 pt bold, centred, no line limit), series line, then one
    centred wrapping line "Author · read by Narrator" with today's links.
  - The Readaloud tag ("Readaloud · words light up as it reads") shows only when
    the book has a readaloud by the rule the cover's readaloud badge uses today.
    Not a button. Up to two lines.
  - `apple-look/BookPageActions.tsx` with pure rules in
    `apple-look/bookPageActions.ts` (+ test): Listen (filled) when the audiobook
    or readaloud is on the phone, opens `/listen`; Read (tinted) when the ebook
    or readaloud is on the phone, opens `/read`. One pill alone is full width.
    With nothing downloaded: one filled "Download" pill doing what today's
    download does. "Listen · 35%" only when `bookProgress` has a percent.
  - Squares, mapped to what exists: Download (today's Downloads menu or single
    action; a ring with the existing download progress; label "Download", "60%",
    "On phone"; when downloaded, the removal question as today), Reading status
    (today's status picker; label is the status name), Collections (only when
    the book is in one: opens it, or a menu of them). No Share.
  - Description, Series, Tags and Collections sections below stay.
- New `apple-look/BookPageSkeleton.tsx` replaces `<LoadingView />` on this page,
  inside a scroll view with `contentInsetAdjustmentBehavior="automatic"`.

### 2.5 Books grid and the Duo

- `components/BookGrid.tsx` (upstream, allowed): while the local books query has
  not succeeded, show `apple-look/GridSkeleton.tsx` cells sized by
  `calculateBookGridLayout`.
- `components/bookGridLayout.test.ts`: 951 wide gives 5 columns, 382 gives 2.
- Open-Duo side list: not built. Books is a plain stack with no tab bar; a side
  list for both parts would be new navigation. The 5-column grid is what the
  open Duo gets.

### 2.6 Books player

- `app/(root)/listen/[uuid].tsx` (upstream, allowed). Keep every control.
  - Cover colour moves to `useBookCoverColor`. Title two lines; then "Author ·
    read by Narrator"; the chapter title stays as the third line.
  - Above the cover, "CHAPTER 12 OF 30" only when both numbers are known.
  - Transport: the five buttons stay. Play is a white 72 pt circle with the wash
    colour as icon colour; back and forward use `podcasts/SFIcon`
    (`gobackward.15`, `goforward.30`) as the Podcasts player does. All through
    `PressableScale`, boxes at least 44 pt.
  - Chips row (when the toolbar is not in the Duo's strip): Speed, Sleep, Sounds
    (readaloud only; "Sounds on"/"Sounds off"; the tap opens today's panel),
    Chapters. Bookmark and "switch to reading" move to the top row at the right
    as 44 pt round buttons. Each item takes an optional `chip` prop that only
    changes its trigger: `components/toolbarItems/SpeedItem.tsx`,
    `SleepTimerItem.tsx`, `NavigationItem.tsx` and
    `lofi/LofiAtmosphereToolbarItem.tsx`. The row is
    `apple-look/BookPlayerChips.tsx` with labels in
    `apple-look/bookPlayerChips.ts` (+ test). `components/Toolbar.tsx` is not
    edited.
  - On the closed Duo (`rail`) the toolbar stays in the strip as today.
  - `<LoadingView />` for "book not read yet" becomes
    `apple-look/PlayerSkeleton.tsx`.
  - Chapter ticks on the scrubber: optional `marks?: number[]` on
    `components/ProgressBar.tsx`, single-file books only; dropped if it does not
    fit the session.

### 2.7 Podcasts player

- Keep `PlayerScreen.tsx` and `modules/podcasts/playerFrame.ts` untouched (the
  deep check changed both later, see 2.8).
- `podcasts/PlayerTransport.tsx`: side slots hold AirPlay (left) and Playing
  Next (right) instead of Speed and Sleep.
- `podcasts/PlayerToolbar.tsx`: four `PlayerChip`s: Speed (big "1.2×", opens
  today's speed sheet), Sleep (today's sleep sheet, minutes left when set), Skip
  ad (today's `pressSkipAd`), Transcript (today's `openTranscript`). Every
  action stays on the screen.
- The chip row is 56 pt; the measured artwork gives up the room. Look at it on a
  small iPhone and the closed Duo.

### 2.8 What the deep check added (docs/PLAN.md, L1 to L5)

- **Both parts match.** One section heading (`apple-look/SectionHeader.tsx`,
  22 pt; the podcasts' was 28) with the same gap to its tiles. A book tile
  begins where its cover begins. On a phone on its side both homes start at the
  same edge and their shelves run to the screen's. The podcast player's play
  button stands on a disc, and the small Books player has the words of the
  podcasts' one.
- **The podcast player with little height** (a phone on its side) leaves out the
  date and puts the volume under the chips, so "Skip ad" is in sight. On an open
  iPhone Duo its cover stands beside the controls, as the Books player's does.
- **Books player.** Until a book's audio is there, its chapter, times and bar
  stay empty and the buttons wait: they were those of the book before. On a
  phone on its side and on an open iPhone Duo the cover of both players stands
  beside the controls (`coverBeside` in `apple-look/sheetFrame.ts`).
- **The reader's sheets** (contents, settings, speed, a footnote) fill a phone
  on its side and have a button that closes them there
  (`apple-look/SheetTop.tsx`), and so has the podcast player
  (`podcasts/PlayerClose.tsx`): iOS closes nothing with a pull there. Their
  ground is opaque (`GroupedGround`).
- **Continue card.** "Resume" does what a tap on the widget does, so a book that
  plays already does not jump back.
- **Book page.** The Read pill says "Read · 35%" when no Listen pill beside it
  does. The status square shows a bookmark (To read), a clock (Reading) or a
  flag (Read).
- **Time left** on tiles, on the card and in Up Next counts at the speed the
  book or show is listened to.
- **Covers.** A symbol stands where a cover is missing or does not load
  (`apple-look/CoverImage.tsx`).
- **Very large text.** A page's large title grows too (`largeTitleSize`), a
  heading keeps its chevron beside its words (`useWordsWidth`), and a wide
  button stands under its row's title (`podcasts/useBigWords.ts`).
- **Wide windows.** The words of a page are a column of at most 720 pt.
- **A closed iPhone Duo.** Rows that scroll sideways end beside the strip and
  fade out there (`podcasts/ShelfRoom.tsx`).
- **What could not be loaded** (a show, a chart, a transcript) says so and has a
  "Try Again" button.

## 3. Milestones

Each ends with `tools/fork/check.sh --no-swift` and
`node tools/fork/check-fork.mjs` passing. No file ends over about 300 lines
unless it was already longer and got shorter.

- [x] **M1. Shared pieces.** Section 1 (plus the PressableScale callers checked
      for double haptics). Tests: `skeletonSizes`, `bookProgress`,
      `goToSection`.
- [x] **M2. The switch.** Section 2.1 including the tour flows. Done when both
      Home screens show the switch first, the Home bars have no menu button,
      New, Library and Search still do, and `flows.test.mjs` passes.
- [x] **M3. Books home.** Section 2.2. Test: `continueCard`. After M2.
- [x] **M4. Book page.** Section 2.4. Test: `bookPageActions`. Done when the
      page fits a readaloud, an audiobook only, an ebook only and a book not
      downloaded, and `book/[uuid].tsx` is shorter than today.
- [x] **M5. Books grid.** Section 2.5. After M3.
- [x] **M6. Podcasts home and lists.** Section 2.3. Done when only the "stay"
      spinners are left.
- [x] **M7. Books player.** Section 2.6. Test: `bookPlayerChips`.
- [x] **M8. Podcasts player.** Section 2.7. Keep `playerFrame.test.ts`
      unchanged; add chip labels to `playerLook.test.ts`.
- [x] **M9. Whole-look pass.** Tour in light, dark, `accessibility-large`,
      `duo-closed`, `duo-open`; fix what the pictures show; update `FORK.md` and
      `docs/ARCHITECTURE.md`.

After M1: the chain M2, M3, M5 and, beside it, M4, M6, M7, M8 touch different
files. `touchpoints.json` is edited by M2 only; `FORK.md` waits for M9.

## 4. Visual-bug checklist

Look at every changed screen in light, dark, Paper, Midnight, Extra Dark, text
size `extra-large` and `accessibility-large`, the closed Duo, the open Duo and
sideways.

Text

1. No title cut where the mockup shows it whole (book page title: no limit; card
   title and tile title: two lines). Check the long-title book and the book with
   no author.
2. No label cut in a pill, chip or square at normal size. At the largest size a
   label may shrink but must not clip, wrap under its icon or touch the edge.
3. "Transcript", "Sounds off", "Collections" and the longest reading status fit.
4. Ticking numbers use tabular figures and do not make their row jump.
5. The switch's two words are centred and the same size on both Home screens.
6. No font fell back to a serif or a wrong weight; headings match between the
   parts.

Colour 7. Filled Listen pill in dark mode is readable. 8. Tinted cards with very
light and very dark covers: all text and the bar read. 9. A card whose colour is
not known yet is a normal grey card and does not flash. 10. Skeletons are
visible but quiet in every theme, also Extra Dark. 11. After the phone turns
dark while open, no text keeps the old colour.

Layout 12. Closed Duo: nothing of ours under the strip; the Books player's
toolbar is still in it. 13. Open Duo: 5 columns; cards are not stretched
(Continue card at most 430 pt); players split. 14. The mini player covers no
button; the last row of each page is fully above it. 15. The large title still
shrinks on scroll on both Home screens. 16. Skeleton to content: nothing
jumps. 17. Every tap target is at least 44 x 44 pt. 18. Podcasts player on a
small iPhone and the closed Duo: artwork still shown (not under 100 pt). 19.
Safe areas: nothing under the Dynamic Island, the home bar or the side when
turned. 20. Shadows are not cut by a parent with `overflow: hidden`.

Behaviour that must be unchanged 21. Long-press menu on a book tile still opens
over the tile. 22. A swipe back does not also press what is under the
finger. 23. One haptic per press, never two; none while scrolling. 24. Reduce
Motion: no shimmer, no spring; presses dim instead. 25. VoiceOver: skeletons say
"Loading"; the switch says "Books, selected"; chips say full words.

Tour screens (`tools/fork/ui-checks/tour.sh`, on Mo's Mac; port 8479 is shared
with the other thread's tours, so ask before running): M2 `open-books`,
`open-podcasts`, `books-home`, `podcasts-tabs`, `books-more`; M3 `books-home`,
`books-home-taps`, `books-shelf-menu`; M4 `books-page`, `books-pages`,
`books-broken`; M5 `books-lists`, `books-find`, `duo-open` o01 to o04; M6
`podcasts-empty`, `podcasts-follow`, `podcasts-lists`, `podcasts-show`,
`podcasts-episode`, `podcasts-search`, `podcasts-themes`; M7 `books-player`,
`duo-open` o09 and o10; M8 `podcasts-player`, `podcasts-speed`, `podcasts-ads`,
`podcasts-notice`, `duo-open` o27 and o28; M9 all, in each appearance, text size
and Duo mode.

## 5. Risks, and what is not done

- A tile that scales inside a native long-press menu may be caught mid-spring
  (item 21). If it shows, the tile keeps the plain `Pressable`.
- The Podcasts player's layout is finely balanced: only two rows change.
- Upstream merges get harder in `BookThumbnail.tsx`, `book/[uuid].tsx`,
  `listen/[uuid].tsx` and three toolbar items. New lines go in fork files.
- Not done: Share and "add to collection" on the book page (no such actions
  exist; new features); removing the round read and listen buttons from shelf
  covers (today's one-tap way in); a Books tab bar and the open-Duo side list
  (new navigation); new colours; the mockup's "built later" motion list;
  changing `components/LoadingView.tsx` (the reader needs it); restyling the two
  mini players (2.8 only gave them the same words); the mockup's refresh button
  (pull to refresh stays).
