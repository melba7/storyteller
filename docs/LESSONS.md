# Lessons

One line per lesson.

- Cloud yarn: set `COREPACK_NPM_REGISTRY=https://registry.npmjs.org` or corepack
  cannot fetch yarn (check.sh does this).
- Fork CI does not lint, so lint errors in fork code went unseen; run
  `tools/fork/check.sh` (it lints) before pushing.
- A picker that promises "this plays here" needs a test that asks the thing that
  plays: the sound check's stops are checked sentence by sentence against
  `AtmosphereDirector.target(at:)` (a chapter start dips the sounds until the
  new chapter's first scene, which reading the picker alone did not show).
- The follower treats a jump back of up to 8 sentences as a rewind, not a seek.
  Code that moves the narration itself must say so first
  (`NarrationFollower.expectJump`), or one-offs and scene changes behave as if
  nothing happened.
- A scoring run that hits the Claude plan's usage limit skips those scenes,
  still exits 0 and writes the score, so the sync job counted the book as done
  with silent chapters; the job now keeps a `.retry` marker and later runs fill
  the gaps.
- Keeping a squash-merged branch's old tip with `git merge -X ours` re-applied
  that tip's non-conflicting changes (P1b's mini players came back into P1c's
  screens). Use `git merge -s ours FETCH_HEAD`, which keeps the tree as it is,
  and check that `git diff HEAD^1 HEAD` is empty before pushing.
- A PodcastKit test class had a property named `hash`. It passed on Linux, but
  on macOS `XCTestCase` is an `NSObject`, so Fork CI failed to compile it. Don't
  give test classes properties that `NSObject` already has (`hash`,
  `description`, `name`).
- Expo hands every JavaScript number to Swift as a `Double`, also whole ones, so
  `values["x"] as? Int` on a `[String: Any]` from JavaScript is always nil and
  the playback settings fell back to their defaults. Read numbers from
  JavaScript as `Double` (or through a helper that takes both).
- Expo Router opens a stack on its first screen, and with no
  `unstable_settings.anchor` it orders static names shortest first. The shared
  "preview" screen in every Podcasts tab group sorted before "discover", so the
  Discover tab opened on an empty preview (Mo saw it on build 23.1). A tab whose
  home is not `index` needs an anchor; `tabStacks.test.ts` checks every tab.
- Run `yarn oxfmt` from the repository root on the changed paths. Run from
  another folder it formats the wrong files, and the format check fails (a
  builder lost a check run to it on 2026-11-17).
- In expo-router 58, options set with `<Stack.Screen options>` inside a page
  stay after that element unmounts (they go through `navigation.setOptions`),
  while `Stack.Title` and `Stack.Toolbar` are removed with it. Anything that
  changes while a screen is open (a title that appears on scroll) must use the
  composition components only.
- Column names found by other people's tools are not proof of what a column
  holds: Apple's library has `ZHASBEENPLAYED` but leaves it empty. Check a value
  against the real data (or say it is unchecked) before relying on it.
- A native large title shrinks, and the transparent bar blurs, only when the
  screen's first child is its scroll view. ScreenBar's comment said so, but
  every screen wrapped the list in a View anyway, and Mo saw titles over the
  text in 27.1. Return the list first and put the bar and overlays after it.
- `pb-safe` and a later `pb-N` on the same element fight; use `pb-safe-offset-N`
  for the inset plus a gap.
- Keep a round of Mo's fixes in one pull request and one TestFlight build. I
  planned the streaming ad skip for "after this round is on TestFlight", and Mo
  asked why it was split: add the bigger fix to the same pull request instead.
- Apple's App Transport Security keys cancel each other:
  `NSAllowsArbitraryLoads` is ignored when `NSAllowsArbitraryLoadsForMedia`,
  `...InWebContent` or `NSAllowsLocalNetworking` is set. Check the final plist,
  not one key.
- Run `yarn oxfmt` on directories before `check.sh`: on single files it can sort
  imports differently from the check.
- In `global.css`, an `@import` after other rules is an error ("@import rules
  must precede all rules"), so a theme that must override upstream values goes
  in a marked block appended at the end of the file (2026-11-17).
- With `withUniwind` missing, a third-party native view such as `GlassView`
  silently ignores `className`. Wrap it once (`withUniwind(GlassView)`) before
  styling it with classes (2026-11-17).
- An `@expo/ui` SF Symbol with no `color` is drawn in iOS's own label colour,
  not the theme's text colour, so it is wrong under a fixed Appearance. Pass the
  theme's colour (`useCSSVariable`) every time (2026-11-17).
- A restyle of a shared component reaches every screen that uses it: the Books
  look's wider `Button` padding wrapped the Podcasts swipe actions' labels.
  After merging such a change, check the other section's uses (2026-11-17).
- A worklet (gesture callback, `useAnimatedStyle`) may call only worklets: a
  helper imported from another file needs the `"worklet"` directive, or the call
  moves to the JS side with `scheduleOnRN`. Otherwise a release build crashes on
  touch (`SeekBar` and `barFraction`, 2026-11-18).
  `modules/podcasts/worklets.test.ts` now checks this.
- Moving Swift code into an extension file (`PodcastAdFinder+Queue.swift`)
  breaks any call to a `private` member of the main file, and only Mac CI
  compiles the iOS module. Grep the moved code for the main file's `private`
  members before pushing (2026-11-18, found by Fable's review).
- `SpeechAnalyzer.finalize(through:)` waits until the analyzer has consumed
  audio up to that time. Finalize through the audio really fed (the decoder and
  rate converter keep a few milliseconds back), and put a time limit on each
  step (2026-11-18).
- A rule that lowers an ad's confidence (N6: a sure ad with no line that sells
  becomes unsure) quietly breaks every older test whose fixture had no such
  line, and the tests that expect two ads can then pass for the wrong reason
  (unsure ads never merge). Give the fixtures a selling line and re-read each
  failing test before changing it (2026-11-18).
- Merge cherry-picks of parallel builders in the order the files depend on each
  other, and run the whole check on the main checkout: a worktree's typecheck
  always fails through its symlinks, so it hides real errors (2026-11-18).
- A flag that means "the first look is done" must be separate from "an ads file
  exists": a look that finds nothing saves no file (2026-11-18).
- In React Native, `flex-1` sets a flex basis of 0 and that wins over `width`:
  give a fixed column both `width` and `flexBasis` (2026-11-18, found by Opus).
- Read the whole of a reviewer-found list again after the fixes: a fix that
  changes a function's signature (`StartHold.wanted`, `sponsors`) needs every
  caller and test checked, because only Mac CI compiles the iOS module
  (2026-11-18).
- Only a Mac compiles `modules/podcasts/ios`. Before pushing, grep each new or
  changed file there for PodcastKit type names whose module it does not import:
  `AdHeadRules` without `import PodcastAds` broke the first archive of build
  31.1 (2026-11-18, found on Mo's Mac after GitHub's Macs were full).
- Apple's model errors change between iOS versions: classify an unknown error by
  type, case and a short word list instead of catching only the types we know,
  or one new error stops a whole pass (2026-11-18).
- Read the native sheet code before wiring navigation events: a cancelled swipe
  sends `gestureCancel`, not `transitionEnd` (2026-11-18, found by Sonnet and
  confirmed by Opus).
- `yarn oxfmt` on one file does not sort imports, but `check.sh` formats
  directories and does: run it on the directories (2026-11-18).
- A value that the native player reports before the audio loads (the feed's
  length) is a guess: a rule that compares the place with it, like "played",
  must not read a place past it as the end (2026-11-18, found by Opus).
- An agent's worktree starts from `origin/main`, not from the branch being
  worked on: every builder brief starts with `git merge --ff-only <branch>`, and
  its commits come back by cherry-pick (2026-11-22).
- Two tools that share a file must be tested against the same text: the Mac
  wrote shows as `feed` while the phone's reader needed `show` and `id`, and
  each side's own tests passed (2026-11-22, found before it shipped).
- The Mac's auto mode also refuses a script that fetches when it is started
  through the device shell. Leave a `.command` for Mo (2026-11-22).
- Two sides of one contract need one written rule before either is fixed: a
  removal by count, a carried-over switch and a span rule each had to change in
  Swift, TypeScript or Python at once, and the briefs carried the exact rule to
  every fixer (2026-11-22).
- A fixer told to make old tests pass can loosen the rule instead: check the fix
  against the finding, not against the tests. The promo rule came back accepting
  the same phrase twice as proof (2026-11-22).
- Fork CI runs on pull requests into main, pushes to main and by hand, not on a
  plain branch push: open the draft pull request early to get the iOS build, and
  put `[skip ci]` on a push that must not cancel a build that is running
  (2026-11-22).
- Matching a stored row by one value alone (an audio address, a count of lines)
  breaks on the odd feed or the odd moment: ask what else must be the same
  (2026-11-22).
- A launcher is only tested when every exit code of the tool it starts has been
  run through it: the gathering treated "size limit reached" as a failure and
  stopped before writing anything down on Mo's first real run (2026-11-22).
- Anything that must survive the next write cannot live only in a field the join
  rewrites: `AdJoin` drops an ad's `source`, so a "yes" kept only as a "tap" ad
  was lost at the next checkpoint and the question came back. Keep it where no
  join touches it, here inside the question itself (2026-11-23).
- A limit that drops pieces before they are counted lets the pieces through: a
  long replay broken into short ones passed both the length cap and the "mostly
  repeated" guard. Count everything first, then drop (2026-11-23).
- A new rule needs a test that fails without it: the checkers found guards,
  limits and a "never matches itself" rule that stayed green when removed. Prove
  each by deleting the rule in a copy (2026-11-23).
- Settings that act on an ad by its `source` must run before the join, on each
  finder's own list, or a joined ad has no source and skips without asking
  (2026-11-23).
- iOS files cannot be built in the cloud, but a harness that compiles the real
  files against the real PodcastKit with stubs for the app's other types finds
  most compile errors and logic slips before Fork CI (2026-11-23).
- Mo's plan allowance is shared by the cloud builders and the Mac's marking: a
  full builder fleet used the window and the marking stopped at once with 0
  episodes marked. Builders must also commit early, because a limit cut-off
  loses what is not committed (2026-11-23).
- A model file the phone refuses is silent: the scorecard just left the model
  out and every row looked weak. After a run, read the publish step's lines and
  check the scorecard has a "Plus the trained model" row before judging any
  finder. The trainer must also fix the bias at plain talk, or the many
  plain-word weights carry it and the bias ends up saying "ad" (2026-11-23).
- The Mac's test cannot see what the phone's own learners gain (one unseen
  episode per show), and the first rule switched them off for every show on 0 s
  found and 15 s cut. A finder that found nothing and cut almost nothing is not
  judged (2026-11-23).
- Measure each part of a round alone on its own branch before joining them. The
  rule that cut skips back to a remembered ad's edges looked good in the
  prototype and netted nothing when measured (6 fixed, 6 broken), and was worse
  with the phone's shorter memory (2026-11-23).
- A rule that moves a skip's border on the phone must be limited to what the
  scorecard measures. The first joint pull moved every ad on the phone (Apple's
  model, chapters, memory) while the scorecard only had the word finders' ads.
  And a limit by the finder's name switched the pull off altogether, because the
  older finders' ads carry no name: check what the data really holds before
  writing a rule on it (2026-11-23).
- Four Opus checks at extra effort beside the builders used up Mo's 5-hour
  allowance and stopped everything for 40 minutes. Run one or two agents at a
  time (2026-11-23).
- The cloud cannot start a launcher on Mo's Mac: Remote Control's own permission
  check refuses to start or stop processes, and a locked screen cannot be
  driven. Leave one double-clickable launcher that does every step in a row, and
  give a detached launcher `< /dev/null` so it does not wait at a "Press Return"
  prompt (2026-11-23).
- Builders must run the format check on every doc they touch
  (`yarn oxfmt --check` on `libraries/PodcastKit`); a merge of two branches that
  both edited the Mac tools README needs it again (2026-11-23).
- The trainer's built-in loop could not match the reference fit on version 2
  features, so a weakened test crept in. Keep the old path writing the old file
  and never loosen a test to fit a new path (2026-11-23).
- A remote session said the Mac's permission check had refused to start the
  TestFlight build, but the build had started and uploaded. Read the logs on the
  Mac before offering another way to start a job: a second start would have run
  two builds at once (2026-11-23).
- Apple's on-device model made the phone worse when the scorecard finally scored
  it (2026-11-24): never leave a finder on skip without its own scorecard row,
  and say which finders a number leaves out. I told Mo 64% before the Apple row
  was scored.
- Python tests need 15 GB free disk (teach_collect's keep-free default): they
  failed at 14 GB after Docker volumes piled up. Prune unused volumes before a
  full check (2026-11-24).
- Two builders that add a file with the same name to two branches make an
  add/add conflict at the merge: tell each builder its own test file names, and
  read the merged tests by hand (2026-11-24).
- A tool a builder changed in one branch (teach_publish.py's list of files)
  changes tests in another: after a merge, run the whole Python suite, not just
  the new files (2026-11-24).
- Docker run logs in the scratchpad lag: read the exit line, not the tail. A
  `for ... in infiniteSequence where cond` loop never ends: run swift test with
  a timeout (2026-11-24).
- A lock held around a job whose tools take the same lock themselves refuses
  them all, because flock belongs to each opened copy of the file: the nightly
  read-ahead would have done nothing every night and logged "skipped". Its shell
  test used stubs and missed it. `hold` now tells the tools it started by the
  environment (`TEACH_LOCK_HELD`), and a test runs the real tool under it. Test
  the real tool, not a stub, wherever a lock or a file handle crosses a process
  (2026-11-24).
- Marks that cost $90 had no backup until Mo asked twice; a step that spends
  money needs a backup of what it buys (2026-11-25).
- A cleanup that deletes audio was designed first as "delete what has a
  transcript and marks"; the independent check found that the ad sounds and the
  second-download comparison still learn from the audio, so deleting would have
  shrunk the library. Before deleting an input, list every step that reads it
  (2026-11-25).
- The sound bank was first tested with the audio file gone but the list entry
  intact; the cleanup sets `file` to null, and the sounds step skipped such
  entries. Test the exact state the deleting tool leaves behind (2026-11-25).
- A launcher's `read -p "message"` prints nothing when its input is not a
  terminal, so a test never saw the closing message. Print messages with `echo`
  and keep `read` for the Return key only (2026-11-25).
- A Swift error that reaches the phone's screen must be a `LocalizedError`: the
  app shows `localizedDescription`, so the sounds import showed "The operation
  couldn't be completed. (LofiScoreHost.SoundsFolderImport.ImportError error
  0.)" instead of its own sentence, which hid that the Atmosphere folder had
  been picked instead of LofiMusic (2026-11-26).
- Two builders each added a teaching file in their own worktree, and two tests
  that pin how many teaching files there are failed after the merge. Run the
  whole check right after merging parallel work, before anything is built on it
  (2026-11-26).
- The quick trial joined stretches only when they touch; the player and the
  scorer chain ads that lie within half a second. The real scorer passed one
  break fewer than the trial. A trial replays the bar with the player's own
  chain rule (2026-11-26).
- The opening lines passed their trial with a reach of 120 s, and one of the
  seven pulls on the shelf cut 83 s of show. A total hides that. Before a finder
  that moves a border ships, list each break it makes worse and how far it went
  (2026-11-27).
- A finder that only extends another finder's ad was undone together with that
  ad, and the Undo counted against the finder that was right. When a new finder
  chains its stretches to other ads, decide what an Undo of the chain takes back
  (2026-11-27).
- Two pushes to a pull request got no Fork CI run at all: the branch conflicted
  with main, where another pull request had appended a lesson at the end of this
  file too, and GitHub starts no pull request run while there is a conflict.
  When a push gets no run, look at whether the pull request can be merged first,
  and merge main into the branch (2026-11-27).
- The same gap came back a day later: the plan for the tap that carries over
  short holes said nothing about its Undo (it blamed both ads) or about what the
  listener keeps in the hole (a kind whose switch is off, what a trim cut off).
  The Opus check found both. A rule that makes a skip longer needs two answers
  in the plan before it is built: what its Undo takes back, and what in its way
  stops it (2026-11-27).
- On macOS a test class is an NSObject. A property named `hash` or a helper
  named `copy` in an XCTestCase subclass does not compile there (two failed CI
  builds), though Linux and Docker accept it. Name test helpers so that they
  cannot be NSObject's (2026-11-27).
- The first run of the scorecard row "Prepared copy" passed 159 of 222 breaks
  although its marks were the truth. The row had cut the marks to the length the
  feed states, which is shorter than the audio for 50 of 63 shelf episodes. A
  number that should be 100% by construction and is not is a bug to trace before
  it is reported, and a length comes from the audio, never from the feed
  (2026-11-28).
- The formatter reads two dollar amounts in one paragraph of Markdown as maths
  and breaks the lines around them. Write one of them in words (2026-11-27).
- The hourly preparing job would have done nothing on Mo's Mac: its download
  limit of 25 GB counted all the audio in the teaching folder, which already
  held 75 GB. Every test passed, because no test folder was that full. Before a
  job for the Mac is called ready, look at the Mac's real folders (sizes,
  counts, free space) and run the job's limits against those numbers
  (2026-11-28).
- The same job paid Claude in step 4 and found out in step 6 that it could not
  put the audio into iCloud. A job that spends money checks first, in the same
  run and with a real write, that its result can be delivered, and spends
  nothing when it cannot (2026-11-28).
- Nothing from the Mac ever reached the phone, and nothing from the phone
  reached the Mac. On an iPhone, a folder picked in iCloud Drive can be
  bookmarked only inside its security scope, so keeping the link failed and the
  app quietly copied the folder once instead. Every Mac-side score assumed the
  phone had the Mac's files. A fallback that hides a failure needs a visible
  sign, and an exchange between two devices is proven on the real devices (the
  other side's first file arriving) before anything is built on it (2026-11-28).
- A script that starts itself again must use its own full path, not `$0`: after
  a `cd`, a relative `$0` points nowhere and every later step fails. Its tests
  should start it the way its launcher does, by a relative path too
  (2026-11-28).
- Run `tools/fork/check.sh` before opening even a draft PR: the format step
  caught import order in five files that the narrow test runs missed. The Mac
  tools' collect tests read the container's real free disk, so four fail when
  under 15 GB is free; remove old worktrees first (2026-11-28).
- On macOS a long-running Swift command that reads files in chunks with
  `FileHandle` must give each read its own autorelease pool (`ChunkRead`):
  without one every chunk can stay in memory until macOS kills the program
  (signal 9, nothing printed). Linux has no such pool, so cloud runs never show
  it (2026-11-28).
- Fork CI's iOS job also runs the PodcastKit tests on macOS, where a folder does
  not open as a file at all (on Linux it opens but cannot be read). A test that
  relies on Linux behaviour fails there, so write such tests for both
  (2026-11-28).
- On the Mac, a Swift command the background jobs run must read and write only
  local files: `podcast-ads --map`, run on a file in iCloud Drive and told to
  write there, hung, while Python's plain copies into iCloud worked. Make the
  file locally and let the Python script copy it in (2026-11-28).
- A file the phone writes reaches the Mac's iCloud Drive as a placeholder, and a
  Mac program's default is not to download it: reading it fails with "Resource
  deadlock avoided". Readers of the phone's files call `setiopolicy_np` first
  (`teach_feedback.allow_icloud_downloads`), and a log line that says "could not
  be read" every run is a bug to chase, not noise (2026-11-28).
- The Python replay of the show playbook (`teach_playbook_replay.py`, scored by
  `teach_bar.py`) said +6 breaks; the Swift scorecard row said -10. Decide on a
  Swift scorecard row only, and keep a new rule switched off until it has one
  (2026-11-28).
- A GitHub probe needed four pushes to time faster-whisper: its PyAV decoding
  broke, ubuntu-latest has no ffmpeg, and `apt-get install` needs
  `apt-get update` first. Check a runner's tools in the first try (2026-11-30).
- Apple's speech recognition does not run on GitHub's macOS runners (virtual
  Macs): transcribe in CI with Whisper (2026-11-30).
- The GitHub log is the only way to see UI check pictures from the cloud: its
  artifact store is blocked here, so `duo-look.sh` also prints small copies
  between `=== IMAGE` markers (2026-12-01).
- A screen that copies upstream code can copy an opt-out too: every Podcasts
  page had `verticalBarBehaviorIOS="disabled"`, which kept the iPhone Duo's tab
  bar horizontal (2026-12-01).
- GitHub's `xcode-27` Macs can be too busy: a run started by hand fails after 15
  minutes with "The job was not acquired by Runner". Start it again; the UI
  checks need that image, as `macos-26` has no iOS 26 simulator (2026-12-01).
- A fix retold to a coder can lose a condition (the place was saved on an error
  even when the episode had never loaded). Check each fix against the reviewer's
  own words, not the coder's summary (2026-12-01).
- A git worktree with a linked `node_modules` passes vitest but breaks `tsc`,
  which follows the links back to the main checkout. Run a real `yarn install`
  in each worktree (2026-12-01).
- Maestro can hang for good when its driver on the simulator dies: one flow held
  GitHub's Mac for 35 minutes, and no other job got a Mac meanwhile. `run.sh`
  now stops a flow after 25 minutes or when the driver is gone (2026-12-01).
- 2026-12-01: an index that holds a column nearly every row passes (`archived`)
  made SQLite walk it for smart playlists that test only that column, twice as
  slow. After adding an index, compare `EXPLAIN QUERY PLAN` of every query on
  that table, not only the ones it is for.
- 2026-12-06: expo-router decodes a link's query values twice (once when it
  parses the link, once in `useLocalSearchParams`). A helper that puts a web
  address or free text into a link must encode it once more, with a round-trip
  test.
- 2026-12-06: the local fork check skips the comparison with upstream in a
  shallow clone, so a new file in an upstream folder passes here and fails in
  CI. Register it in `forkPaths` in the same commit.
- 2026-12-10: oxfmt sorts imports one way when given a single file and another
  way when given the folder, and CI checks folders. Format with the same folder
  paths as `tools/fork/check.sh`, or CI fails on files that passed by name.
- 2026-12-10: Agent worktree isolation is refused here. Parallel builders get
  hand-made `git worktree`s with the `node_modules` folders symlinked and
  `.yarn/install-state.gz` copied, each told to work only in its own path.
- 2026-12-10: six Fable reviewers at extra effort, all at once, used the
  account's 5-hour limit in 13 minutes and stopped every session, the lead too,
  for 5 hours. Run at most four, cap each at about 45 tool calls, and have them
  append each finding to their file as soon as it is confirmed.
- 2026-12-10: the Mac tools' Python tests fail in the cloud when free disk is
  under 15 GB (a pulled `swift:6.2` image is enough) or when the checkout's path
  contains "swift". Remove the image after the Swift run and keep worktree names
  free of "swift".
- 2026-12-11: Swift added to the app target by a config plugin must write
  `internal import Podcasts`, as Expo's generated provider does; a bare import
  fails with "ambiguous implicit access level". The app's deployment target is
  iOS 16.4, so check an Apple API's first iOS version before using it
  (`AudioPlaybackIntent` is 17.0).
- 2026-12-11: format with the same folder list Fork CI uses; `oxfmt` on single
  files can sort imports differently and fail CI.
- 2026-12-11: when Docker Hub answers 429 for `swift:6.2`, keep retrying every
  few minutes in the background; it came through within the hour. The daemon
  must be started first (`dockerd &`).
- 2026-12-22: iOS gives the tap that closes a menu to what is under it as well,
  for SwiftUI's menus (`@expo/ui`) and, with React Native, for UIKit's. In the
  reader it hid the bars. Every menu goes through `apple-look/TapMenu.tsx`, and
  `MenuTapGuard.swift` keeps the closing tap for the menus of the native bars.
- 2026-12-22: a closing menu stays in the window for a second or two with its
  touches switched off. Code that asks "is a menu open" must look at that too,
  or it swallows the first tap after a choice.
- 2026-12-22: the reader's page is a web view that can hold the keyboard's
  focus. A menu that opens over it brings the keyboard up unless the page gives
  the focus back first.
- 2026-12-22: Uniwind says nothing about a class it cannot read.
  `px-safe-or-3.5` was no padding at all (safe-area classes take whole numbers
  or `[14px]`), an `Icon` takes only the colour of its classes, and
  `withUniwind` turns every prop whose name ends in "Style" into a style, which
  broke a glass view's `glassEffectStyle`.
- 2026-12-22: Uniwind's safe-area classes go by the window. A sheet that is
  narrower than the window (any sheet on an open iPhone Duo) needs a
  `SafeAreaProvider` of its own and `usePageFrame()`.
- 2026-12-22: expo-router puts a link with a preview, a menu or a zoom in a view
  of no size, and iOS leaves what is in such a view out for VoiceOver and for
  Maestro. `SpokenTile` stands around such links.
- 2026-12-22: `secondary` and `muted` are 10% of the text's colour, so they are
  see-through. A panel over other content needs a solid ground under them. A
  card must not have the page's own colour, and `ghost` buttons tint their text.
- 2026-12-22: `Uniwind.updateCSSVariables` sets the colours of one look. The app
  must set them for light and for dark, or it is wrong when the phone turns dark
  by itself.
- 2026-12-22: React Native's scroll views take the first tap while a keyboard is
  up and only close it, also through a `Modal`. A page with a field needs
  `keyboardShouldPersistTaps="handled"`, and a field in a sheet must be moved
  above the keyboard.
- 2026-12-22: `findIndex` answers -1, which `??` lets through: that was "Page
  0". A swipe action lies behind its row and shows through a row with no
  background.
- 2026-12-22: iOS's large title stands 16 pt from the side in windows narrower
  than 414 pt and 20 pt in wider ones (`apple-look/pageSides.ts`).
- 2026-12-22: deleting "every row that is not in this list" also deletes what
  another server or the listener brought. Name the owner in the same `WHERE`,
  and test it with two servers and an imported book.
- 2026-12-22: a queue whose listener stops listening after an error hangs for
  good. A failed, cancelled or interrupted download must each let the next one
  go on, and each needs its own test.
- 2026-12-22: `try!` on a file the listener gave ended the app. Whatever opens a
  book must throw, and a failed open must close the book again, or the second
  try finds it half open.
- 2026-12-22: one stray character makes an XML reader refuse a whole feed. Read
  it strictly first and mend it only when that fails. Fetches that use https
  need the plain address as a second try, like feeds and episodes.
- 2026-12-22: Mo's phone is an iPhone Duo. Look at each screen on a closed and
  an open one: the strip at its side, sheets that are narrower than the window
  and a 466 pt wide screen showed bugs that no other iPhone has. Maestro cannot
  tap on the open one, so pages there are opened by links.
- 2026-12-22: a picture tour must check at the end of each flow that the app
  still runs. A crash on the last step passed as a success.
- 2026-12-22: before explaining why a setting does nothing, read the simulator's
  log at that second. iOS 27 says there that React Native's status bar calls are
  a no-op, and two theories about page transitions were wrong.
- 2026-12-22: tapping a highlight in the reader sends two messages, the tap on
  the highlight and "the selection is gone", and the page's own tap handler ran
  too. Whoever adds a menu to the page must stop the other two. A highlight that
  ends its paragraph also counts the next paragraph's first spot, which may be
  on the next page, so a menu is placed by the finger.
- 2026-12-22: on the iPhone Duo a bar button that is only a word leaves with the
  bar when the page scrolls. Give Save, Done and Cancel a symbol there
  (`podcasts/useBarWord.ts`). Its Search page shows an account button twice.
- 2026-12-22: a tour flow may not lean on another flow, on the keyboard being
  there at once, or on a list being long enough to centre its last row.
- 2026-12-22: "the app made no database" was the tour's own doing: it asked the
  library file every second, and an ordinary read locks an app out that is
  making its tables. Read an app's live file with `immutable=1`.
- 2026-12-22: the lock screen's card has two writers, the book and the podcast.
  Only the one that owns it may write, or the card names one and its Play button
  starts the other. The simulator's lock screen shows no card, but its log says
  what the card held (`tools/fork/ui-checks/lock-card.mjs`).
- 2026-12-22: making an `AVAudioEngine` sets up an audio device, which takes 50
  to 100 ms on the main thread. Make it when the first sound starts, never when
  a page opens. A stress run showed one more thing: an engine that is freed
  while its level changes still wait on the main queue crashes the app, so a
  dropped engine is kept for a second.
- 2026-12-22: Tailwind's text sizes bring a line height, and iOS draws typed
  text at the bottom of a line that is taller than the text. A field needs a
  `leading-` class as well (`apple-look/screenRules.test.ts` looks for it).
- 2026-12-22: a message in the middle of an empty page needs the page's sides
  too. On a closed iPhone Duo "Nothing in this playlist yet" ran under the strip
  of buttons, because only the lists had their safe area.
- 2026-12-22: a web view inside a page (Expo's "use dom") shows up to seconds
  after the rest of the page and does not follow the phone's text size. A few
  lines of HTML are drawn as text (`lofi/DescriptionText.tsx`).
- 2026-12-22: a colour theme of React's own (`ScopedTheme`) does not reach the
  bars that iOS draws. With a dark Podcasts theme on a light phone the titles
  were black on dark. The navigation bar follows expo-router's `ThemeProvider`,
  the tab bar its `colorScheme`, so a section with a theme of its own sets both.
- 2026-12-22: Uniwind's `...ColorClassName` props read only `accent-` classes. A
  `text-` class there compiles and gives no colour, so the icon stays black.
- 2026-12-22: a dialog with `w-screen` is wider than the room beside the strip
  on a closed iPhone Duo and lost its left edge. The dialog's frame now gives
  the width, and a field in a dialog needs room above the keyboard like one on a
  page.
- 2026-12-22: at the largest text sizes a row on the closed Duo is wider than
  the room beside the strip, and centring in the window puts its last button
  under the strip, where no tap reaches it (a show's follow button). Rows that
  are centred in the window need the strip's width kept free on both sides
  (`showHeaderCovered` in `pageFrame.ts`).
- 2026-12-22: Uniwind's `useCSSVariable` keeps its value when a `ScopedTheme`
  changes, so in Podcasts the tab bar's icons and the bars' titles kept the old
  theme's colours until the app was started again. The section's layout tells
  Uniwind of the change (`useColorsFollow`). Pictures taken after a restart hide
  this kind of bug: look at the page the moment after the change too.
- 2026-12-22: a page that grew out of its cover (`Link.AppleZoom`) goes back by
  gestures of its own, which react-native-screens does not know, so the press
  under the finger lived on and opened what it was on. Since iOS 26 a swipe to
  the right anywhere is "back", so a row that swipes that way has to say so
  (`OwnSwipeView`). Pictures hid it: a film and a log of the gestures around the
  touch showed it at once.
- 2026-12-22: in Expo Router 58 `href: null` on a tab does more than hide its
  button: the router sends the page itself back to the first tab, so
  "Previously" never opened from its row. A page without a button needs
  `tabBarItemStyle: { display: "none" }`. Types and tests were fine with it;
  only the tour's tap showed it.
- 2026-12-22: react-native-screens drops a sheet that opens while a sheet of
  another stack slides away, and the stack it belongs to then opens no sheet any
  more (`setModalViewControllers` returns early and never says it is done).
  Going from one section's player to the other's waits until the last sheet is
  gone (`OpenSheets.swift`).
- 2026-12-22: Apple's on-device model does not answer in a simulator, so
  "Previously" was built without ever being read. Tried on a Mac with a small
  Swift package that asks it about made-up books, every recap was bad: it copied
  the pages, went round in circles or answered in English about a German book.
  What works: small numbered parts, the task after the pages, the language by
  its name, and a look at the answers before the feature counts as built.
- 2026-12-22: React Native keeps the flex basis a view had before its row became
  a column (or the other way round): the podcast player on its side had its
  controls on top of the artwork since the two-column layout exists, and two
  earlier fixes only worked around the cause. Where a direction can turn while
  the page is up, give both parts a size (`width`, or `height: 0` with
  `flexGrow`) and no `flex-1` or `flexBasis`. Turn the phone in the picture tour
  for every page that has a layout of its own for it.
- 2026-12-22: a sheet drawn by hand (`Modal` with a dark cover behind it) closes
  with a tap on the cover, so it may never fill the screen: the podcasts' sleep
  timer did on a phone on its side, and the only way out was to start a timer.
  `max-h-[85%]`, as in the Books sheet for the sounds.
- 2026-12-22: the translation of a pan gesture leaves out the first ten points,
  so in `gestureRecognizerShouldBegin` it can be exactly nothing. The guard
  around a row (`OwnSwipeView`) then said "not sideways" and the page went back,
  at some speeds of the finger only: every round on the iPhone passed by luck,
  the Duo showed it. Decide by where the finger came down. The tour had taken a
  picture of the closed row and passed, so a step that shows something should
  also tap it.
- 2026-12-22: a control that replaces a menu entry (the Books/Podcasts switch)
  needs the same double-tap guard that the menu gave for free, because the menu
  closed itself first.
- 2026-12-22: a new block at the top of a page (the Continue card) moves every
  "tap index 0" or tap-by-place target in the tour's flows; run the whole tour,
  not only the restyled flows, and in every text size.
- 2026-12-22: a text cap that looks right at the default size can leave a tile
  title one word wide at accessibility sizes; look at the largest size before
  calling a restyle done.
- 2026-12-22: the rare freeze (seen once in some 200 openings of Settings) comes
  from iOS 27's search field. Its text field listens on the main queue to the
  notices of its text storage, also when both are gone. React Native measures
  each text on the JavaScript thread with a new storage and holds a lock
  meanwhile. A storage at the old address wakes that listener, so the JavaScript
  thread waits for the main thread, and the main thread, laying out a page,
  waits for the lock. `TextNoticeGuard.swift` keeps those notices off the other
  threads. Chance hardly ever showed it. A small library loaded into the app in
  the simulator said who listens to what, and one that makes the bad case happen
  every time (`tools/fork/ui-checks/freeze.m`) showed the cause at the first
  opening and proves the guard.
- 2026-12-22: iOS's notification service answers when it can, right after the
  phone started only after minutes. The app asked it on the main thread while it
  launched (to take an old "Skipped ad" notice away) and stood on its start
  picture meanwhile. What asks another process at launch goes on a queue of its
  own (`PodcastNotifier.swift`).
- 2026-12-22: iOS draws a large page title at a fixed 34 pt as soon as it has a
  colour of ours. With very large text the headings under it were larger than
  the title of the page. `apple-look/largeTitle.ts` gives the size.
- 2026-12-22: `tabular-nums` makes the 1 as wide as the other digits. In words
  ("under 1 min left") that looks like a second space. It is for times that
  tick, not for sentences.
- 2026-12-22: on the closed iPhone Duo iOS slides a page's bar away while the
  page scrolls, and the bar has another height then. A layout made from it jumps
  under the finger. Follow the bar only while the list rests at its top
  (`restingBar` in `modules/podcasts/pageFrame.ts`).
- 2026-12-22: when the Mac sleeps in the middle of a tap, Maestro stops with an
  error of its own but never ends, and the tour waited for it for good. The tour
  ends such a Maestro by itself now, and `--flows unstick` does it for a tour
  that hangs.
- 2026-12-22: a standalone audiobook's place was saved only at a pause, so
  opening another book, swiping the small player away, closing the app or an
  empty battery lost it. While a book loads, the player still holds the book
  before: what is read from it then belongs to that one (`lofi/keepPlace.ts`).
- 2026-12-22: "how far has the listener read" is not the furthest place they
  were at. A look ahead from the contents and back again would have shown every
  later find in the search. Only where they were before they tried a find
  counts, and only while they try it.
- 2026-12-22: a new layout rule for one player is a question for the other one.
  The Books player got its cover beside the buttons on the open Duo, and the
  podcast player kept a tiny one above them, since its rule asked for a height
  that depends on the bar of the page behind. Both ask `coverBeside` now.
- 2026-12-22: a tour step at a place on the screen ("50%, 50%") hits something
  else as soon as a heading or a row changes its height. Tap by name; where only
  a place will do, run the step while nothing but rows is on the page.
- 2026-12-22: `router.navigate` to a page that already lies under another one
  puts a second copy on top. `router.dismissTo` goes back to it, but replaces
  the page on top when the page is not there. So the widget asks first whether a
  book's player is open (`lofi/bookPlayerPage.ts`).
- 2026-12-22: saving one book's place while the next one opens is a matter of
  order, not of speed. Reading the place, unloading and saving run one after the
  other in one queue now (`leaveBook` in `lofi/keepPlace.ts`), and a test goes
  through every timing.
- 2026-12-22: in the picture tour a menu row below the menu's edge counts as
  visible, and a tap there closes the menu. Scroll the menu first. After
  `stopApp` the Home Screen shows the page it was left on; Home once more goes
  to its first page.
- 2026-12-22: Mo's approved mockup showed the Books home with its buttons in the
  closed Duo's strip; the app kept them on top, through six picture rounds,
  since nobody laid the mockup beside the picture. Do that once for every screen
  that has one.
- 2026-12-22: a new tour step proves nothing until it has run once. "Resume" was
  tried with a made-up book that has no audio, and could never pass.
- 2026-12-23: the `px-safe` classes keep clear of the window's bars, also in a
  sheet. On an open iPhone Duo a sheet stands in the middle, away from the
  strip, and got an empty stripe on its right. A sheet's page has its own safe
  area (`apple-look/settings/OwnSheet.tsx`), and a change to a page's bar or
  sides is looked at on the open Duo as well.
- 2026-12-23: after a double tap on a heading Back had to be tapped twice, which
  looked like a page opened twice. A picture after each step showed that iOS had
  given the second tap to a book on the page that had just come. Take the
  pictures of a trial before naming the cause.
- 2026-12-23: no round had ever shown an iPhone Duo on its side. Maestro's
  `setOrientation` does nothing there and says nothing, so the pictures were
  named "sideways" and stood upright. Six finds waited behind that. Look once
  whether a picture shows what its name says. `duo-hinge.m` turns a Duo now.
- 2026-12-23: in the closed Duo's strip the camera, the page's buttons and the
  tabs share 466 pt when the phone lies on its side, and iOS does not fold
  anything away. Own buttons take their place from `apple-look/stripColumn.ts`,
  and a page with several buttons in its bar gets one menu
  (`podcasts/foldBarItems.tsx`).
- 2026-12-23: a picture with a turning wheel is not a page that hangs. The first
  book after a start waited up to ten seconds for iOS's web view in the
  simulator, and a second one opened at once. Take the picture again after 3, 5,
  8 and 12 seconds before looking for a cause.
- 2026-12-23: React Native counts a scroll view's own inset, not the room that
  iOS keeps for a bar (`contentInsetAdjustmentBehavior="automatic"`). Each
  scroll command at the top of a page therefore puts the page under its title.
  `automaticallyAdjustKeyboardInsets` and KeyboardAwareScrollView send one when
  the keyboard goes away; `mode="layout"` with `disableScrollOnKeyboardHide`
  sends none. The pictures of the Books search had shown it for a day. Ask of
  every picture what should be there and is not.
- 2026-12-23: a phone that folds is folded in the middle of something. The tour
  only ever opened a Duo on a page at rest. Twenty tries with words typed, rows
  picked, a list scrolled, a sheet open or a word selected brought four finds.
- 2026-12-23: a list whose number of columns changes took three tries, because
  the first two were believed before their pictures were in. With its columns as
  its `key` it is a new list at its top. Without, LegendList forgets the height
  of its rows, and its first row in sight (`getState().start`) lags behind. It
  has to work out the book in the middle from where it is scrolled to, and go
  back to it a frame later (`useGridPlace.ts`). Not the book at the top: iOS
  opens the large title over every scrolled page when a phone folds.
- 2026-12-23: React Native's text that shrinks to fit does not shrink its line
  height. In a box of a fixed height equal to that line the text never "fits"
  and ends at 4 pt. The players' speed and sleep time were that small as soon as
  the text was larger than normal. Give the box room, or no height.
- 2026-12-23: two sources for one question answer at different moments. The
  reader asked our own `useIsFocused` whether it is in front and the router's
  `useSegments` whether a sheet lies over it. When a sheet closed, both said no
  for one render, and the book's page was thrown away and loaded again. Ask one
  source. A log of what the page does ("new navigator", "go", "tell the place")
  showed it in one run, after two wrong guesses from pictures.
- 2026-12-23: a place in a book can lack its sentence, its percent, or be no
  place at all: Readium answers `null` for a heading like "Part One", and that
  was stored. Follow each kind through storing, showing and listening
  (`lofi/bookPlace.ts`).
- 2026-12-23: a slider sends 60 places a second. A listener that was quick got
  slow work to do for a chapter from the contents, and the slider shares it.
  Look at everyone who sends an action before its listener gets more to do.
- 2026-12-23: a gate that waits for a message needs every way in to send it. The
  reader keeps its first place back until a script of the page says "arrived",
  but Readium runs no script for the start of a page that scrolls, nor in a book
  of pictures. The gate stayed shut, and no place of that reading was kept. The
  tour's book has a voice, whose sentences run the script, so it looked fine:
  also try the plainest book (`books-plain`).
- 2026-12-23: what a page gets when it is loaded is not what the next one gets.
  The reader loads the chapters around the open one ahead, and its script looked
  there for the sentences of the open one, failed on the first and stopped. Two
  columns on a wide phone, and the page turn in the middle of a sentence, only
  worked in the chapter that was opened first. Pictures of a first page look
  fine: also turn to the next chapter.
- 2026-12-23: a prop of a native view named like a style (`marginLeft`) is one:
  React Native lays the view out with it as well, whatever Swift does with it.
- 2026-12-23: a tour's taps last a tenth of a second, all of them. A tap of 0.2
  seconds on a cover did nothing, because expo-router's `Link.Menu` ends React
  Native's press as soon as iOS gets ready for the menu and not when the menu
  shows (`SlowTapGuard.swift`). It came out when a measuring round held the app
  up for a moment and one tap failed. A single failed tap is worth its log: the
  finger's down and up stand in it. Also try slow taps on what has a menu.
- 2026-12-23: the first fix of it ended the press when the menu shows. That is
  up to 0.6 seconds after iOS has decided on the menu, and a finger lifted in
  between opened the menu and the page together. A line in a package that looks
  wrong has a reason: read its comment, and try the lengths around the border.
  iOS's own gestures can come as "ended" without a "began": write their states
  down before relying on one. And Maestro does not see a page behind an open
  menu: close the menu before asking what is there.
- A screen that keeps its old state when a re-read finds equal rows also keeps
  every memo keyed on those rows, so words worked out from `Date.now()` inside
  them ("3h ago") stop counting. Give such memos `minuteNow()` as an input.
- iOS can fail to unzip a feed ("cannot decode raw data") that reads fine from
  elsewhere. Ask once more with `Accept-Encoding: identity` before giving up.
- 2026-12-23: expo-router 58's native tabs draw every tab when they open, not
  only the one shown, and a pushed page slides only once it is drawn. A slow
  push into tabs is four screens' work: let the hidden tabs wait
  (`podcasts/useTabDrawn.ts`).
- 2026-12-23: iOS ends an app that has not drawn itself for the iPhone Duo's
  other screen within 5 seconds, very likely what ended the app on Mo's phone.
  In a simulator it lives on: only SpringBoard's log says "provision violated".
  Every fold looked at before was a picture of one page, some seconds later.
  Fold many times in a row on the page with the most covers, and count that line
  (`folds` in `tools/fork/ui-checks/duo-walk.sh`).
- 2026-12-23: most of the time a phone needs to open goes into what nobody sees:
  covers scaled from 3000 pixels, the other three tabs, the charts far down.
  Draw what is in front first, and once. The window's size, the app's safe area
  and each tab's own come one after the other within half a second, and a page
  that reads them itself is laid out for each of them.
- 2026-12-23: the first films of a fix were all good, and the same code filmed
  once more was not. Film twice before calling a slow thing fixed, also right
  after a start, when no cover has been drawn yet.
- 2026-12-23: an app that starts on the open iPhone Duo is not the app that was
  opened later. It had no tab bar, because react-native-screens put the tabs on
  the screen in another size than the window's (`TabBarGuard.swift`). The
  pictures of that start had shown it, and I had looked at their covers only: on
  each picture ask too whether everything is there that the closed phone has.
  The newest version of a library is worth a look before a fix of one's own:
  4.31 had it as one line.
- 2026-12-23: an effect runs before iOS has the page. React Native hands the
  views over when the JavaScript task ends, after the effects, and iOS lays them
  out some frames later. What has to wait for a page on the screen (the start
  picture) counts frames of the main thread (`apple-look/startPicture.ts`). It
  stood on no picture of a tour, because those are taken seconds later: film the
  start too.
- 2026-12-23: a cause that others describe word for word is still a guess. The
  mark in the tab bar slid at every start, and Apple's forum has the same for a
  bar that shrinks. On a normal iPhone that was it, on the closed iPhone Duo it
  was not: there the mark slid with the shrinking switched off too. That one
  start, with the suspect taken out, belongs into the first film, and on both
  phones.
- 2026-12-23: what comes up "by itself" was set off by the tap before. "Delete
  this download?" stood over a menu, and I first blamed a slow tap on that menu:
  14 presses of every length only opened it. The picture before had the answer:
  the download button was still pressed, 86 pixels wide and not 90. Its own
  picture had changed under the finger, and React Native lost the end of that
  touch (`apple-look/lostTouch.ts`). Look into the next small version of a
  library early: 0.88.2 had the cause as a fix.
- 2026-12-23: my own fix for the slow iPhone Duo (small copies of covers, 72.1)
  made the player's cover blurry. SDWebImage takes a small copy for the whole
  picture when the next size is wanted. Two rounds of pictures had shown it, and
  I had called them right, because the cover was there. What stands in for a
  larger picture is measured, not looked at: the tour counts the pixels of every
  copy now (`tools/fork/ui-checks/cover-copies.mjs`). And a cache is tried with
  the same thing in a small and then in a large size.
- 2026-12-24: what a sensor said last is not how things are. The reader asked
  the hinge whether the iPhone Duo is open, and once in 40 times it still took
  the closed phone for open: the clock stayed over its buttons. 38 more
  closings, quick and slow, did not bring it back, so why the word was missing
  is not known. A layout goes by the size of the window; a message may only make
  it quicker. It stood on one picture of a round in which every flow had passed,
  so every picture of a round gets looked at.
- 2026-12-24: check the app the way its user has it. Mo's own pictures had shown
  bold text, one step larger than normal, all along, and every tour had been
  taken in normal text or in the largest: four names and hints that were cut,
  uneven or run together only showed in Mo's settings. Measure a picture of the
  user's first: the width of a known word tells the text, and the length of a
  known card tells the window. I had read the many pixels of an open iPhone Duo
  as a display zoom, which it was not. The tour takes `bold` now
  (`tools/fork/ui-checks/tour.sh`).
- 2026-12-24: what fails in silence stays broken. Mo's books had no covers, and
  no book, place or status had been synced for more than three weeks: the server
  had a new address, the old one pointed to it, and iOS follows such a pointer
  without the login. Every question got a 401, which the app only wrote into its
  log. Ask the server first what it answers to such a request, before looking at
  the code that draws. And no tour had ever had a book from a server: what
  stands outside the phone needs a stand-in that can move, be busy and forget
  (`tools/fork/ui-checks/tour-book-server.mjs`).
- 2026-12-24: run a new flow on the old code before it proves anything. The flow
  for the swipe out of Podcasts passed there: the app starts on Podcasts with
  nothing under it, and Mo had come from Books, over which it then lies. Walk
  the user's way to the page, not the shortest one.
- 2026-12-24: the time between two taps is on the finger's clock, not on the
  app's. `pushOnce` dropped a second tap with a timer. That timer rang while iOS
  was busy with the new page and held the tap back, so the tap came 1.5 seconds
  late and opened the page twice. A touch brings its own time along
  (`nativeEvent.timestamp`), which `timedPress` passes on. It only showed
  because the Mac was busy that night: a flow that fails once and passes once is
  read in the device's log before it is run again.
- 2026-12-24: a page opened with iOS's zoom transition closes when it is pulled
  down at its top, so a pull to refresh there stops working (seen when book
  tiles zoomed into the book page: the tour's swipes back to the top ended on
  Home). Zoom only into pages without pull to refresh, or accept that pulling
  down closes them.
- 2026-12-24: two copies of a podcast episode can carry other ads (one was
  marked, the other transcribed). Two episodes of the test had the marks of
  another copy, 68 pieces of talk counted as ads, and made every score look
  worse. A mark whose times do not fit the transcript's lines is a sign of it:
  look at the worst episodes of a test before trusting its number.
- 2026-12-24: saved numbers need a key that can't meet itself: two episodes of a
  daily show began with the same words and had the same number of lines, so one
  was judged with the other's scores.
- 2026-12-24: the average of the weights a net had at the end of two or three
  passes over the same lessons is better than the last of them, for nothing
  (loss on unseen breaks 2.78 and 2.82 alone, 2.64 averaged).
- 2026-12-24: a new finder is measured alone before it is joined with the old
  ones. The word rules and the word model beside the ad net only added wrong
  skips, so they were left out where the net is there.
- 2026-12-25: before chasing a number, find out what a perfect answer would get.
  Mo asked for 90% of the ad breaks. The Mac's own second marks of the same
  episode pass only 93% of its first ones by the strict count, and most of the
  misses that were left could not be heard: music, credits, or a teaser such as
  "After the break, ..." that is marked as an ad one day and not the next.
- 2026-12-25: a lesson that uses all processor cores takes two to three times as
  long while anything else runs, even with the lowest priority, because its
  threads wait for the slowest of them. Tests and builds wait for its end.
- 2026-12-24: `ReanimatedSwipeable` draws the buttons of both sides under the
  row all the time (since gesture-handler 3.1). Where they are wider than the
  row together, one side stands over the other: "Download" over "Play Last" in
  Up Next, "Play Next" shining through "Played" in the lists of episodes. The
  second one was there since the swipes were built, because every picture was
  taken after the finger had let go. Take pictures while it still pulls.
- 2026-12-25: an episode's four buttons stood in one row in every picture,
  because no episode of the made-up library had more than an hour left. With "2h
  41m left" the last one fell into a second row, closed and open. In a row whose
  words can grow one part gives way, and it is looked at once with the longest
  words of real life.
- 2026-12-25: no component or import may be called `Symbol`. The React
  Compiler's code calls JavaScript's own `Symbol.for` in every file, so each
  page ended with "undefined is not a function". Types and tests were green: a
  change that every page draws is looked at once before others get it.
- 2026-12-25: a SwiftUI view inside React Native (`Host`) moves out of the way
  of the clock and the home bar by itself. A symbol there slid out of its small
  box and was gone, only in the bar at the top of an open iPhone Duo. Give such
  a view `ignoreSafeArea="all"`.
- `PressableScale` puts `style` on the scaled view inside its Pressable, and
  `className` on the Pressable itself. In a row, `style={{ flex: 1 }}` alone
  leaves the Pressable as wide as its fixed children, so a `flex: 1` text column
  gets zero width. The Trending Episodes rows showed only covers and "E" marks
  for that reason (TestFlight 81). Give it `className="flex-1"` too.
- 2026-12-25: a text's `onTextLayout` can come after the phone was unfolded and
  still tell the lines of the closed phone. `useWordsWidth` kept them under the
  new width, and "Latest Episodes" stood in two lines on the open phone. A text
  that is measured gets the room's width in its `key`.
- 2026-12-25: a second tap on the chosen tab left the title cut on the closed
  iPhone Duo. iOS slides the bar away while the page scrolls, so the top that
  react-native-screens asks for once lies a bar's height too low. A check that
  only asks whether something is on the page does not see that: `duo-tabs.sh`
  compares where the switch stands before and after.
- 2026-12-25: iOS's bar lies over a page's title row on the iPhone Duo and keeps
  the taps there, also where it draws nothing. The switch Books | Podcasts
  looked right in that row and did nothing. What can be tapped begins under the
  bar.
- 2026-12-25: a view that changes from its own width to `flex-1` on a fold keeps
  its old width as its basis, and React Native's `flex: 1` does not shrink, so
  it pushes its neighbour out of the row: the Continue card lost its round
  button. Give such a view a counted width, or `flex-1 shrink`.
- 2026-12-25: a page around `Halves` knows only the whole window. Its
  `useWindowFrame()`, handed on to the words in the right half, put them under
  the cover on the open phone, with all types and tests green. Ask for the room
  inside the half, and look at every page open and closed.
- 2026-12-25: a hook of RTK Query that appears after its query has failed asks
  again at once. "Your Books Couldn't Be Read" had one for its button, so the
  page went round between the failure and the still shapes without an end, and
  the app never got past its start picture. Such a part dispatches `initiate`
  when it is tapped. Only a planted fault showed it.
- 2026-12-25: Reading Settings took two thirds of the window, whatever was in
  it: its last row was cut off on the closed and on the open phone. A sheet is
  as high as its rows (`HalfSheet`); only a long page gets a part of the window.
- 2026-12-25: The scorecard with the ad reader was tried on a few episodes only.
  In its first real night it also let the reader read the 2,123 episodes that
  only teach. That took hours, and the Mac prepared no episode until it ended.
  Time a slower finder in the whole nightly run, on the real number of episodes.
- 2026-12-25: `check-fork.mjs` passed here and failed on GitHub. This copy of
  the repository is shallow, so it finds no upstream release in its history,
  says "Skipped the upstream footprint check" and passes. Fetch the tag once and
  name it: `git fetch origin refs/tags/mobile-v2.12.0:refs/tags/mobile-v2.12.0`,
  then `node tools/fork/check-fork.mjs --base mobile-v2.12.0`.
- 2026-12-25: a `Stack.Toolbar.Spacer` in the top bar never stood where it was
  written. expo-router hands it on without a place, and react-native-screens
  puts it first, at the end of the bar, so "…" and the account shared one glass
  for weeks. `separateBackground` on a button parts it from its neighbours.
- 2026-12-25: the tab bar was gone after a book was closed on the open phone.
  The reader takes the tabs off the screen, and iOS tells them a new size while
  their view still has the old one. Four repairs after the return did nothing or
  came too late; the view had to have the size before iOS said it
  (`TabBarGuard.swift`). Pictures of pages that a link opens did not show it: it
  took a page over the tabs, a fold in it, and the way back.
- 2026-12-25: Search on the open iPhone Duo kept its results after the X beside
  the field. react-native-screens hears only of the field's Cancel, and iOS
  calls that on the closed phone alone. Every picture was right, because no
  script had ended a search there. Whatever a finger can open or start, let a
  walk close again in each position, not only on the closed phone.
- 2026-12-25: on a book's page the text ran out of the glass when the open phone
  was turned upright. While it turns, the page is laid out once with the old
  sides in the new width, so the words were 37 wide and over 1000 high. React
  Native keeps that height as a view's basis, and once the parent is a row it
  takes it for the width of a `flex: 1`. A view whose parent changes from a
  column to a row needs a width of its own. A page that is opened upright shows
  nothing of it, so take its picture after a turn too.
- 2026-12-25: half a second of every start was iOS building its keyboard, for a
  library that asks for it as soon as it is mounted, and every show's page read
  all its notes for a search nobody had begun. No clock around our own code
  showed either: a sample of the main thread and a look at what each hook does
  while a page is drawn did. Whatever a page may need later is made when it is
  needed, or after the page stands, never while it is drawn.
- 2026-12-25: a fault that turned the app's window the wrong way was made by our
  own test tool. It laid a window of its own over the app for the marks in
  films, in every walk, because a variable that is empty counts as set. Then iOS
  no longer held a turn back until a page had slid away. Before mending the app,
  try a fault once without what the tool adds.
- 2026-12-25: a row that was dragged down fell after the first row it passed.
  The order changed in React's tree while the finger was down, which can take
  the touched view away. Move rows on the UI thread, and change the order once,
  when the finger lets go. A quick finger on a busy phone comes as a beginning
  and an end without a way between, so the end's place has to count too.
- 2026-12-25: words beside a chevron ran out of a box that was as wide as its
  words: nothing shrinks in such a box. It needs a largest width (`max-w-full`)
  before `shrink` does anything.
- 2026-12-25: a page that stays in memory keeps the mistakes that starting anew
  used to wipe away. Since the reader's page stays while the app is away, a fold
  meanwhile told the same place with a new time, which would have won over a
  further place from another device. When something is kept that was thrown away
  before, look at what its making anew did on the side.
- 2026-12-25: All 15 ads that `teach_snap.py` had added from second downloads
  were the show itself, because two episodes of The Daily had been cut anew. The
  fault had been seen on Nov 26 and only written down under "Later". Read what a
  rule adds without a reader, and mend at once what can skip the show.
- 2026-12-25: Mending those marks was not enough. The map of an episode carries
  its own copy of them and was made only once, so the phone still got the wrong
  ones that way. After mending data, look for every file that holds a copy.
- 2026-12-25: The new ad reader passed three points more in the lab than in the
  app with the same scores. Three edge rules from the time of Apple's model
  still cut its ads. Measure a finder in the app's own code, and when a new one
  takes over, try each old rule behind it alone.
- 2026-12-25: A new file in `lofi/` clashed by name with one the unmerged
  redesign branch had made (`useBookSounds.ts`). Before adding files beside a
  big open branch, list its new files (`git diff --stat main...branch`).
- 2026-12-25: Those three rules still ran in the first three minutes of a
  stream, because that code asked for the lines and cleaned them up by itself.
  The lines are now the package's own (`LocalAds.ranges`), so the app can only
  ask for the finished ads. When a call gets a new switch, look for every place
  that makes it.
- 2026-12-26: The phone joined every look at an episode with the looks before
  it, so a wrong guess after half an ad stayed until the end and won, because it
  was the longer one. Where a finder looks at everything again each time, its
  newest answer takes the place of the old one.
- 2026-12-26: The test of a stream took the phone to write down speech at 12
  times real time. Its own diary says 29. At 12 the test blamed the phone for
  ads at the start that it does skip in time. Take a speed from the diary before
  a test leans on it.
- 2026-12-26: The rule that an ad may run to the end of an episode for nothing
  also ran where only the first 15 seconds of it were heard, so the show's first
  words went with the ad before them. Ask of every rule about an end whether it
  is the end of the episode or only of what is known so far.
- 2026-12-26: two quick taps on Books | Podcasts could leave the page dead under
  a picture of itself. When React only moves a page to another place in its
  list, it takes it out and puts it in again, and react-native-screens lays a
  picture over whatever goes out and never takes it off. A step of the check
  tool that lists the pages iOS holds, with what lies on them (`pages`), showed
  it at once after an hour of guessing.
- 2026-12-26: "a row can't be dragged on the open phone" was the check tool: its
  first touch after a fold never reaches the app. Ask for the touches the app
  saw (`touches`) before looking for the fault in the app.
- 2026-12-26: "Remove Ebook" ended the audiobook of the same book, because
  removing looked only at which book it was. Where a thing has several files,
  ask which of them goes and which of them is in use.
- 2026-12-26: 1,400 lines for a memory of what was said in other episodes went
  into the main version, because the reader taught with it was better. The
  better part was the new lesson, not the memory: told nothing, the finished
  reader is as good. Before a new sign is built into the app, take it away from
  the finished model and measure once more.
- 2026-12-26: The new ad reader was better in the new app and worse in the one
  on the phone: at the start of 26 of 218 streams it would have skipped too far,
  the old reader in 5. A model's file reaches the app that is there, so try it
  in that one too, and raise the file's version when it needs the new one.
- 2026-12-26: a tab bar at the wrong place showed in 4 of 142 looks at an opened
  phone and never when one tried it by hand. A watcher in the check tool wrote
  down the bar's place at every step of every fold, and tried one remedy at a
  time when it was wrong. After eleven folds, four of them bad, the log said
  what was different in the bad ones and which remedy heals. For a fault that
  comes now and then let the tool watch, and do not repair by guessing.
- 2026-12-26: The grid of all books lost its place on one fold in three,
  although it was told to go back to the kept book. LegendList waits with a move
  until its new columns stand, and the next move takes the place of the waiting
  one. While a move is on its way, answer a change by asking for the same place
  again.
- 2026-12-26: Highlights stood beside their words after an unfold, because the
  reader's script watched the size of the window. The page itself gets its new
  width later. Watch the thing that one measures.
- 2026-12-26: "Room ahead" drew a show's next page earlier to save time. Films
  showed nothing beyond the noise, and it left a band over the picture. Take a
  trial for speed out again when the films do not show it.
- 2026-12-26: A swipe on a row of Up Next also opened its episode. The gesture
  library ends the press from the root of the pages, and it had never found that
  root, because all the rows came with their page. Other lists hid it: one row
  that comes later is enough. Try each list right after a start, by itself.
- 2026-12-26: A quick pull right after the player opened did not close it. What
  iOS calls the way of a drag begins where it took the finger for one, and on a
  busy app the finger was far by then: 38 of 302 points were counted. Count a
  drag from where the finger came down. The swipe beside the reader's page had
  the same fault, found a day later: its way was 0, and the page turned back.
  When a cause is found, look for it in every place that does the same.
- 2026-12-26: The mini player went on showing a book whose download had been
  removed, because the book itself stays in the library. Whatever offers to play
  something has to ask for its files, not for its name.
- 2026-12-26: The first swipe after a start still opened the row it was on. A
  gesture calls its targets some time after it has begun; mostly that is a few
  thousandths of a second, but at the first touch after a start it was a
  quarter, and the finger was up by then. What has to happen while a finger is
  down belongs where the gesture changes, not into its target. And try the very
  first touch by itself: every later one was right.
- 2026-12-26: A book opened at the start of its chapter instead of the last page
  read, and that became its place. Readium goes to the place 0.2 seconds after
  the chapter is loaded, and measures how wide a page is one frame after it. On
  a busy phone the frame came later (1.1 seconds in the simulator), and with a
  page of no width every place is the first page. "Wait a moment, then do it" is
  a race: do it once more when the thing it needs is there. And check a place in
  the middle of a chapter: our walks always opened a chapter's first page, where
  this fault looks right.
- 2026-12-26: A fault that was struck off came back another way. The app that
  stayed upright on a phone turned during a slide was the test tool's doing, and
  its mend was put away. A phone that is opened in the same half second does it
  without the tool. When a fault turns out to be the tool's, try the ways next
  to it before the mend goes. Slowing the slide to a fifth met it every time.
- 2026-12-26: "No Shows Found" lay under the keyboard on every position of the
  phone, and six rounds of checks did not see it: we looked at it after a fold
  or with the keyboard away, never right after typing. Look at a page the way
  one comes to it, with the keyboard, the bubble or the menu that is still there
  then.
- 2026-12-26: The list of Podcasts' search began at its top for other words, and
  the one of Books' did not. A rule that is found for one of two pages alike
  belongs in code that both use.
- 2026-12-26: "Undo" stood for four seconds, and what it had to bring back was
  deleted after three by a timer in another language. When a line offers a way
  back, look for everything that acts on the same step meanwhile, and let a test
  hold the two times against each other. The first mend made the timer longer,
  and with it the wait of all the good things that hung on it: part what may
  happen soon from what has to wait.
- 2026-12-27: A tap that took a fifth of a second did nothing on rows and tiles
  that have a menu when they are held. iOS asks for that menu 0.15 seconds after
  the finger came down, and the row took the question for a hold. Our walks only
  knew quick taps. Try each thing that can be tapped with a slow finger too.
- 2026-12-27: Another height of the reader's page moves every cut between its
  pages, and by how much can't be reckoned: WebKit moves whole lines, and the
  space between two paragraphs goes where a page ends. So the script tries,
  looks where the line stands now, and tries again. WebKit on Linux (WebKitGTK)
  cuts as iOS does and does hundreds of steps in minutes; Chrome cuts
  differently.
- 2026-12-27: Five hundred steps through made-up chapters found nothing more,
  and one real fault was left: a book whose words stand in no paragraph went
  back a page with each change. All our chapters were made of paragraphs. Try
  the odd ones: words right in the body, tables, drop caps, a page that is a
  picture.
- 2026-12-27: The first mend for a window that iOS had left on its side was
  written from what the code said, and the walks that should prove it never met
  that state. When one did, the app lay there turned and cut off. A mend for a
  state that is hard to meet is proved only when the state was met. So first
  make it easy to meet (iOS's slow motion until the fold, `slow=slide`), then
  try all the ways one can think of side by side in one trial: one of seven
  held.
- 2026-12-27: Right after the reader's bars went, a page that was turned back
  was not taken as the new place. The page asked whether the sentence it knew
  could still be seen, and took that for "nobody turned the page". But a page
  that has just got higher shares lines with the one before it. Ask who moved
  the page, not what is still on it.
- 2026-12-27: Home shone through for a quarter of a second whenever the
  transcript came or went, for as long as the player had been a see-through page
  (since TestFlight 95). No picture of a finished page shows that. Film every
  way in and out once in iOS's slow motion (`slow=on`, `film=closed`).
- 2026-12-27: The first swipe in a book did nothing in eight walks. I took it
  for the web page's listeners, then for the simulator's start. Both guesses
  were wrong. A line for every move of the page, with who asked for it, showed
  it in one walk: the app's very first touch comes late there, and the page
  follows. Let the tool say what happens before looking for a cause in the code.
- 2026-12-27: A page that was hidden with `opacity: 0` came back without the
  glass behind two of its buttons when the phone had been opened meanwhile. Move
  a page with glass out of sight instead. My first repair passed its test and
  Fable's reading, and the walk showed that it did not hold and took the glass
  off the page above as well. Walk through a repair before believing it.
- 2026-12-27: After the phone was opened and closed over the player, its cover
  stayed a tenth too small (in every build since 95). React Native told two
  drawings of the title in one step. The second one was held against what the
  page had been drawn with, looked like nothing new, and was dropped. Compare
  inside the function that `setState` is given, never in the event's handler.
- 2026-12-27: One test of the Mac's tools failed on every Sunday. It gave the
  script a search path of its own with one stand-in program on it, so the script
  asked the real `date` what day it was. A test with its own search path needs
  every stand-in on it.
- 2026-12-30: A component of ours put in `ScreenBar`'s `right` showed nothing:
  the native bar keeps only `Stack.Toolbar.*` elements and drops any other kind.
  Give it the element from a function or a hook (as `useHomeMenu`), never a
  component.
- 2026-12-31: Books was black on Mo's phone (TestFlight 104.1). The tab one was
  in had been hidden, and the router then draws nothing at all. Every walk
  before the build had gone to Books from Home, and the app opens on New. Walk
  into a new page from every tab, and first from the one where the app opens.
- Judge Apple's on-device model on a real book on the Mac before tuning words:
  tests on made-up text passed while both prompts named the wrong person. With
  `permissiveContentTransformations`, only plain-text answers pass a novel's
  content; a `@Generable` answer was refused on most questions.
- 2026-12-31: With a thumb resting on the glass every button in the app was
  deaf, also the lock that is made for that hand. React Native 0.88 tells a
  button of its press only when no finger at all is left. No walk had ever put
  two fingers down. Walk with a hand that holds the phone as well (`two=` in
  `duo-steps.sh`).
- 2026-12-31: "5m ago" stood still for hours. A clock that is read while a
  component draws is read once: the React Compiler keeps the answer for as long
  as nothing else changes. Give the minute to the component (`useMinuteNow`).
  `clockRules.test.ts` finds every such read.
- 2026-12-31: New episodes were missing from the search. The notice "no words
  have changed" had taken the place of one that waited and said that they had.
  When two notices become one, the one that asks for more has to win.
- 2026-12-31: A recogniser was given up although it had not had its time: the
  limit also counted the minutes in which iOS held the app still. Measure a
  limit with a clock that stands while the app does.
- 2026-12-31: A book's Continue card did nothing after the book had been opened
  from its shelf. The shelf told the time of the tap by the time of day and the
  card by how long the phone had been on. Two times that are compared need one
  clock, or a rule for the case that they have not.
- 2026-12-31: A round of questions that got no answer counted as "just asked",
  so a book opened at an old place although the signal was back. Keep the time
  of the answer, not the time of the question.
- 2026-12-31: All Swift tests passed and the iOS app did not compile: a local
  variable had the name of a new method, in a file that Docker never sees
  (`#if canImport(AVFoundation)`). A change in such a file is done when the Mac
  has built it, not before.
- 2026-12-31: A small script of mine that formats every changed file rewrote 951
  lines of `Atmosphere.md`. Read the numbers of `git diff --stat` before each
  commit; a big one in a file with a small change is a mistake.
- 2026-12-31: Three checkers who had not seen the work before found eight faults
  in it after every test had passed, one of them the build that failed. Have a
  big round read once more by someone new, with the finds and the diff but
  without one's own opinion.
- 2026-12-31: `yarn oxfmt FILE` on one file does not sort its imports as the
  check does; format the whole folder
  (`yarn oxfmt applications/mobile/modules/podcasts/`) before `check.sh`.
