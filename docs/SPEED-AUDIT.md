# Speed audit (after build 69)

This is a read of the code, not a measurement. Nothing was timed or changed.
Each item says how to measure it before and after. Paths are under
`applications/mobile/`. "Fork" means a fork-owned path. "Allowed" means an
upstream file listed under `allowedChanges` in `tools/fork/touchpoints.json`.
"Upstream" means it may change only at a registered touch point.

React Compiler is on (`app.config.ts:20`), so plain "inline closure" problems
are mostly handled already. The items below are the ones it cannot fix.

## Ranked by what Mo feels

### 1. Coming back to Home or New redraws every chart shelf (fork)

- Evidence: `podcasts/useChartLists.ts:95-97` retries on every focus, also after
  closing a show page. The retry runs `loadChartGroups`, and
  `modules/podcasts/chartBatch.ts:49-51` reads SQLite and runs `JSON.parse` for
  every list (about 20 on New, 10 on Home). `applyListEvent`
  (`chartBatch.ts:211`) always returns a new object, so
  `useChartLists.ts:50,55,63` set new state. `podcasts/ChartShelves.tsx:72` then
  builds a new `shows` array for every shelf, and every shelf's tiles draw
  again.
- Fix: on a quiet retry, skip lists that are ready and fresh in memory. In the
  setter, return `before` when the list's shows are the same.
- Risk: low. A failed list must still be retried.
- Measure: a vitest in `chartBatch.test.ts` (same shows give the same state
  object). On the simulator, count commits in the React profiler when going
  Library to New. It should be zero.

### 2. Home and New mount every shelf at once (fork)

- Evidence: New puts all discovery sections in one `ListFooterComponent`
  (`podcasts/LatestGrid.tsx:210`, built in `podcasts/DiscoverBrowse.tsx`, charts
  at line 124). Home is a plain `ScrollView` (`podcasts/Home.tsx:114`). That is
  12 to 25 horizontal lists, each with artwork and a `PressableScale` (one
  shared value and animated style per tile, `PressableScale.tsx:44`). This cost
  is paid at launch and at every Books to Podcasts switch.
- Fix: make each section a row of the page's `FlatList`, so shelves below the
  fold mount as they scroll in. A smaller first step is to draw only the first
  three chart shelves until the first scroll.
- Risk: medium. `maintainVisibleContentPosition` and the skeleton heights need a
  check on the picture tour.
- Measure: time from launch to the New tab being interactive, and the JS frame
  rate in the performance monitor on first scroll.

### 3. A big show's page reads everything, again and again (fork)

- Evidence: `modules/podcasts/db.ts:125` runs `SELECT *` for the whole show with
  no limit, including full `notes`, then `JSON.parse` per row (`library.ts:336`)
  and a sort in JavaScript. For Joe Rogan that is about 2,800 rows and several
  megabytes of text, to show two lines per row (`podcasts/EpisodeRow.tsx:115`).
  `podcasts/hooks.ts:47,72` reads again on every library change, such as marking
  played or a saved artwork colour (`db.ts:215`). Hidden tabs do the same: Home,
  New and Library each re-read 2 to 6 queries on every change, because the gate
  is the app state, not focus.
- Fix: add a list read that selects `substr(notes, 1, 500)`, orders in SQL and
  leaves `people` unparsed. Keep `listEpisodes` for the feed merge
  (`dbFeeds.ts:231`). In `useLibraryQuery`, hold the re-read while the screen is
  not focused and read once on focus.
- Risk: medium. The episode page takes a row by hand-over and then reads again,
  so it must not keep the short notes. Check that `stripHtml` copes with a cut
  tag.
- Measure: a vitest with `testDatabase.ts` for the new SQL. On a device, log the
  time around `listEpisodes` and the time from tap to the first row.

### 4. The refresh 1.5 s after opening blocks the JS thread (fork)

- Evidence: `modules/podcasts/background.ts:19,96` starts the refresh 1.5 s
  after the app is active, four feeds at once (`dbFeeds.ts:328`). The parse is
  native and off the main thread, but a changed feed comes back as one
  dictionary (`ios/PodcastsModule.swift:98`), converted on the JS thread: 5.5 MB
  for Joe Rogan. Then `dbFeeds.ts:231` reads all stored episodes for the merge.
  `PodcastsModule.swift:88` says a new build reads every feed in full once, so
  the first minute after each TestFlight update is the worst case. That matches
  "sluggish after build 69".
- Fix, smallest first: wait about 8 s and run two at a time. Then return the
  feed as a JSON string and `JSON.parse` it, which is much cheaper than the
  dictionary bridge. Best: pass the known guids to Swift and return only new or
  changed episodes.
- Risk: low for the delay, medium for the others (the merge rules in
  `library.ts:115`).
- Measure: log the time from `fetchFeed` resolving to the save ending, per show.
  Scroll New during the first 20 s after a cold start.

### 5. The Books | Podcasts switch rebuilds a whole section

- Evidence: `apple-look/goToSection.ts:16,18` pushes `/podcasts` or dismisses to
  `/`, so the section left is unmounted. Books home then mounts 5 or more
  shelves. `components/Shelf.tsx:42-46` (allowed) sets no `initialNumToRender`,
  so each draws 10 tiles where about 3 show. Each tile
  (`components/BookThumbnail.tsx:57-63`, allowed) has four mutation hooks, three
  queries, a native link menu and two cover images. The books list is first read
  when Books home mounts.
- Fix: in `Shelf.tsx` set `initialNumToRender={4}`, `windowSize={3}` and
  `getItemLayout`. Read the books list ahead a few seconds after launch.
- Risk: low.
- Measure: time from tapping "Books" to the shelves being drawn.

### 6. Book covers load twice and are not kept in memory

- Evidence: `apple-look/CoverImage.tsx:41` (fork) passes no `cachePolicy` or
  `recyclingKey`, and `BookGrid` recycles cells. `components/EbookCover.tsx:56`
  (allowed) sends `Bearer undefined` until the token is read, so a server cover
  fails once and loads again.
- Fix: `cachePolicy="memory-disk"`, `recyclingKey={uri}`, and no image until the
  token is known.
- Risk: low.
- Measure: scroll a shelf page and watch for grey flashes; count cover requests
  in the server log.

### 7. The book player redraws whole twice a second (allowed)

- Evidence: `app/(root)/listen/[uuid].tsx:120` selects the position in the
  512-line screen, and line 151 sets state again in a layout effect.
- Fix: move the time labels and the bar into a small child that selects the
  position itself.
- Risk: low to medium (the pan logic).
- Measure: React profiler commits per second while a book plays.

### 8. The first screen waits for three things (touch point, upstream code)

- Evidence: `components/StorytellerProvider.tsx:57,95,163` runs the migration
  check, reads the preferences and loads custom fonts one by one before any
  screen draws.
- Fix: render once the migration check is done and load the fonts after.
- Risk: medium (a reader opened at once could show the wrong font briefly).
- Measure: time from process start to the splash hiding.

## Looked at and found fine

- `apple-look/Skeleton.tsx:41`: one shared clock per group, on the UI thread.
- Shadows: only three `boxShadow` uses in the new look.
- Cover colour: read in Swift off the main thread and cached. The Books cache is
  in memory only (`useBookCoverColor.ts:16`), so the Continue card is grey for a
  moment after each launch.
- The podcast player: screens use `usePlayerValue`, so the clock redraws only
  the labels.
- Native start: the heavy scans are already on background queues
  (`ios/PodcastsAppDelegate.swift:17` and the `start()` functions).
- Launch: the router opens New directly and `warmUp.ts` reads ahead.
- Small: `podcasts/UpNextShelf.tsx:28,48` passes `Date.now()` to up to 20 cards,
  so they all redraw with Home.

## Upstream, leave alone

- `store/listeners/positionSyncListener.ts:127` runs on every action.
- `store/localApi.ts:124` re-reads all books on any change to eight tables.

## Suggested order

Items 1, 4 (the delay only), 5 and 6 are small and safe: one PR. Then 3, then 2.
Measure 7 and 8 before deciding.

## From the finger to the first move (2026-12-25)

The move of a page (0.4 to 0.5 s) is iOS's own. What one feels is how long
nothing happens after the touch. `tools/fork/ui-checks/speed-turns.sh` films
that for two builds by turns; compare only such pairs, the Mac's load moves
every number.

iOS starts a slide only when all views of the page are made. So less stands in a
page's first picture, and what it needs is there before:

- Books | Podcasts changes the tab one sees first and gives the hidden three a
  turn each after it (`apple-look/section.ts`, `turns.ts`).
- A tile or a row hands its episode over (`handOverEpisode`), and a show's tile
  begins the read of its episodes while the finger is on it
  (`podcasts/showAhead.ts`).
- A show's page slides in with two rows and draws the others on the way
  (`podcasts/ComingPage.tsx`). The same for the lower parts of a book's and an
  episode's page brought nothing in the films.
- A cover has one native view for its held menu (`BookTileLink.ios.tsx`). The
  router's `Link.Menu` makes one for every entry.
- Play and Pause turn at the tap and go back if the player says otherwise
  (`shownState` in `modules/podcasts/playback.ts`).

A second round on the same day measured the start itself. A build that writes
marks into its log and a sample of its busiest thread said where the time goes
(`start-turns.sh` in `tools/fork/ui-checks`; the numbers are from the simulator,
from the first module to the page being seen):

- Modules, database and settings take a tenth of a second. The rest was the
  drawing of the first page. `inlineRequires` brings nothing (0.1 s, less than
  the spread) and would change when listeners register, so it stays off.
- iOS built its keyboard while the first page came, because the keyboard library
  asks for it as soon as it is mounted: 0.5 s. It is built now a moment after a
  page with a search field came (`apple-look/useKeyboardAhead.ts`).
- The first page waited for what lies below the screen and in the hidden Search
  tab: 0.3 s (`apple-look/AfterStart.tsx`).
- From 1.6 s to 0.9 s in all.

Found on the way:

- Every show's page cut the notes of all its episodes into words while it was
  drawn, and again after each change of the library, for a search field that is
  rarely used: 330 ms of the app's own thread for 600 episodes with 1,000 signs
  of notes each. It does so once something is typed.
- The first search in Podcasts cut up every episode of the library in one go:
  2.3 seconds for 2,400 episodes, in which no tap was answered. It begins when
  the field opens now, in stretches of 8 ms, and the titles answer before the
  notes are done.
- The reader's page was made anew on every return to the app. It stays while
  nothing plays.
- The buttons of a book's player show play, pause and skips at the tap.
- A read-along book's sentences went to the native side and all came back: 50 to
  65 ms for 10,000 of them.

What is left, by what it could bring:

1. The bar of a page. iOS lays its glass buttons out in every push: 125 of 347
   busy samples of the main thread for a book. Fewer buttons would be faster,
   and would look different.
2. The sound after a tap on Play of a downloaded episode in a list: the exact
   times of its whole file are read first, which skipping ads needs. The episode
   in the mini player and the next one of Up Next are opened ahead since
   2026-12-31.
3. Closing the full player: a quarter of the work is its views being thrown away
   before the slide. It would take a change in react-native-screens.
4. A tile on New still makes some fifteen native views for its held menu and its
   preview. They no longer stand out in a sample of the start.
5. `useTone` reads nine style variables in each of eight to ten places of a row.

## The seventh review (2026-12-31)

It read every part of the app for slow spots too. The slides themselves take as
long as before; what became faster lies behind them:

- A letter in Podcasts' search took 212 ms on 2,400 episodes without a JIT, as
  on the phone, and takes 12 ms. Each different word is kept once, with the
  episodes that have it (`modules/podcasts/wordIndex.ts`).
- A search in the transcripts reads each one about six times faster, one at a
  time (`PodcastTranscriber+Search.swift`).
- The bookcase drew every book of the library at once. It draws the rows near
  the window (`apple-look/bookcase/shelfWindow.ts`).
- The sentences of a read-along book stay text on their way to iOS, which reads
  them once and off its main thread (`lofi/openSentences.ts`). As ten thousand
  records they took 330 ms before the first page could come.
- Play no longer waits on the main thread until the phone's audio is awake
  (`PodcastAudioSession.swift`).
- Every downloaded book's place went to its server every three seconds, one
  after the other. Now it is the ones that changed, and all of them once a
  minute (`lofi/tellPlaces.ts`).
- The phone read the Mac's files in iCloud at every Play and every ten minutes
  of listening. While the Mac marks nothing it is twice a day
  (`macExchangeStore.ts`).
