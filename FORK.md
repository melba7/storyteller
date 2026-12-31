# Storyteller Lofi

This is a personal fork of
[Storyteller](https://gitlab.com/storyteller-platform/storyteller). It plays the
sounds of each scene under the narration: rain while it rains, a fire in the
inn, the sea on the shore, a murmuring crowd, the quiet of an ordinary room.
Claude reads the book once, off the phone, and writes down where the story is at
every point and what that place sounds like, judged only from what has already
been narrated and never from what comes next, so nothing is given away. The
phone plays that track well under the narrator's voice. The lofi music the fork
began with is shelved in `shelved/lofi-music/`, ready to come back. The fork
keeps taking upstream's mobile releases through small, reviewed merges.

Upstream code stays as upstream wrote it. The fork's own code lives in new
folders, and the few edits to upstream files are marked `LOFI-FORK` so that
every sync keeps them.

## Ground rules

- **Nothing goes upstream from here.** Storyteller's
  [contributing guidelines](CONTRIBUTING.md) ask for merge requests whose code
  the author can explain without an LLM, and for no LLM-written text in
  conversations with maintainers. Never open a merge request, issue or comment
  upstream with code or text from this fork's automation or from an AI
  assistant. If a change here deserves to go upstream, the fork's owner writes
  it and proposes it in their own words.
- **Pull requests stay in this fork.** GitHub suggests the original repository
  as the base of a pull request from a fork. Check that the base is this fork's
  `main`, and pass `--repo` to `gh pr create` (`tools/fork/setup-clone.sh` makes
  this fork the default for `gh`).
- **No audio in git.** This repository is public and the recordings (and the
  shelved music) are for personal listening. Keep them in git-ignored folders;
  CI fails if the fork commits an audio file.
- **Keep the license.** Storyteller is MIT licensed, Copyright (c) 2023 Shane
  Friedman. `LICENSE` stays as it is.

## What the fork changes

Files and folders that belong to the fork, which upstream never touches:

- `FORK.md`: this file.
- `CLAUDE.md`, `docs/` and `.claude/`: the working plan for the fork (spec,
  architecture, milestones, lessons) and the rules Claude follows on it.
- `.github/workflows/`: fork CI and the upstream sync.
- `tools/fork/`: the fork checks and the sync scripts.
- `applications/mobile/fork.config.ts`: the fork's app name and bundle ID, and
  the pods for the atmosphere engine.
- `libraries/LofiScoreKit/`: the Swift atmosphere engine: the scene scorer and
  its prompt, the track builder, the catalogue of sounds, the player, the app
  host, the `lofi-atmosphere` tool and the eval set that measures the scorer
  (`Docs/Atmosphere.md`), with the mood detection the shelved music used
  (`Docs/MoodDetection.md`). Next to its `Package.swift`, one podspec per target
  lets CocoaPods build it from source for the app.
- `applications/mobile/modules/lofi-score/`: its Expo module (iOS only), with
  the JavaScript binding and its tests.
- `applications/mobile/modules/readium/ios/LofiRemoteHandoff.swift`: the
  lock-screen handoff to the podcast player (see the touch point below). It is a
  new file in upstream's Readium module, because `AudiobookPlayerActor.pause()`
  is internal to it.
- `applications/mobile/modules/readium/ios/LofiNarratorBridge.swift`: hooks on
  upstream's audiobook player. It is a new file inside upstream's Readium
  module, because the player's observers and `Track` are internal to it. It adds
  observers and reads state, and holds the narration for a moment when the
  atmosphere swells at a big scene change (see the touch point below). It also
  looks up the clip at the top of the page, so the sounds can follow the pages
  while you read with the narration stopped.
- `applications/mobile/modules/readium/ios/LofiBrokenBook.swift`: the error a
  book with missing or broken files throws, in words for the listener. It is in
  upstream's Readium module, because `BookService.swift` throws it (see the
  touch points below).
- `applications/mobile/modules/readium/ios/LofiSentences.swift`: the sentences
  of a read-along book without the same work ten thousand times over: the
  addresses of their files, their places in a chapter, and opening a book with
  them as the text they are stored as. It is there because `BookService.swift`
  uses it.
- `applications/mobile/lofi/`: the React Native UI of the sounds, and the code
  behind the fixes on the Books side that the touch points below call:
  `bookOpenFailure.ts` ends a book's loading when opening it fails,
  `keptBooks.ts` and `keptRows.ts` say which books stay on the phone without
  their server, `rowsByName.ts` matches authors, tags and series by name, and
  `chapterPage.ts` finds the page of a bookmark. Their tests run the app's real
  database code (`testing/booksDatabase.ts`).
- `applications/mobile/store/slices/bookshelfSlice.test.ts`: the fork's tests of
  opening a book twice and of an open that fails. It is a new file in upstream's
  store folder, next to what it tests.
- `applications/mobile/app/(root)/listening-stats.tsx`: the old address of the
  listening stats. They are a page of Settings now, for podcasts and for books
  (`apple-look/settings/StatsPage.tsx`). Swift counts the time of the books
  (`modules/podcasts/ios/BookStatsStore.swift`, with the podcasts' own rules).
- `applications/mobile/apple-look/settings/`: every setting of the app, as pages
  of the account sheet, Settings (`podcasts/Profile.tsx`,
  `app/(root)/podcasts/account/`). `rows.tsx` has the kinds of rows. The pages
  Settings and Server of Books lead there on iOS (`ToSheet.tsx`).
- `applications/mobile/app/(root)/navigation-menu/search.tsx`: the Search tab of
  the contents sheet. `lofi/SearchInBook.tsx` draws it, with the rules in
  `lofi/bookSearch.ts` and `lofi/bookText.ts`.
- `applications/mobile/app/(root)/navigation-menu/previously.tsx`: "Previously",
  the short recap up to your place, in the same sheet. `lofi/BookRecap.tsx`
  draws it, with the rules in `lofi/recap.ts` and `lofi/tellRecap.ts`. The
  iPhone's own model tells it (`AppleBookRecap` in PodcastKit).
  `lofi/RecapRow.tsx` leads to it from the contents, and `lofi/useRecapOffer.ts`
  offers it when a book is opened after some days away.
- `applications/mobile/app/+native-intent.tsx`: Expo Router asks this file for
  the first screen before it draws anything. A plain open starts on Podcasts'
  New tab (`launchPath` in `modules/podcasts/launchSection.ts`); a link or a
  shared file goes where it was sent, and a tap on the Home Screen widget plays
  on what it shows. Upstream has no such file.
- The Home Screen widget, which plays on the last book or episode. The app tells
  what starts to play (`lofi/continueBook.ts` and
  `modules/podcasts/continueEpisode.ts`), Swift keeps it for the widget with a
  small cover (`modules/podcasts/ios/ContinueCard.swift`), and the widget draws
  it (`modules/podcasts/ios-widget/`). A tap opens a link that
  `lofi/continueListening.ts` goes on from. `plugin/withContinueWidget.ts` adds
  the widget to the generated Xcode project. The two share a keychain item and
  no app group, because a group would have to be made by hand on Apple's site.
- `libraries/PodcastKit/`: the Swift package for the Podcasts section. It holds
  the feed reader (`PodcastFeed`) and the player's rules (`PodcastPlayback`),
  the transcripts and the ad finder (`PodcastAds`, with the Apple-only
  `PodcastAdsOnDevice`) and the chapters (`PodcastChapters`: the feed's JSON
  chapters, an ID3 reader written from the ID3v2.3 and v2.4 specs, and the rules
  for the current, previous and next chapter and for skipping) and the audio
  matching (`PodcastAudioMatch`: MP3 frames and the ad sounds the Mac taught),
  each with a podspec so CocoaPods builds it from source for the app.
- `applications/mobile/modules/podcasts/`: its Expo module (iOS only, it fetches
  a feed, reads it with `PodcastFeed` and plays episodes) and the JavaScript
  side: the library in its own SQLite file (`podcasts.db`), Apple's directory
  search and the rules for adding and refreshing shows, with their tests. The
  module also holds the menu button of the whole app (`TapMenuView.swift`), the
  guard that keeps the tap that closes a menu away from the page
  (`MenuTapGuard.swift`), the view around a row that swipes to the right, which
  keeps iOS's swipe back off it (`OwnSwipeView.swift`), the guard that lets go
  of the button under a finger that swipes back or swipes a row
  (`PageSwipeGuard.swift`), the guard that lets a slow tap on a cover with a
  menu open it (`SlowTapGuard.swift`), the guard that gives an app its tab bar
  when it starts on the open iPhone Duo, and keeps the bar in its place while
  the phone is opened (`TabBarGuard.swift`), the guard that keeps the mark in
  the tab bar from sliding at a start (`TabMarkGuard.swift`), the guard that has
  the app fill the screen when the phone is opened while a player slides
  (`WindowGuard.swift`), the guard that takes the library's picture of a page
  off again when the page only changed its place (`MovedPageGuard.swift`), the
  guard that puts a page's title into the row of the bar's buttons
  (`PageTitleGuard.swift`), the guard that keeps a page at its top when the
  phone is folded or turned, and brings it there when its tab is tapped again
  (`PageTopGuard.swift`), the guard that has every size of a cover made from the
  whole picture and not from a smaller size (`CoverCopyGuard.swift`), and the
  guard against iOS 27's search field, which could make the app stand still for
  good (`TextNoticeGuard.swift`).
- `applications/mobile/podcasts/` and
  `applications/mobile/app/(root)/podcasts/`: the Podcasts screens (the side
  menu, the library grid, Discover, a show's episodes, an episode's notes, the
  mini player in the tab bar) and their routes.
- `applications/mobile/apple-look/`: the shared pieces of the Apple Podcasts
  look on the Books side (the large-title bar, section headings, capsule
  buttons, grouped lists, the glass capsule), used by the restyled screens below
  (`docs/BOOKS-APPLE-DESIGN.md`). It also holds what both halves of the app
  share: the menus (`MenuView.tsx`), the frame that lets VoiceOver read a tile
  (`SpokenTile.tsx`), the sides of a page (`pageSides.ts`), the colours of the
  app and of the reader (`AppTheme.tsx`, `ReaderTheme.tsx`, `themeColors.ts`,
  `readingColors.ts`), a cover's main colour (`coverMain.ts`,
  `coverPalette.ts`), Apple's symbols (`AppleSymbol.ios.tsx`, `symbolNames.ts`),
  the buttons (`Buttons.tsx`), the reader's bars, sheets and its page while a
  book opens (`reader/`) and the touches that React Native 0.88.0 loses when the
  picture in a button changes under the finger (`lostTouch.ts`).
  `screenRules.test.ts` reads every screen's code and fails when one goes back
  to what caused a bug before, such as a menu of SwiftUI's.
- `applications/web/src/app/api/v2/books/[bookId]/lofi-score/`: the server route
  that keeps a book's score (its atmosphere track, and a mood track when the
  shelved music has one) inside the read-aloud EPUB, `GET` for the app and `PUT`
  for the Mac's tools.
- `shelved/lofi-music/`: the lofi music that played under the narration before
  the atmosphere became the app's focus: its Swift engine, demo, app panel,
  library scripts and docs, moved whole and not built. Its `README.md` says how
  to bring it back.

Touch points are the only edits to upstream files. Each one carries `LOFI-FORK`
markers, and `tools/fork/touchpoints.json` lists them with their marker counts:

- `README.md` (2 markers): a short banner at the top of upstream's README that
  says what the fork adds and points here.
- `applications/mobile/app.config.ts` (3 markers): passes upstream's config
  through `withForkIdentity` from `fork.config.ts`, so the fork installs beside
  the official app.
- `applications/mobile/components/Toolbar.tsx` (2 markers): the atmosphere
  button in the player's toolbar for readaloud books, in the read-along and
  listening screens. It opens a panel with on and off, the sounds' volume, how
  much is going on and the car setting.
- `applications/mobile/global.css` (2 markers): one `@import` of
  `podcasts/themes.css`, which declares the app's extra themes (Extra Dark,
  Midnight, Paper, Forest) and the reader's two (`reader-light`, `reader-dark`)
  as Uniwind variants, and a block at the end that gives the app's own light and
  dark themes Apple's colours. The block sits at the end because Uniwind allows
  `@import` only at the top of the file, where the upstream values after it
  would win.
- `applications/mobile/metro.config.js` (1 marker): lists those six theme names
  in `extraThemes`, so Uniwind builds their colours. `apple-look/AppTheme.tsx`
  gives the whole app the theme chosen under Appearance, and
  `apple-look/ReaderTheme.tsx` gives a book's page the colours of the reading
  theme.
- `applications/mobile/app/_layout.tsx` (5 markers): the app's theme around both
  halves (`apple-look/AppTheme.tsx`). The reader has its own inside it. The safe
  sides also keep the strip of an open iPhone Duo free
  (`apple-look/StripInsets.tsx`).
- `applications/mobile/app/(root)/index.tsx` (16 markers): on iOS Books is in
  the tabs, beside Podcasts (`app/(root)/podcasts/(tabs)`), and this page only
  leads there (`apple-look/ToTheTabs.tsx`). What follows is for Android: the
  Books | Podcasts switch at the top of the Books screen, the Continue card
  under it and its loading shapes. The first two rows are "Currently reading"
  and "Read", whose shelf is in `app/(root)/shelf/[type].tsx` (4 markers). The
  menu button opens the side menu (`podcasts/SectionMenu.tsx`). A plain launch
  opens Podcasts once, and the card for an empty library waits until the books
  were read. The screen's bar stands in an iPhone Duo's strip.
- `applications/mobile/components/BookTransferFeedback.tsx` (2 markers): the
  message about an import stands above the tab bar and the mini player, not on
  them (`apple-look/overTabs.ts`).
- `applications/mobile/app/(root)/settings.tsx` (8 markers): on iOS it leads to
  the account sheet, where every setting is (`apple-look/settings/`). What
  follows is for Android: "Log out" asks first, and the rows stand as far from
  the side as the large title. A server that no longer takes the login has a
  button to sign in again (`lofi/refusedServers.ts`), and a card on Books home
  says so (`lofi/SignInAgainCard.tsx`).
- `applications/mobile/app/(root)/server.tsx` (13 markers): on iOS it leads to
  Book Server in Settings (`apple-look/settings/ServerPage.tsx`), which scans in
  the same way. What follows is for Android: a scanned QR code is handled once
  until its failure alert is closed (a `useRef` flag in `handleBarcodeScanned`),
  so one bad or expired code shows one alert and not one for every camera frame.
  The code that failed is not read again either. Login takes the first tap after
  typing, and the page stays below its title when the keyboard goes away.
- A book server that moves (`lofi/serverMove.ts`): its old address only points
  to the new one, and the login gets lost on the way, so covers, books, places
  and statuses fail. `store/serverApi.ts` (3 markers) asks at the new address
  from then on. `components/LoginButton.tsx` (10) signs in there and
  `auth/saveServerSession.ts` (4) keeps the server with its books, and refuses
  another reader than the one they belong to. The covers take the login of a new
  sign-in (`store/localApi.ts`).
- A status that was changed on the phone stays until the server has been told of
  it: `database/statuses.ts` (2 markers), `database/serverBooks.ts`,
  `store/listeners/listBooksListener.ts` and
  `store/listeners/positionSyncListener.ts` (12). A book that is begun or
  finished on the phone is marked there too (`lofi/statusFollowsPlace.ts`), and
  that stays until the server has heard of the place (`lofi/keptRows.ts`).
- Which places in books the servers are told of (`lofi/tellPlaces.ts`):
  `store/listeners/positionSyncListener.ts` sends only those that changed, the
  last one first, and all of them once a minute, and leaves a server without an
  answer alone until the next round. `store/listeners/bookOpenListener.ts` asks
  for the place from another device while a book opens.
- `applications/mobile/store/listeners/bookImportedListener.ts` (3 markers): a
  book that another app opens leads into the tabs, with Books in them, and its
  page opens there. An import that fails leaves nothing behind.
- `applications/mobile/store/store.ts` (2 markers): imports
  `lofi/readerFollow.ts` for its listeners. With the narration stopped, it finds
  the clip at the top of each page you turn to, the same way the app keeps the
  audio in step with the page, and hands it to the atmosphere, which plays the
  scene from there and never from further down the page. It also imports the
  podcasts background task, which iOS may start the app for.
- `applications/mobile/store/listeners/bookOpenListener.ts` (19 markers) and
  `applications/mobile/store/slices/bookshelfSlice.ts` (5 markers): a book
  opened again while its first open still loads (two quick taps, or a screen
  that mounts twice) gets the full load, and keeps its loading flag until then,
  instead of an empty track list. The listener's effect is wrapped in
  `endLoadingOnFailure` (`lofi/bookOpenFailure.ts`), so an open that throws ends
  the loading instead of leaving the book's page hidden. The first place of a
  book that was never opened has the time 0, so it can't overwrite the place
  that another device sends.
- The place of a playing book (`lofi/keepPlace.ts`): `bookOpenListener.ts` saves
  it before another book takes the player, and
  `store/listeners/playerListeners.ts` (5 markers) when the small player is
  swiped away or the files it plays from are removed (`lofi/removedFiles.ts`:
  the ebook beside an audiobook can go). `store/listeners/syncListeners.ts` (6
  markers) no longer saves the place of the book before as that of a book that
  still loads, and in `bookshelfSlice.ts` nothing plays any more as soon as
  another book is opened or the book that plays is removed, so a pause that is
  told late is no place either.
- Places without a sentence (`lofi/bookPlace.ts`): a chapter of the contents,
  the slider's or an audiobook's place. `syncListeners.ts` takes the voice along
  to them (`lofi/voiceFollows.ts`), once the slider rests, and
  `bookOpenListener.ts` starts it there. A page that is not read aloud leads to
  the next one that is. An entry of the contents knows its part of the whole
  book, and a heading without a page of its own no longer wipes the book's
  place.
- Menus: `components/ui/menu.tsx` (1 marker) takes its button from
  `apple-look/MenuView.tsx`. With Expo's own button, the tap that closed a menu
  also landed on the page under it.
- A read-along book's sentences, ten thousand in a long book:
  `bookOpenListener.ts` leaves them the text they are stored as
  (`lofi/openSentences.ts`, `modules/readium/src/ReadiumModule.ts` with 1
  marker), and `modules/readium/ios/BookService.swift`, `ReadiumModule.swift` (4
  markers) and `STMediaOverlays.swift` (1) no longer make an address for each of
  them or read the chapter again at every sentence that is spoken
  (`LofiSentences.swift`).
- Broken books: `modules/readium/ios/BookService.swift` (11 markers) and
  `modules/readium/ios/EPUBView.swift` (28 markers). Missing files, an import
  that is no EPUB and a reader with no open book ended the app; now they throw
  `LofiBrokenBook` or are skipped. The bookmark button also looks for the
  bookmark's sentence on the page, a new highlight's words are no longer
  selected, and a tap on a highlight opens its menu above that line, without
  turning the page or hiding the bars. The reader tells its first place only
  when a script of the page says that it has arrived; Readium runs none for the
  start of a page that scrolls and none in a book of pictures, so there the
  reader no longer waits for it. The script that each page gets now also runs in
  the frames of a book of pictures, so taps work there, and it runs to its end
  in a chapter that is loaded ahead, whose sentences are others: the two columns
  of a wide phone were missing there. It leaves the margins to React Native's
  layout, which moves the whole page in (`apple-look/pageScript.test.ts` runs
  the script). When the page gets another size it goes back to its place, and
  when it only gets higher or lower it keeps its first line
  (`LofiReaderPage.swift` and `LofiFirstLine.swift`, run by the tests in
  `apple-look/reader/`). A page the reader has turned is told to the app also
  when the sentence from before is still on it. `app/(root)/read/[uuid].tsx` (23
  markers) has the reading theme's paper and a way back while a book opens or
  will not open, offers the recap, keeps the page locked when the app comes
  back, and stays as it is behind its sheets and the player. `lib/pose.ts` (1
  marker) tells the reader that an iPhone Duo is open by its window, and by the
  hinge only for the two seconds after a fold (`apple-look/fold.ts`).
- The Books library's data: `database/books.ts` (8 markers),
  `database/serverBooks.ts` (6), `database/servers.ts` (1), `store/localApi.ts`
  (4), `store/serverApi.ts` (3), `store/persistence/files.ts` (3),
  `store/actions.ts` (1), `hooks/useAvailableFormats.ts` (1) and in
  `store/listeners/` `downloadListener.ts` (1), `listBooksListener.ts` (5),
  `playerListeners.ts` and `serverListeners.ts` (1). Removing a server keeps
  what belongs to you, authors are matched by name, covers are kept outside the
  image cache, a stopped download ends instead of hanging, and a sync no longer
  stops at one odd book. A book that was deleted on the server from the phone
  does not come back with a late list (`lofi/deletedBooks.ts`). The download
  queue is upstream's from 2.13 with this version's downloader, so take
  upstream's file when 2.13 is merged.
- Light and dark: `store/listeners/themeListener.ts` (2 markers) gives the
  reader's two themes the colours of the chosen reading themes, which no longer
  colour the rest of the app, and sets the look of the app's window.
  `app/(root)/custom-theme/[name].tsx` (1 marker) keeps a dark theme out of the
  light look, and `app/(root)/custom-theme/new.tsx` (1 marker) starts a new
  theme as the look on the screen.
- Small fixes: `components/StorytellerProvider.tsx` (7 markers) keeps the splash
  screen until the first page is on the screen, loads `apple-look/lostTouch.ts`,
  shows a failure at startup in a dialog that fits the screen and keeps
  OpenDyslexic chosen when another font cannot be loaded,
  `components/LoginButton.tsx` answers an incomplete address,
  `components/FontLoader.tsx` (1) no longer leaves an empty box,
  `components/ui/HideableView.tsx` (1) hides the reader's bars from VoiceOver,
  `components/ui/icon.tsx` (2) draws Apple's symbol for each icon on iOS
  (`apple-look/symbolNames.ts`) and fills an icon with its own colour, and
  `store/selectors/bookshelfSelectors.ts` (2) says "under 1 min" and never
  counts below zero.
- `applications/mobile/vitest.config.mts` (1 marker): runs the tests in
  `apple-look/` and `lofi/` too.
- `applications/mobile/modules/readium/ios/AudiobookPlayerActor.swift` (32
  markers): the narration hold. When the atmosphere swells at a big scene
  change, the bridge stops the narrator at the end of the sentence for under a
  second (0.8 s by default, switchable in Settings) and then carries on. These
  one-line hooks keep that invisible: `getIsPlaying()` and the remote play and
  toggle commands count a hold as playing, the play state observer ignores it,
  pause and the sleep timer end it and report the pause, and play ends it early
  without the automatic rewind. The real code, and an access extension at the
  end of the file for the player's private state, live in the bridge. Eight more
  lines, one at the top of each lock-screen handler, ask
  `LofiRemoteHandoff.swift` first: while a podcast is the active player, the
  command goes to the podcast player and the book does nothing. Four more keep
  the book from writing on the lock screen's card meanwhile. The handoff and a
  small extension that lets the podcast player pause the book live in that
  fork-owned file. One more line makes `searchForClip` stop at the last clip, so
  a position after a file's last sentence no longer crashes the app. Seven more
  lines remember whether the listener has the book playing (play sets it; pause,
  the sleep timer, the book's end, a lost Bluetooth or car route that stopped it
  and unload clear it), and the interruption handler resumes the book after a
  call only when it was playing, as Apple asks. Before, a paused book could
  start by itself when a call ended. Three more lines are for the change from
  one file of a book to the next: a voice that is about to play goes on playing,
  the first sentence of the new file is told, and so is its start.

The Expo module needs no touch point: it starts with the app and follows the
narrator through `LofiNarratorBridge.swift`.

To add a touch point, keep the edit to a line or two and put the real code in a
fork-owned folder. Mark each changed line or block with a `LOFI-FORK` comment,
and register the file in `touchpoints.json` and in the list above in the same
commit.

### Restyled screens

Mo chose on 2026-11-17 to give every Books screen the Apple Podcasts look
(`docs/BOOKS-APPLE-DESIGN.md`), accepting that upstream updates then need hand
merging in those files. The restyled upstream files carry no markers; they are
listed in `allowedChanges` in `touchpoints.json`. The edits change how things
are drawn (class names, wrappers, layout), not what they do, and shared pieces
live in `applications/mobile/apple-look/`. The look adds one dependency,
`expo-glass-effect` (already installed by expo-router), for the Liquid Glass of
the mini player and the reader's bar, so `package.json` and `yarn.lock` are
listed too. When a sync conflicts in one of these files, take upstream's change
to the logic and keep the fork's styling.

On 2026-12-22 Mo chose one modern look for both Books and Podcasts
(`docs/MODERN-LOOK-DESIGN.md`): the Books/Podcasts switch, the Continue card,
the book page's pills and squares, chips in both players and loading shapes. It
touches the same restyled upstream files and follows the same rule; the new
pieces are in `apple-look/` and `podcasts/`.

`node tools/fork/check-fork.mjs` enforces all of this. It fails when a marker
disappears, when an unregistered file carries a marker, when the fork commits an
audio file, and when the fork changes an upstream file that isn't a registered
touch point. Add `--list` to see every file the fork changes compared with the
upstream release it is based on.

## Third-party code

The fork adds no packages from other projects. Code copied or adapted into the
fork keeps its notice here and at the top of the file. Ideas and wording adapted
from other MIT projects are credited the same way:

- **MinusPod** (https://github.com/ttlequals0/MinusPod, MIT): the rules in
  `libraries/PodcastKit/Sources/PodcastAds` (join ads with less than 12 seconds
  of speech between them, at most 5 minutes in all, and carry an ad's end on
  while the next lines still read as the ad) and part of the wording of the
  on-device detector's instructions.
- **Podly** (https://github.com/jdrbc/podly_pure_podcasts, MIT): part of the
  wording of the detector's instructions (not to take the hosts' own plugs for
  ads, and to prefer saying nothing when in doubt).
- `applications/mobile/modules/podcasts/transcriptFormats/timestamp.ts` is
  adapted from [Transcriptator](https://github.com/stevencrader/transcriptator)
  (the time reading in its `timestamp.ts`). The rest of the transcript readers
  are written for the fork, because Transcriptator's HTML reader needs
  `node-html-parser` and its speaker and joining options are not wanted.

  > MIT License
  >
  > Copyright (c) 2023 Steven Crader
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy
  > of this software and associated documentation files (the "Software"), to
  > deal in the Software without restriction, including without limitation the
  > rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
  > sell copies of the Software, and to permit persons to whom the Software is
  > furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in
  > all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  > IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  > FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  > AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  > LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
  > FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
  > IN THE SOFTWARE.

## Fork identity

`applications/mobile/fork.config.ts` gives the app:

- the name "Storyteller+" on the home screen (Mo's choice, 2026-11-17), or
  "Storyteller+ (dev)" for development builds. The name in TestFlight and the
  App Store is the App Store Connect record's own name, changed there;
- its own bundle ID, with `.dev` appended for development builds;
- no EAS account or project, because upstream's belong to upstream.

Change these in `fork.config.ts`, not in `app.config.ts`. The URL scheme stays
`storyteller`, because Storyteller servers send the login callback to
`storyteller://settings`. iOS returns that callback to the app that started the
login, so sharing the scheme with the official app is fine. The icon is still
upstream's; give the fork its own before sharing the app with anyone.

## Remotes and branches

- `origin` is this fork on GitHub.
- `upstream` is https://gitlab.com/storyteller-platform/storyteller.git, the
  canonical repository. The GitHub repository this fork was made from is a
  read-only mirror of it.
- `main` is the newest upstream mobile release the fork has merged, plus the
  fork's own commits.
- `sync/mobile-vX.Y.Z` branches hold upstream releases waiting for review.
- `feat/*` branches hold fork work in progress.

After cloning, run `tools/fork/setup-clone.sh` once. It adds the `upstream`
remote without upstream's thousand-plus tags, fetches upstream's `main` and this
fork's tags, turns on `git rerere` so resolved conflicts are remembered, and
points `gh` at this fork.

`main` follows upstream releases (the `mobile-v*` tags), not upstream's `main`
branch, so the fork only moves to versions upstream actually shipped. The fork
doesn't need to carry upstream's tags: `node tools/fork/upstream-base.mjs` names
the newest release `main` contains by reading upstream's tags directly, and
`node tools/fork/check-fork.mjs --list` lists every file the fork changes since
then.

Don't press GitHub's **Sync fork** button: it merges upstream's unreleased
`main` instead of a release.

## Upstream updates

`.github/workflows/upstream-sync.yml` runs every day at 06:17 UTC, and on demand
from the Actions tab. When upstream has published a stable `mobile-vX.Y.Z` tag
newer than the one `main` contains, it:

1. branches `sync/mobile-vX.Y.Z` from `main` and merges the tag;
2. if only `yarn.lock` conflicts, takes upstream's lockfile and reruns
   `yarn install` to add the fork's dependencies back;
3. pushes the branch and the tag, opens a pull request with upstream's release
   notes, and starts fork CI on it;
4. if anything else conflicts, opens an issue that lists the files and the
   commands to finish the merge by hand.

The workflow only reads from upstream. It rewrites upstream's release notes so
that no one upstream is mentioned or linked back from this fork.

To review a sync pull request:

- Wait for fork CI to pass. The fork check fails if the merge dropped a hook.
- Skim upstream's changes to the touch-point files.
- Merge with **Create a merge commit**. Never squash or rebase a sync pull
  request: `main` has to contain upstream's own commits, or the next sync and
  the fork check lose track of what was merged.

To finish a conflicted sync by hand:

```sh
git fetch origin
tools/fork/sync-upstream.sh --tag mobile-vX.Y.Z   # stops at the conflicts
# resolve the conflicts, keeping every LOFI-FORK hook, then:
git add -A && git commit --no-edit
node tools/fork/check-fork.mjs
git push -u origin sync/mobile-vX.Y.Z
gh pr create --repo OWNER/REPO --base main --head sync/mobile-vX.Y.Z
```

For a `yarn.lock` conflict, take upstream's file
(`git checkout --theirs yarn.lock`), run `yarn install`, and commit the result.
`tools/fork/sync-upstream.sh --dry-run` reports whether the newest release would
merge cleanly without changing anything.

## CI

`.github/workflows/fork-ci.yml` runs on every pull request, on pushes to `main`,
and when the upstream sync starts it:

- **Fork checks** (Ubuntu, under a minute): `tools/fork/check-fork.mjs`, and the
  tests of the fork's tools (`node --test 'tools/fork/*.test.mjs'`).
- **Mobile typecheck, tests and format** (Ubuntu): `yarn install`, a typecheck
  of the mobile app and the packages it uses, upstream's mobile tests, and the
  formatting of the fork's own files.
- **iOS simulator build** (macOS): `expo prebuild` with the fork's identity and
  an unsigned simulator build with `xcodebuild`, to catch native breakage. It
  also runs `swift test` for `libraries/LofiScoreKit` once that exists. Before
  `pod install` it fetches Sentry's prebuilt framework with retries
  (`tools/fork/prefetch-sentry-xcframework.rb`), because `pod install` tries
  that GitHub download only once. On pull requests it only runs when the mobile
  app, the root package files or this workflow change. It runs on GitHub's
  Apple-silicon Macs (`macos-26`). When those are too busy, the job is cancelled
  after 15 minutes with "The job was not acquired by Runner"; run Fork CI by
  hand on the same branch from the Actions tab and pick `macos-15-intel` under
  "macOS runner". Intel Macs are slower, and GitHub is phasing them out, so keep
  `macos-26` as the default.

## One-time GitHub settings

- **Actions**: enable workflows for this fork on the Actions tab if GitHub asks.
- **Issues**: forks start with Issues turned off. Turn them on under Settings →
  General → Features, so the sync can report conflicts.
- **Pull requests from Actions**: under Settings → Actions → General → Workflow
  permissions, tick "Allow GitHub Actions to create and approve pull requests".
  Without it, the sync opens an issue with a link to create the pull request
  instead.
- **Optional `SYNC_TOKEN` secret**: a fine-grained personal access token for
  this repository with read and write access to contents, issues, pull requests
  and workflows. With it, sync pull requests start CI like any other pull
  request, and pushes that GitHub refuses from the workflow token go through.

## Building on an iPhone

There are three ways to run the app. TestFlight is the one that needs no
Developer Mode on the phone.

### TestFlight

`.github/workflows/testflight.yml` builds an App Store build of `main` after
every change to the app, and on demand from the Actions tab, and uploads it to
TestFlight. Install the TestFlight app on the iPhone once; each new build then
arrives like an app update and keeps working for 90 days. It needs no Developer
Mode, no registered device and no certificates: the archive is built unsigned,
and Xcode signs it during the upload with a distribution certificate that Apple
keeps (cloud signing), using an App Store Connect API key. In between,
`tools/fork/sign-for-export.sh` puts the entitlements into the archive, because
an unsigned one has none and the app and its Home Screen widget share a keychain
item. To try a change of the signing, run the workflow by hand on the branch
with "Upload" off: it signs the build the same way, prints what the app and the
widget are signed for, and throws it away.

`.github/workflows/testflight-refresh.yml` keeps the app from expiring when the
code sits still. Once a week it checks when the TestFlight workflow last
succeeded and, once that is 60 days ago, starts a new build. It also switches
the scheduled workflows on again each week, because GitHub turns them off in a
public repository after 60 days without activity. To get a fresh build at once,
run it from the Actions tab with "force" ticked. Keep Automatic Updates on for
the app in the TestFlight app, so each new build installs by itself.

Until the secrets below exist, a push only reports which ones are missing, and a
run started by hand from the Actions tab builds the App Store archive without
signing or uploading it, which shows the build itself works.

One-time setup, with a paid Apple Developer Program membership:

1. On developer.apple.com → Account → Certificates, IDs & Profiles →
   Identifiers, click +, choose App IDs, then App. Enter the description
   `Storyteller Lofi` and the explicit bundle ID from
   `applications/mobile/fork.config.ts` (`io.github.melba7.storytellerlofi`).
   Tick no capabilities, then Continue and Register.
2. In App Store Connect → Apps, click + → New App. Tick iOS, pick that bundle
   ID, and give it any name nobody else on the App Store uses (it is never
   published, so `Storyteller Lofi` plus your initials is fine) and any SKU,
   such as `storytellerlofi`.
3. In App Store Connect → Users and Access → Integrations → App Store Connect
   API, request access if asked, then add a team key with Admin access. Admin is
   what cloud signing needs. Download the `.p8` file (Apple offers it only once)
   and note the key ID and the issuer ID shown above the key list.
4. In this repository's Settings → Secrets and variables → Actions, add four
   repository secrets: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the whole
   text of the `.p8` file) and `APPLE_TEAM_ID` (the Team ID under Membership
   details on developer.apple.com).
5. On the Actions tab, run the TestFlight workflow. Its first job checks the
   setup in about a minute and names the fix if a step was missed
   (`tools/fork/asc-preflight.mjs`; it registers the App ID itself if step 1 was
   skipped, and the one of the widget, which is the same with `.widget` at its
   end). The build and upload then take about an hour.
6. In App Store Connect → your app → TestFlight, add an internal testing group
   with yourself in it. Install TestFlight on the iPhone, signed in with your
   Apple Account, and accept the invitation. New builds then show up there by
   themselves.

Each run uses the workflow's run number as the build number, so renaming the
workflow file would restart the numbering and Apple would refuse the uploads.

If the build job is cancelled after 15 minutes with "The job was not acquired by
Runner", GitHub had no Apple-silicon Mac free. Run the workflow by hand and pick
`macos-15-intel` under "macOS runner". That works while the Intel image's Xcode
still meets Apple's minimum SDK for uploads (it has Xcode 26, which Apple will
likely accept until spring 2027).

If the upload step fails:

- "Cloud signing permission error" or a certificate error: the API key does not
  have Admin access. Make a new Admin key and replace the three `ASC_` secrets.
- "No profiles for 'io.github.melba7.storytellerlofi' were found": the App ID or
  the App Store Connect app is missing, or `APPLE_TEAM_ID` names another team.
- An agreement error: accept the pending agreement on developer.apple.com or in
  App Store Connect, then run the workflow again.
- An entitlement that the profile does not have, such as iCloud or push
  notifications: it has to be ticked for the App ID on developer.apple.com
  first. Sharing a keychain item needs no tick.

### iOS Simulator

On a Mac with Xcode and its iOS platform, Node 24 (upstream's version; 22.18 or
newer also works), CocoaPods, and Homebrew's `cmake` and `pkg-config`
(upstream's iOS builds install them):

```sh
corepack enable
(cd applications/mobile && ./scripts/pre-install.mjs)
yarn workspaces focus @storyteller-platform/mobile
cd applications/mobile
yarn expo run:ios --configuration Release
```

### Straight from Xcode

Add an Apple ID under Xcode → Settings → Accounts, connect the iPhone by cable,
turn on Developer Mode (Settings → Privacy & Security), and run the commands
above with `--device`. `APP_VARIANT=development` without
`--configuration Release` makes a development build that loads its JavaScript
from the Metro server on the Mac. With a free Apple ID the app stops opening
after 7 days and has to be installed again.
