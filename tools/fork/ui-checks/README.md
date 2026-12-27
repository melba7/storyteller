# Simulator checks (Maestro)

These checks start the Storyteller+ app in an iPhone simulator and use it the
way a listener does: open Podcasts, play an episode, tap the small player, swipe
the big player down. They are how the player bug (the page that shows twice and
then cannot be opened) and the "needs several taps" bug are checked without a
phone. The tool is [Maestro](https://docs.maestro.dev). It drives the finished
app from outside, so nothing is added to the app. Building the app for it does
touch `applications/mobile/package.json` for a while; see "Run it on Mo's Mac".

## The seven flows

They are in `flows/`. Every flow starts the app on a clean install.

1. **`smoke.yaml`** opens the side menu, goes to Podcasts and checks that the
   four tabs show (Home, New, Library, Search). It proves that the build starts
   and that the first screens draw. It needs no network.
2. **`player-opens-once.yaml`** follows a public feed from the Search tab, plays
   its newest episode and waits for the mini player. It taps the mini player
   four times, 100 milliseconds apart, and checks that the player is open. One
   swipe down must close it, with nothing of the player left under it and the
   tabs showing. Then it opens and closes the player five more times, one tap
   and one swipe each. This is Mo's bug. On a build without the fix the extra
   taps stack extra copies of the page, so the page is still there after one
   swipe and the flow fails at "player-gone". On a build with the fix it passes.
3. **`player-tap-during-close.yaml`** opens the player, swipes it down fast and
   taps the mini player at once. The tap must not be lost and must not add a
   second copy: one player is open afterwards and one swipe closes it. Then the
   player must open once more, which a stuck native lock would stop. Maestro
   cannot choose the millisecond, so the tap may land just before or just after
   the slide ends. A pass shows the end state is right. It does not show that
   the race was hit.
4. **`scroll.yaml`** plays an episode on a show's page and scrolls the page down
   and up ten times, then checks that the mini player is still there and the
   player still opens. The recording shows a hang or a blank row. It does
   **not** measure smoothness.

5. **`cold-start.yaml`** checks that a clean install starts on Podcasts' New tab
   by itself. Then it plays an episode, ends the app while it plays and starts
   it again: New must show within 20 seconds and the mini player must come back
   with the episode. It prints `START_TO_NEW_MS` and `START_TO_MINI_PLAYER_MS`
   (rough, for comparing two builds on the same Mac), and goes to Books and back
   through the side menu.
6. **`background-play.yaml`** plays an episode, presses Home, waits 80 seconds
   and opens the app again: it must still be playing and the time left must have
   changed. Then it ends the app and checks the episode comes back.
7. **`stress.yaml`** changes tabs fast, taps the mini player's play button seven
   times in a row (it must end up paused), turns the phone with the player open,
   sends the app to the background five times and restarts it twice. The app
   must still answer at the end.

The pieces the flows share are in `flows/lib/`. Maestro runs only the files at
the top of `flows/`.

## What the flows assume

- The Mac or runner has a network. The flows follow a public show from the
  Search tab by pasting its feed address (NPR's Planet Money,
  `https://feeds.npr.org/510289/podcast.xml`). Nothing private is used: no
  account, no key, nothing from Mo's library. To use another show, pass
  `--feed <address>`.
- The show has at least one episode with a working audio address. The flows play
  the **newest** one, whichever it is, so they do not need a title. On a feed
  with only a few episodes the scroll flow reaches the end of the list quickly.
- The phone language is English and the simulator has iOS 26 or newer (the mini
  player lives in iOS 26's tab bar).
- The app is the **Release** build for the simulator, which carries its own
  JavaScript. Its bundle id comes from `fork.config.ts`:
  `io.github.melba7.storytellerlofi`. A development build
  (`APP_VARIANT=development`) has `io.github.melba7.storytellerlofi.dev` and the
  name "Storyteller+ (dev)" and loads its JavaScript from a Metro server, so it
  is not used. `run.sh` reads the id from the app it is given.

## How the flows find the mini player and the player page

Milestone S1 gives the Podcasts screens three test ids: `podcasts-mini-player`,
`podcasts-player` and `podcasts-player-close`. The transcript page has two more,
used by the iPhone Duo tour: `podcasts-transcript` and
`podcasts-transcript-close`. Maestro reads a React Native `testID` as the `id`
of an element.

A build from before S1 has no ids, so each step also exists in a second form
that uses what the app already says out loud: the mini player's label "Open the
player, <title>, <time> left" (matched as `Open the player.*`) and the player's
close control "Close the player". The mode is the environment variable
`SELECTORS` (`ids` or `labels`). `run.sh --selectors auto`, the default, looks
for the id text inside the app's JavaScript and picks `ids` when it is there,
and `labels` when it is not. Labels work on both kinds of build. Each file in
`flows/lib/` holds both forms, behind `when: true: ${SELECTORS == 'ids'}` and
`${SELECTORS != 'ids'}`.

To prove the bug on the code before S1, build that code and run
`player-opens-once` with the default mode: it uses the labels by itself.

## Run it on Mo's Mac (the first choice)

The Mac builds a Release app in about 4 minutes once it has built it before. The
first build takes an estimated 20 to 40 minutes. A run of the first four flows
takes an estimated 10 minutes more (not measured yet). It needs Xcode 26 or
newer, Node with corepack, CocoaPods and about 10 GB free.

1. Once: double-click `Install the UI check tools.command`. It installs Maestro
   (with Homebrew, which brings Java), downloads Apple's iOS simulator if the
   Mac has none, and lists anything else that is missing, with what to do about
   it. Run it again after you have done what it says.
2. Each time: double-click `Run the UI checks.command`. Choose "Build the app
   and check" (or "Use the last build" to check what you built last time). It
   prints what it is doing in plain words and opens the results folder at the
   end.

"Build the app" does what FORK.md's iOS Simulator section does: it installs the
app's dependencies (`yarn workspaces focus`), makes a fresh
`applications/mobile/ios` folder with `expo prebuild --clean` (the fork's store
identity, no `APP_VARIANT`), runs `pod install` and builds the Release app for
this Mac's chip into `~/Storyteller Lofi/ui-checks-build`, so the next build is
incremental. Its log is `build.log` in the results folder.

The first step of the build, `scripts/pre-install.mjs`, rewrites
`applications/mobile/package.json`: it drops the `@storyteller-platform/web`
devDependency and the final newline. So `run.sh` copies the file to
`package.json.before-build` in the results folder before the build and puts it
back when the script ends, whether the build worked or not (also after Ctrl-C).
`git status` shows nothing for it afterwards. If the Mac loses power or the
window is force-quit in the middle of a build, the file stays changed: put it
back with `git checkout applications/mobile/package.json`.

It saves everything in `~/Storyteller Lofi/logs/ui-checks-<time>/`, outside the
repository:

- `summary.txt`: which flows passed and which failed.
- `<flow>/<flow>.mov`: a recording of the simulator's screen during the flow. It
  is recorded also when the flow fails.
- `<flow>/maestro/`: Maestro's own files. The screenshots the flows take are in
  `takeScreenshot/`. For a failed step Maestro adds a `screenshots/` folder and
  the view hierarchy it saw (`screen-hierarchy/`).
- `<flow>/maestro-output.txt`: what Maestro printed. The step that failed is
  named there.
- `<flow>/debug/`: Maestro's log.

The auto mode on Mo's Mac refuses to run installs and fetch scripts, which is
why the install is a file to double-click. An agent can run `run.sh` but not the
installer.

`run.sh` can also be run in a terminal. Its options (`--app`, `--build`,
`--last-build`, `--simulator`, `--flows`, `--selectors`, `--feed`, `--results`,
`--keep-simulator`) are at the top of the file and in `run.sh --help`.

A flow that has not ended after 25 minutes is stopped and counts as failed
(`UI_CHECK_FLOW_MINUTES` changes the limit). Maestro can hang for good when its
driver on the simulator dies, which happened on GitHub's Mac. When Maestro says
the simulator "became unreachable", the flow is stopped at once and tried one
more time, because that says nothing about the app.

To run one flow by hand against a simulator that has the app installed:

```
maestro test -e APP_ID=io.github.melba7.storytellerlofi \
  -e SELECTORS=labels \
  -e FEED_URL=https://feeds.npr.org/510289/podcast.xml \
  tools/fork/ui-checks/flows/smoke.yaml
```

## Run it on GitHub (the second choice)

GitHub's Macs are often full for hours, so this is the fallback. Open the
repository's Actions tab, choose **UI checks**, click **Run workflow**, pick the
branch, and pick `macos-15-intel` under "macOS runner" when the default
`macos-26` does not get a runner. It runs only when started by hand, never on a
push, so it does not compete with Fork CI for Macs.

It follows Fork CI's iOS steps up to `pod install`, builds the Release app for
the simulator (unsigned, with Sentry's upload turned off), installs Maestro, and
calls `run.sh`. A run takes an estimated 40 to 60 minutes, nearly all of it the
build, and costs nothing because the repository is public. When it ends, the
recordings, screenshots and logs are in the run's artifact `ui-check-results`,
kept for 14 days, and the summary is on the run's page.

With `walks` in "parts" it stands in for the helper on Mo's Mac when that can't
be reached: "walks" takes lines of steps for `duo-steps.sh`, with ";" between
them, and `walks.sh` goes through them one after the other. Their logs,
pictures, films and lists of what stood where are in the job's log too, between
`=== IMAGE name BEGIN` and `=== IMAGE END`. The simulator is started once and
stays on, and the first walk waits up to two minutes for the Mac to be calm,
because touches come late on a busy one. GitHub's Macs often stay busy.

## What a simulator cannot show

- The on-device model and speech recognition. A Mac's model is not the phone's,
  and GitHub's Macs have none. Ad finding is checked on a Mac with the tools in
  `libraries/PodcastKit/Tools/mac`, and on the phone.
- Real scroll smoothness and heat. A simulator runs on a Mac's chip.
- The load of streaming and transcribing at once, which may be what delays the
  first tap on a phone.
- AirPods, the lock screen, calls and Siri.
- Anything that differs in a signed TestFlight build: signing, entitlements and
  the keychain (see below).

## If a check fails or does not run

- **"Element not found" at the mini player.** The mini player sits in the native
  tab bar and is mounted twice, so Maestro may not see it or may pick the hidden
  copy. Look at `screen-hierarchy/` of the failed step. If the id is missing,
  run once with `--selectors labels`. If the label is missing too, the accessory
  cannot be driven by Maestro: keep `smoke` and `scroll` and say so.
- **The search field does not take the address.** A tap on the Search tab opens
  its page without the keyboard, so the flow then taps the field by its hint
  "Search Podcasts". If that does not work, the first fix is a longer wait or a
  tap on the field's own label in `flows/lib/follow-and-play.yaml`.
- **The app does not start on a simulator, or stops with a keychain error.** The
  simulator build is unsigned (`CODE_SIGNING_ALLOWED=NO`), like Fork CI's. If
  the keychain refuses an unsigned app, build with ad-hoc signing instead.
- **No sound on a runner.** A GitHub Mac has no sound device. The checks do not
  listen to anything. Whether an episode plays there is not what they test, but
  the mini player appears only once an episode is loaded.
- **A flow that waits for a long time and then fails** usually means the network
  or the feed was slow or the show page did not load. The recording shows it.

## Tests of this folder

`node --test 'tools/fork/ui-checks/*.test.mjs'` reads the flows as text and
checks that every command is one Maestro's documentation lists, that every
subflow that is called exists, that an id is one of the app's five, that every
id step has its labels step, that the scripts are executable and have no syntax
error, and that the folder holds no audio, key or `.env` file. It also runs
`run.sh --build` in a made-up checkout with stand-ins for the build tools, and
checks that `package.json` is put back whether the build works or fails. It does
not run Maestro. Only a Mac can do that.

## What was checked against Maestro's documentation

Maestro CLI 2.11.0 (1 October 2026) and docs.maestro.dev on 18 November 2026:
installing (`curl -fsSL "https://get.maestro.mobile.dev" | bash`, or Homebrew's
`mobile-dev-inc/tap/maestro`, and Java 17 or newer), iOS simulators ("any iOS
Simulator managed by Xcode"; a physical iPhone is not supported), and the
commands `launchApp` (with `clearState`), `tapOn` (with `id`, `text`, `enabled`,
`repeat`, `delay`, `optional`), `inputText`, `swipe` (with `from`, `direction`,
`start`, `end`, `duration`, `waitToSettleTimeoutMs`), `assertVisible`,
`assertNotVisible`, `extendedWaitUntil`, `repeat`, `runFlow` (with `file`,
`commands`, `when`), `takeScreenshot`, and the `maestro test` options `-e`,
`--test-output-dir` and `--debug-output`. Maestro's `startRecording` is not
used: its page does not say it works on iOS, so `run.sh` records the screen with
`xcrun simctl io recordVideo`.

## The iPhone Duo tour

`duo-look.sh` installs the built app on the newest iPhone Duo simulator (Xcode
27.1 or newer), follows the test feed, and takes a screenshot of each Podcasts
page (Home, the show, New, Library, Search and the player) closed and open. It
ends with the transcript page, which covers the whole display: upright, turned
on its side (Maestro's `setOrientation`) and upright again with the page still
open, closed and open each time. simctl has no command for the fold, so
`duo-hinge.m` (vendored from tosbaha/duo-fold-control, MIT) sends the hinge
angle the way Xcode's Device Hub does. It uses private Simulator calls and may
need an update with a later Xcode. The UI checks workflow runs the tour after
the flows and writes small copies of the pictures to its log.

## A finger for the open iPhone Duo

Maestro and XCTest cannot tap on the open Duo, on a half folded one or on one
that lies on its side. `duo-touch.m` can: it sends touches and keys to the
simulator the way Xcode's Device Hub does (the service
`com.apple.coredevice.feature.remote.hid.digitizer` of `dtuhidd`).

    clang -fobjc-arc -framework Foundation -o duo-touch duo-touch.m
    duo-touch -d UDID tap 300 200
    duo-touch -d UDID press 300 200 1.2
    duo-touch -d UDID swipe 400 500 400 150 0.3
    duo-touch -d UDID double 300 200
    duo-touch -d UDID two 334 900 520 400 150 400 0.4
    duo-touch -d UDID type "harbour" key return
    duo-touch -d UDID screen

X and Y are points of the screen as it is seen: 951 x 669 on the open Duo, 669 x
951 when it is turned upright, 466 x 678 closed. It asks the simulator which
screen is on and how it is turned (`xcrun devicectl device info displays`);
`--screen inner|outer` and `--turned rot0|rot90|rot180|rot270` say it by hand.
The scripts do that by themselves after a fold and a turn (`POSE` in `duo.sh`),
because a busy Mac often gives no answer. Several steps in one call go over one
connection. `two` rests a finger at the first point, as the hand that holds the
phone, and a second later another one swipes between the other two points.
Touches in the status bar's strip and closer than about 5 points to an edge do
not reach the app.

`duo-eyes.m` is put into the app at its start (`DYLD_INSERT_LIBRARIES`, as
`freeze.m`). It writes down every touch the app gets and, when asked, everything
on the screen that has a name, with its place in the same points. `duo-find.mjs`
finds a name in that list. `duo-drive.sh` wraps all of it for other scripts:
`source` it and use `tap`, `press`, `swipe`, `scroll_down`, `type_text`,
`where_is NAME`, `tap_on NAME`, `press_on NAME`, `wait_for NAME`, `swipe_back`
and `picture NAME`. A NAME is an accessibility label, a testID or words on the
screen; `^NAME` is the start of one and `NAME#2` the second one called so.

`duo-steps.sh` takes a walk that is written in the order itself, one word for
each step, with a picture after it:
`tab=Library tap=Shows tap=The_Copper_Hour back is=The_Copper_Kitchen`. Its
first lines name all the words. With it a fault can be tried again without a new
script. Its word `touches` prints which touches reached the app since the last
time, and which of iOS's gestures took them. A swipe that does nothing says
there what became of it: "late" is how long the touch waited for a busy app,
"page" where the page stood when the drag began and ended. The first touch after
the app's start is slow: a book's page follows it only half a second later, so
touch something before a swipe that counts. Its library has only podcasts; with
`library=look` as the first word it is the one of `look.sh`, with books,
playlists and downloads, and `page=NAME` opens a page of `look-pages.mjs`.
`slow=slide meet=player,1` opens the phone while the player still slides in,
which no hand and no other word meets.

Run by itself, `duo-drive.sh` is a check on a simulator of its own ("Storyteller
touch Duo"): on the open Duo it scrolls New, opens a show by a tap, presses long
on an episode, opens and closes its menu and swipes back, with a picture after
each step. These are private calls of Xcode 27.2 and may need an update with a
later Xcode.

`row-menus.sh` does to an episode's row what a finger does, on a simulator of
its own ("Storyteller rows Duo"): it opens the menu of its "…", holds the row,
swipes it to both sides and chooses several, with a picture after each step
(`row-hold--closed--dark.jpg` and so on, all in `pics.tar`). The word `open`
does it on the open Duo.

    LOOK_APP=PATH/Storyteller.app LOOK_OUT=DIR tools/fork/ui-checks/row-menus.sh [open] [keep]

## How fast the app is

`speed.sh` films the app on a simulator of its own ("Storyteller speed Duo")
with a big made-up library (`speed-library.mjs`: 40 shows with 2,400 episodes,
and the picture tour's books) and says how long each step took: a cold start,
tab to tab, a show, an episode, a book, both players, unfolding and folding, and
a scroll through a long list.

    LOOK_APP=PATH/Storyteller.app LOOK_OUT=DIR tools/fork/ui-checks/speed.sh [runs=3] [open] [films] [keep]

The eyes mark every touch in the corners of the screen, so the film itself shows
when the finger came down. `film-frames.m` reads the film and `speed-read.mjs`
turns it into numbers: "page there" is the first picture from which no more than
a tenth of the screen differs from the end, "standing still" the first from
which nothing does. A cold start, a player opened by a link and a fold are
counted from the first picture that changes. A scroll says how many of the 90
pictures of a finger that moves for 1.5 seconds are missing. Every number is the
median of the runs, with the lowest and highest and the Mac's load beside it.
Compare two builds only with the same words and a like load: a busy Mac makes
every number larger.

`speed-turns.sh` compares two builds in one run, by turns, on the same simulator
and the same library, so the load is nearly the same for both. It says for each
touch how long nothing moved after it ("begins": the first picture in which more
than a twentieth of the screen is new), when the page was there and when it
stood still. The word `sample` also writes what the app's threads did around
each touch.

    LOOK_APP=PATH/Storyteller.app LOOK_OUT=DIR tools/fork/ui-checks/speed-turns.sh with=LABEL \
      [turns=2] [runs=3] [open] [sample] tabs switch show row episode book player

`start-turns.sh` does the same for the start: it starts the builds one after the
other, again and again, and says when each part of the start was reached, for
builds that write their own marks into the log (a trial commit, see the head of
the script). `films` adds when the page was there on the screen, and `sample`
what the app's threads did.

## The picture tour

`tour.sh` takes pictures of nearly every screen of the app, Books and Podcasts,
on an ordinary iPhone or an iPhone Duo. On the way it opens and closes the
menus: what a menu was opened from must still be there after it closes, which is
the bug the tour was written for (2026-12-22). It is for eyes: a flow passes
when the screens it names were there, and whether they look right is seen in the
pictures.

```
tools/fork/ui-checks/tour.sh --app Storyteller.app --results ~/tour \
  --flows "books-home books-page" --appearance dark --text-size extra-large
```

- **Nothing private is in it.** `tour-books.mjs` makes ten books with covers,
  the time listened to them and a short read-aloud EPUB, and `tour-feeds.mjs`
  makes two podcasts with sound, chapters and a transcript. `tour-server.mjs`
  serves the podcasts to the simulator, and `tour-book-server.mjs` plays a
  Storyteller server with three books of its own. All of it is made at run time
  and none is committed.
- **The flows** are in `flows/tour/`. Without `--flows` all of them run, which
  takes about a minute each. The files whose names begin with `open-` are the
  starts they share. `podcasts-follow` follows the made-up podcasts, so it goes
  first when any other `podcasts-` flow is wanted, except `podcasts-empty`,
  which looks at the lists before there is anything in them. `podcasts-ads` and
  `podcasts-notice` need the download that `podcasts-episode` makes:
  `tour-ads.mjs` puts ad marks beside it, because a simulator cannot find ads.
  `books-recap` ends on "The recap did not work", because Apple's model does not
  answer in a simulator. `podcasts-tabs` also touches a cover for a quarter of a
  second, which must open the episode as a quick tap does, and for half a
  second, which must open its menu and nothing else (`SlowTapGuard.swift`).
  `home-widget` leaves the widget on the simulator's Home Screen, and
  `widget-meets` needs it there. `settings-again` provokes the freeze that
  `TextNoticeGuard.swift` prevents: `tour.sh` starts the app with a small
  library in it (`freeze.m`), and without the guard the app stands still for
  good when Settings opens. `text-fields` types on every page with a field: the
  keyboard must not cover the field, and the page must stay below its title when
  the keyboard goes away. `books-plain` reads the made-up book once without its
  voice and once as a book of pictures, and both must open again where they were
  left; the pictures must also answer to taps. `tour.sh` imports the two just
  before it, so it comes late. `swipes-back` swipes back as far as it goes in
  both sections, which must end at the section's own first page. `books-server`
  signs in to the made-up server, which then moves to another address and later
  forgets the login, as Mo's did (2026-12-24). `book-server.log` in the results
  says what the app asked it, and whether the login came along.
- **The iPhone Duo**: `duo-closed` in front of the flows
  (`--flows "duo-closed books-home"`) takes the tour on the closed Duo.
  `duo-open` does the same and then opens the phone. Maestro cannot tap on the
  open Duo, because it takes the closed screen's size for the window's, so
  `duo-walk.sh` goes from page to page there by the app's own links and folds
  and unfolds the phone on the reader and the player. Its lock key does nothing
  on the Duo either, so `lock-screen` and `podcasts-notice` need an ordinary
  iPhone. Last it closes and opens the phone twelve times on New, faster than
  anybody would. iOS ends an app that has not drawn itself for the other screen
  after five seconds. A simulator lets the app live, but SpringBoard writes the
  same line to the log, and `duo-walk.sh` counts those (`folds`).
- **On its side**: `sideways` in front of the flows turns the phone at the start
  of every flow. `on-its-side` turns it by itself and closes everything that is
  no sheet there. It goes last, because a flow that fails leaves the phone as it
  is. Maestro cannot turn a Duo, because XCTest cannot. After `duo-closed` or
  `duo-open` the flows run on an upright phone, and then `duo-hinge.m` lays it
  down and `duo-walk.sh` goes through the main pages (the reader and the player
  on both sides).
- **Measured**: `measured` in front of the flows (after those words) asks
  Maestro's runner every other second what is on the screen, and the end of the
  run prints which buttons are smaller than 44 points, have no name for
  VoiceOver, lie half on each other or reach past the edge (`page-measure.mjs`;
  the pages are in the folder `measured`). It is for eyes too: a link in a line
  of text may be small, and a `hitSlop` in the code does not show in the
  numbers.
- **Bold text**: `bold` in front of the flows (after all those words) turns on
  iOS's Bold Text. Every word is wider then, most of all together with
  `--text-size extra-large`. Many phones are set like that, and a word that fits
  in a normal picture may be cut or written smaller there.
- **What a run leaves**: the pictures are in `tour-light/` or `tour-dark/` of
  the results folder, small copies in its folder `small`. A flow also fails when
  the app is gone at its end, and the end of the run prints the app's log, its
  crash reports and the last places it saved. The simulator's own log of each
  flow is packed (`device-simulator.log.gz`, about 6 MB). A simulator that
  `--simulator` names counts as the tour's own: it is erased before a run once
  it holds more than 8 GB, because iOS draws its wallpapers again at every start
  and keeps the old ones.
- **Sharp covers**: the app draws a cover from a copy in the size of its place.
  The end of a run prints how many pixels the copies of the two podcasts' covers
  have, and the run fails when one is too small (`cover-copies.mjs`). Such a
  cover is blurry, which a small picture of the page does not show.
- **When the Mac slept** in the middle of a tap, Maestro stops with an error of
  its own and never ends. The tour ends it then and goes on with the next flow.
  For a tour that still waits, `--flows unstick` with the same simulator does
  only that.
- **At sunset** the phone turns dark while the app is open. After each flow the
  simulator does that once (or turns light), and `<flow>-turned-dark.png` shows
  the last page then. A black title on a dark page there means that a colour was
  read once and kept.
- **On GitHub** the UI checks workflow runs it with `tour` in "parts". When only
  JavaScript changed, "app_run" takes the app of an earlier run and gives it the
  new JavaScript, which saves the build.

Three things that cost a round of pictures each: the button the tab bar shrinks
to while a page scrolls is called "Collapsed", a tap to close a menu must land
on a place that is free on the closed Duo too, and what one flow leaves behind
(the reader's bars hidden, a sheet open) is what the next one starts with.

Three tours can run side by side on one Mac. `tour-lane.sh` starts the tour with
plain words (`flows=duo-closed,books-home look=dark text=extra-large`), and
`LOOK_APP`, `LOOK_OUT`, `LOOK_SIM` and `LOOK_PORT` say which app, where to, the
name of its simulators and the first of its three ports. A simulator that is
missing is made. Without those four the tour uses the simulators and the ports
it always used.

## The room the simulators take

`sims.sh` names the simulators these checks have made on the Mac, with the room
each of them takes. `sims.sh clear=lane-3,lane-4` throws away those whose names
hold one of the words; a check that needs one makes it again.
`sims.sh rest=lane-1-Duo` only ends them, for a Mac that is too busy: a
simulator that is on has some 200 programs of its own. Simulators with other
names are never touched.

## Fast pictures of every page

`look.sh` is for judging a design. It takes a picture of each page of the app in
each position of the iPhone Duo, in about two seconds each. It opens the pages
by the app's own links and taps nothing, so what a button does is still the
tour's work.

```
LOOK_APP=Storyteller.app LOOK_OUT=~/look tools/fork/ui-checks/look.sh \
  pages=home,show,player at=closed,open,split-left look=dark
```

It needs Node and Xcode 27.1 or newer. The folder `pics` gets a small JPEG of
every picture, called `<page>--<position>--<look>.jpg`, and `pics.tar` holds all
of them in one file. `look.json` says how long each one took and what looked
wrong, and so does the end of the log ("Look at this"). A page's name never
changes, so the pictures of two builds can be laid side by side.

| word     | values                                                                                             | without it    |
| -------- | -------------------------------------------------------------------------------------------------- | ------------- |
| `pages=` | names from `look-pages.mjs`, or `main` (the 16 that say most), `books`, `podcasts`, `empty`, `all` | `main`        |
| `at=`    | positions, or `all`                                                                                | `closed,open` |
| `look=`  | `dark`, `light` or `both`                                                                          | `dark`        |
| `text=`  | `mo` (Bold Text and one step larger, like Mo's phone), `plain`, `huge`                             | `mo`          |
| `phone=` | `duo` or `iphone` (the newest ordinary one)                                                        | `duo`         |
| `scale=` | the size of the pictures, from 0.1 to 1                                                            | `0.5`         |
| `fresh=` | `yes` fills the app again, also when the library of the last run could be used                     | `no`          |
| `prove=` | `yes` looks at each page once more after 1.5 seconds and says what still changed                   | `no`          |

`js-look.sh` is the same in one order for a commit that changed only JavaScript.
It takes the app the order names, gives a copy of it the commit's own JavaScript
(about a minute, and only once for each commit) and starts `look.sh` with it, or
another script of this folder with `with=duo-drive.sh` as its first word. Each
lane has its own copy of the project, so several commits can be made ready at
once. It needs the folders of a Mac helper: `tools/COMMIT`, `code` and `apps`.

`reader-places.sh` asks one question of the reader: does it keep its place? It
opens a book, turns some pages with a finger, folds, opens and turns the phone,
and takes a picture after each step, so the same words must be on all of them.
Then it opens the reader's menus and the player by touch, folds and turns with a
sheet open and with a word selected, gives the word a colour, opens a footnote,
shows the page and its sheets in Sepia, and starts the app with a font whose
file name has a space in it, which used to end the app. It fills the app the way
`look.sh` does. Its words are the parts to run: `places`, `touch`, `sheets`,
`words`, `note`, `sepia`, `font`.

`player-touch.sh` does the same for the players: it opens their menus and those
of the speed and the sleep timer, removes a row of the queue, opens the chapters
and folds the phone with them, holds and skips a chapter, and holds the mini
player, with a picture after each touch. Its words are `podcast`, `book` and
`mini`.

- **The positions.** `closed` and `closed-side` are the closed phone, upright
  and on its side. `open` is the unfolded phone, wider than high, and
  `open-tall` the same phone turned. `half` and `half-tall` are those two with
  the fold at 130 degrees. In `split-left` and `split-right` the app has one
  half of the open phone. An ordinary iPhone has `phone` and `phone-side`.
- **Split View is the real one.** A finger takes the app by the line at the
  bottom of the open phone and puts it down at one side, as a person does
  (`look-hands.m`). The other half then shows the Home Screen and no second app,
  and it is not in the picture. The keyboard lies across both halves, so half of
  it is missing.
- **The library** is made up, and as large as a real one: thirty books, eighteen
  shows with 1,300 episodes, playlists, downloads, bookmarks, and charts full of
  shows that do not exist. The names are in `look-titles.mjs`, and
  `look-covers.mjs` draws the covers. All of it is made at run time and none is
  committed. A page called `empty-…` is looked at before anything is filled in.
  The library stays in the simulator, and the next run with the same tools uses
  it again for up to six hours, which saves half a minute.
- **When a picture is taken.** `look-sim.m` reads the simulator's screen from
  its memory. The page counts as finished when nothing on the screen has moved
  for 0.3 seconds and the threads of the app and of its web pages have been at
  rest as long. A busy Mac can stop in the middle of a move for longer than
  that, so more must be true: a fold and a turn have changed the picture, a page
  that slides in has moved for at least 0.4 seconds, and iOS no longer blurs one
  side of the hinge. After 12 seconds the picture is taken anyway, and the log
  says why: "it never stood still", "nothing changed in time", or "the app was
  still at work" when only the picture stood still.
- **Compare sets that were taken with the same words.** Most pages look the same
  whatever came before them. That is why the made-up reader is at the start of a
  chapter, which is the only page that looks the same however the phone was
  folded before. But a page keeps what a turn did to it, for example a large
  title that became a small one.
- **When the app ends by itself**, the log says why, in the words of the crash
  report. The app is started again, the page gets one more try, and is then left
  out.
- **What it does not show.** Apple's model does not answer in a simulator, so
  the recap in the reader says that it did not work, and no ads are found (the
  marks in the downloads are made up too). The sheet of a footnote has no
  picture, because no link opens it; `reader-places.sh` taps on one. Nothing is
  played.
- **A new page of the app** needs a line in `look-pages.mjs`. A test compares
  the list with the app's routes and says which one is missing.
